// The screenshot scenes behind ?shot=start|day|night|end. Each one plays the real rules
// forward from a fresh world for a fixed number of steps, steered by a simple autopilot,
// so the frame is what a short game really looks like and the same seed always gives the
// same frame.
import { CRAFT, DAY_LENGTH, FIELD, NIGHT_LENGTH, PLAYER, STEP } from './config.js';
import { EVENT_OVER } from './world.js';
import { SCREEN_OVER, SCREEN_PLAY, SCREEN_TITLE } from './render.js';

const START_SECONDS = 5;
const DAY_SECONDS = 42;
const NIGHT_DAY_SECONDS = DAY_LENGTH;
const NIGHT_SECONDS = 30;
const END_LIMIT_SECONDS = 300;

/** Steer toward a point, or stand still when already there. */
function toward(player, x, y, arrive) {
  const dx = x - player.x;
  const dy = y - player.y;
  if (Math.hypot(dx, dy) < arrive) return { mx: 0, my: 0 };
  return { mx: dx, my: dy };
}

function nearest(state, list, want) {
  let best = null;
  let bestD = Infinity;
  for (const item of list) {
    if (!item.active) continue;
    if (want && !want(item)) continue;
    const d = Math.hypot(item.x - state.player.x, item.y - state.player.y);
    if (d < bestD) { bestD = d; best = item; }
  }
  return best;
}

/**
 * The competent survivor: gather wood, stone and berries, build a campfire as soon as it
 * can be afforded, eat when hungry, and at night stand by the fire and swing the axe at
 * any wolf that comes close. Gathering stops at a small stockpile, so the island keeps
 * its trees. With `defend` false the survivor never swings, so the pack paces the fire
 * instead of dying — the frame the night screenshot wants.
 */
function survivorPilot(state, defend = true) {
  const player = state.player;
  const inv = state.inventory;
  const act = { mx: 0, my: 0, interact: false, attack: false, eat: false, craft: null };
  const night = state.timeInCycle >= DAY_LENGTH;

  if (inv.berries > 0 && state.hunger < 55) act.eat = true;

  // A wolf in axe range gets swung at first.
  if (defend) {
    for (const wolf of state.wolves) {
      if (Math.hypot(wolf.x - player.x, wolf.y - player.y) < PLAYER.attackRange) {
        player.facing = Math.atan2(wolf.y - player.y, wolf.x - player.x);
        act.attack = true;
        return act;
      }
    }
  }

  if (night) {
    // Stand by the fire — close enough that the pack holds its distance and paces the
    // light instead of closing in; without one, keep moving so the pack cannot corner
    // the survivor.
    if (state.fires.length > 0) {
      const fire = state.fires[0];
      const d = Math.hypot(fire.x - player.x, fire.y - player.y);
      if (d > 26) {
        const move = toward(player, fire.x, fire.y + 12, 8);
        act.mx = move.mx;
        act.my = move.my;
      }
      return act;
    }
    const move = toward(player, FIELD.width / 2, FIELD.height / 2, 12);
    act.mx = move.mx;
    act.my = move.my;
    return act;
  }

  // Day: build the campfire the moment it can be afforded, then one wall beside it.
  if (state.fires.length === 0 && inv.wood >= CRAFT.fire.wood && inv.stone >= CRAFT.fire.stone) {
    act.craft = 'fire';
    return act;
  }
  if (state.fires.length > 0 && state.walls.length === 0 && inv.wood >= CRAFT.wall.wood + 3) {
    act.craft = 'wall';
    return act;
  }

  // Then gather, up to a small stockpile — then wait by the fire with the island intact.
  const tree = inv.wood < 12 ? nearest(state, state.trees, (t) => t.hp > 0) : null;
  const bush = inv.berries < 6 ? nearest(state, state.bushes, (b) => b.berries > 0) : null;
  const rock = inv.stone < 4 ? nearest(state, state.rocks, (r) => r.hp > 0) : null;
  const target = tree ?? bush ?? rock;
  if (target === null) {
    if (state.fires.length > 0) {
      const fire = state.fires[0];
      const move = toward(player, fire.x, fire.y + 40, 12);
      act.mx = move.mx;
      act.my = move.my;
    }
    return act;
  }
  const d = Math.hypot(target.x - player.x, target.y - player.y);
  if (d < PLAYER.interactRange - 12) {
    act.interact = true;
    player.facing = Math.atan2(target.y - player.y, target.x - player.x);
  } else {
    const move = toward(player, target.x, target.y, 10);
    act.mx = move.mx;
    act.my = move.my;
  }
  return act;
}

/** The hurried survivor: gathers nothing and builds nothing, so the night ends the game. */
function idlePilot() {
  return { mx: 0, my: 0, interact: false, attack: false, eat: false, craft: null };
}

/**
 * Set `world` to the named scene (start, day, night or end; any other name is start) and
 * return the screen to draw over it and the best score to show.
 */
export function stageShot(name, world) {
  const state = world.state;
  world.reset();
  const idle = { mx: 0, my: 0, interact: false, attack: false, eat: false, craft: null };
  if (name !== 'day' && name !== 'night' && name !== 'end') {
    for (let index = 0; index < START_SECONDS / STEP; index += 1) world.step(STEP, idle, true);
    return { screen: SCREEN_TITLE, best: 0 };
  }
  if (name === 'day') {
    for (let index = 0; index < DAY_SECONDS / STEP; index += 1) {
      world.step(STEP, survivorPilot(state), false);
    }
    return { screen: SCREEN_PLAY, best: Math.floor(state.score) };
  }
  if (name === 'night') {
    for (let index = 0; index < NIGHT_DAY_SECONDS / STEP; index += 1) {
      world.step(STEP, survivorPilot(state), false);
    }
    for (let index = 0; index < NIGHT_SECONDS / STEP; index += 1) {
      world.step(STEP, survivorPilot(state, false), false);
    }
    return { screen: SCREEN_PLAY, best: Math.floor(state.score) };
  }
  for (let index = 0; index < END_LIMIT_SECONDS / STEP; index += 1) {
    if (world.step(STEP, idlePilot(), false) & EVENT_OVER) break;
  }
  const over = state.health === 0;
  return { screen: over ? SCREEN_OVER : SCREEN_PLAY, best: Math.floor(state.score) };
}
