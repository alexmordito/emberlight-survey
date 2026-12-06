// Keyboard and pointer input. Held keys give a thrust vector; one-shot presses
// (start, pause, mute) are queued as bit flags and taken once by the loop, so a
// press between two frames is never lost and never counted twice. Holding the
// pointer down thrusts the ship toward it.

export const ACTION_CONFIRM = 1;
export const ACTION_PAUSE = 2;
export const ACTION_MUTE = 4;

const UP = new Set(['ArrowUp', 'KeyW']);
const DOWN = new Set(['ArrowDown', 'KeyS']);
const LEFT = new Set(['ArrowLeft', 'KeyA']);
const RIGHT = new Set(['ArrowRight', 'KeyD']);
const CONFIRM = new Set(['Space', 'Enter']);
const PAUSE = new Set(['KeyP', 'Escape']);
const MUTE = new Set(['KeyM']);

export function createInput(canvas) {
  const held = new Set();
  let actions = 0;
  let pointer = null;

  window.addEventListener('keydown', (event) => {
    if (UP.has(event.code) || DOWN.has(event.code) || LEFT.has(event.code) || RIGHT.has(event.code)) {
      held.add(event.code);
    } else if (CONFIRM.has(event.code)) {
      if (!event.repeat) actions |= ACTION_CONFIRM;
    } else if (PAUSE.has(event.code)) {
      if (!event.repeat) actions |= ACTION_PAUSE;
    } else if (MUTE.has(event.code)) {
      if (!event.repeat) actions |= ACTION_MUTE;
    } else return;
    event.preventDefault();
  });
  window.addEventListener('keyup', (event) => {
    held.delete(event.code);
  });
  // A key released while the tab is hidden never sends keyup: let go of everything on blur.
  window.addEventListener('blur', () => {
    held.clear();
    pointer = null;
  });
  canvas.addEventListener('pointerdown', (event) => {
    pointer = { x: event.clientX, y: event.clientY };
    actions |= ACTION_CONFIRM;
  });
  canvas.addEventListener('pointermove', (event) => {
    if (pointer !== null) pointer = { x: event.clientX, y: event.clientY };
  });
  window.addEventListener('pointerup', () => {
    pointer = null;
  });

  return {
    /** The thrust vector in -1..1 on each axis, from keys or from the held pointer. */
    thrust(shipX, shipY, toField) {
      let x = 0;
      let y = 0;
      for (const code of held) {
        if (UP.has(code)) y -= 1;
        if (DOWN.has(code)) y += 1;
        if (LEFT.has(code)) x -= 1;
        if (RIGHT.has(code)) x += 1;
      }
      if (x !== 0 || y !== 0) {
        const m = Math.sqrt(x * x + y * y);
        return { x: x / m, y: y / m };
      }
      if (pointer !== null && toField) {
        const p = toField(pointer.x, pointer.y);
        const dx = p.x - shipX;
        const dy = p.y - shipY;
        const d = Math.sqrt(dx * dx + dy * dy);
        if (d > 24) return { x: dx / d, y: dy / d };
      }
      return { x: 0, y: 0 };
    },
    /** The one-shot presses since the last call, as ACTION_* flags. */
    takeActions() {
      const taken = actions;
      actions = 0;
      return taken;
    },
  };
}
