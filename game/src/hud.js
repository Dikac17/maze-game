// hud.js — the brass-rimmed sonar panel on the right of the stage: depth, clock,
// step count, pearls, oxygen, score, and the chart that fills in as Pip explores.
// Numbers are deliberately huge so a timed, counted run reads at a glance.

import { PANEL_RECT, MAP_RECT, PALETTE, FONTS, formatClock } from './config.js';
import { roundRectPath } from './render.js';
import { computeScore, exitUnlocked } from './world.js';
import { cellIndex } from './maze.js';
import { clamp } from './random.js';

export function drawSonarPanel(ctx, state, t, nowSeconds) {
  drawPanelShell(ctx);
  drawPanelTitle(ctx, state);
  drawRunStats(ctx, state, t);
  drawSonarMap(ctx, state, t, nowSeconds);
  drawPanelLegend(ctx, state);
}

function drawPanelShell(ctx) {
  ctx.save();
  ctx.shadowColor = 'rgba(0,0,0,0.55)';
  ctx.shadowBlur = 24;
  ctx.shadowOffsetY = 8;
  roundRectPath(ctx, PANEL_RECT.x, PANEL_RECT.y, PANEL_RECT.width, PANEL_RECT.height, 20);
  const gradient = ctx.createLinearGradient(0, PANEL_RECT.y, 0, PANEL_RECT.y + PANEL_RECT.height);
  gradient.addColorStop(0, '#0d2c46');
  gradient.addColorStop(1, '#071c30');
  ctx.fillStyle = gradient;
  ctx.fill();
  ctx.restore();
  roundRectPath(ctx, PANEL_RECT.x, PANEL_RECT.y, PANEL_RECT.width, PANEL_RECT.height, 20);
  ctx.strokeStyle = 'rgba(201, 151, 63, 0.9)';
  ctx.lineWidth = 3;
  ctx.stroke();
  // Brass rivets in the corners, like a porthole frame.
  ctx.fillStyle = PALETTE.brass;
  for (const [x, y] of [
    [PANEL_RECT.x + 16, PANEL_RECT.y + 16],
    [PANEL_RECT.x + PANEL_RECT.width - 16, PANEL_RECT.y + 16],
    [PANEL_RECT.x + 16, PANEL_RECT.y + PANEL_RECT.height - 16],
    [PANEL_RECT.x + PANEL_RECT.width - 16, PANEL_RECT.y + PANEL_RECT.height - 16],
  ]) {
    ctx.beginPath();
    ctx.arc(x, y, 4.5, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawPanelTitle(ctx, state) {
  ctx.save();
  ctx.textAlign = 'center';
  ctx.fillStyle = PALETTE.exitGold;
  ctx.font = `700 31px ${FONTS.title}`;
  ctx.shadowColor = 'rgba(255, 201, 60, 0.45)';
  ctx.shadowBlur = 12;
  ctx.fillText('ABYSSAL BLOOM', PANEL_RECT.x + PANEL_RECT.width / 2, PANEL_RECT.y + 44);
  ctx.shadowBlur = 0;
  ctx.fillStyle = PALETTE.inkDim;
  ctx.font = `600 14.5px ${FONTS.hud}`;
  ctx.fillText('Pip the diving bell · five coral depths to the surface', PANEL_RECT.x + PANEL_RECT.width / 2, PANEL_RECT.y + 68);
  ctx.restore();
}

function statBlock(ctx, x, y, label, value, valueColour = PALETTE.ink) {
  ctx.save();
  ctx.textAlign = 'left';
  ctx.fillStyle = PALETTE.inkDim;
  ctx.font = `700 14px ${FONTS.hud}`;
  ctx.fillText(label, x, y);
  ctx.fillStyle = valueColour;
  ctx.font = `800 36px ${FONTS.mono}`;
  ctx.fillText(value, x, y + 38);
  ctx.restore();
}

function drawRunStats(ctx, state, t) {
  const left = PANEL_RECT.x + 26;
  const right = PANEL_RECT.x + 208;
  statBlock(ctx, left, PANEL_RECT.y + 96, 'DEPTH', `${state.levelIndex + 1} / 5`);
  statBlock(ctx, right, PANEL_RECT.y + 96, 'TIME', formatClock(state.runTime), '#aef3e6');
  statBlock(ctx, left, PANEL_RECT.y + 162, 'STEPS', String(state.steps));
  // Pearls: filled gold orbs for collected, hollow rings for still hidden.
  ctx.save();
  ctx.fillStyle = PALETTE.inkDim;
  ctx.font = `700 14px ${FONTS.hud}`;
  ctx.textAlign = 'left';
  ctx.fillText(exitUnlocked(state) ? 'PEARLS — GATE OPEN' : 'PEARLS', right, PANEL_RECT.y + 162);
  state.pearls.forEach((pearl, i) => {
    const cx = right + 14 + i * 34;
    const cy = PANEL_RECT.y + 190;
    if (pearl.collected) {
      const orb = ctx.createRadialGradient(cx - 5, cy - 6, 2, cx, cy, 15);
      orb.addColorStop(0, '#ffffff');
      orb.addColorStop(0.5, PALETTE.pearlCore);
      orb.addColorStop(1, '#e8a91c');
      ctx.fillStyle = orb;
      ctx.shadowColor = 'rgba(255, 215, 106, 0.9)';
      ctx.shadowBlur = 10;
      ctx.beginPath();
      ctx.arc(cx, cy, 12, 0, Math.PI * 2);
      ctx.fill();
      ctx.shadowBlur = 0;
    } else {
      ctx.strokeStyle = 'rgba(255, 215, 106, 0.65)';
      ctx.lineWidth = 2.5;
      ctx.setLineDash([4, 4]);
      ctx.beginPath();
      ctx.arc(cx, cy, 11, 0, Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);
    }
  });
  ctx.fillStyle = PALETTE.pearl;
  ctx.font = `800 26px ${FONTS.mono}`;
  ctx.fillText(`${state.pearls.filter((p) => p.collected).length}/${state.pearls.length}`,
    right + 12 + state.pearls.length * 34, PANEL_RECT.y + 199);
  ctx.restore();

  // Oxygen / dash stamina bar.
  const barX = left;
  const barY = PANEL_RECT.y + 232;
  const barWidth = PANEL_RECT.width - 52;
  ctx.save();
  ctx.fillStyle = PALETTE.inkDim;
  ctx.font = `700 14px ${FONTS.hud}`;
  ctx.textAlign = 'left';
  ctx.fillText('O₂ · DASH (SHIFT)', barX, barY);
  ctx.fillStyle = PALETTE.ink;
  ctx.font = `800 20px ${FONTS.mono}`;
  ctx.textAlign = 'right';
  ctx.fillText(`SCORE ${computeScore(state).toLocaleString('en-US')}`, barX + barWidth, barY);
  roundRectPath(ctx, barX, barY + 10, barWidth, 17, 8);
  ctx.fillStyle = 'rgba(4, 16, 31, 0.85)';
  ctx.fill();
  const oxygen = clamp(state.player.oxygen, 0, 100) / 100;
  if (oxygen > 0.01) {
    roundRectPath(ctx, barX + 2, barY + 12, (barWidth - 4) * oxygen, 13, 6);
    const fill = ctx.createLinearGradient(barX, 0, barX + barWidth, 0);
    fill.addColorStop(0, '#2fbfa8');
    fill.addColorStop(1, '#7dffce');
    ctx.fillStyle = oxygen < 0.25 ? '#ff9d5c' : fill;
    ctx.fill();
  }
  roundRectPath(ctx, barX, barY + 10, barWidth, 17, 8);
  ctx.strokeStyle = 'rgba(160, 220, 235, 0.5)';
  ctx.lineWidth = 1.5;
  ctx.stroke();

  // Tool stock: glow markers and sonar readiness.
  ctx.textAlign = 'left';
  ctx.font = `700 16px ${FONTS.hud}`;
  ctx.fillStyle = PALETTE.anemone;
  ctx.fillText(`◆ markers ×${state.markersLeft} (C)`, barX, barY + 52);
  ctx.textAlign = 'right';
  if (state.sonarCooldown <= 0) {
    ctx.fillStyle = '#aef3e6';
    ctx.fillText('◎ SONAR READY', barX + barWidth, barY + 52);
  } else {
    ctx.fillStyle = PALETTE.inkDim;
    ctx.fillText(`◎ sonar ${state.sonarCooldown.toFixed(1)}s`, barX + barWidth, barY + 52);
  }
  ctx.restore();
}

// The chart: explored corridors glow teal on dark parchment, the route Pip has
// actually swum is a dotted trail, and everything unseen stays abyss-dark.
export function drawSonarMap(ctx, state, t, nowSeconds) {
  const { maze } = state;
  ctx.save();
  ctx.fillStyle = PALETTE.ink;
  ctx.font = `800 17px ${FONTS.hud}`;
  ctx.textAlign = 'left';
  ctx.fillText('SONAR MAP', MAP_RECT.x, MAP_RECT.y - 12);
  const exploredPercent = Math.round((state.explored.size / (maze.cols * maze.rows)) * 100);
  ctx.fillStyle = PALETTE.anemone;
  ctx.font = `700 15px ${FONTS.hud}`;
  ctx.textAlign = 'right';
  ctx.fillText(`${exploredPercent}% charted`, MAP_RECT.x + MAP_RECT.width, MAP_RECT.y - 12);

  roundRectPath(ctx, MAP_RECT.x, MAP_RECT.y, MAP_RECT.width, MAP_RECT.height, 12);
  ctx.fillStyle = '#051423';
  ctx.fill();
  ctx.clip();

  const cell = Math.min(MAP_RECT.width / maze.cols, MAP_RECT.height / maze.rows);
  const originX = MAP_RECT.x + (MAP_RECT.width - cell * maze.cols) / 2;
  const originY = MAP_RECT.y + (MAP_RECT.height - cell * maze.rows) / 2;
  const sonarFlash = nowSeconds < state.sonarRevealUntil;

  for (const mazeCell of maze.cells) {
    const px = originX + mazeCell.col * cell;
    const py = originY + mazeCell.row * cell;
    const seen = state.explored.has(cellIndex(maze, mazeCell.col, mazeCell.row));
    if (seen) {
      ctx.fillStyle = sonarFlash ? '#1d5a6b' : '#175263';
      ctx.fillRect(px, py, cell + 0.5, cell + 0.5);
    } else {
      ctx.fillStyle = 'rgba(90, 140, 170, 0.16)';
      ctx.beginPath();
      ctx.arc(px + cell / 2, py + cell / 2, Math.max(1, cell * 0.07), 0, Math.PI * 2);
      ctx.fill();
    }
  }
  // Coral walls of charted cells, drawn as pale reef lines.
  ctx.strokeStyle = 'rgba(242, 139, 125, 0.95)';
  ctx.lineWidth = Math.max(1.6, cell * 0.16);
  ctx.lineCap = 'round';
  ctx.beginPath();
  for (const mazeCell of maze.cells) {
    if (!state.explored.has(cellIndex(maze, mazeCell.col, mazeCell.row))) continue;
    const px = originX + mazeCell.col * cell;
    const py = originY + mazeCell.row * cell;
    if (mazeCell.walls.N) { ctx.moveTo(px, py); ctx.lineTo(px + cell, py); }
    if (mazeCell.walls.W) { ctx.moveTo(px, py); ctx.lineTo(px, py + cell); }
    if (mazeCell.row === maze.rows - 1 && mazeCell.walls.S) { ctx.moveTo(px, py + cell); ctx.lineTo(px + cell, py + cell); }
    if (mazeCell.col === maze.cols - 1 && mazeCell.walls.E) { ctx.moveTo(px + cell, py); ctx.lineTo(px + cell, py + cell); }
  }
  ctx.stroke();

  // Dotted trail of the route actually swum.
  ctx.fillStyle = 'rgba(174, 243, 230, 0.9)';
  for (const step of state.trail) {
    ctx.beginPath();
    ctx.arc(originX + (step.col + 0.5) * cell, originY + (step.row + 0.5) * cell,
      Math.max(1.5, cell * 0.13), 0, Math.PI * 2);
    ctx.fill();
  }
  // Glow markers Pip dropped.
  for (const marker of state.markers) {
    const px = originX + (marker.col + 0.5) * cell;
    const py = originY + (marker.row + 0.5) * cell;
    ctx.fillStyle = PALETTE.anemone;
    ctx.shadowColor = PALETTE.anemone;
    ctx.shadowBlur = 7;
    ctx.beginPath();
    ctx.moveTo(px, py - cell * 0.34);
    ctx.lineTo(px + cell * 0.24, py);
    ctx.lineTo(px, py + cell * 0.34);
    ctx.lineTo(px - cell * 0.24, py);
    ctx.closePath();
    ctx.fill();
    ctx.shadowBlur = 0;
  }
  // Pearls and the gate appear once charted (or while a sonar flash lasts).
  for (const pearl of state.pearls) {
    if (pearl.collected) continue;
    if (!state.explored.has(cellIndex(maze, pearl.col, pearl.row)) && !sonarFlash) continue;
    const px = originX + (pearl.col + 0.5) * cell;
    const py = originY + (pearl.row + 0.5) * cell;
    ctx.fillStyle = PALETTE.pearl;
    ctx.shadowColor = 'rgba(255, 215, 106, 0.95)';
    ctx.shadowBlur = 9;
    ctx.beginPath();
    ctx.arc(px, py, Math.max(3, cell * 0.24), 0, Math.PI * 2);
    ctx.fill();
    ctx.shadowBlur = 0;
  }
  const exitSeen = state.explored.has(cellIndex(maze, state.exitCell.col, state.exitCell.row));
  if (exitSeen || sonarFlash) {
    const px = originX + (state.exitCell.col + 0.5) * cell;
    const py = originY + (state.exitCell.row + 0.5) * cell;
    drawMapStar(ctx, px, py, Math.max(6, cell * 0.46), PALETTE.exitGold);
    ctx.fillStyle = PALETTE.exitLight;
    ctx.font = `800 ${Math.max(10, cell * 0.62)}px ${FONTS.hud}`;
    ctx.textAlign = 'center';
    ctx.fillText('EXIT', px, py - cell * 0.62);
  }
  // Jellyfish on charted water.
  for (const jelly of state.jellyfish) {
    const col = clamp(Math.floor(jelly.x), 0, maze.cols - 1);
    const row = clamp(Math.floor(jelly.y), 0, maze.rows - 1);
    if (!state.explored.has(cellIndex(maze, col, row))) continue;
    ctx.fillStyle = jelly.hue === 0 ? PALETTE.jelly : PALETTE.jellyPink;
    ctx.beginPath();
    ctx.arc(originX + jelly.x * cell, originY + jelly.y * cell, Math.max(3, cell * 0.26), 0, Math.PI * 2);
    ctx.fill();
  }
  // Pip, ringed and unmissable.
  const pipX = originX + state.player.x * cell;
  const pipY = originY + state.player.y * cell;
  ctx.strokeStyle = PALETTE.exitGold;
  ctx.lineWidth = 2.4;
  ctx.beginPath();
  ctx.arc(pipX, pipY, Math.max(6, cell * 0.44) + Math.sin(t * 4) * 1.4, 0, Math.PI * 2);
  ctx.stroke();
  ctx.fillStyle = '#ffe9a8';
  ctx.shadowColor = 'rgba(255, 217, 106, 0.95)';
  ctx.shadowBlur = 10;
  ctx.beginPath();
  ctx.arc(pipX, pipY, Math.max(3.6, cell * 0.27), 0, Math.PI * 2);
  ctx.fill();
  ctx.shadowBlur = 0;
  ctx.restore();

  roundRectPath(ctx, MAP_RECT.x, MAP_RECT.y, MAP_RECT.width, MAP_RECT.height, 12);
  ctx.strokeStyle = 'rgba(201, 151, 63, 0.8)';
  ctx.lineWidth = 2.5;
  ctx.stroke();
}

function drawMapStar(ctx, x, y, radius, colour) {
  ctx.save();
  ctx.fillStyle = colour;
  ctx.shadowColor = 'rgba(255, 201, 60, 0.95)';
  ctx.shadowBlur = 11;
  ctx.beginPath();
  for (let i = 0; i < 10; i++) {
    const angle = -Math.PI / 2 + (i * Math.PI) / 5;
    const r = i % 2 === 0 ? radius : radius * 0.45;
    const px = x + Math.cos(angle) * r;
    const py = y + Math.sin(angle) * r;
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

function drawPanelLegend(ctx, state) {
  const x = PANEL_RECT.x + 26;
  let y = MAP_RECT.y + MAP_RECT.height + 32;
  ctx.save();
  ctx.textAlign = 'left';
  ctx.font = `600 15.5px ${FONTS.hud}`;
  const lines = [
    ['#ffc93c', 'EXIT gate — chained until pearls found'],
    ['#ffd76a', 'Pearl — collect every one on the depth'],
    ['#b98cff', 'Jellyfish sting — +12s, back to start'],
    ['#3fe8d8', 'Glow marker — chart your dead ends'],
  ];
  for (const [colour, text] of lines) {
    ctx.fillStyle = colour;
    ctx.beginPath();
    ctx.arc(x + 7, y - 5, 6, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = PALETTE.ink;
    ctx.fillText(text, x + 24, y);
    y += 24;
  }
  ctx.fillStyle = PALETTE.inkDim;
  ctx.font = `600 15.5px ${FONTS.hud}`;
  ctx.fillText('WASD swim · SHIFT dash · SPACE sonar', x, y + 8);
  ctx.fillText('C / click marker · P pause · R restart · M mute', x, y + 31);
  ctx.restore();
}
