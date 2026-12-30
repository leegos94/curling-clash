// Keyboard and pointer input. Held keys steer the aim; Space (or a held pointer) charges the
// throw and sweeps the stone; one-shot presses (start, next end, pause) are queued as bit flags.

export const ACTION_CONFIRM = 1;
export const ACTION_PAUSE = 2;

const LEFT = new Set(['ArrowLeft', 'KeyA']);
const RIGHT = new Set(['ArrowRight', 'KeyD']);
const CONFIRM = new Set(['Space', 'Enter']);
const PAUSE = new Set(['KeyP', 'Escape']);

export function createInput(target) {
  let left = false, right = false, space = false, pointer = false;
  let actions = 0, released = false;

  window.addEventListener('keydown', (e) => {
    if (LEFT.has(e.code)) left = true;
    else if (RIGHT.has(e.code)) right = true;
    else if (CONFIRM.has(e.code)) { if (!e.repeat) { actions |= ACTION_CONFIRM; space = true; } }
    else if (PAUSE.has(e.code)) { if (!e.repeat) actions |= ACTION_PAUSE; }
    else return;
    e.preventDefault();
  });
  window.addEventListener('keyup', (e) => {
    if (LEFT.has(e.code)) left = false;
    else if (RIGHT.has(e.code)) right = false;
    else if (CONFIRM.has(e.code)) { space = false; released = true; }
  });
  window.addEventListener('blur', () => { left = false; right = false; space = false; pointer = false; });
  target.addEventListener('pointerdown', (e) => { actions |= ACTION_CONFIRM; pointer = true; e.preventDefault(); });
  window.addEventListener('pointerup', () => { if (pointer) { pointer = false; released = true; } });

  return {
    direction() { return (right ? 1 : 0) - (left ? 1 : 0); },
    held() { return space || pointer; },
    takeActions() { const a = actions; actions = 0; return a; },
    takeRelease() { const r = released; released = false; return r; },
  };
}
