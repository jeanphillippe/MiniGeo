/*
 * Quantum Frontier: misiones que no son vencer a un jefe ni acompañar una nave
 * Suma pasos a Saga (saga.js), que es quien los llama: start_x al empezar y tick_x en cada paso del juego.
 * Índice: señal · agujero · copiar archivos · refugio · hangar con reflectores · anillos de sensores · remolque · cría Sarn · Sarn aliados · última darkship
 * Todas pasan lejos de los planetas (at), en los bordes del mapa, para que no se mezcle la guardia de nadie.
 * Si te descubren no se pierde la misión: llegan enemigos y, cuando caen o los dejas atrás, se puede probar de nuevo.
 * Se carga después de saga.js.
 */

const LAB = {
  ...TANKER_SHAPE,
  bodyWidth: 4.4,
  bodyLength: 7,
  guns: 0,
  turrets: 0,
  engineCount: 0,
  ring: 4.6,
  ringThick: 0.3,
  ringPods: 6,
  core: 1.6,
  primaryColor: 0x8c93a8,
  secondaryColor: 0x3a3f52,
  accentColor: 0xff8a5a,
  cockpitColor: 0xffc08a
};
const HANGAR = { ...TANKER_SHAPE, bodyWidth: 5.4, bodyLength: 9, guns: 0, turrets: 4, engineCount: 0, primaryColor: 0x5a5470, secondaryColor: 0x2c2838, accentColor: 0xffb04a, cockpitColor: 0xffd890 };
const PRISON = { ...HANGAR, turrets: 0, ring: 5, ringThick: 0.35, ringPods: 10, primaryColor: 0x6a4038, secondaryColor: 0x2c1c1c, accentColor: 0xff4a4a, cockpitColor: 0xff9a8a };
const LOCK = { ...CHARGER, spikes: 0, ring: 1.6, ringThick: 0.2, core: 1.5, primaryColor: 0x4a5166, accentColor: 0xffb04a };
const HULK = { ...ENEMY_TEMPLATES.ion.armored, primaryColor: 0x7a828e, secondaryColor: 0x2c3444, accentColor: 0x2a4a66, cockpitColor: 0x101820 };
const LAMP = { reach: 78, wide: 0.34, spin: 0.011 }; // reflectores: largo, medio ángulo y velocidad
const RINGS = [[255, 350], [85, 160]]; // anillos de sensores: de dónde a dónde
// La última darkship. Las piezas están en unidades de su plantilla: x hacia la derecha, z hacia adelante
// La nave de la IA: el erizo de los primeros blobs, en negro y rojo. No se parece a las que llevan un piloto encerrado
const IA_SHIP = { ...HEDGEHOG, primaryColor: 0x2b2d3a, secondaryColor: 0x4a1420, accentColor: 0xff2a3a, cockpitColor: 0xff2a3a };
const IA_DRONE = { ...IA_SHIP, scale: 0.62, panelCount: 5, spikes: 5 }; // las que llama para que la ayuden
const LAST_SCALE = 10.6;
const LAST_REACH = 2.4; // cuánto se lleva cada parte al romperse, en unidades de la nave
const LAST_PARTS = [
  { id: 'left', name: 'Púas izquierdas', at: [-2.9, -0.4], loses: 'mortar', gains: 'spiral' },
  { id: 'right', name: 'Púas derechas', at: [2.9, -0.4], loses: 'storm', gains: 'grid' },
  { id: 'radio', name: 'Antena', at: [0, 2.8], loses: 'calls', gains: 'beams' },
  { id: 'engine', name: 'Motor', at: [0, -2.9], loses: 'charge', gains: 'jumps' }
];
// Sarn aliados: cuántos vienen, cuánto se quedan, cuánto descansan (en pasos) y qué parte de la vida saca cada disparo
const HELP = { count: 5, stay: 30 * 60, rest: 3 * 60 * 60, bite: 0.012, boss: 0.0004 };
const LAST_POD = { ...IA_SHIP, scale: 0.5, panelCount: 4, spikes: 7, core: 1.6 };

Object.defineProperties(
  Saga.prototype,
  Object.getOwnPropertyDescriptors({
    // ---------- Piezas sueltas ----------
    // Un dibujo de la misión que no es una nave: anillos, luces. Se borra solo al cambiar de paso
    addMark(mesh, x, z, y = 0) {
      const spot = this.game.near({ x, z });
      mesh.position.set(spot.x, y, spot.z);
      this.game.scene.add(mesh);
      const mark = { mesh, x, z, y };
      (this.marks ??= []).push(mark);
      return mark;
    },
    clearMarks() {
      (this.marks ?? []).forEach(({ mesh }) => this.game.removeMesh(mesh));
      this.marks = [];
    },
    // El mapa da la vuelta: cada dibujo va del lado de la nave
    placeMarks() {
      (this.marks ?? []).forEach(({ mesh, x, z, y }) => {
        const spot = this.game.near({ x, z });
        mesh.position.set(spot.x, y, spot.z);
      });
    },
    ringMark(x, z, inner, outer, color, opacity) {
      const geometry = new THREE.RingGeometry(inner, outer, 72).rotateX(-Math.PI / 2);
      const mesh = new THREE.Mesh(geometry, new THREE.MeshBasicMaterial({ color, opacity, transparent: true, depthWrite: false, side: THREE.DoubleSide }));
      mesh.renderOrder = -210;
      return this.addMark(mesh, x, z);
    },
    gapTo(at) {
      return this.game.world.gap({ x: at[0], z: at[1] }, this.here);
    },
    // Quedarse quieto en un lugar: devuelve si ya alcanzó
    hold(isThere, ticks) {
      this.held = isThere ? (this.held ?? 0) + 1 : Math.max(0, (this.held ?? 0) - 2);
      return this.held >= ticks;
    },
    // Te vieron: llegan enemigos y todo espera hasta que caigan o queden lejos
    alarm(text, spot) {
      const { game } = this;
      this.alert = 1;
      this.held = 0;
      game.showNotification(text, true);
      game.audioManager.play('warn', { volume: 0.9, rate: 0.7 });
      this.sendWave(3, this.here);
      this.alertSpot = spot;
    },
    // Devuelve si la alarma sigue
    updateAlarm(farAway) {
      if (!this.alert) return false;
      this.alert++;
      const isAway = this.game.world.gap(this.alertSpot, this.here) > farAway;
      const isCalm = !this.alive.length || (isAway && this.alive.every((foe) => this.game.world.gap(foe.data, this.here) > 120));
      if (this.alert < 200 || !isCalm) return true;
      this.alert = 0;
      this.foes.forEach((foe) => (foe.data.hp = 0));
      this.game.showNotification('Pasó la alarma');
      return false;
    },
    // Lleva puesta el arma que la misión necesita: si no, ocupa el último lugar
    equipTool(id) {
      const { game } = this;
      const { weapons, loadout } = game.progress;
      if (loadout.includes(id)) return;
      if (!weapons.includes(id)) game.unlockWeapon(id);
      if (!loadout.includes(id)) {
        loadout.splice(Math.min(loadout.length, LOADOUT_SIZE - 1), 1, id);
        if (!loadout.includes(game.player.currentWeapon)) game.switchWeapon(loadout[0]);
      }
      game.renderWeaponBar();
      game.progress.save();
      game.showNotification(`Equipaste ${WEAPONS[id].name}`, true);
    },

    // ---------- Buscar una señal ----------
    // No hay marca en el mapa: solo se sabe si se oye más fuerte o más débil
    start_seek({ start }) {
      this.target = null;
      this.game.minimapManager.clearWaypoint();
      this.setGoal('Busca la señal del laboratorio');
      this.lastGap = null;
      if (start) this.radio.say(start);
    },
    tick_seek({ at, near, arrive }) {
      const { game } = this;
      const gap = this.gapTo(at);
      const power = Math.max(0, Math.min(1, 1 - (gap - near) / 1300));
      const bars = Math.max(1, Math.min(5, Math.ceil(power * 5)));
      if (this.time % 45 === 0) {
        const change = this.lastGap === null ? 0 : this.lastGap - gap;
        const trend = Math.abs(change) < 6 ? '' : change > 0 ? 'más fuerte' : 'más débil';
        this.goal.count = `${'●'.repeat(bars)}${'○'.repeat(5 - bars)}${trend && `\n${trend}`}`;
        this.lastGap = gap;
      }
      // El pitido se apura al acercarse
      const every = Math.round(100 - 78 * power);
      if (this.time % every === 0) {
        game.audioManager.play('tick', { volume: 0.25 + 0.35 * power, rate: 0.7 + 0.9 * power });
        if (power > 0.25) game.flashArea(this.here, 7 + 9 * power, 0x7ae8ff, 16);
      }
      if (gap > near) return;
      if (arrive) this.radio.cut(arrive);
      game.audioManager.chime([1, 5, 8], 0.08);
      this.next();
    },

    // ---------- Cruzar un agujero negro ----------
    start_cross({ hole }) {
      const { x, z } = this.game.world.holes[hole];
      this.setGoal('Entra al agujero negro');
      this.guide({ x, z });
    },
    // La nave cayó en uno (updateHoles, en quantumfrontier.js)
    fell(data) {
      if (this.step?.do !== 'cross' || this.game.world.holes[this.step.hole] !== data) return;
      const { arrive } = this.step;
      if (arrive) this.radio.cut(arrive);
      this.next();
    },

    // ---------- Quedarse cerca y copiar ----------
    start_hack({ at, start }) {
      const [x, z] = at;
      this.target = null;
      this.held = 0;
      this.saidMidway = false;
      this.waves = [3, 4];
      this.site = this.addActor(LAB, { x, z, scale: 2.4, tag: 'Laboratorio', mark: '#ff8a5a' });
      this.ringMark(x, z, 46, 48, 0x7ae8ff, 0.55);
      this.setGoal('Quédate dentro del círculo');
      this.guide(this.site);
      if (start) this.radio.say(start);
    },
    tick_hack({ secs, midway, arrive }) {
      const { site } = this;
      site.drift();
      const isNear = site.gap(this.here) < 48;
      // Alejarse no borra lo copiado: solo se detiene
      if (isNear) this.held++;
      const share = Math.min(1, this.held / (secs * 60));
      this.goal.text = isNear ? 'Copiando los archivos' : 'Vuelve al círculo';
      this.goal.count = `${Math.floor(share * 100)} %`;
      if (isNear && this.time % 9 === 0) this.game.flashBeam(site.mesh.position, this.here, 0.12, 0x7ae8ff, 8);
      if (this.waves.length && share > [0.2, 0.6][2 - this.waves.length]) {
        this.sendWave(this.waves.shift(), this.here);
        if (!this.saidMidway && midway) this.sayWhenNear(midway);
        this.saidMidway = true;
      }
      if (share < 1) return;
      this.radio.cut(arrive);
      this.next();
    },

    // ---------- Ir al refugio ----------
    start_haven() {
      this.setGoal(`Entra al ${this.game.world.haven.name}`);
      this.guide({ x: this.game.world.haven.x, z: this.game.world.haven.z });
    },
    // Con el precio, si todavía no tiene el arma
    get havenAction() {
      const { action, buys } = this.step;
      const { weapons, scrap } = this.game.progress;
      return buys && !weapons.includes(25) ? `${action} (◆ ${Math.min(scrap, WEAPONS[25].price)})` : action;
    },
    leftHaven() {
      if (this.step?.do === 'haven' && this.phase) this.next();
    },
    // La contrabandista vende el Camuflaje. Quien ya lo tiene no paga de nuevo
    buyCloak() {
      const { game } = this;
      const { progress } = game;
      const isNew = !progress.weapons.includes(25);
      const cost = isNew ? Math.min(progress.scrap, WEAPONS[25].price) : 0;
      progress.scrap -= cost;
      this.equipTool(25);
      return isNew ? `Pagas ◆ ${cost} y guardas el Camuflaje en tu nave.` : 'Ya tenías el Camuflaje. Mora lo revisa y no te cobra.';
    },

    // ---------- Hangar con reflectores ----------
    start_sneak({ at, start }) {
      const [x, z] = at;
      this.target = null;
      this.held = 0;
      this.seen = 0;
      this.alert = 0;
      this.site = this.addActor(HANGAR, { x, z, scale: 2.6, tag: 'Hangar', mark: '#ffb04a' });
      const turn = Math.random() * Math.PI * 2;
      const spot = (angle, reach) => ({ x: x + Math.cos(angle) * reach, z: z + Math.sin(angle) * reach });
      this.locks = [0, 1, 2].map((i) => this.addActor(LOCK, { ...spot(turn + (i * Math.PI * 2) / 3, 92), scale: 1.5, tag: 'Cerradura', mark: '#ffd35c' }));
      // Dos luces por cerradura, que giran una contra la otra: siempre hay un hueco
      this.lamps = [0, 1, 2, 3, 4].map((i) => {
        const base = spot(turn + ((i + 0.5) * Math.PI * 2) / 5, i % 2 ? 58 : 118);
        const geometry = new THREE.CircleGeometry(LAMP.reach, 14, Math.PI / 2 - LAMP.wide, LAMP.wide * 2).rotateX(Math.PI / 2);
        const mesh = new THREE.Mesh(geometry, new THREE.MeshBasicMaterial({ color: 0xffd98a, opacity: 0.26, transparent: true, depthWrite: false, side: THREE.DoubleSide }));
        mesh.renderOrder = -205;
        const lamp = this.addMark(mesh, base.x, base.z, 1);
        const pole = this.addActor(LOCK, { ...base, scale: 0.9 });
        pole.mesh.userData.halo.material.color.setHex(0xffd98a);
        return Object.assign(lamp, { angle: Math.random() * Math.PI * 2, spin: LAMP.spin * (i % 2 ? -1 : 1) * (0.8 + (i % 3) * 0.2) });
      });
      this.wide = 0.72; // más lejos, para ver venir las luces
      this.setGoal('Abre las tres cerraduras del hangar sin que te vean');
      this.guide(this.site);
      if (start) this.radio.say(start);
    },
    tick_sneak({ at, arrive }) {
      const { game } = this;
      const { world } = game;
      const isAlert = this.updateAlarm(300);
      [this.site, ...this.locks].forEach((actor) => actor.drift());
      let isSeen = false;
      this.lamps.forEach((lamp) => {
        if (!isAlert) lamp.angle += lamp.spin;
        lamp.mesh.rotation.y = lamp.angle;
        lamp.mesh.material.color.setHex(isAlert ? 0xff3a3a : 0xffd98a);
        const dx = world.wrap(this.here.x - lamp.x);
        const dz = world.wrap(this.here.z - lamp.z);
        const turn = Math.atan2(dx, dz) - lamp.angle;
        if (Math.hypot(dx, dz) < LAMP.reach && Math.abs(Math.atan2(Math.sin(turn), Math.cos(turn))) < LAMP.wide) isSeen = true;
      });
      if (isAlert) {
        this.goal.text = 'Te vieron: aléjate o derríbalos';
        this.goal.count = `Cerraduras: ${this.locks.length}`;
        return;
      }
      // Hay medio segundo para salir de la luz. Invisible no te ven
      const isVisible = isSeen && game.cloakTicks === 0;
      this.seen = isVisible ? this.seen + 1 : Math.max(0, this.seen - 1);
      if (isVisible && this.seen === 1) game.audioManager.play('warn', { volume: 0.4, rate: 1.5 });
      const spot = { x: at[0], z: at[1] };
      const isShooting = game.tick - (game.lastShot ?? -99) < 4 && world.gap(spot, this.here) < 190;
      if (this.seen > 34 || isShooting) {
        this.seen = 0;
        this.alarm(isShooting ? 'Oyeron tus disparos' : 'Te vieron', spot);
        return;
      }
      const lock = this.locks.find((item) => item.gap(this.here) < 17);
      const isDone = this.hold(Boolean(lock), 130);
      this.goal.text = isVisible ? '¡Sal de la luz!' : lock ? 'Abriendo la cerradura' : 'Abre las cerraduras sin que te vean';
      this.goal.count = lock ? `${Math.min(100, Math.floor((this.held / 130) * 100))} %` : `Cerraduras: ${this.locks.length}`;
      // La marca va a la más cercana
      const [near] = [...this.locks].sort((a, b) => a.gap(this.here) - b.gap(this.here));
      if (this.time % 30 === 0 && near !== this.target) this.guide(near);
      if (!isDone) return;
      this.held = 0;
      game.audioManager.chime([1, 5], 0.08);
      game.createExplosion(lock.mesh.position, 4, 0xffd35c);
      this.locks = this.locks.filter((item) => item !== lock);
      this.leave(lock, null, 1);
      if (this.locks.length) {
        game.showNotification(this.locks.length === 1 ? 'Falta una cerradura' : 'Faltan dos cerraduras', true);
        return;
      }
      this.radio.cut(arrive);
      // Los que estaban encerrados salen solos
      const { station } = world;
      [0, 1, 2].forEach((i) => {
        const ship = this.addActor(RHEA_SHIP, { x: at[0] + (i - 1) * 16, z: at[1] + i * 6, scale: 1 });
        this.leave(ship, { x: station.x, z: station.z }, 420 + i * 30);
      });
      this.next();
    },

    // ---------- Anillos de sensores: se cruzan invisible ----------
    start_cloak({ at, start }) {
      const [x, z] = at;
      this.target = null;
      this.held = 0;
      this.alert = 0;
      this.equipTool(25);
      this.site = this.addActor(PRISON, { x, z, scale: 2.4, tag: 'Nave prisión', mark: '#ff4a4a' });
      this.sensors = RINGS.map(([inner, outer]) => this.ringMark(x, z, inner, outer, 0xff2a2a, 0.3));
      RINGS.flat().forEach((radius) => this.ringMark(x, z, radius - 0.8, radius + 0.8, 0xff7a6a, 0.6));
      this.wide = 0.72;
      this.setGoal('Cruza los anillos rojos con el Camuflaje');
      this.guide(this.site);
      if (start) this.radio.say(start);
    },
    tick_cloak({ at, who, arrive }) {
      const { game } = this;
      this.site.drift();
      const isAlert = this.updateAlarm(420);
      const gap = this.gapTo(at);
      const isInside = RINGS.some(([inner, outer]) => gap > inner && gap < outer);
      this.sensors.forEach(({ mesh }) => (mesh.material.opacity = isAlert ? 0.45 : 0.27 + 0.06 * Math.sin(this.time / 18)));
      if (isAlert) {
        this.goal.text = 'Te detectaron: aléjate o derríbalos';
        this.goal.count = '';
        return;
      }
      // Un cuarto de segundo de margen, por si la nave se pasa apenas de la línea
      this.seen = isInside && game.cloakTicks === 0 ? (this.seen || 0) + 1 : 0;
      if (this.seen > 15) {
        this.alarm('Los sensores te detectaron', { x: at[0], z: at[1] });
        return;
      }
      // Cada anillo gasta el Camuflaje entero: entre uno y otro hay que esperar a que se recargue
      if (this.wasInside && !isInside && gap < RINGS[0][0] && gap > RINGS[1][1] && game.cloakTicks > 0) {
        game.endCloak();
        game.nextShot[25] = Math.min(game.nextShot[25] || 0, game.tick + 480);
        game.showNotification('El anillo gastó el Camuflaje: espera a que se recargue', true);
      }
      this.wasInside = isInside;
      const isThere = gap < 36;
      const isDone = this.hold(isThere, 110);
      const wait = Math.ceil(((game.nextShot[25] || 0) - game.tick) / 60);
      this.goal.text = isThere ? 'Espera a que suba' : 'Usa el Camuflaje para cruzar los anillos rojos';
      this.goal.count = isThere ? '' : game.cloakTicks > 0 ? `Invisible: ${Math.ceil(game.cloakTicks / 60)} s` : wait > 0 ? `Camuflaje en ${wait} s` : 'Camuflaje listo';
      if (!isDone) return;
      this.aboard = who;
      this.radio.cut(arrive);
      game.floatText(this.here, 'A bordo', 0x8dffc4, 'gain');
      game.audioManager.playPowerUp();
      this.next();
    },

    // ---------- Remolcar una nave rota ----------
    start_tow() {
      this.target = null;
      this.cable = 0;
    },
    tick_tow({ start, midway }) {
      const { game } = this;
      const { world } = game;
      if (this.phase === 0) {
        if (!this.isAtPlanet()) return;
        this.phase = 1;
        this.time = 0;
        const planet = this.planet();
        this.hulk = this.addActor(HULK, { ...this.portOf(planet, 55), scale: 2.2, tag: 'Nave rota', mark: '#ffd35c' });
        this.hulk.isHulk = true;
        ShipFactory.setTint(this.hulk.mesh, 0);
        ShipFactory.wear(this.hulk.mesh, 2);
        this.total = Math.max(1, world.gap(this.hulk, world.haven));
        this.waves = [3, 3];
        this.radio.say(start);
        this.guide(this.hulk);
      }
      const { hulk } = this;
      const gap = hulk.gap(this.here);
      if (this.cable > 0 && (gap > 80 || this.cable < 1.01)) {
        this.cable = 0;
        game.showNotification('Se cortó el cable: acércate a la nave rota', true);
        game.audioManager.play('shieldDown', { volume: 0.5 });
      } else if (!this.cable && gap < 24) {
        this.cable = 16; // disparos que aguanta
        game.showNotification('Nave enganchada', true);
        game.audioManager.playPowerUp();
        this.guide({ x: world.haven.x, z: world.haven.z });
      }
      const isOn = this.cable > 0;
      this.setGoal(isOn ? `Remolca la nave al ${world.haven.name}` : 'Engancha la nave rota: acércate');
      if (!isOn) {
        hulk.drift(0.98);
        if (this.target !== hulk) this.guide(hulk);
        return;
      }
      // Cuelga del cable: tira recién cuando se tensa y sigue de largo si uno frena
      const pull = Math.max(0, gap - 18) * 0.06;
      hulk.drift(0.97);
      hulk.vx += ((world.wrap(this.here.x - hulk.x) / (gap || 1)) * pull - hulk.vx) * (pull ? 0.12 : 0);
      hulk.vz += ((world.wrap(this.here.z - hulk.z) / (gap || 1)) * pull - hulk.vz) * (pull ? 0.12 : 0);
      hulk.power = 0;
      const { station } = world;
      world.keepOffBodies(hulk, 14);
      if (this.time % 2 === 0) game.flashBeam(this.here, hulk.mesh.position, 0.1, 0xff69d0, 5);
      const left = world.gap(hulk, world.haven);
      this.goal.count = `Faltan ${Math.max(0, Math.round(left - 90))}`;
      if (this.waves.length && world.gap(station, this.here) > 200 && left > 260 && left / this.total < [0.8, 0.45][2 - this.waves.length]) {
        this.sendWave(this.waves.shift(), this.here);
        if (this.waves.length) this.sayWhenNear(midway);
      }
      if (left > 105) return;
      game.audioManager.chime([1, 3, 5, 8], 0.08);
      this.leave(hulk, null, 240);
      this.next();
    },
    // Con algo a remolque la nave va más pesada
    get drag() {
      return this.step?.do === 'tow' && this.cable > 0 ? 0.68 : 1;
    },

    // ---------- Llevar la cría a su nido ----------
    // Bando que no ataca al jugador. Si les dispara, se defienden unos segundos
    get friend() {
      if (this.game.arenas?.some(({ isOn }) => isOn)) return null;
      return this.ally && this.game.tick > (this.angryUntil ?? 0) ? this.ally : null;
    },
    // La Reina muere en su capítulo y no vuelve más, salvo que se repita esa pelea. En una sala otros la pueden estar peleando: aquí no se la ve
    updateQueen() {
      const { game } = this;
      if (game.world.id !== 'vharok') return;
      const body = this.planet('Matriz Sarn');
      const at = SAGA.findIndex(({ id }) => id === 'matriz');
      const isFight = this.chapter?.id === 'matriz' && this.step?.do !== 'land';
      const isGone = !isFight && (this.reached > at || this.chapter?.id === 'matriz');
      const queen = game.enemies[body.boss.id];
      if (queen) queen.isGone = isGone;
      if (!isGone || game.net.connected) return;
      body.boss.hp = 0;
      body.bossIn = Infinity;
    },
    // Después de devolver la cría, los Sarn toman al jugador como su reina y quedan de aliados por el resto del juego
    get isAllied() {
      if (this.game.world.id !== 'vharok' || (this.step?.fresh && this.chapter.id === 'matriz')) return false; // al repetir la pelea con la Reina, los Sarn vuelven a atacar
      const at = SAGA.findIndex(({ id }) => id === 'marjal');
      return this.reached > at || (this.chapter?.id === 'marjal' && this.step?.do === 'dock');
    },
    // El bando amigo, aunque ahora esté enojado
    get ally() {
      return this.step?.friend ?? (this.isAllied ? 'sarn' : null);
    },
    isFriendly({ data, isRival }) {
      if (isRival) return false; // otro jugador
      return Boolean(data.side) && data.side === this.friend;
    },
    betray(enemy) {
      const { game, ally } = this;
      if (!ally || enemy.data.side !== ally) return;
      const wasFriend = Boolean(this.friend);
      if (wasFriend) game.showNotification('No les dispares a los Sarn', true);
      // Un aliado perdona un disparo perdido. Si se insiste, se defiende
      const since = game.tick - (this.slipAt ?? -Infinity);
      if (wasFriend && !this.step?.friend && (since < 60 || since > 420)) {
        if (since > 420) this.slipAt = game.tick;
        return;
      }
      this.angryUntil = game.tick + 420;
    },
    // Dónde se puede aterrizar sin haber vencido a nadie
    isGuest(name) {
      if (this.step?.friend && name === this.chapter.planet && this.step.do === 'land') return true;
      return this.isAllied && this.planet(name)?.config.side === 'sarn';
    },
    start_cub({ aboard, start }) {
      this.aboard = aboard;
      this.waves = [3, 4, 4];
      this.escorted = false;
      this.setGoal(`Lleva la cría a ${this.chapter.planet}`);
      this.guide(this.chapter.planet);
      if (start) this.radio.say(start);
    },
    tick_cub({ midway }) {
      const { game } = this;
      const { world } = game;
      const planet = this.planet();
      const left = world.gap(planet, this.here) - planet.config.radius;
      this.total ??= left;
      if (this.time === 1) this.total = Math.max(500, left);
      const at = [0.86, 0.6, 0.34][3 - this.waves.length];
      if (this.waves.length && !world.isSafe(this.here.x, this.here.z) && world.gap(world.station, this.here) > 190 && left / this.total < at) this.sendWave(this.waves.shift(), this.here, null, 0, 'Voltaria', { hunts: true });
      // Cerca del nido salen a recibirla
      if (!this.escorted && left < this.total * 0.62) {
        this.escorted = true;
        this.swarm = this.callSwarm(5, 90);
        this.radio.say(midway);
      }
      if (this.escorted) this.moveSwarm(this.here, 30, this.alive);
      if (left > 46) return;
      this.next();
    },
    // Sarn que pelean del lado del jugador
    callSwarm(count, away) {
      const { x, z } = this.here;
      const looks = [ENEMY_TEMPLATES.sarn.light, ENEMY_TEMPLATES.sarn.armored];
      return Array.from({ length: count }, (_, i) => {
        const angle = (i / count) * Math.PI * 2;
        const ship = this.addActor(looks[i % 2], { x: x + Math.cos(angle) * away, z: z + Math.sin(angle) * away, scale: 1.1, mark: '#b4ff2e' });
        ship.slot = i;
        return ship;
      });
    },
    // Giran alrededor de algo y le disparan a lo que tengan cerca. bite: qué parte de la vida saca cada disparo
    moveSwarm(center, reach, foes, bite = 0.05, ships = this.swarm) {
      const { game } = this;
      ships.forEach((ship) => {
        const turn = game.tick / 90 + (ship.slot / ships.length) * Math.PI * 2;
        const wide = reach * (1 + 0.25 * Math.sin(game.tick / 50 + ship.slot * 2));
        ship.go({ x: center.x + Math.cos(turn) * wide, z: center.z + Math.sin(turn) * wide }, 1.5, 0.07);
        const prey = foes.filter(({ data }) => ship.gap(data) < 95).sort((a, b) => ship.gap(a.data) - ship.gap(b.data))[0];
        if (!prey) return;
        ship.aim(prey.data);
        if ((game.tick + ship.slot * 13) % 52) return;
        ship.shoot(prey.data, 0xb4ff2e, 'corrosive');
        const share = prey.data.boss || prey.data.rogue ? Math.min(bite, HELP.boss) : bite;
        const damage = (prey.data.maxHp * share) / QFWorld.effectiveness(prey.data.cls, 'corrosive');
        if (game.net.connected && !prey.data.local) game.net.hit(prey.data.id, damage, 'corrosive', 0);
        else game.world.hit(prey.data.id, damage, 'rhea', { type: 'corrosive' });
      });
    },
    // Sarn aliados: si el Dominio ataca al jugador, vienen unos, pelean un rato y se vuelven
    updateHelp() {
      const { game } = this;
      const { tick, world } = game;
      this.helpers = (this.helpers ?? []).filter((ship) => !ship.gone && !ship.leaving);
      if (this.isFrozen || (!this.helpers.length && tick % 15)) return;
      const isFree = this.isAllied && this.friend && !['cub', 'final'].includes(this.step?.do) && !world.isSafe(this.here.x, this.here.z);
      const foes = isFree ? game.enemies.filter(({ health, data }) => health > 0 && data.side === 'ion' && data.state === 1 && world.gap(data, this.here) < 130) : [];
      if (!this.helpers.length) {
        const isAttacked = tick - (game.lastCombat ?? -Infinity) < 90;
        if (!foes.length || !isAttacked || tick < (this.helpAt ?? 0)) return;
        this.helpers = this.callSwarm(HELP.count, 110);
        this.helpUntil = tick + HELP.stay;
        this.helpSeen = tick;
        this.helpAt = tick + HELP.stay + HELP.rest;
        game.showNotification('Los Sarn vienen a ayudarte', true);
      }
      if (foes.length) this.helpSeen = tick;
      this.moveSwarm(this.here, 34, foes, HELP.bite, this.helpers);
      if (isFree && tick < this.helpUntil && tick - this.helpSeen < 180) return;
      const sun = world.suns[1]; // vuelven hacia su lado del mapa
      this.helpers.forEach((ship) => this.leave(ship, { x: sun.x, z: sun.z }, 300));
      this.helpers = [];
      this.helpAt = tick + HELP.rest;
    },

    // ---------- La última darkship ----------
    start_final() {
      this.target = null;
      const [hole] = this.game.world.holes;
      this.setGoal('Acércate al agujero negro');
      this.guide({ x: hole.x, z: hole.z });
    },
    tick_final(step) {
      if (this.phase === 0) this.waitFinal(step);
      else if (this.phase === 1) this.riseFinal(step);
      else if (this.phase === 2) this.fightFinal(step);
      else this.breakFinal(step);
    },
    waitFinal({ start }) {
      const { world } = this.game;
      const [hole] = world.holes;
      if (world.gap(hole, this.here) > 540) return;
      const { game } = this;
      this.phase = 1;
      this.time = 0;
      this.goal.count = '';
      this.setGoal('Algo sale del agujero negro');
      const { boss, config } = this.planet();
      const lair = { config: { name: 'La última darkship', radius: 0, boss: { attacks: ['mortar', 'storm', 'charge'] } }, x: hole.x, z: hole.z, level: boss.level };
      const angle = Math.atan2(world.wrap(this.here.z - hole.z), world.wrap(this.here.x - hole.x));
      const core = this.addFoe(boss, { x: hole.x, z: hole.z }, {
        planet: lair,
        template: IA_SHIP,
        scale: 0.2,
        hitRadius: 35,
        name: 'La última darkship',
        side: 'ion',
        cls: 'armored',
        hp: Math.round(boss.baseHp * (config.boss.titan ? 1.9 : 4)),
        shotDamage: Math.round(boss.shotDamage * 1.25),
        zoneDamage: Math.round(boss.zoneDamage * 1.2),
        boss: true,
        titan: false,
        near: 78,
        turn: 0.006, // tarda en girar: rodeándola se llega al motor
        speed: 0.3,
        attackIn: 200
      });
      core.isLast = true;
      core.wears = true;
      core.lair = lair;
      core.guard = 0.12; // mientras le queden partes casi no recibe daño
      this.core = core;
      this.rise = angle;
      // Lo que ya se rompió antes de perder sigue roto
      this.broken ??= [];
      const shape = ShipFactory.build(IA_SHIP);
      this.unit = LAST_SCALE * (shape.size / 9);
      this.parts = LAST_PARTS.filter(({ id }) => !this.broken.includes(id)).map((part) => {
        const foe = this.addFoe(boss, core.data, { template: LAST_POD, scale: 3.6, hitRadius: 15, name: part.name, side: 'ion', cls: 'armored', hp: Math.round(core.data.maxHp * 0.12), boss: false, stealth: true, speed: 0, score: boss.level * 200, scrap: Math.round(boss.scrap / 6) });
        foe.part = part;
        foe.hold = () => this.partSpot(part);
        foe.mesh.visible = false;
        // Un aro que late: es a lo que hay que tirarle
        foe.ring = createSprite(ringTexture(), 9, { color: 0xffd35c, additive: true, order: 130 });
        const ember = createSprite(glowTexture(), 6, { color: 0xff2a3a, additive: true, order: 129 });
        [foe.ring, ember].forEach((mark) => {
          mark.material.depthTest = false; // se ve por encima del casco
          foe.mesh.add(mark);
        });
        return foe;
      });
      const gone = LAST_PARTS.filter(({ id }) => this.broken.includes(id));
      gone.forEach((part) => this.swapAttacks(part));
      gone.forEach(({ at }) => ShipFactory.tear(core.mesh, at.map((value) => value * (shape.size / 9)), LAST_REACH));
      this.menace = true;
      game.audioManager.play('roar', { volume: 1, rate: 0.45, room: 0.8 });
      this.radio.cut(start);
      this.watch = core.data;
      this.panFar = true; // la cámara va hasta el agujero
      core.hold = () => {
        const share = Math.min(1, this.time / 260);
        const away = 40 + 380 * share; // termina lejos de la atracción del agujero
        return { x: world.wrap(hole.x + Math.cos(angle) * away), z: world.wrap(hole.z + Math.sin(angle) * away), r: Math.atan2(Math.cos(angle), Math.sin(angle)) };
      };
    },
    riseFinal() {
      const { game, core } = this;
      const share = Math.min(1, this.time / 260);
      core.mesh.scale.setScalar(LAST_SCALE * (0.08 + 0.92 * share * share));
      this.parts.forEach(({ mesh }) => mesh.scale.copy(core.mesh.scale).multiplyScalar(3.6 / LAST_SCALE));
      if (this.time % 5 === 0) {
        const { x, z } = core.mesh.position;
        const angle = Math.random() * Math.PI * 2;
        game.flashBolt(core.mesh.position, { x: x + Math.cos(angle) * 60 * share, y: 5, z: z + Math.sin(angle) * 60 * share }, 0.2, 0xff3a4a, 14);
      }
      if (share < 1) return;
      this.phase = 2;
      this.time = 0;
      this.watch = null;
      this.panFar = false;
      this.menace = false;
      core.hold = null;
      this.swarm = this.callSwarm(6, 130);
      this.rhea = this.addActor(RHEA_SHIP, { x: this.here.x - 60, z: this.here.z + 60, tag: 'Rhea', mark: '#5ff2ff', scale: 1.1 });
      this.callIn = 500;
      this.beamIn = 260;
      this.jumpIn = 420;
      this.guide(core.data);
    },
    partSpot({ at }) {
      const { x, z, r } = this.core.data;
      const size = this.core.mesh.scale.x / LAST_SCALE; // mientras sale del agujero es más chica
      const [side, front] = at.map((value) => value * this.unit * size);
      return {
        x: this.game.world.wrap(x + Math.cos(r) * side + Math.sin(r) * front),
        z: this.game.world.wrap(z - Math.sin(r) * side + Math.cos(r) * front),
        r
      };
    },
    // Cada parte que cae le saca un ataque y le deja otro
    swapAttacks({ loses, gains }) {
      const { attacks } = this.core.lair.config.boss;
      const at = attacks.indexOf(loses);
      if (at >= 0) attacks.splice(at, 1);
      if (['spiral', 'grid'].includes(gains)) attacks.push(gains);
    },
    fightFinal({ midway }) {
      const { game, core } = this;
      const { world } = game;
      const { data } = core;
      if (data.hp > 0) this.lastSpot = { x: data.x, z: data.z };
      this.wide = 0.5;
      this.watch = data; // la cámara se corre hacia ella: si no, media nave queda afuera
      this.parts.forEach((foe) => {
        foe.mesh.visible = foe.health > 0;
        foe.ring.scale.setScalar(4.2 + 0.5 * Math.sin(game.tick / 9));
      });
      const fallen = this.parts.filter(({ health }) => health <= 0);
      fallen.forEach((foe) => {
        const { part } = foe;
        this.broken.push(part.id);
        this.swapAttacks(part);
        const spot = foe.mesh.position.clone();
        game.createExplosion(spot, 18, 0xff7a2a);
        game.audioManager.playExplosion(2, spot);
        game.shedPieces(ShipFactory.tear(core.mesh, part.at.map((value) => (value * this.unit) / LAST_SCALE), LAST_REACH), core.mesh);
        core.scars.push(part.at.map((value) => (value * this.unit) / LAST_SCALE));
        data.action = core.attack = null;
        if (part.id === 'engine') data.speed = 0.1;
        game.showNotification(`Destruiste: ${part.name.toLowerCase()}`, true);
      });
      this.parts = this.parts.filter(({ health }) => health > 0);
      const left = this.parts.length;
      // Con partes en pie, el casco es un blanco chico: si no, taparía los tiros que van hacia ellas
      core.hitRadius = left ? 14 : 35;
      if (!left && core.guard) {
        core.guard = 0;
        core.isOpen = true;
        this.radio.cut(midway);
      }
      this.setGoal(left ? 'Rompe las partes de la darkship' : 'Destruye la darkship', left ? `Quedan ${left}` : '');
      if (left && game.tick % 40 === 0) {
        const [near] = [...this.parts].sort((a, b) => world.gap(a.data, this.here) - world.gap(b.data, this.here));
        if (near.data !== this.target) this.guide(near.data);
      } else if (!left && this.target !== data) this.guide(data);
      const has = (id) => this.broken.includes(id);
      const isFree = !data.action && !(data.emp > 0) && game.isTargetable();
      // Antena sana: pide ayuda. Rota: barre con rayos
      if (!has('radio') && --this.callIn <= 0) {
        this.callIn = 1500;
        if (this.alive.filter((foe) => !foe.part && foe !== core).length < 3) this.sendWave(3, this.here, null, 0, 'Trono Ion', { look: { template: IA_DRONE, scale: 1, name: 'Dron de la IA' } });
      }
      if (has('radio') && isFree && --this.beamIn <= 0) {
        this.beamIn = 430;
        this.sweepBeams();
      }
      // Sin motor ya no embiste: salta, como los blobs
      if (has('engine') && isFree && --this.jumpIn <= 0) {
        this.jumpIn = 640;
        this.jumpFinal();
      }
      this.updateBeams();
      if (this.leapIn > 0) this.landFinal();
      // El Enjambre y Rhea pelean de este lado: entre todos le sacan un tercio
      const prey = [...this.alive.filter((foe) => !foe.part && foe !== core), left ? this.parts[0] : core];
      this.moveSwarm(data, 84, prey, 0.0002);
      const { rhea } = this;
      const turn = game.tick / 110;
      rhea.go({ x: data.x + Math.cos(turn) * 96, z: data.z + Math.sin(turn) * 96 }, 1.6, 0.06);
      rhea.aim(data);
      if (game.tick % 26 === 0) {
        rhea.shoot(data, 0x7af6ff);
        const [target] = prey.slice(-1);
        world.hit(target.data.id, target.data.maxHp * 0.0002, 'rhea', { type: 'kinetic' });
      }
      if (data.hp > 0) return;
      this.phase = 3;
      this.time = 0;
      this.goal = null;
      this.clearBeams();
    },
    // Tres líneas que avisan y después queman
    sweepBeams() {
      const { game, core } = this;
      const { x, z } = core.data;
      const { world } = game;
      const aim = Math.atan2(world.wrap(this.here.x - x), world.wrap(this.here.z - z));
      game.audioManager.play('warn', { volume: 0.8, rate: 0.6 });
      core.attack = { kind: 'beams', until: game.tick + 150 };
      this.beams = [-0.34, 0, 0.34].map((shift, i) => {
        const angle = aim + shift;
        const lane = createArea(1, 0xff2a3a, 0.1, 'lane');
        lane.scale.set(10, 130, 1);
        lane.position.set(0, 0, 130);
        const mesh = new THREE.Group();
        mesh.add(lane);
        mesh.rotation.y = angle;
        const spot = game.near(core.data);
        mesh.position.set(spot.x, 1, spot.z);
        game.scene.add(mesh);
        return { mesh, lane, angle, x, z, wait: 80 + i * 14, life: 80 + i * 14 + 26 };
      });
    },
    updateBeams() {
      if (!this.beams?.length) return;
      const { game, core } = this;
      const { world } = game;
      this.beams = this.beams.filter((beam) => {
        beam.life--;
        beam.wait--;
        if (beam.wait > 0) beam.lane.material.opacity = 0.75 - 0.6 * (beam.wait / 108);
        else {
          if (beam.wait === 0) {
            const from = beam.mesh.position;
            const to = { x: from.x + Math.sin(beam.angle) * 260, y: 5, z: from.z + Math.cos(beam.angle) * 260 };
            game.flashBeam({ x: from.x, y: 5, z: from.z }, to, 0.42, 0xff3a4a, 16);
            game.audioManager.play('rail', { volume: 0.8, rate: 0.6 });
            const dx = world.wrap(this.here.x - beam.x);
            const dz = world.wrap(this.here.z - beam.z);
            const ahead = dx * Math.sin(beam.angle) + dz * Math.cos(beam.angle);
            const aside = Math.abs(dx * Math.cos(beam.angle) - dz * Math.sin(beam.angle));
            if (ahead > 0 && ahead < 260 && aside < 8 && game.landingState === 'none') game.damagePlayer(core.data.zoneDamage * 1.1 * game.threatOf(core), 'Barrido de la última darkship', 'energy');
          }
          beam.lane.material.opacity = Math.max(0, beam.life / 30);
        }
        if (beam.life > 0) return true;
        game.removeMesh(beam.mesh);
        return false;
      });
    },
    clearBeams() {
      (this.beams ?? []).forEach(({ mesh }) => this.game.removeMesh(mesh));
      this.beams = [];
    },
    jumpFinal() {
      const { game, core } = this;
      const { world } = game;
      const angle = Math.random() * Math.PI * 2;
      this.leapTo = { x: world.wrap(this.here.x + Math.cos(angle) * 12), z: world.wrap(this.here.z + Math.sin(angle) * 12) };
      if (world.isSafe(this.leapTo.x, this.leapTo.z)) return;
      this.leapIn = 110;
      core.attack = { kind: 'jumps', until: game.tick + 150 };
      game.audioManager.play('blink', { volume: 0.9, rate: 0.4 });
      game.handleWorldEvent({ e: 'zone', id: core.data.id, k: 'jump', ...this.leapTo, r: 46, t: 110, d: core.data.zoneDamage });
    },
    landFinal() {
      const { core } = this;
      this.leapIn--;
      const share = this.leapIn > 60 ? (this.leapIn - 60) / 50 : this.leapIn > 0 ? 0.02 : 1;
      core.mesh.scale.setScalar(LAST_SCALE * Math.max(0.02, share));
      core.data.cooldown = 60;
      if (this.leapIn > 0) return;
      Object.assign(core.data, { x: this.leapTo.x, z: this.leapTo.z, vx: 0, vz: 0 });
    },
    // Se apaga de a poco, a la vista
    breakFinal({ arrive }) {
      const { game, core, time } = this;
      const { mesh } = core;
      if (time === 1) {
        this.leapIn = 0;
        mesh.scale.setScalar(LAST_SCALE);
        this.wreck = game.near(this.lastSpot);
        this.watch = this.lastSpot;
        this.panFar = true;
        this.radio.cut(arrive);
        this.alive.forEach((foe) => (foe.data.hp = 0));
      }
      this.swarm.forEach((ship) => ship.drift());
      this.rhea.drift();
      if (time < 200) {
        mesh.visible = true;
        mesh.position.set(this.wreck.x, 5 - time / 40, this.wreck.z);
        mesh.rotation.y += 0.002;
        if (time % 14 === 0) {
          const spot = mesh.position.clone().add(new THREE.Vector3((Math.random() - 0.5) * 95, 0, (Math.random() - 0.5) * 95));
          game.createExplosion(spot, 9 + Math.random() * 10, [0xff7a2a, 0xff3a4a, 0xffd06a][time % 3]);
          game.audioManager.playExplosion(1.2, spot);
          if (time % 42 === 0) game.shedPieces(ShipFactory.wear(mesh, 1), mesh);
        }
        return;
      }
      if (time === 200) {
        mesh.visible = false;
        game.createExplosion(new THREE.Vector3(this.wreck.x, 5, this.wreck.z), 60, 0xffd06a);
        game.flashArea(this.wreck, 120, 0xffe0b0, 80);
        game.audioManager.playExplosion(3, mesh.position);
        game.audioManager.director?.won();
      }
      if (time < 380) return;
      this.watch = null;
      this.panFar = false;
      this.broken = null;
      const { station } = game.world;
      this.leave(this.rhea, { x: station.x, z: station.z }, 500);
      this.swarm.forEach((ship) => this.leave(ship, { x: ship.x + 600, z: ship.z - 300 }, 300));
      this.next();
    }
  })
);
