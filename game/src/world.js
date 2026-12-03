// Cinder Loop GP — the world: the circuit, the cars, the physics and the
// race rules. Nothing here draws; render.js reads this state, and main.js
// steps it at a fixed 60 Hz.

import { CAR, FIELD, RACE, TRACK } from './config.js';
import { mulberry32, range } from './random.js';

export const EVENT_NONE = 0;
export const EVENT_LAP = 1;
export const EVENT_FINISH = 2;
export const EVENT_OFFTRACK = 4;

/** Build the closed centreline: a loop whose radius is modulated by smooth waves. */
function buildCentreline() {
  const points = [];
  for (let i = 0; i < TRACK.samples; i += 1) {
    const t = (i / TRACK.samples) * Math.PI * 2;
    let r = TRACK.baseRadius;
    for (const [freq, amp, phase] of TRACK.waves) r *= 1 + amp * Math.sin(freq * t + phase);
    points.push({
      x: TRACK.centerX + Math.cos(t) * r * 1.32,
      y: TRACK.centerY + Math.sin(t) * r * 0.94,
      nx: 0,
      ny: 0,
      curve: 0,
    });
  }
  const n = points.length;
  for (let i = 0; i < n; i += 1) {
    const prev = points[(i - 1 + n) % n];
    const next = points[(i + 1) % n];
    let tx = next.x - prev.x;
    let ty = next.y - prev.y;
    const len = Math.hypot(tx, ty) || 1;
    tx /= len;
    ty /= len;
    points[i].nx = -ty;
    points[i].ny = tx;
    const p2 = points[(i + 2) % n];
    const a1 = Math.atan2(next.y - points[i].y, next.x - points[i].x);
    const a2 = Math.atan2(p2.y - next.y, p2.x - next.x);
    let d = a2 - a1;
    while (d > Math.PI) d -= Math.PI * 2;
    while (d < -Math.PI) d += Math.PI * 2;
    points[i].curve = Math.min(1, Math.abs(d) / 0.09);
  }
  return points;
}

/** Scenery that must keep off the asphalt: seeded blobs of grass and trees. */
function buildDecor(rng, points) {
  const decor = [];
  let guard = 0;
  while (decor.length < 90 && guard < 3000) {
    guard += 1;
    const x = range(rng, 30, FIELD.width - 30);
    const y = range(rng, 30, FIELD.height - 30);
    let nearest = Infinity;
    for (let i = 0; i < points.length; i += 4) {
      const d = Math.hypot(points[i].x - x, points[i].y - y);
      if (d < nearest) nearest = d;
    }
    if (nearest < TRACK.halfWidth + 30) continue;
    decor.push({ x, y, r: range(rng, 7, 20), kind: rng() < 0.55 ? 'tree' : 'patch', shade: rng() });
  }
  return decor;
}

function makeCar(isPlayer, gridSlot, rng) {
  return {
    isPlayer,
    gridSlot,
    x: 0,
    y: 0,
    angle: 0,
    speed: 0,
    progress: 0,
    lastIndex: 0,
    lap: 1,
    lapStart: 0,
    lastLap: 0,
    bestLap: 0,
    finished: false,
    finishTime: 0,
    offTrack: false,
    skill: isPlayer ? 1 : range(rng, 0.865, 0.955),
    offset: isPlayer ? 0 : range(rng, -20, 20),
    wobble: range(rng, 0, Math.PI * 2),
    dust: 0,
  };
}

export function createWorld(seed) {
  const rng = mulberry32(seed);
  const points = buildCentreline();
  const world = {
    points,
    decor: buildDecor(rng, points),
    cars: [],
    time: 0,
    player: null,
    reset() {
      this.time = 0;
      this.cars = [];
      const total = RACE.rivals + 1;
      for (let slot = 0; slot < total; slot += 1) {
        const car = makeCar(slot === 0, slot, rng);
        // Grid: two columns just behind the start line (index 0).
        const back = 5 + Math.floor(slot / 2) * 9;
        const idx = (TRACK.samples - back) % TRACK.samples;
        const p = points[idx];
        const side = slot % 2 === 0 ? -1 : 1;
        car.x = p.x + p.nx * side * 20;
        car.y = p.y + p.ny * side * 20;
        const next = points[(idx + 1) % TRACK.samples];
        car.angle = Math.atan2(next.y - p.y, next.x - p.x);
        car.lastIndex = idx;
        car.progress = -back;
        car.lapStart = 0;
        this.cars.push(car);
        if (car.isPlayer) this.player = car;
      }
    },
  };
  world.reset();
  return world;
}

/** Nearest centreline sample to (x, y), searched around a hint index. */
export function nearestPoint(world, x, y, hint) {
  const pts = world.points;
  const n = pts.length;
  let best = hint;
  let bestD = Infinity;
  for (let k = -46; k <= 46; k += 1) {
    const i = (hint + k + n * 2) % n;
    const d = (pts[i].x - x) ** 2 + (pts[i].y - y) ** 2;
    if (d < bestD) {
      bestD = d;
      best = i;
    }
  }
  const p = pts[best];
  const lateral = (x - p.x) * p.nx + (y - p.y) * p.ny;
  return { index: best, dist: Math.sqrt(bestD), lateral };
}

/** Driving controls for a computer car (also the screenshot autopilot). */
export function aiControls(world, car, skillBoost = 0) {
  const near = nearestPoint(world, car.x, car.y, car.lastIndex);
  const pts = world.points;
  const n = pts.length;
  const look = Math.round(7 + Math.abs(car.speed) * 0.055);
  const targetIdx = (near.index + look) % n;
  const tp = pts[targetIdx];
  const wob = Math.sin(world.time * 0.7 + car.wobble) * 5;
  const tx = tp.x + tp.nx * (car.offset + wob);
  const ty = tp.y + tp.ny * (car.offset + wob);
  let diff = Math.atan2(ty - car.y, tx - car.x) - car.angle;
  while (diff > Math.PI) diff -= Math.PI * 2;
  while (diff < -Math.PI) diff += Math.PI * 2;
  const steer = Math.max(-1, Math.min(1, diff * 2.4));
  const curve = pts[(near.index + look + 6) % n].curve;
  const skill = Math.min(1.02, car.skill + skillBoost);
  const targetSpeed = CAR.maxSpeed * skill * (1 - 0.52 * curve);
  return {
    steer,
    throttle: car.speed < targetSpeed ? 1 : 0,
    brake: car.speed > targetSpeed * 1.14 ? 1 : 0,
  };
}

function stepCar(world, car, controls, dt) {
  const turnAuthority = 0.3 + 0.7 * Math.min(1, Math.abs(car.speed) / 170);
  if (car.speed !== 0) {
    car.angle += controls.steer * CAR.turnRate * turnAuthority * dt * (car.speed < 0 ? -1 : 1);
  }
  if (controls.throttle) car.speed += CAR.accel * dt;
  if (controls.brake) {
    car.speed -= (car.speed > 4 ? CAR.brake : CAR.reverse) * dt;
    if (car.speed < -CAR.maxSpeed * 0.32) car.speed = -CAR.maxSpeed * 0.32;
  }
  car.speed -= car.speed * CAR.drag * dt;
  if (!controls.throttle && !controls.brake) {
    const s = Math.sign(car.speed);
    car.speed -= s * Math.min(Math.abs(car.speed), CAR.rollDrag * dt);
  }
  const near = nearestPoint(world, car.x, car.y, car.lastIndex);
  car.offTrack = near.dist > TRACK.halfWidth - 6;
  if (car.offTrack) {
    car.speed -= car.speed * CAR.grassDrag * dt;
    if (car.speed > CAR.grassMaxSpeed) car.speed = Math.max(CAR.grassMaxSpeed, car.speed - 320 * dt);
    car.dust = Math.min(1, car.dust + dt * 5);
  } else {
    car.dust = Math.max(0, car.dust - dt * 3);
  }
  if (car.speed > CAR.maxSpeed) car.speed = CAR.maxSpeed;
  car.x += Math.cos(car.angle) * car.speed * dt;
  car.y += Math.sin(car.angle) * car.speed * dt;
  car.x = Math.max(14, Math.min(FIELD.width - 14, car.x));
  car.y = Math.max(14, Math.min(FIELD.height - 14, car.y));

  // Progress: unwrap the centreline index so laps count themselves.
  const n = world.points.length;
  let delta = near.index - car.lastIndex;
  if (delta > n / 2) delta -= n;
  if (delta < -n / 2) delta += n;
  car.lastIndex = near.index;
  const before = car.progress;
  car.progress += delta;
  car.lap = Math.max(1, Math.min(RACE.laps, Math.floor(car.progress / n) + 1));
  let events = car.offTrack && Math.abs(car.speed) > 30 ? EVENT_OFFTRACK : EVENT_NONE;
  const lapBefore = Math.floor(before / n);
  const lapAfter = Math.floor(car.progress / n);
  if (lapAfter > lapBefore && !car.finished) {
    if (lapAfter >= 1) {
      // A full lap is done (the first crossing of the line, lapAfter 0,
      // only starts the lap clock: the grid sits behind the line).
      car.lastLap = world.time - car.lapStart;
      if (car.bestLap === 0 || car.lastLap < car.bestLap) car.bestLap = car.lastLap;
      events |= EVENT_LAP;
    }
    car.lapStart = world.time;
  }
  if (!car.finished && car.progress >= RACE.laps * n) {
    car.finished = true;
    car.finishTime = world.time;
    events |= EVENT_FINISH;
  }
  return events;
}

/** Advance the whole race one fixed step. Returns the player's events. */
export function stepWorld(world, playerControls, dt) {
  world.time += dt;
  let playerEvents = EVENT_NONE;
  // A gentle rubber band keeps the pack together: trailing rivals gain a
  // little skill, runaway leaders lose a little.
  const lead = Math.max(...world.cars.map((c) => c.progress));
  for (const car of world.cars) {
    let controls = playerControls;
    if (!car.isPlayer) {
      const boost = Math.max(-0.03, Math.min(0.05, (lead - car.progress) / TRACK.samples / RACE.laps * 0.09));
      controls = aiControls(world, car, boost);
    }
    const events = stepCar(world, car, controls, dt);
    if (car.isPlayer) playerEvents = events;
  }
  // Car-to-car contact: push apart, scrub a little speed.
  const cars = world.cars;
  for (let i = 0; i < cars.length; i += 1) {
    for (let j = i + 1; j < cars.length; j += 1) {
      const a = cars[i];
      const b = cars[j];
      const dx = b.x - a.x;
      const dy = b.y - a.y;
      const d = Math.hypot(dx, dy);
      if (d > 0.01 && d < 27) {
        const push = ((27 - d) / 2) * 0.8;
        const ux = dx / d;
        const uy = dy / d;
        a.x -= ux * push;
        a.y -= uy * push;
        b.x += ux * push;
        b.y += uy * push;
        a.speed *= 0.985;
        b.speed *= 0.985;
      }
    }
  }
  return playerEvents;
}

/** Cars ordered by race position (progress, then finish time). */
export function standings(world) {
  return [...world.cars].sort((a, b) => {
    if (a.finished && b.finished) return a.finishTime - b.finishTime;
    if (a.finished) return -1;
    if (b.finished) return 1;
    return b.progress - a.progress;
  });
}

export function playerPosition(world) {
  return standings(world).indexOf(world.player) + 1;
}
