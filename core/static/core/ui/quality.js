// How much the graphics card is asked to do.
// high: every effect. medium (computers): textured surfaces and light beams. low (phones): flat surfaces.
export function pickQuality(search, touch) {
  const asked = new URLSearchParams(search).get('quality');
  if (['low', 'medium', 'high'].includes(asked)) return asked;
  return touch ? 'low' : 'medium';
}

// Lowers the drawing sharpness in small steps while the game is slow. It never raises it again,
// so the picture does not keep changing while you play.
export function createSharpness(start, lowest = 0.75) {
  let ratio = start, total = 0, frames = 0;
  return seconds => {
    // Very long gaps are a hidden tab or a one time freeze, not a slow card
    if (seconds > 0.25) return null;
    total += seconds;
    frames += 1;
    if (total < 3) return null;
    const slow = total / frames > 1 / 40;
    total = frames = 0;
    if (!slow || ratio <= lowest) return null;
    ratio = Math.max(lowest, ratio - 0.15);
    return ratio;
  };
}
