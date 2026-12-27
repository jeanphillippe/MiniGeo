/*
 * Quantum Frontier: viajar entre sistemas
 * StarMap: mapa estelar que se abre desde la estación, con los sistemas de world.js y el color de su dificultad.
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
    this.isOpen = false;
    this.selected = null;
    document.getElementById('starClose').addEventListener('click', () => this.leave());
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
      const node = document.createElement('button');
      node.className = 'star-node';
      const sky = skyFor(system.level);
      const isOpen = id === this.here || QFWorld.isOpen(id, conquered);
      const free = QFWorld.freedIn(id, conquered);
      const name = document.createElement('strong');
      name.textContent = system.name;
      const note = document.createElement('span');
      if (id === this.here) note.textContent = 'Estás aquí';
      else if (!isOpen) note.textContent = 'Ruta cerrada';
      else note.textContent = free === system.planets.length ? 'Liberado' : `Dificultad ${sky.name.toLowerCase()}`;
      node.append(name, note);
      node.classList.toggle('locked', !isOpen);
      node.style.setProperty('--sky', cssColor(sky.color));
      node.addEventListener('click', () => this.select(id));
      return { id, ...system, sky, node, free, isOpen };
    });
    document.getElementById('starNodes').replaceChildren(...this.systems.map(({ node }) => node));
    this.isOpen = true;
    this.screen.classList.remove('hidden');
    // Ya elegido: el más fácil de los que se pueden visitar y todavía no se empezaron
    const next = this.systems
      .filter(({ id, free, planets }) => this.canReach(id) && free < planets.length)
      .sort((a, b) => Math.sign(a.free) - Math.sign(b.free) || a.level - b.level)[0];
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
    const { name, detail, planets, suns, sky, free, isOpen } = this.selected;
    this.systems.forEach((system) => system.node.classList.toggle('active', system.id === id));
    const set = (key, text) => (document.getElementById(key).textContent = text);
    set('starName', name);
    const levels = planets.map((_, i) => QFWorld.planetLevel(this.selected, i));
    set('starDanger', `Peligro ${Math.min(...levels)} a ${Math.max(...levels)}`);
    set('starFreed', `${free} de ${planets.length} liberados`);
    document.getElementById('starPanel').style.setProperty('--sky', cssColor(sky.color));
    set('starDetail', `${detail}.`);
    const names = suns.map(({ kind }) => QFWorld.SUNS[kind].name.toLowerCase());
    const list = names.length > 1 ? `${names.slice(0, -1).join(', ')} y ${names[names.length - 1]}` : names[0];
    set('starSuns', `${suns.length === 1 ? 'Un sol' : `${suns.length} soles`}: ${list}.`);
    this.showWeapons(id);
    this.showLock();
    const button = document.getElementById('starJump');
    button.disabled = !this.canReach(id);
    button.textContent = id === this.here ? 'Estás aquí' : isOpen ? `Saltar a ${name}` : 'Ruta cerrada';
    // El cartel cambia de alto según el sistema: el mapa se acomoda para que no tape ninguno
    if (this.back && document.getElementById('starPanel').offsetHeight !== this.panelHeight) this.layout();
  }
  // Armas que solo se consiguen en ese sistema. Las que faltan se ven apagadas
  showWeapons(id) {
    const { weapons } = this.game.progress;
    const list = document.getElementById('starArms');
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
    list.replaceChildren(label, ...icons);
  }
  // Qué falta para abrir la ruta
  showLock() {
    const { id, isOpen } = this.selected;
    const { conquered } = this.game.progress;
    const { SYSTEMS } = QFWorld;
    const lock = document.getElementById('starLock');
    const steps = QFWorld.missingFor(id, conquered).map(([from, count]) => {
      return `${count} planetas de ${SYSTEMS[from].name} (llevas ${QFWorld.freedIn(from, conquered)})`;
    });
    this.screen.classList.toggle('is-locked', !isOpen);
    if (!isOpen) lock.textContent = `Para abrir la ruta libera ${steps.join(' y ')}.`;
    else if (id !== this.here && this.isFar(id, this.here)) {
      const gates = SYSTEMS[id].needs.map(([from]) => SYSTEMS[from].name);
      lock.textContent = `Está fuera de alcance: solo se salta desde ${gates.join(' o ')}.`;
    } else lock.textContent = '';
  }
  jump() {
    const { id } = this.selected;
    if (!this.canReach(id)) return;
    const from = this.systems.find((system) => system.id === this.here);
    const [dx, dy] = [this.selected.x - from.x, this.selected.y - from.y];
    this.close();
    this.game.travel(id, dx, dy); // la nave sale hacia donde está el sistema en el mapa
  }

  // Ubica los sistemas. En una pantalla vertical el mapa se da vuelta
  layout() {
    this.width = this.canvas.clientWidth;
    this.height = this.canvas.clientHeight;
    const ratio = Math.min(window.devicePixelRatio || 1, 2);
    this.canvas.width = this.width * ratio;
    this.canvas.height = this.height * ratio;
    this.ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
    this.panelHeight = document.getElementById('starPanel').offsetHeight;
    const top = document.getElementById('starHead').offsetHeight + 18;
    const room = this.height - top - this.panelHeight - 16;
    const vertical = this.height > this.width;
    const rows = this.systems.map(({ chart }) => chart[vertical ? 0 : 1]);
    const [first, last] = [Math.min(...rows), Math.max(...rows)];
    // Lo más grande que entre sin que un nombre pise al sistema de abajo. Vertical: cuatro filas; horizontal: dos
    const span = (size) => room - (44 * size + 8) - (54 * size + 42);
    let size = 1;
    while (size > 0.4 && span(size) * (vertical ? 0.32 : 1) < 84 * size + 38) size -= 0.02;
    this.size = size;
    this.screen.style.setProperty('--node', this.size);
    this.systems.forEach((system) => {
      const [x, y] = vertical ? [system.chart[1], system.chart[0]] : system.chart;
      system.x = this.width * x;
      system.y = top + 44 * size + 8 + (span(size) * (y - first)) / (last - first);
      system.node.style.transform = `translate(${system.x}px, ${system.y}px) translate(-50%, -50%)`;
    });
    this.back = this.paintSky(ratio);
  }
  // Fondo fijo: estrellas y una nebulosa por sistema, del color de su dificultad
  paintSky(ratio) {
    const back = document.createElement('canvas');
    back.width = this.canvas.width;
    back.height = this.canvas.height;
    const ctx = back.getContext('2d');
    ctx.scale(ratio, ratio);
    const random = seeded(41);
    const { width, height } = this;
    ctx.fillStyle = '#02030a';
    ctx.fillRect(0, 0, width, height);
    ctx.globalCompositeOperation = 'lighter';
    const size = Math.min(width, height);
    const cloud = (x, y, r, hex, alpha) => {
      const gradient = ctx.createRadialGradient(x, y, 0, x, y, r);
      gradient.addColorStop(0, rgba(hex, alpha));
      gradient.addColorStop(0.5, rgba(hex, alpha * 0.4));
      gradient.addColorStop(1, rgba(hex, 0));
      ctx.fillStyle = gradient;
      ctx.fillRect(x - r, y - r, r * 2, r * 2);
    };
    this.systems.forEach(({ x, y, sky, isOpen }) => {
      const strength = isOpen ? 1 : 0.4; // lo que no se puede visitar se ve apagado
      for (let i = 0; i < 80; i++) {
        const angle = random() * Math.PI * 2;
        const away = random() ** 0.7 * size * 0.27;
        const hex = sky.nebula[i % 4 === 0 ? 2 : i % 4 === 1 ? 3 : 1];
        const [cx, cy] = [x + Math.cos(angle) * away * 1.35, y + Math.sin(angle) * away * 0.8];
        cloud(cx, cy, size * (0.025 + random() ** 2 * 0.15), hex, (0.05 + random() * 0.14) * strength);
      }
    });
    for (let i = 0; i < (width * height) / 2200; i++) {
      const dim = 0.15 + random() ** 3 * 0.85;
      const r = 0.4 + random() ** 6 * 1.4;
      ctx.fillStyle = `rgba(${200 + random() * 55}, ${215 + random() * 40}, 255, ${dim})`;
      ctx.beginPath();
      ctx.arc(random() * width, random() * height, r, 0, Math.PI * 2);
      ctx.fill();
    }
    return back;
  }
  loop() {
    if (!this.isOpen) return;
    this.draw(performance.now());
    requestAnimationFrame(() => this.loop());
  }
  draw(now) {
    const { ctx, width, height, systems, selected } = this;
    ctx.globalCompositeOperation = 'source-over';
    ctx.drawImage(this.back, 0, 0, width, height);
    const from = systems.find(({ id }) => id === this.here);
    // Rutas conocidas y, encima, la elegida
    ctx.lineWidth = 1;
    systems.forEach((system) =>
      system.needs.forEach(([id]) => {
        const origin = systems.find((other) => other.id === id);
        ctx.setLineDash(system.isOpen ? [] : [2, 7]);
        ctx.strokeStyle = system.isOpen ? rgba(system.sky.color, 0.55) : 'rgba(190, 215, 255, 0.3)';
        ctx.beginPath();
        ctx.moveTo(origin.x, origin.y);
        ctx.lineTo(system.x, system.y);
        ctx.stroke();
      })
    );
    ctx.globalCompositeOperation = 'lighter';
    if (this.canReach(selected.id)) {
      const grow = Math.min(1, (now - this.selectedAt) / 450);
      const [dx, dy] = [(selected.x - from.x) * grow, (selected.y - from.y) * grow];
      ctx.setLineDash([12, 8]);
      ctx.lineDashOffset = -now / 28;
      ctx.lineWidth = 2.5;
      ctx.strokeStyle = cssColor(selected.sky.color);
      ctx.beginPath();
      ctx.moveTo(from.x, from.y);
      ctx.lineTo(from.x + dx, from.y + dy);
      ctx.stroke();
    }
    ctx.setLineDash([]);
    systems.forEach((system) => this.drawSystem(system, now));
    ctx.globalCompositeOperation = 'source-over';
    // La nave, sobre el sistema actual
    const aim = !this.canReach(selected.id) ? 0 : Math.atan2(selected.y - from.y, selected.x - from.x) + Math.PI / 2;
    ctx.save();
    ctx.translate(from.x, from.y);
    ctx.rotate(aim);
    ctx.translate(0, -46 * this.size);
    arrowPath(ctx, 9);
    ctx.fillStyle = '#5ff2ff';
    ctx.strokeStyle = '#04222c';
    ctx.lineWidth = 3;
    ctx.stroke();
    ctx.fill();
    ctx.restore();
  }
  drawSystem({ x, y, suns, planets, sky, id, isOpen, still }, now) {
    const { ctx, size: k } = this;
    ctx.globalAlpha = isOpen ? 1 : 0.45;
    const glow = (gx, gy, r, hex, alpha) => {
      const gradient = ctx.createRadialGradient(gx, gy, 0, gx, gy, r);
      gradient.addColorStop(0, rgba(0xffffff, alpha * 0.8));
      gradient.addColorStop(0.18, rgba(hex, alpha));
      gradient.addColorStop(0.45, rgba(hex, alpha * 0.25));
      gradient.addColorStop(1, rgba(hex, 0));
      ctx.fillStyle = gradient;
      ctx.fillRect(gx - r, gy - r, r * 2, r * 2);
    };
    if (id === this.selected.id) {
      ctx.lineWidth = 1.5;
      ctx.strokeStyle = cssColor(sky.color);
      for (let i = 0; i < 3; i++) {
        ctx.beginPath();
        ctx.arc(x, y, 54 * k, now / 1600 + (i * Math.PI * 2) / 3, now / 1600 + (i * Math.PI * 2) / 3 + 1.3);
        ctx.stroke();
      }
    }
    ctx.lineWidth = 1;
    ctx.strokeStyle = 'rgba(200, 220, 255, 0.28)';
    planets.forEach((planet, i) => {
      const orbit = (20 + (i * 22) / planets.length) * k;
      ctx.beginPath();
      ctx.ellipse(x, y, orbit, orbit * QFWorld.TILT, 0, 0, Math.PI * 2);
      ctx.stroke();
      const angle = planet.start + now / (1500 + i * 700);
      glow(x + Math.cos(angle) * orbit, y + Math.sin(angle) * orbit * QFWorld.TILT, 5, PLANET_LOOKS[planet.name].air, 0.9);
    });
    suns.forEach((sun) => {
      const away = (still ? 15 : suns.length > 1 ? 7 + suns.length * 2.5 : 0) * k;
      const angle = sun.start + (still ? 0 : now / 2600);
      const size = (8 + Math.sqrt(sun.radius) * (suns.length > 1 ? 1.7 : 2.6)) * k;
      glow(x + Math.cos(angle) * away, y + Math.sin(angle) * away * QFWorld.TILT, size, SUN_LOOKS[sun.kind].colors[1], 1);
    });
    ctx.globalAlpha = 1;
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
    this.to = skyFor(QFWorld.SYSTEMS[id].level);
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
    game.audioManager.playTakeoff();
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
        game.audioManager.playExplosion(1.5, ship.position, ship.position);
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
        game.audioManager.playLanding();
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
