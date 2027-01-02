/*
 * Efectos y música, hechos en el momento: no hay archivos que bajar.
 * Un juego puede cambiar cualquiera en sounds: { pop: './games/mi-juego/pop.mp3' } o con sus propias capas, como las de EFFECTS.
 * Capa: { wave: 'noise' | 'sine' | 'triangle' | 'square' | 'sawtooth', hz: [desde, hasta], secs, gain, late, pass: [tipo, desde, hasta] }
 */
import { Music } from './music.js';

const EFFECTS = {
  shot: [{ wave: 'square', hz: [620, 130], secs: 0.1, gain: 0.16 }, { wave: 'noise', secs: 0.07, gain: 0.2, pass: ['highpass', 1800, 900] }],
  pop: [{ wave: 'sine', hz: [520, 170], secs: 0.09, gain: 0.5 }, { wave: 'noise', secs: 0.03, gain: 0.2, pass: ['bandpass', 2400, 1200] }],
  bow: [{ wave: 'triangle', hz: [330, 190], secs: 0.13, gain: 0.34 }, { wave: 'noise', secs: 0.16, gain: 0.1, pass: ['bandpass', 3200, 900] }],
  swish: [{ wave: 'noise', secs: 0.2, gain: 0.26, pass: ['bandpass', 800, 3600] }],
  thump: [{ wave: 'sine', hz: [170, 48], secs: 0.26, gain: 0.8 }, { wave: 'noise', secs: 0.1, gain: 0.2, pass: ['lowpass', 900, 200] }],
  bell: [{ wave: 'triangle', hz: [780, 770], secs: 0.5, gain: 0.2 }, { wave: 'sine', hz: [2130, 2120], secs: 0.35, gain: 0.09 }],
  hit: [{ wave: 'noise', secs: 0.06, gain: 0.34, pass: ['lowpass', 2600, 500] }, { wave: 'triangle', hz: [230, 110], secs: 0.08, gain: 0.34 }],
  boom: [{ wave: 'noise', secs: 0.55, gain: 0.6, pass: ['lowpass', 1500, 90] }, { wave: 'sine', hz: [120, 36], secs: 0.45, gain: 0.8 }],
  fall: [{ wave: 'triangle', hz: [300, 90], secs: 0.18, gain: 0.34 }, { wave: 'noise', secs: 0.14, gain: 0.2, pass: ['lowpass', 1800, 300] }],
  crash: [{ wave: 'noise', secs: 0.9, gain: 0.6, pass: ['lowpass', 2200, 110] }, { wave: 'sine', hz: [95, 32], secs: 0.7, gain: 0.8 }, { wave: 'noise', secs: 0.3, gain: 0.3, late: 0.16, pass: ['bandpass', 900, 300] }],
  crunch: [{ wave: 'noise', secs: 0.22, gain: 0.7, pass: ['bandpass', 1400, 300] }, { wave: 'square', hz: [210, 60], secs: 0.16, gain: 0.3 }, { wave: 'noise', secs: 0.5, gain: 0.16, late: 0.05, pass: ['highpass', 3800, 2200] }],
  dash: [{ wave: 'noise', secs: 0.5, gain: 0.35, pass: ['bandpass', 500, 2600] }, { wave: 'sawtooth', hz: [90, 240], secs: 0.4, gain: 0.16, pass: ['lowpass', 700, 1600] }],
  take: [{ wave: 'sine', hz: [880, 1320], secs: 0.08, gain: 0.18 }],
  level: [{ wave: 'triangle', hz: [523, 523], secs: 0.14, gain: 0.3 }, { wave: 'triangle', hz: [659, 659], secs: 0.14, gain: 0.3, late: 0.09 }, { wave: 'triangle', hz: [988, 988], secs: 0.34, gain: 0.3, late: 0.18 }],
  click: [{ wave: 'sine', hz: [900, 620], secs: 0.04, gain: 0.2 }],
  order: [{ wave: 'triangle', hz: [440, 560], secs: 0.06, gain: 0.2 }],
  work: [{ wave: 'noise', secs: 0.045, gain: 0.24, pass: ['bandpass', 1500, 700] }, { wave: 'triangle', hz: [310, 190], secs: 0.05, gain: 0.2 }],
  ready: [{ wave: 'triangle', hz: [392, 392], secs: 0.14, gain: 0.3 }, { wave: 'triangle', hz: [587, 587], secs: 0.3, gain: 0.3, late: 0.11 }],
  born: [{ wave: 'triangle', hz: [494, 587], secs: 0.14, gain: 0.24 }],
  wave: [{ wave: 'sawtooth', hz: [147, 147], secs: 0.5, gain: 0.24, pass: ['lowpass', 500, 1500] }, { wave: 'sawtooth', hz: [220, 220], secs: 0.8, gain: 0.24, late: 0.34, pass: ['lowpass', 600, 1900] }],
  alert: [{ wave: 'square', hz: [440, 440], secs: 0.12, gain: 0.12 }, { wave: 'square', hz: [349, 349], secs: 0.2, gain: 0.12, late: 0.15 }]
};
const KEY = 'protoframe-sonido';

export class Sound {
  constructor(game) {
    this.game = game;
    this.isOff = !game.features.sound;
    this.level = { effects: 0.8, music: 0.55, ...this.load() };
    this.last = new Map();
    this.files = new Map();
    // Los navegadores no dejan sonar hasta que se toca algo
    this.wake = () => this.start();
    ['pointerdown', 'keydown', 'touchend'].forEach((type) => addEventListener(type, this.wake));
  }
  load() {
    try {
      return JSON.parse(localStorage.getItem(KEY)) ?? {};
    } catch {
      return {};
    }
  }
  set(name, value) {
    this.level[name] = value;
    try {
      localStorage.setItem(KEY, JSON.stringify(this.level));
    } catch {
      // sin permiso para guardar: vale para esta vez
    }
    this[`${name}Out`]?.gain.setTargetAtTime(value, this.ctx.currentTime, 0.05);
  }
  start() {
    if (this.isOff) return;
    if (this.ctx) {
      if (this.ctx.state !== 'running') this.ctx.resume();
      return;
    }
    const ctx = (this.ctx = new AudioContext());
    const press = ctx.createDynamicsCompressor();
    press.connect(ctx.destination);
    const out = (name) => {
      const gain = ctx.createGain();
      gain.gain.value = this.level[name];
      gain.connect(press);
      return gain;
    };
    this.effectsOut = out('effects');
    this.musicOut = out('music');
    this.noise = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
    this.noise.getChannelData(0).forEach((_, i, data) => (data[i] = Math.random() * 2 - 1));
    this.music = new Music(ctx, this.musicOut, this.noise, this.game);
    this.music.go(this.moment ?? 'title');
    Object.entries(this.game.sounds).filter(([, sound]) => typeof sound === 'string').forEach(async ([name, url]) => {
      try {
        const data = await (await fetch(new URL(url, document.baseURI))).arrayBuffer();
        this.files.set(name, await ctx.decodeAudioData(data));
      } catch {
        console.warn(`No se pudo cargar el sonido ${url}`);
      }
    });
  }
  // moment: title, calm, fight, win, lose
  mood(moment) {
    if (this.moment === moment) return;
    this.moment = moment;
    this.music?.go(moment);
  }
  play(name, { volume = 1, rate = 1, pan = 0, gap = 45 } = {}) {
    const { ctx } = this;
    if (!ctx || ctx.state !== 'running' || this.level.effects <= 0 || volume < 0.02) return;
    const now = performance.now();
    if (now - (this.last.get(name) ?? 0) < gap) return;
    this.last.set(name, now);
    const out = ctx.createStereoPanner();
    out.pan.value = Math.max(-1, Math.min(1, pan));
    const gain = ctx.createGain();
    gain.gain.value = volume;
    out.connect(gain).connect(this.effectsOut);
    const pitch = rate * (0.94 + Math.random() * 0.12);
    const file = this.files.get(name);
    if (file) {
      const source = Object.assign(ctx.createBufferSource(), { buffer: file });
      source.playbackRate.value = pitch;
      source.connect(out);
      source.start();
      return;
    }
    const layers = Array.isArray(this.game.sounds[name]) ? this.game.sounds[name] : (EFFECTS[name] ?? EFFECTS.hit);
    layers.forEach((layer) => this.layer(layer, pitch, out));
  }
  layer({ wave, hz = [440, 440], secs, gain, late = 0, pass }, pitch, out) {
    const { ctx } = this;
    const at = ctx.currentTime + late;
    let source;
    if (wave === 'noise') {
      source = Object.assign(ctx.createBufferSource(), { buffer: this.noise, loop: true });
      source.playbackRate.value = pitch;
    } else {
      source = Object.assign(ctx.createOscillator(), { type: wave });
      source.frequency.setValueAtTime(hz[0] * pitch, at);
      source.frequency.exponentialRampToValueAtTime(Math.max(20, hz[1] * pitch), at + secs);
    }
    const shape = ctx.createGain();
    shape.gain.setValueAtTime(0, at);
    shape.gain.linearRampToValueAtTime(gain, at + 0.004);
    shape.gain.exponentialRampToValueAtTime(0.0008, at + secs);
    let node = source;
    if (pass) {
      const filter = Object.assign(ctx.createBiquadFilter(), { type: pass[0] });
      filter.frequency.setValueAtTime(pass[1], at);
      filter.frequency.exponentialRampToValueAtTime(pass[2], at + secs);
      node = node.connect(filter);
    }
    node.connect(shape).connect(out);
    source.start(at, wave === 'noise' ? Math.random() * 0.5 : undefined);
    source.stop(at + secs + 0.05);
  }
  dispose() {
    ['pointerdown', 'keydown', 'touchend'].forEach((type) => removeEventListener(type, this.wake));
    this.music?.stop();
    this.ctx?.close();
  }
}
