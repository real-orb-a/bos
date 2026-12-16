const { contextBridge, ipcRenderer } = require('electron');

const api = {
  // OBS
  obs: {
    connect: () => ipcRenderer.invoke('obs:connect'),
    disconnect: () => ipcRenderer.invoke('obs:disconnect'),
    getStatus: () => ipcRenderer.invoke('obs:getStatus'),
    getScenes: () => ipcRenderer.invoke('obs:getScenes'),
    switchScene: (name) => ipcRenderer.invoke('obs:switchScene', name),
    getTransitions: () => ipcRenderer.invoke('obs:getTransitions'),
    getCurrentTransition: () => ipcRenderer.invoke('obs:getCurrentTransition'),
    setTransition: (name) => ipcRenderer.invoke('obs:setTransition', name),
    setTransitionDuration: (ms) => ipcRenderer.invoke('obs:setTransitionDuration', ms),
    onStatusChanged: (callback) => {
      const cb = (_, data) => callback(data);
      ipcRenderer.on('obs:statusChanged', cb);
      return () => ipcRenderer.removeListener('obs:statusChanged', cb);
    },
    onSceneChanged: (callback) => {
      const cb = (_, data) => callback(data);
      ipcRenderer.on('obs:sceneChanged', cb);
      return () => ipcRenderer.removeListener('obs:sceneChanged', cb);
    },
    onPing: (callback) => {
      const cb = (_, data) => callback(data);
      ipcRenderer.on('obs:ping', cb);
      return () => ipcRenderer.removeListener('obs:ping', cb);
    }
  },

  // Match
  match: {
    getState: () => ipcRenderer.invoke('match:getState'),
    setState: (state) => ipcRenderer.invoke('match:setState', state),
    clockStart: () => ipcRenderer.invoke('match:clockStart'),
    clockPause: () => ipcRenderer.invoke('match:clockPause'),
    clockToggle: () => ipcRenderer.invoke('match:clockToggle'),
    clockReset: () => ipcRenderer.invoke('match:clockReset'),
    setClock: (data) => ipcRenderer.invoke('match:setClock', data),
    setOffenseClock: (data) => ipcRenderer.invoke('match:setOffenseClock', data),
    setOffenseClockEnabled: (enabled) => ipcRenderer.invoke('match:setOffenseClockEnabled', enabled),
    setOffenseTimer: (data) => ipcRenderer.invoke('match:setOffenseClock', data),
    setOffenseTime: (data) => ipcRenderer.invoke('match:setOffenseClock', data),
    startOffenseClock: () => ipcRenderer.invoke('match:startOffenseClock'),
    pauseOffenseClock: () => ipcRenderer.invoke('match:pauseOffenseClock'),
    toggleOffenseClock: () => ipcRenderer.invoke('match:toggleOffenseClock'),
    resetOffenseClock: () => ipcRenderer.invoke('match:resetOffenseClock'),
    getOffenseState: () => ipcRenderer.invoke('match:getOffenseState'),
    setStartTime: (seconds) => ipcRenderer.invoke('match:setStartTime', seconds),
    setTimerMode: (mode) => ipcRenderer.invoke('match:setTimerMode', mode),
      setAdditionalTimeMode: (mode) => ipcRenderer.invoke('match:setAdditionalTimeMode', mode),
      approveAdditionalTime: () => ipcRenderer.invoke('match:approveAdditionalTime'),
    setPeriod: (p) => ipcRenderer.invoke('match:setPeriod', p),
    setBestOfSets: (count) => ipcRenderer.invoke('match:setBestOfSets', count),
    adjustSetTally: (team, amount) => ipcRenderer.invoke('match:adjustSetTally', { team, amount }),
    completeSet: (winner) => ipcRenderer.invoke('match:completeSet', winner),
    removeCompletedSet: (setNumber) => ipcRenderer.invoke('match:removeCompletedSet', setNumber),
    resetSets: () => ipcRenderer.invoke('match:resetSets'),
    onSetsChanged: (callback) => {
      const cb = (_, data) => callback(data);
      ipcRenderer.on('match:setsChanged', cb);
      return () => ipcRenderer.removeListener('match:setsChanged', cb);
    },
    onClockTick: (callback) => {
      const cb = (_, data) => callback(data);
      ipcRenderer.on('match:clockTick', cb);
      return () => ipcRenderer.removeListener('match:clockTick', cb);
    },
    onOffenseTick: (callback) => {
      const cb = (_, data) => callback(data);
      ipcRenderer.on('match:offenseTick', cb);
      return () => ipcRenderer.removeListener('match:offenseTick', cb);
    },
    onClockChanged: (callback) => {
      const cb = (_, data) => callback(data);
      ipcRenderer.on('match:clockChanged', cb);
      return () => ipcRenderer.removeListener('match:clockChanged', cb);
    },
    onOffenseChanged: (callback) => {
      const cb = (_, data) => callback(data);
      ipcRenderer.on('match:offenseChanged', cb);
      return () => ipcRenderer.removeListener('match:offenseChanged', cb);
    },
    onStateChanged: (callback) => {
      const cb = (_, data) => callback(data);
      ipcRenderer.on('match:stateChanged', cb);
      return () => ipcRenderer.removeListener('match:stateChanged', cb);
    },
    onTempStateChanged: (callback) => {
      const cb = (_, data) => callback(data);
      ipcRenderer.on('match:tempStateChanged', cb);
      return () => ipcRenderer.removeListener('match:tempStateChanged', cb);
    }
  },

  // Score
  score: {
    get: () => ipcRenderer.invoke('score:get'),
    addHome: (amt) => ipcRenderer.invoke('score:addHome', amt),
    subtractHome: (amt) => ipcRenderer.invoke('score:subtractHome', amt),
    addAway: (amt) => ipcRenderer.invoke('score:addAway', amt),
    subtractAway: (amt) => ipcRenderer.invoke('score:subtractAway', amt),
    set: (scores) => ipcRenderer.invoke('score:set', scores),
    undo: () => ipcRenderer.invoke('score:undo'),
    reset: () => ipcRenderer.invoke('score:reset'),
    updateTeams: (data) => ipcRenderer.invoke('score:updateTeams', data),
    onChanged: (callback) => {
      const cb = (_, data) => callback(data);
      ipcRenderer.on('score:changed', cb);
      return () => ipcRenderer.removeListener('score:changed', cb);
    },
    onTeamsUpdated: (callback) => {
      const cb = (_, data) => callback(data);
      ipcRenderer.on('score:teamsUpdated', cb);
      return () => ipcRenderer.removeListener('score:teamsUpdated', cb);
    }
  },

  // Events
  events: {
    get: (limit) => ipcRenderer.invoke('events:get', limit),
    record: (type, details) => ipcRenderer.invoke('events:record', { type, details }),
    clear: () => ipcRenderer.invoke('events:clear'),
    onAdded: (callback) => {
      const cb = (_, data) => callback(data);
      ipcRenderer.on('events:added', cb);
      return () => ipcRenderer.removeListener('events:added', cb);
    },
    onCleared: (callback) => {
      const cb = () => callback();
      ipcRenderer.on('events:cleared', cb);
      return () => ipcRenderer.removeListener('events:cleared', cb);
    }
  },

  // Replay
  // Replay (Source Record capture trigger)
  replay: {
    getStatus: () => ipcRenderer.invoke('replay:getStatus'),
    capture: (options) => ipcRenderer.invoke('replay:capture', options),
    captureAll: () => ipcRenderer.invoke('replay:captureAll'),
    air: (clip) => ipcRenderer.invoke('replay:air', clip),
    stop: () => ipcRenderer.invoke('replay:stop'),
    onStateChanged: (callback) => {
      const cb = (_, data) => callback(data);
      ipcRenderer.on('replay:stateChanged', cb);
      return () => ipcRenderer.removeListener('replay:stateChanged', cb);
    }
  },

  // Graphics
  graphics: {
    showLowerThird: (data) => ipcRenderer.invoke('graphics:showLowerThird', data),
    hideLowerThird: () => ipcRenderer.invoke('graphics:hideLowerThird'),
    showTopMessage: (data) => ipcRenderer.invoke('graphics:showTopMessage', data),
    hideTopMessage: () => ipcRenderer.invoke('graphics:hideTopMessage'),
    showSubstitutions: (data) => ipcRenderer.invoke('graphics:showSubstitutions', data),
    hideSubstitutions: () => ipcRenderer.invoke('graphics:hideSubstitutions'),
    getSubstitutions: () => ipcRenderer.invoke('graphics:getSubstitutions'),
    onSubstitutionsChanged: (callback) => {
      const cb = (_, state) => callback(state);
      ipcRenderer.on('graphics:substitutionsChanged', cb);
      return () => ipcRenderer.removeListener('graphics:substitutionsChanged', cb);
    },
    getTopMessage: () => ipcRenderer.invoke('graphics:getTopMessage'),
    getPresets: () => ipcRenderer.invoke('graphics:getPresets'),
    getCustomPresets: () => ipcRenderer.invoke('graphics:getCustomPresets'),
    savePresets: (presets) => ipcRenderer.invoke('graphics:savePresets', presets),
    getQueue: () => ipcRenderer.invoke('graphics:getQueue'),
    enqueue: (item) => ipcRenderer.invoke('graphics:enqueue', item),
    dequeue: () => ipcRenderer.invoke('graphics:dequeue'),
    removeFromQueue: (id) => ipcRenderer.invoke('graphics:removeFromQueue', id),
    clearQueue: () => ipcRenderer.invoke('graphics:clearQueue'),
    triggerGoalAnimation: (team, options) => ipcRenderer.invoke('graphics:triggerGoalAnimation', { team, options }),
    triggerTransition: (data) => ipcRenderer.invoke('graphics:triggerTransition', data),
    getServerStatus: () => ipcRenderer.invoke('graphics:getServerStatus'),
    setServerPort: (port) => ipcRenderer.invoke('graphics:setServerPort', port),
    onServerStatusChanged: (callback) => {
      const cb = (_, status) => callback(status);
      ipcRenderer.on('graphics:serverStatusChanged', cb);
      return () => ipcRenderer.removeListener('graphics:serverStatusChanged', cb);
    },
    getScorebugVisible: () => ipcRenderer.invoke('graphics:getScorebugVisible'),
    setScorebugVisible: (visible) => ipcRenderer.invoke('graphics:setScorebugVisible', visible),
    setScorebugExpanded: (expanded) => ipcRenderer.invoke('graphics:setScorebugExpanded', expanded),
    setAthleticsRelayMode: mode => ipcRenderer.invoke('graphics:setAthleticsRelayMode', mode),
    transferAthleticsBaton: resultId => ipcRenderer.invoke('graphics:transferAthleticsBaton', resultId),
    getScreenCenterScorebugVisible: () =>
      ipcRenderer.invoke('graphics:getScreenCenterScorebugVisible'),
    setScreenCenterScorebugVisible: (visible) =>
      ipcRenderer.invoke('graphics:setScreenCenterScorebugVisible', visible),
    onScreenCenterScorebugChanged: (callback) => {
      const cb = (_, visible) => callback(visible);
      ipcRenderer.on('graphics:screenCenterScorebugChanged', cb);
      return () => ipcRenderer.removeListener('graphics:screenCenterScorebugChanged', cb);
    },
    onScorebugVisibilityChanged: (callback) => {
      const cb = (_, visible) => callback(visible);
      ipcRenderer.on('graphics:scorebugVisibilityChanged', cb);
      return () => ipcRenderer.removeListener('graphics:scorebugVisibilityChanged', cb);
    },
    getRemoteControlInfo: () => ipcRenderer.invoke('graphics:getRemoteControlInfo'),
    setRemoteControlPassword: (password) => ipcRenderer.invoke('graphics:setRemoteControlPassword', password),
    setRemotePasswordRequired: required => ipcRenderer.invoke('graphics:setRemotePasswordRequired', required),
    setRemoteImmediateScore: (enabled) => ipcRenderer.invoke('graphics:setRemoteImmediateScore', enabled),
    setRemoteSubstitutionApproval: options => ipcRenderer.invoke('graphics:setRemoteSubstitutionApproval', options),
    getRemoteScoreProposals: () => ipcRenderer.invoke('graphics:getRemoteScoreProposals'),
    approveRemoteScoreProposal: (id) => ipcRenderer.invoke('graphics:approveRemoteScoreProposal', id),
    rejectRemoteScoreProposal: (id) => ipcRenderer.invoke('graphics:rejectRemoteScoreProposal', id),
    onRemoteScoreProposalsChanged: (callback) => {
      const cb = (_, data) => callback(data);
      ipcRenderer.on('graphics:remoteScoreProposalsChanged', cb);
      return () => ipcRenderer.removeListener('graphics:remoteScoreProposalsChanged', cb);
    },
    getRemoteSubstitutionProposals: () => ipcRenderer.invoke('graphics:getRemoteSubstitutionProposals'),
    approveRemoteSubstitutionProposal: id => ipcRenderer.invoke('graphics:approveRemoteSubstitutionProposal', id),
    rejectRemoteSubstitutionProposal: id => ipcRenderer.invoke('graphics:rejectRemoteSubstitutionProposal', id),
    onRemoteSubstitutionProposalsChanged: callback => {
      const cb = (_, data) => callback(data);
      ipcRenderer.on('graphics:remoteSubstitutionProposalsChanged', cb);
      return () => ipcRenderer.removeListener('graphics:remoteSubstitutionProposalsChanged', cb);
    },
    onQueueUpdated: (callback) => {
      const cb = (_, data) => callback(data);
      ipcRenderer.on('graphics:queueUpdated', cb);
      return () => ipcRenderer.removeListener('graphics:queueUpdated', cb);
    }
  },

  // Goal Workflow
  workflow: {
    triggerGoal: (team, options) => ipcRenderer.invoke('goal:trigger', { team, options }),
    goToReplay: () => ipcRenderer.invoke('goal:goToReplay'),
    continueToLive: () => ipcRenderer.invoke('goal:continueToLive'),
    abort: () => ipcRenderer.invoke('goal:abort'),
    getStatus: () => ipcRenderer.invoke('goal:getStatus'),
    onStarted: (callback) => {
      const cb = (_, data) => callback(data);
      ipcRenderer.on('workflow:started', cb);
      return () => ipcRenderer.removeListener('workflow:started', cb);
    },
    onStep: (callback) => {
      const cb = (_, data) => callback(data);
      ipcRenderer.on('workflow:step', cb);
      return () => ipcRenderer.removeListener('workflow:step', cb);
    },
    onCompleted: (callback) => {
      const cb = (_, data) => callback(data);
      ipcRenderer.on('workflow:completed', cb);
      return () => ipcRenderer.removeListener('workflow:completed', cb);
    },
    onAborted: (callback) => {
      const cb = () => callback();
      ipcRenderer.on('workflow:aborted', cb);
      return () => ipcRenderer.removeListener('workflow:aborted', cb);
    }
  },

  // Emergency Safety Return to Live
  system: {
    emergencyAbort: () => ipcRenderer.invoke('system:emergencyAbort')
  },

  // Config
  config: {
    get: (key) => ipcRenderer.invoke('config:get', key),
    set: (key, value) => ipcRenderer.invoke('config:set', { key, value }),
    updateAll: (newConfig) => ipcRenderer.invoke('config:updateAll', newConfig)
  },

  teams: {
    getCatalog: () => ipcRenderer.invoke('teams:getCatalog')
  },

  session: {
    getState: () => ipcRenderer.invoke('session:getState'),
    create: (data) => ipcRenderer.invoke('session:create', data),
    activate: () => ipcRenderer.invoke('session:activate'),
    resume: () => ipcRenderer.invoke('session:resume'),
    discard: () => ipcRenderer.invoke('session:discard'),
    end: () => ipcRenderer.invoke('session:end'),
    addParticipant: input => ipcRenderer.invoke('session:addParticipant', input),
    updateCompetitionName: name => ipcRenderer.invoke('session:updateCompetitionName', name),
    removeParticipant: id => ipcRenderer.invoke('session:removeParticipant', id),
    setTeamLogo: (side, dataUrl) => ipcRenderer.invoke('session:setTeamLogo', { side, dataUrl }),
    addAthleticsHouse: (name) => ipcRenderer.invoke('session:addAthleticsHouse', { name }),
    setAthleticsHouseLogo: (houseId, dataUrl) =>
      ipcRenderer.invoke('session:setAthleticsHouseLogo', { houseId, dataUrl }),
    setAthleticsHouseRunners: (houseId, runners) =>
      ipcRenderer.invoke('session:setAthleticsHouseRunners', { houseId, runners }),
    updateSportState: patch => ipcRenderer.invoke('session:updateSportState', patch),
    applyScoreChange: (side, amount) => ipcRenderer.invoke('session:applyScoreChange', { side, amount }),
    setAthleticsEvent: input => ipcRenderer.invoke('session:setAthleticsEvent', input),
    setAthleticsDisplayMode: mode => ipcRenderer.invoke('session:setAthleticsDisplayMode', mode),
    setAthleticsLiveStandings: enabled => ipcRenderer.invoke('session:setAthleticsLiveStandings', enabled),
    reorderAthleticsResults: resultIds => ipcRenderer.invoke('session:reorderAthleticsResults', resultIds),
    updateAthleticsResult: input => ipcRenderer.invoke('session:updateAthleticsResult', input),
    recordAthleticsResult: input => ipcRenderer.invoke('session:recordAthleticsResult', input),
    removeAthleticsResult: resultId => ipcRenderer.invoke('session:removeAthleticsResult', resultId),
    getAthleticsStandings: () => ipcRenderer.invoke('session:getAthleticsStandings'),
    chooseReplayFile: () => ipcRenderer.invoke('replay:chooseFile'),
    onStorageError: (callback) => {
      const cb = (_, message) => callback(message);
      ipcRenderer.on('session:storageError', cb);
      return () => ipcRenderer.removeListener('session:storageError', cb);
    }
  }
};

contextBridge.exposeInMainWorld('slcAPI', api);
contextBridge.exposeInMainWorld('bosAPI', api);
