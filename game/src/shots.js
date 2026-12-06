// The screenshot scenes behind ?shot=start|play|end. Each one plays the real rules
// forward from a fresh world for a fixed time, steered by an autopilot that flies to
// planets, scans them, surveys them and comes home — so each frame is what a real game
// looks like, and the same seed always gives the same frame.

import { HARVEST, SCAN, STEP } from './config.js';
import { EVENT_OVER, EVENT_WIN } from './world.js';
import { SCREEN_OVER, SCREEN_PLAY, SCREEN_TITLE, SCREEN_WIN } from './render.js';

const START_SECONDS = 5;
const PLAY_SECONDS = 48;
const END_LIMIT_SECONDS = 600;
const SAMPLE_ROUTE = ['veyla', 'tarn', 'ossuary', 'halo'];

/** A hover point just off a body's surface, on the ship's side of it. */
function hoverPoint(world, body, ship, standOff) {
  const pos = body === 'station'
    ? { x: world.state.station.x, y: world.state.station.y }
    : world.planetPos(body);
  const dx = ship.x - pos.x;
  const dy = ship.y - pos.y;
  const d = Math.hypot(dx, dy) || 1;
  const r = (body === 'station' ? 26 : body.radius) + standOff;
  return { x: pos.x + (dx / d) * r, y: pos.y + (dy / d) * r };
}

function nearestUnfinished(state, world, route) {
  for (const id of route) {
    const p = state.planets.find((planet) => planet.id === id);
    if (p && !p.harvested) return p;
  }
  return null;
}

/**
 * The autopilot's controls for one step: where to fly, and whether to scan or survey.
 * Fuel comes first: below 70 it heads for the nearer refuel point (Keth's clouds or
 * the station) even with all relics aboard. Otherwise it works the route in order,
 * then flies home.
 */
function autopilot(world) {
  const state = world.state;
  const ship = state.ship;
  const keth = state.planets[2];
  let target = null;
  let body = null;

  const kethPos = world.planetPos(keth);
  const stationD = Math.hypot(ship.x - state.station.x, ship.y - state.station.y);
  const kethD = Math.hypot(ship.x - kethPos.x, ship.y - kethPos.y);
  if (ship.fuel < 70 && !ship.docked) {
    if (stationD < kethD) {
      target = hoverPoint(world, 'station', ship, 20);
    } else {
      body = keth;
      target = hoverPoint(world, keth, ship, 70);
    }
  } else if (ship.relics >= 3) {
    target = hoverPoint(world, 'station', ship, 20);
  } else if (ship.scooping && ship.fuel < 95) {
    body = keth;
    target = hoverPoint(world, keth, ship, 70);
  } else {
    const next = nearestUnfinished(state, world, SAMPLE_ROUTE);
    if (next) {
      body = next;
      target = hoverPoint(world, next, ship, 70);
    } else {
      target = hoverPoint(world, 'station', ship, 20);
    }
  }

  let scan = false;
  let harvest = false;
  if (body && body !== 'station') {
    const pos = world.planetPos(body);
    const gap = Math.hypot(ship.x - pos.x, ship.y - pos.y) - body.radius;
    if (!body.scanned && gap < SCAN.range) scan = true;
    if (body.scanned && !body.harvested && gap < HARVEST.range) harvest = true;
  }
  return { turn: 0, thrust: false, brake: false, scan, harvest, target };
}

/**
 * Set `world` to the named scene (start, play or end; any other name is start) and return
 * the screen to draw over it and the best time to show.
 */
export function stageShot(name, world) {
  world.reset();
  if (name !== 'play' && name !== 'end') {
    for (let i = 0; i < START_SECONDS / STEP; i += 1) {
      world.step(STEP, { turn: 0, thrust: false, brake: false, scan: false, harvest: false, target: null });
    }
    return { screen: SCREEN_TITLE, best: 0 };
  }
  const limit = name === 'end' ? END_LIMIT_SECONDS : PLAY_SECONDS;
  for (let i = 0; i < limit / STEP; i += 1) {
    const events = world.step(STEP, autopilot(world));
    if (events & EVENT_WIN) return { screen: SCREEN_WIN, best: world.state.time };
    if (events & EVENT_OVER) break;
    // The play scene stops the moment the second relic is aboard: the ship is still
    // beside Ossuary, the log is full, and the HUD shows real progress.
    if (name === 'play' && world.state.ship.relics >= 2) break;
  }
  const over = world.state.over;
  return { screen: over ? SCREEN_OVER : SCREEN_PLAY, best: world.state.time };
}
