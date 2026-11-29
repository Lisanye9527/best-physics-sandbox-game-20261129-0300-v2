// Tumble Yard's rigid-body engine, written for this game: circles and boxes
// (boxes may turn), gravity, stacking, friction, restitution, distance pins
// and a mouse spring, settled by sequential impulses over small substeps.
// Bodies that stay slow for a while fall asleep and stop costing anything
// until something wakes them, which is what lets tall stacks stand still
// instead of jittering. Everything here is plain numbers — no DOM — so the
// same code can be stepped from Node to trace how a build settles.

let nextBodyId = 1;

/**
 * A body: a circle (`radius` set) or a box (`hw`/`hh` half extents), with a
 * position, an angle and their velocities. Static bodies have zero inverse
 * mass and never move. `kind` names the piece for the renderer.
 */
export function makeBody(kind, x, y, shape, material, isStatic = false) {
  const body = {
    id: nextBodyId++,
    kind,
    x,
    y,
    angle: 0,
    vx: 0,
    vy: 0,
    va: 0,
    hw: shape.hw ?? 0,
    hh: shape.hh ?? 0,
    radius: shape.radius ?? 0,
    friction: material.friction,
    restitution: material.restitution,
    invMass: 0,
    invInertia: 0,
    sleeping: false,
    sleepTime: 0,
    motor: false,
    color: material.color ?? null,
  };
  if (!isStatic) {
    const area = body.radius > 0 ? Math.PI * body.radius * body.radius : 4 * body.hw * body.hh;
    const mass = area * material.density * 0.01;
    body.invMass = 1 / mass;
    body.invInertia =
      body.radius > 0
        ? 2 / (mass * body.radius * body.radius)
        : (12 * body.invMass) / ((2 * body.hw) ** 2 + (2 * body.hh) ** 2);
  }
  return body;
}

/** The body's bounding radius, for the broad-phase distance check. */
export function boundingRadius(body) {
  return body.radius > 0 ? body.radius : Math.hypot(body.hw, body.hh);
}

/** Wake a body: it takes part in the simulation again from the next step. */
export function wake(body) {
  body.sleeping = false;
  body.sleepTime = 0;
}

/** The velocity of the body's point at world position (px, py). */
function pointVelocity(body, px, py) {
  const rx = px - body.x;
  const ry = py - body.y;
  return { x: body.vx - body.va * ry, y: body.vy + body.va * rx };
}

/** Add an impulse at a world point: pushes and, off-centre, turns the body. */
function applyImpulse(body, jx, jy, px, py) {
  if (body.invMass === 0 || body.sleeping) return;
  body.vx += jx * body.invMass;
  body.vy += jy * body.invMass;
  body.va += body.invInertia * ((px - body.x) * jy - (py - body.y) * jx);
}

// ---- collision shapes -------------------------------------------------------

function circleCircle(a, b, out) {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const rSum = a.radius + b.radius;
  const d2 = dx * dx + dy * dy;
  if (d2 >= rSum * rSum) return;
  const d = Math.sqrt(d2) || 0.0001;
  const nx = dx / d;
  const ny = dy / d;
  out.push({
    a,
    b,
    nx,
    ny,
    depth: rSum - d,
    px: a.x + nx * (a.radius - (rSum - d) / 2),
    py: a.y + ny * (a.radius - (rSum - d) / 2),
  });
}

function circleBox(circle, box, out, flipped) {
  const cos = Math.cos(box.angle);
  const sin = Math.sin(box.angle);
  const dx = circle.x - box.x;
  const dy = circle.y - box.y;
  // The circle's centre in the box's own frame.
  const lx = cos * dx + sin * dy;
  const ly = -sin * dx + cos * dy;
  const cx = Math.max(-box.hw, Math.min(box.hw, lx));
  const cy = Math.max(-box.hh, Math.min(box.hh, ly));
  let nx;
  let ny;
  let depth;
  let px;
  let py;
  if (cx === lx && cy === ly) {
    // The centre is inside the box: leave by the nearest face.
    const toRight = box.hw - lx;
    const toLeft = lx + box.hw;
    const toBottom = box.hh - ly;
    const toTop = ly + box.hh;
    const min = Math.min(toRight, toLeft, toBottom, toTop);
    let lnx = 0;
    let lny = 0;
    if (min === toRight) lnx = 1;
    else if (min === toLeft) lnx = -1;
    else if (min === toBottom) lny = 1;
    else lny = -1;
    nx = cos * lnx - sin * lny;
    ny = sin * lnx + cos * lny;
    depth = circle.radius + min;
    px = circle.x;
    py = circle.y;
  } else {
    // The closest point of the box to the centre, back in world space.
    const wx = box.x + cos * cx - sin * cy;
    const wy = box.y + sin * cx + cos * cy;
    const ddx = circle.x - wx;
    const ddy = circle.y - wy;
    const d2 = ddx * ddx + ddy * ddy;
    if (d2 >= circle.radius * circle.radius) return;
    const d = Math.sqrt(d2) || 0.0001;
    nx = ddx / d;
    ny = ddy / d;
    depth = circle.radius - d;
    px = wx;
    py = wy;
  }
  // The normal computed above points from the box toward the circle; the
  // contact convention wants it from a to b, so it is used as-is when the
  // pair is (box, circle) and negated when it is (circle, box).
  if (flipped) {
    out.push({ a: box, b: circle, nx, ny, depth, px, py });
  } else {
    out.push({ a: circle, b: box, nx: -nx, ny: -ny, depth, px, py });
  }
}

function boxCorners(body) {
  const cos = Math.cos(body.angle);
  const sin = Math.sin(body.angle);
  const corners = [];
  for (const [sx, sy] of [[1, 1], [1, -1], [-1, -1], [-1, 1]]) {
    corners.push({
      x: body.x + cos * sx * body.hw - sin * sy * body.hh,
      y: body.y + sin * sx * body.hw + cos * sy * body.hh,
    });
  }
  return corners;
}

function pointInBox(px, py, box) {
  const cos = Math.cos(box.angle);
  const sin = Math.sin(box.angle);
  const dx = px - box.x;
  const dy = py - box.y;
  const lx = cos * dx + sin * dy;
  const ly = -sin * dx + cos * dy;
  return Math.abs(lx) <= box.hw && Math.abs(ly) <= box.hh;
}

function boxBox(a, b, out) {
  // Separating-axis test over both boxes' axes; the shallowest axis wins.
  let bestDepth = Infinity;
  let bestNx = 0;
  let bestNy = 0;
  for (const body of [a, b]) {
    const cos = Math.cos(body.angle);
    const sin = Math.sin(body.angle);
    for (const [ax, ay] of [[cos, sin], [-sin, cos]]) {
      const ra = a.hw * Math.abs(ax * Math.cos(a.angle) + ay * Math.sin(a.angle)) +
        a.hh * Math.abs(-ax * Math.sin(a.angle) + ay * Math.cos(a.angle));
      const rb = b.hw * Math.abs(ax * Math.cos(b.angle) + ay * Math.sin(b.angle)) +
        b.hh * Math.abs(-ax * Math.sin(b.angle) + ay * Math.cos(b.angle));
      const dist = Math.abs((b.x - a.x) * ax + (b.y - a.y) * ay);
      const overlap = ra + rb - dist;
      if (overlap < 0) return;
      if (overlap < bestDepth) {
        bestDepth = overlap;
        bestNx = ax;
        bestNy = ay;
      }
    }
  }
  if ((b.x - a.x) * bestNx + (b.y - a.y) * bestNy < 0) {
    bestNx = -bestNx;
    bestNy = -bestNy;
  }
  // Contact points: the corners of each box that lie inside the other,
  // deduplicated; of those, the pair spread widest along the tangent, so a
  // face resting on a face is held at both ends and cannot rock on a
  // diagonal pair of corners.
  const points = [];
  for (const c of boxCorners(a)) if (pointInBox(c.x, c.y, b)) points.push(c);
  for (const c of boxCorners(b)) if (pointInBox(c.x, c.y, a)) points.push(c);
  if (points.length === 0) {
    points.push({ x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 });
  }
  const unique = points.filter(
    (p, i) => points.findIndex((q) => Math.abs(q.x - p.x) < 2 && Math.abs(q.y - p.y) < 2) === i,
  );
  let chosen = unique;
  if (unique.length > 2) {
    const tx = -bestNy;
    const ty = bestNx;
    const byTangent = [...unique].sort((p, q) => p.x * tx + p.y * ty - (q.x * tx + q.y * ty));
    chosen = [byTangent[0], byTangent[byTangent.length - 1]];
  }
  for (const p of chosen) {
    out.push({ a, b, nx: bestNx, ny: bestNy, depth: bestDepth, px: p.x, py: p.y });
  }
}

/** Every contact between the pair, appended to `out` (0, 1 or 2 of them). */
export function collidePair(a, b, out) {
  if (a.radius > 0 && b.radius > 0) circleCircle(a, b, out);
  else if (a.radius > 0) circleBox(a, b, out, false);
  else if (b.radius > 0) circleBox(b, a, out, true);
  else boxBox(a, b, out);
}

// ---- constraints ------------------------------------------------------------

/**
 * Prepare a contact for the velocity solve: the effective masses along the
 * normal and the tangent, and the bounce it should aim for, from how fast
 * the pair is closing right now.
 */
function prepareContact(c) {
  const rax = c.px - c.a.x;
  const ray = c.py - c.a.y;
  const rbx = c.px - c.b.x;
  const rby = c.py - c.b.y;
  const raCn = rax * c.ny - ray * c.nx;
  const rbCn = rbx * c.ny - rby * c.nx;
  c.massN = 1 / (c.a.invMass + c.b.invMass + c.a.invInertia * raCn * raCn + c.b.invInertia * rbCn * rbCn);
  const tx = -c.ny;
  const ty = c.nx;
  const raCt = rax * ty - ray * tx;
  const rbCt = rbx * ty - rby * tx;
  c.massT = 1 / (c.a.invMass + c.b.invMass + c.a.invInertia * raCt * raCt + c.b.invInertia * rbCt * rbCt);
  c.mu = Math.sqrt(c.a.friction * c.b.friction);
  const va = pointVelocity(c.a, c.px, c.py);
  const vb = pointVelocity(c.b, c.px, c.py);
  const vn = (vb.x - va.x) * c.nx + (vb.y - va.y) * c.ny;
  const rest = Math.max(c.a.restitution, c.b.restitution);
  c.bias = vn < -90 ? -rest * vn : 0;
  c.jn = 0;
  c.jt = 0;
}

function solveContactVelocity(c) {
  // Normal impulse, accumulated so the iterations settle instead of fighting.
  let va = pointVelocity(c.a, c.px, c.py);
  let vb = pointVelocity(c.b, c.px, c.py);
  const vn = (vb.x - va.x) * c.nx + (vb.y - va.y) * c.ny;
  let lambda = -(vn - c.bias) * c.massN;
  const jnBefore = c.jn;
  c.jn = Math.max(0, c.jn + lambda);
  lambda = c.jn - jnBefore;
  applyImpulse(c.a, -lambda * c.nx, -lambda * c.ny, c.px, c.py);
  applyImpulse(c.b, lambda * c.nx, lambda * c.ny, c.px, c.py);
  // Friction, clamped by the normal impulse (Coulomb's rule).
  va = pointVelocity(c.a, c.px, c.py);
  vb = pointVelocity(c.b, c.px, c.py);
  const tx = -c.ny;
  const ty = c.nx;
  const vt = (vb.x - va.x) * tx + (vb.y - va.y) * ty;
  lambda = -vt * c.massT;
  const maxFriction = c.mu * c.jn;
  const jtBefore = c.jt;
  c.jt = Math.max(-maxFriction, Math.min(maxFriction, c.jt + lambda));
  lambda = c.jt - jtBefore;
  applyImpulse(c.a, -lambda * tx, -lambda * ty, c.px, c.py);
  applyImpulse(c.b, lambda * tx, lambda * ty, c.px, c.py);
}

/** Push a contact's pair apart along its normal, split by inverse mass. */
function correctContactPosition(c) {
  const total = c.a.invMass + c.b.invMass;
  if (total === 0) return;
  const push = Math.max(c.depth - 0.5, 0) * 0.7;
  if (push <= 0) return;
  const cx = c.nx * push;
  const cy = c.ny * push;
  c.a.x -= cx * (c.a.invMass / total);
  c.a.y -= cy * (c.a.invMass / total);
  c.b.x += cx * (c.b.invMass / total);
  c.b.y += cy * (c.b.invMass / total);
  // A share of the same push goes into turning each body about the contact
  // point, so a box resting tilted on a corner is levelled by the push
  // instead of keeping its tilt and creeping off its stack.
  const turn = (body, sign) => {
    if (body.invInertia === 0) return;
    const rx = c.px - body.x;
    const ry = c.py - body.y;
    const delta = body.invInertia * (rx * cy - ry * cx) * sign * 0.55;
    body.angle += Math.max(-0.03, Math.min(0.03, delta));
  };
  turn(c.a, -1);
  turn(c.b, 1);
}

/**
 * A pin: a fixed distance between a point on one body and a point on
 * another, the anchors stored in each body's own frame. `solvePinVelocity`
 * and `correctPinPosition` hold the distance; `pinError` measures the miss.
 */
export function makePin(a, b, ax, ay, bx, by) {
  const pin = { a, b, aLocal: { x: ax, y: ay }, bLocal: { x: bx, y: by }, length: 0 };
  const pa = pinAnchorWorld(pin, 'a');
  const pb = pinAnchorWorld(pin, 'b');
  pin.length = Math.hypot(pb.x - pa.x, pb.y - pa.y);
  return pin;
}

/** A pin anchor's world position. */
export function pinAnchorWorld(pin, which = 'a') {
  const body = which === 'a' ? pin.a : pin.b;
  const local = which === 'a' ? pin.aLocal : pin.bLocal;
  if (!body) return { x: local.x, y: local.y };
  const cos = Math.cos(body.angle);
  const sin = Math.sin(body.angle);
  return {
    x: body.x + cos * local.x - sin * local.y,
    y: body.y + sin * local.x + cos * local.y,
  };
}

function solvePinVelocity(pin) {
  const pa = pinAnchorWorld(pin, 'a');
  const pb = pinAnchorWorld(pin, 'b');
  const dx = pb.x - pa.x;
  const dy = pb.y - pa.y;
  const dist = Math.hypot(dx, dy) || 0.0001;
  const nx = dx / dist;
  const ny = dy / dist;
  const va = pointVelocity(pin.a, pa.x, pa.y);
  const vb = pointVelocity(pin.b, pb.x, pb.y);
  const raCn = (pa.x - pin.a.x) * ny - (pa.y - pin.a.y) * nx;
  const rbCn = (pb.x - pin.b.x) * ny - (pb.y - pin.b.y) * nx;
  const mass = 1 / (pin.a.invMass + pin.b.invMass + pin.a.invInertia * raCn * raCn + pin.b.invInertia * rbCn * rbCn);
  const vn = (vb.x - va.x) * nx + (vb.y - va.y) * ny;
  const lambda = -vn * mass;
  applyImpulse(pin.a, -lambda * nx, -lambda * ny, pa.x, pa.y);
  applyImpulse(pin.b, lambda * nx, lambda * ny, pb.x, pb.y);
}

function correctPinPosition(pin) {
  const pa = pinAnchorWorld(pin, 'a');
  const pb = pinAnchorWorld(pin, 'b');
  const dx = pb.x - pa.x;
  const dy = pb.y - pa.y;
  const dist = Math.hypot(dx, dy) || 0.0001;
  const total = pin.a.invMass + pin.b.invMass;
  if (total === 0) return;
  const err = (dist - pin.length) * 0.6;
  const nx = dx / dist;
  const ny = dy / dist;
  pin.a.x += nx * err * (pin.a.invMass / total);
  pin.a.y += ny * err * (pin.a.invMass / total);
  pin.b.x -= nx * err * (pin.b.invMass / total);
  pin.b.y -= ny * err * (pin.b.invMass / total);
}

// ---- the step ---------------------------------------------------------------

const MAX_SPEED = 2600;
const MAX_SPIN = 32;

/**
 * Advance every body by `dt` seconds under `gravity` (signed). `drive` is
 * -1, 0 or 1: pinned wheels (body.motor) are torqued toward a spin that
 * rolls the vehicle that way. `onImpact(contact, strength)` is told about
 * hard hits, for effects. Sleeping bodies are skipped unless touched.
 */
export function simulate(bodies, pins, dt, gravity, drive = 0, onImpact = null) {
  const substeps = 5;
  const h = dt / substeps;
  const contacts = [];
  // Waking a body also wakes whatever is pinned to it: a car is one machine,
  // and a sleeping chassis must not anchor its wheels in place.
  const wakeLinked = (body) => {
    wake(body);
    for (const pin of pins) {
      if (pin.a === body) wake(pin.b);
      if (pin.b === body) wake(pin.a);
    }
  };
  // Driving wakes the pinned wheels: a car that settled to sleep must still
  // answer the arrow keys.
  if (drive !== 0) {
    for (const body of bodies) if (body.motor) wakeLinked(body);
  }
  for (let s = 0; s < substeps; s++) {
    for (const body of bodies) {
      if (body.invMass === 0 || body.sleeping) continue;
      body.vy += gravity * h;
      if (body.motor && drive !== 0) {
        const target = drive * 13;
        const diff = target - body.va;
        body.va += Math.max(-38 * h, Math.min(38 * h, diff * 6 * h));
      }
      const speed = Math.hypot(body.vx, body.vy);
      if (speed > MAX_SPEED) {
        body.vx = (body.vx / speed) * MAX_SPEED;
        body.vy = (body.vy / speed) * MAX_SPEED;
      }
      body.va = Math.max(-MAX_SPIN, Math.min(MAX_SPIN, body.va));
    }
    // Broad and narrow phase.
    contacts.length = 0;
    for (let i = 0; i < bodies.length; i++) {
      const a = bodies[i];
      for (let j = i + 1; j < bodies.length; j++) {
        const b = bodies[j];
        if (a.invMass === 0 && b.invMass === 0) continue;
        if (a.sleeping && b.sleeping) continue;
        const dx = b.x - a.x;
        const dy = b.y - a.y;
        const reach = boundingRadius(a) + boundingRadius(b);
        if (dx * dx + dy * dy > reach * reach) continue;
        const before = contacts.length;
        collidePair(a, b, contacts);
        if (contacts.length > before) {
          if (a.sleeping && (Math.abs(b.vx) + Math.abs(b.vy) > 24 || b.invMass === 0)) wakeLinked(a);
          if (b.sleeping && (Math.abs(a.vx) + Math.abs(a.vy) > 24 || a.invMass === 0)) wakeLinked(b);
        }
      }
    }
    for (const c of contacts) prepareContact(c);
    for (let iter = 0; iter < 10; iter++) {
      for (const c of contacts) solveContactVelocity(c);
      for (const pin of pins) solvePinVelocity(pin);
    }
    if (onImpact) {
      for (const c of contacts) {
        if (c.jn > 260) onImpact(c, Math.min(1, c.jn / 1400));
      }
    }
    for (const body of bodies) {
      if (body.invMass === 0 || body.sleeping) continue;
      body.x += body.vx * h;
      body.y += body.vy * h;
      body.angle += body.va * h;
    }
    // Positional correction on fresh contacts, then the pins.
    contacts.length = 0;
    for (let i = 0; i < bodies.length; i++) {
      const a = bodies[i];
      for (let j = i + 1; j < bodies.length; j++) {
        const b = bodies[j];
        if (a.invMass === 0 && b.invMass === 0) continue;
        const dx = b.x - a.x;
        const dy = b.y - a.y;
        const reach = boundingRadius(a) + boundingRadius(b);
        if (dx * dx + dy * dy > reach * reach) continue;
        collidePair(a, b, contacts);
      }
    }
    for (const c of contacts) correctContactPosition(c);
    for (const pin of pins) correctPinPosition(pin);
  }
  // Sleep bookkeeping: bodies that stay slow nod off. A nearly-still body is
  // also damped a little each step — the settle friction that lets a stack
  // actually reach stillness instead of creeping at a few pixels a second.
  for (const body of bodies) {
    if (body.invMass === 0 || body.sleeping) continue;
    const speed = Math.hypot(body.vx, body.vy);
    if (speed < 26 && Math.abs(body.va) < 0.6) {
      body.vx *= 0.85;
      body.vy *= 0.85;
      body.va *= 0.85;
    }
    if (speed < 15 && Math.abs(body.va) < 0.35) {
      body.sleepTime += dt;
      if (body.sleepTime > 0.45) {
        body.sleeping = true;
        body.vx = 0;
        body.vy = 0;
        body.va = 0;
      }
    } else {
      body.sleepTime = 0;
    }
  }
}
