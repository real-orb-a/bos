// Settings & Configuration Management Module
window.SettingsModule = (function() {
  const modal = document.getElementById('settings-modal');
  const btnOpen = document.getElementById('btn-open-settings');
  const btnClose = document.getElementById('btn-close-settings');
  const btnCancel = document.getElementById('btn-cancel-settings');
  const btnSave = document.getElementById('btn-save-settings');

  const tabButtons = modal.querySelectorAll('.tab-btn');
  const tabPanes = modal.querySelectorAll('.tab-pane');

  // OBS + Source Record inputs
  const cfgObsHost = document.getElementById('cfg-obs-host');
  const cfgObsPort = document.getElementById('cfg-obs-port');
  const cfgObsPassword = document.getElementById('cfg-obs-password');
  const cfgSceneLive = document.getElementById('cfg-scene-live');
  const cfgSceneReplay = document.getElementById('cfg-scene-replay');
  const cfgMediaSource = document.getElementById('cfg-media-source');
  const cfgReplayEnabled = document.getElementById('cfg-replay-enabled');
  const cfgReplaySources = document.getElementById('cfg-replay-sources');
  const btnAddReplaySource = document.getElementById('btn-add-replay-source');

  const cfgHomeGoalAction = document.getElementById('cfg-home-goal-action');
  const cfgAwayGoalAction = document.getElementById('cfg-away-goal-action');

  // Goal workflow
  const cfgGoalAnim = document.getElementById('cfg-goal-anim');
  const cfgCelebrationDur = document.getElementById('cfg-celebration-dur');
  const cfgCaptureReplay = document.getElementById('cfg-capture-replay');
  const cfgReplaySourceId = document.getElementById('cfg-replay-source-id');
  const cfgTheme = document.getElementById('cfg-theme');
  const quickMessageEditor = document.getElementById('quick-message-editor');
  const quickMessageStatus = document.getElementById('quick-message-save-status');

  function init() {
    cfgTheme.value = localStorage.getItem('slc-theme') || 'dark';
    applyTheme(cfgTheme.value);
    cfgTheme.addEventListener('change', () => applyTheme(cfgTheme.value));
    bindEvents();
  }

  function applyTheme(theme) {
    const selected = theme === 'light' ? 'light' : 'dark';
    document.body.classList.toggle('theme-light', selected === 'light');
    document.body.classList.toggle('theme-dark', selected === 'dark');
    localStorage.setItem('slc-theme', selected);
  }

  function bindEvents() {
    btnOpen.addEventListener('click', () => {
      loadFormData();
      modal.classList.remove('hidden');
    });

    btnClose.addEventListener('click', () => {
      modal.classList.add('hidden');
    });

    btnCancel.addEventListener('click', () => {
      modal.classList.add('hidden');
    });

    tabButtons.forEach(btn => {
      btn.addEventListener('click', () => {
        tabButtons.forEach(b => b.classList.remove('active'));
        tabPanes.forEach(p => p.classList.remove('active'));

        btn.classList.add('active');
        const targetPane = document.getElementById(btn.dataset.tab);
        if (targetPane) targetPane.classList.add('active');
      });
    });

    btnSave.addEventListener('click', () => {
      saveFormData();
    });

    btnAddReplaySource.addEventListener('click', () => {
      const sources = collectReplaySources();
      const usedIds = new Set(sources.map(source => source.id));
      let nextNumber = sources.length + 1;
      while (usedIds.has(`camera-${nextNumber}`)) nextNumber++;
      sources.push({
        id: `camera-${nextNumber}`,
        name: `Camera ${nextNumber}`,
        enabled: true,
        hotkeyName: '',
        contextName: ''
      });
      renderReplaySources(sources);
    });

    document.getElementById('btn-add-quick-message').addEventListener('click', () => {
      const presets = collectQuickMessages();
      presets.push({ id: `message-${crypto.randomUUID()}`, title: 'NEW MESSAGE', subtitle: '', duration: 5, position: 'bottom-left', color: '#eab308' });
      renderQuickMessages(presets);
      quickMessageEditor.lastElementChild?.scrollIntoView({ block: 'nearest' });
    });
    document.getElementById('btn-save-quick-messages').addEventListener('click', saveQuickMessages);

  }

  async function loadFormData() {
    try {
      cfgTheme.value = localStorage.getItem('slc-theme') || 'dark';
      await loadQuickMessages();
      applyTheme(cfgTheme.value);
      const config = await window.bosAPI.config.get();
      if (!config) return;

      if (config.obs) {
        cfgObsHost.value = config.obs.host || 'localhost';
        cfgObsPort.value = config.obs.port || 4455;
        cfgObsPassword.value = config.obs.password || '';
      }

      if (config.scenes) {
        cfgSceneLive.value = config.scenes.liveScene || 'LIVE';
        cfgSceneReplay.value = config.scenes.replayScene || 'REPLAY';
        cfgMediaSource.value = config.scenes.replayMediaSource || 'Replay Video';
      }

      if (config.replay) {
        cfgReplayEnabled.checked = config.replay.enabled !== false;
        renderReplaySources(config.replay.captureSources || []);
      }

      if (config.goalWorkflow) {
        cfgGoalAnim.checked = !!config.goalWorkflow.showGoalAnimation;
        cfgCelebrationDur.value = config.goalWorkflow.celebrationDurationSeconds || 3.0;
        cfgCaptureReplay.checked = !!config.goalWorkflow.captureReplayOnGoal;
        cfgReplaySourceId.value = config.goalWorkflow.replaySourceId || '';
        cfgHomeGoalAction.value = config.goalWorkflow.homeGoalActionLabel || 'GOAL';
        cfgAwayGoalAction.value = config.goalWorkflow.awayGoalActionLabel || 'GOAL';
      }
    } catch (e) {
      console.error('Failed to load settings:', e);
    }
  }

  async function loadQuickMessages() {
    try {
      renderQuickMessages(await window.bosAPI.graphics.getCustomPresets());
      quickMessageStatus.textContent = '';
    } catch (error) {
      quickMessageStatus.textContent = `Could not load quick messages: ${error.message}`;
    }
  }

  function renderQuickMessages(presets) {
    quickMessageEditor.replaceChildren();
    presets.forEach(preset => {
      const row = document.createElement('section');
      row.className = 'quick-message-row';
      row.dataset.id = preset.id;
      const field = (labelText, type, value, key, options = {}) => {
        const label = document.createElement('label');
        label.textContent = labelText;
        const input = document.createElement(type === 'select' ? 'select' : 'input');
        if (type !== 'select') input.type = type;
        input.dataset.field = key;
        if (type === 'select') {
          [['bottom-left', 'Bottom left'], ['bottom-center', 'Bottom centre'], ['bottom-right', 'Bottom right'], ['top-left', 'Top left'], ['top-center', 'Top centre'], ['top-right', 'Top right']].forEach(([v, title]) => {
            const option = document.createElement('option'); option.value = v; option.textContent = title; input.appendChild(option);
          });
        }
        input.value = value ?? options.fallback ?? '';
        if (options.min !== undefined) input.min = options.min;
        if (options.max !== undefined) input.max = options.max;
        if (options.step !== undefined) input.step = options.step;
        label.appendChild(input);
        return label;
      };
      row.append(
        field('BUTTON LABEL', 'text', preset.buttonTitle || preset.title, 'buttonTitle'),
        field('HEADING', 'text', preset.title, 'title'),
        field('BODY / SUBTITLE', 'text', preset.subtitle, 'subtitle'),
        field('SECONDS (0 = PERSISTENT)', 'number', preset.duration, 'duration', { min: 0, max: 3600, step: 1 }),
        field('POSITION', 'select', preset.position || 'bottom-left', 'position'),
        field('ACCENT', 'color', preset.color || '#eab308', 'color')
      );
      const actions = document.createElement('div'); actions.className = 'quick-message-row-actions';
      const duplicate = document.createElement('button'); duplicate.type = 'button'; duplicate.className = 'text-btn'; duplicate.textContent = 'DUPLICATE';
      duplicate.addEventListener('click', () => {
        const current = collectQuickMessages();
        const copy = current.find(item => item.id === row.dataset.id);
        if (copy) current.splice(current.indexOf(copy) + 1, 0, { ...copy, id: `message-${crypto.randomUUID()}`, buttonTitle: `${copy.buttonTitle} COPY` });
        renderQuickMessages(current);
      });
      const remove = document.createElement('button'); remove.type = 'button'; remove.className = 'text-btn'; remove.textContent = 'DELETE';
      remove.addEventListener('click', () => row.remove());
      actions.append(duplicate, remove); row.appendChild(actions); quickMessageEditor.appendChild(row);
    });
  }

  function collectQuickMessages() {
    return Array.from(quickMessageEditor.querySelectorAll('.quick-message-row')).map(row => {
      const value = key => row.querySelector(`[data-field="${key}"]`).value;
      return {
        id: row.dataset.id,
        buttonTitle: value('buttonTitle').trim(),
        title: value('title').trim(),
        subtitle: value('subtitle').trim(),
        duration: Number(value('duration')),
        position: value('position'),
        color: value('color')
      };
    });
  }

  async function saveQuickMessages() {
    const saveButton = document.getElementById('btn-save-quick-messages');
    saveButton.disabled = true;
    quickMessageStatus.textContent = 'Saving…';
    try {
      await window.bosAPI.graphics.savePresets(collectQuickMessages());
      quickMessageStatus.textContent = 'Quick messages saved.';
      window.GraphicsModule?.refreshPresets();
    } catch (error) {
      quickMessageStatus.textContent = error.message || 'Could not save quick messages.';
    } finally {
      saveButton.disabled = false;
    }
  }

  async function saveFormData() {
    // Merge with the current replay config so changing the trigger settings doesn't
    // wipe the per-source hotkey definitions (replay.captureSources).
    const currentConfig = await window.bosAPI.config.get() || {};
    const currentReplay = currentConfig.replay || {};

    const newConfig = {
      obs: {
        host: cfgObsHost.value.trim(),
        port: parseInt(cfgObsPort.value, 10) || 4455,
        password: cfgObsPassword.value,
        autoReconnect: true,
        reconnectIntervalMs: 3000
      },
      scenes: {
        liveScene: cfgSceneLive.value.trim() || 'LIVE',
        replayScene: cfgSceneReplay.value.trim() || 'REPLAY',
        graphicsScene: 'GRAPHICS',
        replayMediaSource: cfgMediaSource.value.trim() || 'Replay Video'
      },
      replay: {
        ...currentReplay,
        enabled: cfgReplayEnabled.checked,
        captureSources: collectReplaySources()
      },
      goalWorkflow: {
        ...(currentConfig.goalWorkflow || {}),
        showGoalAnimation: cfgGoalAnim.checked,
        goalAnimationDuration: 3.0,
        celebrationDurationSeconds: parseFloat(cfgCelebrationDur.value) || 3.0,
        captureReplayOnGoal: cfgCaptureReplay.checked,
        replaySourceId: cfgReplaySourceId.value.trim(),
        homeGoalActionLabel: cfgHomeGoalAction.value.trim().toUpperCase() || 'GOAL',
        awayGoalActionLabel: cfgAwayGoalAction.value.trim().toUpperCase() || 'GOAL',
        autoReturnLive: true
      }
    };

    try {
      await window.bosAPI.config.updateAll(newConfig);
      window.goalActionLabels = {
        home: newConfig.goalWorkflow.homeGoalActionLabel,
        away: newConfig.goalWorkflow.awayGoalActionLabel
      };
      window.MatchModule.refreshGoalLabels();
      modal.classList.add('hidden');
      alert('Settings saved successfully!');
    } catch (e) {
      console.error('Failed to save settings:', e);
      alert('Error saving settings: ' + e.message);
    }
  }

  function renderReplaySources(sources) {
    cfgReplaySources.innerHTML = '';
    if (!sources.length) {
      cfgReplaySources.innerHTML = '<div class="empty-queue-hint">No camera triggers configured.</div>';
      return;
    }

    sources.forEach((source, index) => {
      const row = document.createElement('div');
      row.className = 'replay-source-config-row';
      row.innerHTML = `
        <label>CAMERA ID<input type="text" data-field="id"></label>
        <label>DISPLAY NAME<input type="text" data-field="name"></label>
        <label>HOTKEY NAME<input type="text" data-field="hotkeyName" placeholder="ReplayBuffer.Save"></label>
        <label>CONTEXT NAME<input type="text" data-field="contextName" placeholder="OBS Source Record context"></label>
        <div class="replay-source-config-actions">
          <label class="replay-source-enabled"><input type="checkbox" data-field="enabled"> ENABLED</label>
          <button type="button" class="replay-source-remove">REMOVE</button>
        </div>
      `;
      row.querySelector('[data-field="id"]').value = source.id || '';
      row.querySelector('[data-field="name"]').value = source.name || '';
      row.querySelector('[data-field="hotkeyName"]').value = source.hotkeyName || '';
      row.querySelector('[data-field="contextName"]').value = source.contextName || '';
      row.querySelector('[data-field="enabled"]').checked = source.enabled !== false;
      row.querySelector('.replay-source-remove').addEventListener('click', () => {
        const currentSources = collectReplaySources();
        currentSources.splice(index, 1);
        renderReplaySources(currentSources);
      });
      cfgReplaySources.appendChild(row);
    });
  }

  function collectReplaySources() {
    return Array.from(cfgReplaySources.querySelectorAll('.replay-source-config-row'))
      .map(row => ({
        id: row.querySelector('[data-field="id"]').value.trim(),
        name: row.querySelector('[data-field="name"]').value.trim(),
        enabled: row.querySelector('[data-field="enabled"]').checked,
        hotkeyName: row.querySelector('[data-field="hotkeyName"]').value.trim(),
        contextName: row.querySelector('[data-field="contextName"]').value.trim()
      }))
      .filter(source => source.id && source.name);
  }

  return { init };
})();
