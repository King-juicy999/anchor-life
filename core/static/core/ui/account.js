import { GAME_CONFIG } from './config.js';

const CSS = `
#auth { position: fixed; inset: 0; z-index: 1200; display: flex; align-items: center; justify-content: center; background: rgba(0,0,0,0.6); font: 16px Arial, sans-serif; color: #fff; outline: 0; }
#auth[hidden] { display: none; }
#auth section { width: min(360px, 92vw); max-height: 92vh; overflow: auto; background: #1e293b; border: 2px solid #334155; border-radius: 12px; padding: 20px; text-align: center; }
#auth h2 { margin: 0 0 8px; font-size: 20px; font-weight: 600; }
#auth p { white-space: pre-line; margin: 8px 0; font-size: 14px; color: #94a3b8; }
#auth input { width: 100%; box-sizing: border-box; padding: 12px; font-size: 16px; border: 1px solid #334155; border-radius: 8px; background: #0f172a; color: #fff; margin: 6px 0; outline: 0; }
#auth input:focus { border-color: #3b82f6; }
#auth .error { color: #f87171; font-size: 13px; margin: 6px 0 10px; min-height: 18px; text-align: left; }
#auth .buttons { display: grid; grid-template-columns: 1fr 1fr; gap: 8px; margin-top: 14px; }
#auth .buttons.single { grid-template-columns: 1fr; }
#auth button { padding: 12px; border: 0; border-radius: 8px; background: #3b82f6; color: #fff; font-weight: 600; font-size: 15px; cursor: pointer; }
#auth button.secondary { background: #334155; color: #e2e8f0; }
#auth button:hover:not(:disabled) { filter: brightness(1.1); }
#auth button:disabled { opacity: 0.5; cursor: not-allowed; }
#auth .link { color: #60a5fa; cursor: pointer; font-size: 14px; margin-top: 12px; display: block; }
#auth .link:hover { text-decoration: underline; }
`;

function apiBase() {
  const ws = GAME_CONFIG.multiplayerUrl;
  return ws.replace('ws://', 'http://').replace('wss://', 'https://').replace(/\/ws\/world\/?$/, '');
}

function saveToken(token) {
  try { localStorage.setItem('token', token); } catch (e) {}
}

function clearToken() {
  try { localStorage.removeItem('token'); } catch (e) {}
}

export function savedToken() {
  try { return localStorage.getItem('token'); } catch (e) { return null; }
}

async function request(path, body, token) {
  const headers = { 'Content-Type': 'application/json' };
  if (token) headers.Authorization = `Token ${token}`;
  const res = await fetch(`${apiBase()}${path}`, { method: 'POST', headers, body: JSON.stringify(body) });
  const data = await res.json().catch(() => ({}));
  return { ok: res.ok, status: res.status, data };
}

function showError(el, text) {
  if (!text) { el.textContent = ''; return; }
  if (typeof text === 'object') {
    if (text.detail) text = text.detail;
    else if (text.error) text = text.error;
    else if (Array.isArray(text)) text = text.join(', ');
    else text = JSON.stringify(text);
  }
  el.textContent = text;
}

export function signIn() {
  return new Promise(resolve => {
    if (!document.getElementById('auth')) {
      const style = document.createElement('style');
      style.textContent = CSS;
      document.head.appendChild(style);

      const div = document.createElement('div');
      div.id = 'auth';
      div.tabIndex = -1;
      div.hidden = true;
      div.innerHTML = `
        <section>
          <h2>Sign In</h2>
          <p>Enter your username and password</p>
          <input id="authUser" autocomplete="username" placeholder="Username">
          <input id="authPass" type="password" autocomplete="current-password" placeholder="Password">
          <div class="error" id="authErr"></div>
          <div class="buttons">
            <button id="authSubmit" type="button">Sign In</button>
            <button id="authSwitch" type="button" class="secondary">Create Account</button>
          </div>
          <span class="link" id="authClose">Cancel</span>
        </section>
      `;
      document.body.appendChild(div);
    }
    const root = document.getElementById('auth');
    const section = root.firstElementChild;
    const [title, hint, userInput, passInput, errEl, buttons, closeLink] = section.children;
    const [submitBtn, switchBtn] = buttons.children;
    let mode = 'login';

    function close() {
      root.hidden = true;
      userInput.value = '';
      passInput.value = '';
      showError(errEl, '');
      resolve(false);
    }

    function stopKeys(e) {
      e.stopPropagation();
      if (e.key === 'Escape') close();
    }

    root.addEventListener('keydown', stopKeys);

    function setMode(m) {
      mode = m;
      if (m === 'login') {
        title.textContent = 'Sign In';
        hint.textContent = 'Enter your username and password';
        submitBtn.textContent = 'Sign In';
        switchBtn.textContent = 'Create Account';
        passInput.placeholder = 'Password';
        passInput.type = 'password';
      } else {
        title.textContent = 'Create Account';
        hint.textContent = 'Choose a username and password';
        submitBtn.textContent = 'Create Account';
        switchBtn.textContent = 'Sign In';
        passInput.placeholder = 'Password (min 8 chars)';
        passInput.type = 'password';
      }
      showError(errEl, '');
      userInput.value = '';
      passInput.value = '';
      userInput.focus();
    }

    async function submit() {
      const username = userInput.value.trim();
      const password = passInput.value;
      if (!username || !password) {
        showError(errEl, 'Please fill in both fields');
        return;
      }
      if (mode === 'register' && password.length < 8) {
        showError(errEl, 'Password must be at least 8 characters');
        return;
      }
      submitBtn.disabled = true;
      switchBtn.disabled = true;
      showError(errEl, 'Please wait...');
      const path = mode === 'login' ? '/api/auth/login/' : '/api/auth/register/';
      const { ok, data } = await request(path, { username, password });
      submitBtn.disabled = false;
      switchBtn.disabled = false;
      if (root.hidden) return;
      if (ok && data.token) {
        saveToken(data.token);
        window.dispatchEvent(new CustomEvent('netsend', { detail: { type: 'auth', token: data.token } }));
        close();
        resolve(true);
      } else {
        showError(errEl, data);
      }
    }

    submitBtn.onclick = submit;
    switchBtn.onclick = () => setMode(mode === 'login' ? 'register' : 'login');
    closeLink.onclick = close;
    userInput.onkeydown = e => { if (e.key === 'Enter') submit(); };
    passInput.onkeydown = e => { if (e.key === 'Enter') submit(); };

    document.exitPointerLock?.();
    root.hidden = false;
    setMode('login');
    userInput.focus();
  });
}

export async function signOut() {
  const token = savedToken();
  if (token) {
    try { await fetch(`${apiBase()}/api/auth/logout/`, { method: 'POST', headers: { 'Authorization': `Token ${token}` } }); } catch (e) {}
    clearToken();
  }
  window.dispatchEvent(new CustomEvent('netsend', { detail: { type: 'auth', token: null } }));
}