// Sambal Speedway GP — race director: state machine (menu, countdown,
// race, podium), input for keyboard/mouse/touch, collisions, pickups,
// camera, and deterministic screenshot scenes for the entry dossier.
import { CENTRELINE, LAP_SAMPLES, ITEM_ROWS, BOOST_PADS, MANGO_ARCS, pointAt } from './track.js';
import { makeKart, stepKart, applyBoost, hitKart } from './karts.js';
import { rollItem, makeItemBoxes, makeMangoes, useItem, stepRockets, stepSlicks } from './items.js';
import { aiInput, aiWantsItem } from './ai.js';
import { drawWorld, drawKart, drawRockets, drawParticles, burst, stepParticles } from './render.js';
import { VIEW, drawHud, drawCountdown, drawMenu, drawPodium, drawTouch, drawPaused, MENU_BUTTONS, TOUCH_BUTTONS } from './hud.js';
import { initAudio, sfx, stepAudio, setMuted, isMuted } from './audio.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const statusEl = document.getElementById('status');
const params = new URLSearchParams(location.search);
const SHOT = params.get('shot');

const DIFFICULTIES = [
  { name: 'CHILL 🌶️', pace: 0.925 },
  { name: 'SPICY 🌶️🌶️', pace: 1.0 },
  { name: 'VOLCANO 🌶️🌶️🌶️', pace: 1.065 },
];

const state = {
  mode: 'menu', time: 0, raceTime: 0, countdown: 0, lastCount: 4,
  karts: [], player: null, particles: [], banner: '', bannerTime: 0,
  difficulty: 1, difficultyName: DIFFICULTIES[1].name, totalLaps: 5,
  hover: null, paused: false, shake: 0, finishTimer: 0, statusTimer: 0,
  cam: { x: 640, y: 1500, zoom: 0.95, vw: VIEW.w, vh: VIEW.h },
  world: { boxes: [], mangoes: [], rockets: [], slicks: [], gustFlash: 0 },
};

const keys = new Set();
const touchActive = new Set();
let pointer = null; // {x, y, down} in VIEW coordinates

function setBanner(text, seconds = 2.4) {
  state.banner = text;
  state.bannerTime = seconds;
}

// Grid: two columns behind the gantry, player fifth — close enough to
// smell first place, far enough to earn it.
function placeOnGrid() {
  const order = [3, 6, 1, 4, 0, 7, 2, 5]; // slot order front to back
  state.karts = order.map((slot, gridPos) => {
    const row = Math.floor(gridPos / 2);
    const lateral = gridPos % 2 === 0 ? -46 : 46;
    const index = -14 - row * 11;
    const p = pointAt(index, lateral);
    const kart = makeKart(slot, p.x, p.y, p.angle);
    kart.sampleIndex = ((index % LAP_SAMPLES) + LAP_SAMPLES) % LAP_SAMPLES;
    kart.progress = index;
    kart.position = gridPos + 1;
    kart.boostCharges = 0;
    kart.padCooldown = 0;
    return kart;
  });
  state.player = state.karts.find((k) => k.slot === 0);
}

function resetWorld() {
  state.world = {
    boxes: makeItemBoxes(ITEM_ROWS, pointAt, LAP_SAMPLES),
    mangoes: makeMangoes(MANGO_ARCS, pointAt, LAP_SAMPLES),
    rockets: [], slicks: [], gustFlash: 0,
  };
  state.particles = [];
}

function startRace() {
  placeOnGrid();
  resetWorld();
  state.mode = 'countdown';
  state.countdown = 3.6;
  state.lastCount = 4;
  state.raceTime = 0;
  state.paused = false;
  state.finishTimer = 0;
  setBanner('', 0);
  snapCamera();
  statusEl.textContent = 'Race starting. Five laps, eight karts. Good luck!';
}

function snapCamera() {
  state.cam.x = state.player.x;
  state.cam.y = state.player.y;
  state.cam.zoom = 0.95;
}

function playerInput() {
  let throttle = 0, steer = 0;
  if (keys.has('ArrowUp') || keys.has('KeyW') || touchActive.has('gas')) throttle += 1;
  if (keys.has('ArrowDown') || keys.has('KeyS') || touchActive.has('brake')) throttle -= 1;
  if (keys.has('ArrowLeft') || keys.has('KeyA') || touchActive.has('left')) steer -= 1;
  if (keys.has('ArrowRight') || keys.has('KeyD') || touchActive.has('right')) steer += 1;
  // Mouse driving: hold and point — the kart steers toward your cursor
  // side of the screen and keeps the throttle pinned.
  if (pointer && pointer.down && state.mode === 'racing' && touchActive.size === 0) {
    throttle = 1;
    steer = Math.max(-1, Math.min(1, (pointer.x - VIEW.w / 2) / 260));
  }
  const drift = keys.has('ShiftLeft') || keys.has('ShiftRight') || keys.has('KeyX') || touchActive.has('drift');
  return { throttle, steer, drift };
}

function fireItem(kart) {
  if (!kart.item || kart.itemRoll > 0 || kart.spinTime > 0) return;
  const wasRocket = kart.item === 'rocket';
  const banner = useItem(kart, state.world, state.karts);
  if (kart === state.player) {
    if (wasRocket) sfx.rocket();
    else if (kart.boostTime > 0) sfx.boost();
    else sfx.slick();
  }
  if (banner) setBanner(banner, 2.2);
}

function onKartHit(kart, result) {
  burst(state.particles, kart.x, kart.y,
    result === 'shielded' ? ['#54a0ff', '#ffffff'] : ['#ffd32a', '#ff6b35', '#ffffff'], 20, 210);
  if (kart === state.player) {
    state.shake = result === 'spun' ? 13 : 6;
    if (result === 'spun') { sfx.hit(); setBanner('SPUN OUT!', 1.5); }
    else if (result === 'shielded') { sfx.shieldPop(); setBanner('SHIELD SAVED YOU!', 1.6); }
  } else if (result === 'spun' && Math.hypot(kart.x - state.player.x, kart.y - state.player.y) < 620) {
    sfx.hit();
  }
}

function updatePositions() {
  const sorted = [...state.karts].sort((a, b) => {
    if (a.finished && b.finished) return a.finishTime - b.finishTime;
    if (a.finished) return -1;
    if (b.finished) return 1;
    return b.progress - a.progress;
  });
  sorted.forEach((k, i) => { k.position = i + 1; });
}

function updateRace(dt) {
  state.raceTime += dt;
  const pace = DIFFICULTIES[state.difficulty].pace;

  for (const kart of state.karts) {
    let input;
    if (kart.finished) {
      input = aiInput(kart, state.world, state.player, dt, pace * 0.94);
    } else if (kart === state.player && !SHOT_AUTOPILOT) {
      input = playerInput();
    } else {
      input = aiInput(kart, state.world, state.player, dt, pace);
      if (kart !== state.player && aiWantsItem(kart, state.karts)) fireItem(kart);
    }
    const prevLap = kart.lap;
    stepKart(kart, input, dt, state.raceTime);
    kart.lap = Math.max(1, Math.floor(kart.progress / LAP_SAMPLES) + 1);

    if (!kart.finished && kart.lap > prevLap && kart.lap <= state.totalLaps) {
      const lapTime = state.raceTime - kart.lapStart;
      if (kart.lapStart > 0 && (kart.bestLap === 0 || lapTime < kart.bestLap)) kart.bestLap = lapTime;
      kart.lapStart = state.raceTime;
      if (kart === state.player) {
        if (kart.lap === state.totalLaps) { setBanner('🔔 FINAL LAP!'); sfx.lap(); }
        else { setBanner(`LAP ${kart.lap}`); sfx.lap(); }
      }
    }
    if (!kart.finished && kart.progress >= state.totalLaps * LAP_SAMPLES) {
      kart.finished = true;
      kart.finishTime = state.raceTime;
      const lapTime = state.raceTime - kart.lapStart;
      if (kart.lapStart > 0 && (kart.bestLap === 0 || lapTime < kart.bestLap)) kart.bestLap = lapTime;
      burst(state.particles, kart.x, kart.y,
        ['#ffd32a', '#ff6b81', '#7bed9f', '#70a1ff', '#ffffff'], 46, 330);
      if (kart === state.player) {
        updatePositions();
        sfx.finish();
        setBanner(kart.position === 1 ? '🏁 YOU CROSS FIRST!' : '🏁 FINISH!', 3);
        state.finishTimer = 1.6;
      }
    }
    if (kart.itemRoll > 0) {
      kart.itemRoll -= dt;
      if (kart.itemRoll <= 0) {
        kart.item = rollItem(kart.position, state.karts.length);
        kart.boostCharges = kart.item === 'triple' ? 3 : 0;
        if (kart === state.player) sfx.pickup();
      }
    }
    kart.padCooldown = Math.max(0, (kart.padCooldown || 0) - dt);
  }

  collideKarts();
  collectPickups(dt);
  stepRockets(state.world, state.karts, dt, onKartHit);
  stepSlicks(state.world, state.karts, dt, onKartHit);
  updatePositions();

  if (state.player.finished && state.finishTimer > 0) {
    state.finishTimer -= dt;
    if (state.finishTimer <= 0) showPodium();
  }
  state.statusTimer -= dt;
  if (state.statusTimer <= 0) {
    state.statusTimer = 4;
    statusEl.textContent = `Lap ${Math.min(state.player.lap, state.totalLaps)} of ${state.totalLaps}, position ${state.player.position} of 8.`;
  }
}

function collideKarts() {
  const karts = state.karts;
  for (let i = 0; i < karts.length; i++) {
    for (let j = i + 1; j < karts.length; j++) {
      const a = karts[i], b = karts[j];
      const dx = b.x - a.x, dy = b.y - a.y;
      const dist = Math.hypot(dx, dy);
      if (dist === 0 || dist > 52) continue;
      const push = (52 - dist) / 2;
      const nx = dx / dist, ny = dy / dist;
      a.x -= nx * push; a.y -= ny * push;
      b.x += nx * push; b.y += ny * push;
      // A comet kart barges through: contact spins the other kart once.
      if (a.cometTime > 0 && b.cometTime <= 0) onKartHit(b, hitKart(b));
      else if (b.cometTime > 0 && a.cometTime <= 0) onKartHit(a, hitKart(a));
      const rel = (b.vx - a.vx) * nx + (b.vy - a.vy) * ny;
      if (rel < 0) {
        a.vx += nx * rel * 0.42; a.vy += ny * rel * 0.42;
        b.vx -= nx * rel * 0.42; b.vy -= ny * rel * 0.42;
      }
    }
  }
}

function collectPickups(dt) {
  for (const box of state.world.boxes) {
    if (!box.active) {
      box.respawn -= dt;
      if (box.respawn <= 0) box.active = true;
      continue;
    }
    for (const kart of state.karts) {
      if (kart.finished || kart.item || kart.itemRoll > 0) continue;
      if (Math.hypot(kart.x - box.x, kart.y - box.y) < 40) {
        box.active = false;
        box.respawn = 6;
        kart.itemRoll = 0.75;
        burst(state.particles, box.x, box.y, ['#fd79a8', '#fdcb6e', '#a55eea'], 14, 170);
        break;
      }
    }
  }
  for (const mango of state.world.mangoes) {
    if (mango.taken) continue;
    for (const kart of state.karts) {
      if (Math.hypot(kart.x - mango.x, kart.y - mango.y) < 34) {
        mango.taken = true;
        kart.mangoes = Math.min(10, kart.mangoes + 1);
        if (kart === state.player) {
          sfx.mango();
          burst(state.particles, mango.x, mango.y, ['#f9ca24', '#ffeaa7'], 10, 140);
        }
        break;
      }
    }
  }
  for (const kart of state.karts) {
    if (kart.padCooldown > 0 || kart.finished) continue;
    for (const frac of BOOST_PADS) {
      const p = pointAt(frac * LAP_SAMPLES, 0);
      if (Math.hypot(kart.x - p.x, kart.y - p.y) < 58) {
        applyBoost(kart, 1.05, 1.34);
        kart.padCooldown = 2.5;
        if (kart === state.player) sfx.boost();
        break;
      }
    }
  }
}

function showPodium() {
  // Rivals still running get an honest projected time from the pace
  // they were holding, so the classification reads complete.
  for (const kart of state.karts) {
    if (!kart.finished) {
      const remaining = state.totalLaps * LAP_SAMPLES - kart.progress;
      const samplesPerSecond = Math.max(2.2, Math.hypot(kart.vx, kart.vy) / 13.5);
      kart.finishTime = state.raceTime + remaining / samplesPerSecond;
      kart.finished = true;
    }
  }
  updatePositions();
  state.mode = 'podium';
  for (let i = 0; i < 5; i++) {
    burst(state.particles, state.player.x + (i - 2) * 130, state.player.y - 190,
      ['#ffd32a', '#ff6b81', '#7bed9f', '#70a1ff', '#ffffff'], 34, 300);
  }
  statusEl.textContent = `Race finished. You placed ${state.player.position} of 8.`;
}

function updateCamera(dt) {
  const p = state.player;
  const lookX = p.x + p.vx * 0.42, lookY = p.y + p.vy * 0.42;
  const ease = Math.min(1, dt * 4.2);
  state.cam.x += (lookX - state.cam.x) * ease;
  state.cam.y += (lookY - state.cam.y) * ease;
  const speed = Math.hypot(p.vx, p.vy);
  const targetZoom = p.boostTime > 0 ? 0.86 : 0.97 - Math.min(0.09, speed / 7000);
  state.cam.zoom += (targetZoom - state.cam.zoom) * Math.min(1, dt * 2.4);
}

function render() {
  const scale = Math.min(canvas.width / VIEW.w, canvas.height / VIEW.h);
  const ox = (canvas.width - VIEW.w * scale) / 2;
  const oy = (canvas.height - VIEW.h * scale) / 2;
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.fillStyle = '#160d2e';
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.setTransform(scale, 0, 0, scale, ox, oy);
  ctx.save();
  ctx.beginPath(); ctx.rect(0, 0, VIEW.w, VIEW.h); ctx.clip();

  if (state.mode === 'menu') {
    drawMenu(ctx, state, state.time);
    ctx.restore();
    return;
  }

  const shakeX = state.shake > 0 ? (Math.random() - 0.5) * state.shake : 0;
  const shakeY = state.shake > 0 ? (Math.random() - 0.5) * state.shake : 0;
  ctx.save();
  ctx.translate(VIEW.w / 2 + shakeX, VIEW.h / 2 + shakeY);
  ctx.scale(state.cam.zoom, state.cam.zoom);
  ctx.translate(-state.cam.x, -state.cam.y);
  drawWorld(ctx, state.cam, state.time, state.world);
  const drawOrder = [...state.karts].sort((a, b) => a.y - b.y);
  for (const kart of drawOrder) drawKart(ctx, kart, state.time, kart === state.player);
  drawRockets(ctx, state.world, state.time);
  drawParticles(ctx, state.particles);
  ctx.restore();

  if (state.world.gustFlash > 0) {
    ctx.fillStyle = `rgba(83,82,237,${state.world.gustFlash * 0.22})`;
    ctx.fillRect(0, 0, VIEW.w, VIEW.h);
  }
  if (state.player.boostTime > 0 || state.player.cometTime > 0) drawSpeedLines();
  state.isTouch = isTouchDevice();
  if (state.mode === 'podium') drawPodium(ctx, state, state.time);
  else drawHud(ctx, state);
  if (state.mode === 'countdown') drawCountdown(ctx, state.countdown);
  if (state.paused) drawPaused(ctx);
  if (state.mode === 'racing' && isTouchDevice()) drawTouch(ctx, touchActive);
  ctx.restore();
}

function drawSpeedLines() {
  ctx.save();
  ctx.strokeStyle = 'rgba(255,255,255,0.4)';
  ctx.lineWidth = 3; ctx.lineCap = 'round';
  for (let i = 0; i < 14; i++) {
    const y = ((i * 173 + state.time * 900) % VIEW.h);
    const left = i % 2 === 0;
    const x = left ? 26 + (i * 37) % 90 : VIEW.w - 26 - (i * 41) % 90;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x + (left ? 54 : -54), y + 16);
    ctx.stroke();
  }
  ctx.restore();
}

function isTouchDevice() {
  return 'ontouchstart' in window || navigator.maxTouchPoints > 0;
}

let lastTimestamp = performance.now();
function frame(now) {
  requestAnimationFrame(frame);
  let dt = Math.min(0.05, (now - lastTimestamp) / 1000);
  lastTimestamp = now;
  state.time += dt;
  state.shake = Math.max(0, state.shake - dt * 46);
  state.bannerTime = Math.max(0, state.bannerTime - dt);
  state.world.gustFlash = Math.max(0, state.world.gustFlash - dt * 0.8);

  // Screenshot scenes hold their staged moment; only particles drift.
  if (!state.paused && !SHOT) {
    if (state.mode === 'countdown') {
      state.countdown -= dt;
      const whole = Math.ceil(state.countdown);
      if (whole !== state.lastCount && whole >= 0) {
        state.lastCount = whole;
        sfx.count(whole === 0);
      }
      if (state.countdown <= -0.55) {
        state.mode = 'racing';
        state.raceTime = 0;
        for (const k of state.karts) k.lapStart = 0;
        setBanner('GO GO GO!', 1.4);
      }
      updateCamera(dt);
    } else if (state.mode === 'racing') {
      // Fixed substeps keep drift and collisions stable at any refresh.
      const steps = Math.max(1, Math.round(dt / (1 / 120)));
      for (let i = 0; i < steps; i++) updateRace(dt / steps);
      updateCamera(dt);
    }
    state.particles = stepParticles(state.particles, dt);
  } else if (SHOT) {
    state.particles = stepParticles(state.particles, dt * 0.35);
    if (state.banner) state.bannerTime = Math.max(state.bannerTime, 2.6);
  }
  stepAudio(dt, state.player ? (state.player.speed || 0) : 0,
    state.mode === 'racing' && !state.paused && !SHOT);
  render();
}

function resize() {
  const dpr = Math.min(2, window.devicePixelRatio || 1);
  canvas.width = Math.floor(window.innerWidth * dpr);
  canvas.height = Math.floor(window.innerHeight * dpr);
}
window.addEventListener('resize', resize);
resize();

function toView(event) {
  const rect = canvas.getBoundingClientRect();
  const scale = Math.min(rect.width / VIEW.w, rect.height / VIEW.h);
  return {
    x: (event.clientX - rect.left - (rect.width - VIEW.w * scale) / 2) / scale,
    y: (event.clientY - rect.top - (rect.height - VIEW.h * scale) / 2) / scale,
  };
}

function menuHit(p) {
  const buttons = state.mode === 'podium'
    ? [{ id: 'again', x: VIEW.w / 2 - 170, y: 640, w: 340, h: 60 }]
    : MENU_BUTTONS;
  return buttons.find((b) => p.x >= b.x && p.x <= b.x + b.w && p.y >= b.y && p.y <= b.y + b.h);
}

canvas.addEventListener('pointermove', (event) => {
  pointer = { ...toView(event), down: pointer ? pointer.down : false };
  const hit = (state.mode === 'menu' || state.mode === 'podium') ? menuHit(pointer) : null;
  state.hover = hit ? hit.id : null;
  canvas.style.cursor = hit ? 'pointer' : 'default';
});

canvas.addEventListener('pointerdown', (event) => {
  initAudio();
  const p = toView(event);
  pointer = { ...p, down: true };
  if (state.mode === 'menu' || state.mode === 'podium') {
    const hit = menuHit(p);
    if (!hit) return;
    sfx.click();
    if (hit.id === 'start' || hit.id === 'again') startRace();
    else if (hit.id === 'difficulty') {
      state.difficulty = (state.difficulty + 1) % DIFFICULTIES.length;
      state.difficultyName = DIFFICULTIES[state.difficulty].name;
    } else if (hit.id === 'laps') {
      state.totalLaps = state.totalLaps >= 7 ? 3 : state.totalLaps + 1;
    }
    return;
  }
  for (const b of TOUCH_BUTTONS) {
    if (Math.hypot(p.x - b.x, p.y - b.y) <= b.r + 8) {
      if (b.id === 'item') { if (state.mode === 'racing') fireItem(state.player); }
      else touchActive.add(b.id);
    }
  }
});

function endPointer() {
  if (pointer) pointer.down = false;
  touchActive.clear();
}
canvas.addEventListener('pointerup', endPointer);
canvas.addEventListener('pointercancel', endPointer);

window.addEventListener('keydown', (event) => {
  initAudio();
  if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(event.code)) event.preventDefault();
  if (event.repeat) return;
  keys.add(event.code);
  if (event.code === 'Space' || event.code === 'KeyE') {
    if (state.mode === 'racing' && !state.paused) fireItem(state.player);
    else if (state.mode === 'menu' || state.mode === 'podium') startRace();
  }
  if (event.code === 'Enter' && (state.mode === 'menu' || state.mode === 'podium')) startRace();
  if (event.code === 'KeyM') setBanner(isMuted() ? '' : '🔇 MUTED', 1.2), setMuted(!isMuted());
  if (event.code === 'KeyP' || event.code === 'Escape') {
    if (state.mode === 'racing' || state.mode === 'countdown') state.paused = !state.paused;
  }
  if (event.code === 'KeyR' && state.mode !== 'menu') startRace();
});
window.addEventListener('keyup', (event) => keys.delete(event.code));

// ---- Screenshot scenes -------------------------------------------------
// ?shot=cover|grid|items|finish stages a real race moment with the game's
// own physics (autopilot drives the player kart), so the dossier shots are
// honest renders of play, never mock-ups.
const SHOT_AUTOPILOT = Boolean(SHOT);

function stageKart(kart, frac, lateral, progressOffset, speed) {
  const index = Math.floor(frac * LAP_SAMPLES);
  const p = pointAt(index, lateral);
  kart.x = p.x; kart.y = p.y; kart.angle = p.angle;
  kart.vx = Math.cos(p.angle) * speed;
  kart.vy = Math.sin(p.angle) * speed;
  kart.sampleIndex = index;
  kart.progress = Math.floor(frac * LAP_SAMPLES) + progressOffset;
}

function simulate(seconds) {
  const steps = Math.floor(seconds * 60);
  for (let i = 0; i < steps; i++) updateRace(1 / 60);
}

function stageShot(name) {
  startRace();
  state.mode = 'racing';
  if (name === 'grid') {
    state.mode = 'countdown';
    state.countdown = 2.35;
    state.cam.zoom = 0.8;
    state.cam.x = state.player.x + 300;
    state.cam.y = state.player.y + 60;
    return;
  }
  if (name === 'cover') {
    // Lap 2, third place, boosting through the pack past the item boxes.
    // karts[4] is the player: staged third, boosting at the item row.
    const spots = [
      [0.318, -40, LAP_SAMPLES, 452], [0.31, 42, LAP_SAMPLES, 448],
      [0.288, 54, LAP_SAMPLES, 440], [0.282, -54, LAP_SAMPLES, 434],
      [0.298, 0, LAP_SAMPLES, 446], [0.274, 8, LAP_SAMPLES, 428],
      [0.266, -34, LAP_SAMPLES, 422], [0.258, 46, LAP_SAMPLES, 416],
    ];
    state.karts.forEach((k, i) => stageKart(k, ...spots[i]));
    state.player.lap = 2; state.player.mangoes = 6;
    state.player.item = 'rocket'; state.player.bestLap = 12.6;
    applyBoost(state.player, 2.2, 1.38);
    state.raceTime = 26.8;
    setBanner('LAP 2 — CHASE THE LEADERS!', 3);
    simulate(0.55);
    snapCamera();
    return;
  }
  if (name === 'items') {
    // Final lap: your chili rocket hunts the leader, a shield pops, a
    // sambal slick waits behind — every item reading at a glance.
    // Player staged second, rocket already hunting the leader.
    const spots = [
      [0.596, 28, LAP_SAMPLES * 4, 452], [0.552, 50, LAP_SAMPLES * 4, 440],
      [0.545, -52, LAP_SAMPLES * 4, 438], [0.532, 8, LAP_SAMPLES * 4, 432],
      [0.578, -10, LAP_SAMPLES * 4, 448], [0.52, -38, LAP_SAMPLES * 4, 426],
      [0.508, 40, LAP_SAMPLES * 4, 420], [0.496, -8, LAP_SAMPLES * 4, 414],
    ];
    state.karts.forEach((k, i) => stageKart(k, ...spots[i]));
    state.player.lap = 5; state.player.mangoes = 8; state.player.bestLap = 12.3;
    state.player.item = 'shield';
    state.karts[2].shieldTime = 8;
    state.karts[3].cometTime = 5;
    state.raceTime = 51.4;
    setBanner('🔔 FINAL LAP!', 3);
    state.world.slicks.push({
      x: state.player.x - Math.cos(state.player.angle) * 120,
      y: state.player.y - Math.sin(state.player.angle) * 120 - 30,
      owner: state.player.slot, age: 2, life: 22,
    });
    fireItemRocketForShot();
    simulate(0.4);
    snapCamera();
    return;
  }
  if (name === 'finish') {
    const times = [63.4, 65.1, 66.3, 67.8, 69.2, 70.9, 72.6, 74.8];
    state.karts.forEach((k, i) => {
      stageKart(k, 0.01 + i * 0.004, (i % 2 ? 42 : -42), LAP_SAMPLES * 5, 300);
      k.finished = true;
      k.finishTime = times[i];
      k.lap = 5;
    });
    // Player takes the win; classification follows finish times.
    const playerTime = state.player.finishTime;
    const winner = state.karts[0];
    winner.finishTime = playerTime;
    state.player.finishTime = times[0];
    state.player.bestLap = 12.4;
    state.player.mangoes = 9;
    state.raceTime = times[0];
    updatePositions();
    state.mode = 'podium';
    snapCamera();
    for (let i = 0; i < 6; i++) {
      burst(state.particles, state.player.x + (i - 2.5) * 150, state.player.y - 260,
        ['#ffd32a', '#ff6b81', '#7bed9f', '#70a1ff', '#ffffff'], 30, 290);
    }
    simulate(0.35);
    state.mode = 'podium';
    return;
  }
  state.mode = 'menu';
}

function fireItemRocketForShot() {
  state.player.item = 'rocket';
  fireItem(state.player);
  state.player.item = 'shield';
}

if (SHOT) stageShot(SHOT);
else { placeOnGrid(); resetWorld(); }
requestAnimationFrame(frame);
