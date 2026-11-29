// Mouse and keyboard for Tumble Yard, and the `ui` object render draws from:
// the selected tool, the placement angle, the mouse, the body being dragged
// and a half-made pin. Input changes the world only through world's own
// functions; the toolbar rectangles it hit-tests are config's, the same ones
// render draws.

import { BAR_HEIGHT, TOOLS, VIEW, toolbarLayout } from './config.js';
import {
  addPin,
  bodyAt,
  buildCarScene,
  buildRainScene,
  buildTowerScene,
  clearYard,
  cutPinAt,
  flipGravity,
  removeBody,
  spawnPiece,
} from './world.js';
import { wake } from './physics.js';

/** Fresh UI state: the crate tool selected, nothing dragged or half-pinned. */
export function makeUi() {
  return {
    tool: 'crate',
    placeAngle: 0,
    mouse: { x: 0, y: 0, inside: false },
    dragBody: null,
    dragOffset: { x: 0, y: 0 },
    pinStart: null,
    preview: null,
    keys: new Set(),
  };
}

const SPAWN_TOOLS = ['crate', 'plank', 'ball', 'wheel', 'ramp'];

/** A player-placed ramp at the point (ramps are static, so bodyAt skips them). */
function rampAt(world, x, y) {
  for (let i = world.bodies.length - 1; i >= 0; i--) {
    const b = world.bodies[i];
    if (b.kind !== 'ramp') continue;
    const cos = Math.cos(b.angle);
    const sin = Math.sin(b.angle);
    const lx = cos * (x - b.x) + sin * (y - b.y);
    const ly = -sin * (x - b.x) + cos * (y - b.y);
    if (Math.abs(lx) <= b.hw && Math.abs(ly) <= b.hh) return b;
  }
  return null;
}

/** Wire every listener to the canvas; returns nothing, the ui object is the state. */
export function attachInput(canvas, world, ui) {
  const toGame = (event) => {
    const rect = canvas.getBoundingClientRect();
    return {
      x: ((event.clientX - rect.left) / rect.width) * VIEW.width,
      y: ((event.clientY - rect.top) / rect.height) * VIEW.height,
    };
  };

  const runScene = (id) => {
    if (id === 'tower') buildTowerScene(world, 430);
    else if (id === 'car') buildCarScene(world, 330);
    else if (id === 'rain') buildRainScene(world);
  };

  const runAction = (id) => {
    if (id === 'pause') world.paused = !world.paused;
    else if (id === 'gravity') flipGravity(world);
    else if (id === 'clear') {
      clearYard(world);
      ui.pinStart = null;
      ui.dragBody = null;
    }
  };

  canvas.addEventListener('pointermove', (event) => {
    const p = toGame(event);
    ui.mouse.x = p.x;
    ui.mouse.y = p.y;
    ui.mouse.inside = true;
    ui.preview =
      p.y > BAR_HEIGHT && SPAWN_TOOLS.includes(ui.tool) && !ui.dragBody ? { x: p.x, y: p.y } : null;
  });

  canvas.addEventListener('pointerdown', (event) => {
    if (event.button !== 0) return;
    canvas.setPointerCapture(event.pointerId);
    const { x, y } = toGame(event);
    ui.mouse.x = x;
    ui.mouse.y = y;
    if (y <= BAR_HEIGHT) {
      const rect = toolbarLayout().find((r) => x >= r.x && x <= r.x + r.w && y >= r.y && y <= r.y + r.h);
      if (!rect) return;
      if (rect.kind === 'tool') {
        ui.tool = rect.id;
        ui.pinStart = null;
      } else if (rect.kind === 'scene') runScene(rect.id);
      else runAction(rect.id);
      return;
    }
    if (ui.tool === 'pin') {
      if (ui.pinStart) {
        const second = bodyAt(world, x, y);
        if (second && second !== ui.pinStart.body) {
          addPin(world, ui.pinStart.body, second, ui.pinStart.x, ui.pinStart.y, x, y);
        }
        ui.pinStart = null;
      } else {
        const first = bodyAt(world, x, y);
        if (first) ui.pinStart = { body: first, x, y };
        else cutPinAt(world, x, y);
      }
      return;
    }
    if (ui.tool === 'eraser') {
      const body = bodyAt(world, x, y) ?? rampAt(world, x, y);
      if (body) removeBody(world, body);
      return;
    }
    // A spawn tool: grabbing a piece that is already there drags it instead.
    const existing = bodyAt(world, x, y);
    if (existing) {
      wake(existing);
      ui.dragBody = existing;
      ui.dragOffset = { x: existing.x - x, y: existing.y - y };
      return;
    }
    const spawned = spawnPiece(world, ui.tool, x, y, ui.tool === 'ramp' ? -0.46 : ui.placeAngle);
    if (spawned && spawned.invMass > 0) {
      ui.dragBody = spawned;
      ui.dragOffset = { x: 0, y: 0 };
    }
  });

  const endDrag = () => {
    ui.dragBody = null;
  };
  canvas.addEventListener('pointerup', endDrag);
  canvas.addEventListener('pointercancel', endDrag);
  canvas.addEventListener('pointerleave', () => {
    ui.mouse.inside = false;
    ui.preview = null;
  });

  canvas.addEventListener('contextmenu', (event) => {
    event.preventDefault();
    const { x, y } = toGame(event);
    const body = bodyAt(world, x, y) ?? rampAt(world, x, y);
    if (body) removeBody(world, body);
  });

  window.addEventListener('keydown', (event) => {
    if (event.code === 'ArrowLeft' || event.code === 'ArrowRight' || event.code === 'Space') {
      event.preventDefault();
    }
    ui.keys.add(event.code);
    if (event.repeat) return;
    const toolIndex = ['1', '2', '3', '4', '5', '6', '7'].indexOf(event.key);
    if (toolIndex >= 0) {
      ui.tool = TOOLS[toolIndex].id;
      ui.pinStart = null;
    } else if (event.key === ' ') {
      world.paused = !world.paused;
    } else if (event.key === 'c' || event.key === 'C') {
      runAction('clear');
    } else if (event.key === 'g' || event.key === 'G') {
      flipGravity(world);
    } else if (event.key === 'r' || event.key === 'R') {
      ui.placeAngle += Math.PI / 12;
    }
  });
  window.addEventListener('keyup', (event) => {
    ui.keys.delete(event.code);
  });
}
