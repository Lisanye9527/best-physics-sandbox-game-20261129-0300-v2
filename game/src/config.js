// Tumble Yard's shared constants: the view, the ground, gravity, the piece
// materials and the toolbar layout. Render and input both read the layout
// from here, so the buttons that are drawn are exactly the ones that click.

export const VIEW = { width: 1280, height: 720 };

/** The y of the ground's top surface; the yard floor the pieces rest on. */
export const GROUND_Y = 664;

/** Downward pull in pixels per second squared (flips sign with the G key). */
export const GRAVITY = 1900;

/** The fixed simulation step, in seconds: the world always advances by this. */
export const STEP = 1 / 60;

/** Most dynamic pieces the yard holds at once; the oldest is retired past it. */
export const MAX_BODIES = 150;

/** Toolbar strip height in pixels; the yard starts below it. */
export const BAR_HEIGHT = 58;

/**
 * What each spawnable piece is made of: size, density, grip and bounce.
 * Sizes are full width/height in pixels (radius for the round pieces).
 */
export const MATERIALS = {
  crate: { width: 46, height: 46, density: 1.0, friction: 0.75, restitution: 0.08 },
  plank: { width: 132, height: 20, density: 0.8, friction: 0.7, restitution: 0.06 },
  ball: { radius: 21, density: 0.65, friction: 0.45, restitution: 0.62 },
  wheel: { radius: 26, density: 1.1, friction: 0.95, restitution: 0.12 },
  ramp: { width: 170, height: 22, density: 0, friction: 0.55, restitution: 0.04 },
};

/** Ball colours, picked in turn so a rain of balls is not all one colour. */
export const BALL_COLORS = ['#e2483d', '#f2a03d', '#2e9e6b', '#3d7de2', '#8a5fd6', '#e2639e'];

/** The spawn and work tools, left to right; `key` is the keyboard shortcut. */
export const TOOLS = [
  { id: 'crate', key: '1', label: 'Crate' },
  { id: 'plank', key: '2', label: 'Plank' },
  { id: 'ball', key: '3', label: 'Ball' },
  { id: 'wheel', key: '4', label: 'Wheel' },
  { id: 'ramp', key: '5', label: 'Ramp' },
  { id: 'pin', key: '6', label: 'Pin' },
  { id: 'eraser', key: '7', label: 'Erase' },
];

/** One-click scenes that stage a build in the middle of the yard. */
export const SCENES = [
  { id: 'tower', label: 'Tower' },
  { id: 'car', label: 'Car' },
  { id: 'rain', label: 'Rain' },
];

/** The action buttons at the right of the toolbar. */
export const ACTIONS = [
  { id: 'pause', label: 'Pause' },
  { id: 'gravity', label: 'Gravity' },
  { id: 'clear', label: 'Clear' },
];

/**
 * The toolbar's rectangles, in canvas pixels: every tool, scene and action
 * button in order, each tagged with its kind. Render draws these and input
 * hit-tests them; nothing else decides where a button is.
 */
export function toolbarLayout() {
  const rects = [];
  let x = 10;
  const y = 9;
  const h = 40;
  for (const tool of TOOLS) {
    rects.push({ kind: 'tool', id: tool.id, label: tool.label, key: tool.key, x, y, w: 84, h });
    x += 84 + 6;
  }
  x += 8;
  for (const scene of SCENES) {
    rects.push({ kind: 'scene', id: scene.id, label: scene.label, x, y, w: 74, h });
    x += 74 + 6;
  }
  x += 8;
  for (const action of ACTIONS) {
    const w = action.id === 'gravity' ? 76 : 66;
    rects.push({ kind: 'action', id: action.id, label: action.label, x, y, w, h });
    x += w + 6;
  }
  return rects;
}

/** The hint line for each tool, shown at the bottom of the screen. */
export const HINTS = {
  crate: 'Click to drop a crate. Drag a piece to move it; fling it to throw.',
  plank: 'Click to lay a plank. Press R to turn the next piece before you place it.',
  ball: 'Click to drop a ball. Get a ball through the star hoop to score.',
  wheel: 'Click to add a wheel. Pin two wheels to a plank and drive with the arrow keys.',
  ramp: 'Click to bolt down a ramp. Ramps never move; everything else rolls on them.',
  pin: 'Click one piece, then another, to pin them together. Click a pin to cut it.',
  eraser: 'Click a piece to take it out of the yard.',
};
