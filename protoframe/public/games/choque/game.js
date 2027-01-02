/*
 * Chapa y pintura: autos de choque desde adentro del auto. Todos contra todos, gana el primero en romper 10.
 * Muestra camera.view: 'inside' con cabina propia, manejo de auto (car), turbo (dash), choques (crash) y automáticos que completan los lugares.
 */
const TIRE = '#25262a';
const RUST = '#8a4f33';
const CHROME = '#c9ced1';
const GLASS = '#32414a';

const wheel = (x, z) => [
  { shape: 'cylinder', size: [0.52, 0.24, 0.52], at: [x, 0.27, z], turn: [0, 0, 90], color: TIRE, twin: true },
  { shape: 'cylinder', size: [0.26, 0.26, 0.26], at: [x, 0.27, z], turn: [0, 0, 90], color: CHROME, twin: true }
];
const pile = (x, z, count, tones = [TIRE, '#303136']) => Array.from({ length: count }, (_, i) => ({ shape: 'ring', size: [0.92, 0.92, 0.3], at: [x + (i % 2) * 0.05, 0.15 + i * 0.28, z - (i % 3) * 0.04], turn: [90, 0, 0], color: i === count - 1 && count > 2 ? '#e8e4d8' : tones[i % 2] }));

const models = {
  auto: [
    { shape: 'soft', size: [1.36, 0.5, 2.5], at: [0, 0.5, 0], color: 'team' },
    { shape: 'soft', size: [1.2, 0.5, 1.15], at: [0, 0.9, -0.2], color: 'team' },
    { shape: 'box', size: [1.02, 0.3, 0.06], at: [0, 0.92, 0.35], turn: [-20, 0, 0], color: GLASS },
    { shape: 'box', size: [1.02, 0.28, 0.06], at: [0, 0.92, -0.78], turn: [20, 0, 0], color: GLASS },
    { shape: 'box', size: [0.05, 0.27, 0.72], at: [0.59, 0.94, -0.2], color: GLASS, twin: true },
    { shape: 'box', size: [0.64, 0.4, 0.035], at: [0.69, 0.56, -0.05], turn: [0, 90, 0], color: '#f0ebdc', twin: true },
    { shape: 'box', size: [0.34, 0.1, 0.045], at: [0.695, 0.6, -0.05], turn: [0, 90, 90], color: '#222222', twin: true },
    { shape: 'box', size: [0.5, 0.07, 0.6], at: [0.2, 0.76, 0.8], turn: [3, 8, 2], color: RUST },
    { shape: 'box', size: [1.48, 0.2, 0.18], at: [0, 0.4, 1.28], color: CHROME },
    { shape: 'box', size: [1.44, 0.18, 0.16], at: [0, 0.42, -1.27], turn: [0, 0, 4], color: '#9fa5a8' },
    { shape: 'ring', size: [0.56, 0.56, 0.2], at: [0, 0.48, 1.38], color: TIRE },
    { shape: 'ball', size: [0.22, 0.22, 0.1], at: [0.46, 0.6, 1.22], color: '#fff4c9', glow: true, twin: true },
    { shape: 'box', size: [0.2, 0.1, 0.05], at: [0.5, 0.58, -1.24], color: '#e0402e', glow: true, twin: true },
    { shape: 'cylinder', size: [0.1, 0.5, 0.1], at: [0.3, 0.98, 0.72], color: '#5b6064', twin: true },
    ...wheel(0.64, 0.8), ...wheel(0.64, -0.82)
  ],
  // Lo que se ve al volante. Los ojos están en 0, 0, 0 y miran hacia +z
  cabina: [
    { shape: 'soft', size: [1.9, 0.34, 1.9], at: [0, -0.62, 2], turn: [3, 0, 0], color: 'team' },
    { shape: 'box', size: [0.66, 0.03, 0.8], at: [-0.35, -0.44, 1.9], turn: [3, 9, 0], color: RUST },
    { shape: 'cylinder', size: [0.12, 0.34, 0.12], at: [0.34, -0.32, 1.9], color: '#5b6064', twin: true },
    { shape: 'box', size: [3, 0.34, 0.05], at: [0, 0.64, 0.84], turn: [-24, 0, 0], color: '#3a3430' },
    { shape: 'box', size: [0.1, 1.5, 0.1], at: [1.08, 0.1, 0.86], turn: [-16, 0, -13], color: '#3a3430', twin: true },
    { shape: 'box', size: [3, 0.06, 0.3], at: [0, -0.34, 0.9], color: '#4b443e' },
    { shape: 'box', size: [3, 0.7, 0.05], at: [0, -0.68, 0.74], turn: [14, 0, 0], color: '#35302c' },
    { shape: 'ring', size: [0.5, 0.5, 0.045], at: [0, -0.43, 0.6], turn: [26, 0, 0], color: '#1d1c1b', part: 'wheel' },
    { shape: 'box', size: [0.44, 0.05, 0.03], at: [0, -0.43, 0.6], turn: [26, 0, 0], color: CHROME, part: 'wheel' },
    { shape: 'ball', size: [0.13, 0.13, 0.06], at: [0, -0.43, 0.6], color: '#d8452e', part: 'wheel' },
    { shape: 'cylinder', size: [0.25, 0.03, 0.25], at: [-0.4, -0.5, 0.735], turn: [-76, 0, 0], color: CHROME },
    { shape: 'radar', size: [0.225, 0.225, 0.01], at: [-0.4, -0.496, 0.713], turn: [14, 0, 0], color: '#f6f0de', part: 'radar' },
    { shape: 'box', size: [0.42, 0.12, 0.04], at: [-0.4, 0.42, 0.78], color: '#1d1c1b' },
    { shape: 'box', size: [0.38, 0.085, 0.01], at: [-0.4, 0.42, 0.757], color: '#8fa9b4' },
    // Los dados que cuelgan del espejo
    { shape: 'box', size: [0.006, 0.15, 0.006], at: [-0.36, 0.29, 0.76], turn: [0, 0, 8], color: '#e8e4d8' },
    { shape: 'box', size: [0.006, 0.19, 0.006], at: [-0.3, 0.27, 0.77], turn: [0, 0, 5], color: '#e8e4d8' },
    { shape: 'soft', size: [0.075, 0.075, 0.075], at: [-0.37, 0.19, 0.76], turn: [20, 30, 10], color: '#e0402e' },
    { shape: 'soft', size: [0.075, 0.075, 0.075], at: [-0.3, 0.14, 0.77], turn: [-15, 10, 25], color: '#f0ebdc' },
    { shape: 'box', size: [0.24, 0.1, 0.012], at: [0.56, -0.47, 0.765], turn: [14, 0, -6], color: '#e8d9a0' }
  ],
  gomas: pile(0, 0, 4),
  torreta: [...pile(0.5, 0.5, 5), ...pile(-0.5, 0.48, 4), ...pile(0.48, -0.5, 4), ...pile(-0.5, -0.5, 5)],
  tambor: [
    { shape: 'cylinder', size: [0.82, 1.15, 0.82], at: [0, 0.58, 0], color: '#3f6f8c' },
    { shape: 'cylinder', size: [0.86, 0.07, 0.86], at: [0, 0.4, 0], color: '#35607a' },
    { shape: 'cylinder', size: [0.86, 0.07, 0.86], at: [0, 0.8, 0], color: '#35607a' },
    { shape: 'cylinder', size: [0.7, 0.02, 0.7], at: [0, 1.16, 0], color: RUST }
  ],
  llave: [
    { shape: 'box', size: [0.14, 0.62, 0.1], at: [0, 0.5, 0], turn: [0, 0, 35], color: CHROME },
    { shape: 'ring', size: [0.36, 0.36, 0.12], at: [-0.21, 0.79, 0], turn: [0, 0, 80], color: CHROME, arc: 0.75 },
    { shape: 'ring', size: [0.3, 0.3, 0.12], at: [0.2, 0.22, 0], color: CHROME }
  ],
  nafta: [
    { shape: 'soft', size: [0.5, 0.62, 0.26], at: [0, 0.45, 0], color: '#d8452e' },
    { shape: 'box', size: [0.24, 0.07, 0.1], at: [0, 0.82, 0], color: '#a8321f' },
    { shape: 'cylinder', size: [0.1, 0.22, 0.1], at: [0.22, 0.8, 0], turn: [0, 0, -40], color: '#f2c230' },
    { shape: 'box', size: [0.28, 0.2, 0.28], at: [0, 0.45, 0], color: '#f2c230' }
  ],
  chatarra: [
    { shape: 'box', size: [0.34, 0.05, 0.2], at: [0, 0.03, 0], turn: [0, 30, 8], color: '#7d8387' },
    { shape: 'box', size: [0.16, 0.06, 0.14], at: [0.2, 0.03, 0.12], turn: [0, 70, 0], color: RUST }
  ]
};
// Cada obstáculo va cuatro veces, espejado: la pista es pareja para todos
const four = (list) => list.flatMap(([type, x, z]) => [[type, x, z], [type, -x, z], [type, x, -z], [type, -x, -z]]);

export default {
  id: 'choque',
  name: 'Chapa y pintura',
  about: 'Seis autos que ya no daban para más y una pista de tierra. Rompe diez antes de que te rompan a ti.',
  how: [
    'Agarra a los demás de costado: pegar con la trompa te cuesta mucho menos.',
    'El turbo es corto y tarda en cargar. Guárdalo para cuando tengas a alguien a tiro.',
    'La llave arregla el auto y el bidón da velocidad.'
  ],
  controls: 'pilot',
  rate: 30,
  systems: ['pilot', 'crash', 'pickups', 'rivals', 'goal'],
  look: {
    accent: '#f2b91e', ink: '#2a211a', paper: '#f4ead2', sky: '#e3c79a', sun: '#ffe3b0', shade: '#7f6a5c', hour: 0.42, light: 1,
    team: ['#2f86b8', '#d8452e', '#3f9a4f', '#e58a1f', '#8a55b5', '#e06a9a', '#1d9a94', '#7a6a52']
  },
  camera: { view: 'inside', switch: true, angle: 50, distance: 26, inside: { height: 1.08, back: 0.2, fov: 72, pitch: 0.03, lean: 0.05, cabin: 'cabina' } },
  map: {
    size: [60, 44],
    seed: 8,
    ground: { style: 'sand', color: '#b98d5c', accent: '#9a7046', border: { height: 0.95, color: '#a3764a' } },
    starts: [[-24, -16], [24, 16], [-24, 16], [24, -16], [0, -19], [0, 19]],
    place: [['torreta', 0, 0]].concat(four([['gomas', 11.5, 8.5], ['tambor', 20.5, 4.5], ['tambor', 6.5, 14.5]])),
    items: four([['llave', 14, 15, 18]]).concat([['nafta', -12, 0, 14], ['nafta', 12, 0, 14], ['llave', 0, 9, 18], ['llave', 0, -9, 18]]),
    decor: { chatarra: 46 }
  },
  models,
  units: {
    auto: { name: 'Auto', model: 'auto', hp: 130, speed: 11.5, accel: 1.9, size: 0.95, move: 'roll', car: { turn: 2.7, grip: 3.4 }, dash: { times: 1.65, secs: 1, every: 5 } },
    gomas: { name: 'Gomas', model: 'gomas', size: [1, 1], hp: 0 },
    torreta: { name: 'Pila de gomas', model: 'torreta', size: [2, 2], hp: 0 },
    tambor: { name: 'Tambor', model: 'tambor', size: [1, 1], hp: 0 },
    llave: { name: 'Llave', model: 'llave', size: 0.4, hp: 0, move: 'float', pickup: { heal: 55 } },
    nafta: { name: 'Nafta', model: 'nafta', size: 0.4, hp: 0, move: 'float', pickup: { haste: [1.5, 3] } },
    chatarra: { name: 'Chatarra', model: 'chatarra', hp: 0 }
  },
  crash: { from: 4, harm: 6, nose: 0.25, bounce: 1.35 },
  players: { max: 6, sides: 'all', bots: 5, fill: true, unit: 'auto', respawn: 3, safe: 2, reach: 0.8, wait: 30 },
  goal: { type: 'score', to: 10, minutes: 5 },
  music: { mood: 'alegre', tempo: 138, root: 43, color: 'bronce' }
};
