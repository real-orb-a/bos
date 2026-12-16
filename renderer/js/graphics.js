// Graphics & Lower-Third Controller Module
window.GraphicsModule = (function() {
  const activeGraphicCard = document.getElementById('active-graphic-card');
  const activeLtTitle = document.getElementById('active-lt-title');
  const activeLtTimer = document.getElementById('active-lt-timer');
  const activeTopGraphicCard = document.getElementById('active-top-graphic-card');
  const activeTopTitle = document.getElementById('active-top-title');
  const activeTopTimer = document.getElementById('active-top-timer');
  const btnHideLowerthird = document.getElementById('btn-hide-lowerthird');
  const btnHideTopMessage = document.getElementById('btn-hide-top-message');

  const inputLtTitle = document.getElementById('input-lt-title');
  const inputLtSubtitle = document.getElementById('input-lt-subtitle');
  const inputLtValue = document.getElementById('input-lt-value');
  const inputLtDuration = document.getElementById('input-lt-duration');
  const selectLtPosition = document.getElementById('select-lt-position');
  const inputLtColor = document.getElementById('input-lt-color');
  const noticeType = document.getElementById('select-notice-type');
  const messageZone = document.getElementById('select-message-zone');
  const noticeBody = document.getElementById('input-notice-body');
  const newNoticeField = document.getElementById('new-notice-field');
  const oldNoticeFields = document.getElementById('old-notice-fields');
  const customNoticeFields = document.getElementById('custom-notice-fields');
  const customHeading = document.getElementById('input-custom-heading');
  const customSubtitle = document.getElementById('input-custom-subtitle');

  const btnShowLowerthird = document.getElementById('btn-show-lowerthird');
  const btnQueueLowerthird = document.getElementById('btn-queue-lowerthird');
  const presetContainer = document.getElementById('preset-buttons-container');
  const graphicsQueueList = document.getElementById('graphics-queue-list');
  const btnClearQueue = document.getElementById('btn-clear-queue');
  const substitutionPlayers = document.getElementById('substitution-player-list');
  const substitutionFeedback = document.getElementById('substitution-feedback');
  const substitutionTeamSelect = document.getElementById('substitution-team');
  let substitutionTeams = {};

  function setSubstitutionFeedback(message, state = '') {
    substitutionFeedback.textContent = message;
    substitutionFeedback.classList.toggle('is-error', state === 'error');
    substitutionFeedback.classList.toggle('is-success', state === 'success');
    substitutionFeedback.classList.toggle('is-visible', !!message);
  }

  function init() {
    bindEvents();
    noticeType.dispatchEvent(new Event('change'));
    loadPresets();
    loadQueue();
    listenIpc();
    document.getElementById('btn-add-substitution-player').addEventListener('click', () => addSubstitutionPlayer());
    document.getElementById('btn-show-substitutions').addEventListener('click', showSubstitutions);
    document.getElementById('btn-hide-substitutions').addEventListener('click', hideSubstitutions);
    substitutionTeamSelect.addEventListener('change', () => substitutionTeamSelect.classList.remove('field-invalid'));
    addSubstitutionPlayer();
    document.getElementById('substitution-display-mode').addEventListener('change', updateSubstitutionPlayerFields);
    updateSubstitutionPlayerFields();
    window.bosAPI.graphics.getSubstitutions().then(state => {
      renderSubstitutionStatus(state);
    }).catch(() => {});
    window.bosAPI.graphics.onSubstitutionsChanged(renderSubstitutionStatus);
    document.addEventListener('slc:session-updated', event => populateSubstitutionTeams(event.detail));
    window.slcAPI.session.getState().then(state => populateSubstitutionTeams(state.activeSession)).catch(() => {});
    window.bosAPI.score.onTeamsUpdated(() => loadPresets());
  }

  function renderSubstitutionStatus(state) {
    const live = document.getElementById('substitution-live-status');
    const timer = document.getElementById('substitution-live-timer');
    live.textContent = state?.active ? 'ON AIR' : 'READY';
    live.classList.toggle('is-live', !!state?.active);
    timer.textContent = !state?.active ? 'READY'
      : Number(state.data?.duration) === 0 ? 'UNTIL HIDDEN'
        : `${Math.max(0, Number(state.remainingSeconds) || 0)}s REMAINING`;
  }

  function populateSubstitutionTeams(session) {
    substitutionTeams = session?.teams && typeof session.teams === 'object' ? session.teams : {};
    const previous = substitutionTeamSelect.value;
    substitutionTeamSelect.replaceChildren();
    const placeholder = document.createElement('option');
    placeholder.value = '';
    placeholder.textContent = Object.keys(substitutionTeams).length ? 'Choose a team…' : 'No active teams';
    substitutionTeamSelect.appendChild(placeholder);
    ['home', 'away'].forEach(side => {
      const rawTeam = substitutionTeams[side];
      if (!rawTeam) return;
      const team = typeof rawTeam === 'string' ? { name: rawTeam } : rawTeam;
      if (!team.name) return;
      const option = document.createElement('option');
      option.value = side;
      option.textContent = `${side.toUpperCase()} · ${team.name}`;
      substitutionTeamSelect.appendChild(option);
    });
    substitutionTeamSelect.disabled = substitutionTeamSelect.options.length < 2;
    if (previous && substitutionTeams[previous]) substitutionTeamSelect.value = previous;
  }

  function addSubstitutionPlayer() {
    if (substitutionPlayers.children.length >= 15) return;
    const row = document.createElement('div');
    row.className = 'substitution-pair-row';
    const makePlayer = (direction, label) => {
      const card = document.createElement('div');
      card.className = `substitution-player-card ${direction}`;
      const heading = document.createElement('strong');
      heading.textContent = label;
      const nameInput = document.createElement('input');
      nameInput.className = `styled-input substitution-${direction}-name`;
      nameInput.maxLength = 80;
      nameInput.placeholder = 'Player name';
      nameInput.setAttribute('aria-label', `${label} player name`);
      const numberInput = document.createElement('input');
      numberInput.className = `styled-input substitution-${direction}-number`;
      numberInput.maxLength = 8;
      numberInput.placeholder = 'Jersey #';
      numberInput.setAttribute('aria-label', `${label} jersey number`);
      card.append(heading, nameInput, numberInput);
      return card;
    };
    const outgoing = makePlayer('out', '↓  PLAYER SUBBING OUT');
    const incoming = makePlayer('in', '↑  PLAYER SUBBING IN');
    const exchange = document.createElement('div');
    exchange.className = 'substitution-pair-arrows';
    exchange.innerHTML = '<span class="sub-arrow out-arrow" aria-label="Player going off">↓</span><span class="sub-arrow in-arrow" aria-label="Player coming on">↑</span>';
    const remove = document.createElement('button');
    remove.type = 'button';
    remove.className = 'text-btn';
    remove.textContent = 'REMOVE';
    remove.addEventListener('click', () => {
      row.remove();
      if (!substitutionPlayers.children.length) addSubstitutionPlayer();
    });
    row.querySelectorAll('input').forEach(input => input.addEventListener('input', () => input.classList.remove('field-invalid')));
    row.append(outgoing, exchange, incoming, remove);
    substitutionPlayers.appendChild(row);
    updateSubstitutionPlayerFields();
  }

  function updateSubstitutionPlayerFields() {
    const mode = document.getElementById('substitution-display-mode').value;
    substitutionPlayers.querySelectorAll('.substitution-player-card').forEach(card => {
      card.classList.toggle('single-field', mode !== 'both');
      card.querySelector('.substitution-out-name, .substitution-in-name')?.classList.toggle('hidden', mode === 'number');
      card.querySelector('.substitution-out-number, .substitution-in-number')?.classList.toggle('hidden', mode === 'name');
    });
  }

  function getSubstitutionData() {
    const selectedTeam = substitutionTeams[substitutionTeamSelect.value];
    const team = typeof selectedTeam === 'string' ? { name: selectedTeam } : selectedTeam;
    const teamNameStyle = document.getElementById('substitution-team-name-style').value;
    const longName = team?.name || '';
    const shortName = team?.shortName || team?.short || longName.slice(0, 3).toUpperCase();
    return {
      team: teamNameStyle === 'short' ? shortName : longName,
      displayMode: document.getElementById('substitution-display-mode').value,
      remaining: document.getElementById('substitution-remaining').value,
      color: team?.primaryColor || team?.color || '#eab308',
      logo: team?.logo || '',
      position: document.getElementById('substitution-position').value,
      duration: Math.max(0, Math.min(3600, Number.parseInt(document.getElementById('substitution-duration').value, 10) || 0)),
      players: Array.from(substitutionPlayers.querySelectorAll('.substitution-pair-row')).flatMap(row => {
        const out = {
          direction: 'out',
          name: row.querySelector('.substitution-out-name').value.trim(),
          number: row.querySelector('.substitution-out-number').value.trim()
        };
        const incoming = {
          direction: 'in',
          name: row.querySelector('.substitution-in-name').value.trim(),
          number: row.querySelector('.substitution-in-number').value.trim()
        };
        return [out, incoming].filter(player => player.name || player.number);
      })
    };
  }

  async function showSubstitutions() {
    const data = getSubstitutionData();
    substitutionPlayers.querySelectorAll('.field-invalid').forEach(input => input.classList.remove('field-invalid'));
    substitutionTeamSelect.classList.remove('field-invalid');
    const incompletePair = Array.from(substitutionPlayers.querySelectorAll('.substitution-pair-row')).some(row => {
      const mode = document.getElementById('substitution-display-mode').value;
      const outName = row.querySelector('.substitution-out-name').value.trim();
      const outNumber = row.querySelector('.substitution-out-number').value.trim();
      const inName = row.querySelector('.substitution-in-name').value.trim();
      const inNumber = row.querySelector('.substitution-in-number').value.trim();
      const hasOut = mode === 'both' ? !!(outName && outNumber) : mode === 'number' ? !!outNumber : !!outName;
      const hasIn = mode === 'both' ? !!(inName && inNumber) : mode === 'number' ? !!inNumber : !!inName;
      if (!outName && !outNumber && !inName && !inNumber) return false;
      const markMissing = (direction, nameValue, numberValue) => {
        if (mode !== 'number' && (!nameValue || mode === 'both' && !numberValue)) row.querySelector(`.substitution-${direction}-name`).classList.add('field-invalid');
        if (mode !== 'name' && (!numberValue || mode === 'both' && !nameValue)) row.querySelector(`.substitution-${direction}-number`).classList.add('field-invalid');
      };
      if (!hasOut) markMissing('out', outName, outNumber);
      if (!hasIn) markMissing('in', inName, inNumber);
      return !hasOut || !hasIn;
    });
    if (incompletePair) {
      setSubstitutionFeedback('Complete both the outgoing and incoming player for each substitution.', 'error');
      return;
    }
    if (!data.team || !data.players.some(player => player.direction === 'in') || !data.players.some(player => player.direction === 'out')) {
      if (!data.team) substitutionTeamSelect.classList.add('field-invalid');
      setSubstitutionFeedback('Choose a team and enter at least one complete substitution.', 'error');
      return;
    }
    try {
      await window.bosAPI.graphics.showSubstitutions(data);
      setSubstitutionFeedback('Substitutions are live.', 'success');
    } catch (error) {
      setSubstitutionFeedback(error.message || 'Could not show substitutions.', 'error');
    }
  }

  async function hideSubstitutions() {
    try {
      await window.bosAPI.graphics.hideSubstitutions();
      setSubstitutionFeedback('Substitutions hidden.', 'success');
    } catch (error) {
      setSubstitutionFeedback(error.message || 'Could not hide substitutions.', 'error');
    }
  }

  function bindEvents() {
    noticeType.addEventListener('change', () => {
      const isNew = noticeType.value === 'new';
      const isCustom = noticeType.value === 'custom';
      newNoticeField.classList.toggle('hidden', !isNew);
      oldNoticeFields.classList.toggle('hidden', isNew || isCustom);
      customNoticeFields.classList.toggle('hidden', !isCustom);
    });
    btnShowLowerthird.addEventListener('click', () => {
      showCurrentMessage();
    });

    btnHideLowerthird.addEventListener('click', () => {
      window.bosAPI.graphics.hideLowerThird();
    });

    btnHideTopMessage.addEventListener('click', () => {
      window.bosAPI.graphics.hideTopMessage();
    });

    btnQueueLowerthird.addEventListener('click', () => {
      const item = getFormData();
      window.bosAPI.graphics.enqueue(item);
    });

    btnClearQueue.addEventListener('click', () => {
      window.bosAPI.graphics.clearQueue();
    });

    document.getElementById('btn-edit-quick-messages').addEventListener('click', () => {
      document.getElementById('btn-open-settings').click();
      document.querySelector('.tab-btn[data-tab="tab-messages"]')?.click();
    });

  }

  function getFormData() {
    const type = noticeType.value;
    const isNew = type === 'new';
    const isCustom = type === 'custom';
    const zone = messageZone.value;
    return {
      noticeType: type,
      body: isNew ? noticeBody.value.trim() : '',
      title: isNew ? '' : isCustom
        ? (customHeading.value.trim() || 'MESSAGE')
        : (inputLtTitle.value.trim() || 'MESSAGE'),
      subtitle: isCustom ? customSubtitle.value.trim() : inputLtSubtitle.value.trim(),
      value: isCustom ? '' : inputLtValue.value.trim(),
      duration: Math.max(0, parseInt(inputLtDuration.value, 10) || 0),
      position: zone === 'top' ? `top-${selectLtPosition.value.replace('bottom-', '')}` : selectLtPosition.value,
      style: 'standard',
      color: inputLtColor.value || '#eab308'
    };
  }

  function showCurrentMessage() {
    const data = getFormData();
    if (data.noticeType === 'new' && !data.body) return;
    if (data.noticeType === 'custom' && data.title === 'MESSAGE' && !data.subtitle) return;
    if (messageZone.value === 'top') {
      window.bosAPI.graphics.showTopMessage(data);
    } else {
      window.bosAPI.graphics.showLowerThird(data);
    }
  }

  async function loadPresets() {
    try {
      const presets = await window.bosAPI.graphics.getPresets();
      presetContainer.innerHTML = '';
      presets.forEach(p => {
        const btn = document.createElement('button');
        btn.className = 'preset-btn';
        const title = document.createElement('span');
        title.className = 'preset-title';
        title.textContent = p.buttonTitle || p.title;
        const subtitle = document.createElement('span');
        subtitle.className = 'preset-sub';
        subtitle.textContent = p.subtitle || '';
        btn.append(title, subtitle);
        btn.addEventListener('click', () => {
          inputLtTitle.value = p.title;
          inputLtSubtitle.value = p.subtitle || '';
          inputLtDuration.value = p.duration;
          if (p.position) {
            const isTopPosition = p.position.startsWith('top-');
            messageZone.value = isTopPosition ? 'top' : 'bottom';
            selectLtPosition.value = `bottom-${p.position.replace(/^(top|bottom)-/, '')}`;
          }
          // Immediately show preset on air
          const data = {
            title: p.title,
            subtitle: p.subtitle,
            duration: p.duration,
            style: 'standard',
            noticeType: 'old',
            position: p.position || (messageZone.value === 'top' ? `top-${selectLtPosition.value.replace('bottom-', '')}` : selectLtPosition.value),
            color: p.color || inputLtColor.value || '#eab308'
          };
          noticeType.value = 'old';
          noticeType.dispatchEvent(new Event('change'));
          inputLtTitle.value = p.title;
          inputLtSubtitle.value = p.subtitle || '';
          if (data.position.startsWith('top-')) window.bosAPI.graphics.showTopMessage(data);
          else window.bosAPI.graphics.showLowerThird(data);
        });
        presetContainer.appendChild(btn);
      });
    } catch (e) {
      console.error('Error loading presets:', e);
    }
  }

  async function loadQueue() {
    try {
      const queueState = await window.bosAPI.graphics.getQueue();
      renderQueue(queueState);
    } catch (e) {
      console.error('Error loading queue:', e);
    }
  }

  function renderQueue(queueState) {
    if (!queueState) return;

    // Active graphic
    if (queueState.active) {
      activeGraphicCard.classList.add('on-air');
      activeLtTitle.textContent = queueState.active.title;
      activeLtTimer.textContent = queueState.active.duration > 0
        ? `${String(queueState.active.remainingSeconds).padStart(2, '0')}s REMAINING`
        : 'ON AIR UNTIL HIDDEN';
    } else {
      activeGraphicCard.classList.remove('on-air');
      activeLtTitle.textContent = 'NO GRAPHIC ON AIR';
      activeLtTimer.textContent = 'READY';
    }

    const activeTop = queueState.activeTop;
    if (activeTop) {
      activeTopGraphicCard.classList.add('on-air');
      activeTopTitle.textContent = `TOP: ${activeTop.title}`;
      activeTopTimer.textContent = activeTop.duration > 0
        ? `${String(activeTop.remainingSeconds).padStart(2, '0')}s REMAINING`
        : 'ON AIR UNTIL HIDDEN';
    } else {
      activeTopGraphicCard.classList.remove('on-air');
      activeTopTitle.textContent = 'NO TOP MESSAGE ON AIR';
      activeTopTimer.textContent = 'READY';
    }

    // Queued items
    const queued = queueState.queued || [];
    if (queued.length === 0) {
      graphicsQueueList.innerHTML = '<div class="empty-queue-hint">Queue is empty</div>';
      return;
    }

    graphicsQueueList.innerHTML = '';
    queued.forEach((item, idx) => {
      const div = document.createElement('div');
      div.className = 'queue-item';
      const details = document.createElement('div');
      const title = document.createElement('strong');
      title.style.color = '#ffffff';
      title.textContent = `${idx + 1}. ${item.title}`;
      const subtitle = document.createElement('span');
      subtitle.style.color = 'var(--text-dim)';
      subtitle.style.marginLeft = '8px';
      subtitle.style.fontSize = '11px';
      subtitle.textContent = `${item.subtitle || ''} (${item.duration}s)`;
      details.append(title, subtitle);
      const removeButton = document.createElement('button');
      removeButton.className = 'queue-remove-btn';
      removeButton.title = 'Remove';
      removeButton.textContent = '✕';
      removeButton.addEventListener('click', () => {
        window.bosAPI.graphics.removeFromQueue(item.id);
      });
      div.append(details, removeButton);
      graphicsQueueList.appendChild(div);
    });
  }

  function listenIpc() {
    window.bosAPI.graphics.onQueueUpdated((queueState) => {
      renderQueue(queueState);
    });
  }

  return { init, showCurrentMessage, refreshPresets: loadPresets };
})();
