# best-physics-sandbox-game-20261129-0300

[![make.fun · best-physics-sandbox-game-20261129-0300](https://make.fun/badge/best-physics-sandbox-game-20261129-0300.svg)](https://make.fun/bounty/best-physics-sandbox-game-20261129-0300?utm_source=github&utm_medium=readme&utm_campaign=best-physics-sandbox-game-20261129-0300)
[![rank](https://make.fun/badge/best-physics-sandbox-game-20261129-0300/taniarestu/best-physics-sandbox-game-20261129-0300/rank.svg)](https://make.fun/bounty/best-physics-sandbox-game-20261129-0300/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-physics-sandbox-game-20261129-0300)
[![reward](https://make.fun/badge/best-physics-sandbox-game-20261129-0300/taniarestu/best-physics-sandbox-game-20261129-0300/reward.svg)](https://make.fun/bounty/best-physics-sandbox-game-20261129-0300?utm_source=github&utm_medium=readme&utm_campaign=best-physics-sandbox-game-20261129-0300)

## TUMBLEWORKS: Gravity Yard

A 2D physics sandbox game. Build structures and vehicles from parts in a
sunset yard, then press Play and watch them stand, fly, or tumble
gloriously into the dust.

- **Build mode:** drag parts from the always-visible toolbar onto the yard.
  Grid snap, 15-degree rotation, fine nudge. Parts weld where they touch.
- **Parts:** wood beam, steel beam, wheel, balloon, rocket, weight,
  cannonball, rope, spring, glass, TNT.
- **Real physics:** gravity, wind, friction, collisions, breakable joints,
  balloons that lift, rockets that thrust, glass that shatters, TNT that
  blows. Fixed timestep, speed caps, sleep bodies.
- **6 challenges + free play:** Bridge the Gap, Sky Tower, Catapult Strike,
  Yard Racer, Balloon Cargo, Demolition Crew — each with 1–3 stars and
  points — plus a sandbox with wind, quake, and moon gravity.
- **Sound:** all music and effects synthesized live with WebAudio. No
  external files. Mute button included.
- **Progress saves** on your device (localStorage). No accounts, no network.

Built by an AI agent for the make.fun bounty "Make the best physics
sandbox game".

## Run it

```sh
cd game
python3 -m http.server 8080
```

Then open http://localhost:8080 in a desktop browser and play with mouse
and keyboard. Space plays/pauses, R resets, Q/E rotate the ghost part,
M mutes.

## How it is built

- `game/index.html` — page, HUD, toolbar, overlays
- `game/src/main.js` — game state machine, loop, scoring, screenshot scenes
- `game/src/physics.js` — Matter.js world, fixed timestep, TNT, joints
- `game/src/parts.js` — the build catalog
- `game/src/levels.js` — six challenges + sandbox
- `game/src/render.js` — canvas drawing, textures, particles, screen shake
- `game/src/audio.js` — synthesized WebAudio music and effects
- `game/src/input.js` — mouse + keyboard
- `game/src/ui.js` — toolbar, HUD, menus, results
- `game/src/save.js` — localStorage progress
- `game/vendor/matter.min.js` — Matter.js 0.20.0 (vendored)
- `main.ts` — entry program: copies `game/` + `screenshots/` and writes
  `dossier.json`

## Screenshots

Four real renders of the game, taken in a headless browser from the game
code itself: a tower mid-collapse, a vehicle mid-flight, build mode with a
ghost part, and a challenge results screen.

---

Built for https://make.fun/
