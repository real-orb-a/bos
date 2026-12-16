// Master App Coordinator Module
document.addEventListener('DOMContentLoaded', async () => {
  const graphicsPortBlocker = document.getElementById('graphics-port-blocker');
  const graphicsPortForm = document.getElementById('graphics-port-form');
  const graphicsPortInput = document.getElementById('graphics-port-input');
  const graphicsPortError = document.getElementById('graphics-port-error');
  const graphicsPortSubmit = document.getElementById('graphics-port-submit');
  const graphicsPortTitle = document.getElementById('graphics-port-title');
  const graphicsPortDescription = graphicsPortBlocker.querySelector('p');
  const graphicsPortAlert = graphicsPortBlocker.querySelector('.graphics-port-alert');
  const graphicsPortLabel = graphicsPortForm.querySelector('label');

  function updateGraphicsServerStatus(status) {
    if (!status) return;
    const blocked = status.state !== 'running';
    graphicsPortBlocker.classList.toggle('hidden', !blocked);
    if (!blocked) {
      graphicsPortError.textContent = '';
      return;
    }
    if (status.state === 'starting') {
      graphicsPortAlert.textContent = 'PLEASE WAIT · GRAPHICS SERVER';
      graphicsPortTitle.textContent = 'Starting the graphics server';
      graphicsPortDescription.textContent = 'The app will be ready as soon as the graphics server is online.';
      graphicsPortLabel.classList.add('hidden');
      graphicsPortInput.classList.add('hidden');
      graphicsPortSubmit.classList.add('hidden');
      graphicsPortError.textContent = '';
      return;
    }
    graphicsPortAlert.textContent = 'ACTION REQUIRED · GRAPHICS SERVER';
    graphicsPortTitle.textContent = status.state === 'port-conflict'
      ? 'The graphics port is unavailable'
      : 'The graphics server could not start';
    graphicsPortDescription.textContent = 'Choose a free port and reconnect. This is critical and must be resolved immediately before any other action can be taken.';
    graphicsPortLabel.classList.remove('hidden');
    graphicsPortInput.classList.remove('hidden');
    graphicsPortSubmit.classList.remove('hidden');
    graphicsPortInput.disabled = false;
    graphicsPortSubmit.disabled = false;
    if (!graphicsPortInput.value || Number(graphicsPortInput.value) === Number(status.port)) {
      graphicsPortInput.value = Number(status.port) < 65535 ? Number(status.port) + 1 : 8088;
    }
    graphicsPortError.textContent = status.error || '';
  }

  graphicsPortForm.addEventListener('submit', async event => {
    event.preventDefault();
    graphicsPortInput.disabled = true;
    graphicsPortSubmit.disabled = true;
    graphicsPortError.textContent = 'Checking port…';
    try {
      const status = await window.bosAPI.graphics.setServerPort(Number(graphicsPortInput.value));
      updateGraphicsServerStatus(status);
      if (status.state !== 'running') graphicsPortError.textContent = status.error || 'That port could not be opened. Try another port.';
    } catch (error) {
      graphicsPortInput.disabled = false;
      graphicsPortSubmit.disabled = false;
      graphicsPortError.textContent = error.message || 'Unable to start the graphics server.';
    }
  });
  window.bosAPI.graphics.onServerStatusChanged(updateGraphicsServerStatus);
  window.bosAPI.graphics.getServerStatus().then(updateGraphicsServerStatus).catch(error => {
    updateGraphicsServerStatus({ state: 'error', port: 8088, error: error.message });
  });

  const obsStatusIndicator = document.getElementById('obs-status-indicator');
  const obsLabel = document.getElementById('obs-label');
  const obsPing = document.getElementById('obs-ping');
  const btnObsReconnect = document.getElementById('btn-obs-reconnect');

  const currentSceneName = document.getElementById('current-scene-name');
  const currentTransitionInfo = document.getElementById('current-transition-info');
  const programStatusBadge = document.getElementById('program-status-badge');
  const programText = document.getElementById('program-text');

  const activeSequenceBar = document.getElementById('active-sequence-bar');
  const seqTitle = document.getElementById('seq-title');
  const seqStepPill = document.getElementById('seq-step-pill');
  const btnAbortSequence = document.getElementById('btn-abort-sequence');
  const btnContinueSequence = document.getElementById('btn-continue-sequence');
  let sequenceStep = null;

  const btnEmergencyAbort = document.getElementById('btn-emergency-abort');
  let liveSceneName = 'LIVE';
  let replaySceneName = 'REPLAY';

  // Preview Drawer
  const previewDrawerToggle = document.getElementById('preview-drawer-toggle');
  const previewDrawerBody = document.getElementById('preview-drawer-body');
  const btnToggleDrawer = document.getElementById('btn-toggle-drawer');

  // Initialize Submodules
  window.MatchModule.init();
  window.GraphicsModule.init();
  window.ReplayModule.init();
  window.SettingsModule.init();

  // Bind OBS controls
  btnObsReconnect.addEventListener('click', async () => {
    obsLabel.textContent = 'CONNECTING...';
    try {
      await window.bosAPI.obs.connect();
    } catch (e) {
      console.warn('Reconnect error:', e);
    }
  });

  // Emergency Return to Live (Section 27)
  btnEmergencyAbort.addEventListener('click', async () => {
    await window.bosAPI.system.emergencyAbort();
    updateProgramStatus('LIVE');
  });

  // Sequence Abort
  btnAbortSequence.addEventListener('click', async () => {
    btnAbortSequence.disabled = true;
    try {
      await window.bosAPI.workflow.abort();
    } catch (error) {
      window.alert(error.message);
    } finally {
      btnAbortSequence.disabled = false;
    }
  });

  btnContinueSequence.addEventListener('click', async () => {
    btnContinueSequence.disabled = true;
    try {
      if (sequenceStep === 'WAITING_FOR_REPLAY_OPT_IN') {
        await window.bosAPI.workflow.goToReplay();
      } else if (sequenceStep === 'WAITING_FOR_GO_AHEAD') {
        await window.bosAPI.workflow.continueToLive();
      }
    } catch (error) {
      window.alert(error.message);
    } finally {
      btnContinueSequence.disabled = false;
    }
  });

  // Preview Drawer Toggle
  previewDrawerToggle.addEventListener('click', () => {
    const isHidden = previewDrawerBody.classList.contains('hidden');
    if (isHidden) {
      previewDrawerBody.classList.remove('hidden');
      btnToggleDrawer.textContent = '▼ HIDE PREVIEWS';
    } else {
      previewDrawerBody.classList.add('hidden');
      btnToggleDrawer.textContent = '▲ SHOW PREVIEWS';
    }
  });

  // Initial OBS status
  try {
    const sceneConfig = await window.bosAPI.config.get('scenes');
    liveSceneName = sceneConfig.liveScene || liveSceneName;
    replaySceneName = sceneConfig.replayScene || replaySceneName;
    const status = await window.bosAPI.obs.getStatus();
    updateObsStatusUI(status);

    const currentTrans = await window.bosAPI.obs.getCurrentTransition();
    if (currentTrans) {
      currentTransitionInfo.textContent = `${currentTrans.name.toUpperCase()} (${currentTrans.duration}ms)`;
    }
  } catch (e) {
    console.error('Error fetching initial OBS status:', e);
  }

  // Listen to OBS Events
  window.bosAPI.obs.onStatusChanged((status) => {
    updateObsStatusUI(status);
  });

  window.bosAPI.obs.onSceneChanged((sceneName) => {
    currentSceneName.textContent = sceneName;
    if (sceneName === replaySceneName) {
      updateProgramStatus('REPLAY');
    } else if (sceneName === liveSceneName) {
      updateProgramStatus('LIVE');
    }
  });

  window.bosAPI.obs.onPing((latency) => {
    obsPing.textContent = `${latency} ms`;
  });

  // Workflow Events
  window.bosAPI.workflow.onStarted((wf) => {
    sequenceStep = null;
    activeSequenceBar.classList.remove('hidden');
    btnContinueSequence.classList.add('hidden');
    seqTitle.textContent = `AUTOMATED GOAL SEQUENCE: ${wf.team.toUpperCase()} GOAL`;
    seqStepPill.textContent = 'INITIATING';
    updateProgramStatus('GOAL');
  });

  window.bosAPI.workflow.onStep((data) => {
    sequenceStep = data.step;
    seqStepPill.textContent = data.step.replace(/_/g, ' ');
    const waitingForReplayChoice = data.step === 'WAITING_FOR_REPLAY_OPT_IN';
    const waitingToReturnLive = data.step === 'WAITING_FOR_GO_AHEAD';
    btnContinueSequence.textContent = waitingForReplayChoice ? 'GO TO REPLAY' : 'GO AHEAD → LIVE';
    btnContinueSequence.classList.toggle('hidden', !waitingForReplayChoice && !waitingToReturnLive);
  });

  window.bosAPI.workflow.onCompleted(() => {
    sequenceStep = null;
    activeSequenceBar.classList.add('hidden');
    btnContinueSequence.classList.add('hidden');
    updateProgramStatus('LIVE');
  });

  window.bosAPI.workflow.onAborted(() => {
    sequenceStep = null;
    activeSequenceBar.classList.add('hidden');
    btnContinueSequence.classList.add('hidden');
    updateProgramStatus('LIVE');
  });

  // Match Temp State
  window.bosAPI.match.onTempStateChanged((state) => {
    if (state.tempState === 'REPLAY' || state.tempState === 'SLOW_MOTION') {
      updateProgramStatus('REPLAY');
    } else if (state.tempState === 'GOAL') {
      updateProgramStatus('GOAL');
    } else if (state.tempState === 'NONE') {
      updateProgramStatus('LIVE');
    }
  });

  function updateObsStatusUI(status) {
    if (!status) return;

    if (status.connected) {
      obsStatusIndicator.className = 'obs-status-indicator connected';
      obsLabel.textContent = 'OBS CONNECTED';
      if (status.currentScene) {
        currentSceneName.textContent = status.currentScene;
      }
    } else if (status.connecting) {
      obsStatusIndicator.className = 'obs-status-indicator connecting';
      obsLabel.textContent = 'OBS CONNECTING...';
    } else {
      obsStatusIndicator.className = 'obs-status-indicator disconnected';
      obsLabel.textContent = 'OBS DISCONNECTED';
      obsPing.textContent = '-- ms';
    }
  }

  function updateProgramStatus(statusType) {
    programStatusBadge.className = 'program-monitor-badge';
    if (statusType === 'REPLAY') {
      programStatusBadge.classList.add('replay');
      programText.textContent = 'PROGRAM: REPLAY ON AIR';
    } else if (statusType === 'GOAL') {
      programStatusBadge.classList.add('goal');
      programText.textContent = 'PROGRAM: GOAL ANIMATION';
    } else {
      programText.textContent = 'PROGRAM: LIVE';
    }
  }

  // --- Keyboard Shortcuts (Section 28) ---
  const keyboardShortcutsReadyAt = Date.now() + 1500;
  window.addEventListener('keydown', (e) => {
    if (e.repeat || Date.now() < keyboardShortcutsReadyAt) return;

    // Avoid triggering when user is typing in an input
    const tag = e.target.tagName.toLowerCase();
    if (tag === 'input' || tag === 'textarea' || tag === 'select' || e.target.isContentEditable) {
      return;
    }

    if ((e.ctrlKey || e.metaKey) && e.code === 'KeyZ') {
      e.preventDefault();
      window.bosAPI.score.undo().catch(error => console.error('Score undo failed:', error));
      return;
    }

    const code = e.code;

    // Team-specific score keys (configured in Teams & Branding).
    if (window.MatchModule.handleGoalHotkey(code)) {
      e.preventDefault();
    }
    // R: Save Replay (trigger Source Record hotkey)
    else if (code === 'KeyR' && !e.defaultPrevented) {
      e.preventDefault();
      window.ReplayModule.doCapture({});
    }
    // L: Emergency Return to Live
    else if (code === 'KeyL' && !e.defaultPrevented) {
      e.preventDefault();
      window.bosAPI.system.emergencyAbort();
      updateProgramStatus('LIVE');
    }
    // U: Under Review (Quick)
    else if (code === 'KeyU' && !e.defaultPrevented) {
      e.preventDefault();
      window.bosAPI.graphics.showLowerThird({
        title: 'UNDER REVIEW',
        subtitle: 'DECISION PENDING',
        duration: 6,
        style: 'alert',
        position: 'bottom-left'
      });
    }
    // H: Home score shortcut (hide lower-third remains available by button)
    else if (code === 'KeyH' && !e.defaultPrevented) {
      e.preventDefault();
      window.bosAPI.score.addHome(1);
    }
    else if (code === 'KeyA' && !e.defaultPrevented) {
      e.preventDefault();
      window.bosAPI.score.addAway(1);
    }
    // Space: Start/Pause Match Clock
    else if (code === 'Space' && !e.defaultPrevented) {
      e.preventDefault();
      window.bosAPI.match.clockToggle();
    }
  });

  console.log('[SLC] App initialized and hotkeys registered.');
});
