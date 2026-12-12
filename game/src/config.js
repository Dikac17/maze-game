// config.js — every tuning number and colour for Abyssal Bloom in one place.
// The maze, the sonar panel and the HUD all read their geometry from here so the
// whole 1280x720 stage stays in proportion at any window size.

export const STAGE = { width: 1280, height: 720 };

// The coral maze fills the left of the stage; the sonar panel owns the right.
export const MAZE_RECT = { x: 18, y: 18, width: 842, height: 684 };
export const PANEL_RECT = { x: 876, y: 18, width: 386, height: 684 };
export const MAP_RECT = { x: 898, y: 330, width: 342, height: 192 };

// Five depths. Each is bigger, loopier and better guarded than the last, and the
// exit gate stays chained until every pearl on that depth is in Pip's pouch.
export const LEVELS = [
  { name: 'Shallows of Glass', cols: 15, rows: 12, pearls: 1, jellyfish: 1, urchins: 2, loops: 3, markers: 5 },
  { name: 'Anemone Arcade', cols: 17, rows: 14, pearls: 2, jellyfish: 2, urchins: 3, loops: 5, markers: 5 },
  { name: 'The Coral Choir', cols: 20, rows: 16, pearls: 2, jellyfish: 2, urchins: 4, loops: 7, markers: 6 },
  { name: 'Jellyfish Chapel', cols: 23, rows: 18, pearls: 3, jellyfish: 3, urchins: 5, loops: 9, markers: 6 },
  { name: 'The Abyssal Bloom', cols: 26, rows: 20, pearls: 3, jellyfish: 4, urchins: 6, loops: 12, markers: 7 },
];

export const PLAYER = {
  radius: 0.3, // in maze cells
  speed: 3.45, // cells per second
  dashSpeed: 5.9,
  dashDrain: 34, // oxygen per second while dashing
  oxygenRegen: 17,
  invulnerableSeconds: 2.2,
  slowSeconds: 2,
  slowFactor: 0.42,
};

export const RULES = {
  stingPenaltySeconds: 12,
  sonarCooldownSeconds: 6,
  sonarRevealSeconds: 2.6,
  revealRadiusCells: 3.1,
  levelCompleteSeconds: 2.4,
};

export const PALETTE = {
  deep: '#06182e',
  deeper: '#04101f',
  floorA: '#0d2f3d',
  floorB: '#0a2836',
  floorC: '#10394a',
  coralDark: '#7e2a3c',
  coral: '#d95d6a',
  coralLight: '#f28b7d',
  coralPink: '#ef7fa8',
  coralOrange: '#f08a4b',
  anemone: '#3fe8d8',
  anemoneBlue: '#4db8ff',
  pearl: '#ffd76a',
  pearlCore: '#fff3c4',
  exitGold: '#ffc93c',
  exitLight: '#fff0b3',
  jelly: '#b98cff',
  jellyPink: '#ff8fd0',
  brass: '#d9a441',
  brassDark: '#8a5a1d',
  ink: '#eaf6ff',
  inkDim: '#9fc4d8',
  panel: '#0a2438',
  panelEdge: '#c9973f',
  parchment: '#123a4d',
  danger: '#ff5d5d',
};

export const FONTS = {
  title: 'Georgia, "Times New Roman", serif',
  hud: '"Segoe UI", system-ui, -apple-system, sans-serif',
  mono: '"Consolas", "SF Mono", ui-monospace, monospace',
};

export function formatClock(totalSeconds) {
  const whole = Math.max(0, Math.floor(totalSeconds));
  const minutes = Math.floor(whole / 60);
  const seconds = whole % 60;
  return `${String(minutes).padStart(2, '0')}:${String(seconds).padStart(2, '0')}`;
}

export function gradeForRun(score) {
  if (score >= 5200) return 'S';
  if (score >= 4200) return 'A';
  if (score >= 3200) return 'B';
  return 'C';
}
