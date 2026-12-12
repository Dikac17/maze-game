// render.js — painting the deep: coral walls, teal stone floors, glowing
// anemones, the golden exit gate, pearls, jellyfish sentries and Pip himself.
// Everything is canvas 2D shapes drawn from code; there are no image assets.

import { MAZE_RECT, PALETTE, FONTS } from './config.js';
import { cellHash, clamp } from './random.js';
import { exitUnlocked, nearestPrize, currentLevel } from './world.js';

export function mazeGeometry(state) {
  const { cols, rows } = state.maze;
  const cell = Math.min((MAZE_RECT.width - 30) / cols, (MAZE_RECT.height - 30) / rows);
  const width = cell * cols;
  const height = cell * rows;
  return {
    cell,
    originX: MAZE_RECT.x + (MAZE_RECT.width - width) / 2,
    originY: MAZE_RECT.y + (MAZE_RECT.height - height) / 2,
    width,
    height,
  };
}

export function cellToPixels(geometry, x, y) {
  return { px: geometry.originX + x * geometry.cell, py: geometry.originY + y * geometry.cell };
}

export function drawScene(ctx, state, t) {
  const geometry = mazeGeometry(state);
  // A sting jolts the whole stage for a third of a second (shake decays in
  // entities.js; staged screenshots sit at shake 0, so frames stay exact).
  ctx.save();
  if (state.shake > 0) {
    const jolt = state.shake * state.shake * 7;
    ctx.translate(Math.sin(t * 81) * jolt, Math.cos(t * 67) * jolt * 0.7);
  }
  drawAbyssBackdrop(ctx, state, t);
  drawMazeFrame(ctx, geometry);
  ctx.save();
  roundRectPath(ctx, geometry.originX - 6, geometry.originY - 6,
    geometry.width + 12, geometry.height + 12, 14);
  ctx.clip();
  drawCoralFloor(ctx, state, geometry, t);
  drawExitBeam(ctx, state, geometry, t);
  drawGlowMarkers(ctx, state, geometry, t);
  drawUrchinSnares(ctx, state, geometry, t);
  drawPearls(ctx, state, geometry, t);
  drawCoralWalls(ctx, state, geometry);
  drawExitGate(ctx, state, geometry, t);
  drawBubbleWake(ctx, state, geometry);
  drawJellyfishSentries(ctx, state, geometry, t);
  drawPipTheDivingBell(ctx, state, geometry, t);
  drawParticles(ctx, state, geometry);
  drawSonarPing(ctx, state, geometry, t);
  drawFogOfWar(ctx, state, geometry);
  drawFloaters(ctx, state, geometry);
  ctx.restore();
  drawDepthNamePlate(ctx, state);
  ctx.restore();
  if (state.flashRed > 0) {
    ctx.fillStyle = `rgba(255, 45, 45, ${state.flashRed * 0.28})`;
    ctx.fillRect(0, 0, 1280, 720);
  }
}

function drawAbyssBackdrop(ctx, state, t) {
  const gradient = ctx.createLinearGradient(0, 0, 0, 720);
  gradient.addColorStop(0, '#0a2c47');
  gradient.addColorStop(0.45, PALETTE.deep);
  gradient.addColorStop(1, PALETTE.deeper);
  ctx.fillStyle = gradient;
  ctx.fillRect(-10, -10, 1300, 740); // oversized so the sting shake never bares an edge
  // Shafts of surface light slanting down through the water.
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  for (let i = 0; i < 5; i++) {
    const sway = Math.sin(t * 0.16 + i * 1.9) * 26;
    const x = 90 + i * 250 + sway;
    const ray = ctx.createLinearGradient(x, 0, x + 190, 720);
    ray.addColorStop(0, 'rgba(120, 210, 255, 0.10)');
    ray.addColorStop(1, 'rgba(120, 210, 255, 0)');
    ctx.fillStyle = ray;
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x + 74, 0);
    ctx.lineTo(x + 300, 720);
    ctx.lineTo(x + 150, 720);
    ctx.closePath();
    ctx.fill();
  }
  ctx.restore();
  // Drifting plankton motes.
  ctx.fillStyle = 'rgba(170, 230, 255, 0.5)';
  for (let i = 0; i < 70; i++) {
    const hx = cellHash(i, 7, 31);
    const hy = cellHash(i, 13, 47);
    const px = hx * 1280 + Math.sin(t * 0.4 + i) * 7;
    const py = ((hy + t * 0.008 * (0.5 + hx)) % 1) * 720;
    ctx.globalAlpha = 0.16 + hx * 0.4;
    ctx.beginPath();
    ctx.arc(px, py, 1 + hx * 1.7, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
}

function drawMazeFrame(ctx, geometry) {
  ctx.save();
  ctx.shadowColor = 'rgba(0,0,0,0.55)';
  ctx.shadowBlur = 24;
  ctx.shadowOffsetY = 8;
  roundRectPath(ctx, MAZE_RECT.x, MAZE_RECT.y, MAZE_RECT.width, MAZE_RECT.height, 20);
  ctx.fillStyle = '#07203a';
  ctx.fill();
  ctx.restore();
  roundRectPath(ctx, MAZE_RECT.x, MAZE_RECT.y, MAZE_RECT.width, MAZE_RECT.height, 20);
  ctx.strokeStyle = 'rgba(201, 151, 63, 0.85)';
  ctx.lineWidth = 3;
  ctx.stroke();
  roundRectPath(ctx, geometry.originX - 6, geometry.originY - 6,
    geometry.width + 12, geometry.height + 12, 14);
  ctx.strokeStyle = 'rgba(120, 200, 230, 0.28)';
  ctx.lineWidth = 1.5;
  ctx.stroke();
}

function drawCoralFloor(ctx, state, geometry, t) {
  const { cell } = geometry;
  for (const mazeCell of state.maze.cells) {
    const { px, py } = cellToPixels(geometry, mazeCell.col, mazeCell.row);
    const shade = cellHash(mazeCell.col, mazeCell.row, 3);
    ctx.fillStyle = shade < 0.36 ? PALETTE.floorA : shade < 0.72 ? PALETTE.floorB : PALETTE.floorC;
    ctx.fillRect(px, py, cell + 0.5, cell + 0.5);
    // Sandy speckle so corridors feel like stone, not graph paper.
    ctx.fillStyle = 'rgba(190, 225, 215, 0.13)';
    for (let s = 0; s < 3; s++) {
      const sx = px + cellHash(mazeCell.col, mazeCell.row, 10 + s) * cell;
      const sy = py + cellHash(mazeCell.col, mazeCell.row, 20 + s) * cell;
      ctx.beginPath();
      ctx.arc(sx, sy, 1.1 + shade * 1.3, 0, Math.PI * 2);
      ctx.fill();
    }
    if (cellHash(mazeCell.col, mazeCell.row, 55) < 0.09) {
      drawAnemone(ctx, px + cell * (0.22 + shade * 0.56), py + cell * 0.78,
        cell * 0.16, mazeCell.col * 3 + mazeCell.row, t);
    }
  }
  // The start dock: a brass ring where Pip begins each depth.
  const start = cellToPixels(geometry, state.startCell.col + 0.5, state.startCell.row + 0.5);
  ctx.strokeStyle = 'rgba(217, 164, 65, 0.75)';
  ctx.lineWidth = 2.5;
  ctx.setLineDash([5, 4]);
  ctx.beginPath();
  ctx.arc(start.px, start.py, cell * 0.4, 0, Math.PI * 2);
  ctx.stroke();
  ctx.setLineDash([]);
}

function drawAnemone(ctx, x, y, radius, seed, t) {
  const colours = [PALETTE.anemone, PALETTE.anemoneBlue, '#7dffce'];
  ctx.save();
  ctx.shadowColor = colours[seed % colours.length];
  ctx.shadowBlur = 9;
  ctx.strokeStyle = colours[seed % colours.length];
  ctx.lineWidth = Math.max(1.6, radius * 0.22);
  ctx.lineCap = 'round';
  for (let i = 0; i < 7; i++) {
    const angle = -Math.PI / 2 + (i - 3) * 0.34 + Math.sin(t * 2.1 + seed + i) * 0.13;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.quadraticCurveTo(
      x + Math.cos(angle) * radius * 0.6, y + Math.sin(angle) * radius * 0.6,
      x + Math.cos(angle) * radius, y + Math.sin(angle) * radius);
    ctx.stroke();
    ctx.fillStyle = '#eafffb';
    ctx.beginPath();
    ctx.arc(x + Math.cos(angle) * radius, y + Math.sin(angle) * radius, radius * 0.13, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

function wallSegments(state) {
  const segments = [];
  for (const cell of state.maze.cells) {
    if (cell.walls.N) segments.push({ x1: cell.col, y1: cell.row, x2: cell.col + 1, y2: cell.row, col: cell.col, row: cell.row });
    if (cell.walls.W) segments.push({ x1: cell.col, y1: cell.row, x2: cell.col, y2: cell.row + 1, col: cell.col, row: cell.row });
    if (cell.row === state.maze.rows - 1 && cell.walls.S) {
      segments.push({ x1: cell.col, y1: cell.row + 1, x2: cell.col + 1, y2: cell.row + 1, col: cell.col, row: cell.row });
    }
    if (cell.col === state.maze.cols - 1 && cell.walls.E) {
      segments.push({ x1: cell.col + 1, y1: cell.row, x2: cell.col + 1, y2: cell.row + 1, col: cell.col, row: cell.row });
    }
  }
  return segments;
}

const CORAL_TONES = ['#d95d6a', '#e56b74', '#ef7fa8', '#f08a4b', '#c94f63', '#e8795f'];
const CORAL_CRESTS = ['#ffb3a0', '#ffc4b2', '#ffc2d9', '#ffbe8a', '#ffa08e', '#ffb08a'];

function drawCoralWalls(ctx, state, geometry) {
  const { cell } = geometry;
  const thickness = clamp(cell * 0.27, 5, 11.5);
  const segments = wallSegments(state);
  ctx.lineCap = 'round';
  // Shadowed base, dropped a few pixels so every branch sits proud of the floor.
  ctx.strokeStyle = 'rgba(46, 10, 24, 0.72)';
  ctx.lineWidth = thickness + 4.5;
  ctx.beginPath();
  for (const seg of segments) {
    const a = cellToPixels(geometry, seg.x1, seg.y1);
    const b = cellToPixels(geometry, seg.x2, seg.y2);
    ctx.moveTo(a.px, a.py + 3.2);
    ctx.lineTo(b.px, b.py + 3.2);
  }
  ctx.stroke();
  ctx.strokeStyle = PALETTE.coralDark;
  ctx.lineWidth = thickness + 3;
  ctx.beginPath();
  for (const seg of segments) {
    const a = cellToPixels(geometry, seg.x1, seg.y1);
    const b = cellToPixels(geometry, seg.x2, seg.y2);
    ctx.moveTo(a.px, a.py + 1.4);
    ctx.lineTo(b.px, b.py + 1.4);
  }
  ctx.stroke();
  // Main branches: hue drifts segment by segment (deterministic from position),
  // then a sunlit crest along the top edge and shade under the belly, so the
  // reef reads as rounded coral rather than flat pink piping.
  for (const seg of segments) {
    const toneIndex = Math.floor(cellHash(seg.col, seg.row, seg.x1 === seg.x2 ? 71 : 72) * CORAL_TONES.length);
    const a = cellToPixels(geometry, seg.x1, seg.y1);
    const b = cellToPixels(geometry, seg.x2, seg.y2);
    ctx.strokeStyle = CORAL_TONES[toneIndex];
    ctx.lineWidth = thickness;
    ctx.beginPath();
    ctx.moveTo(a.px, a.py);
    ctx.lineTo(b.px, b.py);
    ctx.stroke();
    ctx.strokeStyle = 'rgba(94, 24, 44, 0.5)';
    ctx.lineWidth = thickness * 0.34;
    ctx.beginPath();
    ctx.moveTo(a.px, a.py + thickness * 0.3);
    ctx.lineTo(b.px, b.py + thickness * 0.3);
    ctx.stroke();
    ctx.strokeStyle = CORAL_CRESTS[toneIndex];
    ctx.globalAlpha = 0.75;
    ctx.lineWidth = thickness * 0.36;
    ctx.beginPath();
    ctx.moveTo(a.px, a.py - thickness * 0.26);
    ctx.lineTo(b.px, b.py - thickness * 0.26);
    ctx.stroke();
    ctx.globalAlpha = 1;
  }
  // Polyp bumps along each branch: pale mouths, pink knuckles, the odd white
  // tip, and a short side-shoot here and there for a hand-grown silhouette.
  for (const seg of segments) {
    const a = cellToPixels(geometry, seg.x1, seg.y1);
    const b = cellToPixels(geometry, seg.x2, seg.y2);
    const horizontal = seg.y1 === seg.y2;
    for (let i = 0; i < 4; i++) {
      const u = 0.12 + i * 0.25 + cellHash(seg.col, seg.row, 80 + i) * 0.13;
      const px = a.px + (b.px - a.px) * u;
      const py = a.py + (b.py - a.py) * u;
      const kind = cellHash(seg.col, seg.row, 95 + i);
      ctx.fillStyle = kind < 0.3 ? 'rgba(255, 236, 214, 0.95)'
        : kind < 0.72 ? 'rgba(255, 183, 166, 0.8)' : 'rgba(255, 214, 226, 0.85)';
      ctx.beginPath();
      ctx.arc(px, py - thickness * 0.24,
        thickness * (0.17 + cellHash(seg.col, seg.row, 90 + i) * 0.15), 0, Math.PI * 2);
      ctx.fill();
      if (kind > 0.86) {
        // A stubby shoot reaching off the branch, tipped in white.
        const side = cellHash(seg.col, seg.row, 105 + i) < 0.5 ? -1 : 1;
        const reach = thickness * (0.85 + kind * 0.5);
        const tipX = horizontal ? px : px + side * reach;
        const tipY = horizontal ? py + side * reach : py;
        ctx.strokeStyle = 'rgba(239, 127, 168, 0.85)';
        ctx.lineWidth = thickness * 0.34;
        ctx.beginPath();
        ctx.moveTo(px, py);
        ctx.lineTo(tipX, tipY);
        ctx.stroke();
        ctx.fillStyle = 'rgba(255, 244, 230, 0.95)';
        ctx.beginPath();
        ctx.arc(tipX, tipY, thickness * 0.17, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }
}

function drawExitBeam(ctx, state, geometry, t) {
  const exit = cellToPixels(geometry, state.exitCell.col + 0.5, state.exitCell.row + 0.5);
  const unlocked = exitUnlocked(state);
  const strength = unlocked ? 0.4 + Math.sin(t * 2.4) * 0.08 : 0.24 + Math.sin(t * 2.4) * 0.04;
  const beam = ctx.createLinearGradient(0, geometry.originY, 0, exit.py);
  beam.addColorStop(0, `rgba(255, 220, 120, ${strength})`);
  beam.addColorStop(1, `rgba(255, 201, 60, ${strength * 0.25})`);
  ctx.fillStyle = beam;
  ctx.beginPath();
  ctx.moveTo(exit.px - geometry.cell * 0.42, exit.py);
  ctx.lineTo(exit.px - geometry.cell * 1.05, geometry.originY - 8);
  ctx.lineTo(exit.px + geometry.cell * 1.05, geometry.originY - 8);
  ctx.lineTo(exit.px + geometry.cell * 0.42, exit.py);
  ctx.closePath();
  ctx.fill();
}

function drawExitGate(ctx, state, geometry, t) {
  const { cell } = geometry;
  const exit = cellToPixels(geometry, state.exitCell.col + 0.5, state.exitCell.row + 0.5);
  const unlocked = exitUnlocked(state);
  const pulse = 1 + Math.sin(t * 3) * 0.04;
  ctx.save();
  ctx.translate(exit.px, exit.py);
  // Wide golden halo: the way out must be findable at thumbnail size, chained
  // or not, so the glow spills well past the gate's own cell.
  const halo = ctx.createRadialGradient(0, 0, 2, 0, 0, cell * 1.6);
  halo.addColorStop(0, unlocked ? 'rgba(255, 224, 130, 0.72)' : 'rgba(255, 205, 80, 0.55)');
  halo.addColorStop(0.55, 'rgba(255, 201, 60, 0.22)');
  halo.addColorStop(1, 'rgba(255, 201, 60, 0)');
  ctx.fillStyle = halo;
  ctx.beginPath();
  ctx.arc(0, 0, cell * 1.6, 0, Math.PI * 2);
  ctx.fill();
  // Light pouring through the doorway first, bright even behind the chains.
  const door = ctx.createLinearGradient(0, -cell * 0.58, 0, cell * 0.52);
  door.addColorStop(0, unlocked ? 'rgba(255, 248, 205, 1)' : 'rgba(255, 226, 140, 0.88)');
  door.addColorStop(1, unlocked ? 'rgba(255, 201, 60, 0.7)' : 'rgba(214, 160, 60, 0.55)');
  ctx.fillStyle = door;
  ctx.beginPath();
  ctx.moveTo(-cell * 0.35, cell * 0.52);
  ctx.lineTo(-cell * 0.35, -cell * 0.14);
  ctx.arc(0, -cell * 0.14, cell * 0.35, Math.PI, 0);
  ctx.lineTo(cell * 0.35, cell * 0.52);
  ctx.closePath();
  ctx.fill();
  // The arch itself, nearly filling the cell: two brass pillars, golden brow.
  ctx.strokeStyle = unlocked ? PALETTE.exitGold : '#e0aa34';
  ctx.lineWidth = Math.max(5.5, cell * 0.21);
  ctx.lineCap = 'round';
  ctx.shadowColor = 'rgba(255, 201, 60, 0.95)';
  ctx.shadowBlur = unlocked ? 20 : 13;
  ctx.beginPath();
  ctx.moveTo(-cell * 0.45, cell * 0.52);
  ctx.lineTo(-cell * 0.45, -cell * 0.14);
  ctx.arc(0, -cell * 0.14, cell * 0.45 * pulse, Math.PI, 0);
  ctx.lineTo(cell * 0.45, cell * 0.52);
  ctx.stroke();
  ctx.shadowBlur = 0;
  // Pillar feet and a bright crest line along the brow.
  ctx.fillStyle = '#8a5a1d';
  for (const side of [-1, 1]) {
    ctx.beginPath();
    ctx.ellipse(side * cell * 0.45, cell * 0.52, cell * 0.15, cell * 0.07, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.strokeStyle = 'rgba(255, 246, 205, 0.9)';
  ctx.lineWidth = Math.max(2, cell * 0.06);
  ctx.beginPath();
  ctx.arc(0, -cell * 0.14, cell * 0.45 * pulse, Math.PI * 1.12, Math.PI * 1.62);
  ctx.stroke();
  if (!unlocked) {
    // Three chains across the doorway, drawn link by link so "locked" reads
    // instantly, meeting at one chunky padlock.
    for (const offset of [-0.26, -0.02, 0.22]) {
      const y1 = cell * offset;
      const y2 = cell * (offset + 0.16);
      ctx.strokeStyle = '#4a3812';
      ctx.lineWidth = Math.max(3, cell * 0.085);
      ctx.beginPath();
      ctx.moveTo(-cell * 0.45, y1);
      ctx.lineTo(cell * 0.45, y2);
      ctx.stroke();
      ctx.fillStyle = '#c9a44e';
      for (let i = 0; i < 7; i++) {
        const u = 0.08 + i * 0.14;
        ctx.beginPath();
        ctx.arc(-cell * 0.45 + cell * 0.9 * u, y1 + (y2 - y1) * u,
          Math.max(1.8, cell * 0.045), 0, Math.PI * 2);
        ctx.fill();
      }
    }
    // Padlock: brass body, dark shackle, pearl-bright keyhole.
    ctx.strokeStyle = '#3d2f14';
    ctx.lineWidth = Math.max(3, cell * 0.08);
    ctx.beginPath();
    ctx.arc(0, cell * 0.02, cell * 0.11, Math.PI, 0);
    ctx.stroke();
    const lock = ctx.createLinearGradient(0, cell * 0.02, 0, cell * 0.3);
    lock.addColorStop(0, '#f4c95d');
    lock.addColorStop(1, '#9a671f');
    ctx.fillStyle = lock;
    ctx.shadowColor = 'rgba(0,0,0,0.5)';
    ctx.shadowBlur = 6;
    roundRectPath(ctx, -cell * 0.16, cell * 0.02, cell * 0.32, cell * 0.28, cell * 0.07);
    ctx.fill();
    ctx.shadowBlur = 0;
    ctx.fillStyle = '#241a04';
    ctx.beginPath();
    ctx.arc(0, cell * 0.13, cell * 0.05, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillRect(-cell * 0.022, cell * 0.13, cell * 0.044, cell * 0.09);
  } else {
    // Unlocked: sparkles rising through the open doorway.
    ctx.fillStyle = 'rgba(255, 248, 205, 0.95)';
    for (let i = 0; i < 6; i++) {
      const rise = ((t * 0.5 + i * 0.17) % 1) * cell * 0.95;
      ctx.globalAlpha = 1 - rise / (cell * 1.1);
      ctx.beginPath();
      ctx.arc(Math.sin(i * 2.4 + t * 2) * cell * 0.22, cell * 0.48 - rise,
        Math.max(1.6, cell * 0.045), 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
  }
  ctx.restore();
  // EXIT label pill, kept inside the maze even when the gate hugs an edge.
  const labelY = exit.py - cell * 0.92 < geometry.originY + 16
    ? exit.py + cell * 0.92
    : exit.py - cell * 0.92;
  const labelX = clamp(exit.px, geometry.originX + 44, geometry.originX + geometry.width - 44);
  ctx.save();
  ctx.font = `800 ${Math.max(16, cell * 0.48)}px ${FONTS.hud}`;
  const textWidth = ctx.measureText('EXIT').width;
  roundRectPath(ctx, labelX - textWidth / 2 - 12, labelY - 16, textWidth + 24, 32, 16);
  ctx.fillStyle = unlocked ? PALETTE.exitGold : '#e8b23e';
  ctx.shadowColor = 'rgba(255, 201, 60, 0.85)';
  ctx.shadowBlur = 14;
  ctx.fill();
  ctx.shadowBlur = 0;
  ctx.fillStyle = '#241a04';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('EXIT', labelX, labelY + 1);
  ctx.restore();
}

function drawPearls(ctx, state, geometry, t) {
  for (const pearl of state.pearls) {
    if (pearl.collected) continue;
    const { px, py } = cellToPixels(geometry, pearl.x, pearl.y);
    const bob = Math.sin(t * 2.2 + pearl.phase) * geometry.cell * 0.05;
    const radius = geometry.cell * 0.26;
    ctx.save();
    ctx.translate(px, py + bob);
    const glowPulse = 1 + Math.sin(t * 3.1 + pearl.phase) * 0.14;
    const glow = ctx.createRadialGradient(0, 0, 1, 0, 0, radius * 4 * glowPulse);
    glow.addColorStop(0, 'rgba(255, 222, 130, 0.78)');
    glow.addColorStop(0.5, 'rgba(255, 215, 106, 0.3)');
    glow.addColorStop(1, 'rgba(255, 215, 106, 0)');
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(0, 0, radius * 4 * glowPulse, 0, Math.PI * 2);
    ctx.fill();
    // Open shell cradling the pearl.
    ctx.fillStyle = '#b8556e';
    ctx.beginPath();
    ctx.ellipse(0, radius * 0.75, radius * 1.25, radius * 0.55, 0, 0, Math.PI);
    ctx.fill();
    ctx.fillStyle = '#e58aa0';
    ctx.beginPath();
    ctx.ellipse(0, radius * 0.62, radius * 1.05, radius * 0.42, 0, 0, Math.PI);
    ctx.fill();
    const orb = ctx.createRadialGradient(-radius * 0.35, -radius * 0.4, radius * 0.1, 0, 0, radius);
    orb.addColorStop(0, '#ffffff');
    orb.addColorStop(0.45, PALETTE.pearlCore);
    orb.addColorStop(1, '#e8a91c');
    ctx.fillStyle = orb;
    ctx.shadowColor = 'rgba(255, 215, 106, 0.95)';
    ctx.shadowBlur = 18;
    ctx.beginPath();
    ctx.arc(0, 0, radius, 0, Math.PI * 2);
    ctx.fill();
    ctx.shadowBlur = 0;
    ctx.fillStyle = 'rgba(255,255,255,0.95)';
    ctx.beginPath();
    ctx.arc(-radius * 0.36, -radius * 0.42, radius * 0.2, 0, Math.PI * 2);
    ctx.fill();
    // A four-point sparkle so the pearl twinkles even in a thumbnail.
    const twinkle = radius * (1.15 + Math.sin(t * 3.6 + pearl.phase) * 0.3);
    ctx.strokeStyle = 'rgba(255, 243, 196, 0.9)';
    ctx.lineWidth = Math.max(1.6, radius * 0.11);
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(-twinkle, -radius * 0.55);
    ctx.lineTo(twinkle, -radius * 0.55);
    ctx.moveTo(0, -radius * 0.55 - twinkle * 0.72);
    ctx.lineTo(0, -radius * 0.55 + twinkle * 0.72);
    ctx.stroke();
    ctx.restore();
  }
}

function drawUrchinSnares(ctx, state, geometry, t) {
  for (const urchin of state.urchins) {
    const { px, py } = cellToPixels(geometry, urchin.x, urchin.y);
    const radius = geometry.cell * 0.2;
    ctx.save();
    ctx.translate(px, py);
    ctx.strokeStyle = '#1b1026';
    ctx.lineWidth = Math.max(2, geometry.cell * 0.055);
    ctx.lineCap = 'round';
    for (let i = 0; i < 12; i++) {
      const angle = (i / 12) * Math.PI * 2 + Math.sin(t * 1.6 + i) * 0.05;
      ctx.beginPath();
      ctx.moveTo(Math.cos(angle) * radius * 0.5, Math.sin(angle) * radius * 0.5);
      ctx.lineTo(Math.cos(angle) * radius * 1.55, Math.sin(angle) * radius * 1.55);
      ctx.stroke();
      ctx.fillStyle = '#c86bff';
      ctx.beginPath();
      ctx.arc(Math.cos(angle) * radius * 1.55, Math.sin(angle) * radius * 1.55,
        Math.max(1.4, geometry.cell * 0.035), 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.fillStyle = '#241335';
    ctx.beginPath();
    ctx.arc(0, 0, radius, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#ff5d5d';
    ctx.beginPath();
    ctx.arc(-radius * 0.3, -radius * 0.15, radius * 0.14, 0, Math.PI * 2);
    ctx.arc(radius * 0.3, -radius * 0.15, radius * 0.14, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
}

function drawGlowMarkers(ctx, state, geometry, t) {
  for (const marker of state.markers) {
    const { px, py } = cellToPixels(geometry, marker.x, marker.y);
    const size = geometry.cell * (0.24 + Math.sin(t * 3.2) * 0.03);
    ctx.save();
    ctx.translate(px, py);
    ctx.shadowColor = PALETTE.anemone;
    ctx.shadowBlur = 15;
    ctx.fillStyle = PALETTE.anemone;
    ctx.beginPath();
    ctx.moveTo(0, -size);
    ctx.lineTo(size * 0.62, 0);
    ctx.lineTo(0, size);
    ctx.lineTo(-size * 0.62, 0);
    ctx.closePath();
    ctx.fill();
    ctx.shadowBlur = 0;
    ctx.fillStyle = '#eafffb';
    ctx.beginPath();
    ctx.arc(0, 0, size * 0.24, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
}

function drawJellyfishSentries(ctx, state, geometry, t) {
  for (const jelly of state.jellyfish) {
    const { px, py } = cellToPixels(geometry, jelly.x, jelly.y);
    const radius = geometry.cell * 0.41;
    const pulse = 1 + Math.sin(t * 3.4 + jelly.phase) * 0.14;
    const bob = Math.sin(t * 2 + jelly.phase) * geometry.cell * 0.05;
    const main = jelly.hue === 0 ? PALETTE.jelly : PALETTE.jellyPink;
    ctx.save();
    ctx.translate(px, py + bob);
    ctx.scale(pulse, 2 - pulse > 1.12 ? 1.12 : 2 - pulse);
    const glow = ctx.createRadialGradient(0, 0, 1, 0, 0, radius * 2.8);
    glow.addColorStop(0, jelly.hue === 0 ? 'rgba(185, 140, 255, 0.58)' : 'rgba(255, 143, 208, 0.58)');
    glow.addColorStop(0.55, jelly.hue === 0 ? 'rgba(150, 100, 255, 0.2)' : 'rgba(255, 110, 190, 0.2)');
    glow.addColorStop(1, 'rgba(185, 140, 255, 0)');
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(0, 0, radius * 2.8, 0, Math.PI * 2);
    ctx.fill();
    // Tentacles first, waving behind the bell.
    ctx.lineCap = 'round';
    for (let i = 0; i < 6; i++) {
      const startX = -radius * 0.75 + i * radius * 0.3;
      const wave = Math.sin(t * 4.2 + jelly.phase + i * 1.3) * radius * 0.24;
      ctx.strokeStyle = main;
      ctx.globalAlpha = 0.92;
      ctx.lineWidth = Math.max(2.2, radius * 0.15);
      ctx.beginPath();
      ctx.moveTo(startX, radius * 0.32);
      ctx.bezierCurveTo(
        startX + wave, radius * 0.75,
        startX - wave, radius * 1.05,
        startX + wave * 0.7, radius * 1.42);
      ctx.stroke();
    }
    ctx.globalAlpha = 1;
    // Translucent bell with glowing organs inside.
    const bell = ctx.createRadialGradient(-radius * 0.3, -radius * 0.55, radius * 0.15, 0, 0, radius * 1.15);
    bell.addColorStop(0, 'rgba(255,255,255,0.92)');
    bell.addColorStop(0.4, main);
    bell.addColorStop(1, jelly.hue === 0 ? 'rgba(110, 70, 200, 0.88)' : 'rgba(200, 70, 150, 0.88)');
    ctx.fillStyle = bell;
    ctx.shadowColor = main;
    ctx.shadowBlur = 22;
    ctx.beginPath();
    ctx.arc(0, radius * 0.28, radius, Math.PI, 0);
    ctx.quadraticCurveTo(radius * 0.6, radius * 0.52, radius * 0.3, radius * 0.34);
    ctx.quadraticCurveTo(0, radius * 0.56, -radius * 0.3, radius * 0.34);
    ctx.quadraticCurveTo(-radius * 0.6, radius * 0.52, -radius, radius * 0.28);
    ctx.closePath();
    ctx.fill();
    ctx.shadowBlur = 0;
    ctx.fillStyle = 'rgba(255, 240, 200, 0.85)';
    for (const [ox, oy] of [[-0.34, -0.18], [0.05, -0.34], [0.4, -0.12]]) {
      ctx.beginPath();
      ctx.ellipse(ox * radius, oy * radius, radius * 0.17, radius * 0.24, ox, 0, Math.PI * 2);
      ctx.fill();
    }
    // Stern sentry eyes: this is not a friendly jellyfish.
    ctx.fillStyle = '#241335';
    for (const side of [-1, 1]) {
      ctx.beginPath();
      ctx.arc(side * radius * 0.34, radius * 0.02, radius * 0.1, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#241335';
      ctx.lineWidth = Math.max(2, radius * 0.09);
      ctx.beginPath();
      ctx.moveTo(side * radius * 0.14, -radius * 0.24);
      ctx.lineTo(side * radius * 0.52, -radius * 0.12);
      ctx.stroke();
    }
    ctx.restore();
  }
}

function drawPipTheDivingBell(ctx, state, geometry, t) {
  const player = state.player;
  const { px, py } = cellToPixels(geometry, player.x, player.y);
  const radius = geometry.cell * 0.45;
  const bob = Math.sin(t * 3 + player.stepCycle * 2) * radius * 0.08;
  ctx.save();
  ctx.translate(px, py + bob);
  // Squash with each paddle stroke; a dash stretches him along the swim.
  const squash = Math.sin(player.stepCycle * 6) * 0.045;
  const stretch = player.dashing ? 0.07 : 0;
  ctx.scale(1 + squash + stretch, 1 - squash - stretch * 0.5);
  if (player.invulnerable > 0 && Math.floor(t * 9) % 2 === 0) ctx.globalAlpha = 0.45;
  // Lamp cone in the facing direction.
  ctx.save();
  ctx.rotate(player.facing);
  const cone = ctx.createRadialGradient(0, 0, radius * 0.4, 0, 0, geometry.cell * 2.5);
  cone.addColorStop(0, 'rgba(255, 240, 180, 0.34)');
  cone.addColorStop(1, 'rgba(255, 240, 180, 0)');
  ctx.fillStyle = cone;
  ctx.beginPath();
  ctx.moveTo(radius * 0.5, 0);
  ctx.arc(0, 0, geometry.cell * 2.5, -0.42, 0.42);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
  // Soft shadow on the stone.
  ctx.fillStyle = 'rgba(0, 0, 0, 0.35)';
  ctx.beginPath();
  ctx.ellipse(0, radius * 1.02, radius * 0.95, radius * 0.3, 0, 0, Math.PI * 2);
  ctx.fill();
  // Little fin feet paddling.
  ctx.fillStyle = PALETTE.brassDark;
  for (const side of [-1, 1]) {
    const paddle = Math.sin(player.stepCycle * 6 + (side > 0 ? Math.PI : 0)) * radius * 0.22;
    ctx.beginPath();
    ctx.ellipse(side * radius * 0.45, radius * 0.92 + paddle * 0.3, radius * 0.34, radius * 0.16, side * 0.4, 0, Math.PI * 2);
    ctx.fill();
  }
  // Arms.
  ctx.strokeStyle = PALETTE.brassDark;
  ctx.lineWidth = radius * 0.24;
  ctx.lineCap = 'round';
  for (const side of [-1, 1]) {
    const swing = Math.sin(player.stepCycle * 6 + (side > 0 ? 0 : Math.PI)) * radius * 0.2;
    ctx.beginPath();
    ctx.moveTo(side * radius * 0.82, radius * 0.25);
    ctx.quadraticCurveTo(side * radius * 1.18, radius * 0.5 + swing, side * radius * 1.05, radius * 0.82 + swing);
    ctx.stroke();
    ctx.fillStyle = PALETTE.brass;
    ctx.beginPath();
    ctx.arc(side * radius * 1.05, radius * 0.82 + swing, radius * 0.2, 0, Math.PI * 2);
    ctx.fill();
  }
  // The brass bell hull.
  const hull = ctx.createLinearGradient(-radius, -radius, radius, radius);
  hull.addColorStop(0, '#f4c95d');
  hull.addColorStop(0.55, PALETTE.brass);
  hull.addColorStop(1, '#9a671f');
  ctx.fillStyle = hull;
  ctx.shadowColor = 'rgba(0,0,0,0.45)';
  ctx.shadowBlur = 8;
  ctx.shadowOffsetY = 3;
  ctx.beginPath();
  ctx.arc(0, radius * 0.18, radius, Math.PI, 0);
  ctx.lineTo(radius * 0.92, radius * 0.78);
  ctx.quadraticCurveTo(0, radius * 1.02, -radius * 0.92, radius * 0.78);
  ctx.closePath();
  ctx.fill();
  ctx.shadowBlur = 0;
  ctx.shadowOffsetY = 0;
  // Riveted rim.
  ctx.fillStyle = '#7c5216';
  ctx.beginPath();
  ctx.ellipse(0, radius * 0.8, radius * 0.94, radius * 0.2, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#ffe1a0';
  for (let i = 0; i < 7; i++) {
    ctx.beginPath();
    ctx.arc(-radius * 0.72 + i * radius * 0.24, radius * 0.8, radius * 0.055, 0, Math.PI * 2);
    ctx.fill();
  }
  // Glass porthole with Pip's face inside.
  const glass = ctx.createRadialGradient(-radius * 0.2, -radius * 0.35, radius * 0.1, 0, -radius * 0.05, radius * 0.66);
  glass.addColorStop(0, '#d8f6ff');
  glass.addColorStop(0.6, '#6fc3d9');
  glass.addColorStop(1, '#2a6d8a');
  ctx.fillStyle = glass;
  ctx.beginPath();
  ctx.arc(0, -radius * 0.05, radius * 0.62, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#6e4a12';
  ctx.lineWidth = radius * 0.13;
  ctx.stroke();
  const lookX = Math.cos(player.facing) * radius * 0.12;
  const lookY = Math.sin(player.facing) * radius * 0.08;
  ctx.fillStyle = '#12303f';
  for (const side of [-1, 1]) {
    ctx.beginPath();
    ctx.arc(side * radius * 0.24 + lookX, -radius * 0.14 + lookY, radius * 0.11, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(side * radius * 0.24 + lookX + radius * 0.04, -radius * 0.18 + lookY, radius * 0.04, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#12303f';
  }
  ctx.strokeStyle = '#12303f';
  ctx.lineWidth = radius * 0.07;
  ctx.beginPath();
  ctx.arc(lookX, radius * 0.12 + lookY, radius * 0.2, 0.25, Math.PI - 0.25);
  ctx.stroke();
  ctx.fillStyle = 'rgba(255, 150, 160, 0.65)';
  for (const side of [-1, 1]) {
    ctx.beginPath();
    ctx.ellipse(side * radius * 0.42, radius * 0.1, radius * 0.13, radius * 0.08, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  // Glass shine.
  ctx.strokeStyle = 'rgba(255,255,255,0.75)';
  ctx.lineWidth = radius * 0.09;
  ctx.beginPath();
  ctx.arc(0, -radius * 0.05, radius * 0.48, Math.PI * 1.12, Math.PI * 1.48);
  ctx.stroke();
  // Headlamp on top.
  ctx.fillStyle = '#6e4a12';
  ctx.fillRect(-radius * 0.14, -radius * 1.12, radius * 0.28, radius * 0.3);
  ctx.fillStyle = '#fff3c4';
  ctx.shadowColor = 'rgba(255, 240, 180, 0.95)';
  ctx.shadowBlur = 14;
  ctx.beginPath();
  ctx.arc(0, -radius * 1.16, radius * 0.17, 0, Math.PI * 2);
  ctx.fill();
  ctx.shadowBlur = 0;
  // Bubbles escaping the hull.
  ctx.strokeStyle = 'rgba(210, 245, 255, 0.8)';
  ctx.lineWidth = 1.4;
  for (let i = 0; i < 3; i++) {
    const rise = ((t * 0.55 + i * 0.33) % 1) * radius * 1.7;
    ctx.globalAlpha = 0.85 - rise / (radius * 2.2);
    ctx.beginPath();
    ctx.arc(radius * (0.55 + i * 0.16) + Math.sin(t * 5 + i * 2) * 2,
      -radius * 0.7 - rise, radius * (0.07 + i * 0.025), 0, Math.PI * 2);
    ctx.stroke();
  }
  ctx.globalAlpha = 1;
  ctx.restore();
}

// Pip's bubble wake (spawned in entities.js while he swims).
function drawBubbleWake(ctx, state, geometry) {
  ctx.save();
  ctx.strokeStyle = 'rgba(205, 242, 255, 0.85)';
  ctx.lineWidth = 1.5;
  for (const bubble of state.bubbles) {
    const { px, py } = cellToPixels(geometry, bubble.x, bubble.y);
    const fade = 1 - bubble.age / bubble.life;
    ctx.globalAlpha = fade * 0.8;
    ctx.beginPath();
    ctx.arc(px, py, bubble.size * geometry.cell * (1.25 - fade * 0.4), 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = 'rgba(255,255,255,0.7)';
    ctx.beginPath();
    ctx.arc(px - bubble.size * geometry.cell * 0.35, py - bubble.size * geometry.cell * 0.35,
      Math.max(1, bubble.size * geometry.cell * 0.22), 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

// Pickup / sting / gate sparks.
function drawParticles(ctx, state, geometry) {
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  for (const particle of state.particles) {
    const { px, py } = cellToPixels(geometry, particle.x, particle.y);
    const fade = 1 - particle.age / particle.life;
    ctx.globalAlpha = fade;
    ctx.fillStyle = particle.colour;
    ctx.shadowColor = particle.colour;
    ctx.shadowBlur = 9;
    ctx.beginPath();
    ctx.arc(px, py, Math.max(1.2, particle.size * geometry.cell * fade), 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

// Rising labels: +12s, PEARL!, GATE OPEN! — drawn after the fog so the price
// of a sting (and the prize) is never dimmed.
function drawFloaters(ctx, state, geometry) {
  ctx.save();
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  for (const floater of state.floaters) {
    const { px, py } = cellToPixels(geometry, floater.x, floater.y);
    const rise = (floater.age / floater.life) * geometry.cell * 1.15;
    const fade = floater.age < floater.life * 0.65
      ? 1
      : 1 - (floater.age - floater.life * 0.65) / (floater.life * 0.35);
    const pop = 1 + Math.max(0, 0.35 - floater.age * 1.6);
    ctx.globalAlpha = fade;
    ctx.font = `800 ${Math.round(Math.max(19, geometry.cell * 0.58) * pop)}px ${FONTS.hud}`;
    ctx.lineWidth = 5;
    ctx.strokeStyle = 'rgba(4, 16, 31, 0.85)';
    ctx.strokeText(floater.text, px, py - rise);
    ctx.fillStyle = floater.colour;
    ctx.shadowColor = floater.colour;
    ctx.shadowBlur = 12;
    ctx.fillText(floater.text, px, py - rise);
    ctx.shadowBlur = 0;
  }
  ctx.restore();
}

function drawSonarPing(ctx, state, geometry, t) {
  if (!state.sonarPing) return;
  const origin = cellToPixels(geometry, state.sonarPing.x, state.sonarPing.y);
  const age = state.sonarPing.age;
  ctx.save();
  for (let ring = 0; ring < 3; ring++) {
    const ringAge = age - ring * 0.22;
    if (ringAge < 0) continue;
    const radius = ringAge * geometry.cell * 7.5;
    ctx.strokeStyle = `rgba(63, 232, 216, ${Math.max(0, 0.75 - ringAge * 0.55)})`;
    ctx.lineWidth = 3.5 - ring * 0.8;
    ctx.beginPath();
    ctx.arc(origin.px, origin.py, radius, 0, Math.PI * 2);
    ctx.stroke();
  }
  // Bearing arrow toward the nearest pearl, or the gate once pearls are done.
  const prize = nearestPrize(state);
  const angle = Math.atan2(prize.y - state.player.y, prize.x - state.player.x);
  const arrowLength = geometry.cell * 2.1;
  const tipX = origin.px + Math.cos(angle) * arrowLength;
  const tipY = origin.py + Math.sin(angle) * arrowLength;
  ctx.strokeStyle = prize.kind === 'exit' ? PALETTE.exitGold : PALETTE.pearl;
  ctx.fillStyle = prize.kind === 'exit' ? PALETTE.exitGold : PALETTE.pearl;
  ctx.lineWidth = 5;
  ctx.lineCap = 'round';
  ctx.shadowColor = 'rgba(255, 215, 106, 0.9)';
  ctx.shadowBlur = 12;
  ctx.beginPath();
  ctx.moveTo(origin.px + Math.cos(angle) * geometry.cell * 0.55,
    origin.py + Math.sin(angle) * geometry.cell * 0.55);
  ctx.lineTo(tipX, tipY);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(tipX + Math.cos(angle) * 17, tipY + Math.sin(angle) * 17);
  ctx.lineTo(tipX + Math.cos(angle + 2.55) * 15, tipY + Math.sin(angle + 2.55) * 15);
  ctx.lineTo(tipX + Math.cos(angle - 2.55) * 15, tipY + Math.sin(angle - 2.55) * 15);
  ctx.closePath();
  ctx.fill();
  ctx.shadowBlur = 0;
  const label = prize.kind === 'exit' ? 'EXIT →' : 'PEARL →';
  ctx.font = `800 16px ${FONTS.hud}`;
  const width = ctx.measureText(label).width;
  const labelX = clamp(tipX, geometry.originX + width / 2 + 14, geometry.originX + geometry.width - width / 2 - 14);
  const labelY = clamp(tipY - 30, geometry.originY + 20, geometry.originY + geometry.height - 16);
  roundRectPath(ctx, labelX - width / 2 - 10, labelY - 14, width + 20, 28, 14);
  ctx.fillStyle = 'rgba(6, 24, 46, 0.88)';
  ctx.fill();
  ctx.strokeStyle = PALETTE.pearl;
  ctx.lineWidth = 1.6;
  ctx.stroke();
  ctx.fillStyle = PALETTE.pearlCore;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(label, labelX, labelY + 1);
  ctx.restore();
}

function drawFogOfWar(ctx, state, geometry) {
  const player = cellToPixels(geometry, state.player.x, state.player.y);
  const fog = ctx.createRadialGradient(
    player.px, player.py, geometry.cell * 2.6,
    player.px, player.py, geometry.cell * 11);
  fog.addColorStop(0, 'rgba(3, 12, 24, 0)');
  fog.addColorStop(0.55, 'rgba(3, 12, 24, 0.16)');
  fog.addColorStop(1, 'rgba(3, 12, 24, 0.5)');
  ctx.fillStyle = fog;
  ctx.fillRect(geometry.originX - 8, geometry.originY - 8, geometry.width + 16, geometry.height + 16);
  // Warm lamp glow around Pip so the eye lands on him first.
  const lamp = ctx.createRadialGradient(player.px, player.py, 2, player.px, player.py, geometry.cell * 2.4);
  lamp.addColorStop(0, 'rgba(255, 236, 170, 0.2)');
  lamp.addColorStop(1, 'rgba(255, 236, 170, 0)');
  ctx.fillStyle = lamp;
  ctx.beginPath();
  ctx.arc(player.px, player.py, geometry.cell * 2.4, 0, Math.PI * 2);
  ctx.fill();
}

function drawDepthNamePlate(ctx, state) {
  const level = currentLevel(state);
  const text = `DEPTH ${state.levelIndex + 1} · ${level.name}`;
  ctx.save();
  ctx.font = `700 17px ${FONTS.hud}`;
  const width = ctx.measureText(text).width;
  roundRectPath(ctx, MAZE_RECT.x + 14, MAZE_RECT.y + 12, width + 28, 34, 17);
  ctx.fillStyle = 'rgba(6, 24, 46, 0.82)';
  ctx.fill();
  ctx.strokeStyle = 'rgba(201, 151, 63, 0.75)';
  ctx.lineWidth = 1.5;
  ctx.stroke();
  ctx.fillStyle = PALETTE.ink;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText(text, MAZE_RECT.x + 28, MAZE_RECT.y + 30);
  ctx.restore();
}

export function roundRectPath(ctx, x, y, width, height, radius) {
  const r = Math.min(radius, width / 2, height / 2);
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + width, y, x + width, y + height, r);
  ctx.arcTo(x + width, y + height, x, y + height, r);
  ctx.arcTo(x, y + height, x, y, r);
  ctx.arcTo(x, y, x + width, y, r);
  ctx.closePath();
}
