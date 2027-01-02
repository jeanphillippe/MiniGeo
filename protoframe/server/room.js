/*
 * Una sala: la espera, la partida y el final. El mundo corre aquí: los navegadores mandan órdenes y reciben lo que cambió.
 * Así nadie puede darse recursos ni vida tocando su propio juego.
 */
import { DurableObject } from 'cloudflare:workers';
import { Match } from '../public/frame/rules/match.js';
import { games } from './games.js';
import { CLOSE, cleanName, parse } from './tools.js';

const SEND_MS = 100; // cada cuánto se cuenta lo que cambió
const IDLE_MS = 3 * 60 * 1000; // sin mensajes durante este tiempo, se corta
const KEEP_MS = 45 * 1000; // cuánto se guarda el lugar de quien se desconectó en plena partida
const PER_SECOND = 25; // mensajes por persona
const MOST_COMMANDS = 20; // órdenes en cada mensaje
const BOTS = ['Ombú', 'Chimango', 'Piche', 'Jarilla', 'Médano', 'Tero', 'Alpataco', 'Mara'];

export class Room extends DurableObject {
  constructor(ctx, env) {
    super(ctx, env);
    this.people = new Map(); // conexión -> persona
    this.reset();
  }
  reset() {
    clearInterval(this.loop);
    this.loop = null;
    this.match = null;
    this.phase = 'lobby'; // lobby · play · over
    this.deadline = 0;
  }
  get joined() {
    return [...this.people.values()].filter(({ key }) => key);
  }

  fetch(request) {
    const { searchParams } = new URL(request.url);
    this.game = games.get(searchParams.get('game'));
    this.name = searchParams.get('room').toUpperCase();
    this.isPublic = this.name.startsWith('P-'); // las que arma el Hub
    const { 0: client, 1: socket } = new WebSocketPair();
    socket.accept();
    const person = { socket, id: crypto.randomUUID().slice(0, 8), key: '', name: '', player: null, seen: Date.now(), since: 0, count: 0 };
    this.people.set(socket, person);
    socket.addEventListener('message', ({ data }) => this.receive(person, data));
    const leave = () => this.leave(person);
    socket.addEventListener('close', leave);
    socket.addEventListener('error', leave);
    this.timer ??= setInterval(() => this.tick(), 500);
    return new Response(null, { status: 101, webSocket: client });
  }

  // ---------- Mensajes ----------
  receive(person, data) {
    const now = Date.now();
    person.seen = now;
    if (now - person.since > 1000) Object.assign(person, { since: now, count: 0 });
    if (++person.count > PER_SECOND) {
      this.close(person, CLOSE.abuse, 'Demasiados mensajes');
      return;
    }
    const message = parse(data, 6000);
    if (!message) return;
    if (message.t === 'join') this.join(person, message);
    else if (message.t === 'go' && this.canGo(person)) this.start();
    else if (message.t === 'c' && this.phase === 'play' && person.player && Array.isArray(message.l)) {
      message.l.slice(0, MOST_COMMANDS).forEach((command) => {
        try {
          this.match.command(person.player, command);
        } catch (error) {
          console.error('Orden que no se pudo cumplir', JSON.stringify(command).slice(0, 200), error);
        }
      });
    }
  }
  join(person, { key, name }) {
    if (person.key || typeof key !== 'string' || !/^[\w-]{8,40}$/.test(key)) return;
    const { players } = this.game;
    // Vuelve a su lugar
    const seat = this.phase === 'play' && this.match.world.players.find((player) => player.key === key);
    if (seat) {
      this.joined.filter((other) => other.key === key).forEach((other) => this.close(other, CLOSE.error, 'Entró en otra ventana'));
      Object.assign(person, { key, name: seat.name, player: seat });
      Object.assign(seat, { left: 0, isBot: false });
      this.greet(person);
      return;
    }
    const isOpen = players.start === 'open';
    if ((this.phase !== 'lobby' && !isOpen) || this.joined.length >= players.max) {
      this.close(person, CLOSE.full, 'Sala llena');
      return;
    }
    const taken = this.joined.map((other) => other.name);
    let free = cleanName(name) || 'Jugador';
    for (let i = 2; taken.includes(free); i++) free = `${cleanName(name).slice(0, 13) || 'Jugador'} ${i}`;
    Object.assign(person, { key, name: free });
    if (this.phase === 'play') {
      this.enter(person);
      return;
    }
    const count = this.joined.length;
    const wait = players.wait * 1000;
    // La cuenta corre desde que entra el primero. Quien llega sobre la hora alcanza a ver la sala
    if (count === 1) this.deadline = this.min === 1 ? Date.now() + wait : 0;
    else this.deadline = this.deadline ? Math.max(this.deadline, Date.now() + 5000) : Date.now() + wait;
    if (count >= players.max || (isOpen && count >= this.min)) this.start();
    else this.showLobby();
    this.report();
  }
  // Con cuántas personas se puede empezar. Si los lugares se completan solos, o si es todos contra la máquina, alcanza con una
  get min() {
    const { fill, sides } = this.game.players;
    return fill || sides === 'coop' ? 1 : 2;
  }
  canGo(person) {
    return Boolean(person.key) && this.phase === 'lobby' && this.joined.length >= this.min;
  }
  showLobby() {
    const list = this.joined.map(({ id, name }) => ({ id, name }));
    const left = this.deadline ? Math.max(0, Math.round((this.deadline - Date.now()) / 1000)) : -1;
    const { max, fill } = this.game.players;
    this.joined.forEach((person) => this.send(person, { t: 'lobby', id: person.id, list, left, max, min: this.min, fill, isPublic: this.isPublic, canGo: this.canGo(person) }));
  }

  // ---------- Partida ----------
  start() {
    const { players } = this.game;
    const list = this.joined;
    const seats = list.map(({ id, key, name }) => ({ id, key, name, isBot: false }));
    if (players.fill) while (seats.length < players.max) seats.push({ id: `bot${seats.length}`, name: BOTS[seats.length % BOTS.length], isBot: true });
    // Se mezclan, así los equipos no salen siempre iguales. La diferencia nunca pasa de 1
    const mixed = players.sides === 'coop' ? seats : seats.map((seat) => [Math.random() - (seat.isBot ? 0 : 1), seat]).sort((a, b) => a[0] - b[0]).map(([, seat]) => seat);
    mixed.forEach((seat, i) => Object.assign(seat, { team: players.sides === 'coop' ? 0 : players.sides === 'teams' ? i % 2 : i, color: players.sides === 'teams' ? i % 2 : i }));
    const { map } = this.game;
    this.match = new Match(this.game, { players: mixed, seed: map.isFixed === false ? Math.floor(Math.random() * 1e9) : map.seed });
    const { world } = this.match;
    world.players.forEach((player, i) => (player.key = mixed[i].key ?? ''));
    this.phase = 'play';
    this.began = Date.now();
    this.sentAt = 0;
    list.forEach((person) => {
      person.player = world.players.find(({ key }) => key === person.key);
      this.greet(person);
    });
    this.loop = setInterval(() => this.advance(), 1000 / this.game.rate);
    this.report();
  }
  // Alguien entra con la partida empezada (players.start: 'open')
  enter(person) {
    const { world } = this.match;
    const { sides, max } = this.game.players;
    const seat = world.players.find((player) => player.isBot && !player.key) ?? (world.players.length < max ? null : world.players.find(({ left }) => left));
    let player = seat;
    if (!player) {
      const slot = world.players.length;
      const count = (team) => world.players.filter((other) => other.team === team).length;
      const team = sides === 'coop' ? 0 : sides === 'teams' ? (count(0) <= count(1) ? 0 : 1) : slot;
      player = world.seat({ id: person.id, team, color: sides === 'teams' ? team : slot }, slot);
      world.players.push(player);
      if (this.game.controls === 'pilot') player.backAt = world.tick + 1;
    }
    Object.assign(player, { key: person.key, name: person.name, isBot: false, left: 0, isOut: false });
    person.player = player;
    this.greet(person);
    this.report();
  }
  greet(person) {
    this.match.viewOf(person.player);
    this.send(person, { t: 'go', slot: person.player.slot, frame: this.match.hello(person.player) });
  }
  advance() {
    if (this.phase !== 'play') return;
    const { world } = this.match;
    const goal = Math.floor(((Date.now() - this.began) / 1000) * this.game.rate);
    // Si el servidor estuvo detenido no recupera más de un segundo
    if (goal - world.tick > this.game.rate) this.began += ((goal - world.tick - this.game.rate) * 1000) / this.game.rate;
    for (let i = 0; world.tick < goal && i < this.game.rate && !world.over; i++) this.match.step();
    const now = Date.now();
    if (now - this.sentAt < SEND_MS - 5 && !world.over) return;
    this.sentAt = now;
    const frames = this.match.frames();
    this.joined.forEach((person) => {
      if (!person.player) return;
      const frame = frames.get(this.match.viewOf(person.player).key);
      this.send(person, { ...frame, ...this.match.own(person.player) });
    });
    if (world.over) this.end();
  }
  end() {
    this.phase = 'over';
    clearInterval(this.loop);
    this.joined.forEach((person) => this.close(person, CLOSE.over, 'Fin'));
    this.reset();
    this.report();
  }

  // ---------- Entradas y salidas ----------
  tick() {
    const now = Date.now();
    for (const person of this.people.values()) if (now - person.seen > IDLE_MS) this.close(person, CLOSE.idle, 'Inactivo');
    if (this.phase === 'lobby' && this.deadline && now >= this.deadline) {
      if (this.joined.length >= this.min) this.start();
      else this.deadline = 0;
    }
    if (this.phase !== 'play') return;
    const { world } = this.match;
    world.players.forEach((player) => {
      if (!player.left || now - player.left < KEEP_MS) return;
      player.left = 0;
      player.key = '';
      this.replace(player);
    });
    if (now - (this.reportedAt ?? 0) > 60000) this.report();
  }
  // Se fue y no volvió: sigue un automático, o sale del juego
  replace(player) {
    const { world } = this.match;
    const { sides, fill } = this.game.players;
    if (this.game.systems.includes('rivals') && (fill || sides !== 'coop')) {
      player.isBot = true;
      return;
    }
    player.isOut = true;
    const unit = world.get(player.unit);
    if (unit) world.kill(unit);
  }
  leave(person) {
    if (!this.people.delete(person.socket)) return;
    if (this.phase === 'play' && person.player) {
      person.player.left = Date.now();
      person.player.input = { ...person.player.input, x: 0, z: 0, fire: false };
    }
    if (this.phase === 'lobby' && person.key) {
      if (this.joined.length < this.min) this.deadline = 0;
      this.showLobby();
    }
    if (this.people.size) {
      if (person.key) this.report();
      return;
    }
    // Sin nadie, se apaga todo: una sala abierta gasta cupo aunque esté vacía
    if (this.phase === 'play') {
      this.stopping ??= setTimeout(() => {
        this.stopping = null;
        if (!this.people.size) this.shut();
      }, 20000);
    } else this.shut();
  }
  shut() {
    clearInterval(this.timer);
    this.timer = null;
    this.reset();
    this.report();
  }
  close(person, code, reason) {
    try {
      person.socket.close(code, reason);
    } catch {
      // ya estaba cerrada
    }
    this.leave(person);
  }
  send(person, message) {
    try {
      person.socket.send(JSON.stringify(message));
    } catch {
      // el evento close de esa conexión la saca de la lista
    }
  }
  // Le cuenta al Hub cuánto lugar queda
  report() {
    if (!this.isPublic) return;
    this.reportedAt = Date.now();
    const { max, start } = this.game.players;
    const isOpen = this.phase === 'lobby' || (this.phase === 'play' && start === 'open');
    const hub = this.env.HUB.get(this.env.HUB.idFromName('hub'));
    this.ctx.waitUntil(hub.report(this.game.id, this.name, this.joined.length, max, isOpen).catch(() => {}));
  }
}
