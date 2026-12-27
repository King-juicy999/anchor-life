// Mouse look wakes on a click and sleeps again once the mouse has been still
const IDLE_MS = 3000;
// Browsers sometimes report one huge jump, which would spin the view
const MAX_STEP = 150;

const limit = step => Math.max(-MAX_STEP, Math.min(MAX_STEP, step));

export function createMouseLook(canvas, rig) {
  let cameraActive = false;
  let idleTimer = 0;

  const sleep = () => {
    cameraActive = false;
    clearTimeout(idleTimer);
    canvas.style.cursor = 'grab';
    if (document.pointerLockElement === canvas) document.exitPointerLock();
  };

  const keepAwake = () => {
    if (!cameraActive) return;
    clearTimeout(idleTimer);
    idleTimer = setTimeout(sleep, IDLE_MS);
  };

  canvas.style.cursor = 'grab';
  canvas.addEventListener('pointerdown', e => {
    if (e.pointerType !== 'mouse') return;
    cameraActive = true;
    keepAwake();
    // A locked mouse never reaches the screen edge, so you can turn all the way round
    canvas.requestPointerLock?.()?.catch?.(() => {});
  });
  // Esc, chat and the ATM free the mouse, so the camera sleeps with it
  document.addEventListener('pointerlockchange', () => {
    if (document.pointerLockElement !== canvas) sleep();
  });
  window.addEventListener('mousemove', e => {
    if (!cameraActive || e.target !== canvas) return;
    keepAwake();
    rig.rotate(limit(e.movementX), limit(e.movementY));
  });

  return { keepAwake };
}
