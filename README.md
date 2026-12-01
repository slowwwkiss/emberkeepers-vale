# Emberkeeper's Vale — a survival game

**make.fun competition entry: best-survival-game-20261130-2200**

You are Wren, the last ember-keeper of the Ashen Vale. Gather wood, stone and
berries by day, build a campfire and a palisade before nightfall, and keep the
fire between you and the shadow-wolves that hunt after dark. Hunger drains;
eat berries, or cook the meat of a wolf you drove off at the fire.

## Play

Open `game/index.html` in desktop Chrome (or `node serve.ts`, then
http://localhost:8080).

- **WASD / arrows** — move
- **E** — gather / chop / mine / pick (nearest tree, stone or berry bush)
- **Space / click** — swing your axe
- **1** — Campfire (5 wood + 2 stone): its light keeps wolves 150 paces off
- **2** — Palisade (4 wood): wolves must go around it
- **3** — Torch (2 wood): 6 minutes of light in your hand
- **4** — Cook meat (1 raw meat, near a lit campfire)
- **5** — Eat a berry (+9 hunger)
- **Enter** — start / restart

A full day is 150 seconds. Night brings 2 + night-number shadow-wolves; they
pace at the edge of the firelight and give up after ~16 seconds in it. Resting
by a lit fire slowly mends you. Starving drains your health.

## Screenshots

Staged deterministically with `?shot=<scene>&seed=<n>` (see `shots.json`):
day, dusk, night, dawn. Same seed + same scene = byte-identical frame.

## Structure

- `game/src/config.js` — every tunable number
- `game/src/random.js` — seeded RNG (no bare `Math.random` in game logic)
- `game/src/world.js` — pure game logic, testable headless
- `game/src/render.js` — all drawing, HUD included
- `game/src/input.js` — keyboard + mouse
- `game/src/audio.js` — WebAudio synth SFX, zero audio files
- `game/src/shots.js` — staged scenes + autopilot
- `game/src/main.js` — fixed-step loop

Vanilla canvas 2D, zero libraries, zero network requests. All art, names and
sounds are original — nothing copied from any commercial game.

## Verify

```sh
node serve.ts            # play at http://localhost:8080
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts   # writes out/dossier.json
```

## License

MIT — see LICENSE.
