// Staged screenshot scenes for Emberkeeper's Vale. Each scene plays the real
// rules forward from a fresh world for a fixed number of fixed steps, steered
// by a simple autopilot, so the frame is what a short game really looks like
// and the same seed always gives the same frame.
//
// Scenes: day (late morning, gathering + campfire built), dusk (the pack
// arrives as the light dies), night (deep night, firelight vs wolves),
// dawn (morning after Night 1: palisade, cooked meat, a wolf driven off).
import { STEP } from './config.js';
import { isNight } from './world.js';

const SAMPLE = STEP;

function nearestResource(state) {
  const p = state.player;
  let best = null;
  let bestD = Infinity;
  let bestKind = '';
  const consider = (x, y, kind, ok) => {
    if (!ok) return;
    const d = Math.hypot(x - p.x, y - p.y);
    if (d < bestD) { bestD = d; best = { x, y }; bestKind = kind; }
  };
  for (const t of state.trees) consider(t.x, t.y, 'tree', t.alive);
  for (const s of state.stones) consider(s.x, s.y, 'stone', s.alive);
  for (const b of state.bushes) consider(b.x, b.y, 'bush', b.berries > 0);
  return best === null ? null : { ...best, kind: bestKind, d: bestD };
}

function nearestWolf(state) {
  const p = state.player;
  let best = null;
  let bestD = Infinity;
  for (const w of state.wolves) {
    const d = Math.hypot(w.x - p.x, w.y - p.y);
    if (d < bestD) { bestD = d; best = w; }
  }
  return best === null ? null : { wolf: best, d: bestD };
}

function nearestFire(state) {
  const p = state.player;
  let best = null;
  let bestD = Infinity;
  for (const s of state.structures) {
    if (s.kind !== 'campfire') continue;
    const d = Math.hypot(s.x - p.x, s.y - p.y);
    if (d < bestD) { bestD = d; best = s; }
  }
  return best === null ? null : { fire: best, d: bestD };
}

function toward(state, x, y) {
  const p = state.player;
  const dx = x - p.x;
  const dy = y - p.y;
  const d = Math.hypot(dx, dy);
  // On top of the target, stand still: normalising a ~0 vector spins the
  // facing at random, which makes the axe arc whiff.
  if (d < 8) return { mx: 0, my: 0 };
  return { mx: dx / d, my: dy / d };
}

/** One autopilot decision for this tick. Same input shape as the keyboard. */
export function autopilot(state) {
  const p = state.player;
  const inv = p.inv;
  const wolf = nearestWolf(state);
  const fire = nearestFire(state);

  // A wolf in axe range — but only fight it when the odds are fair: one or
  // two wolves, or the player already standing in the firelight. Against a
  // pack in the open, the right move is always the fire (next branch).
  const nearFire = fire && fire.d < 70;
  if (wolf && wolf.d < 78 && (!fire || nearFire || state.wolves.length <= 2)) {
    const mv = toward(state, wolf.wolf.x, wolf.wolf.y);
    return { ...mv, interact: false, attack: true, craft: null };
  }
  // Outnumbered (or night): get to the firelight. Wolves keep 150 paces off
  // a lit campfire, so the fire is the only safe place — day or night.
  if (state.wolves.length > 0 && fire && fire.d > 60) {
    const mv = toward(state, fire.fire.x, fire.fire.y);
    return { ...mv, interact: false, attack: false, craft: null };
  }
  // Night with a fire: get to the firelight FIRST — wolves keep 150 paces
  // off a lit campfire, so the fire is the only safe place. Chasing wolves
  // out of the light is how ember-keepers die.
  if (isNight(state.timeOfDay) && fire && fire.d > 60) {
    const mv = toward(state, fire.fire.x, fire.fire.y);
    return { ...mv, interact: false, attack: false, craft: null };
  }
  // Crafting, in priority order: fire first, then a wall, then cook dinner.
  const hasFire = state.structures.some((s) => s.kind === 'campfire');
  const hasWall = state.structures.some((s) => s.kind === 'palisade');
  if (!hasFire && inv.wood >= 5 && inv.stone >= 2) return { mx: 0, my: 0, interact: false, attack: false, craft: '1' };
  if (hasFire && !hasWall && inv.wood >= 4) return { mx: 0, my: 0, interact: false, attack: false, craft: '2' };
  if (inv.meat >= 1 && fire && fire.d < 130) return { mx: 0, my: 0, interact: false, attack: false, craft: '4' };
  // Home range: never wander more than ~520px from the campfire. The fire
  // is the only safe place at night, and a long walk back is a death walk.
  if (fire && fire.d > 520) {
    const mv = toward(state, fire.fire.x, fire.fire.y);
    return { ...mv, interact: false, attack: false, craft: null };
  }
  // Night: hold by the fire. Gathering in the dark is how ember-keepers die;
  // the wolves own everything past the firelight until dawn.
  if (isNight(state.timeOfDay) && fire) {
    return { mx: 0, my: 0, interact: false, attack: false, craft: null };
  }
  // Otherwise gather the nearest thing.
  const res = nearestResource(state);
  if (!res) return { mx: 0, my: 0, interact: false, attack: false, craft: null };
  if (res.d < 58) return { mx: 0, my: 0, interact: true, attack: false, craft: null };
  const mv = toward(state, res.x, res.y);
  return { ...mv, interact: false, attack: false, craft: null };
}

const SCENES = {
  day: { seed: 7, seconds: 55 }, // tod 0.447, late afternoon, scout prowling
  dusk: { seed: 7, seconds: 66 }, // tod 0.52, light dying, the pack arriving
  night: { seed: 7, seconds: 108 }, // tod 0.80, deep night, firelight vs wolves
  dawn: { seed: 11, seconds: 138.5 }, // tod 0.003 day 2, wolves just driven off
};

/**
 * Set `world` to the named scene (day, dusk, night, dawn; anything else is day)
 * by playing the real rules forward, and return the screen to draw over it.
 */
export function stageShot(name, world, stepFn) {
  const scene = SCENES[name] || SCENES.day;
  world.reset(scene.seed);
  const steps = Math.round(scene.seconds / SAMPLE);
  for (let i = 0; i < steps; i += 1) {
    if (world.state.over) break;
    stepFn(world.state, SAMPLE, autopilot(world.state));
  }
  return { screen: 'play' };
}
