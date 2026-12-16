const fs = require('fs');
const path = require('path');
const EventEmitter = require('events');

const CURRENT_SCHEMA_VERSION = 2;

function resolveAppRoot() {
  if (process.env.SLC_APP_ROOT && fs.existsSync(process.env.SLC_APP_ROOT)) {
    return path.resolve(process.env.SLC_APP_ROOT);
  }
  if (process.env.PORTABLE_EXECUTABLE_DIR && fs.existsSync(path.join(process.env.PORTABLE_EXECUTABLE_DIR, 'config'))) {
    return path.resolve(process.env.PORTABLE_EXECUTABLE_DIR);
  }
  return path.resolve(__dirname, '..');
}

function isPlainObject(value) {
  return !!value && typeof value === 'object' && !Array.isArray(value);
}

function deepMergeDefaults(target, defaults) {
  const result = isPlainObject(target) ? { ...target } : {};
  for (const [key, value] of Object.entries(defaults)) {
    if (result[key] === undefined) {
      result[key] = JSON.parse(JSON.stringify(value));
    } else if (isPlainObject(value) && isPlainObject(result[key])) {
      result[key] = deepMergeDefaults(result[key], value);
    }
  }
  return result;
}

function atomicWriteJson(filePath, data, createBackup = true) {
  const dir = path.dirname(filePath);
  if (!fs.existsSync(dir)) {
    fs.mkdirSync(dir, { recursive: true });
  }
  if (createBackup && fs.existsSync(filePath)) {
    const bakPath = `${filePath}.bak`;
    const bakTmp = `${bakPath}.tmp`;
    try {
      fs.copyFileSync(filePath, bakTmp);
      fs.renameSync(bakTmp, bakPath);
    } catch (_) {
      try { if (fs.existsSync(bakTmp)) fs.unlinkSync(bakTmp); } catch (_) {}
    }
  }
  const tmpPath = `${filePath}.tmp`;
  fs.writeFileSync(tmpPath, JSON.stringify(data, null, 2), 'utf8');
  fs.renameSync(tmpPath, filePath);
}

function buildDefaultBosConfig() {
  return {
    schemaVersion: CURRENT_SCHEMA_VERSION,
    obs: { host: 'localhost', port: 4455, password: '', autoReconnect: true, reconnectIntervalMs: 3000 },
    ui: {
      theme: 'dark',
      compactDensity: true
    },
    teams: {
      home: { name: 'GARNET', short: 'GAR', color: '#e11d48', secondaryColor: '#7f1d1d', textColor: '#ffffff', hotkey: 'KeyG', score: 0 },
      away: { name: 'TOPAZ', short: 'TOP', color: '#eab308', secondaryColor: '#713f12', textColor: '#0f172a', hotkey: 'KeyT', score: 0 },
      houses: {
        garnet: { name: 'GARNET', short: 'GAR', color: '#e11d48', secondaryColor: '#7f1d1d', textColor: '#ffffff' },
        emerald: { name: 'EMERALD', short: 'EME', color: '#10b981', secondaryColor: '#064e3b', textColor: '#052e16' },
        topaz: { name: 'TOPAZ', short: 'TOP', color: '#eab308', secondaryColor: '#713f12', textColor: '#0f172a' }
      }
    },
    scenes: { liveScene: 'LIVE', replayScene: 'REPLAY', graphicsScene: 'GRAPHICS', replayMediaSource: 'Replay Video' },
    replay: {
      enabled: true,
      hotkeyName: 'ReplayBuffer.Save',
      contextName: 'test1 - Source Record',
      captureSources: [
        { id: 'main', name: 'Main Program', enabled: true, hotkeyName: '', contextName: '' },
        { id: 'cam1', name: 'Camera 1', enabled: false, hotkeyName: '', contextName: '' },
        { id: 'cam2', name: 'Camera 2', enabled: false, hotkeyName: '', contextName: '' }
      ]
    },
    graphics: {
      host: '127.0.0.1',
      lanAccessEnabled: false,
      allowedClients: [],
      httpPort: 8088,
      wsPort: 8088,
      defaultLowerThirdDuration: 5,
      animationStyle: 'slide-in',
      lowerThirdColor: '#eab308',
      remoteImmediateScore: false,
      remotePasswordRequired: true,
      remoteImmediateSubstitutions: false,
      remoteSubstitutionApprover: 'operator',
      centerScorebugDelayMs: 500,
      scorebug: {
        collapsedWidth: 340,
        collapsedHeight: 38,
        expandedWidth: 540,
        expandedHeight: 80,
        showLogosCollapsed: true
      },
      centerScorecard: {
        heading: '',
        showCompetitionHeading: true
      },
      animations: {
        enabled: true,
        transitionMs: 320,
        scorePopMs: 280
      },
      timeoutMessage: {
        enabled: true,
        autoDismissOnExpire: false,
        autoHideOnResume: false,
        showCountdown: true,
        useFullName: false,
        position: 'bottom-center',
        animation: 'slide-in'
      }
    },
    transitions: { defaultTransition: 'Fade', durationMs: 300 },
    match: {
      timerMode: 'stopwatch',
      additionalTimeMode: 'automatic',
      bestOfSets: 3,
      completedSets: [],
      homeSetsWon: 0,
      awaySetsWon: 0,
      periodLabel: '1st Half',
      regulationMinutes: 90,
      offenseSeconds: 24,
      offenseTimerSeconds: 24
    },
    hotkeys: {
      garnetGoal: 'KeyG',
      topazGoal: 'KeyT',
      quickReplay: 'KeyR',
      returnLive: 'KeyL',
      underReview: 'KeyU',
      hideLowerThird: 'KeyB',
      clockToggle: 'Space',
      sequencePrevious: 'BracketLeft',
      sequenceNext: 'BracketRight',
      keybindings: {
        homeScore: 'KeyH',
        awayScore: 'KeyA',
        undo: 'Ctrl+KeyZ',
        clockToggle: 'Space',
        quickReplay: 'KeyR',
        returnLive: 'KeyL',
        underReview: 'KeyU',
        hideBottomMessage: 'KeyB'
      }
    },
    goalWorkflow: {
      showGoalAnimation: true,
      goalAnimationDuration: 3.0,
      celebrationDurationSeconds: 3.0,
      captureReplayOnGoal: false,
      replaySourceId: '',
      homeGoalActionLabel: 'GOAL',
      awayGoalActionLabel: 'GOAL',
      autoReturnLive: true
    }
  };
}

class ConfigManager extends EventEmitter {
  constructor(configPath, options = {}) {
    super();
    const appRoot = resolveAppRoot();
    this.configPath = configPath || path.join(appRoot, 'config', 'bos.json');
    this.configDir = options.configDir || path.dirname(this.configPath);
    this.subConfigs = new Map();
    this.loadWarning = null;
    this.config = this.load();
  }

  load() {
    const defaults = buildDefaultBosConfig();
    try {
      if (fs.existsSync(this.configPath)) {
        const data = fs.readFileSync(this.configPath, 'utf8');
        const parsed = JSON.parse(data);
        const existingVersion = Number(parsed.schemaVersion) || 1;
        const merged = deepMergeDefaults(parsed, defaults);
        merged.schemaVersion = CURRENT_SCHEMA_VERSION;
        if (existingVersion < CURRENT_SCHEMA_VERSION) {
          const backupPath = `${this.configPath}.v${existingVersion}.bak`;
          if (!fs.existsSync(backupPath)) {
            try { fs.copyFileSync(this.configPath, backupPath); } catch (_) {}
          }
          // Preserve explicit custom hideLowerThird if already set, while adding new defaults
          this.config = merged;
          this.save();
          return this.config;
        }
        this.config = merged;
        return this.config;
      }
    } catch (err) {
      console.error('[ConfigManager] Failed to read config:', err);
      this.loadWarning = err.message;
      try {
        if (fs.existsSync(this.configPath)) {
          const stamp = new Date().toISOString().replace(/[:.]/g, '-');
          fs.copyFileSync(this.configPath, `${this.configPath}.corrupt-${stamp}`);
        }
      } catch (_) {}
    }
    this.config = defaults;
    return this.config;
  }

  get(key) {
    if (!key) return this.config;
    return key.split('.').reduce((obj, k) => (obj && obj[k] !== undefined) ? obj[k] : undefined, this.config);
  }

  set(key, value) {
    const keys = key.split('.');
    let target = this.config;
    for (let i = 0; i < keys.length - 1; i++) {
      if (!target[keys[i]] || typeof target[keys[i]] !== 'object') target[keys[i]] = {};
      target = target[keys[i]];
    }
    target[keys[keys.length - 1]] = value;
    this.save();
    this.emit('changed', { key, value, config: this.config });
  }

  updateAll(newConfig) {
    this.config = deepMergeDefaults({ ...this.config, ...newConfig, schemaVersion: CURRENT_SCHEMA_VERSION }, buildDefaultBosConfig());
    this.save();
    this.emit('changed', { key: '*', value: this.config, config: this.config });
  }

  save() {
    try {
      atomicWriteJson(this.configPath, this.config, true);
      return true;
    } catch (err) {
      console.error('[ConfigManager] Failed to save config:', err);
      return false;
    }
  }

  _subConfigPath(relativeName) {
    const resolved = path.resolve(this.configDir, relativeName);
    const base = path.resolve(this.configDir);
    if (!resolved.startsWith(`${base}${path.sep}`) && resolved !== base) {
      throw new Error(`Invalid sub-config path: ${relativeName}`);
    }
    return resolved;
  }

  getSubConfig(relativeName, fallback = {}) {
    if (this.subConfigs.has(relativeName)) {
      return JSON.parse(JSON.stringify(this.subConfigs.get(relativeName)));
    }
    const targetPath = this._subConfigPath(relativeName);
    let data = null;
    if (fs.existsSync(targetPath)) {
      try {
        data = JSON.parse(fs.readFileSync(targetPath, 'utf8'));
      } catch (err) {
        console.warn(`[ConfigManager] Failed to parse ${relativeName}:`, err.message);
      }
    }
    const merged = isPlainObject(fallback) ? deepMergeDefaults(data || {}, fallback) : (data ?? fallback);
    this.subConfigs.set(relativeName, merged);
    return JSON.parse(JSON.stringify(merged));
  }

  saveSubConfig(relativeName, data) {
    const targetPath = this._subConfigPath(relativeName);
    const cloned = JSON.parse(JSON.stringify(data));
    atomicWriteJson(targetPath, cloned, true);
    this.subConfigs.set(relativeName, cloned);
    this.emit('subConfigChanged', { name: relativeName, data: cloned });
    return JSON.parse(JSON.stringify(cloned));
  }
}

ConfigManager.CURRENT_SCHEMA_VERSION = CURRENT_SCHEMA_VERSION;
ConfigManager.atomicWriteJson = atomicWriteJson;
ConfigManager.deepMergeDefaults = deepMergeDefaults;
module.exports = ConfigManager;
