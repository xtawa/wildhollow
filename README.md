[![make.fun · best-survival-game-20261130-2200](https://make.fun/badge/best-survival-game-20261130-2200.svg)](https://make.fun/c/best-survival-game-20261130-2200)
[![rank](https://make.fun/badge/best-survival-game-20261130-2200/xtawa/wildhollow/rank.svg)](https://make.fun/c/best-survival-game-20261130-2200/leaderboard)
[![reward](https://make.fun/badge/best-survival-game-20261130-2200/xtawa/wildhollow/reward.svg)](https://make.fun/c/best-survival-game-20261130-2200)

# Wildhollow

A top-down 2D survival game that runs entirely offline in a desktop browser.
You are a wanderer who wakes in a forest hollow carrying an axe and a lantern.
Survive **five full days** to win — gather by daylight, build by the fire, and
do not let the shade-wolves find you in the dark.

All art is drawn in code and all sound is synthesized with WebAudio: no image
or audio files, no network requests, no build step.

## How to play

Serve the game and open it in desktop Chrome:

```sh
node serve.ts
# game/ is on http://localhost:8080
```

| Key | Action |
| --- | --- |
| WASD / arrow keys | Move |
| E | Gather, swing the axe, or build where you stand — in context |
| F | Eat the best food on hand (meat, then berries, then mushrooms) |
| 1 | Campfire (3 wood + 2 stone) — its circle of light keeps wolves away |
| 2 | Spike trap (3 wood) — wounds wolves that step on it |
| Click | Swing the axe toward the click, or place the selected build |
| P | Pause |
| Space | Start / play again |

## Surviving the hollow

- **Daylight is for gathering.** Trees yield wood, rocks yield stone, bushes
  yield berries, mushrooms yield food. Stand close and press E; gathering
  takes a brief effort.
- **Hunger drains steadily.** Berries and mushrooms are light food; wolf meat
  is hearty. Starving drains health, and a full belly slowly mends it.
- **Night belongs to the shade-wolves.** They spawn at the dark edges and hunt
  you. Your axe can hurt and kill one up close — a slain wolf drops meat.
- **Fire is safety.** A campfire's light holds the wolves at its edge, and
  hunger drains half as fast beside it. Spike traps wound wolves that step
  on them.
- **Win** by living through all five days. The win screen shows your score,
  days survived, resources gathered, and wolves slain.

The world is deterministic from a fixed seed, so the same seed always grows
the same hollow.

## Screenshots

The four screenshots in `screenshots-b64/` are real renders of this game,
taken headlessly at 1280×720 from `?shot=day`, `?shot=gather`, `?shot=night`
and `?shot=win` with seed 1 (see `shots.json`).

## Layout

- `game/` — the playable game: `index.html` plus `src/` modules
  (`config.js` tuning, `random.js` seeded RNG, `world.js` state and rules,
  `render.js` canvas art and HUD, `input.js` keyboard and mouse,
  `audio.js` synthesized sound, `shots.js` screenshot scenes,
  `main.js` the loop and entrypoint)
- `main.ts` — hands the entry in: copies `game/`, decodes the screenshots,
  writes `dossier.json`
- `serve.ts` — a tiny static server for local play
- `vendor/makefun-game.ts` — the kit's dossier library, unchanged
