// The screenshot scenes behind ?shot=start|play|end. Each one plays the real
// rules forward from a fresh world for a fixed number of steps, steered by an
// autopilot that flies the survey ship to the nearest uncharted site, brakes
// inside its ring to survey it, dodges asteroids it can see coming, and flies
// home to Meridian Station to refuel when the tank runs low — so the frame is
// what a short game really looks like, and the same seed always gives the same
// frame.
import { STEP, SHIP, STATION } from './config.js';
import { EVENT_COMPLETE, EVENT_OVER } from './world.js';
import { SCREEN_COMPLETE, SCREEN_OVER, SCREEN_PLAY, SCREEN_TITLE } from './render.js';

const START_SECONDS = 5;
const PLAY_SECONDS = 18;
const END_LIMIT_SECONDS = 600;
/** How far ahead, in seconds, the autopilot looks for an asteroid on a collision course. */
const DODGE_HORIZON = 0.7;
/** Inside this fraction of a site's ring the pilot brakes to hold still and survey. */
const SURVEY_HOLD = 0.75;
/** Fly home when fuel falls to this; leave the station once it is back above this. */
const FUEL_LOW = 45;
const FUEL_FULL = 85;

function clampThrust(x, y) {
  const m = Math.sqrt(x * x + y * y);
  if (m <= 1) return { x, y };
  return { x: x / m, y: y / m };
}

/**
 * The thrust that flies the ship toward `target` at `speed`, cancelling its
 * current velocity first so it can stop inside a survey ring, plus a push
 * away from any asteroid predicted to come close.
 */
function autopilot(state, refuelling) {
  const ship = state.ship;
  let target = null;
  let speed = 200;
  if (refuelling || state.fuel < FUEL_LOW) {
    target = STATION;
    // Fly home fast, but slow to docking speed on approach: docking needs
    // speed under 60 inside the ring, so arrive gently, not at full thrust.
    const dHome = Math.sqrt((STATION.x - ship.x) ** 2 + (STATION.y - ship.y) ** 2);
    speed = Math.min(220, Math.max(0, (dHome - 40) * 1.2));
  } else {
    let bestDist = Infinity;
    for (const site of state.sites) {
      if (site.surveyed) continue;
      const dx = site.x - ship.x;
      const dy = site.y - ship.y;
      const d = Math.sqrt(dx * dx + dy * dy);
      if (d < bestDist) {
        bestDist = d;
        target = site;
      }
    }
    if (target !== null && bestDist < target.radius * SURVEY_HOLD) speed = 0;
    else if (target !== null && bestDist < target.radius * 2) speed = 90;
  }
  if (target === null) return { x: 0, y: 0 };
  const dx = target.x - ship.x;
  const dy = target.y - ship.y;
  const d = Math.max(1, Math.sqrt(dx * dx + dy * dy));
  // Desired velocity toward the target, then the thrust that gets us there.
  let tx = (dx / d) * speed - ship.vx;
  let ty = (dy / d) * speed - ship.vy;
  // Dodge: push away from any asteroid that will come close in the next moment.
  for (const a of state.asteroids) {
    if (!a.active) continue;
    const px = a.x + a.vx * DODGE_HORIZON;
    const py = a.y + a.vy * DODGE_HORIZON;
    const adx = ship.x - px;
    const ady = ship.y - py;
    const ad = Math.sqrt(adx * adx + ady * ady);
    const danger = a.radius + SHIP.radius + 46;
    if (ad < danger && ad > 1) {
      const push = (1 - ad / danger) * 1.6;
      tx += (adx / ad) * push;
      ty += (ady / ad) * push;
    }
  }
  return clampThrust(tx, ty);
}

/**
 * Set `world` to the named scene (start, play or end; any other name is start)
 * and return the screen to draw over it and the best survey to show.
 */
export function stageShot(name, world) {
  world.reset();
  if (name !== 'play' && name !== 'end') {
    for (let index = 0; index < START_SECONDS / STEP; index += 1) {
      world.step(STEP, { x: 0, y: 0 }, true);
    }
    return { screen: SCREEN_TITLE, best: 0 };
  }
  const limit = name === 'end' ? END_LIMIT_SECONDS : PLAY_SECONDS;
  let refuelling = false;
  for (let index = 0; index < limit / STEP; index += 1) {
    const state = world.state;
    if (state.fuel < FUEL_LOW) refuelling = true;
    if (refuelling && state.fuel > FUEL_FULL) refuelling = false;
    const events = world.step(STEP, autopilot(state, refuelling), false);
    if (events & (EVENT_OVER | EVENT_COMPLETE)) break;
  }
  const state = world.state;
  if (state.complete) return { screen: SCREEN_COMPLETE, best: Math.round(state.data) };
  if (state.over) return { screen: SCREEN_OVER, best: Math.round(state.data) };
  return { screen: SCREEN_PLAY, best: Math.round(state.data) };
}
