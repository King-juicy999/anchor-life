// Sign in for the bank. The server gives a token, and the game connection sends it back.
import { GAME_CONFIG } from './config.js';
import { slingshot, checkReducedMotion } from './slingshot.js';

const API = new URL(GAME_CONFIG.multiplayerUrl.replace(/^ws/, 'http')).origin + '/api/auth/';

const COMMON_PASSWORDS = new Set([
  'password', 'qwerty', 'admin', 'welcome', 'iloveyou', 'letmein', 'anchor', 'student', 'anchorlife'
]);

function normalizeForCommonCheck(pw) {
  return pw.toLowerCase()
    .replace(/@/g, 'a')
    .replace(/0/g, 'o')
    .replace(/\$/g, 's')
    .replace(/[^a-z]/g, '');
}

function checkPasswordStrength(password, username) {
  const rules = {
    length: password.length >= 8,
    capital: /[A-Z]/.test(password),
    number: /[0-9]/.test(password),
    special: /[^A-Za-z0-9]/.test(password)
  };

  const normalized = normalizeForCommonCheck(password);
  const firstName = username?.split(' ')[0]?.toLowerCase() || '';
  const lastName = username?.split(' ').slice(1).join(' ').toLowerCase() || '';
  const isCommon = !normalized || COMMON_PASSWORDS.has(normalized) ||
    (firstName && normalized === firstName) ||
    (lastName && normalized === lastName);

  const metCount = Object.values(rules).filter(Boolean).length;
  let strength = 'weak';
  if (!isCommon && metCount === 4) {
    strength = password.length >= 12 ? 'strong' : 'good';
  }

  return { rules, isCommon, strength, metCount };
}

export function savedToken() {
  try { return localStorage.getItem('token'); } catch { return null; }
}

function keep(token) {
  try {
    if (token) localStorage.setItem('token', token);
    else localStorage.removeItem('token');
  } catch { }
  window.dispatchEvent(new CustomEvent('netsend', { detail: { type: 'auth', token: token || '' } }));
}

export function signOut() {
  const token = savedToken();
  keep(null);
  if (!token) return;
  fetch(`${API}logout/`, { method: 'POST', headers: { Authorization: `Token ${token}` } }).catch(() => {});
}

function formatNameFromEmail(email) {
  const local = email.split('@')[0];
  return local.split('.').map(part => part.charAt(0).toUpperCase() + part.slice(1)).join(' ');
}

function validateEmail(email) {
  return /^[a-z'-]+\.[a-z'-]+@student\.aul\.edu\.ng$/.test(email);
}

function loadStyles() {
  if (!document.getElementById('account-style')) {
    const link = document.createElement('link');
    link.id = 'account-style';
    link.rel = 'stylesheet';
    link.href = '/static/core/ui/account.css';
    document.head.appendChild(link);
  }
}

export function signIn({ required = false } = {}) {
  loadStyles();

  let countdownTimer = null;
  let currentEmail = '';
  let currentPassword = '';

  document.body.insertAdjacentHTML('beforeend', `
    <div id="account"${required ? ' class="required"' : ''}>
      <div class="overlay">
        <div class="left">
          <div class="brand">Anchor Life</div>
          <div class="student-card">
            <div class="student-label">Student</div>
            <div class="student-name" id="student-name">Your name</div>
            <div class="student-school">Anchor University Lagos</div>
          </div>
        </div>
        <div class="right">
          <div id="view-signin" class="view active">
            <h2>Sign in</h2>
            <p class="message" aria-live="polite"></p>
            <div class="field">
              <label for="signin-username">School email</label>
              <input type="email" id="signin-username" name="username" autocomplete="email" maxlength="150" placeholder="ada.example@student.aul.edu.ng">
            </div>
            <div class="field">
              <label for="signin-password">Password</label>
              <div class="password-wrapper">
                <input type="password" id="signin-password" name="password" autocomplete="current-password" placeholder="Password">
                <button type="button" class="password-toggle" aria-label="Show password">Show</button>
              </div>
            </div>
            <button type="button" class="btn-primary">Sign in</button>
            <button type="button" class="btn-secondary" data-view="create">Create account</button>
            <button type="button" class="btn-cancel">Cancel</button>
          </div>

          <div id="view-create" class="view">
            <h2>Create account</h2>
            <p class="message" aria-live="polite"></p>
            <div class="field">
              <label for="create-name">Full name</label>
              <input type="text" id="create-name" name="name" autocomplete="name" maxlength="150" placeholder="Your full name">
            </div>
            <div class="field">
              <label for="create-email">School email</label>
              <input type="email" id="create-email" name="email" autocomplete="email" maxlength="254" placeholder="you@student.aul.edu.ng">
            </div>
            <div class="field">
              <label for="create-password">Password</label>
              <div class="password-wrapper">
                <input type="password" id="create-password" name="password" autocomplete="new-password" minlength="8" placeholder="At least 8 characters">
                <button type="button" class="password-toggle" aria-label="Show password">Show</button>
              </div>
              <div class="pw-rules" style="display:none;"></div>
              <div class="pw-strength" style="display:none;"></div>
            </div>
            <div class="field">
              <label for="create-password-repeat">Repeat password</label>
              <div class="password-wrapper">
                <input type="password" id="create-password-repeat" name="password_repeat" autocomplete="new-password" minlength="8" placeholder="Repeat password">
                <button type="button" class="password-toggle" aria-label="Show password">Show</button>
              </div>
            </div>
            <button type="button" class="btn-primary" data-action="send-code">Send my code</button>
            <button type="button" class="btn-secondary" data-view="signin">I already have an account</button>
            <button type="button" class="btn-cancel">Cancel</button>
          </div>

          <div id="view-code" class="view">
            <h2>Check your school email</h2>
            <p class="message" aria-live="polite"></p>
            <div class="field">
              <label for="code-input">Enter the 6-digit code</label>
              <input type="text" id="code-input" name="code" inputmode="numeric" autocomplete="one-time-code" maxlength="6" style="letter-spacing: 0.5em; text-align: center;" placeholder="000000">
            </div>
            <button type="button" class="btn-primary" data-action="verify">Create account</button>
            <button type="button" class="btn-secondary" id="resend-btn" disabled>Send again (60s)</button>
            <button type="button" class="btn-secondary" data-view="create">Change email</button>
            <button type="button" class="btn-cancel">Cancel</button>
          </div>
        </div>
      </div>
    </div>
  `);

  const root = document.getElementById('account');
  const views = {
    signin: root.querySelector('#view-signin'),
    create: root.querySelector('#view-create'),
    code: root.querySelector('#view-code'),
  };

  const signinUsername = root.querySelector('#signin-username');
  const signinPassword = root.querySelector('#signin-password');
  const createName = root.querySelector('#create-name');
  const createEmail = root.querySelector('#create-email');
  const createPassword = root.querySelector('#create-password');
  const createPasswordRepeat = root.querySelector('#create-password-repeat');
  const codeInput = root.querySelector('#code-input');
  const resendBtn = root.querySelector('#resend-btn');
  const studentName = root.querySelector('#student-name');
  const passwordToggles = root.querySelectorAll('.password-toggle');
  const pwRules = root.querySelector('.pw-rules');
  const pwStrength = root.querySelector('.pw-strength');
  const pwWrapper = root.querySelector('#view-create .password-wrapper');

  function showView(name) {
    Object.values(views).forEach(v => v.classList.remove('active'));
    views[name].classList.add('active');
    clearAllMessages();
    if (name === 'signin') signinUsername.focus();
    else if (name === 'create') createEmail.focus();
    else if (name === 'code') codeInput.focus();
  }

  function getMessageEl(view) {
    return views[view].querySelector('.message');
  }

  function setMessage(view, text, isSuccess = false) {
    const el = getMessageEl(view);
    el.textContent = text;
    el.classList.toggle('success', isSuccess);
  }

  function clearMessage(view) {
    const el = getMessageEl(view);
    el.textContent = '';
    el.classList.remove('success');
  }

  function clearAllMessages() {
    Object.keys(views).forEach(clearMessage);
  }

  function updateStudentNameFromEmail(email) {
    const cleaned = email.trim().toLowerCase();
    if (validateEmail(cleaned)) {
      studentName.textContent = formatNameFromEmail(cleaned);
    } else {
      studentName.textContent = 'Your name';
    }
  }

  function updatePasswordUI() {
    pwRules.style.display = 'block';
    pwStrength.style.display = 'block';
    const result = checkPasswordStrength(createPassword.value, createName.value);
    pwRules.innerHTML = `
      <div class="pw-rule ${result.rules.length ? 'met' : ''}"><span class="tick">${result.rules.length ? '✓' : '○'}</span> At least 8 characters</div>
      <div class="pw-rule ${result.rules.capital ? 'met' : ''}"><span class="tick">${result.rules.capital ? '✓' : '○'}</span> A capital letter</div>
      <div class="pw-rule ${result.rules.number ? 'met' : ''}"><span class="tick">${result.rules.number ? '✓' : '○'}</span> A number</div>
      <div class="pw-rule ${result.rules.special ? 'met' : ''}"><span class="tick">${result.rules.special ? '✓' : '○'}</span> A special character</div>
    `;
    pwStrength.textContent = result.strength.charAt(0).toUpperCase() + result.strength.slice(1);
    pwStrength.className = `pw-strength ${result.strength}`;
    pwWrapper.style.borderColor = result.strength === 'weak' ? '#b3261e' : result.strength === 'good' ? '#e67e22' : '#2e7d32';
  }

  function startCountdown() {
    let seconds = 60;
    resendBtn.disabled = true;
    resendBtn.textContent = `Send again (${seconds}s)`;
    countdownTimer = setInterval(() => {
      seconds--;
      if (seconds <= 0) {
        clearInterval(countdownTimer);
        countdownTimer = null;
        resendBtn.disabled = false;
        resendBtn.textContent = 'Send again';
      } else {
        resendBtn.textContent = `Send again (${seconds}s)`;
      }
    }, 1000);
  }

  function stopCountdown() {
    if (countdownTimer) {
      clearInterval(countdownTimer);
      countdownTimer = null;
    }
    resendBtn.disabled = false;
    resendBtn.textContent = 'Send again';
  }

  async function submitSignIn() {
    const email = signinUsername.value.trim().toLowerCase();
    const password = signinPassword.value;
    if (!validateEmail(email)) {
      setMessage('signin', 'Use your school email');
      signinUsername.focus();
      return;
    }
    if (!password) {
      setMessage('signin', 'Please enter your password');
      signinPassword.focus();
      return;
    }
    setMessage('signin', 'Please wait, this can take a minute');
    try {
      const response = await fetch(`${API}login/`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ username: email, password })
      });
      const body = await response.json();
      if (!root.isConnected) return;
      if (response.ok && body.token) {
        keep(body.token);
        finish(true);
      } else if (response.status === 401) {
        const reduced = checkReducedMotion();
        slingshot({
          root,
          passwordEl: signinPassword,
          submitBtn: root.querySelector('#view-signin .btn-primary'),
          messageEl: getMessageEl('signin'),
          reducedMotion: reduced,
          onComplete: () => {
            signinPassword.value = '';
            signinPassword.focus();
            setMessage('signin', 'Incorrect password');
          }
        });
      } else {
        setMessage('signin', Object.values(body).flat().join('\n'));
      }
    } catch {
      setMessage('signin', 'Network unavailable. Please try again later');
    }
  }

  async function submitCreate() {
    const name = createName.value.trim();
    const email = createEmail.value.trim().toLowerCase();
    const password = createPassword.value;
    const repeat = createPasswordRepeat.value;

    if (!name) {
      setMessage('create', 'Please enter your full name');
      createName.focus();
      return;
    }
    if (!validateEmail(email)) {
      setMessage('create', 'Use your school email');
      createEmail.focus();
      return;
    }
    const result = checkPasswordStrength(password, name);
    if (result.strength === 'weak' || result.isCommon) {
      const reduced = checkReducedMotion();
      let msg = 'Incorrect password. It is too weak.';
      if (result.isCommon && result.metCount === 4) {
        msg = 'Incorrect password. It is too common.';
      }
      slingshot({
        root,
        passwordEl: createPassword,
        submitBtn: root.querySelector('#view-create .btn-primary'),
        messageEl: getMessageEl('create'),
        reducedMotion: reduced,
        onComplete: () => {
          createPassword.value = '';
          createPasswordRepeat.value = '';
          createPassword.focus();
          setMessage('create', msg);
        }
      });
      return;
    }
    if (password !== repeat) {
      setMessage('create', 'Passwords do not match');
      createPasswordRepeat.focus();
      return;
    }

    currentEmail = email;
    currentPassword = password;

    setMessage('create', 'Please wait, this can take a minute');
    try {
      const response = await fetch(`${API}register/`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ username: email, password })
      });
      const body = await response.json();
      if (!root.isConnected) return;
      if (response.ok) {
        if (body.token) {
          keep(body.token);
          finish(true);
        } else {
          codeInput.value = '';
          showView('code');
          startCountdown();
        }
      } else {
        setMessage('create', Object.values(body).flat().join('\n'));
      }
    } catch {
      setMessage('create', 'Network unavailable. Please try again later');
    }
  }

  async function submitCode() {
    const code = codeInput.value.trim();
    if (!code || code.length !== 6) {
      setMessage('code', 'Please enter the 6-digit code');
      codeInput.focus();
      return;
    }
    setMessage('code', 'Please wait, this can take a minute');
    try {
      const response = await fetch(`${API}verify/`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ username: currentEmail, code })
      });
      const body = await response.json();
      if (!root.isConnected) return;
      if (response.ok && body.token) {
        keep(body.token);
        finish(true);
      } else {
        setMessage('code', Object.values(body).flat().join('\n'));
      }
    } catch {
      setMessage('code', 'Network unavailable. Please try again later');
    }
  }

  async function resendCode() {
    if (!currentEmail || !currentPassword) return;
    setMessage('code', 'Sending code again...');
    try {
      const response = await fetch(`${API}register/`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ username: currentEmail, password: currentPassword })
      });
      const body = await response.json();
      if (!root.isConnected) return;
      if (response.ok) {
        if (body.token) {
          keep(body.token);
          finish(true);
        } else {
          setMessage('code', 'Code sent again', true);
          startCountdown();
        }
      } else {
        setMessage('code', Object.values(body).flat().join('\n'));
      }
    } catch {
      setMessage('code', 'Network unavailable. Please try again later');
    }
  }

  function finish(done) {
    stopCountdown();
    root.remove();
    resolve(done);
  }

  let resolve;
  const promise = new Promise(r => { resolve = r; });

  signinUsername.addEventListener('input', () => {
    updateStudentNameFromEmail(signinUsername.value);
    clearMessage('signin');
  });

  createEmail.addEventListener('input', () => {
    updateStudentNameFromEmail(createEmail.value);
    clearMessage('create');
  });

  createName.addEventListener('input', () => {
    clearMessage('create');
    updatePasswordUI();
  });

  createPassword.addEventListener('input', () => {
    clearMessage('create');
    updatePasswordUI();
  });

  createPasswordRepeat.addEventListener('input', () => clearMessage('create'));
  codeInput.addEventListener('input', () => clearMessage('code'));

  passwordToggles.forEach(btn => {
    btn.addEventListener('click', () => {
      const input = btn.previousElementSibling;
      const type = input.type === 'password' ? 'text' : 'password';
      input.type = type;
      btn.textContent = type === 'password' ? 'Show' : 'Hide';
      btn.setAttribute('aria-label', type === 'password' ? 'Show password' : 'Hide password');
    });
  });

  root.addEventListener('click', e => {
    const viewBtn = e.target.closest('[data-view]');
    if (viewBtn) {
      showView(viewBtn.dataset.view);
      return;
    }
    const actionBtn = e.target.closest('[data-action]');
    if (actionBtn) {
      if (actionBtn.dataset.action === 'send-code') submitCreate();
      else if (actionBtn.dataset.action === 'verify') submitCode();
      return;
    }
    if (e.target.matches('.btn-primary:not([data-action])')) {
      const activeView = root.querySelector('.view.active');
      if (activeView === views.signin) submitSignIn();
      else if (activeView === views.create) submitCreate();
      else if (activeView === views.code) submitCode();
      return;
    }
    if (e.target.matches('#resend-btn:not(:disabled)')) {
      resendCode();
      return;
    }
    if (e.target.matches('.btn-cancel')) {
      finish(false);
    }
  });

  root.addEventListener('keydown', e => {
    e.stopPropagation();
    if (!required && e.key === 'Escape') {
      finish(false);
      return;
    }
    if (e.key === 'Enter' && e.target.tagName === 'INPUT') {
      const activeView = root.querySelector('.view.active');
      if (activeView === views.signin) submitSignIn();
      else if (activeView === views.create) submitCreate();
      else if (activeView === views.code) submitCode();
    }
  });

  signinUsername.focus();

  return promise;
}