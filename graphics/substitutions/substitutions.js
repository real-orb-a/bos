(function () {
  const root = document.getElementById('substitutions');
  const team = document.getElementById('team-name');
  const teamLogo = document.getElementById('team-logo');
  const players = document.getElementById('player-list');
  const remaining = document.getElementById('remaining');
  let switchTimer = null;
  let settleTimer = null;

  function clearPhaseTimers() {
    clearTimeout(switchTimer);
    clearTimeout(settleTimer);
    switchTimer = null;
    settleTimer = null;
  }

  function show(data) {
    if (!data) return;
    team.textContent = `${data.team || 'TEAM'} - SUBSTITUTIONS`;
    document.documentElement.style.setProperty('--accent', data.color || '#eab308');
    if (data.logo) {
      teamLogo.src = data.logo;
      teamLogo.alt = `${data.team || 'Team'} logo`;
      teamLogo.classList.remove('hidden');
    } else {
      teamLogo.removeAttribute('src');
      teamLogo.classList.add('hidden');
    }
    root.classList.remove('position-left', 'position-center', 'position-right');
    root.classList.add(`position-${['left', 'center', 'right'].includes(data.position) ? data.position : 'right'}`);
    players.replaceChildren();
    const entries = Array.isArray(data.players) ? data.players : [];
    const outgoingPlayers = entries.filter(player => player.direction === 'out');
    const incomingPlayers = entries.filter(player => player.direction === 'in');
    const makeGroup = (group, direction, label) => {
      if (!group.length) return;
      const section = document.createElement('section');
      section.className = `direction-group ${direction}-group`;
      const heading = document.createElement('h2');
      heading.className = 'direction-heading';
      heading.textContent = label;
      const list = document.createElement('div');
      list.className = 'direction-players';
      section.append(heading, list);
      group.forEach((player, index) => {
        const row = document.createElement('div');
        row.className = `player-row ${direction}`;
        const delay = index * 90;
        row.style.setProperty('--row-delay', `${Math.min(delay, 2500)}ms`);
        const arrow = document.createElement('span');
        arrow.className = `player-arrow ${direction}`;
        arrow.textContent = direction === 'out' ? '↓' : '↑';
        arrow.setAttribute('aria-hidden', 'true');
        const details = document.createElement('div');
        details.className = 'player-details';
        const identity = document.createElement('div');
        identity.className = 'player-identity';
        if (data.displayMode !== 'number' && player.name) {
          const name = document.createElement('span');
          name.className = 'name';
          name.textContent = player.name;
          identity.append(name);
        }
        if (data.displayMode !== 'name' && player.number) {
          const number = document.createElement('span');
          number.className = 'number';
          number.textContent = `#${player.number}`;
          identity.prepend(number);
        }
        details.appendChild(identity);
        row.append(details, arrow);
        list.appendChild(row);
      });
      players.appendChild(section);
    };
    makeGroup(incomingPlayers, 'in', 'PLAYER SUBBING IN');
    makeGroup(outgoingPlayers, 'out', 'PLAYER SUBBING OUT');
    remaining.textContent = data.remaining === '' || data.remaining === null || data.remaining === undefined
      ? '' : `${data.remaining} SUBSTITUTIONS REMAINING`;
    remaining.classList.toggle('hidden', !remaining.textContent);
    clearPhaseTimers();
    root.classList.remove('hidden', 'is-entering', 'phase-switching', 'phase-after-switch');
    root.classList.add('phase-before-switch');
    void root.offsetWidth;
    root.classList.add('is-entering');
    switchTimer = setTimeout(() => {
      root.classList.remove('phase-before-switch');
      root.classList.add('phase-switching');
      switchTimer = null;
      settleTimer = setTimeout(() => {
        root.classList.remove('phase-switching');
        root.classList.add('phase-after-switch');
        settleTimer = null;
      }, 720);
    }, 1400);
  }

  function hide() {
    clearPhaseTimers();
    root.classList.add('hidden');
  }
  function connect() {
    const ws = new WebSocket(`ws://${location.hostname || 'localhost'}:${location.port || 8088}/ws`);
    ws.onmessage = event => {
      try {
        const msg = JSON.parse(event.data);
        if (msg.type === 'INITIAL_SYNC') {
          if (msg.substitutions?.active) show(msg.substitutions.data);
          else hide();
        } else if (msg.type === 'SUBSTITUTIONS_SHOW') show(msg.data);
        else if (msg.type === 'SUBSTITUTIONS_HIDE') hide();
      } catch (error) { console.error('[Substitutions] Parse error:', error); }
    };
    ws.onclose = () => setTimeout(connect, 2000);
  }
  connect();
})();
