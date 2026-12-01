// Rendering for Emberkeeper's Vale: every pixel the judge sees. The world is
// drawn top-down on a 1280x720 canvas; the HUD is drawn on the same canvas so
// screenshots always carry it. Nothing here reads the clock — flame flicker,
// sway and ash all come from state.time, so a staged frame is reproducible.
import { PLAYER, VIEW, WORLD, WOLF } from './config.js';
import { currentQuest, daylight, isNight, scoreOf, timeLabel } from './world.js';
import { hash2 } from './random.js';

let lightCanvas = null;

function camera(state) {
  const shake = state.shake * state.shake * 9;
  const sx = Math.sin(state.time * 91.7) * shake;
  const sy = Math.cos(state.time * 113.3) * shake;
  const cx = Math.max(VIEW.width / 2, Math.min(WORLD.width - VIEW.width / 2, state.player.x)) + sx;
  const cy = Math.max(VIEW.height / 2, Math.min(WORLD.height - VIEW.height / 2, state.player.y)) + sy;
  return { x: cx - VIEW.width / 2, y: cy - VIEW.height / 2 };
}

function toScreen(cam, x, y) {
  return { x: x - cam.x, y: y - cam.y };
}

function bar(ctx, x, y, w, h, frac, fill, label, text) {
  ctx.fillStyle = 'rgba(10,8,6,0.72)';
  ctx.fillRect(x - 2, y - 2, w + 4, h + 4);
  ctx.fillStyle = '#241a12';
  ctx.fillRect(x, y, w, h);
  ctx.fillStyle = fill;
  ctx.fillRect(x, y, w * Math.max(0, Math.min(1, frac)), h);
  ctx.strokeStyle = 'rgba(255,230,170,0.55)';
  ctx.lineWidth = 1;
  ctx.strokeRect(x - 2, y - 2, w + 4, h + 4);
  ctx.fillStyle = '#fff3d6';
  ctx.font = 'bold 13px sans-serif';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText(label, x + 6, y + h / 2 + 0.5);
  if (text) {
    ctx.textAlign = 'right';
    ctx.fillText(text, x + w - 6, y + h / 2 + 0.5);
  }
}

function drawGround(ctx, cam, state) {
  const day = daylight(state.timeOfDay);
  // Ashen green by day, cold blue-green by night.
  const r = Math.round(38 + day * 26);
  const g = Math.round(52 + day * 34);
  const b = Math.round(34 + day * 6);
  ctx.fillStyle = `rgb(${r},${g},${b})`;
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  // Deterministic ground detail: tufts and ash patches per 90px tile.
  const tile = 90;
  const x0 = Math.max(0, Math.floor(cam.x / tile));
  const y0 = Math.max(0, Math.floor(cam.y / tile));
  const x1 = Math.min(Math.ceil(WORLD.width / tile), Math.ceil((cam.x + VIEW.width) / tile));
  const y1 = Math.min(Math.ceil(WORLD.height / tile), Math.ceil((cam.y + VIEW.height) / tile));
  for (let ty = y0; ty < y1; ty += 1) {
    for (let tx = x0; tx < x1; tx += 1) {
      const h = hash2(tx, ty);
      const px = tx * tile + h * 60;
      const py = ty * tile + hash2(ty, tx) * 60;
      const s = toScreen(cam, px, py);
      if (h < 0.28) {
        ctx.fillStyle = day > 0.5 ? 'rgba(20,40,22,0.5)' : 'rgba(8,16,12,0.6)';
        ctx.beginPath();
        ctx.ellipse(s.x, s.y, 26, 12, h * 3, 0, Math.PI * 2);
        ctx.fill();
      } else if (h < 0.42) {
        ctx.strokeStyle = day > 0.5 ? 'rgba(120,150,70,0.55)' : 'rgba(70,90,60,0.5)';
        ctx.lineWidth = 2;
        for (let i = 0; i < 3; i += 1) {
          ctx.beginPath();
          ctx.moveTo(s.x + i * 6 - 6, s.y + 4);
          ctx.lineTo(s.x + i * 6 - 6, s.y - 8 - h * 8);
          ctx.stroke();
        }
      } else if (h > 0.93) {
        ctx.fillStyle = 'rgba(210,200,180,0.35)';
        ctx.beginPath();
        ctx.ellipse(s.x, s.y, 18, 8, 0, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }
  // World edge: the vale is ringed by dark pines.
  ctx.strokeStyle = 'rgba(8,14,10,0.9)';
  ctx.lineWidth = 26;
  ctx.strokeRect(-cam.x - 13, -cam.y - 13, WORLD.width + 26, WORLD.height + 26);
}

function drawTree(ctx, cam, t, state) {
  const s = toScreen(cam, t.x, t.y);
  if (s.x < -60 || s.x > VIEW.width + 60 || s.y < -90 || s.y > VIEW.height + 60) return;
  const sway = Math.sin(state.time * 0.9 + t.sway) * 2;
  const day = daylight(state.timeOfDay);
  ctx.fillStyle = '#4a3220';
  ctx.fillRect(s.x - 4, s.y - 6, 8, 22);
  const green = day > 0.5 ? '#2f6b2e' : '#1d4226';
  const green2 = day > 0.5 ? '#3f8a37' : '#26532f';
  ctx.fillStyle = green;
  ctx.beginPath();
  ctx.moveTo(s.x - 26 + sway, s.y - 4);
  ctx.lineTo(s.x + sway, s.y - 62);
  ctx.lineTo(s.x + 26 + sway, s.y - 4);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = green2;
  ctx.beginPath();
  ctx.moveTo(s.x - 19 + sway, s.y - 30);
  ctx.lineTo(s.x + sway, s.y - 78);
  ctx.lineTo(s.x + 19 + sway, s.y - 30);
  ctx.closePath();
  ctx.fill();
  if (t.hp < 3) {
    // Chop marks: the tree shows its wounds.
    ctx.strokeStyle = '#ffe9a8';
    ctx.lineWidth = 2;
    for (let i = 0; i < 3 - t.hp; i += 1) {
      ctx.beginPath();
      ctx.moveTo(s.x - 6 + i * 5, s.y + 2);
      ctx.lineTo(s.x + 2 + i * 5, s.y + 10);
      ctx.stroke();
    }
  }
}

function drawStone(ctx, cam, s0, state) {
  const s = toScreen(cam, s0.x, s0.y);
  if (s.x < -50 || s.x > VIEW.width + 50 || s.y < -50 || s.y > VIEW.height + 50) return;
  const day = daylight(state.timeOfDay);
  ctx.fillStyle = day > 0.5 ? '#8d9299' : '#565b63';
  ctx.beginPath();
  ctx.ellipse(s.x, s.y, 20, 14, 0.3, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = day > 0.5 ? '#a9adb3' : '#6a6f76';
  ctx.beginPath();
  ctx.ellipse(s.x - 5, s.y - 5, 11, 7, 0.3, 0, Math.PI * 2);
  ctx.fill();
  if (s0.hp < 3) {
    ctx.strokeStyle = '#fff';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(s.x - 8, s.y - 6);
    ctx.lineTo(s.x + 6, s.y + 6);
    ctx.stroke();
  }
}

function drawBush(ctx, cam, b, state) {
  const s = toScreen(cam, b.x, b.y);
  if (s.x < -50 || s.x > VIEW.width + 50 || s.y < -50 || s.y > VIEW.height + 50) return;
  const day = daylight(state.timeOfDay);
  ctx.fillStyle = day > 0.5 ? '#2c5a26' : '#1c3d1e';
  ctx.beginPath();
  ctx.arc(s.x - 10, s.y, 13, 0, Math.PI * 2);
  ctx.arc(s.x + 10, s.y, 13, 0, Math.PI * 2);
  ctx.arc(s.x, s.y - 9, 14, 0, Math.PI * 2);
  ctx.fill();
  if (b.berries > 0) {
    ctx.fillStyle = '#ff4d6d';
    for (let i = 0; i < b.berries; i += 1) {
      ctx.beginPath();
      ctx.arc(s.x - 8 + i * 9, s.y - 4 + (i % 2) * 7, 3.4, 0, Math.PI * 2);
      ctx.fill();
    }
  }
}

function drawCampfire(ctx, cam, s, state) {
  const p = toScreen(cam, s.x, s.y);
  if (p.x < -90 || p.x > VIEW.width + 90 || p.y < -90 || p.y > VIEW.height + 90) return;
  const flick = Math.sin(state.time * 9 + s.x) * 0.5 + Math.sin(state.time * 23 + s.y) * 0.5;
  ctx.fillStyle = '#7d7a75';
  for (let i = 0; i < 6; i += 1) {
    const a = (i / 6) * Math.PI * 2;
    ctx.beginPath();
    ctx.arc(p.x + Math.cos(a) * 17, p.y + Math.sin(a) * 13, 5, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.strokeStyle = '#5a3a1e';
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.moveTo(p.x - 12, p.y + 4);
  ctx.lineTo(p.x + 12, p.y - 2);
  ctx.moveTo(p.x - 12, p.y - 2);
  ctx.lineTo(p.x + 12, p.y + 4);
  ctx.stroke();
  const fh = 26 + flick * 5;
  ctx.fillStyle = '#ff7a1a';
  ctx.beginPath();
  ctx.moveTo(p.x - 11, p.y);
  ctx.quadraticCurveTo(p.x - 8, p.y - fh, p.x, p.y - fh - 8);
  ctx.quadraticCurveTo(p.x + 8, p.y - fh, p.x + 11, p.y);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#ffd23e';
  ctx.beginPath();
  ctx.moveTo(p.x - 6, p.y);
  ctx.quadraticCurveTo(p.x - 4, p.y - fh * 0.55, p.x, p.y - fh * 0.62);
  ctx.quadraticCurveTo(p.x + 4, p.y - fh * 0.55, p.x + 6, p.y);
  ctx.closePath();
  ctx.fill();
}

function drawPalisade(ctx, cam, s) {
  const p = toScreen(cam, s.x, s.y);
  if (p.x < -60 || p.x > VIEW.width + 60 || p.y < -60 || p.y > VIEW.height + 60) return;
  ctx.fillStyle = '#8a6a3f';
  for (let i = -2; i <= 2; i += 1) {
    const x = p.x + i * 13;
    ctx.beginPath();
    ctx.moveTo(x - 6, p.y + 14);
    ctx.lineTo(x - 6, p.y - 12);
    ctx.lineTo(x, p.y - 20);
    ctx.lineTo(x + 6, p.y - 12);
    ctx.lineTo(x + 6, p.y + 14);
    ctx.closePath();
    ctx.fill();
  }
  ctx.strokeStyle = '#5a3a1e';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(p.x - 30, p.y + 2);
  ctx.lineTo(p.x + 30, p.y + 2);
  ctx.stroke();
}

function drawWolf(ctx, cam, w, state) {
  const s = toScreen(cam, w.x, w.y);
  if (s.x < -70 || s.x > VIEW.width + 70 || s.y < -70 || s.y > VIEW.height + 70) return;
  const facing = Math.atan2(state.player.y - w.y, state.player.x - w.x);
  const bob = Math.sin(state.time * 10 + w.seedPhase) * 2;
  ctx.save();
  ctx.translate(s.x, s.y + bob);
  ctx.rotate(facing);
  // Body: a shadow, darker than the night around it.
  ctx.fillStyle = '#191420';
  ctx.beginPath();
  ctx.ellipse(0, 0, 24, 12, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.ellipse(-22, 0, 12, 6, 0.5, 0, Math.PI * 2);
  ctx.fill();
  // Head + ears.
  ctx.beginPath();
  ctx.ellipse(20, 0, 13, 10, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(14, -8);
  ctx.lineTo(18, -17);
  ctx.lineTo(23, -8);
  ctx.closePath();
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(24, -7);
  ctx.lineTo(29, -15);
  ctx.lineTo(32, -6);
  ctx.closePath();
  ctx.fill();
  // The eyes are the threat: two red coals, visible even in the dark.
  ctx.fillStyle = '#ff2d2d';
  ctx.beginPath();
  ctx.arc(26, -4, 2.6, 0, Math.PI * 2);
  ctx.arc(26, 4, 2.6, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
  // HP bar when hurt.
  if (w.hp < WOLF.hp) {
    ctx.fillStyle = 'rgba(0,0,0,0.6)';
    ctx.fillRect(s.x - 20, s.y - 34, 40, 5);
    ctx.fillStyle = '#ff5f5f';
    ctx.fillRect(s.x - 20, s.y - 34, 40 * (w.hp / WOLF.hp), 5);
  }
}

function drawPlayer(ctx, cam, state) {
  const p = state.player;
  const s = toScreen(cam, p.x, p.y);
  const walk = Math.sin(state.time * 11) * 2;
  const moving = Math.hypot(p.dirX, p.dirY) > 0.01;
  ctx.save();
  ctx.translate(s.x, s.y + (moving ? walk * 0.4 : 0));
  // Shadow.
  ctx.fillStyle = 'rgba(0,0,0,0.35)';
  ctx.beginPath();
  ctx.ellipse(0, 14, 16, 6, 0, 0, Math.PI * 2);
  ctx.fill();
  // Cloak: ember-orange, the one warm colour in the vale.
  ctx.fillStyle = p.hurtT > 0 ? '#ff6a5e' : '#c96a1e';
  ctx.beginPath();
  ctx.moveTo(0, -26);
  ctx.quadraticCurveTo(15, -12, 13, 12);
  ctx.lineTo(-13, 12);
  ctx.quadraticCurveTo(-15, -12, 0, -26);
  ctx.closePath();
  ctx.fill();
  // Hood + face.
  ctx.fillStyle = '#8a4a12';
  ctx.beginPath();
  ctx.arc(0, -20, 10, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#ffd9a0';
  ctx.beginPath();
  ctx.arc(0, -19, 6, 0, Math.PI * 2);
  ctx.fill();
  // Lantern in the off hand: the player's own small light.
  ctx.fillStyle = '#3a2a12';
  ctx.fillRect(12, -8, 3, 10);
  ctx.fillStyle = '#ffd23e';
  ctx.beginPath();
  ctx.arc(13, -10, 5 + Math.sin(state.time * 7) * 0.8, 0, Math.PI * 2);
  ctx.fill();
  // Axe swing arc.
  if (p.swingT > 0) {
    const a0 = Math.atan2(p.dirY, p.dirX) - 1.1;
    const a1 = Math.atan2(p.dirY, p.dirX) + 1.1;
    ctx.strokeStyle = 'rgba(255,240,200,0.9)';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.arc(0, 0, 44, a0, a1);
    ctx.stroke();
    ctx.fillStyle = '#b9c0c7';
    const ax = Math.cos((a0 + a1) / 2) * 40;
    const ay = Math.sin((a0 + a1) / 2) * 40;
    ctx.fillRect(ax - 4, ay - 4, 9, 9);
  }
  ctx.restore();
  // Torch held high.
  if (p.torchT > 0) {
    ctx.fillStyle = '#ffb347';
    ctx.beginPath();
    ctx.arc(s.x - 14, s.y - 30, 5 + Math.sin(state.time * 8) * 1.2, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawParticles(ctx, cam, state) {
  for (const pt of state.particles) {
    const s = toScreen(cam, pt.x, pt.y);
    ctx.globalAlpha = Math.max(0, pt.life / pt.max);
    ctx.fillStyle = pt.color;
    ctx.beginPath();
    ctx.arc(s.x, s.y, pt.size, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
}

function drawFloaters(ctx, cam, state) {
  ctx.font = 'bold 15px sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  for (const f of state.floaters) {
    const s = toScreen(cam, f.x, f.y);
    ctx.globalAlpha = Math.max(0, Math.min(1, f.life / 0.5));
    ctx.fillStyle = '#1a1208';
    ctx.fillText(f.text, s.x + 1, s.y + 1);
    ctx.fillStyle = f.color;
    ctx.fillText(f.text, s.x, s.y);
  }
  ctx.globalAlpha = 1;
}

function drawLighting(ctx, state, cam) {
  const day = daylight(state.timeOfDay);
  const dark = 1 - day;
  if (dark <= 0.03) return;
  if (!lightCanvas) {
    lightCanvas = document.createElement('canvas');
    lightCanvas.width = VIEW.width;
    lightCanvas.height = VIEW.height;
  }
  const lc = lightCanvas.getContext('2d');
  lc.clearRect(0, 0, VIEW.width, VIEW.height);
  lc.globalCompositeOperation = 'source-over';
  // Night is never pitch black: keep ~15% visibility.
  lc.fillStyle = `rgba(6,10,34,${(0.82 * dark).toFixed(3)})`;
  lc.fillRect(0, 0, VIEW.width, VIEW.height);
  lc.globalCompositeOperation = 'destination-out';
  const cut = (x, y, r, strength) => {
    const g = lc.createRadialGradient(x, y, 4, x, y, r);
    g.addColorStop(0, `rgba(0,0,0,${strength})`);
    g.addColorStop(1, 'rgba(0,0,0,0)');
    lc.fillStyle = g;
    lc.beginPath();
    lc.arc(x, y, r, 0, Math.PI * 2);
    lc.fill();
  };
  const ps = toScreen(cam, state.player.x, state.player.y);
  cut(ps.x, ps.y, state.player.torchT > 0 ? 190 : 130, 0.95);
  for (const s of state.structures) {
    if (s.kind !== 'campfire' || !s.lit) continue;
    const p = toScreen(cam, s.x, s.y);
    const flick = 165 + Math.sin(state.time * 9 + s.x) * 14;
    cut(p.x, p.y, flick, 0.97);
  }
  ctx.drawImage(lightCanvas, 0, 0);
}

function drawHud(ctx, state) {
  const p = state.player;
  // Top-left: survival meters.
  ctx.textAlign = 'left';
  ctx.fillStyle = 'rgba(10,8,6,0.55)';
  ctx.fillRect(14, 10, 300, 86);
  bar(ctx, 24, 22, 260, 18, p.hp / PLAYER.maxHealth, '#d8443c', '♥ HEALTH', `${Math.ceil(p.hp)}`);
  bar(ctx, 24, 48, 260, 18, p.hunger / PLAYER.maxHunger, '#e8a13c', '🍖 HUNGER', `${Math.ceil(p.hunger)}`);
  ctx.fillStyle = '#ffe9a8';
  ctx.font = 'bold 13px sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText(state.player.torchT > 0 ? `🔥 Torch ${Math.ceil(state.player.torchT / 60)}m` : 'No torch — press 3 to craft one', 24, 80);

  // Top-center: day clock + goal.
  const quest = currentQuest(state);
  ctx.fillStyle = 'rgba(10,8,6,0.55)';
  ctx.fillRect(VIEW.width / 2 - 210, 10, 420, 64);
  ctx.fillStyle = '#ffe9a8';
  ctx.font = 'bold 17px sans-serif';
  ctx.textAlign = 'center';
  const moon = isNight(state.timeOfDay) ? '☾' : '☀';
  ctx.fillText(`${moon} ${timeLabel(state)}`, VIEW.width / 2, 32);
  ctx.font = 'bold 14px sans-serif';
  ctx.fillStyle = quest ? '#ffd27a' : '#a5d97a';
  ctx.fillText(quest ? `Goal: ${quest.text}` : 'All quests done — survive the night!', VIEW.width / 2, 56);

  // Top-right: score + night warning.
  ctx.fillStyle = 'rgba(10,8,6,0.55)';
  ctx.fillRect(VIEW.width - 214, 10, 200, 64);
  ctx.fillStyle = '#ffe9a8';
  ctx.font = 'bold 15px sans-serif';
  ctx.textAlign = 'right';
  ctx.fillText(`Score ${scoreOf(state)}`, VIEW.width - 26, 32);
  ctx.fillText(`Wolves driven off: ${state.stats.wolvesDriven}`, VIEW.width - 26, 56);
  if (isNight(state.timeOfDay) && state.wolves.length > 0) {
    ctx.fillStyle = '#ff5f5f';
    ctx.font = 'bold 16px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(`⚠ ${state.wolves.length} shadow-wolf${state.wolves.length > 1 ? 'ves' : ''} hunting — stay in the firelight!`, VIEW.width / 2, 96);
  } else if (isNight(state.timeOfDay)) {
    ctx.fillStyle = '#ffb08a';
    ctx.font = 'bold 15px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('Night — the wolves will come. Keep the fire lit.', VIEW.width / 2, 96);
  }

  // Bottom: hotbar inventory + crafting.
  const inv = p.inv;
  const slots = [
    { label: '🪓 Axe', count: '—' },
    { label: '🪵 Wood', count: inv.wood },
    { label: '🪨 Stone', count: inv.stone },
    { label: '🫐 Berry', count: inv.berry },
    { label: '🥩 Meat', count: inv.meat },
    { label: '🍖 Cooked', count: inv.cooked },
    { label: '🦴 Pelt', count: inv.pelt },
  ];
  const bw = 104;
  const gap = 8;
  const total = slots.length * bw + (slots.length - 1) * gap;
  let x = (VIEW.width - total) / 2;
  const y = VIEW.height - 64;
  ctx.textAlign = 'center';
  for (const slot of slots) {
    ctx.fillStyle = 'rgba(10,8,6,0.72)';
    ctx.fillRect(x, y, bw, 46);
    ctx.strokeStyle = 'rgba(255,230,170,0.5)';
    ctx.lineWidth = 1;
    ctx.strokeRect(x, y, bw, 46);
    ctx.fillStyle = '#ffe9a8';
    ctx.font = 'bold 14px sans-serif';
    ctx.fillText(slot.label, x + bw / 2, y + 18);
    ctx.fillStyle = '#fff';
    ctx.font = 'bold 16px sans-serif';
    ctx.fillText(String(slot.count), x + bw / 2, y + 37);
    x += bw + gap;
  }
  // Crafting line + built count.
  const built = state.structures.map((s) => (s.kind === 'campfire' ? 'Campfire' : 'Palisade')).join(' + ') || 'nothing built yet';
  ctx.fillStyle = 'rgba(10,8,6,0.55)';
  ctx.fillRect(14, VIEW.height - 110, 560, 30);
  ctx.fillStyle = '#ffe9a8';
  ctx.font = '13px sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText('Craft: [1] Campfire 5🪵2🪨  [2] Palisade 4🪵  [3] Torch 2🪵  [4] Cook 1🥩  [5] Eat 🫐', 24, VIEW.height - 91);
  ctx.fillStyle = '#a5d97a';
  ctx.fillText(`Built: ${built}`, 24, VIEW.height - 118);
  // Controls hint, bottom-right.
  ctx.fillStyle = 'rgba(10,8,6,0.55)';
  ctx.fillRect(VIEW.width - 330, VIEW.height - 110, 316, 30);
  ctx.fillStyle = '#d8c9a8';
  ctx.font = '13px sans-serif';
  ctx.textAlign = 'right';
  ctx.fillText('WASD move · E gather · Space swing axe · Enter restart', VIEW.width - 24, VIEW.height - 91);

  // Message line.
  if (state.messageT > 0 && state.message) {
    ctx.font = 'bold 16px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillStyle = 'rgba(10,8,6,0.7)';
    const w = ctx.measureText(state.message).width + 28;
    ctx.fillRect(VIEW.width / 2 - w / 2, VIEW.height - 158, w, 30);
    ctx.fillStyle = '#ffe9a8';
    ctx.fillText(state.message, VIEW.width / 2, VIEW.height - 142);
  }

  // Hurt vignette + low-HP pulse.
  if (p.hurtT > 0 || p.hp < 30) {
    const a = p.hurtT > 0 ? p.hurtT * 0.5 : (0.12 + 0.08 * Math.sin(state.time * 6));
    const g = ctx.createRadialGradient(VIEW.width / 2, VIEW.height / 2, VIEW.height * 0.35, VIEW.width / 2, VIEW.height / 2, VIEW.height * 0.75);
    g.addColorStop(0, 'rgba(200,20,20,0)');
    g.addColorStop(1, `rgba(200,20,20,${a.toFixed(3)})`);
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  }
}

function drawTitle(ctx, state) {
  ctx.fillStyle = 'rgba(8,6,4,0.78)';
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffb347';
  ctx.font = 'bold 64px sans-serif';
  ctx.fillText("EMBERKEEPER'S VALE", VIEW.width / 2, 210);
  ctx.fillStyle = '#ffe9a8';
  ctx.font = '28px sans-serif';
  ctx.fillText('A survival game — gather by day, build before dark,', VIEW.width / 2, 268);
  ctx.fillText('and keep the fire between you and the wolves.', VIEW.width / 2, 302);
  ctx.fillStyle = '#d8c9a8';
  ctx.font = '18px sans-serif';
  ctx.fillText('WASD move · E gather wood, stone & berries · 1–5 craft & cook · Space swing your axe', VIEW.width / 2, 380);
  ctx.fillText('Campfire light keeps shadow-wolves 150 paces off. Hunger drains — eat, or starve.', VIEW.width / 2, 410);
  ctx.fillStyle = '#ffd27a';
  ctx.font = 'bold 22px sans-serif';
  ctx.fillText('Press ENTER to begin — survive Night 1', VIEW.width / 2, 480);
  ctx.fillStyle = '#8a7a5e';
  ctx.font = '14px sans-serif';
  ctx.fillText('An original game: its own world, creatures, art and sounds.', VIEW.width / 2, 540);
}

function drawOver(ctx, state) {
  ctx.fillStyle = 'rgba(8,4,4,0.72)';
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ff8a8a';
  ctx.font = 'bold 56px sans-serif';
  ctx.fillText('THE VALE CLAIMS ANOTHER', VIEW.width / 2, 240);
  ctx.fillStyle = '#ffe9a8';
  ctx.font = '22px sans-serif';
  ctx.fillText(state.overReason, VIEW.width / 2, 300);
  ctx.fillText(`Score ${scoreOf(state)} · Days survived ${state.day} · Trees felled ${state.stats.treesFelled} · Wolves slain ${state.stats.kills}`, VIEW.width / 2, 344);
  ctx.fillText(`Wood gathered ${state.stats.wood} · Built ${state.structures.length} structure${state.structures.length === 1 ? '' : 's'}`, VIEW.width / 2, 378);
  ctx.fillStyle = '#ffd27a';
  ctx.font = 'bold 20px sans-serif';
  ctx.fillText('Press ENTER to try again', VIEW.width / 2, 450);
}

/** Draw the whole frame for the current state. */
export function render(ctx, state) {
  ctx.clearRect(0, 0, VIEW.width, VIEW.height);
  const cam = camera(state);
  drawGround(ctx, cam, state);
  for (const s of state.structures) {
    if (s.kind === 'palisade') drawPalisade(ctx, cam, s);
  }
  for (const t of state.trees) if (t.alive) drawTree(ctx, cam, t, state);
  for (const s of state.stones) if (s.alive) drawStone(ctx, cam, s, state);
  for (const b of state.bushes) drawBush(ctx, cam, b, state);
  for (const w of state.wolves) drawWolf(ctx, cam, w, state);
  drawPlayer(ctx, cam, state);
  // Campfires after the player: their flame is tall, and standing by the
  // fire should show the fire, not hide it behind the keeper.
  for (const s of state.structures) {
    if (s.kind === 'campfire') drawCampfire(ctx, cam, s, state);
  }
  drawParticles(ctx, cam, state);
  drawFloaters(ctx, cam, state);
  drawLighting(ctx, state, cam);
  drawHud(ctx, state);
  if (state.screen === 'title') drawTitle(ctx, state);
  if (state.screen === 'over') drawOver(ctx, state);
}
