// The game's front end: title screen, main menu, character room and the in game menu button.
// Modern AAA open-world style menu inspired by GTA V/VI with Anchor Life branding.

import { PARTS, loadCharacter, loadLook, saveLook, paint } from './skin.js';
import { createPreview } from './preview.js';
import { GAME_CONFIG } from './config.js';
import { LEVELS } from './quality.js';

const read = key => { try { return localStorage.getItem(key) || ''; } catch { return ''; } };
const write = (key, value) => { try { localStorage.setItem(key, value); } catch { /* storage is blocked */ } };

const BASE_SENSITIVITY = GAME_CONFIG.camera.sensitivity;
const setLookSpeed = speed => { GAME_CONFIG.camera.sensitivity = BASE_SENSITIVITY * speed; };

const NOTES = {
  low: 'Fastest. Flat surfaces, best for phones and older laptops.',
  medium: 'Textured surfaces and light beams. Suits most laptops.',
  high: 'Every effect, with glow and reflections. Needs a strong graphics card.'
};

const CSS = `
@import url('https://fonts.googleapis.com/css2?family=Bungee&family=Nunito:wght@600;700;800&display=swap');
#menu { position: fixed; inset: 0; z-index: 1500; display: flex; flex-direction: column; align-items: center; padding: 32px 6vw 24px; overflow: auto; color: #fdfaf0; font: 500 14px Nunito, sans-serif; background: #0d1b2a; }
#menu[hidden], #menu section[hidden], body:not(.playing) :is(#chat, #pause) { display: none !important; }
#menu section { width: min(400px, 92vw); margin: 8px auto; }
#menu section[data-screen="character"] { width: auto; max-width: 400px; }
@media (min-width: 761px) { #menu section[data-screen="character"] { margin: 8px 0 8px 24px; } }
@media (max-width: 760px) { #menu section[data-screen="character"] { margin-top: 46vh; } }
#menu h1 { font: 48px/1.2 Bungee, sans-serif; color: #f5c542; text-shadow: 0 5px 0 #0a1128; letter-spacing: 2px; }
#menu h2 { font: 32px/1 Bungee, sans-serif; color: #e8c452; margin-bottom: 8px; }
#menu p { font: 14px Nunito, sans-serif; color: #a9b6c8; margin-bottom: 24px; line-height: 1.6; }
#menu button { border: 0; border-radius: 12px; background: #fdfaf0; color: #16254a; font: 700 15px Nunito, sans-serif; padding: 14px 24px; box-shadow: 0 8px 0 #0a1128; cursor: pointer; transition: transform .1s ease, box-shadow .1s ease; }
#menu button:active { transform: translateY(2px); box-shadow: 0 2px 0 #0a1128; }
#menu button:hover:not(:disabled) { box-shadow: 0 12px 0 #0a1128; }
#menu button:disabled { opacity: .5; cursor: not-allowed; }
#menu .card { border-radius: 20px; padding: 32px 24px; margin: 16px 0; background: linear-gradient(135deg, rgba(22,37,74,.8) 0%, rgba(22,37,74,.4) 100%); border: 1px solid #1e3a5f; transition: transform .2s ease, box-shadow .2s ease; }
#menu .card:hover:not(.disabled):not(.locked) { transform: translateY(-4px); box-shadow: 0 20px 40px rgba(0,0,0,.4); }
#menu .card.locked { opacity: .7; pointer-events: none; }
#menu .card .label { font: 16px Bungee, sans-serif; color: #f5c542; margin-bottom: 8px; display: block; }
#menu .card .subtitle { font: 12px Nunito, sans-serif; color: #8899aa; margin-bottom: 16px; }
#menu .card .desc { font: 13px Nunito, sans-serif; color: #c5d0e0; line-height: 1.5; }
#menu .card.go { transform: scale(1.02); }
#menu .row { display: flex; flex-wrap: wrap; align-items: center; gap: 8px; margin-top: 12px; }
#menu .row span { font: 11px Nunito, sans-serif; color: #8899aa; white-space: nowrap; }
#menu .row button { font: 600 12px Nunito, sans-serif; padding: 6px 12px; box-shadow: none; border: 2px solid transparent; }
#menu .row button.dot { width: 28px; height: 28px; padding: 0; border-color: rgba(255,255,255,.35); }
#menu .row button[aria-pressed="true"] { border-color: #f5c542; }
#menu .row button[aria-pressed="true"]:not(.dot) { background: #f5c542; color: #16254a; }
#fitting { position: fixed; top: 0; bottom: 0; right: 0; left: 440px; touch-action: none; cursor: grab; background: radial-gradient(#56688f, #16254a); }
#menu .kind { display: flex; gap: 8px; justify-content: center; flex-wrap: wrap; }
#menu .kind button { flex: 1; min-width: 100px; border: 3px solid transparent; }
#menu .kind button[aria-pressed="true"] { border-color: #f5c542; background: #f5c542; }
#menu .choice { display: flex; padding: 4px; border-radius: 12px; background: #0a1128; }
#menu .choice button { flex: 1; padding: 9px; border: 0; border-radius: 9px; background: none; color: inherit; font: 800 14px Nunito, sans-serif; cursor: pointer; transition: color .2s, background-color .2s; }
#menu .choice button[aria-pressed="true"] { background: #f5c542; color: #16254a; }
#menu .settings-row { display: flex; align-items: center; justify-content: space-between; gap: 12px; margin: 14px 0; }
#menu .settings-row span { font: 700 14px Nunito, sans-serif; color: #fdfaf0; }
#menu .switch { width: 48px; height: 28px; flex: none; padding: 3px; border: 0; border-radius: 28px; background: #0a1128; cursor: pointer; transition: background-color .2s; }
#menu .switch::after { content: ""; display: block; width: 22px; height: 22px; border-radius: 50%; background: #fdfaf0; transition: transform .2s; }
#menu .switch[aria-checked="true"] { background: #f5c542; }
#menu .switch[aria-checked="true"]::after { transform: translateX(20px); }
#menu .wide { width: 100%; margin-top: 12px; }
#pause { position: fixed; top: 12px; left: 12px; z-index: 600; }
#hud { display: none !important; }
@media (prefers-reduced-motion: reduce) {
  #menu .card, #menu button { transition: none !important; transform: none !important; }
}
`;

export function createMenu({ player, characters, onStart, open }) {
  const look = loadLook();
  let started = false;
  let chosen;
  let showFps = localStorage.getItem('fps') === 'on';
  paint(player, look);
  document.head.insertAdjacentHTML('beforeend', `<style>${CSS}</style>`);

  const swatches = Object.entries(PARTS).map(([part, [label, choices]]) => {
    const colour = Array.isArray(choices);
    const buttons = Object.entries(choices).map(([key, name]) => {
      const value = colour ? name : key;
      const on = (look[part] || (colour ? '' : 'own')) === value;
      return `<button type="button" data-part="${part}" data-value="${value}" aria-label="${label} ${name}" aria-pressed="${on}"${colour ? ` class="dot" style="background:${value}"` : ''}>${colour ? '' : name}</button>`;
    }).join('');
    return `<div class="row"><span>${label}</span>${buttons}</div>`;
  }).join('');

  const kinds = ['female', 'male'].map(kind =>
    `<button type="button" data-character="${kind}" aria-pressed="${loadCharacter() === kind}">${kind === 'female' ? 'Female' : 'Male'}</button>`).join('');

  document.body.insertAdjacentHTML('beforeend', `
    <div id="menu">
      <section data-screen="title"><h1>Anchor<br>Life</h1><p>Your campus. Your people.</p><button type="button" class="go" data-go="modes">Start</button></section>
      <section data-screen="modes" hidden>
        <h2>Select Mode</h2>
        <button type="button" class="card go multiplayer" data-go="multiplayer">
          <div class="label">Multiplayer</div>
          <div class="subtitle">Play with others online</div>
          <div class="desc">Join other students on campus together</div>
        </button>
        <button type="button" class="card go locked" disabled>
          <div class="label">Single Player</div>
          <div class="subtitle">Offline exploration</div>
          <div class="desc">Coming soon</div>
        </button>
        <button type="button" class="go" data-go="character">Character</button>
        <button type="button" class="go" data-go="help">How to play</button>
        <button type="button" class="go" data-go="settings">Settings</button>
      </section>
      <section data-screen="multiplayer" hidden>
        <h2>Multiplayer</h2>
        <p>Move with W A S D and jump with Space. Tap W twice to run, then let go. Turn with the arrow keys or your mouse, and tap W or S to stop.</p>
        <p>No mouse? Walk to the basketball court and choose Easy controls. The arrows walk and turn, Space shoots, Enter passes, and Enter picks in menus.</p>
        <p>Face a bench and press Space to vault over it.</p>
        <p>F opens doors and sits. Click once to look around with the mouse. Esc frees it.</p>
        <p>On the court, R shoots, T passes and V steals. Press Enter to chat.</p>
        <button type="button" class="go play-btn" data-go="multiplayer-play">Play</button>
        <button type="button" class="go" data-go="modes">Back</button>
      </section>
      <section data-screen="character" hidden><h2>Character</h2><label for="name-input">Name on campus</label><input id="name-input" name="name" maxlength="20" placeholder="Your name on campus"><div class="kind">${kinds}</div>${swatches}<label for="key-input">Owner key (optional)</label><input id="key-input" name="key" type="password" placeholder="Owner key (leave empty)"><button type="button" class="go" data-go="main">Save</button></section>
      <section data-screen="main" hidden><h2>Main menu</h2><button type="button" class="go" data-go="play">Play</button><button type="button" id="settings-btn-main" data-go="settings">Settings</button><button type="button" data-go="character">Character</button><button type="button" data-go="help">How to play</button></section>
      <section data-screen="help" hidden><h2>How to play</h2><p>Move with W A S D and jump with Space. Tap W twice to run, then let go. Turn with the arrow keys or your mouse, and tap W or S to stop.</p><p>No mouse? Walk to the basketball court and choose Easy controls. The arrows walk and turn, Space shoots, Enter passes, and Enter picks in menus.</p><p>Face a bench and press Space to vault over it.</p><p>F opens doors and sits. Click once to look around with the mouse. Esc frees it.</p><p>On the court, R shoots, T passes and V steals. Press Enter to chat.</p><button type="button" class="go" data-go="main">Back</button></section>
      <section data-screen="settings" hidden><h2>Settings</h2><p><b>Graphics</b></p><div class="choice">${LEVELS.map(value =>
    `<button type="button" data-quality="${value}" aria-pressed="${value === (localStorage.getItem('quality') || 'medium')}">${value[0].toUpperCase() + value.slice(1)}</button>`).join('')}</div><small>${LEVELS.map(v => `${v[0].toUpperCase() + v.slice(1)}: ${NOTES[v] || ''}`).join(' | ')}</small>
        ${localStorage.getItem('quality') !== 'high' ? '<button type="button" class="wide apply" data-do="apply">Restart to apply</button>' : ''}
        <div class="settings-row"><span>Look speed</span><input type="range" name="look" min="0.4" max="2" step="0.1" value="${read('lookSpeed') || 1}" aria-label="Look speed"></div>
        <div class="settings-row"><span>Frame rate</span><button type="button" class="switch" role="switch" aria-checked="${read('fps') === 'on'}" aria-label="Show frame rate" data-do="fps"></button></div>
        <div class="settings-row"><span>Easy controls</span><button type="button" class="switch" role="switch" aria-checked="${localStorage.getItem('easy') === 'on'}" aria-label="Easy controls" data-do="easy"></button></div>
        <div class="settings-row"><span>Auto shooting</span><button type="button" class="switch" role="switch" aria-checked="${localStorage.getItem('auto') === 'true'}" aria-label="Auto shooting" data-do="auto"></button></div></section>
      <div id="fitting" hidden></div>
    </div>
    <div id="pause"><button type="button">Menu</button></div>`);

  const menu = document.getElementById('menu');
  const nameBox = menu.querySelector('[name=name]');
  const keyBox = menu.querySelector('[name=key]');
  nameBox.value = read('name');
  keyBox.value = read('adminKey');
  const lookBox = menu.querySelector('[name=look]');
  lookBox.value = read('lookSpeed') || 1;
  setLookSpeed(lookBox.value);
  lookBox.addEventListener('input', () => {
    setLookSpeed(lookBox.value);
    write('lookSpeed', lookBox.value);
  });
  menu.addEventListener('keydown', e => e.stopPropagation());
  const fitting = document.getElementById('fitting');
  const preview = createPreview(characters[loadCharacter()], fitting, GAME_CONFIG.player.modelHeight[loadCharacter()]);

  function show(screen) {
    menu.querySelectorAll('section').forEach(s => { s.hidden = s.dataset.screen !== screen; });
    if (screen === 'character') player.rotation.y = -Math.PI / 2;
    fitting.hidden = screen !== 'character';
    preview.show(!fitting.hidden, look);
  }

  function play() {
    if (!nameBox.value.trim()) { show('character'); return nameBox.focus(); }
    write('character', loadCharacter());
    menu.hidden = true;
    document.body.classList.add('playing');
    if (!started) onStart();
    started = true;
  }

  menu.addEventListener('click', e => {
    const { go, part, value, character } = e.target.dataset;
    if (character) {
      const changed = character !== loadCharacter();
      write('character', character);
      menu.querySelectorAll('[data-character]').forEach(b => b.setAttribute('aria-pressed', b === e.target));
      if (changed) {
        try { sessionStorage.setItem('screen', 'character'); } catch { /* storage is blocked */ }
        location.reload();
      }
    }
    if (part) {
      look[part] = value;
      paint(player, look);
      preview.show(true, look);
      saveLook(look);
      menu.querySelectorAll(`[data-part="${part}"]`).forEach(b => b.setAttribute('aria-pressed', b === e.target));
    }
    if (go === 'play') play();
    else if (go === 'multiplayer-play') {
      const savedName = read('name');
      if (savedName.trim()) {
        play();
      } else {
        show('character');
        nameBox.focus();
      }
    }
    else if (go) {
      if (go === 'settings' && open) {
        open('settings');
      } else {
        show(go);
      }
    }
  });

  menu.addEventListener('change', () => {
    const name = nameBox.value.trim();
    const changed = started && (name !== read('name') || keyBox.value !== read('adminKey'));
    localStorage.setItem('name', name);
    localStorage.setItem('adminKey', keyBox.value);
    if (changed) location.reload();
  });

  document.querySelector('#pause button').addEventListener('click', () => {
    menu.hidden = false;
    document.body.classList.remove('playing');
    show('main');
  });

  // Back to the character screen after switching student
  try {
    if (sessionStorage.getItem('screen')) show('character');
    sessionStorage.removeItem('screen');
  } catch { /* storage is blocked */ }

  // Carry on from where you stopped last time
  try {
    const spot = JSON.parse(localStorage.getItem('spot'));
    if (spot) player.position.set(Math.max(spot[0], -137), 0, spot[1]);
  } catch { /* first visit */ }
  setInterval(() => {
    if (started && player.position.y < 0.1) localStorage.setItem('spot', JSON.stringify([player.position.x, player.position.z]));
  }, 3000);
}