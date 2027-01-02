/*
 * Noche de campamento: aguantar en la oscuridad con una linterna y un fogón que se apaga. Para uno o varios, todos juntos.
 * Muestra luces (light), un arma de haz, oleadas, experiencia con mejoras a elegir, jefe y una regla propia: la del fogón, al final.
 * Con V, o el botón del ojo, se juega en primera persona.
 */
const BARK = '#4a3a2e';
const SHADOW = '#1b1626';
const EYES = '#fff1a8';
const SKIN = '#d09a70';

const eyes = (x, y, z, size = 0.1) => ({ shape: 'ball', size: [size, size * 1.3, size * 0.6], at: [x, y, z], color: EYES, glow: true, twin: true });
const models = {
  acampante: [
    { shape: 'cylinder', size: [0.46, 0.5, 0.38], at: [0, 0.5, 0], color: 'team', top: 0.78 },
    { shape: 'box', size: [0.16, 0.3, 0.18], at: [0.11, 0.15, 0], color: '#39404c', twin: true },
    { shape: 'ball', size: [0.34, 0.36, 0.34], at: [0, 0.94, 0], color: SKIN },
    { shape: 'half', size: [0.4, 0.24, 0.4], at: [0, 1.06, 0], color: '#a8452f' },
    { shape: 'ball', size: [0.12, 0.12, 0.12], at: [0, 1.22, 0], color: '#f0e6d0' },
    { shape: 'soft', size: [0.4, 0.44, 0.24], at: [0, 0.56, -0.26], color: '#7a6a3c' },
    { shape: 'cylinder', size: [0.14, 0.14, 0.14], at: [0, 0.84, -0.27], turn: [0, 0, 90], color: '#4c6b7a' },
    { shape: 'cylinder', size: [0.11, 0.32, 0.11], at: [-0.25, 0.6, 0.28], turn: [90, 0, 0], color: '#f2b91e' },
    { shape: 'cylinder', size: [0.15, 0.06, 0.15], at: [-0.25, 0.6, 0.46], turn: [90, 0, 0], color: '#fff6d8', glow: true }
  ],
  // En primera persona solo se ve la mano con la linterna
  mano: [
    { shape: 'cylinder', size: [0.075, 0.34, 0.075], at: [-0.25, -0.24, 0.62], turn: [86, 0, 0], color: '#f2b91e', part: 'gun' },
    { shape: 'cylinder', size: [0.11, 0.09, 0.11], at: [-0.25, -0.225, 0.82], turn: [86, 0, 0], color: '#2b2c30', part: 'gun' },
    { shape: 'soft', size: [0.12, 0.11, 0.15], at: [-0.25, -0.265, 0.56], color: SKIN, part: 'gun' },
    { shape: 'cylinder', size: [0.14, 0.4, 0.14], at: [-0.3, -0.36, 0.38], turn: [62, -10, 0], color: 'team', part: 'gun' }
  ],
  fogon: [
    ...Array.from({ length: 9 }, (_, i) => {
      const angle = (i / 9) * Math.PI * 2;
      return { shape: 'rock', size: [0.3, 0.24, 0.3], at: [Math.sin(angle) * 0.62, 0.1, Math.cos(angle) * 0.62], color: '#6d6c70' };
    }),
    ...[0, 60, 120].map((turn) => ({ shape: 'cylinder', size: [0.17, 1, 0.17], at: [0, 0.18, 0], turn: [90, turn, 0], color: BARK })),
    { shape: 'cone', size: [0.62, 0.95, 0.62], at: [0, 0.68, 0], color: '#ff7a1e', glow: true },
    { shape: 'cone', size: [0.4, 0.7, 0.4], at: [0.1, 0.56, 0.1], turn: [8, 0, -10], color: '#ffb02e', glow: true },
    { shape: 'cone', size: [0.28, 0.5, 0.28], at: [-0.1, 0.46, 0.08], turn: [6, 0, 12], color: '#fff0a0', glow: true }
  ],
  sombra: [
    { shape: 'cylinder', size: [0.8, 0.85, 0.72], at: [0, 0.45, 0], color: SHADOW, top: 0.45 },
    { shape: 'ball', size: [0.52, 0.56, 0.5], at: [0, 0.95, 0], color: SHADOW },
    { shape: 'cone', size: [0.14, 0.5, 0.14], at: [0.36, 0.62, 0.22], turn: [60, 0, -30], color: '#2a2238', twin: true },
    eyes(0.11, 1, 0.21)
  ],
  ojitos: [{ shape: 'ball', size: [0.42, 0.36, 0.42], at: [0, 0.3, 0], color: '#231c30' }, { shape: 'cone', size: [0.1, 0.26, 0.1], at: [0.12, 0.52, 0], turn: [0, 0, -16], color: '#231c30', twin: true }, eyes(0.1, 0.34, 0.17, 0.11)],
  flaco: [
    { shape: 'cylinder', size: [0.3, 2, 0.26], at: [0, 1.25, 0], color: '#16121f', top: 0.6 },
    { shape: 'box', size: [0.07, 0.8, 0.07], at: [0.09, 0.4, 0], color: '#16121f', twin: true },
    { shape: 'box', size: [0.06, 1.35, 0.06], at: [0.26, 1.35, 0.12], turn: [14, 0, 10], color: '#16121f', twin: true },
    { shape: 'ball', size: [0.32, 0.42, 0.32], at: [0, 2.35, 0.04], color: '#16121f' },
    { ...eyes(0.07, 2.38, 0.18, 0.08), color: '#ff8a6a' }
  ],
  tronco: [
    { shape: 'cylinder', size: [1.05, 1.5, 1.05], at: [0, 0.95, 0], color: '#54402f', top: 0.84 },
    { shape: 'cylinder', size: [0.86, 0.04, 0.86], at: [0, 1.72, 0], color: '#b08d5e' },
    { shape: 'cone', size: [0.34, 0.8, 0.34], at: [0.46, 0.3, 0.1], turn: [180, 0, 34], color: '#43321f', twin: true },
    { shape: 'cylinder', size: [0.2, 0.9, 0.2], at: [0.72, 1.15, 0.1], turn: [20, 0, -60], color: '#54402f', twin: true },
    { shape: 'rock', size: [0.4, 0.3, 0.4], at: [0.72, 1.75, -0.1], color: '#3d5a34' },
    eyes(0.19, 1.2, 0.5, 0.15),
    { shape: 'box', size: [0.5, 0.14, 0.1], at: [0, 0.78, 0.5], color: '#17110c' }
  ],
  luzmala: [
    { shape: 'ball', size: [1.5, 1.5, 1.5], at: [0, 1.7, 0], color: '#b8ffd8', glow: true },
    { shape: 'ring', size: [2.5, 2.5, 0.12], at: [0, 1.7, 0], turn: [70, 0, 15], color: '#5fe0a8', glow: true },
    { shape: 'ring', size: [2.1, 2.1, 0.1], at: [0, 1.7, 0], turn: [20, 40, 0], color: '#8affc8', glow: true },
    { shape: 'ball', size: [0.3, 0.44, 0.2], at: [0.3, 1.8, 0.68], color: '#0c2a20', twin: true },
    { shape: 'cone', size: [0.9, 1.3, 0.9], at: [0, 0.6, 0], turn: [180, 0, 0], color: '#3fae80', glow: true }
  ],
  bichito: [{ shape: 'ball', size: [0.15, 0.15, 0.15], at: [0, 0.35, 0], color: '#d9ff7a', glow: true }],
  lena: [
    { shape: 'cylinder', size: [0.17, 0.8, 0.17], at: [0.1, 0.1, 0], turn: [90, 20, 0], color: '#8a5f3c' },
    { shape: 'cylinder', size: [0.17, 0.8, 0.17], at: [-0.1, 0.1, 0], turn: [90, -15, 0], color: '#7a5233' },
    { shape: 'cylinder', size: [0.17, 0.8, 0.17], at: [0, 0.25, 0], turn: [90, 4, 0], color: '#97693f' },
    { shape: 'cylinder', size: [0.12, 0.02, 0.12], at: [0, 0.25, 0.41], turn: [90, 4, 0], color: '#ffd9a0', glow: true }
  ],
  malvavisco: [
    { shape: 'cylinder', size: [0.05, 0.9, 0.05], at: [0, 0.45, 0], turn: [0, 0, 16], color: '#8a5f3c' },
    { shape: 'soft', size: [0.3, 0.3, 0.3], at: [-0.13, 0.88, 0], color: '#fff4ec', glow: true }
  ],
  pino: [
    { shape: 'cylinder', size: [0.36, 1.4, 0.36], at: [0, 0.7, 0], color: BARK },
    { shape: 'cone', size: [2.1, 1.7, 2.1], at: [0, 1.9, 0], color: '#2c4a3a' },
    { shape: 'cone', size: [1.6, 1.5, 1.6], at: [0, 2.9, 0], color: '#345743' },
    { shape: 'cone', size: [1.05, 1.3, 1.05], at: [0, 3.8, 0], color: '#3c634c' }
  ],
  carpa: [
    { shape: 'roof', size: [2.8, 1.7, 2.3], at: [0, 0.85, 0], turn: [0, 90, 0], color: '#c9702e' },
    { shape: 'cone', size: [0.9, 1.25, 0.1], at: [0, 0.6, 1.41], color: '#241a14' },
    { shape: 'box', size: [2.5, 0.06, 2.9], at: [0, 0.03, 0], color: '#5c4a38' },
    { shape: 'box', size: [0.08, 0.06, 3], at: [0, 1.71, 0], color: '#e8dcc0' }
  ],
  banco: [
    { shape: 'cylinder', size: [0.5, 1.9, 0.5], at: [0, 0.25, 0], turn: [0, 0, 90], color: '#5f4936' },
    { shape: 'cylinder', size: [0.42, 1.92, 0.42], at: [0, 0.25, 0], turn: [0, 0, 90], color: '#b08d5e' }
  ],
  piedra: [{ shape: 'rock', size: [1.15, 0.85, 1.05], at: [0, 0.32, 0], color: '#62666e' }],
  helecho: [
    { shape: 'cone', size: [0.14, 0.6, 0.06], at: [0.16, 0.24, 0], turn: [0, 0, -42], color: '#3f6644', twin: true },
    { shape: 'cone', size: [0.14, 0.6, 0.06], at: [0, 0.24, 0.16], turn: [42, 0, 0], color: '#4a754e' }
  ],
  hongo: [
    { shape: 'cylinder', size: [0.08, 0.16, 0.08], at: [0, 0.08, 0], color: '#e8dcc8' },
    { shape: 'half', size: [0.24, 0.13, 0.24], at: [0, 0.2, 0], color: '#6fd8e0', glow: true }
  ]
};

// ---------- La regla del fogón ----------
// Una regla propia tiene la misma forma que las del motor (frame/rules). Corre en el navegador al jugar solo y en el servidor al jugar con otros.
const FIRE = { burn: 2.2, log: 55, near: 2.4, scorch: 5, reach: 5.5 };
const fire = {
  id: 'fogon',
  step(world) {
    const pit = [...world.pieces.values()].find(({ type, isDead }) => type === 'fogon' && !isDead);
    if (!pit) return;
    // Se va apagando. Nunca del todo por sí solo: lo terminan de apagar las sombras
    pit.hp = Math.max(pit.maxHp * 0.12, pit.hp - FIRE.burn * world.dt);
    // Quien llega con leña la echa
    world.players.forEach((player) => {
      const unit = world.get(player.unit);
      const logs = player.resources.lena ?? 0;
      if (!unit || !logs || Math.hypot(unit.x - pit.x, unit.z - pit.z) > FIRE.near) return;
      player.resources.lena = 0;
      player.points += logs;
      pit.hp = Math.min(pit.maxHp, pit.hp + logs * FIRE.log);
      world.emit('boom', pit.x, pit.z, 1.2);
    });
    // La luz del fuego lastima a las sombras que se arriman
    if (!world.every(0.5)) return;
    const reach = FIRE.reach * (0.3 + 0.7 * (pit.hp / pit.maxHp));
    world.grid.near(pit.x, pit.z, reach, (piece) => {
      if (piece.team !== 9 || piece.isDead || piece.def.pickup || Math.hypot(piece.x - pit.x, piece.z - pit.z) > reach) return;
      world.hurt(piece, FIRE.scorch, pit);
    });
  }
};

export default {
  id: 'campamento',
  name: 'Noche de campamento',
  about: 'Hay algo en el monte y no le gusta la luz. Cuida el fogón, apunta bien la linterna y aguanta hasta que amanezca.',
  how: [
    'La linterna frena y lastima a las sombras. Mantén apretado para cerrar el haz.',
    'El fogón se apaga solo: junta leña en el monte y acércate para echarla. Si se apaga, pierden todos.',
    'Las luces verdes que dejan las sombras te hacen crecer: cada tanto eliges una mejora.'
  ],
  controls: 'pilot',
  rate: 30,
  systems: ['pilot', 'orders', 'combat', 'waves', 'pickups', 'growth', 'rivals', 'goal'],
  rules: [fire],
  look: { accent: '#ff9a3c', ink: '#0d1220', paper: '#e9e4d6', sky: '#1a2440', sun: '#8fa8e8', shade: '#161a30', hour: 0.75, light: 0.3, team: ['#3f8fc4', '#c94f3a', '#5aa04a', '#d09a2a', '#8a62b8', '#2d9a94'] },
  camera: { angle: 56, distance: 22, switch: true, inside: { height: 1.05, back: 0, fov: 72, pitch: 0.03, drive: 'walk', lean: 0, help: 0.06, cabin: 'mano' } },
  map: {
    size: [56, 56],
    seed: 12,
    ground: { style: 'grass', color: '#4f6247', accent: '#3d5040', border: { height: 0 } },
    place: [['fogon', 0, 0, 0], ['carpa', -6, -5], ['carpa', 6, -5.5], ['banco', -3, 2.5], ['banco', 3, 2.5]],
    scatter: { pino: { count: 100, clear: 10 }, piedra: { count: 16, clear: 9 } },
    items: [['lena', -14, -13, 24], ['lena', 15, -12, 24], ['lena', -16, 12, 24], ['lena', 14, 15, 24], ['lena', 0, -20, 20], ['lena', 1, 21, 20], ['lena', -22, 0, 20], ['lena', 22, 1, 20]],
    decor: { helecho: 260, hongo: 70 }
  },
  models,
  resources: { lena: { name: 'Leña', color: '#c98a4a' } },
  units: {
    acampante: { name: 'Acampante', model: 'acampante', hp: 100, speed: 4.7, accel: 12, size: 0.38, weapon: 'linterna', sight: 14, light: { beam: true, color: '#fff0cc', reach: 15, height: 1, wide: 0.42 } },
    fogon: { name: 'Fogón', model: 'fogon', size: [2, 2], hp: 420, vital: true, light: { color: '#ff9440', reach: 13, height: 1.5, power: 1.5, flicker: 0.16, fades: true } },

    sombra: { name: 'Sombra', model: 'sombra', hp: 30, speed: 2.1, size: 0.42, weapon: 'zarpazo', sight: 4, drops: [['bichito', 1], ['malvavisco', 0.03]] },
    ojitos: { name: 'Ojitos', model: 'ojitos', hp: 13, speed: 3.7, size: 0.28, weapon: 'mordisco', sight: 4, drops: [['bichito', 0.8]] },
    flaco: { name: 'El flaco', model: 'flaco', hp: 48, speed: 1.8, size: 0.34, weapon: 'susurro', sight: 9, drops: [['bichito', 1], ['bichito', 1], ['malvavisco', 0.08]], points: 2 },
    tronco: { name: 'Tronco', model: 'tronco', hp: 170, speed: 1.2, size: 0.7, weapon: 'garrote', sight: 3, drops: [['lena', 1], ['bichito', 1], ['bichito', 1]], points: 4 },
    luzmala: { name: 'la Luz Mala', model: 'luzmala', hp: 900, speed: 1.6, size: 1.1, move: 'hop', weapon: 'chispazo', sight: 11, light: { color: '#6affc0', reach: 9, height: 2, power: 1.2, flicker: 0.2 }, drops: [...Array(14)].map(() => ['bichito', 1]).concat([['malvavisco', 1]]), points: 25 },

    bichito: { name: 'Luciérnaga', model: 'bichito', hp: 0, size: 0.15, move: 'float', pickup: { xp: 1 } },
    lena: { name: 'Leña', model: 'lena', hp: 0, size: 0.3, move: 'float', pickup: { lena: 1 } },
    malvavisco: { name: 'Malvavisco', model: 'malvavisco', hp: 0, size: 0.2, move: 'float', pickup: { heal: 40 } },
    pino: { name: 'Pino', model: 'pino', hp: 0, solid: true },
    piedra: { name: 'Piedra', model: 'piedra', hp: 0, solid: true },
    carpa: { name: 'Carpa', model: 'carpa', size: [3, 3], hp: 0 },
    banco: { name: 'Tronco para sentarse', model: 'banco', size: [2, 1], hp: 0 },
    helecho: { name: 'Helecho', model: 'helecho', hp: 0 },
    hongo: { name: 'Hongo', model: 'hongo', hp: 0 }
  },
  weapons: {
    linterna: { name: 'Linterna', damage: 9, range: 9.5, every: 0.2, cone: 0.3, slow: 0.5, isQuiet: true, color: '#fff6d8', sound: 'click' },
    honda: { name: 'Honda', damage: 22, range: 10, every: 1.2, speed: 17, size: 0.12, color: '#c9ccd0', auto: true, sound: 'pop' },
    petardo: { name: 'Petardos', damage: 34, range: 8, every: 2.6, speed: 8, homing: true, area: 2.3, size: 0.16, color: '#ff5a3c', auto: true, sound: 'swish' },
    silbato: { name: 'Silbato', damage: 6, range: 3.6, every: 1.8, area: 3.6, push: 2, auto: true, color: '#cfe8ff', sound: 'bell' },
    zarpazo: { damage: 9, range: 0.3, every: 1, sound: 'hit' },
    mordisco: { damage: 5, range: 0.25, every: 0.7, sound: 'hit' },
    susurro: { damage: 9, range: 6.5, every: 2.4, speed: 5.5, size: 0.2, color: '#9a7ae0', sound: 'swish' },
    garrote: { damage: 26, range: 0.5, every: 1.7, push: 2.5, sound: 'thump' },
    chispazo: { damage: 20, range: 9, every: 2.2, speed: 7, count: 5, spread: 0.3, size: 0.24, color: '#8affc8', sound: 'bell' }
  },
  upgrades: {
    pilas: { name: 'Pilas nuevas', about: '+30% de daño', stat: 'damage', times: 1.3, max: 6 },
    lente: { name: 'Lente', about: '+20% de alcance', stat: 'range', times: 1.2, max: 3 },
    abrigo: { name: 'Campera', about: '+30% de aguante', stat: 'hp', times: 1.3, max: 5 },
    zapatillas: { name: 'Zapatillas', about: '+12% de velocidad', stat: 'speed', times: 1.12, max: 4 },
    apuro: { name: 'Mano rápida', about: '+20% de cadencia en todo', stat: 'rate', times: 1.2, max: 5 },
    frasco: { name: 'Frasco', about: 'Junta desde el doble de lejos', stat: 'reach', times: 2, max: 2 },
    guiso: { name: 'Guiso caliente', about: 'Recupera la mitad', heal: 0.5, max: 99, weight: 0.5 },
    honda: { name: 'Honda', about: 'Tira sola al más cercano', weapon: 'honda', max: 1, weight: 1.6 },
    petardo: { name: 'Petardos', about: 'Explotan en el montón', weapon: 'petardo', max: 1, weight: 1.6 },
    silbato: { name: 'Silbato', about: 'Aparta a las que se arriman', weapon: 'silbato', max: 1, weight: 1.6 }
  },
  growth: { first: 6, grow: 1.3 },
  players: { max: 4, unit: 'acampante', lives: 3, respawn: 5, reach: 2, resources: { lena: 0 } },
  waves: { first: 8, rest: 9, size: 8, grow: 1.28, tough: 1.12, most: 90, units: { sombra: 3, ojitos: [2, 3], flaco: [3, 1.2], tronco: [4, 0.6] }, boss: { every: 4, unit: 'luzmala' } },
  goal: { type: 'survive', waves: 8 },
  music: { mood: 'oscuro', tempo: 80, root: 43, color: 'aire' }
};
