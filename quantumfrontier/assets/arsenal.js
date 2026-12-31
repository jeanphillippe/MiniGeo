/*
 * Quantum Frontier: el arsenal
 * Los números de las armas y de las naves, dónde se consigue cada una y sus íconos. No dibuja ni mueve nada.
 * Lo usan el juego y la wiki (quantumfrontier-wiki.html): si se cambia un número aquí, cambia en los dos lados.
 * Índice: SHIPS (naves del jugador) · WEAPONS (armas) · dónde se venden · WEAPON_ICONS
 * Se carga después de world.js y antes de quantumfrontier.js.
 */

// ---------- Naves ----------
// Naves del jugador. weapon: arma con la que empieza, además del Blaster
const SHIPS = {
  player: { name: 'Pionera', health: 1000, shield: 300, energy: 100, speed: 1, weapon: 8 },
  fighter: { name: 'Caza', health: 900, shield: 250, energy: 110, speed: 1.1, weapon: 2 },
  interceptor: { name: 'Interceptor', health: 700, shield: 350, energy: 100, speed: 1.25, weapon: 7 },
  heavy: { name: 'Pesado', health: 1600, shield: 400, energy: 90, speed: 0.75, weapon: 3 },
  scout: { name: 'Explorador', health: 600, shield: 250, energy: 130, speed: 1.4, weapon: 6 },
  purplediamond: { name: 'Diamante', health: 900, shield: 500, energy: 110, speed: 0.95, weapon: 5 },
  doradito: { name: 'Doradito', health: 800, shield: 300, energy: 140, speed: 1.1, weapon: 4 }
};

// ---------- Armas ----------
// kind: cómo dispara (ver SpaceShooter.fireWeapon). type: tipo de daño, definido en world.js
// cooldown: pasos entre disparos. energy: gasto por disparo (el rayo tractor, por paso)
// aoe: radio de explosión. dot: daño continuo que deja cada impacto. price: valor en la estación o la tienda
// ramp: cuánto sube el daño con cada golpe seguido a la misma nave, hasta RAMP_MAX veces. magnet: desde dónde van solas las minas
// last: pasos que dura una nube. drain: parte del casco que devuelve por segundo la primera nave envenenada (ver DRAIN)
// most y bullet: cuántos drones a la vez y el daño de cada bala suya. steal: parte del escudo que recarga por segundo el rayo tractor. ambush: daño de más al salir de invisible
const WEAPONS = {
  1: {
    name: 'Blaster',
    kind: 'shots',
    type: 'kinetic',
    damage: 12,
    cooldown: 9,
    energy: 1.6,
    detail: 'Disparo simple, casi no gasta energía'
  },
  2: {
    name: 'Dispersor',
    kind: 'shots',
    type: 'kinetic',
    damage: 15,
    count: 3,
    spread: 0.36,
    cooldown: 16,
    energy: 5,
    detail: 'Tres disparos en abanico'
  },
  3: {
    name: 'Escopeta',
    kind: 'shots',
    type: 'kinetic',
    damage: 17,
    count: 7,
    spread: 0.52,
    cooldown: 26,
    energy: 10,
    detail: 'Siete disparos, mejor de cerca'
  },
  4: {
    name: 'Minas',
    kind: 'mine',
    type: 'energy',
    damage: 70,
    aoe: 13,
    cooldown: 40,
    energy: 12,
    magnet: 30,
    detail: 'Van solas hacia el enemigo que se acerca y explotan'
  },
  5: {
    name: 'Láser',
    kind: 'beam',
    type: 'energy',
    damage: 26,
    cooldown: 10,
    energy: 3,
    ramp: 0.1,
    detail: 'Rayo continuo: cuanto más lo mantienes sobre una nave, más daño le hace'
  },
  6: { name: 'Pulso EMP', kind: 'emp', cooldown: 360, energy: 40, detail: 'Paraliza y corta los ataques de los jefes' },
  7: {
    name: 'Misil guiado',
    kind: 'shots',
    type: 'kinetic',
    damage: 46,
    speed: 1.8,
    life: 120,
    size: 0.45,
    homing: { turn: 0.12, delay: 16 },
    cooldown: 32,
    energy: 10,
    aoe: 5,
    detail: 'Persigue al enemigo más cercano y explota'
  },
  8: {
    name: 'Rayo tractor',
    kind: 'tractor',
    type: 'energy',
    damage: 4,
    cooldown: 0,
    energy: 0.3,
    steal: 0.05,
    detail: 'Atrae y daña lo que tienes enfrente, y te recarga el escudo'
  },
  9: {
    name: 'Rociador ácido',
    kind: 'shots',
    type: 'corrosive',
    damage: 2,
    dot: 24,
    jitter: 0.3,
    speed: 1.5,
    life: 26,
    size: 0.4,
    grow: 3,
    reach: 1,
    cooldown: 4,
    energy: 1.1,
    price: 600,
    detail: 'Corto alcance; el ácido se acumula'
  },
  10: {
    name: 'Lanzallamas',
    kind: 'shots',
    type: 'energy',
    damage: 7,
    dot: 30,
    jitter: 0.35,
    speed: 1.4,
    life: 30,
    size: 0.5,
    grow: 4,
    reach: 1.5,
    pierce: true,
    cooldown: 3,
    energy: 1,
    price: 900,
    tint: 0xff7a1f,
    detail: 'Quema a todos los que toca'
  },
  11: {
    name: 'Cañón de riel',
    kind: 'rail',
    type: 'kinetic',
    damage: 300,
    range: 110,
    cooldown: 62,
    energy: 18,
    price: 1200,
    width: 1,
    detail: 'Un tiro instantáneo que atraviesa todo'
  },
  12: {
    name: 'Nova',
    kind: 'nova',
    type: 'energy',
    damage: 65,
    aoe: 27,
    cooldown: 85,
    energy: 18,
    price: 450,
    detail: 'Onda que golpea a todos alrededor'
  },
  13: {
    name: 'Rayo en cadena',
    kind: 'chain',
    type: 'energy',
    damage: 24,
    range: 45,
    jumps: 4,
    cooldown: 22,
    energy: 9,
    price: 700,
    detail: 'Salta entre cuatro enemigos'
  },
  14: {
    name: 'Plasma',
    kind: 'shots',
    type: 'energy',
    damage: 130,
    dot: 90,
    aoe: 15,
    speed: 1.6,
    life: 90,
    size: 0.9,
    cooldown: 40,
    energy: 14,
    price: 900,
    detail: 'Proyectil lento que explota y quema'
  },
  15: {
    name: 'Misiles racimo',
    kind: 'shots',
    type: 'kinetic',
    damage: 34,
    count: 5,
    spread: 1.4,
    aoe: 6,
    speed: 1.5,
    life: 110,
    size: 0.35,
    homing: { turn: 0.1, delay: 14 },
    cooldown: 68,
    energy: 18,
    price: 1200,
    detail: 'Cinco misiles guiados con explosión'
  },
  16: {
    name: 'Bomba adhesiva',
    kind: 'shots',
    type: 'kinetic',
    damage: 170,
    aoe: 14,
    sticky: 75,
    speed: 1.9,
    life: 80,
    size: 0.6,
    cooldown: 60,
    energy: 15,
    price: 700,
    detail: 'Se pega al enemigo y explota'
  },
  17: {
    name: 'Esporas',
    kind: 'shots',
    type: 'corrosive',
    damage: 6,
    dot: 45,
    count: 3,
    spread: 1,
    speed: 0.9,
    life: 170,
    size: 0.5,
    homing: { turn: 0.07, delay: 10 },
    cooldown: 46,
    energy: 15,
    price: 700,
    detail: 'Buscan al enemigo y lo envenenan'
  },
  18: {
    name: 'Ametralladora',
    kind: 'shots',
    type: 'kinetic',
    damage: 9,
    jitter: 0.08,
    speed: 2.4,
    life: 60,
    size: 0.18,
    cooldown: 4,
    energy: 0.9,
    price: 300,
    detail: 'Cadencia muy alta, poco daño por bala'
  },
  19: {
    name: 'Nube tóxica',
    kind: 'cloud',
    type: 'corrosive',
    damage: 10,
    dot: 38,
    aoe: 16,
    cooldown: 150,
    energy: 30,
    price: 800,
    speed: 1.7,
    life: 26,
    size: 1,
    last: 360,
    drain: 0.025,
    detail: 'Se dispara hacia adelante y se abre en una nube. Lo que envenena te devuelve casco'
  },
  20: {
    name: 'Búmeran',
    kind: 'shots',
    type: 'kinetic',
    damage: 34,
    pierce: true,
    boomerang: true,
    speed: 1.7,
    life: 72,
    size: 0.7,
    cooldown: 38,
    energy: 6,
    price: 300,
    detail: 'Atraviesa, vuelve y golpea dos veces'
  },
  21: {
    name: 'Dron de combate',
    kind: 'drone',
    type: 'kinetic',
    cooldown: 420,
    energy: 45,
    price: 1100,
    life: 2400,
    most: 4,
    bullet: 32,
    detail: 'Un dron pelea a tu lado 40 segundos. Hasta cuatro a la vez'
  },
  22: {
    name: 'Carga nuclear',
    kind: 'shots',
    type: 'energy',
    damage: 1100,
    dot: 300,
    aoe: 32,
    speed: 1.3,
    life: 75,
    size: 1.3,
    cooldown: 400,
    energy: 55,
    price: 2500,
    detail: 'Explosión enorme; tarda en recargar'
  },
  23: {
    name: 'Teletransporte',
    kind: 'blink',
    range: 45,
    cooldown: 150,
    energy: 22,
    price: 350,
    shield: 0.2,
    detail: 'Salta hacia adelante al instante y recupera un 20% del escudo'
  },
  24: {
    name: 'Nanobots',
    kind: 'repair',
    cooldown: 420,
    energy: 45,
    price: 600,
    heal: 0.3,
    detail: 'Repara el 30% del casco, y a tus aliados'
  },
  25: {
    name: 'Camuflaje',
    kind: 'cloak',
    cooldown: 900,
    energy: 45,
    price: 700,
    ambush: 1,
    detail: 'Invisible 6 segundos o hasta disparar. Lo primero que dispares pega el doble'
  },
  // Lyra
  26: {
    name: 'Astillas',
    kind: 'shots',
    type: 'kinetic',
    damage: 20,
    count: 4,
    spread: 0.24,
    pierce: true,
    speed: 2.4,
    life: 60,
    size: 0.3,
    cooldown: 17,
    energy: 6,
    detail: 'Cuatro agujas de cristal que atraviesan naves'
  },
  27: {
    name: 'Prisma',
    kind: 'shots',
    type: 'energy',
    damage: 24,
    dot: 14,
    count: 3,
    spread: 1.1,
    speed: 1.7,
    life: 110,
    size: 0.4,
    homing: { turn: 0.13, delay: 12 },
    cooldown: 34,
    energy: 13,
    tint: 0xff9ae0,
    detail: 'Tres rayos que doblan hacia el blanco y queman'
  },
  28: {
    name: 'Diapasón',
    kind: 'nova',
    type: 'kinetic',
    damage: 140,
    aoe: 32,
    cooldown: 105,
    energy: 22,
    detail: 'Onda de choque amplia alrededor de la nave'
  },
  // Vesper
  29: {
    name: 'Lluvia ácida',
    kind: 'cloud',
    type: 'corrosive',
    damage: 12,
    dot: 36,
    aoe: 25,
    cooldown: 165,
    energy: 28,
    speed: 1.6,
    life: 28,
    size: 1.4,
    last: 360,
    detail: 'Se dispara hacia adelante y se abre en una nube enorme que disuelve lo que toca'
  },
  30: {
    name: 'Lanza de vacío',
    kind: 'rail',
    type: 'corrosive',
    damage: 170,
    dot: 190,
    range: 130,
    cooldown: 58,
    energy: 24,
    detail: 'Atraviesa todo y deja ácido en cada nave'
  },
  31: {
    name: 'Enjambre',
    kind: 'shots',
    type: 'corrosive',
    damage: 12,
    dot: 26,
    count: 8,
    spread: 2.4,
    speed: 1.3,
    life: 150,
    size: 0.35,
    homing: { turn: 0.1, delay: 10 },
    cooldown: 62,
    energy: 22,
    detail: 'Ocho larvas que buscan al enemigo'
  },
  // Vharok
  32: {
    name: 'Centella',
    kind: 'chain',
    type: 'energy',
    damage: 95,
    range: 55,
    jumps: 9,
    cooldown: 24,
    energy: 13,
    detail: 'Un rayo que salta entre nueve enemigos'
  },
  33: {
    name: 'Mortero biliar',
    kind: 'shots',
    type: 'corrosive',
    damage: 100,
    dot: 90,
    count: 3,
    spread: 0.5,
    aoe: 13,
    speed: 1.7,
    life: 75,
    size: 0.7,
    cooldown: 56,
    energy: 22,
    detail: 'Tres bombas de ácido en abanico'
  },
  34: {
    name: 'Repetidor iónico',
    kind: 'shots',
    type: 'energy',
    damage: 26,
    dot: 9,
    jitter: 0.06,
    speed: 2.6,
    life: 62,
    size: 0.22,
    cooldown: 4,
    energy: 1.2,
    detail: 'Ráfaga continua de energía'
  },
  35: {
    name: 'Sierra biliar',
    kind: 'shots',
    type: 'corrosive',
    damage: 85,
    dot: 80,
    pierce: true,
    boomerang: true,
    speed: 1.8,
    life: 84,
    size: 0.9,
    reach: 2,
    cooldown: 36,
    energy: 12,
    detail: 'Va, vuelve y corta dos veces con ácido'
  },
  36: {
    name: 'Juicio Ion',
    kind: 'rail',
    type: 'energy',
    damage: 640,
    dot: 260,
    range: 160,
    width: 4,
    cooldown: 95,
    energy: 36,
    detail: 'Un haz ancho que cruza toda la pantalla'
  },
  37: {
    name: 'Corazón de Sarn',
    kind: 'shots',
    type: 'corrosive',
    damage: 150,
    dot: 320,
    aoe: 22,
    speed: 1.5,
    life: 130,
    size: 1.1,
    homing: { turn: 0.09, delay: 12 },
    cooldown: 80,
    energy: 36,
    detail: 'Persigue, explota y disuelve todo alrededor'
  }
};
const LOADOUT_SIZE = 5;
const RAMP_MAX = 10;
const CLOUD_EVERY = 30; // pasos entre golpes de una nube
const DRAIN = { more: 0.01, max: 0.06, last: 180 }; // cada nave envenenada de más suma more, hasta max. last: pasos que sigue dando
// Las que salen derecho se corrigen solas hacia la nave que esté más o menos adelante. Las demás ya buscan solas o van alrededor
const AIMED_KINDS = ['shots', 'beam', 'rail', 'tractor', 'cloud'];
const AIM_HELP = 0.42; // hasta este ángulo, en radianes, en la vista de siempre: entre dos direcciones del teclado hay 0,79
const needsAim = ({ kind, homing }) => AIMED_KINDS.includes(kind) && !homing;
const weaponColor = (weapon) => QFWorld.DAMAGE_TYPES[weapon.type]?.color ?? 0xb9a7ff;
function weaponTags({ type, aoe, dot, homing }) {
  const tags = [QFWorld.DAMAGE_TYPES[type]?.name ?? 'Utilidad'];
  if (aoe) tags.push('Área');
  if (dot) tags.push('Daño continuo');
  if (homing) tags.push('Guiada');
  return tags.join(' · ');
}

// Armas que vende la estación de cada sistema. Las cápsulas sueltan estas mismas, según dónde se esté
const STATION_WEAPONS = {
  helios: [18, 20, 23, 12],
  nyx: [16, 24, 25],
  lyra: [20, 23],
  vesper: [24, 25],
  keth: [15, 18],
  vharok: [24, 25]
};
const SHOP_WEAPONS = [2, 3, 4, 5, 6, 7, 8];
const STORY_WEAPONS = { lyra: [21] }; // las que da la historia
// Las que se consiguen en un solo sistema, comprándolas o venciendo a sus jefes
const EXCLUSIVE_WEAPONS = (() => {
  const sources = Object.entries(QFWorld.SYSTEMS).map(([id, { planets }]) => [
    id,
    [...new Set([...planets.map(({ boss }) => boss.reward), ...STATION_WEAPONS[id], ...(STORY_WEAPONS[id] ?? [])])]
  ]);
  const times = (weapon) => sources.filter(([, list]) => list.includes(weapon)).length;
  return Object.fromEntries(
    sources.map(([id, list]) => [id, list.filter((w) => times(w) === 1 && !SHOP_WEAPONS.includes(w))])
  );
})();
const WEAPON_PRICE = 350; // el de las que no tienen price

// ---------- Íconos de armas ----------
// Trazos sobre una grilla de 24 por 24
const WEAPON_ICONS = {
  1: 'M12 3v11M9 18h6M10 21h4',
  2: 'M12 20V4M10 20 5 6M14 20l5-14',
  3: 'M12 20V3M10 20 7 5M14 20l3-15M9 20 3 9M15 20l6-11',
  4: 'M12 7a5 5 0 1 0 0 10a5 5 0 0 0 0-10M12 2v3M12 19v3M2 12h3M19 12h3M5 5l2 2M17 17l2 2M19 5l-2 2M7 17l-2 2',
  5: 'M12 2v20M8 6v12M16 6v12',
  6: 'M13 2 6 13h5l-1 9 8-12h-5z',
  7: 'M12 2c3 3 3 7 3 11v4H9v-4c0-4 0-8 3-11zM9 13l-3 4v3l3-2M15 13l3 4v3l-3-2M12 19v3',
  8: 'M10 21 4 4h16l-6 17zM6 10h12M8 15h8',
  9: 'M12 3c3 5 5 7 5 10a5 5 0 0 1-10 0c0-3 2-5 5-10zM9.5 13.5a2.5 2.5 0 0 0 2.5 2.5',
  10: 'M12 2c1 4 6 6 6 12a6 6 0 0 1-12 0c0-3 2-4 2-7 2 1 3 2 4 4 1-3 1-6 0-9z',
  11: 'M12 2v20M7 7l5-5 5 5M9 12h6M9 16h6',
  12: 'M12 8a4 4 0 1 0 0 8a4 4 0 0 0 0-8M12 2a10 10 0 1 0 0 20a10 10 0 0 0 0-20',
  13: 'M4 3l6 6-3 3 8 3-2 3 7 3M10 9l6-3M15 15l5-2',
  14: 'M12 6a6 6 0 1 0 0 12a6 6 0 0 0 0-12M12 9a3 3 0 0 0-3 3M12 2v2M12 20v2M2 12h2M20 12h2',
  15: 'M12 3v7M10 6l2-3 2 3M5 8v7M3 11l2-3 2 3M19 8v7M17 11l2-3 2 3M9 14v7M15 14v7',
  16: 'M11 9a6 6 0 1 0 0 12a6 6 0 0 0 0-12M15 10l3-3c0-2 1-3 3-4M8 15h6',
  17: 'M12 4a2.5 2.5 0 1 0 0 5a2.5 2.5 0 0 0 0-5M6 13a2.5 2.5 0 1 0 0 5a2.5 2.5 0 0 0 0-5M18 13a2.5 2.5 0 1 0 0 5a2.5 2.5 0 0 0 0-5M11 9l-4 4M13 9l4 4',
  18: 'M7 3v4M7 10v4M7 17v4M12 5v4M12 12v4M17 3v4M17 10v4M17 17v4',
  19: 'M7 18a4 4 0 0 1 0-8 5 5 0 0 1 10-1 4.5 4.5 0 0 1 0 9z',
  20: 'M4 4c9 0 16 7 16 16l-5-1c0-6-4-10-10-10z',
  21: 'M12 8l4 4-4 4-4-4zM4 4l5 5M20 4l-5 5M4 20l5-5M20 20l-5-5M2 6l4-4M18 2l4 4M2 18l4 4M18 22l4-4',
  22: 'M12 10a2 2 0 1 0 0 4a2 2 0 0 0 0-4M9 8 6.5 4a10 10 0 0 1 11 0L15 8M8 13H2a10 10 0 0 0 5.5 8l2.5-4.5M16 13h6a10 10 0 0 1-5.5 8L14 16.5',
  23: 'M3 12h5M12 12h9M17 8l4 4-4 4M8 5v14M12 5v14',
  24: 'M12 2l9 5v10l-9 5-9-5V7zM12 8v8M8 12h8',
  26: 'M12 3v18M7 6l2 12M17 6l-2 12M3 11l3 8M21 11l-3 8',
  27: 'M12 3 4 17h16zM12 3v14M2 10l6 2M16 12l6-3M17 14l5 1',
  28: 'M12 10v4M9 7v10M15 7v10M6 4v16M18 4v16M3 9v6M21 9v6',
  29: 'M7 12a4 4 0 0 1 0-8 5 5 0 0 1 10-1 4.5 4.5 0 0 1 0 9zM8 15l-1 4M12 15l-1 6M16 15l-1 4',
  30: 'M12 2v20M12 2l4 7h-8zM7 15c3 3 7 3 10 0M9 21h6',
  31: 'M12 11a2 2 0 1 0 0 4a2 2 0 0 0 0-4M5 5l3 3M19 5l-3 3M3 13h4M21 13h-4M6 20l3-3M18 20l-3-3M12 3v4',
  32: 'M12 2v7M12 15v7M8 9h8l-2 6h-4zM4 4l4 5M20 4l-4 5M4 20l5-5M20 20l-5-5',
  33: 'M12 21c-6-4-9-7-9-11a4.5 4.5 0 0 1 9-1 4.5 4.5 0 0 1 9 1c0 4-3 7-9 11zM9 12l3 2 3-2',
  34: 'M4 3l5 6-3 2 6 3-2 3 8 4M9 9l7-5M12 14l8-4M16 4l4 1',
  35: 'M8 4a3 3 0 1 0 0 6a3 3 0 0 0 0-6M16 7a3 3 0 1 0 0 6a3 3 0 0 0 0-6M10 14a3.500 3.500 0 1 0 0 7a3.500 3.500 0 0 0 0-7',
  36: 'M6 3v5M6 11v5M12 2v6M12 11v6M18 3v5M18 11v5M6 19v2M12 20v2M18 19v2',
  37: 'M12 4a8 8 0 1 0 8 8M12 9a3 3 0 1 0 3 3M12 4l3-2M20 12l2 3M12 20l-3 2M4 12l-2-3',
  25: 'M2 12c4-7 16-7 20 0-4 7-16 7-20 0zM12 9a3 3 0 1 0 0 6a3 3 0 0 0 0-6M4 4l16 16'
};
function weaponIcon(id) {
  const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  svg.setAttribute('viewBox', '0 0 24 24');
  svg.setAttribute('aria-hidden', 'true');
  const path = document.createElementNS('http://www.w3.org/2000/svg', 'path');
  path.setAttribute('d', WEAPON_ICONS[id]);
  svg.append(path);
  return svg;
}
