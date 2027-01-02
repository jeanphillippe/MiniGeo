/*
 * Una partida en pantalla: junta la conexión (host), el dibujo, los mandos, el sonido y los carteles, y los hace andar cuadro a cuadro.
 */
import { Stage, Cabin } from './view/stage.js';
import { Ground } from './view/ground.js';
import { Library, Portraits } from './view/models.js';
import { Marks, Pieces, Shroud } from './view/pieces.js';
import { Effects } from './view/effects.js';
import { Lights } from './view/lights.js';
import { Chart, Overlay } from './view/overlay.js';
import { PilotControls } from './input/pilot.js';
import { CommandControls } from './input/command.js';
import { DemoControls } from './input/demo.js';
import { Hud } from './ui/hud.js';
import { clock, el } from './ui/dom.js';

export class Session {
  // on.over(result) cuando termina
  constructor(app, host, { isDemo = false, onOver } = {}) {
    const { game, sound } = app;
    Object.assign(this, { app, game, sound, host, isDemo, onOver, mirror: host.mirror, isBusy: false, heat: -99 });
    this.root = el('div', { class: `pf-session ${isDemo ? 'is-demo' : ''}` });
    const canvas = el('canvas', { class: 'pf-canvas' });
    const over = el('canvas', { class: 'pf-overlay' });
    this.root.append(canvas, over);
    app.root.prepend(this.root);
    this.library = app.library;
    this.stage = new Stage(canvas, game, this.library);
    this.ground = new Ground(this.stage.scene, game, this.library, this.mirror.nav);
    this.pieces = new Pieces(this.stage.scene, this.mirror, this.library);
    this.marks = new Marks(this.stage.scene);
    this.lights = new Lights(this.stage.scene, game);
    this.effects = new Effects(this.stage.scene, this.mirror);
    if (this.mirror.vision && !isDemo) this.shroud = new Shroud(this.stage.scene, this.mirror);
    this.overlay = new Overlay(over, this.stage, this.mirror);
    const Controls = isDemo ? DemoControls : game.controls === 'command' ? CommandControls : PilotControls;
    this.hud = null;
    if (!isDemo) {
      this.portraits = new Portraits(this.library);
      this.hud = new Hud(this);
    }
    this.controls = new Controls(this);
    this.stage.onResize();
    this.last = performance.now();
    this.frameId = requestAnimationFrame((now) => this.frame(now));
    if (!isDemo && game.goal.waves) this.hud.shout(game.name, `Aguanta ${game.goal.waves} olas`);
  }
  get hasCabin() {
    return Boolean(this.game.camera.inside.cabin);
  }

  // ---------- Cada cuadro ----------
  frame(now) {
    this.frameId = requestAnimationFrame((time) => this.frame(time));
    const secs = Math.min(0.1, (now - this.last) / 1000);
    this.last = now;
    const { host, mirror, stage, controls } = this;
    host.advance(secs, () => controls.step());
    const time = host.time;
    const events = mirror.show(time);
    mirror.showPilot(host.share);
    controls.frame(secs);
    const isInside = Boolean(controls.isInside);
    stage.update(secs, isInside && Boolean(mirror.unit));
    events.forEach((event) => this.play(event, time));
    const hidden = stage.inside > 0.72 && this.hasCabin ? mirror.me?.unit : 0;
    this.pieces.draw(time, secs, hidden);
    this.lights.update(mirror.pieces, stage.focus, mirror.me?.unit, time);
    this.smokeFrame(now);
    this.marks.clear();
    controls.mark?.(this.marks);
    this.markPilots();
    this.marks.flush();
    this.effects.update(secs);
    this.shroud?.update(secs);
    this.cabinFrame(now, isInside);
    stage.render(isInside && mirror.unit ? this.cabin : null);
    this.overlay.begin();
    if (!this.isDemo) {
      this.overlay.bars(controls.selected ?? new Set(), mirror.me?.unit);
      if (this.game.controls === 'pilot') this.overlay.names(mirror.me?.unit);
      this.overlay.texts(this.effects.texts);
      controls.draw(this.overlay);
      this.hud.update(now);
      this.setMood();
    }
    stage.ease(secs);
    this.meter?.(now);
    if (mirror.over && !this.hasEnded) {
      this.hasEnded = true;
      this.onOver?.(mirror.over);
    }
  }
  cabinFrame(now, isInside) {
    if (!this.hasCabin || !isInside || this.stage.inside < 0.8 || !this.mirror.unit) return;
    if (!this.cabin) {
      this.radar = new Chart(this.mirror, 256);
      this.cabin = new Cabin(this.game, this.library, this.mirror.colorOf(this.mirror.unit), this.radar.canvas);
    }
    this.cabin.update(this.stage, this.controls);
    if (now - (this.radarAt ?? 0) < 90) return;
    this.radarAt = now;
    this.radar.drawRadar(this.mirror.unit, this.controls.yaw ?? 0);
    if (this.cabin.radar) this.cabin.radar.needsUpdate = true;
  }
  // Un vehículo muy golpeado larga humo
  smokeFrame(now) {
    if (now - (this.smokedAt ?? 0) < 130) return;
    this.smokedAt = now;
    this.mirror.players.forEach(({ unit }) => {
      const piece = this.mirror.pieces.get(unit);
      if (piece?.def.move === 'roll' && piece.hp < piece.max * 0.4) this.effects.burst(piece.x + Math.sin(piece.r) * piece.size * 0.7, piece.z + Math.cos(piece.r) * piece.size * 0.7, { count: 1, color: '#55504a', speed: 0.5, size: 0.26, y: 0.9, life: 0.9, rise: 1.5, fall: -0.6 });
    });
  }
  // Un aro del color de cada uno, para encontrarse en el montón
  markPilots() {
    if (this.game.controls !== 'pilot' || this.stage.inside > 0.5) return;
    this.mirror.players.forEach((player) => {
      const unit = this.mirror.pieces.get(player.unit);
      if (unit) this.marks.ring(unit.x, unit.z, unit.size * 1.5, player.slot === this.mirror.slot && !this.isDemo ? '#ffffff' : this.mirror.colorOf(unit));
    });
  }
  setMood() {
    const { mirror, host } = this;
    if (mirror.over) return;
    this.sound.mood(host.time - this.heat < 7 || (mirror.wave && !mirror.wave.left) ? 'fight' : 'calm');
  }

  // ---------- Lo que pasa ----------
  hear(name, x, z, options = {}) {
    if (this.isDemo) return;
    const { focus, inside, seat, distance } = this.stage;
    const ear = inside > 0.5 && seat ? seat : focus;
    const far = Math.hypot(x - ear.x, z - ear.z);
    const volume = (options.volume ?? 1) / (1 + (far / (distance * 0.55)) ** 2);
    const spot = this.stage.toScreen(x, 0.5, z);
    this.sound.play(name, { ...options, volume, pan: ((spot.x / this.stage.width) * 2 - 1) * 0.6 });
  }
  isMine(piece) {
    return piece && piece.owner === this.mirror.slot;
  }
  play([name, x, z, ...data], time) {
    const { game, mirror, effects, stage, hud } = this;
    this.on[name]?.call(this, x, z, data, { game, mirror, effects, stage, hud, time });
    this.game.onEvent?.(this, name, x, z, data);
  }
  on = {
    shot(x, z, [index, id, angle, from, target], { game, mirror, effects, time }) {
      const weapon = game.weapons[game.arms[index]];
      const piece = mirror.pieces.get(from);
      const isOwn = from === mirror.me?.unit && piece;
      // La pieza propia ya está más adelante: el tiro sale de donde se la ve
      const nose = piece && !piece.foot ? piece.size + 0.5 : 0.3;
      const start = isOwn ? { x: piece.x + Math.sin(angle) * nose, z: piece.z + Math.cos(angle) * nose } : { x, z };
      effects.shoot(id, weapon, start.x, start.z, angle, target);
      this.pieces.note(from, 'lunge', time);
      if (isOwn && !weapon.auto) this.controls.kick = this.stage.pose.kick = 1;
      if (this.stage.inside < 0.5 || !isOwn) effects.burst(start.x, start.z, { count: 2, color: weapon.color, speed: 1.4, size: 0.1, y: 0.6, life: 0.14, rise: 0.6 });
      this.hear(weapon.sound, x, z, { volume: isOwn ? 0.7 : 0.5, rate: 1.1 - weapon.size * 0.5 });
    },
    swing(x, z, [index, from], { game, time, effects }) {
      const weapon = game.weapons[game.arms[index]];
      this.pieces.note(from, 'lunge', time);
      if (weapon.auto && weapon.area) effects.ring(x, z, weapon.area, weapon.color);
      if (weapon.sound !== 'hit') this.hear(weapon.sound, x, z, { volume: 0.5 });
    },
    spent(x, z, [id], { effects }) {
      effects.spend(id, x, z);
    },
    hit(x, z, [id, amount, by], { mirror, effects, stage, hud, time }) {
      const piece = mirror.pieces.get(id);
      if (!piece) return;
      piece.hurtAt = time;
      effects.burst(piece.x, piece.z, { count: 3, color: ['#fff3d6', mirror.colorOf(piece)], speed: 2.6, size: 0.09, y: piece.def.isBuilding ? 1 : piece.size * 1.2, life: 0.3 });
      this.hear('hit', x, z, { volume: 0.45, rate: piece.def.isBuilding ? 0.7 : 1 });
      const isOwn = this.isMine(piece);
      if (by === mirror.slot && this.game.controls === 'pilot') effects.text(piece.x, piece.z, amount, '#ffffff', amount >= 40 ? 20 : 15);
      if (isOwn || by === mirror.slot) this.heat = time;
      if (id === mirror.me?.unit) {
        stage.shake(Math.min(0.8, 0.25 + amount / 60));
        hud?.flash();
        navigator.vibrate?.(25);
      }
      if (isOwn && this.game.controls === 'command' && hud && !this.controls.isInView(piece)) hud.alarm(piece.x, piece.z);
    },
    dash(x, z, [id], { effects, mirror }) {
      effects.smoke(x, z, 10, '#e8e2d6', 0.3);
      if (id === mirror.me?.unit) this.stage.pose.kick = -1;
      this.hear('dash', x, z, { volume: 0.7 });
    },
    crash(x, z, [power, a, b], { effects, stage, mirror }) {
      effects.burst(x, z, { count: Math.min(26, Math.round(power * 2)), color: ['#ffe08a', '#ffffff', '#8b8f92'], speed: 3 + power * 0.5, size: 0.09, y: 0.7, life: 0.5, rise: 4 });
      effects.smoke(x, z, 5, '#b9b2a6', 0.35);
      const isOwn = [a, b].includes(mirror.me?.unit);
      stage.shake(isOwn ? Math.min(1, power / 12) : power / 40, x, z);
      if (isOwn) navigator.vibrate?.(Math.min(90, power * 7));
      this.hear('crunch', x, z, { volume: Math.min(1, 0.25 + power / 16), rate: 1.25 - Math.min(0.5, power / 30) });
    },
    boom(x, z, [size], { effects, stage }) {
      effects.ring(x, z, size, '#fff0c8');
      effects.burst(x, z, { count: 12, color: ['#ffdf9a', '#ff9a4a', '#6b5a4c'], speed: 2 + size * 1.5, size: 0.1 + size * 0.05, life: 0.5, rise: 3.4 });
      stage.shake(0.12 * size, x, z);
      this.hear('boom', x, z, { volume: Math.min(1, 0.3 + size * 0.14), rate: 1.5 - size * 0.12 });
    },
    fall(x, z, [type, team, id], { game, mirror, effects, stage }) {
      const def = game.units[game.types[type]];
      const colors = this.colorsOf(def, team);
      if (def.isBuilding) {
        effects.smoke(x, z, 26, '#cfc4b0', 0.7);
        effects.burst(x, z, { count: 24, color: colors, speed: 5, size: 0.24, y: 1, life: 0.9, rise: 5 });
        stage.shake(0.5, x, z);
        this.hear('crash', x, z);
        return;
      }
      if (team === -1) {
        effects.smoke(x, z, 5);
        return;
      }
      const big = Math.max(0.4, def.radius);
      effects.burst(x, z, { count: Math.round(8 + big * 10), color: colors, speed: 3 + big * 1.5, size: 0.1 + big * 0.12, life: 0.55, rise: 3 + big });
      this.hear('fall', x, z, { volume: 0.5, rate: 1.3 - Math.min(0.7, big * 0.4) });
      if (big > 1) stage.shake(0.7, x, z);
      const player = mirror.players.find(({ unit }) => unit === id);
      if (player && !this.isDemo && player.slot === mirror.slot) stage.shake(1);
    },
    take(x, z, [slot, type], { game, mirror, effects }) {
      if (slot !== mirror.slot) return;
      const { pickup, name } = game.units[game.types[type]];
      this.hear('take', x, z, { volume: pickup.xp && !pickup.heal ? 0.35 : 0.8, rate: 1 + Math.random() * 0.25, gap: 30 });
      if (pickup.heal) effects.text(x, z, `+${pickup.heal}`, '#7fc25a', 20);
      else if (!pickup.xp) effects.text(x, z, name, game.look.accent, 18);
    },
    level(x, z, [slot, level], { mirror, effects, game }) {
      effects.ring(x, z, 3, game.look.accent, 0.7);
      if (slot !== mirror.slot) return;
      effects.text(x, z, `Nivel ${level}`, game.look.accent, 22);
      this.hear('level', x, z);
    },
    enter(x, z, [id], { effects, mirror }) {
      effects.smoke(x, z, 8);
      if (id === mirror.me?.unit) this.stage.look(x, z, this.stage.inside < 0.5);
    },
    wave(x, z, [n, isBoss], { hud, game }) {
      hud?.shout(`Ola ${n}`, isBoss ? `Viene ${game.units[game.waves.boss.unit].name}` : '');
      if (!this.isDemo) this.sound.play('wave');
    },
    cleared(x, z, [n], { hud, game }) {
      if (n < game.goal.waves || !game.goal.waves) hud?.shout('Ola superada');
      if (!this.isDemo) this.sound.play('ready');
    },
    store(x, z, [owner, resource, amount], { mirror, effects, game }) {
      if (owner === mirror.slot && !this.isDemo) effects.text(x, z, `+${amount}`, Object.values(game.resources)[resource].color, 14);
    },
    work(x, z, [id, resource], { effects, game }) {
      const color = Object.values(game.resources)[resource]?.color ?? '#d9c49a';
      effects.burst(x, z, { count: 3, color, speed: 1.6, size: 0.08, y: 0.6, life: 0.35 });
      this.hear('work', x, z, { volume: 0.3, rate: resource === -1 ? 1.2 : 1 - resource * 0.1, gap: 70 });
    },
    site(x, z, data, { effects }) {
      effects.smoke(x, z, 10);
    },
    ready(x, z, [id, owner], { mirror, hud, effects }) {
      effects.ring(x, z, 3, '#ffffff', 0.6);
      if (owner !== mirror.slot || this.isDemo) return;
      hud.say(`Listo: ${mirror.pieces.get(id)?.def.name ?? 'obra'}`);
      this.sound.play('ready');
    },
    born(x, z, [id, owner], { mirror }) {
      if (owner === mirror.slot && !this.isDemo) this.hear('born', x, z, { volume: 0.5 });
    },
    learned(x, z, [owner, index], { mirror, hud, game }) {
      if (owner !== mirror.slot || this.isDemo) return;
      hud.say(`Listo: ${Object.values(game.upgrades)[index].name}`);
      this.sound.play('level');
    },
    beaten(x, z, [slot], { mirror, hud }) {
      hud?.say(slot === mirror.slot ? 'Tu aldea cayó' : `${mirror.players[slot].name} quedó afuera`);
    }
  };
  colorsOf(def, team) {
    def.bitColors ??= (Array.isArray(def.model) ? def.model : (this.game.models[def.model] ?? [])).map?.(({ color }) => color).filter((color) => color && color !== 'team').slice(0, 5) ?? [];
    const own = team === -1 || team === 9 ? [] : [this.game.look.team[team % this.game.look.team.length]];
    const list = [...def.bitColors, ...own];
    return list.length ? list : ['#cccccc'];
  }

  // Números para quien arma un juego: se ven con ?debug en la dirección
  showMeter() {
    const box = el('pre', { class: 'pf-meter' });
    this.root.append(box);
    let [frames, since, bytes] = [0, performance.now(), 0];
    this.meter = (now) => {
      frames++;
      if (now - since < 1000) return;
      const { host, mirror, stage } = this;
      const net = host.isOnline ? `\nbaja ${((host.bytes - bytes) / 1024).toFixed(1)} KB/s · envíos ${host.sent}` : '';
      box.textContent = `${Math.round((frames * 1000) / (now - since))} cuadros/s · ${mirror.pieces.size} piezas\n${stage.renderer.info.render.triangles} triángulos · nitidez ${stage.ratio.toFixed(1)}\npaso ${mirror.tick} · ${clock(mirror.tick / this.game.rate)}${net}`;
      bytes = host.bytes ?? 0;
      [frames, since] = [0, now];
    };
  }
  dispose() {
    cancelAnimationFrame(this.frameId);
    this.controls.dispose();
    this.hud?.dispose();
    this.portraits?.dispose();
    this.host.close();
    this.stage.dispose();
    this.stage.renderer.forceContextLoss();
    this.root.remove();
  }
}
