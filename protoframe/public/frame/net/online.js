/*
 * Jugar en línea. El servidor es server/worker.js, en la cuenta de Cloudflare de quien publica el juego.
 * Api: lo que se pregunta una vez (si hay servidor, a qué sala ir, si queda cupo) · RoomHost: la conexión con la sala.
 */
import { Mirror } from './mirror.js';
import { SERVER } from '../../config.js';

// Códigos de cierre que usa el servidor
export const CLOSED = { idle: 4000, full: 4001, abuse: 4002, quota: 4003, error: 4004, over: 4005 };
const base = () => (SERVER === 'auto' ? new URL('./', location.href).href : SERVER).replace(/\/?$/, '/');

export const Api = {
  // null si no hay servidor: el juego queda en modo solo
  async status() {
    if (!SERVER) return null;
    try {
      const answer = await fetch(`${base()}api/status`, { cache: 'no-store' });
      // Cloudflare contesta 429 (o su página 1027) cuando se terminó el cupo del día
      if (answer.status === 429) return { isOut: true };
      const info = answer.ok && answer.headers.get('content-type')?.includes('json') ? await answer.json() : null;
      return info?.protoframe ? { ...info, isOut: info.quota } : null;
    } catch {
      return null;
    }
  },
  async match(game, group = '') {
    const answer = await fetch(`${base()}api/match?game=${game}&group=${group}`, { cache: 'no-store' });
    if (answer.status === 429) throw Object.assign(new Error('quota'), { isOut: true });
    const info = await answer.json();
    if (!info.room) throw Object.assign(new Error(info.error ?? 'match'), { isOut: info.error === 'quota' });
    return info.room;
  },
  socket(path, data) {
    const url = new URL(`api/${path}`, base());
    url.protocol = url.protocol.replace('http', 'ws');
    Object.entries(data).forEach(([key, value]) => url.searchParams.set(key, value));
    return new WebSocket(url);
  },
  // El cupo gratis se renueva a las 00:00 UTC. En la hora de quien juega
  get quotaHour() {
    const at = new Date();
    at.setUTCHours(24, 0, 0, 0);
    return at.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
  }
};

export class RoomHost {
  isOnline = true;
  isPaused = false;
  // on: { lobby(info), go(host), lost(why), back() }
  constructor(game, { room, name, on }) {
    Object.assign(this, { game, room, name, on, step: 1 / game.rate, spare: 0, mirror: null, tries: 0, bytes: 0, sent: 0 });
    this.waiting = []; // órdenes que salen en el próximo envío
    this.offsets = [];
    this.connect();
  }
  // Con esta llave se recupera el lugar si se corta la conexión
  get seatKey() {
    const key = `protoframe-lugar-${this.game.id}-${this.room}`;
    try {
      return sessionStorage.getItem(key) ?? (sessionStorage.setItem(key, crypto.randomUUID()), sessionStorage.getItem(key));
    } catch {
      return (this.fallbackKey ??= crypto.randomUUID());
    }
  }
  connect() {
    const socket = Api.socket('room', { game: this.game.id, room: this.room });
    this.socket = socket;
    socket.onopen = () => this.post({ t: 'join', name: this.name, key: this.seatKey });
    socket.onmessage = ({ data }) => {
      this.bytes += data.length;
      this.handle(JSON.parse(data));
    };
    socket.onclose = ({ code }) => this.handleClose(code);
  }
  post(message) {
    if (this.socket.readyState !== 1) return;
    this.sent++;
    this.socket.send(JSON.stringify(message));
  }
  handle(message) {
    this.tries = 0;
    if (message.t === 'lobby') this.on.lobby(message);
    else if (message.t === 'go') {
      const isBack = Boolean(this.mirror);
      this.offsets = [];
      if (!isBack) this.mirror = new Mirror(this.game, message.slot);
      this.note(message.frame.k);
      this.mirror.apply(message.frame);
      if (isBack) this.on.back();
      else this.on.go(this);
    } else if (message.t === 'f' && this.mirror) {
      this.note(message.k);
      this.mirror.apply(message);
    }
  }
  handleClose(code) {
    if (this.isClosed) return;
    const why = Object.keys(CLOSED).find((key) => CLOSED[key] === code);
    if (why === 'over' || this.mirror?.over) return;
    // Un corte en plena partida: el servidor guarda el lugar un rato
    if (!why && this.mirror && this.tries < 6) {
      this.tries++;
      if (this.tries === 1) this.on.lost('retry');
      setTimeout(() => !this.isClosed && this.connect(), 700 * this.tries);
      return;
    }
    this.on.lost(why ?? 'down');
  }

  // ---------- Reloj ----------
  // Cada mensaje trae el paso del servidor. Con los últimos se sabe cuánto tarda la señal y cuánto varía, y se dibuja con ese atraso
  note(tick) {
    const now = performance.now() / 1000;
    this.offsets.push(now - tick * this.step);
    if (this.offsets.length > 40) this.offsets.shift();
    const sorted = [...this.offsets].sort((a, b) => a - b);
    const jitter = sorted[Math.floor(sorted.length * 0.9)] - sorted[0];
    const goal = sorted[0] + Math.min(0.45, 0.115 + jitter);
    this.lag = this.lag === undefined || Math.abs(goal - this.lag) > 1 ? goal : this.lag + (goal - this.lag) * 0.06;
  }
  get time() {
    return performance.now() / 1000 - this.lag;
  }
  get share() {
    return this.spare / this.step;
  }

  // ---------- Enviar ----------
  // Las órdenes salen enseguida; mover y apuntar, como máximo 10 veces por segundo: es lo que gasta cupo
  send(...data) {
    if (data[0] === 'steer') {
      const text = data.slice(2).join();
      const isFire = data[5] !== this.steer?.[5];
      if (text === this.steerText) return;
      this.steer = data;
      this.steerText = text;
      if (isFire) this.flush();
      return;
    }
    this.waiting.push(data);
    this.flush();
  }
  flush() {
    const list = this.waiting.splice(0);
    if (this.steer && this.steer !== this.steerSent) list.push((this.steerSent = this.steer));
    if (list.length) this.post({ t: 'c', l: list });
    this.flushedAt = performance.now();
  }
  advance(secs, onStep) {
    this.spare = Math.min(this.spare + secs, 0.25);
    while (this.spare >= this.step) {
      this.spare -= this.step;
      onStep();
    }
    const now = performance.now();
    if (now - (this.flushedAt ?? 0) > 100 && this.steer !== this.steerSent) this.flush();
    // Una señal de vida cada tanto, para que no lo saquen por inactivo
    if (now - (this.flushedAt ?? now) > 25000) this.flush(this.post({ t: 'hi' }));
  }
  rush() {
    this.post({ t: 'go' });
  }
  close() {
    this.isClosed = true;
    this.socket.close(1000);
  }
}
