// Servidor multijugador de Quantum Frontier.
// Un Durable Object por sala y sistema solar: reenvía las naves y controla la vida de los enemigos y jefes.
import { DurableObject } from 'cloudflare:workers';
import '../assets/world.js'; // el mismo mundo que usa el juego en modo solo

const { World, SYSTEMS, SIDES, TYPE_LIST } = globalThis.QFWorld;
const STEP = 1000 / 60;
const EPOCH = Date.UTC(2026, 11, 1); // debe coincidir con NetClient.worldTicks()
const TICK_MS = 100; // cada cuánto se envía el estado de los enemigos
const MAX_STEPS = 60; // si el servidor estuvo detenido no recupera más de un segundo
const HIT_RANGE = 140; // distancia máxima a la que un jugador puede dañar
const MAX_DAMAGE_PER_SECOND = 5e7; // por jugador, sumando todos los enemigos. Alcanza para un piloto de nivel 150 con sus mejores artefactos

const MAX_PLAYERS = 12;
const MAX_WITH_GROUP = 18; // para no separar a un grupo, quien tiene un compañero adentro puede pasarse del límite
const MAX_MESSAGES_PER_SECOND = 20;
const IDLE_MS = 2 * 60 * 1000; // sin mensajes durante este tiempo, se corta la conexión
const MAX_MESSAGE_LENGTH = 2500;

// Códigos de cierre que entiende el cliente
const CLOSE_IDLE = 4000;
const CLOSE_FULL = 4001;
const CLOSE_ABUSE = 4002;

const number = (value, min, max) => (Number.isFinite(value) ? Math.min(max, Math.max(min, value)) : 0);

const readSystem = (request) => new URL(request.url).searchParams.get('system') || 'helios';

export class Room extends DurableObject {
  players = new Map(); // socket -> jugador
  timer = null;
  loop = null;
  world = null;

  async fetch(request) {
    this.world ??= new World(readSystem(request));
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
      player.state = state;
      player.ship = /^[a-z]{1,20}$/.test(msg.ship) ? msg.ship : 'player';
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
    } else if (msg.t === 'me' && player.joined) {
      // Nombre e id del chat, para mostrar sobre la nave y reconocer al grupo
      player.user = /^qf_[a-f0-9]{8,40}$/.test(msg.u) ? msg.u : '';
      player.name = typeof msg.n === 'string' ? msg.n.replace(/[^\p{L}\p{N} _-]/gu, '').slice(0, 20) : '';
      this.broadcast({ t: 'me', id: player.id, u: player.user, n: player.name }, ws);
    } else if (msg.t === 'c' && player.joined) {
      // Escribió en el chat o cambió su grupo: los demás consultan el chat ahora
      if (now - player.lastNotice < 500) return;
      player.lastNotice = now;
      this.broadcast({ t: 'c' }, ws);
    } else if (msg.t === 's' && player.joined) {
      player.state = state;
      player.hidden = msg.l === 1;
      player.friend = Object.hasOwn(SIDES, msg.b ?? '') ? msg.b : null;
      this.applyActions(player, msg);
      const c = Math.round(number(msg.c, 0, 1e12)); // hora de quien envía, para medir cómo varía la señal
      this.broadcast({ t: 's', id: player.id, ...state, f: Math.floor(number(msg.f, 0, 99)), c }, ws);
    }
  }

  // k: daño [enemigo, cantidad, tipo, daño continuo] · p: rayo tractor [enemigo, distancia] · m: paralizados por el EMP
  applyActions(player, { k, p, m }) {
    const { x, z, h } = player.state;
    if (h === 0) return;
    const list = (value) => (Array.isArray(value) ? value.slice(0, 60) : []);
    const reachable = (id) => {
      const enemy = this.world.enemies[id];
      return enemy && enemy.hp > 0 && this.world.gap(enemy, { x, z }) < HIT_RANGE;
    };
    list(m).forEach((id) => {
      if (reachable(id)) this.world.disable(id, 300);
    });
    list(p).forEach((item) => {
      if (Array.isArray(item) && reachable(item[0])) this.world.pull(item[0], x, z, number(item[1], 0, 15));
    });
    list(k).forEach((item) => {
      if (!Array.isArray(item) || !reachable(item[0])) return;
      const damage = number(item[1], 0, player.damageLeft);
      const dot = number(item[3], 0, player.damageLeft - damage);
      player.damageLeft -= damage + dot;
      const type = TYPE_LIST[item[2]] ?? 'kinetic';
      this.world.hit(item[0], damage, player.id, { type, dot, players: this.joined().length });
    });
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
    return { id: player.id, ship: player.ship, u: player.user, n: player.name, ...player.state };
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

export default {
  async fetch(request, env) {
    if (request.headers.get('Upgrade') !== 'websocket') {
      return new Response('Quantum Frontier: solo WebSocket', { status: 426 });
    }
    const allowed = env.ALLOWED_ORIGINS.split(',').map((origin) => origin.trim());
    if (!allowed.includes(request.headers.get('Origin'))) {
      return new Response('Origen no permitido', { status: 403 });
    }
    const room = new URL(request.url).searchParams.get('room') || 'lobby';
    if (!/^[\w-]{1,40}$/.test(room)) return new Response('Sala inválida', { status: 400 });
    const system = readSystem(request);
    if (!Object.hasOwn(SYSTEMS, system)) return new Response('Sistema inválido', { status: 400 });
    return env.ROOM.get(env.ROOM.idFromName(`${room}/${system}`)).fetch(request);
  }
};
