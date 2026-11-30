// The screenshot scenes behind ?shot=day|gather|night|win|title. Each one sets a scene up
// through the game's own rules (its clock, its inventory, its builds, its wolves), so the frame
// is what a real game looks like at that moment and the same seed always gives the same frame.
import { FIELD } from './config.js';
import { SCREEN_OVER, SCREEN_PLAY, SCREEN_TITLE, SCREEN_WIN } from './render.js';

function findResource(state, kind) {
  for (const resource of state.resources) {
    if (resource.kind === kind) return resource;
  }
  return null;
}

/** Mid-morning on day 1: the wanderer chopping beside a new campfire, a wolf watching. */
function stageDay(world) {
  world.reset();
  world.setClock(1, 34);
  world.setVitals(86, 74);
  world.giveInventory({ wood: 6, stone: 4, berry: 3, meat: 1 });
  world.setTallies(9, 0);
  const tree = findResource(world.state, 'tree');
  const fireX = 780;
  const fireY = 300;
  world.placeBuildFree('campfire', fireX, fireY);
  world.movePlayer(560, 430, tree ? Math.atan2(tree.y - 430, tree.x - 560) : -0.6);
  if (tree) world.setSwing(Math.atan2(tree.y - 430, tree.x - 560), 0.22);
  world.spawnWolfAt(1010, 170);
  world.addToast('Campfire built — its light keeps wolves away');
  return { screen: SCREEN_PLAY, best: 2 };
}

/** Day 2, gathering: mid-swing at a tree, a picked-clean bush behind, a full pack. */
function stageGather(world) {
  world.reset();
  world.setClock(2, 16);
  world.setVitals(100, 88);
  world.giveInventory({ wood: 8, stone: 5, berry: 4, meat: 0 });
  world.setTallies(17, 1);
  const tree = findResource(world.state, 'tree');
  const bush = findResource(world.state, 'bush');
  if (bush) bush.amount = 0;
  if (tree) {
    world.movePlayer(tree.x - 52, tree.y + 40, Math.atan2(tree.y - (tree.y + 40), tree.x - (tree.x - 52)));
    world.setSwing(Math.atan2(tree.y - (tree.y + 40), tree.x - (tree.x - 52)), 0.18);
  }
  world.addToast('+1 wood');
  return { screen: SCREEN_PLAY, best: 2 };
}

/** Night on day 2: the campfire's light, spikes set, three wolves circling the edge. */
function stageNight(world) {
  world.reset();
  world.setClock(2, 100);
  world.setVitals(64, 45);
  world.giveInventory({ wood: 2, stone: 1, berry: 1, meat: 2 });
  world.setTallies(24, 3);
  world.placeBuildFree('campfire', 700, 360);
  world.placeBuildFree('spikes', 500, 500);
  world.placeBuildFree('spikes', 860, 500);
  world.movePlayer(640, 420, -0.9);
  world.spawnWolfAt(560, 250);
  world.spawnWolfAt(880, 260);
  world.spawnWolfAt(960, 470);
  world.addToast('Night falls — the shade-wolves are out');
  return { screen: SCREEN_PLAY, best: 2 };
}

/** Dawn on day 6: five days survived, the win panel. */
function stageWin(world) {
  world.reset();
  world.setClock(6, 6);
  world.setVitals(78, 61);
  world.giveInventory({ wood: 5, stone: 3, berry: 2, meat: 3 });
  world.setTallies(42, 7);
  world.placeBuildFree('campfire', 700, 360);
  world.movePlayer(600, 430, -1.2);
  return { screen: SCREEN_WIN, best: 5 };
}

/**
 * Set `world` to the named scene (day, gather, night, win; any other name is the title) and
 * return the screen to draw over it and the best survival to show.
 */
export function stageShot(name, world) {
  if (name === 'day') return stageDay(world);
  if (name === 'gather') return stageGather(world);
  if (name === 'night') return stageNight(world);
  if (name === 'win') return stageWin(world);
  world.reset();
  world.setClock(1, 30);
  world.movePlayer(FIELD.width / 2, FIELD.height / 2 + 40, -Math.PI / 2);
  return { screen: SCREEN_TITLE, best: 3 };
}

// Keep the starter's SCREEN_OVER export used by main.js for the end scene name.
export { SCREEN_OVER };
