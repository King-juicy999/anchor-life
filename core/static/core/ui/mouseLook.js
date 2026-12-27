// Mouse look wakes on a click and sleeps again once the mouse has been still
const IDLE_MS = 3000;
// Browsers sometimes report one huge jump, which would spin the view
const MAX_STEP = 60;

const limit = step => Math.max(-MAX_STEP, Math.min(MAX_STEP, step));

export function createMouseLook(canvas, rig) {
  let cameraActive = false;
  let idleTimer = 0;

  const setActive = active => {
    cameraActive = active;
    clearTimeout(idleTimer);
    canvas.style.cursor = active ? 'move' : 'grab';
    if (active) idleTimer = setTimeout(setActive, IDLE_MS, false);
  };

  setActive(false);
  canvas.addEventListener('mousedown', () => setActive(true));
  window.addEventListener('mousemove', e => {
    // Moving over a button or a panel must not turn the camera
    if (!cameraActive || e.target !== canvas) return;
    setActive(true);
    rig.rotate(limit(e.movementX), limit(e.movementY));
  });
}
