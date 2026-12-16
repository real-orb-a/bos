(function() {
  const authPanel = document.getElementById('auth-panel');
  const authForm = document.getElementById('auth-form');
  const accessKeyInput = document.getElementById('access-key');
  const authError = document.getElementById('auth-error');
  const authInstructions = document.getElementById('auth-instructions');
  const controls = document.getElementById('controls');
  const connectionStatus = document.getElementById('connection-status');
  const controlFeedback = document.getElementById('control-feedback');
  const matchClock = document.getElementById('match-clock');
  const matchPeriod = document.getElementById('match-period');
  const matchClockCard = document.getElementById('match-clock-card');
  const clockAdjustPanel = document.getElementById('clock-adjust-panel');
  const clockAdjustRange = document.getElementById('clock-adjust-range');
  const clockAdjustValue = document.getElementById('clock-adjust-value');
  const clockStartValue = document.getElementById('clock-start-value');
  const periodLabelInput = document.getElementById('period-label-input');
  const offenseCard = document.getElementById('offense-card');
  const offenseClock = document.getElementById('offense-clock');
  const clockToggle = document.getElementById('btn-clock-toggle');
  const offenseToggle = document.getElementById('btn-offense-toggle');
  const submitScoreRequest = document.getElementById('btn-submit-score-request');
  const scoreApproval = document.getElementById('score-approval');
  const pendingScoreLabel = document.getElementById('pending-score-label');
  const cricketTeamStats = document.getElementById('cricket-team-stats');
  const setsControls = document.getElementById('sets-controls');
  const scoreValueButtonGroups = ['home', 'away'].map(side => document.getElementById(`${side}-score-value-buttons`));
  const accessKeyVisibility = document.getElementById('btn-toggle-access-key');
  const scoreModeStatus = document.getElementById('score-mode-status');
  const athleticsOrderPanel = document.getElementById('athletics-order-panel');
  const athleticsOrderTitle = document.getElementById('athletics-order-title');
  const athleticsOrderList = document.getElementById('athletics-order-list');
  const remoteSubTeam = document.getElementById('remote-sub-team');
  const remoteSubList = document.getElementById('remote-substitution-list');
  const remoteSubFeedback = document.getElementById('remote-sub-feedback');
  const remoteSubApprovalPanel = document.getElementById('remote-sub-approval-panel');
  const remoteSubApprovalList = document.getElementById('remote-sub-approval-list');

  let socket = null;
  let authenticated = false;
  let passwordRequired = true;
  let blockAutomaticAuth = false;
  let timerMode = null;
  let immediateScore = false;
  let immediateSubstitutions = false;
  let substitutionApprover = 'operator';
  let judgeSubstitutionProposals = [];
  let athleticsStandings = null;
  let remoteSport = null;
  let relayRunnerIndexes = {};
  const relayTransferTimers = new Map();
  let athleticsReorderPending = false;
  let remoteRankEventId = null;
  let remotePreviousPlaces = new Map();
  let remoteTeams = {};
  const pendingScore = { home: 0, away: 0 };
  const currentScore = { home: 0, away: 0 };

  authForm.addEventListener('submit', (event) => {
    event.preventDefault();
    blockAutomaticAuth = false;
    authError.textContent = '';
    requestAuthentication();
  });

  document.querySelectorAll('.score-buttons button').forEach((button) => {
    button.addEventListener('click', () => {
      requestScoreChange(button.dataset.team, Number(button.dataset.amount));
    });
  });

  scoreValueButtonGroups.forEach(group => group.addEventListener('click', event => {
    const button = event.target.closest('button[data-team][data-amount]');
    if (button) requestScoreChange(button.dataset.team, Number(button.dataset.amount));
  }));

  accessKeyVisibility.addEventListener('click', () => {
    const reveal = accessKeyInput.type === 'password';
    accessKeyInput.type = reveal ? 'text' : 'password';
    accessKeyVisibility.textContent = reveal ? 'HIDE' : 'SHOW';
    accessKeyVisibility.setAttribute('aria-pressed', String(reveal));
  });

  submitScoreRequest.addEventListener('click', () => {
    submitScoreRequest.disabled = true;
    sendCommand('SCORE_PROPOSAL', {
      homeDelta: pendingScore.home,
      awayDelta: pendingScore.away
    });
  });

  clockToggle.addEventListener('click', () => sendCommand('CLOCK_TOGGLE'));
  document.getElementById('btn-clock-reset').addEventListener('click', () => sendCommand('CLOCK_RESET'));
  offenseToggle.addEventListener('click', () => sendCommand('OFFENSE_TOGGLE'));
  document.getElementById('btn-offense-reset').addEventListener('click', () => sendCommand('OFFENSE_RESET'));
  clockAdjustRange.addEventListener('input', () => {
    clockAdjustValue.value = formatClock(Number(clockAdjustRange.value));
  });
  document.getElementById('btn-set-clock').addEventListener('click', () => {
    const seconds = parseClock(clockAdjustValue.value);
    if (seconds === null) {
      controlFeedback.textContent = 'Enter clock time as MM:SS.';
      return;
    }
    sendCommand('CLOCK_SET', { seconds });
  });
  document.getElementById('btn-set-start-time').addEventListener('click', () => {
    const seconds = parseClock(clockStartValue.value);
    if (seconds === null) {
      controlFeedback.textContent = 'Enter start time as MM:SS.';
      return;
    }
    sendCommand('CLOCK_SET_START', { seconds });
  });
  document.getElementById('btn-set-period').addEventListener('click', () => {
    const period = periodLabelInput.value.trim();
    if (!period || period.length > 24) {
      controlFeedback.textContent = 'Period label must contain 1 to 24 characters.';
      return;
    }
    if (['cricket', 'volleyball', 'table-tennis', 'badminton'].includes(remoteSport?.mode)) {
      sendCommand('SPORT_STATE_UPDATE', { patch: { period } });
    } else {
      sendCommand('CLOCK_SET_PERIOD', { period });
    }
  });
  document.getElementById('btn-next-innings').addEventListener('click', () => {
    const state = remoteSport?.state || {};
    const next = Math.min(2, Number(state.periodNumber || 1) + 1);
    if (next === Number(state.periodNumber || 1)) return;
    sendCommand('SPORT_STATE_UPDATE', { patch: { periodNumber: next, period: `${next}${next === 2 ? 'nd' : 'th'} Innings` } });
  });
  setsControls.querySelectorAll('[data-set-side]').forEach(button => button.addEventListener('click', () => {
    const side = button.dataset.setSide;
    const current = Number(remoteSport?.state?.sets?.[side] || 0);
    const next = Math.max(0, current + Number(button.dataset.delta));
    sendCommand('SPORT_STATE_UPDATE', { patch: { sets: { [side]: next } } });
  }));

  document.getElementById('btn-remote-add-sub').addEventListener('click', addRemoteSubPair);
  document.getElementById('remote-sub-display').addEventListener('change', updateRemoteSubFields);
  remoteSubTeam.addEventListener('change', () => {
    remoteSubTeam.classList.remove('field-invalid');
    setRemoteSubFeedback('');
  });
  document.getElementById('btn-remote-show-subs').addEventListener('click', showRemoteSubs);
  document.getElementById('btn-remote-hide-subs').addEventListener('click', () => {
    setRemoteSubFeedback('Hiding substitutions…');
    sendCommand('SUBSTITUTIONS_HIDE');
  });
  remoteSubApprovalList.addEventListener('click', event => {
    const button = event.target.closest('button[data-action][data-proposal-id]');
    if (!button) return;
    button.disabled = true;
    sendCommand(button.dataset.action === 'approve' ? 'SUBSTITUTIONS_APPROVE' : 'SUBSTITUTIONS_REJECT', {
      proposalId: button.dataset.proposalId
    });
  });
  addRemoteSubPair();

  function setRemoteSubFeedback(message, state = '') {
    remoteSubFeedback.textContent = message;
    remoteSubFeedback.classList.toggle('is-visible', !!message);
    remoteSubFeedback.classList.toggle('is-error', state === 'error');
    remoteSubFeedback.classList.toggle('is-success', state === 'success');
  }

  function populateRemoteSubTeams(score) {
    remoteTeams = {};
    ['home', 'away'].forEach(side => {
      if (score?.[side]) remoteTeams[side] = score[side];
    });
    const previous = remoteSubTeam.value;
    remoteSubTeam.replaceChildren();
    const placeholder = document.createElement('option');
    placeholder.value = '';
    placeholder.textContent = 'Choose team';
    remoteSubTeam.appendChild(placeholder);
    ['home', 'away'].forEach(side => {
      const team = remoteTeams[side];
      if (!team?.name) return;
      const option = document.createElement('option');
      option.value = side;
      option.textContent = `${side.toUpperCase()} · ${team.name}`;
      remoteSubTeam.appendChild(option);
    });
    if (previous && remoteTeams[previous]) remoteSubTeam.value = previous;
  }

  function addRemoteSubPair() {
    if (remoteSubList.children.length >= 15) return;
    const pair = document.createElement('div');
    pair.className = 'remote-sub-pair';
    for (const [direction, label] of [['out', 'SUBBING OUT'], ['in', 'SUBBING IN']]) {
      const group = document.createElement('label');
      group.className = `remote-sub-player ${direction}`;
      const heading = document.createElement('strong');
      heading.textContent = label;
      const name = document.createElement('input');
      name.className = `remote-sub-name ${direction}`;
      name.maxLength = 80;
      name.placeholder = 'Player name';
      name.setAttribute('aria-label', `${label} player name`);
      const number = document.createElement('input');
      number.className = `remote-sub-number ${direction}`;
      number.maxLength = 8;
      number.placeholder = 'Jersey #';
      number.setAttribute('aria-label', `${label} jersey number`);
      [name, number].forEach(input => input.addEventListener('input', () => input.classList.remove('field-invalid')));
      group.append(heading, name, number);
      pair.appendChild(group);
    }
    const remove = document.createElement('button');
    remove.type = 'button';
    remove.textContent = 'REMOVE';
    remove.className = 'secondary';
    remove.addEventListener('click', () => {
      pair.remove();
      if (!remoteSubList.children.length) addRemoteSubPair();
    });
    pair.appendChild(remove);
    remoteSubList.appendChild(pair);
    updateRemoteSubFields();
  }

  function updateRemoteSubFields() {
    const mode = document.getElementById('remote-sub-display').value;
    remoteSubList.querySelectorAll('.remote-sub-pair').forEach(pair => {
      pair.querySelectorAll('.remote-sub-name').forEach(input => input.classList.toggle('field-hidden', mode === 'number'));
      pair.querySelectorAll('.remote-sub-number').forEach(input => input.classList.toggle('field-hidden', mode === 'name'));
    });
  }

  function showRemoteSubs() {
    const side = remoteSubTeam.value;
    const team = remoteTeams[side];
    const mode = document.getElementById('remote-sub-display').value;
    const players = [];
    let invalid = false;
    remoteSubList.querySelectorAll('.remote-sub-pair').forEach(pair => {
      const outName = pair.querySelector('.remote-sub-name.out');
      const outNumber = pair.querySelector('.remote-sub-number.out');
      const inName = pair.querySelector('.remote-sub-name.in');
      const inNumber = pair.querySelector('.remote-sub-number.in');
      const anyOut = !!outName.value.trim() || !!outNumber.value.trim();
      const anyIn = !!inName.value.trim() || !!inNumber.value.trim();
      if (!anyOut && !anyIn) return;
      const hasOut = mode === 'both' ? !!outName.value.trim() && !!outNumber.value.trim()
        : mode === 'number' ? !!outNumber.value.trim() : !!outName.value.trim();
      const hasIn = mode === 'both' ? !!inName.value.trim() && !!inNumber.value.trim()
        : mode === 'number' ? !!inNumber.value.trim() : !!inName.value.trim();
      if (!hasOut || !hasIn) {
        [outName, outNumber, inName, inNumber].forEach(input => {
          const relevant = mode === 'name' ? input.classList.contains('remote-sub-name')
            : mode === 'number' ? input.classList.contains('remote-sub-number') : true;
          if (relevant && !(input.value || '').trim()) input.classList.add('field-invalid');
        });
        invalid = true;
        return;
      }
      players.push({ direction: 'out', name: outName.value.trim(), number: outNumber.value.trim() });
      players.push({ direction: 'in', name: inName.value.trim(), number: inNumber.value.trim() });
    });
    if (!team) {
      setRemoteSubFeedback('Choose the team for these substitutions.', 'error');
      remoteSubTeam.classList.add('field-invalid');
      return;
    }
    remoteSubTeam.classList.remove('field-invalid');
    if (invalid || !players.length) {
      setRemoteSubFeedback(invalid ? 'Complete both players in each substitution.' : 'Enter at least one complete substitution.', 'error');
      return;
    }
    const longName = team.name || '';
    const data = {
      team: document.getElementById('remote-sub-team-style').value === 'short'
        ? team.short || team.shortName || longName.slice(0, 3).toUpperCase() : longName,
      displayMode: mode,
      remaining: document.getElementById('remote-sub-remaining').value,
      duration: Math.max(0, Math.min(3600, Number.parseInt(document.getElementById('remote-sub-duration').value, 10) || 0)),
      position: document.getElementById('remote-sub-position').value,
      color: team.color || team.primaryColor || '#eab308',
      logo: team.logo || '',
      players
    };
    setRemoteSubFeedback(!immediateSubstitutions
      ? `Sending substitutions for ${substitutionApprover} approval…`
      : 'Sending substitutions live…');
    sendCommand('SUBSTITUTIONS_SHOW', { data });
  }

  function connect() {
    const protocol = location.protocol === 'https:' ? 'wss:' : 'ws:';
    socket = new WebSocket(`${protocol}//${location.host}/ws`);
    socket.addEventListener('open', () => {
      connectionStatus.textContent = 'CONNECTED';
      if (accessKeyInput.value && !blockAutomaticAuth) requestAuthentication();
    });
    socket.addEventListener('message', ({ data }) => {
      try {
        handleMessage(JSON.parse(data));
      } catch (error) {
        console.error('[SLC Remote] Invalid server message:', error);
      }
    });
    socket.addEventListener('close', () => {
      authenticated = false;
      controls.hidden = true;
      authPanel.hidden = false;
      connectionStatus.textContent = 'RECONNECTING';
      connectionStatus.classList.remove('connected');
      setTimeout(connect, 1500);
    });
    socket.addEventListener('error', () => {
      connectionStatus.textContent = 'CONNECTION ERROR';
      connectionStatus.classList.remove('connected');
    });
  }

  function requestAuthentication() {
    if (!socket || socket.readyState !== WebSocket.OPEN) {
      authError.textContent = 'Waiting for connection. Try again in a moment.';
      return;
    }
    socket.send(JSON.stringify({ type: 'REMOTE_AUTH', password: accessKeyInput.value }));
  }

  function sendCommand(action, values = {}) {
    if (!authenticated || !socket || socket.readyState !== WebSocket.OPEN) {
      controlFeedback.textContent = 'Remote is disconnected. Reconnect before controlling the match.';
      return false;
    }
    socket.send(JSON.stringify({ type: 'REMOTE_COMMAND', action, ...values }));
    controlFeedback.textContent = action === 'SCORE_ADJUST' ? 'Score update sent.' : '';
    if (action === 'SCORE_PROPOSAL') submitScoreRequest.disabled = true;
    return true;
  }

  function requestScoreChange(team, amount) {
    if (!['home', 'away'].includes(team) || !Number.isSafeInteger(amount) || !amount) return;
    if (immediateScore) {
      sendCommand('SCORE_ADJUST', { team, amount });
      return;
    }
    pendingScore[team] += amount;
    renderScorePreview();
  }

  function handleMessage(message) {
    if (message.type === 'INITIAL_SYNC') {
      passwordRequired = message.remotePasswordRequired !== false;
      authInstructions.textContent = passwordRequired
        ? 'Enter the current browser remote password set in SLC.'
        : 'Password-free access is enabled. Connecting to match controls…';
      immediateScore = message.remoteImmediateScore === true;
      updateSubstitutionApprovalMode(message.remoteImmediateSubstitutions === true, message.remoteSubstitutionApprover || 'operator');
      renderScoreMode();
      if (message.score) renderScore(message.score);
      if (message.score) populateRemoteSubTeams(message.score);
      if (message.score && message.score.sets) renderSets(message.score.sets);
      if (message.clock) renderClock(message.clock);
      else if (message.score && message.score.clock) renderClock(message.score.clock);
      if (message.offense) renderOffense(message.offense);
      renderRemoteSport(message.remoteSport || null);
      relayRunnerIndexes = { ...(message.athleticsRelayRunnerIndexes || {}) };
      renderAthleticsStandings(message.athleticsStandings);
      if (!passwordRequired && !authenticated && !blockAutomaticAuth) requestAuthentication();
      return;
    }
    if (message.type === 'REMOTE_PASSWORD_MODE') {
      passwordRequired = message.required !== false;
      authInstructions.textContent = passwordRequired
        ? 'Enter the current browser remote password set in SLC.'
        : 'Password-free access is enabled. Connecting to match controls…';
      if (!passwordRequired) {
        blockAutomaticAuth = false;
        if (!authenticated) requestAuthentication();
      }
      return;
    }
    if (message.type === 'ATHLETICS_STANDINGS_UPDATE') {
      athleticsReorderPending = false;
      renderAthleticsStandings(message.standings);
      return;
    }
    if (message.type === 'ATHLETICS_BATON_TRANSFER') {
      if (message.eventId === athleticsStandings?.event?.id) {
        const row = athleticsOrderList.querySelector(`[data-result-id="${CSS.escape(message.resultId)}"]`);
        const arrow = document.createElement('span');
        arrow.className = 'athletics-order-transfer-arrow';
        arrow.textContent = `➜ ${message.nextRunnerName || 'NEXT RUNNER'}`;
        arrow.setAttribute('aria-label', `Baton transferred to ${message.nextRunnerName || 'next runner'}`);
        row?.appendChild(arrow);
        clearTimeout(relayTransferTimers.get(message.resultId));
        const transitionTimer = setTimeout(() => {
          relayRunnerIndexes[message.resultId] = message.runnerIndex;
          renderAthleticsStandings(athleticsStandings);
          const incomingRow = athleticsOrderList.querySelector(`[data-result-id="${CSS.escape(message.resultId)}"]`);
          incomingRow?.querySelector('.current-runner')?.animate?.(
            [{ opacity: 0.15, transform: 'translateX(20px)' }, { opacity: 1, transform: 'translateX(0)' }],
            { duration: 420, easing: 'cubic-bezier(.2,.75,.25,1)' }
          );
          if (message.complete) {
            const button = incomingRow?.querySelector('.athletics-order-transfer');
            if (button) {
              button.textContent = 'TEAM FINISHED';
              button.disabled = true;
              button.title = 'The final runner has the baton';
            }
          }
        }, 520);
        relayTransferTimers.set(message.resultId, transitionTimer);
      }
      return;
    }
    if (message.type === 'REMOTE_SCORE_MODE') {
      if (!immediateScore && message.immediate === true) {
        pendingScore.home = 0;
        pendingScore.away = 0;
      }
      immediateScore = message.immediate === true;
      renderScoreMode();
      renderScorePreview();
      return;
    }
    if (message.type === 'REMOTE_SUBSTITUTIONS_MODE') {
      updateSubstitutionApprovalMode(message.immediate === true, message.approver || 'operator');
      return;
    }
    if (message.type === 'REMOTE_SUBSTITUTION_PROPOSALS') {
      judgeSubstitutionProposals = Array.isArray(message.proposals) ? message.proposals : [];
      renderRemoteJudgeProposals();
      return;
    }
    if (message.type === 'REMOTE_SUBSTITUTION_RESOLVED') {
      const approver = message.approver === 'judge' ? 'Judge' : 'Operator';
      setRemoteSubFeedback(message.approved ? `${approver} approved the substitutions. They are live.` : `${approver} declined the substitution request.`, message.approved ? 'success' : 'error');
      return;
    }
    if (message.type === 'REMOTE_AUTH_RESULT') {
      authenticated = !!message.authenticated;
      if (authenticated) {
        blockAutomaticAuth = false;
        authPanel.hidden = true;
        controls.hidden = false;
        authError.textContent = '';
        connectionStatus.textContent = 'REMOTE UNLOCKED';
        connectionStatus.classList.add('connected');
        renderRemoteJudgeProposals();
      } else {
        remoteSubApprovalPanel.hidden = true;
        blockAutomaticAuth = true;
        authError.textContent = 'That password was not accepted. Check the password in SLC and try again.';
      }
      return;
    }
    if (message.type === 'REMOTE_AUTH_REQUIRED') {
      authenticated = false;
      blockAutomaticAuth = true;
      accessKeyInput.value = '';
      authPanel.hidden = false;
      controls.hidden = true;
      remoteSubApprovalPanel.hidden = true;
      authError.textContent = 'The remote password changed. Enter the new password to continue.';
      connectionStatus.textContent = 'AUTH REQUIRED';
      connectionStatus.classList.remove('connected');
      return;
    }
    if (message.type === 'SCORE_UPDATE') {
      renderScore(message);
      populateRemoteSubTeams(message);
      if (message.clock) renderClock(message.clock);
      if (message.sets) renderSets(message.sets);
      return;
    }
    if (message.type === 'CLOCK_UPDATE') {
      renderClock(message.clock);
      return;
    }
    if (message.type === 'SETS_UPDATE') {
      renderSets(message.sets);
      return;
    }
    if (message.type === 'OFFENSE_UPDATE') {
      renderOffense(message.offense);
      return;
    }
    if (message.type === 'REMOTE_SPORT_UPDATE') {
      renderRemoteSport(message.sport || null);
      return;
    }
    if (message.type === 'REMOTE_COMMAND_RESULT' && !message.ok) {
      if (message.action === 'ATHLETICS_REORDER') {
        athleticsReorderPending = false;
        renderAthleticsStandings(athleticsStandings);
      }
      controlFeedback.textContent = message.error || 'Control command failed.';
      if (message.action === 'SCORE_PROPOSAL') renderScorePreview();
      if (message.action === 'SUBSTITUTIONS_SHOW' || message.action === 'SUBSTITUTIONS_HIDE') {
        setRemoteSubFeedback(message.error || 'Substitution action failed.', 'error');
      }
      if (message.action === 'SUBSTITUTIONS_APPROVE' || message.action === 'SUBSTITUTIONS_REJECT') {
        controlFeedback.textContent = message.error || 'Could not resolve substitution request.';
        renderRemoteJudgeProposals();
      }
    } else if (message.type === 'REMOTE_COMMAND_RESULT' && message.ok) {
      if (message.action === 'SCORE_PROPOSAL') {
        pendingScore.home = 0;
        pendingScore.away = 0;
        renderScorePreview();
        controlFeedback.textContent = 'Score request sent to SLC for approval.';
      } else if (message.action === 'SCORE_ADJUST') {
        controlFeedback.textContent = 'Score updated immediately.';
      } else if (message.action === 'SUBSTITUTIONS_SHOW') {
        setRemoteSubFeedback(message.pending
          ? `Substitution request sent for ${substitutionApprover} approval.`
          : 'Substitutions are live.', message.pending ? '' : 'success');
      } else if (message.action === 'SUBSTITUTIONS_HIDE') {
        setRemoteSubFeedback('Substitutions hidden.', 'success');
      } else if (message.action === 'SUBSTITUTIONS_APPROVE' || message.action === 'SUBSTITUTIONS_REJECT') {
        controlFeedback.textContent = message.action === 'SUBSTITUTIONS_APPROVE' ? 'Substitution approved and taken live.' : 'Substitution request declined.';
        renderRemoteJudgeProposals();
      } else if (message.action === 'CLOCK_SET') {
        controlFeedback.textContent = 'Match clock updated.';
      } else if (message.action === 'CLOCK_SET_START') {
        controlFeedback.textContent = 'Clock start time saved.';
      } else if (message.action === 'CLOCK_SET_PERIOD') {
        controlFeedback.textContent = 'Period label updated.';
      } else if (message.action === 'ATHLETICS_REORDER') {
        athleticsReorderPending = false;
        controlFeedback.textContent = 'Race order updated.';
      } else if (message.action === 'ATHLETICS_BATON_TRANSFER') {
        controlFeedback.textContent = 'Baton transfer saved to the Athletics session.';
      }
    }
  }

  function renderAthleticsStandings(standings) {
    athleticsStandings = standings || null;
    const event = standings?.event;
    const athleticsMode = standings?.active === true;
    if (athleticsMode) controlFeedback.textContent = '';
    document.querySelector('.score-panel').hidden = athleticsMode;
    document.querySelector('.timer-panel').hidden = athleticsMode;
    document.querySelector('.clock-adjust-panel').hidden = athleticsMode;
    document.querySelector('.period-adjust-panel').hidden = athleticsMode;
    const enabled = athleticsMode && !!event;
    athleticsOrderPanel.hidden = !enabled;
    athleticsOrderList.replaceChildren();
    if (!enabled) return;
    if (event.id !== remoteRankEventId) {
      remoteRankEventId = event.id;
      remotePreviousPlaces = new Map();
    }
    const canMove = event.category !== 'shot-put' && standings.displayMode !== 'after';
    const orderHint = event.category === 'shot-put' ? 'Shot Put is ranked by best throw'
      : standings.displayMode === 'after' ? 'Final order'
        : 'Tap arrows to move one place';
    athleticsOrderTitle.textContent = `${standings.displayMode === 'after' ? 'AFTER · ' : ''}${event.name || 'Live event'} · ${orderHint}${event.liveStandings === false && standings.displayMode !== 'after' ? ' · broadcast standings off' : ''}`;
    const results = [...(event.results || [])].sort((a, b) => a.place - b.place);
    const houses = new Map((standings.houses || []).map(house => [house.name, house]));
    const nextPlaces = new Map();
    results.forEach((result, index) => {
      const row = document.createElement('div');
      row.className = 'athletics-order-row';
      row.dataset.resultId = result.id;
      const oldPlace = remotePreviousPlaces.get(result.id);
      const movement = oldPlace === undefined || oldPlace === result.place ? '' : result.place < oldPlace ? 'up' : 'down';
      nextPlaces.set(result.id, result.place);
      const rank = document.createElement('div');
      rank.className = 'athletics-order-rank';
      const rankValue = document.createElement('strong');
      rankValue.textContent = String(result.place);
      rank.appendChild(rankValue);
      if (movement) {
        const arrow = document.createElement('span');
        arrow.className = `athletics-order-movement ${movement}`;
        arrow.textContent = movement === 'up' ? '↑' : '↓';
        arrow.title = movement === 'up' ? 'Moved up' : 'Moved down';
        rank.appendChild(arrow);
        setTimeout(() => arrow.remove(), 1200);
      }
      const house = houses.get(result.team);
      const color = document.createElement('span');
      color.className = 'athletics-order-house-color';
      color.style.backgroundColor = house?.color || '#64748b';
      color.title = `${result.team || 'House'} color`;
      color.setAttribute('aria-label', color.title);
      const athlete = document.createElement('span');
      const runners = Array.isArray(result.runnerNames) ? result.runnerNames : [];
      athlete.title = runners.join(' → ') || result.athleteName || 'Athlete';
      if (event.category === 'relay' && runners.length) {
        athlete.className = 'athletics-order-athlete relay';
        const savedRunner = Number.isInteger(result.currentRunnerIndex) ? result.currentRunnerIndex : relayRunnerIndexes[result.id] || 0;
        relayRunnerIndexes[result.id] = savedRunner;
        const currentRunner = ((savedRunner % runners.length) + runners.length) % runners.length;
        runners.forEach((runner, runnerIndex) => {
          const runnerLabel = document.createElement('span');
          runnerLabel.className = runnerIndex === currentRunner ? 'current-runner' : '';
          runnerLabel.textContent = runner;
          athlete.appendChild(runnerLabel);
        });
      } else {
        athlete.textContent = result.athleteName || 'Athlete';
      }
      const team = document.createElement('small');
      team.textContent = result.team || '';
      const mark = document.createElement('small');
      mark.className = 'athletics-order-result';
      mark.textContent = result.result || '';
      const controls = document.createElement('div');
      controls.className = 'athletics-order-actions';
      controls.hidden = !canMove;
      row.classList.toggle('readonly', !canMove);
      for (const [label, delta, title] of [['↑', -1, 'Move up one place'], ['↓', 1, 'Move down one place']]) {
        const button = document.createElement('button');
        button.type = 'button';
        button.className = 'athletics-order-move';
        button.textContent = label;
        button.title = title;
        button.setAttribute('aria-label', `${title}: ${athlete.textContent}`);
        button.disabled = !canMove || athleticsReorderPending || index + delta < 0 || index + delta >= results.length;
        button.addEventListener('click', () => {
          if (!athleticsStandings || athleticsReorderPending) return;
          const ids = results.map(item => item.id);
          [ids[index], ids[index + delta]] = [ids[index + delta], ids[index]];
          athleticsReorderPending = true;
          renderAthleticsStandings(athleticsStandings);
          if (!sendCommand('ATHLETICS_REORDER', { resultIds: ids })) {
            athleticsReorderPending = false;
            renderAthleticsStandings(athleticsStandings);
          }
        });
        controls.appendChild(button);
      }
      if (event.category === 'relay' && standings.displayMode !== 'after' && runners.length > 1) {
        const transfer = document.createElement('button');
        transfer.type = 'button';
        transfer.className = 'athletics-order-transfer';
        const transfersComplete = (Number.isInteger(result.currentRunnerIndex) ? result.currentRunnerIndex : relayRunnerIndexes[result.id] || 0) >= runners.length - 1;
        transfer.textContent = transfersComplete ? 'TEAM FINISHED' : 'PASS BATON';
        transfer.disabled = transfersComplete;
        transfer.title = transfersComplete ? 'The final runner has the baton' : 'Transfer baton to the next runner';
        transfer.addEventListener('click', () => sendCommand('ATHLETICS_BATON_TRANSFER', { resultId: result.id }));
        controls.appendChild(transfer);
      }
      row.append(rank, color, athlete, team, mark, controls);
      athleticsOrderList.appendChild(row);
    });
    remotePreviousPlaces = nextPlaces;
  }

  function renderRemoteSport(sport) {
    remoteSport = sport;
    const mode = sport?.mode || '';
    const state = sport?.state || {};
    const noSession = !sport;
    const cricket = mode === 'cricket';
    const sets = ['volleyball', 'table-tennis', 'badminton'].includes(mode);
    const athletics = mode === 'athletics';
    const formal = mode === 'formal-event';
    document.getElementById('score-panel-title').textContent = mode === 'cricket' ? 'RUNS'
      : mode === 'football' ? 'GOALS' : mode ? 'POINTS' : 'SCORE';
    const sportHint = document.getElementById('sport-mode-hint');
    sportHint.classList.toggle('hidden', !!sport && !formal);
    sportHint.textContent = formal ? 'This session has no score or match-clock controls.'
      : 'Waiting for an active session. Match controls will appear when one starts.';
    document.getElementById('cricket-controls').hidden = !cricket;
    setsControls.hidden = !sets;
    matchClockCard.hidden = noSession || formal || athletics || cricket || sets || timerMode === 'none';
    clockAdjustPanel.hidden = noSession || formal || athletics || cricket || sets || timerMode === 'none';
    document.querySelector('.timer-panel').hidden = noSession || formal || athletics || cricket || sets;
    document.querySelector('.period-adjust-panel').hidden = noSession || formal || athletics || cricket;
    document.querySelector('.score-panel').hidden = noSession || formal || athletics;
    document.getElementById('remote-substitution-panel').hidden = noSession || athletics || formal;
    renderSportScoreButtons(mode);
    if (sets) {
      document.getElementById('sets-label').textContent = mode === 'volleyball' ? 'SETS WON' : 'GAMES WON';
      document.getElementById('home-set-name').textContent = sport.home?.name || 'HOME';
      document.getElementById('away-set-name').textContent = sport.away?.name || 'AWAY';
      document.getElementById('home-set-count').textContent = String(state.sets?.home ?? state.sets?.homeSets ?? 0);
      document.getElementById('away-set-count').textContent = String(state.sets?.away ?? state.sets?.awaySets ?? 0);
    }
    if (cricket) {
      const inning = Number(state.periodNumber || 1);
      document.getElementById('cricket-innings').textContent = `${state.period || `${inning}${inning === 1 ? 'st' : 'nd'} Innings`}`.toUpperCase();
      document.getElementById('btn-next-innings').disabled = inning >= 2;
      cricketTeamStats.replaceChildren();
      for (const side of ['home', 'away']) {
        const row = document.createElement('div'); row.className = 'cricket-team-stat';
        const label = document.createElement('strong'); label.textContent = sport[side]?.name || side.toUpperCase();
        row.append(label);
        for (const metric of ['wickets', 'overs']) {
          const value = document.createElement('span');
          value.textContent = `${metric.toUpperCase()} ${state[metric]?.[side] || 0}`;
          row.append(value);
          const button = document.createElement('button'); button.type = 'button'; button.className = 'secondary';
          button.textContent = metric === 'wickets' ? '+ WICKET' : '+ OVER';
          button.addEventListener('click', () => sendCommand('SPORT_STATE_UPDATE', {
            patch: { [metric]: { [side]: Number(state[metric]?.[side] || 0) + 1 } }
          }));
          row.append(button);
        }
        cricketTeamStats.append(row);
      }
    }
    if (sport?.home && sport?.away) populateRemoteSubTeams({ home: sport.home, away: sport.away });
  }

  function renderSportScoreButtons(mode) {
    const values = mode === 'basketball' ? [1, 2, 3]
      : mode === 'cricket' ? [1, 2, 3, 4, 6] : [];
    for (const group of scoreValueButtonGroups) {
      const team = group.dataset.team;
      if (group.dataset.mode !== mode) {
        group.dataset.mode = mode;
        group.replaceChildren(...values.map(amount => {
          const button = document.createElement('button');
          button.type = 'button';
          button.dataset.team = team;
          button.dataset.amount = String(amount);
          button.textContent = `+${amount}`;
          button.setAttribute('aria-label', `Add ${amount} ${mode === 'cricket' ? 'runs' : 'points'} to ${team}`);
          return button;
        }));
      }
      group.hidden = values.length === 0;
    }
  }

  function updateSubstitutionApprovalMode(immediate, approver) {
    immediateSubstitutions = immediate;
    substitutionApprover = approver === 'judge' ? 'judge' : 'operator';
    document.getElementById('remote-submission-mode').textContent = immediate
      ? 'Your substitution goes live immediately.'
      : substitutionApprover === 'operator'
        ? 'Send this request to the operator in the main program for approval.'
        : 'Send this request to the judges’ remote approval queue.';
    renderRemoteJudgeProposals();
  }

  function renderRemoteJudgeProposals() {
    const canJudge = authenticated && !immediateSubstitutions && substitutionApprover === 'judge';
    remoteSubApprovalPanel.hidden = !canJudge && judgeSubstitutionProposals.length === 0;
    remoteSubApprovalList.replaceChildren();
    if (!judgeSubstitutionProposals.length) {
      const empty = document.createElement('small');
      empty.textContent = 'No substitution requests are waiting.';
      remoteSubApprovalList.append(empty);
      return;
    }
    for (const proposal of judgeSubstitutionProposals) {
      const card = document.createElement('article'); card.className = 'remote-judge-sub-request';
      const players = proposal.data?.players || [];
      const outgoing = players.filter(player => player.direction === 'out').map(player => player.name || `#${player.number}`).join(', ');
      const incoming = players.filter(player => player.direction === 'in').map(player => player.name || `#${player.number}`).join(', ');
      const title = document.createElement('strong'); title.textContent = `${proposal.data?.team || 'Team'} · SUBSTITUTIONS`;
      const details = document.createElement('small'); details.textContent = `${outgoing} ↓  ·  ${incoming} ↑`;
      const actions = document.createElement('div'); actions.className = 'remote-judge-sub-actions';
      for (const [action, label] of [['approve', 'APPROVE'], ['reject', 'DECLINE']]) {
        const button = document.createElement('button'); button.type = 'button'; button.dataset.action = action;
        button.dataset.proposalId = proposal.id; button.textContent = label; actions.append(button);
      }
      card.append(title, details, actions); remoteSubApprovalList.append(card);
    }
  }

  function renderScore(data) {
    ['home', 'away'].forEach((team) => {
      if (!data[team]) return;
      document.getElementById(`${team}-name`).textContent = data[team].name || team.toUpperCase();
      currentScore[team] = Number(data[team].score) || 0;
      document.getElementById(`${team}-row`).style.borderLeftColor = data[team].color || 'transparent';
    });
    renderScorePreview();
  }

  function renderScorePreview() {
    ['home', 'away'].forEach((team) => {
      const score = Math.max(0, currentScore[team] + pendingScore[team]);
      document.getElementById(`${team}-score`).textContent =
        pendingScore[team] ? `${score}*` : String(score);
    });
    const hasChanges = pendingScore.home !== 0 || pendingScore.away !== 0;
    scoreApproval.hidden = immediateScore;
    submitScoreRequest.disabled = !hasChanges || !authenticated;
    submitScoreRequest.hidden = immediateScore || !hasChanges;
    pendingScoreLabel.hidden = !hasChanges;
    const homeDelta = pendingScore.home > 0 ? `+${pendingScore.home}` : pendingScore.home;
    const awayDelta = pendingScore.away > 0 ? `+${pendingScore.away}` : pendingScore.away;
    pendingScoreLabel.textContent =
      `Requested change: home ${homeDelta}, away ${awayDelta}. SLC must approve it.`;
  }

  function renderScoreMode() {
    scoreApproval.hidden = immediateScore;
    scoreModeStatus.textContent = immediateScore
      ? 'Score changes apply immediately.'
      : 'Score changes require approval.';
  }

  function renderSets(sets) {
    if (!sets) return;
    document.getElementById('home-set-count').textContent = String(sets.homeSets ?? sets.home ?? 0);
    document.getElementById('away-set-count').textContent = String(sets.awaySets ?? sets.away ?? 0);
  }

  function renderClock(clock) {
    if (!clock) return;
    const noClock = clock.mode === 'none';
    timerMode = clock.mode;
    matchClockCard.hidden = noClock;
    clockAdjustPanel.hidden = noClock;
    matchClock.textContent = clock.formatted || '00:00';
    matchPeriod.textContent = clock.period ? clock.period.toUpperCase() : '';
    clockAdjustRange.max = String(clock.regulationSeconds ?? 5400);
    if (document.activeElement !== clockAdjustRange) {
      clockAdjustRange.value = String(clock.elapsedSeconds ?? 0);
    }
    if (document.activeElement !== clockAdjustValue) {
      clockAdjustValue.value = clock.formatted === 'NO TIME'
        ? formatClock(clock.elapsedSeconds ?? 0)
        : (clock.formatted || '00:00');
    }
    if (document.activeElement !== clockStartValue) {
      clockStartValue.value = formatClock(clock.startSeconds ?? 0);
    }
    if (document.activeElement !== periodLabelInput) {
      periodLabelInput.value = clock.period || '';
    }
    clockToggle.textContent = clock.running ? 'PAUSE' : 'START';
    clockToggle.disabled = noClock;
    if (clock.offenseTimer || clock.offense) renderOffense(clock.offenseTimer || clock.offense);
  }

  function renderOffense(offense) {
    if (!offense) return;
    offenseCard.hidden = timerMode !== 'countdown' ||
      !(offense.active || Number(offense.limitSeconds) > 0);
    offenseClock.textContent = offense.seconds ?? offense.elapsedSeconds ?? 0;
    offenseToggle.textContent = offense.running ? 'PAUSE' : 'START';
  }

  function parseClock(value) {
    const match = String(value).trim().match(/^(\d{1,3}):([0-5]\d)$/);
    if (!match) return null;
    const seconds = Number(match[1]) * 60 + Number(match[2]);
    return seconds <= Number(clockAdjustRange.max) ? seconds : null;
  }

  function formatClock(totalSeconds) {
    const safeSeconds = Math.max(0, Number(totalSeconds) || 0);
    const minutes = Math.floor(safeSeconds / 60);
    const seconds = safeSeconds % 60;
    return `${String(minutes).padStart(2, '0')}:${String(seconds).padStart(2, '0')}`;
  }

  connect();
})();
