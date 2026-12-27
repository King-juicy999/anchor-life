// The Tab menu, the shooting skill that grows as you score, and the meter that shows when to let go
import { JUMP_PEAK } from './sportsPlay.js';

const MAX_LEVEL = 10;
const POINTS = level => level * level * 6;     // total points needed to reach a level
const HOLD = 0.9;                              // seconds the meter covers

const read = () => { try { return JSON.parse(localStorage.getItem('skills')) || {}; } catch { return {}; } };

export function createSkills(sports, easy) {
  const saved = { points: 0, baskets: 0, auto: false, ...read() };
  const level = () => Math.min(MAX_LEVEL, Math.floor(Math.sqrt(saved.points / 6)));
  const save = () => { try { localStorage.setItem('skills', JSON.stringify(saved)); } catch { /* storage is blocked */ } };
  let wallet = null;

  // What the sports code asks about the player's ability
  sports.coach = {
    get level() { return level(); },
    get auto() { return saved.auto || easy.on; },
    get easy() { return easy.on; },
    scored(points) {
      saved.points += points;
      saved.baskets += 1;
      save();
    }
  };

  const style = document.createElement('style');
  style.textContent = `
    #skills { position: fixed; inset: 0; z-index: 800; display: none; place-items: center; background: rgba(6,12,24,.55); }
    #skills section { width: min(340px, 92vw); max-height: 90vh; overflow: auto; padding: 22px; border-radius: 18px; background: #13213f; color: #fff; animation: skills-in .26s cubic-bezier(.2,1.3,.4,1); }
    #skills h2 { margin: 0 0 14px; font-size: 20px; }
    #skills p { display: flex; justify-content: space-between; margin: 10px 0; font-size: 14px; }
    #skills .bar { height: 8px; border-radius: 8px; background: #2a3a5f; overflow: hidden; }
    #skills .bar i { display: block; height: 100%; background: #f8d24e; }
    #skills button, #skills-open { padding: 10px 14px; border: 0; border-radius: 10px; background: #f8d24e; color: #1a2a4a; font-weight: 600; cursor: pointer; }
    #skills button { width: 100%; margin-top: 10px; }
    #skills-open { position: fixed; left: 12px; bottom: 12px; z-index: 600; }
    #shot-meter { position: fixed; left: 50%; bottom: 110px; translate: -50% 0; z-index: 600; display: none; width: 220px; height: 12px; border-radius: 12px; overflow: hidden; background: rgba(13,27,42,.85); }
    #shot-meter i, #shot-meter b { position: absolute; top: 0; bottom: 0; }
    #shot-meter b { background: #3fbf6f; }
    #shot-meter i { width: 4px; background: #fff; }
    @keyframes skills-in { from { opacity: 0; scale: .9; translate: 0 18px; } }
    @media (prefers-reduced-motion: reduce) { #skills section { animation: none; } }`;
  const menu = Object.assign(document.createElement('div'), { id: 'skills' });
  const button = Object.assign(document.createElement('button'), { id: 'skills-open', type: 'button', textContent: 'Skills (Tab)' });
  const meter = Object.assign(document.createElement('div'), { id: 'shot-meter', innerHTML: '<b></b><i></i>' });
  document.body.append(style, menu, button, meter);
  const [zone, needle] = meter.children;
  let open = false;

  const draw = () => {
    const now = level();
    const next = now === MAX_LEVEL ? 1 : (saved.points - POINTS(now)) / (POINTS(now + 1) - POINTS(now));
    const naira = value => (value === undefined ? '...' : `N${value.toLocaleString()}`);
    menu.innerHTML = `<section role="dialog" aria-label="Skills"><h2>Your profile</h2>
      <p><span>Shooting</span><b>Level ${now} of ${MAX_LEVEL}</b></p><div class="bar"><i style="width:${Math.round(next * 100)}%"></i></div>
      <p><span>Baskets made</span><b>${saved.baskets}</b></p>
      <p><span>Points scored</span><b>${saved.points}</b></p>
      <p><span>Football goals today</span><b>${sports.score.football}</b></p>
      <p><span>Bank balance</span><b>${naira(wallet?.balance)}</b></p>
      <p><span>Cash</span><b>${naira(wallet?.cash)}</b></p>
      <button type="button" data-do="easy">Easy controls: ${easy.on ? 'on' : 'off'}</button>
      <button type="button" data-do="auto">Auto shooting: ${saved.auto || easy.on ? 'on' : 'off'}</button>
      <button type="button" data-do="close">Back to the game</button></section>`;
  };

  // Only your own game steps back. Everyone else carries on
  const show = value => {
    open = value;
    menu.style.display = open ? 'grid' : 'none';
    if (!open) return;
    document.exitPointerLock?.();
    window.dispatchEvent(new Event('blur'));    // lets go of any key still held, and stops a run
    window.dispatchEvent(new CustomEvent('netsend', { detail: { type: 'bank', action: 'wallet' } }));
    draw();
  };

  window.addEventListener('bank', ({ detail }) => {
    if (!detail.wallet) return;
    wallet = detail;
    if (open) draw();
  });
  window.addEventListener('keydown', e => {
    if (!document.body.classList.contains('playing')) return;
    if (e.code === 'Tab' || (open && e.code === 'Escape')) {
      e.preventDefault();
      if (!e.repeat) show(!open);
    }
    // Keys pressed over the menu do not move the player
    if (open) e.stopImmediatePropagation();
  }, true);
  button.addEventListener('click', () => { button.blur(); show(true); });
  menu.addEventListener('click', e => {
    if (e.target.dataset.do === 'close' || e.target === menu) show(false);
    if (e.target.dataset.do === 'easy') {
      easy.toggle();
      draw();
    }
    if (e.target.dataset.do === 'auto') {
      saved.auto = !saved.auto;
      save();
      draw();
    }
  });

  return {
    update() {
      const charge = sports.charge;
      const shooting = sports.here === 'basketball' && charge?.kind === 'shoot';
      meter.style.display = shooting ? 'block' : 'none';
      if (!shooting) return;
      const spare = sports.forgiveness();
      zone.style.left = `${(JUMP_PEAK - spare) / HOLD * 100}%`;
      zone.style.width = `${spare * 2 / HOLD * 100}%`;
      needle.style.left = `${Math.min(1, charge.time / HOLD) * 100}%`;
    }
  };
}
