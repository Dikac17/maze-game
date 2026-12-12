// main.js — bootstrap and the frame loop: build the run, wire input and sound,
// advance the world, and paint maze, sonar panel and screens each frame.
// A ?shot=cover|title|deep|win query stages a deterministic screenshot state.

import { createRun, dropGlowMarker, fireSonarPing, advanceToNextDepth, restartRun, currentLevel } from './world.js';
import { updateWorld, updateJellyfishPatrols } from './entities.js';
import { createInput } from './input.js';
import { createSeaAudio } from './audio.js';
import { drawScene } from './render.js';
import { drawSonarPanel } from './hud.js';
import { drawScreens } from './screens.js';
import { stageShot } from './shots.js';
import { MAZE_RECT } from './config.js';

const canvas = document.getElementById('abyssal-bloom');
const ctx = canvas.getContext('2d');

const params = new URLSearchParams(window.location.search);
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const runSeed = Number.isFinite(seedParam) ? seedParam : Math.floor(Math.random() * 1000000000);
const state = createRun(runSeed);
const shotName = params.get('shot');
if (shotName) stageShot(state, shotName);

const seaAudio = createSeaAudio();
let clockSeconds = 0;

function beginDive() {
  if (state.mode === 'title') {
    state.mode = 'playing';
    const level = currentLevel(state);
    state.banner = {
      text: `DEPTH 1 — ${level.name}`,
      sub: 'Find the pearl, unchain the gate, mind the jellyfish',
      secondsLeft: 2.8,
    };
    state.events.push('depth');
  } else if (state.mode === 'won') {
    restartRun(state);
  }
}

const input = createInput(canvas, {
  onAnyKey: () => seaAudio.ensureContext(),
  onConfirm: () => beginDive(),
  onSonar: () => fireSonarPing(state, clockSeconds),
  onMarker: () => dropGlowMarker(state),
  onPause: () => {
    if (state.mode === 'playing') state.mode = 'paused';
    else if (state.mode === 'paused') state.mode = 'playing';
  },
  onRestart: () => {
    if (state.mode !== 'title') restartRun(state);
  },
  onMute: () => {
    state.muted = seaAudio.toggleMute();
  },
  onCanvasClick: (stageX) => {
    if (state.mode === 'title' || state.mode === 'won') beginDive();
    else if (state.mode === 'playing' && stageX < MAZE_RECT.x + MAZE_RECT.width) {
      dropGlowMarker(state);
    }
  },
});

function fitCanvasToWindow() {
  const scale = Math.min(window.innerWidth / 1280, window.innerHeight / 720);
  canvas.style.width = `${Math.floor(1280 * scale)}px`;
  canvas.style.height = `${Math.floor(720 * scale)}px`;
}
window.addEventListener('resize', fitCanvasToWindow);
fitCanvasToWindow();

let lastTimestamp = null;
function frame(timestamp) {
  const dt = lastTimestamp === null ? 0 : Math.min(0.05, (timestamp - lastTimestamp) / 1000);
  lastTimestamp = timestamp;
  if (state.frozenTime === null) {
    clockSeconds += dt;
    updateWorld(state, input, dt);
    if (state.mode === 'title' || state.mode === 'won') {
      updateJellyfishPatrols(state, dt);
    }
    if (state.mode === 'levelComplete' && state.levelCompleteTimer <= 0) {
      advanceToNextDepth(state);
    }
    for (const eventName of state.events.splice(0)) {
      seaAudio.playEvent(eventName);
    }
  }
  const t = state.frozenTime ?? clockSeconds;
  drawScene(ctx, state, t);
  drawSonarPanel(ctx, state, t, t);
  drawScreens(ctx, state, t);
  window.requestAnimationFrame(frame);
}
window.requestAnimationFrame(frame);
