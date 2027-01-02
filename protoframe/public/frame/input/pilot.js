/*
 * Mandos para manejar una pieza: teclado y mouse, o los dos pulgares. Sirven para la vista de afuera y la de adentro.
 * ThumbPad: el aro va a buscar el pulgar adonde se apoye, y con el uso descansa donde la mano llega sola.
 */
import { clamp, gap } from '../rules/base.js';

const REACH = 42; // recorrido del pulgar, en píxeles
const KEYS = { up: ['KeyW', 'ArrowUp'], down: ['KeyS', 'ArrowDown'], left: ['KeyA', 'ArrowLeft'], right: ['KeyD', 'ArrowRight'] };

class ThumbPad {
  constructor(root, side, on) {
    this.on = on;
    this.zone = Object.assign(document.createElement('div'), { className: `pf-zone pf-zone-${side}` });
    this.ring = Object.assign(document.createElement('div'), { className: 'pf-ring' });
    this.knob = Object.assign(document.createElement('div'), { className: 'pf-knob' });
    this.ring.append(this.knob);
    this.zone.append(this.ring);
    root.append(this.zone);
    this.finger = null;
    this.zone.addEventListener('pointerdown', (e) => this.start(e));
    this.zone.addEventListener('pointermove', (e) => e.pointerId === this.finger && this.move(e));
    ['pointerup', 'pointercancel'].forEach((type) => this.zone.addEventListener(type, (e) => e.pointerId === this.finger && this.release()));
  }
  spot({ clientX, clientY }) {
    const box = this.zone.getBoundingClientRect();
    return { x: clientX - box.left, y: clientY - box.top };
  }
  start(e) {
    if (e.pointerType === 'mouse' || this.finger !== null) return;
    e.preventDefault();
    this.finger = e.pointerId;
    this.zone.setPointerCapture(e.pointerId);
    this.center = this.spot(e);
    this.last = this.center;
    this.place(this.center);
    this.ring.classList.add('held');
    this.on(0, 0, true, 0);
  }
  move(e) {
    const spot = this.spot(e);
    let [x, y] = [spot.x - this.center.x, spot.y - this.center.y];
    const far = Math.hypot(x, y);
    // Si el pulgar se va lejos, el aro lo acompaña
    if (far > REACH * 1.5) {
      this.center = { x: this.center.x + (x / far) * (far - REACH * 1.5), y: this.center.y + (y / far) * (far - REACH * 1.5) };
      this.place(this.center);
      [x, y] = [spot.x - this.center.x, spot.y - this.center.y];
    }
    const scale = 1 / Math.max(REACH, Math.hypot(x, y));
    this.knob.style.translate = `${x * scale * REACH}px ${y * scale * REACH}px`;
    this.on(x * scale, y * scale, true, spot.x - this.last.x);
    this.last = spot;
  }
  release() {
    this.finger = null;
    this.ring.classList.remove('held');
    this.knob.style.translate = '';
    this.home = this.home ? { x: this.home.x + (this.center.x - this.home.x) * 0.35, y: this.home.y + (this.center.y - this.home.y) * 0.35 } : this.center;
    this.place(this.home);
    this.on(0, 0, false, 0);
  }
  place({ x, y }) {
    Object.assign(this.ring.style, { left: `${x}px`, top: `${y}px`, right: 'auto', bottom: 'auto' });
  }
}

export class PilotControls {
  constructor(session) {
    const { root, stage, game } = session;
    Object.assign(this, { session, stage, game, n: 0, yaw: 0, turn: 0, aimOff: 0, kick: 0 });
    this.keys = new Set();
    this.mouse = { x: stage.width / 2, y: stage.height / 3, isDown: false, isUsed: false };
    this.left = { x: 0, y: 0 };
    this.right = { x: 0, y: 0, isOn: false };
    this.isInside = game.camera.view === 'inside';
    this.stop = new AbortController();
    const on = (target, type, run, options = {}) => target.addEventListener(type, run, { signal: this.stop.signal, ...options });
    on(window, 'keydown', (e) => {
      if (e.target.closest?.('input, textarea') || e.ctrlKey || e.metaKey) return;
      if (e.code === 'KeyV' && !e.repeat) this.toggle();
      if (e.code === 'Escape') session.hud.pause();
      const choice = session.mirror.me?.pick?.[Number(e.code.match(/^Digit([1-9])$/)?.[1]) - 1];
      if (choice) session.hud.choose(choice);
      if (e.code.startsWith('Arrow') || e.code === 'Space') e.preventDefault();
      this.keys.add(e.code);
    });
    on(window, 'keyup', (e) => this.keys.delete(e.code));
    on(window, 'blur', () => {
      this.keys.clear();
      this.mouse.isDown = false;
    });
    on(root, 'pointermove', (e) => {
      if (e.pointerType !== 'mouse') return;
      const box = stage.canvas.getBoundingClientRect();
      Object.assign(this.mouse, { x: e.clientX - box.left, y: e.clientY - box.top, isUsed: true });
      if (document.pointerLockElement) this.yaw -= e.movementX * 0.0026;
    });
    on(root, 'pointerdown', (e) => {
      if (e.pointerType !== 'mouse' || e.button !== 0 || e.target.closest('button, input, .pf-card, .pf-panel')) return;
      this.mouse.isDown = true;
      if (this.isInside && game.camera.inside.drive === 'walk') stage.canvas.requestPointerLock?.();
    });
    on(window, 'pointerup', (e) => e.pointerType === 'mouse' && (this.mouse.isDown = false));
    on(root, 'wheel', (e) => !this.isInside && stage.zoom(1 + Math.sign(e.deltaY) * 0.1), { passive: true });
    on(root, 'contextmenu', (e) => e.preventDefault());
    this.pads = document.createElement('div');
    this.pads.className = 'pf-pads';
    root.append(this.pads);
    new ThumbPad(this.pads, 'left', (x, y) => (this.left = { x, y }));
    new ThumbPad(this.pads, 'right', (x, y, isOn, dx) => {
      this.right = { x, y, isOn };
      if (this.isInside && isOn) this.yaw -= dx * 0.0075;
    });
  }
  toggle() {
    if (!this.game.camera.switch) return;
    this.isInside = !this.isInside;
    if (!this.isInside) document.exitPointerLock?.();
    this.session.hud.showView(this.isInside);
  }
  has(name) {
    return KEYS[name].some((code) => this.keys.has(code));
  }

  // ---------- Una vez por paso de la simulación ----------
  step() {
    const { host, mirror } = this.session;
    this.n++;
    const { unit } = mirror;
    if (!unit) {
      mirror.predict(this.n, { x: 0, z: 0 }, 0);
      this.yaw = null;
      return;
    }
    this.yaw ??= unit.r;
    if (this.seated !== unit.id) {
      this.seated = unit.id;
      this.yaw = unit.r;
    }
    const { car } = unit.def;
    const x = clamp((this.has('right') ? 1 : 0) - (this.has('left') ? 1 : 0) + this.left.x, -1, 1);
    const y = clamp((this.has('up') ? 1 : 0) - (this.has('down') ? 1 : 0) - this.left.y, -1, 1);
    const want = car ? this.readCar(x, y) : this.isInside ? this.readInside(unit, x, y) : this.readOutside(unit, x, y);
    const isFire = !this.session.isBusy && (this.mouse.isDown || this.keys.has('Space') || (this.right.isOn && (this.isInside || Math.hypot(this.right.x, this.right.y) > 0.25)));
    const aim = Math.round(want.aim * 50) / 50;
    const [wx, wz] = [want.x, want.z].map((value) => Math.round(value * 20) / 20);
    mirror.predict(this.n, norm(wx, wz), aim);
    host.send('steer', this.n, wx, wz, aim, isFire ? 1 : 0);
  }
  // Un auto: los costados mueven el volante. Desde afuera alcanza con señalar hacia dónde ir
  readCar(x, y) {
    const { pilot } = this.session.mirror;
    const r = pilot?.r ?? this.yaw;
    this.push = y;
    this.aimOff = 0;
    if (!this.isInside) {
      const long = Math.max(1, Math.hypot(x, y));
      this.turn += (0 - this.turn) * 0.2;
      return { x: x / long, z: -y / long, aim: r };
    }
    const side = clamp(x + (this.mouse.isDown && this.mouse.isUsed ? ((this.mouse.x / this.stage.width) * 2 - 1) * 1.4 : 0), -1, 1);
    this.turn += (side - this.turn) * 0.25;
    const gas = Math.abs(y) > 0.12 ? Math.abs(y) : Math.abs(this.turn) > 0.1 ? 0.06 : 0;
    const angle = y < -0.12 ? r + Math.PI + this.turn * 0.9 : r - this.turn * 0.9;
    return { x: Math.sin(angle) * gas, z: Math.cos(angle) * gas, aim: r };
  }
  readOutside(unit, x, y) {
    this.turn = 0;
    const long = Math.max(1, Math.hypot(x, y));
    const want = { x: x / long, z: -y / long };
    let aim = this.aimed ?? unit.r;
    if (this.right.isOn && Math.hypot(this.right.x, this.right.y) > 0.25) aim = this.help(unit, Math.atan2(this.right.x, this.right.y), 0.22);
    else if (this.mouse.isUsed) {
      const spot = this.stage.toGround(this.mouse.x, this.mouse.y, 0.6);
      if (spot) aim = Math.atan2(spot.x - unit.x, spot.z - unit.z);
    } else if (x || y) aim = Math.atan2(want.x, want.z);
    this.aimed = aim;
    this.yaw = aim;
    return { ...want, aim };
  }
  readInside(unit, x, y) {
    const { inside } = this.game.camera;
    const { rate } = this.game;
    const isWalk = inside.drive === 'walk';
    this.turn += ((isWalk ? 0 : x) - this.turn) * 0.22;
    // Con el mouse cerca de un costado también gira, despacio
    const side = this.mouse.isUsed && !document.pointerLockElement ? (this.mouse.x / this.stage.width) * 2 - 1 : 0;
    const edge = Math.sign(side) * Math.max(0, Math.abs(side) - 0.62) * 1.6;
    this.yaw -= ((this.turn + edge) * inside.turn) / rate;
    const [sin, cos] = [Math.sin(this.yaw), Math.cos(this.yaw)];
    const push = isWalk ? y : y < 0 ? y * 0.65 : y;
    const slide = isWalk ? x : 0;
    const want = { x: sin * push - cos * slide, z: cos * push + sin * slide };
    // La mira va adonde está el mouse; sin mouse, al medio
    let off = 0;
    if (side) off = -Math.atan(side * Math.tan((this.stage.camera.fov * Math.PI) / 360) * this.stage.camera.aspect);
    const aim = this.help(unit, this.yaw + off, inside.help);
    this.aimOff = aim - this.yaw;
    this.push = push;
    this.aimed = aim;
    return { ...want, aim };
  }
  // Corrige apenas la puntería hacia quien esté casi en la mira, calculando adónde va a estar
  help(unit, aim, most) {
    const { mirror } = this.session;
    const weapon = this.game.weapons[unit.def.weapon];
    this.locked = null;
    if (!weapon) return aim;
    let least = Infinity;
    let best = aim;
    for (const piece of mirror.pieces.values()) {
      if (piece.team === unit.team || piece.team === -1 || piece.def.pickup || piece.hp <= 0) continue;
      const far = gap(unit, piece);
      if (far > weapon.range * 1.1) continue;
      const [a, b] = [piece.snaps[0], piece.snaps.at(-1)];
      const time = b.time - a.time > 0.01 && weapon.speed ? far / weapon.speed / (b.time - a.time) : 0;
      const angle = Math.atan2(piece.x + (b.x - a.x) * Math.min(time, 12) - unit.x, piece.z + (b.z - a.z) * Math.min(time, 12) - unit.z);
      const off = Math.abs(Math.atan2(Math.sin(angle - aim), Math.cos(angle - aim)));
      if (off > most + Math.min(0.25, piece.size / (far + 1)) || off + far * 0.01 > least) continue;
      if (piece.foot === null && !mirror.nav.isClear(unit.x, unit.z, piece.x, piece.z, 0.1)) continue;
      least = off + far * 0.01;
      best = angle;
      this.locked = piece;
    }
    return aim + Math.atan2(Math.sin(best - aim), Math.cos(best - aim));
  }

  // ---------- Una vez por cuadro ----------
  frame(secs) {
    const { mirror, stage } = this.session;
    const { unit, pilot } = mirror;
    if (!unit || !pilot) return;
    const top = unit.def.speed * (mirror.me.speed ?? 1);
    const speed = Math.min(1, Math.hypot(pilot.vx, pilot.vz) / top);
    // Entre un paso y otro la mirada sigue girando, así no se ve a saltos
    const { car } = unit.def;
    if (car) this.yaw = unit.r;
    const between = this.isInside && !car ? ((this.turn * this.game.camera.inside.turn) / this.game.rate) * this.session.host.share : 0;
    stage.sit(unit, { yaw: (this.yaw ?? unit.r) - between, turn: this.turn, push: this.push ?? 0, speed }, secs);
    stage.look(unit.x, unit.z);
    this.kick = Math.max(0, this.kick - secs * 5);
  }
  draw(overlay) {
    if (!this.isInside || this.stage.inside < 0.9) return;
    const { mirror, stage } = this.session;
    const { unit } = mirror;
    if (!unit) return;
    const { accent } = this.game.look;
    const far = this.locked ? gap(unit, this.locked) + 1 : 12;
    const aim = this.yaw + this.aimOff;
    const spot = stage.toScreen(unit.x + Math.sin(aim) * far, 0.7, unit.z + Math.cos(aim) * far);
    if (unit.def.weapon) overlay.aim(spot.x, spot.y, this.locked, accent);
    const told = new Set(); // una flecha por dirección, aunque vengan veinte
    for (const piece of mirror.pieces.values()) {
      if (piece.team === unit.team || piece.team === -1 || piece.def.pickup || !piece.def.speed) continue;
      const away = gap(unit, piece);
      if (away > 24) continue;
      const side = this.yaw - Math.atan2(piece.x - unit.x, piece.z - unit.z);
      const off = Math.atan2(Math.sin(side), Math.cos(side));
      const way = Math.round(off * 4);
      if (Math.abs(off) > 0.75 && !told.has(way) && told.add(way)) overlay.threat(off, away, mirror.colorOf(piece));
    }
  }
  dispose() {
    this.stop.abort();
    this.pads.remove();
    document.exitPointerLock?.();
  }
}
const norm = (x, z) => {
  const long = Math.max(1, Math.hypot(x, z));
  return { x: x / long, z: z / long };
};
