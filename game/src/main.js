// Wildhollow entrypoint: boots the canvas, runs the loop, wires keys and mouse
// to the world, and exposes a small debug handle for headless play-testing.
// A ?shot=<scene>&seed=<n> URL freezes a deterministic scene for screenshots.
import { CONFIG as C } from './config.js';
import { AudioSys } from './audio.js';
import { createInput } from './input.js';
import { render } from './render.js';
import { SHOT_NAMES, setupShotScene } from './shots.js';
import {
  buildSpotValid,
  canAfford,
  contextAction,
  createWorld,
  eatBest,
  giveInventory,
  movePlayer,
  placeBuild,
  resetWorld,
  setClock,
  setVitals,
  spawnWolfAt,
  swingAxe,
  updateWorld,
} from './world.js';

const params = new URLSearchParams(window.location.search);
const seed = Number.parseInt(params.get('seed') || String(C.SEED_DEFAULT), 10) || C.SEED_DEFAULT;
const shot = params.get('shot');

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const input = createInput(canvas);
const audio = new AudioSys();
let world = createWorld(seed);

function resizeCanvas() {
  const w = window.innerWidth;
  const h = window.innerHeight;
  if (canvas.width !== w || canvas.height !== h) {
    canvas.width = w;
    canvas.height = h;
  }
  world.view.w = w;
  world.view.h = h;
}

function startGame() {
  audio.ensure();
  audio.startWind();
  resetWorld(world);
}

function worldPoint(clientX, clientY) {
  const rect = canvas.getBoundingClientRect();
  return {
    x: clientX - rect.left + world.camera.x,
    y: clientY - rect.top + world.camera.y,
  };
}

// One frame of key and mouse handling, before the world updates.
function handlePressed() {
  for (const code of input.pressed) {
    if (code === 'Space') {
      if (world.screen === 'title' || world.screen === 'over' || world.screen === 'win') {
        startGame();
      }
    } else if (code === 'KeyP') {
      if (world.screen === 'play') world.screen = 'paused';
      else if (world.screen === 'paused') world.screen = 'play';
    } else if (world.screen === 'play') {
      if (code === 'KeyE') contextAction(world, audio);
      else if (code === 'KeyF') eatBest(world, audio);
      else if (code === 'Digit1') {
        world.buildMode = world.buildMode === 'campfire' ? null : 'campfire';
        if (world.buildMode && !canAfford(world, 'campfire')) {
          world.buildMode = null;
          placeBuild(world, 'campfire', world.player.x, world.player.y, audio);
        }
      } else if (code === 'Digit2') {
        world.buildMode = world.buildMode === 'trap' ? null : 'trap';
        if (world.buildMode && !canAfford(world, 'trap')) {
          world.buildMode = null;
          placeBuild(world, 'trap', world.player.x, world.player.y, audio);
        }
      } else if (code === 'Escape') {
        world.buildMode = null;
      }
    }
  }
  if (input.clicked && world.screen === 'play') {
    const pt = worldPoint(input.clickX, input.clickY);
    if (world.buildMode) {
      placeBuild(world, world.buildMode, pt.x, pt.y, audio);
    } else {
      const angle = Math.atan2(pt.y - world.player.y, pt.x - world.player.x);
      swingAxe(world, angle, audio);
    }
  } else if (input.clicked && (world.screen === 'title' || world.screen === 'over' || world.screen === 'win')) {
    startGame();
  }
}

let last = performance.now();
function frame(now) {
  const dt = Math.min(0.05, Math.max(0, (now - last) / 1000));
  last = now;
  resizeCanvas();
  handlePressed();
  updateWorld(world, input, dt, audio);
  render(ctx, world);
  input.endFrame();
  requestAnimationFrame(frame);
}

// Debug handle for headless play-testing: the world state and the same verbs
// a player uses, so a test can drive the game without guessing at internals.
window.__wildhollow = {
  get screen() {
    return world.screen;
  },
  world: {
    get state() {
      return world;
    },
    movePlayer(x, y) {
      movePlayer(world, x, y);
    },
    spawnWolfAt(x, y) {
      spawnWolfAt(world, x, y);
    },
    giveInventory(items) {
      giveInventory(world, items);
    },
    setVitals(health, hunger) {
      setVitals(world, health, hunger);
    },
    setClock(day, timeInDay) {
      setClock(world, day, timeInDay);
    },
    buildSpotValid(kind, x, y) {
      return buildSpotValid(world, kind, x, y);
    },
    placeBuild(kind, x, y) {
      return placeBuild(world, kind, x, y, audio);
    },
    screenOf(x, y) {
      return { x: x - world.camera.x, y: y - world.camera.y };
    },
  },
};

if (shot) {
  if (!SHOT_NAMES.includes(shot)) {
    document.body.textContent = `unknown shot scene: ${shot}`;
    throw new Error(`unknown shot scene: ${shot}`);
  }
  resizeCanvas();
  setupShotScene(world, shot);
  render(ctx, world);
  window.__shotReady = true;
} else {
  resizeCanvas();
  render(ctx, world);
  requestAnimationFrame(frame);
}
