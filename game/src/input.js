// Keyboard and mouse input. Keys are read as a held set every frame; clicks are queued
// (the game loop turns a click's screen position into a world destination). One-shot
// actions (confirm, pause) are consumed through takeActions so a held key fires once.

export const ACTION_CONFIRM = 1;
export const ACTION_PAUSE = 2;

const KEYMAP = {
  ArrowUp: 'thrust', KeyW: 'thrust',
  ArrowDown: 'brake', KeyS: 'brake',
  ArrowLeft: 'left', KeyA: 'left',
  ArrowRight: 'right', KeyD: 'right',
  KeyE: 'scan',
  Space: 'harvest',
  KeyF: 'harvest',
  Enter: 'confirm',
  KeyP: 'pause',
  Escape: 'pause',
};

/** Attach listeners to `canvas` and return the live input state. */
export function createInput(canvas) {
  const held = new Set();
  let actions = 0;
  const clicks = [];

  function onKeyDown(event) {
    const name = KEYMAP[event.code];
    if (!name) return;
    event.preventDefault();
    if (name === 'confirm') actions |= ACTION_CONFIRM;
    else if (name === 'pause') actions |= ACTION_PAUSE;
    else if (!event.repeat) held.add(name);
    else held.add(name);
  }

  function onKeyUp(event) {
    const name = KEYMAP[event.code];
    if (name) held.delete(name);
  }

  function onClick(event) {
    const rect = canvas.getBoundingClientRect();
    clicks.push({ x: event.clientX - rect.left, y: event.clientY - rect.top });
  }

  window.addEventListener('keydown', onKeyDown);
  window.addEventListener('keyup', onKeyUp);
  canvas.addEventListener('mousedown', onClick);

  return {
    /** -1, 0 or 1: which way the ship turns this frame. */
    turn() {
      return (held.has('right') ? 1 : 0) - (held.has('left') ? 1 : 0);
    },
    thrust: () => held.has('thrust'),
    brake: () => held.has('brake'),
    scan: () => held.has('scan'),
    harvest: () => held.has('harvest'),
    /** Any held manual key: while one is held the autopilot stands down. */
    manual() {
      return held.has('thrust') || held.has('brake') || held.has('left') || held.has('right');
    },
    /** One-shot actions since the last call (confirm / pause). */
    takeActions() {
      const taken = actions;
      actions = 0;
      return taken;
    },
    /** Clicks since the last call, in canvas CSS pixels. */
    takeClicks() {
      return clicks.splice(0, clicks.length);
    },
  };
}
