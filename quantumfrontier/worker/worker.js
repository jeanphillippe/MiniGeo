// Servidor multijugador de Quantum Frontier.
// Un Durable Object por sala y sistema solar: reenvía las naves y controla la vida de los enemigos y jefes (Room).
// Las salas del Deathmatch (Duel) y de Oleada (Waves) usan la misma clase, cada una con su propia lógica.
import { DurableObject } from 'cloudflare:workers';
import '../assets/world.js'; // el mismo mundo que usa el juego en modo solo

const { World, SYSTEMS, SIDES, TYPE_LIST, ADMIN_KEY, secretOf } = globalThis.QFWorld;
const STEP = 1000 / 60;
const EPOCH = Date.UTC(2026, 11, 1); // debe coincidir con NetClient.worldTicks()
const TICK_MS = 100; // cada cuánto se envía el estado de los enemigos
const MAX_STEPS = 60; // si el servidor estuvo detenido no recupera más de un segundo
const HIT_RANGE = 240; // distancia máxima a la que un jugador puede dañar: alcanza para los misiles, las minas que quedaron atrás y el Juicio Ion
const MAX_DAMAGE_PER_SECOND = 5e7; // por jugador, sumando todos los enemigos. Alcanza para un piloto de nivel 150 con sus mejores artefactos

const TEST_MS = 6 * 60 * 60 * 1000; // el modo de prueba se apaga solo a las 6 horas

const MAX_PLAYERS = 12;
const MAX_WITH_GROUP = 18; // para no separar a un grupo, quien tiene un compañero adentro puede pasarse del límite
const MAX_MESSAGES_PER_SECOND = 20;
const IDLE_MS = 2 * 60 * 1000; // sin mensajes durante este tiempo, se corta la conexión
const MAX_MESSAGE_LENGTH = 2500;

// Códigos de cierre que entiende el cliente
const CLOSE_IDLE = 4000;
const CLOSE_FULL = 4001;
const CLOSE_ABUSE = 4002;
const CLOSE_QUOTA = 4003; // se terminó el cupo gratis del día
const CLOSE_ERROR = 4004;

const number = (value, min, max) => (Number.isFinite(value) ? Math.min(max, Math.max(min, value)) : 0);

const cleanUser = (value) => (/^qf_[a-f0-9]{8,40}$/.test(value) ? value : '');
const cleanName = (value) => (typeof value === 'string' ? value.replace(/[^\p{L}\p{N} _-]/gu, '').slice(0, 20) : '');
const cleanShip = (value) => (/^[a-z]{1,20}$/.test(value) ? value : 'player');

const readSystem = (request) => new URL(request.url).searchParams.get('system') || 'helios';

// k: daño [enemigo, cantidad, tipo, daño continuo] · p: rayo tractor [enemigo, distancia] · m: paralizados por el EMP
function applyActions(world, player, { k, p, m }, players) {
  const { x, z, h } = player.state;
  if (h === 0) return;
  const list = (value) => (Array.isArray(value) ? value.slice(0, 60) : []);
  const reachable = (id) => {
    const enemy = world.enemies[id];
    return enemy && enemy.hp > 0 && world.gap(enemy, { x, z }) < HIT_RANGE;
  };
  list(m).forEach((id) => {
    if (reachable(id)) world.disable(id, 300);
  });
  list(p).forEach((item) => {
    if (Array.isArray(item) && reachable(item[0])) world.pull(item[0], x, z, number(item[1], 0, 15));
  });
  list(k).forEach((item) => {
    if (!Array.isArray(item) || !reachable(item[0])) return;
    const damage = number(item[1], 0, player.damageLeft);
    const dot = number(item[3], 0, player.damageLeft - damage);
    player.damageLeft -= damage + dot;
    const type = TYPE_LIST[item[2]] ?? 'kinetic';
    world.hit(item[0], damage, player.id, { type, dot, players });
  });
}

// Golpes a otros jugadores en el espacio abierto. Los ids de jugador son texto; los de los enemigos, números (applyActions).
// Los dos tienen que estar en el modo de prueba y fuera de las zonas seguras. El que recibe se descuenta la vida y revisa si son del mismo grupo
function relayHits(world, player, { k, p, m }, find, send) {
  if (!player.isOpen || player.state.h === 0 || world.isSafe(player.state.x, player.state.z)) return;
  const list = (value) => (Array.isArray(value) ? value.slice(0, 60) : []);
  const victimOf = (id) => {
    const other = typeof id === 'string' && id !== player.id ? find(id) : null;
    if (!other?.isOpen || other.state.h === 0 || world.isSafe(other.state.x, other.state.z)) return null;
    return world.gap(other.state, player.state) < HIT_RANGE ? other : null;
  };
  list(m).forEach((id) => send(victimOf(id), { t: 'stun', from: player.id }));
  list(p).forEach((item) => {
    if (Array.isArray(item)) send(victimOf(item[0]), pullOf(player, player.state, item));
  });
  list(k).forEach((item) => {
    if (Array.isArray(item)) send(victimOf(item[0]), hitOf(player, item));
  });
}
const hitOf = (player, [, damage, type, dot]) => ({ t: 'hit', from: player.id, d: Math.round(number(damage, 0, 1e8)), y: number(type, 0, 20), o: Math.round(number(dot, 0, 1e8)) });
const pullOf = (player, { x, z }, [, amount]) => ({ t: 'pull', from: player.id, x, z, a: number(amount, 0, 15) });

export class Room extends DurableObject {
  players = new Map(); // socket -> jugador
  timer = null;
  loop = null;
  world = null;

  party = null; // Deathmatch u Oleada

  async fetch(request) {
    const url = new URL(request.url);
    if (request.headers.get('Upgrade') !== 'websocket') return this.internal(request, url);
    const mode = url.searchParams.get('mode');
    if (Object.hasOwn(MODES, mode)) return (this.party ??= new MODES[mode](this.env)).fetch();
    this.world ??= new World(readSystem(request));
    this.name = roomName(url);
    const { 0: client, 1: ws } = new WebSocketPair();
    ws.accept();
    if (this.players.size >= (this.hasMate(request) ? MAX_WITH_GROUP : MAX_PLAYERS)) {
      ws.close(CLOSE_FULL, 'Sala llena');
      return new Response(null, { status: 101, webSocket: client });
    }
    const player = {
      id: crypto.randomUUID().slice(0, 8),
      joined: false,
      state: { x: 0, z: 0, r: 0, h: 0 },
      hidden: false, // aterrizado o camuflado: los enemigos no lo atacan
      isOpen: false, // está en el modo de prueba: otros jugadores lo pueden dañar
      friend: null, // bando de Vharok que no lo ataca, mientras lleva una de sus crías
      damageLeft: MAX_DAMAGE_PER_SECOND,
      ship: 'player',
      user: '',
      name: '',
      lastSeen: Date.now(),
      lastNotice: 0,
      windowStart: 0,
      messages: 0
    };
    this.players.set(ws, player);
    this.timer ??= setInterval(() => this.closeIdle(), 30000);

    ws.addEventListener('message', (event) => this.receive(ws, player, event.data));
    const leave = () => this.leave(ws);
    ws.addEventListener('close', leave);
    ws.addEventListener('error', leave);
    return new Response(null, { status: 101, webSocket: client });
  }

  // ---------- QF TEST MODE ----------
  // Pedidos de adentro del servidor: desde afuera solo se llega aquí por status(). La sala 'estado' guarda hasta cuándo está encendido y en qué
  // salas hay gente probando, para avisarles al apagarlo. Contesta cuántos milisegundos le quedan
  async internal(request, { pathname }) {
    if (pathname === '/over') {
      this.endTest();
      return Response.json({});
    }
    const { storage } = this.ctx;
    this.testUntil ??= (await storage.get('test')) ?? 0;
    this.testRooms ??= new Set((await storage.get('rooms')) ?? []);
    if (request.method === 'POST') {
      const { on, room } = await request.json();
      if (room) this.testRooms.add(room);
      else this.testUntil = on ? Date.now() + TEST_MS : 0;
      const rooms = [...this.testRooms];
      if (!room && !on) this.testRooms.clear();
      await storage.put({ test: this.testUntil, rooms: [...this.testRooms] });
      if (!room && !on) await Promise.allSettled(rooms.map((name) => ask(this.env, name, '/over')));
    }
    return Response.json({ test: Math.max(0, this.testUntil - Date.now()) });
  }
  // Entró el primero que está probando: la sala se anota. Si mientras tanto se apagó, se entera ahora
  async enlist() {
    if (this.isListed) return;
    this.isListed = true;
    try {
      const { test } = await (await ask(this.env, 'estado', '/', { room: this.name })).json();
      if (!test) this.endTest();
    } catch {
      this.isListed = false; // se vuelve a intentar con el próximo mensaje
    }
  }
  endTest() {
    this.isListed = false;
    this.players.forEach((player) => (player.isOpen = false));
    this.broadcast({ t: 'test' });
  }

  hasMate(request) {
    const mates = (new URL(request.url).searchParams.get('with') || '').split(',').slice(0, 5).filter(Boolean);
    return [...this.players.values()].some(({ user }) => user && mates.includes(user));
  }

  receive(ws, player, data) {
    const now = Date.now();
    player.lastSeen = now;
    if (now - player.windowStart > 1000) {
      player.windowStart = now;
      player.messages = 0;
      player.damageLeft = MAX_DAMAGE_PER_SECOND;
    }
    if (++player.messages > MAX_MESSAGES_PER_SECOND) {
      this.close(ws, CLOSE_ABUSE, 'Demasiados mensajes');
      return;
    }
    if (typeof data !== 'string' || data.length > MAX_MESSAGE_LENGTH) return;
    let msg;
    try {
      msg = JSON.parse(data);
    } catch {
      return;
    }
    if (!msg || typeof msg !== 'object') return;
    const state = {
      x: number(msg.x, -2000, 2000),
      z: number(msg.z, -2000, 2000),
      r: number(msg.r, -10, 10),
      h: number(msg.h, 0, 1000)
    };

    if (msg.t === 'join' && !player.joined) {
      player.joined = true;
      Object.assign(player, { state, hidden: msg.l === 1, isOpen: msg.v === 1 });
      player.ship = cleanShip(msg.ship);
      const others = [...this.players.values()].filter((p) => p.joined && p !== player);
      this.startLoop();
      const players = others.map((p) => this.describe(p));
      ws.send(
        JSON.stringify({
          t: 'hi',
          id: player.id,
          now,
          players,
          w: this.world.packAll(),
          g: this.world.packPatrol(false)
        })
      );
      this.broadcast({ t: 'join', p: this.describe(player) }, ws);
      if (player.isOpen) this.enlist();
    } else if (msg.t === 'me' && player.joined) {
      // Nombre e id del chat, para mostrar sobre la nave y reconocer al grupo
      player.user = cleanUser(msg.u);
      player.name = cleanName(msg.n);
      this.broadcast({ t: 'me', id: player.id, u: player.user, n: player.name }, ws);
    } else if (msg.t === 'c' && player.joined) {
      // Escribió en el chat o cambió su grupo: los demás consultan el chat ahora
      if (now - player.lastNotice < 500) return;
      player.lastNotice = now;
      this.broadcast({ t: 'c' }, ws);
    } else if (msg.t === 's' && player.joined) {
      player.state = state;
      player.hidden = msg.l === 1;
      player.isOpen = msg.v === 1;
      if (player.isOpen) this.enlist();
      player.friend = Object.hasOwn(SIDES, msg.b ?? '') ? msg.b : null;
      applyActions(this.world, player, msg, this.joined().length);
      const find = (id) => this.joined().find((other) => other.id === id);
      relayHits(this.world, player, msg, find, (other, message) => other && this.send(other, message));
      const c = Math.round(number(msg.c, 0, 1e12)); // hora de quien envía, para medir cómo varía la señal
      this.broadcast({ t: 's', id: player.id, ...state, l: player.hidden ? 1 : 0, v: player.isOpen ? 1 : 0, f: Math.floor(number(msg.f, 0, 99)), c }, ws);
    } else if (msg.t === 'fell' && player.joined && player.isOpen) {
      // Lo derribó otro jugador
      const killer = [...this.players.values()].find(({ id }) => id === msg.by);
      if (killer) this.broadcast({ t: 'fell', id: player.id, by: killer.id }, ws);
    }
  }

  joined() {
    return [...this.players.values()].filter((player) => player.joined);
  }

  // El mundo solo corre mientras hay alguien jugando
  startLoop() {
    if (this.loop) return;
    this.world.ticks = Math.floor((Date.now() - EPOCH) / STEP);
    this.world.updateOrbits();
    this.loop = setInterval(() => this.stepWorld(), TICK_MS);
  }

  stepWorld() {
    const { world } = this;
    const now = Math.floor((Date.now() - EPOCH) / STEP);
    if (now - world.ticks > MAX_STEPS) world.ticks = now - MAX_STEPS;
    const targets = this.joined().map(({ id, state, hidden, friend }) => ({
      id,
      x: state.x,
      z: state.z,
      active: state.h > 0 && !hidden,
      friend
    }));
    while (world.ticks < now) world.step(targets);
    const e = world.packChanges();
    const g = world.packPatrol();
    const v = world.takeEvents();
    if (e.length || g.length || v.length) this.broadcast({ t: 'w', e, g, v });
  }

  describe(player) {
    return { id: player.id, ship: player.ship, u: player.user, n: player.name, l: player.hidden ? 1 : 0, v: player.isOpen ? 1 : 0, ...player.state };
  }

  send(player, message) {
    for (const [ws, other] of this.players) {
      if (other !== player) continue;
      try {
        ws.send(JSON.stringify(message));
      } catch {
        // el evento close de ese socket lo saca de la lista
      }
    }
  }

  broadcast(message, except) {
    const data = JSON.stringify(message);
    for (const [ws, player] of this.players) {
      if (ws === except || !player.joined) continue;
      try {
        ws.send(data);
      } catch {
        // el evento close de ese socket lo saca de la lista
      }
    }
  }

  close(ws, code, reason) {
    try {
      ws.close(code, reason);
    } catch {}
    this.leave(ws);
  }

  leave(ws) {
    const player = this.players.get(ws);
    if (!player) return;
    this.players.delete(ws);
    if (player.joined) this.broadcast({ t: 'bye', id: player.id });
    if (this.players.size === 0) {
      clearInterval(this.timer);
      clearInterval(this.loop);
      this.timer = this.loop = null;
    }
  }

  closeIdle() {
    const limit = Date.now() - IDLE_MS;
    for (const [ws, player] of this.players) {
      if (player.lastSeen < limit) this.close(ws, CLOSE_IDLE, 'Inactivo');
    }
  }
}

// ---------- Deathmatch y Oleada ----------
const PARTY = {
  size: 6,
  wait: 60, // segundos hasta empezar sin estar llena, si hay al menos 2
  idle: 45000
};

// La sala de espera y las conexiones. Cada modo agrega begin (empieza), act (un mensaje en plena partida), step y gone (alguien se fue)
class Party {
  constructor(env) {
    this.wait = (Number(env.DM_WAIT) || PARTY.wait) * 1000; // DM_WAIT y DM_SECS solo se usan para probar
    this.players = new Map(); // socket -> jugador
    this.timer = null;
    this.reset();
  }
  reset() {
    this.phase = 'lobby';
    this.deadline = 0;
    this.roster = [];
  }
  get joined() {
    return [...this.players.values()].filter((player) => player.joined);
  }

  fetch() {
    const { 0: client, 1: ws } = new WebSocketPair();
    ws.accept();
    const answer = new Response(null, { status: 101, webSocket: client });
    if (this.phase !== 'lobby' || this.players.size >= PARTY.size) {
      ws.close(CLOSE_FULL, 'Sala ocupada');
      return answer;
    }
    const id = crypto.randomUUID().slice(0, 8);
    const player = { ws, id, joined: false, alive: true, k: 0, d: 0, lastSeen: Date.now(), windowStart: 0, messages: 0 };
    this.players.set(ws, player);
    this.timer ??= setInterval(() => this.tick(), 250);
    ws.addEventListener('message', (event) => this.receive(player, event.data));
    const leave = () => this.leave(ws);
    ws.addEventListener('close', leave);
    ws.addEventListener('error', leave);
    return answer;
  }

  receive(player, data) {
    const now = Date.now();
    player.lastSeen = now;
    if (now - player.windowStart > 1000) Object.assign(player, { windowStart: now, messages: 0, damageLeft: MAX_DAMAGE_PER_SECOND });
    if (++player.messages > MAX_MESSAGES_PER_SECOND) {
      this.close(player.ws, CLOSE_ABUSE, 'Demasiados mensajes');
      return;
    }
    if (typeof data !== 'string' || data.length > MAX_MESSAGE_LENGTH) return;
    let msg;
    try {
      msg = JSON.parse(data);
    } catch {
      return;
    }
    if (!msg || typeof msg !== 'object') return;
    if (msg.t === 'join') this.join(player, msg);
    else if (this.phase === 'play' && player.joined) this.act(player, msg, now);
    else if (msg.t === 'go' && this.canRush && player.joined && this.phase === 'lobby' && this.joined.length > 1) this.start();
  }

  join(player, msg) {
    if (player.joined || this.phase !== 'lobby') return;
    const now = Date.now();
    Object.assign(player, { joined: true, ship: cleanShip(msg.ship), u: cleanUser(msg.u), n: cleanName(msg.n) || `Piloto ${100 + Math.floor(Math.random() * 900)}` });
    const count = this.joined.length;
    // El minuto corre desde que entra el primero. Quien llega sobre la hora alcanza a ver la sala
    this.deadline = count === 1 ? now + this.wait : Math.max(this.deadline, now + 5000);
    if (count >= PARTY.size) this.start();
    else this.showLobby();
  }
  showLobby() {
    const list = this.joined.map(({ id, n }) => ({ id, n }));
    const left = Math.max(0, this.deadline - Date.now());
    this.joined.forEach((player) => this.send(player, { t: 'lobby', id: player.id, size: PARTY.size, left, list }));
  }
  tick() {
    const now = Date.now();
    const limit = now - (this.phase === 'lobby' ? IDLE_MS : PARTY.idle);
    for (const [ws, player] of this.players) if (player.lastSeen < limit) this.close(ws, CLOSE_IDLE, 'Inactivo');
    if (this.phase === 'play') this.step(now);
    if (this.phase !== 'lobby' || !this.joined.length || now < this.deadline) return;
    if (this.joined.length >= 2) {
      this.start();
      return;
    }
    this.deadline = now + this.wait; // sigue solo: otro minuto
    this.showLobby();
  }
  start() {
    for (const [ws, player] of this.players) if (!player.joined) this.close(ws, CLOSE_FULL, 'Sala ocupada');
    this.phase = 'play';
    this.begin();
  }
  finish(message) {
    this.phase = 'over';
    this.broadcast({ t: 'over', ...message });
    for (const ws of [...this.players.keys()]) this.close(ws, 1000, 'Fin');
  }

  send(player, message) {
    try {
      player.ws.send(JSON.stringify(message));
    } catch {
      // el evento close de ese socket lo saca de la lista
    }
  }
  broadcast(message, except) {
    this.joined.forEach((player) => player !== except && this.send(player, message));
  }
  close(ws, code, reason) {
    try {
      ws.close(code, reason);
    } catch {}
    this.leave(ws);
  }
  leave(ws) {
    const player = this.players.get(ws);
    if (!player) return;
    this.players.delete(ws);
    if (this.phase === 'play' && player.joined) {
      this.broadcast({ t: 'bye', id: player.id });
      if (this.joined.length) this.gone();
    } else if (this.phase === 'lobby' && player.joined) this.showLobby();
    if (this.players.size) return;
    clearInterval(this.timer);
    this.timer = null;
    this.stop?.();
    this.reset();
  }
}

// Deathmatch: dos equipos y puntos. Cada navegador calcula los golpes que da; aquí se revisa quién puede pegarle a quién y se los pasa al
// que los recibe, que se los descuenta y avisa cuando cae.
const DUEL = {
  secs: 180, // lo que dura
  count: 3500, // cuenta regresiva
  safe: 2000, // protección al reaparecer
  credit: 8000 // cuánto dura el mérito del último que le pegó
};

class Duel extends Party {
  constructor(env) {
    super(env);
    this.length = (Number(env.DM_SECS) || DUEL.secs) * 1000;
  }
  act(player, msg, now) {
    if (msg.t === 's') this.move(player, msg);
    else if (msg.t === 'die') this.die(player, msg.w === 1);
    else if (msg.t === 'up' && !player.alive) Object.assign(player, { alive: true, by: null, safeUntil: now + DUEL.safe });
  }
  step(now) {
    if (now >= this.endAt) this.end();
  }
  gone() {
    if (new Set(this.joined.map(({ team }) => team)).size < 2) this.end(true);
  }
  begin() {
    this.score = [0, 0];
    this.startAt = Date.now() + DUEL.count;
    this.endAt = this.startAt + this.length;
    // Se mezclan y se reparten de a uno: la diferencia entre equipos nunca pasa de 1
    const list = this.joined
      .map((player) => ({ player, order: Math.random() }))
      .sort((a, b) => a.order - b.order)
      .map(({ player }) => player);
    const first = Math.random() < 0.5 ? 0 : 1;
    list.forEach((player, i) => Object.assign(player, { team: (i + first) % 2, slot: Math.floor(i / 2), by: null, byAt: 0, safeUntil: 0 }));
    this.roster = list;
    const players = list.map(({ id, team, slot, ship, u, n }) => ({ id, team, slot, ship, u, n }));
    list.forEach((player) => {
      const { id, team, slot } = player;
      this.send(player, { t: 'go', id, team, slot, wait: DUEL.count, secs: this.length / 1000, players });
    });
  }
  get isRunning() {
    return this.phase === 'play' && Date.now() >= this.startAt;
  }
  move(player, msg) {
    const x = number(msg.x, -400, 400);
    const z = number(msg.z, -400, 400);
    const h = player.alive ? number(msg.h, 0, 1000) : 0;
    Object.assign(player, { x, z });
    this.broadcast({ t: 's', id: player.id, x, z, r: number(msg.r, -10, 10), h, l: msg.l === 1 ? 1 : 0, f: Math.floor(number(msg.f, 0, 99)), c: Math.round(number(msg.c, 0, 1e12)) }, player);
    if (!this.isRunning) return;
    const list = (value) => (Array.isArray(value) ? value.slice(0, 20) : []);
    const rival = (id) => this.joined.find((other) => other.id === id && other.team !== player.team && other.alive && Date.now() > other.safeUntil);
    list(msg.m).forEach((id) => {
      const victim = rival(id);
      if (victim) this.send(victim, { t: 'stun', from: player.id });
    });
    list(msg.p).forEach((item) => {
      const victim = Array.isArray(item) && rival(item[0]);
      if (victim) this.send(victim, pullOf(player, { x, z }, item));
    });
    list(msg.k).forEach((item) => {
      const victim = Array.isArray(item) && rival(item[0]);
      if (!victim) return;
      Object.assign(victim, { by: player, byAt: Date.now() });
      this.send(victim, hitOf(player, item));
    });
  }
  // El punto es del último que le pegó. Si chocó una pared sin que nadie le pegara, es del otro equipo
  die(victim, isWall) {
    if (!victim.alive || !this.isRunning) return;
    victim.alive = false;
    victim.d++;
    const killer = victim.by && Date.now() - victim.byAt < DUEL.credit ? victim.by : null;
    if (killer) killer.k++;
    this.score[1 - victim.team]++;
    this.broadcast({ t: 'kill', who: victim.id, by: killer?.id ?? null, w: isWall ? 1 : 0, score: this.score });
  }
  end(isEarly = false) {
    if (this.phase !== 'play') return;
    const [a, b] = this.score;
    const winner = isEarly ? (this.joined[0]?.team ?? -1) : a === b ? -1 : a > b ? 0 : 1;
    const table = this.roster.map(({ id, n, team, k, d }) => ({ id, n, team, k, d }));
    this.finish({ score: this.score, winner, early: isEarly ? 1 : 0, table });
  }
}

// Oleada: todos juntos. Las olas y los enemigos los corre el mundo (startRun, en world.js), igual que en las salas de siempre
class Waves extends Party {
  canRush = true; // cualquiera puede empezar sin esperar el minuto
  begin() {
    this.world = new World('wave');
    this.world.ticks = Math.floor((Date.now() - EPOCH) / STEP);
    this.world.startRun(this.joined.length);
    this.roster = this.joined;
    this.roster.forEach((player, slot) => Object.assign(player, { slot, isOut: false, hasPicked: false, state: { x: 0, z: 0, h: 1000 }, hidden: false, damageLeft: MAX_DAMAGE_PER_SECOND }));
    const players = this.roster.map(({ id, slot, ship, u, n }) => ({ id, slot, ship, u, n }));
    this.roster.forEach((player) => this.send(player, { t: 'go', id: player.id, slot: player.slot, left: this.world.run.left, now: Date.now(), players }));
    this.loop = setInterval(() => this.advance(), TICK_MS);
  }
  stop() {
    clearInterval(this.loop);
    this.loop = null;
  }
  act(player, msg) {
    if (msg.t === 's') {
      const x = number(msg.x, -2000, 2000);
      const z = number(msg.z, -2000, 2000);
      const h = player.alive ? number(msg.h, 0, 1000) : 0;
      player.state = { x, z, h };
      player.hidden = msg.l === 1;
      applyActions(this.world, player, msg, this.joined.length);
      this.broadcast({ t: 's', id: player.id, x, z, r: number(msg.r, -10, 10), h, l: player.hidden ? 1 : 0, f: Math.floor(number(msg.f, 0, 99)), c: Math.round(number(msg.c, 0, 1e12)) }, player);
    } else if (msg.t === 'die' && player.alive) {
      Object.assign(player, { alive: false, isOut: msg.o === 1, d: player.d + 1 });
      this.broadcast({ t: 'down', who: player.id, o: player.isOut ? 1 : 0 }, player);
      this.review();
    } else if (msg.t === 'up') Object.assign(player, { alive: true, isOut: false });
    else if (msg.t === 'pick') {
      player.hasPicked = true;
      this.rush();
    }
  }
  // Cuando ya eligieron todos no se espera más
  rush() {
    const { run } = this.world;
    if (!run.isResting || !this.joined.every(({ hasPicked }) => hasPicked)) return;
    this.world.hurry();
    this.broadcast({ t: 'soon', left: run.left });
  }
  // Termina cuando no queda nadie en pie ni con vidas
  review() {
    if (this.phase !== 'play' || !this.joined.every(({ isOut }) => isOut)) return;
    this.finish({ n: this.world.run.n, table: this.roster.map(({ id, n, k }) => ({ id, n, k })) });
  }
  gone() {
    this.world.run.players = this.joined.length;
    this.rush();
    this.review();
  }
  step() {}
  advance() {
    if (this.phase !== 'play') return;
    const { world } = this;
    const now = Math.floor((Date.now() - EPOCH) / STEP);
    if (now - world.ticks > MAX_STEPS) world.ticks = now - MAX_STEPS;
    const targets = this.joined.map(({ id, state, hidden, alive }) => ({ id, x: state.x, z: state.z, active: alive && state.h > 0 && !hidden }));
    while (world.ticks < now) world.step(targets);
    const events = world.takeEvents();
    events.forEach((event) => {
      if (event.e === 'wave') this.broadcast({ t: 'wave', n: event.n, p: event.p });
      else if (event.e === 'cleared') this.joined.forEach((player) => (player.hasPicked = false));
      else if (event.e === 'kill') this.roster.forEach((player) => event.who.includes(player.id) && player.k++);
    });
    const v = events.filter(({ e }) => e !== 'wave');
    const e = world.packChanges();
    if (e.length || v.length) this.broadcast({ t: 'w', e, g: [], v });
  }
}
const MODES = { dm: Duel, wave: Waves };

// ---------- Cupo gratis ----------
// Al agotarse el cupo del día, usar un Durable Object da error. El navegador no puede leer por qué falló una conexión, así que se acepta y se
// cierra con un código propio. Si lo agotado es el cupo del Worker mismo, contesta Cloudflare y el juego lo deduce (Quota, en arena.js).
const isQuota = (error) => /free tier|exceeded|quota/i.test(String(error?.message ?? error));

function refuse(error) {
  const { 0: client, 1: ws } = new WebSocketPair();
  ws.accept();
  ws.close(isQuota(error) ? CLOSE_QUOTA : CLOSE_ERROR, isQuota(error) ? 'Sin cupo' : 'Error');
  return new Response(null, { status: 101, webSocket: client });
}
// El juego pregunta por aquí al abrirse (si está encendido el modo de prueba) y cuando no pudo conectarse (si queda cupo).
// Con POST { key, on } se enciende o se apaga el modo de prueba
async function status(env, request) {
  const headers = { 'Access-Control-Allow-Origin': '*', 'Cache-Control': 'no-store' };
  let change = null;
  if (request.method === 'POST') {
    const { key, on } = await request.json().catch(() => ({}));
    if (!isAllowed(env, request) || typeof key !== 'string' || key.length > 100 || secretOf(key) !== ADMIN_KEY) {
      return Response.json({ error: 'Clave' }, { status: 403, headers });
    }
    change = { on: on === true };
  }
  let answer = {};
  let quota = false;
  try {
    answer = await (await ask(env, 'estado', '/', change)).json();
  } catch (error) {
    quota = isQuota(error);
  }
  return Response.json({ game: 'Quantum Frontier', quota, ...answer }, { headers });
}
// De un Durable Object a otro
const ask = (env, name, path, body = null) =>
  env.ROOM.get(env.ROOM.idFromName(name)).fetch(new Request(`https://interno${path}`, body ? { method: 'POST', body: JSON.stringify(body) } : {}));
const roomName = ({ searchParams }) => `${searchParams.get('room') || 'lobby'}/${searchParams.get('system') || 'helios'}`;
const isAllowed = (env, request) =>
  env.ALLOWED_ORIGINS.split(',')
    .map((origin) => origin.trim())
    .includes(request.headers.get('Origin'));

export default {
  async fetch(request, env) {
    if (request.headers.get('Upgrade') !== 'websocket') return status(env, request);
    if (!isAllowed(env, request)) {
      return new Response('Origen no permitido', { status: 403 });
    }
    const { searchParams } = new URL(request.url);
    const room = searchParams.get('room') || 'lobby';
    if (!/^[\w-]{1,40}$/.test(room)) return new Response('Sala inválida', { status: 400 });
    const mode = searchParams.get('mode');
    const isParty = Object.hasOwn(MODES, mode ?? '');
    const system = readSystem(request);
    if (!isParty && !Object.hasOwn(SYSTEMS, system)) return new Response('Sistema inválido', { status: 400 });
    try {
      return await env.ROOM.get(env.ROOM.idFromName(isParty ? `${mode}/${room}` : roomName(new URL(request.url)))).fetch(request);
    } catch (error) {
      return refuse(error);
    }
  }
};
