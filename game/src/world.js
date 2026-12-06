// The star system and its rules: planets on slow orbits, a drifting asteroid belt, solar
// storms, and the survey ship. The world advances in fixed steps; rendering and input
// live elsewhere. Everything here is plain data plus one step function.

import { FUEL, HARVEST, HULL, RELICS_TO_WIN, SCAN, SHIP, WORLD } from './config.js';

export const EVENT_NONE = 0;
export const EVENT_LOG = 1;
export const EVENT_HIT = 2;
export const EVENT_PICKUP = 4;
export const EVENT_SCAN = 8;
export const EVENT_WIN = 16;
export const EVENT_OVER = 32;

const TAU = Math.PI * 2;

function angleDiff(a, b) {
  let d = a - b;
  while (d > Math.PI) d -= TAU;
  while (d < -Math.PI) d += TAU;
  return d;
}

function dist(ax, ay, bx, by) {
  return Math.hypot(ax - bx, ay - by);
}

/** Planet definitions: orbit, look, what a survey finds there, and the flavour the log shows. */
function buildPlanets() {
  return [
    {
      id: 'veyla', name: 'Veyla', kind: 'rocky', orbit: 700, angle: 0.6, speed: 0.020,
      radius: 42, color: '#b08968', dark: '#6b4f35', accent: '#e0a458',
      resource: 'minerals', yield: 24, blurb: 'Basalt plains, rich in ore veins.',
      relic: null, scanned: false, harvested: false,
    },
    {
      id: 'tarn', name: 'Tarn', kind: 'desert', orbit: 1040, angle: 2.4, speed: 0.015,
      radius: 48, color: '#d9a05b', dark: '#8a5a2b', accent: '#f4d58d',
      resource: 'relic', yield: 0, blurb: 'Buried ruins hum under the dunes.',
      relic: { name: 'Sunken Dial', text: 'RELIC FOUND: the Sunken Dial of Tarn — a brass ring that still ticks.' },
      scanned: false, harvested: false,
    },
    {
      id: 'keth', name: 'Keth', kind: 'gas', orbit: 1440, angle: 4.4, speed: 0.011,
      radius: 78, color: '#c98f5f', dark: '#7a4a2e', accent: '#f0c297',
      resource: 'fuel', yield: 0, blurb: 'A gas giant. Scoop fuel from its upper clouds.',
      relic: null, scanned: false, harvested: false,
    },
    {
      id: 'mire', name: 'Mire', kind: 'ocean', orbit: 1820, angle: 1.1, speed: 0.009,
      radius: 54, color: '#3d7ea6', dark: '#1d4e6b', accent: '#7fd1e8',
      resource: 'data', yield: 30, blurb: 'Shallow seas hide old survey beacons.',
      relic: null, scanned: false, harvested: false,
    },
    {
      id: 'ossuary', name: 'Ossuary', kind: 'dead', orbit: 2160, angle: 3.5, speed: 0.007,
      radius: 46, color: '#9aa0a8', dark: '#565b63', accent: '#d7dae0',
      resource: 'relic', yield: 0, blurb: 'A silent world of white bone ridges.',
      relic: { name: 'Bone Choir', text: 'RELIC FOUND: the Bone Choir of Ossuary — hollow spires that sing in the wind.' },
      scanned: false, harvested: false,
    },
    {
      id: 'halo', name: 'Halo', kind: 'ice', orbit: 2460, angle: 5.5, speed: 0.006,
      radius: 44, color: '#a8d8e8', dark: '#5b8fa3', accent: '#e8f7ff',
      resource: 'relic', yield: 0, blurb: 'Glaciers guard a frozen signal.',
      relic: { name: 'Frozen Signal', text: 'RELIC FOUND: the Frozen Signal of Halo — a beacon, still broadcasting.' },
      scanned: false, harvested: false,
    },
  ];
}

/** Build a fresh world from a seeded generator. */
export function createWorld(random) {
  const state = {
    time: 0,
    ship: {
      x: 0, y: 0, vx: 0, vy: 0, angle: -Math.PI / 2,
      fuel: FUEL.start, hull: HULL.start,
      minerals: 0, data: 0, relics: 0,
      thrusting: false, invulnerable: 0, docked: false, scooping: false,
      inStorm: false, overheating: false,
    },
    station: { x: 0, y: 0, angle: 5.0, orbit: 420, radius: 26 },
    star: { x: 0, y: 0, radius: 95 },
    planets: buildPlanets(),
    asteroids: [],
    storms: [],
    stars: [],
    log: [],
    scan: { planet: null, progress: 0 },
    harvest: { planet: null, progress: 0 },
    target: null,
    won: false,
    over: false,
    overReason: '',
    relicNames: [],
  };

  for (const p of state.planets) p.angle0 = p.angle;
  for (let i = 0; i < 600; i += 1) {
    state.stars.push({
      x: random.range(-WORLD.half, WORLD.half),
      y: random.range(-WORLD.half, WORLD.half),
      size: random.range(0.8, 2.8),
      twinkle: random.range(0, TAU),
    });
  }
  // An asteroid belt between Keth and Mire, drifting slowly around the star.
  for (let i = 0; i < 46; i += 1) {
    const angle = random.range(0, TAU);
    const orbit = random.range(1240, 1680);
    state.asteroids.push({
      x: Math.cos(angle) * orbit,
      y: Math.sin(angle) * orbit,
      vx: random.range(-14, 14),
      vy: random.range(-14, 14),
      radius: random.range(7, 20),
      rot: random.range(0, TAU),
      spin: random.range(-0.4, 0.4),
      shade: random.pick(['#8a7f70', '#6f6a72', '#7d7468']),
    });
  }
  // Two slow solar storms that wander the outer system.
  for (let i = 0; i < 2; i += 1) {
    state.storms.push({
      cx: random.range(-1600, 1600),
      cy: random.range(-1600, 1600),
      radius: random.range(260, 340),
      phase: random.range(0, TAU),
      drift: random.range(0.02, 0.045),
    });
  }

  const world = { state, random };

  world.reset = function reset() {
    // Restore progress and the ship, keeping this world's layout; orbit angles go back
    // to their opening values so a fresh run (and every screenshot) starts the same.
    state.time = 0;
    state.log = [];
    state.scan = { planet: null, progress: 0 };
    state.harvest = { planet: null, progress: 0 };
    state.target = null;
    state.won = false;
    state.over = false;
    state.overReason = '';
    state.relicNames = [];
    for (const p of state.planets) {
      p.angle = p.angle0;
      p.scanned = false;
      p.harvested = false;
    }
    state.station.angle = 5.0;
    const ship = state.ship;
    ship.fuel = FUEL.start;
    ship.hull = HULL.start;
    ship.minerals = 0;
    ship.data = 0;
    ship.relics = 0;
    ship.thrusting = false;
    ship.invulnerable = 0;
    ship.docked = false;
    ship.scooping = false;
    ship.inStorm = false;
    ship.overheating = false;
    placeShipAtStation();
    addLog('Survey ship Astraea launched from Beacon Station.');
    addLog('Mission: recover 3 relics, then return home.');
  };

  function placeShipAtStation() {
    const s = state.station;
    const sx = Math.cos(s.angle) * s.orbit;
    const sy = Math.sin(s.angle) * s.orbit;
    state.station.x = sx;
    state.station.y = sy;
    state.ship.x = sx + 70;
    state.ship.y = sy + 40;
    state.ship.vx = 0;
    state.ship.vy = 0;
    state.ship.angle = Math.atan2(sy, sx) + Math.PI / 2;
  }

  function addLog(text) {
    state.log.push({ time: state.time, text });
    if (state.log.length > 6) state.log.shift();
  }

  function planetPos(p) {
    return { x: Math.cos(p.angle) * p.orbit, y: Math.sin(p.angle) * p.orbit };
  }

  function nearestPlanet(x, y, maxRange) {
    let best = null;
    let bestD = maxRange;
    for (const p of state.planets) {
      const pos = planetPos(p);
      const d = dist(x, y, pos.x, pos.y) - p.radius;
      if (d < bestD) {
        bestD = d;
        best = p;
      }
    }
    return best;
  }

  /** One fixed step. `controls` is {turn, thrust, brake, scan, harvest, target}. */
  world.step = function step(dt, controls) {
    if (state.won || state.over) return EVENT_NONE;
    const ship = state.ship;
    let events = EVENT_NONE;
    state.time += dt;

    // Planets and the station drift along their orbits.
    for (const p of state.planets) p.angle += p.speed * dt;
    state.station.angle += 0.012 * dt;
    state.station.x = Math.cos(state.station.angle) * state.station.orbit;
    state.station.y = Math.sin(state.station.angle) * state.station.orbit;
    for (const a of state.asteroids) {
      a.x += a.vx * dt;
      a.y += a.vy * dt;
      a.rot += a.spin * dt;
      if (Math.hypot(a.x, a.y) > WORLD.half) {
        a.x *= -0.98;
        a.y *= -0.98;
      }
    }
    for (const s of state.storms) {
      s.phase += s.drift * dt;
      s.cx += Math.cos(s.phase) * 12 * dt;
      s.cy += Math.sin(s.phase * 0.7) * 12 * dt;
    }

    // --- steering: manual keys win over the autopilot target ---
    let turn = controls.turn || 0;
    let thrust = !!controls.thrust;
    if (controls.target && turn === 0 && !thrust) {
      const d = dist(ship.x, ship.y, controls.target.x, controls.target.y);
      if (d < 60) {
        state.target = null;
      } else {
        const want = Math.atan2(controls.target.y - ship.y, controls.target.x - ship.x);
        const diff = angleDiff(want, ship.angle);
        turn = diff > 0.12 ? 1 : diff < -0.12 ? -1 : 0;
        const speed = Math.hypot(ship.vx, ship.vy);
        // Cruise control: aim for a speed that grows with distance, so the ship
        // coasts instead of burning fuel at full thrust the whole way.
        const cruise = Math.min(380, 80 + d * 0.4);
        thrust = Math.abs(diff) < 0.6 && speed < cruise && (d > 120 || speed < 60);
        if (d < 220 && speed > 90) {
          // Ease off: brake instead of thrusting into the destination.
          thrust = false;
          ship.vx *= 1 - 1.6 * dt;
          ship.vy *= 1 - 1.6 * dt;
        }
        if (d < 150) {
          // Settle: damp velocity hard near the destination so the ship stops
          // chasing a moving point (an orbiting station) instead of hovering.
          ship.vx *= 1 - 3.0 * dt;
          ship.vy *= 1 - 3.0 * dt;
        }
      }
    }
    if (controls.target) state.target = controls.target;

    ship.angle += turn * SHIP.turn * dt;
    ship.thrusting = false;
    if (thrust && ship.fuel > 0) {
      ship.vx += Math.cos(ship.angle) * SHIP.thrust * dt;
      ship.vy += Math.sin(ship.angle) * SHIP.thrust * dt;
      ship.fuel = Math.max(0, ship.fuel - SHIP.fuelPerSecond * dt);
      ship.thrusting = true;
    }
    if (controls.brake) {
      const speed = Math.hypot(ship.vx, ship.vy);
      if (speed > 0) {
        const drop = Math.min(speed, SHIP.brake * dt);
        ship.vx -= (ship.vx / speed) * drop;
        ship.vy -= (ship.vy / speed) * drop;
      }
    }
    ship.vx *= 1 - SHIP.drag * dt;
    ship.vy *= 1 - SHIP.drag * dt;
    ship.x += ship.vx * dt;
    ship.y += ship.vy * dt;
    // The system edge pushes the ship back with a warning.
    const fromStar = Math.hypot(ship.x, ship.y);
    if (fromStar > WORLD.half) {
      ship.x *= WORLD.half / fromStar;
      ship.y *= WORLD.half / fromStar;
      ship.vx *= -0.4;
      ship.vy *= -0.4;
      addLog('Edge of the charted system — turning back.');
      events |= EVENT_LOG;
    }

    // --- star heat ---
    ship.overheating = fromStar < state.star.radius + 70;
    if (ship.overheating) {
      ship.hull = Math.max(0, ship.hull - 8 * dt);
      if (Math.floor(state.time * 2) !== Math.floor((state.time - dt) * 2)) {
        addLog('WARNING: hull overheating near the star!');
        events |= EVENT_LOG;
      }
    }

    // --- solar storms drain fuel ---
    ship.inStorm = false;
    for (const s of state.storms) {
      if (dist(ship.x, ship.y, s.cx, s.cy) < s.radius) {
        ship.inStorm = true;
        ship.fuel = Math.max(0, ship.fuel - 3 * dt);
      }
    }

    // --- asteroids ---
    if (ship.invulnerable > 0) ship.invulnerable -= dt;
    for (const a of state.asteroids) {
      const d = dist(ship.x, ship.y, a.x, a.y);
      if (d < a.radius + SHIP.radius && ship.invulnerable <= 0) {
        ship.hull = Math.max(0, ship.hull - SHIP.asteroidDamage);
        ship.invulnerable = SHIP.invulnerable;
        const push = Math.atan2(ship.y - a.y, ship.x - a.x);
        ship.vx += Math.cos(push) * 160;
        ship.vy += Math.sin(push) * 160;
        addLog(`Asteroid strike! Hull ${Math.round(ship.hull)}%.`);
        events |= EVENT_HIT | EVENT_LOG;
      }
    }

    // --- station docking: refuel and repair ---
    const stationD = dist(ship.x, ship.y, state.station.x, state.station.y);
    const speed = Math.hypot(ship.vx, ship.vy);
    // A docking approach corridor: close to the station the ship is caught by the
    // docking clamps and refuels slowly, so a low-fuel arrival is never stranded
    // just outside the dock while chasing the orbiting station.
    if (stationD < 140) {
      ship.fuel = Math.min(FUEL.max, ship.fuel + 15 * dt);
      ship.hull = Math.min(HULL.max, ship.hull + 8 * dt);
    }
    ship.docked = stationD < state.station.radius + 70 && speed < 110;
    if (ship.docked) {
      const before = ship.fuel;
      ship.fuel = Math.min(FUEL.max, ship.fuel + FUEL.dockPerSecond * dt);
      ship.hull = Math.min(HULL.max, ship.hull + FUEL.repairPerSecond * dt);
      if (before < FUEL.max && ship.fuel >= FUEL.max && ship.hull >= HULL.max) {
        addLog('Docked at Beacon Station: fuel and hull restored.');
        events |= EVENT_LOG;
      }
      if (ship.relics >= RELICS_TO_WIN) {
        state.won = true;
        addLog('All 3 relics home. Mission complete!');
        return events | EVENT_WIN | EVENT_LOG;
      }
    }

    // --- gas giant fuel scoop ---
    const keth = state.planets[2];
    const kethPos = planetPos(keth);
    ship.scooping = dist(ship.x, ship.y, kethPos.x, kethPos.y) < keth.radius + 90;
    if (ship.scooping && ship.fuel < FUEL.max) {
      ship.fuel = Math.min(FUEL.max, ship.fuel + FUEL.scoopPerSecond * dt);
      if (Math.floor(state.time) !== Math.floor(state.time - dt)) {
        addLog('Scooping hydrogen from Keth…');
        events |= EVENT_LOG;
      }
    }

    // --- scanning ---
    const scanTarget = nearestPlanet(ship.x, ship.y, SCAN.range);
    if (controls.scan && scanTarget && !scanTarget.scanned && state.scan.planet !== scanTarget) {
      state.scan = { planet: scanTarget, progress: 0 };
      addLog(`Scanning ${scanTarget.name}…`);
      events |= EVENT_LOG;
    }
    if (state.scan.planet) {
      const p = state.scan.planet;
      const pos = planetPos(p);
      if (dist(ship.x, ship.y, pos.x, pos.y) - p.radius > SCAN.range + 40) {
        state.scan = { planet: null, progress: 0 };
      } else {
        state.scan.progress += dt;
        if (state.scan.progress >= SCAN.seconds) {
          p.scanned = true;
          ship.data += 6;
          state.scan = { planet: null, progress: 0 };
          addLog(`${p.name} scanned: ${p.blurb} (+6 survey data)`);
          events |= EVENT_SCAN | EVENT_LOG;
        }
      }
    }

    // --- harvesting ---
    const harvestTarget = nearestPlanet(ship.x, ship.y, HARVEST.range);
    if (controls.harvest && harvestTarget && harvestTarget.scanned && !harvestTarget.harvested
      && state.harvest.planet !== harvestTarget) {
      state.harvest = { planet: harvestTarget, progress: 0 };
      addLog(`Surveying the surface of ${harvestTarget.name}…`);
      events |= EVENT_LOG;
    }
    if (state.harvest.planet) {
      const p = state.harvest.planet;
      const pos = planetPos(p);
      if (dist(ship.x, ship.y, pos.x, pos.y) - p.radius > HARVEST.range + 40 || !controls.harvest) {
        state.harvest = { planet: null, progress: 0 };
      } else {
        state.harvest.progress += dt;
        if (state.harvest.progress >= HARVEST.seconds) {
          p.harvested = true;
          state.harvest = { planet: null, progress: 0 };
          if (p.relic) {
            ship.relics += 1;
            state.relicNames.push(p.relic.name);
            addLog(p.relic.text);
            if (ship.relics >= RELICS_TO_WIN) addLog('All relics found — return to Beacon Station!');
          } else if (p.resource === 'minerals') {
            ship.minerals += p.yield;
            addLog(`${p.name}: mined ${p.yield} minerals.`);
          } else if (p.resource === 'data') {
            ship.data += p.yield;
            addLog(`${p.name}: recovered ${p.yield} survey data.`);
          }
          events |= EVENT_PICKUP | EVENT_LOG;
        }
      }
    }

    // --- losing ---
    if (ship.fuel <= 0 && !ship.docked && !ship.scooping) {
      state.over = true;
      state.overReason = 'Out of fuel — Astraea drifts silent among the stars.';
      addLog('Fuel exhausted. The ship drifts…');
      return events | EVENT_OVER | EVENT_LOG;
    }
    if (ship.hull <= 0) {
      state.over = true;
      state.overReason = 'Hull breached — Astraea is lost.';
      addLog('Hull failure. Astraea is lost.');
      return events | EVENT_OVER | EVENT_LOG;
    }
    return events;
  };

  world.planetPos = planetPos;
  world.reset();
  return world;
}
