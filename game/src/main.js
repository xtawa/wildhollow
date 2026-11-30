// Boot and the one loop: input is read every frame, the world advances in fixed 1/60 s steps
// (several in a slow frame, none in a fast one), and the renderer paints what is there. The game
// moves between five screens: title, play, paused, game over and win.
//
// ?seed=N fixes the clearing's layout. ?shot=day|gather|night|win|title (with &seed=N) stages
// that scene instead of running the loop, paints it twice and sets window.__shotReady.
import { BEST_KEY, STEP } from './config.js';
import { createRandom } from './random.js';
import { createWorld, EVENT_BUILD, EVENT_DAWN, EVENT_EAT, EVENT_GATHER, EVENT_HIT, EVENT_NIGHT, EVENT_OVER, EVENT_WIN, EVENT_WOLF_DIE } from './world.js';
import { ACTION_BUILD_FIRE, ACTION_BUILD_SPIKES, ACTION_CANCEL, ACTION_CLICK, ACTION_CONFIRM, ACTION_EAT, ACTION_GATHER, ACTION_PAUSE, ACTION_SWING, createInput } from './input.js';
import { createRenderer, SCREEN_OVER, SCREEN_PAUSED, SCREEN_PLAY, SCREEN_TITLE, SCREEN_WIN } from './render.js';
import { stageShot } from './shots.js';
import { playBuild, playChop, playDawn, playEat, playGrowl, playHit, playLose, playSwing, playWin, unlockAudio } from './audio.js';

/** The longest frame the loop catches up on; a longer stall (a hidden tab) is dropped, not replayed. */
const MAX_FRAME = 0.25;

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isInteger(seedParam) ? seedParam : Math.floor(Math.random() * 4294967296);

const canvas = document.getElementById('game');
const status = document.getElementById('status');
const world = createWorld(createRandom(seed));
const renderer = createRenderer(canvas);

function readBest() {
  try {
    return Number.parseInt(window.localStorage.getItem(BEST_KEY) ?? '0', 10) || 0;
  } catch {
    return 0;
  }
}

function saveBest(value) {
  try {
    window.localStorage.setItem(BEST_KEY, String(value));
  } catch {
    // Storage can be off (private windows): the best then lasts this visit only.
  }
}

function runShot(name) {
  const scene = stageShot(name, world);
  let painted = 0;
  function paint() {
    renderer.draw(world.state, scene.screen, scene.best, { x: 640, y: 360 }, world.buildSpotValid);
    painted += 1;
    if (painted < 2) requestAnimationFrame(paint);
    else window.__shotReady = true;
  }
  requestAnimationFrame(paint);
}

function runGame() {
  const input = createInput(canvas, (clientX, clientY) => {
    const rect = canvas.getBoundingClientRect();
    const scale = Math.min(rect.width / 1280, rect.height / 720);
    return {
      x: (clientX - rect.left - (rect.width - 1280 * scale) / 2) / scale,
      y: (clientY - rect.top - (rect.height - 720 * scale) / 2) / scale,
    };
  });
  let screen = SCREEN_TITLE;
  let best = readBest();
  let accumulator = 0;
  let last = performance.now();
  // One-shot presses the loop has taken but no step has consumed yet. A frame shorter than
  // one fixed step runs no step at all, so the presses wait here instead of being dropped.
  let pendingActions = 0;

  // Screen readers (and anyone watching the page's text) hear the screen changes and each hit.
  function announce(message) {
    status.textContent = message;
  }

  function recordBest() {
    const days = world.state.day - 1;
    if (days > best) {
      best = days;
      saveBest(best);
    }
  }

  function startGame() {
    world.reset();
    accumulator = 0;
    screen = SCREEN_PLAY;
    announce('Playing. Gather by day, survive the night.');
  }

  function endGame(won) {
    recordBest();
    screen = won ? SCREEN_WIN : SCREEN_OVER;
    if (won) {
      playWin();
      announce(`You survived the Hollow. Score ${world.score()}. Best ${best} days.`);
    } else {
      playLose();
      announce(`Game over. Score ${world.score()}. Best ${best} days.`);
    }
  }

  function playEvents(events) {
    if (events & EVENT_GATHER) playChop();
    if (events & EVENT_EAT) playEat();
    if (events & EVENT_BUILD) playBuild();
    if (events & (EVENT_HIT | EVENT_WOLF_DIE)) playHit();
    if (events & EVENT_NIGHT) playGrowl();
    if (events & EVENT_DAWN) playDawn();
    if (events & EVENT_WIN) endGame(true);
    else if (events & EVENT_OVER) endGame(false);
  }

  function handleActions() {
    const actions = input.takeActions();
    if (actions & (ACTION_CONFIRM | ACTION_CLICK)) unlockAudio();
    if (actions & (ACTION_SWING | ACTION_CLICK) && screen === SCREEN_PLAY) playSwing();
    if (actions & ACTION_CONFIRM && (screen === SCREEN_TITLE || screen === SCREEN_OVER || screen === SCREEN_WIN)) startGame();
    else if (actions & ACTION_PAUSE && screen === SCREEN_PLAY) {
      screen = SCREEN_PAUSED;
      announce('Paused.');
    } else if (actions & (ACTION_PAUSE | ACTION_CONFIRM) && screen === SCREEN_PAUSED) {
      screen = SCREEN_PLAY;
      announce('Playing.');
    }
    // Confirm and pause are spent on the screens; the rest goes to the world's next step.
    return actions & (ACTION_GATHER | ACTION_EAT | ACTION_SWING | ACTION_BUILD_FIRE | ACTION_BUILD_SPIKES | ACTION_CANCEL | ACTION_CLICK);
  }

  function step(actions) {
    if (screen === SCREEN_TITLE) return;
    const events = world.step(STEP, input.moveVector(), input.mouse(), actions, false);
    playEvents(events);
    if (events & EVENT_HIT) announce(`A wolf bit you. Health ${Math.round(world.state.health)}.`);
    else if (events & EVENT_NIGHT) announce('Night falls. The shade-wolves are out.');
  }

  function frame(now) {
    requestAnimationFrame(frame);
    accumulator += Math.min((now - last) / 1000, MAX_FRAME);
    last = now;
    pendingActions |= handleActions();
    if (screen === SCREEN_PLAY) {
      // One-shot presses count once per frame, even when the loop catches up two steps,
      // and wait in pendingActions when a short frame runs no step at all.
      let firstStep = true;
      while (accumulator >= STEP && screen === SCREEN_PLAY) {
        step(firstStep ? pendingActions : 0);
        pendingActions = 0;
        firstStep = false;
        accumulator -= STEP;
      }
    } else {
      pendingActions = 0;
      accumulator = 0;
    }
    renderer.draw(world.state, screen, best, input.mouse(), world.buildSpotValid);
  }

  // Leaving the tab pauses a running game rather than letting wolves hunt unseen.
  document.addEventListener('visibilitychange', () => {
    if (document.hidden && screen === SCREEN_PLAY) {
      screen = SCREEN_PAUSED;
      announce('Paused.');
    }
  });

  announce('Wildhollow. Press Space or click to start.');
  // A testing hook, only with ?debug=1: the play-test drives the world through it.
  if (params.get('debug') === '1') {
    window.__wildhollow = {
      world,
      startGame,
      get screen() {
        return screen;
      },
    };
  }
  requestAnimationFrame(frame);
}

if (shot) runShot(shot);
else runGame();
