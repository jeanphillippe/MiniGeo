/*
 * Quantum Frontier: todo lo que se oye
 * Índice: SOUNDS (efectos, calculados al cargar, sin archivos) · AMBIENCE (fondo de cada sistema) ·
 * AudioManager (mezcla, efectos y sonidos continuos) · Director (elige el momento de la música según la partida) · SoundPanel
 * Mezcla: música, efectos y fondo van a un compresor general. Las explosiones grandes bajan la música un instante.
 */

// ---------- Efectos ----------
// Cada uno devuelve la forma de onda en el tiempo t (segundos). k va de 0 a 1 a lo largo del sonido.
const TAU = Math.PI * 2;
const hiss = () => Math.random() * 2 - 1;
// Ruido que pasa por un filtro que se mueve. from y to en Hz
function sweepNoise(rate, from, to, curve = 1) {
  let low = 0;
  let deep = 0;
  return (k) => {
    const cut = from * (to / from) ** (k ** curve);
    const a = 1 - Math.exp((-TAU * cut) / rate);
    low += a * (hiss() - low);
    deep += a * (low - deep);
    return deep * 2.4;
  };
}
// Tono que resbala de una nota a otra, sin saltos
function slide(rate, from, to, curve = 1) {
  let phase = 0;
  return (k) => {
    phase += (from * (to / from) ** (k ** curve)) / rate;
    return Math.sin(TAU * phase);
  };
}
const fade = (t, time) => Math.exp(-t / time);
const rise = (t, time) => Math.min(1, t / time);
const ring = (t, list, time) => list.reduce((sum, [hz, volume], i) => sum + Math.sin(TAU * hz * t) * volume * fade(t, time / (1 + i * 0.35)), 0);

// name: [segundos, variantes, creador]. El creador recibe la frecuencia de muestreo y un número al azar cercano a 1
const SOUNDS = {
  // Disparos, según el tipo de daño
  kinetic: [0.16, 3, (r, v) => {
    const crack = sweepNoise(r, 5200 * v, 500);
    const body = slide(r, 260 * v, 70, 0.5);
    return (k, t) => crack(k) * fade(t, 0.022) * 0.9 + body(k) * fade(t, 0.045) * 0.75;
  }],
  energy: [0.2, 3, (r, v) => {
    const main = slide(r, 1500 * v, 260, 0.55);
    const over = slide(r, 2260 * v, 390, 0.55);
    return (k, t) => Math.tanh((main(k) + over(k) * 0.45) * 1.6) * fade(t, 0.055) * rise(t, 0.002) * 0.6;
  }],
  corrosive: [0.22, 3, (r, v) => {
    const drop = slide(r, 210 * v, 620, 0.7);
    const wet = sweepNoise(r, 900, 2600);
    return (k, t) => (drop(k) * 0.7 + wet(k) * 0.55 * (0.5 + 0.5 * Math.sin(TAU * 38 * t))) * fade(t, 0.07) * rise(t, 0.006);
  }],
  spread: [0.34, 2, (r, v) => {
    const blast = sweepNoise(r, 4200 * v, 180, 0.6);
    const body = slide(r, 190 * v, 48, 0.5);
    return (k, t) => blast(k) * fade(t, 0.07) + body(k) * fade(t, 0.09) * 0.9;
  }],
  missile: [0.6, 2, (r, v) => {
    const air = sweepNoise(r, 500 * v, 3200, 0.7);
    const kick = slide(r, 170, 50, 0.4);
    return (k, t) => air(k) * rise(t, 0.05) * (1 - k) ** 1.6 * 0.9 + kick(k) * fade(t, 0.06) * 0.7;
  }],
  rail: [0.9, 2, (r, v) => {
    const crack = sweepNoise(r, 9000, 300, 0.35);
    const sub = slide(r, 150 * v, 34, 0.35);
    const tail = slide(r, 3200 * v, 420, 0.5);
    return (k, t) => crack(k) * fade(t, 0.09) + sub(k) * fade(t, 0.2) + tail(k) * fade(t, 0.16) * 0.16;
  }],
  nova: [1.1, 2, (r, v) => {
    const wave = sweepNoise(r, 180, 1700 * v, 0.5);
    const sub = slide(r, 95 * v, 30, 0.6);
    return (k, t) => wave(k) * rise(t, 0.04) * (1 - k) ** 2.4 + sub(k) * fade(t, 0.3) * 1.1;
  }],
  chain: [0.38, 3, (r, v) => {
    const buzz = sweepNoise(r, 6000 * v, 1800);
    let spark = 0;
    return (k, t) => {
      if (Math.random() < 0.0045) spark = 1;
      spark *= 0.992;
      return (buzz(k) * spark * 1.5 + Math.sign(Math.sin(TAU * 118 * v * t)) * 0.1) * (1 - k) ** 1.4;
    };
  }],
  cloud: [1.2, 1, (r) => {
    const gas = sweepNoise(r, 3000, 700);
    return (k, t) => gas(k) * rise(t, 0.08) * (1 - k) ** 1.7 * 0.8;
  }],
  emp: [1, 1, (r) => {
    const fall = slide(r, 900, 55, 0.6);
    return (k, t) => fall(k) * (0.55 + 0.45 * Math.sin(TAU * 27 * t)) * (1 - k) ** 1.5 * 0.8;
  }],
  blink: [0.42, 1, (r) => {
    const air = sweepNoise(r, 400, 6000);
    const up = slide(r, 240, 1250, 1.4);
    return (k) => (air(k) * 0.7 + up(k) * 0.3) * Math.sin(Math.PI * k ** 1.8);
  }],
  cloak: [0.9, 1, (r) => {
    const air = sweepNoise(r, 3600, 260);
    return (k) => air(k) * Math.sin(Math.PI * k) * 0.7;
  }],
  drop: [0.2, 1, (r) => {
    const clunk = slide(r, 320, 120, 0.5);
    return (k, t) => clunk(k) * fade(t, 0.04) * 0.8 + ring(t, [[1180, 0.2]], 0.05);
  }],
  foeKinetic: [0.15, 2, (r, v) => {
    const thud = slide(r, 330 * v, 95, 0.6);
    const air = sweepNoise(r, 1500, 350);
    return (k, t) => (Math.tanh(thud(k) * 2) * 0.55 + air(k) * 0.35) * fade(t, 0.05);
  }],
  foeEnergy: [0.18, 2, (r, v) => {
    const zap = slide(r, 760 * v, 190, 0.7);
    return (k, t) => Math.tanh(zap(k) * 2.4) * fade(t, 0.055) * 0.5;
  }],
  foeCorrosive: [0.2, 2, (r, v) => {
    const spit = slide(r, 420 * v, 150, 0.8);
    const wet = sweepNoise(r, 1400, 500);
    return (k, t) => (spit(k) * 0.5 + wet(k) * 0.6) * fade(t, 0.06);
  }],
  // Golpes
  boomSmall: [0.8, 3, (r, v) => {
    const fire = sweepNoise(r, 3200 * v, 90, 0.45);
    const sub = slide(r, 120 * v, 36, 0.4);
    return (k, t) => (fire(k) * fade(t, 0.15) * 1.3 + sub(k) * fade(t, 0.16) * 0.9) * rise(t, 0.002);
  }],
  boomBig: [2.4, 2, (r, v) => {
    const fire = sweepNoise(r, 5200 * v, 60, 0.4);
    const rumble = sweepNoise(r, 260, 45);
    const sub = slide(r, 88 * v, 24, 0.45);
    return (k, t) => fire(k) * fade(t, 0.32) * 1.2 + rumble(k) * fade(t, 0.8) * 1.6 + sub(k) * fade(t, 0.5) * 1.1;
  }],
  tick: [0.06, 3, (r, v) => (k, t) => ring(t, [[1700 * v, 0.4], [2750 * v, 0.25]], 0.014) + hiss() * fade(t, 0.004) * 0.3],
  shieldHit: [0.3, 2, (r, v) => (k, t) => ring(t, [[620 * v, 0.4], [1010 * v, 0.28], [1660 * v, 0.16]], 0.08) * rise(t, 0.002)],
  hullHit: [0.32, 2, (r, v) => {
    const crunch = sweepNoise(r, 1900 * v, 160, 0.5);
    const thud = slide(r, 150 * v, 48, 0.5);
    return (k, t) => crunch(k) * fade(t, 0.06) + thud(k) * fade(t, 0.09);
  }],
  shieldDown: [0.9, 1, (r) => {
    const fall = slide(r, 880, 130, 0.8);
    return (k, t) => (fall(k) * 0.4 + ring(t, [[1320, 0.14], [1975, 0.1]], 0.3)) * (1 - k) ** 1.3 + hiss() * fade(t, 0.03) * 0.2;
  }],
  shieldUp: [0.8, 1, (r) => {
    const up = slide(r, 330, 660, 0.7);
    return (k) => up(k) * Math.sin(Math.PI * k ** 0.6) * 0.3;
  }],
  // Avisos y cabina
  click: [0.05, 1, () => (k, t) => ring(t, [[940, 0.35], [1880, 0.12]], 0.012)],
  open: [0.26, 1, (r) => {
    const up = slide(r, 420, 840);
    return (k) => up(k) * Math.sin(Math.PI * k) * 0.22;
  }],
  warn: [0.7, 1, (r) => {
    const up = slide(r, 180, 720, 1.6);
    const air = sweepNoise(r, 300, 3000, 1.4);
    return (k) => (Math.tanh(up(k) * 1.8) * 0.3 + air(k) * 0.45) * k ** 1.3 * Math.min(1, (1 - k) * 18);
  }],
  roar: [1.3, 1, (r) => {
    const throat = slide(r, 105, 52);
    const air = sweepNoise(r, 900, 200);
    return (k, t) => Math.tanh((throat(k) * (1 + 0.6 * Math.sin(TAU * 23 * t)) + air(k) * 0.6) * 2) * Math.sin(Math.PI * k ** 0.5) * 0.6;
  }],
  // Vuelo
  land: [2.6, 1, (r) => {
    const jet = sweepNoise(r, 2400, 130, 0.8);
    const hum = slide(r, 150, 44);
    return (k, t) => (jet(k) * 0.9 + hum(k) * 0.4) * rise(t, 0.25) * (1 - k) ** 0.9;
  }],
  takeoff: [2.4, 1, (r) => {
    const jet = sweepNoise(r, 160, 2600, 0.8);
    const hum = slide(r, 42, 165);
    return (k, t) => (jet(k) * 0.9 + hum(k) * 0.5) * rise(t, 0.12) * (1 - k ** 3);
  }],
  charge: [2.15, 1, (r) => {
    const up = slide(r, 48, 420, 1.7);
    const high = slide(r, 96, 1260, 1.7);
    const air = sweepNoise(r, 150, 5200, 1.5);
    return (k) => (up(k) * 0.5 + high(k) * 0.16 + air(k) * 0.7) * k ** 1.4 * Math.min(1, (1 - k) * 40);
  }],
  arrive: [2.6, 1, (r) => {
    const air = sweepNoise(r, 7000, 90, 0.4);
    const sub = slide(r, 110, 28, 0.4);
    return (k, t) => air(k) * fade(t, 0.4) + sub(k) * fade(t, 0.6) * 1.1;
  }],
  knock: [0.5, 1, (r) => {
    const wood = slide(r, 190, 92, 0.3);
    const tap = sweepNoise(r, 1300, 220, 0.4);
    return (k, t) => wood(k) * fade(t, 0.07) + tap(k) * fade(t, 0.018) * 0.9;
  }],
  // Continuos: se repiten sin que se note el empalme (ver loopBuffer)
  engine: [3, 1, (r) => {
    const low = sweepNoise(r, 190, 190);
    const air = sweepNoise(r, 850, 850);
    return (k, t) => low(k) * 1.5 + air(k) * 0.28 + Math.sin(TAU * 52 * t) * 0.16 + Math.sin(TAU * 78 * t) * 0.07;
  }, true],
  beam: [1, 1, () => (k, t) => Math.tanh((Math.sin(TAU * 110 * t) + Math.sin(TAU * 221 * t) * 0.7 + Math.sin(TAU * 663 * t) * 0.35) * (1.2 + 0.4 * Math.sin(TAU * 31 * t))) * 0.42 + hiss() * 0.03, true],
  star: [4, 1, (r) => {
    const fire = sweepNoise(r, 260, 260);
    let spark = 0;
    return (k, t) => {
      if (Math.random() < 0.0006) spark = 0.6 + Math.random();
      spark *= 0.996;
      return fire(k) * (1.3 + 0.35 * Math.sin(TAU * 0.5 * t)) + hiss() * spark * 0.3;
    };
  }, true],
  tunnel: [2, 1, (r) => {
    const air = sweepNoise(r, 1500, 1500);
    const low = sweepNoise(r, 130, 130);
    return (k, t) => air(k) * (0.6 + 0.3 * Math.sin(TAU * 2 * t)) + low(k) * 1.6;
  }, true],
  wind: [8, 2, (r) => {
    const air = sweepNoise(r, 620, 620);
    return (k, t) => air(k) * (0.62 + 0.24 * Math.sin((TAU * t) / 8) + 0.14 * Math.sin((TAU * 3 * t) / 8 + 1));
  }, true]
};

// Fondo de cada sistema. wind: [brillo en Hz, volumen]. far: sonido suelto que aparece a lo lejos, cada cuántos segundos
const AMBIENCE = {
  helios: { wind: [420, 0.5], far: [['drop', 0.5, 0.4], ['boomSmall', 0.35, 0.16]], every: [5, 14] },
  nyx: { wind: [240, 0.55], far: [['corrosive', 0.5, 0.3], ['drop', 1.7, 0.12]], every: [2, 7] },
  lyra: { wind: [900, 0.32], chime: true, every: [4, 10] },
  vesper: { wind: [310, 0.6], far: [['cloak', 0.45, 0.25], ['knock', 0.7, 0.2]], every: [6, 15] },
  keth: { wind: [200, 0.65], far: [['roar', 0.4, 0.14], ['drop', 0.35, 0.35]], every: [6, 14] },
  vharok: { wind: [260, 0.6], far: [['boomBig', 0.6, 0.3], ['boomSmall', 0.5, 0.25]], every: [2, 6] }
};

class AudioManager {
  static KEY = 'quantumfrontier-sonido';
  constructor(game) {
    this.game = game;
    this.ctx = null;
    this.buffers = {};
    this.lastPlayed = {};
    this.voices = 0;
    this.volume = { music: 0.8, effects: 0.8, ...this.saved() };
    this.gust = 0; // cuánto se viene disparando sin parar: baja el volumen de cada tiro
    this.fromAt = 0;
    // El navegador deja sonar recién después de un toque
    const wake = () => this.start();
    ['pointerdown', 'touchend', 'keydown'].forEach((type) => document.addEventListener(type, wake, { passive: true }));
    document.addEventListener('visibilitychange', () => {
      if (!this.ctx) return;
      if (document.hidden) this.ctx.suspend();
      else this.ctx.resume();
    });
    document.addEventListener('click', (e) => {
      if (e.target.closest?.('button, summary')) this.play('click', { volume: 0.5 });
    });
  }
  saved() {
    try {
      const { music, effects } = JSON.parse(localStorage.getItem(AudioManager.KEY)) || {};
      const isLevel = (value) => value >= 0 && value <= 1;
      return isLevel(music) && isLevel(effects) ? { music, effects } : {};
    } catch {
      return {};
    }
  }
  setVolume(kind, value) {
    this.volume[kind] = value;
    try {
      localStorage.setItem(AudioManager.KEY, JSON.stringify(this.volume));
    } catch {
      // sin almacenamiento: vale para esta partida
    }
    if (!this.ctx) return;
    const now = this.ctx.currentTime;
    this.musicOut.gain.setTargetAtTime(this.volume.music ** 1.6, now, 0.05);
    this.effectsOut.gain.setTargetAtTime(this.volume.effects ** 1.6, now, 0.05);
  }

  async start() {
    if (this.ctx) {
      if (this.ctx.state !== 'running' && !document.hidden) this.ctx.resume();
      return;
    }
    const Context = window.AudioContext || window.webkitAudioContext;
    if (!Context) return;
    this.connect(new Context({ latencyHint: 'interactive' }));
    this.ctx.resume();
    this.director.begin();
    setInterval(() => this.score.tick(this.ctx.currentTime + 0.35), 60);
    // Los efectos se calculan de a uno, para no frenar el dibujo
    for (const name of Object.keys(SOUNDS)) {
      this.bufferOf(name);
      await new Promise((done) => setTimeout(done, 12));
    }
    this.startLoops();
  }
  connect(ctx) {
    this.ctx = ctx;
    const gain = (value, to) => {
      const item = ctx.createGain();
      item.gain.value = value;
      item.connect(to);
      return item;
    };
    const limit = ctx.createDynamicsCompressor();
    Object.entries({ threshold: -9, knee: 6, ratio: 8, attack: 0.003, release: 0.18 }).forEach(([key, value]) => (limit[key].value = value));
    this.master = gain(0.92, ctx.destination);
    limit.connect(this.master);
    this.musicOut = gain(this.volume.music ** 1.6, limit);
    this.duck = gain(1, this.musicOut); // las explosiones la empujan hacia abajo
    this.effectsOut = gain(this.volume.effects ** 1.6, limit);
    this.score = new Score(ctx, gain(1.05, this.duck));
    // Los efectos comparten la sala de la música: suenan en el mismo lugar
    this.room = gain(0.5, this.score.hall);
    this.director = new Director(this, this.score);
  }

  // ---------- Efectos ----------
  bufferOf(name) {
    if (this.buffers[name]) return this.buffers[name];
    const [seconds, variants, create, isLoop] = SOUNDS[name];
    const rate = this.ctx.sampleRate;
    this.buffers[name] = Array.from({ length: variants }, (_, i) => {
      const shape = create(rate, variants === 1 ? 1 : 0.92 + (0.16 * i) / (variants - 1));
      const seam = isLoop ? Math.floor(rate * 0.25) : 0;
      const length = Math.floor(rate * seconds);
      const raw = new Float32Array(length + seam);
      for (let n = 0; n < raw.length; n++) raw[n] = shape(Math.min(1, n / length), n / rate);
      // El final se funde con lo que seguía, que es igual al principio de la vuelta siguiente
      for (let n = 0; n < seam; n++) {
        const k = n / seam;
        raw[n] = raw[n] * Math.sqrt(k) + raw[length + n] * Math.sqrt(1 - k);
      }
      if (!isLoop) for (let n = 1; n <= 200; n++) raw[length - n] *= n / 200;
      let peak = 0;
      for (let n = 0; n < length; n++) peak = Math.max(peak, Math.abs(raw[n]));
      const buffer = this.ctx.createBuffer(1, length, rate);
      const data = buffer.getChannelData(0);
      for (let n = 0; n < length; n++) data[n] = (raw[n] / (peak || 1)) * 0.9;
      return buffer;
    });
    return this.buffers[name];
  }
  // at: dónde pasa, para el volumen y el lado. gap: ms mínimos entre dos iguales. room: cuánta sala. later: segundos de espera
  play(name, { at = null, volume = 1, rate = 1, gap = 0, room = 0.12, later = 0 } = {}) {
    if (!this.ctx || this.ctx.state !== 'running') return;
    const now = performance.now();
    if (gap && now - (this.lastPlayed[name] ?? -1e9) < gap) return;
    if (this.voices > 36 && volume < 0.7) return;
    let pan = 0;
    if (at && this.game.playerShip) {
      const { x, z } = this.game.playerShip.position;
      const [dx, dz] = [at.x - x, at.z - z];
      const distance = Math.hypot(dx, dz);
      volume /= 1 + (distance / 38) ** 2;
      if (volume < 0.02) return;
      pan = Math.max(-0.85, Math.min(0.85, dx / 60));
      room += Math.min(0.5, distance / 160);
    }
    this.lastPlayed[name] = now;
    const { ctx } = this;
    const list = this.bufferOf(name);
    const source = ctx.createBufferSource();
    source.buffer = list[Math.floor(Math.random() * list.length)];
    source.playbackRate.value = rate * (0.96 + Math.random() * 0.08);
    const gain = ctx.createGain();
    gain.gain.value = volume;
    source.connect(gain);
    let end = gain;
    if (pan && ctx.createStereoPanner) {
      end = ctx.createStereoPanner();
      end.pan.value = pan;
      gain.connect(end);
    }
    end.connect(this.effectsOut);
    if (room > 0.05) {
      const send = ctx.createGain();
      send.gain.value = room * this.volume.effects;
      end.connect(send);
      send.connect(this.room);
    }
    this.voices++;
    source.onended = () => this.voices--;
    source.start(ctx.currentTime + later);
  }
  push(depth, seconds) {
    if (!this.ctx) return; // todavía sin un toque, o un navegador sin audio
    const { gain } = this.duck;
    const now = this.ctx.currentTime;
    gain.cancelScheduledValues(now);
    gain.setTargetAtTime(depth, now, 0.02);
    gain.setTargetAtTime(1, now + 0.12, seconds);
  }

  // Disparo propio, según el arma. Con cadencias muy altas se oyen menos tiros y más bajos: si no, cansa y tapa todo
  playWeapon(weapon) {
    const now = performance.now();
    const pause = now - (this.lastShot ?? 0);
    this.lastShot = now;
    this.gust = pause < 140 ? Math.min(1, this.gust + 0.08) : pause < 400 ? this.gust * 0.8 : 0;
    const quiet = 1 - this.gust * 0.55;
    const { kind, type, cooldown = 0, count = 1, homing, aoe } = weapon;
    const special = { rail: 'rail', nova: 'nova', chain: 'chain', cloud: 'cloud', emp: 'emp', blink: 'blink', cloak: 'cloak', mine: 'drop' }[kind];
    if (special) this.play(special, { volume: 0.75, gap: 90, room: 0.3 });
    else if (kind === 'shots') {
      const isHeavy = cooldown >= 30;
      if (homing) this.play('missile', { volume: 0.5 * quiet, gap: 90, rate: aoe ? 0.8 : 1.05 });
      if (count > 2 || aoe) this.play('spread', { volume: (isHeavy ? 0.62 : 0.42) * quiet, gap: 85, rate: aoe ? 0.72 : 1 });
      if (!homing || type !== 'kinetic') this.play(type, { volume: (isHeavy ? 0.5 : 0.36) * quiet, gap: 62, rate: isHeavy ? 0.7 : cooldown <= 5 ? 1.2 : 1 });
    }
    if (aoe >= 20 || cooldown > 90) this.push(0.7, 0.35);
  }
  playFoe(type, at) {
    const name = { kinetic: 'foeKinetic', energy: 'foeEnergy', corrosive: 'foeCorrosive' }[type] || 'foeKinetic';
    this.play(name, { at, volume: 0.32, gap: 55 });
  }
  playExplosion(size = 1, at = null) {
    if (size >= 1.5) {
      this.play('boomBig', { at, volume: Math.min(1, 0.55 * size), gap: 120, room: 0.4 });
      this.push(0.55, 0.5);
    } else this.play('boomSmall', { at, volume: 0.62 * size, gap: 50, room: 0.25 });
  }
  playHurt(isHull, amount) {
    this.play(isHull ? 'hullHit' : 'shieldHit', { volume: Math.min(0.9, 0.35 + amount / 160), gap: 70 });
  }
  playEnemyHit(at) {
    this.play('tick', { at, volume: 0.22, gap: 45, room: 0 });
  }
  playCollision(at) {
    this.play('hullHit', { at, volume: 0.9, gap: 300, rate: 0.8 });
  }
  playWeaponSwitch() {
    this.play('click', { volume: 0.6, rate: 1.3 });
  }
  playMine() {
    this.play('drop', { volume: 0.6 });
  }
  playLanding() {
    this.play('land', { volume: 0.5, room: 0.3 });
  }
  playTakeoff() {
    this.play('takeoff', { volume: 0.55, room: 0.3 });
  }
  // Lo bueno suena en el tono de la música
  playPowerUp() {
    this.chime([1, 3, 5]);
  }
  chime(values, spacing, volume = 0.8) {
    if (this.ctx?.state === 'running' && this.volume.effects) this.score.chime(values, spacing, volume);
  }
  // La chatarra sube de nota mientras se junta seguido
  playScrap() {
    const now = performance.now();
    this.scrapNote = now - (this.lastScrap ?? 0) < 1400 ? (this.scrapNote % 8) + 1 : 1;
    this.lastScrap = now;
    this.chime([this.scrapNote], 0, 0.45);
  }
  playKnocks(count = 7) {
    for (let i = 0; i < count; i++) this.play('knock', { volume: 0.9, later: i * 0.3, room: 0.5 });
  }

  // ---------- Sonidos continuos ----------
  startLoops() {
    const loop = (name, cut) => {
      const source = this.ctx.createBufferSource();
      const list = this.bufferOf(name);
      source.buffer = list[0];
      source.loop = true;
      const filter = this.ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.value = cut;
      const gain = this.ctx.createGain();
      gain.gain.value = 0;
      source.connect(filter);
      filter.connect(gain);
      gain.connect(this.effectsOut);
      source.start();
      return { source, filter, gain };
    };
    this.loops = { engine: loop('engine', 400), beam: loop('beam', 3000), star: loop('star', 900), tunnel: loop('tunnel', 4000), wind: loop('wind', 400) };
  }
  setLoop(name, volume, cut, rate = 1, speed = 0.12) {
    const { source, filter, gain } = this.loops[name];
    const now = this.ctx.currentTime;
    gain.gain.setTargetAtTime(volume, now, speed);
    if (cut) filter.frequency.setTargetAtTime(cut, now, speed);
    source.playbackRate.setTargetAtTime(rate, now, speed);
  }
  playLaser() {
    this.isBeaming = true;
  }
  stopLaser() {
    this.isBeaming = false;
  }

  // Una vez por cuadro, desde el juego
  update() {
    if (this.ctx?.state !== 'running') return;
    const now = performance.now();
    if (now - this.fromAt < 90) return;
    this.fromAt = now;
    this.director.update(now);
    if (!this.loops) return;
    const { game } = this;
    const { player, stats } = game;
    const isFlying = game.gameStarted && game.landingState === 'none' && !game.isPaused;
    const thrust = Math.min(1.6, game.thrust || 0);
    this.setLoop('engine', isFlying ? 0.05 + thrust * 0.1 : 0, 240 + thrust * 900 + game.cruise * 700, 0.8 + thrust * 0.3 + game.cruise * 0.25);
    this.setLoop('beam', this.isBeaming && isFlying ? 0.16 : 0, game.tractorBeam ? 700 : 3200, game.tractorBeam ? 0.5 : 1, 0.03);
    this.setLoop('tunnel', game.warp && game.backdrop.uniforms.warp.value > 0.3 ? 0.32 : 0, 5000, 1.2, 0.15);
    // Las estrellas rugen al acercarse
    let heat = 0;
    if (isFlying) game.planets.forEach((body) => body.sun && (heat = Math.max(heat, 1 - game.gapTo(body) / (body.config.radius * 2.6))));
    this.setLoop('star', Math.max(0, heat) ** 1.5 * 0.5, 300 + Math.max(0, heat) * 2600);
    const place = AMBIENCE[game.world.id];
    this.setLoop('wind', game.warp ? 0 : place.wind[1] * (isFlying ? 0.085 : 0.05), place.wind[0], 1, 1);
    if (isFlying && now > (this.nextFar ?? now + 4000)) {
      const [least, most] = place.every;
      this.nextFar = now + (least + Math.random() * (most - least)) * 1000;
      if (place.chime) this.chime([5 + Math.floor(Math.random() * 6)], 0, 0.25);
      else {
        const [name, rate, volume] = place.far[Math.floor(Math.random() * place.far.length)];
        this.play(name, { volume: volume * 0.4, rate, room: 0.9 });
      }
    }
    this.nextFar ??= now + 4000;
    // Escudo: avisa cuando cae y cuando vuelve a estar lleno
    if (isFlying) {
      const shield = player.shield / stats.shield;
      if (this.hadShield && shield <= 0) this.play('shieldDown', { volume: 0.7, room: 0.3 });
      if (this.wasBroken && shield >= 0.999) this.play('shieldUp', { volume: 0.6 });
      this.hadShield = shield > 0;
      this.wasBroken = shield <= 0 || (this.wasBroken && shield < 0.999);
    }
    // Poca vida: latidos, más rápidos cuanto menos queda
    const life = player.health / stats.health;
    if (isFlying && life > 0 && life < 0.3 && now > (this.nextBeat ?? 0)) {
      this.nextBeat = now + 520 + life * 1700;
      this.play('knock', { volume: 0.75, rate: 0.42, room: 0 });
      this.play('knock', { volume: 0.5, rate: 0.38, room: 0, later: 0.19 });
    }
  }
}

// ---------- Quién elige el momento ----------
class Director {
  constructor(audio, score) {
    this.audio = audio;
    this.score = score;
    this.game = audio.game;
    this.since = {}; // desde cuándo se cumple cada cosa, para no saltar de un momento a otro por un instante
    this.winUntil = 0;
    this.kills = 0;
    this.system = null;
  }
  // La primera música, apenas se toca la pantalla
  async begin() {
    await this.enter(this.game.world.id, this.game.gameStarted ? 'calm' : 'title');
  }
  async enter(id, moment) {
    this.system = id;
    try {
      const theme = await this.score.load(id);
      if (this.system === id) this.score.start(theme, moment, this.score.ctx.currentTime + 0.12);
    } catch (error) {
      console.warn('Música:', error);
      this.system = null;
      this.retryAt = performance.now() + 8000;
    }
  }
  // Cuántos ms seguidos lleva pasando algo
  held(name, is, now) {
    if (!is) delete this.since[name];
    else this.since[name] ??= now;
    return is ? now - this.since[name] : -1;
  }
  won(seconds, now = performance.now()) {
    this.winUntil = now + seconds * 1000;
  }
  update(now) {
    const { game, score } = this;
    const theme = score.themes[this.system];
    if (this.system === null && now > this.retryAt) this.enter(game.world.id, 'calm');
    if (!theme || !score.theme) return;
    // Al llegar a otro sistema empieza su tema, con la nave saliendo del túnel
    if (game.world.id !== this.system) {
      this.enter(game.world.id, 'warp');
      return;
    }
    const moment = this.choose(now);
    score.go(moment);
    const life = game.player.health / game.stats.health;
    const isMuffled = game.isPaused && moment !== 'title';
    const isWeak = game.gameStarted && game.landingState === 'none' && life < 0.25;
    score.muffle(isMuffled ? 900 : isWeak ? 2400 : undefined, score.ctx.currentTime);
  }
  choose(now) {
    const { game, score } = this;
    if (game.isGameOver) return 'lost';
    if (!game.gameStarted) return 'title';
    if (game.warp) return 'warp';
    if (game.landingState === 'landed') return game.landingTarget?.isStation ? 'station' : 'story';
    // Quién pelea con el jugador y a qué distancia está el enemigo más cercano
    const { position } = game.playerShip;
    let foes = 0;
    let nearest = Infinity;
    let boss = null;
    game.enemies.forEach((enemy) => {
      if (enemy.health <= 0) return;
      const distance = enemy.mesh.position.distanceTo(position);
      nearest = Math.min(nearest, distance);
      if (!enemy.attacking || distance > 150) return;
      foes += enemy.data.titan ? 6 : enemy.data.boss ? 4 : 1;
      if (enemy.data.boss) boss = enemy;
    });
    score.intensity += (Math.min(1, foes / 5) - score.intensity) * 0.15;
    // Cayó el jefe: festejo, salvo que otro enemigo siga atacando
    if (now < this.winUntil) {
      if (foes === 0) {
        this.kills = 0;
        this.lastBoss = this.lastWild = undefined;
        return 'win';
      }
      this.winUntil = 0;
    }
    const isFlying = game.landingState === 'none';
    const isHot = isFlying && (foes > 0 || game.tick - (game.lastCombat ?? -1e9) < 100);
    const hot = this.held('hot', isHot, now);
    const cold = this.held('cold', !isHot, now);
    const wasHot = HOT.includes(score.moment) || HOT.includes(score.pending);
    if (isHot) {
      if (boss) this.lastBoss = now;
      if (boss || now - (this.lastBoss ?? -1e9) < 4000) {
        const isWild = boss && (boss.data.raging || boss.health < boss.data.maxHp * 0.3);
        if (isWild) this.lastWild = now;
        return isWild || now - (this.lastWild ?? -1e9) < 6000 ? 'rage' : 'boss';
      }
      if (hot > 250 || wasHot) return 'fight';
    }
    if (wasHot && cold < 2600) return score.pending || score.moment; // espera un poco: quizás la pelea sigue
    if (wasHot && this.kills > 0 && nearest > 120) {
      // Limpió la zona: un respiro con la respuesta de la melodía
      this.kills = 0;
      score.playMotif('answer', score.ctx.currentTime + 0.15, undefined, 2, 0.9);
      return 'calm';
    }
    if (wasHot) this.kills = 0;
    const isNear = isFlying && nearest < 120;
    if (this.held('near', isNear, now) > 500) return 'tension';
    if (score.moment === 'tension' && this.held('far', !isNear, now) < 2000) return 'tension';
    if (this.held('fast', game.cruise > 0.55, now) > 900) return 'travel';
    if (score.moment === 'travel' && game.cruise > 0.2) return 'travel';
    return 'calm';
  }
}

// ---------- Volumen ----------
class SoundPanel {
  constructor(audio) {
    this.audio = audio;
    this.panel = document.getElementById('soundPanel');
    ['soundBtn', 'introSound'].forEach((id) => {
      document.getElementById(id).addEventListener('click', (e) => {
        e.stopPropagation();
        this.panel.hidden = !this.panel.hidden;
        e.currentTarget.blur();
      });
    });
    this.panel.querySelectorAll('input').forEach((input) => {
      input.value = audio.volume[input.name] * 100;
      input.addEventListener('input', () => audio.setVolume(input.name, input.value / 100));
      input.addEventListener('change', () => audio.play('click', { volume: 0.6 }));
    });
    document.addEventListener('pointerdown', (e) => {
      if (!this.panel.hidden && !e.target.closest('#soundPanel, #soundBtn, #introSound')) this.panel.hidden = true;
    });
  }
}
