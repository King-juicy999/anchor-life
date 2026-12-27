// Keyboard only play: Space shoots, Enter passes, and the arrows choose in any open menu
const MENUS = ['#skills', '#atm', '#court-menu', '#menu'];

const read = () => { try { return localStorage.getItem('easy') === 'on'; } catch { return false; } };

export function createEasy(sports, player) {
  let on = read();
  let holding = null;      // the key held down for a shot or a pass

  document.head.insertAdjacentHTML('beforeend',
    '<style>#skills button:focus, #atm button:focus, #court-menu button:focus, #menu button:focus { outline: 3px solid #fff; outline-offset: 2px; }</style>');

  // The menu on top, with the buttons that can be seen
  const openMenu = () => {
    for (const id of MENUS) {
      const root = document.querySelector(id);
      const buttons = root ? [...root.querySelectorAll('button')].filter(b => b.getClientRects().length) : [];
      if (buttons.length) return { id, buttons };
    }
    return null;
  };

  const stop = e => {
    e.preventDefault();
    e.stopImmediatePropagation();
  };

  window.addEventListener('keydown', e => {
    const typing = e.target.matches?.('input, textarea');
    const menu = openMenu();
    if (menu) {
      const at = menu.buttons.indexOf(document.activeElement);
      const step = { ArrowUp: -1, ArrowDown: 1 }[e.code];
      if (step) {
        stop(e);
        const next = at < 0 ? 0 : (at + step + menu.buttons.length) % menu.buttons.length;
        menu.buttons[next].focus();
      } else if (e.key === 'Enter' && !typing) {
        stop(e);
        if (!e.repeat) menu.buttons[Math.max(0, at)].click();
      }
      return;
    }
    const kind = { Space: 'shoot', Enter: 'pass' }[e.code];
    if (!on || !kind || typing || !document.body.classList.contains('playing')) return;
    if (!sports.here || !sports.balls[sports.here].held) return;
    stop(e);
    if (!e.repeat && sports.press(kind, player)) holding = e.code;
  }, true);

  window.addEventListener('keyup', e => {
    if (e.code !== holding) return;
    holding = null;
    sports.release(e.code === 'Space' ? 'shoot' : 'pass', player);
  }, true);

  return {
    get on() { return on; },
    toggle() {
      on = !on;
      try { localStorage.setItem('easy', on ? 'on' : 'off'); } catch { /* storage is blocked */ }
    },
    // The court and skills menus light up their first button, so Enter works straight away
    update() {
      const menu = openMenu();
      if (!menu || menu.id === '#menu' || document.activeElement?.matches('input')) return;
      if (!menu.buttons.includes(document.activeElement)) menu.buttons[0].focus();
    }
  };
}
