// HUD, menus and podium: lap counter, position, item slot, minimap,
// banners and touch controls — all readable at a glance, mid-corner.
import { CENTRELINE, LAP_SAMPLES, WORLD } from './track.js';
import { ITEMS } from './items.js';
import { roundRect } from './render.js';

export const VIEW = { w: 1280, h: 720 };

export function formatTime(seconds) {
  if (!seconds || seconds <= 0) return '--:--.-';
  const m = Math.floor(seconds / 60);
  const s = seconds - m * 60;
  return `${m}:${s.toFixed(1).padStart(4, '0')}`;
}

function panel(ctx, x, y, w, h, fill = 'rgba(16,14,34,0.78)') {
  ctx.fillStyle = fill;
  roundRect(ctx, x, y, w, h, 16); ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.22)'; ctx.lineWidth = 2;
  roundRect(ctx, x, y, w, h, 16); ctx.stroke();
}

function text(ctx, str, x, y, size, color = '#fff', weight = 800, align = 'left') {
  ctx.fillStyle = color;
  ctx.font = `${weight} ${size}px system-ui, sans-serif`;
  ctx.textAlign = align; ctx.textBaseline = 'middle';
  ctx.fillText(str, x, y);
}

export function drawHud(ctx, state) {
  const { player, karts, raceTime, totalLaps, banner, bannerTime } = state;
  // Position + lap, top-left: the two numbers that matter most.
  panel(ctx, 22, 20, 252, 104);
  text(ctx, `${player.position}`, 48, 66, 58, '#ffd32a', 900);
  text(ctx, ordinal(player.position), 92, 46, 24, '#ffd32a', 900);
  text(ctx, `of ${karts.length}`, 92, 82, 19, 'rgba(255,255,255,0.75)', 700);
  text(ctx, `LAP ${Math.min(player.lap, totalLaps)}/${totalLaps}`, 168, 52, 27, '#ffffff', 900);
  text(ctx, formatTime(raceTime), 168, 88, 21, 'rgba(255,255,255,0.85)', 700);

  // Item slot, top-centre.
  const slotX = VIEW.w / 2 - 52;
  panel(ctx, slotX, 18, 104, 104, 'rgba(16,14,34,0.82)');
  if (player.itemRoll > 0) {
    const ids = Object.keys(ITEMS);
    const id = ids[Math.floor(performance.now() / 90) % ids.length];
    text(ctx, ITEMS[id].icon, VIEW.w / 2, 62, 44, '#fff', 400, 'center');
    text(ctx, 'ROLLING…', VIEW.w / 2, 104, 13, '#ffd32a', 800, 'center');
  } else if (player.item) {
    const item = ITEMS[player.item];
    ctx.fillStyle = item.color;
    roundRect(ctx, slotX + 8, 26, 88, 66, 12); ctx.fill();
    text(ctx, item.icon, VIEW.w / 2, 60, 40, '#fff', 400, 'center');
    const label = player.item === 'triple' && player.boostCharges > 1
      ? `BOOST ×${player.boostCharges}` : item.label;
    text(ctx, label, VIEW.w / 2, 106, 13.5, '#ffffff', 900, 'center');
    text(ctx, 'SPACE', VIEW.w / 2, 136, 12, 'rgba(255,255,255,0.65)', 700, 'center');
  } else {
    text(ctx, '?', VIEW.w / 2, 62, 46, 'rgba(255,255,255,0.35)', 900, 'center');
    text(ctx, 'GRAB A ? BOX', VIEW.w / 2, 104, 12.5, 'rgba(255,255,255,0.55)', 800, 'center');
  }

  // Mangoes + best lap, top-right.
  panel(ctx, VIEW.w - 238, 20, 216, 76);
  text(ctx, `🥭 ${player.mangoes}`, VIEW.w - 214, 46, 25, '#f9ca24', 900);
  text(ctx, `BEST ${formatTime(player.bestLap)}`, VIEW.w - 214, 76, 17, 'rgba(255,255,255,0.8)', 700);

  drawMinimap(ctx, karts, player);
  if (!state.isTouch) drawStandings(ctx, karts, player);
  drawSpeed(ctx, player);

  if (player.wrongWay) {
    text(ctx, '⚠ WRONG WAY!', VIEW.w / 2, 196, 40, '#ff4757', 900, 'center');
  }
  if (banner && bannerTime > 0) {
    const scale = bannerTime > 2.2 ? 1 + (bannerTime - 2.2) * 0.9 : 1;
    ctx.save();
    ctx.translate(VIEW.w / 2, 238); ctx.scale(scale, scale);
    ctx.globalAlpha = Math.min(1, bannerTime * 2.4);
    text(ctx, banner, 0, 0, 46, '#ffd32a', 900, 'center');
    ctx.restore();
  }
}

function ordinal(n) { return ['st', 'nd', 'rd'][n - 1] || 'th'; }

function drawMinimap(ctx, karts, player) {
  const x = VIEW.w - 252, y = VIEW.h - 196, w = 230, h = 168;
  panel(ctx, x, y, w, h, 'rgba(16,14,34,0.9)');
  const sx = (w - 28) / WORLD.w, sy = (h - 28) / WORLD.h;
  ctx.strokeStyle = 'rgba(255,255,255,0.85)'; ctx.lineWidth = 7; ctx.lineJoin = 'round';
  ctx.beginPath();
  for (let i = 0; i <= LAP_SAMPLES; i += 6) {
    const p = CENTRELINE[i % LAP_SAMPLES];
    const px = x + 14 + p.x * sx, py = y + 14 + p.y * sy;
    if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
  }
  ctx.closePath(); ctx.stroke();
  for (const k of karts) {
    ctx.fillStyle = k.body;
    ctx.strokeStyle = k === player ? '#ffd32a' : 'rgba(0,0,0,0.5)';
    ctx.lineWidth = k === player ? 3 : 1.6;
    ctx.beginPath();
    ctx.arc(x + 14 + k.x * sx, y + 14 + k.y * sy, k === player ? 7.5 : 5.5, 0, Math.PI * 2);
    ctx.fill(); ctx.stroke();
  }
  text(ctx, 'MOUNT KELANA', x + w / 2, y + h - 13, 12, 'rgba(255,255,255,0.7)', 800, 'center');
}

function drawStandings(ctx, karts, player) {
  const sorted = [...karts].sort((a, b) => a.position - b.position);
  panel(ctx, 22, VIEW.h - 252, 196, 228, 'rgba(16,14,34,0.62)');
  sorted.forEach((k, i) => {
    const y = VIEW.h - 252 + 24 + i * 26;
    ctx.fillStyle = k.body;
    roundRect(ctx, 38, y - 9, 18, 18, 5); ctx.fill();
    text(ctx, `${i + 1}. ${k.name}`, 66, y + 1, 16.5,
      k === player ? '#ffd32a' : 'rgba(255,255,255,0.92)', k === player ? 900 : 700);
    if (k.finished) text(ctx, '🏁', 196, y + 1, 15, '#fff', 400, 'center');
  });
}

function drawSpeed(ctx, player) {
  const kmh = Math.round(Math.abs(player.speed || 0) * 0.32);
  text(ctx, `${kmh}`, VIEW.w - 120, VIEW.h - 240, 40, '#ffffff', 900, 'center');
  text(ctx, 'km/h', VIEW.w - 120, VIEW.h - 212, 15, 'rgba(255,255,255,0.65)', 700, 'center');
  if (player.drifting) {
    const charge = Math.min(1, player.driftCharge / 0.85);
    panel(ctx, VIEW.w / 2 - 110, VIEW.h - 58, 220, 26, 'rgba(16,14,34,0.7)');
    ctx.fillStyle = charge >= 1 ? '#f9ca24' : '#54a0ff';
    roundRect(ctx, VIEW.w / 2 - 102, VIEW.h - 51, 204 * charge, 12, 6); ctx.fill();
    text(ctx, charge >= 1 ? 'RELEASE FOR TURBO!' : 'DRIFTING…', VIEW.w / 2, VIEW.h - 76, 15, '#ffffff', 900, 'center');
  }
}

export function drawCountdown(ctx, count) {
  ctx.fillStyle = 'rgba(10,8,28,0.34)';
  ctx.fillRect(0, 0, VIEW.w, VIEW.h);
  const label = count > 0 ? String(Math.ceil(count)) : 'GO!';
  const frac = count > 0 ? 1 - (count % 1) : 1;
  ctx.save();
  ctx.translate(VIEW.w / 2, VIEW.h / 2 - 40);
  ctx.scale(1.5 - frac * 0.5, 1.5 - frac * 0.5);
  text(ctx, label, 0, 0, 150, count > 0 ? '#ffffff' : '#2ed573', 900, 'center');
  ctx.restore();
  // Start lights.
  for (let i = 0; i < 3; i++) {
    ctx.fillStyle = count <= 0 ? '#2ed573' : (Math.ceil(count) >= 3 - i ? '#ff4757' : 'rgba(255,255,255,0.25)');
    ctx.beginPath(); ctx.arc(VIEW.w / 2 + (i - 1) * 64, 128, 24, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = 'rgba(0,0,0,0.45)'; ctx.lineWidth = 4; ctx.stroke();
  }
}

export const MENU_BUTTONS = [
  { id: 'start', x: VIEW.w / 2 - 190, y: 512, w: 380, h: 74, label: '🏁  START RACE' },
  { id: 'difficulty', x: VIEW.w / 2 - 190, y: 600, w: 182, h: 52, label: '' },
  { id: 'laps', x: VIEW.w / 2 + 8, y: 600, w: 182, h: 52, label: '' },
];

export function drawMenu(ctx, state, time) {
  const sky = ctx.createLinearGradient(0, 0, 0, VIEW.h);
  sky.addColorStop(0, '#2d1b4e'); sky.addColorStop(0.45, '#8e2a5c');
  sky.addColorStop(0.75, '#ff7b54'); sky.addColorStop(1, '#ffb26b');
  ctx.fillStyle = sky; ctx.fillRect(0, 0, VIEW.w, VIEW.h);
  // Sun + volcano silhouette + sea.
  ctx.fillStyle = '#ffd32a';
  ctx.beginPath(); ctx.arc(VIEW.w / 2, 470, 118, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = 'rgba(45,27,78,0.92)';
  ctx.beginPath();
  ctx.moveTo(120, 560); ctx.lineTo(430, 300); ctx.lineTo(520, 300); ctx.lineTo(800, 560);
  ctx.closePath(); ctx.fill();
  ctx.beginPath();
  ctx.moveTo(760, 560); ctx.lineTo(1010, 370); ctx.lineTo(1080, 370); ctx.lineTo(1240, 560);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#1b6f7d'; ctx.fillRect(0, 560, VIEW.w, VIEW.h - 560);
  ctx.strokeStyle = 'rgba(255,255,255,0.4)'; ctx.lineWidth = 3;
  for (let i = 0; i < 6; i++) {
    ctx.beginPath();
    const y = 586 + i * 22, wob = Math.sin(time * 2 + i * 2.2) * 26;
    ctx.moveTo(120 + wob, y); ctx.lineTo(420 + wob, y);
    ctx.moveTo(820 - wob, y + 8); ctx.lineTo(1160 - wob, y + 8);
    ctx.stroke();
  }
  text(ctx, 'SAMBAL SPEEDWAY GP', VIEW.w / 2, 118, 76, '#ffffff', 900, 'center');
  text(ctx, '8 karts · Mount Kelana Circuit · drift, boost, and chili-rocket your way to first',
    VIEW.w / 2, 172, 23, 'rgba(255,255,255,0.92)', 700, 'center');
  text(ctx, '🌶️ 🥭 ☄️', VIEW.w / 2, 222, 36, '#fff', 400, 'center');

  panel(ctx, VIEW.w / 2 - 430, 258, 860, 132, 'rgba(16,14,34,0.66)');
  const lines = [
    'DRIVE   ↑ ↓ ← →  or  WASD          DRIFT   SHIFT (hold through corners, release for turbo)',
    'ITEM    SPACE — chili rockets, sambal slicks, bubble shields, comet crowns',
    'Find the dirt shortcut across the volcano hairpin. Mangoes add top speed. First across the line wins!',
  ];
  lines.forEach((line, i) => text(ctx, line, VIEW.w / 2, 296 + i * 38, 19.5, '#ffffff', 700, 'center'));

  for (const b of MENU_BUTTONS) {
    const hot = state.hover === b.id;
    ctx.fillStyle = b.id === 'start' ? (hot ? '#ff5e4d' : '#e84118') : (hot ? 'rgba(60,50,110,0.95)' : 'rgba(16,14,34,0.82)');
    roundRect(ctx, b.x, b.y, b.w, b.h, 16); ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.5)'; ctx.lineWidth = 2.4;
    roundRect(ctx, b.x, b.y, b.w, b.h, 16); ctx.stroke();
    const label = b.id === 'start' ? b.label
      : b.id === 'difficulty' ? `RIVALS: ${state.difficultyName}`
      : `LAPS: ${state.totalLaps}`;
    text(ctx, label, b.x + b.w / 2, b.y + b.h / 2 + 1, b.id === 'start' ? 31 : 20, '#ffffff', 900, 'center');
  }
  text(ctx, 'Touch controls appear on screen · M mutes · P pauses', VIEW.w / 2, 688, 16, 'rgba(255,255,255,0.75)', 600, 'center');
}

export function drawPodium(ctx, state, time) {
  ctx.fillStyle = 'rgba(12,10,32,0.72)';
  ctx.fillRect(0, 0, VIEW.w, VIEW.h);
  const player = state.player;
  const headline = player.position === 1 ? '🏆 YOU WIN THE GP!'
    : player.position <= 3 ? `PODIUM — ${player.position}${ordinal(player.position)} PLACE!`
    : `FINISHED ${player.position}${ordinal(player.position)}`;
  text(ctx, headline, VIEW.w / 2, 92, 56, '#ffd32a', 900, 'center');
  text(ctx, `Time ${formatTime(player.finishTime)} · Best lap ${formatTime(player.bestLap)} · 🥭 ${player.mangoes}`,
    VIEW.w / 2, 146, 23, '#ffffff', 700, 'center');

  const sorted = [...state.karts].sort((a, b) => a.position - b.position);
  // Podium blocks for the top three.
  const blocks = [
    { k: sorted[1], x: VIEW.w / 2 - 300, h: 108, medal: '🥈' },
    { k: sorted[0], x: VIEW.w / 2 - 100, h: 152, medal: '🥇' },
    { k: sorted[2], x: VIEW.w / 2 + 100, h: 76, medal: '🥉' },
  ];
  for (const b of blocks) {
    if (!b.k) continue;
    const baseY = 470;
    ctx.fillStyle = b.k.body;
    roundRect(ctx, b.x, baseY - b.h, 200, b.h, 12); ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.55)'; ctx.lineWidth = 2.6;
    roundRect(ctx, b.x, baseY - b.h, 200, b.h, 12); ctx.stroke();
    const bob = Math.sin(time * 5 + b.x) * 5;
    text(ctx, b.medal, b.x + 100, baseY - b.h - 64 + bob, 46, '#fff', 400, 'center');
    text(ctx, b.k.name, b.x + 100, baseY - b.h - 24 + bob, 24, '#ffffff', 900, 'center');
    text(ctx, b.k.driver, b.x + 100, baseY - b.h + 30, 19, 'rgba(255,255,255,0.92)', 700, 'center');
    text(ctx, formatTime(b.k.finishTime), b.x + 100, baseY - b.h + 58, 18, 'rgba(255,255,255,0.85)', 700, 'center');
  }
  // Full classification.
  panel(ctx, VIEW.w / 2 - 330, 492, 660, 132, 'rgba(16,14,34,0.85)');
  sorted.forEach((k, i) => {
    const col = i < 4 ? 0 : 1, row = i % 4;
    const x = VIEW.w / 2 - 300 + col * 340, y = 520 + row * 28;
    ctx.fillStyle = k.body; roundRect(ctx, x, y - 10, 20, 20, 6); ctx.fill();
    text(ctx, `${i + 1}. ${k.name} (${k.driver})`, x + 30, y + 1, 18,
      k === player ? '#ffd32a' : '#ffffff', k === player ? 900 : 700);
    text(ctx, formatTime(k.finishTime), x + 300, y + 1, 17, 'rgba(255,255,255,0.8)', 700, 'right');
  });
  const hot = state.hover === 'again';
  ctx.fillStyle = hot ? '#ff5e4d' : '#e84118';
  roundRect(ctx, VIEW.w / 2 - 170, 640, 340, 60, 16); ctx.fill();
  text(ctx, '↻  RACE AGAIN', VIEW.w / 2, 671, 27, '#ffffff', 900, 'center');
}

export const TOUCH_BUTTONS = [
  { id: 'left', x: 36, y: VIEW.h - 150, r: 52, label: '◀' },
  { id: 'right', x: 168, y: VIEW.h - 150, r: 52, label: '▶' },
  { id: 'drift', x: VIEW.w - 300, y: VIEW.h - 150, r: 48, label: 'DRIFT' },
  { id: 'item', x: VIEW.w - 188, y: VIEW.h - 236, r: 48, label: 'ITEM' },
  { id: 'brake', x: VIEW.w - 188, y: VIEW.h - 120, r: 48, label: '▼' },
  { id: 'gas', x: VIEW.w - 76, y: VIEW.h - 150, r: 58, label: '▲' },
];

export function drawTouch(ctx, active) {
  for (const b of TOUCH_BUTTONS) {
    ctx.fillStyle = active.has(b.id) ? 'rgba(255,211,42,0.75)' : 'rgba(16,14,34,0.55)';
    ctx.beginPath(); ctx.arc(b.x, b.y, b.r, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.55)'; ctx.lineWidth = 2.4; ctx.stroke();
    text(ctx, b.label, b.x, b.y + 1, b.label.length > 2 ? 16 : 30, '#ffffff', 900, 'center');
  }
}

export function drawPaused(ctx) {
  ctx.fillStyle = 'rgba(12,10,32,0.6)';
  ctx.fillRect(0, 0, VIEW.w, VIEW.h);
  text(ctx, '⏸ PAUSED', VIEW.w / 2, VIEW.h / 2 - 30, 54, '#ffffff', 900, 'center');
  text(ctx, 'P or Esc to resume · R to restart the race', VIEW.w / 2, VIEW.h / 2 + 28, 22, 'rgba(255,255,255,0.85)', 700, 'center');
}
