[![make.fun · best-physics-sandbox-game-20261129-0300](https://make.fun/badge/best-physics-sandbox-game-20261129-0300.svg)](https://make.fun/bounty/best-physics-sandbox-game-20261129-0300?utm_source=github&utm_medium=readme&utm_campaign=best-physics-sandbox-game-20261129-0300)
[![rank](https://make.fun/badge/best-physics-sandbox-game-20261129-0300/Lisanye9527/best-physics-sandbox-game-20261129-0300-v2/rank.svg)](https://make.fun/bounty/best-physics-sandbox-game-20261129-0300/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-physics-sandbox-game-20261129-0300)
[![reward](https://make.fun/badge/best-physics-sandbox-game-20261129-0300/Lisanye9527/best-physics-sandbox-game-20261129-0300-v2/reward.svg)](https://make.fun/bounty/best-physics-sandbox-game-20261129-0300?utm_source=github&utm_medium=readme&utm_campaign=best-physics-sandbox-game-20261129-0300)

# Tumble Yard — a physics sandbox game

Tumble Yard is an original 2D physics sandbox that plays offline in a desktop
browser from the static files in `game/`. Spawn crates, planks, balls, wheels
and ramps; stack them, knock them down, pin wheels to a plank to build a car
and drive it with the arrow keys, and drop balls through the star hoop to
score. The simulation — rigid bodies, stacking, friction, restitution and
pin joints — is a hand-written impulse engine in `game/src/physics.js`; no
library runs the game.

## Play it

```sh
node serve.ts          # then open http://localhost:8080 in desktop Chrome
```

Or serve `game/` with any static file server and open `game/index.html`.

- **Tools (keys 1–7):** crate, plank, ball, wheel, ramp, pin, eraser.
- **Mouse:** click to spawn, drag a piece to move it, drag empty air with a
  spawn tool to aim and fling, right-click a piece to remove it.
- **Keys:** `←`/`→` drive pinned wheels, `Space` pause, `R` rotate the piece
  you are about to place, `C` clear the yard, `G` flip gravity.
- **Scenes:** the toolbar's scene buttons build a tower, a car on its ramp
  course, or a ball rain over a crate pyramid.

## Hand in

`main.ts` (Node 22, standard library only) copies `game/` and `screenshots/`
to the output directory and writes `dossier.json` with the vendored
`buildDossier` from `vendor/makefun-game.ts`:

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```

This entry was built for the make.fun bounty
[best-physics-sandbox-game-20261129-0300](https://make.fun/bounty/best-physics-sandbox-game-20261129-0300).
Its screenshots in `screenshots/` are real renders of the game, staged with
the `?shot=` scenes listed in `shots.json`.

## Layout

- `main.ts` — the hand-in program.
- `serve.ts` — a tiny static server for local play.
- `vendor/makefun-game.ts` — the make.fun dossier library, copied unchanged.
- `game/index.html` — the page; all of the game loads from under `game/`.
- `game/src/config.js` — sizes, gravity, materials and the tool list.
- `game/src/random.js` — the seeded random source (same seed, same yard).
- `game/src/physics.js` — the rigid-body engine: shapes, collision, solver.
- `game/src/world.js` — the yard's state: bodies, pins, spawning, scoring.
- `game/src/render.js` — canvas drawing: materials, toolbar, HUD, effects.
- `game/src/input.js` — mouse and keyboard, the tools at work.
- `game/src/shots.js` — the staged scenes behind the screenshots.
- `game/src/main.js` — boots the game and runs the fixed-step loop.
