/*
 * Quantum Frontier: mundo compartido
 * Planetas, enemigos y jefes. No dibuja nada: solo hace las cuentas.
 * En modo solo lo corre el navegador; en cooperativo lo corre el Worker, que importa este mismo archivo.
 * Un paso = 1/60 s. Las distancias están en unidades del juego.
 */
(function () {
  const SAFE_RADIUS = 60; // dentro de este radio, alrededor del sol, los enemigos no atacan
  const MAP_RADIUS = 620;
  const RESPAWN = 180 * 60; // la guardia de un planeta vuelve a los 3 minutos
  const BOSS_RESPAWN = 600 * 60; // el jefe, a los 10
  const ORBIT = 0;
  const ATTACK = 1;
  const RETREAT = 2;

  // Tipos de nave enemiga, a nivel 1. scrap: chatarra que suelta
  const TYPES = {
    f: { ship: 'fighter', name: 'Caza', hp: 30, speed: 0.4, weapon: 'rapid', range: 40, score: 100, scrap: 4 },
    i: {
      ship: 'interceptor',
      name: 'Interceptor',
      hp: 50,
      speed: 0.5,
      weapon: 'burst',
      range: 40,
      score: 150,
      scrap: 6
    },
    s: { ship: 'scout', name: 'Explorador', hp: 40, speed: 0.6, weapon: 'burst', range: 45, score: 150, scrap: 6 },
    d: { ship: 'doradito', name: 'Doradito', hp: 50, speed: 0.55, weapon: 'burst', range: 40, score: 150, scrap: 6 },
    p: {
      ship: 'purplediamond',
      name: 'Diamante Púrpura',
      hp: 60,
      speed: 0.5,
      weapon: 'burst',
      range: 40,
      score: 150,
      scrap: 7
    },
    h: { ship: 'heavy', name: 'Pesado', hp: 110, speed: 0.3, weapon: 'heavy', range: 45, score: 200, scrap: 10 }
  };
  const COOLDOWN = { rapid: 60, burst: 180, heavy: 130 };
  const BOSS = { hp: 1100, speed: 0.35, range: 65, score: 2000, scrap: 80, shotEvery: 100, zoneEvery: 230 };

  // De adentro hacia afuera. guards: una letra de TYPES por nave. reward: arma que deja el jefe
  const PLANETS = [
    {
      name: 'Asteria Prime',
      radius: 18,
      distance: 110,
      start: 0,
      guards: 'ffffff',
      boss: { name: 'Capataz Oxidado', ship: 'heavy', reward: 2 }
    },
    {
      name: 'Helion IV',
      radius: 25,
      distance: 190,
      start: 1.9,
      guards: 'ppffii',
      boss: { name: 'Comandante Mercenario', ship: 'interceptor', reward: 3 }
    },
    {
      name: 'Glacialis',
      radius: 15,
      distance: 265,
      start: 3.6,
      guards: 'ssffii',
      boss: { name: 'Centinela de Hielo', ship: 'scout', reward: 6 }
    },
    {
      name: 'Pyrrhos',
      radius: 25,
      distance: 340,
      start: 0.8,
      guards: 'ddddiih',
      boss: { name: 'Guardián de la Forja', ship: 'fighter', reward: 4 }
    },
    {
      name: 'Aridus',
      radius: 20,
      distance: 420,
      start: 5,
      guards: 'ppppsshh',
      boss: { name: 'Cazador de las Dunas', ship: 'doradito', reward: 7 }
    },
    {
      name: 'Tempest Major',
      radius: 35,
      distance: 520,
      start: 2.7,
      guards: 'ddddiiiihh',
      boss: { name: 'Señor de la Tormenta', ship: 'purplediamond', reward: 5 }
    }
  ];
  const ORBIT_SPEED = 0.2; // unidades por paso, igual para todos los planetas

  const round = (n) => Math.round(n * 100) / 100;

  // Nivel de peligro según la distancia al sol: 0 en la zona segura, hasta 6 en el borde
  function zoneLevel(r) {
    if (r < SAFE_RADIUS) return 0;
    for (let i = 0; i < PLANETS.length - 1; i++) {
      if (r < (PLANETS[i].distance + PLANETS[i + 1].distance) / 2) return i + 1;
    }
    return PLANETS.length;
  }

  class World {
    constructor() {
      this.ticks = 0;
      this.events = [];
      this.enemies = [];
      this.planets = PLANETS.map((config, index) => ({ config, index, x: 0, z: 0, respawnIn: 0, bossIn: 0 }));
      this.planets.forEach((planet) => {
        const level = planet.index + 1;
        [...planet.config.guards].forEach((type, slot, all) => {
          const stats = TYPES[type];
          this.addEnemy(planet, {
            type,
            ship: stats.ship,
            name: stats.name,
            hp: Math.round(stats.hp * (1 + 0.35 * (level - 1))),
            speed: stats.speed,
            range: stats.range,
            weapon: stats.weapon,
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
        const level = planet.index + 1;
        planet.boss = this.addEnemy(planet, {
          boss: true,
          type: 'boss',
          ship: planet.config.boss.ship,
          name: planet.config.boss.name,
          hp: Math.round(BOSS.hp * (1 + 0.5 * (level - 1))),
          speed: BOSS.speed,
          range: BOSS.range,
          weapon: 'boss',
          shotDamage: Math.round(20 * (1 + 0.2 * (level - 1))),
          zoneDamage: Math.round(120 * (1 + 0.2 * (level - 1))),
          score: BOSS.score * level,
          scrap: BOSS.scrap * level,
          angle: 0,
          orbit: planet.config.radius + 14,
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
        level: planet.index + 1,
        boss: false,
        maxHp: props.hp,
        baseHp: props.hp,
        x: 0,
        z: 0,
        r: 0,
        state: ORBIT,
        cooldown: 0,
        burst: 0,
        zoneCooldown: 0,
        emp: 0,
        hitBy: new Set(),
        sent: '',
        ...props
      };
      this.enemies.push(enemy);
      return enemy;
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

    // targets: [{ id, x, z, active }]. active es falso si está aterrizado o destruido
    step(targets) {
      this.ticks++;
      this.updateOrbits();
      const active = targets.filter((t) => t.active && Math.hypot(t.x, t.z) > SAFE_RADIUS);
      this.enemies.forEach((enemy) => {
        if (enemy.hp > 0) this.stepEnemy(enemy, active);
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
    revive(enemy, hp = enemy.baseHp) {
      enemy.maxHp = hp;
      enemy.hp = hp;
      enemy.state = ORBIT;
      enemy.emp = 0;
      enemy.burst = 0;
      enemy.hitBy.clear();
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
      }
      if (enemy.state === ATTACK) this.stepAttack(enemy, target, distance);
      else if (enemy.state === RETREAT) this.stepRetreat(enemy);
      else if (enemy.boss && enemy.hp < enemy.maxHp) enemy.hp = Math.min(enemy.maxHp, enemy.hp + 0.2);
    }

    stepAttack(enemy, target, distance) {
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

    // Abanico de disparos y, cada tanto, zonas de daño avisadas con un círculo en el piso
    stepBoss(boss, target, aim) {
      if (boss.cooldown <= 0) {
        const count = boss.level > 3 ? 7 : 5;
        for (let i = 0; i < count; i++) this.shoot(boss, aim + (i - (count - 1) / 2) * 0.16);
        boss.cooldown = BOSS.shotEvery;
      }
      if (--boss.zoneCooldown > 0) return;
      boss.zoneCooldown = BOSS.zoneEvery;
      const zones = [{ x: target.x, z: target.z }];
      for (let i = 1; i < Math.min(5, boss.level); i++) {
        const angle = Math.random() * Math.PI * 2;
        const far = 18 + Math.random() * 16;
        zones.push({ x: target.x + Math.cos(angle) * far, z: target.z + Math.sin(angle) * far });
      }
      zones.forEach(({ x, z }) => {
        this.events.push({ e: 'zone', x: round(x), z: round(z), r: 13, t: 80, d: boss.zoneDamage });
      });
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
      if (r > MAP_RADIUS) {
        enemy.x *= MAP_RADIUS / r;
        enemy.z *= MAP_RADIUS / r;
      }
    }

    // ---------- Acciones de los jugadores ----------
    hit(id, damage, playerId, players = 1) {
      const enemy = this.enemies[id];
      if (!enemy || enemy.hp <= 0 || !(damage > 0)) return;
      enemy.hp -= damage;
      enemy.hitBy.add(playerId);
      if (enemy.state !== ATTACK) enemy.state = ATTACK;
      if (enemy.hp > 0) return;
      enemy.hp = 0;
      enemy.state = ORBIT;
      this.events.push({ e: 'kill', id, x: round(enemy.x), z: round(enemy.z), who: [...enemy.hitBy] });
      const { planet } = enemy;
      planet.respawnIn = RESPAWN;
      if (enemy.boss) {
        planet.bossIn = BOSS_RESPAWN;
      } else if (planet.bossIn === 0 && planet.boss.hp <= 0 && this.guards(planet).every((guard) => guard.hp <= 0)) {
        // Con más jugadores en la sala, el jefe tiene más vida
        this.revive(planet.boss, Math.round(planet.boss.baseHp * (1 + 0.6 * (players - 1))));
        planet.boss.cooldown = 60;
        planet.boss.zoneCooldown = 150;
        this.updateOrbits();
        this.events.push({ e: 'boss', id: planet.boss.id });
      }
    }
    disable(id, ticks) {
      const enemy = this.enemies[id];
      if (!enemy || enemy.hp <= 0) return;
      enemy.emp = enemy.boss ? Math.round(ticks / 4) : ticks;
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
    // [id, vida, vida máxima, estado, paralizado, x, z, rotación]. En patrulla no lleva posición
    pack(enemy) {
      const data = [enemy.id, Math.ceil(enemy.hp), enemy.maxHp, enemy.state, enemy.emp > 0 ? 1 : 0];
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
      list.forEach(([id, hp, maxHp, state, emp, x, z, r]) => {
        const enemy = this.enemies[id];
        if (!enemy) return;
        Object.assign(enemy, { hp, maxHp, state, emp });
        if (state !== ORBIT) Object.assign(enemy, { x, z, r });
      });
    }
  }

  globalThis.QFWorld = { World, PLANETS, TYPES, SAFE_RADIUS, MAP_RADIUS, zoneLevel };
})();
