// Basketball modes: the court menu, team matches, and keeping everyone's ball and score the same.
const send = detail => window.dispatchEvent(new CustomEvent('netsend', { detail }));
const STEAL_REACH = 1.8;

export function createBasketball(sports, player, notify, easy) {
  let me = null;
  let match = null;
  let ball = null;      // where the match ball is, when someone else controls it
  let solo = null;      // seconds left in a solo run
  let wait = 0;
  let cooldown = 0;
  let shown = '';

  // Rules only count once a game has started
  sports.practice = true;

  const style = document.createElement('style');
  style.textContent = `
    #court-menu, #court-board { position: fixed; left: 50%; z-index: 600; display: none; color: #fff; background: rgba(13,27,42,0.94); }
    #court-menu { top: 50%; translate: -50% -50%; width: min(300px, 90vw); padding: 18px; border-radius: 16px; gap: 8px; flex-direction: column; text-align: center; animation: court-pop .28s cubic-bezier(.2,1.4,.4,1); }
    #court-board { top: 56px; translate: -50% 0; gap: 10px; align-items: center; padding: 6px 12px; border-radius: 99px; font-size: 13px; white-space: nowrap; }
    #court-menu button, #court-board button { padding: 9px 12px; border: 0; border-radius: 9px; background: #f8d24e; color: #1a2a4a; font-weight: 600; cursor: pointer; }
    @keyframes court-pop { from { opacity: 0; scale: .82; } }
    @media (prefers-reduced-motion: reduce) { #court-menu { animation: none; } }`;
  const panel = Object.assign(document.createElement('div'), { id: 'court-menu' });
  const board = Object.assign(document.createElement('div'), { id: 'court-board' });
  document.body.append(style, panel, board);
  let open = false;     // the mode picker pops up on arriving at the court, or with M
  let arrived = false;
  let drawn = '';

  const mine = () => match?.teams.findIndex(team => team.includes(me)) ?? -1;
  const playing = () => match?.live && mine() >= 0;

  // What the sports code asks about the shared ball
  const link = {
    get owns() { return match.owner === me; },
    get playing() { return playing(); },
    get ball() { return ball; },
    // Home shoots at the far hoop, Away at the near one
    get attack() { return 1 - mine(); },
    take: () => send({ type: 'take' }),
    scored: points => send({ type: 'score', points })
  };

  window.addEventListener('net', ({ detail }) => {
    if (detail.type === 'ball') { ball = detail; return; }
    if (detail.type === 'welcome') me = detail.you;
    const before = match;
    match = detail.match;
    if (match?.live) {
      solo = null;
      sports.practice = false;
      sports.join(link);
      if (match.owner === me && before?.owner !== me) sports.grab();
      if (!before?.live) notify('Match on! Home attacks the far hoop. Press V to steal');
    } else {
      sports.join(null);
      if (before?.live) sports.practice = true;
      if (before?.live) notify(`Full time: Home ${before.score[0]}, Away ${before.score[1]}`);
    }
  });

  window.addEventListener('keydown', e => {
    if (e.code === 'KeyM' && sports.here === 'basketball') open = !open;
    if (e.code !== 'KeyV' || !playing() || cooldown > 0 || !ball?.held || match.teams[mine()].includes(match.owner)) return;
    const [x, , z] = ball.p;
    if (Math.hypot(x - player.position.x, z - player.position.z) > STEAL_REACH) return;
    cooldown = 1.5;
    if (Math.random() < 0.4) send({ type: 'take' });
    else notify('Missed the steal');
  });

  const choose = e => {
    const { action, team, mode } = e.target.dataset;
    if (action === 'easy') easy.toggle();
    else if (action) open = false;
    if (action === 'join') send({ type: 'court', team: Number(team), mode });
    if (action === 'leave') send({ type: 'quit' });
    if (action === 'solo' || action === 'practice') {
      solo = action === 'solo' ? 120 : null;
      sports.practice = action === 'practice';
      sports.score.basketball = 0;
      sports.reset('basketball');
      notify(solo ? 'Solo: score as much as you can in 2 minutes' : 'Practice: no rules, shoot freely');
    }
  };
  panel.addEventListener('click', choose);
  board.addEventListener('click', choose);

  const button = (label, data) => `<button type="button" ${Object.entries(data).map(([k, v]) => `data-${k}="${v}"`).join(' ')} style="padding:6px 10px;border:0;border-radius:6px;background:#f8d24e;color:#1a2a4a;cursor:pointer">${label}</button>`;
  const clock = s => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;

  // The strip at the top: the score of a live match, the solo clock or the team you are waiting in
  function scoreboard() {
    if (match?.live) {
      return `<b>Home ${match.score[0]} : ${match.score[1]} Away</b><span>${clock(Math.max(0, match.left))}</span>` +
        (playing() ? `<span>You are ${['Home', 'Away'][mine()]}</span>${button('Leave', { action: 'leave' })}` : '');
    }
    if (sports.here !== 'basketball') return '';
    if (match && mine() >= 0) return `<b>Waiting for ${match.size}v${match.size}</b>${button('Leave', { action: 'leave' })}`;
    return solo ? `<b>Solo ${clock(solo)}</b>` : '';
  }

  function picker() {
    if (!open || match?.live || sports.here !== 'basketball' || (match && mine() >= 0)) return '';
    const choices = match
      ? `<b>${match.size}v${match.size} is filling up</b>` + ['Home', 'Away']
        .map((name, team) => button(`${name} ${match.teams[team].length}/${match.size}`, { action: 'join', team })).join('')
      : '<b>Pick your game</b>' + button('Solo, 2 minutes', { action: 'solo' }) + button('Practice', { action: 'practice' }) +
        ['1v1', '2v2', '5v5'].map(mode => button(mode, { action: 'join', team: 0, mode })).join('');
    const help = button(`Easy controls (keyboard only): ${easy.on ? 'on' : 'off'}`, { action: 'easy' });
    return `${help}${choices}<small>Arrows choose, Enter picks. M opens and closes this</small>${button('Just play', { action: 'close' })}`;
  }

  return {
    update(dt) {
      cooldown -= dt;
      if (match?.live) match.left -= dt;
      if (solo && (solo -= dt) <= 0) {
        solo = null;
        sports.practice = true;
        notify(`Time! You scored ${sports.score.basketball}`);
      }
      wait += dt;
      if (playing() && match.owner === me && wait >= 0.08) {
        wait = 0;
        const { pos, held } = sports.balls.basketball;
        send({ type: 'ball', p: [pos.x, pos.y, pos.z].map(v => +v.toFixed(2)), held: !!held });
      }
      const here = sports.here === 'basketball';
      if (here && !arrived) {
        open = true;
        document.exitPointerLock?.();
      }
      arrived = here;
      const top = scoreboard();
      if (top !== shown) {
        shown = board.innerHTML = top;
        board.style.display = top ? 'flex' : 'none';
      }
      const card = picker();
      if (card !== drawn) {
        drawn = panel.innerHTML = card;
        panel.style.display = card ? 'flex' : 'none';
      }
    }
  };
}
