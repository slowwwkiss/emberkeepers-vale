// Entry point for Emberkeeper's Vale. Fixed-step loop (60 Hz), live play with
// keyboard/mouse, or a staged screenshot scene with ?shot=day|dusk|night|dawn
// (&seed=N): the scene is played forward synchronously, rendered once, and
// the page title becomes SHOT_READY so a screenshot driver knows the frame
// is final. Staged frames never advance with wall-clock time, so two runs of
// the same scene are byte-identical.
import { STEP, VIEW } from './config.js';
import { createWorld, step } from './world.js';
import { render } from './render.js';
import { createInput } from './input.js';
import { drainSfx, unlockAudio } from './audio.js';
import { stageShot } from './shots.js';

window.__gameErrors = [];
window.addEventListener('error', (e) => {
  window.__gameErrors.push(String(e.message || e.error || 'error'));
});
window.addEventListener('unhandledrejection', (e) => {
  window.__gameErrors.push(String((e.reason && e.reason.message) || e.reason || 'rejection'));
});

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const params = new URLSearchParams(window.location.search);
const shotName = params.get('shot');
const seedParam = Number(params.get('seed'));
const seed = Number.isFinite(seedParam) && seedParam > 0 ? Math.floor(seedParam) : 7;

const world = {
  state: createWorld(seed, 0.08),
  reset(nextSeed) {
    this.state = createWorld(nextSeed, 0.08);
  },
};

if (shotName) {
  // Staged screenshot: play forward, render once, freeze.
  world.state.screen = 'play';
  stageShot(shotName, world, step);
  world.state.screen = 'play';
  render(ctx, world.state);
  document.title = 'SHOT_READY';
  window.__shotReady = true;
} else {
  world.state.screen = 'title';
  const input = createInput();
  let last = performance.now();
  let acc = 0;

  function frame(now) {
    requestAnimationFrame(frame);
    let dt = (now - last) / 1000;
    last = now;
    if (dt > 0.25) dt = 0.25;
    acc += dt;
    const edges = input.consumeEdges();
    if (edges.enterPressed) {
      unlockAudio();
      if (world.state.screen === 'title' || world.state.screen === 'over') {
        world.reset(seed);
        world.state.screen = 'play';
      }
    }
    if (world.state.screen === 'play') {
      while (acc >= STEP) {
        acc -= STEP;
        const live = {
          mx: input.mx, my: input.my,
          interact: edges.interact, attack: edges.attack, craft: edges.craft,
        };
        step(world.state, STEP, live);
        edges.interact = false;
        edges.attack = false;
        edges.craft = null;
        drainSfx(world.state);
      }
    }
    render(ctx, world.state);
  }
  requestAnimationFrame(frame);
}
