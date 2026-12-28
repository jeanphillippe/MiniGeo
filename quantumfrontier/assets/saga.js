/*
 * Quantum Frontier: la historia jugable
 * Lleva los capítulos de SAGA (story.js) paso por paso: el tutorial, los rescates, las escoltas y las naves negras.
 * Todo lo que crea es propio de cada jugador: en cooperativo, los demás no ven su nave VIP ni a los que la persiguen.
 * Índice: plantillas de naves · Radio (diálogos) · Actor (nave con conducta propia: VIP, Rhea, nave negra) · Saga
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
const BLACK_SHIP = {
  ...SHIP_TEMPLATES.interceptor,
  panelSize: 2.7,
  panelDist: 2.7,
  primaryColor: 0x15161c,
  secondaryColor: 0x08080c,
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
const SPEAKER_COLORS = { Rhea: '#5ff2ff', Bruno: '#ffd35c', IA: '#ff5a68', Estación: '#7dffc0' };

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
    this.say(lines, then);
  }
  clear() {
    this.queue = [];
    this.left = 0;
    this.box.classList.add('hidden');
  }
  update() {
    if (this.gap > 0) {
      this.gap--;
      return;
    }
    if (this.left > 0) {
      if (--this.left === 0) {
        this.box.classList.add('hidden');
        this.gap = 24;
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
    this.left = Math.round(100 + text.length * 3);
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
      ...world.planets.map((planet) => ({ spot: planet, reach: planet.config.radius + 26 }))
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
  // Apunta hacia un lugar aunque vuele hacia otro
  aim(spot) {
    const { world } = this.game;
    this.look = Math.atan2(world.wrap(spot.x - this.x), world.wrap(spot.z - this.z));
  }
  update() {
    const { world, fx, tick } = this.game;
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
    this.mesh.position.set(x, this.off ? 3 : 5, z);
    this.mesh.rotation.y = this.r;
    ShipFactory.setThrust(this.mesh, this.off ? 0 : this.power);
    ShipFactory.refresh(this.mesh);
  }
  placeLabel() {
    const { label, game } = this;
    if (!label) return;
    const point = this.mesh.position.clone().project(game.camera);
    const isVisible = Math.abs(point.x) < 1.05 && Math.abs(point.y) < 1.05 && game.landingState === 'none';
    label.hidden = !isVisible;
    if (!isVisible) return;
    const x = (point.x * 0.5 + 0.5) * window.innerWidth;
    const y = (point.y * -0.5 + 0.5) * window.innerHeight;
    label.style.transform = `translate(${x.toFixed(1)}px, ${(y - 42).toFixed(1)}px) translateX(-50%)`;
    if (Number.isFinite(this.maxHp)) label.style.setProperty('--life', Math.max(0, this.hp / this.maxHp));
  }
  // Disparo que se ve pero no hace cuentas
  shoot(spot, tint, type = 'energy') {
    const angle = Math.atan2(this.game.world.wrap(spot.x - this.x), this.game.world.wrap(spot.z - this.z));
    this.game.spawnShots({ type, damage: 0, size: 0.35, life: 34, tint }, this.mesh.position, angle, true);
    this.game.audioManager.playFoe(type, this.mesh.position);
  }
  remove() {
    if (this.gone) return;
    this.gone = true;
    this.label?.remove();
    this.game.removeMesh(this.mesh);
  }
}

// ---------- La historia ----------
class Saga {
  constructor(game) {
    this.game = game;
    this.radio = new Radio(game);
    this.actors = [];
    this.foes = [];
    this.goal = null;
    this.step = null;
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
  // En medio de una escolta o un rescate no conviene entrar a una sala: los planetas cambiarían de lugar
  get isBusy() {
    return ['escort', 'defend', 'chargers', 'rescue', 'carry'].includes(this.step?.do);
  }
  isDone(system) {
    return SAGA.every((chapter, i) => chapter.system !== system || i < this.game.progress.saga.chapter);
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
    if (chapter.system !== game.world.id) {
      const { name } = QFWorld.SYSTEMS[chapter.system];
      this.step = { do: 'travel' };
      this.setGoal(`Viaja a ${name} desde la estación`);
      this.guide('station');
      return;
    }
    // Se guarda el paso al que hay que volver si se cierra el juego o algo sale mal
    game.progress.saga.step = this.step.from ?? this.index;
    game.progress.save();
    this[`start_${this.step.do}`](this.step);
  }
  next() {
    const { game } = this;
    const { saga } = game.progress;
    this.sweep();
    this.index++;
    if (this.index < this.chapter.steps.length) {
      this.start();
      return;
    }
    const { system } = this.chapter;
    if (!this.isPrologue) {
      game.learn(12, game.dangerOf(this.chapter.planet));
      game.gainArtifact(game.giftFor(this.chapter.planet), 'Recompensa');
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
      this.radio.say([], () => game.showNotification(`Se abre ${QFWorld.SYSTEMS[this.chapter.system].name}`, true));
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
    this.hint();
    document.getElementById('sagaSkip').hidden = true;
    if (this.game.minimapManager.waypoint?.saga) this.game.minimapManager.clearWaypoint();
  }
  // all: también las naves que se están yendo
  sweep(all = false) {
    const { world, enemies } = this.game;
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
    // En un planeta los diálogos están en el cartel; en la estación la radio sigue
    const isDocked = game.landingState === 'landed' && game.landingTarget.isStation;
    if (game.landingState !== 'landed' || isDocked) this.radio.update();
    this.radio.box.classList.toggle('docked', isDocked);
    this.isFrozen = game.landingState !== 'none';
    if (this.step && !this.isFrozen) {
      this.time++;
      this[`tick_${this.step.do}`]?.(this.step);
    }
    if (!this.isFrozen) this.foes.forEach((foe) => this.moveFoe(foe));
    this.actors = this.actors.filter((actor) => {
      if (actor.leaving && --actor.leaving.left <= 0) {
        actor.remove();
        return false;
      }
      if (actor.leaving?.to) actor.go(actor.leaving.to, 1.9, 0.03);
      else if (actor.leaving) actor.drift();
      if (!this.isFrozen || actor.leaving) actor.update();
      actor.placeLabel();
      return true;
    });
    this.updateGuide();
    this.showGoal();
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
    this.vip = this.addActor(VIP_SHIP, { ...spot, hp: shotDamage * shots, tag: 'VIP', mark: '#ffd35c', scale: 1.15 });
    return this.vip;
  }
  // Se va sola y desaparece al rato
  leave(actor, to = null, left = 420) {
    actor.leaving = { to, left };
    actor.label?.remove();
    actor.label = null;
  }
  // Un enemigo de la guardia de este planeta. Si se puede, uno que no sea pesado
  sampleGuard(skip) {
    const guards = this.game.world.guards(this.planet());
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
  sendWave(count, around, prey = null, vipShare = 0.5) {
    const { world } = this.game;
    const { station } = world;
    let angle = Math.random() * Math.PI * 2;
    // Nunca del lado de la estación: ahí es zona segura
    if (world.gap(station, around) < 420) angle = Math.atan2(world.wrap(around.z - station.z), world.wrap(around.x - station.x)) + (Math.random() - 0.5) * 1.6;
    for (let i = 0; i < count; i++) {
      const turn = angle + (i - (count - 1) / 2) * 0.22;
      const away = 105 + Math.random() * 20;
      const foe = this.addFoe(this.sampleGuard(), { x: around.x + Math.cos(turn) * away, z: around.z + Math.sin(turn) * away });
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
      Object.assign(data, spot, { r: data.r + 0.006 });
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
    world.stepAttack(data, { x: prey.x, z: prey.z }, distance);
    // Si quedó muy atrás, alcanza a su presa: la persecución no se pierde por un salto o un crucero
    if (distance > 130) {
      const pull = Math.min(0.9, (distance - 130) * 0.02);
      data.x = world.wrap(data.x + (world.wrap(prey.x - data.x) / distance) * pull);
      data.z = world.wrap(data.z + (world.wrap(prey.z - data.z) / distance) * pull);
    }
  }
  // Un disparo enemigo que da en una nave de la historia. Devuelve si la tocó
  strike({ mesh, damage }) {
    const actor = this.actors.find((item) => !item.off && !item.isBlack && !item.leaving && mesh.position.distanceTo(item.mesh.position) < item.radius + 1);
    if (!actor) return false;
    ShipFactory.flash(actor.mesh, 0.6);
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
  // Un disparo propio contra una nave negra que no se puede dañar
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
    this.game.loseMission(reason);
  }
  // Después de perder: al lado de donde se perdió, no desde la estación
  retry() {
    const { game } = this;
    const { do: kind } = this.step ?? {};
    const isNearby = ['carry', 'escort', 'defend', 'chargers', 'rescue'].includes(kind) && this.chapter.system === game.world.id;
    const isBlackShip = kind === 'tutorial' && this.phase >= 5;
    this.radio.clear();
    game.resetPlayer();
    if (isNearby) {
      const { station } = game.world;
      const planet = this.planet();
      const angle = Math.atan2(game.world.wrap(station.z - planet.z), game.world.wrap(station.x - planet.x));
      const away = planet.config.radius + 90;
      game.playerShip.position.set(planet.x + Math.cos(angle) * away, 5, planet.z + Math.sin(angle) * away);
      game.playerShip.rotation.y = Math.atan2(-Math.cos(angle), -Math.sin(angle)); // mirando al planeta
      game.followPlayer();
    }
    this.fromBlackShip = isBlackShip;
    this.begin();
  }

  // ---------- Vencer al jefe ----------
  start_boss({ start }) {
    const { planet } = this.chapter;
    if (this.game.progress.conquered.includes(planet)) {
      this.next();
      return;
    }
    if (start) this.radio.say(start);
    this.setGoal(`Vence a ${withArticle(this.planet().config.boss.name)}, en ${planet}`.replace(' a el ', ' al '));
    this.guide(planet);
  }
  tick_boss() {
    const { game } = this;
    const { planet } = this.chapter;
    if (game.progress.conquered.includes(planet)) {
      this.next();
      return;
    }
    if (game.tick % 20) return;
    const body = this.planet();
    const guards = game.world.guards(body).filter(({ hp }) => hp > 0).length;
    this.goal.count = body.boss.hp > 0 || !guards ? '' : `Su guardia: ${guards}`;
  }

  // ---------- Aterrizar ----------
  start_land() {
    if (this.isPrologue) this.quietAsteria();
    this.setGoal(`Aterriza en ${this.chapter.planet}`);
    this.guide(this.chapter.planet);
    this.phase = 0; // 1: ya leyó lo que tenía que leer
  }
  // Al posarse. Devuelve qué mostrar en Historia, o nulo si no pasa nada de la historia aquí
  landed(name) {
    if (this.step?.do !== 'land' || name !== this.chapter.planet || this.chapter.system !== this.game.world.id) return null;
    const { scene, lines, after, action } = this.step;
    if (!action) this.phase = 1;
    this.actors.forEach((actor) => !actor.leaving && this.leave(actor, null, 1));
    return { title: this.chapter.title, text: [scene, ...lines.map(Saga.quote), ...(after ? [after] : [])], action: this.phase ? null : action };
  }
  // El botón que aparece antes de despegar
  act() {
    const { done } = this.step;
    this.phase = 1;
    this.game.audioManager.playPowerUp();
    return done.map(Saga.quote);
  }
  tookOff() {
    if (this.step?.do !== 'land' || !this.phase) return;
    const wasPrologue = this.isPrologue;
    this.next();
    if (wasPrologue) this.wakeGuards();
  }
  static quote([who, text]) {
    return `${who}: “${text}”`;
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
  tick_carry({ chase = [], midway, arrive }) {
    const { game } = this;
    const left = this.gapToStation();
    // La primera oleada sale antes de la mitad y la segunda bastante después
    const at = [0.68, 0.36][chase.length - this.waves.length];
    if (this.waves.length && left > 130 && (left / this.total < at || (this.time > 420 && this.waves.length === chase.length))) {
      this.sendWave(this.waves.shift(), this.here);
      if (midway && !this.saidMidway) {
        this.saidMidway = true;
        this.radio.say(midway);
      }
    }
    if (this.black) this.flyBlackAway();
    if (left > 34) return;
    this.radio.say(arrive);
    this.aboard = null;
    game.audioManager.chime([1, 3, 5, 8], 0.08);
    game.showNotification('Llegaste a la estación', true);
    this.next();
  }
  // Abisal: una nave negra despega del planeta y se va
  launchBlack(lines) {
    const planet = this.planet();
    const { x, z } = this.here;
    const { world } = this.game;
    const angle = Math.atan2(world.wrap(x - planet.x), world.wrap(z - planet.z));
    const from = planet.config.radius + 10;
    this.black = this.addActor(BLACK_SHIP, { x: planet.x + Math.sin(angle + 0.6) * from, z: planet.z + Math.cos(angle + 0.6) * from, scale: 1.5 });
    this.black.isBlack = true;
    this.black.way = angle + 0.15;
    this.game.audioManager.play('takeoff', { volume: 0.7, rate: 0.7 });
    this.radio.cut(lines);
  }
  flyBlackAway() {
    const { black } = this;
    const speed = this.time < 90 ? 0.55 : 2.4;
    black.go({ x: black.x + Math.sin(black.way) * 200, z: black.z + Math.cos(black.way) * 200 }, speed, 0.04);
    if (this.time < 420) return;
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
  // Un lugar junto al planeta, del lado de la estación
  portOf(planet, away) {
    const { world } = this.game;
    const angle = Math.atan2(world.wrap(world.station.z - planet.z), world.wrap(world.station.x - planet.x));
    const reach = planet.config.radius + away;
    return { x: planet.x + Math.cos(angle) * reach, z: planet.z + (Math.sin(angle) * reach) / QFWorld.TILT };
  }
  start_escort() {
    this.target = null;
  }
  tick_escort({ start, midway, arrive }) {
    const { game } = this;
    if (this.phase === 0) {
      if (!this.isAtPlanet()) return;
      this.phase = 1;
      this.time = 0;
      const vip = this.addVip(this.portOf(this.planet(), 22), 56);
      this.total = Math.max(1, this.gapToStation(vip));
      this.waves = [0.74, 0.4];
      this.setGoal('Escolta la nave VIP hasta la estación');
      this.guide(vip);
      if (start) this.radio.say(start);
      return;
    }
    const { vip } = this;
    const left = this.gapToStation(vip);
    const isFar = vip.gap(this.here) > 240;
    // Va un poco más lento que el jugador. Bajo ataque o sola, más despacio
    const pace = Math.min(0.64, game.stats.speed * 0.7) * (this.alive.length ? 0.6 : 1) * (isFar ? 0.55 : 1);
    if (this.time > 60) vip.go(game.world.station, pace);
    this.goal.count = isFar ? 'Estás lejos de la nave' : `Faltan ${Math.max(0, Math.round(left))}`;
    if (this.waves.length && left > 150 && left / this.total < this.waves[0]) {
      const isFirst = this.waves.length === 2;
      this.waves.shift();
      this.sendWave(isFirst ? 3 : 4, vip, vip);
      if (isFirst) this.radio.say(midway);
    }
    if (left > 26) return;
    this.radio.say(arrive);
    this.leave(vip, null, 500);
    game.audioManager.chime([1, 3, 5, 8], 0.08);
    game.showNotification('La nave VIP llegó a la estación', true);
    this.next();
  }

  // ---------- Defender la nave VIP hasta que despegue ----------
  start_defend() {
    this.target = null;
  }
  tick_defend({ secs, start, midway, arrive }) {
    const { game } = this;
    if (this.phase === 0) {
      if (!this.isAtPlanet()) return;
      this.phase = 1;
      this.time = 0;
      this.saidMidway = false;
      const vip = this.addVip(this.portOf(this.planet(), 14), 75);
      this.setGoal('Defiende la nave VIP hasta que despegue');
      this.guide(vip);
      this.radio.say(start);
      return;
    }
    const { vip } = this;
    // Está posada: acompaña al planeta
    const spot = this.portOf(this.planet(), 14);
    Object.assign(vip, spot, { vx: 0, vz: 0, power: 0.1 + (0.5 * this.time) / (secs * 60) });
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
  // El rescate no se puede hacer sin el EMP: si no lo lleva puesto, ocupa el último lugar
  equipPulse() {
    const { game } = this;
    const { weapons, loadout } = game.progress;
    if (loadout.includes(6)) return;
    if (!weapons.includes(6)) game.unlockWeapon(6);
    if (!loadout.includes(6)) {
      loadout.splice(Math.min(loadout.length, LOADOUT_SIZE - 1), 1, 6);
      if (!loadout.includes(game.player.currentWeapon)) game.switchWeapon(loadout[0]);
    }
    game.renderWeaponBar();
    game.progress.save();
    game.showNotification('Equipaste el Pulso EMP', true);
  }
  tick_rescue({ count, who, start, arrive, aboard }) {
    const { game } = this;
    if (this.phase === 0) {
      if (!this.isAtPlanet() || this.time < 90) return;
      this.phase = 1;
      this.equipPulse();
      const { boss, config } = this.planet();
      const life = (boss.baseHp / (config.boss.titan ? 3 : 1)) * (count === 1 ? 0.6 : 0.24);
      const turn = Math.random() * Math.PI * 2;
      for (let i = 0; i < count; i++) {
        const angle = turn + i * 0.5;
        const spot = { x: this.here.x + Math.cos(angle) * 100, z: this.here.z + Math.sin(angle) * 100 };
        const shotDamage = boss.shotDamage * (count === 1 ? 0.9 : 0.5);
        const foe = this.addFoe(boss, spot, {
          template: BLACK_SHIP,
          scale: count === 1 ? 2 : 1.7,
          hitRadius: 6,
          name: 'Nave negra',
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
          game.showNotification('La nave negra recuperó parte del escudo');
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
    this.setGoal(count === 1 ? 'Acércate a la nave negra' : 'Acércate a las naves negras', count === 1 ? '' : `Quedan ${left.length}`);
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
    this.setGoal(isDown ? 'Usa el Pulso EMP cerca de la nave negra' : count === 1 ? 'Baja el escudo de la nave negra' : 'Baja el escudo de las naves negras', count === 1 ? '' : `Apagadas ${this.off.length} de ${count}`);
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
      game.showNotification(`${text}: ${names.join(' y ')}`, true);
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
    world.updateOrbits();
    game.updatePlanets();
    const { station } = world;
    const way = Math.atan2(world.wrap(asteria.z - station.z), world.wrap(asteria.x - station.x));
    const at = (away, side) => ({
      x: station.x + Math.cos(way) * away - Math.sin(way) * side,
      z: station.z + Math.sin(way) * away + Math.cos(way) * side
    });
    const isLate = this.fromBlackShip;
    this.fromBlackShip = false;
    const skip = isLate ? 260 : 0;
    const start = at(54 + skip, 8);
    playerShip.position.set(start.x, 5, start.z);
    playerShip.rotation.y = Math.PI / 2 - way;
    game.followPlayer();
    this.way = way;
    this.addVip(at(78 + skip, -6), 90);
    this.vip.r = this.vip.look = Math.PI / 2 - way;
    this.rhea = this.addActor(RHEA_SHIP, { ...at(92 + skip, 14), tag: 'Rhea', mark: '#5ff2ff', scale: 1.1 });
    this.rhea.r = Math.PI / 2 - way;
    this.still = 0; // pasos que lleva sin salir hacia Asteria
    document.getElementById('sagaSkip').hidden = false;
    if (isLate) {
      this.enterPhase(5);
      return;
    }
    this.setGoal('Sigue a Rhea y a la nave VIP');
    this.guide(this.vip);
    this.radio.say([['Rhea', 'Aquí Rhea. La nave VIP ya salió. Sígueme.']]);
    this.hint(isTouch() ? 'Mueve la nave con la cruceta' : 'Mueve la nave con WASD o las flechas');
  }
  quietAsteria() {
    const asteria = this.planet('Asteria Prime');
    asteria.respawnIn = 1e9;
    this.game.world.guards(asteria).forEach((guard) => (guard.hp = 0));
    asteria.boss.hp = 0;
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
      this.radio.say([['Rhea', 'Quédate a su lado. Si te alejas, no la puedes cubrir.']]);
      this.hint();
    } else if (phase === 2) {
      this.radio.say([['Bruno', 'Llevo 20 pasajeros. Son familias de mineros.']]);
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
      this.radio.cut([['Rhea', 'Vienen dos. Yo me encargo del de la derecha.']]);
      this.setGoal('Derriba al de la izquierda');
      this.guide(mine.data);
      this.hint(isTouch() ? 'Dispara con el botón de la mira' : 'Dispara con Espacio');
    } else if (phase === 4) {
      this.radio.say([['Rhea', 'Recoge eso. Te va a servir para reparar la nave.']]);
      this.setGoal('Recoge la chatarra');
      this.hint('Pasa por encima para recogerla');
    } else if (phase === 5) {
      const ahead = { x: this.vip.x + Math.cos(this.way) * 118, z: this.vip.z + Math.sin(this.way) * 118 };
      this.black = this.addActor(BLACK_SHIP, { ...ahead, scale: 1.7 });
      this.black.isBlack = true;
      this.menace = true;
      this.radio.say([['Rhea', '¿Y esa nave? No aparece en el radar.']]);
      this.setGoal('Una nave desconocida');
      this.hint();
      game.audioManager.play('roar', { volume: 0.5, rate: 0.6, room: 0.5 });
    } else if (phase === 6) {
      this.radio.cut([['Rhea', 'No gastes munición. No le haces nada.']]);
    } else if (phase === 7) {
      this.radio.say([['Rhea', 'Yo la distraigo. Llévalos a Asteria. Es una orden.']]);
      this.setGoal('Lleva la nave VIP a Asteria Prime');
      this.guide('Asteria Prime');
      this.startGap = game.world.gap(this.planet('Asteria Prime'), this.here);
      this.hint('Vuela sin disparar y la nave acelera sola');
    } else if (phase === 8) {
      this.radio.cut([['Rhea', '¿Qué haces aquí todavía? ¡Vete!']]);
    } else if (phase === 9) {
      this.hint();
      this.setGoal('Aterriza en Asteria Prime');
      this.menace = false;
    }
  }
  tick_tutorial() {
    const { game, vip, rhea, black, phase, way } = this;
    const { world } = game;
    const asteria = this.planet('Asteria Prime');
    asteria.respawnIn = 1e9;
    if (game.tick % 6) world.ticks--; // los planetas casi no se mueven: así el camino a Asteria queda despejado
    const ahead = (from, front, side) => ({
      x: from.x + Math.cos(way) * front - Math.sin(way) * side,
      z: from.z + Math.sin(way) * front + Math.cos(way) * side
    });
    const isNearVip = vip.gap(this.here) < 75;
    // La nave VIP sale despacio, se detiene si aparece la negra y después sigue al jugador
    if (phase < 5) vip.go(ahead(vip, 200, 0), phase === 3 || phase === 4 ? 0.12 : isNearVip ? 0.25 : 0.14);
    else if (phase < 7) vip.drift();
    else {
      const player = game.playerVelocity.length();
      const gap = vip.gap(this.here);
      if (world.gap(asteria, vip) < asteria.config.radius + 24) vip.drift();
      else if (gap > 30) vip.go(this.here, Math.max(0.5, Math.min(2.4, player * 1.05 + (gap - 22) * 0.02)), 0.08);
      else vip.drift();
    }
    if (phase < 3 || phase === 4) rhea.go(ahead(vip, 22, 20), 1.1);
    if (phase === 3 || phase === 4) this.moveRhea();
    if (black) this.moveBlack();

    if (phase === 4) {
      const scrap = game.artifacts.find(({ type }) => type === 'scrap');
      if (scrap && this.target !== scrap.mesh.position) this.guide(scrap.mesh.position);
    }

    if (phase === 0 && this.time > 150 && isNearVip) this.enterPhase(1);
    else if (phase === 1 && this.time > 400) this.enterPhase(2);
    else if (phase === 2 && this.time > 330) this.enterPhase(3);
    else if (phase === 3 && !this.alive.length) this.enterPhase(4);
    else if (phase === 4 && (this.time > 900 || (this.time > 260 && game.progress.scrap > this.scrapBefore))) this.enterPhase(5);
    else if (phase === 5 && ((black.wasHit && this.time > 150) || this.time > 520)) this.enterPhase(6);
    else if (phase === 6 && this.time > 240) this.enterPhase(7);
    else if (phase === 7 || phase === 8) {
      this.still = world.gap(asteria, this.here) > this.startGap - 70 ? this.still + 1 : 0;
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
      if (rhea.gap(this.here) > 230) {
        this.menace = false;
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
  // La negra avanza hacia la nave VIP hasta que Rhea se le cruza. Después giran una alrededor de la otra
  moveBlack() {
    const { black, rhea, vip, game, phase } = this;
    const { tick } = game;
    if (phase < 7) {
      if (black.gap(vip) > 66) black.go(vip, 0.42);
      else black.drift();
      black.aim(vip);
      if (tick % 50 === 0 && black.gap(vip) < 95) {
        black.shoot(vip, 0xff3a4a);
        ShipFactory.flash(vip.mesh, 0.5);
      }
      const { x, z } = vip;
      const middle = { x: x + game.world.wrap(black.x - x) * 0.45 + Math.sin(tick / 50) * 9, z: z + game.world.wrap(black.z - z) * 0.45 + Math.cos(tick / 50) * 9 };
      rhea.go(middle, 0.9);
      rhea.aim(black);
      if (tick % 34 === 0) rhea.shoot(black, 0x7af6ff);
      return;
    }
    // Rhea se la lleva hacia un costado, lejos del camino y del sol
    this.arena ??= [95, -95]
      .map((side) => ({ x: black.x - Math.sin(this.way) * side, z: black.z + Math.cos(this.way) * side }))
      .sort((a, b) => Math.hypot(b.x, b.z) - Math.hypot(a.x, a.z))[0];
    const turn = tick / 55;
    const spot = (phaseShift, reach) => ({ x: this.arena.x + Math.cos(turn + phaseShift) * reach, z: this.arena.z + Math.sin(turn + phaseShift) * reach });
    rhea.go(spot(0, 24), 1);
    black.go(spot(Math.PI, 24), 1);
    rhea.aim(black);
    black.aim(rhea);
    if (tick % 26 === 0) rhea.shoot(black, 0x7af6ff);
    if (tick % 31 === 0) {
      black.shoot(rhea, 0xff3a4a);
      if (tick % 62 === 0) ShipFactory.flash(rhea.mesh, 0.6);
    }
  }
  // En el tutorial no se puede entrar a otro lado, y en medio de una escolta o un rescate no se aterriza
  canLand(planet) {
    if (['escort', 'defend', 'chargers', 'rescue'].includes(this.step?.do) && this.phase > 0) return false;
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
    if (this.vip) this.leave(this.vip, null, 200);
    this.menace = false;
    this.next();
  }
  skipTutorial() {
    const { game } = this;
    if (this.step?.do !== 'tutorial' || !game.gameStarted || game.landingState !== 'none') return;
    this.radio.clear();
    this.hint();
    this.menace = false;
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
    const { boss } = QFWorld.SYSTEMS[chapter.system].planets.find(({ name }) => name === chapter.planet);
    const isFight = !progress.conquered.includes(chapter.planet);
    if (level > progress.level + 2) tips.push(`${chapter.planet} es de nivel ${level} y tú vas por el ${progress.level}. Un planeta opcional o un trabajo te acercan.`);
    if (isFight) {
      const { name, weak } = QFWorld.CLASSES[boss.cls];
      const type = weak === 'energy' ? 'de energía' : QFWorld.DAMAGE_TYPES[weak].name.toLowerCase();
      const has = progress.weapons.find((id) => WEAPONS[id].type === weak && WEAPONS[id].damage);
      tips.push(`${capital(withArticle(boss.name))} tiene una nave ${name.toLowerCase()}: le hace más efecto el daño ${type}.${has ? ` Lleva ${WEAPONS[has].name}.` : ''}`);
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
  const female = ['Tejedora', 'Madre', 'Farera', 'Doctora', 'Sombra', 'Portadora', 'Carcelera', 'Nodriza', 'Reina'];
  return `${female.includes(first) ? 'la' : 'el'} ${name}`;
}
const isTouch = () => matchMedia('(pointer: coarse)').matches;
