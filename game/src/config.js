// Wildhollow tuning: every number that shapes how the game feels lives here,
// so balance can be adjusted in one place without touching the logic.
export const CONFIG = {
  // World
  WORLD_W: 2200,
  WORLD_H: 1600,
  SEED_DEFAULT: 1,

  // Clock: one day is 120 game-seconds; a game-second lasts 1 / TIME_SCALE real
  // seconds, so a day is 80 real seconds and five days take about seven minutes.
  DAY_LENGTH: 120,
  NIGHT_START: 75,
  TIME_SCALE: 1.5,
  DAYS_TO_WIN: 5,
  DAY_START_TIME: 10,

  // Player
  PLAYER_SPEED: 178,
  PLAYER_RADIUS: 16,

  // Axe
  AXE_RANGE: 80,
  AXE_ARC: 1.25,
  AXE_DAMAGE: 1,
  AXE_COOLDOWN: 0.45,

  // Wolves
  WOLF_HP: 2,
  WOLF_SPEED: 148,
  WOLF_DAMAGE: 7,
  WOLF_BITE_RANGE: 38,
  WOLF_BITE_COOLDOWN: 1.15,

  // Gathering
  GATHER_TIME: 0.35,
  GATHER_RANGE: 72,

  // Vitals
  HEALTH_MAX: 100,
  HUNGER_MAX: 100,
  HUNGER_DRAIN: 0.5, // per game-second; halved beside a campfire
  STARVE_DAMAGE: 2.2, // health per game-second while hungry at zero
  WELL_FED_REGEN: 0.9, // health per game-second while hunger is high
  WELL_FED_ABOVE: 70,

  // Building
  CAMPFIRE_COST: { wood: 3, stone: 2 },
  CAMPFIRE_LIGHT: 265,
  TRAP_COST: { wood: 3 },
  TRAP_HITS: 2,
  TRAP_RADIUS: 28,

  // Food values (hunger restored)
  FOOD: { berry: 22, mushroom: 14, meat: 40 },

  // Scoring
  SCORE_GATHER: 10,
  SCORE_BUILD: 25,
  SCORE_WOLF: 50,
  SCORE_DAY: 100,

  // Night spawns: first night brings 2 wolves, one more each night, capped at 6.
  WOLVES_FIRST_NIGHT: 2,
  WOLVES_PER_NIGHT: 1,
  WOLVES_MAX_NIGHT: 6,
  WOLF_SPAWN_INTERVAL: 9,
};

// What each resource yields when gathered, and how many gathers it holds.
export const RESOURCE_DEFS = {
  tree: { yield: 'wood', amount: 3, label: 'Wood' },
  rock: { yield: 'stone', amount: 3, label: 'Stone' },
  bush: { yield: 'berry', amount: 3, label: 'Berries' },
  mushroom: { yield: 'mushroom', amount: 2, label: 'Mushrooms' },
};

// How many of each resource the hollow holds.
export const RESOURCE_COUNTS = { tree: 26, rock: 14, bush: 16, mushroom: 12 };

// Buildable structures and what they cost.
export const BUILD_DEFS = {
  campfire: { cost: CONFIG.CAMPFIRE_COST, label: 'Campfire', key: '1' },
  trap: { cost: CONFIG.TRAP_COST, label: 'Spike trap', key: '2' },
};
