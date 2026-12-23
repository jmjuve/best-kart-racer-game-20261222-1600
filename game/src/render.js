// Canvas renderer: sunset island, kerbed asphalt, a dirt shortcut,
// grandstands and lanterns, karts distinct by colour with boost flames,
// drift sparks and skid marks. Everything drawn, no image assets.
import { CENTRELINE, LAP_SAMPLES, TRACK_WIDTH, DECOR, SHORTCUT, WORLD, pointAt, BOOST_PADS } from './track.js';

export function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function traceCentreline(ctx, lateral) {
  ctx.beginPath();
  for (let i = 0; i <= LAP_SAMPLES; i += 2) {
    const p = CENTRELINE[i % LAP_SAMPLES];
    const x = p.x + p.nx * lateral, y = p.y + p.ny * lateral;
    if (i === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
  }
  ctx.closePath();
}

export function drawWorld(ctx, cam, time, world) {
  // Lagoon-and-grass island base with mowed bands.
  const grad = ctx.createLinearGradient(0, 0, WORLD.w, WORLD.h);
  grad.addColorStop(0, '#3d9970'); grad.addColorStop(0.55, '#2e8b62'); grad.addColorStop(1, '#257a55');
  ctx.fillStyle = grad;
  ctx.fillRect(cam.x - cam.vw / cam.zoom, cam.y - cam.vh / cam.zoom, cam.vw * 2 / cam.zoom + 80, cam.vh * 2 / cam.zoom + 80);
  ctx.save();
  ctx.globalAlpha = 0.10; ctx.fillStyle = '#ffffff';
  for (let i = -4; i < 26; i++) if (i % 2 === 0) ctx.fillRect(i * 180, -100, 90, WORLD.h + 200);
  ctx.restore();

  drawLagoon(ctx, time);
  drawVolcano(ctx, time);

  // Dirt shortcut under the asphalt edges.
  ctx.lineCap = 'round'; ctx.lineJoin = 'round';
  ctx.strokeStyle = '#a4713e'; ctx.lineWidth = SHORTCUT.width + 14;
  ctx.beginPath(); ctx.moveTo(SHORTCUT.a.x, SHORTCUT.a.y);
  ctx.quadraticCurveTo(SHORTCUT.mid.x, SHORTCUT.mid.y, SHORTCUT.b.x, SHORTCUT.b.y); ctx.stroke();
  ctx.strokeStyle = '#bd8a52'; ctx.lineWidth = SHORTCUT.width;
  ctx.beginPath(); ctx.moveTo(SHORTCUT.a.x, SHORTCUT.a.y);
  ctx.quadraticCurveTo(SHORTCUT.mid.x, SHORTCUT.mid.y, SHORTCUT.b.x, SHORTCUT.b.y); ctx.stroke();
  ctx.strokeStyle = 'rgba(90,58,28,0.55)'; ctx.lineWidth = 5; ctx.setLineDash([26, 30]);
  ctx.beginPath(); ctx.moveTo(SHORTCUT.a.x, SHORTCUT.a.y);
  ctx.quadraticCurveTo(SHORTCUT.mid.x, SHORTCUT.mid.y, SHORTCUT.b.x, SHORTCUT.b.y); ctx.stroke();
  ctx.setLineDash([]);
  drawTyreStacks(ctx, SHORTCUT.a); drawTyreStacks(ctx, SHORTCUT.b);

  // Kerbs: alternating red/white blocks hugging both edges.
  for (let i = 0; i < LAP_SAMPLES; i += 4) {
    const p = CENTRELINE[i];
    ctx.fillStyle = (i / 4) % 2 === 0 ? '#e84118' : '#f5f6fa';
    for (const side of [-1, 1]) {
      ctx.save();
      ctx.translate(p.x + p.nx * side * (TRACK_WIDTH / 2 + 7), p.y + p.ny * side * (TRACK_WIDTH / 2 + 7));
      ctx.rotate(p.angle);
      ctx.fillRect(-13, -7, 26, 14);
      ctx.restore();
    }
  }
  // Asphalt with a warm sunset sheen and worn racing line.
  traceCentreline(ctx, 0);
  ctx.strokeStyle = '#3a3f4b'; ctx.lineWidth = TRACK_WIDTH; ctx.stroke();
  traceCentreline(ctx, 0);
  ctx.strokeStyle = '#454b5a'; ctx.lineWidth = TRACK_WIDTH - 26; ctx.stroke();
  traceCentreline(ctx, 0);
  ctx.strokeStyle = 'rgba(20,22,30,0.35)'; ctx.lineWidth = 58; ctx.stroke();
  traceCentreline(ctx, 0);
  ctx.strokeStyle = 'rgba(245,246,250,0.75)'; ctx.lineWidth = 5; ctx.setLineDash([34, 44]); ctx.stroke();
  ctx.setLineDash([]);

  drawStartLine(ctx);
  drawBoostPads(ctx, time);
  drawGrandstand(ctx, time);
  for (const d of DECOR) drawDecor(ctx, d, time, cam);
  drawPickups(ctx, world, time);
  drawSlicks(ctx, world, time);
}

function drawLagoon(ctx, time) {
  const x = 1500, y = 1080;
  ctx.save();
  ctx.fillStyle = '#1b9aaa';
  ctx.beginPath(); ctx.ellipse(x, y, 330, 205, 0.35, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#25b8c7';
  ctx.beginPath(); ctx.ellipse(x - 24, y - 18, 282, 168, 0.35, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.5)'; ctx.lineWidth = 4;
  for (let i = 0; i < 5; i++) {
    const wob = Math.sin(time * 1.6 + i * 1.7) * 14;
    ctx.beginPath();
    ctx.ellipse(x + wob, y - 60 + i * 34, 90 + i * 34, 15 + i * 5, 0.2, 0.15, Math.PI - 0.4);
    ctx.stroke();
  }
  ctx.restore();
}

function drawVolcano(ctx, time) {
  const x = 1660, y = 880;
  ctx.save();
  ctx.fillStyle = 'rgba(0,0,0,0.18)';
  ctx.beginPath(); ctx.ellipse(x + 26, y + 96, 215, 62, 0, 0, Math.PI * 2); ctx.fill();
  const cone = ctx.createLinearGradient(x, y - 190, x, y + 110);
  cone.addColorStop(0, '#8d6e63'); cone.addColorStop(1, '#5d4037');
  ctx.fillStyle = cone;
  ctx.beginPath();
  ctx.moveTo(x - 225, y + 112); ctx.lineTo(x - 52, y - 178); ctx.lineTo(x + 58, y - 178); ctx.lineTo(x + 232, y + 112);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#ff6b35';
  ctx.beginPath(); ctx.ellipse(x + 3, y - 178, 58, 17, 0, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#ffd32a';
  ctx.beginPath(); ctx.ellipse(x + 3, y - 180, 34 + Math.sin(time * 3) * 4, 10, 0, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = 'rgba(255,107,53,0.85)'; ctx.lineWidth = 9; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(x - 18, y - 166);
  ctx.quadraticCurveTo(x - 66, y - 60, x - 44, y + 66); ctx.stroke();
  ctx.restore();
}

function drawTyreStacks(ctx, at) {
  for (let i = 0; i < 3; i++) {
    const x = at.x + (i - 1) * 30, y = at.y - 118;
    ctx.fillStyle = i % 2 ? '#f5f6fa' : '#e84118';
    ctx.beginPath(); ctx.arc(x, y, 15, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#2f3542';
    ctx.beginPath(); ctx.arc(x, y, 7, 0, Math.PI * 2); ctx.fill();
  }
}

function drawStartLine(ctx) {
  const p = CENTRELINE[0];
  ctx.save();
  ctx.translate(p.x, p.y); ctx.rotate(p.angle);
  const cols = 8, rows = 2, cw = TRACK_WIDTH / cols;
  for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) {
    ctx.fillStyle = (r + c) % 2 ? '#1e272e' : '#f5f6fa';
    ctx.fillRect(-14 + r * 14, -TRACK_WIDTH / 2 + c * cw, 14, cw);
  }
  // Gantry posts + banner.
  ctx.fillStyle = '#2f3542';
  ctx.fillRect(-8, -TRACK_WIDTH / 2 - 34, 16, 30);
  ctx.fillRect(-8, TRACK_WIDTH / 2 + 4, 16, 30);
  ctx.restore();
  ctx.save();
  ctx.translate(p.x + p.nx * 0, p.y);
  ctx.rotate(p.angle + Math.PI / 2);
  ctx.fillStyle = '#6c2bd9';
  roundRect(ctx, -TRACK_WIDTH / 2 - 26, -46, TRACK_WIDTH + 52, 34, 9); ctx.fill();
  ctx.fillStyle = '#ffd32a';
  ctx.font = '900 21px system-ui, sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillText('★ SAMBAL SPEEDWAY ★', 0, -28);
  ctx.restore();
}

function drawBoostPads(ctx, time) {
  for (const frac of BOOST_PADS) {
    const p = pointAt(frac * LAP_SAMPLES, 0);
    ctx.save();
    ctx.translate(p.x, p.y); ctx.rotate(p.angle);
    const pulse = 0.75 + Math.sin(time * 7 + frac * 40) * 0.25;
    ctx.fillStyle = `rgba(255,107,53,${0.88 * pulse})`;
    roundRect(ctx, -34, -52, 68, 104, 10); ctx.fill();
    ctx.strokeStyle = '#ffd32a'; ctx.lineWidth = 7; ctx.lineCap = 'round';
    for (const off of [-16, 12]) {
      ctx.beginPath();
      ctx.moveTo(off - 12, -30); ctx.lineTo(off + 14, 0); ctx.lineTo(off - 12, 30);
      ctx.stroke();
    }
    ctx.restore();
  }
}

function drawGrandstand(ctx, time) {
  const base = pointAt(LAP_SAMPLES * 0.985, -TRACK_WIDTH / 2 - 118);
  ctx.save();
  ctx.translate(base.x, base.y); ctx.rotate(base.angle);
  ctx.fillStyle = 'rgba(0,0,0,0.22)';
  roundRect(ctx, -168, -58, 348, 126, 12); ctx.fill();
  ctx.fillStyle = '#57606f'; roundRect(ctx, -176, -68, 348, 126, 12); ctx.fill();
  const crowd = ['#ff6b81', '#ffd32a', '#7bed9f', '#70a1ff', '#f5f6fa', '#ffa502'];
  for (let r = 0; r < 4; r++) for (let c = 0; c < 26; c++) {
    ctx.fillStyle = crowd[(r * 7 + c * 3) % crowd.length];
    const bounce = Math.sin(time * 6 + c * 1.3 + r) * 2.2;
    ctx.beginPath(); ctx.arc(-158 + c * 13, -48 + r * 24 + bounce, 5.2, 0, Math.PI * 2); ctx.fill();
  }
  ctx.fillStyle = '#e84118'; roundRect(ctx, -182, -92, 360, 26, 8); ctx.fill();
  ctx.fillStyle = '#ffffff'; ctx.font = '900 17px system-ui, sans-serif';
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillText('MOUNT KELANA CIRCUIT', -2, -78);
  ctx.restore();
}

function drawDecor(ctx, d, time, cam) {
  if (Math.abs(d.x - cam.x) > cam.vw / cam.zoom + 160 || Math.abs(d.y - cam.y) > cam.vh / cam.zoom + 160) return;
  ctx.save(); ctx.translate(d.x, d.y); ctx.scale(d.scale, d.scale);
  if (d.kind === 'palm') {
    ctx.fillStyle = 'rgba(0,0,0,0.18)';
    ctx.beginPath(); ctx.ellipse(12, 16, 34, 12, 0.4, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = '#8d6e63'; ctx.lineWidth = 8; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(0, 14); ctx.quadraticCurveTo(6, -16, 14, -38); ctx.stroke();
    ctx.strokeStyle = d.hue > 0.5 ? '#1f9d63' : '#27ae60'; ctx.lineWidth = 7;
    for (let i = 0; i < 7; i++) {
      const a = (i / 7) * Math.PI * 2 + Math.sin(time * 1.4 + d.sway) * 0.06;
      ctx.beginPath(); ctx.moveTo(14, -38);
      ctx.quadraticCurveTo(14 + Math.cos(a) * 30, -38 + Math.sin(a) * 18 - 12,
        14 + Math.cos(a) * 52, -38 + Math.sin(a) * 30 + 12);
      ctx.stroke();
    }
    ctx.fillStyle = '#6d4c41';
    ctx.beginPath(); ctx.arc(9, -33, 6, 0, Math.PI * 2); ctx.arc(19, -31, 6, 0, Math.PI * 2); ctx.fill();
  } else if (d.kind === 'bush') {
    ctx.fillStyle = d.hue > 0.5 ? '#218c5a' : '#2aa36b';
    for (const [ox, oy, r] of [[0, 0, 24], [-18, 8, 17], [18, 8, 18], [0, -14, 16]]) {
      ctx.beginPath(); ctx.arc(ox, oy, r, 0, Math.PI * 2); ctx.fill();
    }
    ctx.fillStyle = '#ff6b81';
    for (let i = 0; i < 5; i++) { ctx.beginPath(); ctx.arc(-14 + i * 7, -8 + (i % 3) * 9, 3.4, 0, Math.PI * 2); ctx.fill(); }
  } else if (d.kind === 'lantern') {
    ctx.strokeStyle = '#4a3728'; ctx.lineWidth = 5;
    ctx.beginPath(); ctx.moveTo(0, 16); ctx.lineTo(0, -26); ctx.stroke();
    const glow = ctx.createRadialGradient(0, -34, 2, 0, -34, 34);
    glow.addColorStop(0, 'rgba(255,211,42,0.75)'); glow.addColorStop(1, 'rgba(255,211,42,0)');
    ctx.fillStyle = glow; ctx.beginPath(); ctx.arc(0, -34, 34, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = d.hue > 0.5 ? '#ff6b35' : '#e84118';
    roundRect(ctx, -11, -48, 22, 28, 9); ctx.fill();
    ctx.fillStyle = '#ffd32a'; roundRect(ctx, -6, -43, 12, 18, 6); ctx.fill();
  } else {
    ctx.fillStyle = '#7f8c8d';
    ctx.beginPath();
    ctx.moveTo(-24, 14); ctx.lineTo(-14, -14); ctx.lineTo(8, -22); ctx.lineTo(26, 4); ctx.lineTo(18, 16);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.28)';
    ctx.beginPath(); ctx.moveTo(-14, -14); ctx.lineTo(8, -22); ctx.lineTo(10, -2); ctx.lineTo(-6, 2); ctx.closePath(); ctx.fill();
  }
  ctx.restore();
}

function drawPickups(ctx, world, time) {
  for (const box of world.boxes) {
    if (!box.active) continue;
    const bob = Math.sin(time * 3.2 + box.bob) * 5;
    ctx.save(); ctx.translate(box.x, box.y + bob); ctx.rotate(Math.sin(time * 2 + box.bob) * 0.16);
    ctx.fillStyle = 'rgba(0,0,0,0.25)';
    ctx.beginPath(); ctx.ellipse(3, 24 - bob, 21, 7, 0, 0, Math.PI * 2); ctx.fill();
    const g = ctx.createLinearGradient(-20, -20, 20, 20);
    g.addColorStop(0, '#a55eea'); g.addColorStop(0.5, '#fd79a8'); g.addColorStop(1, '#fdcb6e');
    ctx.fillStyle = g; roundRect(ctx, -20, -20, 40, 40, 9); ctx.fill();
    ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 3.4; roundRect(ctx, -20, -20, 40, 40, 9); ctx.stroke();
    ctx.fillStyle = '#ffffff'; ctx.font = '900 27px system-ui, sans-serif';
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText('?', 0, 2);
    ctx.restore();
  }
  for (const m of world.mangoes) {
    if (m.taken) continue;
    const bob = Math.sin(time * 3.6 + m.bob) * 3.5;
    ctx.save(); ctx.translate(m.x, m.y + bob);
    ctx.fillStyle = 'rgba(0,0,0,0.2)';
    ctx.beginPath(); ctx.ellipse(2, 15 - bob, 13, 5, 0, 0, Math.PI * 2); ctx.fill();
    const g = ctx.createRadialGradient(-4, -6, 2, 0, 0, 16);
    g.addColorStop(0, '#ffeaa7'); g.addColorStop(0.55, '#f9ca24'); g.addColorStop(1, '#e67e22');
    ctx.fillStyle = g;
    ctx.beginPath(); ctx.ellipse(0, 0, 13, 15, 0.4, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#27ae60';
    ctx.beginPath(); ctx.ellipse(6, -14, 8, 4, -0.6, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
  }
}

function drawSlicks(ctx, world, time) {
  for (const s of world.slicks) {
    ctx.save(); ctx.translate(s.x, s.y);
    ctx.fillStyle = 'rgba(160,32,24,0.88)';
    ctx.beginPath();
    for (let i = 0; i <= 9; i++) {
      const a = i / 9 * Math.PI * 2;
      const r = 24 + Math.sin(a * 3 + s.x) * 7;
      const x = Math.cos(a) * r, y = Math.sin(a) * r * 0.78;
      if (i === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
    }
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = 'rgba(255,120,90,0.8)';
    ctx.beginPath(); ctx.ellipse(-6, -5, 10, 5, -0.5, 0, Math.PI * 2); ctx.fill();
    ctx.font = '15px system-ui'; ctx.textAlign = 'center';
    ctx.fillText('🌶️', 8, 6 + Math.sin(time * 5 + s.x) * 1.5);
    ctx.restore();
  }
}

export function drawKart(ctx, kart, time, isPlayer) {
  // Skid marks first, under everything.
  ctx.save();
  for (const s of kart.skid) {
    ctx.fillStyle = `rgba(18,18,24,${Math.max(0, s.a)})`;
    ctx.beginPath(); ctx.arc(s.x, s.y, 5.5, 0, Math.PI * 2); ctx.fill();
  }
  ctx.restore();

  ctx.save();
  ctx.translate(kart.x, kart.y);
  // Shadow stays put while the kart spins above it.
  ctx.fillStyle = 'rgba(0,0,0,0.30)';
  ctx.beginPath(); ctx.ellipse(5, 13, 34, 17, kart.angle, 0, Math.PI * 2); ctx.fill();
  ctx.rotate(kart.angle + kart.spinAngle);

  const boosting = kart.boostTime > 0 || kart.cometTime > 0;
  if (boosting) {
    const flick = 26 + Math.sin(time * 42 + kart.slot * 3) * 9 + Math.random() * 7;
    const flame = ctx.createLinearGradient(-26, 0, -26 - flick - 22, 0);
    flame.addColorStop(0, '#ffffff'); flame.addColorStop(0.3, '#ffd32a');
    flame.addColorStop(0.65, '#ff6b35'); flame.addColorStop(1, 'rgba(232,65,24,0)');
    ctx.fillStyle = flame;
    ctx.beginPath();
    ctx.moveTo(-24, -10); ctx.lineTo(-26 - flick - 24, 0); ctx.lineTo(-24, 10);
    ctx.closePath(); ctx.fill();
  }
  if (kart.drifting) {
    const chargeColor = kart.driftCharge > 0.85 ? '#f9ca24' : kart.driftCharge > 0.4 ? '#54a0ff' : '#dfe6e9';
    ctx.fillStyle = chargeColor;
    for (let i = 0; i < 5; i++) {
      const a = Math.PI + (Math.random() - 0.5) * 1.1;
      const r = 26 + Math.random() * 18;
      ctx.beginPath(); ctx.arc(Math.cos(a) * r, Math.sin(a) * r * 0.7 + (i % 2 ? 13 : -13), 2.6, 0, Math.PI * 2); ctx.fill();
    }
  }

  // Wheels (front pair steers).
  const wheel = (x, y, steer) => {
    ctx.save(); ctx.translate(x, y); ctx.rotate(steer);
    ctx.fillStyle = '#16181f'; roundRect(ctx, -10, -6.5, 20, 13, 5); ctx.fill();
    ctx.fillStyle = '#57606f'; ctx.beginPath(); ctx.arc(0, 0, 4.6, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = '#dfe6e9'; ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(Math.cos(kart.wheelSpin) * 4, Math.sin(kart.wheelSpin) * 4);
    ctx.lineTo(-Math.cos(kart.wheelSpin) * 4, -Math.sin(kart.wheelSpin) * 4);
    ctx.stroke();
    ctx.restore();
  };
  wheel(17, -19, kart.steerVis); wheel(17, 19, kart.steerVis);
  wheel(-17, -20, 0); wheel(-17, 20, 0);

  // Body: nose cone, side pods, seat, spoiler — colour-coded per driver.
  ctx.fillStyle = kart.body;
  ctx.beginPath();
  ctx.moveTo(34, 0); ctx.quadraticCurveTo(30, -15, 12, -16);
  ctx.lineTo(-14, -17); ctx.quadraticCurveTo(-28, -16, -28, -6);
  ctx.lineTo(-28, 6); ctx.quadraticCurveTo(-28, 16, -14, 17);
  ctx.lineTo(12, 16); ctx.quadraticCurveTo(30, 15, 34, 0);
  ctx.closePath(); ctx.fill();
  ctx.strokeStyle = 'rgba(0,0,0,0.35)'; ctx.lineWidth = 2.4; ctx.stroke();
  ctx.fillStyle = kart.trim;
  ctx.beginPath();
  ctx.moveTo(34, 0); ctx.quadraticCurveTo(28, -9, 14, -10); ctx.lineTo(6, 0);
  ctx.lineTo(14, 10); ctx.quadraticCurveTo(28, 9, 34, 0);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.85)';
  ctx.font = '900 13px system-ui, sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillText(String(kart.slot + 1), 17, 1);
  // Seat + driver with helmet and visor.
  ctx.fillStyle = '#2f3542'; roundRect(ctx, -18, -12, 22, 24, 7); ctx.fill();
  ctx.fillStyle = kart.trim; roundRect(ctx, -13, -10, 13, 20, 6); ctx.fill();
  ctx.fillStyle = kart.helmet;
  ctx.beginPath(); ctx.arc(-3, 0, 10.5, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = 'rgba(0,0,0,0.3)'; ctx.lineWidth = 1.8; ctx.stroke();
  ctx.fillStyle = kart.body;
  ctx.beginPath(); ctx.arc(-3, 0, 10.5, -0.65, 0.65); ctx.lineTo(-3, 0); ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#1e272e';
  ctx.beginPath(); ctx.ellipse(4.5, 0, 4.6, 7.4, 0, 0, Math.PI * 2); ctx.fill();
  // Spoiler.
  ctx.fillStyle = kart.trim; roundRect(ctx, -33, -19, 9, 38, 4); ctx.fill();
  ctx.strokeStyle = 'rgba(0,0,0,0.35)'; ctx.lineWidth = 2; roundRect(ctx, -33, -19, 9, 38, 4); ctx.stroke();

  if (kart.shieldTime > 0) {
    const pulse = 1 + Math.sin(time * 6) * 0.05;
    ctx.strokeStyle = 'rgba(84,160,255,0.9)'; ctx.lineWidth = 3.4;
    ctx.fillStyle = 'rgba(84,160,255,0.16)';
    ctx.beginPath(); ctx.arc(0, 0, 42 * pulse, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    ctx.fillStyle = 'rgba(255,255,255,0.75)';
    ctx.beginPath(); ctx.ellipse(-16, -20, 11, 5.5, -0.7, 0, Math.PI * 2); ctx.fill();
  }
  if (kart.cometTime > 0) {
    ctx.strokeStyle = 'rgba(249,202,36,0.95)'; ctx.lineWidth = 4;
    ctx.beginPath(); ctx.arc(0, 0, 40 + Math.sin(time * 10) * 3, 0, Math.PI * 2); ctx.stroke();
    ctx.font = '19px system-ui'; ctx.fillText('☄️', 0, -44);
  }
  if (kart.slowTime > 0) {
    ctx.font = '17px system-ui'; ctx.fillText('🌧️', 0, -42 + Math.sin(time * 8) * 2);
  }
  if (kart.spinTime > 0) {
    ctx.font = '16px system-ui';
    for (let i = 0; i < 3; i++) {
      const a = time * 9 + i * 2.1;
      ctx.fillText('★', Math.cos(a) * 24, -30 + Math.sin(a) * 6);
    }
  }
  ctx.restore();

  // Name plate: yours in gold, rivals in white — readable in the pack.
  ctx.save();
  ctx.translate(kart.x, kart.y - 46);
  ctx.font = '800 13px system-ui, sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  const label = isPlayer ? '▼ YOU' : kart.name;
  const w = ctx.measureText(label).width + 16;
  ctx.fillStyle = isPlayer ? 'rgba(249,202,36,0.95)' : 'rgba(20,22,34,0.72)';
  roundRect(ctx, -w / 2, -11, w, 22, 11); ctx.fill();
  ctx.fillStyle = isPlayer ? '#2f2400' : '#ffffff';
  ctx.fillText(label, 0, 1);
  ctx.restore();
}

export function drawRockets(ctx, world, time) {
  for (const r of world.rockets) {
    for (const t of r.trail) {
      ctx.fillStyle = `rgba(255,140,60,${Math.max(0, t.a)})`;
      ctx.beginPath(); ctx.arc(t.x, t.y, 7 * Math.max(0, t.a) + 2, 0, Math.PI * 2); ctx.fill();
    }
    ctx.save(); ctx.translate(r.x, r.y); ctx.rotate(r.angle);
    ctx.fillStyle = '#e84118';
    ctx.beginPath();
    ctx.moveTo(24, 0); ctx.quadraticCurveTo(8, -10, -14, -7);
    ctx.quadraticCurveTo(-22, 0, -14, 7); ctx.quadraticCurveTo(8, 10, 24, 0);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#27ae60';
    ctx.beginPath(); ctx.ellipse(-17, 0, 7, 5, 0, 0, Math.PI * 2); ctx.fill();
    const flick = 14 + Math.sin(time * 46) * 6;
    ctx.fillStyle = '#ffd32a';
    ctx.beginPath(); ctx.moveTo(-20, -5); ctx.lineTo(-20 - flick, 0); ctx.lineTo(-20, 5); ctx.closePath(); ctx.fill();
    ctx.restore();
  }
}

export function drawParticles(ctx, particles) {
  for (const p of particles) {
    ctx.save();
    ctx.globalAlpha = Math.max(0, Math.min(1, p.life));
    ctx.translate(p.x, p.y); ctx.rotate(p.rot);
    ctx.fillStyle = p.color;
    if (p.shape === 'rect') ctx.fillRect(-p.size / 2, -p.size / 4, p.size, p.size / 2);
    else { ctx.beginPath(); ctx.arc(0, 0, p.size / 2, 0, Math.PI * 2); ctx.fill(); }
    ctx.restore();
  }
}

export function burst(particles, x, y, colors, count = 22, power = 230) {
  for (let i = 0; i < count; i++) {
    const a = Math.random() * Math.PI * 2;
    const sp = power * (0.3 + Math.random() * 0.9);
    particles.push({
      x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - 60,
      life: 0.7 + Math.random() * 0.7, size: 5 + Math.random() * 8,
      color: colors[i % colors.length], rot: Math.random() * Math.PI,
      vr: (Math.random() - 0.5) * 14, shape: Math.random() > 0.45 ? 'rect' : 'dot',
    });
  }
}

export function stepParticles(particles, dt) {
  for (const p of particles) {
    p.x += p.vx * dt; p.y += p.vy * dt;
    p.vy += 330 * dt; p.vx *= (1 - dt * 1.4);
    p.rot += p.vr * dt; p.life -= dt;
  }
  return particles.filter((p) => p.life > 0);
}
