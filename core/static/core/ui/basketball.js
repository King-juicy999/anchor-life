// Basketball modes: the court menu, team matches, and keeping everyone's ball and score the same.
const send = detail => window.dispatchEvent(new CustomEvent('netsend', { detail }));
const STEAL_REACH = 1.8;

export function createBasketball(sports, player, notify) {
  let me = null;
  let match = null;
  let ball = null;      // where the match ball is, when someone else controls it
  let solo = null;      // seconds left in a solo run
  let wait = 0;
  let cooldown = 0;
  let shown = '';

  const panel = document.createElement('div');
  panel.style.cssText = 'position:fixed;left:50%;bottom:170px;transform:translateX(-50%);z-index:600;display:flex;gap:6px;flex-wrap:wrap;justify-content:center;align-items:center;max-width:92vw;padding:8px;border-radius:8px;background:rgba(13,27,42,0.85);color:#fff;font-size:13px';
  document.body.append(panel);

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
      if (before?.live) notify(`Full time: Home ${before.score[0]}, Away ${before.score[1]}`);
    }
  });

  window.addEventListener('keydown', e => {
    if (e.code !== 'KeyV' || !playing() || cooldown > 0 || !ball?.held || match.teams[mine()].includes(match.owner)) return;
    const [x, , z] = ball.p;
    if (Math.hypot(x - player.position.x, z - player.position.z) > STEAL_REACH) return;
    cooldown = 1.5;
    if (Math.random() < 0.4) send({ type: 'take' });
    else notify('Missed the steal');
  });

  panel.addEventListener('click', e => {
    const { action, team, mode } = e.target.dataset;
    if (action === 'join') send({ type: 'court', team: Number(team), mode });
    if (action === 'leave') send({ type: 'quit' });
    if (action === 'solo' || action === 'practice') {
      solo = action === 'solo' ? 120 : null;
      sports.practice = action === 'practice';
      sports.score.basketball = 0;
      sports.reset('basketball');
      notify(solo ? 'Solo: score as much as you can in 2 minutes' : 'Practice: no clock, no out of bounds');
    }
  });

  const button = (label, data) => `<button type="button" ${Object.entries(data).map(([k, v]) => `data-${k}="${v}"`).join(' ')} style="padding:6px 10px;border:0;border-radius:6px;background:#f8d24e;color:#1a2a4a;cursor:pointer">${label}</button>`;
  const clock = s => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;

  function menu() {
    if (match?.live) {
      return `<b>Home ${match.score[0]} : ${match.score[1]} Away</b><span>${clock(Math.max(0, match.left))}</span>` +
        (playing() ? `<span>You are ${['Home', 'Away'][mine()]}</span>${button('Leave', { action: 'leave' })}` : '');
    }
    if (sports.here !== 'basketball') return '';
    if (match) {
      return `<b>${match.size}v${match.size} is filling up</b>` +
        ['Home', 'Away'].map((name, team) => button(`${name} ${match.teams[team].length}/${match.size}`, { action: 'join', team })).join('') +
        (mine() >= 0 ? button('Leave', { action: 'leave' }) : '');
    }
    return (solo ? `<b>Solo ${clock(solo)}</b>` : '<b>Play:</b>') +
      button('Solo', { action: 'solo' }) + button('Practice', { action: 'practice' }) +
      ['1v1', '2v2', '5v5'].map(mode => button(mode, { action: 'join', team: 0, mode })).join('');
  }

  return {
    update(dt) {
      cooldown -= dt;
      if (match?.live) match.left -= dt;
      if (solo && (solo -= dt) <= 0) {
        solo = null;
        notify(`Time! You scored ${sports.score.basketball}`);
      }
      wait += dt;
      if (playing() && match.owner === me && wait >= 0.08) {
        wait = 0;
        const { pos, held } = sports.balls.basketball;
        send({ type: 'ball', p: [pos.x, pos.y, pos.z].map(v => +v.toFixed(2)), held: !!held });
      }
      const html = menu();
      if (html !== shown) {
        shown = panel.innerHTML = html;
        panel.style.display = html ? 'flex' : 'none';
      }
    }
  };
}
