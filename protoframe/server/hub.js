/*
 * El Hub: uno solo para todo el servidor. Junta a la gente en salas y lleva el chat y los grupos.
 * Duerme cuando nadie escribe (WebSocket Hibernation): mientras duerme no gasta cupo. Por eso todo lo que importa está en la base (SQLite).
 */
import { DurableObject } from 'cloudflare:workers';
import { CLOSE, cleanName, parse } from './tools.js';

const KEEP = 60; // mensajes que se guardan por canal
const GROUP_MAX = 6;
const ROOM_MS = 150 * 1000; // una sala que no avisa hace este tiempo se olvida
const USER_DAYS = 90;
const LETTERS = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
const code = (size) => Array.from(crypto.getRandomValues(new Uint8Array(size)), (value) => LETTERS[value % LETTERS.length]).join('');
const cleanText = (value) => (typeof value === 'string' ? value.replace(/[\u0000-\u001f\u007f\u200b-\u200f\u202a-\u202e\u2066-\u2069]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 200) : '');
const digest = async (text) => [...new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text)))].map((byte) => byte.toString(16).padStart(2, '0')).join('');

export class Hub extends DurableObject {
  constructor(ctx, env) {
    super(ctx, env);
    this.sql = ctx.storage.sql;
    this.sql.exec(`
      CREATE TABLE IF NOT EXISTS users (id TEXT PRIMARY KEY, token TEXT UNIQUE, name TEXT, grupo TEXT DEFAULT '', muted INTEGER DEFAULT 0, seen INTEGER);
      CREATE TABLE IF NOT EXISTS messages (id INTEGER PRIMARY KEY AUTOINCREMENT, channel TEXT, user TEXT, name TEXT, text TEXT, at INTEGER);
      CREATE INDEX IF NOT EXISTS by_channel ON messages (channel, id);
      CREATE TABLE IF NOT EXISTS rooms (game TEXT, name TEXT, players INTEGER, most INTEGER, open INTEGER, seen INTEGER, PRIMARY KEY (game, name));
      CREATE TABLE IF NOT EXISTS plans (grupo TEXT, game TEXT, room TEXT, at INTEGER, PRIMARY KEY (grupo, game));
    `);
  }
  ping() {
    return true;
  }
  one(query, ...data) {
    return this.sql.exec(query, ...data).toArray()[0] ?? null;
  }

  // ---------- Salas ----------
  // La más llena que tenga lugar. Un grupo va siempre junto
  match(game, group) {
    const now = Date.now();
    this.sql.exec('DELETE FROM rooms WHERE seen < ?', now - ROOM_MS);
    const size = group ? Math.max(1, this.members(group).filter(({ on }) => on).length) : 1;
    if (group) {
      const plan = this.one('SELECT room FROM plans WHERE grupo = ? AND game = ? AND at > ?', group, game, now - 10 * 60 * 1000);
      const room = plan && this.one('SELECT * FROM rooms WHERE game = ? AND name = ?', game, plan.room);
      if (plan && (!room || (room.open && room.players < room.most))) return plan.room;
    }
    const free = this.one('SELECT name FROM rooms WHERE game = ? AND open = 1 AND players + ? <= most ORDER BY players DESC LIMIT 1', game, size);
    const name = free?.name ?? `P-${code(5)}`;
    // Se anota enseguida, así dos que buscan a la vez caen en la misma
    if (!free) this.sql.exec('INSERT INTO rooms VALUES (?, ?, 0, 99, 1, ?)', game, name, now);
    if (group) this.sql.exec('INSERT OR REPLACE INTO plans VALUES (?, ?, ?, ?)', group, game, name, now);
    return name;
  }
  report(game, name, players, most, isOpen) {
    if (players) this.sql.exec('INSERT OR REPLACE INTO rooms VALUES (?, ?, ?, ?, ?, ?)', game, name, players, most, isOpen ? 1 : 0, Date.now());
    else this.sql.exec('DELETE FROM rooms WHERE game = ? AND name = ?', game, name);
  }

  // ---------- Chat ----------
  async fetch() {
    const { 0: client, 1: socket } = new WebSocketPair();
    this.ctx.acceptWebSocket(socket);
    socket.serializeAttachment({ user: '', room: '', admin: false, tries: 0, times: [] });
    return new Response(null, { status: 101, webSocket: client });
  }
  async webSocketMessage(socket, data) {
    const who = socket.deserializeAttachment();
    const now = Date.now();
    who.times = [...(who.times ?? []).filter((time) => now - time < 10000), now];
    if (who.times.length > 20) {
      socket.close(CLOSE.abuse, 'Demasiados mensajes');
      return;
    }
    socket.serializeAttachment(who);
    const message = parse(data, 1000);
    if (!message) return;
    if (message.t === 'hi') {
      await this.hi(socket, who, message);
      return;
    }
    const user = who.user && this.one('SELECT * FROM users WHERE id = ?', who.user);
    if (!user) return;
    if (message.t === 'say') this.say(socket, who, user, message, now);
    else if (message.t === 'at') this.at(socket, who, message);
    else if (message.t === 'group') this.group(socket, user, message);
    else if (message.t === 'admin') await this.admin(socket, who, user, message);
    else if (message.t === 'erase' && who.admin && Number.isInteger(message.i)) {
      this.sql.exec('DELETE FROM messages WHERE id = ?', message.i);
      this.tell(() => true, { t: 'erase', i: message.i });
    } else if (message.t === 'mute' && who.admin && typeof message.u === 'string') {
      this.sql.exec('UPDATE users SET muted = ? WHERE id = ?', now + Math.min(43200, Math.max(1, Number(message.mins) || 60)) * 60000, message.u);
    }
  }
  webSocketClose(socket, code) {
    try {
      socket.close(code === 1005 || code === 1006 ? 1000 : code);
    } catch {
      // ya estaba cerrada
    }
    const { user } = socket.deserializeAttachment() ?? {};
    const row = user && this.one('SELECT grupo FROM users WHERE id = ?', user);
    if (row?.grupo) this.showGroup(row.grupo, socket);
  }
  send(socket, message) {
    try {
      socket.send(JSON.stringify(message));
    } catch {
      // se está cerrando
    }
  }
  tell(test, message) {
    const text = JSON.stringify(message);
    for (const socket of this.ctx.getWebSockets()) {
      const who = socket.deserializeAttachment();
      if (!who?.user || !test(who)) continue;
      try {
        socket.send(text);
      } catch {
        // se está cerrando
      }
    }
  }

  // Entrar. El token prueba que el nombre es suyo: se guarda solo su resumen
  async hi(socket, who, { token, name }) {
    const now = Date.now();
    const isKnown = typeof token === 'string' && /^[a-f0-9]{64}$/.test(token);
    let user = isKnown ? this.one('SELECT * FROM users WHERE token = ?', await digest(token)) : null;
    const clean = cleanName(name).length >= 2 ? cleanName(name) : (user?.name ?? `Jugador ${100 + Math.floor(Math.random() * 900)}`);
    const isTaken = this.one('SELECT id FROM users WHERE name = ? COLLATE NOCASE AND id != ?', clean, user?.id ?? '');
    const final = isTaken ? (user?.name ?? `${clean.slice(0, 12)} ${100 + Math.floor(Math.random() * 900)}`) : clean;
    if (isTaken) this.send(socket, { t: 'no', why: 'name' });
    if (!user) {
      token = [...crypto.getRandomValues(new Uint8Array(32))].map((byte) => byte.toString(16).padStart(2, '0')).join('');
      user = { id: code(10), grupo: '' };
      this.sql.exec('INSERT INTO users (id, token, name, seen) VALUES (?, ?, ?, ?)', user.id, await digest(token), final, now);
      if (Math.random() < 0.05) this.sql.exec('DELETE FROM users WHERE seen < ?', now - USER_DAYS * 864e5);
    } else this.sql.exec('UPDATE users SET name = ?, seen = ? WHERE id = ?', final, now, user.id);
    const isFirst = who.user !== user.id;
    who.user = user.id;
    socket.serializeAttachment(who);
    this.send(socket, { t: 'you', id: user.id, token, name: final, admin: who.admin });
    if (!isFirst) return;
    this.send(socket, { t: 'log', c: 'all', list: this.log('all') });
    if (user.grupo) {
      this.send(socket, { t: 'log', c: 'group', list: this.log(`g:${user.grupo}`) });
      this.showGroup(user.grupo);
    }
  }
  log(channel) {
    return this.sql.exec('SELECT id AS i, user AS u, name AS n, text AS x, at AS d FROM messages WHERE channel = ? ORDER BY id DESC LIMIT 40', channel).toArray().reverse();
  }
  say(socket, who, user, { c, x }, now) {
    const text = cleanText(x);
    const channel = { all: 'all', room: who.room && `r:${who.room}`, group: user.grupo && `g:${user.grupo}` }[c];
    if (!text || !channel) return;
    if (user.muted > now) {
      this.send(socket, { t: 'no', why: 'muted' });
      return;
    }
    const last = this.one('SELECT at FROM messages WHERE user = ? ORDER BY id DESC LIMIT 1', user.id);
    if (last && now - last.at < 900) {
      this.send(socket, { t: 'no', why: 'fast' });
      return;
    }
    const { id } = this.one('INSERT INTO messages (channel, user, name, text, at) VALUES (?, ?, ?, ?, ?) RETURNING id', channel, user.id, user.name, text, now);
    if (id % 20 === 0) {
      this.sql.exec('DELETE FROM messages WHERE channel = ? AND id NOT IN (SELECT id FROM messages WHERE channel = ? ORDER BY id DESC LIMIT ?)', channel, channel, KEEP);
      this.sql.exec("DELETE FROM messages WHERE channel LIKE 'r:%' AND at < ?", now - 6 * 3600 * 1000);
    }
    const mates = c === 'group' ? new Set(this.members(user.grupo).map(({ id: mate }) => mate)) : null;
    this.tell((other) => c === 'all' || (c === 'room' ? other.room === who.room : mates.has(other.user)), { t: 'msg', c, m: { i: id, u: user.id, n: user.name, x: text, d: now } });
  }
  at(socket, who, { room }) {
    who.room = typeof room === 'string' && /^[a-z0-9-]{2,30}\/[A-Z0-9-]{3,16}$/.test(room) ? room : '';
    socket.serializeAttachment(who);
    this.send(socket, { t: 'log', c: 'room', list: who.room ? this.log(`r:${who.room}`) : [] });
  }
  async admin(socket, who, user, { key }) {
    const secret = this.env.ADMIN_PASSWORD;
    who.tries = (who.tries ?? 0) + 1;
    const isRight = typeof secret === 'string' && secret.length >= 12 && who.tries <= 5 && typeof key === 'string' && (await digest(key)) === (await digest(secret));
    who.admin ||= isRight;
    socket.serializeAttachment(who);
    if (isRight) this.send(socket, { t: 'you', id: user.id, name: user.name, admin: true, isNew: false });
    else this.send(socket, { t: 'no', why: 'admin' });
  }

  // ---------- Grupos ----------
  members(group) {
    const online = new Set(this.ctx.getWebSockets().map((socket) => socket.deserializeAttachment()?.user));
    return this.sql.exec('SELECT id, name FROM users WHERE grupo = ? ORDER BY name', group).toArray().map(({ id, name }) => ({ id, n: name, on: online.has(id) }));
  }
  group(socket, user, { do: action, code: wanted }) {
    const old = user.grupo;
    const set = (value) => this.sql.exec('UPDATE users SET grupo = ? WHERE id = ?', value, user.id);
    if (action === 'new') set(code(5));
    else if (action === 'join') {
      if (wanted === old && old) {
        this.showGroup(old);
        return;
      }
      const mates = /^[A-Z0-9]{5}$/.test(wanted ?? '') ? this.members(wanted) : [];
      if (!mates.length || mates.length >= GROUP_MAX) {
        this.send(socket, { t: 'no', why: 'group' });
        return;
      }
      set(wanted);
    } else if (action === 'leave') set('');
    else return;
    const now = this.one('SELECT grupo FROM users WHERE id = ?', user.id).grupo;
    if (old) this.showGroup(old);
    this.send(socket, { t: 'log', c: 'group', list: now ? this.log(`g:${now}`) : [] });
    if (now) this.showGroup(now);
    else this.tell((who) => who.user === user.id, { t: 'group', code: '' });
  }
  showGroup(group, gone = null) {
    const members = this.members(group);
    const mates = new Set(members.map(({ id }) => id));
    const leaving = gone?.deserializeAttachment()?.user;
    const list = members.map(({ id, n, on }) => ({ n, on: on && id !== leaving }));
    this.tell((who) => mates.has(who.user) && who.user !== leaving, { t: 'group', code: group, members: list });
  }
}
