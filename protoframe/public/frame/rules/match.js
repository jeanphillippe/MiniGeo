/*
 * Una partida: el mundo y lo que se le cuenta a cada jugador. Lo usan igual el navegador (jugar solo) y el servidor.
 * En cada mensaje va solo lo que cambió. Con niebla, a cada equipo se le manda solo lo que ve: así nadie puede espiar.
 *
 * Mensaje (t: 'f'): k paso · n piezas nuevas · m piezas que cambiaron · x las que ya no están · v lo que pasó · s estado general · y lo de uno
 *   pieza nueva: [id, tipo, equipo, dueño, x, z, giro, vida, vida máxima, estado, extra] · pieza que cambió: [id, x, z, giro, vida, estado, extra]
 *   estado: 0 quieta, 1 camina, 2 pelea, 3 trabaja · extra: menos de 0, obra a medias (milésimas); si no, lo que lleva o lo que le queda
 */
import { World } from './world.js';
import { Vision } from './vision.js';
import { needOf } from './waves.js';
import { costOf } from './economy.js';

const round = (value) => Math.round(value * 100) / 100;

export class Match {
  constructor(game, options) {
    this.game = game;
    this.world = new World(game, options);
    this.views = new Map(); // equipo (o 'all') -> lo último que se le contó
    this.hasFog = game.players.fog;
  }
  step() {
    this.world.step();
  }
  command(player, data) {
    if (Array.isArray(data) && typeof data[0] === 'string') this.world.command(player, ...data);
  }
  viewOf({ team }) {
    const key = this.hasFog ? team : 'all';
    if (!this.views.has(key)) this.views.set(key, { key, told: new Map(), vision: this.hasFog ? new Vision(this.world.w, this.world.d) : null });
    return this.views.get(key);
  }

  // ---------- Contar ----------
  encode(piece) {
    const { id, x, z, r, hp, state, built, load, left, def } = piece;
    const extra = built < 1 ? -Math.ceil((1 - built) * 1000) : def.amount > 0 ? Math.ceil(left) : Math.round(load);
    return [id, round(x), round(z), round(r), Math.ceil(hp), state, extra];
  }
  whole(piece, [id, x, z, r, hp, state, extra]) {
    return [id, this.game.types.indexOf(piece.type), piece.team, piece.owner, x, z, r, hp, piece.maxHp, state, extra];
  }
  // Novedades para cada equipo. Se llama una vez por envío
  frames() {
    const { world } = this;
    const events = world.events;
    world.events = [];
    const shared = this.shared();
    const isNews = shared !== this.lastShared;
    this.lastShared = shared;
    const frames = new Map();
    for (const view of this.views.values()) {
      const frame = this.changes(view);
      if (events.length) frame.v = view.vision ? events.filter((event) => this.hears(view, event)) : events;
      if (isNews) frame.s = JSON.parse(shared);
      frames.set(view.key, frame);
    }
    return frames;
  }
  hears(view, [, x, z]) {
    return (x === 0 && z === 0) || view.vision.sees(x, z);
  }
  changes({ key, told, vision }) {
    const { world } = this;
    const [n, m, x] = [[], [], []];
    if (vision) {
      vision.look([...world.pieces.values()].filter((piece) => piece.team === key && !piece.isDead).map((piece) => ({ x: piece.x, z: piece.z, sight: piece.built < 1 ? 2 : piece.def.sight })));
    }
    const isSeen = (piece) => !vision || piece.team === key || piece.team === -1 || vision.sees(piece.x, piece.z);
    for (const piece of world.pieces.values()) {
      if (piece.isDead) continue;
      const before = told.get(piece.id);
      if (!isSeen(piece)) {
        // Un edificio que ya se vio queda como se lo recuerda. Lo que se mueve desaparece
        if (before && !piece.def.isBuilding) {
          told.delete(piece.id);
          x.push(piece.id);
        }
        continue;
      }
      const data = this.encode(piece);
      const text = data.join();
      if (!before || before.max !== piece.maxHp) n.push(this.whole(piece, data));
      else if (before.text !== text) m.push(data);
      else continue;
      told.set(piece.id, { text, max: piece.maxHp, x: piece.x, z: piece.z, isMine: piece.team === key || piece.team === -1 });
    }
    for (const [id, before] of told) {
      const piece = world.pieces.get(id);
      if (piece && !piece.isDead) continue;
      if (vision && !before.isMine && !vision.sees(before.x, before.z)) continue; // cayó sin que nadie lo viera
      told.delete(id);
      x.push(id);
    }
    return { t: 'f', k: world.tick, ...(n.length && { n }), ...(m.length && { m }), ...(x.length && { x }) };
  }
  // Lo que es igual para todos
  shared() {
    const { world } = this;
    const { wave } = world;
    return JSON.stringify({
      p: world.players.map(({ slot, name, team, color, isBot, kills, falls, points, level, isOut, lives, unit, left }) => [slot, name, team, color, isBot ? 1 : 0, kills, falls, points, level, isOut ? 1 : 0, lives, unit ?? 0, left ? 1 : 0]),
      score: world.score,
      ...(wave && { wave: [wave.n, wave.isOpen ? 0 : Math.ceil(wave.left / world.rate), wave.isOpen ? wave.alive + wave.toCome.length : 0] }),
      ...(world.over && { over: world.over })
    });
  }
  // Lo que solo ve cada uno. Devuelve null si no cambió
  own(player, isForced = false) {
    const { world, game } = this;
    const { input } = player;
    const unit = world.get(player.unit);
    const queues = {};
    for (const piece of world.pieces.values()) {
      if (piece.owner !== player.slot || piece.isDead || (!piece.queue.length && !piece.rally)) continue;
      const time = game.units[piece.queue[0]]?.time ?? game.upgrades[piece.queue[0]]?.time ?? 1;
      queues[piece.id] = [piece.queue, Math.round((piece.spent / time) * 100), piece.isFull ? 1 : 0, piece.rally ? [round(piece.rally.x), round(piece.rally.z)] : 0];
    }
    const info = {
      res: Object.fromEntries(Object.entries(player.resources).map(([key, amount]) => [key, Math.floor(amount)])),
      used: player.used, room: player.room,
      xp: Math.floor(player.xp), need: needOf(game, player.level), level: player.level,
      pick: player.choices, more: player.owed, ups: player.upgrades, guns: player.weapons,
      unit: player.unit ?? 0, lives: player.lives, out: player.isOut ? 1 : 0,
      back: player.backAt ? Math.ceil((player.backAt - world.tick) / world.rate) : 0,
      q: queues,
      cost: Object.fromEntries(Object.keys(game.upgrades).filter((key) => game.upgrades[key].cost && player.upgrades[key]).map((key) => [key, costOf(world, player, key)])),
      speed: unit ? round(world.speedOf(unit) / (unit.def.speed || 1)) : 1,
      ...(unit?.def.dash && { dash: Math.max(0, Math.ceil(((unit.dashAt ?? 0) - world.tick) / world.rate)) })
    };
    const text = JSON.stringify(info);
    const isSame = text === player.told;
    player.told = text;
    // ack: hasta qué paso del navegador se aplicó lo que mandó
    const ack = input.n ? [input.n + world.tick - input.at] : null;
    if (ack && unit) ack.push(round(unit.x), round(unit.z), round(unit.vx), round(unit.vz), Math.round(unit.r * 1000) / 1000);
    return { ...(ack && { a: ack }), ...((!isSame || isForced) && { y: info }) };
  }
  // Todo, para quien recién entra o vuelve
  hello(player) {
    const view = this.viewOf(player);
    if (!view.told.size) this.changes(view);
    const n = [];
    for (const [id] of view.told) {
      const piece = this.world.pieces.get(id);
      if (piece && !piece.isDead) n.push(this.whole(piece, this.encode(piece)));
    }
    return { t: 'f', k: this.world.tick, n, isAll: 1, s: JSON.parse(this.shared()), ...this.own(player, true) };
  }
}
