/*
 * Lo que el navegador sabe de la partida. Recibe los mensajes de Match, vengan de la misma página o del servidor, y da posiciones suaves.
 * El dibujo, los controles y los carteles leen de aquí y nunca del mundo: por eso jugar solo y en línea es lo mismo.
 */
import { Nav } from '../rules/nav.js';
import { Vision } from '../rules/vision.js';
import { drive } from '../rules/pilot.js';

export class Mirror {
  constructor(game, slot) {
    Object.assign(this, { game, slot, tick: 0, players: [], score: {}, wave: null, over: null, me: null });
    const [w, d] = game.map.size;
    this.nav = new Nav(w, d);
    game.map.water.forEach(([x, z, radius]) => {
      for (let i = -radius; i <= radius; i++) for (let j = -radius; j <= radius; j++) if (Math.hypot(i, j) < radius && this.nav.isInside(x + i, z + j)) this.nav.taken[this.nav.cell(x + i, z + j)] = -1;
    });
    this.pieces = new Map();
    this.events = []; // esperan a que el dibujo llegue a ese momento
    this.vision = game.players.fog ? new Vision(w, d) : null;
    this.pilot = null; // adelanto de la pieza propia
  }
  get team() {
    return this.players[this.slot]?.team ?? 0;
  }
  get unit() {
    return this.pieces.get(this.me?.unit) ?? null;
  }
  colorOf(piece) {
    const { team, owner } = piece;
    const colors = this.game.look.team;
    if (team === -1) return '#b9b4a4';
    if (team === 9) return '#8d3f5c';
    return colors[(this.players[owner]?.color ?? team) % colors.length];
  }

  // ---------- Recibir ----------
  apply(frame) {
    const time = frame.k / this.game.rate;
    this.tick = frame.k;
    if (frame.s) this.applyShared(frame.s);
    if (frame.isAll) [...this.pieces.keys()].forEach((id) => !frame.n.some(([other]) => other === id) && this.drop(id));
    frame.n?.forEach(([id, type, team, owner, x, z, r, hp, max, state, extra]) => {
      const known = this.pieces.get(id);
      if (known) {
        known.max = max;
        this.move(known, time, [id, x, z, r, hp, state, extra]);
        return;
      }
      const name = this.game.types[type];
      const def = this.game.units[name];
      const piece = { id, type: name, def, team, owner, x, z, r, hp, max, state, extra, size: def.radius, foot: def.foot, cells: null, snaps: [{ time, x, z, r }], bornAt: time };
      if (def.foot) this.nav.block((piece.cells = this.nav.cellsOf(x, z, def.foot)), id);
      this.pieces.set(id, piece);
    });
    frame.m?.forEach((data) => {
      const piece = this.pieces.get(data[0]);
      if (piece) this.move(piece, time, data);
    });
    frame.x?.forEach((id) => this.drop(id));
    frame.v?.forEach((event) => this.events.push({ time, event }));
    if (frame.y) this.me = frame.y;
    if (frame.a) this.correct(frame.a);
    if (this.vision) this.look();
  }
  applyShared({ p, score, wave, over }) {
    this.players = p.map(([slot, name, team, color, isBot, kills, falls, points, level, isOut, lives, unit, isAway]) => ({ slot, name, team, color, isBot: !!isBot, kills, falls, points, level, isOut: !!isOut, lives, unit, isAway: !!isAway }));
    Object.assign(this, { score, over: over ?? null, wave: wave ? { n: wave[0], left: wave[1], alive: wave[2] } : null });
  }
  move(piece, time, [, x, z, r, hp, state, extra]) {
    const { snaps } = piece;
    const last = snaps.at(-1);
    // Estaba quieta: no se estira el movimiento por toda la pausa
    if (time - last.time > 0.25) snaps.push({ ...last, time: time - 0.1 });
    snaps.push({ time, x, z, r });
    if (snaps.length > 12) snaps.shift();
    if (hp < piece.hp) piece.hurtAt = time;
    Object.assign(piece, { hp, state, extra });
  }
  drop(id) {
    const piece = this.pieces.get(id);
    if (!piece) return;
    if (piece.cells) this.nav.release(piece.cells, id);
    this.pieces.delete(id);
  }
  look() {
    this.vision.look([...this.pieces.values()].filter(({ team }) => team === this.team).map(({ x, z, def, extra }) => ({ x, z, sight: extra < 0 ? 2 : def.sight })));
  }

  // ---------- Mostrar ----------
  // Deja en cada pieza dónde está en ese momento. Devuelve lo que pasó desde la vez anterior
  show(time) {
    for (const piece of this.pieces.values()) {
      const { snaps } = piece;
      while (snaps.length > 1 && snaps[1].time <= time) snaps.shift();
      const [a, b] = snaps;
      if (!b) Object.assign(piece, { x: a.x, z: a.z, r: a.r, isMoving: false });
      else {
        const share = Math.max(0, Math.min(1, (time - a.time) / (b.time - a.time || 1)));
        piece.isMoving = Math.hypot(b.x - a.x, b.z - a.z) > 0.005;
        piece.x = a.x + (b.x - a.x) * share;
        piece.z = a.z + (b.z - a.z) * share;
        piece.r = a.r + Math.atan2(Math.sin(b.r - a.r), Math.cos(b.r - a.r)) * share;
      }
    }
    const due = [];
    this.events = this.events.filter((item) => {
      const isMine = item.event[0] === 'shot' && item.event[5] === this.me?.unit;
      if (!isMine && item.time > time) return true;
      due.push(item.event);
      return false;
    });
    return due;
  }

  // ---------- Adelanto de la pieza propia ----------
  // La pieza que uno maneja se mueve al instante, con la misma cuenta que el servidor. Cuando llega la respuesta, se corrige de a poco
  predict(n, want, aim) {
    const { unit } = this;
    if (!unit) {
      this.pilot = null;
      return;
    }
    if (this.pilot?.id !== unit.id) {
      const last = unit.snaps.at(-1);
      this.pilot = { id: unit.id, x: last.x, z: last.z, vx: 0, vz: 0, r: last.r, from: last, trail: new Map(), dx: 0, dz: 0, dr: 0 };
    }
    const { pilot } = this;
    pilot.from = { x: pilot.x, z: pilot.z, r: pilot.r };
    const [dx, dz] = [pilot.dx * 0.15, pilot.dz * 0.15];
    pilot.x += dx;
    pilot.z += dz;
    pilot.dx -= dx;
    pilot.dz -= dz;
    const dr = pilot.dr * 0.15;
    pilot.r += dr;
    pilot.dr -= dr;
    const { car } = unit.def;
    drive(this.nav, pilot, want, { speed: unit.def.speed * (this.me.speed ?? 1), accel: unit.def.accel, size: unit.size, car }, 1 / this.game.rate);
    pilot.aim = car ? pilot.r : aim;
    if (!car) pilot.r = aim;
    pilot.trail.set(n, { x: pilot.x, z: pilot.z, r: pilot.r });
    pilot.trail.delete(n - 90);
    pilot.n = n;
  }
  correct([n, x, z, vx, vz, r]) {
    const { pilot } = this;
    // Si el navegador se atrasó (un tirón, la pestaña escondida), el servidor ya va por un paso que aquí no llegó: vale lo último
    const then = pilot?.trail.get(n) ?? (n > pilot?.n ? pilot : null);
    if (!then || x === undefined) return;
    const [dx, dz] = [x - then.x, z - then.z];
    const far = Math.hypot(dx, dz);
    const turned = this.unit?.def.car ? Math.atan2(Math.sin(r - then.r), Math.cos(r - then.r)) : 0;
    if (Math.abs(turned) > 0.02) {
      pilot.dr = turned;
      pilot.trail.forEach((spot) => (spot.r += turned));
    }
    // Un choque o un empujón: la velocidad que vale es la del servidor
    if (far > 0.25 && Math.hypot(vx - pilot.vx, vz - pilot.vz) > 2.5) Object.assign(pilot, { vx, vz });
    if (far > 4) {
      Object.assign(pilot, { x, z, vx, vz, r, dx: 0, dz: 0, dr: 0, from: { x, z, r } });
      pilot.trail.clear();
    } else if (far > 0.06) {
      pilot.dx = dx;
      pilot.dz = dz;
      pilot.trail.forEach((spot) => ((spot.x += dx), (spot.z += dz))); // ya está contado
    }
  }
  // share: qué parte del paso actual ya pasó
  showPilot(share) {
    const { pilot, unit } = this;
    if (!pilot || !unit || pilot.id !== unit.id) return;
    unit.x = pilot.from.x + (pilot.x - pilot.from.x) * share;
    unit.z = pilot.from.z + (pilot.z - pilot.from.z) * share;
    unit.r = unit.def.car ? pilot.from.r + (pilot.r - pilot.from.r) * share : pilot.aim;
    unit.isMoving = Math.hypot(pilot.vx, pilot.vz) > 0.4;
  }
}
