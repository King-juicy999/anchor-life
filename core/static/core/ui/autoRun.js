// Tap forward twice to run hands free. Tap it once more, or press back, to stop
const TAP_GAP = 300;
const FORWARD = ['KeyW', 'ArrowUp'];
const BACK = ['KeyS', 'ArrowDown'];

export function createAutoRun(onStart, now = () => performance.now()) {
  let running = false;
  let lastTap = -Infinity;

  const stop = () => {
    running = false;
    lastTap = -Infinity;
  };

  const press = code => {
    if (BACK.includes(code)) return stop();
    if (!FORWARD.includes(code)) return;
    if (running) return stop();
    const time = now();
    running = time - lastTap < TAP_GAP;
    lastTap = time;
    if (running) onStart();
  };

  return { press, stop, get running() { return running; } };
}
