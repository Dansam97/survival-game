// Every tuning number and colour in one place. The playfield is a fixed 1280x720 logical
// area; the renderer scales it to the window, so no rule below depends on the screen size.
// Emberfall Isle: one small island, one survivor, and the wolves that come at night.

export const FIELD = { width: 1280, height: 720 };

/** The simulation's fixed step, in seconds: 60 updates a second whatever the display's rate. */
export const STEP = 1 / 60;

/** Seconds of daylight, then seconds of night, in one full cycle. */
export const DAY_LENGTH = 75;
export const NIGHT_LENGTH = 45;
export const CYCLE = DAY_LENGTH + NIGHT_LENGTH;

export const PLAYER = {
  radius: 16,
  speed: 225,
  interactRange: 78,
  attackRange: 76,
  attackArc: 1.9,
  attackCooldown: 0.38,
  interactCooldown: 0.34,
  invulnerable: 1.2,
};

export const VITALS = {
  maxHealth: 100,
  maxHunger: 100,
  hungerDrainPerSecond: 0.55,
  berryHunger: 25,
  starveDamagePerSecond: 2,
  regenPerSecond: 1.6,
  regenHungerAbove: 40,
  regenDelayAfterHit: 3,
};

export const TREE = { hits: 3, wood: 3, count: 14 };
export const ROCK = { hits: 3, stone: 2, count: 8 };
export const BUSH = { berries: 2, regrowSeconds: 60, count: 8 };

export const CRAFT = {
  fire: { wood: 5, stone: 2, lightRadius: 170, wolfKeepOut: 150 },
  wall: { wood: 3, hp: 30 },
  torch: { wood: 2, lightRadius: 95 },
};

export const WOLF = {
  speed: 148,
  hp: 30,
  bite: 12,
  biteCooldown: 1.0,
  attackWallCooldown: 0.8,
  wallDamage: 10,
  /** Wolves in the first night, then one more each night after. */
  firstNight: 2,
  perNight: 1,
};

export const SCORE = {
  perResource: 2,
  perWolfDrivenOff: 15,
  perDawn: 100,
};

export const PALETTE = {
  waterDeep: '#16324f',
  water: '#1d4a6b',
  sand: '#d9c08a',
  grass: '#4d7a3a',
  grassDark: '#3f6631',
  grassLight: '#5d8a45',
  treeTrunk: '#6b4a2f',
  pine: '#2c5a2e',
  oak: '#3f7a34',
  rock: '#8d9299',
  rockDark: '#6e737a',
  berryBush: '#2f6b2a',
  berry: '#d43d4f',
  player: '#e8b64c',
  playerCloak: '#7a4a21',
  wolf: '#5a5f6b',
  wolfDark: '#3d414c',
  wolfEye: '#ff5a4e',
  fireCore: '#ffd23f',
  fireMid: '#ff7b2f',
  fireGlow: '#ff9a3c',
  wall: '#8a5a33',
  wallDark: '#6b4423',
  night: '#0a1030',
  dusk: '#3a2a55',
  dawn: '#c96a3f',
  hudPanel: 'rgba(12, 18, 28, 0.72)',
  hudText: '#f2ead8',
  hudMuted: '#b9ac8f',
  health: '#e5484d',
  hunger: '#f2a33c',
  barBack: '#20242e',
};

export const FONT = 'system-ui, -apple-system, "Segoe UI", sans-serif';

/** Where the best score is kept between visits (this browser only). */
export const BEST_KEY = 'emberfall-isle.best';
