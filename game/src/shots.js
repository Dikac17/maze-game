// shots.js — deterministic staging for the entry screenshots (?shot=cover|title|
// deep|win&seed=7). Each shot arranges a real mid-run state — Pip partway along
// the true solution route, the sonar map charted exactly where he has swum,
// pearls collected, jellyfish on patrol — then freezes time so the frame the
// browser renders is the same frame gameplay would draw.

import { setupDepth, revealCellsAround, revealAroundPlayer } from './world.js';
import { cellIndex } from './maze.js';
import { cellHash, clamp } from './random.js';

const FROZEN_TIME = 12.34;

export function stageShot(state, shotName) {
  state.frozenTime = FROZEN_TIME;
  if (shotName === 'title') stageTitleShot(state);
  else if (shotName === 'deep') stageDeepShot(state);
  else if (shotName === 'win') stageWinShot(state);
  else stageCoverShot(state);
  state.events = [];
  return state;
}

// Walk Pip along the solution route, charting the map as a real run would.
function swimAlongSolution(state, fraction, revealRadius = 2) {
  const path = state.solutionPath;
  const index = clamp(Math.floor(path.length * fraction), 1, path.length - 2);
  state.trail = [];
  state.explored = new Set();
  for (let i = 0; i <= index; i++) {
    state.trail.push({ col: path[i].col, row: path[i].row });
    revealCellsAround(state, path[i].col, path[i].row, revealRadius);
  }
  const here = path[index];
  const next = path[index + 1];
  state.player.x = here.col + 0.5;
  state.player.y = here.row + 0.5;
  state.player.facing = Math.atan2(next.row - here.row, next.col - here.col);
  state.player.lastCellKey = `${here.col},${here.row}`;
  revealAroundPlayer(state);
  return index;
}

function placeJellyfishOnRoute(state, fractions) {
  const path = state.solutionPath;
  state.jellyfish.forEach((jelly, i) => {
    const fraction = fractions[i % fractions.length];
    const cell = path[clamp(Math.floor(path.length * fraction), 2, path.length - 3)];
    jelly.x = cell.col + 0.5;
    jelly.y = cell.row + 0.5;
    jelly.path = [];
    jelly.pathIndex = 0;
    jelly.wait = 99;
  });
}

function dropStagedMarkers(state, fractions) {
  const path = state.solutionPath;
  state.markers = fractions.map((fraction) => {
    const cell = path[clamp(Math.floor(path.length * fraction), 1, path.length - 2)];
    return { col: cell.col, row: cell.row, x: cell.col + 0.5, y: cell.row + 0.5 };
  });
  state.markersUsed = state.markers.length;
  state.markersLeft = Math.max(0, state.markersLeft - state.markers.length);
}

// Freeze a short bubble wake behind Pip, as if he has just swum into frame.
// Positions derive only from his facing, so the staged frame is exact.
function seedBubbleWake(state) {
  const { player } = state;
  state.bubbles = [];
  for (let i = 0; i < 8; i++) {
    const back = 0.38 + i * 0.17;
    const side = Math.sin(i * 1.9) * 0.16;
    state.bubbles.push({
      x: player.x - Math.cos(player.facing) * back - Math.sin(player.facing) * side,
      y: player.y - Math.sin(player.facing) * back + Math.cos(player.facing) * side - i * 0.035,
      age: 0.12 + i * 0.09,
      life: 1.15,
      size: 0.055 + (i % 3) * 0.022,
    });
  }
}

function collectPearls(state, count, totalBeforeDepth) {
  state.pearls.forEach((pearl, i) => {
    pearl.collected = i < count;
  });
  state.pearlsCollectedTotal = totalBeforeDepth + count;
}

function stageCoverShot(state) {
  setupDepth(state, 2); // Depth 3, The Coral Choir
  state.mode = 'playing';
  // Pip has already charted most of the choir — bottom shore, east wall and
  // the northern galleries — and doubled back for the last pearl, so the
  // sonar map reads as a real, well-spread 58% instead of one corner blob.
  swimAlongSolution(state, 0.68, 3);
  collectPearls(state, 1, 3); // one found, one still glowing in the coral
  dropStagedMarkers(state, [0.1, 0.36, 0.58]);
  // One sentry drifts two corridors from Pip's pearl run; the other guards
  // the eastern galleries.
  placeJellyfishOnRoute(state, [0.24, 0.55]);
  // An earlier sonar ping charted the gate and the remaining pearl.
  revealCellsAround(state, state.exitCell.col, state.exitCell.row, 1);
  for (const pearl of state.pearls) {
    if (!pearl.collected) revealCellsAround(state, pearl.col, pearl.row, 1);
  }
  // Pip himself: one cell above the last pearl, lamp on it, about to dive.
  const lastPearl = state.pearls.find((pearl) => !pearl.collected);
  state.player.x = lastPearl.col + 0.5;
  state.player.y = lastPearl.row - 0.62;
  state.player.facing = Math.PI / 2; // straight down at the pearl
  state.player.stepCycle = 0.7;
  state.player.lastCellKey = `${lastPearl.col},${lastPearl.row - 1}`;
  state.trail.push({ col: lastPearl.col, row: lastPearl.row - 1 });
  revealAroundPlayer(state);
  seedBubbleWake(state);
  state.runTime = 214;
  state.levelTime = 96;
  state.steps = 538;
  state.distanceWalked = 269;
  state.player.oxygen = 66;
  state.sonarCooldown = 0;
  state.banner = null;
}

function stageTitleShot(state) {
  setupDepth(state, 0);
  state.mode = 'title';
  swimAlongSolution(state, 0.16, 2);
  state.player.x = state.startCell.col + 0.5;
  state.player.y = state.startCell.row + 0.5;
  state.player.facing = -Math.PI / 2;
  state.trail = [{ col: state.startCell.col, row: state.startCell.row }];
  placeJellyfishOnRoute(state, [0.62]);
  state.runTime = 0;
  state.steps = 0;
  state.banner = null;
}

function stageDeepShot(state) {
  setupDepth(state, 4); // Depth 5, The Abyssal Bloom itself
  state.mode = 'playing';
  swimAlongSolution(state, 0.6, 3);
  collectPearls(state, 2, 8); // last pearl still out there
  dropStagedMarkers(state, [0.14, 0.33, 0.47]);
  placeJellyfishOnRoute(state, [0.2, 0.44, 0.76, 0.9]);
  revealCellsAround(state, state.exitCell.col, state.exitCell.row, 2);
  for (const pearl of state.pearls) {
    if (!pearl.collected) revealCellsAround(state, pearl.col, pearl.row, 1);
  }
  // Freeze mid-ping: rings expanding, bearing arrow up, map flashing.
  seedBubbleWake(state);
  state.sonarPing = { x: state.player.x, y: state.player.y, age: 0.55 };
  state.sonarCooldown = 5.4;
  state.sonarRevealUntil = FROZEN_TIME + 2;
  state.runTime = 438;
  state.levelTime = 121;
  state.steps = 1186;
  state.distanceWalked = 593;
  state.player.oxygen = 58;
  state.banner = null;
}

function stageWinShot(state) {
  setupDepth(state, 4);
  state.mode = 'won';
  swimAlongSolution(state, 0.985, 2);
  // A thorough run charts most of the final reef.
  for (const cell of state.maze.cells) {
    if (cellHash(cell.col, cell.row, 99) < 0.3) {
      state.explored.add(cellIndex(state.maze, cell.col, cell.row));
    }
  }
  revealCellsAround(state, state.exitCell.col, state.exitCell.row, 2);
  collectPearls(state, state.pearls.length, 8);
  dropStagedMarkers(state, [0.12, 0.3, 0.52, 0.74]);
  state.markersUsed = 9;
  placeJellyfishOnRoute(state, [0.24, 0.48, 0.7, 0.88]);
  state.player.x = state.exitCell.col + 0.5;
  state.player.y = state.exitCell.row + 0.5;
  state.runTime = 564;
  state.levelTime = 168;
  state.steps = 1620;
  state.distanceWalked = 810;
  state.stings = 3;
  state.player.oxygen = 84;
  state.banner = null;
}
