// World state and rules for Emberkeeper's Vale: pure logic, no DOM, no canvas.
// A fresh world is built from a seed; `step` advances it one fixed tick.
// Rendering reads this state only, so the same seed + same inputs always
// replay the same game — and the same screenshots.
import {
  COST, DAY_LENGTH, FOOD, LOOT, MAX_PARTICLES, PLAYER, QUESTS, RECIPES, WOLF, WORLD, wolvesForNight,
} from './config.js';
import { makeRngs, range } from './random.js';

export const EVENT_OVER = 1;

const dist = (ax, ay, bx, by) => Math.hypot(ax - bx, ay - by);

function scatter(rng, count, margin, avoid) {
  const out = [];
  let guard = 0;
  while (out.length < count && guard < count * 40) {
    guard += 1;
    const x = range(rng, margin, WORLD.width - margin);
    const y = range(rng, margin, WORLD.height - margin);
    if (avoid && dist(x, y, avoid.x, avoid.y) < avoid.r) continue;
    if (out.some((o) => dist(x, y, o.x, o.y) < 64)) continue;
    out.push({ x, y });
  }
  return out;
}

/** A fresh world. `timeOfDay` 0 = dawn, 0.25 = midday, 0.5 = dusk, 0.75 = midnight. */
export function createWorld(seed, timeOfDay = 0.08) {
  const rngs = makeRngs(seed);
  const cx = WORLD.width / 2;
  const cy = WORLD.height / 2;
  const state = {
    seed,
    time: 0,
    day: 1,
    timeOfDay,
    nightSpawned: timeOfDay >= 0.5,
    scoutSpawned: timeOfDay >= 0.42,
    nightNumber: 1,
    rngs,
    player: {
      x: cx, y: cy, hp: PLAYER.maxHealth, hunger: 82,
      dirX: 0, dirY: 1, swingT: 0, swingCd: 0, gatherCd: 0,
      torchT: 0, hurtT: 0,
      inv: { wood: 0, stone: 0, berry: 2, meat: 0, cooked: 0, pelt: 0, torch: 0 },
    },
    trees: scatter(rngs.terrain, 30, 90, { x: cx, y: cy, r: 220 }).map((p) => ({
      ...p, hp: LOOT.tree.chops, alive: true, sway: range(rngs.terrain, 0, Math.PI * 2),
    })),
    stones: scatter(rngs.terrain, 15, 90, { x: cx, y: cy, r: 220 }).map((p) => ({
      ...p, hp: LOOT.stone.chops, alive: true,
    })),
    bushes: scatter(rngs.terrain, 13, 90, { x: cx, y: cy, r: 200 }).map((p) => ({
      ...p, berries: 2, regrowT: 0,
    })),
    structures: [],
    wolves: [],
    particles: [],
    floaters: [],
    stats: { wood: 0, treesFelled: 0, gathered: 0, cooked: 0, wolvesDriven: 0, kills: 0, nights: 0 },
    sfx: [],
    log: [],
    shake: 0,
    hitStop: 0,
    screen: 'play',
    over: false,
    overReason: '',
    message: '',
    messageT: 0,
  };
  return state;
}

function say(state, text) {
  state.message = text;
  state.messageT = 3.2;
  state.log.push(text);
  if (state.log.length > 6) state.log.shift();
}

function addFloater(state, x, y, text, color) {
  state.floaters.push({ x, y, text, color: color || '#ffe9a8', life: 1.1, max: 1.1 });
  if (state.floaters.length > 24) state.floaters.shift();
}

function burst(state, x, y, color, n, speed) {
  for (let i = 0; i < n; i += 1) {
    if (state.particles.length >= MAX_PARTICLES) return;
    const a = state.rngs.fx() * Math.PI * 2;
    const v = (speed || 90) * (0.4 + state.rngs.fx() * 0.8);
    state.particles.push({
      x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 30,
      life: 0.5 + state.rngs.fx() * 0.5, max: 1, color, size: 2 + state.rngs.fx() * 3,
    });
  }
}

/** Daylight 0 (deep night) to 1 (bright day) for a time of day. */
export function daylight(timeOfDay) {
  // cos curve: 1 at midday (0.25), 0 at midnight (0.75).
  const v = 0.5 + 0.5 * Math.cos((timeOfDay - 0.25) * Math.PI * 2);
  return Math.max(0, Math.min(1, v));
}

export function isNight(timeOfDay) {
  return daylight(timeOfDay) < 0.45;
}

export function timeLabel(state) {
  // The vale's clock runs dawn at 06:00: tod 0 = 06:00, midday 0.25 = 12:00,
  // dusk 0.5 = 18:00, midnight 0.75 = 00:00.
  const h = Math.floor((state.timeOfDay * 24 + 6) % 24);
  const m = Math.floor(((state.timeOfDay * 24 + 6) % 1) * 60);
  const hh = String(h).padStart(2, '0');
  const mm = String(m).padStart(2, '0');
  const phase = state.timeOfDay < 0.2 ? 'Dawn' : state.timeOfDay < 0.45 ? 'Day' : state.timeOfDay < 0.58 ? 'Dusk' : state.timeOfDay < 0.92 ? 'Night' : 'Dawn';
  return `Day ${state.day} · ${phase} ${hh}:${mm}`;
}

export function currentQuest(state) {
  return QUESTS.find((q) => !q.done(state)) || null;
}

function nearestLitFire(state, x, y) {
  let best = null;
  let bestD = Infinity;
  for (const s of state.structures) {
    if (s.kind !== 'campfire' || !s.lit) continue;
    const d = dist(x, y, s.x, s.y);
    if (d < bestD) { bestD = d; best = s; }
  }
  return best === null ? null : { fire: best, d: bestD };
}

function spawnOneWolf(state, nearPlayer) {
  const m = 60;
  let x;
  let y;
  if (nearPlayer) {
    // A scout: close enough to be seen, far enough to be a warning, not a bite.
    const ang = state.rngs.wolves() * Math.PI * 2;
    const d = 430 + state.rngs.wolves() * 120;
    x = Math.max(m, Math.min(WORLD.width - m, state.player.x + Math.cos(ang) * d));
    y = Math.max(m, Math.min(WORLD.height - m, state.player.y + Math.sin(ang) * d));
  } else {
    const edge = Math.floor(state.rngs.wolves() * 4);
    if (edge === 0) { x = range(state.rngs.wolves, m, WORLD.width - m); y = m; }
    else if (edge === 1) { x = range(state.rngs.wolves, m, WORLD.width - m); y = WORLD.height - m; }
    else if (edge === 2) { x = m; y = range(state.rngs.wolves, m, WORLD.height - m); }
    else { x = WORLD.width - m; y = range(state.rngs.wolves, m, WORLD.height - m); }
  }
  state.wolves.push({
    x, y, hp: WOLF.hp, state: 'hunt', attackCd: 0, fireT: 0,
    seedPhase: state.rngs.wolves() * Math.PI * 2,
  });
}

function spawnWolves(state) {
  const n = wolvesForNight(state.nightNumber);
  for (let i = 0; i < n; i += 1) spawnOneWolf(state);
  say(state, `Night ${state.nightNumber} — ${n} shadow-wolves are coming! Stay by the fire!`);
  state.sfx.push('howl');
}

function tryCraft(state, key) {
  // `key` is the digit the player (or autopilot) pressed: '1'..'5'.
  const recipe = RECIPES.find((r) => r.key === key);
  if (!recipe) return;
  const kind = recipe.kind;
  const inv = state.player.inv;
  for (const [res, n] of Object.entries(recipe.cost)) {
    if ((inv[res] || 0) < n) {
      say(state, `Need ${n} ${res} for ${recipe.name} — you have ${inv[res] || 0}.`);
      state.sfx.push('deny');
      return;
    }
  }
  const p = state.player;
  if (kind === 'campfire' || kind === 'palisade') {
    // Find a free spot: in front first, then further out, then around the
    // player — a build must not fail just because one spot is taken.
    const candidates = [];
    for (const d of [52, 90]) candidates.push({ x: p.x + p.dirX * d, y: p.y + p.dirY * d });
    for (let a = 0; a < 8; a += 1) {
      const ang = (a / 8) * Math.PI * 2;
      candidates.push({ x: p.x + Math.cos(ang) * 70, y: p.y + Math.sin(ang) * 70 });
    }
    let spot = null;
    for (const c of candidates) {
      const x = Math.max(40, Math.min(WORLD.width - 40, c.x));
      const y = Math.max(40, Math.min(WORLD.height - 40, c.y));
      if (!state.structures.some((s) => dist(x, y, s.x, s.y) < 46)) { spot = { x, y }; break; }
    }
    if (!spot) {
      say(state, 'No room to build here — step away from the other structures.');
      return;
    }
    const { x, y } = spot;
    for (const [res, n] of Object.entries(recipe.cost)) inv[res] -= n;
    state.structures.push({ kind, x, y, lit: kind === 'campfire', hp: kind === 'palisade' ? 60 : 0 });
    burst(state, x, y, kind === 'campfire' ? '#ff9a3c' : '#c9a06a', 18, 120);
    addFloater(state, x, y - 26, kind === 'campfire' ? 'Campfire built!' : 'Palisade built!', '#ffd27a');
    say(state, kind === 'campfire' ? 'Campfire lit — its light keeps the wolves back.' : 'Palisade raised — wolves must go around it.');
    state.sfx.push('craft');
    return;
  }
  if (kind === 'torch') {
    for (const [res, n] of Object.entries(recipe.cost)) inv[res] -= n;
    p.torchT = 360;
    inv.torch += 1;
    say(state, 'Torch lit — 6 minutes of light in your hand.');
    state.sfx.push('craft');
    return;
  }
  if (kind === 'cook') {
    const near = nearestLitFire(state, p.x, p.y);
    if (!near || near.d > 130) {
      say(state, 'Cooking needs a lit campfire nearby.');
      state.sfx.push('deny');
      return;
    }
    for (const [res, n] of Object.entries(recipe.cost)) inv[res] -= n;
    inv.cooked += 1;
    state.stats.cooked += 1;
    addFloater(state, p.x, p.y - 30, '+1 cooked meat', '#ffb08a');
    say(state, 'Meat cooked over the fire — restores a lot of hunger.');
    state.sfx.push('cook');
    return;
  }
  if (kind === 'eat') {
    for (const [res, n] of Object.entries(recipe.cost)) inv[res] -= n;
    p.hunger = Math.min(PLAYER.maxHunger, p.hunger + FOOD.berry.hunger);
    addFloater(state, p.x, p.y - 30, '+9 hunger', '#ff8fa3');
    state.sfx.push('eat');
  }
}

function gatherNearest(state) {
  const p = state.player;
  let best = null;
  let bestD = PLAYER.gatherRange;
  let bestKind = '';
  for (const t of state.trees) {
    if (!t.alive) continue;
    const d = dist(p.x, p.y, t.x, t.y);
    if (d < bestD) { bestD = d; best = t; bestKind = 'tree'; }
  }
  for (const s of state.stones) {
    if (!s.alive) continue;
    const d = dist(p.x, p.y, s.x, s.y);
    if (d < bestD) { bestD = d; best = s; bestKind = 'stone'; }
  }
  for (const b of state.bushes) {
    if (b.berries <= 0) continue;
    const d = dist(p.x, p.y, b.x, b.y);
    if (d < bestD) { bestD = d; best = b; bestKind = 'bush'; }
  }
  if (!best) return;
  p.gatherCd = 0.34;
  p.swingT = 0.22;
  if (bestKind === 'tree') {
    best.hp -= 1;
    p.inv.wood += 1;
    state.stats.wood += 1;
    state.stats.gathered += 1;
    burst(state, best.x, best.y - 10, '#8a6a3f', 8, 90);
    addFloater(state, best.x, best.y - 34, '+1 wood', '#e8c98a');
    state.sfx.push('chop');
    if (best.hp <= 0) {
      best.alive = false;
      state.stats.treesFelled += 1;
      p.inv.wood += 1;
      state.stats.wood += 1;
      burst(state, best.x, best.y, '#6fae4e', 16, 130);
      addFloater(state, best.x, best.y - 44, 'Tree felled! +1 wood', '#a5d97a');
      if (state.rngs.loot() < LOOT.tree.saplingChance) {
        p.inv.berry += 1;
        addFloater(state, best.x, best.y - 58, 'Found a berry in the branches!', '#ff8fa3');
      }
    }
  } else if (bestKind === 'stone') {
    best.hp -= 1;
    p.inv.stone += 1;
    state.stats.gathered += 1;
    burst(state, best.x, best.y - 8, '#9aa0a8', 8, 90);
    addFloater(state, best.x, best.y - 30, '+1 stone', '#cfd6dd');
    state.sfx.push('mine');
    if (best.hp <= 0) {
      best.alive = false;
      p.inv.stone += 1;
      addFloater(state, best.x, best.y - 44, 'Node cracked! +1 stone', '#cfd6dd');
      if (state.rngs.loot() < LOOT.stone.coalChance) {
        p.inv.wood += 1;
        addFloater(state, best.x, best.y - 58, 'Coal! Counts as fuel wood.', '#ffd27a');
      }
    }
  } else {
    const n = best.berries;
    best.berries = 0;
    best.regrowT = 25;
    p.inv.berry += n;
    state.stats.gathered += n;
    burst(state, best.x, best.y - 8, '#ff5f7e', 10, 80);
    addFloater(state, best.x, best.y - 30, `+${n} berries`, '#ff8fa3');
    state.sfx.push('pickup');
  }
}

function swingAxe(state) {
  const p = state.player;
  if (p.swingCd > 0) return;
  p.swingCd = PLAYER.swingCooldown;
  p.swingT = 0.22;
  state.sfx.push('swing');
  let hitAny = false;
  for (const w of state.wolves) {
    const d = dist(p.x, p.y, w.x, w.y);
    if (d > PLAYER.axeRange + WOLF.radius) continue;
    const ang = Math.atan2(w.y - p.y, w.x - p.x);
    const facing = Math.atan2(p.dirY, p.dirX);
    let diff = Math.abs(ang - facing);
    if (diff > Math.PI) diff = Math.PI * 2 - diff;
    // Point-blank (a wolf on top of you) always lands: at distance ~0 the
    // angle is meaningless, and a swing must not whiff forever.
    if (diff > PLAYER.axeArc && d > 24) continue;
    w.hp -= PLAYER.axeDamage;
    const kb = 26;
    w.x += Math.cos(ang) * kb;
    w.y += Math.sin(ang) * kb;
    burst(state, w.x, w.y, '#ff5f5f', 10, 140);
    addFloater(state, w.x, w.y - 24, `-${PLAYER.axeDamage}`, '#ff8a8a');
    hitAny = true;
    if (w.hp <= 0) {
      w.dead = true;
      state.stats.kills += 1;
      p.inv.meat += LOOT.wolf.meat;
      if (state.rngs.loot() < LOOT.wolf.peltChance) p.inv.pelt += 1;
      addFloater(state, w.x, w.y - 40, 'Wolf driven off! +1 meat', '#ffd27a');
      say(state, 'Wolf down — it drops raw meat. Cook it at the fire.');
      state.sfx.push('kill');
    }
  }
  if (hitAny) {
    state.shake = Math.min(1, state.shake + 0.45);
    state.hitStop = 0.06;
  }
}

function pushOutOfSolids(state) {
  const p = state.player;
  const solids = [];
  for (const t of state.trees) if (t.alive) solids.push({ x: t.x, y: t.y, r: 20 });
  for (const s of state.stones) if (s.alive) solids.push({ x: s.x, y: s.y, r: 18 });
  for (const s of state.structures) solids.push({ x: s.x, y: s.y, r: s.kind === 'campfire' ? 20 : 16 });
  for (const o of solids) {
    const d = dist(p.x, p.y, o.x, o.y);
    const min = o.r + PLAYER.radius - 4;
    if (d > 0 && d < min) {
      const push = (min - d);
      p.x += ((p.x - o.x) / d) * push;
      p.y += ((p.y - o.y) / d) * push;
    }
  }
  p.x = Math.max(24, Math.min(WORLD.width - 24, p.x));
  p.y = Math.max(24, Math.min(WORLD.height - 24, p.y));
}

/** Advance the world one fixed tick. Returns a bitmask of events (EVENT_OVER). */
export function step(state, dt, input) {
  if (state.over) return EVENT_OVER;
  state.time += dt;
  const prevTod = state.timeOfDay;
  state.timeOfDay = (state.timeOfDay + dt / DAY_LENGTH) % 1;
  if (state.timeOfDay < prevTod) {
    state.day += 1;
    state.nightNumber = state.day;
    state.nightSpawned = false;
    state.scoutSpawned = false;
    say(state, `Day ${state.day} dawns — the wolves are gone. Gather while the sun is up.`);
    state.sfx.push('dawn');
    for (const w of state.wolves) w.state = 'flee';
  }
  // Night falls: spawn the pack once.
  if (!state.nightSpawned && isNight(state.timeOfDay) && state.timeOfDay > 0.5 && state.timeOfDay < 0.9) {
    state.nightSpawned = true;
    state.stats.nights += 1;
    spawnWolves(state);
  }
  // Late afternoon: a pair of scouts prowls the treeline before dusk, so the
  // day is never quite safe — and the day screenshot carries its threat.
  if (!state.scoutSpawned && state.timeOfDay >= 0.42 && state.timeOfDay < 0.5) {
    state.scoutSpawned = true;
    spawnOneWolf(state, true);
    spawnOneWolf(state, true);
    say(state, 'Shadow-wolves prowl at the treeline…');
    state.sfx.push('howl');
  }

  const p = state.player;
  p.swingCd = Math.max(0, p.swingCd - dt);
  p.gatherCd = Math.max(0, p.gatherCd - dt);
  p.swingT = Math.max(0, p.swingT - dt);
  p.hurtT = Math.max(0, p.hurtT - dt);
  if (p.torchT > 0) p.torchT -= dt;
  if (state.messageT > 0) state.messageT -= dt;
  if (state.hitStop > 0) { state.hitStop -= dt; return 0; }

  // Movement.
  const mx = input.mx || 0;
  const my = input.my || 0;
  const len = Math.hypot(mx, my);
  if (len > 0.01) {
    const nx = mx / Math.max(1, len);
    const ny = my / Math.max(1, len);
    p.dirX = nx;
    p.dirY = ny;
    p.x += nx * PLAYER.speed * dt;
    p.y += ny * PLAYER.speed * dt;
  }
  pushOutOfSolids(state);

  if (input.interact && p.gatherCd <= 0) gatherNearest(state);
  if (input.attack) swingAxe(state);
  if (input.craft) tryCraft(state, input.craft);

  // Hunger: slow drain; starving hurts.
  p.hunger = Math.max(0, p.hunger - PLAYER.hungerDrainPerSec * dt);
  if (p.hunger <= 0) {
    p.hp -= PLAYER.starveDps * dt;
    if (Math.floor(state.time * 2) !== Math.floor((state.time - dt) * 2)) {
      addFloater(state, p.x, p.y - 30, 'Starving! Eat something!', '#ff8a8a');
    }
  }
  // Resting by a lit fire slowly mends you.
  const nearFire = nearestLitFire(state, p.x, p.y);
  if (nearFire && nearFire.d < 130 && p.hunger > 0 && p.hp < PLAYER.maxHealth) {
    p.hp = Math.min(PLAYER.maxHealth, p.hp + 1.2 * dt);
  }

  // Bushes regrow.
  for (const b of state.bushes) {
    if (b.berries <= 0) {
      b.regrowT -= dt;
      if (b.regrowT <= 0) b.berries = 2;
    }
  }

  // Wolves.
  for (const w of state.wolves) {
    if (w.dead) continue;
    w.attackCd = Math.max(0, w.attackCd - dt);
    const d = dist(p.x, p.y, w.x, w.y);
    const fire = nearestLitFire(state, w.x, w.y);
    const fireClose = fire && fire.d < WOLF.fireKeepOff;
    if (w.state === 'flee') {
      const away = Math.atan2(w.y - p.y, w.x - p.x);
      w.x += Math.cos(away) * WOLF.speed * 1.1 * dt;
      w.y += Math.sin(away) * WOLF.speed * 1.1 * dt;
      if (dist(w.x, w.y, p.x, p.y) > 700 || w.x < 0 || w.y < 0 || w.x > WORLD.width || w.y > WORLD.height) w.dead = true;
      continue;
    }
    if (fireClose) {
      // Pace at the edge of the firelight, then give up.
      w.fireT += dt;
      const ang = Math.atan2(w.y - fire.fire.y, w.x - fire.fire.x);
      const tx = fire.fire.x + Math.cos(ang) * (WOLF.fireKeepOff + 12);
      const ty = fire.fire.y + Math.sin(ang) * (WOLF.fireKeepOff + 12);
      const td = dist(w.x, w.y, tx, ty);
      if (td > 4) {
        w.x += ((tx - w.x) / td) * WOLF.speed * 0.7 * dt;
        w.y += ((ty - w.y) / td) * WOLF.speed * 0.7 * dt;
      }
      if (w.fireT > WOLF.giveUpSeconds) {
        w.state = 'flee';
        state.stats.wolvesDriven += 1;
        addFloater(state, w.x, w.y - 26, 'The fire drives it off!', '#ffd27a');
        state.sfx.push('whine');
      }
      continue;
    }
    w.fireT = 0;
    // Hunt: chase the player, with a little weaving so packs do not stack.
    // Hold at attack range instead of piling onto the player's exact spot.
    const ang = Math.atan2(p.y - w.y, p.x - w.x) + Math.sin(state.time * 1.7 + w.seedPhase) * 0.25;
    if (d > PLAYER.radius + WOLF.radius + 4) {
      w.x += Math.cos(ang) * WOLF.speed * dt;
      w.y += Math.sin(ang) * WOLF.speed * dt;
    }
    if (d < PLAYER.radius + WOLF.radius + 6 && w.attackCd <= 0) {
      w.attackCd = WOLF.attackCooldown;
      p.hp -= WOLF.damage;
      p.hurtT = 0.5;
      state.shake = Math.min(1, state.shake + 0.6);
      burst(state, p.x, p.y, '#ff5f5f', 12, 150);
      addFloater(state, p.x, p.y - 30, `-${WOLF.damage} HP`, '#ff8a8a');
      state.sfx.push('hurt');
      say(state, 'A wolf bites you! Swing your axe (Space) or get to the fire!');
    }
  }
  state.wolves = state.wolves.filter((w) => !w.dead);

  // Particles and floaters.
  for (const pt of state.particles) {
    pt.life -= dt;
    pt.x += pt.vx * dt;
    pt.y += pt.vy * dt;
    pt.vy += 60 * dt;
  }
  state.particles = state.particles.filter((pt) => pt.life > 0);
  for (const f of state.floaters) {
    f.life -= dt;
    f.y -= 26 * dt;
  }
  state.floaters = state.floaters.filter((f) => f.life > 0);
  state.shake = Math.max(0, state.shake - dt * 2.2);

  // Campfire embers drift up, always — the vale breathes.
  if (state.rngs.fx() < dt * 6) {
    for (const s of state.structures) {
      if (s.kind === 'campfire' && s.lit && state.rngs.fx() < 0.5) {
        state.particles.push({
          x: s.x + (state.rngs.fx() - 0.5) * 22, y: s.y - 6,
          vx: (state.rngs.fx() - 0.5) * 14, vy: -34 - state.rngs.fx() * 30,
          life: 0.9, max: 0.9, color: '#ffb347', size: 2.5,
        });
      }
    }
  }

  if (p.hp <= 0) {
    p.hp = 0;
    state.over = true;
    state.screen = 'over';
    state.overReason = `Wren fell on Night ${state.nightNumber} of the Ashen Vale.`;
    state.sfx.push('gameover');
    return EVENT_OVER;
  }
  return 0;
}

/** Score shown on the game-over screen and in the HUD. */
export function scoreOf(state) {
  return state.stats.wood * 10 + state.stats.gathered * 5 + state.stats.kills * 50
    + state.stats.wolvesDriven * 25 + state.structures.length * 40 + (state.day - 1) * 100;
}
