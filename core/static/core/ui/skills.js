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
    #skills { position: fixed; inset: 0; z-index: 1600; display: none; place-items: center; background: rgba(8,14,32,.6); font: 600 14px Nunito, sans-serif; animation: skills-fade .18s ease-out; }
    #skills section { box-sizing: border-box; width: min(420px, 94vw); height: min(540px, 92vh); display: flex; flex-direction: column; gap: 16px; padding: 22px; border-radius: 22px; background: #16254a; color: #fdfaf0; box-shadow: 0 8px 0 #0a1128; animation: skills-in .24s cubic-bezier(.2,.9,.3,1); }
    #skills h2 { margin: 0; font: 22px Bungee, sans-serif; color: #f5c542; overflow-wrap: anywhere; }
    #skills nav, #skills .choice { position: relative; display: flex; padding: 4px; border-radius: 12px; background: #0a1128; }
    #skills nav button, #skills .choice button { position: relative; flex: 1; padding: 9px; border: 0; border-radius: 9px; background: none; color: inherit; font: 800 14px Nunito, sans-serif; cursor: pointer; transition: color .2s, background-color .2s; }
    #skills nav i { position: absolute; top: 4px; bottom: 4px; left: 4px; width: calc(50% - 4px); border-radius: 9px; background: #f5c542; transition: transform .24s cubic-bezier(.2,.9,.3,1); }
    #skills nav[data-tab="settings"] i { transform: translateX(100%); }
    #skills [aria-selected="true"] { color: #16254a; }
    #skills .choice [aria-pressed="true"] { background: #f5c542; color: #16254a; }
    #skills .body { flex: 1; min-height: 0; overflow: auto; padding: 0 5px; margin: 0 -5px; }
    #skills p { display: flex; justify-content: space-between; align-items: center; gap: 12px; margin: 14px 0; }
    #skills small { display: block; margin: 8px 2px 18px; font-size: 13px; font-weight: 600; opacity: .75; }
    #skills .bar { height: 8px; border-radius: 8px; background: #0a1128; overflow: hidden; }
    #skills .bar i { display: block; height: 100%; background: #f5c542; }
    #skills input { width: 55%; accent-color: #f5c542; }
    #skills .switch { width: 48px; height: 28px; flex: none; padding: 3px; border: 0; border-radius: 28px; background: #0a1128; cursor: pointer; transition: background-color .2s; }
    #skills .switch::after { content: ""; display: block; width: 22px; height: 22px; border-radius: 50%; background: #fdfaf0; transition: transform .2s; }
    #skills .switch[aria-checked="true"] { background: #f5c542; }
    #skills .switch[aria-checked="true"]::after { transform: translateX(20px); }
    #skills .wide, #skills-open { padding: 11px 16px; border: 0; border-radius: 10px; background: #fdfaf0; color: #16254a; font: 800 14px Nunito, sans-serif; cursor: pointer; }
    #skills .wide { width: 100%; }
    #skills .apply { margin-bottom: 8px; background: #f5c542; }
    #skills-open { position: fixed; left: 12px; bottom: 12px; z-index: 600; }
    #fps { position: fixed; left: 50%; top: 12px; translate: -50% 0; z-index: 600; display: none; padding: 4px 10px; border-radius: 8px; background: rgba(10,17,40,.8); color: #fdfaf0; font: 800 13px Nunito, sans-serif; }
    #shot-meter { position: fixed; left: 50%; bottom: 110px; translate: -50% 0; z-index: 600; display: none; width: 220px; height: 12px; border-radius: 12px; overflow: hidden; background: rgba(13,27,42,.85); }
    #shot-meter i, #shot-meter b { position: absolute; top: 0; bottom: 0; }
    #shot-meter b { background: #3fbf6f; }
    #shot-meter i { width: 4px; background: #fff; }
    @keyframes skills-fade { from { opacity: 0; } }
    @keyframes skills-in { from { transform: translateY(16px) scale(.97); } }
    @media (prefers-reduced-motion: reduce) { #skills, #skills * { animation: none !important; transition: none !important; } }`;
  const menu = Object.assign(document.createElement('div'), { id: 'skills' });
  menu.innerHTML = `<section role="dialog" aria-label="Profile and settings"><h2></h2>
    <nav role="tablist"><i></i><button type="button" role="tab" data-do="tab" data-value="profile">Profile</button><button type="button" role="tab" data-do="tab" data-value="settings">Settings</button></nav>
    <div class="body"></div>
    <button type="button" class="wide" data-do="close">Back</button></section>`;
  const button = Object.assign(document.createElement('button'), { id: 'skills-open', type: 'button', textContent: 'Profile (Tab)' });
  const meter = Object.assign(document.createElement('div'), { id: 'shot-meter', innerHTML: '<b></b><i></i>' });
  const counter = Object.assign(document.createElement('div'), { id: 'fps' });
  document.body.append(style, menu, button, meter, counter);
  const [zone, needle] = meter.children;
  const [title, nav, body] = menu.querySelector('section').children;
  let skillsOpen = false;
  let tab = 'profile';
  let chosen = null;

  const stored = key => { try { return localStorage.getItem(key); } catch { return null; } };
  const store = (key, value) => { try { localStorage.setItem(key, value); } catch { /* storage is blocked */ } };

  // Frame rate counter, only running while it is switched on
  let showFps = stored('fps') === 'on';
  let since = 0, frames = 0;
  const count = now => {
    if (!showFps) return;
    since ||= now;
    frames += 1;
    if (now - since >= 500) {
      counter.textContent = `${Math.round((frames - 1) * 1000 / (now - since))} FPS`;
      since = now;
      frames = 1;
    }
    requestAnimationFrame(count);
  };
  const startCounter = () => {
    counter.style.display = showFps ? 'block' : 'none';
    since = frames = 0;
    if (showFps) requestAnimationFrame(count);
  };
  startCounter();

  const profile = () => {
    const now = level();
    const next = now === MAX_LEVEL ? 1 : (saved.points - POINTS(now)) / (POINTS(now + 1) - POINTS(now));
    const naira = value => (value === undefined ? '...' : `N${value.toLocaleString()}`);
    return `<p><span>Shooting</span><b>Level ${now} of ${MAX_LEVEL}</b></p><div class="bar"><i style="width:${Math.round(next * 100)}%"></i></div>
      <p><span>Baskets made</span><b>${saved.baskets}</b></p>
      <p><span>Points scored</span><b>${saved.points}</b></p>
      <p><span>Football goals today</span><b>${sports.score.football}</b></p>
      <p><span>Bank balance</span><b>${naira(wallet?.balance)}</b></p>
      <p><span>Cash</span><b>${naira(wallet?.cash)}</b></p>`;
  };

  const NOTES = {
    low: 'Fastest. Flat surfaces, best for phones and older laptops.',
    medium: 'Textured surfaces and light beams. Suits most laptops.',
    high: 'Every effect, with glow and reflections. Needs a strong graphics card.'
  };
  const toggle = (name, label, on) => `<p><span>${label}</span><button type="button" class="switch" role="switch" aria-checked="${on}" aria-label="${label}" data-do="${name}"></button></p>`;

  const settings = () => {
    const running = document.body.dataset.quality;
    const picked = chosen || running;
    const choices = Object.keys(NOTES).map(value =>
      `<button type="button" data-do="quality" data-value="${value}" aria-pressed="${value === picked}">${value[0].toUpperCase() + value.slice(1)}</button>`).join('');
    const speed = document.querySelector('#menu [name=look]')?.value || 1;
    return `<p><b>Graphics</b></p><div class="choice">${choices}</div><small>${NOTES[picked] || ''}</small>
      ${picked !== running ? '<button type="button" class="wide apply" data-do="apply">Restart to apply</button>' : ''}
      ${toggle('fps', 'Show frame rate', showFps)}
      <p><span>Look speed</span><input type="range" min="0.4" max="2" step="0.1" value="${speed}" aria-label="Look speed"></p>
      ${toggle('easy', 'Easy controls', easy.on)}
      ${toggle('auto', 'Auto shooting', saved.auto || easy.on)}`;
  };

  const draw = () => {
    const { do: action, value } = document.activeElement?.dataset || {};
    title.textContent = stored('name') || 'Student';
    nav.dataset.tab = tab;
    nav.querySelectorAll('button').forEach(b => b.setAttribute('aria-selected', b.dataset.value === tab));
    body.innerHTML = tab === 'profile' ? profile() : settings();
    // Keep the keyboard on the control that was just used
    if (action) body.querySelector(`[data-do="${action}"]${value ? `[data-value="${value}"]` : ''}`)?.focus();
  };

  // Only your own game steps back. Everyone else carries on
  const showSkills = value => {
    skillsOpen = value;
    menu.style.display = skillsOpen ? 'grid' : 'none';
    if (!skillsOpen) return;
    document.exitPointerLock?.();
    window.dispatchEvent(new Event('blur'));
    window.dispatchEvent(new CustomEvent('netsend', { detail: { type: 'bank', action: 'wallet' } }));
    draw();
  };

  const openTab = (targetTab) => {
    if (targetTab === 'settings') {
      showSkills(true);
      tab = 'settings';
      draw();
    }
  };

  window.addEventListener('bank', ({ detail }) => {
    if (!detail.wallet) return;
    wallet = detail;
    if (skillsOpen && tab === 'profile') draw();
  });
  window.addEventListener('keydown', e => {
    if (skillsOpen && e.code === 'Escape') {
      e.preventDefault();
      if (!e.repeat) showSkills(false);
    }
    if (!document.body.classList.contains('playing')) return;
    if (e.code === 'Tab' || (skillsOpen && e.code === 'Escape')) {
      e.preventDefault();
      if (!e.repeat) showSkills(!skillsOpen);
    }
    // Keys pressed over the menu do not move the player
    if (skillsOpen) e.stopImmediatePropagation();
  }, true);
  button.addEventListener('click', () => { button.blur(); showSkills(true); });
  menu.addEventListener('click', e => {
    const action = e.target.dataset.do;
    if (action === 'close' || e.target === menu) return showSkills(false);
    if (!action) return;
    if (action === 'tab') tab = e.target.dataset.value;
    if (action === 'quality') chosen = e.target.dataset.value;
    if (action === 'apply') {
      store('quality', chosen);
      // A choice typed into the address would override this one
      const address = new URL(window.location.href);
      address.searchParams.delete('quality');
      return window.location.replace(address);
    }
    if (action === 'fps') {
      showFps = !showFps;
      store('fps', showFps ? 'on' : 'off');
      startCounter();
    }
    if (action === 'easy') easy.toggle();
    if (action === 'auto') {
      saved.auto = !saved.auto;
      save();
    }
    draw();
  });
  // The main menu owns look speed, so change it there
  menu.addEventListener('input', e => {
    const box = document.querySelector('#menu [name=look]');
    if (!box) return;
    box.value = e.target.value;
    box.dispatchEvent(new Event('input'));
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
    },
    open: openTab
  };
}
