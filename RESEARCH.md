# RESEARCH.md — Emberkeeper's Vale (best-survival-game-20261130-2200)

## Competition facts (verified live, 1 Dec 2026 ~05:10 WIB)
- Slug: `best-survival-game-20261130-2200`, title "Make the best survival game".
- Prize: $100 total, top 50 paid (1st $20, 2nd $11, 3rd $7, 4th $5, 5th $3, 6–14 $2, 15–50 $1). Free entry.
- Opens 1 Dec 2026 05:00 WIB (2026-11-30T22:00:00Z), deadline 2 Dec 2026 05:00 WIB (2026-12-01T22:00:00Z). 24 hours only.
- Harness: program/v1. Blind rounds; next round cut-off 2026-12-01T04:00:00Z. Final heat: top 200 dev-board entrants, 3 Swiss rounds + top-40 playoff.
- Deliverables: public GitHub repo (created after opening) or source bundle, OSI license, `main.ts` (Node 22) at root, `vendor/makefun-game.ts` copied from the kit unchanged, `game/` static files (index.html plays in desktop Chrome), 3–4 screenshots under `screenshots/` (real renders, ≤256 KiB each, long side ≤1280, short side ≥480), agent transcripts.
- Scorer gates (from kit RULES.txt): game_files (≤993 entries, ≤48 MiB), screenshots (3–4, ≤256 KiB), dossier_matches (dossier.json byte-for-byte what `buildDossier` writes, ≤1.5 MiB), plus a fifth row (structure, judged). No local grade: the server grades every entry.
- No local `grade-local` command exists for program/v1; verification is: serve game/, playtest in headless Chrome (0 console errors), deterministic staged screenshots (run twice, byte-identical), `MAKEFUN_OUTPUT_DIR=out node main.ts` producing a valid dossier, and `node cli/makefun.mjs check` from the kit.

## Kit (downloaded as a file, never a curl|tar pipe)
- `curl -o best-survival-game-20261130-2200-kit.tar.gz https://make.fun/c/best-survival-game-20261130-2200/kit`
- sha256: `b5711441208e482a5d643abc0e8481d169e54a4d1fd3990b775f4175a1774788` (17,068,303 bytes)
- bundle_sha256 in kit.json: `46b7bf839cfb6eb579d54499644ff5ad7cd59cefcc970c9b1eb2e06c68eb545d`
- Kit level files verified against kit.json hashes (RULES.txt, cli/makefun.mjs, competition.yaml, starter/*).
- Starter is "Block Dodger" (dodge falling blocks, catch coins) — a layout demo only, NOT a survival game. Its dossier is byte-for-byte house game #2, so handing it in unchanged plays as that game. This entry is built fresh from the kit's layout, not from the starter's game code: new world, rules, art, names, sounds.

## Judge rubric — verbatim from RULES.txt (judge: z-ai/glm-5.3-flash on OpenRouter, house model "superbot", reasoning high, ≤17,200 output tokens; two calls per pair, one in each slot order; margin 1–5)
Rank by these criteria, the most important first.
1. A complete survival game, shown in screenshots of the game itself: a character on a world with day and night, health and hunger readouts, a small inventory, something gathered and something built, and a threat on screen. An entry that is not a playable game loses to one that is.
2. Fun and depth: gathering that leads to crafting that answers a danger, a day-night rhythm that changes what is safe, and choices that spend one resource to save another.
3. Feel and polish: input that responds, hits and pickups that read instantly, and a camera that shows the danger before it arrives.
4. Look and originality: a world with weather, light and a mood of its own, creatures you can tell apart, and a HUD in the same art as the world. An entry copying an existing commercial game's names, characters, art, music or levels loses to an original one.
5. Structure: the outline shows the game's own source split into files with one clear job each, named for what they do.

Judge view: one JPEG contact sheet of every screenshot (cover large on top, others small beneath, never enlarged) + a source outline capped at 1,536 input tokens (file paths, sizes, first declarations). The sheet takes most of the tokens — **the screenshots decide the duel**.

## Concept — one-sentence twist test
"You are Wren, the last ember-keeper of the Ashen Vale, gathering wood, stone and berries by day and building a campfire and a palisade before nightfall, while shadow-wolves hunt you after dark — and your fire is the only thing that keeps them back."

## Design mapping (criterion → visible system)
- C1: every screenshot is a live play frame (day / dusk / night / dawn) showing: Wren on a forested vale, sun/moon clock, HEALTH + HUNGER bars, hotbar inventory (axe, wood, stone, berries, meat, pelt, torch), a chopped tree / gathered berries, a lit campfire + palisade built, and red-eyed shadow-wolves on screen.
- C2: gather (chop/mine/pick) → craft (campfire 5 wood + 2 stone, palisade 4 wood, torch, cook meat at fire) → danger answered (wolves keep 140px off lit fire; axe swing; cooked meat trades raw meat + fire time for hunger/HP). Night ×3 wolf spawns; day is safe to gather. Hunger drains; eating berries vs saving them is a real choice.
- C3: WASD + mouse, instant chop/pickup feedback (flash, particles, floating "+1 wood", pitch-randomised chop SFX, trauma screen shake on hits, hit-stop, damage vignette, low-HP pulse). Camera follows player and shows wolves approaching from the dark edge.
- C4: original world — ashen pine vale, ember-orange firelight vs blue night, drifting ash/embers, rain-free weather (falling ash + fireflies), wolves vs player vs campfire all visually distinct, HUD in the same wood/ember palette. All names/art/sounds original; no commercial game copied.
- C5: `config.js` (tunables), `random.js` (seeded RNG), `world.js` (pure logic), `render.js`, `input.js`, `audio.js` (WebAudio synth, zero files), `shots.js` (staged scenes), `main.js` (fixed-step loop). Seeded everything; no bare Math.random in game logic.

## Best entries in this comp (Fase 0, Hanif step 1)
- None yet: submissionCount was 0 when checked (30 Nov 05:19 WIB / 1 Dec 05:10 WIB). The comp opened minutes before this build; there are no public entries to analyse. Patterns stolen instead from the win-patterns skill: Emberfall-style modular canvas architecture, seeded `?shot=` staging, one play frame holding every required element, concrete HUD text ("Night 1 — wolves in 12s") over generic labels. Pattern deliberately avoided: copying the kit starter's dodge-and-collect game (it is house game #2 by dossier).

## Local-check procedure (this entry)
1. `node serve.ts` (kit server) + headless Chromium (Playwright cache) via CDP driver: load each `?shot=<scene>&seed=<n>`, wait for `document.title === 'SHOT_READY'`, capture 1280×720 PNG, convert to JPEG q82 with PIL, verify each < 256 KiB.
2. Playtest: collect `window.__gameErrors` + console errors via CDP; expect 0. Also drive a real 60 s autopilot session (no `?shot=`) and confirm no errors and the quest chain completes (campfire built, night survived).
3. Determinism: capture every shot twice; PNG sha256 must match byte-for-byte.
4. `mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts` → dossier.json written, no refusals; then `node cli/makefun.mjs check --kit <kit> --repo <entry> --transcripts <bundle>` (transcripts_present expected to fail before bundling — fine, parent bundles).
5. `makefun init` in the entry dir with `--keypair ~/workspace/makefun/makefun-keypair.json` (LICENSE moved to LICENSE.builder.bak first, since init writes its own).

## Risks (honest)
- Judge is screenshot-first: a night shot that is too dark reads as empty; night lighting keeps ~15% visibility plus firelight radius, wolves' red eyes always visible.
- No local grader exists for program/v1 — server-side gate is the real test; local checks only prove the dossier builds and the game runs.
- Transcript gate: this session began after the comp opened (05:05 WIB), and `makefun init` runs before submit, so the anchor line is in the session record.
