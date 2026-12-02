// Keyboard and mouse, read fresh every frame. Movement is WASD or the arrow keys;
// the mouse aims, holding the button (or Space) fires, Shift or right-click dashes,
// P pauses, M mutes, Space / Enter / click confirms on the title and game-over screens.

export const ACTION_CONFIRM = 1;
export const ACTION_PAUSE = 2;
export const ACTION_DASH = 4;
export const ACTION_MUTE = 8;

export function createInput(canvas) {
  const keys = new Set();
  let actions = 0;
  let mouseX = 640;
  let mouseY = 300;
  let mouseDown = false;
  let mouseSeen = false;

  function onKeyDown(event) {
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', ' '].includes(event.key)) event.preventDefault();
    if (event.repeat) return;
    keys.add(event.key.toLowerCase());
    if (event.key === ' ' || event.key === 'Enter') actions |= ACTION_CONFIRM;
    if (event.key === 'p' || event.key === 'P' || event.key === 'Escape') actions |= ACTION_PAUSE;
    if (event.key === 'Shift') actions |= ACTION_DASH;
    if (event.key === 'm' || event.key === 'M') actions |= ACTION_MUTE;
  }

  function onKeyUp(event) {
    keys.delete(event.key.toLowerCase());
  }

  function toLocal(event) {
    const rect = canvas.getBoundingClientRect();
    const scaleX = 1280 / rect.width;
    const scaleY = 720 / rect.height;
    mouseX = (event.clientX - rect.left) * scaleX;
    mouseY = (event.clientY - rect.top) * scaleY;
    mouseSeen = true;
  }

  function onMouseMove(event) {
    toLocal(event);
  }

  function onMouseDown(event) {
    toLocal(event);
    if (event.button === 0) {
      mouseDown = true;
      actions |= ACTION_CONFIRM;
    } else if (event.button === 2) {
      actions |= ACTION_DASH;
    }
  }

  function onMouseUp(event) {
    if (event.button === 0) mouseDown = false;
  }

  function onContextMenu(event) {
    event.preventDefault();
  }

  function onBlur() {
    keys.clear();
    mouseDown = false;
  }

  window.addEventListener('keydown', onKeyDown);
  window.addEventListener('keyup', onKeyUp);
  canvas.addEventListener('mousemove', onMouseMove);
  canvas.addEventListener('mousedown', onMouseDown);
  window.addEventListener('mouseup', onMouseUp);
  canvas.addEventListener('contextmenu', onContextMenu);
  window.addEventListener('blur', onBlur);

  return {
    /** -1, 0 or 1 on each axis, from WASD or the arrow keys. */
    move() {
      const left = keys.has('a') || keys.has('arrowleft');
      const right = keys.has('d') || keys.has('arrowright');
      const up = keys.has('w') || keys.has('arrowup');
      const down = keys.has('s') || keys.has('arrowdown');
      return { x: (right ? 1 : 0) - (left ? 1 : 0), y: (down ? 1 : 0) - (up ? 1 : 0) };
    },
    firing() {
      return mouseDown || keys.has(' ');
    },
    aim() {
      return { x: mouseX, y: mouseY, seen: mouseSeen };
    },
    takeActions() {
      const taken = actions;
      actions = 0;
      return taken;
    },
  };
}
