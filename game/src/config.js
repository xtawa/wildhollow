// Every tuning number and colour in one place. The playfield is a fixed 1280x720 logical
// clearing; the renderer scales it to the window, so no rule below depends on screen size.

export const FIELD = { width: 1280, height: 720 };

/** The simulation's fixed step, in seconds: 60 updates a second whatever the display's rate. */
export const STEP = 1 / 60;

/** One full day: 75 s of daylight, 45 s of night. Survive 5 days to win the game. */
export const DAY_LENGTH = 120;
export const DAY_FRACTION = 0.625;
export const DAYS_TO_WIN = 5;

export const PLAYER = {
  radius: 16,
  speed: 250,
  swingReach: 62,
  swingArc: 1.9,
  swingTime: 0.32,
  invulnerable: 1.2,
  gatherTime: 0.55,
};

export const VITALS = {
  maxHealth: 100,
  maxHunger: 100,
  hungerDrainPerSecond: 0.55,
  starveDamagePerSecond: 3,
  regenPerSecond: 1.5,
  regenHungerAbove: 60,
  berryHunger: 22,
  meatHunger: 38,
  meatHealth: 6,
  wolfBiteDamage: 14,
  spikeDamage: 1,
};

export const COST = {
  campfire: { wood: 3, stone: 2 },
  spikes: { wood: 3 },
};

export const BUILD = {
  campfireLightRadius: 170,
  campfireSafeRadius: 150,
  spikesRadius: 26,
  placeMinDistance: 70,
};

export const WOLF = {
  radius: 15,
  speed: 165,
  nightSpeed: 195,
  hp: 2,
  biteCooldown: 0.9,
  spawnInterval: 7,
  maxAlive: 6,
  meatDrop: 1,
};

export const RESOURCE = {
  treeWood: 3,
  rockStone: 3,
  bushBerries: 3,
  mushroomFood: 2,
  respawnSeconds: 45,
};

export const WORLD_SEED = {
  trees: 9,
  rocks: 6,
  bushes: 7,
  mushrooms: 5,
  flowers: 46,
  grassTufts: 90,
  pebbles: 34,
};

export const PALETTE = {
  backdrop: '#141a12',
  grassA: '#4a7a3d',
  grassB: '#557f43',
  grassC: '#3f6d36',
  dirt: '#8a6b48',
  dirtDark: '#75593c',
  treeDark: '#2c5a2e',
  treeMid: '#3f7a37',
  treeLight: '#5d9c4a',
  trunk: '#6b4a2f',
  rock: '#8d8d94',
  rockDark: '#6e6e75',
  berryBush: '#2f6b2f',
  berry: '#d8443c',
  mushroomCap: '#c9563c',
  mushroomStem: '#e8dcc4',
  flowerA: '#e8a2c0',
  flowerB: '#f2d06b',
  flowerC: '#b9a7e8',
  playerCloak: '#c98f3d',
  playerCloakDark: '#a06f2a',
  playerSkin: '#e8c39a',
  playerHood: '#7a5a34',
  wolfBody: '#3a3f4a',
  wolfDark: '#262a33',
  wolfEye: '#ff5a3c',
  fireCore: '#ffd23e',
  fireMid: '#ff8a2a',
  fireEdge: '#e5532a',
  spikeWood: '#a9804e',
  panel: '#20291c',
  panelEdge: '#4a5a3d',
  text: '#f2ead8',
  muted: '#b9b39a',
  health: '#e5534b',
  healthBack: '#3a2020',
  hunger: '#f2a93b',
  hungerBack: '#3a2c14',
  daySky: '#ffd98a',
  nightSky: '#1a2340',
  moon: '#f2ead8',
  danger: '#ff5a3c',
  ok: '#7fc95e',
};

export const FONT = 'system-ui, -apple-system, "Segoe UI", sans-serif';

/** Where the best survival time is kept between visits (this browser only). */
export const BEST_KEY = 'wildhollow.bestDays';
