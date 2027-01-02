import { createPoser, makeBall, SPORTS } from './sportsPlay.js';
// Other students on campus: connects to the server, draws them and runs the chat box.
import { characterScale } from './config.js';
import { clone } from 'three/addons/utils/SkeletonUtils.js';
import { powers, runCommand } from './admin.js';
import { loadCharacter, loadLook, paint } from './skin.js';

const CSS = `
#chat { position: fixed; top: 36px; right: 12px; width: min(260px, 55vw); z-index: 600; font-size: 13px; color: #fff; }
#chat div, #chat p { background: rgba(13,27,42,0.75); padding: 3px 8px; overflow-wrap: anywhere; }
#chat input { width: 100%; padding: 6px 8px; border: 0; border-radius: 6px; }
#offline-indicator, #save-indicator { display: none !important; }
`;

function stored(key) {
  try { return localStorage.getItem(key); } catch { return null; }
}

// One id per browser, so a ban follows the person even if they change their name
function deviceId() {
  const id = stored('device') || Math.random().toString(36).slice(2) + Date.now().toString(36);
  try { localStorage.setItem('device', id); } catch { /* storage is blocked */ }
  return id;
}

function nameTag(THREE, name) {
  const canvas = Object.assign(document.createElement('canvas'), { width: 256, height: 48 });
  const ctx = canvas.getContext('2d');
  Object.assign(ctx, { font: 'bold 28px sans-serif', textAlign: 'center', fillStyle: '#fff', strokeStyle: '#000', lineWidth: 5 });
  ctx.strokeText(name, 128, 34);
  ctx.fillText(name, 128, 34);
  const sprite = new THREE.Sprite(new THREE.SpriteMaterial({ map: new THREE.CanvasTexture(canvas) }));
  sprite.scale.set(2.6, 0.5, 1);
  sprite.position.y = 2.5;
  return sprite;
}

// Another player's basketball, eased from one message to the next so that it moves smoothly
function showPose(THREE, other, dt) {
  const next = other.target.p;
  if (!next) {
    other.shown = null;
    other.ball.visible = false;
    return;
  }
  const last = other.shown || next;
  const k = Math.min(1, dt * 18);
  const mix = (a, b) => a + (b - a) * k;
  const along = (a, b) => (a ? b.map((v, i) => mix(a[i], v)) : b);
  other.shown = {
    w: mix(last.w, next.w), h: mix(last.h, next.h),
    b: Object.fromEntries(Object.entries(next.b).map(([name, turn]) => [name, along(last.b[name], turn)])),
    hands: next.hands.map(([side, at]) => [side, along(last.hands.find(hand => hand[0] === side)?.[1], at)]),
    ball: next.ball && along(last.ball, next.ball)
  };
  const { w, h, b, hands, ball } = other.shown;
  other.poser.apply({ weight: w, hop: h, bones: b, hands: hands.map(([side, at]) => [side, new THREE.Vector3(...at)]) });
  other.ball.visible = !!ball;
  if (ball) other.ball.position.set(...ball);
}

export function createMultiplayer(THREE, scene, player, characters, url) {
  const name = stored('name');
  let sport = null;    // your basketball pose, sent along with your position
  const others = new Map();
  let socket;
  let wait = 0;
  let sent = '';
  let move = 'Idle';
  let banned = false;
  const device = deviceId();

  document.head.insertAdjacentHTML('beforeend', `<style>${CSS}</style>`);
  document.body.insertAdjacentHTML('beforeend', '<div id="chat"><div></div><section></section><input maxlength="200" placeholder="Press Enter to chat"></div>');
  const [status, log, input] = document.querySelector('#chat').children;

  const showCount = () => { status.textContent = `${others.size + 1} online`; };
  const send = data => socket.readyState === WebSocket.OPEN && socket.send(JSON.stringify(data));
  const state = () => {
    const { x, y, z } = player.position;
    return { x: +x.toFixed(2), y: +y.toFixed(2), z: +z.toFixed(2), r: +player.rotation.y.toFixed(2), a: move, p: sport };
  };

  let look = loadLook();
  window.addEventListener('lookchange', e => {
    look = e.detail;
    if (socket) send({ type: 'look', look });
  });

  function add(id, info) {
    const { scene: source, animations } = characters[info.character] || characters.male;
    const body = clone(source);
    body.traverse(part => { if (part.isMesh) part.material = part.material.clone(); });
    paint(body, info.look);
    body.position.set(info.x, info.y, info.z);
    const scale = characterScale(characters[info.character] ? info.character : 'male');
    body.scale.setScalar(scale);
    const tag = nameTag(THREE, info.name);
    tag.scale.divideScalar(scale);
    tag.position.y = 3 / scale;
    body.add(tag);
    scene.add(body);
    const mixer = new THREE.AnimationMixer(body);
    const moves = Object.fromEntries(animations.map(clip => [clip.name, mixer.clipAction(clip)]));
    const ball = makeBall(THREE, SPORTS.basketball);
    ball.visible = false;
    scene.add(ball);
    others.set(id, { body, mixer, moves, target: info, ball, poser: createPoser(THREE, body) });
  }

  function remove(id) {
    scene.remove(others.get(id)?.body);
    scene.remove(others.get(id)?.ball);
    others.delete(id);
  }

  function say(who, text) {
    const line = document.createElement('p');
    line.textContent = `${who}: ${text}`;
    log.append(line);
    if (log.children.length > 6) log.firstChild.remove();
    setTimeout(() => line.remove(), 20000);
  }

  function connect() {
    status.textContent = 'Connecting, this can take a minute';
    socket = new WebSocket(url);
    socket.onopen = () => {
      send({ type: 'join', name, device, look, character: loadCharacter(), key: stored('adminKey'), ...state() });
      if (stored('token')) send({ type: 'auth', token: stored('token') });
      sent = '';
      powers.admin = false;
    };
    socket.onmessage = ({ data }) => {
      const message = JSON.parse(data);
      if (message.type === 'welcome') Object.entries(message.players).forEach(([id, info]) => add(id, info));
      if (message.type === 'join') add(message.id, message);
      if (message.type === 'leave') remove(message.id);
      if (message.type === 'move' && others.has(message.id)) Object.assign(others.get(message.id).target, message);
      const changed = message.type === 'welcome' ? Object.entries(message.doors || {}).map(([door, d]) => ({ door, ...d }))
        : message.type === 'door' ? [message] : [];
      changed.forEach(detail => window.dispatchEvent(new CustomEvent('door', { detail })));
      if (message.type === 'chat') say(message.name, message.text);
      if (message.type === 'look' && others.has(message.id)) paint(others.get(message.id).body, message.look);
      if (message.type === 'admin') {
        powers.admin = message.ok;
        say('Game', message.ok ? 'You are an admin. Type /help' : 'Wrong admin key');
      }
      if (message.type === 'notice') say('Game', message.text);
      if (message.type === 'bank') window.dispatchEvent(new CustomEvent('bank', { detail: message }));
      if (message.type === 'removed') {
        banned = message.banned;
        say('Game', banned ? 'You have been banned' : 'You were removed');
      }
      if (['welcome', 'match', 'ball'].includes(message.type)) window.dispatchEvent(new CustomEvent('net', { detail: message }));
      showCount();
    };
    // Lost internet or a sleeping server: clear the campus and try again
    socket.onclose = event => {
      [...others.keys()].forEach(remove);
      // 4003: this account signed in somewhere else, so reconnecting would only push that one off
      const replaced = event.code === 4003;
      status.textContent = banned ? 'Banned' : replaced ? 'Signed in on another device' : 'Offline, trying again';
      if (!banned && !replaced) setTimeout(connect, 3000);
    };
  }

  // Typing must not move the player
  input.addEventListener('keydown', e => {
    e.stopPropagation();
    if (e.key !== 'Enter') return;
    const text = input.value.trim();
    // Commands start with a slash and are never shown to anyone else
    if (text.startsWith('/')) runCommand(text, { scene, send, say });
    else if (text) send({ type: 'chat', text });
    input.value = '';
    input.blur();
  });
  window.addEventListener('keydown', e => {
    if (e.key !== 'Enter' || document.activeElement === input) return;
    document.exitPointerLock?.();
    input.focus();
  });

  window.addEventListener('netsend', e => socket && send(e.detail));
  connect();

  return {
    update(dt, player, current, basketball) {
      move = current || 'Idle';
      sport = basketball || null;
      // Your position goes out ten times a second, twenty with a ball, and only when it changes
      wait += dt;
      const now = JSON.stringify(state());
      if (wait >= (sport ? 0.05 : 0.1) && now !== sent && send({ type: 'move', ...state() })) {
        sent = now;
        wait = 0;
      }
      for (const other of others.values()) {
        const { body, mixer, moves, target } = other;
        const goal = new THREE.Vector3(target.x, target.y, target.z);
        const walking = body.position.distanceTo(goal) > 0.1;
        body.position.lerp(goal, Math.min(1, dt * 10));
        body.rotation.y = target.r;
        const name = moves[target.a] ? target.a : walking ? 'Walk' : 'Idle';
        if (name !== other.playing && moves[name]) {
          moves[other.playing]?.fadeOut(0.2);
          moves[name].reset().fadeIn(other.playing ? 0.2 : 0).play();
          other.playing = name;
        }
        other.poser.restore();
        mixer.update(dt);
        showPose(THREE, other, dt);
      }
    }
  };
}
