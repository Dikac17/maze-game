// maze.js — growing the coral maze and finding routes through it.
// A maze is a grid of cells; each cell knows which of its four walls stand.
// Generation is a recursive backtracker (long winding corridors, honest dead
// ends) with a few extra walls knocked through so a jellyfish can be dodged.

import { makeSeededRandom, randomInt, shuffleInPlace } from './random.js';

export const DIRECTIONS = [
  { name: 'north', dc: 0, dr: -1, wall: 'N', opposite: 'S' },
  { name: 'east', dc: 1, dr: 0, wall: 'E', opposite: 'W' },
  { name: 'south', dc: 0, dr: 1, wall: 'S', opposite: 'N' },
  { name: 'west', dc: -1, dr: 0, wall: 'W', opposite: 'E' },
];

export function cellIndex(maze, col, row) {
  return row * maze.cols + col;
}

export function cellAt(maze, col, row) {
  if (col < 0 || row < 0 || col >= maze.cols || row >= maze.rows) return null;
  return maze.cells[cellIndex(maze, col, row)];
}

export function generateCoralMaze(cols, rows, seed, loopCount) {
  const random = makeSeededRandom(seed);
  const cells = [];
  for (let row = 0; row < rows; row++) {
    for (let col = 0; col < cols; col++) {
      cells.push({ col, row, walls: { N: true, E: true, S: true, W: true }, visited: false });
    }
  }
  const maze = { cols, rows, cells, seed };
  carveWithBacktracker(maze, random);
  knockThroughLoops(maze, random, loopCount);
  for (const cell of cells) delete cell.visited;
  return maze;
}

function carveWithBacktracker(maze, random) {
  const stack = [maze.cells[0]];
  maze.cells[0].visited = true;
  while (stack.length > 0) {
    const current = stack[stack.length - 1];
    const options = DIRECTIONS
      .map((dir) => ({ dir, next: cellAt(maze, current.col + dir.dc, current.row + dir.dr) }))
      .filter(({ next }) => next && !next.visited);
    if (options.length === 0) {
      stack.pop();
      continue;
    }
    const { dir, next } = options[randomInt(random, options.length)];
    current.walls[dir.wall] = false;
    next.walls[dir.opposite] = false;
    next.visited = true;
    stack.push(next);
  }
}

function knockThroughLoops(maze, random, loopCount) {
  let knocked = 0;
  let guard = 0;
  while (knocked < loopCount && guard < loopCount * 40) {
    guard++;
    const cell = maze.cells[randomInt(random, maze.cells.length)];
    const dir = DIRECTIONS[randomInt(random, DIRECTIONS.length)];
    const next = cellAt(maze, cell.col + dir.dc, cell.row + dir.dr);
    if (!next || !cell.walls[dir.wall]) continue;
    cell.walls[dir.wall] = false;
    next.walls[dir.opposite] = false;
    knocked++;
  }
}

export function openNeighbours(maze, cell) {
  const result = [];
  for (const dir of DIRECTIONS) {
    if (cell.walls[dir.wall]) continue;
    const next = cellAt(maze, cell.col + dir.dc, cell.row + dir.dr);
    if (next) result.push(next);
  }
  return result;
}

export function isDeadEnd(maze, cell) {
  return openNeighbours(maze, cell).length === 1;
}

export function deadEndCells(maze) {
  return maze.cells.filter((cell) => isDeadEnd(maze, cell));
}

// Breadth-first distances from one cell; -1 where coral blocks the way.
export function floodDistances(maze, fromCol, fromRow) {
  const distances = new Array(maze.cols * maze.rows).fill(-1);
  const start = cellAt(maze, fromCol, fromRow);
  if (!start) return distances;
  distances[cellIndex(maze, fromCol, fromRow)] = 0;
  const queue = [start];
  for (let head = 0; head < queue.length; head++) {
    const cell = queue[head];
    const d = distances[cellIndex(maze, cell.col, cell.row)];
    for (const next of openNeighbours(maze, cell)) {
      const idx = cellIndex(maze, next.col, next.row);
      if (distances[idx] === -1) {
        distances[idx] = d + 1;
        queue.push(next);
      }
    }
  }
  return distances;
}

// The shortest corridor route between two cells, as a list of cells.
export function findCorridorPath(maze, fromCol, fromRow, toCol, toRow) {
  const distances = floodDistances(maze, toCol, toRow);
  let current = cellAt(maze, fromCol, fromRow);
  if (!current || distances[cellIndex(maze, fromCol, fromRow)] < 0) return [];
  const path = [current];
  while (!(current.col === toCol && current.row === toRow)) {
    const here = distances[cellIndex(maze, current.col, current.row)];
    const step = openNeighbours(maze, current)
      .find((next) => distances[cellIndex(maze, next.col, next.row)] === here - 1);
    if (!step) return [];
    path.push(step);
    current = step;
  }
  return path;
}

// The cell farthest (by corridor) from a start: where the exit gate belongs.
export function farthestCellFrom(maze, fromCol, fromRow) {
  const distances = floodDistances(maze, fromCol, fromRow);
  let best = maze.cells[0];
  let bestDistance = -1;
  for (const cell of maze.cells) {
    const d = distances[cellIndex(maze, cell.col, cell.row)];
    if (d > bestDistance) {
      bestDistance = d;
      best = cell;
    }
  }
  return { cell: best, distance: bestDistance, distances };
}

// Spread quest items over far-apart dead ends so collecting them means exploring,
// not strolling down one corridor. Falls back to any distant cell if needed.
export function chooseSpreadCells(maze, count, seed, avoidCells) {
  const random = makeSeededRandom(seed ^ 0x51ab);
  const avoid = new Set(avoidCells.map((c) => cellIndex(maze, c.col, c.row)));
  const pool = shuffleInPlace(random, deadEndCells(maze).filter((c) => !avoid.has(cellIndex(maze, c.col, c.row))));
  const chosen = [];
  for (const candidate of pool) {
    if (chosen.length >= count) break;
    const farEnough = chosen.every((other) =>
      Math.abs(other.col - candidate.col) + Math.abs(other.row - candidate.row) >= 5);
    if (farEnough) chosen.push(candidate);
  }
  if (chosen.length < count) {
    const rest = shuffleInPlace(random, maze.cells.filter((c) =>
      !avoid.has(cellIndex(maze, c.col, c.row)) && !chosen.includes(c)));
    while (chosen.length < count && rest.length > 0) chosen.push(rest.pop());
  }
  return chosen;
}
