/*
 * Feudo: estrategia medieval en tiempo real. Juntar, construir, entrenar y tomar el castillo del otro.
 * Muestra controls: 'command', recursos, edificios, mejoras, niebla y rivales automáticos.
 */
const WOOD = '#7a5232';
const DARK = '#4a3322';
const PLASTER = '#d8ccb0';
const SKIN = '#c98d62';
const STONE = '#9a9c98';
const SLATE = '#5d6468';
const IRON = '#b9c0c4';
const THATCH = '#a98d55';

// Una persona: túnica del color del feudo, piernas, cabeza y lo que lleve encima
const person = (...extra) => [
  { shape: 'cylinder', size: [0.42, 0.52, 0.34], at: [0, 0.44, 0], color: 'team', top: 0.72 },
  { shape: 'box', size: [0.14, 0.22, 0.16], at: [0.1, 0.11, 0], color: DARK, twin: true },
  { shape: 'box', size: [0.4, 0.06, 0.35], at: [0, 0.4, 0], color: DARK },
  { shape: 'ball', size: [0.28, 0.3, 0.28], at: [0, 0.85, 0], color: SKIN },
  ...extra
];
const roof = (w, h, d, y, color = 'team') => ({ shape: 'roof', size: [w, h, d], at: [0, y, 0], color });
// Almenas alrededor de una torre redonda
const merlons = (x, y, z, radius, count, size = 0.2) =>
  Array.from({ length: count }, (_, i) => {
    const angle = (i / count) * Math.PI * 2;
    return { shape: 'box', size: [size, size * 1.1, size * 0.7], at: [x + Math.sin(angle) * radius, y, z + Math.cos(angle) * radius], turn: [0, (angle * 180) / Math.PI, 0], color: STONE };
  });
const turret = (x, z, height) => [
  { shape: 'cylinder', size: [1, height, 1], at: [x, height / 2, z], color: STONE },
  { shape: 'cylinder', size: [1.16, 0.24, 1.16], at: [x, height, z], color: '#85888a' },
  ...merlons(x, height + 0.22, z, 0.5, 7)
];

const models = {
  campesino: person(
    { shape: 'cone', size: [0.34, 0.26, 0.36], at: [0, 1.0, -0.02], turn: [-14, 0, 0], color: '#8b7a55' },
    { shape: 'box', size: [0.05, 0.75, 0.05], at: [-0.27, 0.55, 0.12], turn: [22, 0, 0], color: WOOD },
    { shape: 'box', size: [0.06, 0.07, 0.26], at: [-0.27, 0.9, 0.26], turn: [22, 0, 0], color: IRON }
  ),
  lancero: person(
    { shape: 'half', size: [0.34, 0.2, 0.34], at: [0, 0.94, 0], color: IRON },
    { shape: 'cylinder', size: [0.44, 0.03, 0.44], at: [0, 0.89, 0], color: IRON },
    { shape: 'box', size: [0.05, 1.8, 0.05], at: [-0.28, 0.9, 0.1], turn: [6, 0, 0], color: WOOD },
    { shape: 'cone', size: [0.12, 0.28, 0.12], at: [-0.28, 1.9, 0.21], turn: [6, 0, 0], color: '#dfe4e6' },
    { shape: 'soft', size: [0.42, 0.56, 0.08], at: [0.24, 0.52, 0.2], turn: [0, 24, 0], color: 'team' },
    { shape: 'ball', size: [0.12, 0.12, 0.08], at: [0.255, 0.52, 0.245], color: IRON }
  ),
  arquero: person(
    { shape: 'cone', size: [0.36, 0.4, 0.38], at: [0, 1.0, -0.05], turn: [-22, 0, 0], color: '#4a5d38' },
    { shape: 'ring', size: [0.9, 0.9, 0.045], at: [0.14, 0.62, 0.24], turn: [0, 90, 0], color: WOOD, arc: 0.42 },
    { shape: 'cylinder', size: [0.15, 0.44, 0.15], at: [-0.1, 0.66, -0.22], turn: [0, 0, 20], color: DARK },
    { shape: 'box', size: [0.1, 0.14, 0.08], at: [-0.18, 0.93, -0.22], turn: [0, 0, 20], color: '#e6dfcc' }
  ),
  caballero: [
    { shape: 'soft', size: [0.5, 0.5, 1.15], at: [0, 0.76, 0], color: '#3f3029' },
    { shape: 'soft', size: [0.56, 0.5, 0.95], at: [0, 0.68, -0.04], color: 'team' },
    { shape: 'soft', size: [0.25, 0.62, 0.3], at: [0, 1.1, 0.6], turn: [32, 0, 0], color: '#3f3029' },
    { shape: 'soft', size: [0.23, 0.25, 0.5], at: [0, 1.37, 0.84], turn: [18, 0, 0], color: IRON },
    { shape: 'box', size: [0.13, 0.52, 0.13], at: [0.15, 0.26, 0.42], color: '#2c211c', twin: true },
    { shape: 'box', size: [0.13, 0.52, 0.13], at: [0.15, 0.26, -0.42], color: '#2c211c', twin: true },
    { shape: 'cylinder', size: [0.4, 0.54, 0.34], at: [0, 1.26, -0.05], color: IRON, top: 0.78 },
    { shape: 'soft', size: [0.27, 0.32, 0.29], at: [0, 1.68, -0.05], color: IRON },
    { shape: 'box', size: [0.2, 0.035, 0.05], at: [0, 1.7, 0.1], color: '#1c1c1e' },
    { shape: 'cone', size: [0.1, 0.34, 0.1], at: [0, 1.94, -0.1], turn: [-24, 0, 0], color: 'team' },
    { shape: 'cylinder', size: [0.07, 1.9, 0.07], at: [-0.32, 1.22, 0.55], turn: [84, 0, 0], color: '#d9cfb4' },
    { shape: 'soft', size: [0.07, 0.5, 0.4], at: [0.31, 1.18, 0.02], color: 'team' }
  ],
  catapulta: [
    { shape: 'box', size: [0.14, 0.16, 1.9], at: [0.42, 0.36, 0], color: WOOD, twin: true },
    { shape: 'box', size: [0.9, 0.14, 0.14], at: [0, 0.4, 0.8], color: WOOD },
    { shape: 'box', size: [0.9, 0.14, 0.14], at: [0, 0.4, -0.8], color: WOOD },
    { shape: 'cylinder', size: [0.58, 0.12, 0.58], at: [0.58, 0.29, 0.6], turn: [0, 0, 90], color: DARK, twin: true },
    { shape: 'cylinder', size: [0.58, 0.12, 0.58], at: [0.58, 0.29, -0.6], turn: [0, 0, 90], color: DARK, twin: true },
    { shape: 'box', size: [0.12, 0.95, 0.12], at: [0.34, 0.85, 0.2], turn: [-12, 0, 0], color: WOOD, twin: true },
    { shape: 'box', size: [0.86, 0.14, 0.14], at: [0, 1.28, 0.1], color: 'team' },
    { shape: 'box', size: [0.11, 0.11, 1.6], at: [0, 0.95, -0.35], turn: [-32, 0, 0], color: '#8d6540' },
    { shape: 'half', size: [0.46, 0.22, 0.46], at: [0, 0.62, -1], turn: [150, 0, 0], color: DARK },
    { shape: 'rock', size: [0.34, 0.34, 0.34], at: [0, 0.72, -0.98], color: STONE }
  ],

  castillo: [
    { shape: 'box', size: [3.9, 0.25, 3.9], at: [0, 0.12, 0], color: '#7f8279' },
    ...turret(1.45, 1.45, 2.1), ...turret(-1.45, 1.45, 2.1), ...turret(1.45, -1.45, 2.1), ...turret(-1.45, -1.45, 2.1),
    { shape: 'box', size: [2.6, 1.4, 0.5], at: [0, 0.8, 1.45], color: '#8f928e' },
    { shape: 'box', size: [2.6, 1.4, 0.5], at: [0, 0.8, -1.45], color: '#8f928e' },
    { shape: 'box', size: [0.5, 1.4, 2.6], at: [1.45, 0.8, 0], color: '#8f928e', twin: true },
    { shape: 'box', size: [0.95, 1.05, 0.12], at: [0, 0.68, 1.7], color: DARK },
    { shape: 'box', size: [1.75, 3.3, 1.75], at: [0, 1.7, -0.15], color: STONE },
    { shape: 'box', size: [1.95, 0.2, 1.95], at: [0, 3.35, -0.15], color: '#85888a' },
    { shape: 'pyramid', size: [1.7, 1.25, 1.7], at: [0, 4.05, -0.15], color: 'team' },
    { shape: 'box', size: [0.6, 1.3, 0.05], at: [0, 2.35, 0.75], color: 'team' },
    { shape: 'box', size: [0.13, 0.42, 0.06], at: [0.55, 2.5, 0.74], color: '#1f2224', twin: true },
    { shape: 'cylinder', size: [0.06, 1, 0.06], at: [0, 5, -0.15], color: DARK },
    { shape: 'box', size: [0.62, 0.36, 0.04], at: [0.33, 5.25, -0.15], color: 'team' }
  ],
  casa: [
    { shape: 'box', size: [1.6, 0.85, 1.35], at: [0, 0.42, 0], color: PLASTER },
    { shape: 'box', size: [0.1, 0.88, 0.1], at: [0.78, 0.43, 0.65], color: DARK, twin: true },
    { shape: 'box', size: [0.1, 0.88, 0.1], at: [0.78, 0.43, -0.65], color: DARK, twin: true },
    { shape: 'box', size: [1.6, 0.09, 0.06], at: [0, 0.5, 0.68], color: DARK },
    roof(1.95, 1, 1.8, 1.34, THATCH),
    { shape: 'box', size: [0.38, 0.62, 0.08], at: [0.3, 0.32, 0.69], color: DARK },
    { shape: 'box', size: [0.28, 0.24, 0.08], at: [-0.38, 0.63, 0.69], color: '#e7b95a', glow: true },
    { shape: 'box', size: [0.3, 0.9, 0.3], at: [-0.55, 1.5, -0.3], color: SLATE },
    { shape: 'box', size: [0.46, 0.1, 0.1], at: [0.3, 0.68, 0.72], color: 'team' }
  ],
  almacen: [
    { shape: 'box', size: [1.9, 0.12, 1.9], at: [0, 0.06, 0], color: '#8f7f60' },
    { shape: 'box', size: [0.13, 1.2, 0.13], at: [0.8, 0.6, 0.75], color: DARK, twin: true },
    { shape: 'box', size: [0.13, 1.5, 0.13], at: [0.8, 0.75, -0.75], color: DARK, twin: true },
    { shape: 'box', size: [2, 0.1, 1.9], at: [0, 1.4, 0], turn: [11, 0, 0], color: 'team' },
    { shape: 'cylinder', size: [0.26, 1.4, 0.26], at: [0, 0.26, -0.45], turn: [0, 0, 90], color: WOOD },
    { shape: 'cylinder', size: [0.26, 1.4, 0.26], at: [0, 0.26, -0.18], turn: [0, 0, 90], color: '#8a6040' },
    { shape: 'cylinder', size: [0.26, 1.4, 0.26], at: [0, 0.48, -0.32], turn: [0, 0, 90], color: WOOD },
    { shape: 'rock', size: [0.6, 0.45, 0.5], at: [0.4, 0.3, 0.45], color: STONE },
    { shape: 'cylinder', size: [0.4, 0.5, 0.4], at: [-0.5, 0.36, 0.45], color: '#94683f' }
  ],
  granja: [
    { shape: 'box', size: [2.9, 0.1, 2.9], at: [0, 0.05, 0], color: '#5f4530' },
    ...[-1, -0.33, 0.33, 1].flatMap((x, i) => [
      { shape: 'box', size: [0.4, 0.14, 2.6], at: [x, 0.14, 0], color: '#6f5038' },
      { shape: 'box', size: [0.34, 0.36, 2.5], at: [x, 0.34, 0], color: i % 2 ? '#c9a944' : '#b8983a' }
    ]),
    { shape: 'box', size: [0.1, 0.5, 0.1], at: [1.4, 0.25, 1.4], color: 'team', twin: true },
    { shape: 'box', size: [0.07, 1, 0.07], at: [0, 0.6, 0], color: WOOD },
    { shape: 'box', size: [0.7, 0.07, 0.07], at: [0, 0.9, 0], color: WOOD },
    { shape: 'ball', size: [0.24, 0.24, 0.24], at: [0, 1.17, 0], color: '#d8c27a' }
  ],
  cuartel: [
    { shape: 'box', size: [2.8, 0.16, 2.8], at: [0, 0.08, 0], color: '#8d8a78' },
    { shape: 'box', size: [2.6, 1.35, 1.3], at: [0, 0.8, -0.65], color: STONE },
    roof(2.9, 0.85, 1.75, 1.88),
    { shape: 'box', size: [0.55, 0.9, 0.1], at: [0, 0.6, 0.02], color: DARK },
    { shape: 'box', size: [0.3, 0.6, 0.04], at: [0.8, 0.95, 0.03], color: 'team', twin: true },
    { shape: 'box', size: [0.1, 1, 0.1], at: [1.25, 0.6, 1.2], color: DARK, twin: true },
    { shape: 'box', size: [0.08, 0.95, 0.08], at: [0.7, 0.6, 0.9], color: WOOD, twin: true },
    { shape: 'box', size: [0.5, 0.08, 0.08], at: [0.7, 0.85, 0.9], color: WOOD, twin: true },
    { shape: 'ball', size: [0.26, 0.28, 0.26], at: [0.7, 1.18, 0.9], color: '#c9b27c', twin: true }
  ],
  establo: [
    { shape: 'box', size: [2.9, 0.1, 2.9], at: [0, 0.05, 0], color: '#94815a' },
    { shape: 'box', size: [2.8, 1, 1.1], at: [0, 0.55, -0.8], color: '#8a6341' },
    { shape: 'box', size: [0.6, 0.8, 0.06], at: [0.75, 0.5, -0.24], color: '#2e221a', twin: true },
    { shape: 'box', size: [2.95, 0.14, 1.65], at: [0, 1.28, -0.72], turn: [14, 0, 0], color: THATCH },
    { shape: 'box', size: [2.95, 0.07, 0.16], at: [0, 1.12, 0.08], turn: [14, 0, 0], color: 'team' },
    { shape: 'box', size: [0.1, 0.7, 0.1], at: [1.35, 0.35, 1.35], color: DARK, twin: true },
    { shape: 'box', size: [0.1, 0.7, 0.1], at: [0.5, 0.35, 1.35], color: DARK, twin: true },
    { shape: 'box', size: [0.08, 0.1, 1.7], at: [1.35, 0.5, 0.55], color: WOOD, twin: true },
    { shape: 'box', size: [0.85, 0.1, 0.08], at: [0.92, 0.5, 1.35], color: WOOD, twin: true },
    { shape: 'cylinder', size: [0.5, 0.5, 0.5], at: [-0.8, 0.35, 0.3], turn: [0, 0, 90], color: '#cfb25c' }
  ],
  taller: [
    { shape: 'box', size: [2.9, 0.1, 2.9], at: [0, 0.05, 0], color: '#7f7a68' },
    { shape: 'box', size: [0.18, 1.9, 0.18], at: [1.25, 1, 0.4], color: DARK, twin: true },
    { shape: 'box', size: [0.18, 1.9, 0.18], at: [1.25, 1, -1.25], color: DARK, twin: true },
    { ...roof(2.95, 0.9, 2.2, 2.35), at: [0, 2.35, -0.42] },
    { shape: 'cylinder', size: [1, 0.14, 1], at: [-0.7, 0.55, 1], turn: [70, 0, 0], color: WOOD },
    { shape: 'cylinder', size: [0.24, 0.18, 0.24], at: [-0.7, 0.55, 1], turn: [70, 0, 0], color: IRON },
    { shape: 'box', size: [0.2, 0.2, 2], at: [0.2, 0.5, -0.3], turn: [0, 12, 0], color: '#8d6540' },
    { shape: 'box', size: [0.2, 0.2, 1.7], at: [-0.25, 0.3, -0.3], turn: [0, -8, 0], color: WOOD },
    { shape: 'rock', size: [0.5, 0.45, 0.5], at: [0.95, 0.3, 0.95], color: STONE },
    { shape: 'rock', size: [0.42, 0.4, 0.42], at: [0.6, 0.28, 1.15], color: '#85888a' }
  ],
  herreria: [
    { shape: 'box', size: [1.8, 1, 1.4], at: [0, 0.5, -0.15], color: SLATE },
    roof(2, 0.75, 1.8, 1.36, '#3d4246'),
    { shape: 'box', size: [0.5, 2.1, 0.5], at: [0.6, 1.05, -0.5], color: '#4c5154' },
    { shape: 'box', size: [0.55, 0.5, 0.1], at: [-0.1, 0.35, 0.56], color: '#ff8a2c', glow: true },
    { shape: 'box', size: [0.5, 0.16, 0.24], at: [-0.6, 0.42, 0.8], color: '#2b2f31' },
    { shape: 'box', size: [0.2, 0.34, 0.2], at: [-0.6, 0.17, 0.8], color: DARK },
    { shape: 'box', size: [0.9, 0.12, 0.1], at: [-0.1, 0.74, 0.6], color: 'team' }
  ],
  torre: [
    { shape: 'cylinder', size: [1.7, 2.7, 1.7], at: [0, 1.35, 0], color: STONE, top: 0.86 },
    { shape: 'cylinder', size: [1.85, 0.34, 1.85], at: [0, 2.8, 0], color: '#85888a' },
    ...merlons(0, 3.1, 0, 0.78, 9, 0.26),
    { shape: 'box', size: [0.12, 0.45, 0.1], at: [0, 1.7, 0.78], color: '#1f2224' },
    { shape: 'box', size: [0.42, 0.72, 0.1], at: [0, 0.4, 0.82], color: DARK },
    { shape: 'cylinder', size: [0.06, 1.3, 0.06], at: [0, 3.5, 0], color: DARK },
    { shape: 'box', size: [0.6, 0.36, 0.04], at: [0.32, 3.95, 0], color: 'team' }
  ],

  roble: [
    { shape: 'cylinder', size: [0.36, 1.1, 0.36], at: [0, 0.5, 0], color: '#54412f', top: 0.7 },
    { shape: 'rock', size: [1.55, 1.25, 1.5], at: [0, 1.65, 0], color: '#4f6b35' },
    { shape: 'rock', size: [1, 0.85, 1], at: [0.42, 2.1, -0.2], color: '#5d7a3e' },
    { shape: 'rock', size: [0.85, 0.7, 0.85], at: [-0.5, 1.5, 0.3], color: '#46602f' }
  ],
  pino: [
    { shape: 'cylinder', size: [0.26, 0.8, 0.26], at: [0, 0.36, 0], color: '#4b382a' },
    { shape: 'cone', size: [1.35, 1.25, 1.35], at: [0, 1.25, 0], color: '#2f5238' },
    { shape: 'cone', size: [1.05, 1.1, 1.05], at: [0, 1.95, 0], color: '#386043' },
    { shape: 'cone', size: [0.7, 0.95, 0.7], at: [0, 2.6, 0], color: '#416c4a' }
  ],
  arbusto: [
    { shape: 'rock', size: [0.95, 0.7, 0.95], at: [0, 0.35, 0], color: '#3f6338' },
    ...[[0.3, 0.55, 0.25], [-0.25, 0.6, 0.2], [0.05, 0.72, -0.15], [-0.35, 0.4, -0.2], [0.38, 0.35, -0.15], [0, 0.45, 0.42]].map((at) => ({ shape: 'ball', size: [0.16, 0.16, 0.16], at, color: '#6b3a8c' }))
  ],
  cantera: [
    { shape: 'rock', size: [1, 0.95, 0.95], at: [-0.05, 0.4, 0], color: '#8d918f' },
    { shape: 'rock', size: [0.6, 0.6, 0.6], at: [0.3, 0.24, 0.3], color: '#a9ada9' }
  ],
  pasto: [
    { shape: 'cone', size: [0.09, 0.4, 0.09], at: [0, 0.2, 0], color: '#7f9a4a' },
    { shape: 'cone', size: [0.09, 0.32, 0.09], at: [0.11, 0.15, 0.05], turn: [0, 0, -18], color: '#6f8a42' }
  ],
  flor: [
    { shape: 'cone', size: [0.05, 0.3, 0.05], at: [0, 0.15, 0], color: '#6f8a42' },
    { shape: 'ball', size: [0.13, 0.08, 0.13], at: [0, 0.32, 0], color: '#e8dfc2' }
  ]
};

const makes = ['casa', 'almacen', 'granja', 'cuartel', 'torre', 'herreria', 'establo', 'taller'];

export default {
  id: 'feudo',
  name: 'Feudo',
  about: 'Levanta tu feudo desde un castillo y cinco campesinos, arma un ejército y toma el castillo del otro señor.',
  how: [
    'Elige campesinos y toca un árbol, un arbusto o una roca para que trabajen.',
    'Con madera se levantan casas (más lugar), granjas (comida) y cuarteles.',
    'Los lanceros frenan a los caballeros, los caballeros arrollan a los arqueros y los arqueros castigan a los lanceros.',
    'Las catapultas derriban edificios, pero no se defienden solas.'
  ],
  controls: 'command',
  rate: 20,
  systems: ['orders', 'combat', 'economy', 'building', 'rivals', 'goal'],
  look: {
    accent: '#c8993a', ink: '#20261f', paper: '#ece5d3', sky: '#c3cfcb', sun: '#ffeccb', shade: '#5f7480', hour: 0.5, light: 0.95,
    team: ['#2d5f9e', '#a8322b', '#c48a22', '#4b7a3a', '#6d4a94', '#2b8580', '#9c4674', '#6b5a48']
  },
  camera: { angle: 50, distance: 30, nearest: 14, farthest: 52, fov: 34 },
  map: {
    size: [96, 96],
    seed: 34,
    ground: { style: 'grass', color: '#7d9150', accent: '#66803f' },
    water: [[0, 0, 6], [4, 3, 5], [-4, -3, 5]],
    starts: [[-34, -34], [34, 34], [34, -34], [-34, 34]],
    scatter: {
      roble: { count: 120, clumps: 6, spread: 5, clear: 13 },
      pino: { count: 120, clumps: 6, spread: 5, clear: 13 },
      cantera: { count: 30, clumps: 4, spread: 2, clear: 15 },
      arbusto: { count: 20, clumps: 3, spread: 2, clear: 16 }
    },
    decor: { pasto: 800, flor: 160 }
  },
  models,

  resources: {
    comida: { name: 'Comida', color: '#b8453a' },
    madera: { name: 'Madera', color: '#7a5232' },
    piedra: { name: 'Piedra', color: '#8b908f' }
  },
  units: {
    campesino: {
      name: 'Campesino', about: 'Junta recursos, construye y repara.', model: 'campesino', size: 0.32, hp: 35, speed: 2.7, sight: 8, weapon: 'hacha',
      cost: { comida: 50 }, time: 9, space: 1, gathers: { comida: 0.85, madera: 0.8, piedra: 0.65 }, carries: 10, builds: 1, makes, tags: ['a pie']
    },
    lancero: { name: 'Lancero', about: 'Pega el doble a los caballeros.', model: 'lancero', size: 0.34, hp: 70, speed: 2.5, sight: 9, weapon: 'lanza', cost: { comida: 40, madera: 20 }, time: 11, space: 1, tags: ['a pie', 'lancero'] },
    arquero: { name: 'Arquero', about: 'Tira de lejos. Pega más a los lanceros.', model: 'arquero', size: 0.32, hp: 42, speed: 2.6, sight: 10, weapon: 'arco', cost: { comida: 25, madera: 45 }, time: 12, space: 1, tags: ['a pie', 'arquero'] },
    caballero: { name: 'Caballero', about: 'Rápido y con armadura. Arrolla a los arqueros.', model: 'caballero', size: 0.5, hp: 120, armor: 2, speed: 4.2, sight: 10, weapon: 'justa', cost: { comida: 80, piedra: 20 }, time: 17, space: 2, tags: ['a caballo'] },
    catapulta: { name: 'Catapulta', about: 'Derriba edificios de lejos. Lenta y frágil.', model: 'catapulta', size: 0.7, hp: 90, speed: 1.5, sight: 11, turnSpeed: 3, move: 'roll', weapon: 'piedra', cost: { madera: 120, piedra: 60 }, time: 26, space: 3, tags: ['maquina'] },

    castillo: {
      name: 'Castillo', about: 'El corazón del feudo. Si cae, se pierde la partida.', model: 'castillo', size: [4, 4], hp: 1300, armor: 2, sight: 12, weapon: 'flechas',
      vital: true, trains: ['campesino'], stores: ['comida', 'madera', 'piedra'], houses: 6, time: 60, tags: ['edificio']
    },
    casa: { name: 'Casa', about: 'Lugar para 5 personas más.', model: 'casa', size: [2, 2], hp: 260, armor: 1, sight: 6, houses: 5, cost: { madera: 45 }, time: 14, tags: ['edificio'] },
    almacen: { name: 'Almacén', about: 'Para no caminar tanto: va cerca de los árboles o las rocas.', model: 'almacen', size: [2, 2], hp: 260, armor: 1, sight: 6, stores: ['madera', 'piedra'], cost: { madera: 50 }, time: 12, tags: ['edificio'] },
    granja: { name: 'Granja', about: 'Da comida sin acabarse. La trabajan hasta 3 campesinos.', model: 'granja', size: [3, 3], hp: 200, sight: 4, gives: 'comida', workers: 3, cost: { madera: 60 }, time: 14, stores: ['comida'], tags: ['edificio'] },
    cuartel: { name: 'Cuartel', about: 'Entrena lanceros y arqueros.', model: 'cuartel', size: [3, 3], hp: 540, armor: 1, sight: 8, trains: ['lancero', 'arquero'], cost: { madera: 100 }, time: 24, tags: ['edificio'] },
    torre: { name: 'Torre', about: 'Tira flechas a quien se acerque.', model: 'torre', size: [2, 2], hp: 520, armor: 2, sight: 12, weapon: 'almena', cost: { madera: 30, piedra: 80 }, time: 24, tags: ['edificio'] },
    herreria: { name: 'Herrería', about: 'Mejora las armas, las armaduras y las herramientas.', model: 'herreria', size: [2, 2], hp: 420, armor: 1, sight: 6, trains: ['acero', 'malla', 'arados'], cost: { madera: 80, piedra: 40 }, time: 22, tags: ['edificio'] },
    establo: { name: 'Establo', about: 'Entrena caballeros.', model: 'establo', size: [3, 3], hp: 480, armor: 1, sight: 8, trains: ['caballero'], cost: { madera: 120, piedra: 30 }, time: 26, tags: ['edificio'] },
    taller: { name: 'Taller de asedio', about: 'Arma catapultas.', model: 'taller', size: [3, 3], hp: 480, armor: 1, sight: 8, trains: ['catapulta'], cost: { madera: 150, piedra: 80 }, time: 30, tags: ['edificio'] },

    roble: { name: 'Roble', model: 'roble', solid: true, hp: 0, gives: 'madera', amount: 110 },
    pino: { name: 'Pino', model: 'pino', solid: true, hp: 0, gives: 'madera', amount: 110 },
    arbusto: { name: 'Moras', model: 'arbusto', solid: true, hp: 0, gives: 'comida', amount: 160 },
    cantera: { name: 'Roca', model: 'cantera', solid: true, hp: 0, gives: 'piedra', amount: 220 },
    pasto: { name: 'Pasto', model: 'pasto', hp: 0 },
    flor: { name: 'Flor', model: 'flor', hp: 0 }
  },
  weapons: {
    hacha: { name: 'Hacha', damage: 3, range: 0.3, every: 1.1, sound: 'hit' },
    lanza: { name: 'Lanza', damage: 8, range: 0.7, every: 1.1, sound: 'hit', bonus: { 'a caballo': 2, edificio: 0.8 } },
    arco: { name: 'Arco', damage: 7, range: 6, every: 1.3, speed: 13, homing: true, size: 0.06, color: '#efe4c8', sound: 'bow', bonus: { lancero: 1.5, edificio: 0.3 } },
    justa: { name: 'Lanza de justa', damage: 12, range: 0.7, every: 1.1, sound: 'hit', bonus: { arquero: 1.7, edificio: 0.7 } },
    piedra: { name: 'Piedra', damage: 42, range: 9.5, every: 4, speed: 9, homing: true, area: 1.6, size: 0.24, color: '#8d918f', sound: 'thump', bonus: { edificio: 3 } },
    flechas: { name: 'Flechas', damage: 6, range: 7, every: 1.2, speed: 13, homing: true, size: 0.06, color: '#efe4c8', sound: 'bow' },
    almena: { name: 'Flechas', damage: 10, range: 8.5, every: 1, speed: 15, homing: true, size: 0.07, color: '#efe4c8', sound: 'bow' }
  },
  upgrades: {
    acero: { name: 'Acero', about: '+20% de daño', stat: 'damage', times: 1.2, max: 3, cost: { comida: 80, piedra: 50 }, time: 25 },
    malla: { name: 'Cota de malla', about: '+1 de protección', stat: 'armor', plus: 1, max: 3, cost: { comida: 90, piedra: 40 }, time: 25 },
    arados: { name: 'Arados', about: 'Los campesinos juntan 20% más rápido', stat: 'gather', times: 1.2, max: 3, cost: { madera: 90, comida: 60 }, time: 25 }
  },

  players: {
    max: 4, sides: 'all', bots: 1, start: 'lobby', fog: true, room: 60,
    camp: { castillo: 1, campesino: 5 },
    around: { arbusto: [5, 8], roble: [12, 9], cantera: [4, 10] },
    resources: { comida: 150, madera: 150, piedra: 40 }
  },
  bot: { workers: 16, plan: ['casa', 'cuartel', 'granja', 'almacen', 'granja', 'establo', 'herreria', 'granja', 'taller', 'cuartel', 'torre'], army: { lancero: 3, arquero: 3, caballero: 2, catapulta: 1 }, attack: 8, grow: 4, peace: 5 },
  goal: { type: 'last' },
  music: { mood: 'dorica', tempo: 88, root: 50, color: 'cuerda' }
};
