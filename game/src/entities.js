// entities.js — everything that moves: Pip swimming the corridors, jellyfish
// sentries patrolling them, and what happens when they meet. A sting is the
// price of a wrong turn: +12 seconds on the clock and back to the depth start.

import { PLAYER, RULES } from './config.js';
import { cellAt, findCorridorPath } from './maze.js';
import { revealAroundPlayer, recordTrailCell, exitUnlocked, spawnBurst, addFloater } from './world.js';
import { clamp, distanceBetween } from './random.js';

export function updateWorld(state, input, dt) {
  if (state.mode !== 'playing') {
    updateAmbientTimers(state, dt);
    return;
  }
  state.runTime += dt;
  state.levelTime += dt;
  updateAmbientTimers(state, dt);
  updatePlayer(state, input, dt);
  updateJellyfishPatrols(state, dt);
  checkPearlPickups(state);
  checkUrchinSnares(state, dt);
  checkJellyfishStings(state);
  checkExitGate(state);
}

function updateAmbientTimers(state, dt) {
  if (state.sonarCooldown > 0) state.sonarCooldown = Math.max(0, state.sonarCooldown - dt);
  if (state.sonarPing) {
    state.sonarPing.age += dt;
    if (state.sonarPing.age > 1.6) state.sonarPing = null;
  }
  if (state.flashRed > 0) state.flashRed = Math.max(0, state.flashRed - dt * 1.8);
  if (state.shake > 0) state.shake = Math.max(0, state.shake - dt * 3.2);
  updateEffects(state, dt);
  if (state.banner) {
    state.banner.secondsLeft -= dt;
    if (state.banner.secondsLeft <= 0) state.banner = null;
  }
  if (state.mode === 'levelComplete') {
    state.levelCompleteTimer -= dt;
  }
}

// Particles, floating labels and Pip's bubble wake: pure decoration, aged
// here so render.js only has to paint whatever is still alive.
function updateEffects(state, dt) {
  for (const particle of state.particles) {
    particle.age += dt;
    particle.x += particle.vx * dt;
    particle.y += particle.vy * dt;
    particle.vx *= 1 - dt * 2.4;
    particle.vy = particle.vy * (1 - dt * 2.4) - dt * 0.7; // buoyancy wins
  }
  state.particles = state.particles.filter((particle) => particle.age < particle.life);
  for (const floater of state.floaters) floater.age += dt;
  state.floaters = state.floaters.filter((floater) => floater.age < floater.life);
  for (const bubble of state.bubbles) {
    bubble.age += dt;
    bubble.y -= dt * 0.55;
    bubble.x += Math.sin(bubble.age * 7 + bubble.size * 40) * dt * 0.12;
  }
  state.bubbles = state.bubbles.filter((bubble) => bubble.age < bubble.life);
}

export function updatePlayer(state, input, dt) {
  const player = state.player;
  if (player.invulnerable > 0) player.invulnerable -= dt;
  if (player.slowed > 0) player.slowed -= dt;

  let moveX = (input.right ? 1 : 0) - (input.left ? 1 : 0);
  let moveY = (input.down ? 1 : 0) - (input.up ? 1 : 0);
  const length = Math.hypot(moveX, moveY);
  if (length > 0) {
    moveX /= length;
    moveY /= length;
    player.facing = Math.atan2(moveY, moveX);
  }

  const dashing = input.dash && length > 0 && player.oxygen > 1;
  if (dashing) player.oxygen = Math.max(0, player.oxygen - PLAYER.dashDrain * dt);
  else player.oxygen = Math.min(100, player.oxygen + PLAYER.oxygenRegen * dt);
  player.dashing = dashing;

  let speed = dashing ? PLAYER.dashSpeed : PLAYER.speed;
  if (player.slowed > 0) speed *= PLAYER.slowFactor;

  const beforeX = player.x;
  const beforeY = player.y;
  swimWithWallCollision(state, player, moveX * speed * dt, moveY * speed * dt);
  const travelled = distanceBetween(beforeX, beforeY, player.x, player.y);
  if (travelled > 0.0001) {
    state.distanceWalked += travelled;
    state.steps = Math.floor(state.distanceWalked * 2);
    player.stepCycle += travelled * 2.4;
    if (Math.floor(player.stepCycle) !== Math.floor(player.stepCycle - travelled * 2.4)) {
      state.events.push('step');
    }
    // A wake of bubbles trails the hull, denser while dashing.
    player.bubbleTimer -= dt;
    if (player.bubbleTimer <= 0) {
      player.bubbleTimer = player.dashing ? 0.045 : 0.1;
      state.bubbles.push({
        x: player.x - Math.cos(player.facing) * 0.3 + (Math.random() - 0.5) * 0.22,
        y: player.y - Math.sin(player.facing) * 0.3 + (Math.random() - 0.5) * 0.22,
        age: 0,
        life: 0.8 + Math.random() * 0.5,
        size: 0.05 + Math.random() * 0.07,
      });
      if (state.bubbles.length > 90) state.bubbles.shift();
    }
  }
  revealAroundPlayer(state);
  recordTrailCell(state);
}

// Pip is a circle in cell units; coral walls are line segments on cell edges.
// Move, then push the circle out of every nearby wall segment a few times so
// corners slide instead of sticking.
export function swimWithWallCollision(state, player, dx, dy) {
  player.x += dx;
  player.y += dy;
  for (let pass = 0; pass < 3; pass++) {
    for (const segment of nearbyWallSegments(state.maze, player.x, player.y)) {
      pushCircleOutOfSegment(player, PLAYER.radius, segment);
    }
  }
  player.x = clamp(player.x, PLAYER.radius, state.maze.cols - PLAYER.radius);
  player.y = clamp(player.y, PLAYER.radius, state.maze.rows - PLAYER.radius);
}

export function nearbyWallSegments(maze, x, y) {
  const segments = [];
  const centreCol = Math.floor(x);
  const centreRow = Math.floor(y);
  for (let row = centreRow - 1; row <= centreRow + 1; row++) {
    for (let col = centreCol - 1; col <= centreCol + 1; col++) {
      const cell = cellAt(maze, col, row);
      if (!cell) continue;
      if (cell.walls.N) segments.push([col, row, col + 1, row]);
      if (cell.walls.W) segments.push([col, row, col, row + 1]);
      if (row === maze.rows - 1 && cell.walls.S) segments.push([col, row + 1, col + 1, row + 1]);
      if (col === maze.cols - 1 && cell.walls.E) segments.push([col + 1, row, col + 1, row + 1]);
    }
  }
  return segments;
}

function pushCircleOutOfSegment(player, radius, [x1, y1, x2, y2]) {
  const segX = x2 - x1;
  const segY = y2 - y1;
  const lengthSq = segX * segX + segY * segY;
  const t = clamp(((player.x - x1) * segX + (player.y - y1) * segY) / lengthSq, 0, 1);
  const closestX = x1 + segX * t;
  const closestY = y1 + segY * t;
  const awayX = player.x - closestX;
  const awayY = player.y - closestY;
  const distance = Math.hypot(awayX, awayY);
  if (distance >= radius || distance === 0) return;
  player.x = closestX + (awayX / distance) * radius;
  player.y = closestY + (awayY / distance) * radius;
}

// Each jellyfish drifts along real corridor routes between far-apart cells,
// pausing to pulse at waypoints. It never crosses coral, so its route can be
// read and timed — but meeting one head-on in a dead end still stings.
export function updateJellyfishPatrols(state, dt) {
  for (const jelly of state.jellyfish) {
    if (jelly.wait > 0) {
      jelly.wait -= dt;
      continue;
    }
    if (!jelly.path || jelly.pathIndex >= jelly.path.length) {
      planJellyfishRoute(state, jelly);
      continue;
    }
    const target = jelly.path[jelly.pathIndex];
    const targetX = target.col + 0.5;
    const targetY = target.row + 0.5;
    const dx = targetX - jelly.x;
    const dy = targetY - jelly.y;
    const distance = Math.hypot(dx, dy);
    const step = jelly.speed * dt;
    if (distance <= step) {
      jelly.x = targetX;
      jelly.y = targetY;
      jelly.pathIndex++;
      if (jelly.pathIndex >= jelly.path.length) jelly.wait = 0.7;
    } else {
      jelly.x += (dx / distance) * step;
      jelly.y += (dy / distance) * step;
    }
  }
}

function planJellyfishRoute(state, jelly) {
  const maze = state.maze;
  const fromCol = clamp(Math.floor(jelly.x), 0, maze.cols - 1);
  const fromRow = clamp(Math.floor(jelly.y), 0, maze.rows - 1);
  // Deterministic pseudo-random target from position + clock, so patrols vary
  // without needing a shared random stream in the update loop.
  const tick = Math.floor(state.runTime * 7) + jelly.homeCol * 31 + jelly.homeRow * 17;
  let bestPath = [];
  for (let attempt = 0; attempt < 6; attempt++) {
    const seedValue = Math.sin(tick * 127.1 + attempt * 311.7) * 43758.5453;
    const frac = seedValue - Math.floor(seedValue);
    const seedValue2 = Math.sin(tick * 269.5 + attempt * 183.3) * 28001.8384;
    const frac2 = seedValue2 - Math.floor(seedValue2);
    const toCol = Math.floor(frac * maze.cols);
    const toRow = Math.floor(frac2 * maze.rows);
    const path = findCorridorPath(maze, fromCol, fromRow, toCol, toRow);
    if (path.length > bestPath.length) bestPath = path;
    if (bestPath.length >= 9) break;
  }
  jelly.path = bestPath.slice(1);
  jelly.pathIndex = 0;
  if (jelly.path.length === 0) jelly.wait = 0.5;
}

export function checkPearlPickups(state) {
  for (const pearl of state.pearls) {
    if (pearl.collected) continue;
    if (distanceBetween(state.player.x, state.player.y, pearl.x, pearl.y) < 0.52) {
      pearl.collected = true;
      state.pearlsCollectedTotal++;
      const gateNowOpen = exitUnlocked(state);
      spawnBurst(state, pearl.x, pearl.y, '#ffd76a', gateNowOpen ? 26 : 16, 1.7);
      addFloater(state, pearl.x, pearl.y - 0.45, gateNowOpen ? 'GATE OPEN!' : 'PEARL!', '#ffd76a');
      if (gateNowOpen) {
        spawnBurst(state, state.exitCell.col + 0.5, state.exitCell.row + 0.5, '#ffc93c', 30, 2.1);
      }
      state.events.push(gateNowOpen ? 'gateOpen' : 'pearl');
      state.banner = exitUnlocked(state)
        ? { text: 'THE GATE IS OPEN', sub: 'Swim for the golden light — EXIT', secondsLeft: 2.2 }
        : { text: 'PEARL FOUND', sub: `${state.pearls.filter((p) => !p.collected).length} still hidden in the coral`, secondsLeft: 1.8 };
    }
  }
}

export function checkUrchinSnares(state, dt) {
  for (const urchin of state.urchins) {
    if (urchin.cooldown > 0) urchin.cooldown -= dt;
    if (urchin.cooldown > 0) continue;
    if (distanceBetween(state.player.x, state.player.y, urchin.x, urchin.y) < 0.44) {
      urchin.cooldown = 3;
      state.player.slowed = PLAYER.slowSeconds;
      state.events.push('urchin');
      state.banner = { text: 'URCHIN SNARE', sub: 'Spines in the hull — slowed for 2s', secondsLeft: 1.4 };
    }
  }
}

export function checkJellyfishStings(state) {
  const player = state.player;
  if (player.invulnerable > 0) return;
  for (const jelly of state.jellyfish) {
    if (distanceBetween(player.x, player.y, jelly.x, jelly.y) < 0.58) {
      stingPlayer(state);
      return;
    }
  }
}

export function stingPlayer(state) {
  // The jolt and the +12s label land where Pip was stung, before the current
  // carries him back to the start dock.
  state.shake = 1;
  spawnBurst(state, state.player.x, state.player.y, '#ff8fd0', 20, 1.9);
  addFloater(state, state.player.x, state.player.y - 0.5,
    `+${RULES.stingPenaltySeconds}s`, '#ff5d5d');
  state.stings++;
  state.runTime += RULES.stingPenaltySeconds;
  state.levelTime += RULES.stingPenaltySeconds;
  state.flashRed = 1;
  state.events.push('sting');
  state.player.x = state.startCell.col + 0.5;
  state.player.y = state.startCell.row + 0.5;
  state.player.invulnerable = PLAYER.invulnerableSeconds;
  state.player.slowed = 0;
  state.banner = {
    text: `STUNG! +${RULES.stingPenaltySeconds}s`,
    sub: 'The current carries Pip back to the depth start',
    secondsLeft: 2.2,
  };
  revealAroundPlayer(state);
  recordTrailCell(state);
}

export function checkExitGate(state) {
  if (!exitUnlocked(state)) return;
  const exitX = state.exitCell.col + 0.5;
  const exitY = state.exitCell.row + 0.5;
  if (distanceBetween(state.player.x, state.player.y, exitX, exitY) < 0.5) {
    state.mode = 'levelComplete';
    state.levelCompleteTimer = RULES.levelCompleteSeconds;
    state.events.push('levelComplete');
  }
}
