/*
 * Quantum Frontier: música que sigue la partida
 * La toca una orquesta (orchestra.js: melodías, acordes y arreglos) sobre una banda de batería, bajo y guitarras. La banda de cada
 * sistema está en assets/music/<sistema>.txt, en el formato de PAMPAD: se puede abrir, cambiar y volver a exportar desde ahí.
 * Cada uno de sus ocho tracks es un momento (Calma, Viaje, Tensión, Pelea, Jefe, Furia, Victoria, Estación).
 * Los .bin son las grabaciones de instrumentos: core (banda), orquesta, y uno por sistema (ver music/CREDITOS.txt).
 * Índice: readTheme (lee el .txt) · Sampler (grabaciones) · Score (mezcla, pasos y transiciones)
 * Todo comparte tempo y compás, así un momento pasa al siguiente sin cortar la música. Quién decide el momento: sound.js.
 */
const MUSIC_URL = './quantumfrontier/assets/music/';
const TRACKS = ['BOMBO', 'CAJA', 'HIHAT', 'PERCU', 'BAJO', 'GUITARRA', 'ACORDES', 'MELODIA'];
const SCALES = { menor: [0, 2, 3, 5, 7, 8, 10], mayor: [0, 2, 4, 5, 7, 9, 11], dorica: [0, 2, 3, 5, 7, 9, 10] };
const MOODS = { triste: 'menor', oscuro: 'menor', blues: 'menor', pop: 'mayor', alegre: 'mayor', groove: 'dorica' };
const NOTE_NAMES = ['do', 'do#', 're', 're#', 'mi', 'fa', 'fa#', 'sol', 'sol#', 'la', 'la#', 'si'];
const plain = (text) => text.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim();
const midiHz = (midi) => 440 * 2 ** ((midi - 69) / 12);

// Las siete notas de la melodía del viaje que vuelven a casa: suenan al limpiar una zona. En semitonos desde la nota base
const MOTIF = [7, 12, 10, 7, 5, 2, 0];

// ---------- Archivo de PAMPAD ----------
function readTheme(text) {
  const theme = { bpm: 100, swing: 0, key: 0, sections: {} };
  let part = null;
  text.split(/\r?\n/).forEach((raw) => {
    const line = raw.trim();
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
const LOOPED = /^or_(cuerdas|graves|trompas|trombones|trompetas|coro)$/; // las que se sostienen
const LOOP = { from: 1.05, tail: 0.05, blend: 0.6 }; // segundos: dónde vuelve, qué se descarta al final y cuánto dura el fundido
// Un .bin son varios mp3 pegados, con el índice adelante. keep recibe cada uno ya listo para sonar
async function readBank(ctx, name, keep) {
  const response = await fetch(`${MUSIC_URL}${name}.bin`);
  if (!response.ok) throw new Error(`${name}.bin: ${response.status}`);
  const data = await response.arrayBuffer();
  const size = new DataView(data).getUint32(0, true);
  const index = JSON.parse(new TextDecoder().decode(new Uint8Array(data, 4, size)));
  let at = 4 + size;
  // De a uno: decodificar todo junto traba el dibujo en un teléfono
  for (const [file, length] of index) {
    keep(file, await ctx.decodeAudioData(data.slice(at, at + length)));
    at += length;
  }
}
// El mp3 trae unos milisegundos de silencio al principio: sin sacarlos todo entra tarde
function trimStart(ctx, buffer) {
  const data = buffer.getChannelData(0);
  const end = Math.min(data.length, 22050);
  let peak = 0;
  for (let i = 0; i < end; i++) peak = Math.max(peak, Math.abs(data[i]));
  let from = 0;
  while (from < end && Math.abs(data[from]) < peak * 0.004) from++;
  from = Math.max(0, from - 6);
  if (from < 16) return buffer;
  const cut = ctx.createBuffer(buffer.numberOfChannels, data.length - from, buffer.sampleRate);
  for (let c = 0; c < buffer.numberOfChannels; c++) cut.getChannelData(c).set(buffer.getChannelData(c).subarray(from));
  return cut;
}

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
  fetchBank(name) {
    return readBank(this.ctx, name, (file, buffer) => this.keep(file, trimStart(this.ctx, buffer), name));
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
    if (LOOPED.test(key)) buffer = this.closeLoop(buffer);
    if (/^(bd|sn|hh|pc|fx)_/.test(key)) {
      const force = Number(tail[0]) > 0 ? 1 : 0;
      this.hits[key] ??= [[], []];
      this.hits[key][force].push({ buffer, bank });
    } else (this.notes[key] ??= []).push({ midi: Number(tail), buffer, bank, loop: LOOPED.test(key) && [LOOP.from, buffer.duration - LOOP.tail] });
  }
  // Nota que se puede sostener lo que haga falta: el final del tramo que se repite se funde con lo que hay antes del principio
  closeLoop(buffer) {
    const { sampleRate, length } = buffer;
    const from = Math.round(LOOP.from * sampleRate);
    const to = length - Math.round(LOOP.tail * sampleRate);
    const blend = Math.round(LOOP.blend * sampleRate);
    for (let c = 0; c < buffer.numberOfChannels; c++) {
      const data = buffer.getChannelData(c);
      const start = data.slice(from - blend, from);
      for (let i = 0; i < blend; i++) {
        const k = i / blend;
        data[to - blend + i] = data[to - blend + i] * Math.cos((k * Math.PI) / 2) + start[i] * Math.sin((k * Math.PI) / 2);
      }
    }
    return buffer;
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
    return { buffer: zone.buffer, rate: 2 ** ((midi - zone.midi) / 12), loop: zone.loop };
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
// track: letra del archivo. off: instrumentos de la banda que callan. cut: brillo de toda la música, en Hz. pad: colchón de sintetizador
const RHYTHM = ['BOMBO', 'CAJA', 'HIHAT', 'PERCU'];
const SUNG = ['ACORDES', 'MELODIA']; // lo que toca la orquesta
const MOMENTS = {
  title: { track: 'A', off: TRACKS, cut: 17000, pad: 0.35, level: 0.95 },
  calm: { track: 'A', off: ['BAJO', ...SUNG], cut: 15000, pad: 0.55, level: 1 },
  travel: { track: 'B', off: SUNG, cut: 18000, pad: 0.2, level: 1 },
  tension: { track: 'C', off: SUNG, cut: 12000, pad: 0.3, level: 1 },
  fight: { track: 'D', off: SUNG, cut: 20000, pad: 0, level: 0.9 },
  boss: { track: 'E', off: SUNG, cut: 20000, pad: 0, level: 0.88 },
  rage: { track: 'F', off: SUNG, cut: 20000, pad: 0, level: 0.8 },
  win: { track: 'G', off: [...SUNG, 'GUITARRA'], cut: 20000, pad: 0, level: 0.85 },
  station: { track: 'H', cut: 12000, pad: 0.35, level: 1.35 },
  story: { track: 'H', off: TRACKS, cut: 9000, pad: 0.35, level: 1.25 },
  lost: { track: 'A', off: TRACKS, cut: 4200, pad: 0.4, level: 1.3 },
  warp: { track: 'A', off: TRACKS, cut: 14000, pad: 0.3, level: 0.9 }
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
    this.orchestra = new Orchestra(this);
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
    hall.buffer = createHall(ctx, 3);
    this.hall = gain(1, hall);
    // La orquesta ya viene ecualizada: entra después del color de la banda
    this.stage = gain(1, tone('peaking', 100, -3.5, tone('highshelf', 3000, 5, this.filter)));
    hall.connect(gain(0.9, this.stage));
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
      PAD: [0.8, 0, 0.5, 0],
      ...Object.fromEntries(Object.entries(SECTIONS).map(([name, { pan, room }]) => [name, [1, pan, room, 0]]))
    };
    this.lanes = Object.fromEntries(
      Object.entries(places).map(([name, [volume, pan, room, echo]]) => {
        const lane = gain(volume);
        const bus = SECTIONS[name] ? this.stage : this.bus;
        const side = ctx.createStereoPanner?.();
        if (side) {
          side.pan.value = pan;
          lane.connect(side);
          side.connect(bus);
        } else lane.connect(bus);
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
    this.sampler.load('orquesta').then(() => {
      // La portada espera a la orquesta para empezar por el principio
      if (this.moment === 'title' && this.theme === this.themes[id]) this.start(this.theme, 'title', this.ctx.currentTime + 0.1);
    });
    this.sampler.load(id);
    this.sampler.forget(['core', 'orquesta', id]);
    return this.themes[id];
  }
  start(theme, moment, time) {
    this.theme = theme;
    this.system = Object.keys(this.themes).find((id) => this.themes[id] === theme);
    this.moment = moment;
    this.pending = null;
    this.count = 0;
    this.padChord = null;
    this.nextTime = time;
    this.stepLength = 60 / theme.bpm / 4;
    this.echo.delayTime.setValueAtTime(this.stepLength * 3, time);
    this.shape(time, 0.4);
    this.orchestra.open(time, 0.5);
  }
  // Cuánto dura una vuelta de un momento, en segundos
  lengthOf(moment) {
    return (this.orchestra.cue(this.system, moment)?.bars || 4) * 16 * this.stepLength;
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
    const cue = this.orchestra.cue(this.system, this.moment);
    const bar = Math.floor(count / 16);
    const chord = cue ? cue.chords[bar % cue.bars] : { root: 0, tones: [0, 3, 7] };
    this.lift = cue?.up || 0;
    if (cue && count % 4 === 0) this.orchestra.playBeat(cue, count / 4, time);
    const padChord = `${this.moment}${chord.root}${chord.tones}`;
    if (moment.pad && this.padChord !== padChord && (count % 16 === 0 || this.padChord === null)) {
      this.padChord = padChord;
      this.playPad(time, chord, moment);
    }
    if (!part) return;
    TRACKS.forEach((track) => {
      if (moment.off?.includes(track) || (track === 'MELODIA' && bar % 4 > 1)) return;
      const grid = part.grid[track];
      const step = count % part.length;
      const mark = grid?.[step % grid.length];
      if (!mark || mark === '.' || this.isThin(track, step)) return;
      if (RHYTHM.includes(track)) this.playDrum(track, part.styles[track], time, this.accent(track, step));
      else this.playMelodic(track, part, Number(mark), chord, step, time);
    });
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
    this.orchestra.open(time, isHot || next === 'win' ? 0.07 : wasHot ? 0.7 : 0.45);
    if (isHot && !wasHot) this.strike(time, next === 'fight' ? 0.7 : 1);
    else if (next === 'win') this.strike(time, 1);
    else if (isHot) this.strike(time, 0.85);
    else if (wasHot) this.orchestra.hit('bd_gran', time, 0.9); // el último golpe, y queda la sala
  }
  // Entrada fuerte: platillos, bombo grande y timbal en la raíz
  strike(time, force) {
    this.orchestra.hit('pc_choque', time, force);
    this.orchestra.hit('bd_gran', time, force);
    this.orchestra.note({ use: 'timbal', midi: 38 + (this.home % 12), force }, time, 1);
  }

  // ---------- Notas ----------
  // La nota base de la música en este momento, en la octava del bajo
  get home() {
    const { key } = this.theme;
    return 36 + (key > 7 ? key - 12 : key) + (this.lift || 0);
  }
  // Nota 1 a 8 sobre un acorde: 1 raíz, 3 tercera, 5 quinta, 8 octava, y las de paso
  tone({ root, tones }, value) {
    const steps = [0, 2, tones[1], 5, tones[2] ?? 7, tones[1] === 3 ? 8 : 9, tones[3] ?? 10];
    return root + steps[(value - 1) % 7] + 12 * Math.floor((value - 1) / 7);
  }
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
  playMelodic(track, part, value, chord, step, time) {
    const grid = part.grid[track];
    let length = 1;
    const longest = track === 'ACORDES' ? 16 : track === 'MELODIA' ? 8 : 4;
    while (length < longest && grid[(step + length) % grid.length] === '.') length++;
    const seconds = length * this.stepLength;
    const force = step % 4 === 0 ? 1 : 0.8;
    const style = VOICES[part.styles[track]] ? part.styles[track] : BASIC_VOICE[track];
    const { home } = this;
    const low = home - (chord.root > 6 ? 12 : 0); // los acordes de arriba bajan una octava, para no saltar
    if (track === 'BAJO') this.playNote(track, style, low + this.tone(chord, value), seconds, force, time);
    else if (track === 'GUITARRA') {
      const midi = low + this.tone(chord, value) + (style === 'saturada' ? 0 : 12);
      this.playNote(track, style, midi, seconds, force, time);
      if (style === 'saturada') this.playNote(track, style, midi + 7, seconds, force, time, 1);
    } else if (track === 'ACORDES') {
      // Las notas en la misma zona del teclado, para no saltar de grave a agudo en cada acorde
      chord.tones.forEach((tone, i) => this.playNote(track, style, near(home + chord.root + tone, 63), seconds, force * 0.85, time + i * 0.012));
    } else this.playNote(track, style, this.degree(part.scale, value) + 60 + this.theme.key, seconds, force, time);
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
  // Las siete notas en trompas, vibráfono y campanita. slow: cuántos pasos dura cada una
  playMotif(time, slow = 4, volume = 1) {
    const { key } = this.theme;
    MOTIF.forEach((value, i) => {
      const at = time + i * slow * this.stepLength;
      const midi = 60 + (key > 5 ? key - 12 : key) + value;
      this.orchestra.note({ use: 'trompas', midi, force: volume * 0.6 }, at, slow * this.stepLength);
      this.playNote('MELODIA', 'vibrafono', midi + 12, slow * this.stepLength, volume * 0.8, at);
      this.playNote('MELODIA', 'campanita', midi + 24, slow * this.stepLength, volume * 0.35, at + 0.01);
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
  // Colchón de sintetizador: las notas del acorde, cada una con dos ondas apenas desafinadas, una a cada lado
  playPad(time, chord, moment) {
    const { ctx } = this;
    const attack = 1.2;
    const seconds = 32 * this.stepLength;
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.Q.value = 0.7;
    const bright = 1050;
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
    this.oldPad?.gain.setTargetAtTime(0, time, 0.8);
    this.oldPad = gain;
    const root = this.home + 12 + chord.root;
    const tones = chord.tones.map((tone) => near(root + tone, 59));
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
    voice(near(root, 43), 'triangle', 0, 0, 0.5);
  }
}

// Sala de conciertos: unos primeros rebotes sueltos y después ruido que se apaga y se vuelve opaco, distinto en cada oído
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
      data[i] = last * Math.exp(-6.2 * k) * Math.min(1, Math.max(0, i / ctx.sampleRate - 0.012) / 0.03);
    }
    for (let n = 0; n < 9; n++) data[Math.floor(ctx.sampleRate * (0.011 + 0.008 * n + Math.random() * 0.006))] += (n % 2 ? -0.5 : 0.5) * 0.8 ** n;
    for (let i = 0; i < length; i++) energy += data[i] ** 2;
    const scale = 1 / Math.sqrt(energy); // misma fuerza con cualquier duración
    for (let i = 0; i < length; i++) data[i] *= scale;
  }
  return buffer;
}
