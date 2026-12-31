/*
 * Quantum Frontier: la historia jugable
 * Lleva los capítulos de SAGA (story.js) paso por paso: el tutorial, los rescates, las escoltas y las darkships.
 * Los pasos más raros (buscar señales, no dejarse ver, remolcar, la última darkship) están en missions.js.
 * Todo lo que crea es propio de cada jugador: en cooperativo, los demás no ven su nave VIP ni a los que la persiguen.
 * Índice: plantillas de naves · Radio (diálogos) · Actor (nave con conducta propia: VIP, Rhea, darkship) · Saga
 * Los enemigos de la historia son copias de la guardia del planeta, marcadas con local: usan las cuentas de world.js pero los mueve Saga.
 * Se carga después de story.js y gear.js, y antes de quantumfrontier.js.
 */

const VIP_SHIP = {
  ...SHIP_TEMPLATES.heavy,
  scale: 1.25,
  bodyWidth: 3.2,
  bodyLength: 9,
  guns: 0,
  primaryColor: 0xf4f0e2,
  secondaryColor: 0xc8a23a,
  accentColor: 0xffd35c,
  cockpitColor: 0x24485c
};
const RHEA_SHIP = { ...SHIP_TEMPLATES.fighter, primaryColor: 0xe9f1f6, secondaryColor: 0x1d7f8c, accentColor: 0x5ff2ff, cockpitColor: 0x143a4a };
// Las darkships salen del mismo taller que la del Contramaestre Keth, que recibía a los secuestrados: la misma forma, a oscuras
const BLACK_SHIP = {
  ...BOSS_TEMPLATES['Contramaestre Keth'],
  // Más filosa que la de Keth: de proa afinada y alas en punta
  body: 'hull',
  nose: 0.6,
  bodyLength: 6.6,
  wingThick: 0.9,
  wingTip: 0.4,
  wingSweep: 0.9,
  enginePosZ: -3.4,
  primaryColor: 0x1b1c24,
  secondaryColor: 0x0b0b10,
  accentColor: 0xff2a3a,
  cockpitColor: 0xff2a3a
};
const CHARGER = {
  ...SHIP_TEMPLATES.heavy,
  hasWings: false,
  guns: 0,
  fins: 0,
  engineCount: 0,
  hasCockpit: false,
  body: 'box',
  bodyWidth: 3.4,
  bodyHeight: 3.4,
  bodyLength: 3.4,
  ringCount: 0,
  spikes: 4,
  spikeLength: 2.4,
  spikeDist: 1.7,
  core: 2.4,
  primaryColor: 0x2a2f3c,
  secondaryColor: 0x4a5166,
  accentColor: 0x7ae8ff
};
const BLACK_SCALE = 2.1;
// Escolta del tutorial. pace: a qué velocidad va la nave VIP (la Pionera va a 0,8). slow: durante la pelea. extra: cuánto más lejos queda
// Asteria mientras dura, para que a esa velocidad alcance el tiempo de los diálogos
const CONVOY = { pace: 0.42, slow: 0.13, extra: 350 };
const SPEAKER_COLORS = { Rhea: '#5ff2ff', Bruno: '#ffd35c', IA: '#ff5a68', Estación: '#7dffc0', Mora: '#ffb84a' };

// ---------- Diálogos por radio ----------
// Una frase por vez, debajo de la nave. Espera mientras el juego está detenido
class Radio {
  constructor(game) {
    this.game = game;
    this.box = document.getElementById('narration');
    this.queue = [];
    this.left = 0;
    this.gap = 0;
  }
  get isQuiet() {
    return !this.queue.length && this.left <= 0;
  }
  // lines: [[quién, qué]]. then: qué hacer cuando termina la última
  say(lines = [], then = null) {
    lines.forEach(([who, text]) => this.queue.push({ who, text }));
    if (then) this.queue.push({ then });
  }
  // Algo más urgente: se calla lo que faltaba decir
  cut(lines, then) {
    this.queue = [];
    this.left = 0;
    this.until = null;
    this.say(lines, then);
  }
  // Lo que se está diciendo queda en pantalla hasta que pase algo
  keep(until) {
    this.until = until;
  }
  clear() {
    this.queue = [];
    this.left = 0;
    this.until = null;
    this.box.classList.add('hidden');
  }
  update() {
    if (this.gap > 0) {
      this.gap--;
      return;
    }
    if (this.left > 0) {
      if (this.left === 1 && this.until && !this.until()) return;
      if (--this.left === 0) {
        this.until = null;
        this.box.classList.add('hidden');
        this.gap = 30;
      }
      return;
    }
    const item = this.queue.shift();
    if (!item) return;
    if (item.then) {
      item.then();
      return;
    }
    const { who, text } = item;
    const name = node('b', '', `${who}:`);
    name.style.color = SPEAKER_COLORS[who] ?? '#ffb98a';
    this.box.replaceChildren(name, ` “${text}”`);
    this.box.classList.remove('hidden');
    this.left = Math.round(140 + text.length * 4.5); // tiempo para leerla mientras se vuela
    this.game.audioManager.play('switch', { volume: 0.35, rate: who === 'IA' ? 0.55 : 1.5 });
    this.game.eventLogger.logSystem(`${who}: ${text}`);
  }
}

// ---------- Naves de la historia ----------
class Actor {
  // hp: Infinity no se puede destruir. tag: cartel que lleva encima. mark: color en el mapa (sin él no figura)
  constructor(game, template, { x, z, hp = Infinity, scale = 1, tag = null, mark = null }) {
    Object.assign(this, { game, hp, maxHp: hp, tag, mark, vx: 0, vz: 0, r: 0, gone: false, power: 0.4 });
    this.x = game.world.wrap(x);
    this.z = game.world.wrap(z);
    this.mesh = ShipFactory.assemble(template);
    this.mesh.scale.setScalar(scale);
    this.radius = this.mesh.userData.size * scale * 0.5;
    this.mesh.userData.halo.material.opacity = 0.45;
    game.scene.add(this.mesh);
    if (tag) {
      this.label = node('div', 'actor-tag', node('b', '', tag));
      if (Number.isFinite(hp)) this.label.append(node('i'));
      document.getElementById('actorTags').append(this.label);
    }
    this.sync();
  }
  gap(spot) {
    return this.game.world.gap(this, spot);
  }
  // Vuela hacia un lugar rodeando soles y planetas. Devuelve a qué distancia está
  go(goal, speed, turn = 0.05) {
    const { world } = this.game;
    let dx = world.wrap(goal.x - this.x);
    let dz = world.wrap(goal.z - this.z);
    const distance = Math.hypot(dx, dz);
    if (distance > 0.001) {
      dx /= distance;
      dz /= distance;
    }
    const bodies = [
      ...world.suns.map((sun) => ({ spot: sun, reach: sun.radius * sun.heat * 1.4 + 10 })),
      ...world.planets.map((planet) => ({ spot: planet, reach: planet.config.radius + 26 })),
      ...world.holes.map((hole) => ({ spot: hole, reach: hole.radius * hole.reach * 0.7 }))
    ];
    bodies.forEach(({ spot, reach }) => {
      if (world.gap(spot, goal) < reach) return; // es adonde va
      const ox = world.wrap(this.x - spot.x);
      const oz = world.wrap(this.z - spot.z);
      const away = Math.hypot(ox, oz) || 1;
      const gap = away - reach;
      if (gap > 70 || (ox * dx + oz * dz) / away > 0.35) return;
      let [tx, tz] = [-oz / away, ox / away];
      if (tx * dx + tz * dz < 0) [tx, tz] = [-tx, -tz];
      const weight = Math.min(1, 1 - gap / 70);
      const out = gap < 12 ? 0.8 : 0;
      dx = dx * (1 - weight) + tx * weight + (ox / away) * out;
      dz = dz * (1 - weight) + tz * weight + (oz / away) * out;
    });
    const length = Math.hypot(dx, dz) || 1;
    const pace = Math.min(speed, distance * 0.08);
    this.vx += ((dx / length) * pace - this.vx) * turn;
    this.vz += ((dz / length) * pace - this.vz) * turn;
    this.power = 0.3 + Math.min(0.6, pace * 0.5);
    return distance;
  }
  drift(factor = 0.97) {
    this.vx *= factor;
    this.vz *= factor;
    this.power = 0.15;
  }
  // ---------- Posada en un planeta ----------
  // Queda parada sobre su plataforma, en el borde del planeta y con la proa hacia afuera. angle: en qué punto del borde.
  // Va por delante del planeta: la cámara no tiene perspectiva, así que acercarla no cambia cómo se la ve
  land(planet, angle) {
    const { game } = this;
    const ship = this.mesh;
    const holder = new THREE.Group();
    game.scene.remove(ship);
    const pose = (out, top) => ({ out, top, tilt: new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(new THREE.Vector3().crossVectors(top, out), top, out)) });
    const outside = pose(new THREE.Vector3(Math.cos(angle), -Math.sin(angle) * Math.SQRT1_2, Math.sin(angle) * Math.SQRT1_2), VIEW);
    // Desde la cabina no hay truco: va acostada en el mismo plano en el que vuelan todas
    const inside = pose(new THREE.Vector3(Math.cos(angle), 0, Math.sin(angle) / QFWorld.TILT).normalize(), UP);
    holder.add(ship);
    holder.userData = ship.userData;
    game.scene.add(holder);
    this.mesh = holder;
    const pad = createPad(this.mesh.userData.light);
    game.scene.add(pad);
    this.base = { planet, angle, outside, inside, ship, pad, half: this.radius, lift: 0, speed: 0, away: this.radius + 0.9 };
    this.r = Math.atan2(Math.cos(angle), Math.sin(angle));
    this.stand();
  }
  // Acompaña al planeta en su órbita
  stand() {
    const { base } = this;
    const { planet, angle, away, ship, pad, half } = base;
    const reach = planet.config.radius + away;
    this.x = this.game.world.wrap(planet.x + Math.cos(angle) * reach);
    this.z = this.game.world.wrap(planet.z + (Math.sin(angle) * reach) / QFWorld.TILT);
    const { x, z } = this.game.near(planet);
    const { radius } = planet.config;
    const { out, top, tilt } = Eye.on ? base.inside : base.outside;
    base.tilt = tilt;
    pad.quaternion.copy(tilt);
    if (!base.lift) ship.quaternion.copy(tilt);
    const { column } = pad.userData;
    column.visible = Eye.on;
    if (Eye.on) {
      // El borde en el que se vuela no es redondo como el planeta: una columna completa lo que falta
      const edge = Math.hypot(Math.cos(angle), Math.sin(angle) / QFWorld.TILT) * (radius + half) - half;
      ship.position.set(0, 5, 0);
      pad.rotateZ(Math.PI / 2); // la torre queda abajo: de costado taparía la nave
      pad.position.set(x, 5, z).addScaledVector(out, edge);
      column.scale.z = edge - radius + 8;
    } else {
      ship.position.copy(top).multiplyScalar(radius);
      pad.position.set(x, 0, z).addScaledVector(out, radius).addScaledVector(top, radius);
    }
    this.vx = this.vz = 0;
  }
  // heat: 0 a 1. El plasma de los motores pega en la plataforma y se abre hacia los costados
  ignite(heat) {
    const { ship, pad, angle } = this.base;
    const { flames, light } = ship.userData;
    const { position, userData } = flames[Math.floor(Math.random() * flames.length)];
    const at = new THREE.Vector3(position.x, position.y, userData.z ?? position.z).multiplyScalar(ship.scale.x).applyQuaternion(ship.quaternion).add(ship.position).add(this.mesh.position);
    const isLow = at.distanceTo(pad.position) < 12;
    // El piso se ve inclinado: el mismo rumbo, medido en el piso
    const back = Math.atan2(-Math.cos(angle), -Math.sin(angle));
    const turn = isLow ? (Math.random() < 0.5 ? 1.35 : -1.35) + (Math.random() - 0.5) * 0.5 : 0;
    this.game.plasma(at, back + turn, { light, push: heat * (isLow ? 0.3 : 1), size: 0.6 + 0.5 * heat });
  }
  // Se despega de la plataforma, gana velocidad y recién lejos del suelo se acuesta para volar como las demás
  rise() {
    const { base } = this;
    base.lift++;
    this.power = 1.3;
    this.ignite(1);
    if (base.lift < 24) {
      this.stand();
      return;
    }
    base.speed = Math.min(1.1, base.speed + 0.012);
    base.away += base.speed;
    const { pad } = base;
    this.stand();
    this.vx = Math.cos(base.angle) * base.speed;
    this.vz = Math.sin(base.angle) * base.speed;
    const flat = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), this.r);
    const share = Math.max(0, Math.min(1, (base.lift - 70) / 50));
    base.ship.quaternion.copy(base.tilt).slerp(flat, share * share * (3 - 2 * share));
    if (share < 1) return;
    const { ship } = base;
    this.game.scene.remove(this.mesh);
    this.game.scene.add(ship);
    ship.quaternion.identity();
    this.mesh = ship;
    this.pad = pad;
    this.base = null;
  }
  // Embestida: toma envión hacia un ángulo
  lunge(angle, speed) {
    this.vx += (Math.sin(angle) * speed - this.vx) * 0.16;
    this.vz += (Math.cos(angle) * speed - this.vz) * 0.16;
    this.look = angle;
    this.power = 1.2;
  }
  // Apunta hacia un lugar aunque vuele hacia otro
  aim(spot) {
    const { world } = this.game;
    this.look = Math.atan2(world.wrap(spot.x - this.x), world.wrap(spot.z - this.z));
  }
  update() {
    const { world, fx, tick } = this.game;
    if (this.base) {
      if (this.leaving) this.rise();
      else this.stand();
      this.sync();
      return;
    }
    this.x = world.wrap(this.x + this.vx);
    this.z = world.wrap(this.z + this.vz);
    const heading = this.look ?? (Math.hypot(this.vx, this.vz) > 0.04 ? Math.atan2(this.vx, this.vz) : this.r);
    const turn = heading - this.r;
    this.r += Math.atan2(Math.sin(turn), Math.cos(turn)) * 0.12;
    this.look = null;
    this.sync();
    if (tick % 3 === 0 && !this.off && Math.hypot(this.vx, this.vz) > 0.15) {
      const { x, z } = this.mesh.position;
      fx.emit(x - Math.sin(this.r) * this.radius, z - Math.cos(this.r) * this.radius, {
        angle: this.r + Math.PI + (Math.random() - 0.5) * 0.6,
        speed: 0.1,
        life: 36,
        size: 1.6,
        color: this.mesh.userData.light
      });
    }
  }
  sync() {
    const { x, z } = this.game.playerShip ? this.game.near(this) : this;
    this.mesh.position.set(x, this.base ? 0 : this.off ? 3 : 5, z);
    if (!this.base) this.mesh.rotation.y = this.r;
    ShipFactory.setThrust(this.mesh, this.off ? 0 : this.power);
    ShipFactory.refresh(this.mesh);
  }
  placeLabel() {
    const { label, game } = this;
    if (!label) return;
    const { x, y, isIn } = game.toScreen(this.mesh.position, 1.05);
    const isOnScreen = isIn && game.landingState === 'none';
    // Ni encima de las barras y los botones, ni del mapa
    const isVisible = isOnScreen && !game.saga.busy.some((box) => x > box.left - 24 && x < box.right + 24 && y - 42 < box.bottom && y - 20 > box.top);
    label.hidden = !isVisible;
    if (!isVisible) return;
    label.style.transform = `translate(${x.toFixed(1)}px, ${(y - 42).toFixed(1)}px) translateX(-50%)`;
    if (Number.isFinite(this.maxHp)) label.style.setProperty('--life', Math.max(0, this.hp / this.maxHp));
  }
  // Disparo que se ve pero no hace cuentas
  shoot(spot, tint, type = 'energy') {
    const angle = Math.atan2(this.game.world.wrap(spot.x - this.x), this.game.world.wrap(spot.z - this.z));
    this.game.spawnShots({ type, damage: 0, size: 0.35, life: 34, tint }, this.mesh.position, angle, true);
    this.game.audioManager.playFoe(type, this.mesh.position);
  }
  // Abanico, como el de los jefes
  fan(spot, tint, count = 2) {
    const { world } = this.game;
    const angle = Math.atan2(world.wrap(spot.x - this.x), world.wrap(spot.z - this.z));
    for (let i = -count; i <= count; i++) this.game.spawnShots({ type: 'energy', damage: 0, size: 0.4, life: 46, speed: 1.3, tint }, this.mesh.position, angle + i * 0.16, true);
    this.game.audioManager.playFoe('energy', this.mesh.position);
  }
  remove() {
    if (this.gone) return;
    this.gone = true;
    this.label?.remove();
    this.game.removeMesh(this.mesh);
    const pad = this.pad ?? this.base?.pad;
    if (pad) this.game.removeMesh(pad);
  }
}
// Plataforma de despegue: el disco mira hacia adelante (+z), como la nave que se para encima
function createPad(light) {
  const parts = { metal: [], glow: [] };
  const disc = (radius, height, z) => new THREE.CylinderGeometry(radius, radius * 1.12, height, 20).rotateX(Math.PI / 2).translate(0, 0, z);
  parts.metal.push(disc(6.4, 1.6, -0.6), disc(4.2, 0.6, 0.4));
  // Torre de servicio a un costado, con brazos que llegan a la nave
  parts.metal.push(new THREE.BoxGeometry(1, 1, 10).translate(-7.2, 0, 4.4));
  [3, 6.4, 8.8].forEach((z) => parts.metal.push(new THREE.BoxGeometry(3.2, 0.5, 0.5).translate(-5.4, 0, z)));
  // Cimiento: se ensancha y se mete en el suelo
  parts.metal.push(new THREE.CylinderGeometry(5.4, 8.6, 2.6, 8).rotateX(Math.PI / 2).translate(0, 0, -2.6));
  for (let i = 0; i < 10; i++) {
    const angle = (i / 10) * Math.PI * 2;
    parts.glow.push(new THREE.SphereGeometry(0.32, 8, 6).translate(Math.cos(angle) * 5.6, Math.sin(angle) * 5.6, 0.3));
  }
  parts.glow.push(new THREE.SphereGeometry(0.5, 8, 6).translate(-7.2, 0, 9.8));
  const pad = new THREE.Group();
  const add = (list, material) => {
    const geometry = mergeParts(list);
    geometry.userData = {};
    pad.add(new THREE.Mesh(geometry, material));
  };
  add(parts.metal, new THREE.MeshStandardMaterial({ color: 0x8a94a2, metalness: 0.6, roughness: 0.45, map: platingTexture(), envMapIntensity: 0.75 }));
  add(parts.glow, new THREE.MeshBasicMaterial({ color: light }));
  const column = new THREE.Mesh(new THREE.CylinderGeometry(3.4, 5, 1, 10).rotateX(Math.PI / 2).translate(0, 0, -0.5), pad.children[0].material);
  pad.userData.column = column;
  pad.add(column);
  return pad;
}

// ---------- La historia ----------
class Saga {
  constructor(game) {
    this.game = game;
    this.radio = new Radio(game);
    this.closedNotice = 0;
    this.actors = [];
    this.foes = [];
    this.goal = null;
    this.step = null;
    this.busy = []; // partes de la pantalla con barras y botones: ahí no van carteles
    this.wide = null; // cuánto se aleja la cámara mientras dura algo muy grande
    this.lens = null; // la cámara se abre y se corre para mostrar algo: { x, z, zoom }
    this.news = []; // qué cambió al completar una misión, para contarlo en el cartel
    this.place = { config: { name: '', radius: 0, boss: { attacks: ['charge', 'spiral'] } }, x: 0, z: 0, level: 1 }; // planeta de mentira
    document.getElementById('sagaSkip').addEventListener('click', () => this.skipTutorial());
  }
  get chapter() {
    return SAGA[this.game.progress.saga.chapter];
  }
  get isPrologue() {
    return this.game.progress.saga.chapter === 0;
  }
  // El tutorial se juega sin los demás: los planetas están donde hace falta y sin guardia
  get isPrivate() {
    return this.isPrologue;
  }
  get isOver() {
    return !this.chapter;
  }
  // Mientras se llevan a Rhea la nave no acelera sola: si no, queda fuera de la pantalla en un segundo
  get holdsSpeed() {
    return this.taken > 0 && this.taken < 230 && this.step?.do === 'tutorial';
  }
  // En medio de una escolta o un rescate no conviene entrar a una sala: los planetas cambiarían de lugar
  get isBusy() {
    return ['escort', 'defend', 'chargers', 'rescue', 'carry', 'hack', 'sneak', 'cloak', 'tow', 'cub', 'final'].includes(this.step?.do);
  }
  // Hasta dónde llegó, aunque ahora esté repitiendo un capítulo anterior
  get reached() {
    const { chapter, back } = this.game.progress.saga;
    return back?.chapter ?? chapter;
  }
  // Volver a jugar un capítulo. Al terminarlo, o si se arrepiente, sigue donde estaba
  replay(index) {
    const { saga } = this.game.progress;
    if (index >= this.reached) return;
    saga.back ??= { chapter: saga.chapter, step: saga.step };
    Object.assign(saga, { chapter: index, step: 0 });
    this.radio.clear();
    this.begin();
    this.game.progress.save();
  }
  stopReplay() {
    const { saga } = this.game.progress;
    if (!saga.back) return;
    Object.assign(saga, saga.back);
    saga.back = null;
    this.radio.clear();
    this.begin();
    this.game.progress.save();
  }
  isDone(system) {
    return SAGA.every((chapter, i) => chapter.system !== system || i < this.reached);
  }
  // Un sistema donde ya liberó algo sigue abierto, aunque hayan cambiado los requisitos
  isOpen(id) {
    return QFWorld.freedIn(id, this.game.progress.conquered) > 0 || QFWorld.SYSTEMS[id].needs.every((from) => this.isDone(from));
  }
  planet(name = this.chapter.planet) {
    return this.game.world.planets.find(({ config }) => config.name === name);
  }
  get here() {
    return this.game.playerShip.position;
  }
  // Medida como se la ve en la pantalla, igual que el botón para entrar
  gapToStation(spot = this.here) {
    return this.game.gapTo(this.game.station, spot);
  }

  // ---------- Pasos ----------
  // Arranca el paso guardado. Se llama al empezar a jugar, al llegar a un sistema y después de perder
  begin() {
    this.clear();
    if (this.isOver) return;
    const { saga } = this.game.progress;
    this.index = Math.min(saga.step, this.chapter.steps.length - 1);
    this.start();
  }
  start() {
    const { game, chapter } = this;
    this.step = chapter.steps[this.index];
    this.phase = 0;
    this.time = 0;
    this.goal = null;
    this.alertLines = null;
    if (chapter.system !== game.world.id) {
      const { name } = QFWorld.SYSTEMS[chapter.system];
      this.step = { do: 'travel' };
      this.aboard = null;
      this.setGoal(`Viaja a ${name} desde la estación`);
      this.guide('station');
      return;
    }
    // Se guarda el paso al que hay que volver si se cierra el juego o algo sale mal
    game.progress.saga.step = this.step.from ?? this.index;
    game.progress.save();
    if (!['carry', 'reward', 'land'].includes(this.step.do)) this.aboard = null;
    this[`start_${this.step.do}`](this.step);
  }
  next() {
    const { game } = this;
    const { saga } = game.progress;
    this.wide = null;
    this.sweep();
    this.index++;
    if (this.index < this.chapter.steps.length) {
      this.start();
      return;
    }
    const { system, title, id } = this.chapter;
    const { back } = saga;
    if (back) {
      // La recompensa de repetir un capítulo se da una sola vez
      if (!saga.again.includes(id)) {
        saga.again.push(id);
        game.learn(12, game.dangerOf(this.chapter.planet));
        game.gainArtifact(game.giftFor(this.chapter.planet), 'Recompensa');
      }
      this.news.unshift(`Capítulo repetido: ${title}.`);
      Object.assign(saga, back);
      saga.back = null;
      this.index = saga.step;
      game.progress.save();
      if (this.isOver) this.step = this.goal = null;
      else this.begin();
      return;
    }
    if (!this.isPrologue) {
      game.learn(12, game.dangerOf(this.chapter.planet));
      game.gainArtifact(game.giftFor(this.chapter.planet), 'Recompensa');
      this.news.unshift(`Misión completada: ${title}. Ganaste un artefacto.`);
      // En la estación se lee en el cartel
      if (!game.landingTarget?.isStation) game.showNotification(`Misión completada: ${title}`, true);
    }
    saga.chapter++;
    saga.step = 0;
    this.index = 0;
    game.progress.save();
    if (this.isOver) {
      this.goal = null;
      this.step = null;
      this.radio.say([], () => game.book.openEnding());
      return;
    }
    if (this.chapter.system !== system) {
      const { name } = QFWorld.SYSTEMS[this.chapter.system];
      this.news.push(`Se abrió la ruta al sistema ${name}.`);
      if (!game.landingTarget?.isStation) this.radio.say([], () => game.showNotification(`Se abre ${name}`, true));
    }
    this.start();
  }
  // Todo lo que creó desaparece: al cambiar de sistema, al perder o al volver al menú
  clear() {
    this.sweep(true);
    this.step = null;
    this.goal = null;
    this.menace = false;
    this.aboard = null;
    this.arena = null;
    this.wide = null;
    this.panFar = false;
    this.leapIn = 0;
    this.closeLens();
    this.hint();
    document.getElementById('sagaSkip').hidden = true;
    if (this.game.minimapManager.waypoint?.saga) this.game.minimapManager.clearWaypoint();
  }
  // all: también las naves que se están yendo
  sweep(all = false) {
    const { world, enemies } = this.game;
    this.clearMarks();
    this.clearBeams();
    this.foes.forEach((foe) => {
      if (foe.data.hp > 0 && !all) this.game.createExplosion(foe.mesh.position, 3);
      foe.data.hp = 0;
      foe.mesh.visible = false;
    });
    this.foes = [];
    while (world.enemies.length && world.enemies[world.enemies.length - 1].local && enemies.length === world.enemies.length) {
      world.enemies.pop();
      this.game.removeMesh(enemies.pop().mesh);
    }
    this.actors = this.actors.filter((actor) => {
      if (!all && actor.leaving) return true;
      actor.remove();
      return false;
    });
    this.vip = this.rhea = this.black = null;
  }
  setGoal(text, count = '') {
    this.goal = { text, count };
  }
  hint(text = '') {
    const box = document.getElementById('sagaHint');
    box.textContent = text;
    box.hidden = !text;
  }
  // Marca el destino. target: nombre de un planeta, 'station' o una nave
  guide(target) {
    const { game } = this;
    const map = game.minimapManager;
    this.target = target;
    if (typeof target !== 'string') {
      map.waypoint = { x: target.x, z: target.z, type: 'static', saga: true, actor: target };
      return;
    }
    const planet = target === 'station' ? game.station : game.findPlanetByName(target);
    if (!planet) return;
    map.waypoint = { x: planet.center.x, z: planet.center.z, planet, type: 'planet', saga: true };
  }
  // La marca sigue a la nave. Al llegar se borra, y vuelve si uno se aleja
  updateGuide() {
    const map = this.game.minimapManager;
    const { target } = this;
    if (!target || !this.goal) return;
    if (map.waypoint) {
      if (map.waypoint.actor) Object.assign(map.waypoint, { x: map.waypoint.actor.x, z: map.waypoint.actor.z });
      return;
    }
    if (typeof target === 'string' ? this.game.tick % 60 : this.game.world.gap(target, this.here) < 70) return;
    const planet = target === 'station' ? this.game.station : typeof target === 'string' && this.game.findPlanetByName(target);
    if (planet && this.game.gapTo(planet) < 70) return;
    this.guide(target);
  }

  update() {
    const { game } = this;
    if (!game.gameStarted || game.warp) return;
    // En tierra y en la estación los diálogos están en el cartel: la radio espera
    if (game.landingState !== 'landed') this.radio.update();
    this.radio.box.classList.toggle('quiet', game.landingState === 'landed');
    if (game.tick % 40 === 1) this.busy = ['hud', 'mapPanel'].map((id) => document.getElementById(id).getBoundingClientRect());
    this.updateLens();
    this.updateAlert();
    this.placeMarks();
    this.isFrozen = game.landingState !== 'none';
    if (this.step && !this.isFrozen) {
      this.time++;
      this[`tick_${this.step.do}`]?.(this.step);
    }
    if (!this.isFrozen) this.foes.forEach((foe) => this.moveFoe(foe));
    this.updateQueen();
    this.updateHelp();
    this.actors = this.actors.filter((actor) => {
      if (actor.leaving && --actor.leaving.left <= 0) {
        actor.remove();
        return false;
      }
      if (actor.leaving?.to) actor.go(actor.leaving.to, 1.9, 0.03);
      else if (actor.leaving) actor.drift();
      if (!this.isFrozen || actor.leaving || game.launch) actor.update();
      actor.placeLabel();
      return true;
    });
    this.updateGuide();
    this.showGoal();
  }
  // Un aviso de ataque se dice cuando el ataque se ve: con alguien cerca que ya disparó, no cuando recién sale a buscarte
  sayWhenNear(lines, around = null) {
    this.alertLines = lines && { lines, around };
  }
  updateAlert() {
    if (!this.alertLines || this.isFrozen) return;
    const { lines, around } = this.alertLines;
    const spot = around ?? this.here;
    if (!this.alive.some(({ data, firedAt }) => firedAt && this.game.world.gap(data, spot) < 62)) return;
    this.alertLines = null;
    this.radio.say(lines);
  }
  // Corre la cámara hacia lo que hay que ver, sin perder de vista la nave. Un poco más abajo, por el cartel de la radio
  updateLens() {
    const { game } = this;
    const spot = this.isFrozen ? null : this.watch;
    if (!spot && !this.lens && !this.wide) return;
    this.lens ??= { x: 0, z: 0, zoom: game.camera.zoom };
    const { lens } = this;
    const near = spot && game.near(spot);
    const reach = (value, max) => Math.max(-max, Math.min(max, value));
    const mix = this.holdsSpeed ? 0.62 : 0.5; // cuando se llevan a Rhea, un poco más hacia ella
    // Solo se aleja para algo muy grande. Para una nave alcanza con correrse hacia ella
    const open = this.panFar || this.wide ? Math.min(0.62, this.wide ?? 1) : 1;
    // La nave propia no se sale de la pantalla
    const { right, top } = game.camera;
    const [wideX, wideZ] = this.panFar ? [400, 400] : [Math.max(8, right / open - 17), Math.max(8, (top / open) * 0.36)];
    const goal = near ? { x: reach((near.x - this.here.x) * (this.panFar ? 0.85 : mix), wideX), z: reach((near.z - this.here.z) * (this.panFar ? 0.85 : mix), wideZ) + (this.panFar || this.wide ? 14 : 6), zoom: open } : { x: 0, z: 0, zoom: this.wide ?? 1 };
    ['x', 'z', 'zoom'].forEach((key) => (lens[key] += (goal[key] - lens[key]) * 0.035));
    if (!spot && !this.wide && Math.abs(lens.x) + Math.abs(lens.z) < 0.2 && lens.zoom > 0.995) this.closeLens();
    else if (game.landingState === 'none') game.setZoom(lens.zoom);
  }
  closeLens() {
    this.watch = null;
    if (!this.lens) return;
    this.lens = null;
    if (this.game.landingState === 'none') this.game.setZoom(1);
  }
  showGoal() {
    const { game, goal } = this;
    const hud = document.getElementById('sagaHud');
    hud.classList.toggle('hidden', !goal);
    if (!goal) return;
    game.setText('sagaText', goal.text);
    game.setText('sagaCount', [goal.count, this.aboard && `A bordo: ${this.aboard}`].filter(Boolean).join('\n'));
  }

  // ---------- Naves propias de la historia ----------
  addActor(template, options) {
    const actor = new Actor(this.game, template, options);
    this.actors.push(actor);
    return actor;
  }
  // La vida de la nave VIP se mide en disparos de la guardia de ese planeta
  addVip(spot, shots = 60) {
    const { shotDamage } = this.sampleGuard('f');
    this.vip = this.addActor(VIP_SHIP, { ...spot, hp: shotDamage * shots * (1 + 0.8 * QFWorld.fierceOf(this.game.dangerOf(this.chapter.planet))), tag: 'VIP', mark: '#ffd35c', scale: 1.15 });
    return this.vip;
  }
  // Se va sola y desaparece al rato
  leave(actor, to = null, left = 420) {
    actor.leaving = { to, left };
    actor.label?.remove();
    actor.label = null;
  }
  // Un enemigo de la guardia de este planeta. Si se puede, uno que no sea pesado
  // from: de qué planeta. Si no se dice, el del capítulo
  sampleGuard(skip, from) {
    const guards = this.game.world.guards(this.planet(from));
    const light = guards.filter(({ type }) => type !== 'h' && type !== skip);
    const list = light.length ? light : guards;
    return list[Math.floor(Math.random() * list.length)];
  }
  addFoe(source, { x, z }, props = {}) {
    const { game } = this;
    const { world } = game;
    const hp = props.hp ?? source.baseHp;
    const data = {
      ...source,
      planet: this.place,
      id: world.enemies.length,
      local: true,
      front: false,
      titan: false,
      raging: false,
      hp,
      maxHp: hp,
      baseHp: hp,
      x: world.wrap(x),
      z: world.wrap(z),
      state: 1,
      cooldown: 50 + Math.random() * 50,
      burst: 0,
      attackIn: 200,
      attackTurn: 0,
      action: null,
      emp: 0,
      dots: [],
      fx: 0,
      hitBy: new Set(),
      sent: '',
      vx: 0,
      vz: 0,
      fierce: QFWorld.fierceOf(source.level),
      ...props
    };
    data.hp = data.maxHp = data.baseHp = hp;
    this.place.level = data.level;
    world.enemies.push(data);
    const foe = new Enemy(data, world.id);
    if (props.template) {
      game.removeMesh(foe.mesh);
      foe.mesh = ShipFactory.assemble(props.template);
      foe.mesh.scale.setScalar(props.scale ?? 1);
      foe.hitRadius = props.hitRadius ?? foe.hitRadius;
      foe.name = props.name;
    }
    foe.mesh.position.set(game.near(data).x, 5, game.near(data).z);
    game.enemies.push(foe);
    game.scene.add(foe.mesh);
    this.foes.push(foe);
    return foe;
  }
  // Llegan desde afuera de la pantalla. prey: a quién buscan; los que sobran van contra el jugador
  // look: otra nave en vez de la de esa guardia. ahead: hacia dónde va la presa, para cortarle el paso. hunts: no se los puede dejar atrás
  sendWave(count, around, prey = null, vipShare = 0.5, from = undefined, { look = {}, ahead = null, hunts = false } = {}) {
    const { world } = this.game;
    const { station } = world;
    let angle = Math.random() * Math.PI * 2;
    // Nunca del lado de la estación: ahí es zona segura
    if (world.gap(station, around) < 420) angle = Math.atan2(world.wrap(around.z - station.z), world.wrap(around.x - station.x)) + (Math.random() - 0.5) * 1.6;
    if (ahead !== null) {
      const cross = ahead + (Math.random() < 0.5 ? 0.6 : -0.6);
      const spot = { x: around.x + Math.cos(cross) * 100, z: around.z + Math.sin(cross) * 100 };
      if (world.gap(station, spot) > QFWorld.SAFE_RADIUS + 25) angle = cross;
    }
    for (let i = 0; i < count; i++) {
      const turn = angle + (i - (count - 1) / 2) * 0.22;
      const away = 105 + Math.random() * 20;
      const foe = this.addFoe(this.sampleGuard(null, from), { x: around.x + Math.cos(turn) * away, z: around.z + Math.sin(turn) * away }, look);
      foe.hunts = hunts;
      foe.prey = prey && i < Math.ceil(count * vipShare) ? prey : null;
    }
    this.game.audioManager.play('warn', { volume: 0.5 });
  }
  get alive() {
    return this.foes.filter(({ health }) => health > 0);
  }
  moveFoe(foe) {
    const { game } = this;
    const { world } = game;
    const { data } = foe;
    if (data.hp <= 0) return;
    world.stepDots(data);
    if (data.hp <= 0) return;
    data.fx = world.statusOf(data);
    data.state = 1;
    if (data.emp > 0) {
      data.emp--;
      return;
    }
    if (foe.hold) {
      const spot = foe.hold();
      Object.assign(data, { r: data.r + 0.006 }, spot);
      return;
    }
    if (foe.rest > 0) {
      // Sin escudo: se aleja despacio y no dispara
      foe.rest--;
      const away = Math.atan2(world.wrap(data.x - this.here.x), world.wrap(data.z - this.here.z));
      data.x = world.wrap(data.x + Math.sin(away) * 0.22);
      data.z = world.wrap(data.z + Math.cos(away) * 0.22);
      data.r = away;
      if (foe.rest === 0) foe.onRest();
      return;
    }
    const prey = foe.prey && !foe.prey.gone ? foe.prey : game.isTargetable() ? this.here : this.vip;
    if (!prey) return;
    const distance = world.gap(data, prey);
    // Con la velocidad de su presa, para adelantarle el tiro
    const { x: px, z: pz } = game.playerVelocity;
    const [vx, vz] = prey === this.here ? [px, pz] : [prey.vx, prey.vz];
    world.stepAttack(data, { x: prey.x, z: prey.z, vx, vz }, distance);
    // Con hunts no se la puede eludir: si queda atrás va más rápido que su presa, sea cual sea la velocidad que lleve.
    // Y si la presa cruzó un agujero negro o apareció lejos, la nave sale otra vez por delante
    // Las demás alcanzan a su presa solo si quedaron muy lejos
    if (foe.hunts && distance > 230) this.headOff(foe, prey, Math.atan2(vz, vx));
    else if (distance > (foe.hunts ? 24 : 130)) {
      const pull = foe.hunts ? Math.min(Math.hypot(vx, vz) + 0.5, (distance - 24) * 0.08) : Math.min(0.9, (distance - 130) * 0.02);
      data.x = world.wrap(data.x + (world.wrap(prey.x - data.x) / distance) * pull);
      data.z = world.wrap(data.z + (world.wrap(prey.z - data.z) / distance) * pull);
    }
  }
  // Reaparece fuera de la pantalla, hacia donde va su presa, y nunca adentro de una zona segura
  headOff(foe, prey, ahead) {
    const { game } = this;
    const { world } = game;
    for (let i = 0; i < 12; i++) {
      const angle = ahead + (i % 2 ? 1 : -1) * (0.5 + i * 0.26);
      const spot = { x: world.wrap(prey.x + Math.cos(angle) * 105), z: world.wrap(prey.z + Math.sin(angle) * 105) };
      if (world.isSafe(spot.x, spot.z) && i < 11) continue;
      Object.assign(foe.data, spot, { vx: 0, vz: 0, action: null });
      foe.mesh.position.set(game.near(spot).x, 5, game.near(spot).z);
      return;
    }
  }
  // Los que persiguen al jugador mientras lleva gente. Hasta que no caigan no hay dónde bajarla
  get chasers() {
    return this.step?.do === 'carry' ? this.alive.length : 0;
  }
  // Un disparo enemigo que da en una nave de la historia. Devuelve si la tocó
  strike({ mesh, damage }) {
    const { x, z } = mesh.position;
    const actor = this.actors.find((item) => !item.off && !item.isBlack && !item.leaving && Math.hypot(x - item.mesh.position.x, z - item.mesh.position.z) < item.radius + 1);
    if (!actor) return false;
    ShipFactory.flash(actor.mesh, 0.6);
    // Le pegan al cable, pero una ráfaga cuenta como un solo golpe
    if (actor.isHulk && this.cable > 0 && this.game.tick > (this.cableHit ?? 0)) {
      this.cable--;
      this.cableHit = this.game.tick + 14;
    }
    this.hurt(actor, damage);
    return true;
  }
  hurt(actor, damage) {
    if (!Number.isFinite(actor.hp)) return;
    actor.hp -= damage;
    this.game.audioManager.playEnemyHit(actor.mesh.position);
    if (actor.hp > 0 || actor !== this.vip) return;
    this.game.createExplosion(actor.mesh.position, 14, 0xffa92e);
    this.game.audioManager.playExplosion(1.5, actor.mesh.position);
    this.fail('Destruyeron la nave VIP');
  }
  // Un disparo propio contra una darkship que no se puede dañar
  deflect(position) {
    const black = this.actors.find((item) => item.isBlack && !item.off && position.distanceTo(item.mesh.position) < item.radius + 1.5);
    if (!black) return false;
    black.wasHit = true;
    if (this.game.tick - (black.noted ?? -99) > 30) {
      black.noted = this.game.tick;
      this.game.floatText(position, 'Sin daño', 0xff8a94, 'resist');
      this.game.audioManager.play('tick', { at: position, volume: 0.5 });
    }
    return true;
  }
  fail(reason) {
    this.closeLens();
    this.game.loseMission(reason);
  }
  // Después de perder: al lado de donde se perdió, no desde la estación
  // Dónde se juega un paso y a qué distancia aparece la nave. Nulo: en la estación
  spotOf({ do: kind, at }) {
    if (['carry', 'escort', 'defend', 'chargers', 'rescue', 'tow'].includes(kind)) {
      const { x, z, config } = this.planet();
      return { x, z, away: config.radius + 90 };
    }
    if (kind === 'final') return { x: this.game.world.holes[0].x, z: this.game.world.holes[0].z, away: 590 };
    return ['hack', 'sneak', 'cloak'].includes(kind) ? { x: at[0], z: at[1], away: 400 } : null;
  }
  // Pone la nave a esa distancia, del lado de la estación y mirando al lugar
  standAt({ x, z, away }) {
    const { world, playerShip } = this.game;
    const angle = Math.atan2(world.wrap(world.station.z - z), world.wrap(world.station.x - x));
    playerShip.position.set(world.wrap(x + Math.cos(angle) * away), 5, world.wrap(z + Math.sin(angle) * away));
    playerShip.rotation.y = Math.atan2(-Math.cos(angle), -Math.sin(angle));
    this.game.followPlayer();
  }
  retry() {
    const { game } = this;
    const isHere = this.chapter?.system === game.world.id; // con la historia terminada no hay capítulo
    const spot = isHere && this.step ? this.spotOf(this.step) : null;
    const isBlackShip = this.step?.do === 'tutorial' && this.phase >= 5;
    this.radio.clear();
    game.resetPlayer();
    if (spot) this.standAt(spot);
    this.fromBlackShip = isBlackShip;
    this.begin();
  }

  // ---------- Vencer al jefe ----------
  // Con fresh no alcanza con haberlo vencido antes: una partida vieja o repetida también tiene que pelear
  start_boss({ start, aboard = null, fresh }) {
    const { planet } = this.chapter;
    this.aboard = aboard;
    this.isBeaten = false;
    const { world, net } = this.game;
    const body = this.planet();
    const { roams } = body.config.boss;
    if (fresh && !net.connected) {
      // Si cayeron hace poco, no hay que esperar a que vuelvan
      body.bossIn = 0;
      const guards = world.guards(body);
      if (body.boss.hp <= 0 && guards.every(({ hp }) => hp <= 0)) guards.forEach((guard) => world.revive(guard));
      if (roams && body.boss.hp <= 0) world.revive(body.boss);
    }
    if (!fresh && this.game.progress.conquered.includes(planet)) {
      this.next();
      return;
    }
    if (start) this.radio.say(start);
    this.setGoal(`Vence a ${withArticle(this.planet().config.boss.name)}, en ${planet}`.replace(' a el ', ' al '));
    this.guide(roams ? body.boss : planet);
  }
  bossDown(name) {
    if (this.step?.do === 'boss' && name === this.chapter.planet) this.isBeaten = true;
  }
  tick_boss({ fresh }) {
    const { game } = this;
    const { planet } = this.chapter;
    if (fresh ? this.isBeaten : game.progress.conquered.includes(planet)) {
      this.next();
      return;
    }
    if (game.tick % 20) return;
    const body = this.planet();
    const guards = game.world.guards(body).filter(({ hp }) => hp > 0).length;
    this.goal.count = body.boss.hp > 0 || !guards ? '' : `Su guardia: ${guards}`;
  }

  // ---------- Aterrizar ----------
  start_land({ friend }) {
    if (this.isPrologue) this.quietAsteria();
    this.setGoal(`Aterriza en ${this.chapter.planet}`);
    this.guide(this.chapter.planet);
    if (!friend) this.aboard = null;
    this.phase = 0; // 1: ya leyó lo que tenía que leer
  }
  // Al posarse. Devuelve qué mostrar en Historia, o nulo si no pasa nada de la historia aquí
  landed(name) {
    if (this.step?.do !== 'land' || name !== this.chapter.planet || this.chapter.system !== this.game.world.id) return null;
    const { scene, lines, after, action } = this.step;
    if (!action) this.phase = 1;
    this.returnAsteria();
    this.actors.forEach((actor) => !actor.leaving && this.leave(actor, null, 1));
    return { title: this.chapter.title, text: [scene, ...lines.map(Saga.quote), after].filter(Boolean), action: this.phase ? null : action };
  }
  // El botón que aparece antes de despegar
  act() {
    const { done, buys } = this.step;
    this.phase = 1;
    this.game.audioManager.playPowerUp();
    return [buys && this.buyCloak(), ...done.map(Saga.quote)].filter(Boolean);
  }
  tookOff() {
    if (this.step?.do !== 'land' || !this.phase) return;
    const wasPrologue = this.isPrologue;
    this.next();
    if (wasPrologue) this.wakeGuards();
  }
  // Un texto suelto cuenta qué pasa. Con quién adelante, es un diálogo
  static quote(line) {
    return typeof line === 'string' ? line : `${line[0]}: “${line[1]}”`;
  }

  // ---------- Entrar a la estación ----------
  start_dock() {
    this.setGoal('Vuelve a la estación');
    this.guide('station');
  }
  tick_dock() {
    this.goal.text = this.gapToStation() < 60 ? 'Entra a la estación' : 'Vuelve a la estación';
  }
  // Aquí se completan las misiones que terminan en la estación. Devuelve qué leer, o nulo si no hay nada que entregar
  docked() {
    if (this.game.landingTarget.isHaven) {
      if (this.step?.do !== 'haven' || this.phase) return null;
      const { scene, lines } = this.step;
      const action = this.havenAction;
      if (!action) this.phase = 1;
      this.radio.clear();
      return { title: this.chapter.title, text: [scene, ...lines.map(Saga.quote)], action };
    }
    if (!['carry', 'dock'].includes(this.step?.do)) return null;
    const { scene, arrive = [], after } = this.step;
    const { title } = this.chapter;
    this.actors.forEach((actor) => this.leave(actor, null, 1));
    this.radio.clear();
    this.news = [];
    this.next();
    const { goal } = this;
    const next = this.step?.do === 'travel' ? `Siguiente paso: viaja a ${QFWorld.SYSTEMS[this.chapter.system].name}. Elige el destino en Mapa.` : goal && `Siguiente paso: ${goal.text[0].toLowerCase()}${goal.text.slice(1)}.`;
    this.game.audioManager.chime([1, 3, 5, 8], 0.08);
    return { title, text: [scene, ...arrive.map(Saga.quote), after, this.news.join('\n'), next].filter(Boolean) };
  }

  // ---------- Llevar gente a la estación ----------
  start_carry({ aboard, chase = [], flyby }) {
    this.aboard = aboard;
    this.setGoal('Vuelve a la estación');
    this.guide('station');
    this.total = Math.max(1, this.gapToStation());
    this.waves = [...chase];
    this.saidMidway = false;
    if (flyby) this.launchBlack(flyby);
  }
  tick_carry({ chase = [], midway }) {
    const { chasers } = this;
    const left = this.gapToStation();
    if (chasers) this.shakeOff(chasers, left);
    else {
      this.tick_dock();
      this.goal.count = '';
      if (this.target !== 'station') this.guide('station');
    }
    // La primera oleada sale antes de la mitad y la segunda bastante después
    const at = [0.68, 0.36][chase.length - this.waves.length];
    // Si el planeta está pasando cerca de la estación, la primera sale enseguida: si no, se llega sin que nadie ataque
    if (this.waves.length && left > 110 && (left / this.total < at || (this.time > (this.total < 420 ? 40 : 420) && this.waves.length === chase.length))) {
      // Le cortan el paso: si vinieran de atrás, con la nave a toda marcha llegarían recién en la estación
      const { x, z } = this.game.playerVelocity;
      this.sendWave(this.waves.shift(), this.here, null, 0, undefined, { hunts: true, ahead: Math.hypot(x, z) > 0.2 ? Math.atan2(z, x) : null });
      if (midway && !this.saidMidway) {
        this.saidMidway = true;
        this.sayWhenNear(midway);
      }
    }
    if (this.black) this.flyBlackAway();
  }
  // Con perseguidores la estación no abre. La marca lleva al más cercano, porque a la zona segura no entran
  shakeOff(count, left) {
    const { game } = this;
    this.setGoal('Derriba a los que te siguen', `Quedan ${count}`);
    if (game.tick % 20 === 0) {
      const [near] = [...this.alive].sort((a, b) => game.world.gap(a.data, this.here) - game.world.gap(b.data, this.here));
      if (near.data !== this.target) this.guide(near.data);
    }
    if (left > 40 || game.tick < this.closedNotice) return;
    this.closedNotice = game.tick + 420;
    this.radio.say([['Estación', 'No podemos abrir con enemigos detrás de ti. Derríbalos primero.']]);
  }
  // Abisal: una darkship despega del planeta y se va
  launchBlack(lines) {
    const planet = this.planet();
    const { x, z } = this.here;
    const { world } = this.game;
    const angle = Math.atan2(world.wrap(x - planet.x), world.wrap(z - planet.z));
    const from = planet.config.radius + 10;
    this.black = this.addActor(BLACK_SHIP, { x: planet.x + Math.sin(angle + 0.6) * from, z: planet.z + Math.cos(angle + 0.6) * from, scale: BLACK_SCALE, tag: 'Nave de Rhea' });
    this.black.isBlack = true;
    this.black.way = angle + 0.15;
    this.game.audioManager.play('takeoff', { volume: 0.7, rate: 0.7 });
    this.radio.cut(lines);
  }
  flyBlackAway() {
    const { black } = this;
    // Despega despacio, para que se la vea bien, y después se va
    const speed = this.time < 300 ? 0.32 : 1.7;
    this.watch = this.time < 330 ? black : null;
    black.go({ x: black.x + Math.sin(black.way) * 200, z: black.z + Math.cos(black.way) * 200 }, speed, 0.025);
    if (this.time < 560) return;
    this.leave(black, null, 1);
    this.black = null;
  }

  // ---------- Escoltar la nave VIP ----------
  // Los pasos que empiezan junto al planeta esperan a que el jugador esté cerca
  isAtPlanet() {
    const planet = this.planet();
    if (this.game.world.gap(planet, this.here) < planet.config.radius + 150) return true;
    this.setGoal(`Vuelve a ${this.chapter.planet}`);
    if (this.target !== this.chapter.planet) this.guide(this.chapter.planet);
    return false;
  }
  // Un lugar junto al planeta, del lado de la estación o, con isFar, del opuesto
  portOf(planet, away, isFar = false) {
    const { world } = this.game;
    const angle = (isFar ? Math.PI : 0) + Math.atan2(world.wrap(world.station.z - planet.z), world.wrap(world.station.x - planet.x));
    const reach = planet.config.radius + away;
    return { x: planet.x + Math.cos(angle) * reach, z: planet.z + (Math.sin(angle) * reach) / QFWorld.TILT };
  }
  start_escort({ crew }) {
    this.target = null;
    this.aboard = crew;
    this.rhea = null;
    this.isAtPlanet();
  }
  tick_escort({ start, midway, wing }) {
    const { game } = this;
    if (this.phase === 0) {
      if (!this.isAtPlanet()) return;
      this.phase = 1;
      this.time = 0;
      // Si el planeta está pasando cerca de la estación, la nave sale del otro lado: si no, llega antes de que la ataquen
      this.isShort = this.gapToStation(this.planet()) < 420;
      const vip = this.addVip(this.portOf(this.planet(), 22, this.isShort), 72);
      this.total = Math.max(1, this.gapToStation(vip));
      this.waves = [0.74, 0.4];
      this.setGoal('Escolta la nave VIP hasta la estación');
      this.guide(vip);
      if (start) this.radio.say(start);
      // wing: Rhea vuela del otro lado de la nave VIP
      if (wing) this.rhea = this.addActor(RHEA_SHIP, { x: vip.x - 26, z: vip.z + 14, tag: 'Rhea', mark: '#5ff2ff', scale: 1.1 });
      return;
    }
    const { vip } = this;
    if (this.rhea) this.flyWing(this.rhea, vip);
    const left = this.gapToStation(vip);
    const isFar = vip.gap(this.here) > 240;
    // Va un poco más lento que el jugador. Bajo ataque o sola, más despacio
    const pace = Math.min(0.64, game.stats.speed * 0.7) * (this.alive.length ? (this.isShort ? 0.3 : 0.6) : 1) * (isFar ? 0.55 : 1);
    if (this.time > 60) vip.go(game.world.station, pace);
    this.goal.count = isFar ? 'Estás lejos de la nave' : `Faltan ${Math.max(0, Math.round(left))}`;
    const isFirst = this.waves.length === 2;
    const isTime = this.isShort ? this.time > (isFirst ? 200 : 500) && !this.alive.length : left / this.total < this.waves[0];
    if (this.waves.length && left > (this.isShort ? 125 : 150) && isTime) {
      this.waves.shift();
      this.sendWave(isFirst ? 3 : 4, vip, vip);
      if (isFirst) this.sayWhenNear(midway, vip);
    }
    if (left > 26) return;
    this.leave(vip, null, 500);
    game.audioManager.chime([1, 3, 5, 8], 0.08);
    game.showNotification('La nave VIP llegó a la estación', true);
    this.next();
  }

  // Acompaña a la nave VIP del lado opuesto al jugador y ayuda con los que vengan
  flyWing(rhea, vip) {
    const { game } = this;
    const { world } = game;
    const side = Math.atan2(world.wrap(vip.x - this.here.x), world.wrap(vip.z - this.here.z));
    const [prey] = this.alive.filter(({ data }) => rhea.gap(data) < 70).sort((a, b) => rhea.gap(a.data) - rhea.gap(b.data));
    rhea.go({ x: vip.x + Math.sin(side) * 26, z: vip.z + Math.cos(side) * 26 }, 1.3, 0.07);
    if (!prey) return;
    rhea.aim(prey.data);
    if (game.tick % 26) return;
    rhea.shoot(prey.data, 0x7af6ff);
    world.hit(prey.data.id, prey.data.maxHp * 0.06, 'rhea', { type: 'energy' });
  }

  // ---------- Defender la nave VIP hasta que despegue ----------
  start_defend({ crew }) {
    this.target = null;
    this.aboard = crew;
  }
  tick_defend({ secs, start, midway, arrive }) {
    const { game } = this;
    if (this.phase === 0) {
      if (!this.isAtPlanet()) return;
      this.phase = 1;
      this.time = 0;
      this.saidMidway = false;
      const planet = this.planet();
      const { station } = game.world;
      const vip = this.addVip(this.portOf(planet, 8), 75);
      vip.land(planet, Math.atan2(game.world.wrap(station.z - planet.z), game.world.wrap(station.x - planet.x)));
      this.setGoal('Defiende la nave VIP hasta que despegue');
      this.guide(vip);
      this.radio.say(start);
      return;
    }
    const { vip } = this;
    // Está posada: los motores van tomando fuerza
    const heat = this.time / (secs * 60);
    vip.power = 0.05 + 0.5 * heat;
    if (this.time % Math.round(12 - 10 * heat) === 0) vip.ignite(heat);
    const left = secs * 60 - this.time;
    this.goal.count = `Faltan ${Math.max(0, Math.ceil(left / 60))} s`;
    if (this.time % 780 === 180 && left > 420) this.sendWave(this.time > 1500 ? 4 : 3, vip, vip, 0.6);
    if (!this.saidMidway && left < secs * 30) {
      this.saidMidway = true;
      this.radio.say(midway);
    }
    if (left > 0) return;
    this.radio.say(arrive);
    const { station } = game.world;
    this.leave(vip, { x: station.x, z: station.z }, 600);
    game.audioManager.play('takeoff', { volume: 0.7 });
    this.next();
  }

  // ---------- Destruir objetivos contra el reloj ----------
  start_chargers() {
    this.target = null;
  }
  tick_chargers({ thing, count, secs, start, midway, arrive }) {
    if (this.phase === 0) {
      if (!this.isAtPlanet()) return;
      this.phase = 1;
      this.time = 0;
      this.left = count;
      const planet = this.planet();
      const { baseHp, level } = this.sampleGuard();
      for (let i = 0; i < count; i++) {
        const angle = (i / count) * Math.PI * 2 + 0.5;
        const reach = planet.config.radius + 24;
        const hold = () => ({ x: planet.x + Math.cos(angle) * reach, z: planet.z + (Math.sin(angle) * reach) / QFWorld.TILT });
        const foe = this.addFoe(this.sampleGuard(), hold(), { template: CHARGER, scale: 1.2, hitRadius: 5, name: thing, hp: baseHp * 2.2, level, speed: 0, still: true });
        foe.hold = hold;
      }
      const things = `${thing.toLowerCase()}${/[aeiou]$/.test(thing) ? 's' : 'es'}`;
      this.setGoal(`Destruye ${thing.endsWith('a') ? 'las' : 'los'} ${count} ${things}`);
      this.radio.say(start);
    }
    const { alive } = this;
    if (alive.length < this.left) {
      this.left = alive.length;
      if (this.left === 2) this.radio.cut(midway);
    }
    const time = secs * 60 - this.time;
    this.goal.count = `Quedan ${this.left} · ${Math.max(0, Math.ceil(time / 60))} s`;
    // La marca va al más cercano
    if (alive.length && this.game.tick % 30 === 0) {
      const [near] = alive.map(({ data }) => data).sort((a, b) => this.game.world.gap(a, this.here) - this.game.world.gap(b, this.here));
      if (near !== this.target) this.guide(near);
    }
    if (!this.left) {
      this.radio.cut(arrive);
      this.next();
    } else if (time <= 0) this.fail('Se acabó el tiempo');
  }

  // ---------- Bajar el escudo y apagar con el EMP ----------
  start_rescue() {
    this.target = null;
    this.off = [];
  }
  tick_rescue({ count, who, start, arrive, aboard }) {
    const { game } = this;
    if (this.phase === 0) {
      if (!this.isAtPlanet() || this.time < 90 || !this.radio.isQuiet) return;
      this.phase = 1;
      this.equipTool(6); // sin el EMP no se puede
      const { boss, config } = this.planet();
      const life = (boss.baseHp / (config.boss.titan ? 3 : 1)) * (count === 1 ? 0.6 : 0.72 / count);
      const turn = Math.random() * Math.PI * 2;
      for (let i = 0; i < count; i++) {
        const angle = turn + i * 0.5;
        const spot = { x: this.here.x + Math.cos(angle) * 100, z: this.here.z + Math.sin(angle) * 100 };
        const shotDamage = boss.shotDamage * (count === 1 ? 0.9 : 1.5 / count);
        const foe = this.addFoe(boss, spot, {
          template: BLACK_SHIP,
          scale: count === 1 ? BLACK_SCALE * 1.1 : BLACK_SCALE,
          hitRadius: 6,
          name: 'Darkship',
          hp: Math.round(life),
          cls: 'shielded',
          shotDamage,
          boss: true,
          stealth: true,
          floor: 1, // nunca se destruye: adentro hay alguien
          attackIn: 260 + i * 130
        });
        foe.black = true;
        foe.onRest = () => {
          foe.data.hp = Math.round(foe.data.maxHp * 0.4);
          foe.warned = false;
          game.showNotification('La darkship recuperó parte del escudo');
        };
      }
      this.radio.say(start);
      this.goalOfRescue();
      return;
    }
    this.off.forEach((ship) => game.world.keepOffBodies(ship, 20)); // que ningún planeta le pase por encima
    if (this.phase === 1) {
      this.foes.forEach((foe) => {
        if (foe.data.hp > 1 || foe.rest > 0 || foe.isOff) return;
        foe.rest = 900;
        foe.data.action = foe.attack = null;
        game.createExplosion(foe.mesh.position, 8, 0x6ac8ff);
        game.audioManager.play('shieldDown', { volume: 0.7 });
        game.showNotification('Sin escudo: acércate y usa el Pulso EMP', true);
      });
      this.goalOfRescue();
      if (this.off.length < count) return;
      this.phase = 2;
      this.radio.cut(arrive);
      this.guide(this.off[0]);
    }
    // Hay que arrimarse a cada una para que suban
    const near = this.off.find((ship) => !ship.isEmpty && ship.gap(this.here) < 28);
    if (near && this.radio.left <= 0) {
      near.isEmpty = true;
      this.leave(near, null, 900);
      game.floatText(this.here, 'A bordo', 0x8dffc4, 'gain');
      game.audioManager.playPowerUp();
    }
    const left = this.off.filter((ship) => !ship.isEmpty);
    this.setGoal(count === 1 ? 'Acércate a la darkship' : 'Acércate a las darkships', count === 1 ? '' : `Quedan ${left.length}`);
    if (left.length) {
      if (!left.includes(this.target)) this.guide(left[0]);
      return;
    }
    this.aboard = who;
    this.radio.say(aboard);
    this.next();
  }
  goalOfRescue() {
    const isDown = this.foes.some((foe) => foe.rest > 0);
    const { count } = this.step;
    this.setGoal(isDown ? 'Usa el Pulso EMP cerca de la darkship' : count === 1 ? 'Baja el escudo de la darkship' : 'Baja el escudo de las darkships', count === 1 ? '' : `Apagadas ${this.off.length} de ${count}`);
  }
  // Un pulso alcanzó a un enemigo de la historia
  pulse(foe) {
    if (!foe.black || foe.isOff) return;
    if (!(foe.rest > 0)) {
      if (!foe.warned) this.game.showNotification('Todavía tiene escudo');
      foe.warned = true;
      return;
    }
    foe.isOff = true;
    foe.data.hp = 0;
    const { x, z, r } = foe.data;
    const ship = this.addActor(BLACK_SHIP, { x, z, scale: foe.mesh.scale.x, mark: '#ffd35c' });
    Object.assign(ship, { off: true, r });
    ShipFactory.setTint(ship.mesh, 0x0a1430);
    ship.mesh.userData.halo.material.opacity = 0.05;
    this.off.push(ship);
    this.game.createExplosion(ship.mesh.position, 7, 0x5a7aff);
    this.game.audioManager.play('emp', { volume: 0.9, rate: 0.6 });
  }

  // ---------- Solo diálogo y premios ----------
  start_radio({ lines }) {
    this.radio.say(lines, () => this.next());
  }
  start_reward({ weapon, upgrades, text }) {
    const { game } = this;
    if (weapon) {
      if (game.progress.weapons.includes(weapon)) game.addScrap(400);
      else game.unlockWeapon(weapon);
    }
    if (upgrades) {
      const names = Object.entries(upgrades).map(([key, levels]) => {
        game.progress.upgrades[key] = Math.min(UPGRADE_COSTS.length, game.progress.upgrades[key] + levels);
        return `+${levels} de ${UPGRADES[key].name}`;
      });
      game.refreshStats();
      this.news.push(`${text}: ${names.join(' y ')}.`);
      if (!game.landingTarget?.isStation) game.showNotification(`${text}: ${names.join(' y ')}`, true);
    }
    this.next();
  }

  // ---------- El tutorial ----------
  start_tutorial() {
    const { game } = this;
    const { world, playerShip } = game;
    // Asteria queda lejos de la estación, sin el sol en el medio y sin su guardia
    const asteria = this.planet('Asteria Prime');
    const far = Math.atan2(world.station.z, world.station.x) + 2;
    world.ticks = Math.round(((((far - asteria.config.start) % (Math.PI * 2)) + Math.PI * 2) % (Math.PI * 2)) / (0.2 / asteria.config.distance));
    this.quietAsteria();
    asteria.shift = null; // al empezar de nuevo
    world.updateOrbits();
    const { station } = world;
    const way = Math.atan2(world.wrap(asteria.z - station.z), world.wrap(asteria.x - station.x));
    asteria.shift = { x: Math.cos(way) * CONVOY.extra, z: Math.sin(way) * CONVOY.extra };
    world.updateOrbits();
    game.updatePlanets();
    const at = (away, side) => ({
      x: station.x + Math.cos(way) * away - Math.sin(way) * side,
      z: station.z + Math.sin(way) * away + Math.cos(way) * side
    });
    const isLate = this.fromBlackShip;
    this.fromBlackShip = false;
    const skip = isLate ? 260 + CONVOY.extra : 0;
    const start = at(54 + skip, 8);
    playerShip.position.set(start.x, 5, start.z);
    playerShip.rotation.y = Math.PI / 2 - way;
    game.followPlayer();
    this.way = way;
    this.addVip(at(100 + skip, -6), 90); // a esa distancia no lo tapa el cartel de la radio
    this.vip.r = this.vip.look = Math.PI / 2 - way;
    this.rhea = this.addActor(RHEA_SHIP, { ...at(113 + skip, 14), tag: 'Rhea', mark: '#5ff2ff', scale: 1.1 });
    this.rhea.r = Math.PI / 2 - way;
    this.still = 0; // pasos que lleva sin salir hacia Asteria
    document.getElementById('sagaSkip').hidden = !isLate;
    if (isLate) {
      this.enterPhase(5);
      return;
    }
    this.hasMoved = false;
    this.setGoal('Sigue a Rhea y a la nave VIP');
    // Sale de la estación, y las otras dos esperan afuera. Rhea habla cuando ya se puede volar
    const { center } = game.station;
    const end = { x: center.x + world.wrap(start.x - center.x), z: center.z + world.wrap(start.z - center.z) };
    game.takeOff(game.station, new THREE.Vector3(Math.cos(way), 0, Math.sin(way)), {
      end,
      duration: 6200,
      isDebut: true,
      then: () => {
        if (this.step?.do !== 'tutorial') return;
        document.getElementById('sagaSkip').hidden = false;
        this.guide(this.vip);
        this.radio.say([['Rhea', 'Aquí Rhea. Hoy escoltamos esa nave VIP hasta Asteria Prime. Sígueme.']]);
        this.radio.keep(() => this.hasMoved);
        this.hint(isTouch() ? 'Mueve la nave con la cruceta' : 'Mueve la nave con WASD o las flechas');
      }
    });
  }
  quietAsteria() {
    const asteria = this.planet('Asteria Prime');
    asteria.respawnIn = 1e9;
    this.game.world.guards(asteria).forEach((guard) => (guard.hp = 0));
    asteria.boss.hp = 0;
  }
  // Ya en tierra, con el cartel delante, Asteria vuelve a su órbita
  returnAsteria() {
    const { game } = this;
    const planet = this.planet('Asteria Prime');
    if (!planet?.shift) return;
    const from = { x: planet.x, z: planet.z };
    planet.shift = null;
    game.world.updateOrbits();
    game.updatePlanets();
    game.jumpSky(from, planet);
  }
  // Al salir de Asteria, la guardia del Capataz vuelve desde afuera
  wakeGuards() {
    const { game } = this;
    const { world } = game;
    const asteria = this.planet('Asteria Prime');
    asteria.respawnIn = 0;
    world.guards(asteria).forEach((guard, i) => {
      world.revive(guard);
      guard.state = 2;
      const angle = Math.random() * 0.8 + 2 + i * 0.25;
      guard.x = world.wrap(asteria.x + Math.cos(angle) * 430);
      guard.z = world.wrap(asteria.z + Math.sin(angle) * 430);
    });
  }
  enterPhase(phase) {
    const { game } = this;
    this.phase = phase;
    this.time = 0;
    if (phase === 1) {
      this.setGoal('No te alejes de la nave VIP');
      this.radio.say([['Rhea', 'Quédate al lado de la nave VIP. Si te alejas, no la puedes cubrir.']]);
      this.hint();
    } else if (phase === 2) {
      this.radio.say([['Bruno', 'Aquí Bruno, el piloto de la nave VIP. Llevo 20 pasajeros. Son familias de mineros.']]);
    } else if (phase === 3) {
      const side = (sign) => ({
        x: this.vip.x + Math.cos(this.way) * 74 - Math.sin(this.way) * sign * 46,
        z: this.vip.z + Math.sin(this.way) * 74 + Math.cos(this.way) * sign * 46
      });
      const guard = game.world.guards(this.planet('Asteria Prime'))[0];
      const right = Math.sin(this.way) > 0 ? -1 : 1; // la derecha de la pantalla
      const mine = this.addFoe(guard, side(-right), { hp: guard.baseHp * 1.6, shotDamage: guard.shotDamage * 0.7 });
      const hers = this.addFoe(guard, side(right), { hp: guard.baseHp * 1.6, shotDamage: guard.shotDamage * 0.7 });
      hers.prey = this.rhea;
      this.hers = hers;
      this.scrapBefore = game.progress.scrap;
      this.radio.cut([['Rhea', 'Vienen dos enemigos. Yo me encargo del de la derecha.']]);
      this.setGoal('Derriba al de la izquierda');
      this.guide(mine.data);
      this.hint(isTouch() ? 'Dispara con el botón de la mira' : 'Dispara con Espacio');
    } else if (phase === 4) {
      this.radio.say([['Rhea', 'Recoge la chatarra que soltaron. Te va a servir para mejorar tu nave.']]);
      this.setGoal('Recoge la chatarra');
      this.hint('Pasa por encima para recogerla');
    } else if (phase === 5) {
      const ahead = { x: this.vip.x + Math.cos(this.way) * 104, z: this.vip.z + Math.sin(this.way) * 104 };
      this.black = this.addActor(BLACK_SHIP, { ...ahead, scale: BLACK_SCALE, tag: 'Darkship' });
      this.black.isBlack = true;
      this.duel = 0;
      this.taken = 0; // pasos desde que la darkship enganchó a Rhea
      this.watch = this.black;
      this.menace = true;
      this.radio.say([['Rhea', 'Es una darkship. No aparece en el radar.']]);
      this.setGoal('Aparece una darkship');
      this.hint();
      game.audioManager.play('roar', { volume: 0.5, rate: 0.6, room: 0.5 });
    } else if (phase === 6) {
      this.radio.cut([['Rhea', 'No gastes munición. Tus disparos no le hacen nada.']]);
    } else if (phase === 7) {
      this.radio.say([['Rhea', 'Yo distraigo a la darkship. Lleva la nave VIP a Asteria Prime. Es una orden.']]);
      this.setGoal('Rhea pelea con la darkship');
      this.duel = 0;
      this.isTold = false; // recién con la orden dada aparece la marca de Asteria
    } else if (phase === 8) {
      this.radio.cut([['Rhea', '¿Qué haces aquí todavía? ¡Llévate la nave VIP!']]);
    } else if (phase === 9) {
      this.hint();
      this.setGoal('Aterriza en Asteria Prime');
      this.menace = false;
      this.watch = null;
    }
  }
  tick_tutorial() {
    const { game, vip, rhea, black, phase, way } = this;
    const { world } = game;
    const asteria = this.planet('Asteria Prime');
    asteria.respawnIn = 1e9;
    world.ticks -= 5 / 6; // los planetas casi no se mueven, pero de forma pareja: así el camino a Asteria queda despejado
    const ahead = (from, front, side) => ({
      x: from.x + Math.cos(way) * front - Math.sin(way) * side,
      z: from.z + Math.sin(way) * front + Math.cos(way) * side
    });
    const isNearVip = vip.gap(this.here) < 62;
    // Nadie sale hasta que el jugador se mueve. Si queda atrás, lo esperan
    const { keys, touchControls } = game;
    if (game.playerVelocity.length() > 0.12 && (Object.values(keys).some(Boolean) || touchControls.moveX || touchControls.moveY)) this.hasMoved = true;
    const isWaiting = !this.hasMoved || !isNearVip;
    if (phase < 3) this.goal.count = this.hasMoved && !isNearVip ? 'Te están esperando' : '';
    // La nave VIP va a paso de escolta, se detiene si aparece la darkship y después sigue al jugador
    if (phase < 5 && isWaiting) vip.drift();
    else if (phase < 5) vip.go(ahead(vip, 200, 0), phase === 3 || phase === 4 ? CONVOY.slow : CONVOY.pace);
    else if (phase < 7) vip.drift();
    else {
      const player = game.playerVelocity.length();
      const gap = vip.gap(this.here);
      if (world.gap(asteria, vip) < asteria.config.radius + 24) vip.drift();
      else if (gap > 30) vip.go(this.here, Math.max(0.5, Math.min(2.4, player * 1.05 + (gap - 22) * 0.02)), 0.08);
      else vip.drift();
    }
    if (phase === 0 && !this.hasMoved) rhea.drift();
    else if (phase < 3 || phase === 4) rhea.go(ahead(vip, 22, 20), 1.1);
    if (phase === 3 || phase === 4) this.moveRhea();
    if (black && !black.gone) this.moveBlack();

    if (phase === 4) {
      const scrap = game.artifacts.find(({ type }) => type === 'scrap');
      if (scrap && this.target !== scrap.mesh.position) this.guide(scrap.mesh.position);
    }

    // Cada momento espera a que termine la frase anterior
    const isTold = this.radio.isQuiet;
    if (phase === 0 && this.hasMoved && this.time > 150 && isTold && isNearVip) this.enterPhase(1);
    else if (phase === 1 && this.time > 300 && isTold && isNearVip) this.enterPhase(2);
    else if (phase === 2 && this.time > 240 && isTold && isNearVip) this.enterPhase(3);
    else if (phase === 3 && !this.alive.length) this.enterPhase(4);
    else if (phase === 4 && isTold && isNearVip && (this.time > 900 || (this.time > 260 && game.progress.scrap > this.scrapBefore))) this.enterPhase(5);
    else if (phase === 5 && isTold && ((black.wasHit && this.time > 300) || this.time > 640)) this.enterPhase(6);
    else if (phase === 6 && this.time > 200 && isTold) this.enterPhase(7);
    else if (phase === 7 || phase === 8) {
      if (isTold && !this.isTold) {
        this.isTold = true;
        this.setGoal('Lleva la nave VIP a Asteria Prime');
        this.guide('Asteria Prime');
        this.startGap = world.gap(asteria, this.here);
        this.arenaGap = world.gap(this.arena, this.here);
      }
      // Obedeció: va hacia Asteria o al menos se aleja de la pelea
      const isLeaving = this.isTold && (world.gap(asteria, this.here) < this.startGap - 12 || world.gap(this.arena, this.here) > this.arenaGap + 30);
      if (!this.taken && isLeaving) this.takeRhea();
      this.still = this.isTold && !this.taken ? this.still + 1 : 0;
      if (phase === 7 && this.still > 720) {
        this.still = 0;
        this.enterPhase(8);
      }
      if (phase === 8 && this.still > 780) {
        // Más de diez segundos después del aviso
        game.createExplosion(rhea.mesh.position, 12, 0xffa92e);
        game.audioManager.playExplosion(1.5, rhea.mesh.position);
        this.fail('Te quedaste y Rhea no pudo aguantar');
        return;
      }
      if (rhea.gone || rhea.gap(this.here) > 230) {
        this.menace = false;
        this.watch = null;
        this.hint();
      }
      if (game.gapTo(game.findPlanetByName('Asteria Prime')) < 40) this.enterPhase(9);
    }
    if (this.phase === 9) this.goal.count = vip.gap(asteria) > 160 ? 'Espera a la nave VIP' : '';
  }
  // Rhea pelea con la suya; si termina antes, espera
  moveRhea() {
    const { rhea, hers, game } = this;
    if (this.phase !== 3 || hers.health <= 0) return;
    const gap = rhea.gap(hers.data);
    if (gap > 26) rhea.go(hers.data, 0.8);
    else rhea.go({ x: rhea.x + Math.cos(game.tick / 40) * 30, z: rhea.z + Math.sin(game.tick / 40) * 30 }, 0.45);
    rhea.aim(hers.data);
    if (game.tick % 24 || gap > 55) return;
    rhea.shoot(hers.data, 0x7af6ff);
    game.world.hit(hers.data.id, hers.data.maxHp * 0.09, 'rhea', { type: 'energy' });
  }
  // La darkship pelea como el Contramaestre Keth: ronda, dispara en abanico, se detiene, apunta y embiste.
  // Primero amenaza a la nave VIP. Cuando Rhea se le cruza, pelean las dos solas, y al final la engancha y se la lleva
  moveBlack() {
    const { black, rhea, vip, game, phase } = this;
    const { tick, world } = game;
    if (this.taken) {
      this.towRhea();
      return;
    }
    if (phase < 7) {
      if (black.gap(vip) > 36) black.go(vip, 0.5, 0.03);
      else black.go({ x: black.x + Math.cos(tick / 70) * 20, z: black.z + Math.sin(tick / 70) * 20 }, 0.16, 0.03);
      black.aim(vip);
      if (tick % 110 === 0 && black.gap(vip) < 95) {
        black.fan(vip, 0xff3a4a);
        ShipFactory.flash(vip.mesh, 0.5);
      }
      const middle = {
        x: vip.x + world.wrap(black.x - vip.x) * 0.42 + Math.sin(tick / 60) * 10,
        z: vip.z + world.wrap(black.z - vip.z) * 0.42 + Math.cos(tick / 60) * 10
      };
      rhea.go(middle, 0.9);
      rhea.aim(black);
      if (tick % 40 === 0) rhea.shoot(black, 0x7af6ff);
      return;
    }
    // Rhea se la lleva hacia un costado, lejos del camino y del sol, pero a la vista
    this.arena ??= [28, -28]
      .map((side) => ({ x: black.x - Math.sin(this.way) * side, z: black.z + Math.cos(this.way) * side }))
      .sort((a, b) => Math.hypot(b.x, b.z) - Math.hypot(a.x, a.z))[0];
    const { arena } = this;
    this.watch = phase < 9 && rhea.gap(this.here) < 190 ? arena : null;
    const time = this.duel++;
    const turn = time / 70;
    const spot = (shift, reach) => ({ x: arena.x + Math.cos(turn + shift) * reach, z: arena.z + Math.sin(turn + shift) * reach });
    const beat = (time + 170) % 330; // empieza por la embestida
    if (beat < 170) {
      // Se miden: giran una frente a la otra
      black.go(spot(Math.PI, 23), 0.85, 0.04);
      rhea.go(spot(0, 23), 0.95, 0.06);
      black.aim(rhea);
      rhea.aim(black);
      if (tick % 28 === 0) rhea.shoot(black, 0x7af6ff);
      if (beat === 60 || beat === 125) black.fan(rhea, 0xff3a4a);
    } else if (beat < 225) {
      // Se detiene y apunta
      if (beat === 170) {
        this.charge = Math.atan2(world.wrap(rhea.x - black.x), world.wrap(rhea.z - black.z));
        game.createLane({ data: { x: black.mesh.position.x, z: black.mesh.position.z, fx: 0 }, health: 1 }, this.charge, 55);
        game.audioManager.play('warn', { at: black.mesh.position, volume: 0.6, rate: 0.75 });
      }
      black.drift(0.93);
      black.look = this.charge;
      ShipFactory.setTint(black.mesh, 0x5a0a00);
      if (beat < 208) rhea.go({ x: rhea.x + Math.cos(turn) * 8, z: rhea.z + Math.sin(turn) * 8 }, 0.3);
      else rhea.lunge(this.charge + Math.PI / 2, 1.7); // esquiva en el último momento
    } else if (beat < 262) {
      black.lunge(this.charge, 2.1);
      ShipFactory.setTint(black.mesh, 0x5a0a00);
      rhea.go({ x: rhea.x + Math.sin(this.charge + Math.PI / 2) * 30, z: rhea.z + Math.cos(this.charge + Math.PI / 2) * 30 }, 1.1);
      if (!this.grazed && black.gap(rhea) < 15) {
        this.grazed = true;
        ShipFactory.flash(rhea.mesh, 1);
        game.createExplosion(rhea.mesh.position, 6, 0x7af6ff);
        game.audioManager.playExplosion(0.8, rhea.mesh.position);
      }
    } else {
      // Frena y da la vuelta: Rhea le dispara por la espalda
      this.grazed = false;
      ShipFactory.setTint(black.mesh, null);
      black.drift(0.95);
      black.aim(rhea);
      rhea.go(spot(0, 21), 1, 0.06);
      rhea.aim(black);
      if (tick % 14 === 0) rhea.shoot(black, 0x7af6ff);
    }
  }
  // La nave VIP ya va lejos: la darkship engancha a Rhea con un rayo y se la lleva
  takeRhea() {
    const { black, game } = this;
    this.taken = 1;
    ShipFactory.setTint(black.mesh, null);
    black.fan(this.rhea, 0xff3a4a);
    game.audioManager.play('emp', { volume: 0.7, rate: 0.6 });
    this.radio.say([['Rhea', 'Me enganchó. No vuelvas por mí.']]);
  }
  towRhea() {
    const { black, rhea, game } = this;
    const time = this.taken++;
    if (time === 230 && this.phase < 9) this.hint('Vuela sin disparar y la nave acelera sola');
    if (time === 700) this.hint();
    this.watch = time < 330 && this.phase < 9 && rhea.gap(this.here) < 210 ? rhea : null;
    const away = Math.atan2(game.world.wrap(this.arena.x - this.vip.x), game.world.wrap(this.arena.z - this.vip.z));
    const from = { x: rhea.x + Math.sin(away) * 20, z: rhea.z + Math.cos(away) * 20 };
    if (time < 70) {
      black.go(from, 0.9, 0.05);
      rhea.go({ x: rhea.x + Math.sin(time / 5) * 5, z: rhea.z + Math.cos(time / 4) * 5 }, 0.2, 0.1); // forcejea
      black.aim(rhea);
    } else {
      black.go({ x: black.x + Math.sin(away) * 200, z: black.z + Math.cos(away) * 200 }, time < 230 ? 0.3 : 1.8, 0.025);
      const gap = rhea.gap(black);
      if (gap > 17) rhea.go(black, Math.max(0.5, Math.hypot(black.vx, black.vz) + (gap - 17) * 0.04), 0.1);
      else rhea.drift();
    }
    if (time > 8 && time % 4 === 0) {
      game.flashBeam(black.mesh.position, rhea.mesh.position, 0.45, 0xff3a4a, 7);
      if (time % 24 === 0) ShipFactory.flash(rhea.mesh, 0.5);
    }
    if (time < 520) return;
    this.watch = null;
    this.leave(black, null, 1);
    this.leave(rhea, null, 1);
  }
  // En el tutorial no se puede entrar a otro lado, y en medio de una escolta o un rescate no se aterriza
  canLand(planet) {
    if (this.chasers) return false;
    if (['escort', 'defend', 'chargers', 'rescue', 'tow', 'final'].includes(this.step?.do) && this.phase > 0) return false;
    if (!this.isPrologue || this.step?.do === 'land') return true;
    return this.phase === 9 && planet.body?.config.name === 'Asteria Prime' && this.vip.gap(this.planet()) < 160;
  }
  // Aterrizar en Asteria termina el tutorial. La chatarra alcanza para una mejora
  finishTutorial() {
    if (this.step?.do !== 'tutorial') return;
    const { game } = this;
    const { progress } = game;
    document.getElementById('sagaSkip').hidden = true;
    progress.scrap = Math.max(progress.scrap, UPGRADE_COSTS[0] + 10);
    this.closeLens();
    [this.vip, this.rhea, this.black].forEach((actor) => actor && !actor.leaving && this.leave(actor, null, 200));
    this.menace = false;
    this.next();
  }
  skipTutorial() {
    const { game } = this;
    if (this.step?.do !== 'tutorial' || !game.gameStarted || game.landingState !== 'none') return;
    this.radio.clear();
    this.hint();
    this.menace = false;
    this.closeLens();
    const { center, config } = game.findPlanetByName('Asteria Prime');
    game.jumpSky(game.playerShip.position, { x: center.x, z: center.z });
    game.playerShip.position.set(center.x + config.radius + 20, 5, center.z);
    this.finishTutorial();
    game.startLanding(game.findPlanetByName('Asteria Prime'));
  }

  // ---------- Bitácora de Rhea ----------
  // Qué mejorar antes del próximo paso. Es un consejo: nada obliga a seguirlo
  advice() {
    const { game, chapter } = this;
    if (!chapter) return [];
    const { progress, stats } = game;
    const tips = [];
    const level = game.dangerOf(chapter.planet);
    const { boss, side } = QFWorld.SYSTEMS[chapter.system].planets.find(({ name }) => name === chapter.planet);
    const isFight = Boolean(this.step?.fresh) || !progress.conquered.includes(chapter.planet);
    if (level > progress.level + 2) tips.push(`${chapter.planet} es de nivel ${level} y tú vas por el ${progress.level}. Un planeta opcional o un trabajo te acercan.`);
    if (isFight) {
      const { name, weak } = QFWorld.CLASSES[boss.cls];
      const type = weak === 'energy' ? 'de energía' : QFWorld.DAMAGE_TYPES[weak].name.toLowerCase();
      const has = progress.weapons.find((id) => WEAPONS[id].type === weak && WEAPONS[id].damage);
      tips.push(`${capital(withArticle(boss.name))} tiene ${side === 'sarn' ? 'un caparazón duro' : `una nave ${name.toLowerCase()}`}: le hace más efecto el daño ${type}.${has ? ` Lleva ${WEAPONS[has].name}.` : ''}`);
    }
    const { damage, rate, shield } = progress.upgrades;
    const [key] = Object.entries({ damage, rate, shield }).sort((a, b) => a[1] - b[1])[0];
    const cost = UPGRADE_COSTS[progress.upgrades[key]];
    if (cost !== undefined) tips.push(`En el Taller, sube ${UPGRADES[key].name}: cuesta ${cost} de chatarra y tienes ${progress.scrap}.`);
    const free = Cargo.slots(progress) - progress.equipped.length;
    if (free > 0 && progress.artifacts.length > progress.equipped.length) tips.push(`Te ${free === 1 ? 'queda un espacio' : `quedan ${free} espacios`} para artefactos.`);
    if (stats.health > game.player.health * 2) tips.push('Repara el casco antes de salir.');
    return tips;
  }
}
const capital = (text) => text[0].toUpperCase() + text.slice(1);
// "Vence a la Tejedora de Esporas", "Vence al Capataz Oxidado"
function withArticle(name) {
  const [first] = name.split(' ');
  const female = ['Tejedora', 'Madre', 'Farera', 'Doctora', 'Portadora', 'Carcelera', 'Nodriza', 'Reina'];
  return `${female.includes(first) ? 'la' : 'el'} ${name}`;
}
const isTouch = () => matchMedia('(pointer: coarse)').matches;
