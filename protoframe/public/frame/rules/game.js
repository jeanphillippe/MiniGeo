/*
 * Lee la ficha de un juego (games/<nombre>/game.js), completa lo que falta y avisa lo que está mal.
 * Todo lo que una ficha puede decir está aquí, con su valor de fábrica. La explicación larga, en docs/CREAR-UN-JUEGO.md.
 */
export const NOBODY = -1; // equipo de árboles, piedras y adornos
export const WILD = 9; // equipo de las oleadas

const DEFAULTS = {
  id: '',
  name: 'Sin nombre',
  about: '',
  how: [], // cómo se juega: una frase por renglón
  rate: 20, // pasos de la simulación por segundo
  controls: 'pilot', // pilot: se maneja una pieza · command: se dan órdenes a muchas
  systems: [], // qué reglas usa. Ver systems.js
  rules: [], // reglas propias del juego, con la misma forma que un sistema
  features: { online: true, chat: true, sound: true, install: true },
  look: {
    accent: '#f2b632',
    ink: '#10211e',
    paper: '#eef1ec',
    sky: '#bcd7dc',
    sun: '#fff1d6',
    shade: '#5b7a8c', // color de las sombras
    light: 1, // más de 1 aclara, menos oscurece
    hour: 0.62, // altura del sol, de 0 a 1
    team: ['#2f7fd1', '#d8452e', '#e0a417', '#5a9a3c', '#8a5bc0', '#1d9a94', '#c9578f', '#7a6a52']
  },
  camera: {
    view: 'outside', // outside: desde arriba y atrás · inside: desde los ojos de la pieza
    switch: false, // se puede pasar de una a la otra mientras se juega (controls: pilot)
    angle: 52, distance: 26, nearest: 12, farthest: 46, fov: 38, shake: 1,
    // drive: 'vehicle', los costados giran · 'walk', los costados caminan de lado. cabin: modelo que se ve alrededor, null para ver el frente de la pieza
    inside: { height: 1.2, back: 0, fov: 72, pitch: 0.06, drive: 'vehicle', turn: 2.2, lean: 0.1, help: 0.12, cabin: null }
  },
  map: { size: [60, 60], seed: 7, ground: {}, water: [], scatter: {}, place: [], items: [], starts: [], decor: {} },
  models: {},
  units: {},
  weapons: {},
  upgrades: {},
  resources: {}, // { madera: { name, color } }
  players: {
    max: 1,
    sides: 'coop', // coop: todos juntos · teams: dos equipos · all: cada uno por su lado
    bots: 0, // rivales o compañeros automáticos al jugar solo
    fill: false, // en línea, completar los lugares vacíos con automáticos
    start: 'lobby', // lobby: sala de espera · open: se entra y sale en cualquier momento
    wait: 60, // segundos de espera en la sala antes de empezar sin estar llena
    unit: null, // la pieza que maneja cada uno (controls: pilot)
    lives: 0, // 0: sin límite
    respawn: 4,
    safe: 1.5, // segundos de protección al aparecer
    reach: 2, // desde qué distancia se levantan los objetos
    camp: {}, // con qué empieza cada uno (controls: command): { casa: 1, aldeano: 4 }
    around: {}, // qué hay cerca de cada inicio: { arbusto: [6, 7] } = 6, a 7 de distancia
    resources: {},
    room: 0, // tope de piezas. 0: sin tope
    fog: false // solo se ve lo que está cerca de lo propio
  },
  waves: { first: 4, rest: 6, size: 5, grow: 1.22, most: 90, tough: 1.06, units: {}, boss: null, from: 'edge' },
  growth: { first: 6, grow: 1.28, choices: 3 },
  bot: { workers: 12, army: {}, plan: [], attack: 6, grow: 3, peace: 5 }, // peace: minutos sin que ataquen
  crash: { from: 4, harm: 5, nose: 0.3, bounce: 1.1 }, // from: velocidad desde la que duele · harm: daño por cada punto de más · nose: qué parte recibe quien pega de frente
  goal: { type: 'none' }, // none · last (último equipo con algo vital) · survive · score · time
  sounds: {},
  music: {}
};
const UNIT = {
  name: '',
  about: '',
  model: null,
  size: 0.5, // radio. En los edificios, [ancho, fondo] en casillas
  hp: 50,
  armor: 0,
  speed: 0, // casillas por segundo. 0: no se mueve
  accel: 12,
  turnSpeed: 10,
  sight: 9,
  move: 'hop', // hop · roll · float · none
  car: null, // { turn, grip }: se maneja como un auto
  dash: null, // { times, secs, every }: turbo con el botón de disparar
  light: null, // { color, reach, height }: ilumina alrededor. Con beam: true, hacia adelante, como una linterna
  weapon: null,
  tags: [],
  cost: {},
  time: 8,
  space: 0, // cuánto ocupa del tope de piezas
  houses: 0, // cuánto lo agranda
  trains: [],
  stores: [],
  gathers: {}, // { madera: 1.2 } por segundo
  carries: 10,
  builds: 0,
  makes: [], // qué edificios sabe levantar
  gives: null, // recurso que se le saca
  amount: 0, // cuánto tiene. 0 con gives: no se acaba
  workers: 0, // cuántos pueden sacarle a la vez. 0: sin límite
  pickup: null, // { xp, heal, points, recurso }
  drops: [], // [[pieza, probabilidad], ...]
  xp: 1,
  points: 1,
  vital: false, // perderlos todos es perder (goal: last)
  solid: false,
  isBuilding: false
};
const WEAPON = {
  name: '',
  damage: 10,
  range: 1.2,
  every: 1, // segundos entre golpes
  speed: 0, // del proyectil. 0: pega al instante
  homing: false,
  area: 0, // radio de la explosión
  count: 1,
  spread: 0.16,
  pierce: 0,
  push: 0,
  size: 0.18,
  life: 0, // segundos que vuela. 0: lo que tarda en llegar a range
  color: '#fff3c4',
  sound: 'shot',
  bonus: {}, // { caballo: 2 }: pega el doble a las piezas con esa marca
  cone: 0.9, // cuerpo a cuerpo de un piloto: a cuánto de los costados llega, en radianes
  isQuiet: false, // no avisa cada golpe: para un haz continuo
  auto: false // en mano de un piloto: dispara sola al más cercano
};
const UPGRADE = { name: '', about: '', stat: null, times: 1, plus: 0, only: null, weapon: null, heal: 0, max: 5, weight: 1, cost: null, time: 20 };

const isPlain = (value) => value !== null && typeof value === 'object' && !Array.isArray(value);
function fill(base, given = {}) {
  const result = { ...base };
  for (const [key, value] of Object.entries(given ?? {})) {
    if (value !== undefined) result[key] = isPlain(base[key]) && isPlain(value) ? fill(base[key], value) : value;
  }
  return result;
}
const each = (list, change) => Object.fromEntries(Object.entries(list ?? {}).map(([key, value]) => [key, change(value, key)]));

export function readGame(given) {
  const game = fill(DEFAULTS, given);
  game.units = each(given.units, (unit, key) => {
    const full = fill(UNIT, { name: key, ...unit });
    full.isBuilding = Array.isArray(full.size);
    full.foot = full.isBuilding ? full.size : full.solid ? [1, 1] : null;
    full.radius = full.isBuilding ? Math.max(...full.size) / 2 : full.size;
    return full;
  });
  game.weapons = each(given.weapons, (weapon, key) => fill(WEAPON, { name: key, ...weapon }));
  game.upgrades = each(given.upgrades, (upgrade, key) => fill(UPGRADE, { name: key, ...upgrade }));
  game.types = Object.keys(game.units);
  game.arms = Object.keys(game.weapons);
  game.problems = findProblems(game);
  return game;
}

// Errores que dejarían el juego roto o a medias. Cada uno dice dónde y qué hacer
function findProblems(game) {
  const problems = [];
  const say = (text) => problems.push(text);
  const needUnit = (key, where) => game.units[key] || say(`${where} nombra la pieza "${key}", que no está en units`);
  if (!/^[a-z0-9-]{2,30}$/.test(game.id)) say('id tiene que ser corto, en minúsculas, sin espacios ni acentos (por ejemplo: mi-juego)');
  const [w, d] = game.map.size;
  if (![w, d].every((side) => Number.isInteger(side) && side >= 16 && side <= 200 && side % 2 === 0)) say('map.size: los dos lados tienen que ser números pares entre 16 y 200');
  if (!(game.rate >= 10 && game.rate <= 60)) say('rate tiene que estar entre 10 y 60');
  for (const [key, unit] of Object.entries(game.units)) {
    if (!unit.model) say(`La pieza "${key}" no tiene model`);
    else if (typeof unit.model === 'string' && !game.models[unit.model]) say(`La pieza "${key}" usa el modelo "${unit.model}", que no está en models`);
    if (unit.weapon && !game.weapons[unit.weapon]) say(`La pieza "${key}" usa el arma "${unit.weapon}", que no está en weapons`);
    [...unit.trains, ...unit.makes].forEach((name) => game.units[name] || game.upgrades[name] || say(`La pieza "${key}" hace "${name}", que no está en units ni en upgrades`));
    unit.drops.forEach(([name]) => needUnit(name, `drops de "${key}"`));
    Object.keys(unit.cost).forEach((name) => game.resources[name] || say(`La pieza "${key}" cuesta "${name}", que no está en resources`));
  }
  if (game.controls === 'pilot') {
    if (!game.players.unit) say('Con controls: "pilot" falta players.unit, la pieza que maneja cada uno');
    else needUnit(game.players.unit, 'players.unit');
  }
  Object.keys(game.players.camp).forEach((key) => needUnit(key, 'players.camp'));
  Object.keys(game.players.around).forEach((key) => needUnit(key, 'players.around'));
  Object.keys(game.map.scatter).forEach((key) => needUnit(key, 'map.scatter'));
  Object.keys(game.waves.units).forEach((key) => needUnit(key, 'waves.units'));
  game.map.place.forEach(([key]) => needUnit(key, 'map.place'));
  game.map.items.forEach(([key]) => needUnit(key, 'map.items'));
  const { cabin } = game.camera.inside;
  if (cabin && !game.models[cabin]) say(`camera.inside.cabin usa el modelo "${cabin}", que no está en models`);
  if (game.systems.includes('waves') && !Object.keys(game.waves.units).length) say('Las oleadas no tienen piezas: completa waves.units');
  for (const [key, { weapon }] of Object.entries(game.upgrades)) if (weapon && !game.weapons[weapon]) say(`La mejora "${key}" da el arma "${weapon}", que no está en weapons`);
  return problems;
}
