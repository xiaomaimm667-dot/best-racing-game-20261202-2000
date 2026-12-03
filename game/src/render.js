// Cinder Loop GP — all drawing. Reads the world, never changes it (beyond a
// per-world cache of the track's offset polylines).

import { CAR, FIELD, FONT, KMH, PALETTE, RACE, TRACK } from './config.js';
import { playerPosition, standings } from './world.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_COUNT = 'count';
export const SCREEN_PLAY = 'play';
export const SCREEN_OVER = 'over';

const RIVAL_NAMES = ['VEX', 'MIRA', 'ORO'];

export function carName(car) {
  return car.isPlayer ? 'YOU' : RIVAL_NAMES[(car.gridSlot - 1) % RIVAL_NAMES.length];
}

export function carColour(car) {
  return car.isPlayer ? PALETTE.player : PALETTE.rivals[(car.gridSlot - 1) % PALETTE.rivals.length];
}

export function carDark(car) {
  return car.isPlayer ? PALETTE.playerDark : PALETTE.rivalsDark[(car.gridSlot - 1) % PALETTE.rivalsDark.length];
}

/** Seconds as m:ss.t (tenths are all a race clock needs). */
export function formatTime(sec) {
  if (!sec || sec <= 0) return '--:--.-';
  const m = Math.floor(sec / 60);
  const s = sec - m * 60;
  return `${m}:${s < 10 ? '0' : ''}${s.toFixed(1)}`;
}

const trackCache = new WeakMap();

function offsetLines(world) {
  let lines = trackCache.get(world);
  if (lines) return lines;
  const pts = world.points;
  const mk = (off) => pts.map((p) => ({ x: p.x + p.nx * off, y: p.y + p.ny * off }));
  lines = { left: mk(TRACK.halfWidth), right: mk(-TRACK.halfWidth), leftIn: mk(TRACK.halfWidth - 4), rightIn: mk(-TRACK.halfWidth + 4) };
  trackCache.set(world, lines);
  return lines;
}

function path(ctx, pts, close = true) {
  ctx.beginPath();
  ctx.moveTo(pts[0].x, pts[0].y);
  for (let i = 1; i < pts.length; i += 1) ctx.lineTo(pts[i].x, pts[i].y);
  if (close) ctx.closePath();
}

function strokePts(ctx, pts, width, style) {
  ctx.lineWidth = width;
  ctx.strokeStyle = style;
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';
  path(ctx, pts);
  ctx.stroke();
}

function drawTrack(ctx, world) {
  ctx.fillStyle = PALETTE.grass;
  ctx.fillRect(0, 0, FIELD.width, FIELD.height);
  // Mowing stripes: broad diagonal bands of alternating grass shades.
  ctx.save();
  ctx.beginPath();
  ctx.rect(0, 0, FIELD.width, FIELD.height);
  ctx.clip();
  ctx.rotate(0);
  for (let i = -2; i < 12; i += 1) {
    if (i % 2 === 0) continue;
    ctx.fillStyle = 'rgba(255,255,255,0.045)';
    ctx.fillRect(i * 140 - 100, -80, 140, FIELD.height + 160);
  }
  ctx.restore();
  for (const d of world.decor) {
    if (d.kind === 'patch') {
      ctx.fillStyle = d.shade < 0.5 ? PALETTE.grassDark : PALETTE.grassLight;
      ctx.globalAlpha = 0.5;
      ctx.beginPath();
      ctx.ellipse(d.x, d.y, d.r * 1.7, d.r, d.shade * 3, 0, Math.PI * 2);
      ctx.fill();
      ctx.globalAlpha = 1;
    }
  }
  const lines = offsetLines(world);
  strokePts(ctx, world.points, TRACK.halfWidth * 2 + 12, PALETTE.asphaltEdge);
  strokePts(ctx, world.points, TRACK.halfWidth * 2, PALETTE.asphalt);
  // Curbs on the corners: short red/white blocks along both edges.
  const pts = world.points;
  for (let i = 0; i < pts.length; i += 2) {
    if (pts[i].curve < 0.22) continue;
    const a = pts[i];
    const b = pts[(i + 2) % pts.length];
    for (const side of [1, -1]) {
      ctx.strokeStyle = (i / 2) % 2 === 0 ? PALETTE.curbRed : PALETTE.curbWhite;
      ctx.lineWidth = 5;
      ctx.beginPath();
      ctx.moveTo(a.x + a.nx * side * (TRACK.halfWidth + 2), a.y + a.ny * side * (TRACK.halfWidth + 2));
      ctx.lineTo(b.x + b.nx * side * (TRACK.halfWidth + 2), b.y + b.ny * side * (TRACK.halfWidth + 2));
      ctx.stroke();
    }
  }
  strokePts(ctx, lines.leftIn, 2.5, PALETTE.lineWhite);
  strokePts(ctx, lines.rightIn, 2.5, PALETTE.lineWhite);
  for (const d of world.decor) {
    if (d.kind !== 'tree') continue;
    ctx.fillStyle = 'rgba(0,0,0,0.18)';
    ctx.beginPath();
    ctx.ellipse(d.x + 3, d.y + 4, d.r, d.r * 0.8, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = d.shade < 0.5 ? '#2c6128' : '#37702f';
    ctx.beginPath();
    ctx.arc(d.x, d.y, d.r, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.10)';
    ctx.beginPath();
    ctx.arc(d.x - d.r * 0.3, d.y - d.r * 0.3, d.r * 0.45, 0, Math.PI * 2);
    ctx.fill();
  }
  drawStartLine(ctx, world);
}

function drawStartLine(ctx, world) {
  const p = world.points[0];
  const cols = 8;
  const rows = 2;
  const cell = (TRACK.halfWidth * 2) / cols;
  const tangent = Math.atan2(world.points[1].y - world.points[TRACK.samples - 1].y, world.points[1].x - world.points[TRACK.samples - 1].x);
  ctx.save();
  ctx.translate(p.x, p.y);
  ctx.rotate(tangent);
  for (let r = 0; r < rows; r += 1) {
    for (let c = 0; c < cols; c += 1) {
      ctx.fillStyle = (r + c) % 2 === 0 ? '#15161a' : '#f4f2ea';
      ctx.fillRect(-cell * 0.9 + r * cell * 0.9, -TRACK.halfWidth + c * cell, cell * 0.9, cell);
    }
  }
  ctx.restore();
  // Gantry banner over the line.
  ctx.save();
  ctx.translate(p.x, p.y);
  ctx.rotate(tangent);
  ctx.fillStyle = '#20242c';
  ctx.fillRect(-4, -TRACK.halfWidth - 16, 8, 10);
  ctx.fillRect(-4, TRACK.halfWidth + 6, 8, 10);
  ctx.fillStyle = PALETTE.accent;
  ctx.fillRect(-46, -TRACK.halfWidth - 30, 92, 17);
  ctx.fillStyle = '#191408';
  ctx.font = `700 11px ${FONT}`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('CINDER LOOP', 0, -TRACK.halfWidth - 21);
  ctx.restore();
}

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function drawCar(ctx, car) {
  const { length: L, width: W } = CAR;
  ctx.save();
  ctx.translate(car.x, car.y);
  if (car.dust > 0.15) {
    ctx.fillStyle = `rgba(201,176,120,${0.35 * car.dust})`;
    for (const [ox, oy, r] of [[-L * 0.5, -W * 0.4, 7], [-L * 0.62, W * 0.3, 9], [-L * 0.4, W * 0.45, 5]]) {
      ctx.beginPath();
      ctx.arc(ox, oy, r, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  ctx.rotate(car.angle);
  ctx.fillStyle = 'rgba(0,0,0,0.30)';
  roundRect(ctx, -L / 2 + 2, -W / 2 + 3, L, W, 6);
  ctx.fill();
  ctx.fillStyle = '#15161a';
  for (const [wx, wy] of [[-L * 0.32, -W / 2 - 2], [L * 0.30, -W / 2 - 2], [-L * 0.32, W / 2 - 3], [L * 0.30, W / 2 - 3]]) {
    ctx.fillRect(wx - 4, wy, 9, 5);
  }
  ctx.fillStyle = carColour(car);
  roundRect(ctx, -L / 2, -W / 2, L, W, 6);
  ctx.fill();
  ctx.fillStyle = carDark(car);
  roundRect(ctx, -L / 2, -W / 2, L * 0.30, W, 5);
  ctx.fill();
  roundRect(ctx, L * 0.30, -W / 2, L * 0.20, W, 4);
  ctx.fill();
  ctx.fillStyle = '#20242c';
  roundRect(ctx, -L * 0.08, -W * 0.34, L * 0.30, W * 0.68, 4);
  ctx.fill();
  ctx.fillStyle = '#e8f4ff';
  ctx.fillRect(L * 0.44, -W * 0.36, 3, 4);
  ctx.fillRect(L * 0.44, W * 0.36 - 4, 3, 4);
  ctx.restore();
  if (car.isPlayer) {
    ctx.fillStyle = PALETTE.accent;
    ctx.beginPath();
    ctx.moveTo(car.x, car.y - 26);
    ctx.lineTo(car.x - 7, car.y - 36);
    ctx.lineTo(car.x + 7, car.y - 36);
    ctx.closePath();
    ctx.fill();
  }
}

function panel(ctx, x, y, w, h) {
  ctx.fillStyle = PALETTE.panel;
  roundRect(ctx, x, y, w, h, 10);
  ctx.fill();
  ctx.strokeStyle = PALETTE.panelEdge;
  ctx.lineWidth = 1;
  ctx.stroke();
}

function hudText(ctx, label, value, x, y, align = 'left') {
  ctx.textAlign = align;
  ctx.textBaseline = 'alphabetic';
  ctx.fillStyle = PALETTE.muted;
  ctx.font = `600 11px ${FONT}`;
  ctx.fillText(label, x, y);
  ctx.fillStyle = PALETTE.text;
  ctx.font = `700 21px ${FONT}`;
  ctx.fillText(value, x, y + 24);
}

function drawHud(ctx, world, view) {
  const player = world.player;
  panel(ctx, 18, 18, 300, 66);
  hudText(ctx, 'LAP', `${player.lap} / ${RACE.laps}`, 34, 42);
  hudText(ctx, 'POSITION', `${playerPosition(world)} / ${world.cars.length}`, 118, 42);
  hudText(ctx, 'TIME', formatTime(world.time), 216, 42);
  panel(ctx, 18, 96, 300, 40);
  ctx.textAlign = 'left';
  ctx.fillStyle = PALETTE.muted;
  ctx.font = `600 11px ${FONT}`;
  ctx.fillText('LAST', 34, 113);
  ctx.fillText('BEST', 150, 113);
  ctx.fillStyle = PALETTE.text;
  ctx.font = `700 15px ${FONT}`;
  ctx.fillText(formatTime(player.lastLap), 74, 114);
  ctx.fillText(formatTime(player.bestLap), 190, 114);

  // Speedometer.
  const kmh = Math.round(Math.abs(player.speed) * KMH);
  panel(ctx, FIELD.width - 190, FIELD.height - 104, 172, 86);
  ctx.textAlign = 'right';
  ctx.fillStyle = PALETTE.text;
  ctx.font = `800 44px ${FONT}`;
  ctx.fillText(String(kmh), FIELD.width - 58, FIELD.height - 44);
  ctx.fillStyle = PALETTE.muted;
  ctx.font = `600 12px ${FONT}`;
  ctx.fillText('km/h', FIELD.width - 30, FIELD.height - 44);
  ctx.fillStyle = PALETTE.accent;
  const frac = Math.min(1, Math.abs(player.speed) / CAR.maxSpeed);
  roundRect(ctx, FIELD.width - 174, FIELD.height - 34, 140 * frac, 6, 3);
  ctx.fill();

  drawMinimap(ctx, world);

  if (player.offTrack && view.screen === SCREEN_PLAY && !player.finished) {
    ctx.textAlign = 'center';
    ctx.fillStyle = PALETTE.bad;
    ctx.font = `800 26px ${FONT}`;
    ctx.fillText('OFF TRACK!', FIELD.width / 2, 64);
  }
  if (view.toast && view.toastUntil > view.now) {
    ctx.textAlign = 'center';
    ctx.fillStyle = PALETTE.text;
    ctx.font = `800 34px ${FONT}`;
    ctx.shadowColor = 'rgba(0,0,0,0.55)';
    ctx.shadowBlur = 12;
    ctx.fillText(view.toast, FIELD.width / 2, 120);
    ctx.shadowBlur = 0;
  }
}

function drawMinimap(ctx, world) {
  const w = 190;
  const h = 118;
  const x = 18;
  const y = FIELD.height - h - 18;
  panel(ctx, x, y, w, h);
  const sx = (v) => x + 14 + ((v - 130) / (FIELD.width - 260)) * (w - 28);
  const sy = (v) => y + 12 + ((v - 60) / (FIELD.height - 120)) * (h - 24);
  ctx.strokeStyle = 'rgba(255,255,255,0.55)';
  ctx.lineWidth = 3;
  ctx.lineJoin = 'round';
  ctx.beginPath();
  world.points.forEach((p, i) => {
    if (i === 0) ctx.moveTo(sx(p.x), sy(p.y));
    else ctx.lineTo(sx(p.x), sy(p.y));
  });
  ctx.closePath();
  ctx.stroke();
  for (const car of world.cars) {
    ctx.fillStyle = carColour(car);
    ctx.beginPath();
    ctx.arc(sx(car.x), sy(car.y), car.isPlayer ? 4 : 3, 0, Math.PI * 2);
    ctx.fill();
  }
}

function centreLines(ctx, lines, y0, gap = 34) {
  ctx.textAlign = 'center';
  lines.forEach(([text, font, colour], i) => {
    ctx.font = font;
    ctx.fillStyle = colour;
    ctx.fillText(text, FIELD.width / 2, y0 + i * gap);
  });
}

function drawTitle(ctx, world) {
  const grad = ctx.createLinearGradient(0, 0, 0, FIELD.height);
  grad.addColorStop(0, 'rgba(8,10,14,0.55)');
  grad.addColorStop(0.5, 'rgba(8,10,14,0.25)');
  grad.addColorStop(1, 'rgba(8,10,14,0.6)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, FIELD.width, FIELD.height);
  centreLines(ctx, [
    ['CINDER LOOP GP', `800 74px ${FONT}`, PALETTE.text],
    ['Three laps. Four cars. One very smug trophy.', `500 21px ${FONT}`, PALETTE.accent],
  ], 168, 84);
  panel(ctx, FIELD.width / 2 - 250, 300, 500, 128);
  centreLines(ctx, [
    ['ARROWS / WASD — drive      SPACE — brake is S, honestly', `600 15px ${FONT}`, PALETTE.text],
    ['Off the asphalt the grass eats your speed.', `500 15px ${FONT}`, PALETTE.muted],
    ['R — restart        ENTER / CLICK — race', `600 15px ${FONT}`, PALETTE.text],
  ], 338, 36);
  ctx.textAlign = 'center';
  ctx.fillStyle = PALETTE.good;
  ctx.font = `800 24px ${FONT}`;
  ctx.fillText('PRESS ENTER TO RACE', FIELD.width / 2, 500);
}

function drawCount(ctx, view) {
  ctx.fillStyle = 'rgba(8,10,14,0.25)';
  ctx.fillRect(0, 0, FIELD.width, FIELD.height);
  ctx.textAlign = 'center';
  ctx.fillStyle = PALETTE.text;
  ctx.font = `800 130px ${FONT}`;
  ctx.shadowColor = 'rgba(0,0,0,0.6)';
  ctx.shadowBlur = 18;
  ctx.fillText(view.countText, FIELD.width / 2, FIELD.height / 2 + 30);
  ctx.shadowBlur = 0;
  ctx.font = `700 22px ${FONT}`;
  ctx.fillStyle = PALETTE.accent;
  ctx.fillText('CINDER LOOP GP — 3 LAPS', FIELD.width / 2, FIELD.height / 2 + 84);
}

function drawOver(ctx, world) {
  ctx.fillStyle = 'rgba(8,10,14,0.55)';
  ctx.fillRect(0, 0, FIELD.width, FIELD.height);
  const rows = standings(world);
  const pos = rows.indexOf(world.player) + 1;
  const headline = pos === 1 ? 'YOU WIN THE CINDER LOOP!' : `FINISHED P${pos}`;
  centreLines(ctx, [
    [headline, `800 46px ${FONT}`, pos === 1 ? PALETTE.accent : PALETTE.text],
    [pos === 1 ? 'The smug trophy is yours.' : 'The trophy remains smug, and elsewhere.', `500 18px ${FONT}`, PALETTE.muted],
  ], 150, 58);
  const w = 520;
  const x = FIELD.width / 2 - w / 2;
  panel(ctx, x, 220, w, 62 + rows.length * 44);
  rows.forEach((car, i) => {
    const y = 258 + i * 44;
    ctx.textAlign = 'left';
    ctx.fillStyle = carColour(car);
    roundRect(ctx, x + 22, y - 17, 16, 16, 4);
    ctx.fill();
    ctx.fillStyle = PALETTE.text;
    ctx.font = `700 19px ${FONT}`;
    ctx.fillText(`P${i + 1}   ${carName(car)}`, x + 52, y);
    ctx.textAlign = 'right';
    ctx.font = `600 17px ${FONT}`;
    ctx.fillStyle = PALETTE.muted;
    const detail = car.finished ? formatTime(car.finishTime) : `best lap ${formatTime(car.bestLap)}`;
    ctx.fillText(detail, x + w - 22, y);
  });
  ctx.textAlign = 'center';
  ctx.fillStyle = PALETTE.good;
  ctx.font = `800 20px ${FONT}`;
  ctx.fillText('PRESS R TO RACE AGAIN', FIELD.width / 2, 220 + 62 + rows.length * 44 + 52);
}

/** Draw one whole frame. `view` carries the screen and transient messages. */
export function draw(ctx, world, view) {
  ctx.clearRect(0, 0, FIELD.width, FIELD.height);
  drawTrack(ctx, world);
  const ordered = [...world.cars].sort((a, b) => a.y - b.y);
  for (const car of ordered) drawCar(ctx, car);
  if (view.screen === SCREEN_TITLE) {
    drawTitle(ctx, world);
  } else if (view.screen === SCREEN_COUNT) {
    drawHud(ctx, world, view);
    drawCount(ctx, view);
  } else if (view.screen === SCREEN_PLAY) {
    drawHud(ctx, world, view);
  } else if (view.screen === SCREEN_OVER) {
    drawHud(ctx, world, view);
    drawOver(ctx, world);
  }
}
