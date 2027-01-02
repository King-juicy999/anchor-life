export function slingshot(options) {
  const {
    root,
    passwordEl,
    submitBtn,
    messageEl,
    reducedMotion,
    onComplete,
    maxDots = 30
  } = options;

  if (!root || !passwordEl || !submitBtn || !messageEl) return;

  const rect = passwordEl.getBoundingClientRect();
  const btnRect = submitBtn.getBoundingClientRect();
  const rootRect = root.getBoundingClientRect();

  const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  svg.style.position = 'fixed';
  svg.style.left = '0';
  svg.style.top = '0';
  svg.style.width = '100vw';
  svg.style.height = '100vh';
  svg.style.pointerEvents = 'none';
  svg.style.zIndex = '1301';
  svg.setAttribute('viewBox', `0 0 ${window.innerWidth} ${window.innerHeight}`);
  document.body.appendChild(svg);

  const line = document.createElementNS('http://www.w3.org/2000/svg', 'path');
  line.setAttribute('stroke', '#b3261e');
  line.setAttribute('stroke-width', '2.5');
  line.setAttribute('fill', 'none');
  line.setAttribute('stroke-linecap', 'round');
  svg.appendChild(line);

  const dots = [];
  const passwordLength = Math.min(passwordEl.value.length, maxDots);

  function getLinePath(pullRatio) {
    const x1 = rect.left + 4;
    const y1 = rect.bottom;
    const x2 = rect.right - 4;
    const y2 = rect.bottom;
    const midX = (x1 + x2) / 2;
    const pullY = rect.bottom + (btnRect.top - rect.bottom - 8) * pullRatio;

    if (pullRatio === 0) {
      return `M${x1},${y1} L${x2},${y2}`;
    }
    return `M${x1},${y1} Q${midX},${pullY} ${x2},${y2}`;
  }

  function createDots() {
    const dotCount = Math.min(passwordLength, maxDots);
    for (let i = 0; i < dotCount; i++) {
      const x = rect.left + 8 + (rect.width - 16) * (i / Math.max(1, dotCount - 1));
      const y = rect.bottom;
      const dot = document.createElementNS('http://www.w3.org/2000/svg', 'circle');
      dot.setAttribute('r', '3');
      dot.setAttribute('fill', '#b3261e');
      dot.setAttribute('cx', x);
      dot.setAttribute('cy', y);
      svg.appendChild(dot);
      dots.push({
        el: dot,
        x,
        y,
        baseX: x,
        baseY: y,
        vx: (Math.random() - 0.5) * 8,
        vy: -15 - Math.random() * 10,
        gravity: 0.8,
        bounce: 0.45,
        delay: i * 0.015,
        phase: 'rest'
      });
    }
  }

  function updateDotsPosition(pullRatio) {
    const midX = (rect.left + 4 + rect.right - 4) / 2;
    const pullY = rect.bottom + (btnRect.top - rect.bottom - 8) * pullRatio;
    dots.forEach(dot => {
      if (dot.phase === 'rest' || dot.phase === 'pull') {
        const t = (dot.x - (rect.left + 4)) / Math.max(1, rect.width - 8);
        dot.y = rect.bottom + (pullY - rect.bottom) * 2 * t * (1 - t);
        dot.el.setAttribute('cy', dot.y);
      }
    });
  }

  function animateDots(timestamp) {
    let allDone = true;
    dots.forEach(dot => {
      if (dot.phase === 'rest' || dot.phase === 'pull') {
        return;
      }
      if (dot.phase === 'fly') {
        dot.x += dot.vx;
        dot.y += dot.vy;
        dot.vy += dot.gravity;
        dot.el.setAttribute('cx', dot.x);
        dot.el.setAttribute('cy', dot.y);
        if (dot.vy > 0 && dot.y >= window.innerHeight - 20) {
          dot.phase = 'bounce';
          dot.vy = -dot.vy * dot.bounce;
          dot.vx *= 0.7;
          dot.y = window.innerHeight - 20;
          dot.bounceTime = timestamp;
        }
        allDone = false;
      } else if (dot.phase === 'bounce') {
        dot.x += dot.vx;
        dot.y += dot.vy;
        dot.vy += dot.gravity;
        dot.el.setAttribute('cx', dot.x);
        dot.el.setAttribute('cy', dot.y);
        dot.el.style.opacity = Math.max(0, 1 - (timestamp - dot.bounceTime) / 800);
        if (timestamp - dot.bounceTime > 800) {
          dot.phase = 'done';
          dot.el.remove();
        } else {
          allDone = false;
        }
      } else if (dot.phase !== 'done') {
        allDone = false;
      }
    });
    return allDone;
  }

  let lineAnimStart = 0;
  let pullAnimStart = 0;
  let holdStart = 0;
  let releaseStart = 0;
  let dotsStart = 0;
  let phase = 'pull';
  let frameId = null;
  let cancelled = false;

  function animateLine(timestamp) {
    if (cancelled) return true;
    if (!lineAnimStart) lineAnimStart = timestamp;
    const elapsed = timestamp - lineAnimStart;

    if (phase === 'pull') {
      if (elapsed < 400) {
        const ratio = Math.min(1, elapsed / 400);
        const eased = 1 - Math.pow(1 - ratio, 3);
        line.setAttribute('d', getLinePath(eased));
        updateDotsPosition(eased);
        frameId = requestAnimationFrame(animateLine);
        return false;
      }
      phase = 'hold';
      holdStart = timestamp;
      frameId = requestAnimationFrame(animateLine);
      return false;
    }

    if (phase === 'hold') {
      updateDotsPosition(1);
      if (timestamp - holdStart < 100) {
        frameId = requestAnimationFrame(animateLine);
        return false;
      }
      phase = 'release';
      releaseStart = timestamp;
      dotsStart = timestamp;
      dots.forEach(d => {
        d.startTime = dotsStart;
        d.bounceTime = 0;
        d.phase = 'fly';
      });
      frameId = requestAnimationFrame(animateLine);
      return false;
    }

    if (phase === 'release') {
      const relElapsed = timestamp - releaseStart;
      if (relElapsed < 200) {
        const ratio = 1 - Math.min(1, relElapsed / 200);
        const eased = ratio * ratio * ((1.7 + 1) * ratio - 1.7);
        line.setAttribute('d', getLinePath(eased));
        frameId = requestAnimationFrame(animateLine);
        return false;
      }
      line.setAttribute('d', getLinePath(0));
      phase = 'wobble';
      lineAnimStart = timestamp;
      frameId = requestAnimationFrame(animateLine);
      return false;
    }

    if (phase === 'wobble') {
      const wobbleElapsed = timestamp - lineAnimStart;
      if (wobbleElapsed < 400) {
        const ratio = wobbleElapsed / 400;
        const wobble = Math.sin(ratio * Math.PI * 4) * (1 - ratio) * 3;
        const midX = (rect.left + 4 + rect.right - 4) / 2;
        const y = rect.bottom + wobble;
        line.setAttribute('d', `M${rect.left + 4},${rect.bottom} Q${midX},${y} ${rect.right - 4},${rect.bottom}`);
        frameId = requestAnimationFrame(animateLine);
        return false;
      }
      line.setAttribute('d', getLinePath(0));
      phase = 'dots';
      frameId = requestAnimationFrame(animateLine);
      return false;
    }

    if (phase === 'dots') {
      const allDone = animateDots(timestamp);
      if (allDone) {
        cleanup();
        return true;
      }
      frameId = requestAnimationFrame(animateLine);
      return false;
    }

    return false;
  }

  function run() {
    submitBtn.disabled = true;
    createDots();
    const frame = (ts) => {
      const done = animateLine(ts);
      if (!done) return;
      cleanup();
    };
    frameId = requestAnimationFrame(frame);
  }

  function cleanup() {
    if (frameId) {
      cancelAnimationFrame(frameId);
      frameId = null;
    }
    svg.remove();
    submitBtn.disabled = false;
    if (onComplete) onComplete();
  }

  function cancel() {
    cancelled = true;
    cancelAnimationFrame(frameId);
    svg.remove();
  }

  if (reducedMotion) {
    submitBtn.disabled = false;
    svg.remove();
    if (onComplete) onComplete();
    return { cancel };
  }

  run();
  return { cancel };
}

export function checkReducedMotion() {
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}