// The screenshot scenes behind ?shot=start|play|end&seed=n. Each one plays
// the real rules forward from a fresh world with the autopilot driving the
// player's car, so the frame is what a real race looks like, and the same
// seed always gives the same frame.

import { STEP } from './config.js';
import { aiControls, stepWorld } from './world.js';
import { SCREEN_OVER, SCREEN_PLAY, SCREEN_TITLE } from './render.js';

function drive(world, seconds, boost) {
  const steps = Math.round(seconds / STEP);
  for (let i = 0; i < steps; i += 1) {
    stepWorld(world, aiControls(world, world.player, boost), STEP);
    if (world.player.finished) break;
  }
}

/** Set `world` to the named scene and return the screen to draw over it. */
export function stageShot(name, world) {
  world.reset();
  if (name === 'play') {
    drive(world, 15, 0.05);
    return SCREEN_PLAY;
  }
  if (name === 'end') {
    drive(world, 300, 0.09);
    return SCREEN_OVER;
  }
  // start: the grid rolls out a few car lengths so the title sits over a
  // living circuit, not a car park.
  drive(world, 1.6, 0);
  return SCREEN_TITLE;
}
