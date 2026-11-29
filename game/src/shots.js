// The staged scenes behind the screenshots (?shot=motion|collapse|build|
// result, listed in shots.json at the repository root). Each one builds a
// real yard and plays the real rules forward a fixed number of steps, so the
// frame is the game as it actually runs — and the same seed always stages
// the same frame.

import { GROUND_Y, MATERIALS, STEP } from './config.js';
import { buildCarScene, buildRainScene, buildTowerScene, spawnPiece, stepWorld } from './world.js';

/** Play the world forward `n` fixed steps (optionally driving the wheels). */
function steps(world, n, drive = 0) {
  for (let i = 0; i < n; i++) stepWorld(world, STEP, drive);
}

/** Motion: a tower and pyramid under a rain of balls, a wheel rolling in. */
function stageMotion(world, ui) {
  buildTowerScene(world, 430);
  buildRainScene(world);
  const wheel = spawnPiece(world, 'wheel', 110, GROUND_Y - MATERIALS.wheel.radius, 0);
  if (wheel) wheel.vx = 430;
  steps(world, 38);
  const ball = spawnPiece(world, 'ball', 80, 210, 0);
  if (ball) {
    ball.vx = 540;
    ball.vy = -30;
  }
  steps(world, 52);
  ui.tool = 'ball';
}

/** Collapse: a tall tower caught the moment a fast ball takes its base out. */
function stageCollapse(world, ui) {
  const size = MATERIALS.crate.width;
  const base = GROUND_Y - size / 2;
  // A small pyramid standing clear on the right, for the eye to compare.
  for (const [dx, dy] of [[0, 0], [48, 0], [96, 0], [24, 1], [72, 1], [48, 2]]) {
    spawnPiece(world, 'crate', 830 + dx, base - dy * (size + 1), 0);
  }
  // The tower: a two-crate base, a five-crate column, a plank and a cap.
  const x = 520;
  spawnPiece(world, 'crate', x - 24, base, 0);
  spawnPiece(world, 'crate', x + 24, base, 0);
  for (let i = 1; i < 6; i++) spawnPiece(world, 'crate', x, base - i * (size + 1), 0);
  spawnPiece(world, 'plank', x, base - 6 * (size + 1) - 12, 0);
  spawnPiece(world, 'crate', x, base - 6 * (size + 1) - 47, 0);
  steps(world, 60);
  const ball = spawnPiece(world, 'ball', 180, base - 12, 0);
  if (ball) ball.vx = 940;
  steps(world, 21);
  ui.tool = 'crate';
}

/** Build: a half-finished pyramid, the next piece hovering over it, a car done. */
function stageBuild(world, ui) {
  const size = MATERIALS.crate.width;
  const base = GROUND_Y - size / 2;
  for (const x of [330, 378, 426]) spawnPiece(world, 'crate', x, base, 0);
  spawnPiece(world, 'crate', 354, base - (size + 1), 0);
  const lean = spawnPiece(world, 'plank', 512, GROUND_Y - 46, 0.62);
  if (lean) lean.va = 0;
  buildCarScene(world, 800);
  steps(world, 80);
  ui.tool = 'plank';
  ui.placeAngle = 0;
  ui.preview = { x: 402, y: 512 };
  ui.mouse.x = 402;
  ui.mouse.y = 512;
  ui.mouse.inside = true;
}

/** Result: the finished yard at rest — tower, pyramid, car, and a goal. */
function stageResult(world, ui) {
  buildTowerScene(world, 400);
  buildCarScene(world, 730);
  const ball = spawnPiece(world, 'ball', 1144, 320, 0);
  if (ball) ball.vx = 0;
  steps(world, 200);
  ui.tool = 'crate';
}

/** Stage the named scene (any other name stages motion) and set the UI for it. */
export function stageShot(name, world, ui) {
  if (name === 'collapse') stageCollapse(world, ui);
  else if (name === 'build') stageBuild(world, ui);
  else if (name === 'result') stageResult(world, ui);
  else stageMotion(world, ui);
}
