// Screenshot scenes for Wildhollow: deterministic setups the page builds from
// a URL like ?shot=night&seed=1, then freezes, so a headless browser can take
// a still of the game itself. Each scene is a real game state, not a mock-up.
import { CONFIG as C } from './config.js';
import { giveInventory, movePlayer, nearestResource, spawnWolfAt } from './world.js';

export const SHOT_NAMES = ['day', 'gather', 'night', 'win'];

// Put the player beside a tree and a campfire so the frame reads at a glance:
// the wanderer, something gathered, something built, and the hollow around them.
function stagePlayerNearTree(state) {
  const tree = nearestResource(state, 'tree', C.WORLD_W / 2, C.WORLD_H / 2, 900);
  if (tree) {
    movePlayer(state, tree.x + 58, tree.y + 44);
    state.builds.push({ kind: 'campfire', x: tree.x - 70, y: tree.y + 90, hits: 0, flame: 0.6 });
  } else {
    movePlayer(state, C.WORLD_W / 2, C.WORLD_H / 2);
    state.builds.push({ kind: 'campfire', x: C.WORLD_W / 2 + 90, y: C.WORLD_H / 2 + 60, hits: 0, flame: 0.6 });
  }
  state.builds.push({ kind: 'trap', x: state.player.x + 120, y: state.player.y - 40, hits: 2, flame: 0 });
  giveInventory(state, { wood: 6, stone: 4, berry: 3, mushroom: 2, meat: 1 });
  state.gathered = 14;
  state.builtCount = 2;
  state.score = 14 * C.SCORE_GATHER + 2 * C.SCORE_BUILD + C.SCORE_DAY;
}

export function setupShotScene(state, name) {
  state.screen = 'play';
  state.time = 12.34; // fixed, so fire and sway look the same every render
  if (name === 'day') {
    state.day = 2;
    state.timeInDay = 32;
    stagePlayerNearTree(state);
  } else if (name === 'gather') {
    state.day = 1;
    state.timeInDay = 28;
    const tree = nearestResource(state, 'tree', C.WORLD_W / 2, C.WORLD_H / 2, 900);
    if (tree) {
      movePlayer(state, tree.x + 46, tree.y + 30);
      state.player.gatherTarget = tree;
      state.player.gatherT = C.GATHER_TIME * 0.55; // mid-gather, ring half full
      state.player.swingT = 0;
    }
    state.builds.push({ kind: 'campfire', x: state.player.x - 130, y: state.player.y + 110, hits: 0, flame: 1.2 });
    giveInventory(state, { wood: 2, stone: 1, berry: 1 });
    state.gathered = 3;
    state.score = 3 * C.SCORE_GATHER;
  } else if (name === 'night') {
    state.day = 2;
    state.timeInDay = 92;
    stagePlayerNearTree(state);
    state.wolvesSlain = 1;
    state.score += C.SCORE_WOLF;
    // Three shade-wolves, close enough to read: one closing in, two at the
    // edge of the firelight.
    spawnWolfAt(state, state.player.x + 250, state.player.y - 80);
    spawnWolfAt(state, state.player.x - 320, state.player.y + 140);
    spawnWolfAt(state, state.player.x + 400, state.player.y + 200);
    for (const w of state.wolves) w.biteT = 1;
  } else if (name === 'win') {
    state.day = 5;
    state.timeInDay = 8;
    stagePlayerNearTree(state);
    state.wolvesSlain = 4;
    state.gathered = 31;
    state.score = 31 * C.SCORE_GATHER + 4 * C.SCORE_WOLF + 2 * C.SCORE_BUILD + 4 * C.SCORE_DAY;
    state.winStats = {
      score: state.score,
      days: C.DAYS_TO_WIN,
      gathered: state.gathered,
      wolvesSlain: state.wolvesSlain,
      built: state.builtCount,
    };
    state.screen = 'win';
  } else {
    throw new Error(`unknown shot scene: ${name}`);
  }
  // Centre the camera on the player for the still.
  state.camera.x = Math.max(0, Math.min(C.WORLD_W - state.view.w, state.player.x - state.view.w / 2));
  state.camera.y = Math.max(0, Math.min(C.WORLD_H - state.view.h, state.player.y - state.view.h / 2));
}
