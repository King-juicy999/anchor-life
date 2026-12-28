// The game's front end: title screen, main menu, character room and the in game menu button.
import { PARTS, loadCharacter, loadLook, saveLook, paint } from './skin.js';
import { createPreview } from './preview.js';
import { GAME_CONFIG } from './config.js';

const read = key => { try { return localStorage.getItem(key) || ''; } catch { return ''; } };
const write = (key, value) => { try { localStorage.setItem(key, value); } catch { /* storage is blocked */ } };

const BASE_SENSITIVITY = GAME_CONFIG.camera.sensitivity;
const setLookSpeed = speed => { GAME_CONFIG.camera.sensitivity = BASE_SENSITIVITY * speed; };

const CSS = `
@import url('https://fonts.googleapis.com/css2?family=Bungee&family=Nunito:wght@600;800&display=swap');
#menu { position: fixed; inset: 0; z-index: 1500; display: flex; align-items: center; padding: 16px 6vw; overflow: auto; color: #fdfaf0; font: 600 15px Nunito, sans-serif; background: linear-gradient(90deg, rgba(22,37,74,.95) 0 30%, rgba(22,37,74,.15) 70%); }
#menu[hidden], #menu section[hidden], body:not(.playing) :is(#chat, #pause) { display: none !important; }
#menu section { display: flex; flex-direction: column; gap: 12px; width: min(340px, 100%); margin: auto 0; }
#menu h1 { font: 44px/1 Bungee, sans-serif; color: #f5c542; text-shadow: 0 5px 0 #0a1128; }
#menu h2 { font: 24px Bungee, sans-serif; }
#menu button, #pause button { border: 0; border-radius: 10px; background: #fdfaf0; color: #16254a; font: 800 16px Nunito, sans-serif; padding: 12px 18px; box-shadow: 0 5px 0 #0a1128; cursor: pointer; }
#menu button.go { background: #f5c542; font: 20px Bungee, sans-serif; }
#menu button:active, #pause button:active { transform: translateY(4px); box-shadow: 0 1px 0 #0a1128; }
#menu input[type=range] { display: block; width: 100%; accent-color: #f5c542; }
#menu input:not([type=range]) { padding: 11px; border: 2px solid #f5c542; border-radius: 10px; background: #0a1128; color: inherit; font: inherit; }
#menu .row { display: flex; flex-wrap: wrap; align-items: center; gap: 8px; }
#menu .row span { width: 100%; }
#menu .row button { font-size: 13px; padding: 7px 10px; box-shadow: none; border: 3px solid transparent; }
#menu .row button.dot { width: 34px; height: 34px; padding: 0; border-color: rgba(255,255,255,.35); }
#menu .row button[aria-pressed="true"] { border-color: #f5c542; }
#menu .row button:not(.dot)[aria-pressed="true"] { background: #f5c542; }
#fitting { position: fixed; top: 0; bottom: 0; right: 0; left: 440px; touch-action: none; cursor: grab; background: radial-gradient(#56688f, #16254a); }
@media (max-width: 760px) { #fitting { left: 0; bottom: auto; height: 45vh; } #menu section[data-screen="character"] { margin-top: 46vh; } }
#menu .kind { display: flex; gap: 8px; }
#menu .kind button { flex: 1; border: 3px solid transparent; }
#menu .kind button[aria-pressed="true"] { border-color: #f5c542; background: #f5c542; }
#pause { position: fixed; top: 12px; left: 12px; z-index: 600; }
#hud { display: none !important; }
`;

export function createMenu({ player, characters, onStart }) {
  const look = loadLook();
  let started = false;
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
      <section data-screen="title"><h1>Anchor<br>Life</h1><p>Your campus. Your people.</p><button type="button" class="go" data-go="main">Start</button></section>
      <section data-screen="main" hidden><h2>Main menu</h2><button type="button" class="go" data-go="play">Play</button><button type="button" data-go="character">Character</button><button type="button" data-go="help">How to play</button><label>Look speed<input type="range" name="look" min="0.4" max="2" step="0.1"></label></section>
      <section data-screen="character" hidden><h2>Character</h2><input name="name" maxlength="20" placeholder="Your name on campus"><div class="kind">${kinds}</div>${swatches}<input name="key" type="password" placeholder="Owner key (leave empty)"><button type="button" class="go" data-go="main">Save</button></section>
      <section data-screen="help" hidden><h2>How to play</h2><p>Move with W A S D and jump with Space. Tap W twice to run, then let go. Turn with the arrow keys or your mouse, and tap W or S to stop.</p><p>No mouse? Walk to the basketball court and choose Easy controls. The arrows walk and turn, Space shoots, Enter passes, and Enter picks in menus.</p><p>Face a bench and press Space to vault over it.</p><p>F opens doors and sits. Click once to look around with the mouse. Esc frees it.</p><p>On the court, R shoots, T passes and V steals. Press Enter to chat.</p><button type="button" data-go="main">Back</button></section>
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
    // Turn round to face the camera while you dress your character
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
      // The model is loaded and sent to others on joining, so start again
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
    else if (go) show(go);
  });

  menu.addEventListener('change', () => {
    const name = nameBox.value.trim();
    const changed = started && (name !== read('name') || keyBox.value !== read('adminKey'));
    write('name', name);
    write('adminKey', keyBox.value);
    // The server only learns a name when you join, so join again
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
    const spot = JSON.parse(read('spot'));
    // Never wake up beyond the west wall
    player.position.set(Math.max(spot[0], -137), 0, spot[1]);
  } catch { /* first visit */ }
  setInterval(() => {
    if (started && player.position.y < 0.1) write('spot', JSON.stringify([player.position.x, player.position.z]));
  }, 3000);
}
