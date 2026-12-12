// input.js — keyboard and mouse for Pip. Held keys steer, taps trigger tools:
// Space fires the sonar, C (or a click in the maze) drops a glow marker,
// Shift dashes, P pauses, R restarts the run and M mutes the sea.

export function createInput(canvas, handlers) {
  const input = {
    up: false, down: false, left: false, right: false, dash: false,
  };
  const held = new Set();

  function refreshHeld() {
    input.up = held.has('KeyW') || held.has('ArrowUp');
    input.down = held.has('KeyS') || held.has('ArrowDown');
    input.left = held.has('KeyA') || held.has('ArrowLeft');
    input.right = held.has('KeyD') || held.has('ArrowRight');
    input.dash = held.has('ShiftLeft') || held.has('ShiftRight');
  }

  window.addEventListener('keydown', (event) => {
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(event.code)) {
      event.preventDefault();
    }
    if (event.repeat) return;
    held.add(event.code);
    refreshHeld();
    handlers.onAnyKey?.();
    if (event.code === 'Space') handlers.onSonar?.();
    if (event.code === 'KeyC') handlers.onMarker?.();
    if (event.code === 'KeyP' || event.code === 'Escape') handlers.onPause?.();
    if (event.code === 'KeyR') handlers.onRestart?.();
    if (event.code === 'KeyM') handlers.onMute?.();
    if (event.code === 'Enter') handlers.onConfirm?.();
  });

  window.addEventListener('keyup', (event) => {
    held.delete(event.code);
    refreshHeld();
  });

  window.addEventListener('blur', () => {
    held.clear();
    refreshHeld();
  });

  canvas.addEventListener('pointerdown', (event) => {
    handlers.onAnyKey?.();
    const rect = canvas.getBoundingClientRect();
    const stageX = ((event.clientX - rect.left) / rect.width) * canvas.width;
    handlers.onCanvasClick?.(stageX);
  });

  return input;
}
