// Keyboard and pointer input. The world only reads the plain state this
// module keeps: four driving keys, a restart key and click-to-start.

export const input = {
  up: false,
  down: false,
  left: false,
  right: false,
  restartPressed: false,
  startPressed: false,
};

const KEYS = {
  ArrowUp: 'up',
  KeyW: 'up',
  ArrowDown: 'down',
  KeyS: 'down',
  ArrowLeft: 'left',
  KeyA: 'left',
  ArrowRight: 'right',
  KeyD: 'right',
};

let attached = false;

export function attachInput(canvas) {
  if (attached) return;
  attached = true;
  window.addEventListener('keydown', (event) => {
    const name = KEYS[event.code];
    if (name !== undefined) {
      input[name] = true;
      event.preventDefault();
    } else if (event.code === 'KeyR') {
      input.restartPressed = true;
    } else if (event.code === 'Enter' || event.code === 'Space') {
      input.startPressed = true;
      event.preventDefault();
    }
  });
  window.addEventListener('keyup', (event) => {
    const name = KEYS[event.code];
    if (name !== undefined) {
      input[name] = false;
      event.preventDefault();
    }
  });
  canvas.addEventListener('pointerdown', () => {
    input.startPressed = true;
  });
}

/** Read-and-clear helper for the one-shot key flags. */
export function take(flag) {
  const value = input[flag];
  input[flag] = false;
  return value;
}
