// Cinder Loop GP — boot, the fixed-step loop, the screen state machine and
// the (tiny, generated) sound. The game itself lives in world.js/render.js.

import { FIELD, RACE, STEP } from './config.js';
import { attachInput, input, take } from './input.js';
import { createWorld, playerPosition, stepWorld, EVENT_FINISH, EVENT_LAP } from './world.js';
import { draw, formatTime, SCREEN_COUNT, SCREEN_OVER, SCREEN_PLAY, SCREEN_TITLE } from './render.js';
import { stageShot } from './shots.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const status = document.getElementById('status');
canvas.width = FIELD.width;
canvas.height = FIELD.height;

const params = new URLSearchParams(location.search);
const seed = Number(params.get('seed') ?? '1') || 1;
const world = createWorld(seed);

// --- sound: one oscillator for the engine, short beeps for the beats ----
const sfx = {
  ctx: null,
  osc: null,
  ensure() {
    if (this.ctx) return;
    try {
      this.ctx = new (window.AudioContext || window.webkitAudioContext)();
      this.osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      gain.gain.value = 0.0;
      this.gain = gain;
      this.osc.type = 'sawtooth';
      this.osc.frequency.value = 60;
      this.osc.connect(gain).connect(this.ctx.destination);
      this.osc.start();
    } catch {
      this.ctx = null;
    }
  },
  beep(freq, dur = 0.12) {
    if (!this.ctx) return;
    const o = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    o.type = 'square';
    o.frequency.value = freq;
    g.gain.setValueAtTime(0.05, this.ctx.currentTime);
    g.gain.exponentialRampToValueAtTime(0.001, this.ctx.currentTime + dur);
    o.connect(g).connect(this.ctx.destination);
    o.start();
    o.stop(this.ctx.currentTime + dur);
  },
  engine(speedRatio, running) {
    if (!this.ctx || !this.osc) return;
    const t = this.ctx.currentTime;
    this.osc.frequency.setTargetAtTime(55 + speedRatio * 165, t, 0.08);
    this.gain.gain.setTargetAtTime(running ? 0.016 + speedRatio * 0.02 : 0.0, t, 0.1);
  },
};

// --- screens -------------------------------------------------------------
const view = { screen: SCREEN_TITLE, countText: '', toast: '', toastUntil: 0, now: 0 };
let countT = 0;
let finishT = -1;
let lastCount = 4;

function startRace() {
  world.reset();
  view.screen = SCREEN_COUNT;
  countT = 0;
  finishT = -1;
  lastCount = 4;
  sfx.ensure();
}

function playerControls() {
  return {
    throttle: input.up ? 1 : 0,
    brake: input.down ? 1 : 0,
    steer: (input.right ? 1 : 0) - (input.left ? 1 : 0),
  };
}

function announce() {
  const p = world.player;
  status.textContent = `Lap ${p.lap} of ${RACE.laps}, position ${playerPosition(world)} of ${world.cars.length}, speed ${Math.round(Math.abs(p.speed) * 0.62)} kilometres per hour.`;
}

function step(dt) {
  view.now += dt;
  if (view.screen === SCREEN_TITLE) {
    if (take('startPressed')) startRace();
    return;
  }
  if (view.screen === SCREEN_OVER) {
    sfx.engine(0, false);
    if (take('restartPressed')) startRace();
    return;
  }
  if (view.screen === SCREEN_COUNT) {
    countT += dt;
    const left = RACE.countdown - countT;
    const shown = left > 0.45 ? Math.ceil(left - 0.45) : 0;
    view.countText = shown > 0 ? String(shown) : 'GO!';
    if (shown !== lastCount && shown > 0) {
      sfx.beep(440, 0.1);
      lastCount = shown;
    }
    if (left <= 0) {
      view.screen = SCREEN_PLAY;
      sfx.beep(880, 0.22);
    }
    return;
  }
  // SCREEN_PLAY
  const events = stepWorld(world, playerControls(), dt);
  sfx.engine(Math.abs(world.player.speed) / 342, true);
  if (events & EVENT_LAP && !world.player.finished) {
    const p = world.player;
    view.toast = p.lap >= RACE.laps ? `FINAL LAP!  ${formatTime(p.lastLap)}` : `LAP ${p.lap}  ·  ${formatTime(p.lastLap)}`;
    view.toastUntil = view.now + 2.2;
    sfx.beep(660, 0.14);
  }
  if (events & EVENT_FINISH) {
    view.toast = 'FINISH!';
    view.toastUntil = view.now + 2.5;
    finishT = view.now;
    sfx.beep(990, 0.3);
  }
  if (finishT >= 0 && view.now - finishT > 1.6) {
    view.screen = SCREEN_OVER;
    try {
      const best = Number(localStorage.getItem('cinder-loop-gp.best') ?? 0);
      if (!best || world.player.finishTime < best) localStorage.setItem('cinder-loop-gp.best', String(world.player.finishTime));
    } catch { /* private mode: no best kept */ }
  }
  if (take('restartPressed')) startRace();
  announce();
}

// --- boot ------------------------------------------------------------------
attachInput(canvas);

if (params.has('shot')) {
  // A screenshot scene: stage it, draw one frame, and stop (no loop, no
  // sound) so a headless browser can capture exactly this frame.
  view.screen = stageShot(params.get('shot'), world);
  draw(ctx, world, view);
  window.__shotReady = true;
} else {
  let last = performance.now();
  let acc = 0;
  const frame = (now) => {
    acc += Math.min(0.1, (now - last) / 1000);
    last = now;
    while (acc >= STEP) {
      step(STEP);
      acc -= STEP;
    }
    draw(ctx, world, view);
    requestAnimationFrame(frame);
  };
  requestAnimationFrame(frame);
}
