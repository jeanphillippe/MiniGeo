/*
 * Quantum Frontier: viajar entre sistemas
 * StarMap: mapa estelar que se abre desde la estación, con los sistemas de world.js. El marco, la brújula, las nebulosas y los
 *   sistemas se dibujan en el canvas; los textos y botones son HTML encima.
 * Warp: el salto. Usa el mismo tiempo que el juego, en pasos de 1/60 s: carga, despegue, túnel y llegada.
 * Se carga después de art.js y antes de quantumfrontier.js.
 */

// ---------- Mapa estelar ----------
class StarMap {
  constructor(game) {
    this.game = game;
    this.screen = document.getElementById('starMap');
    this.canvas = document.getElementById('starCanvas');
    this.ctx = this.canvas.getContext('2d');
    this.panel = document.getElementById('starPanel');
    this.isOpen = false;
    this.selected = null;
    ['starClose', 'starX'].forEach((id) => document.getElementById(id).addEventListener('click', () => this.leave()));
    document.querySelectorAll('#starTabs button').forEach((button) => {
      button.addEventListener('click', () => game.openStationServices(button.dataset.tab));
    });
    document.getElementById('starJump').addEventListener('click', () => this.jump());
    window.addEventListener('resize', () => {
      if (this.isOpen) this.layout();
    });
    document.addEventListener('keydown', (e) => {
      if (this.isOpen && e.code === 'Escape') this.leave();
    });
  }
  // Solo se salta por rutas abiertas. A los sistemas gated se entra únicamente desde los que piden en needs
  canReach(id) {
    const here = this.game.world.id;
    return id !== here && QFWorld.isOpen(id, this.game.progress.conquered) && !this.isFar(id, here);
  }
  isFar(id, here) {
    const { gated, needs } = QFWorld.SYSTEMS[id];
    return Boolean(gated) && !needs.some(([from]) => from === here);
  }
  open() {
    const { conquered } = this.game.progress;
    this.here = this.game.world.id;
    this.systems = Object.entries(QFWorld.SYSTEMS).map(([id, system]) => {
      const button = document.createElement('button');
      button.className = 'star-node';
      const sky = skyFor(system.levels[0]);
      const isOpen = id === this.here || QFWorld.isOpen(id, conquered);
      const free = QFWorld.freedIn(id, conquered);
      const name = document.createElement('strong');
      name.textContent = system.name;
      const note = document.createElement('span');
      if (id === this.here) note.textContent = 'Estás aquí';
      else if (!isOpen) note.textContent = 'Ruta cerrada';
      else note.textContent = free === system.planets.length ? 'Liberado' : `Dificultad ${sky.name.toLowerCase()}`;
      button.append(name, note);
      button.classList.toggle('here', id === this.here);
      button.classList.toggle('open', isOpen && id !== this.here);
      button.style.setProperty('--sky', cssColor(sky.color));
      button.addEventListener('click', () => this.select(id));
      return { id, ...system, sky, node: button, free, isOpen };
    });
    document.getElementById('starNodes').replaceChildren(...this.systems.map((system) => system.node));
    this.isOpen = true;
    this.screen.classList.remove('hidden');
    // Ya elegido: el más fácil de los que se pueden visitar y todavía no se empezaron
    const next = this.systems
      .filter(({ id, free, planets }) => this.canReach(id) && free < planets.length)
      .sort((a, b) => Math.sign(a.free) - Math.sign(b.free) || a.levels[0] - b.levels[0])[0];
    this.select(next ? next.id : this.here);
    this.layout();
    this.loop();
  }
  close() {
    this.isOpen = false;
    this.screen.classList.add('hidden');
  }
  leave() {
    this.close();
    this.game.closeDialogue();
  }
  select(id) {
    this.selected = this.systems.find((system) => system.id === id);
    this.selectedAt = performance.now();
    const { name, detail, planets, sky, free, isOpen } = this.selected;
    this.systems.forEach((system) => system.node.classList.toggle('active', system.id === id));
    const set = (key, text) => (document.getElementById(key).textContent = text);
    set('starName', name);
    const levels = planets.map((_, i) => QFWorld.planetLevel(this.selected, i));
    set('starDanger', `Peligro ${Math.min(...levels)} a ${Math.max(...levels)}`);
    document.getElementById('starDanger').style.color = riskColor(Math.min(...levels), this.game.progress.level);
    set('starFreed', `${free} de ${planets.length} liberados`);
    this.panel.style.setProperty('--sky', cssColor(sky.color));
    set('starDetail', `${detail}.`);
    this.showWeapons(id);
    this.showFire();
    this.showLock();
    const button = document.getElementById('starJump');
    const canGo = this.canReach(id);
    button.disabled = !canGo;
    button.classList.toggle('go', canGo);
    button.textContent = id === this.here ? 'Estás aquí' : canGo ? 'Saltar' : isOpen ? 'Fuera de alcance' : 'Ruta cerrada';
  }
  // Armas que solo se consiguen en ese sistema. Las que ya se tienen, con borde entero
  showWeapons(id) {
    const { weapons } = this.game.progress;
    const label = document.createElement('span');
    label.textContent = 'Solo aquí:';
    const icons = EXCLUSIVE_WEAPONS[id].map((weapon) => {
      const icon = weaponIcon(weapon);
      icon.style.setProperty('--type', cssColor(weaponColor(WEAPONS[weapon])));
      icon.classList.toggle('owned', weapons.includes(weapon));
      icon.setAttribute('aria-hidden', 'false');
      icon.setAttribute('role', 'img');
      const owned = weapons.includes(weapon) ? ' (ya la tienes)' : '';
      icon.setAttribute('aria-label', WEAPONS[weapon].name + owned);
      const title = document.createElementNS('http://www.w3.org/2000/svg', 'title');
      title.textContent = `${WEAPONS[weapon].name}: ${WEAPONS[weapon].detail}${owned}`;
      icon.prepend(title);
      return icon;
    });
    document.getElementById('starArms').replaceChildren(label, ...icons);
  }
  // Con qué disparan allí: sirve para elegir los artefactos antes de saltar
  showFire() {
    const { fire } = this.selected;
    const types = fire ? [fire] : Object.values(QFWorld.SIDES).map(({ type }) => type);
    const names = types.map((type) => QFWorld.DAMAGE_TYPES[type].name.toLowerCase());
    const icons = types.map((type) => {
      const icon = pathIcon(FAMILY_ICONS[type]);
      icon.style.setProperty('--type', cssColor(QFWorld.DAMAGE_TYPES[type].color));
      return icon;
    });
    const box = document.getElementById('starFire');
    box.title = `Los enemigos hacen daño ${names.join(' y ')}`;
    box.replaceChildren('Daño:', ...icons);
  }
  // Qué falta para abrir la ruta
  showLock() {
    const { id, isOpen } = this.selected;
    const { conquered } = this.game.progress;
    const { SYSTEMS } = QFWorld;
    // Un solo renglón: qué hay en el sistema o, si no se puede ir, qué falta para llegar
    const line = document.getElementById('starDetail');
    const steps = QFWorld.missingFor(id, conquered).map(([from, count]) => {
      return `${QFWorld.freedIn(from, conquered)}/${count} de ${SYSTEMS[from].name}`;
    });
    const isOut = isOpen && id !== this.here && this.isFar(id, this.here);
    line.classList.toggle('lock', !isOpen || isOut);
    if (!isOpen) line.textContent = `Libera planetas: ${steps.join(' y ')}`;
    else if (isOut) line.textContent = `Solo se salta desde ${SYSTEMS[id].needs.map(([from]) => SYSTEMS[from].name).join(' o ')}`;
  }
  jump() {
    const { id } = this.selected;
    if (!this.canReach(id)) return;
    const from = this.systems.find((system) => system.id === this.here);
    const [dx, dy] = [this.selected.x - from.x, this.selected.y - from.y];
    this.close();
    this.game.travel(id, dx, dy); // la nave sale hacia donde está el sistema en el mapa
  }

  // ---------- Medidas ----------
  // box: la ventana con las estrellas. Vertical u horizontal cambian el lugar de los sistemas; en un celular acostado el
  // cartel pasa al costado
  layout() {
    this.width = this.canvas.clientWidth;
    this.height = this.canvas.clientHeight;
    const { width, height, panel } = this;
    const ratio = Math.min(window.devicePixelRatio || 1, 2);
    this.canvas.width = width * ratio;
    this.canvas.height = height * ratio;
    this.ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
    const isTall = height > width;
    this.screen.classList.toggle('is-low', !isTall && height <= 500);
    const isLow = !isTall && height <= 500;
    const tabs = document.getElementById('starTabs');
    this.tabs = { x: tabs.offsetLeft - 4, y: tabs.offsetTop - 4, w: tabs.offsetWidth + 8, h: tabs.offsetHeight + 6 };
    const edge = isTall ? Math.max(10, Math.min(22, width * 0.035)) : 14;
    const top = this.tabs.y + this.tabs.h + 8;
    const side = isLow ? panel.offsetWidth + 14 : 0;
    const bottom = isLow ? 12 : height - panel.offsetTop + 10;
    this.box = { x: edge, y: top, w: width - edge * 2 - side, h: height - top - bottom };
    this.compass = { x: width - edge - 34 - (isLow ? side : 0), y: Math.max(38, this.tabs.y + this.tabs.h / 2 + 2), r: 27 };

    const { box } = this;
    const at = this.systems.map(({ chart }) => chart[isTall ? 0 : 1]);
    const rows = at.map(([, y]) => y);
    const [first, last] = [Math.min(...rows), Math.max(...rows)];
    // Lo más grande que entre sin que un nombre pise al sistema de abajo
    const above = (k) => 38 * k + 10;
    const below = (k) => 34 * k + 50;
    let k = Math.min(1.3, box.w / (isTall ? 430 : 700));
    const gap = Math.min(...at.flatMap(([x, y], i) => at.slice(i + 1).filter((o) => Math.abs(o[0] - x) < 0.22).map((o) => Math.abs(o[1] - y))));
    while (k > 0.42 && ((box.h - above(k) - below(k)) * gap) / (last - first) < 74 * k + 44) k -= 0.02;
    this.size = k;
    this.screen.style.setProperty('--node', k);
    this.systems.forEach((system, i) => {
      const [x, y] = at[i];
      const margin = 66 * k + 4;
      system.x = Math.max(box.x + margin, Math.min(box.x + box.w - margin, box.x + box.w * x));
      system.y = box.y + above(k) + ((box.h - above(k) - below(k)) * (y - first)) / (last - first);
      system.node.style.transform = `translate(${system.x}px, ${system.y}px) translate(-50%, -50%)`;
    });
    this.back = this.paintBack(ratio);
  }

  // ---------- Fondo fijo: marco, nebulosas y estrellas ----------
  paintBack(ratio) {
    const back = document.createElement('canvas');
    back.width = this.canvas.width;
    back.height = this.canvas.height;
    const ctx = back.getContext('2d');
    ctx.scale(ratio, ratio);
    const { width, height, box } = this;
    const metal = ctx.createLinearGradient(0, 0, 0, height);
    metal.addColorStop(0, '#12222d');
    metal.addColorStop(0.5, '#0a161f');
    metal.addColorStop(1, '#0d1b25');
    ctx.fillStyle = metal;
    ctx.fillRect(0, 0, width, height);
    this.paintConsole(ctx);
    ctx.save();
    ctx.beginPath();
    ctx.rect(box.x, box.y, box.w, box.h);
    ctx.clip();
    this.paintSky(ctx);
    ctx.restore();
    ctx.strokeStyle = 'rgba(70, 130, 155, 0.4)';
    ctx.lineWidth = 1;
    ctx.strokeRect(box.x + 0.5, box.y + 0.5, box.w - 1, box.h - 1);
    this.paintCompass(ctx);
    const { tabs, panel } = this;
    this.paintPlate(ctx, tabs, { cut: 12, notch: 0, glow: 0.25 });
    const { left, top, width: w, height: h } = panel.getBoundingClientRect();
    this.paintPlate(ctx, { x: left, y: top, w, h }, { cut: 16, notch: 8, glow: 1 });
    return back;
  }
  // Líneas de la consola alrededor de la ventana
  paintConsole(ctx) {
    const { box, width } = this;
    ctx.strokeStyle = 'rgba(95, 165, 190, 0.32)';
    ctx.lineWidth = 1;
    const line = (...points) => {
      ctx.beginPath();
      points.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
      ctx.stroke();
    };
    const [left, right, top, bottom] = [box.x - 5, box.x + box.w + 5, box.y - 4, box.y + box.h + 4];
    line([left, top + 90], [left, top + 12], [left + 10, top]);
    line([right, top + 130], [right, top + 12], [right - 10, top], [right - 70, top]);
    line([left, bottom - 70], [left, bottom - 10], [left + 8, bottom]);
    line([right, bottom - 100], [right, bottom - 10], [right - 8, bottom]);
    const end = this.compass.x - 40;
    const start = this.tabs.x + this.tabs.w + 12;
    if (end - start > 50) {
      line([start, 14], [end, 14], [end + 8, 22]);
      line([start, 20], [start + 34, 20]);
    }
    ctx.fillStyle = 'rgba(95, 200, 230, 0.4)';
    for (let i = 0; i < 9; i++) ctx.fillRect(width - 5, box.y + 44 + i * 9, 3, 5);
  }
  // Placa de esquinas cortadas con las puntas encendidas, para las solapas y el cartel
  paintPlate(ctx, { x, y, w, h }, { cut, notch, glow }) {
    const middle = notch ? [
      [x + w * 0.29, y],
      [x + w * 0.29 + notch, y + notch],
      [x + w * 0.71 - notch, y + notch],
      [x + w * 0.71, y]
    ] : [];
    const points = [
      [x + cut, y],
      ...middle,
      [x + w - (notch ? cut : 0), y],
      [x + w, y + (notch ? cut : 0)],
      [x + w, y + h - cut],
      [x + w - cut, y + h],
      [x + (notch ? cut : 0), y + h],
      [x, y + h - (notch ? cut : 0)],
      [x, y + cut]
    ];
    ctx.save();
    ctx.beginPath();
    points.forEach(([px, py], i) => (i ? ctx.lineTo(px, py) : ctx.moveTo(px, py)));
    ctx.closePath();
    const fill = ctx.createLinearGradient(0, y, 0, y + h);
    fill.addColorStop(0, '#173846');
    fill.addColorStop(0.5, '#0e2430');
    fill.addColorStop(1, '#0b1b25');
    ctx.fillStyle = fill;
    ctx.shadowColor = `rgba(80, 200, 240, ${glow * 0.6})`;
    ctx.shadowBlur = 16;
    ctx.fill();
    ctx.shadowBlur = 0;
    ctx.strokeStyle = 'rgba(110, 190, 215, 0.6)';
    ctx.lineWidth = 1.4;
    ctx.stroke();
    if (notch) {
      // Renglones muy tenues, como los de una pantalla
      ctx.clip();
      ctx.fillStyle = 'rgba(140, 220, 245, 0.022)';
      for (let row = y; row < y + h; row += 4) ctx.fillRect(x, row, w, 1);
      ctx.restore();
      ctx.save();
      ctx.shadowColor = '#4fd4ff';
      ctx.shadowBlur = 12;
      ctx.strokeStyle = '#9beaff';
      ctx.lineWidth = 3;
      ctx.lineJoin = 'round';
      const arm = 30;
      [[x, y, 1, 1], [x + w, y, -1, 1], [x, y + h, 1, -1], [x + w, y + h, -1, -1]].forEach(([cx, cy, sx, sy]) => {
        ctx.beginPath();
        ctx.moveTo(cx, cy + sy * (cut + arm));
        ctx.lineTo(cx, cy + sy * cut);
        ctx.lineTo(cx + sx * cut, cy);
        ctx.lineTo(cx + sx * (cut + arm), cy);
        ctx.stroke();
      });
      ctx.fillStyle = 'rgba(80, 150, 175, 0.55)';
      ctx.shadowBlur = 0;
      ctx.fillRect(x + w * 0.31 + notch, y + 1, w * 0.38 - notch * 2, 3);
    }
    ctx.restore();
  }
  paintCompass(ctx) {
    const { x, y, r } = this.compass;
    ctx.save();
    ctx.translate(x, y);
    ctx.strokeStyle = 'rgba(160, 200, 215, 0.55)';
    ctx.fillStyle = 'rgba(10, 24, 33, 0.85)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.arc(0, 0, r, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(0, 0, r * 0.56, 0, Math.PI * 2);
    ctx.stroke();
    for (let i = 0; i < 24; i++) {
      ctx.save();
      ctx.rotate((i * Math.PI) / 12);
      ctx.beginPath();
      ctx.moveTo(0, -r);
      ctx.lineTo(0, -r + (i % 6 ? 3 : 6));
      ctx.stroke();
      ctx.restore();
    }
    // Rosa de ocho puntas: las cuatro principales, más largas
    for (let i = 0; i < 8; i++) {
      ctx.save();
      ctx.rotate((i * Math.PI) / 4);
      const reach = i % 2 ? r * 0.42 : r * 0.82;
      [['#d5e4ea', 1], ['#5f7d8a', -1]].forEach(([tone, way]) => {
        ctx.fillStyle = tone;
        ctx.beginPath();
        ctx.moveTo(0, -reach);
        ctx.lineTo(way * r * 0.13, -r * 0.13);
        ctx.lineTo(0, 0);
        ctx.fill();
      });
      ctx.restore();
    }
    ctx.fillStyle = '#9fb6c1';
    ctx.font = '600 9px Oxanium, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    [['N', 0, -1], ['E', 1, 0], ['S', 0, 1], ['O', -1, 0]].forEach(([letter, dx, dy]) => ctx.fillText(letter, dx * (r + 7), dy * (r + 7)));
    ctx.restore();
  }
  // Nubes de varios colores, estrellas y algún planeta perdido
  paintSky(ctx) {
    const { box } = this;
    const random = seeded(41);
    ctx.fillStyle = '#020307';
    ctx.fillRect(box.x, box.y, box.w, box.h);
    ctx.globalCompositeOperation = 'lighter';
    const reach = Math.sqrt(box.w * box.h);
    const cloud = (x, y, r, hex, alpha) => {
      const gradient = ctx.createRadialGradient(x, y, 0, x, y, r);
      gradient.addColorStop(0, rgba(hex, alpha));
      gradient.addColorStop(0.5, rgba(hex, alpha * 0.38));
      gradient.addColorStop(1, rgba(hex, 0));
      ctx.fillStyle = gradient;
      ctx.fillRect(x - r, y - r, r * 2, r * 2);
    };
    const place = (x, y) => [box.x + box.w * x, box.y + box.h * y];
    // [x, y, color, fuerza, ancho]
    [
      [0.42, 0.14, 0x1450c8, 1, 0.3],
      [0.1, 0.36, 0x127a30, 0.75, 0.22],
      [0.84, 0.36, 0x6a28a8, 0.8, 0.26],
      [0.94, 0.68, 0x4a22b0, 0.7, 0.2],
      [0.64, 0.8, 0xb01410, 0.95, 0.27],
      [0.14, 0.62, 0x8a3c0c, 0.6, 0.2],
      [0.5, 0.45, 0x402040, 0.6, 0.3],
      [0.2, 0.9, 0x1c4488, 0.5, 0.2]
    ].forEach(([x, y, hex, force, spread]) => {
      const [cx, cy] = place(x, y);
      cloud(cx, cy, reach * spread * 1.3, hex, 0.28 * force);
      for (let i = 0; i < 46; i++) {
        const angle = random() * Math.PI * 2;
        const away = random() ** 0.75 * reach * spread;
        const size = reach * (0.02 + random() ** 2 * 0.13);
        cloud(cx + Math.cos(angle) * away * 1.15, cy + Math.sin(angle) * away * 0.85, size, hex, (0.05 + random() * 0.13) * force);
      }
    });
    const tints = ['200, 220, 255', '255, 214, 160', '160, 240, 255', '190, 255, 170'];
    for (let i = 0; i < (box.w * box.h) / 1500; i++) {
      const [x, y] = place(random(), random());
      const tint = random() < 0.12 ? tints[Math.floor(random() * 4)] : '215, 228, 255';
      ctx.fillStyle = `rgba(${tint}, ${0.12 + random() ** 3 * 0.88})`;
      ctx.beginPath();
      ctx.arc(x, y, 0.35 + random() ** 7 * 1.9, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalCompositeOperation = 'source-over';
    [[0.18, 0.31, 9, '#5d6f7c'], [0.83, 0.79, 7, '#8b8582'], [0.36, 0.035, 5, '#66727f']].forEach(([x, y, r, tone]) => {
      const [cx, cy] = place(x, y);
      const ball = ctx.createRadialGradient(cx - r * 0.4, cy - r * 0.4, 0, cx, cy, r * 1.15);
      ball.addColorStop(0, tone);
      ball.addColorStop(1, '#0b0f14');
      ctx.fillStyle = ball;
      ctx.beginPath();
      ctx.arc(cx, cy, r * Math.max(0.8, this.size), 0, Math.PI * 2);
      ctx.fill();
    });
    // Rutas viejas, sin destino
    ctx.setLineDash([1, 6]);
    ctx.strokeStyle = 'rgba(180, 205, 230, 0.22)';
    [[0.26, 0.29, 0.44, 0.15], [0.05, 0.75, 0.3, 0.98], [0.7, 0.95, 0.99, 0.82]].forEach(([x1, y1, x2, y2]) => {
      ctx.beginPath();
      ctx.moveTo(...place(x1, y1));
      ctx.lineTo(...place(x2, y2));
      ctx.stroke();
    });
    ctx.setLineDash([]);
  }

  // ---------- Dibujo de cada cuadro ----------
  loop() {
    if (!this.isOpen) return;
    this.draw(performance.now());
    requestAnimationFrame(() => this.loop());
  }
  draw(now) {
    const { ctx, width, height, systems, selected } = this;
    const k = this.size;
    ctx.globalCompositeOperation = 'source-over';
    ctx.drawImage(this.back, 0, 0, width, height);
    const from = systems.find(({ id }) => id === this.here);
    // De un borde de las órbitas al otro, para que la línea no cruce los dibujos
    const route = (a, b, grow = 1) => {
      const [dx, dy] = [b.x - a.x, b.y - a.y];
      const length = Math.hypot(dx, dy) || 1;
      const start = 54 * k;
      const end = Math.max(start, length - 54 * k) * grow + start * (1 - grow);
      ctx.beginPath();
      ctx.moveTo(a.x + (dx / length) * start, a.y + (dy / length) * start);
      ctx.lineTo(a.x + (dx / length) * end, a.y + (dy / length) * end);
      ctx.stroke();
    };
    ctx.lineWidth = 1.2;
    ctx.setLineDash([5, 4]);
    systems.forEach((system) =>
      system.needs.forEach(([id]) => {
        ctx.strokeStyle = system.isOpen ? 'rgba(170, 215, 255, 0.85)' : 'rgba(190, 210, 230, 0.42)';
        route(systems.find((other) => other.id === id), system);
      })
    );
    const canGo = this.canReach(selected.id);
    if (canGo) {
      ctx.setLineDash([12, 8]);
      ctx.lineDashOffset = -now / 28;
      ctx.lineWidth = 2.5;
      ctx.strokeStyle = '#6fd8ff';
      route(from, selected, Math.min(1, (now - this.selectedAt) / 450));
      ctx.lineDashOffset = 0;
    }
    ctx.setLineDash([]);
    systems.forEach((system) => this.drawSystem(system, now));
    // La nave, sobre el sistema actual. Apunta al destino elegido
    ctx.save();
    ctx.translate(from.x, from.y);
    if (canGo) ctx.rotate(Math.atan2(selected.y - from.y, selected.x - from.x) + Math.PI / 2);
    ctx.translate(0, -60 * k - 2 * Math.sin(now / 420));
    arrowPath(ctx, 10);
    ctx.fillStyle = '#7fd8ff';
    ctx.strokeStyle = '#04222c';
    ctx.lineWidth = 3;
    ctx.shadowColor = '#4fc8ff';
    ctx.shadowBlur = 10;
    ctx.stroke();
    ctx.fill();
    ctx.restore();
  }
  drawSystem({ x, y, suns, planets, id, isOpen, still }, now) {
    const { ctx, size: k } = this;
    const flat = 0.63; // cuánto se achatan las órbitas
    const disc = 50 * k;
    ctx.save();
    ctx.translate(x, y);
    if (id === this.selected.id) {
      // Paréntesis alrededor del elegido
      ctx.strokeStyle = 'rgba(110, 175, 255, 0.95)';
      ctx.lineWidth = 2;
      ctx.shadowColor = '#4f9bff';
      ctx.shadowBlur = 8;
      [0, Math.PI].forEach((side) => {
        ctx.beginPath();
        ctx.arc(0, 0, disc * 1.2, side - 0.62, side + 0.62);
        ctx.stroke();
      });
      ctx.shadowBlur = 0;
      const halo = ctx.createRadialGradient(0, 0, 0, 0, 0, disc * 1.2);
      halo.addColorStop(0, 'rgba(40, 110, 255, 0.4)');
      halo.addColorStop(1, 'rgba(40, 110, 255, 0)');
      ctx.fillStyle = halo;
      ctx.fillRect(-disc * 1.2, -disc * 1.2, disc * 2.4, disc * 2.4);
    }
    ctx.globalAlpha = isOpen ? 1 : 0.8;
    const glow = (gx, gy, r, hex, alpha) => {
      const gradient = ctx.createRadialGradient(gx, gy, 0, gx, gy, r);
      gradient.addColorStop(0, rgba(0xffffff, alpha));
      gradient.addColorStop(0.3, rgba(hex, alpha));
      gradient.addColorStop(1, rgba(hex, 0));
      ctx.fillStyle = gradient;
      ctx.fillRect(gx - r, gy - r, r * 2, r * 2);
    };
    // Órbitas: una por planeta y las que falten hasta seis, para que se lea como un sistema
    const rings = Math.max(6, planets.length);
    const ringAt = (i) => disc * (0.4 + (0.6 * i) / (rings - 1));
    ctx.lineWidth = 1;
    for (let i = 0; i < rings; i++) {
      ctx.strokeStyle = `rgba(205, 222, 245, ${id === this.here ? 0.55 : 0.36})`;
      ctx.beginPath();
      ctx.ellipse(0, 0, ringAt(i), ringAt(i) * flat, 0, 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.globalCompositeOperation = 'lighter';
    const drawPlanet = (planet, i, isFront) => {
      const angle = planet.start + now / (2200 + i * 900);
      if (Math.sin(angle) > 0 !== isFront) return;
      const ring = ringAt(rings - planets.length + i);
      glow(Math.cos(angle) * ring, Math.sin(angle) * ring * flat, 4.4 * Math.max(0.8, k), PLANET_LOOKS[planet.name].air, 1);
    };
    planets.forEach((planet, i) => drawPlanet(planet, i, false));
    ctx.globalCompositeOperation = 'source-over';
    // Soles: una bola con luz propia. De atrás hacia adelante
    const many = suns.length > 1;
    suns
      .map((sun) => {
        const away = many ? (still ? 15 : 8 + suns.length * 2) * k : 0;
        const angle = sun.start + (still ? 0 : now / 3200);
        const r = (many ? 4.5 + Math.sqrt(sun.radius) * 0.75 : 7 + Math.sqrt(sun.radius) * 0.8) * k;
        return { sun, r, sx: Math.cos(angle) * away, sy: Math.sin(angle) * away * 0.75 };
      })
      .sort((a, b) => a.sy - b.sy)
      .forEach(({ sun, r, sx, sy }) => {
        const [light, body, rim] = SUN_LOOKS[sun.kind].colors;
        const aura = ctx.createRadialGradient(sx, sy, r * 0.6, sx, sy, r * 2.3);
        aura.addColorStop(0, rgba(body, 0.6));
        aura.addColorStop(1, rgba(body, 0));
        ctx.fillStyle = aura;
        ctx.fillRect(sx - r * 2.3, sy - r * 2.3, r * 4.6, r * 4.6);
        const ball = ctx.createRadialGradient(sx - r * 0.25, sy - r * 0.3, 0, sx, sy, r);
        ball.addColorStop(0, rgba(light, 1));
        ball.addColorStop(0.55, rgba(body, 1));
        ball.addColorStop(0.9, rgba(rim, 0.9));
        ball.addColorStop(1, rgba(rim, 0));
        ctx.fillStyle = ball;
        ctx.beginPath();
        ctx.arc(sx, sy, r, 0, Math.PI * 2);
        ctx.fill();
      });
    ctx.globalCompositeOperation = 'lighter';
    planets.forEach((planet, i) => drawPlanet(planet, i, true));
    ctx.restore();
  }
}

// ---------- Salto ----------
const WARP = { charge: 85, launch: 45, tunnel: 105, arrive: 85 }; // pasos de cada parte
// Estelas del salto: tiras dibujadas en la pantalla, a lo largo del rumbo
function createStreaks(backdrop) {
  const count = 420;
  const corners = [-1, 0, 1, 0, 1, 1, -1, 0, 1, 1, -1, 1];
  const position = new Float32Array(count * 18);
  const seed = new Float32Array(count * 18);
  const random = seeded(9);
  for (let i = 0; i < count; i++) {
    const values = [random(), random(), random()];
    for (let v = 0; v < 6; v++) {
      position.set([corners[v * 2], corners[v * 2 + 1], 0], (i * 6 + v) * 3);
      seed.set(values, (i * 6 + v) * 3);
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.BufferAttribute(position, 3));
  geometry.setAttribute('seed', new THREE.BufferAttribute(seed, 3));
  const { heading, warp, extent, hot } = backdrop.uniforms;
  const uniforms = { heading, warp, extent, hot, travel: { value: 0 } };
  const mesh = new THREE.Mesh(
    geometry,
    new THREE.ShaderMaterial({
      uniforms,
      transparent: true,
      depthTest: false,
      depthWrite: false,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending,
      vertexShader: `attribute vec3 seed;
        uniform vec2 heading, extent; uniform float warp, travel;
        varying vec2 place; varying float bright; varying float mixing;
        void main() {
          float depth = 0.35 + seed.z * seed.z * 1.5;
          float size = length(extent) * 2.0 + 120.0;
          float along = mod(seed.x * size - travel * depth, size) - size * 0.5;
          float across = (seed.y - 0.5) * size;
          float reach = (3.0 + 105.0 * depth * warp) * warp;
          vec2 side = vec2(-heading.y, heading.x);
          vec2 p = heading * (along + position.y * reach) + side * (across + position.x * 0.16 * (0.5 + depth));
          place = position.xy;
          bright = smoothstep(0.0, 0.35, warp) * (0.25 + 0.6 * seed.z);
          mixing = fract(seed.y * 7.0);
          gl_Position = vec4(p.x / extent.x, -p.y / extent.y, 0.0, 1.0);
        }`,
      fragmentShader: `precision mediump float;
        varying vec2 place; varying float bright; varying float mixing; uniform vec3 hot;
        void main() {
          float fade = place.y * place.y * smoothstep(1.0, 0.94, place.y) * (1.0 - place.x * place.x);
          vec3 color = mix(mix(hot, vec3(1.0), 0.25), vec3(1.0), mixing * place.y);
          gl_FragColor = vec4(color * fade * bright, 1.0);
        }`
    })
  );
  mesh.frustumCulled = false;
  mesh.renderOrder = -350;
  mesh.userData.travel = uniforms.travel;
  return mesh;
}

class Warp {
  constructor(game, id, dx, dy) {
    this.game = game;
    this.id = id;
    this.time = 0;
    this.isCalm = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const length = Math.hypot(dx, dy) || 1;
    this.screenWay = new THREE.Vector2(dx / length, dy / length);
    // El mismo rumbo en el piso, que se ve inclinado
    this.way = new THREE.Vector3(dx, 0, dy / QFWorld.TILT).normalize();
    this.from = game.look;
    this.to = skyFor(QFWorld.SYSTEMS[id].levels[0]);
    this.start = game.station.center.clone();
    game.backdrop.uniforms.heading.value.copy(this.screenWay);
    this.streaks = createStreaks(game.backdrop);
    game.scene.add(this.streaks);
    this.flash = document.getElementById('warpFlash');
    const title = document.getElementById('warpName');
    title.textContent = QFWorld.SYSTEMS[id].name;
    document.getElementById('warp').style.setProperty('--sky', cssColor(this.to.color));
    game.setText('warpDanger', `Dificultad ${this.to.name.toLowerCase()}`);
    document.getElementById('gameContainer').classList.add('warping');
    game.audioManager.play('charge', { volume: 0.8, room: 0.4 });
  }
  // Devuelve falso cuando terminó
  update() {
    const { game, way } = this;
    const ship = game.playerShip;
    const t = this.time++;
    const launchAt = WARP.charge;
    const jumpAt = launchAt + WARP.launch;
    const arriveAt = jumpAt + WARP.tunnel;
    const end = arriveAt + WARP.arrive;
    let energy = 0;
    let lead = 0; // cuánto se adelanta la nave a la cámara
    let zoom = 1;
    let thrust = 1;
    if (t < launchAt) {
      // Sale de la estación, apunta y junta energía
      const k = t / launchAt;
      const out = game.easeInOutCubic(Math.min(1, k * 1.25));
      ship.position.copy(this.start).addScaledVector(way, 52 * out);
      ship.position.y = 9 - 4 * out;
      ship.scale.setScalar(Math.min(1, 0.05 + k * 2));
      const force = Math.max(0, (k - 0.45) / 0.55);
      thrust = 0.35 + force * 0.65;
      zoom = 1.35 - 0.2 * k;
      this.gather(force);
    } else if (t < jumpAt) {
      const k = (t - launchAt) / WARP.launch;
      if (t === launchAt) {
        game.audioManager.playExplosion(1.6);
        game.flashArea(ship.position, 24, this.to.color, 30);
      }
      energy = k * k;
      lead = 16 * k * k;
      zoom = 1.15 - 0.3 * k;
      ship.position.addScaledVector(way, 1 + 12 * k * k);
    } else if (t < arriveAt) {
      if (t === jumpAt) this.enterSystem();
      const k = (t - jumpAt) / WARP.tunnel;
      energy = 1;
      lead = 16 * (1 - game.easeInOutCubic(Math.min(1, k * 1.4)));
      zoom = 0.85;
      game.backdrop.blend(this.from, this.to, Math.min(1, k * 1.3));
    } else {
      const k = (t - arriveAt) / WARP.arrive;
      if (t === arriveAt) {
        game.jumpSky(ship.position, this.goal.clone().addScaledVector(way, -760));
        game.audioManager.play('arrive', { volume: 0.9, room: 0.5 });
      }
      energy = Math.max(0, 1 - k * 1.7) ** 2;
      zoom = 0.85 + 0.15 * game.easeInOutCubic(k);
      ship.position.copy(this.goal).addScaledVector(way, -760 * (1 - k) ** 3.4);
      thrust = 1 - k * 0.75;
    }
    // Destello blanco: tapa el cambio de sistema y marca la llegada
    const near = (at, before, after) => (t < at ? Math.max(0, 1 - (at - t) / before) : Math.max(0, 1 - (t - at) / after));
    this.flash.style.opacity = Math.max(Math.min(1, near(jumpAt, 14, 24) * 1.5), near(arriveAt, 5, 26) * 0.65);
    document.getElementById('warp').classList.toggle('hidden', t < jumpAt + 6 || t > arriveAt + 20);

    if (this.isCalm) energy *= 0.25;
    ship.rotation.y = Math.atan2(way.x, way.z);
    if (t >= launchAt) ship.scale.set(1 - energy * 0.25, 1, 1 + energy * 0.9);
    game.thrust = thrust * (1 + energy);
    game.backdrop.uniforms.warp.value = energy;
    this.streaks.userData.travel.value += energy * 11;
    game.sky.x += way.x * energy * 10;
    game.sky.z += way.z * energy * 10;
    const force = this.isCalm ? 0 : t < launchAt ? Math.max(0, t / launchAt - 0.6) * 0.8 : energy * 0.45;
    const shake = () => (Math.random() - 0.5) * force;
    game.lookAtGround(ship.position.x - way.x * lead + shake(), ship.position.z - way.z * lead + shake());
    game.setZoom(zoom);
    if (t < end) return true;
    this.finish();
    return false;
  }
  // Chispas que se juntan en la nave mientras carga
  gather(force) {
    if (!force) return;
    const { x, z } = this.game.playerShip.position;
    for (let i = 0; i < 3; i++) {
      const angle = Math.random() * Math.PI * 2;
      const away = 10 + Math.random() * 16 * force;
      this.game.fx.emit(x + Math.sin(angle) * away, z + Math.cos(angle) * away, {
        angle: angle + Math.PI,
        speed: away / 20,
        life: 20,
        drag: 1,
        size: 0.7 + force,
        color: this.to.color
      });
    }
  }
  enterSystem() {
    const { game, way, id } = this;
    const { x, z } = game.playerShip.position;
    game.clearObjects();
    game.progress.system = id;
    game.loadSystem(id);
    // Llega con la estación adelante. Durante el túnel espera lejos de todo
    this.goal = game.station.center.clone().addScaledVector(way, -58).setY(5);
    const far = this.goal.clone().addScaledVector(way, -9000);
    game.jumpSky({ x, z }, far);
    game.playerShip.position.copy(far);
    game.progress.save();
  }
  finish() {
    const { game, way } = this;
    game.scene.remove(this.streaks);
    this.streaks.geometry.dispose();
    this.streaks.material.dispose();
    this.flash.style.opacity = 0;
    document.getElementById('gameContainer').classList.remove('warping');
    game.playerShip.scale.setScalar(1);
    game.playerVelocity.copy(way).multiplyScalar(0.4);
    game.setZoom(1);
  }
}
