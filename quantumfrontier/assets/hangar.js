/*
 * Quantum Frontier: las naves en la pantalla inicial
 * Pasan solas, de a una. Tocar la nave que se ve la elige y frena el paso; las miniaturas de abajo eligen cualquier otra. Al elegir
 * aparecen sus bonus. Se empieza con la que esté a la vista, elegida o no.
 * Se carga después de gear.js y antes de quantumfrontier.js.
 */
const SHOWROOM = {
  every: 3400, // milisegundos que se ve cada nave
  first: 1200, // cuánto más se queda la primera
  best: { health: 1600, shield: 500, energy: 140, speed: 1.4 }, // el tope de cada barra
  labels: { health: 'Casco', shield: 'Escudo', energy: 'Energía', speed: 'Motor' }
};

class Hangar {
  constructor(game) {
    this.game = game;
    this.intro = document.getElementById('intro');
    this.canvas = document.getElementById('hangarView');
    this.list = document.getElementById('hangarList');
    this.about = document.getElementById('hangarAbout');
    this.ctx = this.canvas.getContext('2d');
    this.angle = 0.6;
    this.speed = 0.012;
    this.isPicked = false;
    this.type = null;
    this.setUpTouch();
  }
  get types() {
    return Object.keys(SHIPS).filter((type) => !type.startsWith('foe-')); // esas son del modo admin
  }

  // ---------- Abrir y cerrar ----------
  // first: con cuál empieza
  open(first) {
    if (this.previews) return;
    this.previews = new ShipPreview(480);
    this.ships = new Map(); // ya armadas: van y vienen todo el tiempo
    this.isPicked = false;
    this.list.replaceChildren(
      ...this.types.map((type) => {
        const thumb = document.createElement('canvas');
        thumb.width = thumb.height = 120;
        thumb.getContext('2d').drawImage(this.previews.render(SHIP_TEMPLATES[type]), 0, 0, 120, 120);
        const button = node('button', '', thumb);
        button.type = 'button';
        button.dataset.ship = type;
        button.setAttribute('aria-label', `${SHIPS[type].name}, ${perksOf(type).role}`);
        button.addEventListener('click', () => this.pick(type));
        return button;
      })
    );
    this.show(SHIPS[first] ? first : this.types[0]);
    this.nextAt = performance.now() + SHOWROOM.every + SHOWROOM.first;
    this.last = performance.now();
    requestAnimationFrame((now) => this.draw(now));
  }
  close() {
    if (!this.previews) return;
    this.previews.dispose();
    this.previews = this.ships = null;
    this.list.replaceChildren();
  }

  // ---------- Elegir ----------
  pick(type) {
    const isNew = type !== this.type;
    this.isPicked = true;
    this.show(type);
    this.canvas.animate({ scale: isNew ? [0.86, 1.04, 1] : [1, 1.07, 1] }, { duration: 320, easing: 'ease-out' });
    this.game.audioManager.playWeaponSwitch();
  }
  show(type) {
    this.type = type;
    if (!this.ships.has(type)) this.ships.set(type, ShipFactory.assemble(SHIP_TEMPLATES[type]));
    this.previews.put(this.ships.get(type));
    const { name } = SHIPS[type];
    const { role, tip } = perksOf(type);
    const bars = Object.entries(SHOWROOM.labels).map(([key, label]) => {
      const meter = document.createElement('meter');
      meter.max = SHOWROOM.best[key];
      meter.value = SHIPS[type][key];
      return node('div', 'ship-stat', node('span', '', label), meter);
    });
    this.about.replaceChildren(node('h2', '', name, node('span', '', role)), node('p', '', tip), node('div', 'ship-bars', ...bars), perkList(type));
    this.intro.classList.toggle('picked', this.isPicked);
    [...this.list.children].forEach((button) => {
      button.classList.toggle('active', button.dataset.ship === type);
      button.setAttribute('aria-pressed', this.isPicked && button.dataset.ship === type);
    });
  }
  // La siguiente entra por la derecha
  async advance() {
    const { types, type } = this;
    this.nextAt = Infinity;
    const next = types[(types.indexOf(type) + 1) % types.length];
    const isStill = matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (!isStill) await this.slide([0, -46], [1, 0], 'ease-in');
    // Pudo elegir o empezar a jugar en el medio
    if (!this.previews || this.isPicked) return;
    this.show(next);
    if (!isStill) this.slide([46, 0], [0, 1], 'ease-out');
    this.nextAt = performance.now() + SHOWROOM.every;
  }
  slide(from, opacity, easing) {
    return this.canvas.animate({ translate: from.map((x) => `${x}px`), opacity }, { duration: 190, easing }).finished.catch(() => {});
  }

  // ---------- Dibujar ----------
  // Gira sola, y también se la puede girar arrastrando
  setUpTouch() {
    const { canvas } = this;
    let grip = null; // dónde está el dedo
    canvas.addEventListener('pointerdown', (e) => {
      if (!this.previews) return;
      this.pick(this.type);
      grip = e.clientX;
      canvas.setPointerCapture(e.pointerId);
    });
    canvas.addEventListener('pointermove', (e) => {
      if (grip === null) return;
      this.speed = (e.clientX - grip) * 0.016;
      this.angle += this.speed;
      grip = e.clientX;
    });
    ['pointerup', 'pointercancel'].forEach((type) => canvas.addEventListener(type, () => (grip = null)));
    this.isHeld = () => grip !== null;
  }
  draw(now) {
    if (!this.previews) return;
    const steps = Math.min(4, (now - this.last) / (1000 / 60));
    this.last = now;
    if (!this.isHeld()) {
      this.angle += this.speed * steps;
      this.speed += (0.012 * (Math.sign(this.speed) || 1) - this.speed) * 0.04 * steps;
    }
    const { canvas, ctx } = this;
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    ctx.drawImage(this.previews.spin(this.angle), 0, 0, canvas.width, canvas.height);
    if (!this.isPicked && now > this.nextAt) this.advance();
    requestAnimationFrame((time) => this.draw(time));
  }
}
