// Admin powers. The server decides who is an admin; this file only applies the powers on your screen.
export const powers = { admin: false, flying: false, hour: null, xray: false };

const held = new Set();
window.addEventListener('keydown', e => held.add(e.code));
window.addEventListener('keyup', e => held.delete(e.code));
export const lift = () => held.has('Space') - held.has('KeyX');

function setXray(scene, on) {
  powers.xray = on;
  scene.traverse(part => {
    // People and anything flat on the ground stay solid
    if (!part.isMesh || part.isSkinnedMesh || !(part.geometry.parameters?.height > 0.2)) return;
    for (const m of [part.material].flat()) {
      m.userData.before ??= { transparent: m.transparent, opacity: m.opacity, depthWrite: m.depthWrite };
      Object.assign(m, on ? { transparent: true, opacity: 0.2, depthWrite: false } : m.userData.before, { needsUpdate: true });
    }
  });
}

export function runCommand(text, { scene, send, say }) {
  const [command, ...rest] = text.slice(1).trim().split(' ');
  const value = rest.join(' ');
  const tell = message => say('Game', message);

  if (command === 'admin') {
    try { localStorage.setItem('adminKey', value); } catch { /* storage is blocked */ }
    return send({ type: 'admin', key: value });
  }
  if (!powers.admin) return tell('Admins only');

  if (command === 'fly') {
    powers.flying = !powers.flying;
    tell(powers.flying ? 'Flying. Space goes up, X goes down' : 'Flying off');
  } else if (command === 'time') {
    const hour = Number(value);
    powers.hour = value && hour >= 0 && hour < 24 ? hour : null;
    window.dispatchEvent(new Event('skychange'));
    tell(powers.hour === null ? 'Back to Lagos time' : `Your clock is now ${powers.hour}:00`);
  } else if (command === 'xray') {
    setXray(scene, !powers.xray);
  } else if (['kick', 'ban', 'unban'].includes(command)) {
    send({ type: command, name: value });
  } else {
    tell('/fly  /time 21  /xray  /kick name  /ban name  /unban');
  }
}
