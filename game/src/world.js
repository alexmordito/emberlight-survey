// The game's rules and state, with no drawing and no browser in it: the survey
// ship, the six sites, drifting asteroids, floating crystals, fuel, hull and the
// mission log. step() advances one fixed step and returns what happened as bit
// flags, so the caller can react without the world knowing about screens or
// sound. Nothing here allocates after createWorld returns.

import { ASTEROID, CRYSTAL, FIELD, POOL_ASTEROIDS, POOL_CRYSTALS, SHIP, SITES, STATION } from './config.js';

export const EVENT_SURVEYED = 1;
export const EVENT_CRYSTAL = 2;
export const EVENT_HIT = 4;
export const EVENT_DOCKED = 8;
export const EVENT_COMPLETE = 16;
export const EVENT_OVER = 32;

function dist(ax, ay, bx, by) {
  const dx = ax - bx;
  const dy = ay - by;
  return Math.sqrt(dx * dx + dy * dy);
}

export function createWorld(random) {
  const ship = { x: STATION.x, y: STATION.y, vx: 0, vy: 0, angle: -Math.PI / 2, thrusting: false };
  const asteroids = [];
  for (let i = 0; i < POOL_ASTEROIDS; i += 1) {
    asteroids.push({ active: false, x: 0, y: 0, vx: 0, vy: 0, radius: 12, spin: 0, angle: 0 });
  }
  const crystals = [];
  for (let i = 0; i < POOL_CRYSTALS; i += 1) {
    crystals.push({ active: false, x: 0, y: 0, pulse: 0 });
  }
  const sites = SITES.map((s) => ({ ...s, surveyed: false, progress: 0 }));
  const log = [];
  const state = {
    ship, asteroids, crystals, sites, log,
    fuel: SHIP.fuel, hull: SHIP.hull, crystalCount: 0, data: 0,
    surveyedCount: 0, elapsed: 0, asteroidTimer: ASTEROID.interval, crystalTimer: 2.0,
    docked: true, complete: false, over: false, overReason: '',
  };

  function pushLog(text) {
    log.push(text);
    if (log.length > 5) log.shift();
  }

  function reset() {
    ship.x = STATION.x;
    ship.y = STATION.y;
    ship.vx = 0;
    ship.vy = 0;
    ship.angle = -Math.PI / 2;
    ship.thrusting = false;
    for (const a of asteroids) a.active = false;
    for (const c of crystals) c.active = false;
    for (const s of sites) {
      s.surveyed = false;
      s.progress = 0;
    }
    log.length = 0;
    state.fuel = SHIP.fuel;
    state.hull = SHIP.hull;
    state.crystalCount = 0;
    state.data = 0;
    state.surveyedCount = 0;
    state.elapsed = 0;
    state.asteroidTimer = ASTEROID.interval;
    state.crystalTimer = 2.0;
    state.docked = true;
    state.complete = false;
    state.over = false;
    state.overReason = '';
    pushLog('Emberlight Survey launched from Meridian Station.');
    pushLog('Chart all 6 sites. Dock at the station to refuel.');
  }

  function freeAsteroid() {
    for (const a of asteroids) if (!a.active) return a;
    return null;
  }

  function freeCrystal() {
    for (const c of crystals) if (!c.active) return c;
    return null;
  }

  function spawnAsteroid() {
    const a = freeAsteroid();
    if (a === null) return;
    // Enter from a random edge, drifting across the field.
    const edge = Math.floor(random() * 4);
    if (edge === 0) { a.x = -30; a.y = random() * FIELD.height; }
    else if (edge === 1) { a.x = FIELD.width + 30; a.y = random() * FIELD.height; }
    else if (edge === 2) { a.x = random() * FIELD.width; a.y = -30; }
    else { a.x = random() * FIELD.width; a.y = FIELD.height + 30; }
    const tx = FIELD.width / 2 + (random() - 0.5) * FIELD.width;
    const ty = FIELD.height / 2 + (random() - 0.5) * FIELD.height;
    const d = Math.max(1, dist(a.x, a.y, tx, ty));
    const speed = ASTEROID.speed + random() * ASTEROID.speedJitter;
    a.vx = ((tx - a.x) / d) * speed;
    a.vy = ((ty - a.y) / d) * speed;
    a.radius = ASTEROID.minRadius + random() * (ASTEROID.maxRadius - ASTEROID.minRadius);
    a.spin = (random() - 0.5) * 1.6;
    a.angle = random() * Math.PI * 2;
    a.active = true;
  }

  function spawnCrystal(near) {
    const c = freeCrystal();
    if (c === null) return;
    if (near) {
      const a = random() * Math.PI * 2;
      const r = near.radius + 26 + random() * 60;
      c.x = Math.min(FIELD.width - 20, Math.max(20, near.x + Math.cos(a) * r));
      c.y = Math.min(FIELD.height - 20, Math.max(20, near.y + Math.sin(a) * r));
    } else {
      c.x = 60 + random() * (FIELD.width - 120);
      c.y = 60 + random() * (FIELD.height - 120);
    }
    c.pulse = random() * Math.PI * 2;
    c.active = true;
  }

  function asteroidInterval() {
    return Math.max(ASTEROID.minInterval, ASTEROID.interval * ASTEROID.intervalScale ** state.surveyedCount);
  }

  /**
   * One fixed step. `thrust` is {x, y} in -1..1 (the direction to push), `scan`
   * holds the ship still to survey faster is unused: surveying happens by
   * staying inside a site's ring. With `harmless` set (the title screen's
   * backdrop) the ship drifts, asteroids pass through, and nothing scores.
   */
  function step(dt, thrust, harmless) {
    let events = 0;
    if (state.complete || state.over) return events;
    state.elapsed += dt;

    // Thrust: accelerate, burn fuel, face the push; drag bleeds speed off.
    const mag = Math.min(1, Math.sqrt(thrust.x * thrust.x + thrust.y * thrust.y));
    ship.thrusting = mag > 0.05 && state.fuel > 0;
    if (ship.thrusting) {
      const nx = thrust.x / (mag || 1);
      const ny = thrust.y / (mag || 1);
      ship.vx += nx * SHIP.thrust * mag * dt;
      ship.vy += ny * SHIP.thrust * mag * dt;
      ship.angle = Math.atan2(ny, nx);
      state.fuel = Math.max(0, state.fuel - SHIP.fuelBurn * mag * dt);
    }
    const drag = Math.exp(-SHIP.drag * dt);
    ship.vx *= drag;
    ship.vy *= drag;
    const speed = Math.sqrt(ship.vx * ship.vx + ship.vy * ship.vy);
    if (speed > SHIP.maxSpeed) {
      ship.vx = (ship.vx / speed) * SHIP.maxSpeed;
      ship.vy = (ship.vy / speed) * SHIP.maxSpeed;
    }
    ship.x += ship.vx * dt;
    ship.y += ship.vy * dt;
    // Soft walls: bounce, gently.
    if (ship.x < SHIP.radius) { ship.x = SHIP.radius; ship.vx = Math.abs(ship.vx) * 0.5; }
    if (ship.x > FIELD.width - SHIP.radius) { ship.x = FIELD.width - SHIP.radius; ship.vx = -Math.abs(ship.vx) * 0.5; }
    if (ship.y < SHIP.radius) { ship.y = SHIP.radius; ship.vy = Math.abs(ship.vy) * 0.5; }
    if (ship.y > FIELD.height - SHIP.radius) { ship.y = FIELD.height - SHIP.radius; ship.vy = -Math.abs(ship.vy) * 0.5; }

    // Docking: slow inside the station ring refuels and repairs.
    const dStation = dist(ship.x, ship.y, STATION.x, STATION.y);
    const wasDocked = state.docked;
    state.docked = dStation < STATION.dockRadius && speed < 60;
    if (state.docked) {
      ship.vx *= Math.exp(-3 * dt);
      ship.vy *= Math.exp(-3 * dt);
      state.fuel = Math.min(SHIP.fuel, state.fuel + 14 * dt);
      state.hull = Math.min(SHIP.hull, state.hull + 6 * dt);
      if (!wasDocked) {
        pushLog('Docked at Meridian Station: refuelling, repairs underway.');
        events |= EVENT_DOCKED;
      }
    }

    // Surveying: hold inside a site's ring and its chart fills up.
    for (const s of sites) {
      if (s.surveyed) continue;
      if (dist(ship.x, ship.y, s.x, s.y) < s.radius) {
        s.progress += dt / s.survey;
        if (s.progress >= 1) {
          s.progress = 1;
          s.surveyed = true;
          state.surveyedCount += 1;
          state.data = Math.min(100, state.data + s.data);
          state.crystalCount += s.crystals;
          pushLog(`Surveyed ${s.name}: +${s.data}% data, ${s.crystals} crystals found.`);
          for (let i = 0; i < 2; i += 1) spawnCrystal(s);
          events |= EVENT_SURVEYED;
          if (state.surveyedCount === sites.length) {
            state.complete = true;
            pushLog('All 6 sites charted. Survey complete — Emberlight Reach is mapped!');
            events |= EVENT_COMPLETE;
            return events;
          }
        }
      } else {
        s.progress = Math.max(0, s.progress - dt * 0.25);
      }
    }

    // Asteroids spawn more often as the survey advances.
    state.asteroidTimer -= dt;
    if (state.asteroidTimer <= 0) {
      spawnAsteroid();
      state.asteroidTimer += asteroidInterval() + random() * 0.8;
    }
    state.crystalTimer -= dt;
    if (state.crystalTimer <= 0) {
      spawnCrystal(null);
      state.crystalTimer += CRYSTAL.interval + random() * CRYSTAL.intervalJitter;
    }

    for (const a of asteroids) {
      if (!a.active) continue;
      a.x += a.vx * dt;
      a.y += a.vy * dt;
      a.angle += a.spin * dt;
      if (a.x < -60 || a.x > FIELD.width + 60 || a.y < -60 || a.y > FIELD.height + 60) {
        a.active = false;
        continue;
      }
      if (harmless) continue;
      const d = dist(ship.x, ship.y, a.x, a.y);
      if (d < a.radius + SHIP.radius - 2) {
        a.active = false;
        state.hull -= ASTEROID.hitDamage;
        // Knock the ship away from the rock.
        const nx = (ship.x - a.x) / (d || 1);
        const ny = (ship.y - a.y) / (d || 1);
        ship.vx += nx * 170;
        ship.vy += ny * 170;
        pushLog(`Asteroid impact! Hull -${ASTEROID.hitDamage}.`);
        events |= EVENT_HIT;
        if (state.hull <= 0) {
          state.hull = 0;
          state.over = true;
          state.overReason = 'hull';
          pushLog('Hull breached. The survey ship is lost.');
          events |= EVENT_OVER;
          return events;
        }
      }
    }

    for (const c of crystals) {
      if (!c.active) continue;
      c.pulse += dt * 3;
      if (dist(ship.x, ship.y, c.x, c.y) < SHIP.radius + CRYSTAL.radius + 4) {
        c.active = false;
        state.crystalCount += CRYSTAL.value;
        pushLog('Crystal recovered.');
        events |= EVENT_CRYSTAL;
      }
    }

    if (!harmless && state.fuel <= 0 && !state.docked && speed < 8) {
      state.over = true;
      state.overReason = 'fuel';
      pushLog('Out of fuel, adrift in the dark. Mission failed.');
      events |= EVENT_OVER;
    }
    return events;
  }

  reset();
  return { state, reset, step };
}
