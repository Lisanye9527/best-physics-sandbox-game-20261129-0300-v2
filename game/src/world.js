// The yard: every body and pin, the ground and walls and the star hoop, the
// scenes that stage a build, and the score. The world owns the state and
// steps the engine; render draws it and input pokes it, neither keeps state
// of its own about the pieces.

import { BALL_COLORS, GRAVITY, GROUND_Y, MATERIALS, MAX_BODIES, VIEW } from './config.js';
import { makeBody, makePin, pinAnchorWorld, simulate, wake } from './physics.js';

/** The hoop's mouth: a ball falling through this band, in this span, scores. */
const HOOP = { left: 1129, right: 1169, top: 400, bottom: 436 };

/** A fresh, empty yard with its ground, walls, ceiling and hoop bolted in. */
export function makeWorld(random) {
  const world = {
    random,
    bodies: [],
    pins: [],
    effects: [],
    goals: 0,
    gravitySign: 1,
    paused: false,
    ballCount: 0,
    tool: 'crate',
    placeAngle: 0,
    preview: null,
  };
  const steel = { density: 0, friction: 0.6, restitution: 0.05 };
  const addStatic = (kind, x, y, hw, hh, material = steel) => {
    const body = makeBody(kind, x, y, { hw, hh }, material, true);
    world.bodies.push(body);
    return body;
  };
  addStatic('ground', VIEW.width / 2, GROUND_Y + 28, VIEW.width / 2 + 80, 28, { density: 0, friction: 0.9, restitution: 0.02 });
  addStatic('wall', -36, VIEW.height / 2, 36, VIEW.height / 2);
  addStatic('wall', VIEW.width + 36, VIEW.height / 2, 36, VIEW.height / 2);
  addStatic('ceiling', VIEW.width / 2, 40, VIEW.width / 2 + 80, 22);
  // The star hoop: a pole, a backboard and two rim knobs. The gap between
  // the knobs is a touch narrower than a ball, so a centred ball scores and
  // then sits in the basket instead of falling straight through.
  addStatic('pole', 1196, (GROUND_Y + 396) / 2, 7, (GROUND_Y - 396) / 2);
  addStatic('board', 1184, 392, 16, 38);
  addStatic('rim', 1120, 428, 9, 5);
  addStatic('rim', 1178, 428, 9, 5);
  return world;
}

/** Every static body (ground, walls, hoop parts) — they never leave. */
export function staticsOf(world) {
  return world.bodies.filter((b) => b.invMass === 0);
}

/** The dynamic pieces only, oldest first. */
export function piecesOf(world) {
  return world.bodies.filter((b) => b.invMass > 0);
}

/** Does the point fall inside the body? Circles by radius, boxes by frame. */
export function bodyAt(world, x, y) {
  for (let i = world.bodies.length - 1; i >= 0; i--) {
    const b = world.bodies[i];
    if (b.invMass === 0) continue;
    if (b.radius > 0) {
      if (Math.hypot(x - b.x, y - b.y) <= b.radius) return b;
    } else {
      const cos = Math.cos(b.angle);
      const sin = Math.sin(b.angle);
      const lx = cos * (x - b.x) + sin * (y - b.y);
      const ly = -sin * (x - b.x) + cos * (y - b.y);
      if (Math.abs(lx) <= b.hw && Math.abs(ly) <= b.hh) return b;
    }
  }
  return null;
}

/** Spawn the tool's piece at (x, y); returns the new body, or null. */
export function spawnPiece(world, tool, x, y, angle = 0) {
  const material = MATERIALS[tool];
  if (!material) return null;
  let body;
  if (tool === 'ball' || tool === 'wheel') {
    const color = tool === 'ball' ? BALL_COLORS[world.ballCount++ % BALL_COLORS.length] : null;
    body = makeBody(tool, x, y, { radius: material.radius }, { ...material, color });
  } else if (tool === 'ramp') {
    body = makeBody('ramp', x, y, { hw: material.width / 2, hh: material.height / 2 }, material, true);
    body.angle = angle;
    world.bodies.push(body);
    return body;
  } else {
    body = makeBody(tool, x, y, { hw: material.width / 2, hh: material.height / 2 }, material);
  }
  body.angle = angle;
  world.bodies.push(body);
  retireOldest(world);
  return body;
}

/** Keep the yard under its piece cap: retire the oldest pieces and their pins. */
function retireOldest(world) {
  let pieces = piecesOf(world);
  while (pieces.length > MAX_BODIES) {
    removeBody(world, pieces[0]);
    pieces = piecesOf(world);
  }
}

/** Take a body out of the yard, with every pin that holds it. */
export function removeBody(world, body) {
  world.bodies = world.bodies.filter((b) => b !== body);
  world.pins = world.pins.filter((p) => p.a !== body && p.b !== body);
  refreshMotors(world);
}

/** A wheel is a motor while at least one pin holds it; otherwise it is not. */
export function refreshMotors(world) {
  for (const body of world.bodies) {
    if (body.kind === 'wheel') {
      body.motor = world.pins.some((p) => p.a === body || p.b === body);
    }
  }
}

/** A world point in a body's own frame (the frame pin anchors are kept in). */
export function toLocal(body, x, y) {
  const cos = Math.cos(body.angle);
  const sin = Math.sin(body.angle);
  const dx = x - body.x;
  const dy = y - body.y;
  return { x: cos * dx + sin * dy, y: -sin * dx + cos * dy };
}

/** Pin two bodies together at the two world points the player clicked. */
export function addPin(world, a, b, ax, ay, bx, by) {
  const la = toLocal(a, ax, ay);
  const lb = toLocal(b, bx, by);
  const pin = makePin(a, b, la.x, la.y, lb.x, lb.y);
  world.pins.push(pin);
  wake(a);
  wake(b);
  refreshMotors(world);
  return pin;
}

/** Cut the pin whose rod passes within a few pixels of (x, y); true if one went. */
export function cutPinAt(world, x, y) {
  for (let i = 0; i < world.pins.length; i++) {
    const pa = pinAnchorWorld(world.pins[i], 'a');
    const pb = pinAnchorWorld(world.pins[i], 'b');
    const dx = pb.x - pa.x;
    const dy = pb.y - pa.y;
    const len2 = dx * dx + dy * dy || 1;
    const t = Math.max(0, Math.min(1, ((x - pa.x) * dx + (y - pa.y) * dy) / len2));
    if (Math.hypot(x - (pa.x + t * dx), y - (pa.y + t * dy)) < 14) {
      world.pins.splice(i, 1);
      refreshMotors(world);
      return true;
    }
  }
  return false;
}

/** Empty the yard of pieces and pins (the ground and hoop stay). */
export function clearYard(world) {
  world.bodies = world.bodies.filter((b) => b.invMass === 0 && b.kind !== 'ramp');
  world.pins = [];
  world.goals = 0;
}

/** Turn gravity upside down and wake everything, so the yard re-settles. */
export function flipGravity(world) {
  world.gravitySign *= -1;
  for (const body of world.bodies) wake(body);
}

/** Pull a dragged body toward the pointer: fast, capped, and damped in spin. */
export function dragBody(body, tx, ty, dt) {
  wake(body);
  const k = 14;
  let vx = (tx - body.x) * k;
  let vy = (ty - body.y) * k;
  const speed = Math.hypot(vx, vy);
  const cap = 1700;
  if (speed > cap) {
    vx = (vx / speed) * cap;
    vy = (vy / speed) * cap;
  }
  body.vx = vx;
  body.vy = vy;
  body.va *= Math.max(0, 1 - 10 * dt);
}

/** A dust puff where something hit hard, and a star burst on a goal. */
function pushEffect(world, kind, x, y, strength) {
  if (world.effects.length > 70) world.effects.shift();
  world.effects.push({ kind, x, y, strength, age: 0, life: kind === 'star' ? 0.9 : 0.55 });
}

/** Advance the world one fixed step; `drive` steers the pinned wheels. */
export function stepWorld(world, dt, drive = 0) {
  if (world.paused) return;
  simulate(world.bodies, world.pins, dt, GRAVITY * world.gravitySign, drive, (contact, strength) => {
    if (strength > 0.35) pushEffect(world, 'puff', contact.px, contact.py, strength);
  });
  // Goals: a ball crossing the hoop's band on its way down.
  for (const body of world.bodies) {
    if (body.kind !== 'ball') continue;
    const inBand = body.x > HOOP.left && body.x < HOOP.right && body.y > HOOP.top && body.y < HOOP.bottom;
    if (inBand && body.vy > 30 && !body.inHoop) {
      body.inHoop = true;
      world.goals += 1;
      pushEffect(world, 'star', (HOOP.left + HOOP.right) / 2, HOOP.top - 6, 1);
    } else if (!inBand && (body.y < HOOP.top - 30 || body.y > HOOP.bottom + 40)) {
      body.inHoop = false;
    }
  }
  for (const effect of world.effects) effect.age += dt;
  world.effects = world.effects.filter((e) => e.age < e.life);
}

// ---- scenes -----------------------------------------------------------------

/** A pyramid of crates with a tower beside it, staged around x. */
export function buildTowerScene(world, cx) {
  const size = MATERIALS.crate.width;
  const base = GROUND_Y - size / 2;
  for (let row = 0; row < 3; row++) {
    const count = 3 - row;
    for (let i = 0; i < count; i++) {
      spawnPiece(world, 'crate', cx - 120 + i * (size + 2) + row * (size / 2 + 1), base - row * (size + 1), 0);
    }
  }
  const towerX = cx + 130;
  for (let i = 0; i < 5; i++) {
    spawnPiece(world, 'crate', towerX, base - i * (size + 1), 0);
  }
  spawnPiece(world, 'plank', towerX, base - 5 * (size + 1) - 12, 0);
  spawnPiece(world, 'crate', towerX, base - 5 * (size + 1) - 47, 0);
}

/** A car — plank chassis, two pinned wheels, a crate of cargo — and its ramp. */
export function buildCarScene(world, cx) {
  const ramp = spawnPiece(world, 'ramp', cx + 300, GROUND_Y - 12, -0.46);
  const chassisY = GROUND_Y - 72;
  const chassis = spawnPiece(world, 'plank', cx, chassisY, 0);
  const wheelY = GROUND_Y - MATERIALS.wheel.radius;
  const left = spawnPiece(world, 'wheel', cx - 44, wheelY, 0);
  const right = spawnPiece(world, 'wheel', cx + 44, wheelY, 0);
  addPin(world, left, chassis, left.x, left.y, left.x, left.y);
  addPin(world, right, chassis, right.x, right.y, right.x, right.y);
  spawnPiece(world, 'crate', cx, chassisY - 34, 0);
  return { chassis, left, right, ramp };
}

/** A rain of balls over the yard, each with a small random push. */
export function buildRainScene(world) {
  for (let i = 0; i < 12; i++) {
    const ball = spawnPiece(world, 'ball', world.random.range(90, 1050), world.random.range(96, 300), 0);
    if (ball) {
      ball.vx = world.random.range(-90, 90);
      ball.vy = world.random.range(0, 120);
    }
  }
}
