/*
 * Niebla: qué casillas ve cada equipo. Se marca de a cuadros de 2 x 2, y lo usan el servidor (para no mandar lo que no se ve) y el dibujo.
 */
import { clamp } from './base.js';

export class Vision {
  constructor(w, d) {
    Object.assign(this, { w, d, cols: Math.ceil(w / 2), rows: Math.ceil(d / 2) });
    this.now = new Uint8Array(this.cols * this.rows); // se ve ahora
    this.known = new Uint8Array(this.cols * this.rows); // se vio alguna vez
  }
  look(pieces) {
    this.now.fill(0);
    for (const { x, z, sight } of pieces) {
      const reach = sight / 2;
      const [cx, cz] = [(x + this.w / 2) / 2, (z + this.d / 2) / 2];
      for (let row = Math.max(0, Math.floor(cz - reach)); row <= Math.min(this.rows - 1, cz + reach); row++) {
        const half = Math.sqrt(Math.max(0, reach ** 2 - (row + 0.5 - cz) ** 2));
        for (let col = Math.max(0, Math.floor(cx - half)); col <= Math.min(this.cols - 1, cx + half); col++) this.now[row * this.cols + col] = this.known[row * this.cols + col] = 1;
      }
    }
  }
  at(x, z) {
    return clamp(Math.floor((z + this.d / 2) / 2), 0, this.rows - 1) * this.cols + clamp(Math.floor((x + this.w / 2) / 2), 0, this.cols - 1);
  }
  sees(x, z) {
    return this.now[this.at(x, z)] === 1;
  }
}
