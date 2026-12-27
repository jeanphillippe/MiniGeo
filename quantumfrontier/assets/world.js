/*
 * Quantum Frontier: mundo compartido
 * Sistemas, planetas, enemigos y jefes. No dibuja nada: solo hace las cuentas.
 * En modo solo lo corre el navegador; en cooperativo lo corre el Worker, que importa este mismo archivo.
 * Un paso = 1/60 s. Las distancias están en unidades del juego.
 */
(function () {
  const SAFE_RADIUS = 60; // dentro de este radio, alrededor del sol, los enemigos no atacan
  const RESPAWN = 180 * 60; // la guardia de un planeta vuelve a los 3 minutos
  const BOSS_RESPAWN = 600 * 60; // el jefe, a los 10
  const ORBIT = 0;
  const ATTACK = 1;
  const RETREAT = 2;
  const ORBIT_SPEED = 0.2; // unidades por paso, igual para todos los planetas

  // Tipos de daño y clases de nave: cada clase es débil a uno y resiste otro
  const DAMAGE_TYPES = {
    kinetic: { name: 'Cinético', color: 0xffe08a },
    energy: { name: 'Energía', color: 0x5cc8ff },
    corrosive: { name: 'Corrosivo', color: 0x8dff5a }
  };
  const TYPE_LIST = Object.keys(DAMAGE_TYPES);
  const CLASSES = {
    light: { name: 'Ligera', weak: 'kinetic', resists: 'corrosive' },
    shielded: { name: 'Escudada', weak: 'energy', resists: 'kinetic' },
    armored: { name: 'Blindada', weak: 'corrosive', resists: 'energy' }
  };
  function effectiveness(cls, type) {
    if (CLASSES[cls].weak === type) return 1.5;
    return CLASSES[cls].resists === type ? 0.7 : 1;
  }
  // Daño continuo: cada impacto suma una carga que se descarga en DOT_TICKS pasos
  const DOT_TICKS = 180;
  const DOT_STACKS = { kinetic: 3, energy: 6, corrosive: 10 };

  // Tipos de nave enemiga, a nivel 1. scrap: chatarra que suelta
  const TYPE_FIELDS = ['ship', 'name', 'cls', 'hp', 'speed', 'weapon', 'range', 'score', 'scrap'];
  const guard = (...values) => Object.fromEntries(TYPE_FIELDS.map((field, i) => [field, values[i]]));
  const TYPES = {
    f: guard('fighter', 'Caza', 'light', 30, 0.4, 'rapid', 40, 100, 4),
    s: guard('scout', 'Explorador', 'light', 40, 0.6, 'burst', 45, 150, 6),
    i: guard('interceptor', 'Interceptor', 'shielded', 50, 0.5, 'burst', 40, 150, 6),
    p: guard('purplediamond', 'Diamante Púrpura', 'shielded', 60, 0.5, 'burst', 40, 150, 7),
    d: guard('doradito', 'Doradito', 'armored', 50, 0.55, 'burst', 40, 150, 6),
    h: guard('heavy', 'Pesado', 'armored', 110, 0.3, 'heavy', 45, 200, 10)
  };
  const COOLDOWN = { rapid: 60, burst: 180, heavy: 130 };
  const BOSS = { hp: 1100, speed: 0.35, range: 65, score: 2000, scrap: 80, shotEvery: 110, attackEvery: 260 };

  // Ataques especiales. Cada jefe usa solo los de su lista
  const ATTACKS = {
    charge: { name: 'Embestida', tip: 'Se detiene y apunta: sal de su línea' },
    spiral: { name: 'Espiral', tip: 'Dispara en espiral: toma distancia' },
    summon: { name: 'Refuerzos', tip: 'Llama a parte de su guardia' },
    mortar: { name: 'Mortero', tip: 'Los proyectiles caen donde está la marca' },
    storm: { name: 'Tormenta', tip: 'Los rayos caen en las marcas violetas' }
  };
  const CHARGE_WINDUP = 55;

  // guards: una letra de TYPES por nave
  const planet = (name, radius, distance, start, guards, boss) => ({ name, radius, distance, start, guards, boss });
  // reward: arma que deja el jefe
  const boss = (name, ship, cls, reward, attacks) => ({ name, ship, cls, reward, attacks });

  // Planetas de adentro hacia afuera. level: peligro del primero; sube de a uno
  const SYSTEMS = {
    helios: {
      name: 'Helios',
      detail: 'Mundos mineros tomados por mercenarios',
      level: 1,
      mapRadius: 620,
      planets: [
        planet('Asteria Prime', 18, 110, 0, 'ffffff', boss('Capataz Oxidado', 'heavy', 'armored', 2, ['charge'])),
        planet(
          'Helion IV',
          25,
          190,
          1.9,
          'ppffii',
          boss('Comandante Mercenario', 'interceptor', 'shielded', 3, ['summon'])
        ),
        planet('Glacialis', 15, 265, 3.6, 'ssffii', boss('Centinela de Hielo', 'scout', 'light', 6, ['spiral'])),
        planet('Pyrrhos', 25, 340, 0.8, 'ddddiih', boss('Guardián de la Forja', 'fighter', 'armored', 4, ['mortar'])),
        planet(
          'Aridus',
          20,
          420,
          5,
          'ppppsshh',
          boss('Cazador de las Dunas', 'doradito', 'light', 7, ['charge', 'summon'])
        ),
        planet(
          'Tempest Major',
          35,
          520,
          2.7,
          'ddddiiiihh',
          boss('Señor de la Tormenta', 'purplediamond', 'shielded', 5, ['storm', 'spiral'])
        )
      ]
    },
    nyx: {
      name: 'Nyx',
      detail: 'Bosques de hongos y océanos sin luz',
      level: 6,
      mapRadius: 520,
      planets: [
        planet('Micelia', 24, 125, 2.4, 'ssssff', boss('Tejedora de Esporas', 'scout', 'light', 17, ['summon'])),
        planet('Fungaria', 20, 215, 0.4, 'ddddss', boss('Coloso de Ocre', 'heavy', 'armored', 9, ['charge', 'mortar'])),
        planet(
          'Nidaria',
          28,
          310,
          4.2,
          'ssssddhh',
          boss('Madre del Nido', 'purplediamond', 'light', 19, ['summon', 'spiral'])
        ),
        planet(
          'Abisal',
          32,
          415,
          1.3,
          'iiiipphh',
          boss('Vigía del Abismo', 'interceptor', 'shielded', 13, ['spiral', 'charge'])
        )
      ]
    },
    keth: {
      name: 'Keth',
      detail: 'Un cinturón de rocas y ruinas armadas',
      level: 9,
      mapRadius: 560,
      planets: [
        planet(
          'Keth Menor',
          16,
          130,
          5.2,
          'iiiiffff',
          boss('Contramaestre Keth', 'interceptor', 'shielded', 14, ['charge', 'summon'])
        ),
        planet(
          'Obelia',
          26,
          225,
          3.1,
          'ppppddd',
          boss('Portadora del Faro', 'purplediamond', 'shielded', 11, ['storm'])
        ),
        planet(
          'Ankhara',
          30,
          330,
          1.1,
          'hhhhddpp',
          boss('Arquitecto', 'doradito', 'armored', 10, ['mortar', 'summon'])
        ),
        planet(
          'Draxis',
          34,
          450,
          4.5,
          'hhhhiiiipp',
          boss('Almirante Draxis', 'heavy', 'armored', 22, ['charge', 'spiral', 'mortar'])
        )
      ]
    }
  };
  // Estación de cada sistema: quieta, dentro de la zona segura
  const STATION = { name: 'Estación', radius: 7, x: 30, z: -30 };

  const round = (n) => Math.round(n * 100) / 100;
  const systemOf = (planetName) =>
    Object.keys(SYSTEMS).find((id) => SYSTEMS[id].planets.some((item) => item.name === planetName));

  class World {
    constructor(systemId = 'helios') {
      this.id = Object.hasOwn(SYSTEMS, systemId) ? systemId : 'helios';
      this.system = SYSTEMS[this.id];
      this.mapRadius = this.system.mapRadius;
      this.ticks = 0;
      this.events = [];
      this.enemies = [];
      this.planets = this.system.planets.map((config, index) => ({
        config,
        index,
        level: this.system.level + index,
        x: 0,
        z: 0,
        respawnIn: 0,
        bossIn: 0
      }));
      this.planets.forEach((planet) => {
        const { level } = planet;
        [...planet.config.guards].forEach((type, slot, all) => {
          const stats = TYPES[type];
          this.addEnemy(planet, {
            ...stats,
            type,
            hp: Math.round(stats.hp * (1 + 0.35 * (level - 1))),
            shotDamage: Math.round((stats.weapon === 'heavy' ? 40 : 15) * (1 + 0.2 * (level - 1))),
            score: stats.score * level,
            scrap: stats.scrap * level,
            angle: (slot * Math.PI * 2) / all.length,
            orbit: planet.config.radius + 8,
            spin: 0.008
          });
        });
      });
      // Los jefes van al final: así los números de las guardias no cambian
      this.planets.forEach((planet) => {
        const { level, config } = planet;
        planet.boss = this.addEnemy(planet, {
          boss: true,
          type: 'boss',
          ship: config.boss.ship,
          name: config.boss.name,
          cls: config.boss.cls,
          hp: Math.round(BOSS.hp * (1 + 0.5 * (level - 1))),
          speed: BOSS.speed,
          range: BOSS.range,
          weapon: 'boss',
          shotDamage: Math.round(20 * (1 + 0.2 * (level - 1))),
          zoneDamage: Math.round(120 * (1 + 0.2 * (level - 1))),
          score: BOSS.score * level,
          scrap: BOSS.scrap * level,
          angle: 0,
          orbit: config.radius + 14,
          spin: 0.004
        });
        planet.boss.hp = 0; // aparece al caer la guardia
      });
      this.updateOrbits();
    }

    addEnemy(planet, props) {
      const enemy = {
        id: this.enemies.length,
        planet,
        level: planet.level,
        boss: false,
        maxHp: props.hp,
        baseHp: props.hp,
        x: 0,
        z: 0,
        r: 0,
        state: ORBIT,
        cooldown: 0,
        burst: 0,
        attackIn: 0,
        attackTurn: 0,
        action: null,
        emp: 0,
        dots: [],
        fx: 0, // para dibujar: 1 paralizado, 2 quemado, 4 con ácido
        hitBy: new Set(),
        players: 1,
        sent: '',
        ...props
      };
      this.enemies.push(enemy);
      return enemy;
    }

    // Nivel de peligro según la distancia al sol: 0 en la zona segura
    dangerAt(r) {
      if (r < SAFE_RADIUS) return 0;
      const { planets, level } = this.system;
      for (let i = 0; i < planets.length - 1; i++) {
        if (r < (planets[i].distance + planets[i + 1].distance) / 2) return level + i;
      }
      return level + planets.length - 1;
    }

    takeEvents() {
      const events = this.events;
      this.events = [];
      return events;
    }

    // Planetas y naves en patrulla dependen solo del tiempo: en cooperativo no hace falta enviarlos
    updateOrbits() {
      this.planets.forEach((planet) => {
        const { distance, start } = planet.config;
        const angle = start + (ORBIT_SPEED / distance) * this.ticks;
        planet.x = Math.cos(angle) * distance;
        planet.z = Math.sin(angle) * distance;
      });
      this.enemies.forEach((enemy) => {
        if (enemy.state !== ORBIT) return;
        const home = this.home(enemy);
        enemy.x = home.x;
        enemy.z = home.z;
        enemy.r = -home.angle;
      });
    }
    home(enemy) {
      const angle = enemy.angle + enemy.spin * this.ticks;
      return {
        angle,
        x: enemy.planet.x + Math.cos(angle) * enemy.orbit,
        z: enemy.planet.z + Math.sin(angle) * enemy.orbit
      };
    }

    // targets: [{ id, x, z, active }]. active es falso si está aterrizado, camuflado o destruido
    step(targets) {
      this.ticks++;
      this.updateOrbits();
      const active = targets.filter((t) => t.active && Math.hypot(t.x, t.z) > SAFE_RADIUS);
      this.enemies.forEach((enemy) => {
        if (enemy.hp > 0) this.stepDots(enemy);
        if (enemy.hp > 0) this.stepEnemy(enemy, active);
        enemy.fx = this.statusOf(enemy);
      });
      this.planets.forEach((planet) => this.stepPlanet(planet, targets));
    }

    stepPlanet(planet, targets) {
      if (planet.bossIn > 0) planet.bossIn--;
      // Al volver a modo solo tras una desconexión no se sabe cuánto faltaba: se cuenta de nuevo
      if (planet.respawnIn === 0 && this.ticks % 60 < 1 && this.guards(planet).some((guard) => guard.hp <= 0)) {
        planet.respawnIn = RESPAWN;
      }
      if (planet.respawnIn > 0) {
        planet.respawnIn--;
        if (planet.respawnIn === 0) {
          const watched = targets.some((t) => Math.hypot(t.x - planet.x, t.z - planet.z) < 100);
          if (watched || planet.boss.hp > 0) planet.respawnIn = 300;
          else this.guards(planet).forEach((guard) => this.revive(guard));
        }
      }
    }
    guards(planet) {
      return this.enemies.filter((enemy) => enemy.planet === planet && !enemy.boss);
    }
    revive(enemy, hp = enemy.baseHp, maxHp = hp) {
      enemy.maxHp = maxHp;
      enemy.hp = hp;
      enemy.state = ORBIT;
      enemy.emp = 0;
      enemy.burst = 0;
      enemy.action = null;
      enemy.dots = [];
      enemy.hitBy.clear();
    }

    stepDots(enemy) {
      if (!enemy.dots.length) return;
      let total = 0;
      enemy.dots = enemy.dots.filter((dot) => {
        total += dot.perTick;
        return --dot.left > 0;
      });
      this.applyDamage(enemy, total);
    }
    statusOf(enemy) {
      if (enemy.hp <= 0) return 0;
      const has = (type) => enemy.dots.some((dot) => dot.type === type);
      return (enemy.emp > 0 ? 1 : 0) | (has('energy') ? 2 : 0) | (has('corrosive') ? 4 : 0);
    }

    stepEnemy(enemy, targets) {
      if (enemy.emp > 0) {
        enemy.emp--;
        return;
      }
      let target = null;
      let distance = Infinity;
      targets.forEach((t) => {
        const d = Math.hypot(t.x - enemy.x, t.z - enemy.z);
        if (d < distance) {
          target = t;
          distance = d;
        }
      });
      const fromHome = Math.hypot(enemy.x - enemy.planet.x, enemy.z - enemy.planet.z);
      if (distance < enemy.range * (enemy.state === RETREAT ? 0.8 : 1)) enemy.state = ATTACK;
      if (enemy.state === ATTACK && (distance > enemy.range * 2.5 || fromHome > (enemy.boss ? 110 : 160))) {
        enemy.state = RETREAT;
        enemy.action = null;
      }
      if (enemy.state === ATTACK) this.stepAttack(enemy, target, distance);
      else if (enemy.state === RETREAT) this.stepRetreat(enemy);
      else if (enemy.boss && enemy.hp < enemy.maxHp) enemy.hp = Math.min(enemy.maxHp, enemy.hp + 0.2);
    }

    stepAttack(enemy, target, distance) {
      if (enemy.action) {
        this.stepAction(enemy, target);
        return;
      }
      const near = enemy.boss ? 22 : 6;
      let dx = (target.x - enemy.x) / (distance || 1);
      let dz = (target.z - enemy.z) / (distance || 1);
      const aim = Math.atan2(dx, dz);
      let speed = Math.min(enemy.speed, Math.max(0, distance - near * 0.7));
      if (distance <= near) {
        // Muy cerca: gira alrededor del objetivo
        [dx, dz] = [-dz, dx];
        speed = enemy.speed * 0.7;
      }
      // Separación entre naves de la misma guardia
      this.enemies.forEach((other) => {
        if (other === enemy || other.hp <= 0 || other.planet !== enemy.planet) return;
        const ox = enemy.x - other.x;
        const oz = enemy.z - other.z;
        const d = Math.hypot(ox, oz);
        if (d >= 12 || d === 0) return;
        const push = Math.max(0.3, ((12 - d) / 12) * 2);
        dx += (ox / d) * push;
        dz += (oz / d) * push;
      });
      const length = Math.hypot(dx, dz) || 1;
      enemy.x += (dx / length) * speed;
      enemy.z += (dz / length) * speed;
      enemy.r = aim;
      this.keepOutside(enemy);

      enemy.cooldown--;
      if (enemy.boss) this.stepBoss(enemy, target, aim);
      else if (enemy.burst > 0) {
        if (enemy.cooldown % 6 === 0) {
          enemy.burst--;
          this.shoot(enemy, aim);
        }
      } else if (enemy.cooldown <= 0 && distance < 32 && distance > 3) {
        this.shoot(enemy, aim);
        enemy.cooldown = COOLDOWN[enemy.weapon];
        if (enemy.weapon === 'burst') enemy.burst = 2;
      }
    }

    // Abanico de disparos y, cada tanto, el siguiente ataque de su lista
    stepBoss(boss, target, aim) {
      if (boss.cooldown <= 0) {
        for (let i = -2; i <= 2; i++) this.shoot(boss, aim + i * 0.16);
        boss.cooldown = BOSS.shotEvery;
      }
      if (--boss.attackIn > 0) return;
      boss.attackIn = BOSS.attackEvery;
      const { attacks } = boss.planet.config.boss;
      const kind = attacks[boss.attackTurn++ % attacks.length];
      const announce = (t, props) => this.events.push({ e: 'attack', id: boss.id, k: kind, t, ...props });
      if (kind === 'charge') {
        boss.action = { kind, t: 0, aim };
        announce(CHARGE_WINDUP, { a: round(aim) });
      } else if (kind === 'spiral') {
        boss.action = { kind, t: 0, aim };
        announce(150);
      } else if (kind === 'summon') {
        announce(60);
        const fallen = this.guards(boss.planet).filter((guard) => guard.hp <= 0);
        fallen.slice(0, 2).forEach((guard, i) => {
          this.revive(guard, Math.round(guard.baseHp * 0.7), guard.baseHp);
          guard.state = ATTACK;
          guard.x = boss.x + (i ? 10 : -10);
          guard.z = boss.z + 6;
          guard.cooldown = 60;
        });
      } else {
        // La primera marca va sobre el objetivo y las otras cerca. Caen de a una, para poder leerlas
        const count = kind === 'storm' ? 4 : 3;
        const every = kind === 'storm' ? 14 : 24;
        announce(100 + every * (count - 1));
        for (let i = 0; i < count; i++) {
          const angle = Math.random() * Math.PI * 2;
          const far = i === 0 ? 0 : 16 + Math.random() * 16;
          this.events.push({
            e: 'zone',
            id: boss.id,
            k: kind,
            x: round(target.x + Math.cos(angle) * far),
            z: round(target.z + Math.sin(angle) * far),
            r: 14,
            t: 100 + every * i,
            d: boss.zoneDamage
          });
        }
      }
    }
    // Ataques que duran varios pasos
    stepAction(boss, target) {
      const { action } = boss;
      action.t++;
      if (action.kind === 'charge') {
        boss.r = action.aim;
        if (action.t > CHARGE_WINDUP) {
          boss.x += Math.sin(action.aim) * 2;
          boss.z += Math.cos(action.aim) * 2;
          this.keepOutside(boss);
        }
        if (action.t >= CHARGE_WINDUP + 35) boss.action = null;
        return;
      }
      boss.r = Math.atan2(target.x - boss.x, target.z - boss.z);
      if (action.t > 30 && action.t % 7 === 0) {
        for (let arm = 0; arm < 3; arm++) this.shoot(boss, action.aim + action.t * 0.035 + (arm * Math.PI * 2) / 3);
      }
      if (action.t >= 150) boss.action = null;
    }

    shoot(enemy, angle) {
      this.events.push({
        e: 'shot',
        id: enemy.id,
        x: round(enemy.x),
        z: round(enemy.z),
        a: round(angle),
        d: enemy.shotDamage
      });
    }

    stepRetreat(enemy) {
      const home = this.home(enemy);
      const dx = home.x - enemy.x;
      const dz = home.z - enemy.z;
      const distance = Math.hypot(dx, dz);
      // Más rápido que su punto de patrulla, que se mueve con el planeta
      const speed = 0.3 + ORBIT_SPEED + enemy.spin * enemy.orbit;
      if (distance <= speed * 2) {
        enemy.state = ORBIT;
        return;
      }
      enemy.x += (dx / distance) * speed;
      enemy.z += (dz / distance) * speed;
      enemy.r = Math.atan2(dx, dz);
      this.keepOutside(enemy);
    }

    // Saca a la nave de los planetas, de la zona segura y de afuera del mapa
    keepOutside(enemy) {
      const push = (cx, cz, min) => {
        const dx = enemy.x - cx;
        const dz = enemy.z - cz;
        const d = Math.hypot(dx, dz) || 1;
        if (d >= min) return;
        enemy.x = cx + (dx / d) * min;
        enemy.z = cz + (dz / d) * min;
      };
      push(0, 0, SAFE_RADIUS);
      this.planets.forEach((planet) => push(planet.x, planet.z, planet.config.radius + (enemy.boss ? 8 : 2)));
      const r = Math.hypot(enemy.x, enemy.z);
      if (r > this.mapRadius) {
        enemy.x *= this.mapRadius / r;
        enemy.z *= this.mapRadius / r;
      }
    }

    // ---------- Acciones de los jugadores ----------
    // dot: daño continuo total que suma el impacto
    hit(id, damage, playerId, { type = 'kinetic', dot = 0, players = 1 } = {}) {
      const enemy = this.enemies[id];
      if (!enemy || enemy.hp <= 0 || !(damage >= 0)) return;
      const factor = effectiveness(enemy.cls, type);
      enemy.hitBy.add(playerId);
      enemy.players = players;
      enemy.state = ATTACK;
      if (dot > 0) {
        const same = enemy.dots.filter((item) => item.type === type);
        if (same.length >= DOT_STACKS[type]) enemy.dots.splice(enemy.dots.indexOf(same[0]), 1);
        enemy.dots.push({ type, perTick: (dot * factor) / DOT_TICKS, left: DOT_TICKS });
      }
      this.applyDamage(enemy, damage * factor);
    }
    applyDamage(enemy, damage) {
      enemy.hp -= damage;
      if (enemy.hp > 0) return;
      enemy.hp = 0;
      enemy.state = ORBIT;
      enemy.dots = [];
      enemy.action = null;
      this.events.push({ e: 'kill', id: enemy.id, x: round(enemy.x), z: round(enemy.z), who: [...enemy.hitBy] });
      const { planet } = enemy;
      planet.respawnIn = RESPAWN;
      if (enemy.boss) {
        planet.bossIn = BOSS_RESPAWN;
      } else if (planet.bossIn === 0 && planet.boss.hp <= 0 && this.guards(planet).every((guard) => guard.hp <= 0)) {
        // Con más jugadores en la sala, el jefe tiene más vida
        this.revive(planet.boss, Math.round(planet.boss.baseHp * (1 + 0.6 * (enemy.players - 1))));
        planet.boss.cooldown = 60;
        planet.boss.attackIn = 170;
        this.updateOrbits();
        this.events.push({ e: 'boss', id: planet.boss.id });
      }
    }
    // El pulso también corta el ataque que esté haciendo un jefe
    disable(id, ticks) {
      const enemy = this.enemies[id];
      if (!enemy || enemy.hp <= 0) return;
      enemy.emp = enemy.boss ? Math.round(ticks / 4) : ticks;
      enemy.action = null;
      if (enemy.state === ORBIT) enemy.state = RETREAT;
    }
    pull(id, x, z, amount) {
      const enemy = this.enemies[id];
      if (!enemy || enemy.hp <= 0 || enemy.boss) return;
      if (enemy.state === ORBIT) enemy.state = ATTACK;
      const dx = x - enemy.x;
      const dz = z - enemy.z;
      const d = Math.hypot(dx, dz);
      const move = Math.min(amount, d - 6);
      if (move <= 0) return;
      enemy.x += (dx / d) * move;
      enemy.z += (dz / d) * move;
      this.keepOutside(enemy);
    }

    // ---------- Red ----------
    // [id, vida, vida máxima, estado, efectos, x, z, rotación]. En patrulla no lleva posición
    pack(enemy) {
      const data = [enemy.id, Math.ceil(enemy.hp), enemy.maxHp, enemy.state, enemy.fx];
      if (enemy.state !== ORBIT) data.push(round(enemy.x), round(enemy.z), round(enemy.r));
      return data;
    }
    packAll() {
      return this.enemies.map((enemy) => this.pack(enemy));
    }
    // Solo lo que cambió desde el envío anterior
    packChanges() {
      const changes = [];
      this.enemies.forEach((enemy) => {
        const data = this.pack(enemy);
        const key = data.join();
        if (key === enemy.sent) return;
        enemy.sent = key;
        changes.push(data);
      });
      return changes;
    }
    unpack(list) {
      list.forEach(([id, hp, maxHp, state, fx, x, z, r]) => {
        const enemy = this.enemies[id];
        if (!enemy) return;
        Object.assign(enemy, { hp, maxHp, state, fx, emp: fx & 1 ? 60 : 0 });
        if (state !== ORBIT) Object.assign(enemy, { x, z, r });
      });
    }
  }

  globalThis.QFWorld = {
    World,
    SYSTEMS,
    STATION,
    SAFE_RADIUS,
    DAMAGE_TYPES,
    TYPE_LIST,
    CLASSES,
    ATTACKS,
    CHARGE_WINDUP,
    effectiveness,
    systemOf
  };
})();
