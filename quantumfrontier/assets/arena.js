/*
 * Quantum Frontier: partidas aparte de la historia. ArenaMode es lo común: la sala, la conexión y guardar la partida de siempre.
 * Aquí también está el Deathmatch: dos equipos en un mapa chico con paredes que destruyen al tocarlas. Oleada está en waves.js.
 * Se entra desde el mapa estelar de la estación. Primero hay una sala de espera; el servidor (Duel, en worker/worker.js) reparte los
 * equipos, lleva los puntos y pasa los golpes. El mapa (ARENAS) está en world.js.
 * Todos juegan en nivel 100, con su nave y su equipo, sobre una copia de la partida: no se gana ni se pierde nada.
 * Versus es el combate entre jugadores: el del Deathmatch y el del espacio abierto, que se enciende con el modo de prueba (QF TEST MODE).
 * Cada navegador apunta y calcula los golpes que da (hit) y el que los recibe se los descuenta (take). Rival hace que la nave de otro
 * jugador se comporte como un enemigo más (game.rivals), así sirven todas las armas.
 * Quota avisa cuando se terminó el cupo gratis del servidor.
 * Se carga después de missions.js y antes de quantumfrontier.js.
 */
const DUEL = {
  level: 100,
  respawn: 180, // pasos hasta reaparecer
  shield: 120, // pasos de protección al reaparecer. En el servidor: SAFE_MS
  touch: 3.2, // a qué distancia destruye una pared
  // Entre jugadores se achican las diferencias. Un arma de rate de daño por segundo pega scale de lo normal; las más débiles se acercan a
  // esa cifra y las más fuertes también, según even (0 no cambia nada, 1 las iguala). La ventaja de taller y artefactos se eleva a gear, y
  // la de casco y escudo por encima de pool, a tough. Así el equipo de cada uno ayuda, pero no decide solo.
  rate: 2000,
  scale: 0.75,
  even: 0.6,
  gear: 0.35,
  pool: 8000,
  tough: 0.5,
  armor: 0.35, // qué parte de la armadura cuenta
  // Lo máximo que un mismo rival puede sacar, en partes de la vida total: de golpe y por segundo
  burst: 0.35,
  flow: 0.2,
  stun: 70,
  rooms: 8
};
// Ajuste de cada arma entre jugadores. Medido con dos pilotos de nivel 100 a tiro, para que ninguna sobre ni quede inútil: las que hay que
// saber apuntar o usar de cerca rinden más que las que buscan solas
const DUEL_TUNE = {
  1: 0.9, 2: 1.6, 3: 0.95, 4: 0.9, 5: 0.68, 7: 0.85, 8: 0.75, 9: 0.86, 10: 0.75, 11: 0.77,
  12: 1.55, 13: 1.1, 14: 0.8, 15: 0.74, 16: 1.2, 17: 0.87, 18: 0.8, 20: 0.9, 21: 0.64, 22: 0.85,
  26: 0.7, 27: 0.72, 28: 0.93, 30: 0.8, 31: 0.69, 32: 0.77, 33: 1.7, 34: 0.55, 35: 0.44, 36: 0.8,
  37: 0.77
};
const tuneOf = (() => {
  const byName = new Map(Object.entries(WEAPONS).map(([id, { name }]) => [name, DUEL_TUNE[id] ?? 1]));
  return ({ name }) => byName.get(name) ?? 1;
})();
const TEAMS = [
  { name: 'Azul', color: '#5cb8ff', hex: 0x3aa0ff },
  { name: 'Rojo', color: '#ff7a66', hex: 0xff4a36 }
];

// ---------- Cupo del servidor ----------
// El plan gratis de Cloudflare se renueva todos los días a las 00:00 UTC
const Quota = {
  get hour() {
    const next = new Date();
    next.setUTCHours(24, 0, 0, 0);
    return next.toLocaleTimeString('es', { hour: '2-digit', minute: '2-digit', hour12: false });
  },
  // Por qué no se pudo conectar: 'quota' (seguro), 'maybe' (el servidor no contesta, casi siempre es eso), 'offline' o 'other'
  async why(url) {
    const page = url.replace(/^ws/, 'http');
    if (!navigator.onLine) return 'offline';
    try {
      const answer = await fetch(page, { cache: 'no-store' });
      if (answer.status === 429) return 'quota';
      return (await answer.json()).quota ? 'quota' : 'other';
    } catch {
      // Con el cupo agotado Cloudflare contesta una página suya, que el navegador no deja leer pero sí saber que llegó
      try {
        await fetch(page, { mode: 'no-cors', cache: 'no-store' });
        return 'maybe';
      } catch {
        return 'offline';
      }
    }
  },
  text(why) {
    if (why === 'quota') return `Se terminó el cupo gratis de hoy del servidor. Se renueva a las ${this.hour}.`;
    if (why === 'maybe') return `El servidor no responde. Lo más probable es que se haya terminado el cupo gratis de hoy: se renueva a las ${this.hour}.`;
    if (why === 'offline') return 'No se puede llegar al servidor. Revisa tu conexión a internet.';
    return 'No se pudo conectar con el servidor. Prueba de nuevo en un rato.';
  }
};

// La nave de otro jugador al que se puede atacar, con la forma de un enemigo
class Rival {
  constructor(id, player) {
    this.id = id;
    this.player = player;
    this.isRival = true;
    this.mesh = player.ship;
    this.hitRadius = 4;
    this.windup = this.dash = 0;
    this.numbers = null;
    const { x, z } = this.mesh.position;
    this.data = { id, x, z, r: 0, level: DUEL.level, hp: 1000, maxHp: 1000, cls: 'light', type: 'f', state: 1, fx: 0, planet: { config: { name: '', radius: 0 } } };
  }
  get name() {
    return this.player.name;
  }
  get health() {
    return this.player.health;
  }
  get attacking() {
    return true;
  }
  // Camuflado: no se lo puede apuntar, pero un disparo que lo cruza le pega igual
  get isHidden() {
    return Boolean(this.player.isCloaked);
  }
  // vx y vz: para apuntar adonde va a estar
  update() {
    const { position, rotation } = this.mesh;
    const { data } = this;
    const [dx, dz] = [position.x - data.x, position.z - data.z];
    const isJump = Math.hypot(dx, dz) > 8;
    data.vx = isJump ? 0 : (data.vx ?? 0) * 0.85 + dx * 0.15;
    data.vz = isJump ? 0 : (data.vz ?? 0) * 0.85 + dz * 0.15;
    Object.assign(data, { x: position.x, z: position.z, r: rotation.y, hp: Math.max(0, this.health) });
  }
}

// ---------- Combate entre jugadores ----------
const SKIRMISH = { credit: 480, pull: 0.06, pullMax: 0.9, foe: 0xff4a36 }; // credit: pasos que dura el mérito del último que pegó
class Versus {
  constructor(game) {
    this.game = game;
    this.ghosts = []; // minas y drones de los demás, solo para verlos
    this.reset();
  }
  // Sin heridas ni efectos: al reaparecer
  reset() {
    this.wounds = []; // daño continuo que falta recibir
    this.budgets = new Map(); // cuánto puede sacar todavía cada rival
    this.stunUntil = this.stunRest = 0;
    this.pulled = null;
    this.lastBy = null;
  }
  // Al cambiar de mapa
  clear() {
    this.reset();
    this.ghosts.forEach(({ mesh }) => this.game.removeMesh(mesh));
    this.ghosts = [];
    this.game.rivals = [];
  }
  // En el espacio abierto: con el modo de prueba y conectado a la sala
  get isFree() {
    const { test, duel, net } = this.game;
    return test.isOn && !duel.isOn && net.connected;
  }
  get isOn() {
    return this.isFree || this.game.duel.isVersus;
  }
  // Lo que se avisa a los demás: si a esta nave se la puede atacar ahora
  get isOpen() {
    const { test, duel, landingState, isGameOver } = this.game;
    return test.isOn && !duel.isOn && landingState === 'none' && !isGameOver;
  }
  get canBeHurt() {
    const { game } = this;
    if (game.duel.isOn) return game.duel.isVersus && !game.duel.isShielded;
    return this.isFree && this.isOpen && !this.isSafe(game.playerShip.position);
  }
  get isStunned() {
    return this.game.tick < this.stunUntil;
  }
  isSafe({ x, z }) {
    return this.game.world.isSafe(x, z);
  }
  nameOf(id) {
    return this.game.net.players.get(id)?.name || 'Un piloto';
  }

  // ---------- Cada paso ----------
  update() {
    const { game } = this;
    if (!game.duel.isOn) this.sync();
    game.rivals.forEach((rival) => rival.update());
    this.updateGhosts();
    if (!this.canBeHurt) {
      this.wounds = [];
      this.pulled = null;
      return;
    }
    this.bleed();
    this.drag();
  }
  // Quiénes son rivales en el espacio abierto: los que están en la prueba, menos los del grupo
  sync() {
    const { game } = this;
    const { isFree } = this;
    game.net.players.forEach((player, id) => {
      const isFoe = isFree && player.versus && !game.chat.isInGroup(player.user);
      // Derribado no se ve hasta que reaparece. Quien aterrizó no está abierto al combate, y se ve igual
      player.ship.visible = !isFree || (player.health > 0 && !(player.versus && player.isCloaked));
      if (isFoe === Boolean(player.isFoe)) return;
      player.isFoe = isFoe;
      game.net.paintHalo(player.ship, id, isFoe ? SKIRMISH.foe : null);
      if (isFoe) game.rivals.push(new Rival(id, player));
    });
    game.rivals = game.rivals.filter(({ id, player }) => player.isFoe && game.net.players.get(id) === player);
    if (!isFree || game.landingState !== 'none') return;
    const isSafe = this.isSafe(game.playerShip.position);
    if (this.wasSafe && !isSafe && game.rivals.length && game.tick > (this.nextWarning ?? 0)) {
      this.nextWarning = game.tick + 3600;
      game.showNotification('Saliste de la zona segura: los demás pilotos pueden dañarte', true);
    }
    this.wasSafe = isSafe;
  }

  // ---------- Golpes ----------
  // Le pegué a un rival. El daño es el del arma en su nivel; lo que suman taller y artefactos cuenta, pero achicado
  hit(rival, amount, weapon, silent = false) {
    const { game } = this;
    if (rival.health <= 0 || (game.duel.isOn && game.duel.isFrozen)) return;
    if (!game.duel.isOn && (this.isSafe(game.playerShip.position) || this.isSafe(rival.data))) {
      if (game.tick < (this.nextNotice ?? 0)) return;
      this.nextNotice = game.tick + 300;
      game.showNotification('En la zona segura no se hacen daño: hay que salir para pelear');
      return;
    }
    const { type = 'kinetic', dot = 0, count = 1, cooldown } = weapon;
    const { power, first, close } = game.stats;
    // Bonus de nave: contra quien casi no fue tocado, y de cerca
    if (rival.health > 750) amount *= 1 + first;
    if (game.playerShip.position.distanceTo(rival.mesh.position) < 26 + rival.hitRadius) amount *= 1 + close;
    let base = amount;
    let edge = 0.5; // drones y arcos
    if (weapon.damage) {
      base = weapon.damage * power;
      const rate = ((base + dot * power) * count * 60) / Math.max(1, cooldown || 1);
      edge = Math.max(0.2, Math.min(1.5, DUEL.scale * (DUEL.rate / rate) ** DUEL.even)) * Math.max(0.2, amount / base) ** DUEL.gear;
      // La cadencia de más también cuenta achicada
      edge *= Math.min(1, Math.max(1, Math.round(game.cooldownOf(weapon))) / Math.max(1, cooldown || 1)) ** (1 - DUEL.gear);
    }
    edge *= tuneOf(weapon);
    const damage = base * edge;
    game.lastCombat = game.tick;
    game.net.hit(rival.id, damage, type, dot * power * edge);
    rival.numbers ??= { amount: 0, type, factor: 1 };
    rival.numbers.amount += damage;
    game.afterHit(rival, damage, 1, weapon);
    ShipFactory.flash(rival.mesh, 0.5);
    if (!silent) game.audioManager.playEnemyHit(rival.mesh.position);
  }
  // Me pegaron
  take({ from, d, o, y }) {
    const { game } = this;
    if (!this.canBeHurt || this.isMate(from)) return;
    const type = QFWorld.TYPE_LIST[y] ?? 'kinetic';
    const ease = Math.max(1, (game.stats.health + game.stats.shield) / DUEL.pool) ** (1 - DUEL.tough);
    this.wound(from, d * ease, type);
    if (o > 0) this.wounds.push({ from, type, left: 9, each: (o * ease) / 9 });
  }
  // El servidor no conoce los grupos: también se revisa de este lado
  isMate(id) {
    const { duel, chat, net } = this.game;
    return !duel.isOn && chat.isInGroup(net.players.get(id)?.user);
  }
  wound(from, amount, type) {
    const { game } = this;
    const total = game.stats.health + game.stats.shield;
    const budget = this.budgets.get(from) ?? { left: DUEL.burst, tick: game.tick };
    budget.left = Math.min(DUEL.burst, budget.left + ((game.tick - budget.tick) / 60) * DUEL.flow);
    budget.tick = game.tick;
    const real = Math.min(amount, budget.left * total);
    budget.left -= real / total;
    this.budgets.set(from, budget);
    if (real < 1) return;
    this.lastBy = { id: from, tick: game.tick };
    game.damagePlayer(real, this.nameOf(from), type, game.stats.armor * DUEL.armor);
  }
  // El daño continuo, tres veces por segundo. Lo de un mismo rival y tipo va en un solo golpe
  bleed() {
    if (this.game.tick % 20 || !this.wounds.length) return;
    const sums = new Map();
    this.wounds = this.wounds.filter((item) => {
      const key = `${item.from}/${item.type}`;
      const sum = sums.get(key) ?? { ...item, each: 0 };
      sum.each += item.each;
      sums.set(key, sum);
      return --item.left > 0;
    });
    sums.forEach(({ from, type, each }) => this.canBeHurt && this.wound(from, each, type));
  }
  stun(from) {
    const { game } = this;
    if (!this.canBeHurt || this.isMate(from) || game.tick < this.stunRest) return;
    this.stunUntil = game.tick + DUEL.stun;
    this.stunRest = game.tick + DUEL.stun + 300;
    game.stopBeams();
    game.flashArea(game.playerShip.position, 12, 0x4a7aff);
    game.showNotification('Pulso EMP: te quedaste sin armas', true);
  }
  // El rayo tractor de otro: tira hacia su nave
  pull({ from, x, z, a }) {
    if (!this.canBeHurt || this.isMate(from)) return;
    this.pulled = { x, z, left: 7, each: Math.min(SKIRMISH.pullMax, a * SKIRMISH.pull) };
  }
  drag() {
    const { pulled, game } = this;
    if (!pulled) return;
    const { position } = game.playerShip;
    const [dx, dz] = [game.world.wrap(pulled.x - position.x), game.world.wrap(pulled.z - position.z)];
    const away = Math.hypot(dx, dz);
    if (away > 12) {
      position.x += (dx / away) * pulled.each;
      position.z += (dz / away) * pulled.each;
    }
    if (--pulled.left <= 0) this.pulled = null;
  }

  // ---------- Derribos en el espacio abierto ----------
  // La llama gameOver: avisa quién fue
  fell() {
    const { net, tick } = this.game;
    if (!this.isFree || !this.lastBy || tick - this.lastBy.tick > SKIRMISH.credit) return;
    net.ws.send(JSON.stringify({ t: 'fell', by: this.lastBy.id }));
  }
  tell({ id, by }) {
    const { game } = this;
    const player = game.net.players.get(id);
    if (!player || !this.isFree) return;
    this.burst(player.ship.position);
    player.health = 0;
    if (by === game.net.id) {
      game.showNotification(`Derribaste a ${this.nameOf(id)}`, true);
      game.audioManager.playPowerUp();
    } else game.showNotification(`${this.nameOf(by)} derribó a ${this.nameOf(id)}`);
  }
  burst(position) {
    const { game } = this;
    game.createExplosion(position, 16, 0xffa92e);
    game.audioManager.playExplosion(1.6, position);
  }

  // ---------- Lo que disparan los demás ----------
  // A qué le puede pegar el disparo de otro jugador: solo para dibujarlo bien. El daño lo calcula él
  preysOf(owner) {
    const { game } = this;
    const { duel } = game;
    const me = { mesh: game.playerShip, health: game.player.health };
    const players = [...game.net.players.values()].filter((player) => player !== owner);
    const asPrey = ({ ship, health }) => ({ mesh: ship, health });
    let list;
    if (duel.isVersus) {
      list = players.filter(({ team }) => team !== owner?.team).map(asPrey);
      if (owner?.team !== duel.team && !duel.isDown) list.push(me);
    } else {
      list = [...game.enemies];
      if (this.isFree) {
        const isOwnerMate = game.chat.isInGroup(owner?.user);
        // De los demás no se sabe quién es grupo de quién, salvo del propio
        list.push(...players.filter(({ versus, user }) => versus && !(isOwnerMate && game.chat.isInGroup(user))).map(asPrey));
        if (owner?.versus && !isOwnerMate && this.isOpen) list.push(me);
      }
    }
    return list.filter(({ health }) => health > 0);
  }
  preyOf({ owner, mesh }, range = 80) {
    const far = (item) => item.mesh.position.distanceTo(mesh.position);
    return this.preysOf(owner).filter((item) => far(item) < range).sort((a, b) => far(a) - far(b))[0] ?? null;
  }
  // Un disparo ajeno se apaga al llegar a la nave de alguien. Contra los enemigos ya lo resuelve updateBullets
  // Los explosivos grandes que salen derecho no necesitan dar justo: estallan al pasar cerca de una nave, cuando empiezan a alejarse
  stops(bullet) {
    if (!this.isOn) return false;
    const { mesh, visualOnly, owner, weapon } = bullet;
    const preys = visualOnly ? this.preysOf(owner) : this.game.rivals.filter(({ health }) => health > 0);
    if (!preys.length) return false;
    const gap = Math.min(...preys.map((prey) => prey.mesh.position.distanceTo(mesh.position)));
    if (visualOnly && gap < 3.5) return true;
    if (!(weapon.aoe >= 12) || weapon.homing || weapon.sticky || weapon.kind === 'cloud') return false;
    const last = bullet.gap ?? gap;
    bullet.gap = gap;
    return gap > last && gap < weapon.aoe * 0.6;
  }
  ghost(weapon, { x, z }, owner) {
    const { game } = this;
    const isMine = weapon.kind === 'mine';
    const mesh = isMine ? createLoot('mine') : ShipFactory.create('scout');
    if (!isMine) {
      mesh.scale.setScalar(0.6);
      const drones = this.ghosts.filter((item) => !item.isMine && item.owner === owner);
      if (drones.length >= weapon.most) drones[0].life = 1;
    }
    mesh.position.set(x, 5, z);
    game.scene.add(mesh);
    this.ghosts.push({ mesh, owner, isMine, weapon, life: isMine ? 600 : weapon.life, turn: Math.random() * 6 });
  }
  // Rayos, relámpagos, minas y drones
  showShot(weapon, { x, z }, angle, owner) {
    const { game } = this;
    const from = new THREE.Vector3(x, 5, z);
    const way = new THREE.Vector3(Math.sin(angle), 0, Math.cos(angle));
    const isBeam = weapon.kind === 'beam';
    if (isBeam || weapon.kind === 'rail') {
      const end = from.clone().addScaledVector(way, game.duel.reach(from, way, isBeam ? CONFIG.weapons.laser.maxDist : weapon.range));
      game.flashBeam(from, end, isBeam ? 0.35 : 0.6 + (weapon.width || 0) * 0.5, weaponColor(weapon), isBeam ? 9 : 22);
    } else if (weapon.kind === 'chain') {
      const prey = this.preyOf({ owner, mesh: { position: from } });
      if (prey) game.flashBolt(from, prey.mesh.position, 0.32, weaponColor(weapon), 14);
    } else if (weapon.kind === 'tractor') {
      const cone = createSprite(coneTexture(), [30, 40], { color: 0xff69d0, additive: true, order: 30 });
      cone.position.copy(from).addScaledVector(way, 20);
      cone.rotation.y = angle;
      cone.material.opacity = 0.6;
      game.scene.add(cone);
      game.flashes.push({ mesh: cone, life: 12, total: 12 });
    } else if (weapon.kind === 'mine' || weapon.kind === 'drone') this.ghost(weapon, from, owner);
    else if (weapon.kind === 'blink') game.flashArea(from, 7, 0xb9a7ff);
    else if (weapon.kind === 'repair') game.flashArea(from, 14, 0x5dffa8);
  }
  // Hacen lo mismo que en la pantalla de su dueño: las minas buscan a quien se acerca y los drones pelean
  updateGhosts() {
    if (!this.ghosts.length) return;
    const { game } = this;
    const players = new Set(game.net.players.values());
    this.ghosts = this.ghosts.filter((item) => {
      const { mesh, owner, isMine, weapon } = item;
      const { position } = mesh;
      const prey = this.preyOf(item, isMine ? weapon.magnet : 50);
      const gap = prey ? position.distanceTo(prey.mesh.position) : Infinity;
      const hasBlown = isMine && gap < 8;
      if (hasBlown) {
        game.flashArea(position, weapon.aoe, weaponColor(weapon));
        game.audioManager.playExplosion(1, position);
      }
      if (--item.life <= 0 || hasBlown || owner.health <= 0 || !players.has(owner)) {
        game.removeMesh(mesh);
        return false;
      }
      if (prey) {
        const way = new THREE.Vector3().subVectors(prey.mesh.position, position).setY(0).normalize();
        if (isMine) position.addScaledVector(way, Math.min(gap, 0.75));
        else {
          position.addScaledVector(way, gap > 26 ? 0.4 : gap < 14 ? -0.6 : 0);
          mesh.rotation.y = Math.atan2(way.x, way.z);
          if (gap < 35 && item.life % 40 === 0) game.spawnShots({ type: 'kinetic', damage: 0, speed: CONFIG.bullet.speed * 1.8, tint: 0x3dff9a }, position, mesh.rotation.y, true, owner);
        }
      } else if (!isMine) {
        const angle = item.turn + game.tick / 40;
        const { x, z } = owner.ship.position;
        position.lerp(new THREE.Vector3(x + Math.cos(angle) * 14, 5, z + Math.sin(angle) * 14), 0.08);
        mesh.rotation.y = -angle;
      }
      return true;
    });
  }
}

// ---------- Lo común a los modos ----------
class ArenaMode {
  static current = null; // de cuál es la pantalla que se ve
  static wire() {
    const screen = document.getElementById('duelScreen');
    const on = (id, action) => document.getElementById(id).addEventListener('click', () => action(ArenaMode.current));
    on('duelLeave', (mode) => mode.leave());
    on('duelExit', (mode) => mode.leave());
    on('duelAgain', (mode) => mode.again());
    on('duelStart', (mode) => mode.startNow());
    // Con esta pantalla abierta, Escape no cierra el mapa de atrás
    document.addEventListener('keydown', (e) => !screen.classList.contains('hidden') && e.stopImmediatePropagation(), true);
    setInterval(() => ArenaMode.current?.paintLobby(), 250);
  }
  constructor(game, button) {
    this.game = game;
    this.ws = null;
    this.isOn = false; // en plena partida
    this.screen = document.getElementById('duelScreen');
    document.getElementById(button).addEventListener('click', () => this.open());
  }
  // Lo que el juego pregunta en cada paso. Cada modo cambia lo suyo
  get isVersus() {
    return false;
  }
  get isFrozen() {
    return this.isOn && (this.isDown || Boolean(this.result));
  }
  get isShielded() {
    return this.isOn && (this.isDown || Boolean(this.result) || this.game.tick < this.safeUntil);
  }
  drawWallsOn() {}
  blocks() {
    return false;
  }
  hides() {
    return false;
  }
  reach(start, direction, range) {
    return range;
  }
  handleEvent() {
    return false;
  }
  startNow() {}
  showPlayers() {
    this.game.net.players.forEach((player) => (player.ship.visible = player.health > 0 && !player.isCloaked));
  }

  set(id, text) {
    const box = document.getElementById(id);
    if (box.textContent !== text) box.textContent = text;
  }

  // ---------- Sala de espera ----------
  open() {
    const { game } = this;
    if (this.ws || (this.isOn && !this.result)) return;
    ArenaMode.current = this;
    this.lobby = null;
    this.room = 1;
    this.show(this.title, this.note);
    if (game.admin.isOn) {
      this.set('duelStatus', 'Sal del modo admin para jugar.');
      return;
    }
    if (this.canSolo) this.offer('Jugar solo');
    if (!game.net.url) this.set('duelStatus', 'El multijugador no está configurado.');
    else this.connect();
  }
  show(title, note) {
    this.set('duelTitle', title);
    this.set('duelNote', note);
    this.set('duelStatus', '');
    document.getElementById('duelList').replaceChildren();
    ['duelAgain', 'duelStart'].forEach((id) => (document.getElementById(id).hidden = true));
    this.set('duelLeave', 'Salir');
    this.screen.classList.remove('hidden');
  }
  // Botón para empezar sin esperar
  offer(text) {
    document.getElementById('duelStart').hidden = false;
    this.set('duelStart', text);
  }
  connect() {
    const { game } = this;
    this.set('duelStatus', 'Buscando una sala…');
    const ws = new WebSocket(`${game.net.url}?mode=${this.mode}&room=${this.mode}-${this.room}`);
    this.ws = ws;
    ws.onopen = () => {
      const { id, name } = game.chat;
      ws.send(JSON.stringify({ t: 'join', ship: SHIPS[game.selectedShipType].base || game.selectedShipType, u: id ?? '', n: name ?? '' }));
    };
    ws.onmessage = ({ data }) => this.ws === ws && this.handle(JSON.parse(data));
    ws.onclose = ({ code }) => this.ws === ws && this.lost(code);
    this.pulse ??= setInterval(() => (!this.isOn || !document.hidden) && this.send({ t: 'k' }), 25000);
  }
  send(msg) {
    if (this.ws?.readyState === 1) this.ws.send(JSON.stringify(msg));
  }
  drop() {
    const { ws } = this;
    this.ws = null;
    this.lobby = null;
    clearInterval(this.pulse);
    this.pulse = null;
    if (ws) ws.onclose = null;
    ws?.close();
  }
  async lost(code) {
    const { game } = this;
    this.ws = null;
    // Sala llena o con la partida empezada: la siguiente
    if (code === 4001 && this.room < DUEL.rooms) {
      this.room++;
      this.connect();
      return;
    }
    this.drop();
    if (this.result && !this.isRetry) return; // terminó bien: el resultado ya está en pantalla
    const wasOn = this.isOn && !this.result;
    if (wasOn) this.restore();
    this.show(wasOn ? 'Se cortó la partida' : this.title, wasOn ? 'Tu partida de siempre no cambió.' : '');
    if (this.canSolo) this.offer('Jugar solo');
    this.set('duelStatus', 'Revisando la conexión…');
    const known = { 4000: 'Estuviste un rato sin moverte y el servidor te sacó de la sala.', 4001: 'Todas las salas están ocupadas. Prueba de nuevo en unos minutos.' }[code];
    const why = known ? null : code === 4003 ? 'quota' : await Quota.why(game.net.url);
    if (this.ws || (this.isOn && !this.result)) return; // ya volvió a probar o empezó solo
    this.set('duelStatus', known ?? Quota.text(why));
    if (why === 'quota') game.net.isOut = true;
    document.getElementById('duelAgain').hidden = false;
    this.set('duelAgain', 'Probar de nuevo');
  }
  // Después de una partida la sala nueva se espera ahí mismo, sin pasar por la estación
  again() {
    this.isRetry = true;
    this.drop();
    this.open();
  }
  leave() {
    const wasOn = this.isOn;
    this.drop();
    this.result = null;
    this.isRetry = false;
    this.screen.classList.add('hidden');
    if (wasOn) this.restore();
  }
  paintLobby() {
    const { lobby } = this;
    if (!lobby) return;
    const { list, size, until } = lobby;
    const left = Math.max(0, Math.ceil((until - performance.now()) / 1000));
    const isAlone = list.length < 2;
    this.set('duelStatus', isAlone ? this.alone : `Empieza en ${left} s, o apenas se llene.`);
    if (this.canSolo) this.offer(isAlone ? 'Jugar solo' : 'Empezar ya');
    const key = JSON.stringify(list);
    if (key === this.painted) return;
    this.painted = key;
    const rows = Array.from({ length: size }, (_, i) => node('li', list[i] ? '' : 'free', list[i] ? `${list[i].n}${list[i].id === lobby.id ? ' (tú)' : ''}` : 'Lugar libre'));
    document.getElementById('duelList').replaceChildren(...rows);
  }

  // ---------- Entrar y salir ----------
  // La partida de siempre queda guardada aparte y no se escribe más hasta salir
  enter(map, players) {
    const { game } = this;
    this.lobby = null;
    this.result = null;
    this.isRetry = false;
    this.screen.classList.add('hidden');
    game.closeScreens();
    document.getElementById('dialogueSystem').classList.add('hidden');
    if (!this.isOn) {
      game.progress.save();
      this.saved = JSON.stringify(game.progress);
    } else game.progress = Progress.load(this.saved); // otra partida seguida: sin lo que sumó la anterior
    Progress.isTest = true;
    game.net.disconnect();
    game.chat.stop();
    const { progress } = game;
    progress.level = DUEL.level;
    progress.xp = 0;
    progress.equipped = progress.equipped.filter((id) => game.cargo.find(id) && game.cargo.canEquip(game.cargo.find(id))).slice(0, Cargo.slots(progress));
    this.isOn = true;
    this.isDown = false;
    this.names = new Map(players.map((player) => [player.id, player]));
    game.warp = null;
    game.loadSystem(map);
    game.saga.radio.clear();
    game.gameStarted = true;
    document.getElementById('duelHud').hidden = false;
    document.body.classList.add('in-duel');
  }
  // Las naves de los demás las mueve el multijugador de siempre
  adopt(id, clock = 0) {
    const { net } = this.game;
    net.ws = this.ws;
    net.id = id;
    net.clockOffset = clock;
    net.clearActions();
  }
  // Vuelve con la misma arma en la mano
  refit() {
    const { game } = this;
    const weapon = game.player.currentWeapon;
    game.resetPlayer();
    if (game.progress.loadout.includes(weapon)) game.switchWeapon(weapon);
    game.playerShip.visible = true;
    this.safeUntil = game.tick + DUEL.shield;
    this.isDown = false;
  }
  restore() {
    const { game } = this;
    this.isOn = false;
    this.isDown = false;
    game.net.reset();
    document.getElementById('duelHud').hidden = true;
    document.body.classList.remove('in-duel');
    this.set('duelBig', '');
    game.playerShip.visible = true;
    Progress.isTest = game.test.isOn; // la de prueba sigue sin guardarse
    game.enterWorld(Progress.load(this.saved));
    game.chat.start();
    game.net.start();
    if (game.test.isOn) game.test.check(); // pudo apagarse durante la partida
  }
  burst(position) {
    this.game.versus.burst(position);
  }
}

// ---------- Deathmatch ----------
class DuelMode extends ArenaMode {
  constructor(game) {
    super(game, 'starDuel');
    this.mode = 'dm';
    this.title = 'Deathmatch';
    this.note = 'Dos equipos de 3, 3 minutos. Todos en nivel 100, con su propia nave y equipo. Si tocas una pared, te destruyes.';
    this.alone = 'Esperando a otro piloto. Eres el único en la sala.';
  }
  get isVersus() {
    return this.isOn;
  }

  // ---------- Mensajes del servidor ----------
  handle(msg) {
    const { game } = this;
    const { net } = game;
    if (msg.t === 'lobby') {
      this.painted = null;
      this.lobby = { ...msg, until: performance.now() + msg.left };
      this.paintLobby();
    } else if (msg.t === 'go') this.begin(msg);
    else if (!this.isOn) return;
    else if (msg.t === 's' || msg.t === 'bye') {
      if (msg.t === 'bye') this.forget(msg.id);
      net.handle(msg);
    } else if (['hit', 'stun', 'pull'].includes(msg.t)) net.handle(msg);
    else if (msg.t === 'kill') this.tell(msg);
    else if (msg.t === 'over') this.finish(msg);
  }

  begin({ id: me, team, slot, wait, secs, players }) {
    const { game } = this;
    this.enter('dm', players);
    this.team = team;
    this.slot = slot;
    this.startAt = performance.now() + wait;
    this.endAt = this.startAt + secs * 1000;
    this.score = [0, 0];
    this.drawWalls();
    this.spawn();
    this.adopt(me);
    players.filter((player) => player.id !== me).forEach((player) => this.meet(player));
    game.updateHUD();
    this.count = null;
  }
  // Compañeros y rivales
  meet({ id, team, slot, ship, n, u }) {
    const { game } = this;
    const { x, z, r } = this.spotOf(team, slot);
    game.net.addPlayer({ id, ship, x, z, r, h: 1000, u, n });
    const player = game.net.players.get(id);
    player.team = team;
    player.ship.userData.halo.material.color.setHex(TEAMS[team].hex);
    if (team !== this.team) game.rivals.push(new Rival(id, player));
  }
  forget(id) {
    const { game } = this;
    game.rivals = game.rivals.filter((rival) => rival.id !== id);
    if (this.names.has(id)) game.showNotification(`${this.names.get(id).n} dejó la partida`);
  }
  spotOf(team, slot) {
    const [x, z] = QFWorld.ARENAS.dm.spawns[team][slot % 3];
    return { x, z, r: team ? Math.PI : 0 };
  }
  spawn() {
    const { game } = this;
    this.refit();
    const { x, z, r } = this.spotOf(this.team, this.slot);
    game.playerShip.position.set(x, 5, z);
    game.playerShip.rotation.y = r;
    game.playerShip.userData.halo?.material.color.setHex(TEAMS[this.team].hex);
    this.last = game.playerShip.position.clone();
    game.versus.reset();
    game.followPlayer();
  }
  finish({ score, table, winner, early }) {
    const { game } = this;
    this.score = score;
    const [mine, theirs] = [score[this.team], score[1 - this.team]];
    const title = winner === -1 ? 'Empate' : winner === this.team ? 'Ganó tu equipo' : 'Ganó el otro equipo';
    this.result = { title };
    this.show(title, `${mine} a ${theirs}.${early ? ' El otro equipo se quedó sin jugadores.' : ''}`);
    const rows = table
      .sort((a, b) => b.k - a.k || a.d - b.d)
      .map(({ n, team, k, d, id }) => {
        const row = node('li', '', `${n}${id === game.net.id ? ' (tú)' : ''}`, node('b', '', `${k} ${k === 1 ? 'derribo' : 'derribos'} · ${d} ${d === 1 ? 'caída' : 'caídas'}`));
        row.style.setProperty('--team', TEAMS[team].color);
        return row;
      });
    document.getElementById('duelList').replaceChildren(...rows);
    document.getElementById('duelAgain').hidden = false;
    this.set('duelAgain', 'Jugar otra');
    this.set('duelLeave', 'Volver a la estación');
    game.audioManager.chime(winner === this.team ? [1, 3, 5, 8] : [5, 3, 1], 0.1);
  }

  // ---------- Cada paso ----------
  update() {
    if (!this.isOn) return;
    const { game } = this;
    const now = performance.now();
    this.showPlayers();
    const wait = Math.ceil((this.startAt - now) / 1000);
    if (wait > 0 && !this.result) {
      if (wait !== this.count) game.audioManager.play('tick', { volume: 0.6, rate: 1 });
      this.count = wait;
      this.set('duelBig', `Equipo ${TEAMS[this.team].name}: ${wait}`);
      // Hasta que empieza nadie se mueve ni dispara
      const { x, z } = this.spotOf(this.team, this.slot);
      game.playerShip.position.set(x, 5, z);
      game.playerVelocity.set(0, 0, 0);
      this.last.copy(game.playerShip.position);
      this.paintHud(this.endAt - this.startAt);
      return;
    }
    this.paintHud(Math.max(0, this.endAt - now));
    if (this.result) return;
    if (this.isDown) {
      const left = Math.ceil((this.backAt - game.tick) / 60);
      this.set('duelBig', left > 0 ? `Vuelves en ${left}` : '');
      if (game.tick < this.backAt) return;
      this.spawn();
      this.send({ t: 'up' });
      return;
    }
    this.set('duelBig', '');
    game.cruise = 0;
    this.touchWalls();
  }
  get isFrozen() {
    return this.isOn && (this.isDown || Boolean(this.result) || performance.now() < this.startAt);
  }
  paintHud(left) {
    const secs = Math.ceil(left / 1000);
    document.getElementById('duelHud').className = '';
    this.set('duelMine', `${this.score[this.team]}`);
    this.set('duelTheirs', `${this.score[1 - this.team]}`);
    this.set('duelClock', `${Math.floor(secs / 60)}:${String(secs % 60).padStart(2, '0')}`);
    const hud = document.getElementById('duelHud');
    hud.style.setProperty('--mine', TEAMS[this.team].color);
    hud.style.setProperty('--theirs', TEAMS[1 - this.team].color);
  }

  // ---------- Paredes ----------
  drawWalls() {
    const { game } = this;
    const add = (mesh, x, y, z) => {
      mesh.position.set(x, y, z);
      game.scenery.push(mesh); // se borra solo al cambiar de mapa
      game.scene.add(mesh);
      return mesh;
    };
    const line = () =>
      cached('duelWall', () =>
        asStrip(paintLight(128, 8, (ctx, w, h) => {
          const gradient = ctx.createLinearGradient(0, 0, w, 0);
          gradient.addColorStop(0, 'rgba(255,40,60,0)');
          gradient.addColorStop(0.3, 'rgba(255,40,60,0.28)');
          gradient.addColorStop(0.42, 'rgba(255,50,65,0.95)');
          gradient.addColorStop(0.5, 'rgba(255,225,220,1)');
          gradient.addColorStop(0.58, 'rgba(255,50,65,0.95)');
          gradient.addColorStop(0.7, 'rgba(255,40,60,0.28)');
          gradient.addColorStop(1, 'rgba(255,40,60,0)');
          ctx.fillStyle = gradient;
          ctx.fillRect(0, 0, w, h);
        }))
      );
    this.walls = QFWorld.ARENAS.dm.walls.map(([x1, z1, x2, z2]) => {
      const [dx, dz] = [x2 - x1, z2 - z1];
      const glow = add(createSprite(line(), [9, Math.hypot(dx, dz)], { additive: true, order: 32 }), (x1 + x2) / 2, 4, (z1 + z2) / 2);
      glow.rotation.y = Math.atan2(dx, dz);
      // Un poste en cada punta
      [[x1, z1], [x2, z2]].forEach(([x, z]) => add(createSprite(orbTexture(0xff3a4a), 7, { additive: true, order: 33, face: true }), x, 4, z));
      return { x1, z1, x2, z2, glow };
    });
  }
  drawWallsOn(ctx, toMap) {
    if (!this.isOn) return;
    ctx.strokeStyle = '#ff4a5a';
    ctx.lineWidth = 2;
    ctx.beginPath();
    this.walls.forEach(({ x1, z1, x2, z2 }) => {
      ctx.moveTo(...toMap(x1, z1));
      ctx.lineTo(...toMap(x2, z2));
    });
    ctx.stroke();
  }
  static gap({ x1, z1, x2, z2 }, { x, z }) {
    const [dx, dz] = [x2 - x1, z2 - z1];
    const t = Math.max(0, Math.min(1, ((x - x1) * dx + (z - z1) * dz) / (dx * dx + dz * dz)));
    return Math.hypot(x - x1 - dx * t, z - z1 - dz * t);
  }
  // En qué parte del camino de a hacia b está la pared, de 0 a 1. Nulo: no la cruza
  static cross({ x1, z1, x2, z2 }, a, b) {
    const [rx, rz, sx, sz] = [b.x - a.x, b.z - a.z, x2 - x1, z2 - z1];
    const base = rx * sz - rz * sx;
    if (Math.abs(base) < 1e-9) return null;
    const t = ((x1 - a.x) * sz - (z1 - a.z) * sx) / base;
    const u = ((x1 - a.x) * rz - (z1 - a.z) * rx) / base;
    return t >= 0 && t <= 1 && u >= 0 && u <= 1 ? t : null;
  }
  touchWalls() {
    const { game } = this;
    const { position } = game.playerShip;
    const pulse = 0.78 + 0.1 * Math.sin(game.tick / 12);
    // Con un teletransporte se puede pasar por encima de una pared de adentro, pero no de las del borde
    const isJump = position.distanceTo(this.last) > 12;
    const { half } = QFWorld.ARENAS.dm.size;
    const isOut = Math.abs(position.x) > half[0] || Math.abs(position.z) > half[1];
    const isTouching = this.walls.some((wall) => {
      const gap = DuelMode.gap(wall, position);
      wall.glow.material.opacity = gap < 34 ? 1 : pulse;
      return gap < DUEL.touch || (!isJump && DuelMode.cross(wall, this.last, position) !== null);
    });
    this.last.copy(position);
    if (isTouching || isOut) this.die(true);
  }
  // Las paredes también frenan los disparos
  blocks({ mesh: { position }, velocity }) {
    if (!this.isOn) return false;
    const from = { x: position.x - velocity.x, z: position.z - velocity.z };
    return this.walls.some((wall) => DuelMode.cross(wall, from, position) !== null);
  }
  // Hay una pared en el medio: un relámpago no pasa
  hides(from, to) {
    return this.isOn && this.walls.some((wall) => DuelMode.cross(wall, from, to) !== null);
  }
  // Hasta dónde llega un rayo
  reach(start, direction, range) {
    if (!this.isOn) return range;
    const end = start.clone().addScaledVector(direction, range);
    return this.walls.reduce((least, wall) => Math.min(least, (DuelMode.cross(wall, start, end) ?? 1) * range), range);
  }

  // La llama gameOver cuando el casco llega a cero, y touchWalls
  die(isWall = false) {
    const { game } = this;
    if (this.isDown) return;
    this.isDown = true;
    this.backAt = game.tick + DUEL.respawn;
    game.player.health = game.player.shield = 0;
    game.stopBeams();
    game.net.flush();
    this.send({ t: 'die', w: isWall ? 1 : 0 });
    this.burst(game.playerShip.position);
    game.playerShip.visible = false;
    game.playerVelocity.set(0, 0, 0);
    if (isWall) game.showNotification('Tocaste una pared', true);
    game.updateHUD();
  }
  tell({ who, by, w, score }) {
    const { game } = this;
    this.score = score;
    const { id } = game.net;
    const name = (key) => (key === id ? 'Tú' : (this.names.get(key)?.n ?? 'Alguien'));
    const player = game.net.players.get(who);
    if (player) {
      if (player.health > 0) this.burst(player.ship.position);
      player.health = 0;
    }
    if (by === id) {
      game.showNotification(`Derribaste a ${name(who)}`, true);
      game.audioManager.playPowerUp();
    } else if (by && who === id) game.showNotification(`${name(by)} te derribó`, true);
    else if (by) game.showNotification(`${name(by)} derribó a ${name(who)}`);
    else if (w && who !== id) game.showNotification(`${name(who)} tocó una pared`);
  }
}
