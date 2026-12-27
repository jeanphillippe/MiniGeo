/*
 * Quantum Frontier: música que sigue la partida
 * Cada sistema tiene un tema en assets/music/<sistema>.txt, en el formato de PAMPAD: se puede abrir, cambiar y volver a exportar
 * desde ahí. Cada uno de sus ocho tracks es un momento (Calma, Viaje, Tensión, Pelea, Jefe, Furia, Victoria, Estación).
 * Los .bin son las grabaciones de instrumentos de PAMPAD, juntas en un archivo por sistema (ver music/CREDITOS.txt).
 * Índice: ThemeFile (lee el .txt) · Sampler (grabaciones) · Score (toca los pasos y hace las transiciones)
 * Todo comparte tempo y compás, así un momento pasa al siguiente sin cortar la música. Quién decide el momento: sound.js.
 */
const MUSIC_URL = './quantumfrontier/assets/music/';
const TRACKS = ['BOMBO', 'CAJA', 'HIHAT', 'PERCU', 'BAJO', 'GUITARRA', 'ACORDES', 'MELODIA'];
const SCALES = { menor: [0, 2, 3, 5, 7, 8, 10], mayor: [0, 2, 4, 5, 7, 9, 11], dorica: [0, 2, 3, 5, 7, 9, 10] };
const MOODS = { triste: 'menor', oscuro: 'menor', blues: 'menor', pop: 'mayor', alegre: 'mayor', groove: 'dorica' };
const NOTE_NAMES = ['do', 'do#', 're', 're#', 'mi', 'fa', 'fa#', 'sol', 'sol#', 'la', 'la#', 'si'];
const plain = (text) => text.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim();
const midiHz = (midi) => 440 * 2 ** ((midi - 69) / 12);

// La melodía de la novela: siete notas, como los siete golpes. La pregunta queda abierta y la respuesta vuelve a casa
const MOTIF = { ask: [5, 8, 7, 5, 4, 5, 2], answer: [5, 8, 7, 5, 4, 2, 1] };

// ---------- Archivo de PAMPAD ----------
function readTheme(text) {
  const theme = { bpm: 100, swing: 0, key: 0, sections: {}, chords: {} };
  let part = null;
  text.split(/\r?\n/).forEach((raw) => {
    const line = raw.trim();
    const chords = line.match(/^#\s*ACORDES\s+(.*)$/);
    if (chords) {
      chords[1].split(/\s+/).forEach((item) => {
        const [letter, list] = item.split('=');
        if (list) theme.chords[letter] = list.split('-').map(Number);
      });
    }
    if (!line || line[0] === '#') return;
    const letter = line.match(/^\[([A-H])\]$/)?.[1];
    if (letter) {
      part = { letter, name: letter, scale: SCALES.menor, styles: {}, grid: {}, length: 16 };
      theme.sections[letter] = part;
      return;
    }
    const field = line.match(/^([A-Za-zÁÉÍÓÚáéíóú]+)\s*:\s*(.*)$/);
    if (field) {
      const [, name, value] = field;
      const key = plain(name);
      if (key === 'bpm') theme.bpm = Math.max(50, Math.min(180, Number(value) || 100));
      else if (key === 'swing') theme.swing = Math.max(0, Math.min(60, Number(value) || 0));
      else if (key === 'tono') theme.key = Math.max(0, NOTE_NAMES.indexOf(plain(value).split(' ')[0]));
      else if (part && key === 'seccion') part.name = value;
      else if (part && key === 'ambiente') part.scale = SCALES[MOODS[plain(value)] || 'menor'];
      else if (part && key === 'estilos') {
        value.split(/\s+/).forEach((item) => {
          const [track, style] = item.split('=');
          const index = TRACK_NAMES[track];
          if (index !== undefined && style) part.styles[TRACKS[index]] = plain(style.split('+')[0].replace(/_/g, ' '));
        });
      }
      return;
    }
    const row = line.match(/^(\S+)\s+([x1-8.\s]+)$/i);
    if (!part || !row || TRACK_NAMES[row[1]] === undefined) return;
    const steps = row[2].replace(/\s/g, '');
    part.grid[TRACKS[TRACK_NAMES[row[1]]]] = steps;
    part.length = Math.max(part.length, steps.length);
  });
  return theme;
}
// PAMPAD exporta los instrumentos en inglés y acepta los dos idiomas
const TRACK_NAMES = {
  ...Object.fromEntries(TRACKS.map((name, i) => [name, i])),
  ...{ BD: 0, SN: 1, HH: 2, PC: 3, BS: 4, GT: 5, CH: 6, LD: 7 },
  ...{ KICK: 0, SNARE: 1, 'HI-HAT': 2, PERC: 3, BASS: 4, GUITAR: 5, CHORDS: 6, MELODY: 7 }
};

// ---------- Grabaciones ----------
class Sampler {
  constructor(ctx) {
    this.ctx = ctx;
    this.hits = {}; // golpes: { bombo: [[suaves], [fuertes]] }
    this.notes = {}; // notas: { guitarra: [{ midi, buffer }] }
    this.loading = {};
  }
  load(name) {
    return (this.loading[name] ??= this.fetchBank(name).catch((error) => {
      console.warn('Música:', error);
      delete this.loading[name]; // se vuelve a intentar la próxima vez
    }));
  }
  async fetchBank(name) {
    const response = await fetch(`${MUSIC_URL}${name}.bin`);
    if (!response.ok) throw new Error(`${name}.bin: ${response.status}`);
    const data = await response.arrayBuffer();
    const size = new DataView(data).getUint32(0, true);
    const index = JSON.parse(new TextDecoder().decode(new Uint8Array(data, 4, size)));
    let at = 4 + size;
    // De a uno: decodificar todo junto traba el dibujo en un teléfono
    for (const [file, length] of index) {
      const buffer = await this.ctx.decodeAudioData(data.slice(at, at + length));
      at += length;
      this.keep(file, this.trim(buffer), name);
    }
  }
  // Libera las grabaciones de los sistemas anteriores: en un teléfono la memoria importa
  forget(names) {
    const isUsed = ({ bank }) => names.includes(bank);
    Object.keys(this.loading).forEach((name) => names.includes(name) || delete this.loading[name]);
    Object.entries(this.notes).forEach(([key, list]) => {
      this.notes[key] = list.filter(isUsed);
      if (!this.notes[key].length) delete this.notes[key];
    });
    Object.values(this.hits).forEach((sides) => sides.forEach((list, i) => (sides[i] = list.filter(isUsed))));
  }
  keep(file, buffer, bank) {
    const [, key, tail] = file.match(/^(.*)_(\d+)$/);
    if (/^(bd|sn|hh|pc)_/.test(key)) {
      const force = Number(tail[0]) > 0 ? 1 : 0;
      this.hits[key] ??= [[], []];
      this.hits[key][force].push({ buffer, bank });
    } else (this.notes[key] ??= []).push({ midi: Number(tail), buffer, bank });
  }
  // El mp3 trae unos milisegundos de silencio al principio: sin sacarlos todo entra tarde
  trim(buffer) {
    const data = buffer.getChannelData(0);
    const end = Math.min(data.length, 22050);
    let peak = 0;
    for (let i = 0; i < end; i++) peak = Math.max(peak, Math.abs(data[i]));
    let from = 0;
    while (from < end && Math.abs(data[from]) < peak * 0.004) from++;
    from = Math.max(0, from - 6);
    if (from < 16) return buffer;
    const cut = this.ctx.createBuffer(buffer.numberOfChannels, data.length - from, buffer.sampleRate);
    for (let c = 0; c < buffer.numberOfChannels; c++) cut.getChannelData(c).set(buffer.getChannelData(c).subarray(from));
    return cut;
  }
  hit(key, force) {
    const [soft = [], hard = []] = this.hits[key] || [];
    const list = (force > 0.8 && hard.length) || !soft.length ? hard : soft;
    return list[Math.floor(Math.random() * list.length)]?.buffer;
  }
  // La grabación más cercana y a qué velocidad hay que tocarla para que dé esa nota
  note(keys, midi) {
    const key = keys.find((name) => this.notes[name]);
    if (!key) return null;
    const zone = this.notes[key].reduce((best, item) => (Math.abs(item.midi - midi) < Math.abs(best.midi - midi) ? item : best));
    return { buffer: zone.buffer, rate: 2 ** ((midi - zone.midi) / 12) };
  }
}

// ---------- Instrumentos ----------
// Con los nombres de estilo de PAMPAD. ring: cuánto sigue sonando después de la nota. drive: distorsión
const DRUMS = {
  banda: { BOMBO: ['bd_sala', 1], CAJA: ['sn_banda', 0.75], HIHAT: ['hh_banda', 0.42] },
  acustico: { BOMBO: ['bd_sala', 1.05], CAJA: ['sn_banda', 0.7], HIHAT: ['hh_banda', 0.36] },
  leguero: { BOMBO: ['bd_leguero', 1] },
  aro: { CAJA: ['sn_aro', 0.5] },
  ride: { HIHAT: ['hh_ride', 0.3] },
  abierto: { HIHAT: ['hh_open', 0.28] },
  shaker: { PERCU: ['pc_shaker', 0.19] },
  'tom grave': { PERCU: ['pc_ltom', 0.7] },
  tom: { PERCU: ['pc_htom', 0.6] },
  conga: { PERCU: ['pc_conga', 0.4] },
  claves: { PERCU: ['pc_claves', 0.3] },
  cencerro: { PERCU: ['pc_cowbell', 0.25] }
};
const BASIC_DRUM = { BOMBO: ['bd_leguero', 1], CAJA: ['sn_aro', 0.5], HIHAT: ['hh_banda', 0.36], PERCU: ['pc_shaker', 0.3] };
const VOICES = {
  contrabajo: { keys: ['bs_contrabajo'], gain: 0.55, ring: 0.25 },
  electrico: { keys: ['bs_electrico'], gain: 0.8, ring: 0.03 },
  apagado: { keys: ['bs_electrico'], gain: 0.85, ring: 0, max: 0.2 },
  criolla: { keys: ['gt_criolla', 'gt_electrica'], gain: 0.55, ring: 0.6 },
  acustica: { keys: ['gt_acustica', 'gt_electrica'], gain: 0.42, ring: 0.6 },
  electrica: { keys: ['gt_electrica'], gain: 0.34, ring: 0.7 },
  muteada: { keys: ['gt_muteada'], gain: 0.8, ring: 0, max: 0.22 },
  saturada: { keys: ['gt_electrica'], gain: 0.5, ring: 0.1, drive: true },
  vibrafono: { keys: ['ld_vibrafono_p'], gain: 0.2, ring: 2.2 },
  'piano viejo': { keys: ['ch_vertical_p', 'ld_vibrafono_p'], gain: 0.34, ring: 1.4 },
  piano: { keys: ['ch_vertical_p', 'ld_vibrafono_p'], gain: 0.34, ring: 1.4 },
  organo: { keys: ['ch_organo', 'ld_vibrafono_p'], gain: 0.16, ring: 0.5, soft: 0.12 },
  armonica: { keys: ['ld_armonica_p', 'ld_vibrafono_p'], gain: 0.3, ring: 0.25, soft: 0.05, vibrato: true },
  marimba: { keys: ['ld_marimba_p', 'ld_marimba_f', 'ld_vibrafono_p'], gain: 0.4, ring: 0.8 },
  flauta: { keys: ['ld_flauta', 'ld_vibrafono_p'], gain: 0.34, ring: 0.2, soft: 0.05, vibrato: true },
  trompeta: { keys: ['ld_trompeta_p', 'ld_trompeta_f', 'ld_vibrafono_p'], gain: 0.34, ring: 0.2, soft: 0.03, drop: 12, vibrato: true },
  campanita: { keys: ['ld_campanita_p'], gain: 0.22, ring: 2 }
};
const BASIC_VOICE = { BAJO: 'contrabajo', GUITARRA: 'electrica', ACORDES: 'vibrafono', MELODIA: 'vibrafono' };

// ---------- Momentos ----------
// track: letra del archivo. off: instrumentos callados. bars: compases por acorde. cut: brillo de toda la música, en Hz.
// pad: colchón de fondo. rest: cada cuántas vueltas de dos compases canta la melodía (1: siempre). motif: suena la melodía de la novela
const RHYTHM = ['BOMBO', 'CAJA', 'HIHAT', 'PERCU'];
const MOMENTS = {
  title: { track: 'A', off: ['BOMBO', 'BAJO', 'MELODIA'], bars: 2, cut: 9000, pad: 1, rest: 9, motif: 2 },
  calm: { track: 'A', bars: 2, cut: 15000, pad: 0.95, rest: 3, motif: 4 },
  travel: { track: 'B', bars: 2, cut: 16000, pad: 0.75, rest: 2, motif: 6 },
  tension: { track: 'C', bars: 1, cut: 11000, pad: 0.6, rest: 1, level: 1.15 },
  fight: { track: 'D', bars: 1, cut: 18000, pad: 0.3, rest: 2, level: 1.4 },
  boss: { track: 'E', bars: 1, cut: 18000, pad: 0.35, rest: 1, level: 1.15 },
  rage: { track: 'F', bars: 1, cut: 18000, pad: 0.35, rest: 1, level: 1.14 },
  win: { track: 'G', bars: 1, cut: 18000, pad: 0.9, rest: 1, level: 1.3 },
  station: { track: 'H', bars: 2, cut: 12000, pad: 0.5, rest: 2 },
  story: { track: 'H', off: [...RHYTHM, 'BAJO'], bars: 2, cut: 7000, pad: 1, rest: 2, motif: 3, level: 0.85 },
  lost: { track: 'A', off: [...RHYTHM, 'BAJO', 'GUITARRA', 'MELODIA'], bars: 2, cut: 2600, pad: 1, rest: 9, motif: 1, level: 0.8 },
  warp: { track: 'A', off: TRACKS, bars: 4, cut: 5000, pad: 0.8, rest: 9, level: 0.8 }
};
// Los que entran en el próximo tiempo, sin esperar al compás
const URGENT = ['fight', 'boss', 'rage', 'win', 'lost', 'warp'];
const HOT = ['fight', 'boss', 'rage'];

class Score {
  constructor(ctx, output) {
    this.ctx = ctx;
    this.sampler = new Sampler(ctx);
    this.themes = {};
    this.theme = null;
    this.moment = 'title';
    this.pending = null;
    this.intensity = 0.5; // 0 a 1: cuántos enemigos pelean. Suma o saca golpes
    this.count = 0; // pasos desde que empezó el tema: 4 por tiempo, 16 por compás
    this.nextTime = 0;
    this.padChord = null;
    this.buildMixer(output);
  }

  // ---------- Mezcla ----------
  buildMixer(output) {
    const { ctx } = this;
    const gain = (value, to) => {
      const item = ctx.createGain();
      item.gain.value = value;
      if (to) item.connect(to);
      return item;
    };
    this.level = gain(1, output); // sube y baja con el momento
    this.filter = ctx.createBiquadFilter();
    this.filter.type = 'lowpass';
    this.filter.frequency.value = 9000;
    this.filter.Q.value = 0.4;
    this.filter.connect(this.level);
    // Color general: saca un poco de barro en los medios graves y abre los agudos
    const tone = (type, frequency, amount, to) => {
      const band = ctx.createBiquadFilter();
      band.type = type;
      band.frequency.value = frequency;
      band.gain.value = amount;
      band.connect(to);
      return band;
    };
    this.bus = gain(1, tone('highpass', 34, 0, tone('peaking', 240, -5.5, tone('highshelf', 3200, 6, this.filter))));
    const hall = ctx.createConvolver();
    hall.buffer = createHall(ctx, 3.2);
    this.hall = gain(1, hall);
    hall.connect(gain(0.9, this.bus));
    // Eco a tres semicorcheas, más opaco en cada vuelta
    this.echo = ctx.createDelay(1.5);
    const dull = tone('lowpass', 2600, 0, gain(0.38, this.echo));
    this.echo.connect(dull);
    dull.connect(gain(0.5, this.bus));
    dull.connect(gain(0.35, this.hall));
    // [volumen, paneo, sala, eco]
    const places = {
      BOMBO: [0.9, 0, 0.06, 0],
      CAJA: [1.4, 0.06, 0.2, 0],
      HIHAT: [1.25, -0.28, 0.06, 0],
      PERCU: [0.85, 0.3, 0.22, 0],
      BAJO: [0.66, 0, 0.03, 0],
      GUITARRA: [1.05, 0.34, 0.28, 0.1],
      ACORDES: [1.25, -0.18, 0.45, 0.12],
      MELODIA: [1.25, 0.08, 0.5, 0.3],
      PAD: [0.8, 0, 0.5, 0]
    };
    this.lanes = Object.fromEntries(
      Object.entries(places).map(([name, [volume, pan, room, echo]]) => {
        const lane = gain(volume);
        const side = ctx.createStereoPanner?.();
        if (side) {
          side.pan.value = pan;
          lane.connect(side);
          side.connect(this.bus);
        } else lane.connect(this.bus);
        if (room) lane.connect(gain(room, this.hall));
        if (echo) lane.connect(gain(echo, this.echo));
        return [name, lane];
      })
    );
    // Guitarra distorsionada: dos equipos, uno a cada lado. Uno toca la nota y el otro la quinta
    this.amps = [-0.65, 0.65].map((pan) => {
      const input = gain(5);
      const amp = ctx.createWaveShaper();
      amp.curve = Float32Array.from({ length: 1024 }, (_, i) => Math.tanh((i / 511.5 - 1) * 2.4));
      const output = gain(0.17);
      input.connect(amp);
      amp.connect(tone('lowpass', 4200, 0, tone('peaking', 1500, 4, tone('highpass', 110, 0, output))));
      const side = ctx.createStereoPanner?.();
      if (side) {
        side.pan.value = pan;
        output.connect(side);
        side.connect(this.bus);
      } else output.connect(this.bus);
      output.connect(gain(0.15, this.hall));
      return input;
    });
  }

  // ---------- Qué suena ----------
  async load(id) {
    if (!this.themes[id]) {
      const response = await fetch(`${MUSIC_URL}${id}.txt`);
      if (!response.ok) throw new Error(`${id}.txt: ${response.status}`);
      this.themes[id] = readTheme(await response.text());
    }
    // Primero los instrumentos comunes: con eso ya suena, y los del sistema se suman cuando llegan
    await this.sampler.load('core');
    this.sampler.load(id);
    this.sampler.forget(['core', id]);
    return this.themes[id];
  }
  start(theme, moment, time) {
    this.theme = theme;
    this.moment = moment;
    this.pending = null;
    this.count = 0;
    this.padChord = null;
    this.nextTime = time;
    this.stepLength = 60 / theme.bpm / 4;
    this.echo.delayTime.setValueAtTime(this.stepLength * 3, time);
    this.shape(time, 0.4);
  }
  // Pide otro momento. Se cambia en el próximo tiempo o en el próximo compás, nunca en el medio
  go(moment) {
    if (moment === this.moment) this.pending = null;
    else this.pending = moment;
  }
  shape(time, speed) {
    const { cut, level = 1 } = MOMENTS[this.moment];
    this.level.gain.setTargetAtTime(level, time, speed);
    this.filter.frequency.setTargetAtTime(Math.min(cut, this.ceiling ?? 20000), time, speed);
  }
  // Tapa la música: poca vida, menú abierto o combate en pausa
  muffle(ceiling, time) {
    if (this.ceiling === ceiling) return;
    this.ceiling = ceiling;
    this.shape(time, 0.25);
  }

  // Programa todo lo que falta hasta un instante. La placa de sonido lo toca a tiempo aunque el juego se trabe un momento
  tick(until) {
    if (!this.theme) return;
    while (this.nextTime < until) {
      this.playStep(this.nextTime);
      const isOdd = this.count % 2 === 1;
      const swing = (this.theme.swing / 100) * 0.5 * this.stepLength;
      this.count++;
      this.nextTime += this.stepLength + (isOdd ? -swing : swing);
    }
  }
  playStep(time) {
    let { count } = this;
    // Lo urgente entra en el próximo tiempo y ese tiempo pasa a ser el primero del compás. Lo demás espera el compás
    const isUrgent = URGENT.includes(this.pending) && !(HOT.includes(this.pending) && HOT.includes(this.moment));
    if (this.pending && count % (isUrgent ? 4 : 16) === 0) {
      if (isUrgent) count = this.count = 0;
      this.change(this.pending, time);
    }
    const moment = MOMENTS[this.moment];
    const part = this.theme.sections[moment.track];
    if (!part) return;
    const chords = this.theme.chords[moment.track] || [1];
    const root = chords[Math.floor(count / (16 * moment.bars)) % chords.length] || 1;
    if (this.padChord !== `${this.moment}${root}` && (count % 16 === 0 || this.padChord === null)) {
      this.padChord = `${this.moment}${root}`;
      this.playPad(time, part.scale, root, moment);
    }
    const loop = Math.floor(count / 32);
    const sings = loop % moment.rest === moment.rest - 1;
    const isMotif = moment.motif && loop % moment.motif === moment.motif - 1 && !(sings && moment.rest === 1);
    TRACKS.forEach((track) => {
      if (moment.off?.includes(track)) return;
      if (track === 'MELODIA' && (!sings || isMotif)) return;
      const grid = part.grid[track];
      const step = count % part.length;
      const mark = grid?.[step % grid.length];
      if (!mark || mark === '.' || this.isThin(track, step)) return;
      if (RHYTHM.includes(track)) this.playDrum(track, part.styles[track], time, this.accent(track, step));
      else this.playMelodic(track, part, Number(mark), root, step, time);
    });
    if (isMotif && count % 32 === 0) this.playMotif(this.moment === 'lost' ? 'ask' : loop % 2 ? 'answer' : 'ask', time, part.scale);
  }
  // Con pocos enemigos la batería deja aire; con muchos suena entera
  isThin(track, step) {
    if (this.moment !== 'fight') return false;
    if (track === 'HIHAT') return this.intensity < 0.45 && step % 2 === 1;
    if (track === 'GUITARRA') return this.intensity < 0.3 && step % 4 !== 0;
    return track === 'PERCU' && this.intensity < 0.2;
  }
  accent(track, step) {
    const base = step % 4 === 0 ? 1 : step % 2 === 0 ? 0.8 : 0.62;
    return Math.min(1, (track === 'CAJA' && step % 8 !== 4 ? 0.6 : base) * (0.9 + Math.random() * 0.14));
  }

  change(next, time) {
    const last = this.moment;
    this.moment = next;
    this.pending = null;
    this.padChord = null;
    const isHot = HOT.includes(next);
    const wasHot = HOT.includes(last);
    this.shape(time, isHot ? 0.05 : wasHot ? 0.9 : 0.6);
    if (isHot && !wasHot) this.strike(time, next === 'fight' ? 0.6 : 0.9);
    else if (next === 'win') this.strike(time, 1);
    else if (isHot) this.strike(time, 0.75);
    else if (wasHot) this.playHit('bd_leguero', 'BOMBO', time, 0.8, 0.8); // el último golpe, y queda la sala
  }
  // Entrada fuerte: platillo, bombo grande y dos toms antes si hay lugar
  strike(time, force) {
    this.playHit('pc_crash', 'PERCU', time, 1, 0.38 * force);
    this.playHit('bd_leguero', 'BOMBO', time, 1, 1.1 * force);
    this.playHit('pc_ltom', 'PERCU', time, 1, 0.6 * force, 0.8);
  }

  // ---------- Notas ----------
  degree(scale, value) {
    return scale[(value - 1) % 7] + 12 * Math.floor((value - 1) / 7);
  }
  playDrum(track, style, time, force) {
    const [key, volume] = DRUMS[style]?.[track] || BASIC_DRUM[track];
    this.playHit(key, track, time + (track === 'BOMBO' ? 0 : Math.random() * 0.006), force, volume * (0.35 + 0.65 * force));
  }
  playHit(key, lane, time, force, volume, rate = 1) {
    const buffer = this.sampler.hit(key, force);
    if (!buffer) return;
    const source = this.ctx.createBufferSource();
    source.buffer = buffer;
    source.playbackRate.value = rate * (0.99 + Math.random() * 0.02);
    const gain = this.ctx.createGain();
    gain.gain.value = volume;
    source.connect(gain);
    gain.connect(this.lanes[lane]);
    source.start(time);
  }
  playMelodic(track, part, value, root, step, time) {
    const { key } = this.theme;
    const grid = part.grid[track];
    let length = 1;
    const longest = track === 'ACORDES' ? 16 : track === 'MELODIA' ? 8 : 4;
    while (length < longest && grid[(step + length) % grid.length] === '.') length++;
    const seconds = length * this.stepLength;
    const force = step % 4 === 0 ? 1 : 0.8;
    const style = VOICES[part.styles[track]] ? part.styles[track] : BASIC_VOICE[track];
    const home = 12 * 3 + (key > 7 ? key - 12 : key); // la nota base, en la octava del bajo
    const chord = this.degree(part.scale, root) - (root > 4 ? 12 : 0);
    const place = (shift) => this.degree(part.scale, value + root - 1) - (root > 4 ? 12 : 0) + home + shift;
    if (track === 'BAJO') this.playNote(track, style, place(0), seconds, force, time);
    else if (track === 'GUITARRA') {
      const midi = place(style === 'saturada' ? 0 : 12);
      this.playNote(track, style, midi, seconds, force, time);
      if (style === 'saturada') this.playNote(track, style, midi + 7, seconds, force, time, 1);
    } else if (track === 'ACORDES') {
      const notes = [1, 3, 5].map((third) => this.degree(part.scale, value + root - 1 + third - 1) + home);
      // Las tres notas en la misma zona del teclado, para no saltar de grave a agudo en cada acorde
      notes.forEach((midi, i) => {
        const near = 57 + ((((midi - 57) % 12) + 12) % 12);
        this.playNote(track, style, near, seconds, force * 0.85, time + i * 0.012);
      });
      if (length > 6) this.playNote(track, style, home + chord + 12, seconds, force * 0.6, time);
    } else this.playNote(track, style, this.degree(part.scale, value) + 60 + key, seconds, force, time);
  }
  // side: en la guitarra distorsionada, por qué equipo sale
  playNote(lane, style, midi, seconds, force, time, side = 0) {
    const voice = VOICES[style];
    const found = this.sampler.note(voice.keys, midi - (voice.drop || 0));
    if (!found) return;
    const { ctx } = this;
    const source = ctx.createBufferSource();
    source.buffer = found.buffer;
    source.playbackRate.value = found.rate * 2 ** (((Math.random() - 0.5) * 5) / 1200);
    const gain = ctx.createGain();
    const peak = voice.gain * force * (0.93 + Math.random() * 0.1);
    const attack = voice.soft || 0.003;
    const hold = Math.min(seconds + voice.ring, voice.max ?? 9);
    const start = time + Math.random() * 0.008;
    gain.gain.setValueAtTime(0, start);
    gain.gain.linearRampToValueAtTime(peak, start + attack);
    gain.gain.setValueAtTime(peak, start + Math.max(attack, hold));
    gain.gain.setTargetAtTime(0, start + Math.max(attack, hold), voice.ring > 1 ? 0.5 : 0.07);
    if (voice.vibrato && seconds > 0.4) {
      const wave = ctx.createOscillator();
      const depth = ctx.createGain();
      wave.frequency.value = 5.1;
      depth.gain.setValueAtTime(0, start);
      depth.gain.setValueAtTime(0, start + 0.25);
      depth.gain.linearRampToValueAtTime(found.rate * 0.006, start + 0.7);
      wave.connect(depth);
      depth.connect(source.playbackRate);
      wave.start(start);
      wave.stop(start + hold + 0.5);
    }
    source.connect(gain);
    gain.connect(voice.drive ? this.amps[side] : this.lanes[lane]);
    source.start(start);
    source.stop(start + hold + (voice.ring > 1 ? 2.5 : 0.5));
  }
  // Siete notas en vibráfono y campanita. slow: cuántos pasos dura cada una
  playMotif(kind, time, scale = this.theme.sections.A.scale, slow = 4, volume = 1) {
    const { key } = this.theme;
    MOTIF[kind].forEach((value, i) => {
      const at = time + i * slow * this.stepLength;
      const midi = 60 + key + this.degree(scale, value);
      this.playNote('MELODIA', 'vibrafono', midi, slow * this.stepLength, volume, at);
      this.playNote('MELODIA', 'campanita', midi + 12, slow * this.stepLength, volume * 0.45, at + 0.01);
    });
  }
  // Notas sueltas dentro del tono, para que lo que se recoge suene con la música
  chime(values, spacing = 0.07, volume = 1, style = 'campanita') {
    if (!this.theme) return;
    const scale = this.theme.sections[MOMENTS[this.moment].track]?.scale || SCALES.menor;
    const now = this.ctx.currentTime + 0.01;
    values.forEach((value, i) => {
      this.playNote('MELODIA', style, 72 + this.theme.key + this.degree(scale, value), 0.2, volume, now + i * spacing);
    });
  }
  // Colchón: tres notas del acorde, cada una con dos ondas apenas desafinadas, una a cada lado
  playPad(time, scale, root, moment) {
    const { ctx } = this;
    const { key } = this.theme;
    const isHot = HOT.includes(this.moment);
    const attack = isHot ? 0.25 : 1.6;
    const seconds = moment.bars * 16 * this.stepLength;
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.Q.value = 0.7;
    const bright = isHot ? 1100 : 1050;
    filter.frequency.setValueAtTime(260, time);
    filter.frequency.linearRampToValueAtTime(bright, time + seconds * 0.55);
    filter.frequency.linearRampToValueAtTime(bright * 0.6, time + seconds);
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0, time);
    gain.gain.linearRampToValueAtTime(moment.pad * 0.075, time + attack);
    gain.gain.setValueAtTime(moment.pad * 0.075, time + Math.max(attack, seconds - 0.1));
    gain.gain.setTargetAtTime(0, time + Math.max(attack, seconds - 0.1), 0.9);
    filter.connect(gain);
    gain.connect(this.lanes.PAD);
    this.oldPad?.gain.cancelScheduledValues(time);
    this.oldPad?.gain.setTargetAtTime(0, time, isHot ? 0.15 : 0.8);
    this.oldPad = gain;
    const low = 48 + (key > 7 ? key - 12 : key);
    const tones = [1, 3, 5].map((third) => {
      const midi = this.degree(scale, root + third - 1) + low;
      return 53 + ((((midi - 53) % 12) + 12) % 12);
    });
    const voice = (midi, type, detune, pan, volume) => {
      const wave = ctx.createOscillator();
      wave.type = type;
      wave.frequency.value = midiHz(midi);
      wave.detune.value = detune;
      const part = ctx.createGain();
      part.gain.value = volume;
      wave.connect(part);
      const side = pan && ctx.createStereoPanner?.();
      if (side) {
        side.pan.value = pan;
        part.connect(side);
        side.connect(filter);
      } else part.connect(filter);
      wave.start(time);
      wave.stop(time + seconds + 5);
    };
    tones.forEach((midi) => {
      voice(midi, 'sawtooth', -8, -0.6, 0.55);
      voice(midi, 'sawtooth', 8, 0.6, 0.55);
    });
    voice(this.degree(scale, root) - (root > 4 ? 12 : 0) + low - 12, 'triangle', 0, 0, 0.5);
  }
}

// Sala grande: ruido que se apaga y se vuelve opaco, distinto en cada oído
function createHall(ctx, seconds) {
  const length = Math.floor(ctx.sampleRate * seconds);
  const buffer = ctx.createBuffer(2, length, ctx.sampleRate);
  for (let c = 0; c < 2; c++) {
    const data = buffer.getChannelData(c);
    let last = 0;
    let energy = 0;
    for (let i = 0; i < length; i++) {
      const k = i / length;
      last += (0.55 - 0.47 * k) * (Math.random() * 2 - 1 - last);
      data[i] = last * Math.exp(-6.2 * k) * Math.min(1, i / (ctx.sampleRate * 0.018));
      energy += data[i] ** 2;
    }
    const scale = 1 / Math.sqrt(energy); // misma fuerza con cualquier duración
    for (let i = 0; i < length; i++) data[i] *= scale;
  }
  return buffer;
}
