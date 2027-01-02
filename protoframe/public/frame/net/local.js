/* Jugar solo: la partida corre en esta misma página. No usa internet ni gasta cupo. */
import { Match } from '../rules/match.js';
import { Mirror } from './mirror.js';

export class LocalHost {
  isOnline = false;
  // seats: [{ id, name, team, color, isBot }]. El primero es la persona
  constructor(game, seats, { seed, level } = {}) {
    Object.assign(this, { game, step: 1 / game.rate, spare: 0, isPaused: false });
    this.match = new Match(game, { players: seats, seed, level });
    this.player = this.match.world.players[0];
    this.match.viewOf(this.player);
    this.mirror = new Mirror(game, 0);
    this.mirror.apply(this.match.hello(this.player));
  }
  send(...data) {
    this.match.command(this.player, data);
    if (this.isPaused) this.tell(); // lo que se elige con el juego en pausa se ve igual
  }
  tell() {
    this.match.frames().forEach((frame) => this.mirror.apply({ ...frame, ...this.match.own(this.player) }));
  }
  // secs: lo que pasó desde el cuadro anterior. onStep se llama antes de cada paso
  advance(secs, onStep) {
    if (this.isPaused) return;
    this.spare = Math.min(this.spare + secs, 0.25);
    while (this.spare >= this.step) {
      this.spare -= this.step;
      onStep();
      this.match.step();
      this.tell();
    }
  }
  // Momento que se dibuja: un paso atrás, para poder ir de uno a otro sin saltos
  get time() {
    return this.mirror.tick * this.step - this.step + this.spare;
  }
  get share() {
    return this.spare / this.step;
  }
  close() {}
}
