/*
 * Quantum Frontier: bonus de las naves, artefactos y cápsulas
 * Índice: MODS (modificadores) · QUIRKS (cualidades locas) · SHIP_PERKS (bonus de cada nave) · RARITY y Artifacts (cómo se sortean) ·
 * Cargo (bodega del jugador) · BestSet (Equipar lo mejor) · GearPanel (pestaña Equipo) · Book (Diario y páginas de la novela)
 * Los números de balance están en MODS, QUIRKS, SHIP_PERKS, ARTIFACT_SLOTS y Artifacts.create.
 * Se carga después de story.js y antes de quantumfrontier.js.
 */

// ---------- Modificadores ----------
// name: nombre del artefacto cuando es su primera línea. max: valor de referencia de una sola línea (ver lineValue).
// flat: suma puntos en vez de porcentaje, y crece con el nivel del artefacto igual que la nave. grade: puede salir superior o excepcional.
// grow: cuánto se dispara con el nivel del artefacto, de 1 a 110 (ver GROWTH). Sin grow, como el daño: lo que más se multiplica
const MODS = {
  damage: { family: 'omni', name: 'Amplificador Omni', text: 'de daño', max: 30, grade: true },
  resist: { family: 'omni', name: 'Amortiguador Omni', text: 'de resistencia a todo', max: 20, grow: 'low' },
  kinetic: { family: 'kinetic', name: 'Acelerador de Proyectiles', text: 'de daño cinético', max: 45, grade: true },
  kineticResist: { family: 'kinetic', name: 'Amortiguador de Impacto', text: 'de resistencia cinética', max: 34, grow: 'low' },
  energy: { family: 'energy', name: 'Potenciador de Energía', text: 'de daño de energía', max: 45, grade: true },
  energyResist: { family: 'energy', name: 'Supresor de Energía', text: 'de resistencia a la energía', max: 34, grow: 'low' },
  corrosive: { family: 'corrosive', name: 'Inyector de Ácido', text: 'de daño corrosivo', max: 45, grade: true },
  corrosiveResist: { family: 'corrosive', name: 'Neutralizador Químico', text: 'de resistencia corrosiva', max: 34, grow: 'low' },
  hull: { family: 'hull', name: 'Refuerzo de Casco', text: 'de casco', max: 45, grow: 'mid' },
  hullFlat: { family: 'hull', name: 'Placas de Casco', text: 'puntos de casco', max: 300, flat: true, grade: true },
  armor: { family: 'hull', name: 'Blindaje', text: 'de blindaje', max: 16, flat: true, grade: true },
  bigHull: { family: 'hull', name: 'Casco Sobredimensionado', max: 80, grow: 'low' },
  shield: { family: 'shield', name: 'Batería de Escudo', text: 'de escudo', max: 50, grow: 'mid' },
  shieldFlat: { family: 'shield', name: 'Generador de Escudo', text: 'puntos de escudo', max: 180, flat: true, grade: true },
  shieldRegen: { family: 'shield', name: 'Recargador de Escudo', text: 'de recarga del escudo', max: 160, grow: 'mid' },
  bigShield: { family: 'shield', name: 'Escudo Sobredimensionado', max: 80, grow: 'low' },
  power: { family: 'power', name: 'Condensador', text: 'de energía máxima', max: 60, grow: 'mid' },
  powerRegen: { family: 'power', name: 'Reactor', text: 'de recarga de energía', max: 130, grade: true, grow: 'mid' },
  speed: { family: 'engine', name: 'Impulsor', text: 'de velocidad', max: 20, grade: true, grow: 'low' },
  rate: { family: 'system', name: 'Hipercargador de Armas', text: 'de cadencia', max: 40, grade: true, grow: 'mid' },
  recharge: { family: 'system', name: 'Optimizador de Sistemas', text: 'de recarga de armas pesadas', max: 45, grade: true, grow: 'mid' }
};
// Los que tienen solo las naves
const SHIP_MODS = {
  first: { text: 'de daño a naves con más de 3/4 de vida' },
  close: { text: 'de daño de cerca' },
  homing: { text: 'de daño con armas guiadas' },
  area: { text: 'de daño con armas de área' },
  dot: { text: 'de daño continuo' },
  dodge: { text: 'de esquivar disparos' },
  loot: { text: 'de encontrar artefactos' },
  scrap: { text: 'de chatarra' }
};
// Por cuánto se multiplica max según el nivel del artefacto: [a nivel 1, a nivel 110]
const TOP_ARTIFACT = 110;
const GROWTH = { high: [0.3, 9], mid: [0.35, 2.4], low: [0.35, 1.1] };
function lineValue(key, level) {
  const { max, flat, grow = 'high' } = MODS[key];
  const part = Math.min(1, level / TOP_ARTIFACT);
  if (flat) return max * (0.3 + 0.9 * part) * QFWorld.powerOf(level);
  const [from, to] = GROWTH[grow];
  return max * (from + (to - from) * part ** 1.4);
}
// Números grandes, cortos: 9450, 48,6k, 1,2M
function short(value) {
  const amount = Math.abs(value);
  if (amount < 1e4) return String(Math.round(value));
  const [size, unit] = amount < 1e6 ? [1e3, 'k'] : [1e6, 'M'];
  const scaled = value / size;
  return `${Math.abs(scaled) < 100 ? scaled.toFixed(1).replace('.', ',').replace(',0', '') : Math.round(scaled)}${unit}`;
}
const HEAVY_COOLDOWN = 85; // desde esta recarga, en pasos, un arma cuenta como pesada
function modText(key, value) {
  if (key === 'bigHull') return `${value}% del escudo pasa a casco, por 1,5`;
  if (key === 'bigShield') return `${value}% del casco pasa a escudo, por 1,5`;
  const { text, flat } = MODS[key] || SHIP_MODS[key];
  return `${value < 0 ? '-' : '+'}${short(Math.abs(value))}${flat ? '' : '%'} ${text}`;
}

// ---------- Cualidades locas ----------
// Efectos que cambian la forma de jugar. Cada nave trae una (menos la Pionera y el Diamante, que tienen lo suyo) y algunos
// artefactos traen otra. La misma cualidad repetida cuenta una sola vez; distintas se suman.
// mods: lo que suma a la nave. Lo demás lo hace SpaceShooter preguntando por stats.quirks
const QUIRKS = {
  rapid: { name: 'Gatillo Loco', text: '+120% de cadencia y -15% de daño', mods: { rate: 120, damage: -15 } },
  split: { name: 'Triple Cañón', text: 'cada disparo suelta dos proyectiles más, y todos pegan al 70%' },
  echo: { name: 'Eco', text: '30% de disparar dos veces sin gastar más energía' },
  arc: { name: 'Chispa Saltarina', text: '25% de que un golpe salte a otra nave cercana con la mitad del daño' },
  leech: { name: 'Vampiro', text: 'recupera en casco el 8% del daño que haces, hasta 8% del casco por segundo' },
  glass: { name: 'Cañón de Vidrio', text: '+90% de daño y -40% de casco', mods: { damage: 90, hull: -40 } },
  lastStand: { name: 'Última Carta', text: 'con menos de un tercio del casco, +80% de daño y +50% de cadencia' },
  frenzy: { name: 'Frenesí', text: 'cada derribo suma +10% de cadencia por 8 s, hasta +100%' },
  eternal: { name: 'Escudo Eterno', text: 'el escudo se recarga aunque te estén pegando, a mitad de ritmo' },
  mirror: { name: 'Espejo', text: '25% de devolver un disparo con el doble de daño' },
  colossus: {
    name: 'Coloso',
    text: '+50% de casco, +50% de escudo y -10% de velocidad',
    mods: { hull: 50, shield: 50, speed: -10 }
  },
  phoenix: { name: 'Fénix', text: 'al ser destruido vuelves con medio casco y el escudo lleno, cada 2 minutos' },
  reactor: { name: 'Reactor Infinito', text: 'las armas gastan la mitad y cada derribo devuelve un cuarto de la energía' },
  lightning: { name: 'Relámpago', text: '+35% de velocidad y +20% de esquivar disparos', mods: { speed: 35, dodge: 20 } },
  magnet: { name: 'Imán', text: 'atrae todo desde el triple de distancia y da +50% de chatarra', mods: { scrap: 50 } }
};
const quirkText = (id) => `${QUIRKS[id].name}: ${QUIRKS[id].text}`;
const FRENZY = { step: 0.1, max: 10, life: 480 };
const DOUBLE_KINDS = ['shots', 'rail', 'nova', 'chain', 'mine']; // armas que Eco puede repetir
// Probabilidad de que un artefacto traiga una cualidad, según sus líneas
const QUIRK_ODDS = [2, 5, 12, 30, 100];

// ---------- Bonus de cada nave ----------
// role: para qué sirve. mods: lo que suma o resta (ver MODS y SHIP_MODS). quirk: su cualidad (ver QUIRKS).
// perk: algo que solo hace esa nave
const SHIP_PERKS = {
  player: {
    role: 'Todoterreno',
    tip: 'Sirve para cualquier plan. Es la que más artefactos lleva.',
    mods: { resist: 15, scrap: 40 },
    slots: 1,
    perk: 'Un espacio más para artefactos'
  },
  fighter: {
    role: 'Artillero',
    tip: 'Balas y más balas. Fuerte contra naves ligeras.',
    mods: { kinetic: 25, rate: 25, energyResist: -20 },
    quirk: 'frenzy'
  },
  interceptor: {
    role: 'Cazador',
    tip: 'Golpea primero y se va. No aguanta peleas largas.',
    mods: { first: 60, homing: 30, hull: -10 },
    quirk: 'echo'
  },
  heavy: {
    role: 'Tanque',
    tip: 'Se acerca, aguanta y pega fuerte de cerca. Es lento.',
    mods: { close: 40, kineticResist: 15, armor: 16, powerRegen: -15 },
    quirk: 'lastStand'
  },
  scout: {
    role: 'Buscatesoros',
    tip: 'Encuentra más y mejores artefactos. Hay que saber esquivar.',
    mods: { loot: 80, dodge: 18, dot: 40, shield: -10 },
    quirk: 'magnet'
  },
  purplediamond: {
    role: 'Guardián',
    tip: 'Vive de su escudo y de las armas de energía.',
    mods: { energy: 25, shieldRegen: 150, corrosiveResist: -20 },
    burst: true,
    perk: 'Al quedarse sin escudo suelta un pulso que paraliza (cada 25 s)'
  },
  doradito: {
    role: 'Bombardero',
    tip: 'Explosiones y ácido para limpiar grupos enteros.',
    mods: { area: 35, corrosive: 25, powerRegen: 80, kineticResist: -20 },
    quirk: 'arc'
  }
};
const perksOf = (ship) => SHIP_PERKS[SHIPS[ship].base || ship];

// ---------- Artefactos ----------
// Según cuántas líneas tienen, de 1 a 5
const RARITY = [
  { name: 'Gris', color: 0xaab6c4 },
  { name: 'Azul', color: 0x4f9bff },
  { name: 'Verde', color: 0x5fdc4a },
  { name: 'Púrpura', color: 0xb67cff },
  { name: 'Dorado', color: 0xffa92e }
];
const LINE_SHARE = [1, 0.8, 0.67, 0.57, 0.5]; // más líneas, menos vale cada una
const GRADES = [
  { name: '', power: 1 },
  { name: 'superior', power: 1.4 },
  { name: 'excepcional', power: 1.9 }
];
const GRADE_DANGER = 40; // desde este peligro salen superiores y excepcionales
const ABOVE = { guard: 1, gift: 2, boss: 4, titan: 9 }; // cuántos niveles por encima del planeta sale, según quién lo deja
const ARTIFACT_SLOTS = [1, 1, 8, 20, 40]; // nivel del piloto que abre cada espacio
const CARGO = { size: 60, bigSize: 120, price: 3000, capsules: 20 };

const Artifacts = {
  // danger: peligro de donde sale. source: guard, boss, titan o gift. luck: bonus de la nave. sure: con cualidad segura
  create({ danger, source = 'guard', minLines = 1, luck = 0, sure = false }) {
    const odds = { guard: [46, 30, 15, 7, 2], gift: [30, 36, 22, 9, 3], boss: [0, 34, 36, 22, 8], titan: [0, 0, 0, 50, 50] };
    let roll = Math.random() * 100;
    let count = 1 + odds[source].findIndex((chance) => (roll -= chance) < 0);
    if (count < 5 && Math.random() * 100 < luck / 3) count++;
    count = Math.min(5, Math.max(count, minLines));
    const level = Math.max(1, Math.min(TOP_ARTIFACT, danger + Math.round(ABOVE[source] + Math.random() * 3 - 1.5)));
    const keys = [];
    while (keys.length < count) {
      const list = Object.keys(MODS);
      const key = list[Math.floor(Math.random() * list.length)];
      const opposite = { bigHull: 'bigShield', bigShield: 'bigHull' }[key];
      if (!keys.includes(key) && !keys.includes(opposite)) keys.push(key);
    }
    let grade = 0;
    if (danger >= GRADE_DANGER && MODS[keys[0]].grade) {
      const lucky = Math.random() * 100;
      const often = source === 'boss' || source === 'titan' ? 3 : 1;
      if (lucky < often) grade = 2;
      else if (lucky < 7 * often) grade = 1;
    }
    const strength = LINE_SHARE[count - 1] * GRADES[grade].power;
    const lines = keys.map((key) => [
      key,
      Math.max(1, Math.round(lineValue(key, level) * strength * (0.7 + 0.3 * Math.random())))
    ]);
    // Los excepcionales y los de cinco líneas siempre traen una cualidad. Los jefes duplican la probabilidad
    const chance = QUIRK_ODDS[count - 1] * (source === 'boss' || source === 'titan' ? 2 : 1) + [0, 25, 100][grade];
    const quirks = Object.keys(QUIRKS);
    const quirk = sure || Math.random() * 100 < chance ? quirks[Math.floor(Math.random() * quirks.length)] : null;
    return { level, grade, lines, quirk };
  },
  name({ lines, grade }) {
    return `${MODS[lines[0][0]].name} ${GRADES[grade].name}`.trim();
  },
  color: ({ lines }) => RARITY[lines.length - 1].color,
  family: ({ lines }) => MODS[lines[0][0]].family,
  // Para ordenar: cuánto da en total
  power: ({ lines, quirk, level }) =>
    Math.round(lines.reduce((sum, [key, value]) => sum + value / lineValue(key, 40), 0) * 100) + (quirk ? 60 + level * 2 : 0),
  worth: ({ level, lines, grade, quirk }) => 4 + Math.round((level / 2) * lines.length * [1, 2, 4][grade] * (quirk ? 3 : 1.5)),
  // Deja pasar solo artefactos bien formados: la partida guardada puede estar dañada o editada
  clean(item) {
    if (!item || !Array.isArray(item.lines) || !Number.isInteger(item.id)) return null;
    const grade = GRADES[item.grade] ? item.grade : 0;
    const level = Math.max(1, Math.min(TOP_ARTIFACT, Math.round(item.level) || 1));
    const lines = item.lines
      .filter((line) => Array.isArray(line) && Object.hasOwn(MODS, line[0]) && line[1] > 0)
      .slice(0, 5)
      .map(([key, value]) => [key, Math.min(Math.round(value), Math.ceil(lineValue(key, level) * GRADES[grade].power))]);
    if (!lines.length) return null;
    const quirk = Object.hasOwn(QUIRKS, item.quirk) ? item.quirk : null;
    return { id: item.id, level, grade, lines, quirk, kept: item.kept === true, seen: item.seen === true };
  }
};

// ---------- Nivel del piloto ----------
// La experiencia se mide en derribos: una nave de guardia da entre 1 y 2, un jefe 20 y un superjefe 50
const levelCost = (level) => (level < QFWorld.TOP_FOE ? Math.round(14 + 0.07 * level) : Math.round(22 + 1.6 * (level - QFWorld.TOP_FOE)));
// Contra algo más fuerte que uno se aprende hasta el doble; contra algo mucho más débil, casi nada. Los enemigos llegan a nivel 100:
// desde ahí cuentan siempre como parejos
function experience(kills, foe, level) {
  const gap = foe - Math.min(level, QFWorld.TOP_FOE);
  return kills * Math.max(0.05, Math.min(2, 1 + gap * 0.12));
}
const maxArtifactLevel = (level) => Math.min(TOP_ARTIFACT, level + 8);
// Qué tan peligroso es algo para un piloto, en un color
function riskColor(danger, level) {
  const gap = danger - Math.min(level, QFWorld.TOP_FOE);
  return gap >= 8 ? '#ff5a4a' : gap >= 3 ? '#ffb04a' : gap >= -5 ? '#ffffff' : '#7dffc0';
}
// Las partidas de antes medían el nivel con el puntaje y los artefactos hasta 55. Se convierten una sola vez
const OldSave = {
  level(score, conquered) {
    const reached = conquered.map((name) => {
      const system = QFWorld.SYSTEMS[QFWorld.systemOf(name)];
      return system ? QFWorld.planetLevel(system, system.planets.findIndex((item) => item.name === name)) + 1 : 1;
    });
    return Math.min(QFWorld.TOP_FOE, Math.max(1 + Math.min(3, Math.floor(Math.sqrt(score / 340))), ...reached));
  },
  artifact(item) {
    const old = Math.max(1, Math.min(55, item?.level || 1));
    const level = Math.round(old * 1.8);
    const before = 0.35 + 0.65 * (old / 55);
    const lines = (Array.isArray(item?.lines) ? item.lines : []).map((line) => {
      const [key, value] = Array.isArray(line) ? line : [];
      return Object.hasOwn(MODS, key) ? [key, Math.round((value / (MODS[key].max * before)) * lineValue(key, level))] : line;
    });
    return { ...item, level, lines };
  }
};

// Cápsulas de uso: se guardan y se activan cuando hacen falta
const ITEMS = {
  health: { name: 'Reparación', detail: '+25% del casco', key: 'Z', color: 0x5dffa8, icon: 'M9 3h6v6h6v6h-6v6H9v-6H3V9h6z' },
  speed: { name: 'Velocidad', detail: 'Más rápido por 30 s', key: 'X', color: 0x5cd4ff, icon: 'M5 4l7 8-7 8M12 4l7 8-7 8' },
  damage: { name: 'Daño doble', detail: 'Daño doble por 30 s', key: 'C', color: 0xff6a5a, icon: 'M12 2l3 7 7 3-7 3-3 7-3-7-7-3 7-3z' }
};
const ITEM_MAX = 5;

// Resultado de la combinación: [nombre, valor, si es porcentaje]. Daño y resistencia llevan los tres tipos en un renglón
const RESULTS = [
  ['Casco', (s) => s.health],
  ['Escudo', (s) => s.shield],
  ['Rec. escudo', (s) => s.shieldRegen, true],
  ['Blindaje', (s) => s.armor],
  ['Daño', (s, type) => s.damageOf[type] / s.power, true, true],
  ['Resistencia', (s, type) => s.resist[type], true, true],
  ['Cadencia', (s) => 1 / s.cooldown, true],
  ['Arma pesada', (s) => 1 / s.cooldown + 1 / s.recharge - 1, true],
  ['Velocidad', (s) => s.speed, true],
  ['Energía', (s) => s.energy],
  ['Rec. energía', (s) => s.energyRegen, true]
];

const BUTTON_ICONS = {
  lock: 'M6 11h12v9H6zM8.5 11V8a3.5 3.5 0 0 1 7 0v3',
  unlock: 'M6 11h12v9H6zM8.5 11V7a3.5 3.5 0 0 1 6.6-1.6',
  recycle: 'M5 9a8 8 0 0 1 14-1M19 3v5h-5M19 15a8 8 0 0 1-14 1M5 21v-5h5'
};
const FAMILY_ICONS = {
  all: 'M5 5h5v5H5zM14 5h5v5h-5zM5 14h5v5H5zM14 14h5v5h-5z',
  omni: 'M12 2l3 7 7 3-7 3-3 7-3-7-7-3 7-3z',
  kinetic: 'M12 2c3 3 4 6 4 10v5H8v-5c0-4 1-7 4-10zM8 21h8',
  energy: 'M13 2 5 13h6l-1 9 8-12h-6z',
  corrosive: 'M12 3c3 5 6 7 6 11a6 6 0 0 1-12 0c0-4 3-6 6-11zM9 14a3 3 0 0 0 3 3',
  hull: 'M12 2l9 5v10l-9 5-9-5V7zM12 7l4.5 2.5v5L12 17l-4.5-2.5v-5z',
  shield: 'M12 2l8 3v6c0 5-3 9-8 11-5-2-8-6-8-11V5zM12 6v12',
  power: 'M5 7h12v12H5zM8 4h6v3H8zM11 10l-2 3h4l-2 3M20 10v6',
  engine: 'M5 12l7-8 7 8M5 20l7-8 7 8',
  system: 'M12 8a4 4 0 1 0 0 8a4 4 0 0 0 0-8M12 2v3M12 19v3M2 12h3M19 12h3M5 5l2 2M17 17l2 2M19 5l-2 2M7 17l-2 2',
  capsule: 'M4 8l8-5 8 5v8l-8 5-8-5zM4 8l8 5 8-5M12 13v8'
};
function pathIcon(d) {
  const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  svg.setAttribute('viewBox', '0 0 24 24');
  svg.setAttribute('aria-hidden', 'true');
  const path = document.createElementNS('http://www.w3.org/2000/svg', 'path');
  path.setAttribute('d', d);
  svg.append(path);
  return svg;
}
function node(tag, className, ...children) {
  const element = document.createElement(tag);
  if (className) element.className = className;
  element.append(...children);
  return element;
}

// ---------- Bodega ----------
// Trabaja sobre el progreso guardado: artifacts, equipped (números de los equipados), capsules e items
class Cargo {
  constructor(game) {
    this.game = game;
  }
  get progress() {
    return this.game.progress;
  }
  get size() {
    return this.progress.bigCargo ? CARGO.bigSize : CARGO.size;
  }
  get isFull() {
    return this.progress.artifacts.length >= this.size;
  }
  get level() {
    return this.progress.level;
  }
  // Cuántos espacios hay abiertos. Los que da la nave no dependen del nivel
  static slots(progress) {
    const { level } = progress;
    return ARTIFACT_SLOTS.filter((need) => level >= need).length + (perksOf(progress.ship).slots || 0);
  }
  find(id) {
    return this.progress.artifacts.find((item) => item.id === id);
  }
  isEquipped(id) {
    return this.progress.equipped.includes(id);
  }
  add(item) {
    const { progress } = this;
    if (this.isFull) return false;
    progress.artifacts.push({ id: progress.nextArtifact++, kept: false, seen: false, ...item });
    progress.save();
    return true;
  }
  canEquip(item) {
    return item.level <= maxArtifactLevel(this.level);
  }
  toggle(id) {
    const { equipped } = this.progress;
    const at = equipped.indexOf(id);
    this.find(id).seen = true;
    if (at >= 0) equipped.splice(at, 1);
    else if (this.canEquip(this.find(id)) && equipped.length < Cargo.slots(this.progress)) equipped.push(id);
    this.game.refreshStats();
  }
  // Cambia uno de los equipados por otro de la bodega
  swap(out, into) {
    const { equipped } = this.progress;
    const at = equipped.indexOf(out);
    if (at < 0 || !this.canEquip(this.find(into))) return;
    equipped[at] = into;
    this.game.refreshStats();
  }
  equipAll(ids) {
    const { progress } = this;
    progress.equipped = ids.filter((id) => this.find(id) && this.canEquip(this.find(id))).slice(0, Cargo.slots(progress));
    progress.equipped.forEach((id) => (this.find(id).seen = true));
    this.game.refreshStats();
  }
  recycle(items) {
    const { progress } = this;
    const gone = items.filter((item) => !item.kept && !this.isEquipped(item.id));
    const total = gone.reduce((sum, item) => sum + Artifacts.worth(item), 0);
    progress.artifacts = progress.artifacts.filter((item) => !gone.includes(item));
    progress.scrap += total;
    progress.save();
    return total;
  }
  markSeen() {
    this.progress.artifacts.forEach((item) => (item.seen = true));
  }
  get news() {
    const { artifacts, capsules } = this.progress;
    return artifacts.filter(({ seen }) => !seen).length + capsules.length;
  }
}

// ---------- Equipar lo mejor ----------
// Busca en la bodega el conjunto que más rinde con la nave, el taller y las armas que se llevan ahora.
// attack y defense: cuánto pesa cada cosa
const BEST_GOALS = {
  attack: { name: 'Ataque', attack: 1, defense: 0.25 },
  defense: { name: 'Defensa', attack: 0.2, defense: 1 },
  even: { name: 'Parejo', attack: 0.7, defense: 0.7 }
};
// Lo que suman las cualidades que no son un porcentaje de la nave (esas ya están en getStats)
const QUIRK_WORTH = {
  attack: { echo: 1.25, arc: 1.1, frenzy: 1.35, lastStand: 1.1, mirror: 1.05 },
  defense: { eternal: 1.35, phoenix: 1.4, leech: 1.35, mirror: 1.15 }
};
class BestSet {
  constructor(cargo) {
    this.cargo = cargo;
    this.progress = cargo.progress;
    this.weapons = this.progress.loadout.map((id) => WEAPONS[id]).filter(({ damage }) => damage);
  }
  // Daño por segundo de las armas que se llevan, cada una con su tipo, su cadencia y lo que gasta
  attackOf(stats) {
    const { quirks } = stats;
    const list = this.weapons.length ? this.weapons : [WEAPONS[1]];
    const total = list.reduce((sum, { type, kind, cooldown, energy, homing, aoe }) => {
      const pace = cooldown ? 1 / stats.cooldown / (cooldown >= HEAVY_COOLDOWN ? stats.recharge : 1) : 1;
      const extra = ((homing ? stats.homing : 0) + (aoe ? stats.area : 0)) * stats.power;
      const spent = energy * (quirks.has('reactor') ? 0.5 : 1) * (cooldown ? (60 / cooldown) * pace : 60);
      const lasts = Math.min(1, (15 * stats.energyRegen + stats.energy / 12) / spent); // en una pelea de unos 12 segundos
      return sum + ((stats.damageOf[type] + extra) / stats.power) * pace * (0.35 + 0.65 * lasts) * (quirks.has('split') && kind === 'shots' ? 1.7 : 1);
    }, 0);
    return (total / list.length) * this.worth('attack', quirks);
  }
  // Cuánto aguanta: casco y escudo, con lo que frenan la resistencia y el blindaje y lo que se recarga peleando
  defenseOf(stats) {
    const { quirks, resist, armor, power } = stats;
    const passes = QFWorld.TYPE_LIST.reduce((sum, type) => sum + 1 - resist[type], 0) / QFWorld.TYPE_LIST.length;
    const shield = stats.shield * (1 + Math.min(1.5, 0.12 * stats.shieldRegen) * (quirks.has('eternal') ? 2 : 1));
    const hull = stats.health / (1 - Math.min(0.6, armor / (60 * power)));
    // Un escudo enorme con el casco vacío es frágil: hay ataques que van directo al casco
    const frail = Math.min(1, stats.health / (0.75 * SHIPS[this.progress.ship].health * power)) ** 0.7;
    return ((hull + shield) / (1000 * power) / passes) * frail * (1 + stats.dodge) * this.worth('defense', quirks);
  }
  worth(side, quirks) {
    return [...quirks].reduce((product, id) => product * (QUIRK_WORTH[side][id] ?? 1), 1);
  }
  score(set, { attack, defense }) {
    const stats = this.progress.getStats(set);
    return attack * Math.log(this.attackOf(stats)) + defense * Math.log(this.defenseOf(stats)) + 0.15 * Math.log(stats.speed);
  }
  // Llena de a uno con el que más suma y después prueba cambiar cada uno, hasta que ningún cambio mejora
  find(id) {
    const goal = BEST_GOALS[id];
    const { cargo, progress } = this;
    const all = progress.artifacts.filter((item) => cargo.canEquip(item)).map((item) => item.id);
    const room = Cargo.slots(progress);
    const climb = (from) => {
      let set = from;
      let score = this.score(set, goal);
      const tryAll = (make) => {
        let best = null;
        all.forEach((other) => {
          if (set.includes(other)) return;
          const next = make(other);
          const value = this.score(next, goal);
          if (value > score + 1e-9) [best, score] = [next, value];
        });
        if (best) set = best;
        return Boolean(best);
      };
      while (set.length < room && tryAll((other) => [...set, other]));
      for (let turns = 0, isBetter = true; isBetter && turns < 6; turns++) {
        isBetter = false;
        for (let i = 0; i < set.length; i++) isBetter = tryAll((other) => set.map((old, at) => (at === i ? other : old))) || isBetter;
      }
      return { set, score };
    };
    // Lo que ya se lleva también compite: nunca se cambia por algo peor
    const now = climb([...progress.equipped]);
    const fresh = climb([]);
    return fresh.score > now.score + 1e-9 ? fresh.set : now.set;
  }
}

// ---------- Pestaña Equipo ----------
// Artefactos: la bodega de un lado y, del otro, los equipados y el resultado final. Al tocar uno guardado, el resultado muestra
// cómo quedaría la nave antes de equiparlo. Con los espacios llenos se elige por cuál cambiarlo
class GearPanel {
  constructor(game, menu) {
    this.game = game;
    this.menu = menu;
    this.section = 'artifacts';
    this.family = 'all';
    this.limit = null; // filtro: muestra solo los artefactos hasta este nivel. Nulo: todos
    this.kind = 0; // filtro: hasta cuántas líneas, o sea hasta qué color. 0: todos
    this.isSure = false; // ya tocó una vez Reciclar
    this.selected = null; // número de artefacto, o 'capsule'
    this.target = null; // con todo lleno: cuál saldría
    this.opened = null; // lo que salió de la última cápsula
    this.places = {}; // hasta dónde estaba desplazada cada lista
    this.done = null; // lo último que hizo Equipar lo mejor: { goal, before, count }
  }
  // Al salir, todo lo nuevo deja de estar marcado
  leave() {
    this.opened = this.selected = this.target = this.limit = this.done = null;
    this.kind = 0;
    this.isSure = false;
    this.places = {};
    if (this.menu.tab === 'loadout') this.game.cargo.markSeen();
  }
  pick(id) {
    this.selected = id;
    this.done = null;
    this.opened = null;
  }
  render() {
    const { cargo, progress } = this.game;
    const sections = { artifacts: `Artefactos ${progress.artifacts.length}/${cargo.size}`, weapons: 'Armas', ship: 'Nave' };
    const tabs = node('div', 'gear-tabs');
    Object.entries(sections).forEach(([id, label]) => {
      const button = this.button(label, () => (this.section = id));
      button.classList.toggle('active', id === this.section);
      tabs.append(button);
    });
    if (this.section === 'artifacts') return [tabs, this.board()];
    const rows = this.section === 'ship' ? this.shipRows() : this.menu.weaponLoadout();
    return [tabs, ...rows];
  }
  // Las listas se arman de nuevo con cada toque: vuelven al mismo lugar
  restore() {
    ['gear-bag', 'gear-result'].forEach((name) => {
      const list = this.menu.panel.querySelector(`.${name}`);
      if (!list) return;
      list.scrollTop = this.places[name] || 0;
      list.addEventListener('scroll', () => (this.places[name] = list.scrollTop), { passive: true });
    });
  }
  button(label, onClick, enabled = true) {
    const button = node('button', '', label);
    button.disabled = !enabled;
    button.addEventListener('click', () => {
      onClick();
      this.menu.render();
    });
    return button;
  }
  icon(item, onClick) {
    const { cargo } = this.game;
    const button = this.button('', onClick);
    button.className = 'artifact';
    button.style.setProperty('--rare', cssColor(Artifacts.color(item)));
    button.append(pathIcon(FAMILY_ICONS[Artifacts.family(item)]), node('small', '', item.level));
    button.classList.toggle('active', item.id === this.selected);
    button.classList.toggle('fresh', !item.seen);
    button.classList.toggle('barred', !cargo.canEquip(item));
    button.dataset.grade = item.grade;
    if (item.quirk) button.append(node('i', '', '★'));
    const state = cargo.isEquipped(item.id) ? ', equipado' : '';
    button.title = `${Artifacts.name(item)}, nivel ${item.level}${state}`;
    button.setAttribute('aria-label', button.title);
    return button;
  }

  // Qué pasaría al tocar el botón principal: el conjunto que quedaría, o null si no hay cambio posible
  plan(item) {
    const { cargo, progress } = this.game;
    const { equipped } = progress;
    if (!item || cargo.isEquipped(item.id)) return null;
    if (equipped.length < Cargo.slots(progress)) return { set: [...equipped, item.id], out: null };
    // Sale el que se haya elegido o, si no, el que menos da
    const out = cargo.find(this.target) || equipped.map((id) => cargo.find(id)).sort((a, b) => Artifacts.power(a) - Artifacts.power(b))[0];
    return { set: equipped.map((id) => (id === out.id ? item.id : id)), out };
  }
  board() {
    const { cargo, progress } = this.game;
    if (!progress.equipped.includes(this.target)) this.target = null;
    if (this.selected === 'capsule' && !progress.capsules.length && !this.opened) this.selected = null;
    const item = cargo.find(this.selected);
    if (item) item.seen = true;
    const plan = this.plan(item);
    return node('div', 'gear-board', node('div', 'gear-top', this.slots(plan), this.best()), this.bag(), this.result(plan), this.cleaner(), this.detail(item, plan));
  }
  // Espacios de la nave, con los que faltan abrir
  slots(plan) {
    const { cargo, progress } = this.game;
    const extra = perksOf(progress.ship).slots || 0;
    const open = Cargo.slots(progress);
    const total = ARTIFACT_SLOTS.length + extra;
    const row = node('div', 'gear-slots');
    row.style.setProperty('--count', total);
    for (let i = 0; i < total; i++) {
      const item = cargo.find(progress.equipped[i]);
      if (item) {
        // Con uno de la bodega elegido y todo lleno, tocar un espacio dice cuál sale
        const button = this.icon(item, () => {
          if (plan?.out) this.target = item.id;
          else this.pick(item.id);
        });
        button.classList.toggle('leaving', plan?.out?.id === item.id);
        row.append(button);
      } else if (i < open) row.append(node('span', `artifact empty${plan && i === progress.equipped.length ? ' next' : ''}`, 'Libre'));
      else row.append(node('span', 'artifact shut', `Nv ${ARTIFACT_SLOTS[i - extra]}`));
    }
    return row;
  }
  // Equipar lo mejor de la bodega, según para qué
  best() {
    const { game } = this;
    const { cargo, progress } = game;
    const isBusy = game.isGearLocked();
    const row = node('div', 'gear-best', node('span', '', isBusy ? 'En combate no' : 'Equipar lo mejor'));
    Object.entries(BEST_GOALS).forEach(([goal, { name }]) => {
      const button = this.button(name, () => {
        const before = [...progress.equipped];
        const set = new BestSet(cargo).find(goal);
        const count = set.filter((id) => !before.includes(id)).length;
        this.pick(null);
        this.target = null;
        this.done = { goal, before, count };
        if (!count) return;
        cargo.equipAll(set);
        game.audioManager.play('equip', { volume: 0.7 });
      }, !isBusy && progress.artifacts.length > 0);
      button.classList.toggle('active', this.done?.goal === goal);
      button.title = `Equipar lo mejor para ${goal === 'even' ? 'las dos cosas' : name.toLowerCase()}, con las armas que llevas`;
      row.append(button);
    });
    return row;
  }
  // Valores finales de la nave. Sin nada elegido: cuánto ponen los artefactos. Con uno elegido: qué cambiaría
  result(plan) {
    const { progress } = this.game;
    const now = progress.getStats();
    // Recién usado Equipar lo mejor, compara con lo que se llevaba
    const isDone = !plan && this.done?.count > 0;
    const old = isDone ? this.done.before.filter((id) => progress.artifacts.some((item) => item.id === id)) : [];
    const before = plan ? now : progress.getStats(old);
    const after = plan ? progress.getStats(plan.set) : now;
    const list = node('dl', 'gear-result');
    const title = plan ? (plan.out ? 'Si lo cambias' : 'Si lo equipas') : 'Resultado';
    list.append(node('div', 'head', node('dt', '', title), node('dd', '', plan || isDone ? 'cambio' : 'artefactos')));
    // Valor final y cuánto cambia. Lo que se mide en puntos (casco, escudo, energía) dice qué proporción ponen los artefactos
    const read = (valueOf, isShare) => {
      const [from, to] = [valueOf(before), valueOf(after)].map((value) => Math.round(isShare ? value * 100 : value));
      const isRatio = !plan && !isDone && !isShare && from > 0;
      const change = isRatio ? Math.round((to / from - 1) * 100) : to - from;
      return [
        change > 0 ? 'up' : change < 0 ? 'down' : '',
        node('dd', '', isShare ? `${to}%` : short(to)),
        node('dd', 'change', change ? `${change > 0 ? '+' : ''}${short(change)}${isShare || isRatio ? '%' : ''}` : '')
      ];
    };
    RESULTS.forEach(([label, valueOf, isShare, byType]) => {
      if (!byType) {
        const [tone, ...cells] = read(valueOf, isShare);
        list.append(node('div', tone, node('dt', '', label), ...cells));
        return;
      }
      const types = QFWorld.TYPE_LIST.map((type) => {
        const { name, color } = QFWorld.DAMAGE_TYPES[type];
        const [tone, ...cells] = read((stats) => valueOf(stats, type), isShare);
        const icon = pathIcon(FAMILY_ICONS[type]);
        icon.style.color = cssColor(color);
        const cell = node('div', tone, icon, ...cells);
        cell.title = `${label}: ${name.toLowerCase()}`;
        return cell;
      });
      list.append(node('div', 'types', node('dt', '', label), ...types));
    });
    const names = [...after.quirks].map((id) => node('span', plan && !now.quirks.has(id) ? 'new' : '', `★ ${QUIRKS[id].name}`));
    if (plan) [...now.quirks].filter((id) => !after.quirks.has(id)).forEach((id) => names.push(node('span', 'gone', `★ ${QUIRKS[id].name}`)));
    if (names.length) list.append(node('div', 'quirks', ...names));
    return list;
  }
  // Lo elegido: qué da y qué se puede hacer. Siempre ocupa lo mismo
  detail(item, plan) {
    const { game } = this;
    const { cargo, progress } = game;
    const { audioManager } = game;
    const card = node('div', 'artifact-card');
    if (this.selected === 'capsule') return this.capsuleDetail(card);
    if (!item && this.done) {
      const { goal, before, count } = this.done;
      const { name } = BEST_GOALS[goal];
      card.classList.add('blank', 'done');
      const what = count === 1 ? 'cambió 1 artefacto' : `cambiaron ${count} artefactos`;
      card.append(node('p', '', `${name}: ${count ? what : 'ya llevas lo mejor que tienes'}.`));
      if (!count) return card;
      const undo = this.button('Deshacer', () => {
        cargo.equipAll(before);
        this.done = null;
        audioManager.play('remove', { volume: 0.7 });
      }, !game.isGearLocked());
      card.append(undo);
      return card;
    }
    if (!item) {
      const text = progress.artifacts.length
        ? 'Toca un artefacto de la bodega para ver cómo quedaría tu nave antes de equiparlo.'
        : 'Todavía no tienes artefactos. Los sueltan los enemigos y los jefes, y también se encuentran al aterrizar por primera vez en un planeta y al cumplir misiones.';
      card.classList.add('blank');
      card.append(node('p', '', text));
      return card;
    }
    card.style.setProperty('--rare', cssColor(Artifacts.color(item)));
    const isOn = cargo.isEquipped(item.id);
    const allowed = cargo.canEquip(item);
    const isBusy = game.isGearLocked();
    const change = this.button(isOn ? 'Quitar' : plan.out ? 'Cambiar' : 'Equipar', () => {
      if (plan?.out) cargo.swap(plan.out.id, item.id);
      else cargo.toggle(item.id);
      this.target = null;
      audioManager.play(isOn ? 'remove' : 'equip', { volume: 0.7 });
    }, !isBusy && (isOn || allowed));
    change.className = isOn ? 'main off' : 'main';
    const keep = this.button('', () => {
      item.kept = !item.kept;
      progress.save();
    });
    keep.append(pathIcon(BUTTON_ICONS[item.kept ? 'lock' : 'unlock']));
    keep.classList.toggle('on', item.kept);
    keep.title = item.kept ? 'Protegido: no se puede reciclar. Tocar para desproteger' : 'Proteger, para no reciclarlo por error';
    keep.setAttribute('aria-label', keep.title);
    const recycle = this.button('', () => {
      cargo.recycle([item]);
      this.selected = null;
      audioManager.play('recycle', { volume: 0.6 });
    }, !isOn && !item.kept);
    recycle.append(pathIcon(BUTTON_ICONS.recycle), `${Artifacts.worth(item)}`);
    recycle.title = 'Reciclar por chatarra';
    recycle.setAttribute('aria-label', `${recycle.title}: ${Artifacts.worth(item)}`);
    const count = item.lines.length;
    let hint = `${RARITY[count - 1].name}, nivel ${item.level}`;
    if (isBusy) hint = 'En combate no se cambia el equipo';
    else if (!allowed) hint = `Nivel ${item.level}. Tú llegas hasta ${maxArtifactLevel(cargo.level)}`;
    else if (plan?.out) hint = `Sale: ${Artifacts.name(plan.out)}`;
    const lines = node('ul', '', ...item.lines.map(([key, value]) => node('li', '', modText(key, value))));
    if (item.quirk) lines.append(node('li', 'quirk', `★ ${quirkText(item.quirk)}`));
    card.append(
      node('div', 'artifact-title', node('strong', '', Artifacts.name(item)), node('span', isBusy || !allowed ? 'warn' : '', hint)),
      node('div', 'artifact-buttons', keep, recycle, change),
      lines
    );
    return card;
  }
  // Lo que está en la bodega sin equipar, con el filtro de familia
  get stored() {
    const { artifacts, equipped } = this.game.progress;
    return artifacts.filter((item) => !equipped.includes(item.id) && (this.family === 'all' || this.groupOf(item) === this.family));
  }
  // Una sola forma de vaciar la bodega, igual en la estación, en los planetas y en vuelo: se elige hasta qué color y hasta qué
  // nivel, la bodega muestra solo eso, y el botón recicla lo que se ve. Los protegidos no se tocan nunca, y al elegir un color
  // tampoco los que traen una cualidad o son superiores
  isShown({ level, lines, grade, quirk }) {
    if (this.limit !== null && level > this.limit) return false;
    return !this.kind || (lines.length <= this.kind && !grade && !quirk);
  }
  cleaner() {
    const { game } = this;
    const { stored } = this;
    const kinds = [
      [0, 'Todos'],
      [1, 'Grises'],
      [2, 'Azules', 'Grises y azules'],
      [3, 'Verdes', 'Grises, azules y verdes']
    ];
    const chips = node('div', 'clean-kinds', node('span', '', 'Limpiar'));
    kinds.forEach(([kind, label, title = label]) => {
      const chip = this.button(label, () => {
        this.kind = kind;
        this.isSure = false;
        this.places['gear-bag'] = 0;
      });
      if (kind) chip.style.setProperty('--kind', cssColor(RARITY[kind - 1].color));
      chip.classList.toggle('active', kind === this.kind);
      chip.title = title;
      chip.setAttribute('aria-label', title);
      chip.setAttribute('aria-pressed', kind === this.kind);
      chips.append(chip);
    });
    const levels = stored.map(({ level }) => level);
    const [least, most] = levels.length ? [Math.min(...levels), Math.max(...levels)] : [0, 0];
    const slider = document.createElement('input');
    Object.assign(slider, { type: 'range', min: least, max: most, value: this.limit ?? most, disabled: least === most });
    slider.setAttribute('aria-label', 'Reciclar artefactos hasta este nivel');
    const label = node('span');
    const go = node('button', 'clean-go');
    const show = () => {
      const isIdle = this.limit === null && !this.kind;
      const gone = isIdle ? [] : stored.filter((item) => this.isShown(item) && !item.kept);
      const special = gone.filter(({ quirk, grade }) => quirk || grade).length;
      label.textContent = this.limit === null ? 'Todo nivel' : `Hasta nv ${this.limit}`;
      go.disabled = !gone.length;
      go.classList.toggle('sure', this.isSure);
      const worth = gone.reduce((sum, item) => sum + Artifacts.worth(item), 0);
      if (!gone.length) go.textContent = isIdle ? 'Elige qué reciclar' : 'Nada para reciclar';
      else if (this.isSure) go.textContent = special ? `¿Seguro? ${special} con ★` : `¿Seguro? Se van ${gone.length}`;
      else go.textContent = `Reciclar ${gone.length}: ◆\u00a0${short(worth)}`;
      return gone;
    };
    slider.addEventListener('input', () => {
      const value = Number(slider.value);
      this.limit = value >= most ? null : value;
      this.isSure = false;
      show();
      // Sin armar la lista de nuevo: si no, la barra se escapa del dedo
      this.menu.panel.querySelectorAll('.gear-grid [data-id]').forEach((icon) => (icon.hidden = !this.isShown(game.cargo.find(Number(icon.dataset.id)))));
    });
    go.addEventListener('click', () => {
      if (!this.isSure) {
        this.isSure = true;
        show();
        return;
      }
      const gone = show();
      if (gone.some(({ id }) => id === this.selected)) this.selected = null;
      game.cargo.recycle(gone);
      game.audioManager.play('recycle', { volume: 0.6 });
      this.isSure = false;
      this.limit = null;
      this.kind = 0;
      this.menu.render();
    });
    show();
    return node('div', 'gear-clean', chips, node('div', 'clean-level', label, slider), go);
  }
  capsuleDetail(card) {
    const { capsules } = this.game.progress;
    const count = capsules.length;
    const open = this.button('Abrir', () => {
      const found = this.game.openCapsule();
      this.opened = found;
      if (this.selected !== 'capsule') this.opened = null; // salió un artefacto: ya queda elegido
    }, count > 0);
    open.className = 'main';
    card.style.setProperty('--rare', '#d9a0ff');
    const title = count ? `${count} ${count === 1 ? 'cápsula sellada' : 'cápsulas selladas'}` : 'Cápsula abierta';
    card.append(
      node('div', 'artifact-title', node('strong', '', title)),
      node('div', 'artifact-buttons', open),
      node('ul', '', node('li', '', this.opened || 'Adentro hay un arma de este sistema o un artefacto de tres líneas o más.'))
    );
    return card;
  }
  groupOf({ lines: [[key]] }) {
    if (['resist', 'kineticResist', 'energyResist', 'corrosiveResist', 'hull', 'hullFlat', 'armor', 'bigHull', 'shield', 'shieldFlat', 'shieldRegen', 'bigShield'].includes(key)) return 'defense';
    return ['damage', 'kinetic', 'energy', 'corrosive', 'rate', 'recharge'].includes(key) ? 'attack' : 'support';
  }
  // Bodega: filtros, cápsulas y artefactos, de mejor a peor
  bag() {
    const { capsules } = this.game.progress;
    const families = { all: ['Todos', 'all'], attack: ['Ataque', 'kinetic'], defense: ['Defensa', 'shield'], support: ['Sistemas', 'engine'] };
    const filters = node('div', 'gear-filters');
    Object.entries(families).forEach(([id, [label, icon]]) => {
      const button = this.button('', () => {
        this.family = id;
        this.limit = null;
        this.isSure = false;
        this.places['gear-bag'] = 0;
      });
      button.append(pathIcon(FAMILY_ICONS[icon]));
      button.title = label;
      button.setAttribute('aria-label', label);
      button.setAttribute('aria-pressed', id === this.family);
      button.classList.toggle('active', id === this.family);
      filters.append(button);
    });
    const list = this.stored.sort((a, b) => Artifacts.power(b) - Artifacts.power(a));
    const grid = node('div', 'gear-grid', ...list.map((item) => this.icon(item, () => this.pick(item.id === this.selected ? null : item.id))));
    [...grid.children].forEach((icon, i) => {
      icon.dataset.id = list[i].id;
      icon.hidden = !this.isShown(list[i]);
    });
    if (capsules.length) {
      const capsule = this.button('', () => this.pick('capsule'));
      capsule.className = 'artifact fresh';
      capsule.style.setProperty('--rare', '#d9a0ff');
      capsule.classList.toggle('active', this.selected === 'capsule');
      capsule.append(pathIcon(FAMILY_ICONS.capsule), node('small', '', capsules.length));
      capsule.title = 'Cápsulas selladas';
      capsule.setAttribute('aria-label', `${capsule.title}: ${capsules.length}`);
      grid.prepend(capsule);
    }
    return node('div', 'gear-side', filters, node('div', 'gear-bag', grid.children.length ? grid : this.menu.note('Nada guardado de este tipo.'), this.bulkRow()));
  }
  bulkRow() {
    const { progress } = this.game;
    const row = node('div', 'gear-bulk');
    if (!progress.bigCargo) {
      const { bigSize, price } = CARGO;
      row.append(this.button(`Ampliar a ${bigSize}: ◆\u00a0${price}`, () => this.game.buyCargo(price), progress.scrap >= price));
    }
    return row;
  }

  // Bonus de la nave y resultado de todo lo que lleva
  shipRows() {
    const { game } = this;
    const { stats, progress, cargo } = game;
    const { role, tip } = perksOf(progress.ship);
    const worn = [...stats.quirks].filter((id) => id !== perksOf(progress.ship).quirk); // las que dan los artefactos
    const percent = (value) => `${Math.round(value * 100)}%`;
    const { DAMAGE_TYPES } = QFWorld;
    const table = [
      ['Casco', short(stats.health)],
      ['Escudo', short(stats.shield)],
      ['Blindaje por golpe', short(stats.armor)],
      ['Energía', stats.energy],
      ['Recarga del escudo', percent(stats.shieldRegen)],
      ['Recarga de energía', percent(stats.energyRegen)],
      ['Velocidad', percent(stats.speed)],
      ['Cadencia', percent(1 / stats.cooldown)],
      ...Object.entries(DAMAGE_TYPES).map(([type, { name }]) => [`Daño: ${name.toLowerCase()}`, percent(stats.damageOf[type] / stats.power)]),
      ...Object.entries(DAMAGE_TYPES).map(([type, { name }]) => [`Resistencia: ${name.toLowerCase()}`, percent(stats.resist[type])])
    ];
    const list = node('dl', 'ship-table');
    table.forEach(([label, value]) => list.append(node('div', '', node('dt', '', label), node('dd', '', value))));
    return [
      this.menu.row(`${SHIPS[progress.ship].name}: ${role}`, tip),
      perkList(progress.ship),
      ...(worn.length ? [node('ul', 'perk-list', ...worn.map((id) => node('li', 'quirk', `★ ${quirkText(id)}`)))] : []),
      this.menu.note(
        `Nivel ${cargo.level} de ${QFWorld.TOP_PILOT}: tu daño, casco y escudo están multiplicados por ${stats.power.toFixed(stats.power < 10 ? 2 : 0).replace('.', ',')}. ` +
          `${cargo.level < QFWorld.TOP_PILOT ? `Vas ${Math.floor((progress.xp / levelCost(cargo.level)) * 100)}% del camino al siguiente` : 'Es el nivel máximo'}. Puedes usar artefactos hasta nivel ${maxArtifactLevel(cargo.level)}.`
      ),
      list
    ];
  }
}
// Lista de bonus de una nave: lo que suma y lo que cuesta
function perkList(ship) {
  const { mods, perk, quirk } = perksOf(ship);
  const list = node('ul', 'perk-list');
  if (quirk) list.append(node('li', 'special', quirkText(quirk)));
  if (perk) list.append(node('li', 'special', perk));
  Object.entries(mods)
    .sort(([, a], [, b]) => Math.sign(b) - Math.sign(a))
    .forEach(([key, value]) => list.append(node('li', value < 0 ? 'cost' : '', modText(key, value))));
  return list;
}

// ---------- La novela ----------
class Book {
  constructor(game) {
    this.game = game;
    this.screen = document.getElementById('bookPage');
    document.getElementById('bookNext').addEventListener('click', () => this.close());
  }
  get isOpen() {
    return !this.screen.classList.contains('hidden');
  }
  static flagOf(planet) {
    return `visited_${planet.toLowerCase().split(' ')[0]}`; // "Asteria Prime" marca visited_asteria
  }
  // Página a pantalla completa: solo el final
  openEnding() {
    const { title, text } = ENDING;
    const { game } = this;
    game.keys = {};
    game.touchControls.firing = false;
    game.setText('bookKicker', BOOK);
    game.setText('bookTitle', title);
    document.getElementById('bookText').replaceChildren(...text.map((line) => node('p', '', line)));
    document.getElementById('bookText').scrollTop = 0;
    game.setText('bookNext', 'Seguir jugando');
    this.screen.classList.remove('hidden');
    document.getElementById('bookNext').focus({ preventScroll: true });
  }
  close() {
    if (!this.isOpen) return;
    this.screen.classList.add('hidden');
    document.getElementById('bookNext').blur();
  }
  // Pestaña Diario: la bitácora de Rhea (adónde ir y qué mejorar) y los capítulos que ya pasaron, con lo que dijo cada uno
  rows(menu) {
    const { game } = this;
    const { saga } = game;
    const { visited, saga: place } = game.progress;
    const rows = [];
    const chapter = (title, ...content) => node('details', 'chapter', node('summary', '', title), ...content);
    if (!saga.isPrologue || saga.step?.do === 'land') {
      const goal = saga.goal ? `${saga.goal.text}.` : 'No queda ningún nombre por tachar.';
      rows.push(node('div', 'log-card', node('h3', '', 'Bitácora de Rhea'), node('p', 'log-goal', goal), ...saga.advice().map((tip) => node('p', '', tip))));
      if (place.back) {
        const button = node('button', 'chapter-again', 'Dejar este capítulo y seguir donde estabas');
        button.addEventListener('click', () => {
          saga.stopReplay();
          menu.render();
        });
        rows.push(button);
      }
    } else rows.push(menu.note('La bitácora de Rhea aparece aquí al terminar la escolta.'));
    Object.entries(QFWorld.SYSTEMS)
      .sort(([a], [b]) => SAGA.findIndex(({ system }) => system === a) - SAGA.findIndex(({ system }) => system === b))
      .forEach(([id, { name, planets }]) => {
        const past = SAGA.filter((item, i) => item.system === id && i < saga.reached);
        const extra = planets.filter((planet) => visited.includes(Book.flagOf(planet.name)) && !SAGA.some((item) => item.planet === planet.name));
        if (!past.length && !extra.length) return;
        rows.push(node('h3', 'chapter-part', name));
        past.forEach((item) => {
          const { title, planet, log, steps, again } = item;
          const lines = steps.flatMap(({ start = [], flyby = [], lines: said = [], done = [], midway = [], arrive = [], aboard }) => [
            ...start,
            ...flyby,
            ...said,
            ...done,
            ...midway,
            ...arrive,
            ...(Array.isArray(aboard) ? aboard : [])
          ]);
          const card = chapter(`${title} (${planet})`, node('p', '', log), ...lines.map((line) => node('p', 'said', Saga.quote(line))));
          // Los capítulos con misiones nuevas se pueden volver a jugar
          if (again) {
            const button = node('button', 'chapter-again', 'Volver a jugar');
            button.disabled = Boolean(place.back) || saga.isBusy;
            button.addEventListener('click', () => {
              saga.replay(SAGA.indexOf(item));
              menu.render();
            });
            card.append(button);
          }
          rows.push(card);
        });
        extra.forEach(({ name: planet }) => rows.push(chapter(`${STORIES[planet].title} (${planet})`, ...STORIES[planet].text.map((line) => node('p', '', line)))));
      });
    if (saga.isOver) rows.push(chapter(ENDING.title, ...ENDING.text.map((line) => node('p', '', line))));
    return rows;
  }
}
