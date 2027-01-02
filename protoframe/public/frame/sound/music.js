/*
 * Música que acompaña la partida. Se compone sola a partir de music, en la ficha:
 *   mood: menor, mayor, dorica, triste, oscuro, blues, alegre · tempo · root: nota grave, de 36 a 60 (48 es do) · color: cuerda, bronce, juguete, aire
 *   chords: [1, 6, 4, 5] para elegir los acordes, por grado · seed: otra melodía
 * Cada juego tiene una melodía propia, que sale de su id. El momento (calm, fight...) decide cuántos instrumentos tocan, y cambia al empezar un compás.
 */
import { random } from '../rules/base.js';

const SCALES = { menor: [0, 2, 3, 5, 7, 8, 10], mayor: [0, 2, 4, 5, 7, 9, 11], dorica: [0, 2, 3, 5, 7, 9, 10], blues: [0, 2, 3, 5, 7, 9, 10] };
const MOODS = { triste: 'menor', oscuro: 'menor', alegre: 'mayor' };
const CHORDS = { menor: [1, 6, 3, 7], mayor: [1, 5, 6, 4], dorica: [1, 4, 1, 7], blues: [1, 1, 4, 5] };
// Qué suena en cada momento, de 0 a 1
const MOMENTS = {
  title: { pad: 1, tune: 0.8, bass: 0.5, drums: 0, pluck: 0.5 },
  calm: { pad: 0.9, tune: 0.45, bass: 0.6, drums: 0.25, pluck: 0.6 },
  fight: { pad: 0.5, tune: 0.8, bass: 1, drums: 1, pluck: 0.9 },
  win: { pad: 1, tune: 1, bass: 0.7, drums: 0.5, pluck: 1 },
  lose: { pad: 1, tune: 0.3, bass: 0.3, drums: 0, pluck: 0 }
};
const COLORS = {
  cuerda: { wave: 'triangle', bright: 2600, decay: 0.55, second: ['sawtooth', 1, 0.16] },
  bronce: { wave: 'sawtooth', bright: 1500, decay: 0.34, second: ['square', 1, 0.2] },
  juguete: { wave: 'sine', bright: 6000, decay: 0.42, second: ['sine', 4, 0.22] },
  aire: { wave: 'sine', bright: 3000, decay: 0.9, second: ['triangle', 2, 0.14] }
};
const hz = (midi) => 440 * 2 ** ((midi - 69) / 12);

export class Music {
  constructor(ctx, out, noise, { id, music }) {
    const { mood = 'menor', tempo = 100, root = 48, color = 'cuerda', chords, seed } = music;
    const scale = MOODS[mood] ?? mood;
    Object.assign(this, { ctx, noise, root, beat: 60 / tempo, scale: SCALES[scale] ?? SCALES.menor, chords: chords ?? CHORDS[scale] ?? CHORDS.menor, color: COLORS[color] ?? COLORS.cuerda });
    this.level = { ...MOMENTS.title };
    this.step = 0; // semicorcheas
    this.at = ctx.currentTime + 0.1;
    this.out = ctx.createGain();
    this.out.gain.value = 0.5;
    this.out.connect(out);
    this.hall = this.makeHall();
    this.compose(random(seed ?? [...id].reduce((sum, letter) => sum * 31 + letter.charCodeAt(0), 7)));
    this.timer = setInterval(() => this.ahead(), 60);
  }
  makeHall() {
    const { ctx } = this;
    const hall = ctx.createConvolver();
    const size = ctx.sampleRate * 1.8;
    hall.buffer = ctx.createBuffer(2, size, ctx.sampleRate);
    for (let side = 0; side < 2; side++) hall.buffer.getChannelData(side).forEach((_, i, data) => (data[i] = (Math.random() * 2 - 1) * (1 - i / size) ** 3.2));
    const gain = ctx.createGain();
    gain.gain.value = 0.3;
    hall.connect(gain).connect(this.out);
    return hall;
  }
  // Una idea de dos compases que vuelve con variaciones: A A' B A
  compose(next) {
    const idea = () => {
      const notes = [];
      let degree = next.pick([0, 2, 4]);
      for (let at = 0; at < 32; ) {
        const long = next.pick([2, 2, 4, 4, 6, 8]);
        if (next() > 0.2) notes.push({ at, long: Math.min(long, 32 - at), degree });
        degree = Math.max(-2, Math.min(9, degree + next.pick([-2, -1, -1, 1, 1, 2])));
        at += long;
      }
      return notes;
    };
    const a = idea();
    const b = idea();
    const end = a.map((note, i) => (i >= a.length - 2 ? { ...note, degree: next.pick([0, 2, 4]) } : note));
    this.tune = [a, end, b, end];
    this.pattern = Array.from({ length: 8 }, () => next.pick([0, 2, 4, 7]));
    this.kick = [0, 8, ...(next() < 0.5 ? [10] : [6])];
  }
  go(moment) {
    this.wanted = MOMENTS[moment] ?? MOMENTS.calm;
  }
  note(degree, octave = 0) {
    const size = this.scale.length;
    return this.root + octave * 12 + this.scale[((degree % size) + size) % size] + Math.floor(degree / size) * 12;
  }
  ahead() {
    if (this.ctx.state !== 'running') return;
    if (this.at < this.ctx.currentTime - 0.5) this.at = this.ctx.currentTime + 0.05; // la pestaña estuvo dormida
    while (this.at < this.ctx.currentTime + 0.25) {
      this.play(this.step, this.at);
      this.at += this.beat / 4;
      this.step++;
    }
  }
  play(step, at) {
    const inBar = step % 16;
    const bar = Math.floor(step / 16);
    if (inBar === 0 && this.wanted) this.level = this.wanted;
    const { level, beat } = this;
    const chord = this.chords[bar % this.chords.length] - 1;
    if (inBar === 0 && level.pad) [0, 2, 4].forEach((degree) => this.pad(hz(this.note(chord + degree, 1)), at, beat * 4, level.pad * 0.055));
    if (level.bass && [0, 6, 8, 14].includes(inBar)) this.pluck(hz(this.note(chord + (inBar === 14 ? 4 : 0), -1)), at, beat * 0.9, level.bass * 0.3, { wave: 'triangle', bright: 700, decay: 0.4 });
    if (level.pluck > 0.3 && step % 2 === 0) this.pluck(hz(this.note(chord + this.pattern[(step / 2) % 8], 1)), at, 0.3, level.pluck * 0.07, this.color);
    const note = this.tune[Math.floor(bar / 2) % 4].find((item) => item.at === step % 32);
    // En los momentos tranquilos la melodía descansa una vuelta de cada dos
    if (note && level.tune && (level.tune > 0.6 || Math.floor(bar / 8) % 2 === 0)) this.pluck(hz(this.note(note.degree, 2)), at, (note.long * beat) / 4, level.tune * 0.17, this.color);
    if (level.drums) this.drums(inBar, at, level.drums);
  }
  pluck(frequency, at, long, gain, { wave, bright, decay, second }) {
    const { ctx } = this;
    const shape = ctx.createGain();
    const time = Math.max(0.12, Math.min(long, 1.4) * 0.5 + decay);
    shape.gain.setValueAtTime(0, at);
    shape.gain.linearRampToValueAtTime(gain, at + 0.008);
    shape.gain.exponentialRampToValueAtTime(0.0006, at + time);
    const filter = Object.assign(ctx.createBiquadFilter(), { type: 'lowpass' });
    filter.frequency.setValueAtTime(bright * 1.6, at);
    filter.frequency.exponentialRampToValueAtTime(Math.max(200, bright * 0.4), at + time);
    filter.connect(shape);
    shape.connect(this.out);
    shape.connect(this.hall);
    [[wave, 1, 1], ...(second ? [second] : [])].forEach(([type, times, share]) => {
      const voice = Object.assign(ctx.createOscillator(), { type });
      voice.frequency.value = frequency * times;
      const part = ctx.createGain();
      part.gain.value = share;
      voice.connect(part).connect(filter);
      voice.start(at);
      voice.stop(at + time + 0.05);
    });
  }
  pad(frequency, at, long, gain) {
    const { ctx } = this;
    const shape = ctx.createGain();
    shape.gain.setValueAtTime(0, at);
    shape.gain.linearRampToValueAtTime(gain, at + long * 0.35);
    shape.gain.linearRampToValueAtTime(0, at + long * 1.15);
    const filter = Object.assign(ctx.createBiquadFilter(), { type: 'lowpass' });
    filter.frequency.value = 1100;
    filter.connect(shape);
    shape.connect(this.out);
    shape.connect(this.hall);
    [-4, 4].forEach((detune) => {
      const voice = Object.assign(ctx.createOscillator(), { type: 'sawtooth' });
      voice.frequency.value = frequency;
      voice.detune.value = detune;
      voice.connect(filter);
      voice.start(at);
      voice.stop(at + long * 1.2);
    });
  }
  drums(step, at, level) {
    const { ctx } = this;
    if (this.kick.includes(step)) {
      const voice = ctx.createOscillator();
      voice.frequency.setValueAtTime(130, at);
      voice.frequency.exponentialRampToValueAtTime(44, at + 0.12);
      const shape = ctx.createGain();
      shape.gain.setValueAtTime(0.42 * level, at);
      shape.gain.exponentialRampToValueAtTime(0.001, at + 0.2);
      voice.connect(shape).connect(this.out);
      voice.start(at);
      voice.stop(at + 0.22);
    }
    if (step === 4 || step === 12) this.hiss(at, 0.14, 0.16 * level, 1900, 'bandpass');
    if (step % 2 === 0) this.hiss(at, 0.035, (step % 4 ? 0.05 : 0.08) * level, 7000, 'highpass');
  }
  hiss(at, secs, gain, frequency, type) {
    const { ctx } = this;
    const source = Object.assign(ctx.createBufferSource(), { buffer: this.noise });
    const filter = Object.assign(ctx.createBiquadFilter(), { type });
    filter.frequency.value = frequency;
    const shape = ctx.createGain();
    shape.gain.setValueAtTime(gain, at);
    shape.gain.exponentialRampToValueAtTime(0.0008, at + secs);
    source.connect(filter).connect(shape).connect(this.out);
    source.start(at, Math.random() * 0.5, secs + 0.05);
  }
  stop() {
    clearInterval(this.timer);
  }
}
