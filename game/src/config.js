// Every tuning number and colour in one place. The playfield is a fixed 1280x720 logical
// area; the renderer scales it to the window. The world itself is much larger (a star
// system 5200x5200 units) and the camera follows the ship.

export const VIEW = { width: 1280, height: 720 };

/** The simulation's fixed step, in seconds: 60 updates a second whatever the display's rate. */
export const STEP = 1 / 60;

/** Half-size of the star system, in world units. */
export const WORLD = { half: 2600 };

export const SHIP = {
  radius: 14,
  /** Acceleration while thrusting, units per second squared. */
  thrust: 260,
  /** Turn rate, radians per second. */
  turn: 3.4,
  /** Drag applied every second (fraction of velocity kept per second is 1 - drag). */
  drag: 0.12,
  /** Braking deceleration, units per second squared. */
  brake: 200,
  /** Fuel burned per second of thrust. */
  fuelPerSecond: 1.2,
  /** Hull damage from one asteroid hit. */
  asteroidDamage: 14,
  /** Seconds of invulnerability after a hit. */
  invulnerable: 1.2,
};

export const SCAN = {
  /** How close the ship must be to a planet to scan it. */
  range: 150,
  /** Seconds a scan takes. */
  seconds: 1.2,
};

export const HARVEST = {
  /** How close the ship must be to a planet to harvest from it. */
  range: 120,
  /** Seconds a harvest takes. */
  seconds: 2.0,
};

export const FUEL = {
  /** Fuel the ship starts with. */
  start: 100,
  max: 100,
  /** Fuel gained per second while scooping at the gas giant. */
  scoopPerSecond: 25,
  /** Fuel gained per second while docked at the station. */
  dockPerSecond: 40,
  /** Hull repaired per second while docked at the station. */
  repairPerSecond: 20,
};

export const HULL = { start: 100, max: 100 };

/** How many relics win the game. */
export const RELICS_TO_WIN = 3;

/** Seconds of mission time after which the rating drops a grade (flavour only). */
export const PAR_TIME = 480;

/** Where the best (fastest winning) time is kept between visits (this browser only). */
export const BEST_KEY = 'astraea.best-seconds';

export const PALETTE = {
  backdrop: '#05070f',
  star: '#ffd9a0',
  panel: 'rgba(10, 16, 32, 0.82)',
  panelBorder: '#2b3d63',
  text: '#e8eefc',
  muted: '#93a3c4',
  accent: '#ffd166',
  fuel: '#4fc3f7',
  hull: '#7ee787',
  mineral: '#f2a65a',
  data: '#c792ea',
  relic: '#ffd166',
  danger: '#ff6b6b',
  ship: '#dfe8ff',
  shipAccent: '#ff9f43',
  trail: 'rgba(120, 180, 255, 0.35)',
  storm: 'rgba(255, 107, 107, 0.10)',
  station: '#7ee787',
};

export const FONT = 'system-ui, -apple-system, "Segoe UI", sans-serif';
