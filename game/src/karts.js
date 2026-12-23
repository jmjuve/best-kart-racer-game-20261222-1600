// Kart roster and arcade physics: drift with intent, boost that reads,
// and a hit that spins you exactly once, then grants brief mercy.
import { nearestSample, surfaceAt, LAP_SAMPLES } from './track.js';

export const ROSTER = [
  { name: 'YOU',        driver: 'Sinta',  body: '#ff4757', trim: '#ffd32a', helmet: '#ffffff' },
  { name: 'KOBRA',      driver: 'Bimo',   body: '#2ed573', trim: '#1e272e', helmet: '#ffa502' },
  { name: 'LANTERN',    driver: 'Ayu',    body: '#ffa502', trim: '#ff4757', helmet: '#2f3542' },
  { name: 'LAGOON',     driver: 'Raka',   body: '#1e90ff', trim: '#7bed9f', helmet: '#ffffff' },
  { name: 'VOLCANO',    driver: 'Dewi',   body: '#e84118', trim: '#fbc531', helmet: '#2f3542' },
  { name: 'MONSOON',    driver: 'Fajar',  body: '#5352ed', trim: '#70a1ff', helmet: '#ffd32a' },
  { name: 'MANGO',      driver: 'Putri',  body: '#f9ca24', trim: '#6ab04c', helmet: '#e84118' },
  { name: 'MIDNIGHT',   driver: 'Galih',  body: '#2f3542', trim: '#eccc68', helmet: '#ff6b81' },
];

export function makeKart(slot, x, y, angle) {
  return {
    slot, ...ROSTER[slot], x, y, angle, vx: 0, vy: 0, steerVis: 0,
    progress: 0, sampleIndex: 0, lap: 1, position: slot + 1, finished: false,
    finishTime: 0, bestLap: 0, lapStart: 0, mangoes: 0,
    item: null, itemRoll: 0, boostTime: 0, boostPower: 0, driftCharge: 0,
    drifting: false, driftDir: 0, spinTime: 0, spinAngle: 0, mercyTime: 0,
    shieldTime: 0, cometTime: 0, slowTime: 0, offroad: false, wrongWay: false,
    skill: 0.9 + (slot % 4) * 0.035, lane: (slot % 3 - 1) * 42, laneTimer: slot * 1.7,
    skid: [], wheelSpin: 0,
  };
}

const SURFACE = {
  road:  { grip: 9.5, top: 1.0,  drag: 0.55 },
  dirt:  { grip: 6.5, top: 0.86, drag: 0.9 },
  grass: { grip: 4.2, top: 0.52, drag: 1.9 },
};

// input: { throttle:-1..1, steer:-1..1, drift:bool }
export function stepKart(kart, input, dt, raceTime) {
  const near = nearestSample(kart.x, kart.y);
  const surface = SURFACE[surfaceAt(kart.x, kart.y, near)];
  kart.offroad = surface === SURFACE.grass;

  // Continuous progress: unwrap the sample index so laps, positions and
  // the shortcut jump all read from one number.
  let delta = near.index - kart.sampleIndex;
  if (delta > LAP_SAMPLES / 2) delta -= LAP_SAMPLES;
  if (delta < -LAP_SAMPLES / 2) delta += LAP_SAMPLES;
  kart.progress += delta;
  kart.sampleIndex = near.index;
  kart.wrongWay = delta < -2 && Math.hypot(kart.vx, kart.vy) > 90;

  const fx = Math.cos(kart.angle), fy = Math.sin(kart.angle);
  let fSpeed = kart.vx * fx + kart.vy * fy;
  let lSpeed = -kart.vx * fy + kart.vy * fx;

  if (kart.spinTime > 0) {
    kart.spinTime -= dt;
    kart.spinAngle += dt * 11;
    fSpeed *= Math.max(0, 1 - dt * 3.2);
    lSpeed *= Math.max(0, 1 - dt * 3.2);
    if (kart.spinTime <= 0) { kart.spinAngle = 0; kart.mercyTime = 1.6; }
  } else {
    // Steering bites harder at speed, then eases off so full lock at top
    // speed is a racing line, not a spin.
    const speedFactor = Math.min(1, Math.abs(fSpeed) / 150);
    const turnRate = 2.55 * speedFactor * (1 - Math.min(0.34, Math.abs(fSpeed) / 2600));
    const wantDrift = input.drift && Math.abs(input.steer) > 0.25 && fSpeed > 210;
    if (wantDrift && !kart.drifting) { kart.drifting = true; kart.driftDir = Math.sign(input.steer); kart.driftCharge = 0; }
    if (kart.drifting) {
      if (!input.drift || fSpeed < 130) {
        // Release: a charged drift pays out as a mini-turbo.
        if (kart.driftCharge > 0.85) applyBoost(kart, 0.75, 1.22);
        else if (kart.driftCharge > 0.4) applyBoost(kart, 0.42, 1.13);
        kart.drifting = false; kart.driftCharge = 0;
      } else {
        kart.driftCharge = Math.min(1.25, kart.driftCharge + dt * 0.85);
        kart.angle += kart.driftDir * turnRate * 1.28 * dt * Math.sign(fSpeed || 1);
        if (Math.abs(input.steer) > 0.1 && Math.sign(input.steer) !== kart.driftDir) {
          kart.angle += input.steer * turnRate * 0.35 * dt;
        }
      }
    } else {
      kart.angle += input.steer * turnRate * dt * Math.sign(fSpeed || 1);
    }
    kart.steerVis += ((kart.drifting ? kart.driftDir * 0.55 : input.steer * 0.45) - kart.steerVis) * Math.min(1, dt * 10);

    const mangoBonus = 1 + Math.min(10, kart.mangoes) * 0.006;
    let top = 468 * surface.top * mangoBonus;
    if (kart.boostTime > 0) top *= kart.boostPower;
    if (kart.cometTime > 0) top = Math.max(top, 468 * 1.34);
    if (kart.slowTime > 0) top *= 0.55;
    const accel = kart.boostTime > 0 || kart.cometTime > 0 ? 620 : 415;
    if (input.throttle > 0) fSpeed += accel * input.throttle * dt * (fSpeed < top ? 1 : 0.12);
    else if (input.throttle < 0) fSpeed += (fSpeed > 24 ? -640 : -250) * dt;
    if (fSpeed > top) fSpeed -= (fSpeed - top) * Math.min(1, dt * 1.7);
    fSpeed -= fSpeed * surface.drag * dt * 0.32;
    // Lateral grip: low while drifting so the kart slides with intent.
    const grip = kart.drifting ? 2.1 : surface.grip;
    lSpeed -= lSpeed * Math.min(1, grip * dt);
  }

  const nfx = Math.cos(kart.angle), nfy = Math.sin(kart.angle);
  kart.vx = nfx * fSpeed - nfy * lSpeed;
  kart.vy = nfy * fSpeed + nfx * lSpeed;
  kart.x += kart.vx * dt;
  kart.y += kart.vy * dt;
  kart.wheelSpin += fSpeed * dt * 0.055;
  kart.speed = fSpeed;

  for (const key of ['boostTime', 'mercyTime', 'shieldTime', 'cometTime', 'slowTime']) {
    if (kart[key] > 0) kart[key] = Math.max(0, kart[key] - dt);
  }
  if (kart.drifting || Math.abs(lSpeed) > 130) {
    kart.skid.push({ x: kart.x - nfx * 16, y: kart.y - nfy * 16, a: 0.5 });
    if (kart.skid.length > 90) kart.skid.shift();
  }
  for (const s of kart.skid) s.a -= dt * 0.06;
  kart.skid = kart.skid.filter((s) => s.a > 0);
  return near;
}

export function applyBoost(kart, seconds, power = 1.3) {
  kart.boostTime = Math.max(kart.boostTime, seconds);
  kart.boostPower = Math.max(kart.boostPower, power);
  if (kart.boostTime <= seconds) kart.boostPower = power;
}

// One hit, one spin. Shield pops instead; mercy stops chain-spins.
export function hitKart(kart) {
  if (kart.cometTime > 0 || kart.mercyTime > 0 || kart.spinTime > 0) return 'ignored';
  if (kart.shieldTime > 0) { kart.shieldTime = 0; kart.mercyTime = 1.2; return 'shielded'; }
  kart.spinTime = 1.05;
  kart.boostTime = 0;
  kart.drifting = false;
  kart.driftCharge = 0;
  return 'spun';
}
