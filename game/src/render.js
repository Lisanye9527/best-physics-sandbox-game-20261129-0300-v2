// Canvas drawing for Tumble Yard: the yard scenery, the pieces with their
// materials, the pins, the hoop, impact effects, the toolbar and the HUD.
// Everything is drawn from the world's state plus the small `ui` object the
// input module keeps (selected tool, mouse, ghost preview); render keeps no
// state of its own.

import { BAR_HEIGHT, GROUND_Y, HINTS, MATERIALS, VIEW, toolbarLayout } from './config.js';
import { pinAnchorWorld } from './physics.js';

const SKY_TOP = '#8ec9ee';
const SKY_BOTTOM = '#e6f6ff';

/** Rounded rectangle path (the toolbar's buttons are all this shape). */
function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

/** The sky, sun, clouds and hills behind the yard. */
function drawScenery(ctx) {
  const sky = ctx.createLinearGradient(0, 0, 0, GROUND_Y);
  sky.addColorStop(0, SKY_TOP);
  sky.addColorStop(1, SKY_BOTTOM);
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  // Sun with a soft halo.
  ctx.fillStyle = 'rgba(255, 236, 160, 0.55)';
  ctx.beginPath();
  ctx.arc(1120, 118, 58, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#ffd94d';
  ctx.beginPath();
  ctx.arc(1120, 118, 38, 0, Math.PI * 2);
  ctx.fill();
  // Clouds: three flat-bottomed puffs at fixed spots.
  ctx.fillStyle = 'rgba(255,255,255,0.92)';
  for (const [cx, cy, s] of [[210, 110, 1], [560, 76, 0.7], [880, 140, 0.85]]) {
    ctx.beginPath();
    ctx.arc(cx, cy, 26 * s, 0, Math.PI * 2);
    ctx.arc(cx + 26 * s, cy + 4 * s, 20 * s, 0, Math.PI * 2);
    ctx.arc(cx - 27 * s, cy + 5 * s, 18 * s, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillRect(cx - 44 * s, cy, 90 * s, 12 * s);
  }
  // Rolling hills along the horizon.
  ctx.fillStyle = '#9ed08a';
  ctx.beginPath();
  ctx.moveTo(0, GROUND_Y);
  ctx.quadraticCurveTo(220, GROUND_Y - 92, 470, GROUND_Y - 28);
  ctx.quadraticCurveTo(700, GROUND_Y + 18, 940, GROUND_Y - 52);
  ctx.quadraticCurveTo(1120, GROUND_Y - 84, 1280, GROUND_Y - 20);
  ctx.lineTo(1280, GROUND_Y);
  ctx.closePath();
  ctx.fill();
  // The ground: dirt with a grass lip and a few stones.
  ctx.fillStyle = '#8a6844';
  ctx.fillRect(0, GROUND_Y, VIEW.width, VIEW.height - GROUND_Y);
  ctx.fillStyle = '#6f9f4f';
  ctx.fillRect(0, GROUND_Y, VIEW.width, 12);
  ctx.fillStyle = 'rgba(0,0,0,0.13)';
  for (const [x, y, r] of [[140, 692, 7], [420, 704, 5], [760, 690, 6], [1010, 706, 5], [90, 710, 4]]) {
    ctx.beginPath();
    ctx.ellipse(x, y, r, r * 0.55, 0, 0, Math.PI * 2);
    ctx.fill();
  }
}

/** A soft shadow copy of a piece's shape, drawn under the piece itself. */
function drawShadow(ctx, body) {
  ctx.save();
  ctx.translate(body.x + 5, body.y + 7);
  ctx.rotate(body.angle);
  ctx.fillStyle = 'rgba(30, 40, 30, 0.20)';
  if (body.radius > 0) {
    ctx.beginPath();
    ctx.arc(0, 0, body.radius, 0, Math.PI * 2);
    ctx.fill();
  } else {
    ctx.fillRect(-body.hw, -body.hh, body.hw * 2, body.hh * 2);
  }
  ctx.restore();
}

/** Wood: base, border, grain lines along the length, and darker end caps. */
function drawWood(ctx, body, base, dark) {
  const w = body.hw * 2;
  const h = body.hh * 2;
  ctx.fillStyle = base;
  ctx.fillRect(-body.hw, -body.hh, w, h);
  ctx.strokeStyle = dark;
  ctx.lineWidth = 3;
  ctx.strokeRect(-body.hw + 1.5, -body.hh + 1.5, w - 3, h - 3);
  ctx.strokeStyle = 'rgba(90, 55, 20, 0.35)';
  ctx.lineWidth = 1.5;
  const lines = Math.max(1, Math.floor(h / 12));
  for (let i = 1; i <= lines; i++) {
    const y = -body.hh + (h * i) / (lines + 1);
    ctx.beginPath();
    ctx.moveTo(-body.hw + 5, y);
    ctx.bezierCurveTo(-body.hw + w * 0.3, y + 2, body.hw - w * 0.3, y - 2, body.hw - 5, y);
    ctx.stroke();
  }
}

function drawCrate(ctx, body) {
  drawWood(ctx, body, '#b57e42', '#7d5527');
  const w = body.hw * 2;
  const h = body.hh * 2;
  ctx.strokeStyle = 'rgba(90, 55, 20, 0.55)';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(-body.hw + 4, -body.hh + 4);
  ctx.lineTo(body.hw - 4, body.hh - 4);
  ctx.moveTo(body.hw - 4, -body.hh + 4);
  ctx.lineTo(-body.hw + 4, body.hh - 4);
  ctx.stroke();
  ctx.fillStyle = '#5d3c1c';
  for (const [x, y] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) {
    ctx.beginPath();
    ctx.arc(x * (body.hw - 7), y * (body.hh - 7), 2.2, 0, Math.PI * 2);
    ctx.fill();
  }
  void w;
  void h;
}

function drawBall(ctx, body) {
  ctx.fillStyle = body.color ?? '#e2483d';
  ctx.beginPath();
  ctx.arc(0, 0, body.radius, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = 'rgba(0,0,0,0.28)';
  ctx.lineWidth = 2.5;
  ctx.stroke();
  // A curved stripe that turns with the ball, and a shine spot.
  ctx.strokeStyle = 'rgba(255,255,255,0.65)';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.arc(0, 0, body.radius * 0.62, 0.4, Math.PI * 1.25);
  ctx.stroke();
  ctx.fillStyle = 'rgba(255,255,255,0.5)';
  ctx.beginPath();
  ctx.arc(-body.radius * 0.35, -body.radius * 0.4, body.radius * 0.22, 0, Math.PI * 2);
  ctx.fill();
}

function drawWheel(ctx, body) {
  ctx.fillStyle = '#33383e';
  ctx.beginPath();
  ctx.arc(0, 0, body.radius, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#1d2126';
  ctx.lineWidth = 3;
  ctx.stroke();
  // Tread blocks around the rim.
  ctx.fillStyle = '#454c54';
  for (let i = 0; i < 10; i++) {
    const a = (i / 10) * Math.PI * 2;
    ctx.save();
    ctx.rotate(a);
    ctx.fillRect(body.radius - 7, -3.5, 6, 7);
    ctx.restore();
  }
  // Spokes and hub.
  ctx.strokeStyle = '#c8ccd2';
  ctx.lineWidth = 4;
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * Math.PI * 2;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(Math.cos(a) * (body.radius - 6), Math.sin(a) * (body.radius - 6));
    ctx.stroke();
  }
  ctx.fillStyle = '#9aa1a9';
  ctx.beginPath();
  ctx.arc(0, 0, 7, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#565d64';
  ctx.beginPath();
  ctx.arc(0, 0, 3, 0, Math.PI * 2);
  ctx.fill();
}

function drawRamp(ctx, body) {
  const w = body.hw * 2;
  const h = body.hh * 2;
  ctx.fillStyle = '#8494ab';
  ctx.fillRect(-body.hw, -body.hh, w, h);
  ctx.strokeStyle = '#5a6a82';
  ctx.lineWidth = 3;
  ctx.strokeRect(-body.hw + 1.5, -body.hh + 1.5, w - 3, h - 3);
  // Hazard chevrons along the top face.
  ctx.strokeStyle = 'rgba(255, 205, 60, 0.85)';
  ctx.lineWidth = 3;
  for (let x = -body.hw + 12; x < body.hw - 8; x += 24) {
    ctx.beginPath();
    ctx.moveTo(x, -body.hh + 4);
    ctx.lineTo(x + 8, -2);
    ctx.lineTo(x, -body.hh + 12);
    ctx.stroke();
  }
  ctx.fillStyle = '#5a6a82';
  for (const x of [-body.hw + 8, body.hw - 8]) {
    ctx.beginPath();
    ctx.arc(x, 0, 3, 0, Math.PI * 2);
    ctx.fill();
  }
}

/** The ramp's support struts, drawn in world space down to the ground. */
function drawRampStruts(ctx, body) {
  const cos = Math.cos(body.angle);
  const sin = Math.sin(body.angle);
  ctx.strokeStyle = '#5a6a82';
  ctx.lineWidth = 6;
  for (const s of [-0.72, 0.72]) {
    const lx = s * body.hw;
    const wx = body.x + cos * lx - sin * body.hh;
    const wy = body.y + sin * lx + cos * body.hh;
    if (GROUND_Y - wy > 8) {
      ctx.beginPath();
      ctx.moveTo(wx, wy);
      ctx.lineTo(wx, GROUND_Y);
      ctx.stroke();
    }
  }
}

/** The hoop's fixed parts (pole, board, rims) and its net. */
function drawHoop(ctx, world) {
  const rims = world.bodies.filter((b) => b.kind === 'rim');
  for (const body of world.bodies) {
    if (body.kind === 'pole') {
      ctx.fillStyle = '#6b7683';
      ctx.fillRect(body.x - body.hw, body.y - body.hh, body.hw * 2, body.hh * 2);
    } else if (body.kind === 'board') {
      ctx.fillStyle = '#f4f6f8';
      ctx.fillRect(body.x - body.hw, body.y - body.hh, body.hw * 2, body.hh * 2);
      ctx.strokeStyle = '#33414f';
      ctx.lineWidth = 3;
      ctx.strokeRect(body.x - body.hw, body.y - body.hh, body.hw * 2, body.hh * 2);
      ctx.strokeStyle = '#e2713a';
      ctx.lineWidth = 2.5;
      ctx.strokeRect(body.x - body.hw - 13, body.y + 8, 26, 22);
    } else if (body.kind === 'rim') {
      ctx.fillStyle = '#e2571e';
      roundRect(ctx, body.x - body.hw, body.y - body.hh, body.hw * 2, body.hh * 2, 4);
      ctx.fill();
    }
  }
  if (rims.length === 2) {
    const [left, right] = rims[0].x < rims[1].x ? rims : [rims[1], rims[0]];
    const topY = left.y + 4;
    ctx.strokeStyle = 'rgba(240,240,240,0.9)';
    ctx.lineWidth = 1.6;
    for (let i = 0; i <= 4; i++) {
      const t = i / 4;
      const xTop = left.x + 6 + t * (right.x - left.x - 12);
      const xBottom = left.x + 16 + t * (right.x - left.x - 32);
      ctx.beginPath();
      ctx.moveTo(xTop, topY);
      ctx.lineTo(xBottom, topY + 30);
      ctx.stroke();
    }
    ctx.beginPath();
    ctx.moveTo(left.x + 14, topY + 30);
    ctx.lineTo(right.x - 14, topY + 30);
    ctx.stroke();
  }
}

/** One dynamic piece, in its own translated/rotated frame. */
function drawPiece(ctx, body) {
  ctx.save();
  ctx.translate(body.x, body.y);
  ctx.rotate(body.angle);
  if (body.kind === 'crate') drawCrate(ctx, body);
  else if (body.kind === 'plank') drawWood(ctx, body, '#c99a5b', '#8a6535');
  else if (body.kind === 'ball') drawBall(ctx, body);
  else if (body.kind === 'wheel') drawWheel(ctx, body);
  else if (body.kind === 'ramp') drawRamp(ctx, body);
  ctx.restore();
}

/** Speed streaks behind anything moving fast, so motion reads in a still. */
function drawStreaks(ctx, body) {
  const speed = Math.hypot(body.vx, body.vy);
  if (speed < 430) return;
  const nx = body.vx / speed;
  const ny = body.vy / speed;
  ctx.strokeStyle = 'rgba(255,255,255,0.55)';
  ctx.lineWidth = 3;
  for (const off of [-13, 0, 13]) {
    const px = -ny * off;
    const py = nx * off;
    ctx.beginPath();
    ctx.moveTo(body.x + px - nx * 24, body.y + py - ny * 24);
    ctx.lineTo(body.x + px - nx * (24 + Math.min(52, speed * 0.07)), body.y + py - ny * (24 + Math.min(52, speed * 0.07)));
    ctx.stroke();
  }
}

/** Impact puffs and goal stars, fading over their short lives. */
function drawEffects(ctx, world) {
  for (const e of world.effects) {
    const t = e.age / e.life;
    if (e.kind === 'puff') {
      ctx.fillStyle = `rgba(235, 228, 214, ${0.5 * (1 - t)})`;
      ctx.beginPath();
      ctx.arc(e.x, e.y, 6 + 24 * t, 0, Math.PI * 2);
      ctx.fill();
    } else {
      const r = 8 + 20 * t;
      ctx.strokeStyle = `rgba(255, 196, 0, ${1 - t})`;
      ctx.lineWidth = 3;
      ctx.beginPath();
      for (let i = 0; i < 8; i++) {
        const a = (i / 8) * Math.PI * 2 + 0.4;
        ctx.moveTo(e.x + Math.cos(a) * r * 0.4, e.y + Math.sin(a) * r * 0.4);
        ctx.lineTo(e.x + Math.cos(a) * r, e.y + Math.sin(a) * r);
      }
      ctx.stroke();
      ctx.fillStyle = `rgba(255, 205, 40, ${1 - t})`;
      ctx.font = '700 22px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('★', e.x, e.y - 16 - 18 * t);
    }
  }
}

/** The pins: a rod between the two anchor points, with a bolt at each end. */
function drawPins(ctx, world) {
  for (const pin of world.pins) {
    const pa = pinAnchorWorld(pin, 'a');
    const pb = pinAnchorWorld(pin, 'b');
    ctx.strokeStyle = '#4a4238';
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.moveTo(pa.x, pa.y);
    ctx.lineTo(pb.x, pb.y);
    ctx.stroke();
    ctx.fillStyle = '#2e2a24';
    for (const p of [pa, pb]) {
      ctx.beginPath();
      ctx.arc(p.x, p.y, 4.5, 0, Math.PI * 2);
      ctx.fill();
    }
  }
}

/** A small icon for each tool, drawn inside its button. */
function drawToolIcon(ctx, id, cx, cy) {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.lineWidth = 2.4;
  if (id === 'crate') {
    ctx.fillStyle = '#b57e42';
    ctx.strokeStyle = '#7d5527';
    ctx.fillRect(-10, -10, 20, 20);
    ctx.strokeRect(-10, -10, 20, 20);
    ctx.beginPath();
    ctx.moveTo(-10, -10);
    ctx.lineTo(10, 10);
    ctx.moveTo(10, -10);
    ctx.lineTo(-10, 10);
    ctx.stroke();
  } else if (id === 'plank') {
    ctx.fillStyle = '#c99a5b';
    ctx.strokeStyle = '#8a6535';
    ctx.fillRect(-14, -5, 28, 10);
    ctx.strokeRect(-14, -5, 28, 10);
  } else if (id === 'ball') {
    ctx.fillStyle = '#e2483d';
    ctx.beginPath();
    ctx.arc(0, 0, 10, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.7)';
    ctx.beginPath();
    ctx.arc(0, 0, 6, 0.5, 2.4);
    ctx.stroke();
  } else if (id === 'wheel') {
    ctx.fillStyle = '#33383e';
    ctx.beginPath();
    ctx.arc(0, 0, 11, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#c8ccd2';
    for (let i = 0; i < 3; i++) {
      const a = (i / 3) * Math.PI;
      ctx.beginPath();
      ctx.moveTo(-Math.cos(a) * 8, -Math.sin(a) * 8);
      ctx.lineTo(Math.cos(a) * 8, Math.sin(a) * 8);
      ctx.stroke();
    }
  } else if (id === 'ramp') {
    ctx.fillStyle = '#8494ab';
    ctx.beginPath();
    ctx.moveTo(-13, 8);
    ctx.lineTo(13, 8);
    ctx.lineTo(13, -8);
    ctx.closePath();
    ctx.fill();
  } else if (id === 'pin') {
    ctx.strokeStyle = '#4a4238';
    ctx.lineWidth = 3.4;
    ctx.beginPath();
    ctx.moveTo(-9, 7);
    ctx.lineTo(9, -7);
    ctx.stroke();
    ctx.fillStyle = '#2e2a24';
    ctx.beginPath();
    ctx.arc(-9, 7, 3.6, 0, Math.PI * 2);
    ctx.arc(9, -7, 3.6, 0, Math.PI * 2);
    ctx.fill();
  } else if (id === 'eraser') {
    ctx.fillStyle = '#e58bb0';
    ctx.strokeStyle = '#a34d74';
    ctx.save();
    ctx.rotate(-0.5);
    ctx.fillRect(-11, -6, 22, 12);
    ctx.strokeRect(-11, -6, 22, 12);
    ctx.restore();
  }
  ctx.restore();
}

/** The toolbar: buttons, the score read-out and the title. */
function drawToolbar(ctx, world, ui) {
  ctx.fillStyle = '#2f3a46';
  ctx.fillRect(0, 0, VIEW.width, BAR_HEIGHT);
  ctx.fillStyle = 'rgba(255,255,255,0.14)';
  ctx.fillRect(0, BAR_HEIGHT - 2, VIEW.width, 2);
  for (const rect of toolbarLayout()) {
    const selected = rect.kind === 'tool' && rect.id === ui.tool;
    const active = rect.kind === 'action' && rect.id === 'pause' && world.paused;
    ctx.fillStyle = selected ? '#f2a03d' : active ? '#7d5527' : '#46586a';
    roundRect(ctx, rect.x, rect.y, rect.w, rect.h, 8);
    ctx.fill();
    ctx.strokeStyle = selected ? '#ffd94d' : 'rgba(255,255,255,0.25)';
    ctx.lineWidth = selected ? 2.4 : 1.2;
    ctx.stroke();
    ctx.fillStyle = '#fff';
    ctx.textAlign = 'center';
    if (rect.kind === 'tool') {
      drawToolIcon(ctx, rect.id, rect.x + 17, rect.y + rect.h / 2);
      ctx.font = '600 11.5px system-ui, sans-serif';
      ctx.textAlign = 'left';
      ctx.fillText(rect.label, rect.x + 31, rect.y + rect.h / 2 - 1);
      ctx.fillStyle = 'rgba(255,255,255,0.65)';
      ctx.font = '600 9.5px system-ui, sans-serif';
      ctx.fillText(rect.key, rect.x + 31, rect.y + rect.h / 2 + 12);
    } else {
      ctx.font = '600 12.5px system-ui, sans-serif';
      ctx.fillText(rect.label, rect.x + rect.w / 2, rect.y + rect.h / 2 + 4);
    }
  }
  // Score and title at the right.
  ctx.textAlign = 'right';
  ctx.fillStyle = '#ffd94d';
  ctx.font = '700 21px system-ui, sans-serif';
  ctx.fillText(`★ ${world.goals}`, VIEW.width - 118, 38);
  ctx.fillStyle = '#fff';
  ctx.font = '600 12.5px system-ui, sans-serif';
  ctx.fillText(`${world.bodies.filter((b) => b.invMass > 0).length} pieces`, VIEW.width - 16, 26);
  ctx.fillStyle = 'rgba(255,255,255,0.7)';
  ctx.font = '600 11px system-ui, sans-serif';
  const gravityNote = world.gravitySign > 0 ? 'gravity down' : 'gravity UP';
  ctx.fillText(world.paused ? 'paused' : gravityNote, VIEW.width - 16, 44);
}

/** The hint strip along the bottom. */
function drawHint(ctx, world, ui) {
  ctx.fillStyle = 'rgba(24, 30, 36, 0.82)';
  ctx.fillRect(0, VIEW.height - 26, VIEW.width, 26);
  ctx.fillStyle = '#e8eef4';
  ctx.font = '12.5px system-ui, sans-serif';
  ctx.textAlign = 'left';
  const pinned = world.bodies.some((b) => b.motor);
  const hint = pinned && ui.tool !== 'pin' ? 'Arrow keys drive the pinned wheels. ' + (HINTS[ui.tool] ?? '') : HINTS[ui.tool] ?? '';
  ctx.fillText(hint, 12, VIEW.height - 9);
  ctx.textAlign = 'right';
  ctx.fillStyle = 'rgba(232,238,244,0.75)';
  ctx.fillText('TUMBLE YARD', VIEW.width - 12, VIEW.height - 9);
}

/** The translucent piece the player is about to place. */
function drawPreview(ctx, world, ui) {
  if (!ui.preview) return;
  const material = MATERIALS[ui.tool];
  if (!material) return;
  const { x, y } = ui.preview;
  ctx.save();
  ctx.globalAlpha = 0.45;
  ctx.translate(x, y);
  ctx.rotate(ui.tool === 'ramp' ? -0.46 : ui.placeAngle);
  const ghost = { kind: ui.tool, hw: (material.width ?? 0) / 2, hh: (material.height ?? 0) / 2, radius: material.radius ?? 0, angle: 0, color: '#e2483d' };
  if (ui.tool === 'crate') drawCrate(ctx, ghost);
  else if (ui.tool === 'plank') drawWood(ctx, ghost, '#c99a5b', '#8a6535');
  else if (ui.tool === 'ball') drawBall(ctx, ghost);
  else if (ui.tool === 'wheel') drawWheel(ctx, ghost);
  else if (ui.tool === 'ramp') drawRamp(ctx, ghost);
  ctx.restore();
}

/** Draw the whole frame: scenery, hoop, pieces, pins, effects, UI. */
export function drawWorld(ctx, world, ui) {
  drawScenery(ctx);
  drawHoop(ctx, world);
  for (const body of world.bodies) {
    if (body.kind === 'ramp') drawRampStruts(ctx, body);
  }
  for (const body of world.bodies) {
    if (body.invMass > 0 || body.kind === 'ramp') drawShadow(ctx, body);
  }
  for (const body of world.bodies) {
    if (body.kind === 'ground' || body.kind === 'wall' || body.kind === 'ceiling') continue;
    if (body.kind === 'pole' || body.kind === 'board' || body.kind === 'rim') continue;
    drawStreaks(ctx, body);
    drawPiece(ctx, body);
  }
  drawPins(ctx, world);
  drawEffects(ctx, world);
  // A pin half-made: a dashed line from the first pick to the mouse.
  if (ui.pinStart) {
    ctx.strokeStyle = 'rgba(46,42,36,0.8)';
    ctx.lineWidth = 3;
    ctx.setLineDash([7, 6]);
    ctx.beginPath();
    ctx.moveTo(ui.pinStart.x, ui.pinStart.y);
    ctx.lineTo(ui.mouse.x, ui.mouse.y);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.fillStyle = '#2e2a24';
    ctx.beginPath();
    ctx.arc(ui.pinStart.x, ui.pinStart.y, 5, 0, Math.PI * 2);
    ctx.fill();
  }
  drawPreview(ctx, world, ui);
  drawToolbar(ctx, world, ui);
  drawHint(ctx, world, ui);
  if (world.paused) {
    ctx.fillStyle = 'rgba(20, 26, 32, 0.35)';
    ctx.fillRect(0, BAR_HEIGHT, VIEW.width, VIEW.height - BAR_HEIGHT);
    ctx.fillStyle = '#fff';
    ctx.font = '800 44px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('PAUSED', VIEW.width / 2, VIEW.height / 2);
  }
}
