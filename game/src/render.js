// Drawing only: the world's state and the current screen in, pixels out. The 1280x720 clearing
// is scaled to fit the window and centred, the margin filled with the backdrop colour. The day
// darkens into night, and the lantern and campfires cut pools of warm light out of the dark.
// Canvas shapes and text only; the HUD is drawn in the same art as the world.
import { BUILD, DAY_FRACTION, DAY_LENGTH, DAYS_TO_WIN, FIELD, FONT, PALETTE, PLAYER, VITALS, WOLF } from './config.js';
import { KIND_BUSH, KIND_CAMPFIRE, KIND_MUSHROOM, KIND_ROCK, KIND_SPIKES, KIND_TREE } from './world.js';
import { createRandom } from './random.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_PAUSED = 'paused';
export const SCREEN_OVER = 'over';
export const SCREEN_WIN = 'win';

const PANEL = { width: 640, top: 150, line: 32, bottom: 76 };
const SLOT = 62;

function cachedLabel(prefix) {
  let value = -1;
  let text = '';
  return function label(next) {
    if (next !== value) {
      value = next;
      text = prefix + next;
    }
    return text;
  };
}

export function createRenderer(canvas) {
  const context = canvas.getContext('2d');
  const view = { scale: 1, x: 0, y: 0 };
  const healthLabel = cachedLabel('');
  const hungerLabel = cachedLabel('');
  const dayLabel = cachedLabel('Day ');
  const scoreLabel = cachedLabel('Score ');
  const daysLabel = cachedLabel('Days ');
  const wolvesLabel = cachedLabel('Wolves ');
  const bestLabel = cachedLabel('Best: ');
  const finalLabel = cachedLabel('Score ');

  // Soft grass patches and the worn dirt clearing, fixed for the life of the page.
  const patchRandom = createRandom(20261130);
  const patches = [];
  for (let i = 0; i < 26; i += 1) {
    patches.push({
      x: patchRandom() * FIELD.width,
      y: patchRandom() * FIELD.height,
      rx: 60 + patchRandom() * 130,
      ry: 40 + patchRandom() * 80,
      color: patchRandom() < 0.5 ? PALETTE.grassB : PALETTE.grassC,
    });
  }

  function resize() {
    const ratio = window.devicePixelRatio || 1;
    const width = Math.round(window.innerWidth * ratio);
    const height = Math.round(window.innerHeight * ratio);
    canvas.width = width;
    canvas.height = height;
    view.scale = Math.min(width / FIELD.width, height / FIELD.height);
    view.x = (width - FIELD.width * view.scale) / 2;
    view.y = (height - FIELD.height * view.scale) / 2;
  }

  const fonts = new Map();
  function text(value, x, y, size, color, align, baseline) {
    if (!fonts.has(size)) fonts.set(size, `${size}px ${FONT}`);
    context.font = fonts.get(size);
    context.fillStyle = color;
    context.textAlign = align || 'left';
    context.textBaseline = baseline || 'alphabetic';
    context.fillText(value, x, y);
  }

  function circle(x, y, radius, color) {
    context.fillStyle = color;
    context.beginPath();
    context.arc(x, y, radius, 0, Math.PI * 2);
    context.fill();
  }

  function ellipse(x, y, rx, ry, color) {
    context.fillStyle = color;
    context.beginPath();
    context.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2);
    context.fill();
  }

  function bar(x, y, width, height, fraction, fill, back) {
    context.fillStyle = back;
    context.fillRect(x, y, width, height);
    context.fillStyle = fill;
    context.fillRect(x, y, Math.max(0, Math.min(1, fraction)) * width, height);
  }

  function darkness(state) {
    const t = state.timeInDay / DAY_LENGTH;
    const duskStart = DAY_FRACTION - 0.08;
    const dawnEnd = 0.08;
    if (t < dawnEnd) return 0.72 * (1 - t / dawnEnd);
    if (t < duskStart) return 0;
    if (t < DAY_FRACTION) return 0.72 * ((t - duskStart) / (DAY_FRACTION - duskStart));
    return 0.72;
  }

  function drawGround(state) {
    context.fillStyle = PALETTE.grassA;
    context.fillRect(0, 0, FIELD.width, FIELD.height);
    for (const patch of patches) ellipse(patch.x, patch.y, patch.rx, patch.ry, patch.color);
    // The worn dirt clearing where the wanderer woke up.
    ellipse(FIELD.width / 2, FIELD.height / 2, 150, 96, PALETTE.dirt);
    ellipse(FIELD.width / 2, FIELD.height / 2, 118, 72, PALETTE.dirtDark);
    for (const pebble of state.decor.pebbles) circle(pebble.x, pebble.y, pebble.r, PALETTE.rockDark);
    for (const tuft of state.decor.grass) {
      context.strokeStyle = PALETTE.grassC;
      context.lineWidth = 2;
      context.beginPath();
      context.moveTo(tuft.x - 4, tuft.y);
      context.lineTo(tuft.x - 6, tuft.y - 9);
      context.moveTo(tuft.x, tuft.y);
      context.lineTo(tuft.x + tuft.lean * 8, tuft.y - 11);
      context.moveTo(tuft.x + 4, tuft.y);
      context.lineTo(tuft.x + 6, tuft.y - 8);
      context.stroke();
    }
    for (const flower of state.decor.flowers) {
      const color = flower.kind === 0 ? PALETTE.flowerA : flower.kind === 1 ? PALETTE.flowerB : PALETTE.flowerC;
      circle(flower.x, flower.y, 3, color);
      circle(flower.x, flower.y, 1.4, '#fff8e0');
    }
  }

  function drawTree(resource, time) {
    const sway = Math.sin(time * 1.4 + resource.sway) * 2.5;
    context.fillStyle = PALETTE.trunk;
    context.fillRect(resource.x - 4, resource.y - 6, 8, 22);
    circle(resource.x + sway * 0.4, resource.y - 26, 24, PALETTE.treeDark);
    circle(resource.x - 12 + sway, resource.y - 16, 17, PALETTE.treeMid);
    circle(resource.x + 12 + sway, resource.y - 16, 17, PALETTE.treeMid);
    circle(resource.x + sway, resource.y - 34, 16, PALETTE.treeLight);
    if (resource.amount <= 0) {
      context.fillStyle = PALETTE.trunk;
      context.fillRect(resource.x - 5, resource.y - 14, 10, 14);
      text('stump', resource.x, resource.y + 26, 12, PALETTE.muted, 'center');
    }
  }

  function drawRock(resource) {
    context.fillStyle = PALETTE.rockDark;
    context.beginPath();
    context.moveTo(resource.x - 22, resource.y + 8);
    context.lineTo(resource.x - 14, resource.y - 14);
    context.lineTo(resource.x + 6, resource.y - 18);
    context.lineTo(resource.x + 20, resource.y - 2);
    context.lineTo(resource.x + 12, resource.y + 10);
    context.closePath();
    context.fill();
    context.fillStyle = PALETTE.rock;
    context.beginPath();
    context.moveTo(resource.x - 16, resource.y + 4);
    context.lineTo(resource.x - 10, resource.y - 10);
    context.lineTo(resource.x + 4, resource.y - 13);
    context.lineTo(resource.x + 14, resource.y - 2);
    context.lineTo(resource.x + 8, resource.y + 6);
    context.closePath();
    context.fill();
    if (resource.amount <= 0) text('mined out', resource.x, resource.y + 26, 12, PALETTE.muted, 'center');
  }

  function drawBush(resource) {
    circle(resource.x - 10, resource.y - 4, 13, PALETTE.berryBush);
    circle(resource.x + 10, resource.y - 4, 13, PALETTE.berryBush);
    circle(resource.x, resource.y - 12, 14, PALETTE.berryBush);
    for (let i = 0; i < resource.amount; i += 1) {
      const a = (i / 3) * Math.PI * 2 + 0.6;
      circle(resource.x + Math.cos(a) * 10, resource.y - 8 + Math.sin(a) * 7, 3.4, PALETTE.berry);
    }
    if (resource.amount <= 0) text('picked clean', resource.x, resource.y + 24, 12, PALETTE.muted, 'center');
  }

  function drawMushroom(resource) {
    for (let i = 0; i < resource.amount; i += 1) {
      const dx = (i - (resource.amount - 1) / 2) * 12;
      context.fillStyle = PALETTE.mushroomStem;
      context.fillRect(resource.x + dx - 2, resource.y - 8, 4, 9);
      context.fillStyle = PALETTE.mushroomCap;
      context.beginPath();
      context.arc(resource.x + dx, resource.y - 8, 7, Math.PI, 0);
      context.fill();
      circle(resource.x + dx - 2, resource.y - 11, 1.2, '#fff8e0');
    }
    if (resource.amount <= 0) text('picked clean', resource.x, resource.y + 22, 12, PALETTE.muted, 'center');
  }

  function drawResources(state) {
    for (const resource of state.resources) {
      if (resource.kind === KIND_TREE) drawTree(resource, state.elapsed);
      else if (resource.kind === KIND_ROCK) drawRock(resource);
      else if (resource.kind === KIND_BUSH) drawBush(resource);
      else if (resource.kind === KIND_MUSHROOM) drawMushroom(resource);
    }
  }

  function drawSpikes(build) {
    context.fillStyle = PALETTE.spikeWood;
    for (let i = 0; i < 3; i += 1) {
      const a = (i / 3) * Math.PI * 2 + 0.5;
      const x = build.x + Math.cos(a) * 12;
      const y = build.y + Math.sin(a) * 10;
      context.beginPath();
      context.moveTo(x - 5, y + 8);
      context.lineTo(x, y - 14);
      context.lineTo(x + 5, y + 8);
      context.closePath();
      context.fill();
    }
    circle(build.x, build.y + 10, 4, PALETTE.spikeWood);
  }

  function drawCampfireBase(build) {
    for (let i = 0; i < 7; i += 1) {
      const a = (i / 7) * Math.PI * 2;
      circle(build.x + Math.cos(a) * 20, build.y + Math.sin(a) * 14, 5, PALETTE.rock);
    }
    context.strokeStyle = PALETTE.trunk;
    context.lineWidth = 5;
    context.beginPath();
    context.moveTo(build.x - 12, build.y - 6);
    context.lineTo(build.x + 12, build.y + 6);
    context.moveTo(build.x + 12, build.y - 6);
    context.lineTo(build.x - 12, build.y + 6);
    context.stroke();
  }

  function drawCampfireFlame(build) {
    const flicker = Math.sin(build.flame) * 3 + Math.sin(build.flame * 2.7) * 2;
    const h = 22 + flicker;
    context.fillStyle = PALETTE.fireEdge;
    context.beginPath();
    context.moveTo(build.x - 9, build.y);
    context.quadraticCurveTo(build.x - 6, build.y - h, build.x, build.y - h - 8);
    context.quadraticCurveTo(build.x + 6, build.y - h, build.x + 9, build.y);
    context.closePath();
    context.fill();
    context.fillStyle = PALETTE.fireMid;
    context.beginPath();
    context.moveTo(build.x - 6, build.y);
    context.quadraticCurveTo(build.x - 4, build.y - h * 0.66, build.x, build.y - h * 0.8);
    context.quadraticCurveTo(build.x + 4, build.y - h * 0.66, build.x + 6, build.y);
    context.closePath();
    context.fill();
    circle(build.x, build.y - 4, 4, PALETTE.fireCore);
  }

  function drawBuilds(state) {
    for (const build of state.builds) {
      if (build.kind === KIND_SPIKES) drawSpikes(build);
      else if (build.kind === KIND_CAMPFIRE) drawCampfireBase(build);
    }
  }

  function drawWolf(wolf, state) {
    const angle = Math.atan2(state.player.y - wolf.y, state.player.x - wolf.x);
    const bob = Math.sin(wolf.wobble) * 1.5;
    ellipse(wolf.x, wolf.y + 10, 16, 6, 'rgba(0,0,0,0.3)');
    context.save();
    context.translate(wolf.x, wolf.y + bob);
    context.rotate(angle);
    context.fillStyle = PALETTE.wolfBody;
    context.beginPath();
    context.ellipse(0, 0, 18, 10, 0, 0, Math.PI * 2);
    context.fill();
    context.fillStyle = PALETTE.wolfDark;
    context.beginPath();
    context.moveTo(-14, -6);
    context.lineTo(-24, -2);
    context.lineTo(-14, 4);
    context.closePath();
    context.fill();
    circle(14, 0, 9, PALETTE.wolfBody);
    context.fillStyle = PALETTE.wolfDark;
    context.beginPath();
    context.moveTo(10, -8);
    context.lineTo(13, -15);
    context.lineTo(17, -8);
    context.closePath();
    context.fill();
    circle(21, -2, 2.4, PALETTE.wolfEye);
    circle(21, 3, 2.4, PALETTE.wolfEye);
    context.restore();
    // Health pips over a hurt wolf.
    if (wolf.hp < WOLF.hp) {
      bar(wolf.x - 12, wolf.y - 26, 24, 4, wolf.hp / WOLF.hp, PALETTE.danger, 'rgba(0,0,0,0.5)');
    }
  }

  function drawPlayer(state) {
    const player = state.player;
    if (player.invulnerable > 0 && Math.floor(player.invulnerable * 10) % 2 === 0) return;
    ellipse(player.x, player.y + 12, 14, 5, 'rgba(0,0,0,0.35)');
    // The axe, mid-swing or resting on the shoulder.
    const swing = player.swingTimer > 0 ? 1 - player.swingTimer / PLAYER.swingTime : 0;
    const axeAngle = player.swingTimer > 0
      ? player.swingAngle - PLAYER.swingArc / 2 + swing * PLAYER.swingArc
      : player.facing + 0.9;
    const axeX = player.x + Math.cos(axeAngle) * 22;
    const axeY = player.y + Math.sin(axeAngle) * 22;
    context.strokeStyle = PALETTE.trunk;
    context.lineWidth = 3;
    context.beginPath();
    context.moveTo(player.x + Math.cos(axeAngle) * 8, player.y + Math.sin(axeAngle) * 8);
    context.lineTo(axeX, axeY);
    context.stroke();
    context.fillStyle = PALETTE.rock;
    context.beginPath();
    context.arc(axeX, axeY, 6, 0, Math.PI * 2);
    context.fill();
    if (player.swingTimer > 0) {
      context.strokeStyle = 'rgba(242,234,216,0.55)';
      context.lineWidth = 3;
      context.beginPath();
      context.arc(player.x, player.y, PLAYER.swingReach - 8, player.swingAngle - PLAYER.swingArc / 2, player.swingAngle - PLAYER.swingArc / 2 + swing * PLAYER.swingArc);
      context.stroke();
    }
    // Cloak, hood and face.
    context.fillStyle = PALETTE.playerCloak;
    context.beginPath();
    context.moveTo(player.x - 13, player.y + 12);
    context.quadraticCurveTo(player.x - 15, player.y - 8, player.x, player.y - 12);
    context.quadraticCurveTo(player.x + 15, player.y - 8, player.x + 13, player.y + 12);
    context.closePath();
    context.fill();
    context.fillStyle = PALETTE.playerCloakDark;
    context.fillRect(player.x - 13, player.y + 8, 26, 4);
    circle(player.x, player.y - 10, 9, PALETTE.playerHood);
    circle(player.x, player.y - 8, 6.5, PALETTE.playerSkin);
    context.fillStyle = '#20241c';
    circle(player.x - 2.4, player.y - 9, 1.3, '#20241c');
    circle(player.x + 2.4, player.y - 9, 1.3, '#20241c');
    // The lantern, swinging at the wanderer's side.
    const lanternX = player.x - Math.cos(player.facing) * 14 + Math.sin(player.facing) * 10;
    const lanternY = player.y - Math.sin(player.facing) * 14 - Math.cos(player.facing) * 10;
    context.fillStyle = PALETTE.trunk;
    context.fillRect(lanternX - 1, lanternY - 8, 2, 4);
    circle(lanternX, lanternY, 5, PALETTE.fireCore);
    circle(lanternX, lanternY, 2.5, '#fff8e0');
  }

  function drawParticles(state) {
    for (const p of state.particles) {
      context.globalAlpha = Math.max(0, p.life / p.maxLife);
      circle(p.x, p.y, p.size, p.color);
    }
    context.globalAlpha = 1;
  }

  function drawLighting(state) {
    const dark = darkness(state);
    if (dark <= 0.01) return;
    context.fillStyle = `rgba(12,18,48,${dark})`;
    context.fillRect(0, 0, FIELD.width, FIELD.height);
    context.globalCompositeOperation = 'lighter';
    const lights = [{ x: state.player.x, y: state.player.y, r: 150 }];
    for (const build of state.builds) {
      if (build.kind === KIND_CAMPFIRE) lights.push({ x: build.x, y: build.y, r: BUILD.campfireLightRadius });
    }
    for (const light of lights) {
      const gradient = context.createRadialGradient(light.x, light.y, 8, light.x, light.y, light.r);
      gradient.addColorStop(0, `rgba(255,190,90,${0.5 * dark + 0.12})`);
      gradient.addColorStop(0.6, `rgba(255,150,60,${0.2 * dark})`);
      gradient.addColorStop(1, 'rgba(255,140,50,0)');
      context.fillStyle = gradient;
      context.beginPath();
      context.arc(light.x, light.y, light.r, 0, Math.PI * 2);
      context.fill();
    }
    context.globalCompositeOperation = 'source-over';
  }

  function drawGhost(state, mouse, buildSpotValid) {
    if (!state.buildMode) return;
    const valid = buildSpotValid ? buildSpotValid(state.buildMode, mouse.x, mouse.y) : true;
    context.globalAlpha = 0.55;
    if (state.buildMode === KIND_CAMPFIRE) {
      circle(mouse.x, mouse.y, 20, valid ? PALETTE.ok : PALETTE.danger);
      drawCampfireBase({ x: mouse.x, y: mouse.y, flame: 0 });
    } else {
      drawSpikes({ x: mouse.x, y: mouse.y });
    }
    context.globalAlpha = 1;
    text(state.buildMode === KIND_CAMPFIRE ? 'Campfire — click to build (3 wood + 2 stone)' : 'Spikes — click to build (3 wood)', mouse.x, mouse.y - 34, 15, PALETTE.text, 'center');
  }

  function drawHeart(x, y, size, color) {
    context.fillStyle = color;
    context.beginPath();
    context.moveTo(x, y + size * 0.9);
    context.bezierCurveTo(x - size, y + size * 0.2, x - size * 0.55, y - size * 0.6, x, y - size * 0.1);
    context.bezierCurveTo(x + size * 0.55, y - size * 0.6, x + size, y + size * 0.2, x, y + size * 0.9);
    context.fill();
  }

  function drawHud(state, screen) {
    context.textBaseline = 'top';
    // Top-left: health and hunger.
    context.fillStyle = 'rgba(20,26,18,0.72)';
    context.fillRect(14, 12, 268, 66);
    drawHeart(34, 30, 9, PALETTE.health);
    bar(52, 22, 200, 14, state.health / VITALS.maxHealth, PALETTE.health, PALETTE.healthBack);
    text(healthLabel(Math.round(state.health)), 256, 20, 15, PALETTE.text, 'right');
    text('HUNGER', 52, 44, 12, PALETTE.muted, 'left');
    bar(52, 58, 200, 10, state.hunger / VITALS.maxHunger, PALETTE.hunger, PALETTE.hungerBack);
    text(hungerLabel(Math.round(state.hunger)), 256, 54, 13, PALETTE.text, 'right');
    if (state.hunger <= 0) text('STARVING', 14, 84, 14, PALETTE.danger, 'left');

    // Top-centre: the day dial — a bar the sun (or moon) slides along.
    const dialX = FIELD.width / 2 - 150;
    const dialW = 300;
    context.fillStyle = 'rgba(20,26,18,0.72)';
    context.fillRect(dialX, 12, dialW, 66);
    text(dayLabel(state.day), dialX + 12, 20, 17, PALETTE.text, 'left');
    text(state.isNight ? 'NIGHT' : 'DAYLIGHT', dialX + dialW - 12, 20, 13, state.isNight ? PALETTE.danger : PALETTE.daySky, 'right');
    const barX = dialX + 12;
    const barW = dialW - 24;
    bar(barX, 46, barW, 8, state.timeInDay / DAY_LENGTH, state.isNight ? '#5a6a9a' : PALETTE.daySky, 'rgba(0,0,0,0.4)');
    const orbX = barX + (state.timeInDay / DAY_LENGTH) * barW;
    const orbY = 50;
    if (state.isNight) {
      circle(orbX, orbY, 9, PALETTE.moon);
      circle(orbX + 3, orbY - 2, 7, 'rgba(20,26,18,0.9)');
    } else {
      circle(orbX, orbY, 9, PALETTE.daySky);
      for (let i = 0; i < 8; i += 1) {
        const a = (i / 8) * Math.PI * 2;
        context.strokeStyle = PALETTE.daySky;
        context.lineWidth = 2;
        context.beginPath();
        context.moveTo(orbX + Math.cos(a) * 12, orbY + Math.sin(a) * 12);
        context.lineTo(orbX + Math.cos(a) * 16, orbY + Math.sin(a) * 16);
        context.stroke();
      }
    }

    // Top-right: the run's score.
    context.fillStyle = 'rgba(20,26,18,0.72)';
    context.fillRect(FIELD.width - 282, 12, 268, 66);
    text(scoreLabel(score(state)), FIELD.width - 268, 18, 16, PALETTE.text, 'left');
    text(daysLabel(state.day - 1), FIELD.width - 268, 40, 14, PALETTE.muted, 'left');
    text(wolvesLabel(state.wolvesSlain), FIELD.width - 150, 40, 14, PALETTE.muted, 'left');

    // Bottom-centre: the inventory.
    const slots = [
      { key: 'wood', label: 'Wood', count: state.inventory.wood, color: PALETTE.trunk },
      { key: 'stone', label: 'Stone', count: state.inventory.stone, color: PALETTE.rock },
      { key: 'berry', label: 'Berry', count: state.inventory.berry, color: PALETTE.berry },
      { key: 'meat', label: 'Meat', count: state.inventory.meat, color: PALETTE.mushroomCap },
    ];
    const slotsWidth = slots.length * (SLOT + 8) - 8;
    const slotsX = (FIELD.width - slotsWidth) / 2;
    const slotsY = FIELD.height - SLOT - 14;
    context.fillStyle = 'rgba(20,26,18,0.72)';
    context.fillRect(slotsX - 10, slotsY - 26, slotsWidth + 20, SLOT + 36);
    text('INVENTORY', FIELD.width / 2, slotsY - 22, 12, PALETTE.muted, 'center');
    slots.forEach((slot, i) => {
      const x = slotsX + i * (SLOT + 8);
      context.fillStyle = PALETTE.panel;
      context.fillRect(x, slotsY, SLOT, SLOT);
      context.strokeStyle = PALETTE.panelEdge;
      context.lineWidth = 2;
      context.strokeRect(x, slotsY, SLOT, SLOT);
      circle(x + SLOT / 2, slotsY + 22, 11, slot.color);
      text(String(slot.count), x + SLOT / 2, slotsY + 38, 17, PALETTE.text, 'center');
      text(slot.label, x + SLOT / 2, slotsY + 52, 10, PALETTE.muted, 'center');
    });

    // Bottom-right: what can be built.
    const fireAfford = state.inventory.wood >= 3 && state.inventory.stone >= 2;
    const spikeAfford = state.inventory.wood >= 3;
    const menuX = FIELD.width - 268;
    const menuY = FIELD.height - 108;
    context.fillStyle = 'rgba(20,26,18,0.72)';
    context.fillRect(menuX, menuY, 254, 94);
    text('BUILD', menuX + 12, menuY + 8, 12, PALETTE.muted, 'left');
    text(`[1] Campfire  3 wood + 2 stone`, menuX + 12, menuY + 28, 14, state.buildMode === KIND_CAMPFIRE ? PALETTE.fireCore : fireAfford ? PALETTE.text : PALETTE.muted, 'left');
    text(`[2] Spikes  3 wood`, menuX + 12, menuY + 52, 14, state.buildMode === KIND_SPIKES ? PALETTE.fireCore : spikeAfford ? PALETTE.text : PALETTE.muted, 'left');
    text('F eat  ·  E gather  ·  click swing', menuX + 12, menuY + 74, 12, PALETTE.muted, 'left');

    // Bottom-left: the controls.
    text('WASD / arrows — move', 14, FIELD.height - 34, 13, PALETTE.muted, 'left');
    text('E gather · Space swing · 1/2 build · P pause', 14, FIELD.height - 16, 13, PALETTE.muted, 'left');

    // Toasts under the day dial.
    state.toasts.forEach((toast, i) => {
      context.globalAlpha = Math.min(1, toast.time);
      text(toast.text, FIELD.width / 2, 88 + i * 22, 15, PALETTE.text, 'center');
    });
    context.globalAlpha = 1;
  }

  function score(state) {
    return (state.day - 1) * 100 + state.gathered * 5 + state.wolvesSlain * 20;
  }

  function drawPanel(title, lines, prompt) {
    const height = PANEL.top + lines.length * PANEL.line + PANEL.bottom;
    const x = (FIELD.width - PANEL.width) / 2;
    const y = (FIELD.height - height) / 2;
    context.fillStyle = 'rgba(20,26,18,0.92)';
    context.fillRect(x, y, PANEL.width, height);
    context.strokeStyle = PALETTE.panelEdge;
    context.lineWidth = 2;
    context.strokeRect(x, y, PANEL.width, height);
    context.textBaseline = 'alphabetic';
    text(title, FIELD.width / 2, y + 78, 46, PALETTE.text, 'center');
    for (let index = 0; index < lines.length; index += 1) {
      text(lines[index], FIELD.width / 2, y + PANEL.top + index * PANEL.line, 20, PALETTE.muted, 'center');
    }
    text(prompt, FIELD.width / 2, y + height - 38, 22, PALETTE.fireCore, 'center');
  }

  const TITLE_LINES = [
    'Gather wood, stone and berries by daylight.',
    'Build a campfire — its light keeps the shade-wolves away.',
    'Eat to keep hunger up. Survive 5 days to win.',
    'WASD move · E gather · click or Space swing · F eat · 1/2 build',
    '',
  ];
  const PAUSED_LINES = ['The hollow waits for you.'];
  const OVER_LINES = ['', '', ''];
  const WIN_LINES = ['', '', ''];

  /** Paint one frame: the clearing, then the HUD or a panel for the screen the game is on. */
  function draw(state, screen, best, mouse, buildSpotValid) {
    context.setTransform(1, 0, 0, 1, 0, 0);
    context.fillStyle = PALETTE.backdrop;
    context.fillRect(0, 0, canvas.width, canvas.height);
    context.setTransform(view.scale, 0, 0, view.scale, view.x, view.y);
    drawGround(state);
    drawResources(state);
    drawBuilds(state);
    for (const wolf of state.wolves) drawWolf(wolf, state);
    drawPlayer(state);
    drawParticles(state);
    drawLighting(state);
    for (const build of state.builds) {
      if (build.kind === KIND_CAMPFIRE) drawCampfireFlame(build);
    }
    if (screen === SCREEN_PLAY || screen === SCREEN_PAUSED) drawGhost(state, mouse || { x: 640, y: 360 }, buildSpotValid);
    if (screen === SCREEN_TITLE) {
      TITLE_LINES[4] = bestLabel(best);
      drawPanel('WILDHOLLOW', TITLE_LINES, 'Press Space or click to start');
      return;
    }
    drawHud(state, screen);
    if (screen === SCREEN_PAUSED) drawPanel('Paused', PAUSED_LINES, 'Press P to resume');
    else if (screen === SCREEN_OVER) {
      OVER_LINES[0] = finalLabel(score(state));
      OVER_LINES[1] = `You survived ${state.day - 1} day${state.day - 1 === 1 ? '' : 's'} · ${state.gathered} gathered · ${state.wolvesSlain} wolves slain`;
      OVER_LINES[2] = bestLabel(best);
      drawPanel('The hollow claims you', OVER_LINES, 'Press Space or click to try again');
    } else if (screen === SCREEN_WIN) {
      WIN_LINES[0] = finalLabel(score(state));
      WIN_LINES[1] = `${DAYS_TO_WIN} days survived · ${state.gathered} gathered · ${state.wolvesSlain} wolves slain`;
      WIN_LINES[2] = bestLabel(best);
      drawPanel('You survived the Hollow!', WIN_LINES, 'Press Space or click to play again');
    }
  }

  resize();
  window.addEventListener('resize', resize);
  return { draw, darkness };
}
