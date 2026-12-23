// Rival drivers: each follows a racing line with its own lane habits,
// brakes for the volcano hairpin, drifts the long sweepers, dodges
// slicks it can see, and fires items when the shot is worth taking.
import { pointAt, LAP_SAMPLES } from './track.js';

export function aiInput(kart, world, player, dt, difficulty) {
  kart.laneTimer -= dt;
  if (kart.laneTimer <= 0) {
    kart.laneTimer = 2.2 + Math.random() * 3.4;
    kart.lane = (Math.random() * 2 - 1) * 56;
  }
  const speed = Math.hypot(kart.vx, kart.vy);
  const lookAhead = 14 + speed * 0.045;
  const target = pointAt(kart.sampleIndex + lookAhead, kart.lane);

  // Dodge a slick sitting on the line ahead.
  let dodge = 0;
  for (const s of world.slicks) {
    const dx = s.x - kart.x, dy = s.y - kart.y;
    const ahead = dx * Math.cos(kart.angle) + dy * Math.sin(kart.angle);
    const side = -dx * Math.sin(kart.angle) + dy * Math.cos(kart.angle);
    if (ahead > 30 && ahead < 190 && Math.abs(side) < 46) dodge = side > 0 ? -1 : 1;
  }

  const want = Math.atan2(target.y - kart.y, target.x - kart.x);
  let diff = want - kart.angle;
  while (diff > Math.PI) diff -= 2 * Math.PI;
  while (diff < -Math.PI) diff += 2 * Math.PI;
  const steer = Math.max(-1, Math.min(1, diff * 2.4 + dodge * 0.7));

  // Corner speed from curvature ahead; skill and difficulty set the pace.
  const bend = pointAt(kart.sampleIndex + 18).bend;
  const cornerTop = 468 * (1 - Math.min(0.52, bend * 1.15));
  let pace = kart.skill * difficulty;
  // Gentle rubber-banding keeps the pack honest without scripting results:
  // far behind the player they find a little pace, far ahead they ease.
  const gap = (player.progress - kart.progress) / LAP_SAMPLES;
  if (gap > 0.16) pace *= 1.045;
  else if (gap < -0.16) pace *= 0.962;
  const throttle = speed > cornerTop * pace + 26 && Math.abs(diff) > 0.32 ? -0.55 : 1;

  const drift = Math.abs(diff) > 0.52 && speed > 285 && bend > 0.16;
  return { throttle, steer, drift };
}

export function aiWantsItem(kart, karts) {
  if (!kart.item || kart.itemRoll > 0 || kart.spinTime > 0) return false;
  const ahead = karts.some((k) => k !== kart && k.progress > kart.progress
    && k.progress - kart.progress < LAP_SAMPLES * 0.09);
  const behindClose = karts.some((k) => k !== kart && kart.progress > k.progress
    && kart.progress - k.progress < LAP_SAMPLES * 0.05);
  switch (kart.item) {
    case 'rocket': return ahead && Math.random() < 0.03;
    case 'boost': case 'triple': return pointAt(kart.sampleIndex + 16).bend < 0.12 && Math.random() < 0.05;
    case 'slick': return behindClose && Math.random() < 0.04;
    case 'shield': return Math.random() < 0.012;
    case 'comet': case 'gust': return Math.random() < 0.02;
    default: return false;
  }
}
