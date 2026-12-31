// Sign in for the bank. The server gives a token, and the game connection sends it back.
import { GAME_CONFIG } from './config.js';

const CSS = `
#account { position: fixed; inset: 0; z-index: 1300; display: flex; align-items: center; justify-content: center; background: rgba(0,0,0,0.6); font: 16px Arial, sans-serif; }
#account section { width: min(340px, 92vw); max-height: 92vh; overflow: auto; box-sizing: border-box; padding: 20px; border-radius: 14px; background: #fff; color: #1d2430; text-align: center; }
#account h2 { margin: 0 0 12px; font-size: 18px; }
#account p { margin: 8px 0 0; color: #b3261e; white-space: pre-line; }
#account input, #account button { width: 100%; box-sizing: border-box; margin-top: 8px; padding: 11px; border-radius: 6px; font: inherit; }
#account input { border: 1px solid #c5ccd6; }
#account button { border: 0; background: #8f1d25; color: #fff; font-weight: bold; cursor: pointer; }
#account button + button { background: #e8ebf0; color: #1d2430; }
`;

const API = new URL(GAME_CONFIG.multiplayerUrl.replace(/^ws/, 'http')).origin + '/api/auth/';

export function savedToken() {
  try { return localStorage.getItem('token'); } catch { return null; }
}

function keep(token) {
  try {
    if (token) localStorage.setItem('token', token);
    else localStorage.removeItem('token');
  } catch { /* storage is blocked */ }
  window.dispatchEvent(new CustomEvent('netsend', { detail: { type: 'auth', token: token || '' } }));
}

export function signOut() {
  const token = savedToken();
  keep(null);
  if (!token) return;
  // The token is already gone from this browser, so a failed request can be ignored
  fetch(`${API}logout/`, { method: 'POST', headers: { Authorization: `Token ${token}` } }).catch(() => {});
}

export function signIn() {
  if (!document.getElementById('account-style')) {
    document.head.insertAdjacentHTML('beforeend', `<style id="account-style">${CSS}</style>`);
  }
  document.body.insertAdjacentHTML('beforeend', `<div id="account"><section>
    <h2>Sign in to your account</h2>
    <input name="username" placeholder="Username" autocomplete="username" maxlength="150">
    <input name="password" placeholder="Password" type="password" autocomplete="current-password">
    <p></p>
    <button type="button">Sign in</button>
    <button type="button">Create account</button>
    <button type="button">Cancel</button>
  </section></div>`);
  const root = document.getElementById('account');
  const [username, password] = root.querySelectorAll('input');
  const [login, register, cancel] = root.querySelectorAll('button');
  const message = root.querySelector('p');

  return new Promise(resolve => {
    const finish = done => {
      root.remove();
      resolve(done);
    };

    async function submit(path) {
      message.textContent = 'Please wait, this can take a minute';
      login.disabled = register.disabled = true;
      try {
        const response = await fetch(`${API}${path}/`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ username: username.value.trim(), password: password.value })
        });
        const body = await response.json();
        if (!root.isConnected) return;
        if (response.ok) {
          keep(body.token);
          return finish(true);
        }
        message.textContent = Object.values(body).flat().join('\n');
      } catch {
        message.textContent = 'Network unavailable. Please try again later';
      }
      login.disabled = register.disabled = false;
    }

    login.onclick = () => submit('login');
    register.onclick = () => submit('register');
    cancel.onclick = () => finish(false);
    // Typing here must not move the player
    root.addEventListener('keydown', e => {
      e.stopPropagation();
      if (e.key === 'Escape') finish(false);
      if (e.key === 'Enter' && e.target.tagName === 'INPUT' && !login.disabled) submit('login');
    });
    username.focus();
  });
}
