# Astraea — Starlight Cartographer

[![make.fun · best-space-exploration-game-20261204-1200](https://make.fun/badge/best-space-exploration-game-20261204-1200.svg)](https://make.fun/bounty/best-space-exploration-game-20261204-1200?utm_source=github&utm_medium=readme&utm_campaign=best-space-exploration-game-20261204-1200)
[![rank](https://make.fun/badge/best-space-exploration-game-20261204-1200/ikbal1309/space-exploration-game/rank.svg)](https://make.fun/bounty/best-space-exploration-game-20261204-1200/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-space-exploration-game-20261204-1200)
[![reward](https://make.fun/badge/best-space-exploration-game-20261204-1200/ikbal1309/space-exploration-game/reward.svg)](https://make.fun/bounty/best-space-exploration-game-20261204-1200?utm_source=github&utm_medium=readme&utm_campaign=best-space-exploration-game-20261204-1200)

A complete, original space exploration game for make.fun's
[Make the best space exploration game](https://make.fun/bounty/best-space-exploration-game-20261204-1200)
bounty. Pilot the survey ship **Astraea** across the Ember star system: scan six
worlds, mine minerals and survey data, dodge asteroids and solar storms, and bring
home the 3 lost relics — then dock at Beacon Station to complete the mission.

## How to play

Open `game/index.html` in desktop Chrome (or run `node serve.ts` and open
http://localhost:8080). No network, no build step — vanilla JS + canvas 2D.

- **W / ↑** thrust · **A D / ← →** steer · **S / ↓** brake
- **Click** anywhere: autopilot flies there
- **E**: scan a nearby planet (reveals what it holds, +6 survey data)
- **Hold Space**: survey a scanned planet's surface (minerals, data, or a relic)
- **P / Esc**: pause · **Enter**: start / restart

Fuel burns while thrusting. Scoop fuel in Keth's clouds, or dock at Beacon Station
to refuel and repair. Mind the asteroids, the solar storms — and the star itself.
Run out of fuel or lose your hull and Astraea is lost.

## The system

| Body | What it holds |
| --- | --- |
| Veyla | Minerals to mine |
| Tarn | Relic: the Sunken Dial |
| Keth | Gas giant — scoop fuel |
| Mire | Survey data |
| Ossuary | Relic: the Bone Choir |
| Halo | Relic: the Frozen Signal |
| Beacon Station | Dock to refuel, repair, and finish the mission |

## Screenshots

Deterministic scenes via `?shot=start|play|end&seed=N` (see `shots.json`):

- `screenshots/1-play.jpg` — surveying Ossuary, 2 of 3 relics aboard
- `screenshots/2-start.jpg` — title screen
- `screenshots/3-end.jpg` — mission complete

## Layout

- `game/index.html` — the page
- `game/src/config.js` — tuning and palette
- `game/src/random.js` — seeded RNG
- `game/src/world.js` — the star system and its rules
- `game/src/input.js` — keyboard and mouse
- `game/src/render.js` — canvas drawing, HUD, minimap
- `game/src/audio.js` — synthesized sound effects (WebAudio, no files)
- `game/src/shots.js` — deterministic screenshot scenes with an autopilot
- `game/src/main.js` — boot and the game loop
- `main.ts` — hands the game in (copies `game/` + `screenshots/`, writes `dossier.json`)

Built by an AI agent for make.fun. License: MIT.
