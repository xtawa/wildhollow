// The game's rules and state, with no drawing and no browser in it: the player, the clearing's
// resources, the builds, the shade-wolves, the day-night clock, health and hunger, the inventory
// and the score. step() advances one fixed step and returns what happened as bit flags, so the
// caller can react without the world knowing about screens or sound.
import { BUILD, COST, DAY_FRACTION, DAY_LENGTH, DAYS_TO_WIN, FIELD, PLAYER, RESOURCE, VITALS, WOLF, WORLD_SEED } from './config.js';
import { ACTION_BUILD_FIRE, ACTION_BUILD_SPIKES, ACTION_CANCEL, ACTION_CLICK, ACTION_EAT, ACTION_GATHER, ACTION_SWING } from './input.js';

export const KIND_TREE = 'tree';
export const KIND_ROCK = 'rock';
export const KIND_BUSH = 'bush';
export const KIND_MUSHROOM = 'mushroom';
export const KIND_CAMPFIRE = 'campfire';
export const KIND_SPIKES = 'spikes';

export const EVENT_HIT = 1;
export const EVENT_GATHER = 2;
export const EVENT_EAT = 4;
export const EVENT_BUILD = 8;
export const EVENT_WOLF_DIE = 16;
export const EVENT_OVER = 32;
export const EVENT_WIN = 64;
export const EVENT_NIGHT = 128;
export const EVENT_DAWN = 256;

const RESOURCE_RADIUS = { tree: 26, rock: 22, bush: 20, mushroom: 12 };
const RESOURCE_YIELD = { tree: 'wood', rock: 'stone', bush: 'berry', mushroom: 'berry' };
const RESOURCE_MAX = { tree: RESOURCE.treeWood, rock: RESOURCE.rockStone, bush: RESOURCE.bushBerries, mushroom: RESOURCE.mushroomFood };
const RESOURCE_LABEL = { tree: 'wood', rock: 'stone', bush: 'berries', mushroom: 'mushrooms' };

function distance(ax, ay, bx, by) {
  return Math.hypot(ax - bx, ay - by);
}

function angleTo(ax, ay, bx, by) {
  return Math.atan2(by - ay, bx - ax);
}

function angleDifference(a, b) {
  let d = a - b;
  while (d > Math.PI) d -= Math.PI * 2;
  while (d < -Math.PI) d += Math.PI * 2;
  return d;
}

export function createWorld(random) {
  const player = { x: FIELD.width / 2, y: FIELD.height / 2, facing: -Math.PI / 2, swingTimer: 0, swingAngle: 0, invulnerable: 0, gatherTimer: 0 };
  const state = {
    player,
    health: VITALS.maxHealth,
    hunger: VITALS.maxHunger,
    inventory: { wood: 0, stone: 0, berry: 0, meat: 0 },
    resources: [],
    builds: [],
    wolves: [],
    particles: [],
    toasts: [],
    decor: { flowers: [], grass: [], pebbles: [] },
    day: 1,
    timeInDay: 20,
    isNight: false,
    wolfTimer: WOLF.spawnInterval,
    gathered: 0,
    wolvesSlain: 0,
    elapsed: 0,
    buildMode: null,
  };

  function addToast(text) {
    state.toasts.push({ text, time: 2.6 });
    if (state.toasts.length > 3) state.toasts.shift();
  }

  function burst(x, y, color, count, speed) {
    for (let i = 0; i < count; i += 1) {
      const a = random() * Math.PI * 2;
      const v = speed * (0.4 + random() * 0.8);
      state.particles.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, life: 0.5 + random() * 0.3, maxLife: 0.8, color, size: 2 + random() * 3 });
    }
  }

  function scatter(count, minDistance, margin) {
    const points = [];
    let guard = 0;
    while (points.length < count && guard < 4000) {
      guard += 1;
      const x = margin + random() * (FIELD.width - margin * 2);
      const y = margin + random() * (FIELD.height - margin * 2);
      if (distance(x, y, FIELD.width / 2, FIELD.height / 2) < 130) continue;
      let ok = true;
      for (const p of points) {
        if (distance(x, y, p.x, p.y) < minDistance) { ok = false; break; }
      }
      if (ok) points.push({ x, y });
    }
    return points;
  }

  function seedDecor() {
    state.decor.flowers = scatter(WORLD_SEED.flowers, 26, 30).map((p) => ({ ...p, kind: Math.floor(random() * 3) }));
    state.decor.grass = scatter(WORLD_SEED.grassTufts, 18, 20).map((p) => ({ ...p, lean: random() * 0.8 - 0.4 }));
    state.decor.pebbles = scatter(WORLD_SEED.pebbles, 30, 30).map((p) => ({ ...p, r: 2 + random() * 3 }));
  }

  function seedResources() {
    state.resources = [];
    const kinds = [];
    for (let i = 0; i < WORLD_SEED.trees; i += 1) kinds.push(KIND_TREE);
    for (let i = 0; i < WORLD_SEED.rocks; i += 1) kinds.push(KIND_ROCK);
    for (let i = 0; i < WORLD_SEED.bushes; i += 1) kinds.push(KIND_BUSH);
    for (let i = 0; i < WORLD_SEED.mushrooms; i += 1) kinds.push(KIND_MUSHROOM);
    const points = scatter(kinds.length, 86, 56);
    for (let i = 0; i < kinds.length; i += 1) {
      const kind = kinds[i];
      const p = points[i % points.length];
      state.resources.push({ kind, x: p.x, y: p.y, amount: RESOURCE_MAX[kind], maxAmount: RESOURCE_MAX[kind], respawnTimer: 0, sway: random() * Math.PI * 2 });
    }
  }

  function reset() {
    player.x = FIELD.width / 2;
    player.y = FIELD.height / 2;
    player.facing = -Math.PI / 2;
    player.swingTimer = 0;
    player.invulnerable = 0;
    player.gatherTimer = 0;
    state.health = VITALS.maxHealth;
    state.hunger = VITALS.maxHunger;
    state.inventory = { wood: 0, stone: 0, berry: 0, meat: 0 };
    state.builds = [];
    state.wolves = [];
    state.particles = [];
    state.toasts = [];
    state.day = 1;
    state.timeInDay = 20;
    state.isNight = false;
    state.wolfTimer = WOLF.spawnInterval;
    state.gathered = 0;
    state.wolvesSlain = 0;
    state.elapsed = 0;
    state.buildMode = null;
    seedDecor();
    seedResources();
  }

  function nearestResource(x, y, maxDistance) {
    let best = null;
    let bestDistance = maxDistance;
    for (const resource of state.resources) {
      if (resource.amount <= 0) continue;
      const d = distance(x, y, resource.x, resource.y) - RESOURCE_RADIUS[resource.kind];
      if (d < bestDistance) {
        bestDistance = d;
        best = resource;
      }
    }
    return best;
  }

  function gatherResource(resource) {
    resource.amount -= 1;
    const item = RESOURCE_YIELD[resource.kind];
    state.inventory[item] += 1;
    state.gathered += 1;
    burst(resource.x, resource.y - 10, resource.kind === KIND_TREE ? '#5d9c4a' : resource.kind === KIND_ROCK ? '#b9b9c0' : '#d8443c', 8, 90);
    addToast(`+1 ${RESOURCE_LABEL[resource.kind]}`);
    if (resource.amount <= 0) {
      resource.respawnTimer = RESOURCE.respawnSeconds;
      addToast('It will grow back — come back later');
    }
    return EVENT_GATHER;
  }

  function swingHits(angle) {
    let events = 0;
    const px = player.x;
    const py = player.y;
    for (const wolf of state.wolves) {
      const d = distance(px, py, wolf.x, wolf.y);
      if (d > PLAYER.swingReach + WOLF.radius) continue;
      // A wolf on top of the player is hit whatever way the axe points: at that range the
      // angle to it is meaningless, and a swing that cannot touch it would feel broken.
      if (d > PLAYER.radius + WOLF.radius && Math.abs(angleDifference(angleTo(px, py, wolf.x, wolf.y), angle)) > PLAYER.swingArc / 2) continue;
      wolf.hp -= 1;
      wolf.x += Math.cos(angleTo(px, py, wolf.x, wolf.y)) * 26;
      wolf.y += Math.sin(angleTo(px, py, wolf.x, wolf.y)) * 26;
      burst(wolf.x, wolf.y, '#ff5a3c', 10, 140);
      if (wolf.hp <= 0) {
        wolf.dead = true;
        state.wolvesSlain += 1;
        state.inventory.meat += WOLF.meatDrop;
        addToast(`Wolf down — +${WOLF.meatDrop} meat`);
        events |= EVENT_WOLF_DIE;
      }
    }
    state.wolves = state.wolves.filter((wolf) => !wolf.dead);
    const resource = nearestResource(px, py, PLAYER.swingReach + 10);
    if (resource) {
      const resourceDistance = distance(px, py, resource.x, resource.y);
      const inArc = resourceDistance < PLAYER.radius + RESOURCE_RADIUS[resource.kind]
        || Math.abs(angleDifference(angleTo(px, py, resource.x, resource.y), angle)) <= PLAYER.swingArc / 2 + 0.5;
      if (inArc) events |= gatherResource(resource);
    }
    return events;
  }

  function canAfford(cost) {
    return state.inventory.wood >= (cost.wood || 0) && state.inventory.stone >= (cost.stone || 0);
  }

  function pay(cost) {
    state.inventory.wood -= cost.wood || 0;
    state.inventory.stone -= cost.stone || 0;
  }

  function buildSpotValid(kind, x, y) {
    if (x < 50 || x > FIELD.width - 50 || y < 50 || y > FIELD.height - 50) return false;
    if (distance(x, y, player.x, player.y) < BUILD.placeMinDistance) return false;
    for (const build of state.builds) {
      if (distance(x, y, build.x, build.y) < BUILD.placeMinDistance) return false;
    }
    for (const resource of state.resources) {
      if (resource.amount > 0 && distance(x, y, resource.x, resource.y) < RESOURCE_RADIUS[resource.kind] + 26) return false;
    }
    return true;
  }

  function placeBuild(kind, x, y) {
    const cost = kind === KIND_CAMPFIRE ? COST.campfire : COST.spikes;
    if (!canAfford(cost)) {
      addToast(kind === KIND_CAMPFIRE ? 'Need 3 wood + 2 stone for a campfire' : 'Need 3 wood for spikes');
      return 0;
    }
    if (!buildSpotValid(kind, x, y)) {
      addToast('No room to build here');
      return 0;
    }
    pay(cost);
    state.builds.push({ kind, x, y, flame: random() * Math.PI * 2, lit: kind === KIND_CAMPFIRE });
    burst(x, y, '#f2a93b', 14, 110);
    addToast(kind === KIND_CAMPFIRE ? 'Campfire built — its light keeps wolves away' : 'Spikes set — wolves will hurt themselves on them');
    return EVENT_BUILD;
  }

  function eatFood() {
    if (state.inventory.berry > 0) {
      state.inventory.berry -= 1;
      state.hunger = Math.min(VITALS.maxHunger, state.hunger + VITALS.berryHunger);
      burst(player.x, player.y - 18, '#d8443c', 6, 70);
      addToast(`Ate berries — hunger +${VITALS.berryHunger}`);
      return EVENT_EAT;
    }
    if (state.inventory.meat > 0) {
      state.inventory.meat -= 1;
      state.hunger = Math.min(VITALS.maxHunger, state.hunger + VITALS.meatHunger);
      state.health = Math.min(VITALS.maxHealth, state.health + VITALS.meatHealth);
      burst(player.x, player.y - 18, '#c9563c', 6, 70);
      addToast(`Ate meat — hunger +${VITALS.meatHunger}, health +${VITALS.meatHealth}`);
      return EVENT_EAT;
    }
    addToast('No food — gather berries or hunt a wolf');
    return 0;
  }

  function spawnWolf() {
    const edge = Math.floor(random() * 4);
    let x = 0;
    let y = 0;
    if (edge === 0) { x = random() * FIELD.width; y = 20; }
    else if (edge === 1) { x = random() * FIELD.width; y = FIELD.height - 20; }
    else if (edge === 2) { x = 20; y = random() * FIELD.height; }
    else { x = FIELD.width - 20; y = random() * FIELD.height; }
    if (distance(x, y, player.x, player.y) < 320) {
      x = FIELD.width - x;
      y = FIELD.height - y;
    }
    state.wolves.push({ x, y, hp: WOLF.hp, biteTimer: 0, spikeTimer: 0, wobble: random() * Math.PI * 2, dead: false });
  }

  function nearestCampfire(x, y) {
    let best = null;
    let bestDistance = Infinity;
    for (const build of state.builds) {
      if (build.kind !== KIND_CAMPFIRE) continue;
      const d = distance(x, y, build.x, build.y);
      if (d < bestDistance) {
        bestDistance = d;
        best = build;
      }
    }
    return { build: best, distance: bestDistance };
  }

  function stepWolves(dt) {
    let events = 0;
    for (const wolf of state.wolves) {
      wolf.wobble += dt * 6;
      if (wolf.biteTimer > 0) wolf.biteTimer -= dt;
      if (wolf.spikeTimer > 0) wolf.spikeTimer -= dt;
      const nearFire = nearestCampfire(wolf.x, wolf.y);
      const fire = nearFire.build;
      const distToPlayer = distance(wolf.x, wolf.y, player.x, player.y);
      let targetX = player.x;
      let targetY = player.y;
      let speed = state.isNight ? WOLF.nightSpeed : WOLF.speed;
      // A lit campfire holds wolves off: they circle its light instead of closing in.
      if (fire && nearFire.distance < BUILD.campfireSafeRadius && distToPlayer < BUILD.campfireSafeRadius + 40) {
        const a = angleTo(fire.x, fire.y, wolf.x, wolf.y) + dt * 0.9;
        targetX = fire.x + Math.cos(a) * (BUILD.campfireSafeRadius + 6);
        targetY = fire.y + Math.sin(a) * (BUILD.campfireSafeRadius + 6);
        speed *= 0.7;
      }
      const angle = angleTo(wolf.x, wolf.y, targetX, targetY);
      const wobble = Math.sin(wolf.wobble) * 0.35;
      wolf.x += (Math.cos(angle + wobble) * speed) * dt;
      wolf.y += (Math.sin(angle + wobble) * speed) * dt;
      wolf.x = Math.max(12, Math.min(FIELD.width - 12, wolf.x));
      wolf.y = Math.max(12, Math.min(FIELD.height - 12, wolf.y));
      // Spikes bite back.
      for (const build of state.builds) {
        if (build.kind !== KIND_SPIKES) continue;
        if (wolf.spikeTimer <= 0 && distance(wolf.x, wolf.y, build.x, build.y) < BUILD.spikesRadius + WOLF.radius) {
          wolf.hp -= VITALS.spikeDamage;
          wolf.spikeTimer = 1.2;
          wolf.x += Math.cos(angleTo(build.x, build.y, wolf.x, wolf.y)) * 30;
          wolf.y += Math.sin(angleTo(build.x, build.y, wolf.x, wolf.y)) * 30;
          burst(wolf.x, wolf.y, '#a9804e', 8, 120);
          if (wolf.hp <= 0) {
            wolf.dead = true;
            state.wolvesSlain += 1;
            state.inventory.meat += WOLF.meatDrop;
            addToast(`A wolf died on your spikes — +${WOLF.meatDrop} meat`);
            events |= EVENT_WOLF_DIE;
          }
        }
      }
      // The bite.
      if (distToPlayer < PLAYER.radius + WOLF.radius + 4 && wolf.biteTimer <= 0 && player.invulnerable <= 0) {
        state.health -= VITALS.wolfBiteDamage;
        player.invulnerable = PLAYER.invulnerable;
        wolf.biteTimer = WOLF.biteCooldown;
        const away = angleTo(wolf.x, wolf.y, player.x, player.y);
        player.x = Math.max(20, Math.min(FIELD.width - 20, player.x + Math.cos(away) * 18));
        player.y = Math.max(20, Math.min(FIELD.height - 20, player.y + Math.sin(away) * 18));
        burst(player.x, player.y, '#e5534b', 12, 150);
        events |= EVENT_HIT;
        if (state.health <= 0) {
          state.health = 0;
          events |= EVENT_OVER;
        }
      }
    }
    state.wolves = state.wolves.filter((wolf) => !wolf.dead);
    return events;
  }

  function stepClock(dt) {
    let events = 0;
    const wasNight = state.isNight;
    state.timeInDay += dt;
    if (state.timeInDay >= DAY_LENGTH) {
      state.timeInDay -= DAY_LENGTH;
      state.day += 1;
      state.wolves = [];
      addToast(`Day ${state.day} — you survived the night`);
      events |= EVENT_DAWN;
      if (state.day > DAYS_TO_WIN) {
        events |= EVENT_WIN;
        return events;
      }
    }
    state.isNight = state.timeInDay >= DAY_LENGTH * DAY_FRACTION;
    if (state.isNight && !wasNight) {
      addToast('Night falls — the shade-wolves are out');
      events |= EVENT_NIGHT;
      state.wolfTimer = 2;
    }
    return events;
  }

  /**
   * One fixed step. `move` is a normalised {x, y} vector, `mouse` the pointer in field
   * coordinates, `actions` the ACTION_* flags since the last step. With `harmless` set (the
   * title screen's backdrop) the clock turns but nothing hunts and nothing drains.
   */
  function step(dt, move, mouse, actions, harmless) {
    let events = 0;
    state.elapsed += dt;

    // The player faces the mouse; movement follows the keys.
    player.facing = angleTo(player.x, player.y, mouse.x, mouse.y);
    const speed = PLAYER.speed * (player.gatherTimer > 0 ? 0.45 : 1);
    player.x = Math.max(20, Math.min(FIELD.width - 20, player.x + move.x * speed * dt));
    player.y = Math.max(20, Math.min(FIELD.height - 20, player.y + move.y * speed * dt));
    // Trees and rocks are solid; bushes and mushrooms are not.
    for (const resource of state.resources) {
      if (resource.amount <= 0) continue;
      if (resource.kind !== KIND_TREE && resource.kind !== KIND_ROCK) continue;
      const r = RESOURCE_RADIUS[resource.kind] + PLAYER.radius - 4;
      const d = distance(player.x, player.y, resource.x, resource.y);
      if (d < r && d > 0.01) {
        player.x = resource.x + ((player.x - resource.x) / d) * r;
        player.y = resource.y + ((player.y - resource.y) / d) * r;
      }
    }
    for (const build of state.builds) {
      if (build.kind !== KIND_CAMPFIRE) continue;
      const r = 22 + PLAYER.radius - 4;
      const d = distance(player.x, player.y, build.x, build.y);
      if (d < r && d > 0.01) {
        player.x = build.x + ((player.x - build.x) / d) * r;
        player.y = build.y + ((player.y - build.y) / d) * r;
      }
    }

    if (player.invulnerable > 0) player.invulnerable = Math.max(0, player.invulnerable - dt);
    if (player.swingTimer > 0) player.swingTimer = Math.max(0, player.swingTimer - dt);
    if (player.gatherTimer > 0) player.gatherTimer = Math.max(0, player.gatherTimer - dt);

    // Gathering: hold E beside a resource to work it, one yield per press.
    if (actions & ACTION_GATHER) {
      const resource = nearestResource(player.x, player.y, 74);
      if (resource) {
        player.gatherTimer = PLAYER.gatherTime;
        player.facing = angleTo(player.x, player.y, resource.x, resource.y);
        events |= gatherResource(resource);
      }
    }
    if (actions & ACTION_SWING) {
      if (player.swingTimer <= 0) {
        player.swingTimer = PLAYER.swingTime;
        player.swingAngle = player.facing;
        events |= swingHits(player.facing);
      }
    }
    if (actions & ACTION_EAT) events |= eatFood();
    if (actions & ACTION_BUILD_FIRE) state.buildMode = state.buildMode === KIND_CAMPFIRE ? null : KIND_CAMPFIRE;
    if (actions & ACTION_BUILD_SPIKES) state.buildMode = state.buildMode === KIND_SPIKES ? null : KIND_SPIKES;
    if (actions & ACTION_CANCEL) state.buildMode = null;
    if (actions & ACTION_CLICK) {
      if (state.buildMode) {
        events |= placeBuild(state.buildMode, mouse.x, mouse.y);
        if (events & EVENT_BUILD) state.buildMode = null;
      } else if (player.swingTimer <= 0) {
        player.swingTimer = PLAYER.swingTime;
        player.swingAngle = player.facing;
        events |= swingHits(player.facing);
      }
    }

    // The clock, hunger and the wolves.
    events |= stepClock(dt);
    if (events & EVENT_WIN) return events;
    if (!harmless) {
      state.hunger = Math.max(0, state.hunger - VITALS.hungerDrainPerSecond * dt);
      if (state.hunger <= 0) {
        state.health -= VITALS.starveDamagePerSecond * dt;
        if (state.health <= 0) {
          state.health = 0;
          events |= EVENT_OVER;
          return events;
        }
      } else if (state.hunger > VITALS.regenHungerAbove && state.health < VITALS.maxHealth) {
        state.health = Math.min(VITALS.maxHealth, state.health + VITALS.regenPerSecond * dt);
      }
      if (state.isNight) {
        state.wolfTimer -= dt;
        if (state.wolfTimer <= 0) {
          if (state.wolves.length < WOLF.maxAlive) spawnWolf();
          state.wolfTimer = WOLF.spawnInterval * (0.7 + random() * 0.6);
        }
      }
      events |= stepWolves(dt);
      if (events & EVENT_OVER) return events;
    }

    // Resources grow back.
    for (const resource of state.resources) {
      if (resource.amount <= 0) {
        resource.respawnTimer -= dt;
        if (resource.respawnTimer <= 0) resource.amount = resource.maxAmount;
      }
    }
    // Campfire flames flicker; toasts and particles fade.
    for (const build of state.builds) build.flame += dt * 9;
    for (let i = state.toasts.length - 1; i >= 0; i -= 1) {
      state.toasts[i].time -= dt;
      if (state.toasts[i].time <= 0) state.toasts.splice(i, 1);
    }
    for (let i = state.particles.length - 1; i >= 0; i -= 1) {
      const p = state.particles[i];
      p.life -= dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.vx *= 0.96;
      p.vy *= 0.96;
      if (p.life <= 0) state.particles.splice(i, 1);
    }
    return events;
  }

  function score() {
    return (state.day - 1) * 100 + state.gathered * 5 + state.wolvesSlain * 20;
  }

  // ---- staging helpers: the screenshot scenes set a scene up through the game's own rules ----
  function setClock(day, timeInDay) {
    state.day = day;
    state.timeInDay = timeInDay;
    state.isNight = timeInDay >= DAY_LENGTH * DAY_FRACTION;
  }
  function setVitals(health, hunger) {
    state.health = health;
    state.hunger = hunger;
  }
  function giveInventory(inventory) {
    state.inventory = { ...state.inventory, ...inventory };
  }
  function movePlayer(x, y, facing) {
    player.x = x;
    player.y = y;
    if (facing !== undefined) player.facing = facing;
  }
  function placeBuildFree(kind, x, y) {
    state.builds.push({ kind, x, y, flame: random() * Math.PI * 2, lit: kind === KIND_CAMPFIRE });
  }
  function spawnWolfAt(x, y) {
    state.wolves.push({ x, y, hp: WOLF.hp, biteTimer: 0, spikeTimer: 0, wobble: random() * Math.PI * 2, dead: false });
  }
  function setSwing(angle, timer) {
    player.swingTimer = timer;
    player.swingAngle = angle;
    player.facing = angle;
  }
  function setTallies(gathered, wolvesSlain) {
    state.gathered = gathered;
    state.wolvesSlain = wolvesSlain;
  }
  function clearToasts() {
    state.toasts = [];
  }

  reset();
  return {
    state, reset, step, score, placeBuild, eatFood, buildSpotValid,
    setClock, setVitals, giveInventory, movePlayer, placeBuildFree, spawnWolfAt,
    setSwing, setTallies, clearToasts, addToast,
  };
}
