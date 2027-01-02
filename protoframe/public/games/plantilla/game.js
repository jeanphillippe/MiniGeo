/*
 * Plantilla: lo mínimo para que un juego ande. Copia esta carpeta, cambia id y name, y agrega tu juego en games/index.js.
 * Todo lo que se puede poner está explicado en docs/CREAR-UN-JUEGO.md. Lo que no se escribe toma su valor de fábrica (frame/rules/game.js).
 */
export default {
  id: 'plantilla',
  name: 'Plantilla',
  about: 'Un cubo, una pelota que lo persigue y poco más. Está para copiarla.',
  how: ['Muévete con W A S D o las flechas.', 'Apunta con el mouse y dispara con el botón.'],
  controls: 'pilot',
  systems: ['pilot', 'orders', 'combat', 'waves', 'goal'],

  map: { size: [40, 40], ground: { style: 'grid', color: '#dfe5dd', accent: '#b9c6bd' }, scatter: { caja: 12 } },

  models: {
    cubo: [
      { shape: 'soft', size: [0.9, 0.7, 0.9], at: [0, 0.4, 0], color: 'team' },
      { shape: 'box', size: [0.2, 0.2, 0.5], at: [0, 0.5, 0.6], color: '#33403c' }
    ],
    pelota: [{ shape: 'ball', size: [0.9, 0.9, 0.9], at: [0, 0.45, 0], color: '#d8452e' }],
    caja: [{ shape: 'box', size: [1, 1, 1], at: [0, 0.5, 0], color: '#c9a36a' }]
  },

  units: {
    jugador: { name: 'Cubo', model: 'cubo', hp: 100, speed: 6, size: 0.5, weapon: 'bolita' },
    pelota: { name: 'Pelota', model: 'pelota', hp: 30, speed: 3, size: 0.45, weapon: 'golpe' },
    caja: { name: 'Caja', model: 'caja', hp: 0, solid: true }
  },
  weapons: {
    bolita: { damage: 10, range: 12, every: 0.25, speed: 18 },
    golpe: { damage: 8, range: 0.3, every: 0.8, sound: 'hit' }
  },
  waves: { units: { pelota: 1 }, size: 4 },
  players: { max: 4, unit: 'jugador', lives: 3 },
  goal: { type: 'survive', waves: 5 }
};
