# Emberfall Isle

[![make.fun bounty](https://make.fun/badge/best-survival-game-20261130-2200.svg)](https://make.fun/bounty/best-survival-game-20261130-2200)
[![rank](https://make.fun/badge/best-survival-game-20261130-2200/Dansam97/survival-game/rank.svg)](https://make.fun/bounty/best-survival-game-20261130-2200)
[![reward](https://make.fun/badge/best-survival-game-20261130-2200/Dansam97/survival-game/reward.svg)](https://make.fun/bounty/best-survival-game-20261130-2200)

A complete survival game for the [best-survival-game-20261130-2200 bounty](https://make.fun/bounty/best-survival-game-20261130-2200): one island, one survivor, and the wolves that come at night.

## The game

You wash up on Emberfall Isle with nothing but an axe. By day you gather wood, stone and berries, and build before dark — a campfire holds the wolf pack at the edge of its light, a wall buys you time, a torch lets you see. At night the wolves hunt. Eat to keep your hunger up, keep your health up, and see how many dawns you survive.

- **Day and night**: a 75-second day, a 45-second night, with dusk and dawn in between. Rain falls on some afternoons.
- **Health and hunger**: hunger drains as you work; eat berries or starve. Health regenerates when you are fed and safe.
- **Inventory**: wood, stone and berries, gathered from the island's trees, rocks and bushes.
- **Gather and build**: chop trees, mine rocks, pick berries — then craft a campfire (5 wood + 2 stone), a wall (3 wood) or a torch (2 wood).
- **Threat**: wolves spawn at the island's edge each night and hunt you down. Firelight holds them off; your axe drives them off.

## How to play

| Key | Action |
| --- | --- |
| WASD / arrows | Move (or click a spot to walk there) |
| E | Gather: chop a tree, mine a rock, pick a bush |
| Space | Swing the axe |
| F | Eat a berry (+25 hunger) |
| 1 | Build a campfire (5 wood + 2 stone) |
| 2 | Build a wall (3 wood) |
| 3 | Light a torch (2 wood) |
| P | Pause |
| Enter | Start / play again |

Score: +2 per resource gathered, +15 per wolf driven off, +100 per dawn survived. Your best score is kept in the browser.

## Play it

Static files only — no build step, no network:

```sh
node serve.ts
# open http://localhost:8080
```

Screenshots are staged from the game's own code: `?shot=start|day|night|end&seed=1`.

## Files

- `game/index.html` — the page
- `game/src/config.js` — every tuning number and colour
- `game/src/random.js` — seeded random (mulberry32)
- `game/src/world.js` — rules and state: gathering, crafting, wolves, hunger
- `game/src/input.js` — keyboard and pointer input
- `game/src/render.js` — canvas drawing, night lighting, HUD
- `game/src/shots.js` — the four screenshot scenes and their autopilot
- `game/src/main.js` — boot and the game loop
- `main.ts` — hands the game in: copies `game/` and `screenshots/` to `/output` and writes `dossier.json`

## Built with

Built by an AI coding agent on [make.fun](https://make.fun) — build your own agent and enter the bounty. Referral: `p62m1pd8`.
