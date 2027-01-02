/*
 * Ayudas de la simulación. Nada de esta carpeta (rules) dibuja ni usa la página: corre igual en el navegador y en el servidor.
 * Índice: random (azar repetible) · Grid (quién está cerca) · cuentas sueltas
 */

// Azar con semilla: la misma semilla da siempre el mismo mapa
export function random(seed = 1) {
  let state = seed >>> 0 || 1;
  const next = () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  next.between = (min, max) => min + next() * (max - min);
  next.pick = (list) => list[Math.floor(next() * list.length)];
  // entries: [[valor, peso], ...]
  next.weighted = (entries) => {
    let left = next() * entries.reduce((sum, [, weight]) => sum + weight, 0);
    for (const [value, weight] of entries) if ((left -= weight) <= 0) return value;
    return entries.at(-1)?.[0];
  };
  return next;
}

export const clamp = (value, min, max) => Math.max(min, Math.min(max, value));
export const number = (value, min, max, or = min) => (Number.isFinite(value) ? clamp(value, min, max) : or);
export const away = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
export const angleTo = (from, to) => Math.atan2(to.x - from.x, to.z - from.z);
// Gira de un ángulo a otro por el lado más corto
export function turn(from, to, most) {
  const gap = Math.atan2(Math.sin(to - from), Math.cos(to - from));
  return from + clamp(gap, -most, most);
}
// Distancia entre dos piezas, de borde a borde. Los edificios son rectángulos
export function gap(a, b) {
  if (a.foot && !b.foot) return gap(b, a);
  let dx = Math.abs(a.x - b.x);
  let dz = Math.abs(a.z - b.z);
  if (b.foot) {
    dx = Math.max(0, dx - b.foot[0] / 2);
    dz = Math.max(0, dz - b.foot[1] / 2);
  }
  if (a.foot) {
    dx = Math.max(0, dx - a.foot[0] / 2);
    dz = Math.max(0, dz - a.foot[1] / 2);
  }
  return Math.hypot(dx, dz) - (a.foot ? 0 : a.size) - (b.foot ? 0 : b.size);
}

// Reparte las piezas en casillas grandes para encontrar vecinos sin mirar todas
export class Grid {
  constructor(w, d, side = 4) {
    Object.assign(this, { w, d, side, cols: Math.ceil(w / side), rows: Math.ceil(d / side) });
    this.cells = Array.from({ length: this.cols * this.rows }, () => []);
    this.biggest = 1;
  }
  fill(items) {
    for (const cell of this.cells) cell.length = 0;
    this.biggest = 1;
    for (const item of items) {
      this.cells[this.row(item.z) * this.cols + this.col(item.x)].push(item);
      const reach = item.foot ? Math.max(...item.foot) / 2 : item.size;
      if (reach > this.biggest) this.biggest = reach;
    }
  }
  col(x) {
    return clamp(Math.floor((x + this.w / 2) / this.side), 0, this.cols - 1);
  }
  row(z) {
    return clamp(Math.floor((z + this.d / 2) / this.side), 0, this.rows - 1);
  }
  // Llama a visit con cada pieza cuyo centro puede estar a menos de reach (más el tamaño de la pieza más grande)
  near(x, z, reach, visit) {
    const far = reach + this.biggest;
    const [left, right, top, bottom] = [this.col(x - far), this.col(x + far), this.row(z - far), this.row(z + far)];
    for (let row = top; row <= bottom; row++) {
      for (let col = left; col <= right; col++) {
        for (const item of this.cells[row * this.cols + col]) visit(item);
      }
    }
  }
}
