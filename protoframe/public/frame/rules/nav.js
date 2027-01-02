/*
 * Por dónde se puede pasar. El mapa es una grilla de casillas de 1 x 1; cada una está libre o guarda el número de quien la ocupa.
 * Para rodear obstáculos se calcula, una sola vez por destino, a cuánto queda cada casilla (fieldTo). Todos los que van al mismo lugar usan esa cuenta.
 */
import { clamp } from './base.js';

const FAR = 65535;
const WALL = -1; // agua y bordes: no es de nadie
const KEEP = 48; // cuántos destinos se recuerdan
const STEPS = [
  [1, 0, 10], [-1, 0, 10], [0, 1, 10], [0, -1, 10],
  [1, 1, 14], [1, -1, 14], [-1, 1, 14], [-1, -1, 14]
];

export class Nav {
  constructor(w, d) {
    Object.assign(this, { w, d, version: 0 });
    this.taken = new Int32Array(w * d); // 0 libre, WALL o el número de la pieza
    this.fields = new Map();
  }
  cell(x, z) {
    const col = clamp(Math.floor(x + this.w / 2), 0, this.w - 1);
    const row = clamp(Math.floor(z + this.d / 2), 0, this.d - 1);
    return row * this.w + col;
  }
  center(index) {
    return { x: (index % this.w) - this.w / 2 + 0.5, z: Math.floor(index / this.w) - this.d / 2 + 0.5 };
  }
  isInside(x, z, margin = 0) {
    return Math.abs(x) <= this.w / 2 - margin && Math.abs(z) <= this.d / 2 - margin;
  }
  isFree(x, z, ignore = 0) {
    if (!this.isInside(x, z)) return false;
    const taken = this.taken[this.cell(x, z)];
    return taken === 0 || taken === ignore;
  }
  // Casillas que ocupa un rectángulo centrado en x, z
  cellsOf(x, z, [w, d]) {
    const cells = [];
    for (let i = 0; i < w; i++) for (let j = 0; j < d; j++) cells.push(this.cell(x - w / 2 + i + 0.5, z - d / 2 + j + 0.5));
    return cells;
  }
  block(cells, id = WALL) {
    cells.forEach((cell) => (this.taken[cell] = id));
    this.version++;
  }
  release(cells, id) {
    cells.forEach((cell) => this.taken[cell] === id && (this.taken[cell] = 0));
    this.version++;
  }
  fits(x, z, foot) {
    const [w, d] = foot;
    return Math.abs(x) + w / 2 <= this.w / 2 && Math.abs(z) + d / 2 <= this.d / 2 && this.cellsOf(x, z, foot).every((cell) => this.taken[cell] === 0);
  }

  // ---------- Línea recta ----------
  isClear(ax, az, bx, bz, size = 0.4, ignore = 0) {
    const [dx, dz] = [bx - ax, bz - az];
    const length = Math.hypot(dx, dz);
    if (length < 0.01) return true;
    const [sx, sz] = [(-dz / length) * size * 0.8, (dx / length) * size * 0.8];
    const count = Math.ceil(length / 0.45);
    for (let i = 1; i <= count; i++) {
      const [x, z] = [ax + (dx * i) / count, az + (dz * i) / count];
      if (!this.isFree(x + sx, z + sz, ignore) || !this.isFree(x - sx, z - sz, ignore)) return false;
    }
    return true;
  }

  // ---------- Rodeo ----------
  // goal: casilla de destino, o todas las que ocupa una pieza. Reparte por cubetas: cada paso cuesta 10 o 14
  fieldTo(goal, key) {
    const known = this.fields.get(key);
    if (known?.version === this.version) {
      this.fields.delete(key);
      this.fields.set(key, known); // el más usado queda al final
      return known.cost;
    }
    const { w, d, taken } = this;
    const cost = new Uint16Array(w * d).fill(FAR);
    const buckets = Array.from({ length: 15 }, () => []);
    goal.forEach((cell) => {
      cost[cell] = 0;
      buckets[0].push(cell);
    });
    let left = goal.length;
    for (let now = 0; left > 0; now++) {
      const bucket = buckets[now % 15];
      while (bucket.length) {
        const cell = bucket.pop();
        left--;
        if (cost[cell] !== now) continue;
        const col = cell % w;
        const row = (cell - col) / w;
        for (const [dc, dr, price] of STEPS) {
          const [c, r] = [col + dc, row + dr];
          if (c < 0 || r < 0 || c >= w || r >= d) continue;
          const next = r * w + c;
          if (taken[next] !== 0 || cost[next] <= now + price) continue;
          if (dc && dr && (taken[row * w + c] !== 0 || taken[r * w + col] !== 0)) continue; // no corta esquinas
          cost[next] = now + price;
          buckets[(now + price) % 15].push(next);
          left++;
        }
      }
    }
    this.fields.set(key, { version: this.version, cost });
    if (this.fields.size > KEEP) this.fields.delete(this.fields.keys().next().value);
    return cost;
  }
  // El próximo punto al que caminar para llegar a x, z. target: la pieza de destino, si es una
  route(from, x, z, size, target = null) {
    const ignore = target?.cells ? target.id : 0;
    if (this.isClear(from.x, from.z, x, z, size, ignore)) return { x, z };
    const cost = target?.cells ? this.fieldTo(target.cells, `p${target.id}`) : this.fieldTo([this.cell(x, z)], this.cell(x, z));
    let cell = this.cell(from.x, from.z);
    let best = null;
    for (let i = 0; i < 9; i++) {
      const next = this.downhill(cell, cost);
      if (next === cell) break;
      cell = next;
      const spot = this.center(cell);
      if (best && !this.isClear(from.x, from.z, spot.x, spot.z, size, ignore)) break;
      best = spot;
    }
    return best ?? { x, z, isLost: true };
  }
  downhill(cell, cost) {
    const { w, d, taken } = this;
    const col = cell % w;
    const row = (cell - col) / w;
    let [best, low] = [cell, cost[cell]];
    for (const [dc, dr] of STEPS) {
      const [c, r] = [col + dc, row + dr];
      if (c < 0 || r < 0 || c >= w || r >= d) continue;
      const next = r * w + c;
      if (cost[next] >= low || (dc && dr && (taken[row * w + c] !== 0 || taken[r * w + col] !== 0))) continue;
      [best, low] = [next, cost[next]];
    }
    return best;
  }

  // ---------- Choques ----------
  // Saca un círculo de las casillas ocupadas y lo deja dentro del mapa
  settle(spot, size) {
    const [halfW, halfD] = [this.w / 2, this.d / 2];
    const radius = Math.min(size, 0.9);
    for (let col = Math.floor(spot.x + halfW - radius); col <= Math.floor(spot.x + halfW + radius); col++) {
      for (let row = Math.floor(spot.z + halfD - radius); row <= Math.floor(spot.z + halfD + radius); row++) {
        if (col < 0 || row < 0 || col >= this.w || row >= this.d || this.taken[row * this.w + col] === 0) continue;
        const [left, top] = [col - halfW, row - halfD];
        const nearX = clamp(spot.x, left, left + 1);
        const nearZ = clamp(spot.z, top, top + 1);
        const [dx, dz] = [spot.x - nearX, spot.z - nearZ];
        const far = Math.hypot(dx, dz);
        if (far >= radius) continue;
        if (far > 0.001) {
          spot.x += (dx / far) * (radius - far);
          spot.z += (dz / far) * (radius - far);
        } else this.pushOut(spot, col, row);
      }
    }
    spot.x = clamp(spot.x, -halfW + radius, halfW - radius);
    spot.z = clamp(spot.z, -halfD + radius, halfD - radius);
  }
  // El centro quedó adentro de una casilla ocupada: sale hacia la libre más cercana
  pushOut(spot, col, row) {
    for (let ring = 1; ring < 8; ring++) {
      let best = null;
      for (let dc = -ring; dc <= ring; dc++) {
        for (let dr = -ring; dr <= ring; dr++) {
          if (Math.max(Math.abs(dc), Math.abs(dr)) !== ring) continue;
          const [c, r] = [col + dc, row + dr];
          if (c < 0 || r < 0 || c >= this.w || r >= this.d || this.taken[r * this.w + c] !== 0) continue;
          const at = this.center(r * this.w + c);
          const far = Math.hypot(at.x - spot.x, at.z - spot.z);
          if (!best || far < best.far) best = { ...at, far };
        }
      }
      if (!best) continue;
      const pull = Math.min(1, 0.35 / best.far);
      spot.x += (best.x - spot.x) * pull;
      spot.z += (best.z - spot.z) * pull;
      return;
    }
  }
}
