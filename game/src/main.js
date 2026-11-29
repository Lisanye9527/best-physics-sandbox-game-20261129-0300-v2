// Tumble Yard's boot and main loop. It sizes the canvas to the window (the
// world itself is always 1280 by 720), wires the input, and either plays —
// a fixed-step simulation behind requestAnimationFrame, so the physics is
// the same on every machine — or, with ?shot=<scene>, stages that scene,
// draws one frame and raises window.__shotReady for the screenshot tooling.

import { STEP, VIEW } from './config.js';
import { makeRandom } from './random.js';
import { drawWorld } from './render.js';
import { attachInput, makeUi } from './input.js';
import { dragBody, makeWorld, piecesOf, stepWorld } from './world.js';
import { stageShot } from './shots.js';

const canvas = document.getElementById('game');
const status = document.getElementById('status');
canvas.width = VIEW.width;
canvas.height = VIEW.height;
const ctx = canvas.getContext('2d');

/** Fit the canvas into the window at the world's aspect, centred. */
function fit() {
  const scale = Math.min(window.innerWidth / VIEW.width, window.innerHeight / VIEW.height);
  canvas.style.width = `${Math.floor(VIEW.width * scale)}px`;
  canvas.style.height = `${Math.floor(VIEW.height * scale)}px`;
}
window.addEventListener('resize', fit);
fit();

const params = new URLSearchParams(window.location.search);
const seedParam = Number(params.get('seed'));
const world = makeWorld(makeRandom(Number.isInteger(seedParam) && seedParam > 0 ? seedParam : 1));
const ui = makeUi();
attachInput(canvas, world, ui);

const shot = params.get('shot');
if (shot) {
  stageShot(shot, world, ui);
  drawWorld(ctx, world, ui);
  window.requestAnimationFrame(() => {
    drawWorld(ctx, world, ui);
    window.__shotReady = true;
  });
} else {
  let last = performance.now();
  let acc = 0;
  const frame = (now) => {
    acc += Math.min(0.1, (now - last) / 1000);
    last = now;
    const drive = (ui.keys.has('ArrowRight') ? 1 : 0) - (ui.keys.has('ArrowLeft') ? 1 : 0);
    while (acc >= STEP) {
      if (ui.dragBody && !world.paused) {
        dragBody(ui.dragBody, ui.mouse.x + ui.dragOffset.x, ui.mouse.y + ui.dragOffset.y, STEP);
      }
      stepWorld(world, STEP, drive);
      acc -= STEP;
    }
    if (ui.dragBody && world.paused) ui.dragBody = null;
    drawWorld(ctx, world, ui);
    status.textContent = `Tumble Yard: ${world.goals} goals, ${piecesOf(world).length} pieces in the yard.`;
    window.requestAnimationFrame(frame);
  };
  window.requestAnimationFrame(frame);
}
