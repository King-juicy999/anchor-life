// The cash machine screen. The server holds every account and checks every rule.
import { savedToken, signIn, signOut } from './account.js';

const CSS = `
#atm { position: fixed; inset: 0; z-index: 1200; display: flex; align-items: center; justify-content: center; background: rgba(0,0,0,0.6); font: 16px Arial, sans-serif; color: #fff; outline: 0; }
#atm[hidden] { display: none; }
#atm section { width: min(380px, 92vw); max-height: 92vh; overflow: auto; background: var(--bank); border: 8px solid #d9dee5; border-radius: 14px; padding: 18px; text-align: center; }
#atm h2 { margin: 0 0 10px; font-size: 18px; }
#atm p { white-space: pre-line; }
#atm input { width: 100%; box-sizing: border-box; padding: 10px; font-size: 22px; text-align: center; border: 0; border-radius: 6px; }
#atm div { display: grid; grid-template-columns: 1fr 1fr; gap: 8px; margin-top: 12px; }
#atm button { padding: 12px; border: 0; border-radius: 6px; background: #fff; color: var(--bank); font-weight: bold; cursor: pointer; }
`;

// Your account is with Zenith, so the FCMB machine charges for a withdrawal
const BANKS = {
  zenith: { title: 'ZENITH BANK', colour: '#8f1d25', fee: 0 },
  fcmb: { title: 'FCMB', colour: '#4b2a83', fee: 100 }
};

const naira = amount => '₦' + amount.toLocaleString('en-NG');

// One question to the bank, one answer
function ask(action, more) {
  return new Promise(resolve => {
    const done = reply => {
      clearTimeout(timer);
      window.removeEventListener('bank', listen);
      resolve(reply);
    };
    const listen = ({ detail }) => done(detail);
    const timer = setTimeout(() => done({ ok: false, offline: true, text: 'Network unavailable. Please try again later' }), 8000);
    window.addEventListener('bank', listen);
    window.dispatchEvent(new CustomEvent('netsend', { detail: { type: 'bank', action, ...more } }));
  });
}

export function createAtm() {
  document.head.insertAdjacentHTML('beforeend', `<style>${CSS}</style>`);
  document.body.insertAdjacentHTML('beforeend', '<div id="atm" tabindex="-1" hidden><section><h2>ZENITH BANK</h2><p></p><input><div></div></section></div>');
  const root = document.getElementById('atm');
  const [title, message, input, keys] = root.firstElementChild.children;
  let bank = 'zenith';
  let pin = '';
  let enter = null;

  // Typing here must not move the player
  root.addEventListener('keydown', e => {
    e.stopPropagation();
    if (e.key === 'Escape') close();
    if (e.key === 'Enter' && e.target === input) enter?.();
  });

  function close() {
    root.hidden = true;
    pin = '';
  }

  function show(text, buttons = []) {
    message.textContent = text;
    input.hidden = true;
    enter = null;
    keys.replaceChildren(...buttons.map(([label, action]) =>
      Object.assign(document.createElement('button'), { type: 'button', textContent: label, onclick: action })));
    root.focus();
  }

  // A screen that asks for digits
  function type(text, length, hidden, next) {
    const submit = () => input.value && next(input.value);
    show(text, [['Proceed', submit], ['Cancel', eject]]);
    Object.assign(input, { hidden: false, value: '', type: hidden ? 'password' : 'text', maxLength: length, inputMode: 'numeric' });
    input.oninput = () => { input.value = input.value.replace(/\D/g, ''); };
    enter = submit;
    input.focus();
  }

  // Sends a request with the PIN, and shows what went wrong if the bank says no
  async function send(action, more, next) {
    show('Please wait...');
    const reply = await ask(action, { pin, ...more });
    if (root.hidden) return;
    if (reply.ok) return next(reply);
    show(reply.text, reply.blocked || reply.offline ? [['Close', close]] : [['Back', menu], ['Take card', eject]]);
  }

  const eject = () => show('Please take your card', [['Take card', close]]);
  const another = text => show(`${text}\n\nDo you want another transaction?`, [['Yes', menu], ['No', eject]]);

  async function insert() {
    show('Reading your card...');
    const reply = await ask('card');
    if (root.hidden) return;
    if (reply.signin) {
      const signedIn = await signIn();
      if (root.hidden) return;
      return signedIn ? insert() : close();
    }
    if (!reply.ok) return show(reply.text, [['Close', close]]);
    if (reply.new) return choosePin('Welcome. Create a 4 digit PIN for this game.\nDo not use your real bank PIN.', 'setpin');
    enterPin('Enter your PIN');
  }

  function enterPin(text) {
    type(text, 4, true, async value => {
      pin = value;
      show('Please wait...');
      const reply = await ask('login', { pin });
      if (root.hidden) return;
      if (reply.ok) return menu();
      if (reply.blocked || reply.offline) return show(reply.text, [['Close', close]]);
      enterPin(`${reply.text}. Enter your PIN`);
    });
  }

  // A new PIN is typed twice, both for a first card and for a change
  function choosePin(text, action) {
    type(text, 4, true, first => type('Enter the new PIN again', 4, true, second => {
      if (first !== second || first.length !== 4) return choosePin('The PINs must match and have 4 digits', action);
      if (action === 'setpin') {
        pin = first;
        return send(action, {}, menu);
      }
      send(action, { new: first }, () => {
        pin = first;
        another('Your PIN has been changed');
      });
    }));
  }

  function menu() {
    show('Select a transaction', [
      ['Withdrawal', accountType], ['Balance enquiry', balance], ['Transfer', transfer],
      ['Change PIN', () => choosePin('Enter your new PIN', 'changepin')], ['Cancel', eject]
    ]);
  }

  function accountType() {
    show('Select account type', [['Savings', amounts], ['Current', () => another('You do not have a current account')]]);
  }

  function amounts() {
    show('Select amount', [
      ...[1000, 2000, 5000, 10000, 20000].map(value => [naira(value), () => receipt(value)]),
      ['Other', () => type('Enter amount in multiples of ₦500', 6, false, value => receipt(Number(value)))]
    ]);
  }

  function receipt(amount) {
    const charge = BANKS[bank].fee ? `This machine charges ${naira(BANKS[bank].fee)}.\n` : '';
    show(`${charge}Do you want a receipt?`, [['Yes', () => withdraw(amount, true)], ['No', () => withdraw(amount, false)]]);
  }

  // As at a real machine, the card comes out before the cash
  function withdraw(amount, print) {
    send('withdraw', { amount, bank }, reply => show('Please take your card', [['Take card', () => {
      const slip = print ? `\n\n${BANKS[bank].title}\n${new Date().toLocaleString('en-NG')}\nAccount ******${reply.number.slice(-4)}\nWithdrawal ${naira(amount)}\nCharge ${naira(BANKS[bank].fee)}\nBalance ${naira(reply.balance)}` : '';
      show(`Please take your cash: ${naira(amount)}${slip}`, [['Take cash', close]]);
    }]]));
  }

  function balance() {
    send('balance', {}, reply => another(`${reply.name}\nAccount ${reply.number}\nBalance ${naira(reply.balance)}\nCash in pocket ${naira(reply.cash)}`));
  }

  function transfer() {
    type('Enter the 10 digit account number', 10, false, to =>
      send('lookup', { to }, found => type(`Transfer to ${found.receiver}\nEnter amount`, 9, false, value => {
        const amount = Number(value);
        show(`Send ${naira(amount)} to ${found.receiver}?`, [['Confirm', () =>
          send('transfer', { to, amount }, reply => another(`Transaction successful\nBalance ${naira(reply.balance)}`))], ['Cancel', eject]]);
      })));
  }

  return {
    open(id) {
      bank = id;
      title.textContent = BANKS[id].title;
      root.style.setProperty('--bank', BANKS[id].colour);
      document.exitPointerLock?.();
      root.hidden = false;
      pin = '';
      const choices = [['Insert card', insert], ['Cancel', close]];
      if (savedToken()) choices.push(['Sign out', () => { signOut(); close(); }]);
      show('Please insert your card', choices);
    }
  };
}
