/*
 * Quantum Frontier: mundo compartido
 * Sistemas, soles, planetas, estación con su patrulla, enemigos y jefes. No dibuja nada: solo hace las cuentas.
 * En modo solo lo corre el navegador; en cooperativo lo corre el Worker, que importa este mismo archivo.
 * Un paso = 1/60 s. Las distancias están en unidades del juego: una nave mide unas 6.
 * El mapa es un cuadrado sin bordes: quien sale por un lado entra por el opuesto (ver wrap).
 */
(function () {
  const SAFE_RADIUS = 120; // dentro de este radio, alrededor de la estación, los enemigos no atacan
  const ALERT_RADIUS = SAFE_RADIUS + 80; // la patrulla sale a buscar a los enemigos que llegan hasta acá
  const LEASH_RADIUS = SAFE_RADIUS + 70; // y vuelve si se aleja más que esto
  const RESPAWN = 180 * 60; // la guardia de un planeta vuelve a los 3 minutos
  const BOSS_RESPAWN = 600 * 60; // el jefe, a los 10
  // Un enemigo ataca a quien entra en su alcance y después lo persigue: abandona si queda a más de CHASE,
  // o si él mismo se alejó más de CHASE_LEASH de la superficie de su planeta
  const CHASE = 230;
  const CHASE_LEASH = 420;
  // El jefe de un planeta persigue a quien lo provoca por todo el mapa: se lo puede llevar hasta la estación.
  // home: hasta dónde pelea en su casa. Más lejos corre más, para no quedarse atrás. calm: pasos sin pelea antes de repararse
  const BOSS_HUNT = { home: 240, chase: 280, haste: 1.75, linger: 900, calm: 60 * 60 };
  // Con cuánta vida deja la patrulla de dispararle al jefe de un planeta: ayuda, pero no lo remata
  const PATROL_STOP = 0.35;
  const CHASE_SPEED = 1.35; // cuánto más rápido va mientras corre detrás de alguien
  const ORBIT = 0;
  const ATTACK = 1;
  const RETREAT = 2;
  const ORBIT_SPEED = 0.2; // unidades por paso, igual para todos los planetas
  // La cámara mira a 45 grados y achica lo vertical. Los cuerpos sólidos se miden como se ven en la pantalla:
  // así las naves chocan justo en el borde del planeta y las guardias giran alrededor del disco
  const TILT = Math.SQRT1_2;
  const seen = (dx, dz) => Math.hypot(dx, dz * TILT);

  // ---------- Niveles ----------
  // Cada nivel multiplica por POWER_STEP el daño, el casco y el escudo del piloto. Los enemigos crecen con FOE_STEP hasta FOE_PEAK,
  // el doble de rápido, y desde ahí al mismo ritmo que el piloto: la ventaja que sacan (edgeOf) llega a 1,6 y no sigue subiendo.
  // GEAR es lo que se espera que sumen el taller y los artefactos a esa altura
  const TOP_FOE = 100; // nivel máximo de planetas y enemigos
  const TOP_PILOT = 150;
  const POWER_STEP = 1.02;
  const FOE_STEP = 1.04;
  const FOE_PEAK = 25;
  const FOE_EASE = 60; // en el último sistema la ventaja afloja, hasta quedar a la par en nivel 100: ahí ya hay ácido, descargas y dos bandos
  const HULL_EDGE = 0.5; // parte de esa ventaja que va a la vida: que sean peligrosos antes que largos de derribar
  const BOSS_EDGE = 0.5; // y la que les toca a los jefes, en todo. 0: a la par del piloto
  const TITAN_EASE = 0.7; // los dos superjefes ya eran los más duros: se compensa que subir de nivel ahora ayude menos
  const GEAR = { hp: 0.2, damage: 0.045 }; // cuánto suma cada nivel a la vida y al daño enemigos, aparte de POWER_STEP
  const powerOf = (level) => POWER_STEP ** (level - 1);
  const edgeOf = (level) => (FOE_STEP / POWER_STEP) ** (Math.min(level, FOE_PEAK) - 1 - Math.max(0, level - FOE_EASE) * 0.6);
  const foeHp = (base, level, share = 1) => Math.round(base * powerOf(level) * edgeOf(level) ** share * (1 + (level - 1) * GEAR.hp));
  const foeDamage = (base, level, share = 1) => Math.round(base * powerOf(level) * edgeOf(level) ** share * (1 + (level - 1) * GEAR.damage));
  // Fiereza, de 0 a 1: los primeros planetas son para aprender y desde ahí los enemigos vuelan y apuntan cada vez mejor.
  // Se nota en stepAttack: adelantan el tiro a quien se mueve, disparan de más lejos y más seguido, van más rápido y rodean.
  const FIERCE = { from: 3, to: 30 };
  const fierceOf = (level) => Math.max(0, Math.min(1, (level - FIERCE.from) / (FIERCE.to - FIERCE.from)) - Math.max(0, level - FOE_EASE) * 0.01);
  const foeScrap = (base, level) => Math.round(base * (1 + (level - 1) * 0.22));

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
    storm: { name: 'Tormenta', tip: 'Los rayos caen en las marcas violetas' },
    grid: { name: 'Red iónica', tip: 'Un anillo de rayos te rodea: escapa entre dos marcas' },
    flood: { name: 'Marea ácida', tip: 'Donde cae queda ácido: no te quedes ahí' },
    jump: { name: 'Salto', tip: 'Aparece donde está la marca y dispara en círculo' },
    jumps: { name: 'Salto', tip: 'Cae donde está la marca: aléjate' }, // los dos últimos son de la última darkship (missions.js)
    beams: { name: 'Barrido', tip: 'Tres rayos: ponte entre las líneas' }
  };
  const CHARGE_WINDUP = 55;

  // Soles. crash y burn: parte de la vida total de la nave (casco y escudo) que quita el choque y cada segundo de calor.
  // heat: hasta dónde llega el calor, en radios. pull: gravedad. flare: segundos entre llamaradas
  const SUNS = {
    yellow: { name: 'Estrella amarilla', crash: 0.45, burn: 0.06, heat: 1.45 },
    orange: { name: 'Estrella naranja', crash: 0.4, burn: 0.05, heat: 1.4 },
    blue: { name: 'Gigante azul', crash: 0.6, burn: 0.1, heat: 1.65 },
    red: { name: 'Enana roja', crash: 0.35, burn: 0.08, heat: 1.4, flare: 9 },
    white: { name: 'Enana blanca', crash: 0.7, burn: 0.07, heat: 1.9, pull: 0.07 },
    green: { name: 'Estrella verde', crash: 0.55, burn: 0.09, heat: 1.5 }
  };
  const SHOT_SPEED = 1.5; // el de CONFIG.bullet.enemySpeed
  const SUN_SPEED = 0.05; // giran todos juntos alrededor del centro
  const sun = (kind, radius, distance = 0, start = 0) => ({ kind, radius, distance, start });

  // Patrulla de la estación: tres naves distintas. Son de la estación, nadie las puede destruir
  const PATROL = [
    { name: 'Centinela', orbit: 90, angle: 0, speed: 0.85, pace: 0.42, every: 22, damage: 9 },
    { name: 'Bastión', orbit: 90, angle: Math.PI, speed: 0.6, pace: 0.42, every: 55, damage: 30 },
    { name: 'Vigía', orbit: 62, angle: 1.4, speed: 1, pace: -0.5, every: 30, damage: 10 }
  ];

  // ---------- Lo propio de cada mapa ----------
  // Cada sistema suma algo nuevo (features, en SYSTEMS). Todo va lejos de las órbitas: en los bordes del mapa, que da la vuelta.
  // La esquina de arriba a la derecha queda libre: en el mapa ampliado la tapa el botón de cerrar.
  // haven: refugio, una segunda zona segura con dos naves de guardia y un mercado mejor que el del sistema
  // tanker: da vueltas alrededor del refugio. Aguanta mucho, no se repara mientras lo peleen y persigue de lejos: se lo puede
  //   llevar hasta la zona segura, entrar a recargar y volver a salir. escort: naves que llama con Refuerzos
  // holes: agujeros negros. blobs: cuántos salen. to: agujero con el que está unido. tide: por momentos atrae mucho más
  const HAVEN_PATROL = [
    { name: 'Guardia', orbit: 84, angle: 0.6, speed: 0.8, pace: 0.4, every: 26, damage: 10 },
    { name: 'Guardia', orbit: 84, angle: 0.6 + Math.PI, speed: 0.8, pace: 0.4, every: 26, damage: 10 }
  ];
  const TANKER = { hp: 2.2, speed: 0.34, range: 85, route: 330, chase: 270, leash: 780, linger: 1500, calm: 3 * 60 * 60, respawn: 15 * 60 * 60, scrap: 260 };
  // El blob casi no avanza: llega saltando. jumpTime: pasos entre la marca y la caída, para poder salir. jumpEvery: descanso entre saltos.
  // Caer encima es lo que duele: dos seguidas derriban a un piloto parejo. Los disparos son lentos y pocos
  const BLOB = { hp: 520, speed: 0.17, range: 105, orbit: 88, chase: 260, leash: 400, respawn: 5 * 60 * 60, scrap: 60, jumpEvery: 95, jumpTime: 72, splash: 15 };
  // crash: parte de la vida total que cuesta caer. reach: hasta dónde atrae, en radios. pull: gravedad en el borde
  const HOLE = { radius: 26, reach: 10, pull: 0.17, crash: 0.35, slip: 0.08, tide: 24 };

  // guards: una letra de TYPES por nave
  const planet = (name, radius, distance, start, guards, boss) => ({ name, radius, distance, start, guards, boss });
  // reward: arma que deja el jefe
  const boss = (name, ship, cls, reward, attacks) => ({ name, ship, cls, reward, attacks });
  // roams: está afuera desde el principio, sin esperar a que caiga su guardia, y vuela sin una ruta fija (wander)
  const roaming = (item) => ({ ...item, roams: true });
  // Civilizaciones en guerra. type: el daño que hacen (qué provoca en la nave está en quantumfrontier.js).
  // cls: la clase de todas sus naves. El ácido arruina las máquinas del Dominio y la energía quema a los Sarn:
  // el arma de cada bando es la que sirve contra el otro
  const SIDES = {
    ion: { name: 'Dominio Ion', type: 'energy', cls: 'armored' },
    sarn: { name: 'Enjambre Sarn', type: 'corrosive', cls: 'shielded' }
  };
  // look: la clase que tenía esa nave antes de pertenecer a un bando. De ahí sale su forma (ENEMY_TEMPLATES, en ships.js)
  const sideOf = (side, { cls }) => (side ? { side, look: cls, cls: SIDES[side].cls } : {});
  // Planeta de un bando: gira alrededor de su sol
  const held = (side, around, item) => ({ ...item, side, around });
  const titan = (item) => ({ ...item, titan: true }); // superjefe

  // Planetas de adentro hacia afuera. levels: peligro de cada uno. El primero define el color de fondo (art.js).
  // Los niveles marcan el ritmo de la historia: los planetas de los capítulos (SAGA, en story.js) suben de a poco, para poder jugarlos
  // seguidos sin pasar por los opcionales, que suman experiencia, armas y chatarra pero no hacen falta
  // half: medio lado del mapa. station: [distancia al centro, ángulo], entre la órbita del primer planeta y la del segundo.
  // suns: los sistemas fáciles tienen uno solo. Los dos más difíciles, Keth y Vharok, tienen más.
  // fire: tipo de daño que hacen sus naves (en Vharok depende del bando).
  // chart: lugar en el mapa estelar, de 0 a 1: [en pantalla vertical, en pantalla ancha]. needs: sistemas cuya historia hay que terminar para que se abra la ruta (saga.js).
  // gated: solo se llega desde los sistemas de needs. front: dos flotas que pelean entre ellas en el centro
  const SYSTEMS = {
    helios: {
      name: 'Helios',
      detail: 'Mundos mineros tomados por los secuestradores',
      levels: [1, 3, 6, 10, 12, 16],
      half: 1950,
      chart: [[0.2, 0.86], [0.09, 0.8]],
      fire: 'kinetic',
      needs: [],
      suns: [sun('yellow', 80)],
      station: [510, -0.75],
      planets: [
        planet('Asteria Prime', 38, 290, 0, 'ffffff', boss('Capataz Oxidado', 'heavy', 'armored', 2, ['charge'])),
        planet(
          'Helion IV',
          52,
          740,
          1.9,
          'ppffii',
          boss('Comandante Mercenario', 'interceptor', 'shielded', 3, ['summon'])
        ),
        planet('Glacialis', 34, 920, 3.6, 'ssffii', boss('Centinela de Hielo', 'scout', 'light', 6, ['spiral'])),
        planet('Pyrrhos', 54, 1100, 0.8, 'ddddiih', boss('Guardián de la Forja', 'fighter', 'armored', 4, ['mortar'])),
        planet(
          'Aridus',
          44,
          1290,
          5,
          'ppppsshh',
          boss('Cazador de las Dunas', 'doradito', 'light', 7, ['charge', 'summon'])
        ),
        planet(
          'Tempest Major',
          80,
          1510,
          2.7,
          'ddddiiiihh',
          boss('Señor de la Tormenta', 'purplediamond', 'shielded', 5, ['storm', 'spiral'])
        )
      ]
    },
    nyx: {
      name: 'Nyx',
      detail: 'Bosques de hongos y océanos sin luz',
      levels: [10, 14, 23, 19],
      half: 1600,
      chart: [[0.45, 0.65], [0.3, 0.5]],
      fire: 'corrosive',
      needs: ['helios'],
      suns: [sun('blue', 78)],
      station: [520, 2.5],
      features: {
        haven: { name: 'Refugio Nyx', at: [-1240, -1240] },
        tanker: { name: 'Tanker', level: 18, cls: 'armored', attacks: ['mortar', 'charge'] }
      },
      planets: [
        planet('Micelia', 50, 290, 2.4, 'ssssff', boss('Tejedora de Esporas', 'scout', 'light', 17, ['summon'])),
        planet('Fungaria', 44, 740, 0.4, 'ddddss', boss('Coloso de Ocre', 'heavy', 'armored', 9, ['charge', 'mortar'])),
        planet(
          'Nidaria',
          60,
          950,
          4.2,
          'ssssddhh',
          boss('Madre del Nido', 'purplediamond', 'light', 19, ['summon', 'spiral'])
        ),
        planet(
          'Abisal',
          70,
          1190,
          1.3,
          'iiiipphh',
          boss('Vigía del Abismo', 'interceptor', 'shielded', 13, ['spiral', 'charge'])
        )
      ]
    },
    keth: {
      name: 'Keth',
      detail: 'Los hangares de los secuestradores',
      levels: [44, 52, 49, 56],
      half: 1700,
      chart: [[0.24, 0.42], [0.52, 0.86]],
      fire: 'kinetic',
      needs: ['vesper'],
      suns: [sun('orange', 58, 70), sun('white', 20, 130, 2.1), sun('red', 28, 140, 4.2)],
      station: [575, 0.6],
      features: {
        haven: { name: 'Refugio Keth', at: [-1330, -1330] },
        tanker: { name: 'Tanker blindado', level: 55, cls: 'armored', attacks: ['summon', 'mortar', 'charge'], escort: 'hhii' },
        holes: [{ at: [1350, 1350], level: 58, blobs: 2 }]
      },
      planets: [
        planet(
          'Keth Menor',
          36,
          360,
          5.2,
          'iiiiffff',
          boss('Contramaestre Keth', 'interceptor', 'shielded', 14, ['charge', 'summon'])
        ),
        planet(
          'Obelia',
          56,
          810,
          3.1,
          'ppppddd',
          boss('Portadora del Faro', 'purplediamond', 'shielded', 11, ['storm'])
        ),
        planet(
          'Ankhara',
          64,
          1040,
          1.1,
          'hhhhddpp',
          boss('Arquitecto', 'doradito', 'armored', 10, ['mortar', 'summon'])
        ),
        planet(
          'Draxis',
          76,
          1290,
          4.5,
          'hhhhiiiipp',
          boss('Almirante Draxis', 'heavy', 'armored', 22, ['charge', 'spiral', 'mortar'])
        )
      ]
    },
    lyra: {
      name: 'Lyra',
      detail: 'Cristales que guardan sonidos',
      levels: [24, 29, 37],
      half: 1500,
      chart: [[0.77, 0.59], [0.47, 0.16]],
      fire: 'energy',
      needs: ['nyx'],
      suns: [sun('white', 36)],
      station: [540, -2.3],
      features: { holes: [{ at: [1190, 1190], level: 34, blobs: 2 }] },
      planets: [
        planet('Coralia', 44, 310, 4, 'ssssii', boss('Farera Coral', 'scout', 'light', 26, ['spiral', 'summon'])),
        planet('Sonara', 54, 770, 1.6, 'iiiidd', boss('Eco Mayor', 'interceptor', 'shielded', 27, ['storm', 'charge'])),
        planet(
          'Vitrea',
          62,
          1010,
          5.5,
          'ppppddh',
          boss('Cartógrafo de Vidrio', 'purplediamond', 'shielded', 28, ['spiral', 'mortar'])
        )
      ]
    },
    vesper: {
      name: 'Vesper',
      detail: 'Laboratorios donde siempre atardece',
      levels: [37, 34, 40],
      half: 1550,
      chart: [[0.86, 0.36], [0.71, 0.32]],
      fire: 'corrosive',
      needs: ['lyra'],
      suns: [sun('red', 66)],
      station: [560, 3.6],
      features: {
        holes: [
          { at: [1240, 1240], level: 42, blobs: 1, to: 1 },
          { at: [-1410, -260], level: 42, blobs: 1, to: 0 }
        ]
      },
      planets: [
        planet('Castra', 48, 330, 0.7, 'hhssss', boss('Custodio de Castra', 'heavy', 'armored', 29, ['mortar', 'summon'])),
        planet('Nimbra', 58, 800, 3.4, 'iiiippd', boss('Doctora Nimbra', 'purplediamond', 'shielded', 30, ['storm', 'spiral'])),
        planet(
          'Ocaso',
          70,
          1060,
          5,
          'hhhppppd',
          boss('Instructor Varo', 'interceptor', 'light', 31, ['charge', 'spiral', 'summon'])
        )
      ]
    },
    vharok: {
      name: 'Vharok',
      detail: 'Dos ejércitos en guerra',
      levels: [72, 74, 80, 80, 100, 62], // la historia empieza por Matriz Sarn
      half: 2000,
      chart: [[0.58, 0.13], [0.91, 0.6]],
      needs: ['keth'],
      gated: true,
      still: true, // los soles no giran: cada bando tiene su lado del mapa
      suns: [sun('blue', 70, 1000, Math.PI), sun('green', 64, 1000, 0)],
      station: [1100, Math.PI / 2],
      features: {
        haven: { name: 'Refugio Vharok', at: [0, -1180] },
        tanker: { name: 'Tanker de guerra', level: 82, cls: 'armored', attacks: ['summon', 'grid', 'mortar', 'charge'], escort: 'hhiipp' },
        holes: [{ at: [1840, 1700], level: 86, blobs: 3, tide: true }]
      },
      front: { away: 75, orbit: 24, guards: 'iipph', level: 70 },
      planets: [
        held('ion', 0, planet('Voltaria', 42, 270, 0.5, 'iiiipp', boss('Heraldo Ion', 'interceptor', 'armored', 32, ['storm', 'charge']))),
        held('sarn', 1, planet('Marjal', 42, 270, 3.4, 'ssssdd', boss('Rastrero Sarn', 'doradito', 'shielded', 33, ['flood', 'charge']))),
        held('ion', 0, planet('Galvan', 52, 510, 3.9, 'iiiipphh', boss('Carcelera Galvan', 'purplediamond', 'armored', 34, ['grid', 'spiral']))),
        held('sarn', 1, planet('Bilis', 52, 510, 0.6, 'ssssddhh', boss('Nodriza Bilis', 'scout', 'shielded', 35, ['flood', 'summon']))),
        held(
          'ion',
          0,
          planet(
            'Trono Ion',
            74,
            770,
            2,
            'iiiipppphh',
            titan(boss('Arconte Ion', 'purplediamond', 'armored', 36, ['grid', 'spiral', 'storm', 'charge']))
          )
        ),
        held(
          'sarn',
          1,
          planet(
            'Matriz Sarn',
            74,
            770,
            5.2,
            'ssssddddhh',
            roaming(titan(boss('Reina Sarn', 'scout', 'shielded', 37, ['flood', 'summon', 'spiral', 'charge'])))
          )
        )
      ]
    }
  };
  const planetLevel = (system, index) => Math.min(TOP_FOE, system.levels[index]);
  // Cuántos planetas liberó en un sistema
  const freedIn = (id, conquered) => SYSTEMS[id].planets.filter(({ name }) => conquered.includes(name)).length;
  const STATION = { name: 'Estación', radius: 30 };

  const round = (n) => Math.round(n * 100) / 100;
  const systemOf = (planetName) =>
    Object.keys(SYSTEMS).find((id) => SYSTEMS[id].planets.some((item) => item.name === planetName));

  // Mapas de los modos entre jugadores: no salen en el mapa estelar. Sin soles ni planetas; la estación queda del otro lado de las paredes
  // walls: tramos [x1, z1, x2, z2] que destruyen al tocarlos. spawns: dónde sale cada equipo. like: de qué sistema toma la música
  const box = (w, h) => [[-w, -h, w, -h], [w, -h, w, h], [w, h, -w, h], [-w, h, -w, -h]];
  const ARENAS = {
    dm: {
      name: 'Arena',
      detail: 'Dos equipos',
      like: 'keth',
      levels: [56],
      half: 700,
      suns: [],
      planets: [],
      station: [690, Math.PI / 2],
      size: { half: [230, 250] },
      walls: [
        ...box(230, 250),
        // Iguales para los dos equipos: cada tramo tiene su reflejo del otro lado
        [-110, -90, -110, 20],
        [110, 90, 110, -20],
        [-40, -150, 50, -150],
        [40, 150, -50, 150],
        [-45, -35, 45, 35],
        [-190, 110, -130, 110],
        [190, -110, 130, -110]
      ],
      spawns: [
        [[0, -215], [-70, -215], [70, -215]],
        [[0, 215], [70, 215], [-70, 215]]
      ]
    },
    // Oleada: espacio abierto que da la vuelta. open: sin estación, patrulla ni zona segura
    wave: { name: 'Oleada', detail: 'Todos contra las olas', like: 'vharok', levels: [12], half: 420, open: true, suns: [], planets: [], station: [0, 0] }
  };

  // ---------- Oleada ----------
  // Las olas salen de cuentas sin azar: el servidor avisa el número y cada navegador arma las mismas naves.
  // from y climb: nivel de la primera ola y cuánto suben. Pasado el nivel 100, cada ola multiplica la vida por hp y el daño por hurt.
  // together: cuántas naves hay a la vez con un jugador; las demás esperan su turno. far: a qué distancia aparecen
  const WAVE = { from: 72, climb: 3, hp: 1.14, hurt: 1.19, together: 9, most: 16, far: 165, rest: 14 * 60, first: 5 * 60, soon: 3 * 60, every: 15 };
  const WAVE_THEMES = ['helios', 'nyx', 'lyra', 'vesper', 'keth', 'vharok']; // cada cinco olas cambian las naves, y la quinta trae un jefe
  const WAVE_SHIPS = 'ffsifdspfhidpshdhp'; // las últimas de la lista aparecen en olas más altas
  const waveBosses = (theme) => SYSTEMS[theme].planets.filter(({ side }) => side !== 'sarn').map((item) => item.boss);

  class World {
    constructor(systemId = 'helios') {
      this.id = Object.hasOwn(SYSTEMS, systemId) || Object.hasOwn(ARENAS, systemId) ? systemId : 'helios';
      this.system = SYSTEMS[this.id] ?? ARENAS[this.id];
      this.tune = this.system.like ?? this.id; // de qué sistema es la música
      this.half = this.system.half;
      this.ticks = 0;
      this.events = [];
      this.trails = new Map(); // por dónde vienen los jugadores, para adelantarles el tiro
      this.enemies = [];
      this.suns = this.system.suns.map((config) => ({ ...SUNS[config.kind], ...config, x: 0, z: 0, flaring: 0 }));
      const [away, side] = this.system.station;
      this.station = { x: Math.cos(side) * away, z: Math.sin(side) * away };
      const { haven, tanker, holes = [] } = this.system.features ?? {};
      this.haven = haven ? { x: haven.at[0], z: haven.at[1], name: haven.name } : null;
      this.havens = this.system.open ? [] : [this.station, this.haven].filter(Boolean); // zonas seguras
      this.holes = holes.map((config) => ({ ...HOLE, ...config, x: config.at[0], z: config.at[1], surge: 0 }));
      const guardians = this.system.open ? [] : [...PATROL.map((config) => [config, this.station]), ...(haven ? HAVEN_PATROL.map((config) => [config, this.haven]) : [])];
      this.patrol = guardians.map(([config, base], id) => ({
        ...config,
        id,
        base,
        damage: foeHp(config.damage, this.system.levels[0]),
        x: 0,
        z: 0,
        r: 0,
        state: ORBIT,
        cooldown: 0,
        sent: ''
      }));
      this.shots = []; // disparos entre naves del sistema: { id, damage, at, by, type }
      this.planets = this.system.planets.map((config, index) => ({
        config,
        index,
        level: planetLevel(this.system, index),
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
            hp: foeHp(stats.hp, level, HULL_EDGE),
            shotDamage: foeDamage(stats.weapon === 'heavy' ? 40 : 15, level),
            score: stats.score * level,
            scrap: foeScrap(stats.scrap, level),
            angle: (slot * Math.PI * 2) / all.length,
            orbit: planet.config.radius + 10,
            spin: 0.32 / (planet.config.radius + 10),
            ...sideOf(planet.config.side, stats)
          });
        });
      });
      // Los jefes van al final: así los números de las guardias no cambian
      this.planets.forEach((planet) => {
        const { level, config } = planet;
        const isTitan = Boolean(config.boss.titan);
        const ease = isTitan ? TITAN_EASE : 1;
        planet.boss = this.addEnemy(planet, {
          boss: true,
          titan: isTitan,
          raging: false, // el superjefe acelera cuando le queda la mitad de la vida
          side: config.side,
          type: 'boss',
          ship: config.boss.ship,
          name: config.boss.name,
          cls: config.boss.cls,
          hp: Math.round(foeHp(BOSS.hp, level, BOSS_EDGE) * (isTitan ? 3 : 1) * ease),
          speed: BOSS.speed,
          range: isTitan ? 90 : BOSS.range,
          weapon: 'boss',
          shotDamage: Math.round(foeDamage(20, level, BOSS_EDGE) * ease),
          zoneDamage: Math.round(foeDamage(120, level, BOSS_EDGE) * ease),
          score: BOSS.score * level * (isTitan ? 5 : 1),
          scrap: foeScrap(BOSS.scrap, level) * (isTitan ? 3 : 1),
          angle: 0,
          orbit: config.radius + (isTitan ? 30 : 18),
          spin: 0.2 / (config.radius + 18)
        });
        if (!config.boss.roams) planet.boss.hp = 0; // aparece al caer la guardia
      });
      this.fronts = this.system.front ? this.createFronts(this.system.front) : [];
      // Van al final por lo mismo: los números de los demás no cambian
      this.lairs = [...this.holes.map((hole) => this.createNest(hole)), ...(tanker ? [this.createTanker(tanker)] : [])];
      this.updateOrbits();
    }

    // ---------- Oleada ----------
    startRun(players = 1) {
      this.run = { n: 0, players, left: WAVE.first, isResting: true };
    }
    // Ya eligieron todos: la próxima ola llega antes
    hurry() {
      if (this.run?.isResting) this.run.left = Math.min(this.run.left, WAVE.soon);
    }
    startWave(n, players) {
      const stage = Math.floor((n - 1) / 5);
      const theme = WAVE_THEMES[stage % WAVE_THEMES.length];
      const isBoss = n % 5 === 0;
      const climbed = WAVE.from + (n - 1) * WAVE.climb;
      const level = Math.min(TOP_FOE, climbed);
      const over = Math.max(0, climbed - TOP_FOE) / WAVE.climb;
      const [tough, hurt] = [WAVE.hp ** over, WAVE.hurt ** over];
      const crowd = 1 + 0.5 * (players - 1);
      const bosses = waveBosses(theme);
      const chief = isBoss ? bosses[(Math.floor(stage / WAVE_THEMES.length) + (stage % 2)) % bosses.length] : null;
      const side = theme === 'vharok' ? 'ion' : undefined;
      this.wave = n;
      this.theme = theme;
      this.fire = SYSTEMS[theme].fire;
      this.enemies = [];
      this.den = { config: { name: `Ola ${n}`, radius: 0, boss: chief }, level, x: 0, z: 0 };
      const add = (props) => Object.assign(this.addEnemy(this.den, { angle: 0, orbit: 10, spin: 0, wave: true, ...props }), { hp: 0, waiting: true });
      if (chief) {
        const ease = chief.titan ? TITAN_EASE : 1;
        add({
          boss: true,
          titan: Boolean(chief.titan),
          raging: false,
          side,
          type: 'boss',
          ship: chief.ship,
          name: chief.name,
          cls: chief.cls,
          hp: Math.round(foeHp(BOSS.hp, level, BOSS_EDGE) * (chief.titan ? 2 : 1) * ease * tough * (1 + 0.6 * (players - 1))),
          speed: BOSS.speed,
          range: chief.titan ? 90 : BOSS.range,
          weapon: 'boss',
          shotDamage: Math.round(foeDamage(20, level, BOSS_EDGE) * ease * hurt),
          zoneDamage: Math.round(foeDamage(120, level, BOSS_EDGE) * ease * hurt),
          score: 0,
          scrap: 0
        });
      }
      const blobs = n > 5 && n % 5 === 3 ? Math.min(4, 1 + Math.floor(n / 10)) : 0;
      for (let i = 0; i < blobs; i++) {
        add({
          rogue: 'blob',
          name: 'Blob',
          ship: 'scout',
          cls: ['shielded', 'light', 'armored'][i % 3],
          type: 'blob',
          hp: Math.round(foeHp(BLOB.hp, level, HULL_EDGE) * tough),
          speed: BLOB.speed,
          range: BLOB.range,
          weapon: 'burst',
          shotDamage: Math.round(foeDamage(9, level) * hurt),
          zoneDamage: Math.round(foeDamage(58, level) * hurt),
          score: 0,
          scrap: 0
        });
      }
      const known = Math.min(WAVE_SHIPS.length, 3 + n);
      const count = Math.round(Math.min(18, 4 + n * 0.8) * crowd * (isBoss ? 0.5 : 1));
      for (let i = 0; i < count; i++) {
        const type = WAVE_SHIPS[(i * 7 + n * 3) % known];
        const stats = TYPES[type];
        add({
          ...stats,
          type,
          hp: Math.round(foeHp(stats.hp, level, HULL_EDGE) * tough),
          shotDamage: Math.round(foeDamage(stats.weapon === 'heavy' ? 40 : 15, level) * hurt),
          score: 0,
          scrap: 0,
          ...sideOf(side, stats)
        });
      }
    }
    // Descanso, ola, descanso. Las naves entran de a poco, lejos de los jugadores
    stepRun(targets) {
      const { run } = this;
      if (run.isResting) {
        if (--run.left > 0) return;
        run.isResting = false;
        run.n++;
        this.startWave(run.n, run.players);
        this.events.push({ e: 'wave', n: run.n, p: run.players });
      }
      const alive = this.enemies.filter(({ hp }) => hp > 0).length;
      const waiting = this.enemies.filter((enemy) => enemy.waiting);
      if (!alive && !waiting.length) {
        Object.assign(run, { isResting: true, left: WAVE.rest });
        this.events.push({ e: 'cleared', n: run.n, left: run.left, b: run.n % 5 === 0 ? 1 : 0 });
        return;
      }
      const here = targets.filter(({ active }) => active);
      const room = Math.min(WAVE.most, WAVE.together + 2 * (run.players - 1));
      if (!waiting.length || alive >= room || !here.length || this.ticks % WAVE.every) return;
      const [enemy] = waiting;
      const { x, z } = here[enemy.id % here.length];
      const angle = enemy.id * 2.4 + run.n;
      enemy.waiting = false;
      this.revive(enemy);
      Object.assign(enemy, { state: ATTACK, x: this.wrap(x + Math.cos(angle) * WAVE.far), z: this.wrap(z + (Math.sin(angle) * WAVE.far) / TILT), cooldown: 60, attackIn: 170 });
      if (enemy.boss) this.events.push({ e: 'boss', id: enemy.id });
    }

    // Los blobs giran alrededor de su agujero. Un planeta de mentira hace de punto de reunión, igual que en createFronts
    createNest(hole) {
      const { level } = hole;
      const nest = { config: { name: 'Agujero negro', radius: 0 }, level, x: hole.x, z: hole.z, hole };
      nest.ships = Array.from({ length: hole.blobs }, (_, slot) =>
        this.addEnemy(nest, {
          rogue: 'blob',
          name: 'Blob',
          ship: 'scout',
          cls: ['shielded', 'light', 'armored'][slot % 3],
          type: 'blob',
          hp: foeHp(BLOB.hp, level, HULL_EDGE),
          speed: BLOB.speed,
          range: BLOB.range,
          weapon: 'burst',
          shotDamage: foeDamage(9, level),
          zoneDamage: foeDamage(58, level),
          score: 800 * level,
          scrap: foeScrap(BLOB.scrap, level),
          angle: (slot * Math.PI * 2) / hole.blobs,
          orbit: BLOB.orbit,
          spin: 0.22 / BLOB.orbit
        })
      );
      return nest;
    }
    createTanker({ name, level, cls, attacks, escort = '' }) {
      const { x, z } = this.haven;
      const lair = { config: { name, radius: 0, boss: { name, attacks } }, level, x, z };
      const tanker = this.addEnemy(lair, {
        boss: true,
        rogue: 'tanker',
        titan: false,
        raging: false,
        type: 'boss',
        ship: 'heavy',
        name,
        cls,
        hp: Math.round(foeHp(BOSS.hp, level, BOSS_EDGE) * TANKER.hp),
        speed: TANKER.speed,
        range: TANKER.range,
        weapon: 'boss',
        shotDamage: foeDamage(36, level, BOSS_EDGE),
        zoneDamage: foeDamage(130, level, BOSS_EDGE),
        score: 3000 * level,
        scrap: foeScrap(TANKER.scrap, level),
        angle: 0,
        orbit: TANKER.route,
        spin: 0.13 / TANKER.route
      });
      // La escolta no vuela con él: aparece cuando pide refuerzos
      [...escort].forEach((type) => {
        const stats = TYPES[type];
        this.addEnemy(lair, {
          ...stats,
          rogue: 'escort',
          type,
          hp: foeHp(stats.hp, level, HULL_EDGE),
          shotDamage: foeDamage(stats.weapon === 'heavy' ? 40 : 15, level),
          score: stats.score * level,
          scrap: foeScrap(stats.scrap, level),
          angle: 0,
          orbit: TANKER.route,
          spin: 0.13 / TANKER.route
        }).hp = 0;
      });
      lair.ships = [tanker];
      return lair;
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
        vx: 0, // con qué velocidad viene: dobla y frena de a poco
        vz: 0,
        fierce: fierceOf(planet.level),
        ...props
      };
      this.enemies.push(enemy);
      return enemy;
    }

    // Las dos flotas del centro. Cada una usa un planeta de mentira, sin tamaño, como punto de reunión
    createFronts({ away, orbit, guards, level }) {
      return Object.keys(SIDES).map((side, i) => {
        const way = i ? 1 : -1;
        const front = { config: { name: `Frente ${SIDES[side].name}`, radius: 0 }, level, x: way * away, z: 0, way, fallen: [] };
        front.ships = [...guards].map((letter, slot, all) => {
          // El Enjambre usa las naves blindadas y ligeras; el Dominio, las escudadas
          const type = side === 'ion' ? letter : { i: 's', p: 'd', h: 'h' }[letter];
          const stats = TYPES[type];
          return this.addEnemy(front, {
            ...stats,
            type,
            hp: foeHp(stats.hp, level, HULL_EDGE),
            shotDamage: foeDamage(stats.weapon === 'heavy' ? 40 : 15, level),
            score: stats.score * level,
            scrap: foeScrap(stats.scrap, level),
            angle: (slot * Math.PI * 2) / all.length,
            orbit,
            spin: 0.012,
            ...sideOf(side, stats),
            front: true
          });
        });
        return front;
      });
    }

    isSafe(x, z) {
      return this.havens.some((base) => this.gap(base, { x, z }) < SAFE_RADIUS);
    }
    // Distancia por el camino más corto, que puede cruzar el borde del mapa
    gap(a, b) {
      return Math.hypot(this.wrap(b.x - a.x), this.wrap(b.z - a.z));
    }
    // Lleva una coordenada, o la diferencia entre dos, adentro del mapa. Con una diferencia da el camino más corto
    wrap(value) {
      const side = this.half * 2;
      return ((((value + this.half) % side) + side) % side) - this.half;
    }

    // Nivel de peligro: el de un agujero negro o un Tanker si está cerca y, si no, el del planeta con la órbita más cercana. 0 en las zonas seguras
    dangerAt(x, z) {
      if (this.isSafe(x, z)) return 0;
      const lair = this.lairs.find((item) => this.gap(item, { x, z }) < (item.hole ? HOLE.radius * HOLE.reach : TANKER.route + 90));
      if (lair) return lair.level;
      let nearest = Infinity;
      let [level] = this.system.levels;
      this.planets.forEach((planet) => {
        const { x: ox, z: oz } = this.pivot(planet);
        const away = Math.abs(Math.hypot(x - ox, z - oz) - planet.config.distance);
        if (away < nearest) [nearest, level] = [away, planet.level];
      });
      return level;
    }
    // Alrededor de qué gira un planeta: el centro del sistema o el sol de su bando
    pivot({ config }) {
      return config.around === undefined ? { x: 0, z: 0 } : this.suns[config.around];
    }

    takeEvents() {
      const events = this.events;
      this.events = [];
      return events;
    }

    // Soles, planetas y naves en patrulla dependen solo del tiempo: en cooperativo no hace falta enviarlos
    updateOrbits() {
      this.suns.forEach((sun) => {
        const angle = sun.start + (this.system.still ? 0 : (SUN_SPEED / 100) * this.ticks);
        sun.x = Math.cos(angle) * sun.distance;
        sun.z = Math.sin(angle) * sun.distance;
        // Llamarada: crece y se apaga en el último tercio de cada ciclo
        const cycle = sun.flare ? (this.ticks / 60 / sun.flare) % 1 : 0;
        sun.flaring = cycle > 0.66 ? Math.sin(((cycle - 0.66) / 0.34) * Math.PI) : 0;
      });
      // Marea: el agujero se enciende y atrae mucho más durante unos segundos
      this.holes.forEach((hole) => {
        const cycle = hole.tide ? (this.ticks / 60 / HOLE.tide) % 1 : 0;
        hole.surge = cycle > 0.68 ? Math.sin(((cycle - 0.68) / 0.32) * Math.PI) : 0;
      });
      this.planets.forEach((planet) => {
        const { distance, start } = planet.config;
        const angle = start + (ORBIT_SPEED / distance) * this.ticks;
        const { x, z } = this.pivot(planet);
        planet.x = x + Math.cos(angle) * distance + (planet.shift?.x ?? 0);
        planet.z = z + Math.sin(angle) * distance + (planet.shift?.z ?? 0); // shift: solo en el tutorial (saga.js)
      });
      this.enemies.forEach((enemy) => {
        if (enemy.state !== ORBIT) return;
        const home = this.home(enemy);
        enemy.x = home.x;
        enemy.z = home.z;
        enemy.r = home.r;
      });
      this.patrol.forEach((ship) => {
        if (ship.state === ORBIT) Object.assign(ship, this.post(ship));
      });
    }
    // Lugar que le toca a una guardia: un círculo alrededor del planeta, tal como se lo ve
    home(enemy) {
      if (enemy.boss && enemy.planet.config.boss?.roams) return this.wander(enemy);
      const angle = enemy.angle + enemy.spin * this.ticks;
      return {
        x: enemy.planet.x + Math.cos(angle) * enemy.orbit,
        z: enemy.planet.z + (Math.sin(angle) * enemy.orbit) / TILT,
        r: Math.atan2(-Math.sin(angle), Math.cos(angle) / TILT)
      };
    }
    // La Reina busca a su cría: se acerca, se aleja y a veces vuelve sobre sus pasos, siempre por afuera de la ruta de su guardia.
    // Sale solo del tiempo, igual que las órbitas: así en una sala todos la ven en el mismo lugar
    wander({ planet, angle }) {
      const spot = (t) => {
        const turn = angle + t / 1900 + 0.75 * Math.sin(t / 890) + 0.3 * Math.sin(t / 370 + 1);
        const away = planet.config.radius + 82 + 30 * Math.sin(t / 660 + 2) + 14 * Math.sin(t / 270);
        return { x: Math.cos(turn) * away, z: (Math.sin(turn) * away) / TILT };
      };
      const now = spot(this.ticks);
      const next = spot(this.ticks + 12);
      return { x: planet.x + now.x, z: planet.z + now.z, r: Math.atan2(next.x - now.x, next.z - now.z) };
    }
    // Lugar que le toca a una nave de la patrulla
    post(ship) {
      const angle = ship.angle + (ship.pace / ship.orbit) * this.ticks;
      const way = Math.sign(ship.pace);
      return {
        x: ship.base.x + Math.cos(angle) * ship.orbit,
        z: ship.base.z + Math.sin(angle) * ship.orbit,
        r: Math.atan2(-Math.sin(angle) * way, Math.cos(angle) * way)
      };
    }

    // targets: [{ id, x, z, active, friend }]. active es falso si está aterrizado, camuflado o destruido. friend: bando que no lo ataca
    step(targets) {
      this.ticks++;
      this.updateOrbits();
      targets.forEach((t) => this.track(t));
      const active = targets.filter((t) => t.active && !this.isSafe(t.x, t.z));
      // Los enemigos también pelean con la patrulla que los persigue
      this.patrol.forEach((ship) => {
        if (ship.state === ATTACK) active.push(ship);
      });
      this.enemies.forEach((enemy) => {
        if (enemy.local) return; // los de la historia los mueve saga.js
        if (enemy.hp > 0) this.stepDots(enemy);
        if (enemy.hp > 0) this.stepEnemy(enemy, enemy.front ? this.foesOf(enemy, active) : active);
        enemy.fx = this.statusOf(enemy);
      });
      this.stepPatrol();
      this.stepShots();
      this.planets.forEach((planet) => this.stepPlanet(planet, targets));
      this.stepFronts(targets);
      this.stepLairs();
      if (this.run) this.stepRun(targets);
    }
    // Vuelven solos: los blobs salen otra vez del agujero
    stepLairs() {
      this.lairs.forEach(({ ships }) => {
        ships.forEach((ship) => {
          if (ship.hp > 0) return;
          ship.backIn = (ship.backIn ?? RESPAWN) - 1;
          if (ship.backIn > 0) return;
          this.revive(ship);
          ship.linger = 0;
          if (ship.rogue !== 'blob') return;
          ship.state = RETREAT;
          Object.assign(ship, { x: ship.planet.x, z: ship.planet.z });
        });
      });
    }

    // Velocidad de un jugador. En el servidor su posición llega cada varios pasos: se mide entre una y otra
    track(target) {
      const trail = this.trails.get(target.id);
      if (!trail || this.ticks < trail.tick) {
        this.trails.set(target.id, { x: target.x, z: target.z, tick: this.ticks, vx: 0, vz: 0 });
        return;
      }
      const steps = this.ticks - trail.tick;
      const dx = this.wrap(target.x - trail.x);
      const dz = this.wrap(target.z - trail.z);
      const moved = Math.hypot(dx, dz);
      if (moved > 0.001 && steps > 0) {
        const isJump = moved / steps > 5; // reapareció o usó un salto
        const mix = steps > 3 ? 0.6 : 0.15;
        trail.vx += ((isJump ? 0 : dx / steps) - trail.vx) * mix;
        trail.vz += ((isJump ? 0 : dz / steps) - trail.vz) * mix;
        Object.assign(trail, { x: target.x, z: target.z, tick: this.ticks });
      } else if (steps > 30) trail.vx = trail.vz = 0;
      target.vx = trail.vx;
      target.vz = trail.vz;
    }

    // La batalla del centro solo corre cuando hay alguien cerca para verla
    stepFronts(targets) {
      if (!this.fronts.length || this.ticks % 60 >= 1) return;
      this.isBattle = targets.some((t) => Math.hypot(this.wrap(t.x), this.wrap(t.z)) < 420);
      this.fronts.forEach((front) => {
        front.ships.forEach((ship) => {
          if (ship.hp > 0) return;
          ship.backIn = (ship.backIn ?? 14) - 1;
          if (ship.backIn > 0) return;
          ship.backIn = 14; // segundos hasta el reemplazo, que llega desde su lado
          this.revive(ship);
          ship.state = RETREAT;
          ship.x = front.x + front.way * 260;
          ship.z = (Math.random() - 0.5) * 160;
        });
      });
    }
    foesOf(ship, active) {
      if (!this.isBattle) return active;
      const rivals = this.enemies.filter((other) => other.front && other.side !== ship.side && other.hp > 0);
      return active.concat(rivals);
    }

    // Va contra los enemigos que persiguen a alguien hasta la estación y no se aleja de ella
    stepPatrol() {
      const intruders = this.enemies.filter(({ hp }) => hp > 0);
      this.patrol.forEach((ship) => {
        let prey = null;
        let distance = Infinity;
        intruders.forEach((enemy) => {
          if (this.gap(ship.base, enemy) >= (enemy.state === ORBIT ? SAFE_RADIUS + 20 : ALERT_RADIUS)) return;
          const d = this.gap(ship, enemy);
          if (d < distance) [prey, distance] = [enemy, d];
        });
        const away = this.gap(ship.base, ship);
        if (ship.state === RETREAT && away > SAFE_RADIUS) prey = null; // primero vuelve a la zona segura
        if (prey && away < LEASH_RADIUS) ship.state = ATTACK;
        else if (ship.state === ATTACK) ship.state = RETREAT;
        if (ship.cooldown > 0) ship.cooldown--;
        if (ship.state === ATTACK) this.stepPursuit(ship, prey, distance);
        else if (ship.state === RETREAT) this.stepReturn(ship);
      });
    }
    // Disparos entre naves del sistema: el daño llega cuando llega el proyectil
    stepShots() {
      this.shots = this.shots.filter((shot) => {
        if (shot.at > this.ticks) return true;
        if (!this.enemies[shot.id]) return false;
        const { players, boss, rogue } = this.enemies[shot.id];
        if (shot.by === 'patrol' && boss && !rogue && this.enemies[shot.id].hp < this.enemies[shot.id].maxHp * PATROL_STOP) return false;
        this.hit(shot.id, boss || rogue ? shot.damage * 0.25 : shot.damage, shot.by, { type: shot.type, players });
        return false;
      });
    }
    stepPursuit(ship, prey, distance) {
      let dx = this.wrap(prey.x - ship.x) / (distance || 1);
      let dz = this.wrap(prey.z - ship.z) / (distance || 1);
      const aim = Math.atan2(dx, dz);
      const near = 20 + ship.id * 4;
      if (distance < near) [dx, dz] = ship.id % 2 ? [-dz, dx] : [dz, -dx]; // cerca, gira alrededor
      this.patrol.forEach((other) => {
        const d = Math.hypot(ship.x - other.x, ship.z - other.z);
        if (other === ship || d >= 14 || d === 0) return;
        dx += ((ship.x - other.x) / d) * 0.8;
        dz += ((ship.z - other.z) / d) * 0.8;
      });
      const length = Math.hypot(dx, dz) || 1;
      ship.x += (dx / length) * ship.speed;
      ship.z += (dz / length) * ship.speed;
      ship.r = aim;
      this.keepOffBodies(ship, 4);
      if (ship.cooldown > 0 || distance > 48) return;
      ship.cooldown = ship.every;
      this.shots.push({ id: prey.id, damage: ship.damage, at: this.ticks + Math.round(distance / 2), by: 'patrol' });
      this.events.push({ e: 'patrol', id: ship.id, x: round(ship.x), z: round(ship.z), a: round(aim) });
    }
    stepReturn(ship) {
      const post = this.post(ship);
      const dx = this.wrap(post.x - ship.x);
      const dz = this.wrap(post.z - ship.z);
      const distance = Math.hypot(dx, dz);
      const speed = ship.speed + Math.abs(ship.pace);
      if (distance <= speed * 2) {
        ship.state = ORBIT;
        return;
      }
      ship.x += (dx / distance) * speed;
      ship.z += (dz / distance) * speed;
      ship.r = Math.atan2(dx, dz);
      this.keepOffBodies(ship, 4);
    }

    stepPlanet(planet, targets) {
      if (planet.bossIn > 0) planet.bossIn--;
      if (planet.config.boss.roams && planet.bossIn === 0 && planet.boss.hp <= 0) this.revive(planet.boss);
      // Al volver a modo solo tras una desconexión no se sabe cuánto faltaba: se cuenta de nuevo
      if (planet.respawnIn === 0 && this.ticks % 60 < 1 && this.guards(planet).some((guard) => guard.hp <= 0)) {
        planet.respawnIn = RESPAWN;
      }
      if (planet.respawnIn > 0) {
        planet.respawnIn--;
        if (planet.respawnIn === 0) {
          const watched = targets.some((t) => this.gap(planet, t) < planet.config.radius * 1.5 + 70);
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
      enemy.vx = enemy.vz = 0;
      enemy.linger = enemy.calm = 0;
      enemy.isAway = false;
      enemy.emp = 0;
      enemy.burst = 0;
      enemy.action = null;
      enemy.dots = [];
      enemy.raging = false;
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
      // A los grandes la patrulla no los distrae si no hay un jugador cerca: esperan un rato y se vuelven
      const isHunter = enemy.boss && !targets.some((t) => t.base === undefined && this.gap(enemy, t) < BOSS_HUNT.chase);
      targets.forEach((t) => {
        if ((isHunter && t.base) || (t.friend && t.friend === enemy.side)) return;
        const d = this.gap(enemy, t);
        if (d < distance) {
          target = t;
          distance = d;
        }
      });
      const { planet } = enemy;
      const fromHome = seen(this.wrap(enemy.x - planet.x), this.wrap(enemy.z - planet.z));
      const own = enemy.rogue === 'blob' ? BLOB : enemy.rogue ? TANKER : null;
      const chase = own?.chase ?? (enemy.boss ? BOSS_HUNT.chase : CHASE);
      const leash = planet.config.radius + (own?.leash ?? (enemy.boss ? Infinity : CHASE_LEASH));
      const sight = target?.planet ? CHASE : enemy.range + 35 * enemy.fierce; // las flotas en guerra se ven de lejos
      if (distance < sight * (enemy.state === RETREAT ? 0.8 : 1) && fromHome < leash * 0.8) enemy.state = ATTACK;
      if (enemy.state === ATTACK && (distance > chase || fromHome > leash)) {
        enemy.state = RETREAT;
        enemy.action = null;
      }
      if (enemy.wave && target) enemy.state = ATTACK; // en una ola no hay dónde esconderse
      if (enemy.boss) this.watchBoss(enemy, enemy.rogue ? TANKER : BOSS_HUNT, fromHome > leash);
      enemy.isAway = enemy.boss && !enemy.wave && !enemy.rogue && fromHome > planet.config.radius + BOSS_HUNT.home;
      if (enemy.state === ATTACK && enemy.rogue === 'blob') this.stepBlob(enemy, target, distance);
      else if (enemy.state === ATTACK) this.stepAttack(enemy, target, distance);
      else if (enemy.state === RETREAT) this.stepRetreat(enemy);
      else if (enemy.boss && enemy.hp < enemy.maxHp && !(enemy.calm > 0)) enemy.hp = Math.min(enemy.maxHp, enemy.hp + enemy.maxHp / 5500);
    }

    // calm: pasos que faltan para que empiece a repararse. linger: cuánto se queda esperando a quien se le escapó
    watchBoss(boss, { calm, linger }, isTooFar) {
      if (boss.state === ATTACK) {
        boss.calm = calm;
        boss.linger = linger;
      } else if (boss.calm > 0) boss.calm--;
      if (isTooFar) boss.linger = 0;
    }
    // Un blob se arrastra, suelta alguna burbuja y salta seguido: avisa con una marca, desaparece y sale ahí
    stepBlob(blob, target, distance) {
      const gap = distance || 1;
      if (blob.action) {
        const { action } = blob;
        action.t++;
        this.glide(blob, 0, 0);
        if (action.t < BLOB.jumpTime) return;
        Object.assign(blob, { x: action.x, z: action.z, vx: 0, vz: 0, action: null, cooldown: 60 });
        for (let i = 0; i < 8; i++) this.shoot(blob, blob.r + (i * Math.PI) / 4);
        return;
      }
      const near = 30;
      const wave = Math.sin(this.ticks / 60 + blob.id) * 0.6;
      const [ux, uz] = [this.wrap(target.x - blob.x) / gap, this.wrap(target.z - blob.z) / gap];
      const push = distance > near ? 1 : -0.4;
      const { speed } = blob;
      this.glide(blob, (ux * push - uz * wave) * speed, (uz * push + ux * wave) * speed);
      blob.r = this.aimAt(blob, target, distance);
      this.keepOutside(blob);
      blob.cooldown--;
      if (blob.cooldown <= 0 && distance < 95) {
        this.shoot(blob, blob.r);
        blob.cooldown = 80;
      }
      if (blob.attackIn > BLOB.jumpEvery || !blob.attackIn) blob.attackIn = Math.round(BLOB.jumpEvery * (0.5 + (blob.id % 3) * 0.25));
      if (--blob.attackIn > 0) return;
      blob.attackIn = BLOB.jumpEvery;
      // Cae cerca de donde va a estar su presa, nunca adentro de una zona segura
      const angle = Math.random() * Math.PI * 2;
      const spot = {
        x: this.wrap(target.x + (target.vx || 0) * BLOB.jumpTime * 0.7 + Math.cos(angle) * 6),
        z: this.wrap(target.z + (target.vz || 0) * BLOB.jumpTime * 0.7 + Math.sin(angle) * 6)
      };
      if (this.isSafe(spot.x, spot.z)) return;
      blob.action = { kind: 'jump', t: 0, ...spot };
      this.events.push({ e: 'attack', id: blob.id, k: 'jump', t: BLOB.jumpTime });
      this.events.push({ e: 'zone', id: blob.id, k: 'jump', x: round(spot.x), z: round(spot.z), r: BLOB.splash, t: BLOB.jumpTime, d: blob.zoneDamage });
    }

    stepAttack(enemy, target, distance) {
      if (enemy.action) {
        this.stepAction(enemy, target);
        return;
      }
      const { fierce } = enemy;
      const near = enemy.near ?? (enemy.titan || enemy.rogue === 'tanker' ? 36 : enemy.boss ? 22 : target.planet ? 20 : 6);
      let dx = this.wrap(target.x - enemy.x) / (distance || 1);
      let dz = this.wrap(target.z - enemy.z) / (distance || 1);
      const aim = this.aimAt(enemy, target, distance);
      const pace = enemy.speed * (distance > 34 ? CHASE_SPEED : 1) * (enemy.raging ? 1.35 : 1) * (1 + 0.35 * fierce) * (enemy.isAway && distance > 60 ? BOSS_HUNT.haste : 1);
      let speed = Math.min(pace, Math.max(0, distance - near * 0.7));
      if (distance <= near) {
        // Muy cerca: gira alrededor del objetivo
        [dx, dz] = [-dz, dx];
        speed = enemy.speed * 0.7;
      } else if (!enemy.boss && fierce > 0.1 && distance < 90) {
        // Cada una va hacia un costado distinto, para no llegar todas juntas de frente
        const side = enemy.id * 2.4;
        const wide = Math.min(26, distance * 0.6) * Math.min(1, fierce * 2);
        dx = this.wrap(target.x + Math.cos(side) * wide - enemy.x);
        dz = this.wrap(target.z + Math.sin(side) * wide - enemy.z);
        const away = Math.hypot(dx, dz) || 1;
        speed = Math.min(speed, away * 0.12);
        dx /= away;
        dz /= away;
      }
      // Separación entre naves de la misma guardia
      this.enemies.forEach((other) => {
        if (other === enemy || other.hp <= 0 || other.planet !== enemy.planet) return;
        const ox = enemy.x - other.x;
        const oz = enemy.z - other.z;
        const d = Math.hypot(ox, oz);
        if (d >= 12 || d === 0 || enemy.rogue === 'tanker') return;
        const push = Math.max(0.3, ((12 - d) / 12) * 2);
        dx += (ox / d) * push;
        dz += (oz / d) * push;
      });
      const length = Math.hypot(dx, dz) || 1;
      this.glide(enemy, (dx / length) * speed, (dz / length) * speed);
      this.face(enemy, aim);
      this.keepOutside(enemy);

      enemy.cooldown--;
      const reach = 32 + 30 * fierce;
      if (enemy.boss) this.stepBoss(enemy, target, aim);
      else if (enemy.burst > 0) {
        if (enemy.cooldown % 6 === 0) {
          enemy.burst--;
          this.shoot(enemy, aim, target);
        }
      } else if (enemy.cooldown <= 0 && distance < reach && distance > 3) {
        this.shoot(enemy, aim, target);
        enemy.cooldown = Math.round(COOLDOWN[enemy.weapon] * (1 - 0.3 * fierce));
        if (enemy.weapon === 'burst') enemy.burst = fierce > 0.6 ? 3 : 2;
      }
    }
    // Hacia dónde disparar: con más fiereza, adonde va a estar el objetivo y no adonde está
    aimAt(enemy, target, distance) {
      const lead = Math.min(1, enemy.fierce * 1.7) * Math.min(60, distance / SHOT_SPEED);
      return Math.atan2(
        this.wrap(target.x - enemy.x) + (target.vx || 0) * lead,
        this.wrap(target.z - enemy.z) + (target.vz || 0) * lead
      );
    }
    // Mira hacia un ángulo. Con turn dobla despacio, y se le puede ganar la espalda (la última darkship)
    face(enemy, angle) {
      const { turn } = enemy;
      if (!turn) {
        enemy.r = angle;
        return;
      }
      const diff = Math.atan2(Math.sin(angle - enemy.r), Math.cos(angle - enemy.r));
      enemy.r += Math.max(-turn, Math.min(turn, diff));
    }
    // Cambia de velocidad de a poco, así doblan en vez de saltar de un rumbo a otro
    glide(enemy, vx, vz) {
      enemy.vx += (vx - enemy.vx) * 0.12;
      enemy.vz += (vz - enemy.vz) * 0.12;
      enemy.x += enemy.vx;
      enemy.z += enemy.vz;
    }

    // Abanico de disparos y, cada tanto, el siguiente ataque de su lista
    stepBoss(boss, target, aim) {
      if (boss.titan && !boss.raging && boss.hp < boss.maxHp / 2) {
        boss.raging = true;
        this.events.push({ e: 'rage', id: boss.id });
      }
      if (boss.cooldown <= 0) {
        const fan = boss.titan ? 4 : 2;
        for (let i = -fan; i <= fan; i++) this.shoot(boss, aim + i * 0.16);
        boss.cooldown = BOSS.shotEvery * (boss.raging ? 0.6 : boss.rogue ? 0.65 : 1);
      }
      if (--boss.attackIn > 0) return;
      boss.attackIn = BOSS.attackEvery * (boss.raging ? 0.55 : boss.titan || boss.rogue ? 0.8 : 1);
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
        const fallen = this.guards(boss.planet).filter((guard) => guard.hp <= 0 && !guard.waiting && !guard.rogue);
        fallen.slice(0, boss.titan ? 4 : 2).forEach((guard, i) => {
          this.revive(guard, Math.round(guard.baseHp * 0.7), guard.baseHp);
          guard.state = ATTACK;
          guard.x = boss.x + (i % 2 ? 10 : -10) * (1 + (i >> 1));
          guard.z = boss.z + 6;
          guard.cooldown = 60;
        });
      } else if (kind === 'grid') {
        // Un anillo de marcas alrededor del objetivo, con lugar para escapar entre dos
        const count = 7;
        const turn = Math.random() * Math.PI * 2;
        announce(130);
        for (let i = 0; i <= count; i++) {
          const angle = turn + (i * Math.PI * 2) / count;
          const far = i === count ? 0 : 34;
          this.events.push({
            e: 'zone',
            id: boss.id,
            k: kind,
            x: round(target.x + Math.cos(angle) * far),
            z: round(target.z + (Math.sin(angle) * far) / TILT),
            r: 13,
            t: i === count ? 95 : 130,
            d: boss.zoneDamage
          });
        }
      } else {
        // La primera marca va sobre el objetivo y las otras cerca. Caen de a una, para poder leerlas
        const count = (kind === 'mortar' ? 3 : 4) + (boss.titan ? 2 : 0);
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
        this.face(boss, action.aim);
        if (action.t > CHARGE_WINDUP) {
          // Toma envión en vez de arrancar de golpe
          const speed = Math.min(2.2, 0.5 + (action.t - CHARGE_WINDUP) * 0.2);
          boss.vx = Math.sin(action.aim) * speed;
          boss.vz = Math.cos(action.aim) * speed;
          boss.x += boss.vx;
          boss.z += boss.vz;
          this.keepOutside(boss);
        } else {
          boss.x += boss.vx *= 0.93;
          boss.z += boss.vz *= 0.93;
        }
        if (action.t >= CHARGE_WINDUP + 35) boss.action = null;
        return;
      }
      this.face(boss, Math.atan2(this.wrap(target.x - boss.x), this.wrap(target.z - boss.z)));
      if (action.t > 30 && action.t % 7 === 0) {
        const arms = boss.titan ? 5 : 3;
        for (let arm = 0; arm < arms; arm++) {
          this.shoot(boss, action.aim + action.t * 0.035 + (arm * Math.PI * 2) / arms);
        }
      }
      if (action.t >= 150) boss.action = null;
    }

    shoot(enemy, angle, target) {
      if (target?.planet) {
        // Contra una nave del otro bando
        const damage = target.baseHp * 0.09;
        this.shots.push({ id: target.id, damage, at: this.ticks + 18, by: 'war', type: SIDES[enemy.side].type });
      }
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
      if (enemy.linger > 0) {
        enemy.linger--;
        this.glide(enemy, 0, 0);
        this.keepOutside(enemy);
        return;
      }
      const home = this.home(enemy);
      const dx = this.wrap(home.x - enemy.x);
      const dz = this.wrap(home.z - enemy.z);
      const distance = Math.hypot(dx, dz);
      enemy.vx = enemy.vz = 0;
      // Más rápido que su punto de patrulla, que se mueve con el planeta. De lejos vuelve más ligero
      const speed = 0.3 + Math.min(0.6, distance / 300) + ORBIT_SPEED + (enemy.spin * enemy.orbit) / TILT;
      if (distance <= speed * 2) {
        enemy.state = ORBIT;
        return;
      }
      enemy.x += (dx / distance) * speed;
      enemy.z += (dz / distance) * speed;
      enemy.r = Math.atan2(dx, dz);
      this.keepOutside(enemy);
    }

    // Saca a la nave de los cuerpos y de las zonas seguras
    keepOutside(enemy) {
      this.havens.forEach((base) => {
        const dx = this.wrap(enemy.x - base.x);
        const dz = this.wrap(enemy.z - base.z);
        const d = Math.hypot(dx, dz) || 1;
        if (d >= SAFE_RADIUS) return;
        enemy.x = base.x + (dx / d) * SAFE_RADIUS;
        enemy.z = base.z + (dz / d) * SAFE_RADIUS;
      });
      this.keepOffBodies(enemy, enemy.titan ? 18 : enemy.boss ? 9 : 3);
    }
    keepOffBodies(ship, margin) {
      const push = (body, radius) => {
        const dx = this.wrap(ship.x - body.x);
        const dz = this.wrap(ship.z - body.z);
        const d = seen(dx, dz) || 1;
        const min = radius + margin;
        if (d >= min) return;
        ship.x = body.x + (dx / d) * min;
        ship.z = body.z + (dz / d) * min;
      };
      this.planets.forEach((planet) => push(planet, planet.config.radius));
      this.suns.forEach((sun) => push(sun, sun.radius));
      ship.x = this.wrap(ship.x);
      ship.z = this.wrap(ship.z);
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
      // floor: vida que no se le puede quitar (las darkships de la historia: adentro hay alguien)
      enemy.hp = Math.max(enemy.floor ?? -1, enemy.hp - damage);
      if (enemy.hp > 0) return;
      enemy.hp = 0;
      enemy.state = ORBIT;
      enemy.linger = 0;
      enemy.dots = [];
      enemy.action = null;
      this.events.push({ e: 'kill', id: enemy.id, x: round(enemy.x), z: round(enemy.z), who: [...enemy.hitBy] });
      const { planet } = enemy;
      if (enemy.wave) return;
      if (enemy.rogue) enemy.backIn = enemy.rogue === 'blob' ? BLOB.respawn : TANKER.respawn;
      if (enemy.front || enemy.local || enemy.rogue) return;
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
      if (!enemy || enemy.hp <= 0 || enemy.boss || enemy.rogue === 'blob') return;
      if (enemy.state === ORBIT) enemy.state = ATTACK;
      const dx = this.wrap(x - enemy.x);
      const dz = this.wrap(z - enemy.z);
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
    // Patrulla de la estación: [número, estado, x, z, rotación]
    packPatrol(onlyChanges = true) {
      const list = [];
      this.patrol.forEach((ship) => {
        const data = [ship.id, ship.state];
        if (ship.state !== ORBIT) data.push(round(ship.x), round(ship.z), round(ship.r));
        const key = data.join();
        if (onlyChanges && key === ship.sent) return;
        ship.sent = key;
        list.push(data);
      });
      return list;
    }
    unpackPatrol(list = []) {
      list.forEach(([id, state, x, z, r]) => {
        const ship = this.patrol[id];
        if (!ship) return;
        ship.state = state;
        if (state !== ORBIT) Object.assign(ship, { x, z, r });
      });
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

  // ---------- Clave del modo admin ----------
  // La usan el juego (admin.js) y el servidor, para encender el modo de prueba. No es la clave sino un resumen de ella.
  // Para cambiarla: escribir QFWorld.secretOf('la clave nueva') en la consola del navegador y poner aquí el resultado
  const ADMIN_KEY = '110wnaqkbe4';
  function secretOf(text) {
    let [a, b] = [0xdeadbeef, 0x41c6ce57];
    for (const letter of text.trim().toLowerCase()) {
      const code = letter.codePointAt(0);
      a = Math.imul(a ^ code, 2654435761);
      b = Math.imul(b ^ code, 1597334677);
    }
    a = Math.imul(a ^ (a >>> 16), 2246822507) ^ Math.imul(b ^ (b >>> 13), 3266489909);
    b = Math.imul(b ^ (b >>> 16), 2246822507) ^ Math.imul(a ^ (a >>> 13), 3266489909);
    return (4294967296 * (2097151 & b) + (a >>> 0)).toString(36);
  }

  globalThis.QFWorld = {
    World,
    ADMIN_KEY,
    secretOf,
    SYSTEMS,
    ARENAS,
    WAVE,
    STATION,
    SUNS,
    SIDES,
    TOP_FOE,
    TOP_PILOT,
    POWER_STEP,
    powerOf,
    planetLevel,
    fierceOf,
    freedIn,
    SAFE_RADIUS,
    TILT,
    seen,
    DAMAGE_TYPES,
    TYPE_LIST,
    CLASSES,
    ATTACKS,
    HOLE,
    BLOB,
    CHARGE_WINDUP,
    effectiveness,
    systemOf
  };
})();
