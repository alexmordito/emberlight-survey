// Every tuning number, colour and place in one place. The playfield is a fixed
// 1280x720 logical area; the renderer scales it to the window, so no rule below
// depends on the screen size.

export const FIELD = { width: 1280, height: 720 };

/** The simulation's fixed step, in seconds: 60 updates a second whatever the display's rate. */
export const STEP = 1 / 60;

export const SHIP = {
  radius: 13,
  thrust: 340,
  drag: 0.55,
  maxSpeed: 330,
  turn: 5.2,
  fuelBurn: 3.0,
  hull: 100,
  fuel: 100,
};

/** The survey ship starts docked at Meridian Station. */
export const STATION = { x: 150, y: 360, radius: 46, dockRadius: 78 };

/**
 * The six places worth reaching. `survey` is the seconds of holding still inside
 * `radius` to chart the place; `data` is the survey percentage it is worth and
 * `crystals` the crystals found there.
 */
export const SITES = [
  { name: 'Vesper Prime', kind: 'gas', x: 250, y: 140, radius: 62, survey: 3.5, data: 18, crystals: 4, color: '#e8a54b', ring: true, note: 'Amber gas giant, storms singing in radio' },
  { name: 'Thale', kind: 'ice', x: 760, y: 118, radius: 44, survey: 3.0, data: 15, crystals: 3, color: '#a8d8ea', ring: false, note: 'Ice world, frozen seas under a thin sky' },
  { name: 'Cinder Forge', kind: 'volcanic', x: 1080, y: 210, radius: 48, survey: 3.5, data: 17, crystals: 5, color: '#e5534b', ring: false, note: 'Volcanic world, rivers of slow fire' },
  { name: 'The Hollow Beacon', kind: 'relic', x: 1120, y: 540, radius: 40, survey: 4.5, data: 20, crystals: 6, color: '#c792ea', ring: true, note: 'Ancient structure, older than the Reach' },
  { name: 'Nereid Deep', kind: 'ocean', x: 700, y: 590, radius: 54, survey: 3.0, data: 14, crystals: 3, color: '#4fc3f7', ring: false, note: 'Ocean world, tides a kilometre high' },
  { name: 'Aurora Gate', kind: 'ringed', x: 330, y: 590, radius: 58, survey: 4.0, data: 16, crystals: 5, color: '#7ee787', ring: true, note: 'Ringed jewel, shepherd moons in tow' },
];

export const ASTEROID = {
  minRadius: 9,
  maxRadius: 26,
  speed: 26,
  speedJitter: 34,
  interval: 2.6,
  intervalScale: 0.9,
  minInterval: 0.9,
  hitDamage: 11,
};

export const CRYSTAL = {
  radius: 9,
  interval: 5.0,
  intervalJitter: 2.5,
  value: 1,
};

/** How many asteroids and crystals can exist at once; pools are allocated once, at boot. */
export const POOL_ASTEROIDS = 26;
export const POOL_CRYSTALS = 14;

export const PALETTE = {
  backdrop: '#05070f',
  spaceA: '#0a0e22',
  spaceB: '#04050c',
  panel: 'rgba(13, 20, 38, 0.88)',
  panelEdge: '#2a3a5f',
  text: '#eef1f5',
  muted: '#93a1bd',
  dim: '#5d6b8c',
  gold: '#f2c94c',
  cyan: '#4fc3f7',
  green: '#7ee787',
  red: '#e5534b',
  violet: '#c792ea',
  ship: '#ffd166',
  shipEdge: '#fff3c4',
  station: '#8b93a3',
};

export const FONT = 'system-ui, -apple-system, "Segoe UI", sans-serif';

/** Where the best survey is kept between visits (this browser only). */
export const BEST_KEY = 'emberlight-survey.best';
