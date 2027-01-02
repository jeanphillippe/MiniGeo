/*
 * Mandos para dar órdenes a muchas piezas.
 * Mouse: clic elige, arrastrar hace un recuadro, clic derecho ordena, la rueda acerca, el botón del medio arrastra el mapa.
 * Táctil: un dedo arrastra el mapa, tocar elige u ordena, mantener y arrastrar hace un recuadro, dos dedos acercan.
 * Teclas: flechas o W A S D mueven el mapa, Ctrl + número arma un grupo, Esc suelta, Supr demuele, Espacio vuelve a casa.
 */
import { snap } from '../rules/map.js';

const HOLD = 320; // milisegundos para empezar un recuadro con el dedo
const PAN = { ArrowUp: [0, -1], KeyW: [0, -1], ArrowDown: [0, 1], KeyS: [0, 1], ArrowLeft: [-1, 0], KeyA: [-1, 0], ArrowRight: [1, 0], KeyD: [1, 0] };

export class CommandControls {
  constructor(session) {
    const { root, stage, game, mirror } = session;
    Object.assign(this, { session, stage, game, mirror });
    this.selected = new Set();
    this.groups = new Map();
    this.keys = new Set();
    this.fingers = new Map();
    this.box = null; // { from, to }
    this.plan = null; // edificio que se está por ubicar
    this.isMarch = true; // ir peleando
    this.center = { x: 0, z: 0 };
    this.stop = new AbortController();
    const on = (target, type, run, options = {}) => target.addEventListener(type, run, { signal: this.stop.signal, ...options });
    const { canvas } = stage;
    on(canvas, 'pointerdown', (e) => this.down(e));
    on(window, 'pointermove', (e) => this.move(e));
    ['pointerup', 'pointercancel'].forEach((type) => on(window, type, (e) => this.up(e, type === 'pointercancel')));
    on(canvas, 'wheel', (e) => stage.zoom(1 + Math.sign(e.deltaY) * 0.1), { passive: true });
    on(root, 'contextmenu', (e) => e.preventDefault());
    on(window, 'keydown', (e) => this.key(e));
    on(window, 'keyup', (e) => this.keys.delete(e.code));
    on(window, 'blur', () => this.keys.clear());
    this.goHome(true);
  }
  get own() {
    return [...this.mirror.pieces.values()].filter(({ owner }) => owner === this.mirror.slot);
  }
  get pieces() {
    return [...this.selected].map((id) => this.mirror.pieces.get(id)).filter(Boolean);
  }
  goHome(isNow = false) {
    const home = this.own.find(({ def }) => def.vital) ?? this.own[0];
    if (!home) return;
    this.goTo(home.x, home.z, isNow);
    if (isNow) return;
    this.pick([home.id]);
  }
  goTo(x, z, isNow = false) {
    this.center = { x, z };
    this.stage.look(x, z, isNow);
  }

  // ---------- Teclado ----------
  key(e) {
    if (e.target.closest?.('input, textarea')) return;
    const digit = e.code.match(/^Digit([1-9])$/)?.[1];
    if (digit) {
      if (e.ctrlKey || e.metaKey) {
        e.preventDefault();
        this.groups.set(digit, [...this.selected]);
      } else if (this.groups.has(digit)) {
        const isAgain = this.lastGroup === digit && performance.now() - this.lastGroupAt < 400;
        this.pick(this.groups.get(digit).filter((id) => this.mirror.pieces.has(id)));
        const [first] = this.pieces;
        if (isAgain && first) this.goTo(first.x, first.z);
        Object.assign(this, { lastGroup: digit, lastGroupAt: performance.now() });
      }
      return;
    }
    if (e.ctrlKey || e.metaKey) return;
    if (PAN[e.code]) {
      e.preventDefault();
      this.keys.add(e.code);
    } else if (e.code === 'Escape') {
      if (this.plan) this.setPlan(null);
      else if (this.selected.size) this.pick([]);
      else this.session.hud.pause();
    } else if (e.code === 'Space') {
      e.preventDefault();
      this.goHome();
    } else if (e.code === 'Delete') this.pieces.forEach(({ id }) => this.session.host.send('remove', id));
    else this.session.hud.press(e.code);
  }

  // ---------- Puntero ----------
  at(e) {
    const box = this.stage.canvas.getBoundingClientRect();
    return { x: e.clientX - box.left, y: e.clientY - box.top };
  }
  down(e) {
    const spot = this.at(e);
    const isTouch = e.pointerType !== 'mouse';
    this.stage.canvas.setPointerCapture?.(e.pointerId);
    this.fingers.set(e.pointerId, { ...spot, from: spot, button: e.button, isTouch, hasMoved: false });
    if (this.fingers.size === 2) {
      clearTimeout(this.holding);
      this.box = null;
      this.pinch = this.spread();
      return;
    }
    if (isTouch && !this.plan) this.holding = setTimeout(() => this.startHold(e.pointerId), HOLD);
    if (this.plan) this.movePlan(spot);
  }
  startHold(id) {
    const finger = this.fingers.get(id);
    if (!finger || finger.hasMoved || this.fingers.size > 1) return;
    this.box = { from: finger.from, to: finger.from };
    navigator.vibrate?.(12);
  }
  spread() {
    const [a, b] = [...this.fingers.values()];
    return { far: Math.hypot(a.x - b.x, a.y - b.y), x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 };
  }
  move(e) {
    const spot = this.at(e);
    this.pointer = { ...spot, isOver: e.target === this.stage.canvas, isTouch: e.pointerType !== 'mouse' };
    const finger = this.fingers.get(e.pointerId);
    if (this.plan && (finger || e.pointerType === 'mouse')) this.movePlan(spot);
    if (!finger) return;
    const before = { x: finger.x, y: finger.y };
    Object.assign(finger, spot);
    if (this.fingers.size === 2) {
      const now = this.spread();
      this.stage.zoom(this.pinch.far / Math.max(20, now.far));
      this.drag(this.pinch, now);
      this.pinch = now;
      for (const item of this.fingers.values()) item.hasMoved = true;
      return;
    }
    const isDrag = Math.hypot(spot.x - finger.from.x, spot.y - finger.from.y) > (finger.isTouch ? 10 : 5);
    if (!finger.hasMoved && !isDrag) return;
    finger.hasMoved = true;
    if (this.box) this.box.to = spot;
    else if (this.plan && finger.isTouch) return;
    else if (finger.isTouch || finger.button === 1) {
      clearTimeout(this.holding);
      this.drag(before, spot);
    } else if (finger.button === 0 && !this.plan) this.box = { from: finger.from, to: spot };
  }
  drag(from, to) {
    const [a, b] = [this.stage.toGround(from.x, from.y), this.stage.toGround(to.x, to.y)];
    if (a && b) this.pan(a.x - b.x, a.z - b.z);
  }
  pan(dx, dz) {
    const [w, d] = this.game.map.size;
    this.center = { x: Math.max(-w / 2, Math.min(w / 2, this.center.x + dx)), z: Math.max(-d / 2, Math.min(d / 2, this.center.z + dz)) };
    this.stage.look(this.center.x, this.center.z);
  }
  up(e, isLost) {
    const finger = this.fingers.get(e.pointerId);
    if (!finger) return;
    clearTimeout(this.holding);
    this.fingers.delete(e.pointerId);
    if (this.fingers.size) return; // queda el otro dedo del pellizco
    const spot = this.at(e);
    if (this.box) {
      const { box } = this;
      this.box = null;
      if (!isLost) this.pickBox(box, e.shiftKey);
      return;
    }
    if (isLost || (finger.hasMoved && !this.plan)) return;
    if (this.plan) {
      if (finger.button === 2) this.setPlan(null);
      else if (e.target === this.stage.canvas || finger.isTouch) this.place(e.shiftKey);
      return;
    }
    if (finger.button === 2) this.order(spot, e.shiftKey, e.altKey);
    else if (finger.button === 0) this.tap(spot, finger.isTouch, e.shiftKey);
  }

  // ---------- Elegir ----------
  // La pieza que está debajo de un punto de la pantalla
  find(spot, slack = 8) {
    let best = null;
    let least = Infinity;
    const ground = this.stage.toGround(spot.x, spot.y);
    for (const piece of this.mirror.pieces.values()) {
      if (piece.def.pickup) continue;
      if (piece.foot) {
        if (!ground) continue;
        const [w, d] = piece.foot;
        // También cuenta lo alto: se toca el techo, no solo el piso
        const tall = piece.def.isBuilding ? 1.4 : 1.1;
        if (Math.abs(ground.x - piece.x) < w / 2 + 0.15 && ground.z - piece.z < d / 2 + 0.15 && ground.z - piece.z > -d / 2 - tall && least > 40) [best, least] = [piece, 40];
        continue;
      }
      const at = this.stage.toScreen(piece.x, piece.size, piece.z);
      const edge = this.stage.toScreen(piece.x + piece.size, piece.size, piece.z);
      const far = Math.hypot(at.x - spot.x, at.y - spot.y);
      if (far < Math.abs(edge.x - at.x) + slack && far < least) [best, least] = [piece, far];
    }
    return best;
  }
  pick(ids, isMore = false) {
    if (!isMore) this.selected.clear();
    ids.forEach((id) => this.selected.add(id));
    this.session.hud.showSelection();
    if (ids.length) this.session.sound.play('click', { volume: 0.6 });
  }
  tap(spot, isTouch, isMore) {
    const piece = this.find(spot, isTouch ? 20 : 8);
    const isOwn = piece?.owner === this.mirror.slot;
    const isDouble = isOwn && this.tapped === piece.id && performance.now() - this.tappedAt < 380;
    Object.assign(this, { tapped: piece?.id, tappedAt: performance.now() });
    if (isDouble) {
      const near = this.own.filter((other) => other.type === piece.type && this.isInView(other));
      this.pick(near.map(({ id }) => id));
      return;
    }
    // Con el dedo no hay clic derecho: si hay algo elegido, tocar ordena
    const workers = this.pieces.some(({ def }) => def.builds > 0);
    const isJob = isOwn && workers && (piece.extra < 0 || (piece.def.isBuilding && (piece.hp < piece.max || piece.def.gives)));
    if (isTouch && this.pieces.some(({ owner, def }) => owner === this.mirror.slot && (def.speed > 0 || def.trains.length)) && (!isOwn || isJob)) {
      this.order(spot);
      return;
    }
    if (isOwn && isMore && this.selected.has(piece.id)) {
      this.selected.delete(piece.id);
      this.session.hud.showSelection();
    } else this.pick(piece ? [piece.id] : [], isMore && isOwn);
  }
  isInView({ x, z }) {
    const spot = this.stage.toScreen(x, 0.5, z);
    return spot.isAhead && spot.x > 0 && spot.y > 0 && spot.x < this.stage.width && spot.y < this.stage.height;
  }
  pickBox({ from, to }, isMore) {
    const [left, right] = [Math.min(from.x, to.x), Math.max(from.x, to.x)];
    const [top, bottom] = [Math.min(from.y, to.y), Math.max(from.y, to.y)];
    const inside = this.own.filter((piece) => {
      const spot = this.stage.toScreen(piece.x, piece.size * 0.8, piece.z);
      return spot.x > left && spot.x < right && spot.y > top && spot.y < bottom;
    });
    // Si hay soldados, los prefiere a los que trabajan, y a las personas antes que a los edificios
    const movers = inside.filter(({ def }) => def.speed > 0);
    const fighters = movers.filter(({ def }) => def.weapon && !def.builds);
    const list = fighters.length ? fighters : movers.length ? movers : inside.slice(0, 1);
    this.pick(list.map(({ id }) => id), isMore);
  }
  get idle() {
    return this.own.filter(({ def, state, extra, isMoving }) => def.builds > 0 && state === 0 && !isMoving && extra >= 0);
  }

  // ---------- Ordenar ----------
  order(spot, isNext = false, isQuiet = false) {
    const { host, sound, effects } = this.session;
    const mine = this.pieces.filter(({ owner, extra }) => owner === this.mirror.slot && extra >= 0);
    if (!mine.length) return;
    const ground = this.stage.toGround(spot.x, spot.y);
    const target = this.find(spot, 14);
    const movers = mine.filter(({ def }) => def.speed > 0);
    const ids = (list) => list.map(({ id }) => id);
    const { accent } = this.game.look;
    const mark = (x, z, size, color) => effects.ring(x, z, size, color, 0.5);
    if (!movers.length) {
      if (!ground) return;
      mine.filter(({ def }) => def.trains.length).forEach(({ id }) => host.send('rally', id, ground.x, ground.z, target?.id ?? 0));
      mark(ground.x, ground.z, 1, accent);
      sound.play('order');
      return;
    }
    const isFoe = target && target.team !== this.mirror.team && target.team !== -1;
    const builders = movers.filter(({ def }) => def.builds > 0);
    const gatherers = target?.def.gives && !isFoe && target.extra >= 0 ? movers.filter(({ def }) => def.gathers[target.def.gives]) : [];
    const isSite = target?.owner === this.mirror.slot && target.def.isBuilding && (target.extra < 0 || target.hp < target.max);
    sound.play('order');
    if (isFoe) {
      host.send('attack', ids(movers), target.id, isNext);
      mark(target.x, target.z, target.size * 1.6, '#e2533f');
      return;
    }
    if (isSite && builders.length) host.send('help', ids(builders), target.id);
    else if (gatherers.length) host.send('gather', ids(gatherers), target.id, isNext);
    if ((isSite && builders.length) || gatherers.length) {
      mark(target.x, target.z, target.size * 1.6, accent);
      return;
    }
    if (!ground) return;
    const fighters = movers.filter(({ def }) => def.weapon && !def.builds);
    const others = movers.filter((piece) => !fighters.includes(piece));
    if (fighters.length) host.send('go', ids(fighters), ground.x, ground.z, this.isMarch && !isQuiet, isNext);
    if (others.length) host.send('go', ids(others), ground.x, ground.z, false, isNext);
    mark(ground.x, ground.z, 1, this.isMarch && fighters.length && !isQuiet ? '#e2533f' : accent);
  }

  // ---------- Construir ----------
  setPlan(type) {
    if (this.ghost) this.stage.scene.remove(this.ghost);
    this.ghost = null;
    this.plan = type;
    if (type) {
      const color = this.game.look.team[this.mirror.players[this.mirror.slot].color];
      this.ghost = this.session.library.single(this.game.units[type].model, color, (material) => Object.assign(material.clone(), { transparent: true, opacity: 0.6 }));
      this.ghost.visible = false;
      this.stage.scene.add(this.ghost);
      if (this.pointer?.isOver) this.movePlan(this.pointer);
    }
    this.session.hud.showPlan(type);
  }
  movePlan(spot) {
    // Con el dedo, un poco más arriba: si no, la mano lo tapa
    const ground = this.stage.toGround(spot.x, spot.y - (this.pointer?.isTouch ? 46 : 0));
    if (!ground || !this.ghost) return;
    const def = this.game.units[this.plan];
    this.planAt = snap(def, ground.x, ground.z);
    const { vision, nav } = this.mirror;
    this.isFine = nav.fits(this.planAt.x, this.planAt.z, def.foot) && (!vision || vision.known[vision.at(this.planAt.x, this.planAt.z)] === 1);
    this.ghost.position.set(this.planAt.x, 0.02, this.planAt.z);
    this.ghost.visible = true;
  }
  place(isMore) {
    const { host, sound, hud } = this.session;
    if (!this.planAt || !this.ghost.visible) return;
    if (!this.isFine) {
      hud.say('Ahí no entra. Busca un lugar libre');
      sound.play('alert', { volume: 0.5 });
      return;
    }
    const builders = this.pieces.filter(({ def }) => def.makes.includes(this.plan)).map(({ id }) => id);
    host.send('build', builders, this.plan, this.planAt.x, this.planAt.z, isMore);
    sound.play('work');
    if (!isMore) this.setPlan(null);
  }

  // ---------- Una vez por cuadro ----------
  step() {}
  frame(secs) {
    let [dx, dz] = [0, 0];
    this.keys.forEach((code) => {
      dx += PAN[code][0];
      dz += PAN[code][1];
    });
    if (dx || dz) this.pan(dx * secs * this.stage.distance * 1.1, dz * secs * this.stage.distance * 1.1);
    for (const id of this.selected) if (!this.mirror.pieces.has(id)) this.selected.delete(id) && this.session.hud.showSelection();
  }
  mark(marks) {
    const { look } = this.game;
    this.pieces.forEach((piece) => marks.under(piece, piece.team === this.mirror.team ? '#ffffff' : piece.team === -1 ? look.accent : '#e2533f'));
    const [only] = this.pieces;
    const rally = this.selected.size === 1 && this.mirror.me?.q[only?.id]?.[3];
    if (rally) marks.ring(rally[0], rally[1], 0.5, look.accent);
    if (this.plan && this.ghost?.visible) {
      const [w, d] = this.game.units[this.plan].foot;
      marks.put(marks.frames, this.planAt.x, this.planAt.z, (w / 2) * Math.SQRT2, (d / 2) * Math.SQRT2, this.isFine ? '#b8f08a' : '#ff6a55');
    }
  }
  draw(overlay) {
    if (this.box) overlay.box(this.box.from, this.box.to);
  }
  dispose() {
    this.stop.abort();
    clearTimeout(this.holding);
  }
}
