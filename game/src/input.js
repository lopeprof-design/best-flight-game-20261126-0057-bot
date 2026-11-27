// Keyboard and mouse state, kept in one place so the game loop
// never reads the DOM directly. Arrow keys steer; W/S work the throttle.

export const keys = {
  up: false,
  down: false,
  left: false,
  right: false,
  throttleUp: false, // W
  throttleDown: false, // S
  brake: false, // B, airbrake on approach
};

export const mouse = { x: 0, y: 0, clicked: false, down: false };

const KEYMAP = {
  ArrowUp: 'up',
  ArrowDown: 'down',
  ArrowLeft: 'left',
  ArrowRight: 'right',
  KeyW: 'throttleUp',
  KeyS: 'throttleDown',
  KeyB: 'brake',
};

export function bindInput(canvas, onKey) {
  window.addEventListener('keydown', (e) => {
    const name = KEYMAP[e.code];
    if (name) {
      keys[name] = true;
      e.preventDefault();
    }
    if (onKey) onKey(e.code, true);
  });
  window.addEventListener('keyup', (e) => {
    const name = KEYMAP[e.code];
    if (name) keys[name] = false;
    if (onKey) onKey(e.code, false);
  });
  canvas.addEventListener('mousemove', (e) => {
    const r = canvas.getBoundingClientRect();
    mouse.x = ((e.clientX - r.left) / r.width) * canvas.width;
    mouse.y = ((e.clientY - r.top) / r.height) * canvas.height;
  });
  canvas.addEventListener('mousedown', (e) => {
    const r = canvas.getBoundingClientRect();
    mouse.x = ((e.clientX - r.left) / r.width) * canvas.width;
    mouse.y = ((e.clientY - r.top) / r.height) * canvas.height;
    mouse.down = true;
    mouse.clicked = true;
  });
  window.addEventListener('mouseup', () => {
    mouse.down = false;
  });
}

export function consumeClick() {
  const c = mouse.clicked;
  mouse.clicked = false;
  return c;
}

// A rectangular button hit-test, in canvas coordinates.
export function hitButton(x, y, w, h) {
  return mouse.x >= x && mouse.x <= x + w && mouse.y >= y && mouse.y <= y + h;
}
