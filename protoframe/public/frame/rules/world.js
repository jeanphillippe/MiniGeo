/*
 * El mundo de una partida: piezas, jugadores y reglas. Corre en el navegador al jugar solo y en el servidor al jugar en línea.
 * No sabe de qué trata el juego: las reglas las ponen los sistemas (systems.js) y los números, la ficha (game.js).
 * Un sistema es { id, start(world), step(world), commands: { nombre(world, player, ...datos) }, orders: { nombre(world, piece, order) },
 *   on: { killed(world, piece, by), spawned(world, piece) } }. Todo es opcional.
 */
import { Grid, gap, random } from './base.js';
import { Nav } from './nav.js';
import { NOBODY, WILD } from './game.js';
import { layMap } from './map.js';
import { SYSTEMS } from './systems.js';

const MOST_PIECES = 600;

export class World {
  // players: [{ id, name, team, color, isBot }]
  constructor(game, { seed = game.map.seed, players = [], level = 'normal' } = {}) {
    Object.assign(this, { game, level, rate: game.rate, dt: 1 / game.rate, tick: 0, over: null, wave: null });
    this.random = random(seed);
    [this.w, this.d] = game.map.size;
    this.nav = new Nav(this.w, this.d);
    this.grid = new Grid(this.w, this.d);
    this.pieces = new Map();
    this.nextId = 1;
    this.shots = [];
    this.nextShot = 1;
    this.events = []; // [nombre, x, z, ...datos]: lo que se ve y se oye. Ver match.js
    this.score = {};
    this.players = players.map((player, slot) => this.seat(player, slot));
    this.systems = [...game.systems.map((id) => SYSTEMS[id] ?? missing(id)), ...game.rules];
    this.commands = Object.assign({}, ...this.systems.map(({ commands }) => commands));
    this.orders = Object.assign({}, ...this.systems.map(({ orders }) => orders));
    layMap(this, players.length);
    this.run('start');
    this.refresh();
  }
  seat({ id, name, team, color, isBot = false }, slot) {
    return {
      id, slot, name, team, color, isBot,
      resources: { ...this.game.players.resources },
      boosts: {}, upgrades: {}, weapons: [], choices: null, owed: 0,
      used: 0, room: 0, xp: 0, level: 1, kills: 0, falls: 0, points: 0,
      lives: this.game.players.lives, unit: null, backAt: 0, isOut: false,
      input: { n: 0, x: 0, z: 0, aim: 0, fire: false, at: 0 }
    };
  }
  run(name, ...data) {
    for (const system of this.systems) system[name]?.(this, ...data);
  }
  tell(name, ...data) {
    for (const system of this.systems) system.on?.[name]?.(this, ...data);
  }

  // ---------- Un paso ----------
  step() {
    if (this.over) return;
    this.tick++;
    this.refresh();
    this.run('step');
    for (const piece of this.pieces.values()) {
      if (!piece.isDead) continue;
      this.pieces.delete(piece.id);
      if (piece.cells) this.nav.release(piece.cells, piece.id);
    }
  }
  refresh() {
    this.grid.fill(this.pieces.values());
  }
  command(player, name, ...data) {
    if (this.over || !Object.hasOwn(this.commands, name)) return;
    this.commands[name](this, player, ...data);
  }
  // Cada tantos segundos, repartido para que no caigan todas las piezas en el mismo paso
  every(secs, salt = 0) {
    return (this.tick + salt) % Math.max(1, Math.round(secs * this.rate)) === 0;
  }
  after(secs) {
    return this.tick + Math.round(secs * this.rate);
  }
  emit(name, x, z, ...data) {
    this.events.push([name, x, z, ...data]);
  }

  // ---------- Piezas ----------
  spawn(type, x, z, { team = NOBODY, owner = -1, r = 0, built = 1, tough = 1, by = null } = {}) {
    const def = this.game.units[type];
    if (!def || (this.pieces.size >= MOST_PIECES && !def.isBuilding)) return null;
    const id = this.nextId++;
    const piece = {
      id, type, def, team, owner, x, z, r,
      vx: 0, vz: 0, size: def.radius, foot: def.foot, cells: null,
      tough, // los de las oleadas aguantan más a medida que avanzan
      maxHp: 0, hp: 0, built, left: def.amount, born: this.tick,
      order: null, next: [], target: 0, arms: [], state: 0,
      load: 0, loadOf: null, queue: [], spent: 0, rally: null, safeUntil: 0, isDead: false
    };
    piece.maxHp = this.healthOf(piece);
    piece.hp = piece.maxHp * (built < 1 ? 0.1 : 1);
    if (def.weapon) piece.arms.push({ key: def.weapon, wait: 0 });
    if (def.foot) {
      piece.cells = this.nav.cellsOf(x, z, def.foot);
      this.nav.block(piece.cells, id);
    }
    this.pieces.set(id, piece);
    this.tell('spawned', piece, by);
    return piece;
  }
  // Un lugar libre cerca de x, z
  freeSpot(x, z, size = 0.5, from = 0) {
    for (let ring = from; ring < from + 12; ring += 0.7) {
      const count = Math.max(1, Math.ceil(ring * 5));
      const first = this.random() * Math.PI * 2;
      for (let i = 0; i < count; i++) {
        const angle = first + (i / count) * Math.PI * 2;
        const spot = { x: x + Math.sin(angle) * ring, z: z + Math.cos(angle) * ring };
        if (this.nav.isInside(spot.x, spot.z, size) && this.nav.isFree(spot.x, spot.z)) return spot;
      }
    }
    return { x, z };
  }
  get(id) {
    const piece = this.pieces.get(id);
    return piece && !piece.isDead ? piece : null;
  }
  ofTeam(team) {
    return [...this.pieces.values()].filter((piece) => piece.team === team && !piece.isDead);
  }
  isFoe(a, b) {
    return a.team !== b.team && a.team !== NOBODY && b.team !== NOBODY;
  }
  // La pieza más cercana que cumpla test, de borde a borde
  closest(from, reach, test) {
    let best = null;
    let least = reach;
    this.grid.near(from.x, from.z, reach + (from.size ?? 0), (piece) => {
      if (piece.isDead || piece === from) return;
      const far = gap({ size: 0, ...from }, piece);
      if (far < least && test(piece)) [best, least] = [piece, far];
    });
    return best;
  }

  // ---------- Números que cambian con las mejoras ----------
  // stat: damage, hp, speed, rate, range, area, count, gather, build, reach, armor
  boost(owner, stat, type = '') {
    const boosts = this.players[owner]?.boosts;
    if (!boosts) return 1;
    return (boosts[stat] ?? 1) * (boosts[`${stat}:${type}`] ?? 1);
  }
  extra(owner, stat) {
    return this.players[owner]?.boosts[`+${stat}`] ?? 0;
  }
  healthOf({ def, owner, type, tough }) {
    return Math.round(def.hp * tough * this.boost(owner, 'hp', type));
  }
  speedOf({ def, owner, type, haste, hasteUntil = 0, slow, slowUntil = 0 }) {
    return def.speed * this.boost(owner, 'speed', type) * (this.tick < hasteUntil ? haste : 1) * (this.tick < slowUntil ? slow : 1);
  }
  upgrade(player, key) {
    const { stat, times, plus, only, weapon, heal } = this.game.upgrades[key];
    player.upgrades[key] = (player.upgrades[key] ?? 0) + 1;
    if (stat) {
      const names = only ? [].concat(only).map((type) => `${stat}:${type}`) : [stat];
      names.forEach((name) => (player.boosts[name] = (player.boosts[name] ?? 1) * times));
      if (plus) player.boosts[`+${stat}`] = (player.boosts[`+${stat}`] ?? 0) + plus;
    }
    const unit = this.get(player.unit);
    if (weapon && !player.weapons.includes(weapon)) {
      player.weapons.push(weapon);
      unit?.arms.push({ key: weapon, wait: 0 });
    }
    if (stat === 'hp') {
      for (const piece of this.pieces.values()) {
        if (piece.owner !== player.slot) continue;
        const before = piece.maxHp;
        piece.maxHp = this.healthOf(piece);
        piece.hp += Math.max(0, piece.maxHp - before);
      }
    }
    if (heal && unit) unit.hp = Math.min(unit.maxHp, unit.hp + unit.maxHp * heal);
  }

  // ---------- Daño ----------
  // by: la pieza que pega, o null. Devuelve si la derribó
  hurt(piece, amount, by = null) {
    if (piece.isDead || piece.maxHp <= 0 || this.tick < piece.safeUntil || piece.def.pickup) return false;
    const armor = piece.def.armor + this.extra(piece.owner, 'armor');
    piece.hp -= Math.max(1, amount - armor);
    piece.hurtAt = this.tick;
    if (by) piece.hurtBy = by.id;
    if (piece.hp > 0) return false;
    this.kill(piece, by);
    return true;
  }
  kill(piece, by = null) {
    if (piece.isDead) return;
    piece.isDead = true;
    piece.hp = 0;
    this.emit('fall', piece.x, piece.z, this.game.types.indexOf(piece.type), piece.team, piece.id);
    const killer = this.players[by?.owner];
    if (killer && by.team !== piece.team && piece.team !== NOBODY) {
      killer.kills++;
      killer.points += piece.def.points;
      this.score[by.team] = (this.score[by.team] ?? 0) + piece.def.points;
    }
    this.tell('killed', piece, by);
  }
  finish(winner, reason = '') {
    this.over ??= { winner, reason, secs: Math.round(this.tick * this.dt) };
  }

  // ---------- Recursos ----------
  canPay(player, cost) {
    return Object.entries(cost ?? {}).every(([key, amount]) => (player.resources[key] ?? 0) >= amount);
  }
  pay(player, cost, sign = -1) {
    Object.entries(cost ?? {}).forEach(([key, amount]) => (player.resources[key] = (player.resources[key] ?? 0) + sign * amount));
  }
}

const missing = (id) => {
  throw new Error(`El sistema "${id}" no existe. Los que hay están en frame/rules/systems.js`);
};
export { NOBODY, WILD };
