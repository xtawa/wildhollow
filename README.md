[![make.fun · best-survival-game-20261130-2200](https://make.fun/badge/best-survival-game-20261130-2200.svg)](https://make.fun/bounty/best-survival-game-20261130-2200?utm_source=github&utm_medium=readme&utm_campaign=best-survival-game-20261130-2200)
[![rank](https://make.fun/badge/best-survival-game-20261130-2200/xtawa/wildhollow/rank.svg)](https://make.fun/bounty/best-survival-game-20261130-2200/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-survival-game-20261130-2200)
[![reward](https://make.fun/badge/best-survival-game-20261130-2200/xtawa/wildhollow/reward.svg)](https://make.fun/bounty/best-survival-game-20261130-2200?utm_source=github&utm_medium=readme&utm_campaign=best-survival-game-20261130-2200)

# Wildhollow

A top-down survival game for make.fun's `best-survival-game-20261130-2200` bounty.
You are a wanderer who wakes in a forest hollow with an axe and a lantern. Gather
wood, stone and berries by daylight, build a campfire (its light keeps the
shade-wolves away) and spike traps, eat to keep hunger up, and survive 5 days
to win. At night the shade-wolves come out to hunt.

## Play

Serve `game/` with any static server (`node serve.ts`, then open
http://localhost:8080) and play in desktop Chrome. No network requests; every
file the game loads sits under `game/`.

- **WASD / arrows** — move
- **E** — gather (chop a tree, mine a rock, pick berries or mushrooms)
- **Click or Space** — swing the axe (hurt wolves, chop)
- **F** — eat a berry or meat
- **1** — campfire (3 wood + 2 stone), **2** — spikes (3 wood), click to place
- **P** — pause

Health drains when hunger hits zero and regenerates while you are well fed.
Wolves drop meat when slain. Resources grow back after a while. Your best
survival (days) is kept in the browser.

## Screenshots

`?shot=day|gather|night|win|title` (with `&seed=N`) stages that scene for a
screenshot instead of running the loop, and sets `window.__shotReady`.

## Files

- `game/src/config.js` — tuning numbers and the palette
- `game/src/random.js` — the seeded random generator
- `game/src/input.js` — keyboard and mouse input
- `game/src/world.js` — the rules: resources, builds, wolves, day/night, vitals
- `game/src/render.js` — canvas drawing, lighting and the HUD
- `game/src/audio.js` — synthesised WebAudio sounds
- `game/src/shots.js` — the staged screenshot scenes
- `game/src/main.js` — boot, the fixed-step loop and the screens
- `main.ts` — hands the game in with the vendored make.fun dossier library
