// Cinder Loop GP — every tuning number and colour in one place.
// The playfield is a fixed 1280x720 logical area; the renderer scales it to
// the window, so no rule below depends on the screen size.

export const FIELD = { width: 1280, height: 720 };

/** The simulation's fixed step, in seconds: 60 updates a second at any display rate. */
export const STEP = 1 / 60;

/** The circuit: a closed loop sampled into this many centreline points. */
export const TRACK = {
  samples: 260,
  halfWidth: 47,
  // Radius modulation of the loop, as [frequency, amplitude, phase] waves.
  waves: [
    [2, 0.16, 0.4],
    [3, 0.11, 2.1],
    [5, 0.055, 4.0],
  ],
  baseRadius: 252,
  centerX: 640,
  centerY: 356,
};

export const CAR = {
  length: 34,
  width: 17,
  accel: 265,
  brake: 380,
  reverse: 90,
  drag: 0.55,
  rollDrag: 26,
  maxSpeed: 342,
  grassMaxSpeed: 104,
  grassDrag: 2.4,
  turnRate: 2.65,
  grip: 0.86,
};

export const RACE = {
  laps: 3,
  rivals: 3,
  countdown: 3.2,
};

/** Display conversion: logical px/s to the speedometer's km/h. */
export const KMH = 0.62;

export const PALETTE = {
  grass: '#3e7d3a',
  grassDark: '#356e31',
  grassLight: '#478a41',
  asphalt: '#3a3f47',
  asphaltEdge: '#2e3238',
  curbRed: '#d84a3a',
  curbWhite: '#f2efe6',
  lineWhite: '#e8e6da',
  sand: '#c9b078',
  player: '#ffb400',
  playerDark: '#c77f00',
  rivals: ['#e84e6d', '#39c2d7', '#b07fe8'],
  rivalsDark: ['#b02a45', '#1f8ea3', '#7d4fc0'],
  panel: 'rgba(12,16,22,0.72)',
  panelEdge: 'rgba(255,255,255,0.14)',
  text: '#f4f6f8',
  muted: '#aeb8c2',
  accent: '#ffb400',
  good: '#57d977',
  bad: '#ff6b57',
};

export const FONT = 'system-ui, -apple-system, "Segoe UI", sans-serif';

/** Where the best race time is kept between visits (this browser only). */
export const BEST_KEY = 'cinder-loop-gp.best';
