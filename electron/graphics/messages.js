const EventEmitter = require('events');
const fs = require('fs');
const path = require('path');

const DEFAULT_PRESETS = [
  { id: 'under_review', title: 'UNDER REVIEW', subtitle: 'DECISION PENDING', style: 'standard', duration: 6 },
  { id: 'goal_check', title: 'GOAL CHECK', subtitle: 'POSSIBLE OFFSIDE', style: 'standard', duration: 6 },
  { id: 'decision_confirmed', title: 'DECISION CONFIRMED', subtitle: 'GOAL AWARDED', style: 'standard', duration: 4 },
  { id: 'no_goal', title: 'NO GOAL', subtitle: 'DECISION OVERTURNED', style: 'standard', duration: 5 },
  { id: 'match_delayed', title: 'MATCH DELAYED', subtitle: 'WEATHER / SAFETY', style: 'standard', duration: 8 },
  { id: 'resuming_shortly', title: 'MATCH RESUMING SHORTLY', subtitle: 'PLAYERS ON PITCH', style: 'standard', duration: 6 },
  { id: 'technical_difficulty', title: 'TECHNICAL DIFFICULTY', subtitle: 'PLEASE STAND BY', style: 'standard', duration: 8 },
  { id: 'half_time', title: 'HALF TIME', subtitle: 'INTERVAL REPORT', style: 'standard', duration: 6 }
];
const DEFAULT_TIMEOUT_PRESETS = [
  { id: 'timeout_home', buttonTitle: 'TIMEOUT — {short}', title: 'TIMEOUT CALLED', subtitle: 'TIMEOUT CALLED BY {team}', style: 'standard', duration: 6, position: 'bottom-center', color: '' },
  { id: 'timeout_away', buttonTitle: 'TIMEOUT — {short}', title: 'TIMEOUT CALLED', subtitle: 'TIMEOUT CALLED BY {team}', style: 'standard', duration: 6, position: 'bottom-center', color: '' }
];

class MessagesManager extends EventEmitter {
  constructor(configManager) {
    super();
    this.queue = [];
    this.activeGraphic = null;
    this.activeTopGraphic = null;
    this.config = configManager;
    const fallback = { version: 1, presets: DEFAULT_PRESETS, timeoutPresets: DEFAULT_TIMEOUT_PRESETS };
    const saved = configManager?.getSubConfig('messages.json', fallback) || fallback;
    this.presets = this._normalizePresets(saved.presets || DEFAULT_PRESETS);
    this.timeoutPresets = this._normalizePresets(saved.timeoutPresets || DEFAULT_TIMEOUT_PRESETS);
    const filePath = configManager && path.join(configManager.configDir, 'messages.json');
    if (filePath && !fs.existsSync(filePath)) configManager.saveSubConfig('messages.json', { version: 1, presets: this.presets, timeoutPresets: this.timeoutPresets });
  }

  _normalizePresets(presets) {
    return presets.filter(p => p && typeof p === 'object').slice(0, 50).map((p, i) => ({
      id: typeof p.id === 'string' && /^[\w-]{1,64}$/.test(p.id) ? p.id : `message-${i + 1}`,
      buttonTitle: String(p.buttonTitle || p.title || 'MESSAGE').trim().slice(0, 80),
      title: String(p.title || 'MESSAGE').trim().slice(0, 140),
      subtitle: String(p.subtitle || '').trim().slice(0, 400),
      style: 'standard',
      duration: Number.isFinite(Number(p.duration)) ? Math.max(0, Math.min(3600, Number(p.duration))) : 5,
      position: ['bottom-left', 'bottom-center', 'bottom-right', 'top-left', 'top-center', 'top-right'].includes(p.position) ? p.position : 'bottom-left',
      color: typeof p.color === 'string' && /^#[\da-f]{6}$/i.test(p.color) ? p.color : ''
    }));
  }

  savePresets(presets) {
    if (!Array.isArray(presets) || presets.length > 50) throw new Error('Quick messages must be a list of up to 50 items.');
    if (presets.some(p => !p || typeof p.title !== 'string' || !p.title.trim() || !Number.isInteger(Number(p.duration)) || Number(p.duration) < 0 || Number(p.duration) > 3600)) {
      throw new Error('Each quick message needs a heading and a whole-number duration from 0 to 3600 seconds.');
    }
    const timeoutPresets = presets.filter(p => ['timeout_home', 'timeout_away'].includes(p?.id));
    const customPresets = presets.filter(p => !['timeout_home', 'timeout_away'].includes(p?.id));
    const nextTimeouts = this._normalizePresets(timeoutPresets);
    if (nextTimeouts.length !== 2 || !nextTimeouts.some(p => p.id === 'timeout_home') || !nextTimeouts.some(p => p.id === 'timeout_away')) {
      throw new Error('Both team timeout messages must remain in the quick message list.');
    }
    const next = this._normalizePresets(customPresets);
    if (next.length !== customPresets.length) throw new Error('Quick message list is invalid.');
    const ids = new Set();
    for (const preset of next) {
      if (ids.has(preset.id)) throw new Error('Quick message IDs must be unique.');
      ids.add(preset.id);
      if (!preset.title) throw new Error('Each quick message needs a heading.');
    }
    this.config.saveSubConfig('messages.json', { version: 1, presets: next, timeoutPresets: nextTimeouts });
    this.presets = next;
    this.timeoutPresets = nextTimeouts;
    this.emit('presetsChanged', this.getCustomPresets());
    this.emit('queueUpdated', this.getQueueState());
    return this.getCustomPresets();
  }

  getCustomPresets() { return [...this.presets, ...this.timeoutPresets].map(p => ({ ...p })); }

  getPresets(teams = {}) {
    const homeName = teams.home?.name || 'HOME';
    const awayName = teams.away?.name || 'AWAY';
    const timeoutPresets = [homeName, awayName].map((teamName, index) => {
      const team = teams[index === 0 ? 'home' : 'away'] || {};
      const template = this.timeoutPresets[index] || DEFAULT_TIMEOUT_PRESETS[index];
      return {
        ...template,
        id: `timeout_${index === 0 ? 'home' : 'away'}`,
        buttonTitle: template.buttonTitle.replaceAll('{short}', team.short || teamName).replaceAll('{team}', teamName),
        title: template.title,
        subtitle: template.subtitle.replaceAll('{short}', team.short || teamName).replaceAll('{team}', teamName),
        color: template.color || team.color || team.primaryColor || ''
      };
    });
    return [...this.presets, ...timeoutPresets];
  }

  enqueue(item) {
    const queueItem = {
      id: `q_${Date.now()}_${Math.random().toString(36).substring(2, 6)}`,
      noticeType: ['new', 'custom'].includes(item.noticeType) ? item.noticeType : 'old',
      body: item.body || '',
      title: item.title || 'MESSAGE',
      subtitle: item.subtitle || '',
      badge: item.badge || '',
      value: item.value || '',
      color: item.color || '',
      duration: Number.isFinite(Number(item.duration)) ? Math.max(0, Number(item.duration)) : 5,
      position: item.position || 'bottom-left',
      style: 'standard',
      timestamp: Date.now()
    };
    this.queue.push(queueItem);
    this.emit('queueUpdated', this.getQueueState());
    return queueItem;
  }

  dequeue() {
    if (this.queue.length === 0) return null;
    const item = this.queue.shift();
    this.emit('queueUpdated', this.getQueueState());
    return item;
  }

  removeItem(id) {
    this.queue = this.queue.filter(item => item.id !== id);
    this.emit('queueUpdated', this.getQueueState());
  }

  clearQueue() {
    this.queue = [];
    this.emit('queueUpdated', this.getQueueState());
  }

  getQueueState() {
    return {
      active: this.activeGraphic,
      activeTop: this.activeTopGraphic,
      queued: [...this.queue]
    };
  }
}

module.exports = MessagesManager;
