/*
 * Quantum Frontier: bonus de las naves, artefactos y cápsulas
 * Índice: MODS (modificadores) · QUIRKS (cualidades locas) · SHIP_PERKS (bonus de cada nave) · RARITY y Artifacts (cómo se sortean) ·
 * Cargo (bodega del jugador) · GearPanel (pestaña Equipo) · Book (Diario y páginas de la novela)
 * Los números de balance están en MODS, QUIRKS, SHIP_PERKS, ARTIFACT_SLOTS y Artifacts.create.
 * Se carga después de story.js y antes de quantumfrontier.js.
 */

// ---------- Modificadores ----------
// name: nombre del artefacto cuando es su primera línea. max: valor de una sola línea a nivel máximo.
// flat: suma puntos en vez de porcentaje. grade: puede salir superior o excepcional.
const MODS = {
  damage: { family: 'omni', name: 'Amplificador Omni', text: 'de daño', max: 30, grade: true },
  resist: { family: 'omni', name: 'Amortiguador Omni', text: 'de resistencia a todo', max: 20 },
  kinetic: { family: 'kinetic', name: 'Acelerador de Proyectiles', text: 'de daño cinético', max: 45, grade: true },
  kineticResist: { family: 'kinetic', name: 'Amortiguador de Impacto', text: 'de resistencia cinética', max: 34 },
  energy: { family: 'energy', name: 'Potenciador de Energía', text: 'de daño de energía', max: 45, grade: true },
  energyResist: { family: 'energy', name: 'Supresor de Energía', text: 'de resistencia a la energía', max: 34 },
  corrosive: { family: 'corrosive', name: 'Inyector de Ácido', text: 'de daño corrosivo', max: 45, grade: true },
  corrosiveResist: { family: 'corrosive', name: 'Neutralizador Químico', text: 'de resistencia corrosiva', max: 34 },
  hull: { family: 'hull', name: 'Refuerzo de Casco', text: 'de casco', max: 45 },
  hullFlat: { family: 'hull', name: 'Placas de Casco', text: 'puntos de casco', max: 300, flat: true, grade: true },
  armor: { family: 'hull', name: 'Blindaje', text: 'de blindaje', max: 16, flat: true, grade: true },
  bigHull: { family: 'hull', name: 'Casco Sobredimensionado', max: 80 },
  shield: { family: 'shield', name: 'Batería de Escudo', text: 'de escudo', max: 50 },
  shieldFlat: { family: 'shield', name: 'Generador de Escudo', text: 'puntos de escudo', max: 180, flat: true, grade: true },
  shieldRegen: { family: 'shield', name: 'Recargador de Escudo', text: 'de recarga del escudo', max: 160 },
  bigShield: { family: 'shield', name: 'Escudo Sobredimensionado', max: 80 },
  power: { family: 'power', name: 'Condensador', text: 'de energía máxima', max: 60 },
  powerRegen: { family: 'power', name: 'Reactor', text: 'de recarga de energía', max: 130, grade: true },
  speed: { family: 'engine', name: 'Impulsor', text: 'de velocidad', max: 20, grade: true },
  rate: { family: 'system', name: 'Hipercargador de Armas', text: 'de cadencia', max: 40, grade: true },
  recharge: { family: 'system', name: 'Optimizador de Sistemas', text: 'de recarga de armas pesadas', max: 45, grade: true }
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
const HEAVY_COOLDOWN = 85; // desde esta recarga, en pasos, un arma cuenta como pesada
function modText(key, value) {
  if (key === 'bigHull') return `Cambia ${value}% del escudo por casco, multiplicado por 1,5`;
  if (key === 'bigShield') return `Cambia ${value}% del casco por escudo, multiplicado por 1,5`;
  const { text, flat } = MODS[key] || SHIP_MODS[key];
  return `${value < 0 ? '-' : '+'}${Math.abs(value)}${flat ? '' : '%'} ${text}`;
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
const GRADE_DANGER = 10; // desde este peligro salen superiores y excepcionales
const TOP_LEVEL = 55; // nivel de artefacto que da el valor máximo
const ARTIFACT_SLOTS = [1, 1, 5, 12, 22]; // nivel del piloto que abre cada espacio
const CARGO = { size: 60, bigSize: 120, price: 3000, capsules: 20 };

const Artifacts = {
  // danger: peligro de donde sale. source: guard, boss, titan o gift. luck: bonus de la nave. sure: con cualidad segura
  create({ danger, source = 'guard', minLines = 1, luck = 0, sure = false }) {
    const odds = { guard: [46, 30, 15, 7, 2], gift: [30, 36, 22, 9, 3], boss: [0, 34, 36, 22, 8], titan: [0, 0, 0, 50, 50] };
    let roll = Math.random() * 100;
    let count = 1 + odds[source].findIndex((chance) => (roll -= chance) < 0);
    if (count < 5 && Math.random() * 100 < luck / 3) count++;
    count = Math.min(5, Math.max(count, minLines));
    const level = Math.max(1, Math.round(danger * 2.5 + (Math.random() * 3 - 1.5)));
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
    const strength = (0.35 + 0.65 * Math.min(1, level / TOP_LEVEL)) * LINE_SHARE[count - 1] * GRADES[grade].power;
    const lines = keys.map((key) => [
      key,
      Math.max(1, Math.round(MODS[key].max * strength * (0.7 + 0.3 * Math.random())))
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
  power: ({ lines, quirk }) =>
    Math.round(lines.reduce((sum, [key, value]) => sum + value / MODS[key].max, 0) * 100) + (quirk ? 150 : 0),
  worth: ({ level, lines, grade, quirk }) => 4 + Math.round(level * lines.length * [1, 2, 4][grade] * (quirk ? 3 : 1.5)),
  // Deja pasar solo artefactos bien formados: la partida guardada puede estar dañada o editada
  clean(item) {
    if (!item || !Array.isArray(item.lines) || !Number.isInteger(item.id)) return null;
    const grade = GRADES[item.grade] ? item.grade : 0;
    const lines = item.lines
      .filter((line) => Array.isArray(line) && Object.hasOwn(MODS, line[0]) && line[1] > 0)
      .slice(0, 5)
      .map(([key, value]) => [key, Math.min(Math.round(value), Math.ceil(MODS[key].max * GRADES[grade].power))]);
    if (!lines.length) return null;
    const level = Math.max(1, Math.min(99, Math.round(item.level) || 1));
    const quirk = Object.hasOwn(QUIRKS, item.quirk) ? item.quirk : null;
    return { id: item.id, level, grade, lines, quirk, kept: item.kept === true, seen: item.seen === true };
  }
};

// Nivel del piloto: sale del puntaje, así las partidas empezadas ya tienen el suyo
const LEVEL_SCORE = 340;
const levelOf = (score) => 1 + Math.floor(Math.sqrt(score / LEVEL_SCORE));
const scoreFor = (level) => LEVEL_SCORE * (level - 1) ** 2;
const maxArtifactLevel = (level) => Math.floor(level * 1.2) + 10;

// Cápsulas de uso: se guardan y se activan cuando hacen falta
const ITEMS = {
  health: { name: 'Reparación', detail: '+200 de casco', key: 'Z', color: 0x5dffa8, icon: 'M9 3h6v6h6v6h-6v6H9v-6H3V9h6z' },
  speed: { name: 'Velocidad', detail: 'Más rápido por 30 s', key: 'X', color: 0x5cd4ff, icon: 'M5 4l7 8-7 8M12 4l7 8-7 8' },
  damage: { name: 'Daño doble', detail: 'Daño doble por 30 s', key: 'C', color: 0xff6a5a, icon: 'M12 2l3 7 7 3-7 3-3 7-3-7-7-3 7-3z' }
};
const ITEM_MAX = 5;

const FAMILY_ICONS = {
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
    return levelOf(this.progress.score);
  }
  // Cuántos espacios hay abiertos. Los que da la nave no dependen del nivel
  static slots(progress) {
    const level = levelOf(progress.score);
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

// ---------- Pestaña Equipo ----------
class GearPanel {
  constructor(game, menu) {
    this.game = game;
    this.menu = menu;
    this.section = 'artifacts';
    this.family = 'all';
    this.selected = null;
    this.opened = null; // lo que salió de la última cápsula
  }
  // Al salir, todo lo nuevo deja de estar marcado
  leave() {
    this.opened = null;
    if (this.menu.tab === 'loadout') this.game.cargo.markSeen();
  }
  render() {
    const { artifacts } = this.game.progress;
    const sections = { artifacts: `Artefactos ${artifacts.length}`, weapons: 'Armas', ship: 'Nave' };
    const tabs = node('div', 'gear-tabs');
    Object.entries(sections).forEach(([id, label]) => {
      const button = this.button(label, () => (this.section = id));
      button.classList.toggle('active', id === this.section);
      tabs.append(button);
    });
    const rows = {
      artifacts: () => this.artifactRows(),
      weapons: () => this.menu.weaponLoadout(),
      ship: () => this.shipRows()
    }[this.section]();
    const isBusy = this.game.isGearLocked();
    const notes = isBusy ? [this.menu.note('En combate no puedes cambiar el equipo. Aléjate unos segundos.')] : [];
    return [tabs, ...notes, ...rows];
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
    button.classList.toggle('worn', cargo.isEquipped(item.id));
    button.classList.toggle('barred', !cargo.canEquip(item));
    button.dataset.grade = item.grade;
    if (item.quirk) button.append(node('i', '', '★'));
    const state = cargo.isEquipped(item.id) ? ', equipado' : '';
    button.title = `${Artifacts.name(item)}, nivel ${item.level}${state}`;
    button.setAttribute('aria-label', button.title);
    return button;
  }

  artifactRows() {
    const { cargo, progress } = this.game;
    const { artifacts, equipped } = progress;
    const rows = [];
    if (progress.capsules.length || this.opened) rows.push(this.capsuleRow());
    rows.push(this.slotRow());
    const chosen = cargo.find(this.selected) || cargo.find(equipped[0]) || artifacts[artifacts.length - 1];
    if (!chosen) {
      rows.push(
        this.menu.note('Todavía no tienes artefactos. Los sueltan los enemigos y los jefes, y también se encuentran al aterrizar por primera vez en un planeta y al cumplir misiones.')
      );
      return rows;
    }
    this.selected = chosen.id;
    chosen.seen = true;
    rows.push(this.card(chosen), this.filterRow(), this.grid());
    rows.push(this.bulkRow());
    return rows;
  }
  // Espacios de la nave, con los que faltan abrir
  slotRow() {
    const { cargo, progress } = this.game;
    const extra = perksOf(progress.ship).slots || 0;
    const open = Cargo.slots(progress);
    const row = node('div', 'gear-slots');
    for (let i = 0; i < ARTIFACT_SLOTS.length + extra; i++) {
      const item = cargo.find(progress.equipped[i]);
      if (item) row.append(this.icon(item, () => (this.selected = item.id)));
      else if (i < open) row.append(node('span', 'artifact empty', 'Libre'));
      else row.append(node('span', 'artifact shut', `Nivel ${ARTIFACT_SLOTS[i - extra]}`));
    }
    return row;
  }
  card(item) {
    const { game } = this;
    const { cargo, progress } = game;
    const card = node('div', 'artifact-card');
    card.style.setProperty('--rare', cssColor(Artifacts.color(item)));
    const isOn = cargo.isEquipped(item.id);
    const allowed = cargo.canEquip(item);
    const hasRoom = progress.equipped.length < Cargo.slots(progress);
    const count = item.lines.length;
    const lines = node('ul', '', ...item.lines.map(([key, value]) => node('li', '', modText(key, value))));
    if (item.quirk) lines.append(node('li', 'quirk', `★ ${quirkText(item.quirk)}`));
    const buttons = node('div', 'artifact-buttons');
    const change = this.button(isOn ? 'Quitar' : 'Equipar', () => cargo.toggle(item.id), !game.isGearLocked() && (isOn || (allowed && hasRoom)));
    change.className = 'main';
    const worth = Artifacts.worth(item);
    buttons.append(
      change,
      this.button(item.kept ? 'Desproteger' : 'Proteger', () => {
        item.kept = !item.kept;
        progress.save();
      }),
      this.button(`Reciclar ◆ ${worth}`, () => cargo.recycle([item]), !isOn && !item.kept)
    );
    let hint = '';
    if (!allowed) hint = `Tu nivel permite artefactos hasta ${maxArtifactLevel(cargo.level)}.`;
    else if (!isOn && !hasRoom) hint = 'No quedan espacios: quita uno de los que llevas.';
    else if (item.kept) hint = 'Protegido: no se puede reciclar.';
    card.append(
      node('strong', '', Artifacts.name(item)),
      node('span', '', `${RARITY[count - 1].name}, ${count} ${count === 1 ? 'línea' : 'líneas'}. Nivel ${item.level}`),
      lines,
      buttons
    );
    if (hint) card.append(node('p', 'planet-note', hint));
    return card;
  }
  filterRow() {
    const families = {
      all: 'Todos',
      attack: 'Ataque',
      defense: 'Defensa',
      support: 'Sistemas'
    };
    const row = node('div', 'gear-tabs small');
    Object.entries(families).forEach(([id, label]) => {
      const button = this.button(label, () => (this.family = id));
      button.classList.toggle('active', id === this.family);
      row.append(button);
    });
    return row;
  }
  grid() {
    const { cargo, progress } = this.game;
    const defense = ['resist', 'kineticResist', 'energyResist', 'corrosiveResist', 'hull', 'hullFlat', 'armor', 'bigHull', 'shield', 'shieldFlat', 'shieldRegen', 'bigShield'];
    const attack = ['damage', 'kinetic', 'energy', 'corrosive', 'rate', 'recharge'];
    const groupOf = ({ lines: [[key]] }) => (defense.includes(key) ? 'defense' : attack.includes(key) ? 'attack' : 'support');
    const list = progress.artifacts
      .filter((item) => !cargo.isEquipped(item.id) && (this.family === 'all' || groupOf(item) === this.family))
      .sort((a, b) => Artifacts.power(b) - Artifacts.power(a));
    if (!list.length) return this.menu.note('Nada guardado de este tipo.');
    return node('div', 'gear-grid', ...list.map((item) => this.icon(item, () => (this.selected = item.id))));
  }
  bulkRow() {
    const { cargo, progress } = this.game;
    const spare = (most) =>
      progress.artifacts.filter(({ id, lines, kept, grade, quirk }) => lines.length <= most && !kept && !grade && !quirk && !cargo.isEquipped(id));
    const row = node('div', 'gear-bulk');
    [
      ['grises', 1],
      ['grises y azules', 2]
    ].forEach(([label, most]) => {
      const list = spare(most);
      if (!list.length || (most === 2 && list.length === spare(1).length)) return;
      const total = list.reduce((sum, item) => sum + Artifacts.worth(item), 0);
      row.append(this.button(`Reciclar ${label} (${list.length}): ◆ ${total}`, () => cargo.recycle(list)));
    });
    row.append(node('span', '', `Bodega: ${progress.artifacts.length} de ${cargo.size}`));
    if (!progress.bigCargo) {
      const { bigSize, price } = CARGO;
      row.append(this.button(`Ampliar a ${bigSize}: ◆ ${price}`, () => this.game.buyCargo(price), progress.scrap >= price));
    }
    return row;
  }
  capsuleRow() {
    const { capsules } = this.game.progress;
    const count = capsules.length;
    const detail = this.opened || 'Adentro hay un arma de este sistema o un artefacto de tres líneas o más.';
    const title = count ? `${count} ${count === 1 ? 'cápsula sellada' : 'cápsulas selladas'}` : 'Cápsula abierta';
    const open = () => (this.opened = this.game.openCapsule());
    const row = this.menu.row(title, detail, count ? 'Abrir' : '', open, count > 0);
    row.classList.add('weapon-row', 'capsule-row');
    row.style.setProperty('--type', '#d9a0ff');
    row.prepend(pathIcon(FAMILY_ICONS.capsule));
    return row;
  }

  // Bonus de la nave y resultado de todo lo que lleva
  shipRows() {
    const { game } = this;
    const { stats, progress, cargo } = game;
    const { role, tip } = perksOf(progress.ship);
    const worn = [...stats.quirks].filter((id) => id !== perksOf(progress.ship).quirk); // las que dan los artefactos
    const next = scoreFor(cargo.level + 1) - progress.score;
    const percent = (value) => `${Math.round(value * 100)}%`;
    const { DAMAGE_TYPES } = QFWorld;
    const table = [
      ['Casco', stats.health],
      ['Escudo', stats.shield],
      ['Blindaje por golpe', stats.armor],
      ['Energía', stats.energy],
      ['Recarga del escudo', percent(stats.shieldRegen)],
      ['Recarga de energía', percent(stats.energyRegen)],
      ['Velocidad', percent(stats.speed)],
      ['Cadencia', percent(1 / stats.cooldown)],
      ...Object.entries(DAMAGE_TYPES).map(([type, { name }]) => [`Daño: ${name.toLowerCase()}`, percent(stats.damageOf[type])]),
      ...Object.entries(DAMAGE_TYPES).map(([type, { name }]) => [`Resistencia: ${name.toLowerCase()}`, percent(stats.resist[type])])
    ];
    const list = node('dl', 'ship-table');
    table.forEach(([label, value]) => list.append(node('div', '', node('dt', '', label), node('dd', '', value))));
    return [
      this.menu.row(`${SHIPS[progress.ship].name}: ${role}`, tip),
      perkList(progress.ship),
      ...(worn.length ? [node('ul', 'perk-list', ...worn.map((id) => node('li', 'quirk', `★ ${quirkText(id)}`)))] : []),
      this.menu.note(`Nivel ${cargo.level}. Faltan ${next} puntos para el siguiente. Puedes usar artefactos hasta nivel ${maxArtifactLevel(cargo.level)}.`),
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
    this.onClose = null;
    document.getElementById('bookNext').addEventListener('click', () => this.close());
  }
  get isOpen() {
    return !this.screen.classList.contains('hidden');
  }
  static flagOf(planet) {
    return `visited_${planet.toLowerCase().split(' ')[0]}`; // "Asteria Prime" marca visited_asteria
  }
  // La primera vez: frases cortas mientras se vuela, sin frenar el juego. Solo el final ocupa la pantalla
  show(id, then = () => {}) {
    const { progress } = this.game;
    const page = PAGES[id];
    if (progress.pages.includes(id) || !page?.text) {
      then();
      return;
    }
    progress.pages.push(id);
    progress.save();
    if (!page.lines) {
      this.open(id, then);
      return;
    }
    then();
    this.narrate(page.lines);
  }
  narrate(lines) {
    clearTimeout(this.timer);
    const box = document.getElementById('narration');
    const [line, ...rest] = lines;
    if (!line || !this.game.gameStarted) {
      box.classList.add('hidden');
      return;
    }
    const { text, knocks } = typeof line === 'string' ? { text: line } : line;
    box.classList.add('hidden');
    this.timer = setTimeout(() => {
      box.textContent = text;
      box.classList.remove('hidden');
      if (knocks) {
        this.game.audioManager.push(0.35, 1.6);
        this.game.audioManager.playKnocks();
      }
      this.timer = setTimeout(() => this.narrate(rest), 1500 + text.length * 45);
    }, 450);
  }
  open(id, then = () => {}) {
    const { part, title, text } = PAGES[id];
    this.onClose = then;
    this.game.keys = {};
    this.game.setText('bookKicker', part ? `Parte ${part}. ${QFWorld.SYSTEMS[id].name}` : BOOK);
    this.game.setText('bookTitle', title);
    document.getElementById('bookText').replaceChildren(...text.map((line) => node('p', '', line)));
    document.getElementById('bookText').scrollTop = 0;
    this.game.setText('bookNext', id === 'prologue' ? 'Empezar el viaje' : id === 'ending' ? 'Cerrar el libro' : 'Seguir');
    this.screen.classList.remove('hidden');
    document.getElementById('bookNext').focus({ preventScroll: true });
  }
  close() {
    if (!this.isOpen) return;
    this.screen.classList.add('hidden');
    document.getElementById('bookNext').blur();
    const then = this.onClose;
    this.onClose = null;
    then?.();
  }
  textOf(planet) {
    const { text, later } = STORIES[planet];
    const { visited } = this.game.progress;
    const extra = Object.entries(later || {}).find(([name]) => visited.includes(Book.flagOf(name)));
    return extra ? [...text, extra[1]] : text;
  }
  get isFinished() {
    const { visited } = this.game.progress;
    return ['Trono Ion', 'Matriz Sarn'].every((name) => visited.includes(Book.flagOf(name)));
  }
  // Pestaña Diario: los capítulos leídos, por parte
  rows(menu) {
    const { visited, pages } = this.game.progress;
    const wasRead = (name) => visited.includes(Book.flagOf(name));
    const total = Object.keys(STORIES).length;
    const read = Object.keys(STORIES).filter(wasRead).length;
    const rows = [menu.note(`${BOOK}. Llevas ${read} de ${total} capítulos. Cada planeta que visitas agrega uno.`)];
    const chapter = (title, text) => {
      const item = node('details', 'chapter', node('summary', '', title), ...text.map((line) => node('p', '', line)));
      return item;
    };
    rows.push(chapter(PAGES.prologue.title, PAGES.prologue.text));
    Object.entries(QFWorld.SYSTEMS)
      .sort(([a], [b]) => PAGES[a].part - PAGES[b].part)
      .forEach(([id, { name, planets }]) => {
        const { part, title, text } = PAGES[id];
        const known = planets.filter((planet) => wasRead(planet.name));
        if (!known.length && !pages.includes(id)) return;
        rows.push(node('h3', 'chapter-part', `Parte ${part}. ${title}`));
        if (text) rows.push(chapter(`Llegada a ${name}`, text));
        known.forEach((planet) => rows.push(chapter(`${STORIES[planet.name].title} (${planet.name})`, this.textOf(planet.name))));
      });
    if (this.isFinished) rows.push(chapter(PAGES.ending.title, PAGES.ending.text));
    return rows;
  }
}
