/*
 * Quantum Frontier: los mandos del celular y el cambio de armas en vuelo
 * ThumbPad: la cruceta y el botón de disparo. Van a buscar el pulgar: si se apoya cerca pero afuera del aro, el aro se corre hasta ahí,
 *   y con el uso el lugar de descanso queda donde la mano llega sola. Todo dentro de un rango (THUMB), para que no se pierdan de vista.
 *   En la cabina, la palanca y el botón dibujados siguen al aro (Cabin.moveGrip) y las consolas se acomodan en el próximo despegue.
 * WeaponSwap: mantener apretada un arma de la barra abre las demás que tiene el piloto, para poner otra en ese lugar sin aterrizar.
 * Se carga después de arsenal.js y antes de quantumfrontier.js.
 */

// ---------- Medidas ----------
// Las distancias de THUMB van en píxeles, contadas desde donde los pone el CSS
const THUMB = {
  reach: 40, // recorrido de la cruceta
  slack: 26, // cuánto más allá de ese recorrido va el pulgar antes de que el aro lo siga
  rise: [0.22, 130], // hasta dónde suben: parte del alto de la pantalla, con un máximo
  drop: 44, // hasta dónde bajan mientras se tocan. El lugar de descanso no baja: ahí es donde se perdían
  inward: 46, // cuánto se corren hacia el centro
  start: 24, // cuánto más arriba que antes empiezan
  learn: 0.35 // qué parte del camino hacia el pulgar hace el descanso cada vez que lo tuvo que ir a buscar
};
const THUMB_KEY = 'quantumfrontier-mandos';
const SWAP = {
  hold: 350, // milisegundos con el dedo apoyado
  slide: 14, // píxeles que se puede mover en ese tiempo
  ready: 60 // pasos que tarda en quedar lista el arma recién puesta: si no, cambiar sería disparar todas seguidas
};
const between = (value, min, max) => Math.max(min, Math.min(max, value));

// ---------- Mandos ----------
class ThumbPad {
  // inward: hacia dónde queda el centro de la pantalla, 1 o -1. on: { start, move, end }, con la distancia del pulgar al centro del aro
  constructor(id, inward, on, follows) {
    this.id = id;
    this.inward = inward;
    this.on = on;
    this.follows = follows; // el aro acompaña al pulgar que se va lejos
    this.element = document.getElementById(id);
    this.touch = null; // número del dedo que lo maneja
    this.live = { x: 0, y: 0 }; // corrimiento de ahora. y hacia arriba
    this.load();
    // El dedo puede caer en el aro o en la zona de alrededor: es lo mismo
    [this.element, document.getElementById(`${id}Zone`)].forEach((target) => {
      target.addEventListener('touchstart', (e) => this.start(e), { passive: false });
      target.addEventListener('touchmove', (e) => this.move(e), { passive: false });
      ['touchend', 'touchcancel'].forEach((type) => target.addEventListener(type, (e) => this.find(e) && this.release()));
    });
  }
  // Parado y acostado se agarra distinto: cada uno recuerda lo suyo
  get slot() {
    return `${this.id}-${window.innerWidth < viewHeight() ? 'parado' : 'acostado'}`;
  }
  static saved() {
    try {
      return JSON.parse(localStorage.getItem(THUMB_KEY)) || {};
    } catch {
      return {};
    }
  }
  load() {
    const [x, y] = ThumbPad.saved()[this.slot] ?? [];
    this.home = this.fit({ x: Number.isFinite(x) ? x : 0, y: Number.isFinite(y) ? y : THUMB.start }, 0);
    if (this.touch === null) this.place(this.home);
  }
  save() {
    try {
      localStorage.setItem(THUMB_KEY, JSON.stringify({ ...ThumbPad.saved(), [this.slot]: [Math.round(this.home.x), Math.round(this.home.y)] }));
    } catch {
      // sin permiso para guardar: vale para esta partida
    }
  }
  fit({ x, y }, drop = THUMB.drop) {
    const [share, most] = THUMB.rise;
    const [min, max] = this.inward > 0 ? [0, THUMB.inward] : [-THUMB.inward, 0];
    return { x: between(x, min, max), y: between(y, -drop, Math.min(most, viewHeight() * share)) };
  }
  place(spot) {
    this.live = spot;
    this.element.style.translate = `${spot.x}px ${-spot.y}px`;
  }
  // Centro del aro en la pantalla, corrido lo que diga spot. null si no se está mostrando
  spot({ x, y } = this.live) {
    const { offsetLeft, offsetTop, offsetWidth, offsetHeight } = this.element;
    return offsetWidth ? { x: offsetLeft + offsetWidth / 2 + x, y: offsetTop + offsetHeight / 2 - y } : null;
  }
  find(e) {
    return [...e.changedTouches].find(({ identifier }) => identifier === this.touch);
  }
  start(e) {
    e.preventDefault();
    if (this.touch !== null) return;
    const [touch] = e.changedTouches;
    this.touch = touch.identifier;
    this.element.classList.add('held');
    this.center = this.spot();
    const [x, y] = [touch.clientX, touch.clientY];
    // Dentro del aro queda todo como está: tocar un costado ya es una dirección
    this.isFar = Math.hypot(x - this.center.x, y - this.center.y) > this.element.offsetWidth / 2;
    if (this.isFar) this.moveTo({ x, y });
    this.on.start(x - this.center.x, y - this.center.y, touch);
  }
  // center es el punto desde el que se mide el pulgar. El aro lo acompaña hasta donde le permite el rango
  moveTo(center) {
    const rest = this.spot({ x: 0, y: 0 });
    this.center = center;
    this.place(this.fit({ x: center.x - rest.x, y: rest.y - center.y }));
  }
  move(e) {
    e.preventDefault();
    const touch = this.find(e);
    if (!touch) return;
    let [x, y] = [touch.clientX - this.center.x, touch.clientY - this.center.y];
    const away = Math.hypot(x, y);
    const extra = away - THUMB.reach - THUMB.slack;
    if (this.follows && extra > 0) {
      this.moveTo({ x: this.center.x + (x / away) * extra, y: this.center.y + (y / away) * extra });
      [x, y] = [touch.clientX - this.center.x, touch.clientY - this.center.y];
    }
    this.on.move(x, y, touch);
  }
  release() {
    if (this.touch === null) return;
    this.touch = null;
    this.element.classList.remove('held');
    if (this.isFar) {
      const { home } = this;
      const spot = this.fit(this.live, 0);
      this.home = { x: home.x + (spot.x - home.x) * THUMB.learn, y: home.y + (spot.y - home.y) * THUMB.learn };
      this.save();
    }
    this.place(this.home);
    this.on.end();
  }
}
// Los dos mandos juntos
class ThumbPads {
  constructor(game) {
    const { touchControls } = game;
    const knob = document.getElementById('dpadInner');
    const steer = (x, y) => {
      const scale = Math.min(1, THUMB.reach / (Math.hypot(x, y) || 1));
      knob.style.transform = `translate(${x * scale}px, ${y * scale}px)`;
      touchControls.moveX = (x * scale) / THUMB.reach;
      touchControls.moveY = (y * scale) / THUMB.reach;
    };
    this.left = new ThumbPad('dpad', 1, { start: steer, move: steer, end: () => steer(0, 0) }, true);
    // Desde la cabina, sin soltar el disparo se apunta: el dedo que arrastra gira la nave
    let last = null;
    this.right = new ThumbPad('fireBtn', -1, {
      start: (x, y, { clientX, clientY }) => {
        last = [clientX, clientY];
        touchControls.firing = game.fireQueued = true;
      },
      move: (x, y, { clientX, clientY }) => {
        if (game.cockpit.isOn) game.cockpit.drag(clientX - last[0], clientY - last[1]);
        last = [clientX, clientY];
      },
      end: () => {
        touchControls.firing = false;
        this.share();
      }
    });
    this.share();
  }
  get both() {
    return [this.left, this.right];
  }
  // Cambia cuando cambia el lugar de descanso, de a pasos: la cabina se arma de nuevo solo si vale la pena
  get key() {
    return this.both.flatMap(({ home }) => [home.x, home.y]).map((value) => Math.round(value / 10)).join();
  }
  // Los carteles de abajo suben con los mandos
  share() {
    document.getElementById('gameContainer').style.setProperty('--thumbs', `${Math.round(Math.max(...this.both.map(({ home }) => home.y)))}px`);
  }
  resize() {
    this.both.forEach((pad) => pad.load());
    this.share();
  }
  release() {
    this.both.forEach((pad) => pad.release());
  }
}

// ---------- Cambio de armas en vuelo ----------
class WeaponSwap {
  constructor(game) {
    this.game = game;
    this.panel = document.getElementById('weaponSwap');
    this.info = document.getElementById('weaponSwapInfo');
    this.grid = document.getElementById('weaponSwapList');
    this.out = null; // el arma que se va
    this.pressed = null; // el dedo que está apoyado: { id, x, y }
    window.addEventListener('pointermove', (e) => this.slide(e));
    ['pointerup', 'pointercancel'].forEach((type) => window.addEventListener(type, (e) => this.lift(e)));
    // Tocar en cualquier otro lado lo cierra, y ese toque sirve igual
    document.addEventListener('pointerdown', (e) => this.isOpen && !e.target.closest('#weaponSwap, #weaponBar') && this.close(), true);
    document.getElementById('weaponBar').addEventListener('contextmenu', (e) => e.preventDefault());
  }
  get isOpen() {
    return !this.panel.hidden;
  }
  get others() {
    const { weapons, loadout } = this.game.progress;
    const order = [...QFWorld.TYPE_LIST, undefined];
    return weapons.filter((id) => !loadout.includes(id)).sort((a, b) => order.indexOf(WEAPONS[a].type) - order.indexOf(WEAPONS[b].type) || a - b);
  }
  // Apoyó el dedo, el mouse o la tecla sobre un arma de la barra
  press(id, spot = null) {
    this.cancel();
    if (this.isOpen && this.out !== id) this.close();
    this.pressed = spot;
    this.timer = setTimeout(() => this.open(id), SWAP.hold);
  }
  cancel() {
    clearTimeout(this.timer);
    this.timer = null;
  }
  open(id) {
    const { game } = this;
    this.timer = null;
    if (!game.gameStarted || game.isGameOver || game.isReading || game.landingState !== 'none' || !game.progress.loadout.includes(id)) return;
    const { others } = this;
    if (!others.length) {
      game.showNotification('No tienes otras armas. Las dejan los jefes y se venden en la estación');
      return;
    }
    this.out = id;
    this.grid.replaceChildren(
      ...others.map((other) => {
        const { name } = WEAPONS[other];
        const button = node('button', 'swap-weapon', weaponIcon(other), node('span', '', name));
        button.dataset.id = other;
        button.style.setProperty('--type', cssColor(weaponColor(WEAPONS[other])));
        button.addEventListener('click', () => this.pick(other));
        return button;
      })
    );
    this.point(null);
    this.panel.hidden = false;
    game.weaponSlots.forEach(({ id: other, slot }) => slot.classList.toggle('leaving', other === id));
    game.audioManager.play('open', { volume: 0.5, rate: 1.3 });
  }
  close() {
    this.cancel();
    this.panel.hidden = true;
    this.out = null;
    this.game.weaponSlots.forEach(({ slot }) => slot.classList.remove('leaving'));
  }
  // Con el cartel abierto por otra cosa, no tiene sentido
  review() {
    if (this.isOpen && (this.game.isGameOver || this.game.landingState !== 'none')) this.close();
  }
  pick(id) {
    const { out } = this;
    this.close();
    this.game.swapWeapon(out, id);
  }
  // Marca un arma y cuenta qué hace
  point(id) {
    this.aimed = id;
    [...this.grid.children].forEach((button) => button.classList.toggle('aimed', Number(button.dataset.id) === id));
    const { name, detail } = WEAPONS[id ?? this.out];
    const line = id ? `${weaponTags(WEAPONS[id])}. ${detail}` : 'Elige la que va en su lugar';
    this.info.replaceChildren(node('strong', '', name), ` ${line}`);
  }
  // Sin levantar el dedo se puede ir hasta el arma y soltar ahí
  under({ clientX, clientY }) {
    const id = document.elementFromPoint(clientX, clientY)?.closest?.('.swap-weapon')?.dataset.id;
    return id ? Number(id) : null;
  }
  slide(e) {
    if (this.isOpen && (e.pointerType === 'mouse' || this.pressed?.pointer === e.pointerId)) {
      const id = this.under(e);
      if (id !== this.aimed) this.point(id);
      return;
    }
    if (this.timer && this.pressed?.pointer === e.pointerId && Math.hypot(e.clientX - this.pressed.x, e.clientY - this.pressed.y) > SWAP.slide) this.cancel();
  }
  lift(e) {
    if (this.pressed?.pointer !== e.pointerId) return;
    this.cancel();
    this.pressed = null;
    const id = this.isOpen && e.type === 'pointerup' ? this.under(e) : null;
    if (id) this.pick(id);
  }
  // Con el teclado: flechas, Enter y Escape. Devuelve si la tecla era para esto
  key(code) {
    const { others } = this;
    const at = others.indexOf(this.aimed);
    const row = getComputedStyle(this.grid).gridTemplateColumns.split(' ').length;
    const step = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -row, ArrowDown: row }[code];
    if (step) this.point(others[at < 0 ? 0 : between(at + step, 0, others.length - 1)]);
    else if (code === 'Escape') this.close();
    else if ((code === 'Enter' || code === 'Space') && this.aimed) this.pick(this.aimed);
    else return code === 'Enter' || code === 'Space';
    return true;
  }
}
