// Keyboard and pointer input. Held keys steer the survivor; one-shot presses (gather,
// attack, eat, craft, start, pause) are queued as flags and taken once by the loop, so a
// press between two frames is never lost and never counted twice. A mouse click sets a
// walk target and swings the axe toward it.

export const ACTION_CONFIRM = 1;
export const ACTION_PAUSE = 2;
export const ACTION_INTERACT = 4;
export const ACTION_ATTACK = 8;
export const ACTION_EAT = 16;

const UP = new Set(['ArrowUp', 'KeyW']);
const DOWN = new Set(['ArrowDown', 'KeyS']);
const LEFT = new Set(['ArrowLeft', 'KeyA']);
const RIGHT = new Set(['ArrowRight', 'KeyD']);
const CONFIRM = new Set(['Enter']);
const PAUSE = new Set(['KeyP', 'Escape']);
const INTERACT = new Set(['KeyE']);
const ATTACK = new Set(['Space']);
const EAT = new Set(['KeyF']);
const CRAFT_FIRE = new Set(['Digit1']);
const CRAFT_WALL = new Set(['Digit2']);
const CRAFT_TORCH = new Set(['Digit3']);

export function createInput(canvas) {
  const keys = new Set();
  let actions = 0;
  let craft = null;
  let target = null;

  window.addEventListener('keydown', (event) => {
    if (UP.has(event.code) || DOWN.has(event.code) || LEFT.has(event.code) || RIGHT.has(event.code)) {
      keys.add(event.code);
      target = null;
    } else if (CONFIRM.has(event.code)) {
      if (!event.repeat) actions |= ACTION_CONFIRM;
    } else if (PAUSE.has(event.code)) {
      if (!event.repeat) actions |= ACTION_PAUSE;
    } else if (INTERACT.has(event.code)) {
      if (!event.repeat) actions |= ACTION_INTERACT;
    } else if (ATTACK.has(event.code)) {
      if (!event.repeat) actions |= ACTION_ATTACK;
    } else if (EAT.has(event.code)) {
      if (!event.repeat) actions |= ACTION_EAT;
    } else if (CRAFT_FIRE.has(event.code)) {
      if (!event.repeat) craft = 'fire';
    } else if (CRAFT_WALL.has(event.code)) {
      if (!event.repeat) craft = 'wall';
    } else if (CRAFT_TORCH.has(event.code)) {
      if (!event.repeat) craft = 'torch';
    } else return;
    event.preventDefault();
  });
  window.addEventListener('keyup', (event) => {
    keys.delete(event.code);
  });
  // A key released while the tab is hidden never sends keyup: let go of everything on blur.
  window.addEventListener('blur', () => {
    keys.clear();
    target = null;
  });
  canvas.addEventListener('pointerdown', (event) => {
    const rect = canvas.getBoundingClientRect();
    target = { x: event.clientX - rect.left, y: event.clientY - rect.top };
    actions |= ACTION_CONFIRM;
  });

  function keyDirection() {
    let x = 0;
    let y = 0;
    for (const code of keys) {
      if (UP.has(code)) y -= 1;
      if (DOWN.has(code)) y += 1;
      if (LEFT.has(code)) x -= 1;
      if (RIGHT.has(code)) x += 1;
    }
    return { x, y };
  }

  return {
    /** Steering for this frame: keys first, else toward the clicked point. */
    direction(player, view) {
      const kd = keyDirection();
      if (kd.x !== 0 || kd.y !== 0) return kd;
      if (target !== null && view) {
        const px = view.x + player.x * view.scale;
        const py = view.y + player.y * view.scale;
        const dx = target.x - px;
        const dy = target.y - py;
        if (Math.hypot(dx, dy) < 12) { target = null; return { x: 0, y: 0 }; }
        return { x: dx, y: dy };
      }
      return { x: 0, y: 0 };
    },
    /** The one-shot presses since the last call, as ACTION_* flags. */
    takeActions() {
      const taken = actions;
      actions = 0;
      return taken;
    },
    /** A craft key pressed since the last call ('fire' | 'wall' | 'torch' | null). */
    takeCraft() {
      const taken = craft;
      craft = null;
      return taken;
    },
    /** The clicked point, in screen pixels, for aiming the axe. */
    clickTarget() {
      return target;
    },
  };
}
