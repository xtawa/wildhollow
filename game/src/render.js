// Wildhollow rendering: every picture on screen is drawn from code — the
// hollow, its trees and rocks, the wanderer, the shade-wolves, the campfire
// light, and the HUD. Nothing is loaded from a file.
import { CONFIG as C, BUILD_DEFS } from './config.js';
import { isNightTime } from './world.js';

const FLOWER_COLORS = ['#e58aa8', '#f2d06b', '#c9a7f5', '#f2f2f2'];

function clamp(v, lo, hi) {
  return v < lo ? lo : v > hi ? hi : v;
}

// The sun dial position: 0 at dawn, 1 at the end of the day.
function dayFraction(state) {
  return clamp(state.timeInDay / C.DAY_LENGTH, 0, 1);
}

export function render(ctx, state) {
  const w = state.view.w;
  const h = state.view.h;
  const cam = state.camera;
  const night = state.screen === 'play' || state.screen === 'paused' ? isNightTime(state.timeInDay) : false;
  const frac = dayFraction(state);

  // Sky-tinted ground.
  const ground = ctx.createLinearGradient(0, 0, 0, h);
  if (night) {
    ground.addColorStop(0, '#1d2b1e');
    ground.addColorStop(1, '#141f16');
  } else if (frac < 0.12 || frac > 0.62) {
    ground.addColorStop(0, '#5d7a44');
    ground.addColorStop(1, '#42592f');
  } else {
    ground.addColorStop(0, '#6d8a4a');
    ground.addColorStop(1, '#4c6334');
  }
  ctx.fillStyle = ground;
  ctx.fillRect(0, 0, w, h);

  ctx.save();
  ctx.translate(-Math.round(cam.x), -Math.round(cam.y));

  drawGroundPatches(ctx, state, cam, w, h);
  drawDecor(ctx, state, cam, w, h);

  // Everything that stands on the ground, painted back to front.
  const drawables = [];
  for (const r of state.resources) drawables.push({ y: r.y, draw: () => drawResource(ctx, state, r) });
  for (const b of state.builds) drawables.push({ y: b.y, draw: () => drawBuild(ctx, state, b) });
  for (const wolf of state.wolves) drawables.push({ y: wolf.y, draw: () => drawWolf(ctx, state, wolf) });
  drawables.push({ y: state.player.y, draw: () => drawPlayer(ctx, state) });
  drawables.sort((a, b) => a.y - b.y);
  for (const d of drawables) d.draw();

  drawParticles(ctx, state);
  drawFloats(ctx, state);
  drawFireflies(ctx, state, night);

  ctx.restore();

  drawLighting(ctx, state, night, frac);
  drawHud(ctx, state, night);

  if (state.screen === 'title') drawTitle(ctx, state);
  if (state.screen === 'paused') drawPaused(ctx, state);
  if (state.screen === 'over') drawEndScreen(ctx, state, false);
  if (state.screen === 'win') drawEndScreen(ctx, state, true);
}

// ---------------------------------------------------------------- ground

function drawGroundPatches(ctx, state, cam, w, h) {
  // Soft mottled patches so the grass is not one flat colour.
  ctx.save();
  for (let i = 0; i < 40; i++) {
    const gx = ((i * 397) % C.WORLD_W) - 100;
    const gy = ((i * 613) % C.WORLD_H) - 100;
    if (gx < cam.x - 160 || gx > cam.x + w + 160 || gy < cam.y - 160 || gy > cam.y + h + 160) continue;
    ctx.fillStyle = i % 2 === 0 ? 'rgba(0,0,0,0.05)' : 'rgba(255,255,200,0.04)';
    ctx.beginPath();
    ctx.ellipse(gx, gy, 150 + (i % 5) * 22, 90 + (i % 3) * 18, (i % 7) * 0.4, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

function drawDecor(ctx, state, cam, w, h) {
  const x0 = cam.x - 40;
  const x1 = cam.x + w + 40;
  const y0 = cam.y - 40;
  const y1 = cam.y + h + 40;
  for (const d of state.decor) {
    if (d.x < x0 || d.x > x1 || d.y < y0 || d.y > y1) continue;
    if (d.kind === 'tuft') {
      const sway = Math.sin(state.time * 1.2 + d.ph) * 2;
      ctx.strokeStyle = 'rgba(38,66,30,0.9)';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      for (let k = -1; k <= 1; k++) {
        ctx.moveTo(d.x + k * 4 * d.s, d.y);
        ctx.lineTo(d.x + k * 5 * d.s + sway, d.y - 9 * d.s);
      }
      ctx.stroke();
    } else if (d.kind === 'flower') {
      ctx.fillStyle = FLOWER_COLORS[d.hue % FLOWER_COLORS.length];
      ctx.beginPath();
      ctx.arc(d.x, d.y - 4, 3.2 * d.s, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#f7e9a0';
      ctx.beginPath();
      ctx.arc(d.x, d.y - 4, 1.4 * d.s, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = 'rgba(38,66,30,0.9)';
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.moveTo(d.x, d.y);
      ctx.lineTo(d.x, d.y - 4);
      ctx.stroke();
    } else {
      ctx.fillStyle = 'rgba(120,120,110,0.55)';
      ctx.beginPath();
      ctx.ellipse(d.x, d.y, 5 * d.s, 3.4 * d.s, 0.4, 0, Math.PI * 2);
      ctx.fill();
    }
  }
}

// ---------------------------------------------------------------- resources

function drawResource(ctx, state, r) {
  const sway = Math.sin(state.time * 1.1 + r.sway) * 0.03;
  if (r.kind === 'tree') {
    ctx.save();
    ctx.translate(r.x, r.y);
    ctx.rotate(sway);
    ctx.fillStyle = '#5d4126';
    ctx.fillRect(-5, -26, 10, 30);
    ctx.fillStyle = '#2c4d22';
    ctx.beginPath();
    ctx.arc(0, -34, 22, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#3a632c';
    ctx.beginPath();
    ctx.arc(-10, -26, 14, 0, Math.PI * 2);
    ctx.arc(11, -28, 13, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#4a7a38';
    ctx.beginPath();
    ctx.arc(-4, -42, 10, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
    drawAmountPips(ctx, r);
  } else if (r.kind === 'rock') {
    ctx.fillStyle = '#8d8d84';
    ctx.beginPath();
    ctx.moveTo(r.x - 22, r.y + 6);
    ctx.lineTo(r.x - 14, r.y - 16);
    ctx.lineTo(r.x + 4, r.y - 20);
    ctx.lineTo(r.x + 20, r.y - 6);
    ctx.lineTo(r.x + 16, r.y + 8);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#a9a9a0';
    ctx.beginPath();
    ctx.moveTo(r.x - 14, r.y - 16);
    ctx.lineTo(r.x + 4, r.y - 20);
    ctx.lineTo(r.x + 10, r.y - 8);
    ctx.lineTo(r.x - 6, r.y - 6);
    ctx.closePath();
    ctx.fill();
    drawAmountPips(ctx, r);
  } else if (r.kind === 'bush') {
    ctx.fillStyle = '#2f5b26';
    ctx.beginPath();
    ctx.arc(r.x - 10, r.y - 4, 12, 0, Math.PI * 2);
    ctx.arc(r.x + 10, r.y - 4, 12, 0, Math.PI * 2);
    ctx.arc(r.x, r.y - 12, 14, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#3f7a32';
    ctx.beginPath();
    ctx.arc(r.x - 6, r.y - 12, 8, 0, Math.PI * 2);
    ctx.arc(r.x + 8, r.y - 8, 7, 0, Math.PI * 2);
    ctx.fill();
    if (r.amount > 0) {
      ctx.fillStyle = '#d94f5c';
      for (let i = 0; i < r.amount; i++) {
        const bx = r.x - 12 + i * 11;
        const by = r.y - 8 - (i % 2) * 6;
        ctx.beginPath();
        ctx.arc(bx, by, 3.4, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  } else if (r.kind === 'mushroom') {
    for (let i = 0; i < Math.max(1, r.amount); i++) {
      const mx = r.x - 10 + i * 10;
      const my = r.y + (i % 2) * 4;
      ctx.fillStyle = '#e8dcc0';
      ctx.fillRect(mx - 2, my - 6, 4, 8);
      ctx.fillStyle = '#c94f43';
      ctx.beginPath();
      ctx.arc(mx, my - 6, 7, Math.PI, 0);
      ctx.fill();
      ctx.fillStyle = '#f7ead0';
      ctx.beginPath();
      ctx.arc(mx - 3, my - 9, 1.4, 0, Math.PI * 2);
      ctx.arc(mx + 3, my - 8, 1.2, 0, Math.PI * 2);
      ctx.fill();
    }
  }
}

// Small dots under a resource showing how many gathers it has left.
function drawAmountPips(ctx, r) {
  ctx.fillStyle = 'rgba(20,30,16,0.55)';
  for (let i = 0; i < r.maxAmount; i++) {
    ctx.beginPath();
    ctx.arc(r.x - 10 + i * 10, r.y + 12, 2.6, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.fillStyle = '#ffe9a8';
  for (let i = 0; i < r.amount; i++) {
    ctx.beginPath();
    ctx.arc(r.x - 10 + i * 10, r.y + 12, 2.6, 0, Math.PI * 2);
    ctx.fill();
  }
}

// ---------------------------------------------------------------- builds

function drawBuild(ctx, state, b) {
  if (b.kind === 'campfire') {
    const flick = Math.sin(state.time * 11 + b.flame) * 2 + Math.sin(state.time * 23 + b.flame * 2) * 1.2;
    // Stone ring.
    ctx.fillStyle = '#8d8d84';
    for (let i = 0; i < 7; i++) {
      const a = (i / 7) * Math.PI * 2;
      ctx.beginPath();
      ctx.arc(b.x + Math.cos(a) * 20, b.y + Math.sin(a) * 14, 5, 0, Math.PI * 2);
      ctx.fill();
    }
    // Logs.
    ctx.strokeStyle = '#5d4126';
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.moveTo(b.x - 12, b.y + 4);
    ctx.lineTo(b.x + 12, b.y - 4);
    ctx.moveTo(b.x - 12, b.y - 4);
    ctx.lineTo(b.x + 12, b.y + 4);
    ctx.stroke();
    // Flame.
    ctx.fillStyle = '#ff9d2e';
    ctx.beginPath();
    ctx.moveTo(b.x, b.y - 26 - flick);
    ctx.quadraticCurveTo(b.x + 10, b.y - 10, b.x + 5, b.y + 2);
    ctx.quadraticCurveTo(b.x, b.y + 6, b.x - 5, b.y + 2);
    ctx.quadraticCurveTo(b.x - 10, b.y - 10, b.x, b.y - 26 - flick);
    ctx.fill();
    ctx.fillStyle = '#ffd76a';
    ctx.beginPath();
    ctx.moveTo(b.x, b.y - 18 - flick * 0.7);
    ctx.quadraticCurveTo(b.x + 6, b.y - 8, b.x + 3, b.y + 2);
    ctx.quadraticCurveTo(b.x, b.y + 4, b.x - 3, b.y + 2);
    ctx.quadraticCurveTo(b.x - 6, b.y - 8, b.x, b.y - 18 - flick * 0.7);
    ctx.fill();
  } else {
    // Spike trap: wooden spikes in a low mound.
    ctx.fillStyle = '#4a3620';
    ctx.beginPath();
    ctx.ellipse(b.x, b.y, 20, 10, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#d8c9a8';
    ctx.lineWidth = 3;
    for (let i = -2; i <= 2; i++) {
      ctx.beginPath();
      ctx.moveTo(b.x + i * 7, b.y + 4);
      ctx.lineTo(b.x + i * 7 + (i % 2) * 2, b.y - 12 - Math.abs(i));
      ctx.stroke();
    }
    if (b.hits === 1) {
      ctx.strokeStyle = 'rgba(216,201,168,0.4)';
      ctx.beginPath();
      ctx.moveTo(b.x - 8, b.y - 6);
      ctx.lineTo(b.x + 8, b.y - 8);
      ctx.stroke();
    }
  }
}

// ---------------------------------------------------------------- creatures

function drawWolf(ctx, state, w) {
  const bob = Math.sin(w.walk) * 2;
  const dir = w.x < state.player.x ? 1 : -1;
  ctx.save();
  ctx.translate(w.x, w.y + bob * 0.3);
  // Body: a low slate shape, tail and head — pale enough to read at night —
  // with glowing eyes, the shade-wolf's tell.
  ctx.fillStyle = '#434b60';
  ctx.beginPath();
  ctx.ellipse(0, 0, 22, 11, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(-20, -4);
  ctx.quadraticCurveTo(-32, -10, -30, 2);
  ctx.quadraticCurveTo(-24, 0, -20, 2);
  ctx.fill();
  ctx.beginPath();
  ctx.arc(dir * 20, -8, 10, 0, Math.PI * 2);
  ctx.fill();
  // Ears.
  ctx.beginPath();
  ctx.moveTo(dir * 14, -14);
  ctx.lineTo(dir * 17, -24);
  ctx.lineTo(dir * 21, -14);
  ctx.closePath();
  ctx.fill();
  // Legs, mid-stride.
  ctx.strokeStyle = '#434b60';
  ctx.lineWidth = 4;
  const stride = Math.sin(w.walk) * 5;
  ctx.beginPath();
  ctx.moveTo(-12, 6);
  ctx.lineTo(-12 + stride, 14);
  ctx.moveTo(12, 6);
  ctx.lineTo(12 - stride, 14);
  ctx.moveTo(-4, 8);
  ctx.lineTo(-4 - stride, 14);
  ctx.moveTo(4, 8);
  ctx.lineTo(4 + stride, 14);
  ctx.stroke();
  // Glowing eyes — the shade-wolf's tell. A halo makes them read through
  // the night dark, so the threat is visible before it arrives.
  const eyeX = dir * 23;
  const eyeY = -10;
  const halo = ctx.createRadialGradient(eyeX, eyeY, 0, eyeX, eyeY, 10);
  halo.addColorStop(0, 'rgba(255,93,77,0.55)');
  halo.addColorStop(1, 'rgba(255,93,77,0)');
  ctx.fillStyle = halo;
  ctx.beginPath();
  ctx.arc(eyeX, eyeY, 10, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#ff5d4d';
  ctx.beginPath();
  ctx.arc(eyeX, eyeY, 3.2, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#ffd76a';
  ctx.beginPath();
  ctx.arc(eyeX, eyeY, 1.4, 0, Math.PI * 2);
  ctx.fill();
  // Wound marks.
  if (w.hp === 1) {
    ctx.strokeStyle = '#c94f43';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(-6, -8);
    ctx.lineTo(2, -2);
    ctx.stroke();
  }
  ctx.restore();
}

function drawPlayer(ctx, state) {
  const p = state.player;
  const bob = Math.sin(p.walk) * 1.5;
  const hurt = p.hurtT > 0;
  ctx.save();
  ctx.translate(p.x, p.y + bob * 0.2);
  if (hurt) ctx.globalAlpha = 0.55 + Math.sin(state.time * 40) * 0.25;
  // Shadow.
  ctx.fillStyle = 'rgba(0,0,0,0.28)';
  ctx.beginPath();
  ctx.ellipse(0, 14, 14, 5, 0, 0, Math.PI * 2);
  ctx.fill();
  // Cloak.
  ctx.fillStyle = '#3d5a3a';
  ctx.beginPath();
  ctx.moveTo(0, -26);
  ctx.quadraticCurveTo(13, -12, 12, 12);
  ctx.lineTo(-12, 12);
  ctx.quadraticCurveTo(-13, -12, 0, -26);
  ctx.fill();
  ctx.fillStyle = '#2c452a';
  ctx.beginPath();
  ctx.moveTo(0, -26);
  ctx.quadraticCurveTo(6, -10, 5, 12);
  ctx.lineTo(-5, 12);
  ctx.quadraticCurveTo(-6, -10, 0, -26);
  ctx.fill();
  // Head and hood.
  ctx.fillStyle = '#e8c39a';
  ctx.beginPath();
  ctx.arc(0, -28, 8, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#3d5a3a';
  ctx.beginPath();
  ctx.arc(0, -30, 9.5, Math.PI * 0.95, Math.PI * 2.05);
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(-9, -30);
  ctx.lineTo(-12, -20);
  ctx.lineTo(-4, -26);
  ctx.closePath();
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(9, -30);
  ctx.lineTo(12, -20);
  ctx.lineTo(4, -26);
  ctx.closePath();
  ctx.fill();
  // Axe in hand, raised while swinging.
  const swing = p.swingT > 0 ? Math.sin((1 - p.swingT / C.AXE_COOLDOWN) * Math.PI) * 1.1 : 0;
  const armA = -0.5 - swing;
  const hx = p.facing * 14;
  const hy = -6;
  ctx.save();
  ctx.translate(hx, hy);
  ctx.rotate(p.facing * armA);
  ctx.strokeStyle = '#6b4a26';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.lineTo(p.facing * 16, -12);
  ctx.stroke();
  ctx.fillStyle = '#b9c4cc';
  ctx.beginPath();
  ctx.moveTo(p.facing * 16, -12);
  ctx.lineTo(p.facing * 26, -20);
  ctx.lineTo(p.facing * 28, -10);
  ctx.lineTo(p.facing * 18, -6);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
  // Lantern in the other hand, warm glow at night.
  ctx.fillStyle = '#2c2c34';
  ctx.fillRect(-p.facing * 16 - 3, -2, 6, 9);
  ctx.fillStyle = '#ffd76a';
  ctx.fillRect(-p.facing * 16 - 2, 0, 4, 5);
  ctx.restore();

  // Gather progress ring, with a faint track so the arc reads at a glance.
  if (p.gatherT > 0 && p.gatherTarget) {
    const done = 1 - p.gatherT / C.GATHER_TIME;
    ctx.strokeStyle = 'rgba(20,30,16,0.5)';
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.arc(p.x, p.y - 36, 15, 0, Math.PI * 2);
    ctx.stroke();
    ctx.strokeStyle = 'rgba(255,233,168,0.95)';
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.arc(p.x, p.y - 36, 15, -Math.PI / 2, -Math.PI / 2 + done * Math.PI * 2);
    ctx.stroke();
  }
}

function drawParticles(ctx, state) {
  for (const pt of state.particles) {
    const a = 1 - pt.t / pt.life;
    ctx.globalAlpha = a;
    ctx.fillStyle = pt.color;
    ctx.beginPath();
    ctx.arc(pt.x, pt.y, pt.size * a + 0.5, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
}

function drawFloats(ctx, state) {
  ctx.font = 'bold 15px Georgia, serif';
  ctx.textAlign = 'center';
  for (const f of state.floats) {
    ctx.globalAlpha = 1 - f.t / 1.4;
    ctx.fillStyle = f.color;
    ctx.fillText(f.text, f.x, f.y);
  }
  ctx.globalAlpha = 1;
  ctx.textAlign = 'left';
}

function drawFireflies(ctx, state, night) {
  if (!night) return;
  const cam = state.camera;
  for (const f of state.fireflies) {
    if (f.x < cam.x - 20 || f.x > cam.x + state.view.w + 20 || f.y < cam.y - 20 || f.y > cam.y + state.view.h + 20) continue;
    const glow = 0.35 + 0.35 * Math.sin(state.time * 2 + f.ph * 3);
    ctx.globalAlpha = Math.max(0, glow);
    ctx.fillStyle = '#ffe98a';
    ctx.beginPath();
    ctx.arc(f.x, f.y, 2, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
}

// ---------------------------------------------------------------- lighting

let lightCanvas = null;

function drawLighting(ctx, state, night, frac) {
  const w = state.view.w;
  const h = state.view.h;
  if (!lightCanvas) lightCanvas = document.createElement('canvas');
  if (lightCanvas.width !== w || lightCanvas.height !== h) {
    lightCanvas.width = w;
    lightCanvas.height = h;
  }
  const lctx = lightCanvas.getContext('2d');
  lctx.clearRect(0, 0, w, h);
  lctx.globalCompositeOperation = 'source-over';

  // Day: a faint warm tint near dawn and dusk; night: real darkness.
  let dark = 0;
  if (night) dark = 0.62;
  else if (frac < 0.12) dark = 0.10 * (1 - frac / 0.12);
  else if (frac > 0.62) dark = 0.10 * ((frac - 0.62) / 0.38);
  if (dark <= 0.01) return;

  lctx.fillStyle = night ? `rgba(5,8,26,${dark})` : `rgba(255,150,60,${dark})`;
  lctx.fillRect(0, 0, w, h);

  if (night) {
    // Punch holes in the dark: the lantern, and every campfire.
    lctx.globalCompositeOperation = 'destination-out';
    const cam = state.camera;
    const holes = [{ x: state.player.x - cam.x, y: state.player.y - cam.y, r: 195 }];
    for (const b of state.builds) {
      if (b.kind === 'campfire') {
        holes.push({ x: b.x - cam.x, y: b.y - cam.y, r: C.CAMPFIRE_LIGHT + 40 });
      }
    }
    for (const hole of holes) {
      const g = lctx.createRadialGradient(hole.x, hole.y, 10, hole.x, hole.y, hole.r);
      g.addColorStop(0, 'rgba(0,0,0,1)');
      g.addColorStop(0.7, 'rgba(0,0,0,0.85)');
      g.addColorStop(1, 'rgba(0,0,0,0)');
      lctx.fillStyle = g;
      lctx.beginPath();
      lctx.arc(hole.x, hole.y, hole.r, 0, Math.PI * 2);
      lctx.fill();
    }
    lctx.globalCompositeOperation = 'source-over';
  }

  ctx.drawImage(lightCanvas, 0, 0);

  // Warm fire glow laid over the dark.
  if (night) {
    const cam = state.camera;
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    for (const b of state.builds) {
      if (b.kind !== 'campfire') continue;
      const x = b.x - cam.x;
      const y = b.y - cam.y;
      const flick = 150 + Math.sin(state.time * 9 + b.flame) * 14;
      const g = ctx.createRadialGradient(x, y, 8, x, y, flick);
      g.addColorStop(0, 'rgba(255,160,60,0.20)');
      g.addColorStop(1, 'rgba(255,160,60,0)');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(x, y, flick, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  // Vignette.
  const vg = ctx.createRadialGradient(w / 2, h / 2, Math.min(w, h) * 0.45, w / 2, h / 2, Math.max(w, h) * 0.75);
  vg.addColorStop(0, 'rgba(0,0,0,0)');
  vg.addColorStop(1, 'rgba(0,0,0,0.28)');
  ctx.fillStyle = vg;
  ctx.fillRect(0, 0, w, h);
}

// ---------------------------------------------------------------- HUD

function bar(ctx, x, y, w, h, frac, fill, label) {
  ctx.fillStyle = 'rgba(10,16,10,0.62)';
  ctx.beginPath();
  ctx.roundRect(x - 2, y - 2, w + 4, h + 4, 5);
  ctx.fill();
  ctx.fillStyle = '#20261e';
  ctx.fillRect(x, y, w, h);
  ctx.fillStyle = fill;
  ctx.fillRect(x, y, w * clamp(frac, 0, 1), h);
  ctx.fillStyle = '#f2ead8';
  ctx.font = 'bold 12px Georgia, serif';
  ctx.textAlign = 'left';
  ctx.fillText(label, x + 6, y + h - 4);
}

function drawHud(ctx, state, night) {
  const w = state.view.w;
  const h = state.view.h;
  if (state.screen === 'title') return;

  // Vital bars, top left.
  bar(ctx, 16, 16, 220, 16, state.health / C.HEALTH_MAX, '#c94f43', `Health ${Math.ceil(state.health)}`);
  bar(ctx, 16, 40, 220, 14, state.hunger / C.HUNGER_MAX, '#d98a2e', `Hunger ${Math.ceil(state.hunger)}`);
  if (state.hunger <= 0) {
    ctx.fillStyle = '#ff7a6e';
    ctx.font = 'bold 13px Georgia, serif';
    ctx.fillText('STARVING — eat something!', 16, 76);
  }

  // Day dial, top centre: a ring with the sun by day and the moon by night.
  const dx = w / 2;
  const dy = 34;
  ctx.fillStyle = 'rgba(10,16,10,0.62)';
  ctx.beginPath();
  ctx.arc(dx, dy, 27, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#c9b98a';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(dx, dy, 24, 0, Math.PI * 2);
  ctx.stroke();
  const frac = dayFraction(state);
  const ang = -Math.PI / 2 + frac * Math.PI * 2;
  const sx = dx + Math.cos(ang) * 17;
  const sy = dy + Math.sin(ang) * 17;
  if (night) {
    ctx.fillStyle = '#e8e4d0';
    ctx.beginPath();
    ctx.arc(sx, sy, 7, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = 'rgba(10,16,10,0.8)';
    ctx.beginPath();
    ctx.arc(sx + 3, sy - 2, 6, 0, Math.PI * 2);
    ctx.fill();
  } else {
    ctx.fillStyle = '#ffd76a';
    ctx.beginPath();
    ctx.arc(sx, sy, 8, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#ffd76a';
    ctx.lineWidth = 1.6;
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2;
      ctx.beginPath();
      ctx.moveTo(sx + Math.cos(a) * 10, sy + Math.sin(a) * 10);
      ctx.lineTo(sx + Math.cos(a) * 13, sy + Math.sin(a) * 13);
      ctx.stroke();
    }
  }
  ctx.fillStyle = '#f2ead8';
  ctx.font = 'bold 15px Georgia, serif';
  ctx.textAlign = 'center';
  ctx.fillText(`Day ${Math.min(state.day, C.DAYS_TO_WIN)} of ${C.DAYS_TO_WIN}`, dx, dy + 46);
  ctx.font = '13px Georgia, serif';
  ctx.fillText(night ? 'Night' : frac < 0.12 ? 'Dawn' : frac > 0.62 ? 'Dusk' : 'Daylight', dx, dy + 62);
  ctx.textAlign = 'left';

  // Score, top right.
  ctx.fillStyle = 'rgba(10,16,10,0.62)';
  ctx.beginPath();
  ctx.roundRect(w - 150, 14, 134, 34, 6);
  ctx.fill();
  ctx.fillStyle = '#ffd76a';
  ctx.font = 'bold 16px Georgia, serif';
  ctx.textAlign = 'right';
  ctx.fillText(`Score ${state.score}`, w - 26, 37);
  ctx.textAlign = 'left';

  // Inventory chips, bottom left — each sized to its label so counts never clip.
  const inv = [
    ['wood', '#8a5a2e', 'Wood'],
    ['stone', '#9a9a92', 'Stone'],
    ['berry', '#d94f5c', 'Berry'],
    ['mushroom', '#c94f43', 'Shroom'],
    ['meat', '#b06a4a', 'Meat'],
  ];
  let ix = 16;
  const iy = h - 46;
  ctx.font = 'bold 13px Georgia, serif';
  for (const [kind, color, label] of inv) {
    const n = state.inventory[kind];
    const text = `${label} ${n}`;
    const chipW = ctx.measureText(text).width + 36;
    ctx.fillStyle = 'rgba(10,16,10,0.62)';
    ctx.beginPath();
    ctx.roundRect(ix, iy, chipW, 30, 6);
    ctx.fill();
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.arc(ix + 13, iy + 15, 7, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#f2ead8';
    ctx.fillText(text, ix + 24, iy + 19);
    ix += chipW + 6;
  }

  // Build and control hints, bottom right.
  const hints = [
    `1 Campfire (${C.CAMPFIRE_COST.wood} wood ${C.CAMPFIRE_COST.stone} stone)`,
    `2 Spike trap (${C.TRAP_COST.wood} wood)`,
    'E gather / attack · F eat · P pause',
  ];
  ctx.font = '13px Georgia, serif';
  ctx.textAlign = 'right';
  let hy = h - 52;
  for (const line of hints) {
    ctx.fillStyle = 'rgba(10,16,10,0.55)';
    const tw = ctx.measureText(line).width;
    ctx.fillRect(w - 22 - tw - 8, hy - 13, tw + 16, 18);
    ctx.fillStyle = state.buildMode ? '#ffd76a' : '#e8e0cc';
    ctx.fillText(line, w - 22, hy);
    hy += 18;
  }
  ctx.textAlign = 'left';
  if (state.buildMode) {
    ctx.fillStyle = '#ffd76a';
    ctx.font = 'bold 14px Georgia, serif';
    ctx.fillText(
      state.buildMode === 'campfire' ? 'Placing campfire — click open ground, or E to build here' : 'Placing spike trap — click open ground, or E to build here',
      16,
      h - 60,
    );
  }

  // Centre message.
  if (state.messageT > 0 && state.message) {
    ctx.font = 'bold 16px Georgia, serif';
    ctx.textAlign = 'center';
    const tw = ctx.measureText(state.message).width;
    ctx.fillStyle = 'rgba(10,16,10,0.66)';
    ctx.fillRect(w / 2 - tw / 2 - 12, 96, tw + 24, 26);
    ctx.fillStyle = '#ffe9a8';
    ctx.fillText(state.message, w / 2, 114);
    ctx.textAlign = 'left';
  }

  // Toasts under the dial.
  ctx.font = '13px Georgia, serif';
  ctx.textAlign = 'center';
  let ty = 150;
  for (const t of state.toasts) {
    ctx.globalAlpha = clamp(1.2 - t.t / 3.5, 0, 1);
    ctx.fillStyle = '#e8e0cc';
    ctx.fillText(t.text, w / 2, ty);
    ty += 18;
  }
  ctx.globalAlpha = 1;
  ctx.textAlign = 'left';

  // Hurt flash.
  if (state.player.hurtT > 0) {
    ctx.fillStyle = `rgba(180,30,20,${state.player.hurtT * 0.5})`;
    ctx.fillRect(0, 0, w, h);
  }
}

// ---------------------------------------------------------------- screens

function panel(ctx, state, lines, title, accent) {
  const w = state.view.w;
  const h = state.view.h;
  ctx.fillStyle = 'rgba(6,10,8,0.72)';
  ctx.fillRect(0, 0, w, h);
  ctx.fillStyle = 'rgba(16,24,16,0.92)';
  ctx.strokeStyle = accent;
  ctx.lineWidth = 2;
  const pw = 560;
  const ph = 110 + lines.length * 30;
  ctx.beginPath();
  ctx.roundRect(w / 2 - pw / 2, h / 2 - ph / 2, pw, ph, 10);
  ctx.fill();
  ctx.stroke();
  ctx.textAlign = 'center';
  ctx.fillStyle = accent;
  ctx.font = 'bold 34px Georgia, serif';
  ctx.fillText(title, w / 2, h / 2 - ph / 2 + 52);
  ctx.fillStyle = '#e8e0cc';
  ctx.font = '17px Georgia, serif';
  let y = h / 2 - ph / 2 + 92;
  for (const line of lines) {
    ctx.fillText(line, w / 2, y);
    y += 30;
  }
  ctx.textAlign = 'left';
}

function drawTitle(ctx, state) {
  const w = state.view.w;
  const h = state.view.h;
  ctx.fillStyle = 'rgba(6,12,8,0.55)';
  ctx.fillRect(0, 0, w, h);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffd76a';
  ctx.font = 'bold 72px Georgia, serif';
  ctx.fillText('WILDHOLLOW', w / 2, h / 2 - 90);
  ctx.fillStyle = '#e8e0cc';
  ctx.font = 'italic 22px Georgia, serif';
  ctx.fillText('You wake in a forest hollow with an axe and a lantern.', w / 2, h / 2 - 52);
  ctx.fillText('Survive five days. Mind the dark — the shade-wolves hunt at night.', w / 2, h / 2 - 22);
  ctx.font = '17px Georgia, serif';
  const lines = [
    'WASD / arrows — move      E — gather, attack, build      F — eat      P — pause',
    'Gather wood and stone by day. Build a campfire — its light keeps the wolves away.',
    'Set spike traps. Eat berries, mushrooms, or wolf meat. Do not let hunger reach zero.',
  ];
  let y = h / 2 + 34;
  for (const line of lines) {
    ctx.fillText(line, w / 2, y);
    y += 28;
  }
  const pulse = 0.65 + 0.35 * Math.sin(state.time * 3);
  ctx.globalAlpha = pulse;
  ctx.fillStyle = '#ffd76a';
  ctx.font = 'bold 24px Georgia, serif';
  ctx.fillText('Press SPACE to begin', w / 2, h / 2 + 150);
  ctx.globalAlpha = 1;
  ctx.textAlign = 'left';
}

function drawPaused(ctx, state) {
  const w = state.view.w;
  const h = state.view.h;
  ctx.fillStyle = 'rgba(6,10,8,0.6)';
  ctx.fillRect(0, 0, w, h);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#e8e0cc';
  ctx.font = 'bold 40px Georgia, serif';
  ctx.fillText('Paused', w / 2, h / 2 - 10);
  ctx.font = '18px Georgia, serif';
  ctx.fillText('Press P to carry on', w / 2, h / 2 + 28);
  ctx.textAlign = 'left';
}

function drawEndScreen(ctx, state, won) {
  const stats = won ? state.winStats : state.overStats;
  if (!stats) return;
  const lines = [
    `Score: ${stats.score}`,
    `Days survived: ${stats.days} of ${C.DAYS_TO_WIN}`,
    `Resources gathered: ${stats.gathered}`,
    `Wolves slain: ${stats.wolvesSlain}`,
    `Things built: ${stats.built}`,
    '',
    'Press SPACE to play again',
  ];
  if (won) {
    panel(ctx, state, lines, 'You survived the hollow!', '#ffd76a');
  } else {
    panel(ctx, state, lines, 'The hollow claims you…', '#c94f43');
  }
}
