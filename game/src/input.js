// Keyboard and pointer input. Held keys give a movement vector; one-shot presses (gather,
// eat, swing, build, pause, confirm) are queued as bit flags and taken once by the loop, so a
// press between two frames is never lost and never counted twice. The mouse position is kept in
// logical field coordinates for aiming the axe and placing builds.

export const ACTION_CONFIRM = 1;
export const ACTION_PAUSE = 2;
export const ACTION_GATHER = 4;
export const ACTION_EAT = 8;
export const ACTION_SWING = 16;
export const ACTION_BUILD_FIRE = 32;
export const ACTION_BUILD_SPIKES = 64;
export const ACTION_CANCEL = 128;
export const ACTION_CLICK = 256;

const UP = new Set(['ArrowUp', 'KeyW']);
const DOWN = new Set(['ArrowDown', 'KeyS']);
const LEFT = new Set(['ArrowLeft', 'KeyA']);
const RIGHT = new Set(['ArrowRight', 'KeyD']);
const CONFIRM = new Set(['Space', 'Enter']);
const PAUSE = new Set(['KeyP', 'Escape']);
const GATHER = new Set(['KeyE']);
const EAT = new Set(['KeyF']);
const BUILD_FIRE = new Set(['Digit1']);
const BUILD_SPIKES = new Set(['Digit2']);

export function createInput(canvas, toField) {
  let up = false;
  let down = false;
  let left = false;
  let right = false;
  let actions = 0;
  let mouseX = 640;
  let mouseY = 360;
  let mouseDown = false;

  function trackKey(event, value) {
    if (UP.has(event.code)) up = value;
    else if (DOWN.has(event.code)) down = value;
    else if (LEFT.has(event.code)) left = value;
    else if (RIGHT.has(event.code)) right = value;
    else return false;
    return true;
  }

  window.addEventListener('keydown', (event) => {
    if (trackKey(event, true)) {
      event.preventDefault();
      return;
    }
    if (CONFIRM.has(event.code)) {
      if (!event.repeat) actions |= ACTION_CONFIRM | ACTION_SWING;
    } else if (PAUSE.has(event.code)) {
      if (!event.repeat) actions |= ACTION_PAUSE | ACTION_CANCEL;
    } else if (GATHER.has(event.code)) {
      if (!event.repeat) actions |= ACTION_GATHER;
    } else if (EAT.has(event.code)) {
      if (!event.repeat) actions |= ACTION_EAT;
    } else if (BUILD_FIRE.has(event.code)) {
      if (!event.repeat) actions |= ACTION_BUILD_FIRE;
    } else if (BUILD_SPIKES.has(event.code)) {
      if (!event.repeat) actions |= ACTION_BUILD_SPIKES;
    } else return;
    event.preventDefault();
  });
  window.addEventListener('keyup', (event) => {
    trackKey(event, false);
  });
  // A key released while the tab is hidden never sends keyup: let go of everything on blur.
  window.addEventListener('blur', () => {
    up = false;
    down = false;
    left = false;
    right = false;
    mouseDown = false;
  });

  function updateMouse(event) {
    const point = toField(event.clientX, event.clientY);
    mouseX = point.x;
    mouseY = point.y;
  }
  canvas.addEventListener('pointermove', updateMouse);
  canvas.addEventListener('pointerdown', (event) => {
    updateMouse(event);
    mouseDown = true;
    actions |= ACTION_CLICK;
    if (event.button === 2) actions |= ACTION_CANCEL;
  });
  canvas.addEventListener('pointerup', () => {
    mouseDown = false;
  });
  canvas.addEventListener('contextmenu', (event) => event.preventDefault());

  return {
    /** Normalised movement vector from the held keys, as {x, y}. */
    moveVector() {
      const x = (right ? 1 : 0) - (left ? 1 : 0);
      const y = (down ? 1 : 0) - (up ? 1 : 0);
      if (x === 0 && y === 0) return { x: 0, y: 0 };
      const length = Math.hypot(x, y);
      return { x: x / length, y: y / length };
    },
    /** The one-shot presses since the last call, as ACTION_* flags. */
    takeActions() {
      const taken = actions;
      actions = 0;
      return taken;
    },
    /** The mouse position in logical field coordinates. */
    mouse() {
      return { x: mouseX, y: mouseY, down: mouseDown };
    },
  };
}
