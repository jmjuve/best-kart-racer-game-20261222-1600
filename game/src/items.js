// Items that create comebacks: leaders draw defence, the back of the
// pack draws firepower. Every item reads at a glance before it lands.
import { applyBoost, hitKart } from './karts.js';

export const ITEMS = {
  boost:  { label: 'CHILI BOOST',   icon: '🔥', color: '#ff6b35' },
  triple: { label: 'TRIPLE BOOST',  icon: '🔥🔥', color: '#ff4757' },
  rocket: { label: 'CHILI ROCKET',  icon: '🌶️', color: '#e84118' },
  slick:  { label: 'SAMBAL SLICK',  icon: '🫙', color: '#c0392b' },
  shield: { label: 'BUBBLE SHIELD', icon: '🫧', color: '#54a0ff' },
  comet:  { label: 'COMET CROWN',   icon: '☄️', color: '#f9ca24' },
  gust:   { label: 'MONSOON GUST',  icon: '🌧️', color: '#5352ed' },
};

// Weighted by race position (1 = leading). The further back, the bigger
// the swing — but nothing here wins a race by itself.
const TABLES = [
  [['slick', 34], ['shield', 30], ['boost', 26], ['rocket', 10]],
  [['boost', 28], ['rocket', 26], ['shield', 22], ['slick', 24]],
  [['rocket', 30], ['boost', 28], ['triple', 16], ['shield', 14], ['slick', 12]],
  [['triple', 30], ['rocket', 28], ['boost', 20], ['comet', 12], ['gust', 10]],
  [['comet', 26], ['triple', 28], ['gust', 22], ['rocket', 24]],
];

export function rollItem(position, fieldSize, rnd = Math.random) {
  const band = Math.min(TABLES.length - 1, Math.floor((position - 1) / Math.max(1, fieldSize) * TABLES.length));
  const table = TABLES[band];
  let roll = rnd() * 100;
  for (const [id, weight] of table) { roll -= weight; if (roll <= 0) return id; }
  return table[0][0];
}

export function makeItemBoxes(rows, pointAt, lapSamples) {
  const boxes = [];
  for (const frac of rows) {
    for (const lateral of [-58, 0, 58]) {
      const p = pointAt(frac * lapSamples, lateral);
      boxes.push({ x: p.x, y: p.y, active: true, respawn: 0, bob: frac * 40 + lateral });
    }
  }
  return boxes;
}

export function makeMangoes(arcs, pointAt, lapSamples) {
  const mangoes = [];
  for (const frac of arcs) {
    for (let i = 0; i < 5; i++) {
      const lateral = Math.sin(i / 4 * Math.PI) * 56 - 28;
      const p = pointAt((frac + i * 0.006) * lapSamples, lateral);
      mangoes.push({ x: p.x, y: p.y, taken: false, bob: i * 0.9 + frac * 30 });
    }
  }
  return mangoes;
}

// Fire the held item. World effects (rockets, slicks, banners) are pushed
// into `world` so main.js owns the lists; returns a banner line or null.
export function useItem(kart, world, karts) {
  const item = kart.item;
  if (!item) return null;
  if (item === 'triple' && kart.boostCharges > 1) {
    kart.boostCharges -= 1;
    applyBoost(kart, 1.15, 1.36);
    return null; // charges remain in the slot
  }
  kart.item = null;
  switch (item) {
    case 'boost': applyBoost(kart, 1.5, 1.38); return null;
    case 'triple': applyBoost(kart, 1.15, 1.36); return null;
    case 'shield': kart.shieldTime = 9; return null;
    case 'comet': kart.cometTime = 6.5; applyBoost(kart, 6.5, 1.34); return `${kart.name} IS A COMET!`;
    case 'slick':
      world.slicks.push({
        x: kart.x - Math.cos(kart.angle) * 34, y: kart.y - Math.sin(kart.angle) * 34,
        owner: kart.slot, age: 0, life: 22,
      });
      return null;
    case 'rocket': {
      const ahead = karts.filter((k) => k !== kart && !k.finished && k.progress > kart.progress)
        .sort((a, b) => a.progress - b.progress)[0];
      world.rockets.push({
        x: kart.x + Math.cos(kart.angle) * 30, y: kart.y + Math.sin(kart.angle) * 30,
        angle: kart.angle, speed: 640, owner: kart.slot,
        target: ahead ? ahead.slot : -1, life: 5.5, trail: [],
      });
      return null;
    }
    case 'gust': {
      let hit = 0;
      for (const k of karts) {
        if (k !== kart && k.progress > kart.progress && !k.finished) { k.slowTime = 2.6; hit++; }
      }
      world.gustFlash = 1;
      return hit ? `MONSOON GUST SLOWS ${hit} KART${hit > 1 ? 'S' : ''}!` : null;
    }
    default: return null;
  }
}

export function stepRockets(world, karts, dt, onHit) {
  for (const r of world.rockets) {
    r.life -= dt;
    const target = karts[r.target];
    if (target && !target.finished) {
      const want = Math.atan2(target.y - r.y, target.x - r.x);
      let d = want - r.angle;
      while (d > Math.PI) d -= 2 * Math.PI;
      while (d < -Math.PI) d += 2 * Math.PI;
      r.angle += Math.max(-3.4 * dt, Math.min(3.4 * dt, d));
    }
    r.speed = Math.min(880, r.speed + 520 * dt);
    r.x += Math.cos(r.angle) * r.speed * dt;
    r.y += Math.sin(r.angle) * r.speed * dt;
    r.trail.push({ x: r.x, y: r.y, a: 0.75 });
    if (r.trail.length > 22) r.trail.shift();
    for (const t of r.trail) t.a -= dt * 1.6;
    for (const k of karts) {
      if (k.slot === r.owner || k.finished) continue;
      if (Math.hypot(k.x - r.x, k.y - r.y) < 34) {
        const result = hitKart(k);
        onHit(k, result, r);
        r.life = 0;
        break;
      }
    }
  }
  world.rockets = world.rockets.filter((r) => r.life > 0);
}

export function stepSlicks(world, karts, dt, onHit) {
  for (const s of world.slicks) {
    s.age += dt;
    if (s.age < 0.7) continue; // the dropper gets a grace moment
    for (const k of karts) {
      if (k.finished || k.spinTime > 0) continue;
      if (Math.hypot(k.x - s.x, k.y - s.y) < 30) {
        const result = hitKart(k);
        if (result !== 'ignored') { onHit(k, result, s); s.age = s.life; }
        break;
      }
    }
  }
  world.slicks = world.slicks.filter((s) => s.age < s.life);
}
