// Curling Clash — every tuning number and colour in one place. The playfield is a fixed
// 1280x720 logical area scaled to the window; the sheet runs top-down, house at the top, hack at
// the bottom, so no rule below depends on the screen size.

export const FIELD = { width: 1280, height: 720 };
export const STEP = 1 / 60;

export const SHEET = { left: 452, right: 828, top: 60, bottom: 678, centerX: 640 };
export const HOUSE = { x: 640, y: 198, button: 11, four: 37, eight: 67, twelve: 99 };
export const TEE_Y = HOUSE.y;
export const HOG_Y = 412;
export const BACK_Y = SHEET.top;
export const HACK_Y = 650;

export const STONE_R = 15;
export const STONES_PER_TEAM = 4;
export const ENDS = 6;

export const FRICTION = 300;
export const SWEEP_FRICTION = 0.52;
export const MIN_SPEED = 210;
export const MAX_SPEED = 600;
export const CURL = 26;
export const RESTITUTION = 0.92;
export const STOP_SPEED = 7;
export const WALL_RESTITUTION = 0.55;

export const POWER_PERIOD = 1.5;
export const AI_DELAY = 0.9;

export const TEAM_RED = 0;
export const TEAM_YELLOW = 1;

export const PALETTE = {
  backdrop: '#0e1420', ice: '#eef4fb', iceShade: '#dce7f2', board: '#2b3a52',
  sheetLine: '#9fb4cc', hog: '#d9534f', tee: '#7f93ad',
  houseBlue: '#3b6fb5', houseRed: '#d9534f', houseWhite: '#f4f8fc', button: '#f4f8fc',
  red: '#e23b3b', redDark: '#9c2222', yellow: '#f2c53d', yellowDark: '#b8860b',
  granite: '#8a93a3', graniteDark: '#5b6472', handle: '#3a4250', brush: '#7fd4ff',
  panel: '#161d2b', panelEdge: '#2a3548', text: '#eef2f7', muted: '#93a0b4',
  gold: '#f2c94c', green: '#5fd08a',
};

export const FONT = 'system-ui, -apple-system, "Segoe UI", sans-serif';
export const BEST_KEY = 'curling-clash.best';
