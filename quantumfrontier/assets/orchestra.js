/*
 * Quantum Frontier: la orquesta
 * Acá están las melodías, los acordes y quién toca qué en cada momento. La banda (batería, bajo, guitarra) sigue en los .txt de PAMPAD.
 * Índice: TUNES (melodías) · SCORES (cada sistema) · CUES (arreglo de cada momento) · SECTIONS (instrumentos) · Orchestra (lo toca)
 *
 * Tres melodías cuentan la historia. La del viaje (hero, siete notas) vuelve en la portada, en las peleas y en cada victoria.
 * La del enemigo (enemy) entra con los jefes. Y cada sistema tiene la suya. En la furia, la del enemigo y la del viaje se turnan.
 *
 * Melodías: nota:tiempos. Las notas son grados de la escala mayor: 1 a 7, con b o # adelante, ' una octava arriba y , una abajo.
 * Un - es silencio. La duración se repite hasta que cambia. Cada compás suma 4 y termina en |.
 * Acordes: grado y tipo, uno por compás. m menor, 7, m7, M7, m9, s suspendido, p quinta sola, h semidisminuido, o disminuido, a con novena.
 */

const TUNES = {
  hero: [
    "5:1 1':2 b7:1 | 5:1.5 4:.5 5:2 | 2:4 | 2:1 4 6:2",
    "5:1 1':2 b7:1 | 5:1.5 4:.5 2:2 | 1:4 | 5,:1 7, 2:2"
  ],
  // La misma, terminada en alto
  triumph: ["5:1 1':2 b7:1 | 5:1.5 4:.5 5:2 | 2:3 4:1 | 4:1 5 6:2 | b6:1 1':2 b6:1 | b7:1.5 1':.5 2':2 | 3':4/3 2' 3' | 1':4"],
  enemy: [
    "1:3 b3:.5 b2 | b2:3 4:.5 b3 | 1:1.5 b3:.5 b5:2 | b5:1 4 b3 b2",
    "1:3 b3:.5 5 | b6:3 5:.5 b6 | b2':2 1':1 b6 | 5:2 7"
  ]
};
const HERO_CHORDS = ['1m b3 b7 4', 'b6 b7 1m 5'];
const ENEMY_CHORDS = ['1m b2 1m #4o', '1m b6m b2 5'];

// base: nota MIDI del grado 1. lead: quién canta la melodía del sistema volando, y quién en calma. theme y fight: ocho compases cada una.
// march: redoblante de marcha. deep: tambores graves. bell: yunque
const SCORES = {
  helios: {
    base: 62,
    lead: ['trompas', 'trompas'],
    chords: '1m b7 b6 b7 1m b3 4 5',
    theme: "5:3 4:.5 b3 | 4:2 2 | b3:3 4:.5 5 | 4:1.5 5:.5 b7:2 | 1':3 b7:.5 5 | 5:1.5 b7:.5 1':1 b3' | 1':2 6:1 4 | 2':1.5 7:.5 5:2",
    battle: '1m 1m b6 b7 1m 1m b3 5',
    fight:
      "1:.75 1:.25 b3:.5 4 5:2 | 5:.75 5:.25 b7:.5 5 4:1 b3 | 1':1.5 5:.5 b3:1 4 | 5:1.5 4:.5 2:2 | 1:.75 1:.25 b3:.5 4 5:2 | 1':.75 1':.25 b7:.5 5 b7:1 1' | b3':1.5 1':.5 b7:1 5 | 7:1 2' 5:2"
  },
  nyx: {
    base: 60,
    lead: ['trompas', 'cuerdas'],
    deep: true,
    chords: '1m b6 1m b2 4m b6 5s 5',
    theme: "1:1.5 2:.5 b3:1 5 | b6:3 5:1 | b3:1.5 2:.5 1:1 5, | b2:2 4 | b6:1.5 5:.5 4:1 1' | b3':3 1':1 | 2':2 1' | 7:3 5:1",
    battle: '1m 1m b2 1m b6 4m b2 5',
    fight:
      "1:.5 1 b3 1 5:1 4:.5 b3 | 1:1.5 5,:.5 1:2 | b2:.5 b2 4 b2 b6:1 5:.5 4 | b3:1.5 2:.5 1:2 | b6:.5 b6 1' b6 b3':1 1':.5 b6 | b6:1 4 1':2 | b2':1.5 1':.5 b6:1 4 | 5:2 7"
  },
  lyra: {
    base: 67,
    lead: ['cuerdas', 'cuerdas'],
    chords: '1 2 4 1 6m 2 b6 b7',
    theme: "1:1 3 5:2 | #4:2 6 | 1':3 6:1 | 5:4 | 3':1.5 2':.5 1':1 6 | #4:1 6 2':2 | b3':2 1' | 2':4",
    battle: '1m b6 b7 1m b3 b6 4m 5',
    fight:
      "5:.75 5:.25 1:.5 2 b3:2 | b3:.75 b3:.25 4:.5 5 b6:2 | 4:1 5:.5 4 2:2 | b3:1.5 2:.5 1:2 | 5:.75 5:.25 b7:.5 5 b3:2 | b6:1 5:.5 4 b3:2 | 4:1 5 b6 1' | 7:2 5"
  },
  vesper: {
    base: 65,
    lead: ['trompas', 'cuerdas'],
    chords: '1m9 b6M7 2h 5 1m9 4m7 b6M7 5',
    theme: "-:1 5 1' 2' | b3':2 2':.5 1' 5:1 | b6:1.5 5:.5 4:1 2 | 7:2 5 | -:1 5 b3' 2' | 1':1.5 b3':.5 4':2 | b3':1 2' 1' 5 | 7:2 2'",
    battle: '1m b6 4m 5 1m b2 4m 5',
    fight:
      "1:.5 b3 5 b3 2:1 1 | b6:1.5 5:.5 b3:2 | 4:.5 b6 1' b6 5:1 4 | 5:1.5 4:.5 2:2 | 1:.5 b3 5 b3 1':1 b7 | b2':1.5 1':.5 b6:2 | 4:1 b6 1':.5 b6 4:1 | 7:2 2'"
  },
  keth: {
    base: 57,
    lead: ['trombones', 'trompas'],
    march: true,
    chords: '1m 1m b7 1m b6 b3 4m 5',
    theme: "1:1.5 1:.5 5:1 4:.5 b3 | 1:2 5, | 4:1.5 4:.5 b7:1 5:.5 4 | 5:4 | 1':1.5 1':.5 b6:1 b3 | 5:1.5 b7:.5 5:2 | 4:1 5:.5 b6 1':2 | 7:2 5",
    battle: '1m b7 b6 5 1m b3 b2 5',
    fight:
      "1:1/3 1 1 1:1 b3 5 | 4:1.5 b3:.5 2:2 | b3:1/3 b3 b3 b3:1 b6 5 | 5:2 7, | 1:1/3 1 1 1:1 5 1' | b7:1.5 5:.5 b3:2 | 4:1 b6 b2':2 | 7:2 5"
  },
  vharok: {
    base: 64,
    lead: ['trompas', 'cuerdas'],
    march: true,
    deep: true,
    bell: true,
    chords: '1m b6 b3 b7 1m b2 4m 5',
    theme: "1:1 b3 5:2 | b6:1.5 5:.5 b3:2 | 5:1 b7 b3':2 | 2':3 b7:1 | 1':1.5 b7:.5 5:2 | b6:2 4 | 4:1 b6 1':2 | 2':2 7",
    battle: '1m #4o b6 b7 1m b2 b6 5',
    fight:
      "1:.5 1 5 1 b3:1 2:.5 1 | #4:1 6 1':2 | b3':1 1':.5 b6 b3:2 | 4:1 b7:.5 4 2:2 | 1:.5 1 5 1 1':1 b7:.5 5 | b6:1.5 5:.5 4:2 | b6:1 1' b3' 1' | 2':2 7"
  }
};

// Dónde se sienta cada uno. gain, pan (izquierda a derecha), room (cuánta sala), attack y release en segundos
const SECTIONS = {
  cuerdas: { key: 'or_cuerdas', gain: 0.62, pan: -0.32, room: 0.42, attack: 0.09, release: 0.22, most: 90 },
  graves: { key: 'or_graves', gain: 0.42, pan: 0.3, room: 0.26, attack: 0.08, release: 0.2 },
  picado: { key: 'or_picado', gain: 0.38, pan: -0.36, room: 0.26 },
  picbajo: { key: 'or_picbajo', gain: 0.44, pan: 0.26, room: 0.18 },
  trompas: { key: 'or_trompas', gain: 0.37, pan: -0.16, room: 0.46, attack: 0.03, release: 0.12, most: 77 },
  trombones: { key: 'or_trombones', gain: 0.4, pan: 0.24, room: 0.36, attack: 0.02, release: 0.1, most: 67 },
  trompetas: { key: 'or_trompetas', gain: 0.52, pan: 0.16, room: 0.4, attack: 0.015, release: 0.1 },
  golpe: { key: 'or_golpe', gain: 0.38, pan: 0.14, room: 0.36 },
  tpcorta: { key: 'or_tpcorta', gain: 0.23, pan: 0.18, room: 0.38 },
  coro: { key: 'or_coro', gain: 0.48, pan: 0, room: 0.65, attack: 0.16, release: 0.35 },
  arpa: { key: 'or_arpa', gain: 0.38, pan: -0.42, room: 0.4 },
  timbal: { key: 'or_timbal', soft: 'or_timbalp', gain: 0.85, pan: 0.05, room: 0.34 },
  // De sintetizador: un bajo redondo que late, y la misma voz más arriba y más suave
  pulso: { synth: true, gain: 0.16, pan: 0, room: 0.12, bright: 520, fall: 0.16 },
  brillo: { synth: true, gain: 0.05, pan: 0.35, room: 0.6, bright: 1300, fall: 0.22 },
  golpes: { gain: 1, pan: 0, room: 0.42 } // bombo, tambores, redoblante, platillos y gong
};
const DRUM_LEVELS = { sub: 0.55, bd_gran: 0.8, pc_tambor: 0.7, sn_marcha: 0.26, pc_choque: 0.26, pc_gong: 0.42, pc_yunque: 0.2, fx_ola: 0.34, fx_redoble: 0.4 };
const SWELL_PEAK = 2.4; // segundos hasta el punto más fuerte de la ola de platillo

/*
 * Arreglo de cada momento, con los datos del sistema. bars: compases que dura la vuelta. up: semitonos más arriba. slow: cada acorde dura el doble.
 * soft: las notas largas entran y salen despacio. arc: la marea, puntos de 0 a 1 repartidos a lo largo de la vuelta (ver height)
 * Cada parte tiene un instrumento (de SECTIONS) y una forma de tocar:
 *   tune: melodía. oct: octavas de más. notes: acorde sostenido alrededor de esa nota MIDI (bass: solo la raíz)
 *   run: figura de semicorcheas sobre el acorde (0 raíz, 1 tercera, 2 quinta, 3 octava...), desde la nota low
 *   hit: golpes con fuerza de 1 a 9. on: compases en los que toca ('1-8,13'). min: cuántos enemigos hacen falta, de 0 a 1
 *   turn: 1 o 2, suena una vuelta sí y una no
 * drum: percusión. hit igual. at: en el primer tiempo de esos compases. into: la ola termina justo ahí. sub: golpe grave de sintetizador
 *
 * Está pensada para escucharse mucho rato: poco agudo, casi sin platillos, acordes que se derriten uno en otro, y silencios.
 * La emoción viene de la marea, que tarda uno o dos minutos en subir y bajar, y no de tocar siempre fuerte.
 */
const RUN = {
  harp: '0... 2... 4... 3...',
  heart: '0... ..0. .... ....',
  steps: '0.0. 0.2. 0.0. 3.2.',
  drive: '0.00 0.0. 0.00 2.1.'
};
const CUES = {
  // Casi tres minutos: nace de la nada, la melodía del viaje se oye lejos, sube hasta el centro y se va
  title: () => ({
    bars: 64,
    slow: true,
    soft: true,
    arc: [0.4, 0.5, 0.56, 0.62, 0.72, 0.98, 1, 0.5],
    chords: ['1m b6 b3 4', ...HERO_CHORDS, 'b6 b7 1m 5', ...HERO_CHORDS, '1m b6 4 1m', '1m b6 b7 1m'],
    parts: [
      { use: 'coro', notes: 58, vol: 0.36, swell: true, on: '1-8,25-32' },
      { use: 'graves', bass: 38, vol: 0.55, swell: true, on: '5-32,49-60' },
      { use: 'cuerdas', notes: 62, vol: 0.3, swell: true, on: '9-32' },
      { use: 'trompas', tune: ['', TUNES.hero[0], '', '', '', '', '', ''], vol: 0.5 },
      { use: 'cuerdas', tune: ['', '', TUNES.hero[1], '', '', '', '', ''], vol: 0.5 },
      { use: 'arpa', run: RUN.harp, low: 50, vol: 0.42, on: '17-32,49-56' },
      { use: 'pulso', run: RUN.heart, low: 38, vol: 0.55, on: '17-24' },
      { use: 'pulso', run: '0.0. 0.0. 0.0. 0.0.', low: 38, vol: 0.7, on: '25-48' },
      { use: 'brillo', run: '3.4. 5.4. 3.4. 5.4.', low: 50, vol: 0.7, on: '33-48' },
      { use: 'timbal', hit: '2... 2... 3.3. 4455', on: '32', vol: 0.8 },
      { drum: 'sub', at: '9,25,33,41,49', vol: 0.9 },
      { drum: 'bd_gran', hit: '7... .... .... ....', on: '33,35,37,39,41,43,45,47' },
      { drum: 'pc_tambor', hit: '.... .... ..4. 5...', on: '34,36,38,40,42,44,46,48', vol: 0.7 },
      { drum: 'fx_ola', into: '33,41', vol: 0.75 },
      { use: 'trompas', tune: ['', '', '', '', ...TUNES.hero, '', ''], vol: 0.85 },
      { use: 'cuerdas', tune: ['', '', '', '', ...TUNES.hero, '', ''], oct: 1, vol: 0.55 },
      { use: 'trombones', notes: 46, vol: 0.5, swell: true, on: '33-48' },
      { use: 'graves', bass: 38, vol: 0.8, on: '33-48' },
      { use: 'coro', notes: 62, vol: 0.62, swell: true, on: '33-48' },
      { use: 'coro', notes: 56, vol: 0.4, swell: true, on: '49-62' },
      { use: 'cuerdas', notes: 60, vol: 0.26, swell: true, on: '53-64' }
    ]
  }),
  // Deriva: casi todo es espacio. La melodía del sistema pasa una vez por vuelta, y cada vuelta la canta otro
  calm: ({ chords, theme, lead }) => ({
    bars: 48,
    slow: true,
    soft: true,
    arc: [0.45, 0.62, 0.78, 1, 0.8, 0.5],
    chords: [chords, chords, chords],
    parts: [
      { use: 'coro', notes: 57, vol: 0.34, swell: true, on: '5-16,33-44' },
      { use: 'graves', bass: 38, vol: 0.5, swell: true, on: '9-40' },
      { use: 'cuerdas', notes: 61, vol: 0.3, swell: true, on: '13-36' },
      { use: lead[1], tune: ['', '', theme, '', ''], vol: 0.5, turn: 1 },
      { use: 'graves', tune: ['', '', theme, '', ''], most: 62, vol: 0.62, turn: 2 },
      { use: 'arpa', run: RUN.harp, low: 50, vol: 0.4, on: '25-40' },
      { use: 'trompas', notes: 53, vol: 0.32, swell: true, on: '29-34' },
      { use: 'pulso', run: RUN.heart, low: 38, vol: 0.4, on: '17-36', turn: 2 },
      { drum: 'sub', at: '1,17,33', vol: 0.55 }
    ]
  }),
  // En marcha: late, avanza y respira. Ocho compases de melodía, ocho de cielo abierto, y otra vez más arriba
  travel: ({ chords, theme, lead, march }) => ({
    bars: 32,
    soft: true,
    arc: [0.6, 0.74, 0.62, 0.78, 1, 0.95, 0.62, 0.52],
    chords: [chords, chords, chords, chords],
    parts: [
      { use: 'pulso', run: RUN.steps, low: 38, vol: 0.75 },
      { use: 'brillo', run: '3... 4... 5... 4...', low: 50, vol: 0.6, on: '9-28' },
      { use: 'graves', bass: 38, vol: 0.6 },
      { use: 'cuerdas', notes: 60, vol: 0.32, swell: true, on: '1-16,25-32' },
      { use: lead[0], tune: [theme, '', '', '', '', '', ''], vol: 0.6, turn: 1 },
      { use: 'cuerdas', tune: [theme, '', '', '', '', '', ''], vol: 0.6, turn: 2 },
      { use: 'coro', notes: 58, vol: 0.4, swell: true, on: '9-28' },
      { use: 'picbajo', run: '0... 0.0. 0... 2...', low: 38, vol: 0.42, on: '13-24' },
      { use: 'cuerdas', tune: ['', '', '', '', theme], oct: 1, vol: 0.52 },
      { use: 'trompas', tune: ['', '', '', '', theme], vol: 0.62 },
      { use: 'trombones', notes: 46, vol: 0.42, swell: true, on: '17-24' },
      { drum: 'sub', at: '1,9,17,25', vol: 0.75 },
      { drum: 'bd_gran', hit: '6... .... .... ..3.', on: '9-24' },
      { drum: 'pc_tambor', hit: '.... .... 4... ..33', on: '17-24', vol: 0.65 },
      { drum: 'fx_ola', into: '17', vol: 0.6 },
      ...(march ? [{ drum: 'sn_marcha', hit: '4... 2.22 4... 2.22', on: '9-24', vol: 0.55 }] : [])
    ]
  }),
  // Algo anda cerca: un latido, un coro que no resuelve y el enemigo muy abajo
  tension: ({ deep }) => ({
    bars: 16,
    soft: true,
    arc: [0.55, 0.72, 0.9, 1],
    chords: ['1m 1m b2 1m 1m b6m #4o 5', '1m 1m b2 1m 1m b6m #4o 5'],
    parts: [
      { use: 'pulso', run: '0... 0... 0... 0...', low: 38, vol: 0.8 },
      { use: 'picbajo', run: '0... .... 0... ..0.', low: 38, vol: 0.5 },
      { use: 'graves', bass: 38, vol: 0.65, swell: true },
      { use: 'coro', notes: 55, vol: 0.42, swell: true },
      { use: 'cuerdas', notes: 66, vol: 0.2, swell: true, on: '5-8,11-16' },
      { use: 'trombones', tune: ['', '', TUNES.enemy[0], ''], oct: -1, vol: 0.36 },
      { use: 'trombones', notes: 44, vol: 0.4, swell: true, on: '7-8,15-16' },
      { use: 'timbal', hit: '4... .... 3... ....', vol: 0.8, on: '5-16' },
      { drum: 'sub', at: '1,5,9,13', vol: 0.75 },
      { drum: 'pc_gong', at: '1', vol: 0.4 },
      ...(deep ? [{ drum: 'pc_tambor', hit: '.... ..3. .... ..34', vol: 0.6, on: '9-16' }] : [])
    ]
  }),
  // Pelea: empuja desde abajo. Los tambores y las cuerdas graves llevan el paso, y la melodía va en trompas, sin gritar
  fight: ({ battle, fight, march, deep, bell }) => ({
    bars: 32,
    arc: [0.72, 0.84, 0.95, 1, 0.74, 0.84, 0.96, 1],
    chords: [battle, battle, ...HERO_CHORDS, battle],
    parts: [
      { use: 'picbajo', run: RUN.drive, low: 38, vol: 0.9 },
      { use: 'pulso', run: '0.0. 0.0. 0.0. 0.0.', low: 38, vol: 0.9 },
      { use: 'picado', run: '3.2. 3.4. 3.2. 5.4.', low: 44, vol: 0.4, min: 0.25 },
      { use: 'graves', bass: 38, vol: 0.65 },
      { use: 'trompas', tune: [fight], vol: 0.8, on: '1-8' },
      { use: 'cuerdas', tune: ['', '', fight], vol: 0.6, on: '9-16' },
      { use: 'trompas', tune: ['', '', fight], vol: 0.75, on: '9-16', turn: 2 },
      { use: 'trompas', tune: ['', '', '', '', ...TUNES.hero, '', ''], vol: 0.95 },
      { use: 'cuerdas', tune: ['', '', '', '', ...TUNES.hero, '', ''], oct: 1, vol: 0.55 },
      { use: 'trombones', notes: 46, vol: 0.5, on: '9-24' },
      { use: 'coro', notes: 60, vol: 0.6, swell: true, on: '9-32' },
      { use: 'cuerdas', notes: 62, vol: 0.36, swell: true, on: '1-8,25-32' },
      { use: 'golpe', hit: '7... .... .... ....', on: '1,5,9,13,17,21,25,29', vol: 0.8 },
      { use: 'timbal', hit: '8... ..5. 6... ....' },
      { use: 'timbal', hit: '.... .... .... 4567', on: '8,16,24,32' },
      { drum: 'bd_gran', hit: '8... .... 5... ..3.' },
      { drum: 'pc_tambor', hit: '..4. 5..4 ..4. 6.44', vol: 0.75, on: '5-32', min: 0.15 },
      { drum: 'sub', at: '1,9,17,25', vol: 0.9 },
      { drum: 'pc_choque', at: '17', vol: 0.7 },
      { drum: 'fx_ola', into: '17', vol: 0.8 },
      ...(march ? [{ drum: 'sn_marcha', hit: '5.22 4.22 5.22 4.33', vol: 0.65, on: '9-32' }] : []),
      ...(deep ? [{ drum: 'pc_tambor', hit: '7... ..5. 7... 5.55', vol: 0.75 }] : []),
      ...(bell ? [{ drum: 'pc_yunque', hit: '.... 6... .... 6...', on: '17-32', vol: 0.7 }] : [])
    ]
  }),
  boss: ({ battle, fight, bell }) => ({
    bars: 32,
    arc: [0.74, 0.86, 0.95, 1, 0.72, 0.85, 1, 0.96],
    chords: [...ENEMY_CHORDS, battle, ...ENEMY_CHORDS, ...HERO_CHORDS],
    parts: [
      { use: 'picbajo', run: '0.00 0.0. 0.00 0.12', low: 38, vol: 0.95 },
      { use: 'pulso', run: '0.0. 0.0. 0.0. 0.0.', low: 38, vol: 1 },
      { use: 'picado', run: '3.2. 3.4. 3.2. 5.4.', low: 44, vol: 0.42, on: '9-16,25-32' },
      { use: 'graves', bass: 38, vol: 0.75 },
      { use: 'trombones', tune: [...TUNES.enemy, '', '', ...TUNES.enemy, '', ''], oct: -1, vol: 0.95 },
      { use: 'trompas', tune: ['', '', '', '', ...TUNES.enemy, '', ''], vol: 0.65 },
      { use: 'coro', notes: 57, vol: 0.8, swell: true },
      { use: 'trompas', tune: ['', '', fight], vol: 0.85, on: '9-16' },
      { use: 'cuerdas', tune: ['', '', fight], vol: 0.55, on: '9-16' },
      { use: 'trompas', tune: ['', '', '', '', '', '', ...TUNES.hero], vol: 0.95 },
      { use: 'cuerdas', tune: ['', '', '', '', '', '', ...TUNES.hero], oct: 1, vol: 0.55 },
      { use: 'golpe', hit: '9... .... .... ....', on: '1,3,5,7,17,19,21,23', vol: 0.85 },
      { use: 'timbal', hit: '9... .... 6... 5.55' },
      { drum: 'bd_gran', hit: '9... ..4. 7... ....' },
      { drum: 'pc_tambor', hit: '7..5 ..5. 7..5 5.56', vol: 0.8 },
      { drum: 'sub', at: '1,5,9,13,17,21,25,29', vol: 1 },
      { drum: 'pc_gong', at: '1,17', vol: 0.7 },
      { drum: 'pc_choque', at: '9,25', vol: 0.7 },
      { drum: 'fx_ola', into: '9,25', vol: 0.8 },
      ...(bell ? [{ drum: 'pc_yunque', hit: '6... .... 6... ....', vol: 0.75, on: '1-8,17-24' }] : [])
    ]
  }),
  // Dos semitonos arriba: cuatro compases del enemigo, cuatro del viaje, y otra vez
  rage: ({ march }) => ({
    bars: 16,
    up: 2,
    arc: [0.85, 1, 0.88, 1],
    chords: [ENEMY_CHORDS[0], HERO_CHORDS[0], ENEMY_CHORDS[1], HERO_CHORDS[1]],
    parts: [
      { use: 'picbajo', run: '0.00 0.00 0.00 0312', low: 38, vol: 1 },
      { use: 'pulso', run: '0000 0000 0000 0000', low: 38, vol: 0.9 },
      { use: 'picado', run: '3.45 4.35 3.45 4.35', low: 44, vol: 0.45 },
      { use: 'graves', bass: 38, vol: 0.75 },
      { use: 'trombones', tune: [TUNES.enemy[0], '', TUNES.enemy[1], ''], oct: -1, vol: 1, on: '1-4,9-12' },
      { use: 'trompas', tune: [TUNES.enemy[0], '', TUNES.enemy[1], ''], vol: 0.75, on: '1-4,9-12' },
      { use: 'trompas', tune: ['', TUNES.hero[0], '', TUNES.hero[1]], vol: 1, on: '5-8,13-16' },
      { use: 'trompetas', tune: ['', TUNES.hero[0], '', TUNES.hero[1]], vol: 0.45, on: '5-8,13-16' },
      { use: 'cuerdas', tune: ['', TUNES.hero[0], '', TUNES.hero[1]], oct: 1, vol: 0.6, on: '5-8,13-16' },
      { use: 'trombones', notes: 46, vol: 0.6, on: '5-8,13-16' },
      { use: 'coro', notes: 60, vol: 0.9 },
      { use: 'golpe', hit: '9... .... 8... ....', on: '1,3,5,7,9,11,13,15' },
      { use: 'timbal', hit: '9..6 ..6. 8..6 5678' },
      { drum: 'bd_gran', hit: '9... 4... 8... 4.5.' },
      { drum: 'pc_tambor', hit: '8.55 7.55 8.55 7667', vol: 0.85 },
      { drum: 'sub', at: '1,5,9,13', vol: 1 },
      { drum: 'pc_choque', at: '5,13', vol: 0.8 },
      { drum: 'pc_gong', at: '1,9', vol: 0.6 },
      { drum: 'fx_ola', into: '5,13', vol: 0.8 },
      ...(march ? [{ drum: 'sn_marcha', hit: '6344 5344 6344 6555', vol: 0.65 }] : [])
    ]
  }),
  win: () => ({
    bars: 8,
    arc: [0.9, 0.95, 1, 1],
    chords: ['1 b3 b7 4 b6 b7 1 1'],
    parts: [
      { use: 'trompas', tune: TUNES.triumph, vol: 1 },
      { use: 'trompetas', tune: TUNES.triumph, vol: 0.5, on: '5-8' },
      { use: 'cuerdas', tune: TUNES.triumph, oct: 1, vol: 0.62 },
      { use: 'trombones', notes: 46, vol: 0.65 },
      { use: 'graves', bass: 38, vol: 0.85 },
      { use: 'coro', notes: 62, vol: 0.8 },
      { use: 'arpa', run: '0.1. 2.3. 4.5. 6.7.', low: 50, vol: 0.7, on: '1,5,7' },
      { use: 'pulso', run: '0.0. 0.0. 0.0. 0.0.', low: 38, vol: 0.8, on: '1-7' },
      { use: 'timbal', hit: '8... .... 6... ..5.', on: '1-6' },
      { use: 'timbal', hit: '8... 5... 5.5. 6678', on: '7' },
      { use: 'timbal', hit: '9... .... .... ....', on: '8' },
      { drum: 'bd_gran', hit: '8... .... 6... ....', on: '1-7' },
      { drum: 'sub', at: '1,5,8', vol: 1 },
      { drum: 'pc_choque', at: '1,8', vol: 0.8 },
      { drum: 'fx_ola', into: '5,8', vol: 0.8 }
    ]
  }),
  station: ({ chords }) => ({
    bars: 32,
    slow: true,
    soft: true,
    arc: [0.62, 0.8, 1, 0.8],
    chords: [chords, chords],
    parts: [
      { use: 'cuerdas', notes: 60, vol: 0.28, swell: true, on: '5-28' },
      { use: 'graves', bass: 38, vol: 0.4, swell: true, on: '9-24' },
      { use: 'coro', notes: 57, vol: 0.26, swell: true, on: '17-32' }
    ]
  }),
  story: () => ({
    bars: 32,
    slow: true,
    soft: true,
    arc: [0.6, 0.78, 1, 0.75],
    chords: [...HERO_CHORDS, ...HERO_CHORDS],
    parts: [
      { use: 'arpa', run: RUN.harp, low: 50, vol: 0.42 },
      { use: 'graves', bass: 38, vol: 0.5, swell: true },
      { use: 'cuerdas', notes: 60, vol: 0.34, swell: true },
      { use: 'coro', notes: 57, vol: 0.32, swell: true, on: '9-32' },
      { use: 'trompas', tune: [...TUNES.hero, '', ''], vol: 0.46 },
      { use: 'cuerdas', tune: ['', '', ...TUNES.hero], vol: 0.5 }
    ]
  }),
  lost: () => ({
    bars: 16,
    slow: true,
    soft: true,
    arc: [0.8, 1, 0.8, 0.6],
    chords: ['1m b6 4m 5s', '1m b6 b2 5'],
    parts: [
      { use: 'coro', notes: 55, vol: 0.55, swell: true },
      { use: 'graves', bass: 38, vol: 0.65, swell: true },
      { use: 'cuerdas', notes: 61, vol: 0.4, swell: true },
      { drum: 'sub', at: '1,9', vol: 0.9 },
      { drum: 'pc_gong', at: '1', vol: 0.6 }
    ]
  }),
  warp: () => ({
    bars: 8,
    soft: true,
    arc: [0.7, 1, 1, 0.8],
    chords: ['1s 1s b7s b7s 1s 1s b7s b7s'],
    parts: [
      { use: 'pulso', run: '0000 0000 0000 0000', low: 38, vol: 0.9 },
      { use: 'brillo', run: '3.4. 5.4. 3.4. 5.4.', low: 50, vol: 0.9 },
      { use: 'coro', notes: 60, vol: 0.75, swell: true },
      { use: 'graves', bass: 38, vol: 0.8, swell: true },
      { use: 'trombones', notes: 46, vol: 0.55, swell: true },
      { use: 'timbal', hit: '5... .... 5... ..55' },
      { drum: 'sub', at: '1,2,5', vol: 1 },
      { drum: 'fx_ola', into: '2', vol: 0.8 }
    ]
  })
};

// ---------- Lectura ----------
const DEGREES = [0, 2, 4, 5, 7, 9, 11];
const CHORD_TYPES = {
  '': [0, 4, 7],
  m: [0, 3, 7],
  s: [0, 5, 7],
  p: [0, 7],
  o: [0, 3, 6],
  a: [0, 4, 7, 14],
  7: [0, 4, 7, 10],
  m7: [0, 3, 7, 10],
  M7: [0, 4, 7, 11],
  m9: [0, 3, 7, 10, 14],
  h: [0, 3, 6, 10]
};
const degreeOf = (sign, digit) => DEGREES[digit - 1] + (sign === 'b' ? -1 : sign === '#' ? 1 : 0);
// "b6m" → { root: 8, tones: [0, 3, 7] }
function readChord(text) {
  const [, sign, digit, type] = text.match(/^([b#]?)([1-7])(.*)$/);
  return { root: degreeOf(sign, Number(digit)), tones: CHORD_TYPES[type] };
}
const readChords = (lines) => lines.join(' ').trim().split(/\s+/).map(readChord);
// Devuelve [{ at, long, note }], en tiempos. '' son cuatro compases vacíos
function readTune(lines, slow = 1) {
  const notes = [];
  let at = 0;
  lines.forEach((line) => {
    if (!line) {
      at += 16 * slow;
      return;
    }
    let long = 1;
    line.split(/[\s|]+/).forEach((item) => {
      if (!item) return;
      const [name, time] = item.split(':');
      if (time) {
        const [a, b = 1] = time.split('/').map(Number);
        long = (a / b) * slow;
      }
      const found = name.match(/^([b#]?)([1-7])([',]?)$/);
      if (found) notes.push({ at, long, note: degreeOf(found[1], Number(found[2])) + (found[3] === "'" ? 12 : found[3] === ',' ? -12 : 0) });
      at += long;
    });
  });
  return notes;
}
// "1-8,13" → [1, ..., 8, 13]
function readBars(text, last) {
  if (!text) return Array.from({ length: last }, (_, i) => i + 1);
  return text.split(',').flatMap((item) => {
    const [from, to = from] = item.split('-').map(Number);
    return Array.from({ length: to - from + 1 }, (_, i) => from + i);
  });
}
const near = (midi, center) => center - 6 + ((((midi - center + 6) % 12) + 12) % 12);

class Orchestra {
  constructor(score) {
    this.score = score;
    this.cues = {};
    this.stage = null;
  }
  // El arreglo de un sistema en un momento, ya convertido en notas por tiempo
  cue(system, moment) {
    const { key } = this.score.theme;
    const id = `${system}/${moment}/${key}`;
    return (this.cues[id] ??= this.write(SCORES[system], CUES[moment], key));
  }
  // key: el tono del archivo de la banda. Si se cambia ahí, la orquesta lo sigue
  write(system, create, key) {
    if (!system || !create) return null;
    const { bars, chords: lines, parts, slow, up = 0, arc, soft } = create(system);
    const pace = slow ? 2 : 1;
    const chords = readChords(lines);
    const chordAt = (bar) => chords[Math.floor((bar - 1) / pace) % chords.length];
    const beats = Array.from({ length: bars * 4 }, () => []);
    const total = bars * 4;
    const add = (at, event) => {
      const place = (at + total) % total;
      const beat = Math.floor(place + 1e-6);
      beats[beat % total].push({ ...event, after: Math.max(0, place - beat) });
    };
    const home = near(key, system.base) + up;
    parts.forEach((part) => {
      const { use, drum, vol = 1, min } = part;
      const on = readBars(part.on, bars);
      const send = (at, event) => add(at, { use, drum, min, turn: part.turn, soft, ...event });
      if (part.tune) {
        const tune = readTune(part.tune, pace).filter(({ at }) => on.includes(Math.floor(at / 4 + 1e-6) + 1));
        // Si no entra en el instrumento, baja la melodía entera
        let shift = home + 12 * (part.oct || 0);
        const most = part.most ?? SECTIONS[use].most ?? 84;
        while (Math.max(...tune.map(({ note }) => note)) + shift > most) shift -= 12;
        tune.forEach(({ at, long, note }) => send(at, { midi: note + shift, long: long * 0.97, force: vol, sings: true }));
      }
      if (part.notes || part.bass) {
        on.forEach((bar) => {
          if ((bar - 1) % pace && on.includes(bar - 1)) return;
          const { root, tones } = chordAt(bar);
          const long = 4 * pace;
          const list = part.bass ? [near(home + root, part.bass + 5)] : [...new Set(tones.map((tone) => near(home + root + tone, part.notes)))];
          list.forEach((midi) => send((bar - 1) * 4, { midi, long, force: (vol * 1.5) / Math.sqrt(list.length + 1.25), swell: part.swell }));
        });
      }
      const marks = (part.run || part.hit)?.replace(/\s/g, '');
      if (marks) {
        on.forEach((bar) => {
          const { root, tones } = chordAt(bar);
          [...marks].forEach((mark, step) => {
            if (mark === '.') return;
            const at = (bar - 1) * 4 + step / 4;
            const accent = step % 4 === 0 ? 1 : step % 2 === 0 ? 0.74 : 0.62;
            const value = Number(mark);
            if (part.run) {
              // Escalera del acorde: raíz, tercera, quinta, y otra vez una octava arriba
              const steps = tones.length > 2 ? tones.slice(0, 3) : [0, 7, 12];
              const midi = near(home + root, part.low + 6) + steps[value % 3] + 12 * Math.floor(value / 3);
              send(at, { midi, long: 0.25, force: vol * accent });
            } else if (drum) send(at, { force: (vol * value) / 9 });
            else if (use === 'timbal') send(at, { midi: near(home + root, 44), long: 1, force: (vol * value) / 9 });
            else {
              const center = use === 'golpe' ? 53 : 73;
              const list = [...new Set(tones.slice(0, 3).map((tone) => near(home + root + tone, center)))];
              if (use === 'golpe') list.push(near(home + root, 40));
              list.forEach((midi) => send(at, { midi, long: 0.4, force: (vol * value) / 9 }));
            }
          });
        });
      }
      if (part.at) readBars(part.at).forEach((bar) => send((bar - 1) * 4, { force: vol }));
      if (part.into) readBars(part.into).forEach((bar) => add((bar - 1) * 4, { drum, force: vol, into: true }));
    });
    // Lo que tiene que terminar en un compás empieza antes: se agenda dos compases antes y espera
    const early = 8;
    beats.forEach((list, beat) => {
      list.filter(({ into }) => into).forEach((event) => {
        list.splice(list.indexOf(event), 1);
        beats[(beat - early + total) % total].push({ ...event, ahead: early, into: false });
      });
    });
    return { beats, bars, arc, chords: Array.from({ length: bars }, (_, i) => chordAt(i + 1)), up };
  }

  // Altura de la marea en un compás, de 0 a 1. El arco son puntos repartidos a lo largo de la vuelta, y al final vuelve al primero
  height(system, moment, bar) {
    const cue = this.cue(system, moment);
    if (!cue?.arc) return 1;
    const { arc, bars } = cue;
    const place = ((bar % bars) / bars) * arc.length;
    const from = Math.floor(place);
    const k = place - from;
    return arc[from] + (arc[(from + 1) % arc.length] - arc[from]) * k * k * (3 - 2 * k);
  }

  // ---------- Sonido ----------
  // Cada momento tiene su propio juego de volúmenes: al cambiar, el anterior se apaga entero, con sus notas largas
  open(time, fade) {
    const { ctx } = this.score;
    const last = this.stage;
    if (last) {
      Object.values(last).forEach((gain) => {
        gain.gain.setTargetAtTime(0, time, fade);
        setTimeout(() => gain.disconnect(), (time - ctx.currentTime + fade * 7 + 0.5) * 1000);
      });
    }
    this.stage = Object.fromEntries(
      Object.keys(SECTIONS).map((name) => {
        const gain = ctx.createGain();
        gain.connect(this.score.lanes[name]);
        return [name, gain];
      })
    );
  }
  playBeat(cue, beat, time) {
    const { stepLength, intensity } = this.score;
    const length = stepLength * 4;
    const turn = (Math.floor(beat / cue.beats.length) % 2) + 1;
    cue.beats[beat % cue.beats.length].forEach((event) => {
      if ((event.min && intensity < event.min) || (event.turn && event.turn !== turn)) return;
      const at = time + event.after * length;
      if (event.drum) {
        const wait = event.ahead ? event.ahead * length - (event.drum === 'fx_redoble' ? 1.6 : SWELL_PEAK) : 0;
        if (wait >= 0) this.hit(event.drum, at + wait, event.force);
      } else this.note(event, at, event.long * length);
    });
  }
  // El golpe más grave: una onda que cae de tono y se apaga. Donde antes había un platillo, ahora se mueve el piso
  boom(time, force) {
    if (!this.stage) return;
    const { ctx } = this.score;
    const wave = ctx.createOscillator();
    wave.type = 'triangle';
    wave.frequency.setValueAtTime(112, time);
    wave.frequency.exponentialRampToValueAtTime(44, time + 0.32);
    wave.frequency.exponentialRampToValueAtTime(31, time + 2.6);
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0, time);
    gain.gain.linearRampToValueAtTime(force * DRUM_LEVELS.sub, time + 0.014);
    gain.gain.setTargetAtTime(0, time + 0.05, 0.62);
    wave.connect(gain);
    gain.connect(this.stage.golpes);
    wave.start(time);
    wave.stop(time + 4);
  }
  // Voz de sintetizador que late: una onda llena con el filtro que se cierra enseguida
  pulse({ use, midi, force }, time) {
    const { gain: volume, bright, fall } = SECTIONS[use];
    const { ctx } = this.score;
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.Q.value = 2;
    filter.frequency.setValueAtTime(bright * (0.55 + 0.45 * force), time);
    filter.frequency.setTargetAtTime(bright * 0.22, time + 0.02, fall * 0.8);
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0, time);
    gain.gain.linearRampToValueAtTime(volume * force, time + 0.012);
    gain.gain.setTargetAtTime(0, time + 0.03, fall);
    filter.connect(gain);
    gain.connect(this.stage[use]);
    [-5, 5].forEach((detune) => {
      const wave = ctx.createOscillator();
      wave.type = 'sawtooth';
      wave.frequency.value = midiHz(midi);
      wave.detune.value = detune;
      wave.connect(filter);
      wave.start(time);
      wave.stop(time + fall * 7);
    });
  }
  hit(key, time, force) {
    if (key === 'sub') {
      this.boom(time, force);
      return;
    }
    const buffer = this.score.sampler.hit(key, force > 0.55 ? 1 : 0.5);
    if (!buffer || !this.stage) return;
    const { ctx } = this.score;
    const source = ctx.createBufferSource();
    source.buffer = buffer;
    source.playbackRate.value = /^fx/.test(key) ? 1 : 0.985 + Math.random() * 0.03;
    const gain = ctx.createGain();
    gain.gain.value = force ** 1.4 * DRUM_LEVELS[key] * SECTIONS.golpes.gain;
    source.connect(gain);
    gain.connect(this.stage.golpes);
    source.start(time);
  }
  note({ use, midi, force, swell, sings, soft }, time, seconds) {
    const section = SECTIONS[use];
    if (section.synth) {
      if (this.stage) this.pulse({ use, midi, force }, time);
      return;
    }
    const found = this.score.sampler.note([force < 0.55 && section.soft ? section.soft : section.key], midi);
    if (!found || !this.stage) return;
    const { ctx } = this.score;
    const source = ctx.createBufferSource();
    source.buffer = found.buffer;
    source.playbackRate.value = found.rate * 2 ** (((Math.random() - 0.5) * 6) / 1200);
    const gain = ctx.createGain();
    const peak = section.gain * force * (0.94 + Math.random() * 0.1);
    const start = time + Math.random() * 0.01;
    source.connect(gain);
    gain.connect(this.stage[use]);
    if (!section.attack) {
      // Notas cortas: suenan enteras
      gain.gain.value = peak;
      source.start(start);
      return;
    }
    // En los momentos suaves todo entra y sale despacio, y cada nota se queda un poco sobre la que sigue
    const attack = soft ? Math.min(seconds * 0.35, sings ? 0.22 : 1.3) : section.attack;
    const release = soft ? (sings ? 0.45 : 1.1) : section.release;
    const end = start + Math.max(attack + 0.05, seconds);
    if (found.loop) {
      source.loop = true;
      [source.loopStart, source.loopEnd] = found.loop;
    }
    gain.gain.setValueAtTime(0, start);
    if (swell) {
      gain.gain.linearRampToValueAtTime(peak * 0.45, start + Math.min(attack * 2, seconds * 0.45));
      gain.gain.linearRampToValueAtTime(peak, start + seconds * 0.6);
      gain.gain.linearRampToValueAtTime(peak * 0.7, end);
    } else {
      gain.gain.linearRampToValueAtTime(peak, start + Math.min(attack, seconds / 3));
      // Las notas largas de una melodía ceden un poco y vuelven a crecer
      if (sings && seconds > 0.9) {
        gain.gain.linearRampToValueAtTime(peak * 0.78, start + seconds * 0.35);
        gain.gain.linearRampToValueAtTime(peak * 1.05, start + seconds * 0.9);
      } else gain.gain.setValueAtTime(peak, end - 0.01);
    }
    gain.gain.setTargetAtTime(0, end, release);
    source.start(start);
    source.stop(end + release * 6);
  }
}
