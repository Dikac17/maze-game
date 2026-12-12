// world.js — the state of one run: which depth Pip is on, where the pearls and
// jellyfish are, what the sonar map has charted, and how the score is counted.
// Rendering and movement live elsewhere; this file only owns the facts.

import { LEVELS, RULES, gradeForRun } from './config.js';
import {
  generateCoralMaze, farthestCellFrom, chooseSpreadCells, deadEndCells,
  findCorridorPath, cellIndex, cellAt,
} from './maze.js';
import { makeSeededRandom, shuffleInPlace, clamp } from './random.js';

export function createRun(seed) {
  const state = {
    seed,
    mode: 'title', // title | playing | paused | levelComplete | won
    levelIndex: 0,
    maze: null,
    startCell: null,
    exitCell: null,
    solutionPath: [],
    player: null,
    pearls: [],
    jellyfish: [],
    urchins: [],
    markers: [],
    explored: new Set(),
    trail: [],
    runTime: 0,
    levelTime: 0,
    steps: 0,
    distanceWalked: 0,
    stings: 0,
    markersUsed: 0,
    markersLeft: 0,
    pearlsCollectedTotal: 0,
    sonarCooldown: 0,
    sonarPing: null, // { x, y, age } while the ring is expanding
    sonarRevealUntil: 0,
    banner: null, // { text, sub, until }
    flashRed: 0,
    shake: 0, // 1 on a sting, decays fast; render turns it into a small jolt
    particles: [], // { x, y, vx, vy, age, life, size, colour } in cell units
    floaters: [], // { x, y, text, colour, age, life } rising labels (+12s, PEARL!)
    bubbles: [], // Pip's wake: { x, y, age, life, size }
    levelCompleteTimer: 0,
    events: [], // sound cues drained by main.js each frame
    frozenTime: null, // set by shots.js so staged screenshots are deterministic
    muted: false,
  };
  setupDepth(state, 0);
  return state;
}

export function currentLevel(state) {
  return LEVELS[state.levelIndex];
}

export function setupDepth(state, levelIndex) {
  const level = LEVELS[levelIndex];
  state.levelIndex = levelIndex;
  const mazeSeed = (state.seed * 2654435761 + levelIndex * 40503 + 97) >>> 0;
  const maze = generateCoralMaze(level.cols, level.rows, mazeSeed, level.loops);
  state.maze = maze;
  state.startCell = { col: 0, row: maze.rows - 1 };
  const far = farthestCellFrom(maze, state.startCell.col, state.startCell.row);
  state.exitCell = { col: far.cell.col, row: far.cell.row };
  state.solutionPath = findCorridorPath(
    maze, state.startCell.col, state.startCell.row, state.exitCell.col, state.exitCell.row);

  const pearlCells = chooseSpreadCells(maze, level.pearls, mazeSeed,
    [state.startCell, state.exitCell]);
  state.pearls = pearlCells.map((cell, i) => ({
    col: cell.col, row: cell.row, x: cell.col + 0.5, y: cell.row + 0.5,
    collected: false, phase: i * 1.7,
  }));

  const urchinCells = chooseSpreadCells(maze, level.urchins, mazeSeed ^ 0x77c3,
    [state.startCell, state.exitCell, ...pearlCells]);
  state.urchins = urchinCells.map((cell) => ({
    col: cell.col, row: cell.row, x: cell.col + 0.5, y: cell.row + 0.5, cooldown: 0,
  }));

  state.jellyfish = spawnJellyfish(state, level, mazeSeed);
  state.markers = [];
  state.particles = [];
  state.floaters = [];
  state.bubbles = [];
  state.shake = 0;
  state.markersLeft = level.markers;
  state.explored = new Set();
  state.trail = [];
  state.levelTime = 0;
  state.sonarCooldown = 0;
  state.sonarPing = null;
  state.player = {
    x: state.startCell.col + 0.5,
    y: state.startCell.row + 0.5,
    vx: 0, vy: 0,
    facing: -Math.PI / 2,
    oxygen: 100,
    invulnerable: 0,
    slowed: 0,
    stepCycle: 0,
    bubbleTimer: 0,
    lastCellKey: '',
  };
  revealAroundPlayer(state);
  recordTrailCell(state);
}

function spawnJellyfish(state, level, mazeSeed) {
  const random = makeSeededRandom(mazeSeed ^ 0x3d91);
  const maze = state.maze;
  const candidates = shuffleInPlace(random, maze.cells.filter((cell) => {
    const farFromStart = Math.abs(cell.col - state.startCell.col)
      + Math.abs(cell.row - state.startCell.row) >= 6;
    const farFromExit = Math.abs(cell.col - state.exitCell.col)
      + Math.abs(cell.row - state.exitCell.row) >= 3;
    return farFromStart && farFromExit;
  }));
  const jellies = [];
  for (const cell of candidates) {
    if (jellies.length >= level.jellyfish) break;
    const spread = jellies.every((j) =>
      Math.abs(j.homeCol - cell.col) + Math.abs(j.homeRow - cell.row) >= 5);
    if (!spread) continue;
    jellies.push({
      x: cell.col + 0.5, y: cell.row + 0.5,
      homeCol: cell.col, homeRow: cell.row,
      path: [], pathIndex: 0, wait: random() * 1.5,
      speed: 1.05 + state.levelIndex * 0.16 + random() * 0.25,
      phase: random() * Math.PI * 2,
      hue: jellies.length % 2,
    });
  }
  return jellies;
}

export function pearlsRemaining(state) {
  return state.pearls.filter((pearl) => !pearl.collected).length;
}

export function exitUnlocked(state) {
  return pearlsRemaining(state) === 0;
}

// The sonar map charts every cell Pip's lamp has washed over. Cells never seen
// stay dark on the map, so the chart visibly fills in as the run goes on.
export function revealAroundPlayer(state) {
  const { maze, player } = state;
  const radius = RULES.revealRadiusCells;
  const minCol = Math.max(0, Math.floor(player.x - radius));
  const maxCol = Math.min(maze.cols - 1, Math.ceil(player.x + radius));
  const minRow = Math.max(0, Math.floor(player.y - radius));
  const maxRow = Math.min(maze.rows - 1, Math.ceil(player.y + radius));
  for (let row = minRow; row <= maxRow; row++) {
    for (let col = minCol; col <= maxCol; col++) {
      if (Math.hypot(col + 0.5 - player.x, row + 0.5 - player.y) <= radius) {
        state.explored.add(cellIndex(maze, col, row));
      }
    }
  }
}

export function revealCellsAround(state, col, row, radius) {
  const { maze } = state;
  for (let r = Math.max(0, row - radius); r <= Math.min(maze.rows - 1, row + radius); r++) {
    for (let c = Math.max(0, col - radius); c <= Math.min(maze.cols - 1, col + radius); c++) {
      if (Math.hypot(c - col, r - row) <= radius) state.explored.add(cellIndex(maze, c, r));
    }
  }
}

export function recordTrailCell(state) {
  const col = clamp(Math.floor(state.player.x), 0, state.maze.cols - 1);
  const row = clamp(Math.floor(state.player.y), 0, state.maze.rows - 1);
  const key = `${col},${row}`;
  if (state.player.lastCellKey === key) return;
  state.player.lastCellKey = key;
  const last = state.trail[state.trail.length - 1];
  if (!last || last.col !== col || last.row !== row) {
    state.trail.push({ col, row });
    if (state.trail.length > 900) state.trail.shift();
  }
}

// A glow marker dropped at Pip's feet: visible in the maze and on the sonar map,
// so a dead end already checked can be recognised at a glance.
export function dropGlowMarker(state) {
  if (state.mode !== 'playing' || state.markersLeft <= 0) return false;
  const col = clamp(Math.floor(state.player.x), 0, state.maze.cols - 1);
  const row = clamp(Math.floor(state.player.y), 0, state.maze.rows - 1);
  if (state.markers.some((m) => m.col === col && m.row === row)) return false;
  state.markers.push({ col, row, x: col + 0.5, y: row + 0.5 });
  state.markersLeft--;
  state.markersUsed++;
  state.events.push('marker');
  return true;
}

// Sonar ping: a ring rolls out from Pip, a bearing arrow points at the nearest
// prize (pearl first, then the gate), and the map briefly charts the gate area.
export function fireSonarPing(state, nowSeconds) {
  if (state.mode !== 'playing' || state.sonarCooldown > 0) return false;
  state.sonarCooldown = RULES.sonarCooldownSeconds;
  state.sonarPing = { x: state.player.x, y: state.player.y, age: 0 };
  state.sonarRevealUntil = nowSeconds + RULES.sonarRevealSeconds;
  revealCellsAround(state, state.exitCell.col, state.exitCell.row, 2);
  for (const pearl of state.pearls) {
    if (!pearl.collected) revealCellsAround(state, pearl.col, pearl.row, 1);
  }
  state.events.push('sonar');
  return true;
}

export function nearestPrize(state) {
  const open = state.pearls.filter((pearl) => !pearl.collected);
  if (open.length > 0) {
    open.sort((a, b) =>
      Math.hypot(a.x - state.player.x, a.y - state.player.y)
      - Math.hypot(b.x - state.player.x, b.y - state.player.y));
    return { x: open[0].x, y: open[0].y, kind: 'pearl' };
  }
  return { x: state.exitCell.col + 0.5, y: state.exitCell.row + 0.5, kind: 'exit' };
}

export function computeScore(state) {
  const pearlPoints = state.pearlsCollectedTotal * 450;
  const depthPoints = state.levelIndex * 600 + (state.mode === 'won' ? 600 : 0);
  const timePenalty = Math.floor(state.runTime) * 4;
  const stepPenalty = Math.floor(state.steps / 10);
  const stingPenalty = state.stings * 220;
  return Math.max(0, 1500 + pearlPoints + depthPoints - timePenalty - stepPenalty - stingPenalty);
}

export function runSummary(state) {
  const score = computeScore(state);
  return {
    score,
    grade: gradeForRun(score),
    time: state.runTime,
    steps: state.steps,
    stings: state.stings,
    markersUsed: state.markersUsed,
    pearls: state.pearlsCollectedTotal,
  };
}

export function advanceToNextDepth(state) {
  if (state.levelIndex >= LEVELS.length - 1) {
    state.mode = 'won';
    state.events.push('win');
    return;
  }
  setupDepth(state, state.levelIndex + 1);
  state.mode = 'playing';
  const level = currentLevel(state);
  state.banner = {
    text: `DEPTH ${state.levelIndex + 1} — ${level.name}`,
    sub: `${level.pearls} pearl${level.pearls > 1 ? 's' : ''} unlock the gate · ${level.jellyfish} jellyfish on patrol`,
    secondsLeft: 2.6,
  };
  state.events.push('depth');
}

export function restartRun(state) {
  const fresh = createRun(state.seed);
  Object.assign(state, fresh);
  state.mode = 'playing';
}

export function playerCell(state) {
  return cellAt(state.maze,
    clamp(Math.floor(state.player.x), 0, state.maze.cols - 1),
    clamp(Math.floor(state.player.y), 0, state.maze.rows - 1));
}

export { deadEndCells };

// A burst of sparks at a cell position (pearl pickup, gate opening, sting).
// Velocities fan out deterministically from the burst size so replays of the
// same moment look the same; entities.js ages and culls them.
export function spawnBurst(state, x, y, colour, count = 16, speed = 1.6) {
  for (let i = 0; i < count; i++) {
    const angle = (i / count) * Math.PI * 2 + (i % 3) * 0.35;
    const pace = speed * (0.45 + ((i * 37) % 10) / 14);
    state.particles.push({
      x, y,
      vx: Math.cos(angle) * pace,
      vy: Math.sin(angle) * pace - 0.55, // sparks drift up like everything here
      age: 0,
      life: 0.55 + ((i * 53) % 10) / 22,
      size: 0.045 + ((i * 29) % 10) / 160,
      colour,
    });
  }
  if (state.particles.length > 220) state.particles.splice(0, state.particles.length - 220);
}

// A short label that floats up from where something happened: +12s on a sting,
// PEARL! on a pickup, GATE OPEN! when the last pearl unchains the exit.
export function addFloater(state, x, y, text, colour) {
  state.floaters.push({ x, y, text, colour, age: 0, life: 1.25 });
  if (state.floaters.length > 6) state.floaters.shift();
}
