// The game's rules and state, with no drawing and no browser in it: the survivor, the
// island's trees, rocks and berry bushes, campfires and walls, the wolves that come at
// night, health and hunger, crafting and score. step() advances one fixed step and returns
// what happened as bit flags, so the caller can react without the world knowing about
// screens or sound. Nothing here allocates after createWorld returns.
import {
  BUSH, CRAFT, CYCLE, DAY_LENGTH, FIELD, NIGHT_LENGTH, PLAYER, ROCK, SCORE,
  TREE, VITALS, WOLF,
} from './config.js';

export const EVENT_HIT = 1;
export const EVENT_PICKUP = 2;
export const EVENT_CRAFT = 4;
export const EVENT_OVER = 8;
export const EVENT_DAWN = 16;
export const EVENT_WOLF_DOWN = 32;

const KIND_TREE = 0;
const KIND_ROCK = 1;
const KIND_BUSH = 2;

/** The island: sand out to this ellipse, grass a little inside it. */
const LAND = { x: 640, y: 372, rx: 565, ry: 302 };
const GRASS = { x: 640, y: 372, rx: 505, ry: 252 };

function inEllipse(x, y, e) {
  const dx = (x - e.x) / e.rx;
  const dy = (y - e.y) / e.ry;
  return dx * dx + dy * dy <= 1;
}

function dist(a, b) {
  return Math.hypot(a.x - b.x, a.y - b.y);
}

export function createWorld(random) {
  const player = {
    x: LAND.x, y: LAND.y, facing: -Math.PI / 2, invulnerable: 0,
    attackTimer: 0, interactTimer: 0, swing: 0, hasTorch: false,
  };
  const trees = [];
  const rocks = [];
  const bushes = [];
  const fires = [];
  const walls = [];
  const wolves = [];
  const clouds = [];
  const tufts = [];
  const flowers = [];
  const state = {
    player, trees, rocks, bushes, fires, walls, wolves, clouds, tufts, flowers,
    inventory: { wood: 0, stone: 0, berries: 0 },
    health: VITALS.maxHealth, hunger: VITALS.maxHunger,
    score: 0, day: 1, timeInCycle: 0, elapsed: 0, nightFactor: 0, rain: 0,
    wolvesDrivenOff: 0, wolvesSlain: 0, gathered: 0, crafted: 0,
    lastHitAt: -99, message: '', messageTimer: 0,
  };

  function scatter(count, minCentre, minGap) {
    const placed = [];
    let guard = 0;
    while (placed.length < count && guard < 4000) {
      guard += 1;
      const x = GRASS.x + (random() * 2 - 1) * (GRASS.rx - 40);
      const y = GRASS.y + (random() * 2 - 1) * (GRASS.ry - 40);
      if (!inEllipse(x, y, GRASS)) continue;
      if (Math.hypot(x - LAND.x, y - LAND.y) < minCentre) continue;
      let ok = true;
      for (const p of placed) if (Math.hypot(x - p.x, y - p.y) < minGap) { ok = false; break; }
      if (ok) placed.push({ x, y });
    }
    return placed;
  }

  function reset() {
    player.x = LAND.x;
    player.y = LAND.y;
    player.facing = -Math.PI / 2;
    player.invulnerable = 0;
    player.attackTimer = 0;
    player.interactTimer = 0;
    player.swing = 0;
    player.hasTorch = false;
    trees.length = 0;
    rocks.length = 0;
    bushes.length = 0;
    fires.length = 0;
    walls.length = 0;
    wolves.length = 0;
    clouds.length = 0;
    tufts.length = 0;
    flowers.length = 0;
    for (const p of scatter(TREE.count, 110, 78)) {
      trees.push({ x: p.x, y: p.y, kind: KIND_TREE, hp: TREE.hits, active: true, pine: random() < 0.5, sway: random() * Math.PI * 2 });
    }
    for (const p of scatter(ROCK.count, 110, 80)) {
      rocks.push({ x: p.x, y: p.y, kind: KIND_ROCK, hp: ROCK.hits, active: true, size: 16 + random() * 12 });
    }
    for (const p of scatter(BUSH.count, 100, 70)) {
      bushes.push({ x: p.x, y: p.y, kind: KIND_BUSH, berries: BUSH.berries, regrow: 0, active: true });
    }
    for (let i = 0; i < 5; i += 1) {
      clouds.push({ x: random() * FIELD.width, y: 40 + random() * 150, speed: 6 + random() * 8, size: 60 + random() * 70 });
    }
    for (let i = 0; i < 90; i += 1) {
      const x = GRASS.x + (random() * 2 - 1) * (GRASS.rx - 20);
      const y = GRASS.y + (random() * 2 - 1) * (GRASS.ry - 20);
      if (inEllipse(x, y, GRASS)) tufts.push({ x, y, shade: random() });
    }
    for (let i = 0; i < 26; i += 1) {
      const x = GRASS.x + (random() * 2 - 1) * (GRASS.rx - 20);
      const y = GRASS.y + (random() * 2 - 1) * (GRASS.ry - 20);
      if (inEllipse(x, y, GRASS)) flowers.push({ x, y, hue: random() });
    }
    state.inventory.wood = 0;
    state.inventory.stone = 0;
    state.inventory.berries = 0;
    state.health = VITALS.maxHealth;
    state.hunger = VITALS.maxHunger;
    state.score = 0;
    state.day = 1;
    state.timeInCycle = 0;
    state.elapsed = 0;
    state.nightFactor = 0;
    state.rain = 0;
    state.wolvesDrivenOff = 0;
    state.wolvesSlain = 0;
    state.gathered = 0;
    state.crafted = 0;
    state.lastHitAt = -99;
    state.message = '';
    state.messageTimer = 0;
  }

  function isNight() {
    return state.timeInCycle >= DAY_LENGTH;
  }

  function nearFire(x, y, radius) {
    for (const fire of fires) if (Math.hypot(x - fire.x, y - fire.y) < radius) return true;
    return false;
  }

  function say(text) {
    state.message = text;
    state.messageTimer = 2.5;
  }

  function nearestResource() {
    let best = null;
    let bestD = PLAYER.interactRange;
    const all = [trees, rocks, bushes];
    for (const list of all) {
      for (const item of list) {
        if (!item.active) continue;
        if (item.kind === KIND_BUSH && item.berries === 0) continue;
        const d = Math.hypot(item.x - player.x, item.y - player.y);
        if (d < bestD) { bestD = d; best = item; }
      }
    }
    return best;
  }

  function interact() {
    const item = nearestResource();
    if (item === null) return 0;
    if (item.kind === KIND_BUSH) {
      state.inventory.berries += BUSH.berries;
      state.gathered += BUSH.berries;
      state.score += BUSH.berries * SCORE.perResource;
      item.berries = 0;
      item.regrow = BUSH.regrowSeconds;
      say(`Picked ${BUSH.berries} berries`);
      return EVENT_PICKUP;
    }
    item.hp -= 1;
    if (item.hp > 0) return 0;
    item.active = false;
    if (item.kind === KIND_TREE) {
      state.inventory.wood += TREE.wood;
      state.gathered += TREE.wood;
      state.score += TREE.wood * SCORE.perResource;
      say(`Chopped a tree: +${TREE.wood} wood`);
    } else {
      state.inventory.stone += ROCK.stone;
      state.gathered += ROCK.stone;
      state.score += ROCK.stone * SCORE.perResource;
      say(`Mined a rock: +${ROCK.stone} stone`);
    }
    return EVENT_PICKUP;
  }

  function attack() {
    let events = 0;
    for (let i = wolves.length - 1; i >= 0; i -= 1) {
      const wolf = wolves[i];
      const d = Math.hypot(wolf.x - player.x, wolf.y - player.y);
      if (d > PLAYER.attackRange + 14) continue;
      let angle = Math.atan2(wolf.y - player.y, wolf.x - player.x) - player.facing;
      while (angle > Math.PI) angle -= Math.PI * 2;
      while (angle < -Math.PI) angle += Math.PI * 2;
      if (Math.abs(angle) > PLAYER.attackArc / 2) continue;
      wolf.hp -= 15;
      if (wolf.hp <= 0) {
        wolves.splice(i, 1);
        state.wolvesSlain += 1;
        state.score += SCORE.perWolfDrivenOff;
        events |= EVENT_WOLF_DOWN;
        say('Wolf driven off!');
      }
    }
    return events;
  }

  function eatBerry() {
    if (state.inventory.berries <= 0) { say('No berries — pick a bush'); return false; }
    if (state.hunger >= VITALS.maxHunger) { say('Already full'); return false; }
    state.inventory.berries -= 1;
    state.hunger = Math.min(VITALS.maxHunger, state.hunger + VITALS.berryHunger);
    say('Ate a berry (+25 hunger)');
    return true;
  }

  function craft(kind) {
    const inv = state.inventory;
    if (kind === 'fire') {
      if (inv.wood < CRAFT.fire.wood || inv.stone < CRAFT.fire.stone) { say('Campfire needs 5 wood + 2 stone'); return 0; }
      for (const fire of fires) if (Math.hypot(fire.x - player.x, fire.y - player.y) < 80) { say('Too close to another fire'); return 0; }
      inv.wood -= CRAFT.fire.wood;
      inv.stone -= CRAFT.fire.stone;
      fires.push({ x: player.x, y: player.y + 26, flicker: random() * 10 });
      state.crafted += 1;
      say('Campfire built — wolves keep their distance');
      return EVENT_CRAFT;
    }
    if (kind === 'wall') {
      if (inv.wood < CRAFT.wall.wood) { say('Wall needs 3 wood'); return 0; }
      const wx = player.x + Math.cos(player.facing) * 48;
      const wy = player.y + Math.sin(player.facing) * 48;
      if (!inEllipse(wx, wy, GRASS)) { say('No room for a wall here'); return 0; }
      for (const wall of walls) if (Math.hypot(wall.x - wx, wall.y - wy) < 30) { say('A wall stands here already'); return 0; }
      inv.wood -= CRAFT.wall.wood;
      walls.push({ x: wx, y: wy, hp: CRAFT.wall.hp });
      state.crafted += 1;
      say('Wall raised');
      return EVENT_CRAFT;
    }
    if (kind === 'torch') {
      if (player.hasTorch) { say('Already carrying a torch'); return 0; }
      if (inv.wood < CRAFT.torch.wood) { say('Torch needs 2 wood'); return 0; }
      inv.wood -= CRAFT.torch.wood;
      player.hasTorch = true;
      state.crafted += 1;
      say('Torch lit — the dark is a little less dark');
      return EVENT_CRAFT;
    }
    return 0;
  }

  function spawnWolves() {
    const count = WOLF.firstNight + (state.day - 1) * WOLF.perNight;
    for (let i = 0; i < count; i += 1) {
      // Spread the pack around the island so no two wolves arrive from the same side.
      const angle = (i / count) * Math.PI * 2 + random() * 0.6;
      const x = LAND.x + Math.cos(angle) * (LAND.rx - 20);
      const y = LAND.y + Math.sin(angle) * (LAND.ry - 20);
      wolves.push({ x, y, hp: WOLF.hp, biteTimer: 0, wallTimer: 0, angle, fleeing: false });
    }
  }

  function stepWolf(wolf, dt) {
    if (wolf.biteTimer > 0) wolf.biteTimer -= dt;
    if (wolf.wallTimer > 0) wolf.wallTimer -= dt;
    const dPlayer = Math.hypot(player.x - wolf.x, player.y - wolf.y);
    if (wolf.fleeing) {
      const angle = Math.atan2(wolf.y - LAND.y, wolf.x - LAND.x);
      wolf.x += Math.cos(angle) * WOLF.speed * 1.4 * dt;
      wolf.y += Math.sin(angle) * WOLF.speed * 1.4 * dt;
      wolf.angle = angle;
      return 0;
    }
    // A lit campfire holds the pack at its edge — but only while the survivor stays
    // inside the firelight. Wolves pace around the light, never entering it.
    let heldFire = null;
    for (const fire of fires) {
      if (Math.hypot(wolf.x - fire.x, wolf.y - fire.y) < CRAFT.fire.wolfKeepOut + 24
        && Math.hypot(player.x - fire.x, player.y - fire.y) < CRAFT.fire.wolfKeepOut) { heldFire = fire; break; }
    }
    if (heldFire !== null) {
      const a = Math.atan2(wolf.y - heldFire.y, wolf.x - heldFire.x) + dt * 0.5;
      const r = CRAFT.fire.wolfKeepOut + 14;
      wolf.x = heldFire.x + Math.cos(a) * r;
      wolf.y = heldFire.y + Math.sin(a) * r;
      wolf.angle = a + Math.PI / 2;
      return 0;
    }
    const angle = Math.atan2(player.y - wolf.y, player.x - wolf.x);
    wolf.angle = angle;
    // A wall in the way gets chewed through.
    for (const wall of walls) {
      const dw = Math.hypot(wall.x - wolf.x, wall.y - wolf.y);
      if (dw < 36 && wolf.wallTimer <= 0) {
        wolf.wallTimer = WOLF.attackWallCooldown;
        wall.hp -= WOLF.wallDamage;
        if (wall.hp <= 0) walls.splice(walls.indexOf(wall), 1);
        return 0;
      }
    }
    wolf.x += Math.cos(angle) * WOLF.speed * dt;
    wolf.y += Math.sin(angle) * WOLF.speed * dt;
    if (dPlayer < 30 && wolf.biteTimer <= 0 && player.invulnerable === 0) {
      wolf.biteTimer = WOLF.biteCooldown;
      state.health -= WOLF.bite;
      player.invulnerable = PLAYER.invulnerable;
      state.lastHitAt = state.elapsed;
      say('A wolf bites you!');
      return EVENT_HIT;
    }
    return 0;
  }

  /**
   * One fixed step. `act` is { mx, my, interact, attack, eat, craft } where craft is
   * 'fire' | 'wall' | 'torch' | null. With `harmless` set (the title screen's backdrop)
   * things move but nothing touches the player and nothing scores.
   */
  function step(dt, act, harmless) {
    let events = 0;
    const wasNight = isNight();
    state.elapsed += dt;
    state.timeInCycle += dt;
    if (state.timeInCycle >= CYCLE) {
      state.timeInCycle -= CYCLE;
      state.day += 1;
      state.score += SCORE.perDawn;
      events |= EVENT_DAWN;
      say(`Dawn of day ${state.day} — you survived the night`);
    }
    const night = isNight();
    if (night && !wasNight) spawnWolves();
    if (!night && wasNight) {
      for (const wolf of wolves) wolf.fleeing = true;
    }

    // Day-night light: full dark at night, with a short dusk and dawn.
    const t = state.timeInCycle;
    if (t < DAY_LENGTH - 6) state.nightFactor = 0;
    else if (t < DAY_LENGTH) state.nightFactor = (t - (DAY_LENGTH - 6)) / 6;
    else if (t < DAY_LENGTH + 6) state.nightFactor = 1 - (t - DAY_LENGTH) / 6;
    else state.nightFactor = 1;
    // Rain falls on some afternoons, on a fixed schedule per day.
    const rainTarget = (!night && state.day % 2 === 0 && t > 20 && t < 45) ? 1 : 0;
    state.rain += (rainTarget - state.rain) * Math.min(1, dt * 0.5);

    if (player.invulnerable > 0) player.invulnerable = Math.max(0, player.invulnerable - dt);
    if (player.attackTimer > 0) player.attackTimer -= dt;
    if (player.interactTimer > 0) player.interactTimer -= dt;
    if (player.swing > 0) player.swing -= dt;
    if (state.messageTimer > 0) state.messageTimer -= dt;

    // Movement, kept on the island.
    const moving = act.mx !== 0 || act.my !== 0;
    if (moving) {
      const len = Math.hypot(act.mx, act.my);
      const nx = player.x + (act.mx / len) * PLAYER.speed * dt;
      const ny = player.y + (act.my / len) * PLAYER.speed * dt;
      if (inEllipse(nx, player.y, LAND)) player.x = nx;
      if (inEllipse(player.x, ny, LAND)) player.y = ny;
      player.facing = Math.atan2(act.my, act.mx);
    }

    if (!harmless) {
      if (act.interact && player.interactTimer <= 0) {
        player.interactTimer = PLAYER.interactCooldown;
        events |= interact();
      }
      if (act.attack && player.attackTimer <= 0) {
        player.attackTimer = PLAYER.attackCooldown;
        player.swing = 0.3;
        events |= attack();
      }
      if (act.eat) eatBerry();
      if (act.craft) events |= craft(act.craft);
    }

    // Hunger, starvation, and slow recovery when fed and safe.
    if (!harmless) {
      state.hunger = Math.max(0, state.hunger - VITALS.hungerDrainPerSecond * dt);
      if (state.hunger === 0) state.health -= VITALS.starveDamagePerSecond * dt;
      const safe = !night || nearFire(player.x, player.y, CRAFT.fire.lightRadius);
      if (state.hunger > VITALS.regenHungerAbove && state.elapsed - state.lastHitAt > VITALS.regenDelayAfterHit && safe) {
        state.health = Math.min(VITALS.maxHealth, state.health + VITALS.regenPerSecond * dt);
      }
      if (state.health <= 0) {
        state.health = 0;
        events |= EVENT_OVER;
      }
    }

    // Berry bushes grow back.
    for (const bush of bushes) {
      if (bush.berries === 0 && bush.regrow > 0) {
        bush.regrow -= dt;
        if (bush.regrow <= 0) bush.berries = BUSH.berries;
      }
    }

    // Wolves hunt, or flee at dawn.
    for (let i = wolves.length - 1; i >= 0; i -= 1) {
      const wolf = wolves[i];
      if (!harmless) events |= stepWolf(wolf, dt);
      if (wolf.fleeing && !inEllipse(wolf.x, wolf.y, LAND)) {
        wolves.splice(i, 1);
        state.wolvesDrivenOff += 1;
        state.score += SCORE.perWolfDrivenOff;
      }
    }

    for (const cloud of clouds) {
      cloud.x += cloud.speed * dt;
      if (cloud.x - cloud.size > FIELD.width) cloud.x = -cloud.size;
    }
    return events;
  }

  reset();
  return { state, reset, step, isNight, craft, eatBerry };
}
