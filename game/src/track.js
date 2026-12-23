// Mount Kelana Circuit: a closed spline through a sunset spice island.
// One clear job: track geometry — centreline, kerbs, shortcut, decor seeds.
export const TRACK_WIDTH = 196;
export const WORLD = { w: 2900, h: 2100 };

// Hand-placed control points: a fast opening sweeper, a tight volcano
// hairpin (with a dirt shortcut across its throat), an S-bend past the
// lagoon, and a long harbour straight back to the start gantry.
const CONTROL = [
  [520, 1580], [980, 1660], [1500, 1600], [1960, 1420], [2280, 1120],
  [2240, 760], [1960, 560], [1700, 700], [1500, 500], [1180, 380],
  [820, 460], [560, 760], [700, 1080], [480, 1280],
];

function catmullRom(p0, p1, p2, p3, t) {
  const t2 = t * t, t3 = t2 * t;
  return {
    x: 0.5 * ((2 * p1[0]) + (-p0[0] + p2[0]) * t + (2 * p0[0] - 5 * p1[0] + 4 * p2[0] - p3[0]) * t2 + (-p0[0] + 3 * p1[0] - 3 * p2[0] + p3[0]) * t3),
    y: 0.5 * ((2 * p1[1]) + (-p0[1] + p2[1]) * t + (2 * p0[1] - 5 * p1[1] + 4 * p2[1] - p3[1]) * t2 + (-p0[1] + 3 * p1[1] - 3 * p2[1] + p3[1]) * t3),
  };
}

export function buildCentreline(samplesPerSpan = 46) {
  const pts = [];
  const n = CONTROL.length;
  for (let i = 0; i < n; i++) {
    const p0 = CONTROL[(i - 1 + n) % n], p1 = CONTROL[i];
    const p2 = CONTROL[(i + 1) % n], p3 = CONTROL[(i + 2) % n];
    for (let s = 0; s < samplesPerSpan; s++) pts.push(catmullRom(p0, p1, p2, p3, s / samplesPerSpan));
  }
  for (let i = 0; i < pts.length; i++) {
    const a = pts[(i - 1 + pts.length) % pts.length];
    const b = pts[(i + 1) % pts.length];
    const dx = b.x - a.x, dy = b.y - a.y, len = Math.hypot(dx, dy) || 1;
    pts[i].tx = dx / len; pts[i].ty = dy / len;      // tangent (direction of travel)
    pts[i].nx = -dy / len; pts[i].ny = dx / len;     // left normal
    pts[i].angle = Math.atan2(dy, dx);
  }
  // Curvature ahead, so AI and the racing-line hint can brake for corners.
  for (let i = 0; i < pts.length; i++) {
    let bend = 0;
    for (let k = 4; k <= 26; k += 4) {
      const a = pts[(i + k) % pts.length].angle, b = pts[(i + k + 4) % pts.length].angle;
      let d = a - b;
      while (d > Math.PI) d -= 2 * Math.PI;
      while (d < -Math.PI) d += 2 * Math.PI;
      bend = Math.max(bend, Math.abs(d));
    }
    pts[i].bend = bend;
  }
  return pts;
}

export const CENTRELINE = buildCentreline();
export const LAP_SAMPLES = CENTRELINE.length;

// The dirt shortcut: a chord across the volcano hairpin throat. Slower
// surface, much shorter line — found by trying, signposted by tyre stacks.
export const SHORTCUT = (() => {
  const a = CENTRELINE[Math.floor(LAP_SAMPLES * 0.335)];
  const b = CENTRELINE[Math.floor(LAP_SAMPLES * 0.425)];
  const mid = { x: (a.x + b.x) / 2 - 40, y: (a.y + b.y) / 2 + 90 };
  return { a: { x: a.x, y: a.y }, mid, b: { x: b.x, y: b.y }, width: 118 };
})();

function distToSegment(px, py, a, b) {
  const vx = b.x - a.x, vy = b.y - a.y;
  const t = Math.max(0, Math.min(1, ((px - a.x) * vx + (py - a.y) * vy) / (vx * vx + vy * vy || 1)));
  return Math.hypot(px - (a.x + vx * t), py - (a.y + vy * t));
}

// Nearest centreline sample (global: 644 samples x 8 karts is cheap and
// makes the shortcut's progress jump work without special cases).
export function nearestSample(x, y) {
  let best = 0, bestD = Infinity;
  for (let i = 0; i < LAP_SAMPLES; i++) {
    const p = CENTRELINE[i];
    const d = (p.x - x) * (p.x - x) + (p.y - y) * (p.y - y);
    if (d < bestD) { bestD = d; best = i; }
  }
  return { index: best, dist: Math.sqrt(bestD), point: CENTRELINE[best] };
}

// Surface under a kart: 'road' | 'dirt' (shortcut) | 'grass' (slow).
export function surfaceAt(x, y, near) {
  if (near.dist <= TRACK_WIDTH / 2) return 'road';
  const d = Math.min(
    distToSegment(x, y, SHORTCUT.a, SHORTCUT.mid),
    distToSegment(x, y, SHORTCUT.mid, SHORTCUT.b),
  );
  return d <= SHORTCUT.width / 2 ? 'dirt' : 'grass';
}

export function pointAt(index, lateral = 0) {
  const p = CENTRELINE[((Math.round(index) % LAP_SAMPLES) + LAP_SAMPLES) % LAP_SAMPLES];
  return { x: p.x + p.nx * lateral, y: p.y + p.ny * lateral, angle: p.angle, bend: p.bend };
}

// Deterministic decor: palms, spice stalls, lanterns, rocks — seeded so
// every screenshot and every race sees the same island.
export function seededRandom(seed) {
  let s = seed >>> 0;
  return () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; };
}

export const DECOR = (() => {
  const rnd = seededRandom(20261223);
  const items = [];
  for (let i = 0; i < 340; i++) {
    const x = 60 + rnd() * (WORLD.w - 120), y = 60 + rnd() * (WORLD.h - 120);
    if (nearestSample(x, y).dist < TRACK_WIDTH / 2 + 46) continue;
    const roll = rnd();
    items.push({
      x, y, kind: roll < 0.52 ? 'palm' : roll < 0.72 ? 'bush' : roll < 0.86 ? 'lantern' : 'rock',
      scale: 0.75 + rnd() * 0.8, hue: rnd(), sway: rnd() * Math.PI * 2,
    });
  }
  return items;
})();

// Item-box rows and boost pads, placed by lap fraction across the road.
export const ITEM_ROWS = [0.10, 0.30, 0.52, 0.72, 0.90];
export const BOOST_PADS = [0.045, 0.235, 0.47, 0.655, 0.845];
export const MANGO_ARCS = [0.17, 0.40, 0.60, 0.80];
