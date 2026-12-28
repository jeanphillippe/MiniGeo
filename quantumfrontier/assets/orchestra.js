/*
 * Quantum Frontier: la orquesta
 * Acá están las melodías, los acordes y quién toca qué en cada momento. La banda (batería, bajo, guitarra) sigue en los .txt de PAMPAD.
 * Índice: TUNES (melodías) · SCORES (cada sistema) · CUES (arreglo de cada momento) · SECTIONS (instrumentos) · Orchestra (lo toca)
 *
 * Tres melodías cuentan la historia. La del viaje (hero, los siete golpes) vuelve en la portada, en las peleas y en cada victoria.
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
    lead: ['trompetas', 'cuerdas'],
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
    lead: ['trompetas', 'cuerdas'],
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
  golpes: { gain: 1, pan: 0, room: 0.3 } // bombo, tambores, redoblante, platillos y gong
};
const DRUM_LEVELS = { bd_gran: 0.8, pc_tambor: 0.75, sn_marcha: 0.36, pc_choque: 0.42, pc_gong: 0.5, pc_yunque: 0.3, fx_ola: 0.5, fx_redoble: 0.5 };
const SWELL_PEAK = 2.4; // segundos hasta el punto más fuerte de la ola de platillo

/*
 * Arreglo de cada momento, con los datos del sistema. bars: compases que dura la vuelta. up: semitonos más arriba. slow: cada acorde dura el doble
 * Cada parte tiene un instrumento (de SECTIONS) y una forma de tocar:
 *   tune: melodía. oct: octavas de más. notes: acorde sostenido alrededor de esa nota MIDI (bass: solo la raíz)
 *   run: figura de semicorcheas sobre el acorde (0 raíz, 1 tercera, 2 quinta, 3 octava...), desde la nota low
 *   hit: golpes con fuerza de 1 a 9. on: compases en los que toca ('1-8,13'). min: cuántos enemigos hacen falta, de 0 a 1
 * drum: percusión. hit igual. at: en el primer tiempo de esos compases. into: la ola termina justo ahí
 */
const RUN = {
  low: ['0.00 0.00 0.00 2.10', '0.03 0.02 0.03 0.12'],
  high: ['3.45 4.35 3.45 4.35', '5434 5434 5434 5434'],
  harp: '0.2. 3.4. 5.4. 3.2.'
};
const CUES = {
  title: ({ slowHero }) => ({
    bars: 16,
    chords: [...HERO_CHORDS, ...HERO_CHORDS],
    parts: [
      { use: 'arpa', run: RUN.harp, low: 50, vol: 0.75, on: '1-8' },
      { use: 'graves', bass: 38, vol: 0.55, on: '1-8' },
      { use: 'cuerdas', notes: 66, vol: 0.4, on: '1-8', swell: true },
      { use: 'coro', notes: 62, vol: 0.3, on: '5-8', swell: true },
      { use: 'trompas', tune: TUNES.hero, vol: 0.62, on: '1-8' },
      { drum: 'fx_ola', into: '1,9', vol: 0.9 },
      { drum: 'fx_redoble', into: '9', vol: 0.8 },
      { drum: 'pc_choque', at: '9,13', vol: 1 },
      { drum: 'bd_gran', hit: '9... .... 6... ..5.', on: '9-16' },
      { use: 'timbal', hit: '9... ..5. 7... 5.55', on: '9-16' },
      { drum: 'sn_marcha', hit: '7..3 4.44 7..3 4.44', on: '9-16', vol: 0.8 },
      { use: 'picbajo', run: '0.00 0.00 0.00 0.12', low: 38, vol: 0.8, on: '9-16' },
      { use: 'picado', run: '3.45 4.35 3.45 4.35', low: 50, vol: 0.55, on: '9-16' },
      { use: 'trompetas', tune: ['', '', ...TUNES.hero], vol: 0.85, on: '9-16' },
      { use: 'trompas', tune: ['', '', ...TUNES.hero], vol: 0.9, on: '9-16' },
      { use: 'cuerdas', tune: ['', '', ...TUNES.hero], oct: 1, vol: 0.62, on: '9-16' },
      { use: 'trombones', notes: 50, vol: 0.55, on: '9-16' },
      { use: 'graves', bass: 38, vol: 0.8, on: '9-16' },
      { use: 'coro', notes: 64, vol: 0.62, on: '9-16' }
    ]
  }),
  calm: ({ chords, theme, lead }) => ({
    bars: 32,
    slow: true,
    chords: [chords, chords],
    parts: [
      { use: 'coro', notes: 60, vol: 0.42, swell: true },
      { use: 'graves', bass: 38, vol: 0.5 },
      { use: 'cuerdas', notes: 67, vol: 0.34, swell: true, on: '9-32' },
      { use: 'arpa', run: RUN.harp, low: 50, vol: 0.7, on: '9-16,25-32' },
      { use: lead[1], tune: [theme], vol: 0.5, on: '1-16' },
      { drum: 'fx_ola', into: '1,17', vol: 0.4 },
      { use: 'timbal', hit: '3... .... .... ....', vol: 0.8, on: '1,9,17,25' }
    ]
  }),
  travel: ({ chords, theme, lead, march }) => ({
    bars: 16,
    chords: [chords, chords],
    parts: [
      { use: 'picbajo', run: '0..0 ..0. 2..2 ..1.', low: 38, vol: 0.62 },
      { use: 'picado', run: '3.4. 5.4. 3.4. 5.4.', low: 50, vol: 0.4 },
      { use: 'graves', bass: 38, vol: 0.6 },
      { use: 'cuerdas', notes: 67, vol: 0.4, on: '1-8' },
      { use: lead[0], tune: [theme], vol: 0.8, on: '1-8' },
      { use: 'cuerdas', tune: ['', '', theme], oct: 1, vol: 0.62, on: '9-16' },
      { use: 'trompas', notes: 57, vol: 0.5, on: '9-16', swell: true },
      { use: 'coro', notes: 64, vol: 0.45, on: '9-16' },
      { drum: 'fx_ola', into: '1,9', vol: 0.75 },
      { drum: 'pc_choque', at: '1,9', vol: 0.55 },
      { drum: 'bd_gran', hit: '7... .... ..4. ....' },
      { use: 'timbal', hit: '.... .... .... 5.67', on: '4,8,12,16' },
      ...(march ? [{ drum: 'sn_marcha', hit: '6..2 3.33 6..2 3.33', vol: 0.75 }] : [])
    ]
  }),
  tension: ({ deep }) => ({
    bars: 8,
    chords: ['1m 1m b2 1m 1m b6m #4o 5'],
    parts: [
      { use: 'picbajo', run: '0.0. 0.0. 0.0. 0.01', low: 38, vol: 0.62 },
      { use: 'graves', bass: 38, vol: 0.6, swell: true },
      { use: 'cuerdas', notes: 73, vol: 0.3, swell: true, on: '3-8' },
      { use: 'trombones', tune: [TUNES.enemy[0]], oct: -1, vol: 0.32, on: '1-4' },
      { use: 'trombones', notes: 48, vol: 0.45, swell: true, on: '7-8' },
      { use: 'timbal', hit: '6... 3... 6... 3.33', vol: 0.8 },
      { drum: 'pc_gong', at: '1', vol: 0.45 },
      { drum: 'fx_ola', into: '1,5', vol: 0.6 },
      ...(deep ? [{ drum: 'pc_tambor', hit: '.... ..4. .... 4.45', vol: 0.7 }] : [])
    ]
  }),
  fight: ({ battle, fight, march, deep, bell }) => ({
    bars: 16,
    chords: [battle, ...HERO_CHORDS],
    parts: [
      { use: 'picbajo', run: RUN.low[0], low: 38, vol: 0.95 },
      { use: 'picado', run: RUN.high[0], low: 50, vol: 0.66, min: 0.15 },
      { use: 'graves', bass: 38, vol: 0.55 },
      { use: 'golpe', hit: '9... ..7. .... ....', on: '1,3,5,7,9,11,13' },
      { use: 'golpe', hit: '8..7 ..7. .... ..8.', on: '2,4,6,8,15,16' },
      { use: 'tpcorta', hit: '9..7 ..7. .... ....', on: '2,4,6,8,16', min: 0.3 },
      { use: 'trompas', tune: [fight], vol: 0.95, on: '1-8' },
      { use: 'trompetas', tune: [fight], vol: 0.7, on: '5-8' },
      { use: 'trompetas', tune: ['', '', ...TUNES.hero], vol: 0.85, on: '9-16' },
      { use: 'trompas', tune: ['', '', ...TUNES.hero], vol: 0.8, on: '9-16' },
      { use: 'trombones', notes: 50, vol: 0.6, on: '9-16' },
      { use: 'cuerdas', notes: 74, vol: 0.45, on: '5-16' },
      { use: 'coro', notes: 64, vol: 0.6, on: '9-16' },
      { use: 'timbal', hit: '9... ..6. 8... ....' },
      { use: 'timbal', hit: '.... .... .... 6789', on: '4,8,12,16' },
      { drum: 'bd_gran', hit: '8... .... 6... ....' },
      { drum: 'pc_choque', at: '5,9,13', vol: 0.8 },
      { drum: 'fx_ola', into: '1,9', vol: 0.8 },
      ...(march ? [{ drum: 'sn_marcha', hit: '7.44 6.44 7.44 6666', vol: 0.7 }] : []),
      ...(deep ? [{ drum: 'pc_tambor', hit: '8..6 ..7. 8..6 7.77', vol: 0.8 }] : []),
      ...(bell ? [{ drum: 'pc_yunque', hit: '.... 7... .... 7...', on: '5-16', vol: 0.8 }] : [])
    ]
  }),
  boss: ({ battle, fight, bell }) => ({
    bars: 16,
    chords: [...ENEMY_CHORDS, battle],
    parts: [
      { use: 'picbajo', run: RUN.low[1], low: 38, vol: 1 },
      { use: 'picado', run: RUN.high[0], low: 50, vol: 0.6, on: '5-16' },
      { use: 'graves', bass: 38, vol: 0.7 },
      { use: 'trombones', tune: TUNES.enemy, oct: -1, vol: 1, on: '1-8' },
      { use: 'trompas', tune: TUNES.enemy, vol: 0.75, on: '1-8' },
      { use: 'coro', notes: 62, vol: 0.85, swell: true },
      { use: 'trompetas', tune: ['', '', fight], vol: 0.9, on: '9-16' },
      { use: 'trompas', tune: ['', '', fight], vol: 0.8, on: '9-16' },
      { use: 'golpe', hit: '9... .... ..8. ....' },
      { use: 'golpe', hit: '.... ..8. .... 8.8.', on: '9-16' },
      { use: 'timbal', hit: '9... .... 7... 7.88' },
      { drum: 'bd_gran', hit: '9... ..5. 8... ....' },
      { drum: 'pc_tambor', hit: '9..7 ..7. 9..7 7.89' },
      { drum: 'pc_gong', at: '1,5', vol: 0.8 },
      { drum: 'pc_choque', at: '1,5,9,13', vol: 0.9 },
      { drum: 'fx_ola', into: '1,9', vol: 0.9 },
      ...(bell ? [{ drum: 'pc_yunque', hit: '7... .... 7... ....', vol: 0.9 }] : [])
    ]
  }),
  // Dos tonos arriba: cuatro compases del enemigo, cuatro del viaje, y otra vez
  rage: ({ march }) => ({
    bars: 16,
    up: 2,
    chords: [ENEMY_CHORDS[0], HERO_CHORDS[0], ENEMY_CHORDS[1], HERO_CHORDS[1]],
    parts: [
      { use: 'picbajo', run: '0000 0300 0000 0312', low: 38, vol: 1 },
      { use: 'picado', run: RUN.high[1], low: 50, vol: 0.72 },
      { use: 'graves', bass: 38, vol: 0.7 },
      { use: 'trombones', tune: [TUNES.enemy[0], '', TUNES.enemy[1], ''], oct: -1, vol: 1, on: '1-4,9-12' },
      { use: 'trompas', tune: [TUNES.enemy[0], '', TUNES.enemy[1], ''], vol: 0.8, on: '1-4,9-12' },
      { use: 'trompetas', tune: ['', TUNES.hero[0], '', TUNES.hero[1]], vol: 1, on: '5-8,13-16' },
      { use: 'trompas', tune: ['', TUNES.hero[0], '', TUNES.hero[1]], vol: 0.9, on: '5-8,13-16' },
      { use: 'cuerdas', tune: ['', TUNES.hero[0], '', TUNES.hero[1]], oct: 1, vol: 0.7, on: '5-8,13-16' },
      { use: 'trombones', notes: 50, vol: 0.7, on: '5-8,13-16' },
      { use: 'coro', notes: 66, vol: 0.95 },
      { use: 'golpe', hit: '9..8 .... 9... 8.8.' },
      { use: 'tpcorta', hit: '9..8 .... 9... 8.8.', on: '1-4,9-12' },
      { use: 'timbal', hit: '9..7 ..7. 9..7 7899' },
      { drum: 'bd_gran', hit: '9... 5... 9... 5.6.' },
      { drum: 'pc_tambor', hit: '9.67 9.67 9.67 9789' },
      { drum: 'pc_choque', at: '1,3,5,7,9,11,13,15', vol: 0.9 },
      { drum: 'pc_gong', at: '1,9', vol: 0.7 },
      { drum: 'fx_ola', into: '1,5,9,13', vol: 0.9 },
      ...(march ? [{ drum: 'sn_marcha', hit: '8566 7566 8566 8888', vol: 0.75 }] : [])
    ]
  }),
  win: () => ({
    bars: 8,
    chords: ['1 b3 b7 4 b6 b7 1 1'],
    parts: [
      { use: 'trompetas', tune: TUNES.triumph, vol: 1 },
      { use: 'trompas', tune: TUNES.triumph, vol: 0.95 },
      { use: 'cuerdas', tune: TUNES.triumph, oct: 1, vol: 0.7 },
      { use: 'trombones', notes: 50, vol: 0.8 },
      { use: 'graves', bass: 38, vol: 0.85 },
      { use: 'coro', notes: 66, vol: 0.85 },
      { use: 'arpa', run: '0123 4567 8765 4321', low: 50, vol: 0.9, on: '1,5,7' },
      { use: 'picado', run: '3.4. 5.4. 3.4. 5.4.', low: 50, vol: 0.55, on: '1-6' },
      { use: 'golpe', hit: '9... .... ..7. ....', on: '1-6' },
      { use: 'golpe', hit: '9..9 ..9. 9... ....', on: '7' },
      { use: 'golpe', hit: '9... .... .... ....', on: '8' },
      { use: 'timbal', hit: '9... ..6. 8... 6.66', on: '1-6' },
      { use: 'timbal', hit: '9.77 7.77 7.77 8889', on: '7' },
      { use: 'timbal', hit: '9... .... .... ....', on: '8' },
      { drum: 'bd_gran', hit: '9... .... 7... ....', on: '1-7' },
      { drum: 'sn_marcha', hit: '7..3 4.44 7..3 4.44', on: '1-6', vol: 0.8 },
      { drum: 'bd_gran', at: '8', vol: 1 },
      { drum: 'pc_choque', at: '1,5,7,8', vol: 1 },
      { drum: 'fx_ola', into: '5,7', vol: 0.8 }
    ]
  }),
  station: ({ chords }) => ({
    bars: 16,
    slow: true,
    chords: [chords],
    parts: [{ use: 'cuerdas', notes: 67, vol: 0.26, swell: true, on: '5-16' }]
  }),
  story: () => ({
    bars: 16,
    slow: true,
    chords: HERO_CHORDS,
    parts: [
      { use: 'arpa', run: RUN.harp, low: 50, vol: 0.75 },
      { use: 'graves', bass: 38, vol: 0.45 },
      { use: 'cuerdas', notes: 66, vol: 0.4, swell: true },
      { use: 'coro', notes: 62, vol: 0.3, swell: true, on: '9-16' },
      { use: 'trompas', tune: TUNES.hero, vol: 0.5 }
    ]
  }),
  lost: () => ({
    bars: 16,
    slow: true,
    chords: ['1m b6 4m 5s', '1m b6 b2 5'],
    parts: [
      { use: 'coro', notes: 58, vol: 0.6, swell: true },
      { use: 'graves', bass: 38, vol: 0.6, swell: true },
      { use: 'cuerdas', notes: 66, vol: 0.45, swell: true },
      { drum: 'pc_gong', at: '1', vol: 0.8 }
    ]
  }),
  warp: () => ({
    bars: 8,
    chords: ['1s 1s b7s b7s 1s 1s b7s b7s'],
    parts: [
      { use: 'picado', run: '3434 5454 3434 5454', low: 50, vol: 0.6 },
      { use: 'picbajo', run: '0.0. 0.0. 0.0. 0.0.', low: 38, vol: 0.8 },
      { use: 'coro', notes: 64, vol: 0.7, swell: true },
      { use: 'trombones', notes: 50, vol: 0.7, swell: true },
      { use: 'timbal', hit: '7... 7... 7... 7.77' },
      { drum: 'fx_ola', into: '2,5', vol: 0.9 },
      { drum: 'pc_choque', at: '2', vol: 0.8 }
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
    const { bars, chords: lines, parts, slow, up = 0 } = create(system);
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
      const send = (at, event) => add(at, { use, drum, min, ...event });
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
    return { beats, bars, chords: Array.from({ length: bars }, (_, i) => chordAt(i + 1)), up };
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
    cue.beats[beat % cue.beats.length].forEach((event) => {
      if (event.min && intensity < event.min) return;
      const at = time + event.after * length;
      if (event.drum) {
        const wait = event.ahead ? event.ahead * length - (event.drum === 'fx_redoble' ? 1.6 : SWELL_PEAK) : 0;
        if (wait >= 0) this.hit(event.drum, at + wait, event.force);
      } else this.note(event, at, event.long * length);
    });
  }
  hit(key, time, force) {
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
  note({ use, midi, force, swell, sings }, time, seconds) {
    const section = SECTIONS[use];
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
    const { attack, release } = section;
    const end = start + Math.max(attack + 0.05, seconds);
    if (found.loop) {
      source.loop = true;
      [source.loopStart, source.loopEnd] = found.loop;
    }
    gain.gain.setValueAtTime(0, start);
    if (swell) {
      gain.gain.linearRampToValueAtTime(peak * 0.45, start + attack * 2);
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
