// Wildhollow world state: generation, the clock, hunger, wolves, gathering and
// building. Everything the game simulates lives here; rendering and input only
// read it or call these functions, so the rules can be tested headlessly.
import { CONFIG as C, RESOURCE_COUNTS, RESOURCE_DEFS } from './config.js';
import { int, mulberry32, range } from './random.js';

export function isNightTime(timeInDay) {
  return timeInDay >= C.NIGHT_START;
}

function dist(ax, ay, bx, by) {
  return Math.hypot(ax - bx, ay - by);
}

function clamp(v, lo, hi) {
  return v < lo ? lo : v > hi ? hi : v;
}

// ---------------------------------------------------------------- creation

export function createWorld(seed) {
  const rng = mulberry32(seed);
  const state = {
    seed,
    rng,
    screen: 'title',
    day: 1,
    timeInDay: C.DAY_START_TIME,
    time: 0,
    health: C.HEALTH_MAX,
    hunger: C.HUNGER_MAX,
    score: 0,
    gathered: 0,
    wolvesSlain: 0,
    builtCount: 0,
    player: {
      x: C.WORLD_W / 2,
      y: C.WORLD_H / 2,
      facing: 1,
      walk: 0,
      swingT: 0,
      swingA: 0,
      gatherT: 0,
      gatherTarget: null,
      hurtT: 0,
    },
    inventory: { wood: 0, stone: 0, berry: 0, mushroom: 0, meat: 0 },
    resources: [],
    decor: [],
    builds: [],
    wolves: [],
    particles: [],
    floats: [],
    toasts: [],
    buildMode: null,
    message: '',
    messageT: 0,
    spawnT: 0,
    spawnedTonight: 0,
    prevNight: false,
    camera: { x: 0, y: 0 },
    view: { w: 1280, h: 720 },
    fireflies: [],
    overStats: null,
    winStats: null,
  };

  // Scatter resources, keeping them clear of the spawn clearing.
  let id = 0;
  const cx = C.WORLD_W / 2;
  const cy = C.WORLD_H / 2;
  for (const [kind, count] of Object.entries(RESOURCE_COUNTS)) {
    for (let n = 0; n < count; n++) {
      let x = 0;
      let y = 0;
      let ok = false;
      for (let tries = 0; tries < 40 && !ok; tries++) {
        x = range(rng, 70, C.WORLD_W - 70);
        y = range(rng, 70, C.WORLD_H - 70);
        ok = dist(x, y, cx, cy) > 130;
        if (ok) {
          for (const r of state.resources) {
            if (dist(x, y, r.x, r.y) < 62) {
              ok = false;
              break;
            }
          }
        }
      }
      const def = RESOURCE_DEFS[kind];
      state.resources.push({
        id: id++,
        kind,
        x,
        y,
        amount: def.amount,
        maxAmount: def.amount,
        sway: rng() * Math.PI * 2,
      });
    }
  }

  // Ground dressing: grass tufts, flowers and pebbles, all from the same seed.
  for (let i = 0; i < 260; i++) {
    state.decor.push({
      kind: 'tuft',
      x: range(rng, 20, C.WORLD_W - 20),
      y: range(rng, 20, C.WORLD_H - 20),
      s: range(rng, 0.7, 1.4),
      ph: rng() * Math.PI * 2,
    });
  }
  for (let i = 0; i < 46; i++) {
    state.decor.push({
      kind: 'flower',
      x: range(rng, 30, C.WORLD_W - 30),
      y: range(rng, 30, C.WORLD_H - 30),
      s: range(rng, 0.7, 1.2),
      hue: int(rng, 0, 3),
    });
  }
  for (let i = 0; i < 40; i++) {
    state.decor.push({
      kind: 'pebble',
      x: range(rng, 30, C.WORLD_W - 30),
      y: range(rng, 30, C.WORLD_H - 30),
      s: range(rng, 0.6, 1.3),
    });
  }

  // Fireflies drift at night, placed once from the seed.
  for (let i = 0; i < 36; i++) {
    state.fireflies.push({
      x: range(rng, 0, C.WORLD_W),
      y: range(rng, 0, C.WORLD_H),
      ph: rng() * Math.PI * 2,
      sp: range(rng, 0.2, 0.7),
    });
  }
  return state;
}

// A fresh run on the same seed: same hollow, same start.
export function resetWorld(state) {
  const fresh = createWorld(state.seed);
  for (const key of Object.keys(fresh)) state[key] = fresh[key];
  state.screen = 'play';
}

// ---------------------------------------------------------------- helpers

export function nearestResource(state, kind, x, y, maxDist) {
  let best = null;
  let bestD = maxDist;
  for (const r of state.resources) {
    if (kind && r.kind !== kind) continue;
    const d = dist(x, y, r.x, r.y);
    if (d < bestD) {
      best = r;
      bestD = d;
    }
  }
  return best;
}

export function nearestCampfire(state, x, y) {
  let best = null;
  let bestD = Infinity;
  for (const b of state.builds) {
    if (b.kind !== 'campfire') continue;
    const d = dist(x, y, b.x, b.y);
    if (d < bestD) {
      best = b;
      bestD = d;
    }
  }
  return best;
}

// Is the player standing inside any campfire's circle of light?
export function shelteredByFire(state) {
  for (const b of state.builds) {
    if (b.kind === 'campfire' && dist(state.player.x, state.player.y, b.x, b.y) < C.CAMPFIRE_LIGHT) return true;
  }
  return false;
}

export function addFloat(state, x, y, text, color) {
  state.floats.push({ x, y, text, color: color || '#fff', t: 0 });
}

export function addToast(state, text) {
  state.toasts.push({ text, t: 0 });
  if (state.toasts.length > 3) state.toasts.shift();
}

export function showMessage(state, text, seconds) {
  state.message = text;
  state.messageT = seconds || 3;
}

function burst(state, x, y, color, n, speed) {
  for (let i = 0; i < n; i++) {
    const a = state.rng() * Math.PI * 2;
    const v = range(state.rng, speed * 0.4, speed);
    state.particles.push({
      x,
      y,
      vx: Math.cos(a) * v,
      vy: Math.sin(a) * v,
      t: 0,
      life: range(state.rng, 0.3, 0.7),
      color,
      size: range(state.rng, 2, 4.5),
    });
  }
}

// ---------------------------------------------------------------- actions

// E in context: build where you stand, swing at a wolf, or start gathering.
export function contextAction(state, sfx) {
  if (state.screen !== 'play') return;
  const p = state.player;
  if (state.buildMode) {
    // Build beside the player, not under them: try each side until one has
    // open ground, so E always has somewhere to put the build.
    const offsets = [
      [0, 74],
      [0, -74],
      [74, 0],
      [-74, 0],
    ];
    for (const [dx, dy] of offsets) {
      if (buildSpotValid(state, state.buildMode, p.x + dx, p.y + dy)) {
        placeBuild(state, state.buildMode, p.x + dx, p.y + dy, sfx);
        return;
      }
    }
    showMessage(state, 'No room to build here — find open ground.');
    if (sfx) sfx.deny();
    return;
  }
  let nearestWolf = null;
  let nearestD = C.AXE_RANGE + 14;
  for (const w of state.wolves) {
    const d = dist(p.x, p.y, w.x, w.y);
    if (d < nearestD) {
      nearestWolf = w;
      nearestD = d;
    }
  }
  if (nearestWolf) {
    swingAxe(state, Math.atan2(nearestWolf.y - p.y, nearestWolf.x - p.x), sfx);
    return;
  }
  const target = nearestResource(state, null, p.x, p.y, C.GATHER_RANGE);
  if (target) {
    p.gatherTarget = target;
    p.gatherT = C.GATHER_TIME;
    if (sfx) sfx.gatherStart();
    return;
  }
  showMessage(state, 'Nothing to gather here — walk up to a tree, rock, bush or mushroom.');
}

// Swing the axe toward an angle. Wolves inside the arc take a hit.
export function swingAxe(state, angle, sfx) {
  const p = state.player;
  if (p.swingT > 0.08 || state.screen !== 'play') return;
  p.swingT = C.AXE_COOLDOWN;
  p.swingA = angle;
  if (sfx) sfx.swing();
  let hitAny = false;
  for (const w of [...state.wolves]) {
    const d = dist(p.x, p.y, w.x, w.y);
    if (d > C.AXE_RANGE + 16) continue;
    let diff = Math.atan2(w.y - p.y, w.x - p.x) - angle;
    while (diff > Math.PI) diff -= Math.PI * 2;
    while (diff < -Math.PI) diff += Math.PI * 2;
    if (Math.abs(diff) > C.AXE_ARC) continue;
    hitAny = true;
    w.hp -= C.AXE_DAMAGE;
    const ka = Math.atan2(w.y - p.y, w.x - p.x);
    w.x += Math.cos(ka) * 26;
    w.y += Math.sin(ka) * 26;
    w.stunT = 0.35;
    burst(state, w.x, w.y, '#cfd6e4', 8, 120);
    if (w.hp <= 0) killWolf(state, w, sfx);
  }
  if (hitAny && sfx) sfx.hit();
}

// A slain wolf drops meat and is scored.
export function killWolf(state, wolf, sfx) {
  state.wolves = state.wolves.filter((w) => w !== wolf);
  state.inventory.meat += 1;
  state.wolvesSlain += 1;
  state.score += C.SCORE_WOLF;
  addFloat(state, wolf.x, wolf.y - 20, '+1 wolf meat', '#ffb347');
  addFloat(state, wolf.x, wolf.y - 40, `+${C.SCORE_WOLF}`, '#ffd76a');
  burst(state, wolf.x, wolf.y, '#8a93a8', 16, 160);
  if (sfx) sfx.wolfDie();
}

// F: eat the best food on hand — meat first, then berries, then mushrooms.
export function eatBest(state, sfx) {
  if (state.screen !== 'play') return;
  const order = ['meat', 'berry', 'mushroom'];
  for (const kind of order) {
    if (state.inventory[kind] > 0) {
      state.inventory[kind] -= 1;
      const gain = C.FOOD[kind];
      state.hunger = Math.min(C.HUNGER_MAX, state.hunger + gain);
      addFloat(state, state.player.x, state.player.y - 30, `+${gain} hunger`, '#9be37e');
      if (sfx) sfx.eat();
      return;
    }
  }
  showMessage(state, 'No food — gather berries or mushrooms, or hunt a wolf for meat.');
}

export function buildSpotValid(state, kind, x, y) {
  if (x < 50 || y < 50 || x > C.WORLD_W - 50 || y > C.WORLD_H - 50) return false;
  for (const r of state.resources) {
    if (dist(x, y, r.x, r.y) < 56) return false;
  }
  for (const b of state.builds) {
    if (dist(x, y, b.x, b.y) < 82) return false;
  }
  if (dist(x, y, state.player.x, state.player.y) < 58) return false;
  return true;
}

export function canAfford(state, kind) {
  const cost = kind === 'campfire' ? C.CAMPFIRE_COST : C.TRAP_COST;
  return Object.entries(cost).every(([k, v]) => state.inventory[k] >= v);
}

export function placeBuild(state, kind, x, y, sfx) {
  if (state.screen !== 'play') return false;
  if (!canAfford(state, kind)) {
    const cost = kind === 'campfire' ? C.CAMPFIRE_COST : C.TRAP_COST;
    const need = Object.entries(cost)
      .map(([k, v]) => `${v} ${k}`)
      .join(' + ');
    showMessage(state, `Need ${need} for a ${kind === 'campfire' ? 'campfire' : 'spike trap'}.`);
    if (sfx) sfx.deny();
    return false;
  }
  if (!buildSpotValid(state, kind, x, y)) {
    showMessage(state, 'No room to build here — find open ground.');
    if (sfx) sfx.deny();
    return false;
  }
  const cost = kind === 'campfire' ? C.CAMPFIRE_COST : C.TRAP_COST;
  for (const [k, v] of Object.entries(cost)) state.inventory[k] -= v;
  state.builds.push({
    kind,
    x,
    y,
    hits: kind === 'trap' ? C.TRAP_HITS : 0,
    flame: state.rng() * Math.PI * 2,
  });
  state.builtCount += 1;
  // Only the first few builds score, so spamming campfires cannot farm points.
  if (state.builtCount <= 8) state.score += C.SCORE_BUILD;
  state.buildMode = null;
  addFloat(state, x, y - 24, kind === 'campfire' ? 'Campfire built!' : 'Spike trap set!', '#ffd76a');
  burst(state, x, y, '#d8b26a', 10, 90);
  if (sfx) sfx.build();
  return true;
}

// ---------------------------------------------------------------- wolves

export function spawnWolfAt(state, x, y) {
  state.wolves.push({
    x: clamp(x, 30, C.WORLD_W - 30),
    y: clamp(y, 30, C.WORLD_H - 30),
    hp: C.WOLF_HP,
    biteT: 0.6,
    stunT: 0,
    walk: state.rng() * Math.PI * 2,
  });
}

function spawnWolfAtEdge(state) {
  const edge = int(state.rng, 0, 3);
  const m = 46;
  let x = 0;
  let y = 0;
  if (edge === 0) {
    x = range(state.rng, m, C.WORLD_W - m);
    y = m;
  } else if (edge === 1) {
    x = range(state.rng, m, C.WORLD_W - m);
    y = C.WORLD_H - m;
  } else if (edge === 2) {
    x = m;
    y = range(state.rng, m, C.WORLD_H - m);
  } else {
    x = C.WORLD_W - m;
    y = range(state.rng, m, C.WORLD_H - m);
  }
  spawnWolfAt(state, x, y);
}

function onNightfall(state, sfx) {
  const count = Math.min(C.WOLVES_MAX_NIGHT, C.WOLVES_FIRST_NIGHT + (state.day - 1) * C.WOLVES_PER_NIGHT);
  for (let i = 0; i < count; i++) spawnWolfAtEdge(state);
  state.spawnedTonight = count;
  state.spawnT = C.WOLF_SPAWN_INTERVAL;
  showMessage(state, 'Night falls — shade-wolves slip out of the dark.', 4);
  if (sfx) sfx.howl();
}

function onDawn(state) {
  if (state.day > 1 && state.day <= C.DAYS_TO_WIN) {
    state.score += C.SCORE_DAY;
    addToast(state, `Dawn of day ${state.day} — +${C.SCORE_DAY} score`);
  }
  // Berries and mushrooms grow back overnight, so the hollow keeps feeding
  // you — wood and stone do not.
  for (const r of state.resources) {
    if ((r.kind === 'bush' || r.kind === 'mushroom') && r.amount < r.maxAmount) {
      r.amount += 1;
    }
  }
}

// ---------------------------------------------------------------- update

export function updateWorld(state, input, dt, sfx) {
  state.time += dt;
  if (state.screen === 'title') {
    // Slow drift behind the title screen.
    state.camera.x = C.WORLD_W / 2 - state.view.w / 2 + Math.cos(state.time * 0.08) * 120;
    state.camera.y = C.WORLD_H / 2 - state.view.h / 2 + Math.sin(state.time * 0.06) * 80;
    return;
  }
  if (state.screen !== 'play') return;

  const p = state.player;
  if (p.hurtT > 0) p.hurtT -= dt;
  if (p.swingT > 0) p.swingT -= dt;

  // Clock.
  state.timeInDay += dt * C.TIME_SCALE;
  if (state.timeInDay >= C.DAY_LENGTH) {
    state.timeInDay -= C.DAY_LENGTH;
    state.day += 1;
    if (state.day > C.DAYS_TO_WIN) {
      endGame(state, true, sfx);
      return;
    }
    onDawn(state);
  }
  const night = isNightTime(state.timeInDay);
  if (night && !state.prevNight) onNightfall(state, sfx);
  state.prevNight = night;
  if (night && state.spawnedTonight < C.WOLVES_MAX_NIGHT) {
    state.spawnT -= dt;
    if (state.spawnT <= 0) {
      spawnWolfAtEdge(state);
      state.spawnedTonight += 1;
      state.spawnT = C.WOLF_SPAWN_INTERVAL;
    }
  }

  // Hunger, starvation, and slow recovery while well fed.
  const nearFire = shelteredByFire(state);
  const drain = nearFire ? C.HUNGER_DRAIN * 0.5 : C.HUNGER_DRAIN;
  state.hunger -= drain * dt * C.TIME_SCALE;
  if (state.hunger <= 0) {
    state.hunger = 0;
    state.health -= C.STARVE_DAMAGE * dt * C.TIME_SCALE;
  } else if (state.hunger > C.WELL_FED_ABOVE && state.health < C.HEALTH_MAX) {
    state.health = Math.min(C.HEALTH_MAX, state.health + C.WELL_FED_REGEN * dt * C.TIME_SCALE);
  }
  if (state.health <= 0) {
    state.health = 0;
    endGame(state, false, sfx);
    return;
  }

  // Movement.
  let mx = input.moveX || 0;
  let my = input.moveY || 0;
  const len = Math.hypot(mx, my);
  if (len > 1) {
    mx /= len;
    my /= len;
  }
  if (mx !== 0 || my !== 0) {
    p.x = clamp(p.x + mx * C.PLAYER_SPEED * dt, 24, C.WORLD_W - 24);
    p.y = clamp(p.y + my * C.PLAYER_SPEED * dt, 24, C.WORLD_H - 24);
    p.facing = mx < 0 ? -1 : mx > 0 ? 1 : p.facing;
    p.walk += dt * 9;
    // Moving breaks a gather.
    if (p.gatherT > 0) {
      p.gatherT = 0;
      p.gatherTarget = null;
    }
  }

  // Gathering progress.
  if (p.gatherT > 0 && p.gatherTarget) {
    const t = p.gatherTarget;
    if (!state.resources.includes(t) || dist(p.x, p.y, t.x, t.y) > C.GATHER_RANGE + 14) {
      p.gatherT = 0;
      p.gatherTarget = null;
    } else {
      p.gatherT -= dt;
      if (p.gatherT <= 0) {
        p.gatherT = 0;
        p.gatherTarget = null;
        finishGather(state, t, sfx);
      }
    }
  }

  // Wolves hunt.
  updateWolves(state, dt, sfx);

  // Particles, floating text, toasts, messages.
  for (const pt of state.particles) {
    pt.t += dt;
    pt.x += pt.vx * dt;
    pt.y += pt.vy * dt;
    pt.vx *= 0.94;
    pt.vy *= 0.94;
  }
  state.particles = state.particles.filter((pt) => pt.t < pt.life);
  for (const f of state.floats) {
    f.t += dt;
    f.y -= 26 * dt;
  }
  state.floats = state.floats.filter((f) => f.t < 1.4);
  for (const t of state.toasts) t.t += dt;
  state.toasts = state.toasts.filter((t) => t.t < 3.5);
  if (state.messageT > 0) state.messageT -= dt;

  // Fireflies drift.
  for (const f of state.fireflies) {
    f.ph += dt * f.sp;
    f.x += Math.cos(f.ph) * 12 * dt;
    f.y += Math.sin(f.ph * 1.3) * 10 * dt;
  }

  // Camera follows the player, clamped to the hollow.
  state.camera.x = clamp(p.x - state.view.w / 2, 0, Math.max(0, C.WORLD_W - state.view.w));
  state.camera.y = clamp(p.y - state.view.h / 2, 0, Math.max(0, C.WORLD_H - state.view.h));
}

function finishGather(state, target, sfx) {
  const def = RESOURCE_DEFS[target.kind];
  state.inventory[def.yield] += 1;
  state.gathered += 1;
  state.score += C.SCORE_GATHER;
  target.amount -= 1;
  addFloat(state, target.x, target.y - 26, `+1 ${def.label.toLowerCase()}`, '#cfe8a8');
  burst(state, target.x, target.y, '#a8c686', 6, 70);
  if (sfx) sfx.chop();
  if (target.amount <= 0) {
    state.resources = state.resources.filter((r) => r !== target);
    burst(state, target.x, target.y, '#7a8a5a', 10, 90);
  }
}

function updateWolves(state, dt, sfx) {
  const p = state.player;
  for (const w of [...state.wolves]) {
    w.walk += dt * 8;
    if (w.biteT > 0) w.biteT -= dt;
    if (w.stunT > 0) {
      w.stunT -= dt;
      continue;
    }
    // A wolf will not step into a campfire's circle of light: it holds at the
    // edge while the player shelters inside.
    let tx = p.x;
    let ty = p.y;
    const fire = nearestCampfire(state, w.x, w.y);
    if (fire && dist(p.x, p.y, fire.x, fire.y) < C.CAMPFIRE_LIGHT) {
      const a = Math.atan2(w.y - fire.y, w.x - fire.x);
      tx = fire.x + Math.cos(a) * (C.CAMPFIRE_LIGHT + 8);
      ty = fire.y + Math.sin(a) * (C.CAMPFIRE_LIGHT + 8);
    }
    const d = dist(w.x, w.y, tx, ty);
    if (d > 10) {
      const sp = C.WOLF_SPEED * (d > 320 ? 1.15 : 1);
      w.x += ((tx - w.x) / d) * sp * dt;
      w.y += ((ty - w.y) / d) * sp * dt;
    }
    // Spike traps wound wolves that step on them.
    for (const b of [...state.builds]) {
      if (b.kind !== 'trap') continue;
      if (dist(w.x, w.y, b.x, b.y) < C.TRAP_RADIUS + 12) {
        b.hits -= 1;
        w.hp -= 1;
        w.stunT = 0.5;
        const ka = Math.atan2(w.y - b.y, w.x - b.x);
        w.x += Math.cos(ka) * 30;
        w.y += Math.sin(ka) * 30;
        burst(state, b.x, b.y, '#d8b26a', 8, 110);
        if (sfx) sfx.trap();
        if (b.hits <= 0) {
          state.builds = state.builds.filter((x) => x !== b);
          addFloat(state, b.x, b.y - 20, 'Trap broken', '#d8b26a');
        }
        if (w.hp <= 0) {
          killWolf(state, w, sfx);
          break;
        }
      }
    }
    if (!state.wolves.includes(w)) continue;
    // Bite when close to the player.
    if (dist(w.x, w.y, p.x, p.y) < C.WOLF_BITE_RANGE && w.biteT <= 0) {
      w.biteT = C.WOLF_BITE_COOLDOWN;
      state.health -= C.WOLF_DAMAGE;
      p.hurtT = 0.35;
      const ka = Math.atan2(p.y - w.y, p.x - w.x);
      p.x = clamp(p.x + Math.cos(ka) * 18, 24, C.WORLD_W - 24);
      p.y = clamp(p.y + Math.sin(ka) * 18, 24, C.WORLD_H - 24);
      burst(state, p.x, p.y, '#e05a4e', 10, 130);
      addFloat(state, p.x, p.y - 30, `-${C.WOLF_DAMAGE}`, '#ff7a6e');
      if (sfx) sfx.bite();
      if (state.health <= 0) {
        state.health = 0;
        endGame(state, false, sfx);
        return;
      }
    }
  }
  // Keep wolves from stacking on each other.
  for (let i = 0; i < state.wolves.length; i++) {
    for (let j = i + 1; j < state.wolves.length; j++) {
      const a = state.wolves[i];
      const b = state.wolves[j];
      const d = dist(a.x, a.y, b.x, b.y);
      if (d > 0 && d < 26) {
        const push = (26 - d) / 2;
        const ang = Math.atan2(b.y - a.y, b.x - a.x);
        a.x -= Math.cos(ang) * push;
        a.y -= Math.sin(ang) * push;
        b.x += Math.cos(ang) * push;
        b.y += Math.sin(ang) * push;
      }
    }
  }
}

function endGame(state, won, sfx) {
  const stats = {
    score: state.score,
    days: won ? C.DAYS_TO_WIN : state.day,
    gathered: state.gathered,
    wolvesSlain: state.wolvesSlain,
    built: state.builtCount,
  };
  if (won) {
    state.winStats = stats;
    state.screen = 'win';
    if (sfx) sfx.win();
  } else {
    state.overStats = stats;
    state.screen = 'over';
    if (sfx) sfx.lose();
  }
}

// ---------------------------------------------------------------- debug hooks

export function giveInventory(state, items) {
  for (const [k, v] of Object.entries(items)) {
    if (k in state.inventory) state.inventory[k] += v;
  }
}

export function setVitals(state, health, hunger) {
  state.health = health;
  state.hunger = hunger;
}

export function setClock(state, day, timeInDay) {
  state.day = day;
  state.timeInDay = timeInDay;
  state.prevNight = false;
  state.spawnedTonight = 0;
  state.spawnT = 0;
}

export function movePlayer(state, x, y) {
  state.player.x = clamp(x, 24, C.WORLD_W - 24);
  state.player.y = clamp(y, 24, C.WORLD_H - 24);
  state.player.gatherT = 0;
  state.player.gatherTarget = null;
}
