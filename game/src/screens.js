// screens.js — title, pause, depth-cleared and surface (win) overlays, plus the
// transient banner that announces pearls, stings and sonar news. Every screen
// floats over the living maze so the game is never a blank card.

import { MAZE_RECT, PALETTE, FONTS, formatClock } from './config.js';
import { roundRectPath } from './render.js';
import { runSummary, currentLevel } from './world.js';

const CENTRE_X = MAZE_RECT.x + MAZE_RECT.width / 2;

export function drawScreens(ctx, state, t) {
  if (state.mode === 'title') drawTitleScreen(ctx, state, t);
  else if (state.mode === 'paused') drawPauseScreen(ctx, t);
  else if (state.mode === 'levelComplete') drawDepthClearedScreen(ctx, state, t);
  else if (state.mode === 'won') drawSurfaceScreen(ctx, state, t);
  if (state.banner && state.mode === 'playing') drawEventBanner(ctx, state);
}

function dimMaze(ctx, alpha = 0.55) {
  ctx.save();
  roundRectPath(ctx, MAZE_RECT.x, MAZE_RECT.y, MAZE_RECT.width, MAZE_RECT.height, 20);
  ctx.fillStyle = `rgba(3, 13, 26, ${alpha})`;
  ctx.fill();
  ctx.restore();
}

function overlayCard(ctx, width, height) {
  const x = CENTRE_X - width / 2;
  const y = 360 - height / 2;
  ctx.save();
  ctx.shadowColor = 'rgba(0,0,0,0.6)';
  ctx.shadowBlur = 34;
  ctx.shadowOffsetY = 10;
  roundRectPath(ctx, x, y, width, height, 24);
  const gradient = ctx.createLinearGradient(0, y, 0, y + height);
  gradient.addColorStop(0, 'rgba(13, 44, 70, 0.96)');
  gradient.addColorStop(1, 'rgba(6, 24, 46, 0.97)');
  ctx.fillStyle = gradient;
  ctx.fill();
  ctx.restore();
  roundRectPath(ctx, x, y, width, height, 24);
  ctx.strokeStyle = 'rgba(201, 151, 63, 0.95)';
  ctx.lineWidth = 3;
  ctx.stroke();
  return { x, y, width, height };
}

export function drawTitleScreen(ctx, state, t) {
  dimMaze(ctx, 0.42);
  const card = overlayCard(ctx, 640, 520);
  ctx.save();
  ctx.textAlign = 'center';
  ctx.fillStyle = PALETTE.anemone;
  ctx.font = `700 16px ${FONTS.hud}`;
  ctx.fillText('A  D E E P - S E A  C O R A L  M A Z E', CENTRE_X, card.y + 52);
  ctx.fillStyle = PALETTE.exitGold;
  ctx.font = `700 66px ${FONTS.title}`;
  ctx.shadowColor = 'rgba(255, 201, 60, 0.55)';
  ctx.shadowBlur = 22;
  ctx.fillText('Abyssal Bloom', CENTRE_X, card.y + 118);
  ctx.shadowBlur = 0;
  ctx.fillStyle = PALETTE.ink;
  ctx.font = `italic 600 19px ${FONTS.title}`;
  ctx.fillText('Pip, a little brass diving bell, is lost in the reef.', CENTRE_X, card.y + 152);
  ctx.fillText('Gather the pearls, slip past the jellyfish, reach the light.', CENTRE_X, card.y + 180);

  const rows = [
    ['#ffd76a', 'Collect every pearl to unchain the golden EXIT gate'],
    ['#b98cff', 'Jellyfish sentries patrol — a sting costs +12 seconds'],
    ['#3fe8d8', 'SPACE sonar ping · C glow marker · SHIFT dash'],
    ['#7dffce', 'The sonar map charts itself as you explore'],
    ['#f28b7d', 'Five depths, each larger and better guarded'],
  ];
  ctx.textAlign = 'left';
  let y = card.y + 232;
  for (const [colour, text] of rows) {
    ctx.fillStyle = colour;
    ctx.shadowColor = colour;
    ctx.shadowBlur = 8;
    ctx.beginPath();
    ctx.arc(card.x + 66, y - 6, 7, 0, Math.PI * 2);
    ctx.fill();
    ctx.shadowBlur = 0;
    ctx.fillStyle = PALETTE.ink;
    ctx.font = `600 19px ${FONTS.hud}`;
    ctx.fillText(text, card.x + 90, y);
    y += 38;
  }
  ctx.textAlign = 'center';
  ctx.fillStyle = PALETTE.inkDim;
  ctx.font = `600 16px ${FONTS.hud}`;
  ctx.fillText('WASD / arrow keys swim · mouse click drops a marker · P pause · M mute', CENTRE_X, y + 8);
  const pulse = 0.72 + Math.sin(t * 3.4) * 0.28;
  ctx.globalAlpha = pulse;
  ctx.fillStyle = '#aef3e6';
  ctx.font = `800 25px ${FONTS.hud}`;
  ctx.fillText('PRESS ENTER OR CLICK TO DIVE', CENTRE_X, card.y + card.height - 34);
  ctx.globalAlpha = 1;
  ctx.restore();
}

export function drawPauseScreen(ctx, t) {
  dimMaze(ctx, 0.5);
  const card = overlayCard(ctx, 420, 240);
  ctx.save();
  ctx.textAlign = 'center';
  ctx.fillStyle = PALETTE.exitGold;
  ctx.font = `700 48px ${FONTS.title}`;
  ctx.fillText('Paused', CENTRE_X, card.y + 84);
  ctx.fillStyle = PALETTE.ink;
  ctx.font = `600 19px ${FONTS.hud}`;
  ctx.fillText('The current holds its breath.', CENTRE_X, card.y + 126);
  ctx.fillStyle = '#aef3e6';
  ctx.font = `800 20px ${FONTS.hud}`;
  ctx.fillText('P / ESC — keep swimming', CENTRE_X, card.y + 178);
  ctx.fillStyle = PALETTE.inkDim;
  ctx.font = `600 16px ${FONTS.hud}`;
  ctx.fillText('R — restart the run', CENTRE_X, card.y + 208);
  ctx.restore();
}

export function drawDepthClearedScreen(ctx, state, t) {
  dimMaze(ctx, 0.34);
  const level = currentLevel(state);
  ctx.save();
  ctx.textAlign = 'center';
  ctx.fillStyle = PALETTE.exitGold;
  ctx.font = `700 58px ${FONTS.title}`;
  ctx.shadowColor = 'rgba(255, 201, 60, 0.7)';
  ctx.shadowBlur = 26;
  ctx.fillText('Depth Cleared!', CENTRE_X, 322);
  ctx.shadowBlur = 0;
  ctx.fillStyle = PALETTE.ink;
  ctx.font = `600 22px ${FONTS.hud}`;
  const last = state.levelIndex >= 4;
  ctx.fillText(last ? 'The surface light breaks over Pip…' : `${level.name} behind you — rising to Depth ${state.levelIndex + 2}`,
    CENTRE_X, 366);
  ctx.fillStyle = '#aef3e6';
  ctx.font = `800 24px ${FONTS.mono}`;
  ctx.fillText(`TIME ${formatClock(state.runTime)} · STEPS ${state.steps}`, CENTRE_X, 408);
  // Rising bubble burst.
  ctx.strokeStyle = 'rgba(210, 245, 255, 0.85)';
  ctx.lineWidth = 1.6;
  for (let i = 0; i < 26; i++) {
    const angle = (i / 26) * Math.PI * 2;
    const spread = 60 + ((t * 90 + i * 37) % 190);
    const px = CENTRE_X + Math.cos(angle) * spread * 1.5;
    const py = 360 + Math.sin(angle) * spread * 0.62 - ((t * 60 + i * 23) % 70);
    ctx.globalAlpha = 0.75;
    ctx.beginPath();
    ctx.arc(px, py, 3 + (i % 4) * 1.6, 0, Math.PI * 2);
    ctx.stroke();
  }
  ctx.globalAlpha = 1;
  ctx.restore();
}

export function drawSurfaceScreen(ctx, state, t) {
  dimMaze(ctx, 0.4);
  const summary = runSummary(state);
  const card = overlayCard(ctx, 620, 540);
  ctx.save();
  ctx.textAlign = 'center';
  ctx.fillStyle = PALETTE.anemone;
  ctx.font = `700 16px ${FONTS.hud}`;
  ctx.fillText('F I V E  D E P T H S  C L E A R E D', CENTRE_X, card.y + 50);
  ctx.fillStyle = PALETTE.exitGold;
  ctx.font = `700 64px ${FONTS.title}`;
  ctx.shadowColor = 'rgba(255, 201, 60, 0.6)';
  ctx.shadowBlur = 24;
  ctx.fillText('Surface!', CENTRE_X, card.y + 116);
  ctx.shadowBlur = 0;
  ctx.fillStyle = PALETTE.ink;
  ctx.font = `italic 600 19px ${FONTS.title}`;
  ctx.fillText('Pip bobs in the sunlight, pearls gleaming, hull unscratched-ish.', CENTRE_X, card.y + 150);

  const stats = [
    ['TOTAL TIME', formatClock(summary.time)],
    ['STEPS SWUM', String(summary.steps)],
    ['PEARLS FOUND', String(summary.pearls)],
    ['JELLYFISH STINGS', String(summary.stings)],
    ['GLOW MARKERS USED', String(summary.markersUsed)],
    ['FINAL SCORE', summary.score.toLocaleString('en-US')],
  ];
  let y = card.y + 204;
  for (const [label, value] of stats) {
    ctx.textAlign = 'left';
    ctx.fillStyle = PALETTE.inkDim;
    ctx.font = `700 17px ${FONTS.hud}`;
    ctx.fillText(label, card.x + 84, y);
    ctx.textAlign = 'right';
    ctx.fillStyle = PALETTE.ink;
    ctx.font = `800 26px ${FONTS.mono}`;
    ctx.fillText(value, card.x + card.width - 188, y + 2);
    ctx.strokeStyle = 'rgba(120, 200, 230, 0.18)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(card.x + 84, y + 14);
    ctx.lineTo(card.x + card.width - 84, y + 14);
    ctx.stroke();
    y += 44;
  }
  // Grade medallion.
  const medallionX = card.x + card.width - 96;
  const medallionY = card.y + 330;
  ctx.beginPath();
  ctx.arc(medallionX, medallionY, 46, 0, Math.PI * 2);
  const medal = ctx.createRadialGradient(medallionX - 16, medallionY - 18, 8, medallionX, medallionY, 54);
  medal.addColorStop(0, '#fff3c4');
  medal.addColorStop(0.6, PALETTE.exitGold);
  medal.addColorStop(1, '#b97e14');
  ctx.fillStyle = medal;
  ctx.shadowColor = 'rgba(255, 201, 60, 0.8)';
  ctx.shadowBlur = 20;
  ctx.fill();
  ctx.shadowBlur = 0;
  ctx.fillStyle = '#241a04';
  ctx.textAlign = 'center';
  ctx.font = `700 58px ${FONTS.title}`;
  ctx.fillText(summary.grade, medallionX, medallionY + 20);
  ctx.fillStyle = PALETTE.inkDim;
  ctx.font = `700 13px ${FONTS.hud}`;
  ctx.fillText('GRADE', medallionX, medallionY + 76);

  const pulse = 0.72 + Math.sin(t * 3.4) * 0.28;
  ctx.globalAlpha = pulse;
  ctx.fillStyle = '#aef3e6';
  ctx.font = `800 23px ${FONTS.hud}`;
  ctx.fillText('PRESS R OR ENTER TO DIVE AGAIN', CENTRE_X, card.y + card.height - 32);
  ctx.globalAlpha = 1;
  ctx.restore();
}

export function drawEventBanner(ctx, state) {
  const banner = state.banner;
  ctx.save();
  ctx.textAlign = 'center';
  ctx.font = `800 27px ${FONTS.hud}`;
  const titleWidth = ctx.measureText(banner.text).width;
  ctx.font = `600 17px ${FONTS.hud}`;
  const subWidth = ctx.measureText(banner.sub).width;
  const width = Math.max(titleWidth, subWidth) + 56;
  const x = CENTRE_X - width / 2;
  const y = MAZE_RECT.y + 58;
  roundRectPath(ctx, x, y, width, 72, 18);
  ctx.fillStyle = 'rgba(6, 24, 46, 0.9)';
  ctx.fill();
  ctx.strokeStyle = 'rgba(255, 201, 60, 0.85)';
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.fillStyle = PALETTE.exitGold;
  ctx.font = `800 27px ${FONTS.hud}`;
  ctx.fillText(banner.text, CENTRE_X, y + 32);
  ctx.fillStyle = PALETTE.ink;
  ctx.font = `600 17px ${FONTS.hud}`;
  ctx.fillText(banner.sub, CENTRE_X, y + 58);
  ctx.restore();
}
