// Wildhollow input: keyboard movement and actions, plus the mouse for placing
// builds and swinging the axe. The game never needs the mouse — every action
// has a key — but clicking is a natural way to aim the axe.
export function createInput(canvas) {
  const input = {
    // Held movement keys, as -1/0/1 each frame.
    moveX: 0,
    moveY: 0,
    // Keys pressed since the last frame was consumed.
    pressed: new Set(),
    // Mouse position in canvas pixels, and a click since the last frame.
    mouseX: 0,
    mouseY: 0,
    clicked: false,
    clickX: 0,
    clickY: 0,
    keys: new Set(),
  };

  const MOVE_KEYS = {
    KeyW: [0, -1],
    ArrowUp: [0, -1],
    KeyS: [0, 1],
    ArrowDown: [0, 1],
    KeyA: [-1, 0],
    ArrowLeft: [-1, 0],
    KeyD: [1, 0],
    ArrowRight: [1, 0],
  };

  function recompute() {
    let x = 0;
    let y = 0;
    for (const [code, [dx, dy]] of Object.entries(MOVE_KEYS)) {
      if (input.keys.has(code)) {
        x += dx;
        y += dy;
      }
    }
    input.moveX = x;
    input.moveY = y;
  }

  window.addEventListener('keydown', (event) => {
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(event.code)) {
      event.preventDefault();
    }
    if (!event.repeat) input.pressed.add(event.code);
    input.keys.add(event.code);
    recompute();
  });
  window.addEventListener('keyup', (event) => {
    input.keys.delete(event.code);
    recompute();
  });
  window.addEventListener('blur', () => {
    input.keys.clear();
    recompute();
  });

  canvas.addEventListener('mousemove', (event) => {
    const rect = canvas.getBoundingClientRect();
    input.mouseX = event.clientX - rect.left;
    input.mouseY = event.clientY - rect.top;
  });
  canvas.addEventListener('mousedown', (event) => {
    const rect = canvas.getBoundingClientRect();
    input.mouseX = event.clientX - rect.left;
    input.mouseY = event.clientY - rect.top;
    input.clicked = true;
    input.clickX = input.mouseX;
    input.clickY = input.mouseY;
  });

  // Called once per frame after the game has read the input.
  input.endFrame = () => {
    input.pressed.clear();
    input.clicked = false;
  };

  return input;
}
