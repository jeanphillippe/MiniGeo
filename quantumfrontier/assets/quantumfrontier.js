/*
 * Quantum Frontier
 * Índice: CONFIG y WEAPONS (balance) · áreas del piso · PlanetFactory ·
 * NetClient (cooperativo) · MinimapManager · EventLogger · Enemy · PatrolShip ·
 * Progress (guardado, naves, mejoras y misiones) · PlanetMenu (planetas y estación) · SpaceShooter (juego)
 * Sistemas, planetas, enemigos y jefes están en world.js, que también usa el servidor.
 * Las naves están en ships.js y los fondos, planetas y efectos en art.js, que se cargan antes.
 * Los textos, misiones y tiendas de cada planeta están en story.js. Los bonus de las naves, los artefactos, las cápsulas y el
 * Diario, en gear.js. El chat y los grupos, en chat.js. La música, en music.js, y los efectos, en sound.js. El mapa estelar y el salto entre sistemas, en travel.js.
 * La lógica corre a 60 pasos por segundo fijos: todas las duraciones "en pasos" son 1/60 s.
 */
const CONFIG = {
  net: {
    url: 'wss://quantumfrontier-multiplayer.help-460.workers.dev', // wss://... del Worker. Vacío = modo solo, no se conecta a nada
    room: 'lobby', // sala por defecto, se puede cambiar con ?room=nombre
    sendEvery: 6, // pasos entre envíos (6 = 10 mensajes por segundo como máximo)
    farEvery: 18, // lo mismo cuando no hay nadie cerca
    nearRange: 240, // distancia a la que otra nave ya puede verse en pantalla
    minDelay: 120, // ms de retraso al dibujar otras naves: se adapta a la señal de cada una
    maxDelay: 450
  },
  maxAllies: 6,
  player: {
    acc: 0.1,
    maxSpeed: 0.8,
    friction: 0.92,
    cruise: 1.4 // cuánto más rápido va, como máximo, al viajar sin enemigos cerca
  },
  bullet: {
    speed: 2,
    life: 80,
    enemySpeed: 1.5
  },
  weapons: {
    laser: {
      maxDist: 100
    }
  },
  // Lo que queda flotando al derribar una nave. speed, damage y health se guardan y se usan con ITEMS (gear.js)
  artifacts: {
    scrap: {
      color: 0xffb142
    },
    artifact: {
      color: 0xffffff // cada uno toma el color de su rareza
    },
    crate: {
      color: 0xd9a0ff
    },
    speed: {
      color: 0x00ff00,
      effect: 'speed',
      mult: 1.5,
      duration: 30000
    },
    damage: {
      color: 0xff0000,
      effect: 'damage',
      mult: 2,
      duration: 30000
    },
    health: {
      color: 0x0088ff,
      effect: 'health',
      amount: 0.25, // parte del casco
      duration: 0
    }
  }
};
// kind: cómo dispara (ver SpaceShooter.fireWeapon). type: tipo de daño, definido en world.js
// cooldown: pasos entre disparos. energy: gasto por disparo (el rayo tractor, por paso)
// aoe: radio de explosión. dot: daño continuo que deja cada impacto. price: valor en la estación o la tienda
const WEAPONS = {
  1: {
    name: 'Blaster',
    kind: 'shots',
    type: 'kinetic',
    damage: 10,
    cooldown: 9,
    energy: 2,
    detail: 'Disparo simple, casi no gasta energía'
  },
  2: {
    name: 'Dispersor',
    kind: 'shots',
    type: 'kinetic',
    damage: 10,
    count: 3,
    spread: 0.52,
    cooldown: 16,
    energy: 6,
    detail: 'Tres disparos en abanico'
  },
  3: {
    name: 'Escopeta',
    kind: 'shots',
    type: 'kinetic',
    damage: 11,
    count: 5,
    spread: 0.52,
    cooldown: 26,
    energy: 11,
    detail: 'Cinco disparos, mejor de cerca'
  },
  4: {
    name: 'Minas',
    kind: 'mine',
    type: 'energy',
    damage: 60,
    aoe: 9,
    cooldown: 40,
    energy: 14,
    detail: 'Explotan al acercarse un enemigo'
  },
  5: {
    name: 'Láser',
    kind: 'beam',
    type: 'energy',
    damage: 20,
    cooldown: 10,
    energy: 5,
    detail: 'Rayo continuo que atraviesa naves'
  },
  6: { name: 'Pulso EMP', kind: 'emp', cooldown: 360, energy: 40, detail: 'Paraliza y corta los ataques de los jefes' },
  7: {
    name: 'Misil guiado',
    kind: 'shots',
    type: 'kinetic',
    damage: 35,
    speed: 1.8,
    life: 120,
    size: 0.45,
    homing: { turn: 0.12, delay: 16 },
    cooldown: 32,
    energy: 12,
    detail: 'Persigue al enemigo más cercano'
  },
  8: {
    name: 'Rayo tractor',
    kind: 'tractor',
    type: 'energy',
    damage: 2,
    cooldown: 0,
    energy: 0.5,
    detail: 'Atrae y daña lo que tienes enfrente'
  },
  9: {
    name: 'Rociador ácido',
    kind: 'shots',
    type: 'corrosive',
    damage: 2,
    dot: 14,
    jitter: 0.3,
    speed: 1.5,
    life: 22,
    size: 0.4,
    grow: 3,
    reach: 1,
    cooldown: 4,
    energy: 1.6,
    price: 600,
    detail: 'Corto alcance; el ácido se acumula'
  },
  10: {
    name: 'Lanzallamas',
    kind: 'shots',
    type: 'energy',
    damage: 4,
    dot: 8,
    jitter: 0.35,
    speed: 1.4,
    life: 20,
    size: 0.5,
    grow: 4,
    reach: 1.5,
    pierce: true,
    cooldown: 3,
    energy: 1.3,
    price: 900,
    tint: 0xff7a1f,
    detail: 'Quema a todos los que toca'
  },
  11: {
    name: 'Cañón de riel',
    kind: 'rail',
    type: 'kinetic',
    damage: 110,
    range: 110,
    cooldown: 62,
    energy: 24,
    price: 1200,
    detail: 'Un tiro instantáneo que atraviesa todo'
  },
  12: {
    name: 'Nova',
    kind: 'nova',
    type: 'energy',
    damage: 45,
    aoe: 24,
    cooldown: 85,
    energy: 24,
    price: 450,
    detail: 'Onda que golpea a todos alrededor'
  },
  13: {
    name: 'Rayo en cadena',
    kind: 'chain',
    type: 'energy',
    damage: 24,
    range: 45,
    jumps: 4,
    cooldown: 22,
    energy: 9,
    price: 700,
    detail: 'Salta entre cuatro enemigos'
  },
  14: {
    name: 'Plasma',
    kind: 'shots',
    type: 'energy',
    damage: 42,
    dot: 20,
    aoe: 10,
    speed: 1.2,
    life: 90,
    size: 0.9,
    cooldown: 40,
    energy: 16,
    price: 900,
    detail: 'Proyectil lento que explota y quema'
  },
  15: {
    name: 'Misiles racimo',
    kind: 'shots',
    type: 'kinetic',
    damage: 18,
    count: 5,
    spread: 1.4,
    aoe: 6,
    speed: 1.5,
    life: 110,
    size: 0.35,
    homing: { turn: 0.1, delay: 14 },
    cooldown: 68,
    energy: 22,
    price: 1200,
    detail: 'Cinco misiles guiados con explosión'
  },
  16: {
    name: 'Bomba adhesiva',
    kind: 'shots',
    type: 'kinetic',
    damage: 95,
    aoe: 12,
    sticky: 75,
    speed: 1.4,
    life: 80,
    size: 0.6,
    cooldown: 60,
    energy: 18,
    price: 700,
    detail: 'Se pega al enemigo y explota'
  },
  17: {
    name: 'Esporas',
    kind: 'shots',
    type: 'corrosive',
    damage: 6,
    dot: 45,
    count: 3,
    spread: 1,
    speed: 0.9,
    life: 170,
    size: 0.5,
    homing: { turn: 0.07, delay: 10 },
    cooldown: 46,
    energy: 15,
    price: 700,
    detail: 'Buscan al enemigo y lo envenenan'
  },
  18: {
    name: 'Ametralladora',
    kind: 'shots',
    type: 'kinetic',
    damage: 6,
    jitter: 0.08,
    speed: 2.4,
    life: 60,
    size: 0.18,
    cooldown: 4,
    energy: 1.4,
    price: 300,
    detail: 'Cadencia muy alta, poco daño por bala'
  },
  19: {
    name: 'Nube tóxica',
    kind: 'cloud',
    type: 'corrosive',
    damage: 5,
    dot: 12,
    aoe: 15,
    cooldown: 150,
    energy: 30,
    price: 800,
    detail: 'Deja una nube que envenena por 5 segundos'
  },
  20: {
    name: 'Búmeran',
    kind: 'shots',
    type: 'kinetic',
    damage: 22,
    pierce: true,
    boomerang: true,
    speed: 1.7,
    life: 72,
    size: 0.7,
    cooldown: 38,
    energy: 8,
    price: 300,
    detail: 'Atraviesa, vuelve y golpea dos veces'
  },
  21: {
    name: 'Dron de combate',
    kind: 'drone',
    type: 'kinetic',
    cooldown: 420,
    energy: 45,
    price: 1100,
    detail: 'Un dron pelea a tu lado 25 segundos'
  },
  22: {
    name: 'Carga nuclear',
    kind: 'shots',
    type: 'energy',
    damage: 420,
    dot: 60,
    aoe: 28,
    speed: 0.9,
    life: 75,
    size: 1.3,
    cooldown: 480,
    energy: 70,
    price: 2500,
    detail: 'Explosión enorme; tarda en recargar'
  },
  23: {
    name: 'Teletransporte',
    kind: 'blink',
    range: 45,
    cooldown: 170,
    energy: 22,
    price: 350,
    detail: 'Salta hacia adelante al instante'
  },
  24: {
    name: 'Nanobots',
    kind: 'repair',
    cooldown: 420,
    energy: 45,
    price: 600,
    detail: 'Repara el 18% del casco, y a tus aliados'
  },
  25: {
    name: 'Camuflaje',
    kind: 'cloak',
    cooldown: 900,
    energy: 45,
    price: 700,
    detail: 'Invisible 6 segundos o hasta disparar'
  },
  // Lyra
  26: {
    name: 'Astillas',
    kind: 'shots',
    type: 'kinetic',
    damage: 15,
    count: 4,
    spread: 0.24,
    pierce: true,
    speed: 2.4,
    life: 60,
    size: 0.3,
    cooldown: 17,
    energy: 7,
    detail: 'Cuatro agujas de cristal que atraviesan naves'
  },
  27: {
    name: 'Prisma',
    kind: 'shots',
    type: 'energy',
    damage: 24,
    dot: 14,
    count: 3,
    spread: 1.1,
    speed: 1.7,
    life: 110,
    size: 0.4,
    homing: { turn: 0.13, delay: 12 },
    cooldown: 34,
    energy: 13,
    tint: 0xff9ae0,
    detail: 'Tres rayos que doblan hacia el blanco y queman'
  },
  28: {
    name: 'Diapasón',
    kind: 'nova',
    type: 'kinetic',
    damage: 95,
    aoe: 32,
    cooldown: 105,
    energy: 28,
    detail: 'Onda de choque amplia alrededor de la nave'
  },
  // Vesper
  29: {
    name: 'Lluvia ácida',
    kind: 'cloud',
    type: 'corrosive',
    damage: 9,
    dot: 26,
    aoe: 25,
    cooldown: 165,
    energy: 34,
    detail: 'Una nube enorme que disuelve lo que toca'
  },
  30: {
    name: 'Lanza de vacío',
    kind: 'rail',
    type: 'corrosive',
    damage: 85,
    dot: 130,
    range: 130,
    cooldown: 58,
    energy: 24,
    detail: 'Atraviesa todo y deja ácido en cada nave'
  },
  31: {
    name: 'Enjambre',
    kind: 'shots',
    type: 'corrosive',
    damage: 7,
    dot: 26,
    count: 8,
    spread: 2.4,
    speed: 1.3,
    life: 150,
    size: 0.35,
    homing: { turn: 0.1, delay: 10 },
    cooldown: 62,
    energy: 22,
    detail: 'Ocho larvas que buscan al enemigo'
  },
  // Vharok
  32: {
    name: 'Centella',
    kind: 'chain',
    type: 'energy',
    damage: 60,
    range: 55,
    jumps: 9,
    cooldown: 24,
    energy: 13,
    detail: 'Un rayo que salta entre nueve enemigos'
  },
  33: {
    name: 'Mortero biliar',
    kind: 'shots',
    type: 'corrosive',
    damage: 45,
    dot: 55,
    count: 3,
    spread: 0.5,
    aoe: 13,
    speed: 1.4,
    life: 75,
    size: 0.7,
    cooldown: 56,
    energy: 22,
    detail: 'Tres bombas de ácido en abanico'
  },
  34: {
    name: 'Repetidor iónico',
    kind: 'shots',
    type: 'energy',
    damage: 15,
    dot: 4,
    jitter: 0.06,
    speed: 2.6,
    life: 62,
    size: 0.22,
    cooldown: 4,
    energy: 1.7,
    detail: 'Ráfaga continua de energía'
  },
  35: {
    name: 'Sierra biliar',
    kind: 'shots',
    type: 'corrosive',
    damage: 38,
    dot: 42,
    pierce: true,
    boomerang: true,
    speed: 1.8,
    life: 84,
    size: 0.9,
    reach: 2,
    cooldown: 36,
    energy: 12,
    detail: 'Va, vuelve y corta dos veces con ácido'
  },
  36: {
    name: 'Juicio Ion',
    kind: 'rail',
    type: 'energy',
    damage: 420,
    dot: 180,
    range: 160,
    width: 4,
    cooldown: 95,
    energy: 42,
    detail: 'Un haz ancho que cruza toda la pantalla'
  },
  37: {
    name: 'Corazón de Sarn',
    kind: 'shots',
    type: 'corrosive',
    damage: 150,
    dot: 320,
    aoe: 22,
    speed: 1.5,
    life: 130,
    size: 1.1,
    homing: { turn: 0.09, delay: 12 },
    cooldown: 80,
    energy: 36,
    detail: 'Persigue, explota y disuelve todo alrededor'
  }
};
const LOADOUT_SIZE = 5;
const weaponColor = (weapon) => QFWorld.DAMAGE_TYPES[weapon.type]?.color ?? 0xb9a7ff;
const STORM_HEIGHT = 26; // altura a la que se carga el rayo de los jefes
function weaponTags({ type, aoe, dot, homing }) {
  const tags = [QFWorld.DAMAGE_TYPES[type]?.name ?? 'Utilidad'];
  if (aoe) tags.push('Área');
  if (dot) tags.push('Daño continuo');
  if (homing) tags.push('Guiada');
  return tags.join(' · ');
}

// Armas que vende la estación de cada sistema. Las cápsulas sueltan estas mismas, según dónde se esté
const STATION_WEAPONS = {
  helios: [18, 20, 23, 12],
  nyx: [16, 24, 25],
  lyra: [20, 23],
  vesper: [24, 25],
  keth: [15, 18],
  vharok: [24, 25]
};
const SHOP_WEAPONS = [2, 3, 4, 5, 6, 7, 8];
const STORY_WEAPONS = { lyra: [21] }; // las que da la historia
// Las que se consiguen en un solo sistema, comprándolas o venciendo a sus jefes
const EXCLUSIVE_WEAPONS = (() => {
  const sources = Object.entries(QFWorld.SYSTEMS).map(([id, { planets }]) => [
    id,
    [...new Set([...planets.map(({ boss }) => boss.reward), ...STATION_WEAPONS[id], ...(STORY_WEAPONS[id] ?? [])])]
  ]);
  const times = (weapon) => sources.filter(([, list]) => list.includes(weapon)).length;
  return Object.fromEntries(
    sources.map(([id, list]) => [id, list.filter((w) => times(w) === 1 && !SHOP_WEAPONS.includes(w))])
  );
})();

const STEP = 1000 / 60;
const UP = new THREE.Vector3(0, 1, 0);
// Instalado en iPhone, la página mide de menos: le falta el alto de la barra de estado, y abajo quedaba una franja negra
function viewHeight() {
  const { innerWidth, innerHeight, screen, navigator } = window;
  if (!navigator.standalone) return innerHeight;
  const full = (innerWidth > innerHeight ? Math.min : Math.max)(screen.width, screen.height);
  return full > innerHeight && full - innerHeight <= 64 ? full : innerHeight;
}
// Celular: el chat y el mapa ampliado usan el mismo lugar
const isSmallScreen = () => window.innerWidth <= 600 || viewHeight() <= 500;
function hashStringToHue(str) {
  let hash = 0;
  for (let i = 0; i < str.length; i++) hash = str.charCodeAt(i) + ((hash << 5) - hash);
  return (((hash % 360) + 360) % 360) / 360;
}

// Texturas suaves para marcar áreas: blancas, el color lo pone cada material. Se calculan número por número:
// pintadas en un canvas transparente, en iPhone quedaban píxeles sueltos de otro color
const softTextures = {};
function softTexture(kind) {
  if (softTextures[kind]) return softTextures[kind];
  const size = 128;
  const ramp = (stops, at) => {
    const next = stops.findIndex(([place]) => place >= at);
    if (next <= 0) return next ? stops[stops.length - 1][1] : stops[0][1];
    const [[a, from], [b, to]] = [stops[next - 1], stops[next]];
    const k = (at - a) / (b - a);
    return from + (to - from) * k * k * (3 - 2 * k);
  };
  // Intensa en el centro, se desvanece hacia el borde
  const area = [
    [0, 1],
    [0.35, 0.72],
    [0.7, 0.3],
    [0.9, 0.08],
    [1, 0]
  ];
  const shapes = {
    area: (x, y) => ramp(area, Math.hypot(x, y)),
    // Franja: difusa a los costados y hacia la punta
    lane: (x, y) => (1 - Math.abs(x)) * Math.min(1, (y + 1) * 0.8)
  };
  const data = new Uint8Array(size * size * 4).fill(255);
  for (let row = 0; row < size; row++) {
    for (let column = 0; column < size; column++) {
      const [x, y] = [((column + 0.5) / size) * 2 - 1, 1 - ((row + 0.5) / size) * 2];
      const alpha = Math.max(0, Math.min(1, shapes[kind](x, -y)));
      data[(row * size + column) * 4 + 3] = Math.round(alpha * 255);
    }
  }
  const texture = new THREE.DataTexture(data, size, size, THREE.RGBAFormat);
  texture.magFilter = texture.minFilter = THREE.LinearFilter;
  texture.needsUpdate = true;
  softTextures[kind] = texture;
  return texture;
}
const unitPlane = new THREE.PlaneGeometry(2, 2);
unitPlane.userData.shared = true;
// Área difusa acostada en el piso. Se dibuja sobre el fondo y debajo de planetas y naves
function createArea(radius, color, opacity, kind = 'area') {
  const material = new THREE.MeshBasicMaterial({
    map: softTexture(kind),
    color,
    opacity,
    transparent: true,
    depthWrite: false
  });
  const mesh = new THREE.Mesh(unitPlane, material);
  mesh.rotation.x = -Math.PI / 2;
  mesh.scale.set(radius, radius, 1);
  mesh.position.y = -1;
  mesh.renderOrder = -500;
  return mesh;
}

class PlanetFactory {
  static create(body, clouds, pivot) {
    const { name, radius } = body.config;
    const { kind, colors, glow } = PLANET_LOOKS[name];
    const center = new THREE.Vector3(body.x, 0, body.z);
    return {
      mesh: createPlanetMesh(name, radius, clouds),
      air: createAtmosphere(radius, name, center, pivot),
      body,
      center,
      config: { radius, color: kind === 1 ? glow : colors[2] }
    };
  }
}

// Multijugador por WebSocket. El servidor está en quantumfrontier/worker/worker.js
// Con CONFIG.net.url vacío no hace nada y el juego funciona en modo solo.
class NetClient {
  constructor(game) {
    this.game = game;
    this.url = this.getUrl();
    this.room = this.getRoom();
    this.roomTry = 1;
    this.ws = null;
    this.id = null;
    this.clockOffset = 0;
    this.players = new Map(); // id -> { ship, snaps, health }
    this.retryDelay = 2000;
    this.retryTimer = null;
    this.idle = false;
    this.active = false; // hay una partida en curso
    this.isDown = false; // se intentó conectar y no se pudo
    this.startedAt = 0;
    this.waitingSince = null;
    this.hadMates = false; // había compañeros de grupo al conectarse
    this.fullRooms = new Map(); // sala -> cuándo rechazó la entrada por estar llena
    this.lastSent = '';
    this.clearActions();
  }
  getUrl() {
    // ?ws=ws://localhost:8787 sirve para probar, solo si el juego también corre en localhost
    const local = ['localhost', '127.0.0.1'].includes(location.hostname);
    return (local && new URLSearchParams(location.search).get('ws')) || CONFIG.net.url;
  }
  getRoom() {
    const room = new URLSearchParams(location.search).get('room') || '';
    return /^[\w-]{1,32}$/.test(room) ? room : CONFIG.net.room;
  }
  get connected() {
    return this.id !== null;
  }
  get statusText() {
    if (!this.url) return 'Modo solo';
    return this.isDown ? 'Sin conexión' : `Jugadores: ${this.players.size + 1}`;
  }
  // Número de sala en la que está, para que el grupo se encuentre. Las salas con nombre propio no se numeran
  get roomNumber() {
    return this.connected && this.room === CONFIG.net.room ? this.roomTry : 0;
  }

  // ---------- Cuándo conectarse ----------
  start() {
    this.active = true;
    this.startedAt = performance.now();
    this.game.chat.schedule(0); // avisa en qué sistema está y pregunta quién más hay
  }
  // Una sala abierta gasta lo mismo con 1 jugador que con 12: solo se abre si hay alguien más en el sistema
  needsServer() {
    if (this.room !== CONFIG.net.room) return true;
    const { near } = this.game.chat;
    if (near === null) return performance.now() - this.startedAt > 8000; // sin el chat no se puede saber
    return near > 0;
  }
  review() {
    if (!this.active || !this.url) return;
    const isNeeded = this.needsServer();
    if (this.connected) {
      if (!isNeeded && !this.players.size) this.close();
      else this.followGroup();
      return;
    }
    if (this.ws || this.idle || this.retryTimer) return;
    if (!isNeeded || this.game.saga.isPrivate || this.game.saga.isBusy) {
      this.waitingSince = null;
      this.isDown = false;
      return;
    }
    // Al conectarse, los enemigos pasan a ser los de la sala: se espera a que termine el combate
    this.waitingSince ??= this.game.tick;
    if (this.game.isFighting(this.waitingSince)) return;
    this.roomTry = this.getGroupRoom() ?? 1;
    this.connect();
  }
  getMates() {
    const { group, id } = this.game.chat;
    const { system } = this.game.progress;
    return group?.members.filter((mate) => mate.u !== id && mate.on && mate.s === system) ?? [];
  }
  // La sala más baja en la que haya alguien del grupo: así todos terminan en la misma
  getGroupRoom() {
    if (this.room !== CONFIG.net.room) return null;
    const isOpen = (room) => room > 0 && !(performance.now() - this.fullRooms.get(room) < 60000);
    const rooms = this.getMates()
      .map(({ r }) => r)
      .filter(isOpen);
    return rooms.length ? Math.min(...rooms) : null;
  }
  followGroup() {
    const room = this.getGroupRoom();
    if (room === null || room >= this.roomTry || this.game.isFighting(this.game.tick)) return;
    this.close();
    this.roomTry = room;
    this.connect();
    this.game.eventLogger.logSystem('Pasaste a la sala de tu grupo');
  }

  connect() {
    if (!this.url || this.ws) return;
    clearTimeout(this.retryTimer);
    this.retryTimer = null;
    this.waitingSince = null;
    this.idle = false;
    const room = this.roomTry > 1 ? `${this.room}-${this.roomTry}` : this.room;
    const { system } = this.game.progress;
    const mates = this.getMates()
      .map(({ u }) => u)
      .join();
    this.hadMates = mates !== '';
    let ws;
    try {
      ws = new WebSocket(`${this.url}?room=${encodeURIComponent(room)}&system=${system}&with=${mates}`);
    } catch (err) {
      console.warn('Dirección de multijugador inválida:', err);
      return;
    }
    this.ws = ws;
    ws.onopen = () =>
      ws.send(
        JSON.stringify({
          t: 'join',
          ship: SHIPS[this.game.selectedShipType].base || this.game.selectedShipType,
          ...this.getState()
        })
      );
    ws.onmessage = (e) => {
      let msg;
      try {
        msg = JSON.parse(e.data);
      } catch {
        return;
      }
      this.handle(msg);
    };
    ws.onclose = (e) => this.handleClose(e.code);
  }
  // Dice a los demás quién es: nombre para mostrar e id del chat, para reconocer al grupo
  introduce() {
    const { id, name } = this.game.chat;
    if (this.connected && id) this.ws.send(JSON.stringify({ t: 'me', u: id, n: name }));
  }
  // Avisa a la sala que hay algo nuevo en el chat, para que nadie tenga que preguntar a cada rato
  notifyChat() {
    if (this.connected) this.ws.send(JSON.stringify({ t: 'c' }));
  }
  handleClose(code) {
    const wasConnected = this.connected;
    this.reset();
    if (wasConnected) this.game.eventLogger.logSystem('Conexión multijugador perdida');
    if (code === 4000) {
      this.idle = true; // desconectado por inactividad: vuelve al moverse
      return;
    }
    // Solo cuenta si fue rechazado teniendo un compañero adentro: sin grupo el límite es menor
    if (code === 4001 && this.hadMates) this.fullRooms.set(this.roomTry, performance.now());
    if (code === 4001 && this.roomTry < 5) {
      this.roomTry++; // sala llena: prueba la siguiente
      this.connect();
      return;
    }
    this.isDown = true;
    this.retryTimer = setTimeout(() => (this.retryTimer = null), this.retryDelay); // después decide review()
    this.retryDelay = Math.min(this.retryDelay * 2, 60000);
  }
  handle(msg) {
    if (msg.t === 'w') {
      this.game.world.unpack(msg.e);
      this.game.world.unpackPatrol(msg.g);
      msg.v.forEach((event) => this.game.handleWorldEvent(event));
    } else if (msg.t === 'hi') {
      this.id = msg.id;
      this.isDown = false;
      this.clockOffset = msg.now - Date.now();
      this.retryDelay = 2000;
      this.clearActions();
      this.game.world.unpack(msg.w);
      this.game.world.unpackPatrol(msg.g);
      msg.players.forEach((p) => this.addPlayer(p));
      this.introduce();
      if (this.game.chat.group) this.game.chat.nudge(); // el grupo necesita saber en qué sala está
      this.game.eventLogger.logSystem(`Conectado a la sala (${this.players.size + 1} en línea)`);
    } else if (msg.t === 'join') {
      this.addPlayer(msg.p);
    } else if (msg.t === 'me') {
      const player = this.players.get(msg.id);
      if (player) Object.assign(player, { user: msg.u, name: msg.n });
    } else if (msg.t === 's') {
      this.addSnapshot(msg);
    } else if (msg.t === 'c') {
      this.game.chat.nudge();
    } else if (msg.t === 'bye') {
      this.removePlayer(msg.id);
      if (!this.players.size) this.game.chat.nudge(); // quizás ya no hace falta la sala
    }
  }
  addPlayer(p) {
    if (this.players.has(p.id)) return;
    const ship = this.createShip(p.ship, p.id);
    ship.position.set(p.x, 5, p.z);
    ship.rotation.y = p.r;
    this.game.scene.add(ship);
    this.players.set(p.id, {
      ship,
      health: p.h,
      user: p.u,
      name: p.n,
      snaps: [{ time: null, x: p.x, z: p.z, r: p.r }],
      transits: [], // lo que tardaron los últimos mensajes
      gap: 100,
      lag: null
    });
  }
  removePlayer(id) {
    const player = this.players.get(id);
    if (!player) return;
    this.game.removeMesh(player.ship);
    this.players.delete(id);
  }
  createShip(shipType, id) {
    const ship = ShipFactory.create(shipType);
    const { halo } = ship.userData;
    halo.material.color.setHSL(hashStringToHue(id), 0.9, 0.6);
    halo.material.opacity = 0.6;
    return ship;
  }
  // Cada mensaje trae la hora de quien lo envió: con ella se ve cuánto varía la señal y qué retraso necesita cada nave
  addSnapshot(msg) {
    const player = this.players.get(msg.id);
    if (!player) return;
    player.health = msg.h;
    const { snaps, transits } = player;
    const now = performance.now();
    const sent = msg.c || now;
    const last = snaps[snaps.length - 1];
    last.time ??= sent - 100; // la primera posición llega sin hora
    const gap = sent - last.time;
    if (gap <= 0) return;
    // Quien está quieto no envía nada: se repite la última posición para no interpolar toda la pausa
    if (gap > 500) snaps.push({ ...last, shot: 0, time: sent - 100 });
    else player.gap = Math.max(gap, player.gap + (gap - player.gap) * 0.1);
    snaps.push({ time: sent, x: msg.x, z: msg.z, r: msg.r, shot: msg.f });
    if (snaps.length > 30) snaps.shift();

    transits.push(now - sent);
    if (transits.length > 40) transits.shift();
    const sorted = [...transits].sort((a, b) => a - b);
    const jitter = sorted[Math.floor(sorted.length * 0.9)] - sorted[0];
    const { minDelay, maxDelay } = CONFIG.net;
    player.targetLag = sorted[0] + Math.min(maxDelay, Math.max(minDelay, player.gap + jitter + 20));
    player.lag ??= player.targetLag;
  }
  // Un solo mensaje con posición, vida y disparo, como máximo cada CONFIG.net.sendEvery pasos
  getState() {
    const { position, rotation } = this.game.playerShip;
    return {
      x: +position.x.toFixed(1),
      z: +position.z.toFixed(1),
      r: +rotation.y.toFixed(2),
      h: Math.ceil((this.game.player.health / this.game.stats.health) * 1000), // milésimas de la vida máxima
      l: this.game.isTargetable() ? 0 : 1,
      ...(this.game.saga.friend && { b: this.game.saga.friend }) // bando que no lo ataca
    };
  }

  update(tick) {
    if (this.idle && this.game.playerVelocity.length() > 0.1) this.idle = false;
    if (tick % 30 === 0) this.review();
    if (!this.connected) return;
    const { sendEvery, farEvery } = CONFIG.net;
    if (tick % farEvery === 0 || (tick % sendEvery === 0 && this.isBusy())) this.flush();
    this.interpolate();
  }
  // Hay algo que contar enseguida: un disparo, un golpe, una nave a la vista o un enemigo que persigue a alguien
  isBusy() {
    if (this.pendingShot || this.hits.size || this.pulls.size || this.disabled.size) return true;
    const { world, playerShip, enemies } = this.game;
    const isNear = (spot) => world.gap(spot, playerShip.position) < CONFIG.net.nearRange;
    if ([...this.players.values()].some(({ ship }) => isNear(ship.position))) return true;
    return enemies.some(({ data }) => data.hp > 0 && data.state !== 0 && isNear(data)); // 0: en patrulla
  }
  interpolate() {
    const now = performance.now();
    const { world, playerShip } = this.game;
    // El mapa da la vuelta: cada nave se dibuja del lado que queda más cerca
    const place = (ship, x, z) => {
      const { position } = playerShip;
      ship.position.set(position.x + world.wrap(x - position.x), 5, position.z + world.wrap(z - position.z));
    };
    this.players.forEach((player) => {
      const { ship, snaps, targetLag } = player;
      if (player.lag === null) {
        place(ship, snaps[0].x, snaps[0].z);
        return;
      }
      // El retraso cambia de a poco: la nave va apenas más lenta o más rápida, sin saltos
      const drift = targetLag - player.lag;
      player.lag += Math.abs(drift) > 1500 ? drift : Math.max(-1, Math.min(2.5, drift));
      const time = now - player.lag;
      while (snaps.length > 1 && snaps[1].time <= time) {
        snaps.shift();
        const { shot, x, z, r } = snaps[0];
        if (shot) this.game.showRemoteShot(shot, x, z, r);
      }
      const [a, b] = snaps;
      if (!b) {
        place(ship, a.x, a.z);
        ship.rotation.y = a.r;
        return;
      }
      const k = Math.max(0, Math.min(1, (time - a.time) / (b.time - a.time || 1)));
      place(ship, a.x + world.wrap(b.x - a.x) * k, a.z + world.wrap(b.z - a.z) * k);
      const turn = Math.atan2(Math.sin(b.r - a.r), Math.cos(b.r - a.r));
      ship.rotation.y = a.r + turn * k;
    });
  }
  // Las órbitas salen del reloj del servidor: todos ven los planetas en el mismo lugar sin enviar mensajes
  worldTicks() {
    return (Date.now() + this.clockOffset - Date.UTC(2026, 11, 1)) / STEP;
  }
  getPlayerPositions() {
    return [...this.players].map(([id, { ship, health, user, name }]) => ({
      id,
      position: ship.position,
      health,
      name,
      user,
      isGroup: this.game.chat.isInGroup(user)
    }));
  }
  // Fin de la partida o viaje a otro sistema
  disconnect() {
    this.active = false;
    this.isDown = false;
    this.waitingSince = null;
    clearTimeout(this.retryTimer);
    this.retryTimer = null;
    this.fullRooms.clear();
    this.close();
    this.roomTry = 1;
  }
  close() {
    if (!this.ws) return;
    this.ws.onclose = null;
    this.ws.close();
    this.reset();
  }
  reset() {
    this.ws = null;
    this.id = null;
    this.lastSent = '';
    [...this.players.keys()].forEach((id) => this.removePlayer(id));
  }

  clearActions() {
    this.pendingShot = 0;
    this.hits = new Map();
    this.pulls = new Map();
    this.disabled = new Set();
  }

  hit(id, damage, type, dot) {
    const key = `${id}/${type}`;
    const entry = this.hits.get(key) || { id, type, damage: 0, dot: 0 };
    entry.damage += damage;
    entry.dot += dot;
    this.hits.set(key, entry);
  }

  pull(id, amount) {
    this.pulls.set(id, (this.pulls.get(id) || 0) + amount);
  }

  flush() {
    if (!this.connected) return;
    const actions = {};
    if (this.pendingShot) actions.f = this.pendingShot;
    if (this.hits.size) {
      actions.k = [...this.hits.values()].map(({ id, damage, type, dot }) => [
        id,
        Math.round(damage),
        QFWorld.TYPE_LIST.indexOf(type),
        Math.round(dot)
      ]);
    }
    if (this.pulls.size) actions.p = [...this.pulls].map(([id, amount]) => [id, +amount.toFixed(1)]);
    if (this.disabled.size) actions.m = [...this.disabled];
    const state = JSON.stringify({ t: 's', ...this.getState(), ...actions });
    if (state !== this.lastSent || Object.keys(actions).length) {
      this.ws.send(`${state.slice(0, -1)},"c":${Math.round(performance.now())}}`); // la hora no cuenta como cambio
      this.lastSent = state;
    }
    this.clearActions();
  }
}
const MAP_TILT = QFWorld.TILT; // cuánto achica lo vertical la cámara, inclinada 45 grados
const MAP_SPAN = 980; // cuánto se ve en el mapa chico, de lado a lado
class MinimapManager {
  constructor() {
    this.canvas = document.getElementById('minimapCanvas');
    this.ctx = this.canvas.getContext('2d');
    this.expanded = !1;
    this.waypoint = null;
    this.setupEvents();
  }

  setupEvents() {
    // pointerdown y no click: con un dedo en la cruceta, el segundo dedo no genera clics
    const on = (element, action) =>
      element.addEventListener('pointerdown', (e) => {
        e.preventDefault();
        action(e);
      });
    on(document.getElementById('minimapToggle'), () => this.toggleExpanded());
    on(this.canvas, (e) => {
      if (this.expanded) this.setWaypoint(e);
      else this.toggleExpanded();
    });
    window.addEventListener('resize', () => this.measure());
  }

  updateWaypoint() {
    if (!this.waypoint?.planet) return;
    this.waypoint.x = this.waypoint.planet.center.x;
    this.waypoint.z = this.waypoint.planet.center.z;
  }
  setWaypoint(event) {
    const rect = this.canvas.getBoundingClientRect();
    const view = this.getView(game.playerShip.position);
    const { world } = game;
    const x = world.wrap((((event.clientX - rect.left) / rect.width - 0.5) * view.width) / view.scale + view.x);
    const z = world.wrap(
      (((event.clientY - rect.top) / rect.height - 0.5) * view.height) / (view.scale * MAP_TILT) + view.z
    );
    let planet = null;
    let nearest = Infinity;
    [...game.planets, ...game.holes, ...game.docks].forEach((candidate) => {
      const distance = Math.hypot(x - candidate.center.x, z - candidate.center.z);
      if (distance > candidate.config.radius + 25 || distance > nearest) return;
      nearest = distance;
      planet = candidate;
    });
    this.waypoint = planet
      ? { x: planet.center.x, z: planet.center.z, planet, type: 'planet' }
      : { x, z, type: 'static' };
    game.showWaypointSetFeedback(event.clientX, event.clientY);
  }
  toggleExpanded() {
    this.expanded = !this.expanded;
    if (this.expanded && game.chat.panel.isOpen && isSmallScreen()) game.chat.panel.toggle(false);
    document.getElementById('mapPanel').classList.toggle('expanded', this.expanded);
    document.getElementById('minimapToggle').textContent = this.expanded ? '×' : '⤢';
    this.measure();
  }
  // El tamaño lo decide la hoja de estilo; acá solo se lee, sin deformar el dibujo
  measure() {
    this.width = this.canvas.clientWidth;
    this.height = this.canvas.clientHeight;
  }
  update(playerPos, playerAngle, planets, enemies, otherPlayers, conquered) {
    const { ctx, canvas, expanded } = this;
    const view = this.getView(playerPos);
    const { width, height, scale } = view;
    if (!width) return;
    const ratio = Math.min(window.devicePixelRatio || 1, 2);
    const [pixelsX, pixelsY] = [Math.round(width * ratio), Math.round(height * ratio)];
    if (canvas.width !== pixelsX || canvas.height !== pixelsY) {
      canvas.width = pixelsX;
      canvas.height = pixelsY;
    }
    ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
    ctx.clearRect(0, 0, width, height);
    ctx.fillStyle = expanded ? 'rgba(4, 8, 24, 0.66)' : 'rgba(4, 8, 24, 0.7)'; // deja ver el espacio detrás
    ctx.fillRect(0, 0, width, height);

    // El mapa no tiene bordes: se dibuja repetido hacia los lados que entran en la vista
    const side = game.world.half * 2;
    const labels = [];
    for (let i = -1; i <= 1; i++) {
      for (let k = -1; k <= 1; k++) {
        const x = (i * side - view.x) * scale + width / 2;
        const y = (k * side - view.z) * scale * MAP_TILT + height / 2;
        const [halfX, halfY] = [(side / 2) * scale, (side / 2) * scale * MAP_TILT];
        if (x + halfX < 0 || y + halfY < 0 || x - halfX > width || y - halfY > height) continue;
        ctx.save();
        ctx.translate(x, y);
        const isMain = i === 0 && k === 0;
        if (expanded && !isMain) ctx.globalAlpha = 0.4;
        this.drawSystem({ planets, enemies, conquered, scale, labels: isMain && expanded ? labels : null });
        ctx.restore();
      }
    }
    // Lo que sigue se ubica del lado más cercano al centro de la vista
    const toMap = (x, z) => [
      game.world.wrap(x - view.x) * scale + width / 2,
      game.world.wrap(z - view.z) * scale * MAP_TILT + height / 2
    ];
    const dot = ([x, y], radius, color, border) => {
      ctx.fillStyle = color;
      ctx.beginPath();
      ctx.arc(x, y, radius, 0, Math.PI * 2);
      ctx.fill();
      if (!border) return;
      ctx.lineWidth = 1;
      ctx.strokeStyle = border;
      ctx.stroke();
    };
    otherPlayers.forEach(({ id, position, isGroup }) => {
      const color = isGroup ? '#4dffa6' : `hsl(${hashStringToHue(id) * 360}, 70%, 60%)`;
      dot(toMap(position.x, position.z), isGroup ? 4 : 3, color, '#ffffff');
    });

    const [playerX, playerY] = toMap(playerPos.x, playerPos.z);
    if (this.waypoint) this.drawWaypoint(playerPos, toMap, dot, scale);
    // La nave: punta que mira hacia donde vuela
    const heading = Math.atan2(Math.sin(playerAngle), Math.cos(playerAngle) * MAP_TILT);
    this.drawArrow(playerX, playerY, Math.PI - heading, expanded ? 6.5 : 7.5, '#6ff4ff', '#03222b');
  }
  // Punta de navegación con borde. angle: 0 apunta hacia arriba
  drawArrow(x, y, angle, size, color, border) {
    const { ctx } = this;
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(angle);
    arrowPath(ctx, size);
    ctx.lineJoin = 'round';
    ctx.lineWidth = 3;
    ctx.strokeStyle = border;
    ctx.stroke();
    ctx.fillStyle = color;
    ctx.fill();
    ctx.restore();
  }
  drawWaypoint(playerPos, toMap, dot, scale) {
    const { ctx, width, height, expanded, waypoint } = this;
    const { world } = game;
    const dx = world.wrap(waypoint.x - playerPos.x) * scale;
    const dy = world.wrap(waypoint.z - playerPos.z) * scale * MAP_TILT;
    const distance = Math.hypot(dx, dy);
    if (expanded || distance < width * 0.4) {
      const spot = toMap(waypoint.x, waypoint.z);
      ctx.lineWidth = 1.5;
      ctx.strokeStyle = '#ffd35c';
      ctx.beginPath();
      ctx.arc(...spot, 7 + 1.5 * Math.sin(performance.now() / 220), 0, Math.PI * 2);
      ctx.stroke();
      dot(spot, 2.5, '#ffd35c', '#3a2602');
      return;
    }
    // Fuera de la vista: punta en el borde del mapa, orientada al destino
    const edge = width / 2 - 11;
    this.drawArrow(
      width / 2 + (dx / distance) * edge,
      height / 2 + (dy / distance) * edge,
      Math.atan2(dx, -dy),
      7.5,
      '#ffd35c',
      '#3a2602'
    );
  }
  // Un sistema completo con el centro en el origen del dibujo. labels: nombres ya ubicados, o nulo si no van
  drawSystem({ planets, enemies, conquered, scale, labels }) {
    const { ctx, expanded, width } = this;
    const { station, look, world } = game;
    const at = ({ x, z }) => [x * scale, z * scale * MAP_TILT];
    const circle = (spot, radius, color) => {
      ctx.fillStyle = color;
      ctx.beginPath();
      ctx.arc(...at(spot), radius, 0, Math.PI * 2);
      ctx.fill();
    };
    // Área difusa: intensa en el centro y transparente en el borde, igual que en el espacio
    const area = (spot, radius, hex, alpha, tilt = MAP_TILT) => {
      const r = radius * scale;
      const gradient = ctx.createRadialGradient(0, 0, 0, 0, 0, r);
      gradient.addColorStop(0, rgba(hex, alpha));
      gradient.addColorStop(0.55, rgba(hex, alpha * 0.55));
      gradient.addColorStop(1, rgba(hex, 0));
      ctx.save();
      ctx.translate(...at(spot));
      ctx.scale(1, tilt);
      ctx.fillStyle = gradient;
      ctx.fillRect(-r, -r, r * 2, r * 2);
      ctx.restore();
    };
    // Órbitas
    ctx.lineWidth = 1;
    ctx.strokeStyle = expanded ? 'rgba(160, 190, 230, 0.32)' : 'rgba(160, 190, 230, 0.42)';
    planets.forEach(({ body }) => {
      if (!body) return;
      const orbit = body.config.distance * scale;
      ctx.beginPath();
      ctx.ellipse(...at(world.pivot(body)), orbit, orbit * MAP_TILT, 0, 0, Math.PI * 2);
      ctx.stroke();
    });
    area(station.center, QFWorld.SAFE_RADIUS * 1.2, look.safe, 0.7);
    if (game.haven) area(game.haven.center, QFWorld.SAFE_RADIUS * 1.2, HAVEN_COLOR, 0.6);
    game.holes.forEach(({ center, config, data }) => area(center, config.radius * data.reach, 0x8a3cff, 0.55 + 0.4 * data.surge, 1));
    game.threatAreas.forEach(({ planet, radius, hostile }) => {
      if (hostile) area(planet.center, radius * 1.15, look.threat, 0.85, 1);
      else area(planet.center, radius * 0.8, 0x50c8ff, 0.45, 1);
    });
    game.zones.forEach((zone) => area(zone, zone.radius * 1.4, 0xffaa3c, 0.9));

    const spot = at(station.center);
    if (labels) labels.push({ x: spot[0] + 33, y: spot[1] - 4, half: 30 });
    planets.forEach(({ center, body, sun, config }) => {
      if (sun) area(center, config.radius * 2.6, config.color, 0.75, 1);
      const radius = Math.max(expanded ? 3 : 2.5, config.radius * scale);
      circle(center, radius, sun ? '#fff6dc' : cssColor(config.color));
      if (!body) return;
      const free = conquered.includes(body.config.name);
      if (!labels) return;
      const [x, y] = at(center);
      ctx.fillStyle = free ? '#7dffc0' : '#ffffff';
      ctx.font = '600 11px Oxanium, system-ui, sans-serif';
      ctx.textAlign = 'center';
      const label = `${free ? '✓ ' : ''}${body.config.name} · ${body.level}`;
      // Arriba del planeta, o abajo si pisaría otro nombre
      const half = ctx.measureText(label).width / 2 + 3;
      const labelX = Math.max(half - width / 2, Math.min(width / 2 - half, x));
      const overlaps = (labelY) =>
        labels.some((other) => Math.abs(other.y - labelY) < 13 && Math.abs(other.x - labelX) < other.half + half);
      const labelY = overlaps(y - radius - 5) ? y + radius + 14 : y - radius - 5;
      labels.push({ x: labelX, y: labelY, half });
      ctx.fillText(label, labelX, labelY);
    });

    // De quién es cada mitad del mapa
    if (labels && world.system.still) {
      ctx.font = '700 11px Oxanium, system-ui, sans-serif';
      ctx.textAlign = 'center';
      world.suns.forEach((sun, i) => {
        const side = QFWorld.SIDES[planets.find(({ body }) => body?.config.around === i).body.config.side];
        ctx.fillStyle = cssColor(QFWorld.DAMAGE_TYPES[side.type].color);
        ctx.fillText(side.name.toUpperCase(), at(sun)[0], 16 - this.height / 2);
      });
    }
    // Agujeros negros: un disco oscuro con aro
    game.holes.forEach(({ center, config }) => {
      const [x, y] = at(center);
      const radius = Math.max(expanded ? 4 : 3, config.radius * scale * 1.3);
      ctx.fillStyle = '#000000';
      ctx.strokeStyle = '#c77dff';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(x, y, radius, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      if (labels) this.drawLabel('Agujero negro', x, y, radius);
    });
    // Estación y refugio: rombos, con su patrulla
    game.docks.forEach((dock) => {
      const [x, y] = at(dock.center);
      ctx.fillStyle = dock.isHaven ? '#ffc861' : '#ffffff';
      ctx.beginPath();
      ctx.moveTo(x, y - 5);
      ctx.lineTo(x + 5, y);
      ctx.lineTo(x, y + 5);
      ctx.lineTo(x - 5, y);
      ctx.fill();
      if (labels && dock.isHaven) this.drawLabel('Refugio', x, y, 5);
      else if (labels) {
        ctx.font = '600 11px Oxanium, system-ui, sans-serif';
        ctx.textAlign = 'left';
        ctx.fillText('Estación', x + 9, y - 4);
      }
    });
    world.patrol.forEach((ship) => {
      if (!expanded || ship.state !== 0) circle(ship, 1.5, '#8dffd8');
    });
    game.saga.actors.forEach((actor) => actor.mark && circle(actor, 3.4, actor.mark));
    // Los que patrullan ya están marcados con el área roja: solo se ven los que atacan y los jefes
    enemies.forEach(({ health, data, attacking }) => {
      if (health <= 0 || (!data.boss && data.rogue !== 'blob' && data.state === 0)) return;
      if (data.stealth) return; // no figura en el radar
      if (data.rogue === 'blob') {
        circle(data, 2.6, '#c77dff');
        return;
      }
      circle(data, data.titan ? 6 : data.rogue === 'tanker' ? 5 : data.boss ? 4 : 1.8, data.rogue === 'tanker' ? '#ffd23a' : data.boss ? '#ff4fe0' : attacking ? '#ff5a68' : '#ffae5c');
    });
  }
  // Nombre centrado arriba del punto, o abajo si se saldría del mapa
  drawLabel(text, x, y, radius) {
    const { ctx, width, height } = this;
    ctx.fillStyle = '#ffffff';
    ctx.font = '600 11px Oxanium, system-ui, sans-serif';
    ctx.textAlign = 'center';
    const half = ctx.measureText(text).width / 2 + 3;
    const isLow = y - radius - 16 < -height / 2;
    ctx.fillText(text, Math.max(half - width / 2, Math.min(width / 2 - half, x)), isLow ? y + radius + 13 : y - radius - 6);
  }
  clearWaypoint() {
    this.waypoint = null;
  }

  getView(playerPos) {
    if (!this.width) this.measure();
    const { width, height } = this;
    if (this.expanded) {
      const fit = Math.min(width, height / MAP_TILT);
      return { width, height, scale: fit / (game.world.half * 2), x: 0, z: 0 };
    }
    return { width, height, scale: width / MAP_SPAN, x: playerPos.x, z: playerPos.z };
  }
}
class EventLogger {
  constructor() {
    this.events = [];
    this.maxEvents = 50; // Keep last 50 events
    this.visible = false;
    this.createEventPanel();
  }

  createEventPanel() {
    const panel = document.createElement('div');
    panel.id = 'eventsPanel';
    panel.className = 'panel';
    panel.innerHTML = `
      <div id="eventsHeader"><span>Eventos</span><button id="eventsToggle" aria-label="Cerrar">×</button></div>
      <div id="eventsContent"></div>
    `;
    const openBtn = document.createElement('button');
    openBtn.id = 'eventsOpenBtn';
    openBtn.textContent = '☰';
    openBtn.title = 'Eventos';
    openBtn.setAttribute('aria-label', 'Eventos');
    document.getElementById('mapPanel').append(openBtn);
    document.getElementById('gameContainer').append(panel);
    this.setupEventListeners();
  }

  setupEventListeners() {
    ['eventsToggle', 'eventsOpenBtn'].forEach((id) => {
      const btn = document.getElementById(id);
      btn.addEventListener('click', () => {
        this.togglePanel();
        btn.blur(); // si queda con foco, la barra espaciadora lo activa al disparar
      });
    });
  }

  togglePanel() {
    this.visible = !this.visible;
    const panel = document.getElementById('eventsPanel');
    const openBtn = document.getElementById('eventsOpenBtn');

    panel.classList.toggle('visible', this.visible);
    openBtn.classList.toggle('hidden', this.visible);
  }

  logEvent(message, type = 'system') {
    const timestamp = new Date().toLocaleTimeString();
    const event = {
      id: Date.now() + Math.random(),
      message,
      type,
      timestamp
    };

    this.events.unshift(event);

    // Limit events array size
    if (this.events.length > this.maxEvents) {
      this.events = this.events.slice(0, this.maxEvents);
    }

    this.updateDisplay();
  }

  updateDisplay() {
    const content = document.getElementById('eventsContent');
    if (!content) return;
    content.replaceChildren(
      ...this.events.map((event) => {
        const entry = document.createElement('div');
        entry.className = `event-entry event-${event.type}`;
        const time = document.createElement('span');
        time.className = 'event-timestamp';
        time.textContent = event.timestamp;
        const text = document.createElement('div');
        text.className = 'event-content';
        text.textContent = event.message;
        entry.append(time, text);
        return entry;
      })
    );
    content.scrollTop = 0;
  }

  // Convenience methods for different event types

  logEnemyDefeated(enemy) {
    this.logEvent(`⚡ ${enemy.name} eliminado`, 'enemy-defeated');
  }

  logSystem(message) {
    this.logEvent(`📡 ${message}`, 'system');
  }
}
// Naves del jugador. weapon: arma con la que empieza, además del Blaster
const SHIPS = {
  player: { name: 'Pionera', health: 1000, shield: 300, energy: 100, speed: 1, weapon: 8 },
  fighter: { name: 'Caza', health: 900, shield: 250, energy: 110, speed: 1.1, weapon: 2 },
  interceptor: { name: 'Interceptor', health: 700, shield: 350, energy: 100, speed: 1.25, weapon: 7 },
  heavy: { name: 'Pesado', health: 1600, shield: 400, energy: 90, speed: 0.75, weapon: 3 },
  scout: { name: 'Explorador', health: 600, shield: 250, energy: 130, speed: 1.4, weapon: 6 },
  purplediamond: { name: 'Diamante', health: 900, shield: 500, energy: 110, speed: 0.95, weapon: 5 },
  doradito: { name: 'Doradito', health: 800, shield: 300, energy: 140, speed: 1.1, weapon: 4 }
};
CustomShip.register(SHIPS); // la nave hecha en shipeditor.html, si hay una
// Mejoras del taller: cada nivel suma step a la base
const UPGRADES = {
  damage: { name: 'Daño', step: 0.15, detail: '+15% de daño' },
  rate: { name: 'Cadencia', step: 0.1, detail: '+10% de cadencia' },
  shield: { name: 'Escudo', step: 0.2, detail: '+20% de escudo' },
  engine: { name: 'Motor', step: 0.06, detail: '+6% de velocidad' }
};
const UPGRADE_COSTS = [40, 80, 150, 260, 420, 700, 1100, 1700, 2600, 3900, 5600, 8000];
const WEAPON_PRICE = 350;
// Diferencia de nivel con un enemigo. free: niveles sin efecto. taken y dealt: cuánto sube lo que pega y baja lo que recibe por cada uno más
const HAVEN_COLOR = 0xffb84a;
const HAVEN_SCALE = 0.72;
const MARKET = { size: 3, minutes: 15, price: 8, above: 4 }; // mercado del refugio. above: niveles por encima del planeta más difícil del sistema
const LEVEL_GAP = { free: 3, taken: 0.1, dealt: 0.07 };

// Progreso del jugador, guardado en este navegador
class Progress {
  static KEY = 'quantumfrontier-v1';
  constructor(ship = 'player') {
    this.ship = ship;
    this.system = 'helios';
    this.score = 0;
    this.level = 1; // nivel del piloto y cuánto lleva del siguiente (ver experience, en gear.js)
    this.xp = 0;
    this.scrap = 0;
    this.weapons = [1, SHIPS[ship].weapon].sort((a, b) => a - b);
    this.loadout = [...this.weapons]; // armas equipadas, en el orden de las teclas 1 a 5
    this.upgrades = { damage: 0, rate: 0, shield: 0, engine: 0 };
    this.artifacts = []; // la bodega (ver gear.js)
    this.equipped = []; // números de los artefactos que lleva puestos
    this.nextArtifact = 1;
    this.bigCargo = false;
    this.dryKills = 0; // derribos seguidos sin encontrar un artefacto
    this.capsules = []; // cápsulas selladas: { danger, system } de donde salieron
    this.items = { health: 0, speed: 0, damage: 0 }; // cápsulas de uso guardadas
    this.visited = []; // planetas visitados, para los textos de la historia
    this.conquered = []; // planetas con el jefe vencido: se puede aterrizar aunque vuelva la guardia
    this.market = null; // lo que vende el refugio: { system, until, items }
    this.mission = null; // trabajo en curso: { id, planet, done }
    this.saga = { chapter: 0, step: 0, version: SAGA_VERSION, back: null, again: [] }; // por dónde va la historia (SAGA, en story.js). back: adónde volver si está repitiendo un capítulo
  }
  static load() {
    let data;
    try {
      data = JSON.parse(localStorage.getItem(this.KEY));
    } catch {
      return null;
    }
    if (!data) return null;
    data.ship = this.savedShip(data.ship);
    if (!Object.hasOwn(SHIPS, data.ship)) return null;
    const progress = new Progress(data.ship);
    const number = (value, max) => (Number.isFinite(value) ? Math.max(0, Math.min(max, Math.floor(value))) : 0);
    const list = (value) => (Array.isArray(value) ? value : []);
    const names = (value) => list(value).filter((name) => typeof name === 'string');
    if (Object.hasOwn(QFWorld.SYSTEMS, data.system)) progress.system = data.system;
    progress.score = number(data.score, 1e9);
    const isOld = !Number.isFinite(data.level);
    progress.level = isOld ? OldSave.level(progress.score, names(data.conquered)) : Math.max(1, number(data.level, QFWorld.TOP_PILOT));
    progress.xp = Number.isFinite(data.xp) ? Math.max(0, Math.min(levelCost(progress.level), data.xp)) : 0;
    progress.scrap = number(data.scrap, 1e9);
    const owned = new Set([...progress.weapons, ...list(data.weapons).filter((id) => Object.hasOwn(WEAPONS, id))]);
    progress.weapons = [...owned].map(Number).sort((a, b) => a - b);
    // Las partidas anteriores no tenían equipo: se arma con las primeras armas
    const equipped = [...new Set(list(data.loadout))].filter((id) => progress.weapons.includes(id));
    progress.loadout = (equipped.length ? equipped : progress.weapons).slice(0, LOADOUT_SIZE);
    Object.keys(UPGRADES).forEach((key) => {
      progress.upgrades[key] = number(data.upgrades?.[key], UPGRADE_COSTS.length);
    });
    progress.artifacts = list(data.artifacts).map((item) => Artifacts.clean(isOld ? OldSave.artifact(item) : item)).filter(Boolean).slice(0, CARGO.bigSize);
    progress.nextArtifact = Math.max(0, ...progress.artifacts.map(({ id }) => id)) + 1;
    progress.bigCargo = data.bigCargo === true;
    progress.equipped = [...new Set(list(data.equipped))]
      .filter((id) => progress.artifacts.some((item) => item.id === id))
      .slice(0, Cargo.slots(progress));
    progress.capsules = list(data.capsules)
      .filter((capsule) => Object.hasOwn(QFWorld.SYSTEMS, capsule?.system))
      .map(({ system, danger }) => ({ system, danger: Math.max(1, number(isOld ? danger * 4.5 : danger, QFWorld.TOP_FOE)) }))
      .slice(0, CARGO.capsules);
    Object.keys(ITEMS).forEach((key) => (progress.items[key] = number(data.items?.[key], ITEM_MAX)));
    if (Object.hasOwn(QFWorld.SYSTEMS, data.market?.system) && Number.isFinite(data.market.until)) {
      progress.market = { system: data.market.system, until: data.market.until, items: list(data.market.items).map((item) => Artifacts.clean(item)).filter(Boolean).slice(0, MARKET.size) };
    }
    progress.visited = names(data.visited);
    progress.conquered = names(data.conquered);
    // Las partidas anteriores empiezan la historia nueva desde el principio, con todo lo que ya tenían
    const chapter = number(data.saga?.chapter, SAGA.length);
    const place = (index, step) => number(step, (SAGA[index]?.steps.length ?? 1) - 1);
    progress.saga = { chapter, step: place(chapter, data.saga?.step), version: SAGA_VERSION, back: null, again: names(data.saga?.again) };
    const { back } = data.saga ?? {};
    if (back && Number.isFinite(back.chapter)) {
      const from = number(back.chapter, SAGA.length);
      progress.saga.back = { chapter: from, step: place(from, back.step) };
    }
    // Cambiaron los pasos de los capítulos desde Vesper: el que estaba a medias empieza de nuevo
    if (data.saga?.version !== SAGA_VERSION && chapter >= SAGA.findIndex(({ again }) => again)) progress.saga.step = 0;
    if (data.mission && Progress.findMission(data.mission)) {
      progress.mission = { id: data.mission.id, planet: data.mission.planet, done: number(data.mission.done, 1000) };
    }
    return progress;
  }
  save() {
    try {
      localStorage.setItem(Progress.KEY, JSON.stringify(this));
    } catch {
      // sin almacenamiento (modo privado): se juega igual, sin guardar
    }
  }
  static findMission({ id, planet }) {
    return PLANET_SERVICES[planet]?.missions.find((mission) => mission.id === id);
  }
  // Valores finales de la nave: base, mejoras del taller, bonus propios y artefactos. equipped: otro conjunto, para comparar
  getStats(equipped = this.equipped) {
    const ship = SHIPS[this.ship];
    const { mods, burst = false, quirk } = perksOf(this.ship);
    const { damage, rate, shield, engine } = this.upgrades;
    const power = QFWorld.powerOf(this.level); // lo que multiplica el nivel del piloto
    const total = { ...mods, armor: (mods.armor || 0) * power };
    const quirks = new Set(quirk ? [quirk] : []);
    const add = ([key, value]) => (total[key] = (total[key] || 0) + value);
    equipped.forEach((id) => {
      const item = this.artifacts.find((other) => other.id === id);
      item?.lines.forEach(add);
      if (item?.quirk) quirks.add(item.quirk);
    });
    quirks.forEach((id) => Object.entries(QUIRKS[id].mods || {}).forEach(add));
    const sum = (key) => total[key] || 0;
    const share = (key, max = Infinity) => Math.min(max, sum(key) / 100);
    let hull = (ship.health * power + sum('hullFlat')) * Math.max(0.3, 1 + share('hull'));
    let guard = (ship.shield * power * (1 + shield * UPGRADES.shield.step) + sum('shieldFlat')) * (1 + share('shield'));
    // Los sobredimensionados cambian una parte de uno por el otro, multiplicada por 1,5
    const toHull = guard * share('bigHull', 0.9);
    const toShield = hull * share('bigShield', 0.75);
    hull += toHull * 1.5 - toShield;
    guard += toShield * 1.5 - toHull;
    const allDamage = 1 + damage * UPGRADES.damage.step + share('damage');
    const byType = (value) => Object.fromEntries(QFWorld.TYPE_LIST.map((type) => [type, value(type)]));
    return {
      health: Math.round(hull),
      shield: Math.round(guard),
      energy: Math.round(ship.energy * (1 + share('power'))),
      energyRegen: 1 + share('powerRegen'),
      shieldRegen: 1 + share('shieldRegen'),
      speed: ship.speed * (1 + engine * UPGRADES.engine.step + share('speed', 0.75)),
      power,
      damage: allDamage * power,
      damageOf: byType((type) => (allDamage + share(type)) * power),
      resist: byType((type) => Math.min(0.75, share('resist') + share(`${type}Resist`))),
      armor: sum('armor'),
      cooldown: 1 / (1 + rate * UPGRADES.rate.step + share('rate', 2.5)),
      recharge: 1 / (1 + share('recharge', 1)), // se suma al anterior en las armas pesadas
      first: share('first'),
      close: share('close'),
      homing: share('homing'),
      area: share('area'),
      dot: share('dot'),
      dodge: share('dodge', 0.5),
      quirks,
      scrap: share('scrap'),
      loot: sum('loot'),
      burst
    };
  }

  static savedShip(ship) {
    const wantsCustom = new URLSearchParams(location.search).get('ship') === 'custom';
    if (wantsCustom && SHIPS.custom) return 'custom';
    if (ship === 'custom' && !SHIPS.custom) return 'fighter'; // se borró la nave guardada
    return ship;
  }
}

// Lo del jugador es igual en todos lados: Equipo y, al lado, Diario
const OWN_TABS = [
  ['loadout', 'Equipo'],
  ['book', 'Diario']
];
// Pestañas que aparecen al aterrizar: Historia, Taller, Tienda y Trabajos
class PlanetMenu {
  constructor(game) {
    this.game = game;
    this.gear = new GearPanel(game, this);
    this.tabs = document.getElementById('planetTabs');
    this.story = document.getElementById('dialogueText');
    this.chapter = document.getElementById('chapterTitle');
    this.panel = document.getElementById('planetPanel');
    this.scrap = document.getElementById('planetScrap');
  }
  open(planetName) {
    this.planetName = planetName;
    this.services = PLANET_SERVICES[planetName];
    const tabs = [['story', 'Historia']];
    if (this.services.workshop) tabs.push(['workshop', 'Taller']);
    if (this.services.shop) tabs.push(['shop', 'Tienda']);
    tabs.push(['missions', 'Trabajos'], ...OWN_TABS);
    this.setTabs(tabs);
  }
  show(tab) {
    if (tab === 'map') {
      this.game.openStarMap();
      return;
    }
    if (tab !== 'loadout') this.gear.leave();
    this.tab = tab;
    [...this.tabs.children].forEach((button) => button.classList.toggle('active', button.dataset.tab === tab));
    this.story.hidden = this.chapter.hidden = tab !== 'story';
    this.panel.hidden = tab === 'story';
    this.render();
  }
  render() {
    const { progress } = this.game;
    this.scrap.textContent = `◆ ${progress.scrap}`;
    this.scrap.title = 'Chatarra';
    const rows = {
      workshop: () => this.workshopRows(),
      shop: () => [this.repairRow(), ...this.weaponRows(SHOP_WEAPONS)],
      armory: () => [this.repairRow(), ...this.weaponRows(STATION_WEAPONS[progress.system])],
      market: () => this.marketRows(),
      missions: () => this.missionRows(),
      loadout: () => this.gear.render(),
      book: () => this.game.book.rows(this)
    }[this.tab];
    // Antes de salir: si quedaba la forma de Equipo, Historia se veía con los textos encimados
    document.getElementById('dialogueBox').classList.toggle('gear', this.tab === 'loadout');
    if (!rows) return;
    // Al tocar un botón la lista se arma de nuevo: queda en el mismo lugar
    const place = this.panel.dataset.tab === this.tab ? this.panel.scrollTop : 0;
    this.panel.dataset.tab = this.tab;
    this.panel.replaceChildren(...rows());
    this.panel.scrollTop = place;
    this.gear.restore();
  }
  row(title, detail, label, onClick, enabled = true) {
    const row = document.createElement('div');
    row.className = 'planet-row';
    const info = document.createElement('div');
    const name = document.createElement('strong');
    name.textContent = title;
    const text = document.createElement('span');
    text.textContent = detail;
    info.append(name, text);
    row.append(info);
    if (label) {
      const button = document.createElement('button');
      button.textContent = label;
      button.disabled = !enabled;
      button.addEventListener('click', () => {
        onClick();
        this.render();
      });
      row.append(button);
    }
    return row;
  }
  workshopRows() {
    const { upgrades, scrap } = this.game.progress;
    return Object.entries(UPGRADES).map(([key, { name, detail }]) => {
      const level = upgrades[key];
      const cost = UPGRADE_COSTS[level];
      const title = `${name} ${level}/${UPGRADE_COSTS.length}`;
      if (cost === undefined) return this.row(title, 'Nivel máximo');
      return this.row(title, detail, `◆ ${cost}`, () => this.game.buyUpgrade(key, cost), scrap >= cost);
    });
  }

  missionRows() {
    const { game } = this;
    const { mission } = game.progress;
    const rows = [];
    if (mission) {
      const active = Progress.findMission(mission);
      const count = active.type === 'kill' ? ` (${mission.done}/${active.count})` : '';
      const isDone = game.isMissionDone();
      rows.push(this.row(isDone ? `Listo: se cobra en ${mission.planet} o en la estación` : 'Trabajo en curso', active.text + count, 'Dejar', () => game.dropMission()));
    }
    this.services.missions.forEach((item) => {
      if (mission?.id === item.id) return;
      const accept = () => game.acceptMission(item.id, this.planetName);
      rows.push(this.row(`Paga ${item.reward} de chatarra y un artefacto`, item.text, 'Aceptar', accept, !mission));
    });
    return rows;
  }

  openStation(tab = 'armory') {
    this.setTabs([
      ...(tab === 'story' ? [['story', 'Historia']] : []),
      ['armory', 'Armería'],
      ['workshop', 'Taller'],
      ...OWN_TABS,
      ['map', 'Mapa']
    ]);
    this.show(tab);
  }
  openHaven(tab = 'market') {
    this.setTabs([
      ...(tab === 'story' ? [['story', 'Historia']] : []),
      ['market', 'Mercado'],
      ['workshop', 'Taller'],
      ...OWN_TABS
    ]);
    this.show(tab);
  }
  // Artefactos de más nivel que los del sistema. Quedan guardados: salir y volver a entrar no los cambia
  marketRows() {
    const { game } = this;
    const { progress } = game;
    const { name } = game.world.system;
    const list = game.stockMarket();
    const minutes = Math.max(1, Math.ceil((progress.market.until - Date.now()) / 60000));
    return [
      this.repairRow(),
      this.note(`Artefactos de más nivel que los de ${name}. ${list.length ? 'Cambian' : 'No queda ninguno: llegan otros'} en ${minutes} min.`),
      ...list.map((item) => {
        const cost = game.marketPrice(item);
        const limit = maxArtifactLevel(progress.level);
        const lines = item.lines.map(([key, value]) => modText(key, value));
        if (item.quirk) lines.push(`★ ${quirkText(item.quirk)}`);
        if (item.level > limit) lines.push(`Puedes usarlo desde el nivel ${item.level - (limit - progress.level)}`);
        const row = this.row(`${Artifacts.name(item)}, nivel ${item.level}`, lines.join('\n'), `◆ ${cost}`, () => game.buyArtifact(item), progress.scrap >= cost && !game.cargo.isFull);
        row.classList.add('market-row');
        row.querySelector('strong').style.color = cssColor(Artifacts.color(item));
        return row;
      })
    ];
  }
  // En vuelo: solo lo que se lleva encima
  openGear() {
    this.gear.section = 'artifacts';
    this.setTabs(OWN_TABS);
  }

  setTabs(tabs) {
    this.tabs.replaceChildren(
      ...tabs.map(([id, label]) => {
        const button = document.createElement('button');
        button.textContent = label;
        button.dataset.tab = id;
        button.addEventListener('click', () => this.show(id));
        return button;
      })
    );
    this.show(tabs[0][0]);
  }

  note(text) {
    const note = document.createElement('p');
    note.className = 'planet-note';
    note.textContent = text;
    return note;
  }

  weaponRow(id, label, onClick, enabled) {
    const weapon = WEAPONS[id];
    const row = this.row(weapon.name, `${weaponTags(weapon)}. ${weapon.detail}`, label, onClick, enabled);
    row.style.setProperty('--type', cssColor(weaponColor(weapon)));
    row.classList.add('weapon-row');
    row.prepend(weaponIcon(id));
    return row;
  }

  repairRow() {
    const { game } = this;
    const missing = game.stats.health - game.player.health;
    if (missing <= 0) return this.row('Reparar casco', 'El casco está intacto');
    const cost = Math.ceil((missing / game.stats.health) * 50 * (1 + (game.progress.level - 1) * 0.12));
    const enabled = game.progress.scrap >= cost;
    return this.row('Reparar casco', `Recupera ${short(missing)} de vida`, `◆ ${cost}`, () => game.buyRepair(cost), enabled);
  }

  weaponRows(ids) {
    const { game } = this;
    const { scrap, weapons } = game.progress;
    const rows = ids
      .filter((id) => !weapons.includes(id))
      .map((id) => {
        const { price = WEAPON_PRICE } = WEAPONS[id];
        return this.weaponRow(id, `◆ ${price}`, () => game.buyWeapon(id, price), scrap >= price);
      });
    return rows.length ? rows : [this.note('Ya tienes todas las armas que se venden aquí.')];
  }

  weaponLoadout() {
    const { game } = this;
    const { weapons, loadout } = game.progress;
    const { CLASSES, DAMAGE_TYPES } = QFWorld;
    const guide = Object.values(CLASSES).map(({ name, weak }) => `${name}: ${DAMAGE_TYPES[weak].name}`);
    const rows = [
      this.note(`Llevas ${loadout.length} de ${LOADOUT_SIZE} armas, en las teclas 1 a ${LOADOUT_SIZE}.`),
      this.note(`Punto débil de cada nave. ${guide.join(' · ')}`)
    ];
    const sorted = [...loadout, ...weapons.filter((id) => !loadout.includes(id))];
    sorted.forEach((id) => {
      const slot = loadout.indexOf(id);
      const equipped = slot >= 0;
      const enabled = !game.isGearLocked() && (equipped ? loadout.length > 1 : loadout.length < LOADOUT_SIZE);
      const row = this.weaponRow(id, equipped ? 'Quitar' : 'Equipar', () => game.toggleWeapon(id), enabled);
      if (equipped) row.querySelector('strong').textContent = `${slot + 1}. ${WEAPONS[id].name}`;
      rows.push(row);
    });
    return rows;
  }
}

// Lo que se ve de un enemigo. La vida, la posición y la conducta están en world.js (data)
class Enemy {
  constructor(data, system) {
    this.data = data;
    this.id = data.id;
    // Fuera de Helios las guardias tienen aspecto y nombre propios
    this.name = (!data.boss && data.rogue !== 'blob' && ENEMY_TEMPLATES[data.side || system]?.[data.look ?? data.cls].name) || data.name;
    this.hitRadius = data.titan ? 15 : data.rogue === 'tanker' ? 13 : data.rogue === 'blob' ? 7 : data.boss ? 8 : 3;
    this.windup = 0; // pasos que faltan para que el jefe embista
    this.dash = 0; // pasos que le quedan de embestida
    this.numbers = null; // daño acumulado que todavía no se mostró
    this.mesh = ShipFactory.createEnemy(data, system);
    this.mesh.position.set(data.x, 5, data.z);
    if (data.boss) this.mesh.scale.setScalar(data.titan ? TITAN_SCALE : data.rogue === 'tanker' ? TANKER_SCALE : BOSS_SCALE);
    if (data.rogue === 'blob') this.mesh.scale.setScalar(BLOB_SCALE);
    this.worn = 0; // etapas de desgaste (jefes de Vharok)
    this.scars = []; // de dónde sale humo: [x, z] en coordenadas de la nave
    this.leap = 0; // pasos que faltan para que el blob aparezca en la marca
  }
  get health() {
    return this.data.hp;
  }
  get attacking() {
    return this.data.state === 1;
  }
  // Un blob respira, sale chico del agujero, se estira hacia donde va y se aplasta antes de saltar. Al caer rebota
  wobble() {
    const { data, mesh } = this;
    const time = performance.now() / 1000 + data.id;
    const { leapTime = 1 } = this;
    const born = Math.min(1, 0.15 + Math.hypot(data.x - data.planet.x, data.z - data.planet.z) / 70);
    if (this.leap > 0) {
      this.leap--;
      if (this.leap === 0) this.land = 26;
    } else if (this.land > 0) this.land--;
    // En el primer tercio del salto se junta; después no está
    const gone = this.leap > 0 ? Math.max(0.001, 1 - (leapTime - this.leap) / (leapTime * 0.36)) : 1;
    const bounce = this.land > 0 ? Math.sin((26 - this.land) * 0.42) * (this.land / 26) * 0.35 : 0;
    const breath = 0.05 * Math.sin(time * 2.2);
    const size = BLOB_SCALE * born * gone;
    mesh.scale.set(size * (1 + breath + bounce), size * (1 - breath - bounce), size * (1 - breath * 0.5 + bounce));
    mesh.userData.live(time);
  }
  // Los jefes de Vharok se van rompiendo: con menos vida pierden piezas, se queman y echan humo
  updateWear() {
    const { data, mesh, scars } = this;
    const life = data.hp / data.maxHp;
    if (this.worn && life > 0.97 && !this.isLast) game.renewEnemy(this);
    const stage = [0.84, 0.66, 0.48, 0.3, 0.14].filter((limit) => life < limit).length;
    if (stage > this.worn) game.wearEnemy(this, stage - this.worn);
    this.worn = Math.max(this.worn, stage);
    if (!scars.length || game.tick % 3) return;
    const [x, z] = scars[Math.floor(Math.random() * scars.length)];
    const size = mesh.scale.x;
    const { r } = data;
    const spot = { x: mesh.position.x + (Math.cos(r) * x + Math.sin(r) * z) * size, y: 7, z: mesh.position.z + (Math.cos(r) * z - Math.sin(r) * x) * size };
    // Brasas y, cada tanto, una bocanada oscura
    if (game.tick % 9 === 0) game.addSmoke(spot, 0xff7a2a, 1.6 + size * 0.45);
    else if (game.tick % 6 === 0) {
      const way = Math.random() * Math.PI * 2;
      game.smoke.emit(spot.x, spot.y, spot.z, { vx: Math.cos(way) * 0.05, vz: Math.sin(way) * 0.05, size: 0.7 + size * 0.28, grow: 3, life: 70, opacity: 0.55, color: 0x4a4644, heat: 0.7 });
    }
    if (stage >= 4 && game.tick % 48 === 0) {
      const angle = Math.random() * Math.PI * 2;
      game.flashBolt(spot, { x: spot.x + Math.cos(angle) * size * 3, y: 6, z: spot.z + Math.sin(angle) * size * 3 }, 0.18, 0xffb45a, 8);
    }
  }
  // smooth: en cooperativo las posiciones llegan 10 veces por segundo y hay que suavizarlas
  // near: lleva una posición del mapa al lado más cercano a la nave propia
  update(smooth, near) {
    const { data, mesh } = this;
    if (this.isLast && data.hp <= 0) return; // su final lo dibuja missions.js
    const appeared = !mesh.visible && data.hp > 0;
    mesh.visible = data.hp > 0;
    if (!mesh.visible) {
      this.windup = this.dash = 0;
      return;
    }
    const { x, z } = near(data);
    const distance = Math.hypot(x - mesh.position.x, z - mesh.position.z);
    const factor = smooth && !appeared && distance < 30 ? 0.2 : 1;
    mesh.position.x += (x - mesh.position.x) * factor;
    mesh.position.z += (z - mesh.position.z) * factor;
    if (data.rogue === 'blob') this.wobble();
    const turn = data.r - mesh.rotation.y;
    mesh.rotation.y += Math.atan2(Math.sin(turn), Math.cos(turn)) * 0.25;
    if (this.wears || (data.side && data.boss)) this.updateWear();
    if (this.windup > 0 && --this.windup === 0) this.dash = 35;
    else if (this.dash > 0) this.dash--;
    ShipFactory.setThrust(mesh, this.attacking ? 0.7 : 0.35);
    // Color del halo según el estado: paralizado, por embestir, con ácido, quemado
    const { halo, light } = mesh.userData;
    let color = null;
    if (data.fx & 2) color = 0xff7a1a;
    if (data.fx & 4) color = 0x7dff3a;
    if (this.windup || this.dash) color = 0xff5a10;
    if (data.fx & 1) color = 0x4a7aff;
    halo.material.color.setHex(color ?? light);
    halo.material.opacity = color ? 0.85 : 0.22;
    const tints = { 0xff7a1a: 0x5a2200, 0x7dff3a: 0x1f5a08, 0xff5a10: 0x5a1a00, 0x4a7aff: 0x142a70 };
    ShipFactory.setTint(mesh, tints[color]);
    ShipFactory.refresh(mesh);
  }
}

// Lo que se ve de una nave de la patrulla. Su conducta está en world.js (data)
class PatrolShip {
  constructor(data) {
    this.data = data;
    this.mesh = ShipFactory.assemble(PATROL_TEMPLATES[data.id]);
    this.mesh.userData.halo.material.opacity = 0.5;
    this.mesh.position.set(data.x, 5, data.z);
  }
  update(smooth, near) {
    const { data, mesh } = this;
    const { x, z } = near(data);
    const distance = Math.hypot(x - mesh.position.x, z - mesh.position.z);
    const factor = smooth && distance < 30 ? 0.2 : 1;
    mesh.position.x += (x - mesh.position.x) * factor;
    mesh.position.z += (z - mesh.position.z) * factor;
    const turn = data.r - mesh.rotation.y;
    mesh.rotation.y += Math.atan2(Math.sin(turn), Math.cos(turn)) * 0.15;
    ShipFactory.setThrust(mesh, data.state ? 0.9 : 0.4);
    ShipFactory.refresh(mesh);
  }
}

class SpaceShooter {
  constructor() {
    this.initializeRenderer();
    this.initializeGameState();
    this.initializeScene();
    this.setupEventListeners();
    this.lastFrame = performance.now();
    this.pendingTime = 0;
    this.animate(this.lastFrame);
  }

  findPlanetByName(planetName) {
    return this.planets.find((planet) => planet.body?.config.name === planetName);
  }

  showNavigationNotification(targetName) {
    this.showNotification(`Ve a: ${targetName}`);
    this.eventLogger.logSystem(`Nuevo objetivo: ${targetName}`);
  }

  // Donde se puede entrar sin que sea un planeta
  get docks() {
    return [this.station, this.haven].filter(Boolean);
  }
  updatePlanets() {
    this.planets.forEach(({ mesh, air, body, sun, center, config }) => {
      const { x, z } = body || sun;
      center.set(x, 0, z);
      mesh.position.copy(center);
      mesh.userData.tick(sun?.flaring);
      if (sun) return;
      mesh.rotation.y += 0.05 / config.radius; // los grandes giran más lento
      air.position.copy(center);
    });
    this.world.suns.forEach(({ x, z }, i) => {
      this.sunLights[i].position.set(x, 20, z);
      SUNLIGHT.suns.value[i].x = x;
      SUNLIGHT.suns.value[i].y = z;
    });
    this.docks.forEach(({ mesh }) => mesh.userData.tick());
    this.holes.forEach(({ mesh, data }) => mesh.userData.tick(data.surge));
    this.threatAreas.forEach((area) => {
      const { planet, mesh, radius } = area;
      area.hostile = this.enemies.some((enemy) => enemy.data.planet === planet.body && enemy.health > 0);
      mesh.position.set(planet.center.x, -1, planet.center.z);
      mesh.material.color.setHex(area.hostile ? this.look.threat : 0x50c8ff);
      mesh.material.opacity = area.hostile ? 0.45 : 0.25;
      const reach = area.hostile ? radius : radius * 0.85;
      mesh.scale.set(reach, reach / QFWorld.TILT, 1); // rodea el disco del planeta, como se lo ve
    });
  }
  initializeRenderer() {
    this.scene = new THREE.Scene();
    this.camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0.1, 1000);
    this.lookAtGround(0, 0);
    this.renderer = new THREE.WebGLRenderer({ antialias: true });
    this.renderer.setClearColor(0x000000);
    this.fx = new Particles(this.scene);
    this.smoke = new Smoke(this.scene);
    Baker.start(this.renderer);
    this.resize();
    document.getElementById('gameContainer').appendChild(this.renderer.domElement);
  }
  spawnAlly(shipType = 'fighter', life = Infinity) {
    if (life === Infinity && this.allies.length >= CONFIG.maxAllies) return;
    const mesh = ShipFactory.create(shipType);
    const angle = Math.random() * Math.PI * 2;
    const distance = 15 + Math.random() * 10;
    mesh.position.set(
      this.playerShip.position.x + Math.cos(angle) * distance,
      5,
      this.playerShip.position.z + Math.sin(angle) * distance
    );
    if (life !== Infinity) mesh.scale.setScalar(0.6);
    this.allies.push({
      mesh,
      life,
      health: 100 * this.stats.power,
      shootCooldown: 0,
      healCooldown: 0,
      followSide: Math.random() < 0.5 ? -1 : 1,
      targetPosition: new THREE.Vector3()
    });
    this.scene.add(mesh);
  }
  calculateFormationPosition(allyIndex) {
    const positions = [
      { side: 0, back: 18 },
      { side: -15, back: 28 },
      { side: 15, back: 28 },
      { side: -25, back: 40 },
      { side: 25, back: 40 },
      { side: 0, back: 45 }
    ];
    const { side, back } = positions[allyIndex % positions.length];
    // El frente de la nave es (sin, cos) de su rotación
    const sin = Math.sin(this.playerShip.rotation.y);
    const cos = Math.cos(this.playerShip.rotation.y);
    return new THREE.Vector3(
      this.playerShip.position.x + side * cos - back * sin,
      5,
      this.playerShip.position.z - side * sin - back * cos
    );
  }
  createWaypointIndicator() {
    this.removeWaypointIndicator();
    this.waypointIndicator = createWaypointArrow();
    this.scene.add(this.waypointIndicator);
  }

  removeWaypointIndicator() {
    if (this.waypointIndicator) {
      this.removeMesh(this.waypointIndicator);
      this.waypointIndicator = null;
      document.getElementById('waypointLabel').classList.add('hidden');
    }
  }

  updateWaypointIndicator() {
    const waypoint = this.minimapManager.waypoint;

    if (!waypoint) {
      this.removeWaypointIndicator();
      return;
    }

    // El mapa da la vuelta: se apunta por el camino más corto
    const { position } = this.playerShip;
    const direction = new THREE.Vector3(
      this.world.wrap(waypoint.x - position.x),
      0,
      this.world.wrap(waypoint.z - position.z)
    );
    const { planet } = waypoint;
    const distance = Math.max(0, direction.length() - (planet ? planet.config.radius : 0));
    const isThere = planet ? this.gapTo(planet) < 30 : distance < 20;
    if (isThere) {
      if (this.waypointReachedCooldown <= 0) {
        this.showWaypointReachedNotification(waypoint);
        this.minimapManager.waypoint = null;
        this.removeWaypointIndicator();
        this.waypointReachedCooldown = 180; // 3 segundos
      }
      return;
    }
    if (!this.waypointIndicator) this.createWaypointIndicator();

    // Se dibuja en el plano de la pantalla, a la misma distancia de la nave en cualquier dirección
    const arrow = this.waypointIndicator;
    const way = direction.addScaledVector(VIEW, -direction.dot(VIEW)).normalize();
    const push = 13 + 0.9 * Math.sin(performance.now() / 260);
    arrow.position.set(position.x, 6, position.z).addScaledVector(way, push);
    faceStrip(arrow, way);
    const isFlying = this.landingState === 'none';
    arrow.visible = isFlying;
    const label = document.getElementById('waypointLabel');
    label.classList.toggle('hidden', !isFlying || this.cockpit.isSeen); // en la cabina la marca va sobre el parabrisas
    if (!isFlying || this.cockpit.isSeen) return;
    this.setText('waypointLabel', Math.round(distance));
    const point = arrow.position.clone().addScaledVector(way, 5.2).project(this.camera);
    const x = (point.x * 0.5 + 0.5) * window.innerWidth;
    const y = (point.y * -0.5 + 0.5) * viewHeight();
    label.style.transform = `translate(${x.toFixed(1)}px, ${y.toFixed(1)}px) translate(-50%, -50%)`;
  }

  showWaypointReachedNotification(waypoint) {
    if (waypoint.actor) return;
    if (waypoint.type === 'static') this.showNotification('Llegaste al destino', true);
    this.audioManager.playWeaponSwitch();
  }
  showWaypointSetFeedback(x, y) {
    // Create brief visual feedback for mobile users
    const feedback = document.createElement('div');
    feedback.style.cssText = `
        position: fixed;
        left: ${x}px;
        top: ${y}px;
        width: 20px;
        height: 20px;
        border: 2px solid #feca57;
        border-radius: 50%;
        background: rgba(254, 202, 87, 0.3);
        transform: translate(-50%, -50%);
        z-index: 1001;
        pointer-events: none;
        animation: waypointSetPulse 0.6s ease-out forwards;
    `;

    document.body.appendChild(feedback);

    // Add CSS if not exists
    if (!document.querySelector('#waypointSetStyles')) {
      const style = document.createElement('style');
      style.id = 'waypointSetStyles';
      style.textContent = `
            @keyframes waypointSetPulse {
                0% { transform: translate(-50%, -50%) scale(0.5); opacity: 1; }
                50% { transform: translate(-50%, -50%) scale(1.2); opacity: 0.8; }
                100% { transform: translate(-50%, -50%) scale(2); opacity: 0; }
            }
        `;
      document.head.appendChild(style);
    }

    setTimeout(() => {
      if (document.body.contains(feedback)) {
        document.body.removeChild(feedback);
      }
    }, 600);
  }
  initializeGameState() {
    this.gameStarted = false;
    this.isGameOver = false;
    this.tick = 0;
    this.world = new QFWorld.World();
    this.progress = new Progress();
    this.cargo = new Cargo(this);
    this.stats = this.progress.getStats();
    this.nextBurst = 0; // paso desde el que el Guardián puede soltar otro pulso
    // Cualidades (QUIRKS, en gear.js)
    this.frenzy = { count: 0, until: 0 };
    this.nextPhoenix = 0; // paso desde el que Fénix puede volver a actuar
    this.nextArc = 0;
    this.leechLeft = 0; // casco que Vampiro todavía puede devolver en este segundo
    this.fullNotice = 0;
    this.player = {
      health: this.stats.health,
      shield: this.stats.shield,
      energy: this.stats.energy,
      currentWeapon: 1,
      effects: { speed: { active: false, endTime: 0 }, damage: { active: false, endTime: 0 } }
    };
    this.playerShip = null;
    this.playerVelocity = new THREE.Vector3();
    this.selectedShipType = 'player';
    this.keys = {};
    this.shownAttack = null;
    this.attacksSeen = {};
    this.touchControls = { moveX: 0, moveY: 0, firing: false };
    this.fireQueued = false;
    this.nextShot = {};
    this.collisionCooldown = 0;
    this.sunHitCooldown = 0;
    this.acid = 0; // daño que le queda por hacer al ácido de los Sarn
    this.pools = []; // charcos que deja la marea ácida
    this.heatCooldown = 0; // pasos hasta repetir el aviso de calor
    this.cruise = 0; // 0 a 1: velocidad de crucero
    this.quietTicks = 0; // pasos sin disparar ni recibir daño
    this.thrust = 0; // empuje de los motores que se dibuja
    this.bank = 0; // inclinación al doblar
    this.sky = { x: 0, z: 0 }; // corrimiento del fondo, para que no salte cuando cambia la posición
    this.shieldDelay = 0;
    this.cloakTicks = 0;
    this.repairTicks = 0;
    this.lastHit = null; // { source, amount, tick }

    this.planets = [];
    this.station = null;
    this.haven = null; // refugio: se entra igual que a la estación
    this.holes = [];
    this.freeUntil = 0; // paso hasta el que los agujeros negros no atraen, después de caer en uno
    this.threatAreas = []; // área de cada planeta en el piso y en el mapa
    this.scenery = []; // todo lo que se cambia al viajar a otro sistema
    this.enemies = [];
    this.patrol = [];
    this.allies = [];
    this.bullets = [];
    this.enemyBullets = [];
    this.zones = [];
    this.lanes = [];
    this.debris = [];
    this.artifacts = [];
    this.mines = [];
    this.charges = [];
    this.clouds = [];
    this.empBursts = [];
    this.explosions = [];
    this.flashes = [];
    this.laserBeam = null;
    this.tractorBeam = null;

    this.landingState = 'none'; // none, landing, landed, taking_off, warp
    this.landingTarget = null;
    this.landingStartPos = null;
    this.landingStartTime = 0;
    this.landingProgress = 0;
    this.landingDuration = 5000;
    this.takeoffDirection = null;
    this.landingPrompts = new Map();
    this.typewriterSpeed = 7;
    this.typewriterTimer = null;
    this.warp = null; // el salto en curso

    this.waypointIndicator = null;
    this.waypointReachedCooldown = 0;
    this.audioManager = new AudioManager(this);
    this.soundPanel = new SoundPanel(this.audioManager);
    this.minimapManager = new MinimapManager();
    this.eventLogger = new EventLogger();
    this.book = new Book(this);
    this.planetMenu = new PlanetMenu(this);
    this.starMap = new StarMap(this);
    this.saga = new Saga(this);
    this.net = new NetClient(this);
    this.chat = new GameChat(this);
    this.cockpit = new CockpitView(this);
  }
  initializeScene() {
    addShipLights(this.scene);
    // Una luz por sol, hasta tres. Las que sobran quedan apagadas
    this.sunLights = [0, 1, 2].map(() => new THREE.PointLight(0xffffff, 0, 3200));
    this.scene.add(...this.sunLights);
    this.backdrop = new Backdrop(this.scene);
    // Halo bajo la nave propia, para no confundirla con las enemigas
    this.playerHalo = createArea(7, 0x5ff2ff, 0.4);
    this.playerHalo.renderOrder = -300;
    this.playerBubble = createSprite(ringTexture(), 13, {
      color: 0x6ac8ff,
      opacity: 0,
      additive: true,
      order: 20,
      face: true
    });
    this.scene.add(this.playerHalo, this.playerBubble);
    this.loadSystem('helios');
    this.driftCamera();
  }
  createPlayer() {
    if (this.playerShip) this.removeMesh(this.playerShip);
    this.playerShip = ShipFactory.create(this.selectedShipType);
    this.playerShip.userData.shipType = this.selectedShipType;
    this.playerShip.position.copy(this.findSpawnPoint());
    this.scene.add(this.playerShip);
    // Luces de posición en las puntas
    const { size } = this.playerShip.userData;
    this.navLights = [0xff4a4a, 0x4aff8a].map((color, i) => {
      const lamp = createSprite(glowTexture(), 1.7, { color, additive: true, order: 12, face: true });
      lamp.position.set((i ? -1 : 1) * size * 0.42, 0.5, -size * 0.12);
      this.playerShip.add(lamp);
      return lamp;
    });
  }

  switchWeapon(id) {
    if (!this.progress.loadout.includes(id)) return;
    this.player.currentWeapon = id;
    this.stopBeams();
    this.audioManager.playWeaponSwitch();
    this.renderWeaponBar();
  }
  isPlanetLandable(planet) {
    const { body, isStation } = planet;
    if (!this.saga.canLand(planet)) return false;
    if (isStation) return true;
    if (!body) return false;
    if (this.progress.conquered.includes(body.config.name) || this.saga.isGuest(body.config.name)) return true;
    return this.world.enemies.every((enemy) => enemy.planet !== body || enemy.hp <= 0);
  }
  // Nombre sobre las naves de otros jugadores, en verde los del grupo
  renderNameTags() {
    const layer = document.getElementById('nameTags');
    const players = this.net.getPlayerPositions().filter(({ name }) => name);
    while (layer.childElementCount < players.length) layer.append(document.createElement('span'));
    [...layer.children].forEach((tag, index) => {
      const player = players[index];
      const point = player && this.toScreen(player.position);
      tag.hidden = !point?.isIn;
      if (tag.hidden) return;
      if (tag.textContent !== player.name) tag.textContent = player.name;
      tag.classList.toggle('group', player.isGroup);
      tag.style.transform = `translate(${point.x.toFixed(1)}px, ${(point.y + 26).toFixed(1)}px) translateX(-50%)`;
    });
    if (this.tick % 15) return;
    document.querySelectorAll('#groupHud i').forEach((life) => {
      const player = players.find(({ user }) => user === life.dataset.user);
      life.style.setProperty('--life', player ? Math.max(0, player.health / 1000) : 1);
    });
  }
  renderLandingPrompts() {
    [...this.planets, ...this.docks].forEach((planet) => {
      let prompt = this.landingPrompts.get(planet);
      const isVisible =
        this.landingState === 'none' &&
        this.gapTo(planet) <= this.landingRange(planet) &&
        this.isPlanetLandable(planet);
      if (!isVisible) {
        if (prompt) prompt.style.display = 'none';
        return;
      }
      if (!prompt) {
        // Se crea una sola vez por planeta: recrearlo en cada cuadro impedía hacer clic
        prompt = document.createElement('div');
        prompt.className = 'landing-prompt';
        const name = document.createElement('div');
        name.className = 'landing-name';
        name.textContent = this.getPlanetName(planet);
        const button = document.createElement('button');
        button.className = 'landing-button';
        button.textContent = planet.isStation ? 'Entrar [E]' : 'Aterrizar [E]';
        // pointerdown y no click: el planeta se mueve y el botón se corre antes de soltar
        button.addEventListener('pointerdown', (e) => {
          e.preventDefault();
          this.startLanding(planet);
        });
        prompt.append(name, button);
        document.getElementById('landingPrompts').appendChild(prompt);
        this.landingPrompts.set(planet, prompt);
      }
      // Sobre la nave: el centro de un planeta grande puede quedar fuera de la pantalla.
      // En el celular, con el mapa ampliado, va debajo para no taparlo
      const lift = this.minimapManager.expanded && isSmallScreen() ? -120 : 150;
      prompt.style.display = '';
      if (this.cockpit.isOn) {
        prompt.style.left = '50%';
        prompt.style.top = `${viewHeight() * (viewHeight() > window.innerWidth ? 0.2 : 0.12)}px`;
        return;
      }
      const point = this.toScreen(this.playerShip.position);
      prompt.style.left = `${point.x}px`;
      prompt.style.top = `${point.y - lift}px`;
    });
  }
  startLanding(planet = null) {
    if (!this.gameStarted || this.landingState !== 'none') return;
    if (!planet) {
      let nearestDistance = Infinity;
      [...this.planets, ...this.docks].forEach((candidate) => {
        const distance = this.gapTo(candidate);
        if (distance > this.landingRange(candidate) || distance >= nearestDistance) return;
        if (!this.isPlanetLandable(candidate)) return;
        nearestDistance = distance;
        planet = candidate;
      });
    }
    if (!planet) return;
    this.stopBeams();
    this.endCloak();
    this.saga.finishTutorial();
    this.landingState = 'landing';
    this.landingTarget = planet;
    this.landingStartPos = this.playerShip.position.clone();
    this.landingStartTime = Date.now();
    this.landingZoom = this.camera.zoom;
    this.cruise = 0;
    this.playerVelocity.set(0, 0, 0);
    this.audioManager.playLanding();
  }
  updateLanding() {
    if (this.landingState === 'none' || this.landingState === 'warp') return;
    const { isStation, config } = this.landingTarget;
    // Se posa en la cara del planeta que mira a la cámara: así la nave se ve todo el tiempo
    const lift = isStation ? 8 : config.radius * Math.SQRT1_2;
    const center = this.landingTarget.center.clone().add(new THREE.Vector3(0, lift, lift));
    const ship = this.playerShip;
    if (this.landingState === 'landed') {
      // La nave acompaña al planeta en su órbita mientras se lee el diálogo
      ship.position.copy(center);
      this.followPlayer();
      return;
    }
    if (this.landingState === 'taking_off') {
      this.updateTakeoff(center);
      return;
    }
    const duration = isStation ? this.landingDuration * 0.3 : this.landingDuration;
    this.landingProgress = Math.min((Date.now() - this.landingStartTime) / duration, 1);
    const progress = this.easeInOutCubic(this.landingProgress);
    ship.rotation.z *= 0.9;
    // Se acerca hasta que el planeta llena la pantalla: a los chicos más, a los grandes menos
    const close = isStation ? 1.35 : Math.max(1, Math.min(1.8, 72 / config.radius));
    if (this.landingState === 'landing') {
      ship.position.lerpVectors(this.landingStartPos, center, progress);
      ship.scale.setScalar(Math.max(0.05, 1 - this.landingProgress * 0.95));
      // Gira de a poco hacia donde va a posarse
      const turn = Math.atan2(center.x - this.landingStartPos.x, center.z - this.landingStartPos.z) - ship.rotation.y;
      ship.rotation.y += Math.atan2(Math.sin(turn), Math.cos(turn)) * 0.1 * Math.min(1, this.landingProgress * (isStation ? 4 : 12));
      this.setZoom(this.landingZoom + (close - this.landingZoom) * progress);
      if (this.landingProgress >= 1) {
        this.landingState = 'landed';
        this.showDialogue();
      }
    }
    // Curva hacia la cámara, para rodear el planeta en vez de atravesarlo
    ship.position.addScaledVector(VIEW, Math.sin(progress * Math.PI) * config.radius * 0.7);
    this.followPlayer();
    if (this.tick % 2 === 0) this.createTrail();
  }
  // ---------- Despegue ----------
  // Empieza en una toma amplia de la estación o el planeta, la nave enciende los motores y sale, y la cámara
  // la va siguiendo hasta quedar en la distancia de juego.
  // end: dónde termina. isDebut: abre la partida, así que no viene de ningún cartel. then: qué hacer al terminar
  takeOff(target, direction, { end = null, duration, isDebut = false, then = null } = {}) {
    const { isStation, config } = target;
    const away = (config.radius + (isStation ? 24 : 14)) / QFWorld.seen(direction.x, direction.z);
    this.landingState = 'taking_off';
    this.landingTarget = target;
    this.landingStartTime = Date.now();
    this.landingProgress = 0;
    this.takeoffDirection = direction;
    this.playerVelocity.set(0, 0, 0);
    this.launch = {
      reach: end ? { x: end.x - target.center.x, z: end.z - target.center.z } : { x: direction.x * away, z: direction.z * away },
      duration: duration ?? (isStation ? 3000 : 4600),
      isDebut,
      then,
      close: this.camera.zoom,
      // Entra el planeta completo a lo ancho
      wide: isStation ? 0.66 : Math.max(0.42, Math.min(0.85, this.camera.right / (config.radius + 14))),
      lit: false
    };
    this.showCinema(true, isDebut);
    this.audioManager.playTakeoff();
  }
  showCinema(isOn, canSkip = false) {
    const { classList } = document.getElementById('gameContainer');
    classList.toggle('cinema', isOn);
    classList.toggle('can-skip', isOn && canSkip);
  }
  skipTakeoff() {
    if (this.launch?.isDebut && this.landingProgress > 0.06) this.landingStartTime = -Infinity;
  }
  updateTakeoff(from) {
    const { launch, landingTarget, takeoffDirection: way, playerShip: ship } = this;
    const { isStation, config, center } = landingTarget;
    const time = Math.min((Date.now() - this.landingStartTime) / launch.duration, 1);
    this.landingProgress = time;
    const smooth = (start, end) => {
      const share = Math.max(0, Math.min(1, (time - start) / (end - start)));
      return share * share * (3 - 2 * share);
    };
    // Primero junta empuje y después sale cada vez más rápido
    const hold = 0.2;
    const push = Math.max(0, (time - hold) / (1 - hold));
    const path = push ** 1.9;
    const end = new THREE.Vector3(center.x + launch.reach.x, 5, center.z + launch.reach.z);
    ship.position.lerpVectors(from, end, path);
    // Curva hacia la cámara, para rodear el planeta en vez de atravesarlo
    if (!isStation) ship.position.addScaledVector(VIEW, Math.sin(path * Math.PI) * config.radius * 0.7);
    ship.scale.setScalar(0.3 + 0.7 * smooth(0.1, 0.62));
    ship.rotation.y = Math.atan2(way.x, way.z);
    ship.rotation.z = push ? 0.16 * Math.sin(push * Math.PI * 2) * (1 - push) : 0;
    // De la toma amplia a la distancia de juego, sin pasarse: se acerca una sola vez, mientras la nave sale, y el último tramo va con la cámara quieta
    const start = launch.isDebut ? launch.wide * 0.86 : launch.close;
    let zoom = start + (launch.wide - start) * smooth(0, 0.16);
    zoom += (1 - zoom) * smooth(0.18, 0.66);
    this.setZoom(zoom);
    const focus = smooth(0.14, 0.52);
    const { x, y, z } = ship.position;
    // El temblor del encendido
    const shake = time > 0.1 && time < 0.5 ? (0.5 - time) * 0.9 : 0;
    this.lookAtGround(
      center.x + (x - center.x) * focus + (Math.random() - 0.5) * shake,
      center.z + (z - (y - 5) - center.z) * focus + (Math.random() - 0.5) * shake
    );
    this.thrust = time < 0.08 ? 0.1 : 0.4 + 1.1 * Math.min(1, push * 2.4);
    this.launchPlasma(time, hold);
    if (time < 1) return;
    this.landingState = 'none';
    this.landingTarget = null;
    this.launch = null;
    ship.scale.setScalar(1);
    ship.position.copy(end);
    this.playerVelocity.set(way.x, 0, way.z).multiplyScalar(launch.isDebut ? 0.35 : 0.5);
    this.setZoom(1);
    this.followPlayer();
    this.showCinema(false);
    launch.then?.();
  }
  // Al encender, un golpe de luz. Después, el chorro de los motores: cuanto más empuje, más largo
  launchPlasma(time, hold) {
    const { launch, playerShip: ship } = this;
    if (time < 0.06) return;
    const { x, y, z } = ship.position;
    const size = ship.scale.x;
    const { light, flames } = ship.userData;
    if (!launch.lit) {
      launch.lit = true;
      this.flashArea({ x, z: z - (y - 5) }, 9, light, 30);
      this.fx.burst(x, z - (y - 5), 26, { speed: 0.35, life: 30, size: 1.1, color: light });
    }
    const push = time < hold ? 0.35 : Math.min(1, 0.5 + (time - hold) * 2);
    flames.forEach(({ position, userData }) => {
      if (this.tick % 2 && flames.length > 2) return;
      const at = new THREE.Vector3(position.x, position.y, userData.z ?? position.z).multiplyScalar(size).applyAxisAngle(UP, ship.rotation.y);
      this.plasma({ x: x + at.x, y: y + at.y, z: z + at.z }, ship.rotation.y + Math.PI, { light, push, size: Math.min(1.1, userData.radius * 1.5) * size });
    });
    if (time > hold) this.createTrail();
  }
  // Chorro de plasma: sale rápido y derecho, blanco adentro y del color del motor afuera
  plasma({ x, y, z }, angle, { light, push = 1, size = 1 }) {
    [
      [0xffffff, 0.7, 0.05, 11],
      [light, 1.5, 0.14, 20]
    ].forEach(([color, wide, spread, life]) =>
      this.fx.emit(x, z, {
        y,
        angle: angle + (Math.random() - 0.5) * spread,
        speed: (0.4 + 0.5 * push) * (0.8 + Math.random() * 0.4),
        life: life * (0.6 + 0.6 * push),
        size: wide * size * (0.8 + Math.random() * 0.5),
        drag: 0.97,
        color
      })
    );
  }
  findSafeTakeoffDirection({ center, body }) {
    // Hacia afuera de los soles: los planetas no comparten órbita, así que ese lado está libre
    const { x, z } = body ? this.world.pivot(body) : { x: 0, z: 0 };
    return new THREE.Vector3(center.x - x, 0, center.z - z).normalize();
  }

  easeInOutCubic(t) {
    return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
  }

  showDialogue() {
    const { isStation } = this.landingTarget;
    const name = this.getPlanetName(this.landingTarget);
    document.getElementById('dialogueBox').classList.toggle('station', Boolean(isStation));
    this.setText('dialogueTitle', name);
    this.setText('takeOffBtn', isStation ? 'Salir' : 'Despegar');
    this.progress.save();
    this.collectMission(name, isStation);
    if (this.landingTarget.isHaven) {
      const scene = this.saga.docked();
      this.planetMenu.openHaven(scene ? 'story' : 'market');
      this.setAction(scene?.action);
      if (scene) {
        this.setText('chapterTitle', scene.title);
        this.typeWriter(scene.text.join('\n\n'), 'dialogueText');
      }
    }
    else if (isStation) {
      const scene = this.saga.docked();
      if (!scene) {
        this.openStarMap();
        return;
      }
      this.planetMenu.openStation('story');
      this.setAction(null);
      this.setText('chapterTitle', scene.title);
      this.typeWriter(scene.text.join('\n\n'), 'dialogueText');
      this.progress.save();
    } else this.showPlanetStory(name);
    document.getElementById('dialogueSystem').classList.remove('hidden');
  }
  // La estación abre en el mapa estelar. Desde ahí se pasa a la armería, el taller o el equipo
  openStarMap() {
    document.getElementById('dialogueSystem').classList.add('hidden');
    this.planetMenu.gear.leave();
    this.updateGearBadge();
    this.starMap.open();
  }
  openStationServices(tab) {
    this.starMap.close();
    this.planetMenu.openStation(tab);
    document.getElementById('dialogueSystem').classList.remove('hidden');
  }
  typeWriter(text, elementId) {
    const element = document.getElementById(elementId);
    const showMore = () => element.classList.toggle('more', element.scrollHeight - element.scrollTop - element.clientHeight > 12);
    element.onscroll = showMore;
    clearInterval(this.typewriterTimer);
    element.textContent = '';
    element.scrollTop = 0;
    const start = Date.now();
    this.typewriterTimer = setInterval(() => {
      const index = Math.ceil((Date.now() - start) / this.typewriterSpeed);
      element.textContent = text.slice(0, index);
      showMore();
      if (index >= text.length) clearInterval(this.typewriterTimer);
    }, this.typewriterSpeed);
  }
  closeDialogue() {
    if (this.isGearOpen) {
      this.toggleGear(false);
      return;
    }
    if (this.landingState !== 'landed') return;
    clearInterval(this.typewriterTimer);
    document.getElementById('dialogueSystem').classList.add('hidden');
    this.planetMenu.gear.leave();
    this.updateGearBadge();
    this.setAction(null);
    this.takeOff(this.landingTarget, this.findSafeTakeoffDirection(this.landingTarget));
    if (this.landingTarget.isHaven) this.saga.leftHaven();
    if (this.landingTarget.isStation) return;
    this.saga.tookOff();
    this.setInitialWaypoint(0);
  }
  getPlanetName(planet) {
    return planet.isStation ? planet.name : planet.body.config.name;
  }
  fireWeapon(weapon) {
    const { position, rotation } = this.playerShip;
    const { audioManager } = this;
    if (weapon.kind === 'shots') {
      const shot = this.has('split')
        ? {
            ...weapon,
            count: (weapon.count || 1) + 2,
            spread: Math.max(weapon.spread || 0, 0.16),
            damage: weapon.damage * 0.7,
            dot: weapon.dot && weapon.dot * 0.7
          }
        : weapon;
      this.spawnShots(shot, position, rotation.y);
      return true;
    }
    if (weapon.kind === 'beam') return this.fireLaser(weapon);
    if (weapon.kind === 'mine') return this.fireMine(weapon);
    if (weapon.kind === 'emp') return this.fireEMPBurst();
    if (weapon.kind === 'rail') return this.fireRail(weapon);
    if (weapon.kind === 'nova') {
      this.explodeAt(position, weapon.aoe, this.playerDamage(weapon.damage, weapon), weapon);
      return true;
    }
    if (weapon.kind === 'chain') return this.fireChain(weapon);
    if (weapon.kind === 'cloud') {
      const direction = this.getPlayerDirection();
      this.createCloud(position.clone().addScaledVector(direction, 24), weapon);
      return true;
    }
    if (weapon.kind === 'drone') {
      if (this.allies.length >= CONFIG.maxAllies + 2) return false;
      this.spawnAlly('scout', 1500);
      audioManager.playPowerUp();
      return true;
    }
    if (weapon.kind === 'blink') return this.blink(weapon);
    if (weapon.kind === 'repair') {
      if (this.player.health >= this.stats.health && !this.allies.length) return false;
      this.repairTicks = 90;
      this.allies.forEach((ally) => (ally.health = 100 * this.stats.power));
      this.flashArea(position, 14, 0x5dffa8);
      audioManager.playPowerUp();
      return true;
    }
    if (weapon.kind === 'cloak') {
      this.cloakTicks = 360;
      this.setShipOpacity(0.25);
      audioManager.playPowerUp();
      return true;
    }
    return false;
  }
  fireEMPBurst() {
    const mesh = createSprite(ringTexture(), 1, { color: 0x6a9aff, additive: true, order: 65, y: 0, floor: true });
    mesh.position.copy(this.playerShip.position);
    this.empBursts.push({ mesh, life: 40, maxLife: 40, radius: 1, maxRadius: 25, reached: new Set() });
    this.scene.add(mesh);
    for (let i = 0; i < 7; i++) {
      const angle = (i / 7) * Math.PI * 2 + Math.random() * 0.6;
      const end = mesh.position.clone().add(new THREE.Vector3(Math.sin(angle) * 22, 0, Math.cos(angle) * 22));
      this.flashBolt(mesh.position, end, 0.22, 0x5a7aff, 22);
    }
    return true;
  }

  activateTractorBeam() {
    this.tractorBeam = createSprite(coneTexture(), [30, 40], { color: 0xff69d0, additive: true, order: 30 });
    this.scene.add(this.tractorBeam);
    this.audioManager.playLaser();
  }
  updateEMPBursts() {
    this.empBursts = this.empBursts.filter((emp) => {
      emp.life--;
      emp.radius = Math.min(emp.radius + 0.9, emp.maxRadius);
      emp.mesh.scale.setScalar(emp.radius * 1.08);
      emp.mesh.material.opacity = emp.life / emp.maxLife;
      this.enemies.forEach((enemy) => {
        if (enemy.health <= 0 || emp.reached.has(enemy.id)) return;
        if (enemy.mesh.position.distanceTo(emp.mesh.position) >= emp.radius) return;
        emp.reached.add(enemy.id);
        if (enemy.data.local) this.saga.pulse(enemy);
        if (this.net.connected && !enemy.data.local) this.net.disabled.add(enemy.id);
        else this.world.disable(enemy.id, 300);
      });
      if (emp.life > 0) return true;
      this.removeMesh(emp.mesh);
      return false;
    });
  }

  updateTractorBeam() {
    if (!this.tractorBeam) return;
    const { position, rotation } = this.playerShip;
    const direction = this.getPlayerDirection();
    this.tractorBeam.position.copy(position).addScaledVector(direction, 20);
    this.tractorBeam.rotation.y = rotation.y;
    this.tractorBeam.material.opacity = 0.55 + 0.2 * Math.sin(Date.now() * 0.01);
    // Chispas que viajan hacia la nave: se ve que atrae
    const [ahead, side] = [15 + Math.random() * 24, (Math.random() - 0.5) * 12];
    this.fx.emit(
      position.x + direction.x * ahead + direction.z * side,
      position.z + direction.z * ahead - direction.x * side,
      {
        angle: rotation.y + Math.PI,
        speed: 0.7,
        life: 22,
        drag: 1,
        color: 0xff8ae0
      }
    );
    this.enemies.forEach((enemy) => {
      if (enemy.health <= 0) return;
      const toEnemy = new THREE.Vector3().subVectors(enemy.mesh.position, position);
      const distance = toEnemy.length();
      // Cono de 22,5 grados hacia adelante
      if (distance >= 40 || direction.angleTo(toEnemy) >= Math.PI / 8) return;
      const amount = Math.max(0.5, ((40 - distance) / 40) * 2);
      if (this.net.connected && !enemy.data.local) this.net.pull(enemy.id, amount);
      else this.world.pull(enemy.id, position.x, position.z, amount);
      this.damageEnemy(enemy, this.playerDamage(WEAPONS[8].damage, WEAPONS[8]), WEAPONS[8], true);
    });
  }

  fireMine(weapon) {
    const mesh = createLoot('mine');
    mesh.position.copy(this.playerShip.position);
    this.mines.push({ mesh, weapon, life: 600 });
    this.scene.add(mesh);
    return true;
  }

  fireLaser(weapon) {
    this.hitAlongLine(weapon, CONFIG.weapons.laser.maxDist);
    return true;
  }
  distancePointToLine(point, lineStart, lineEnd) {
    const lineDir = new THREE.Vector3().subVectors(lineEnd, lineStart);
    const pointToStart = new THREE.Vector3().subVectors(point, lineStart);
    const t = Math.max(0, Math.min(1, pointToStart.dot(lineDir) / lineDir.dot(lineDir)));
    const projection = lineStart.clone().add(lineDir.multiplyScalar(t));
    return point.distanceTo(projection);
  }

  update() {
    if (!this.gameStarted) {
      this.driftCamera();
      return;
    }
    if (this.isPaused) {
      // Jugando solo, el juego espera. Los efectos con hora de fin también
      Object.values(this.player.effects).forEach((effect) => (effect.endTime += STEP));
      return;
    }
    this.tick++;
    this.cockpit.advance();
    this.saga.update();
    if (this.net.connected) {
      this.world.ticks = this.net.worldTicks();
      this.world.updateOrbits();
    } else this.world.step(this.getTargets());
    // En una sala solo quedan los hechos de los enemigos propios de la historia: los demás los manda el servidor
    this.world.takeEvents().forEach((event) => this.handleWorldEvent(event));
    this.updatePlanets();
    const near = (spot) => this.near(spot);
    this.enemies.forEach((enemy) => enemy.update(this.net.connected, near));
    this.patrol.forEach((ship) => ship.update(this.net.connected, near));
    if (this.warp && !this.warp.update()) this.arrive();
    this.updateLanding();
    if (this.landingState === 'none') this.updatePlayer();
    this.updateRecovery();
    this.updateAcid();
    this.fx.update();
    this.smoke.update();
    this.updateAllies();
    this.updateBullets();
    this.updateEnemyBullets();
    this.updateZones();
    this.updatePools();
    this.updateLanes();
    this.updateDebris();
    this.updateArtifacts();
    this.updateMines();
    this.updateCharges();
    this.updateClouds();
    this.updateEMPBursts();
    this.updateTractorBeam();
    this.updateCollisions();
    this.updateBackground();
    this.updateEffects();
    this.updateExplosions();
    this.updateFlashes();
    if (this.tick % 14 === 0) this.showDamageNumbers();
    this.net.update(this.tick);
    this.renderLandingPrompts();
    this.minimapManager.updateWaypoint();
    this.updateWaypointIndicator();
    if (this.waypointReachedCooldown > 0) this.waypointReachedCooldown--;
    if (this.tick % 2 === 0) this.updateMinimap();
    this.renderNameTags();
    this.updateHUD();
    if (this.tick % 600 === 0) this.progress.save();
  }
  updateAllies() {
    this.allies = this.allies.filter((ally) => {
      if (--ally.life <= 0) ally.health = 0; // los drones duran un tiempo
      if (ally.health <= 0) {
        this.audioManager.playEnemyHit(ally.mesh.position);
        this.removeMesh(ally.mesh);
        return false;
      }

      // Define all distances at the start to avoid scoping issues
      const distanceToPlayer = ally.mesh.position.distanceTo(this.playerShip.position);
      const combatRadius = 50;
      const followDistance = 25;
      const preferredCombatDistance = 20;

      // Check if player is stationary (for formation flying)
      const playerStationary = this.playerVelocity.length() < 0.05;

      // Find nearby enemies
      const nearbyEnemies = this.enemies.filter(
        (enemy) => enemy.health > 0 && enemy.mesh.position.distanceTo(ally.mesh.position) < combatRadius
      );

      // Find closest threatening enemy to this ally
      let closestThreat = null;
      let closestThreatDistance = Infinity;
      nearbyEnemies.forEach((enemy) => {
        const distance = enemy.mesh.position.distanceTo(ally.mesh.position);
        if (distance < closestThreatDistance) {
          closestThreat = enemy;
          closestThreatDistance = distance;
        }
      });

      let moveDirection = new THREE.Vector3();
      let targetLookAt = null;

      if (closestThreat) {
        // Combat mode - maintain distance and shoot
        const threat = closestThreat;
        const distanceToThreat = ally.mesh.position.distanceTo(threat.mesh.position);

        if (distanceToThreat < preferredCombatDistance * 0.7) {
          // Too close - back away while shooting
          moveDirection.subVectors(ally.mesh.position, threat.mesh.position).normalize();
          ally.mesh.position.add(moveDirection.multiplyScalar(0.6));
        } else if (distanceToThreat > preferredCombatDistance * 1.3) {
          // Too far - move closer to effective range
          moveDirection.subVectors(threat.mesh.position, ally.mesh.position).normalize();
          ally.mesh.position.add(moveDirection.multiplyScalar(0.4));
        } else {
          // Good distance - strafe around enemy
          const strafeAngle =
            Math.atan2(threat.mesh.position.z - ally.mesh.position.z, threat.mesh.position.x - ally.mesh.position.x) +
            Math.PI / 2 +
            ally.followSide * 0.5;

          moveDirection.set(Math.cos(strafeAngle), 0, Math.sin(strafeAngle));
          ally.mesh.position.add(moveDirection.multiplyScalar(0.3));
        }

        // Always look at the threat when in combat
        targetLookAt = threat.mesh.position;

        // Shoot at threat
        ally.shootCooldown--;
        if (ally.shootCooldown <= 0 && distanceToThreat < 35) {
          this.createAllyBullet(ally, threat);
          ally.shootCooldown = 35 + Math.random() * 10;
        }
      } else if (playerStationary && distanceToPlayer < followDistance * 1.5) {
        // Formation mode - arrange in formation behind player
        const allyIndex = this.allies.indexOf(ally);
        const formationPosition = this.calculateFormationPosition(allyIndex);
        const distanceToFormation = ally.mesh.position.distanceTo(formationPosition);

        // Only move if significantly out of position (reduces twitching)
        if (distanceToFormation > 5) {
          moveDirection.subVectors(formationPosition, ally.mesh.position).normalize();
          const moveSpeed = Math.min(0.25, distanceToFormation * 0.08);
          ally.mesh.position.add(moveDirection.multiplyScalar(moveSpeed));
        }

        // In formation, look at player or same direction as player
        if (distanceToFormation > 8) {
          targetLookAt = this.playerShip.position;
        } else {
          // Face same direction as player when in formation
          ally.mesh.rotation.y = this.playerShip.rotation.y;
        }
      } else {
        // Follow mode - standard following behavior
        if (distanceToPlayer > followDistance) {
          moveDirection.subVectors(this.playerShip.position, ally.mesh.position).normalize();
          ally.mesh.position.add(moveDirection.multiplyScalar(Math.max(0.7, distanceToPlayer * 0.035))); // sigue el crucero
          targetLookAt = this.playerShip.position;
        } else {
          // Escort positioning with smoother movement
          const baseDistance = 15 + ally.followSide * 3;
          const sideAngle = (ally.followSide * Math.PI) / 4 + Math.sin(Date.now() * 0.0008 + ally.followSide) * 0.05;
          const behindOffset = new THREE.Vector3(
            -Math.sin(this.playerShip.rotation.y + sideAngle) * baseDistance,
            0,
            -Math.cos(this.playerShip.rotation.y + sideAngle) * baseDistance
          );

          ally.targetPosition.copy(this.playerShip.position).add(behindOffset);
          const distanceToTarget = ally.mesh.position.distanceTo(ally.targetPosition);

          // Smoother following with deadzone
          if (distanceToTarget > 4) {
            moveDirection.subVectors(ally.targetPosition, ally.mesh.position).normalize();
            const moveSpeed = Math.min(0.35, distanceToTarget * 0.12);
            ally.mesh.position.add(moveDirection.multiplyScalar(moveSpeed));

            const targetRotation = Math.atan2(moveDirection.x, moveDirection.z);
            this.turnTowards(ally.mesh, targetRotation, 0.08);
          } else {
            // When close to position, face same direction as player
            this.turnTowards(ally.mesh, this.playerShip.rotation.y, 0.05);
          }
        }

        // Healing logic (only when not in combat)
        ally.healCooldown--;
        const healingRange = 35; // Add healing range limit

        if (ally.healCooldown <= 0 && this.player.health < this.stats.health && distanceToPlayer <= healingRange) {
          this.player.health = Math.min(this.stats.health, this.player.health + this.stats.health * 0.003);
          ally.healCooldown = 45;
          this.createHealingBeam(ally, this.playerShip);
        }
      }

      // Apply rotation smoothly if we have a target to look at
      if (targetLookAt) {
        const direction = new THREE.Vector3().subVectors(targetLookAt, ally.mesh.position);
        const targetRotation = Math.atan2(direction.x, direction.z);
        this.turnTowards(ally.mesh, targetRotation, 0.15);
      }

      // Avoidance between allies (with deadzone to reduce twitching)
      const avoidanceRadius = 12;
      this.allies.forEach((otherAlly) => {
        if (otherAlly === ally) return;
        const distance = ally.mesh.position.distanceTo(otherAlly.mesh.position);
        if (distance < avoidanceRadius && distance > 0.5) {
          const avoidDirection = new THREE.Vector3()
            .subVectors(ally.mesh.position, otherAlly.mesh.position)
            .normalize()
            .multiplyScalar((avoidanceRadius - distance) * 0.8);
          ally.mesh.position.add(avoidDirection);
        }
      });

      ally.mesh.position.y = 5;
      return true;
    });
  }

  createAllyBullet(ally, target) {
    const { x, z } = ally.mesh.position;
    const angle = Math.atan2(target.mesh.position.x - x, target.mesh.position.z - z);
    const weapon = { type: 'kinetic', damage: 0, speed: CONFIG.bullet.speed * 1.8, tint: 0x3dff9a };
    this.spawnShots(weapon, { x, z }, angle);
    this.bullets[this.bullets.length - 1].damage = this.playerDamage(20, weapon);
    this.audioManager.playFoe('energy', ally.mesh.position);
  }

  createTrail() {
    const { x, y, z } = this.playerShip.position;
    const { light, size } = this.playerShip.userData;
    const back = this.playerShip.rotation.y + Math.PI;
    const away = size * 0.6 * this.playerShip.scale.x;
    this.fx.emit(x + Math.sin(back) * away, z + Math.cos(back) * away, {
      y,
      angle: back + (Math.random() - 0.5) * 0.7,
      speed: 0.12,
      life: 45,
      size: (0.8 + Math.random() * 1.2) * this.playerShip.scale.x,
      color: light
    });
  }

  updatePlayer() {
    let moveX = 0;
    let moveZ = 0;
    const { keys, touchControls } = this;
    if (keys.KeyW || keys.ArrowUp || touchControls.moveY < -0.3) moveZ -= 1;
    if (keys.KeyS || keys.ArrowDown || touchControls.moveY > 0.3) moveZ += 1;
    if (keys.KeyA || keys.ArrowLeft || touchControls.moveX < -0.3) moveX -= 1;
    if (keys.KeyD || keys.ArrowRight || touchControls.moveX > 0.3) moveX += 1;
    const { cockpit } = this;
    // Desde adentro los costados giran la nave, adelante empuja y atrás frena (ver cockpit.js)
    const steer = cockpit.isOn && cockpit.read(keys, touchControls);
    if (steer) {
      this.playerShip.rotation.y -= cockpit.step(steer, this.playerVelocity.length());
      [moveX, moveZ] = [0, steer.push];
    }
    this.updateCruise(moveX || moveZ);
    if (this.saga.holdsSpeed || this.saga.drag < 1) this.cruise = 0;
    const effect = this.player.effects.speed.active ? CONFIG.artifacts.speed.mult : 1;
    const boost = this.stats.speed * effect * (1 + CONFIG.player.cruise * this.cruise) * this.saga.drag;
    if (steer) cockpit.thrust(this.playerVelocity, steer, CONFIG.player.maxSpeed * boost);
    else if (moveX || moveZ) {
      const acceleration = (CONFIG.player.acc * boost) / Math.hypot(moveX, moveZ);
      this.playerVelocity.x += moveX * acceleration;
      this.playerVelocity.z += moveZ * acceleration;
    }
    if (!steer) this.playerVelocity.multiplyScalar(CONFIG.player.friction).clampLength(0, CONFIG.player.maxSpeed * boost);
    const position = this.playerShip.position;
    this.flowAround(position, moveX || moveZ);
    position.add(this.playerVelocity);
    position.y = 5;

    if (this.sunHitCooldown > 0) this.sunHitCooldown--;
    const crash = this.pushOutOfPlanets(position, 3);
    if (crash?.sun) this.crashInto(crash);
    this.updateHeat(position);
    this.updateHoles(position);
    this.wrapAround(position);
    let turn = 0;
    if (this.playerVelocity.length() > 0.1) {
      this.createTrail();
      const angle = cockpit.isOn ? this.playerShip.rotation.y : Math.atan2(this.playerVelocity.x, this.playerVelocity.z);
      turn = angle - this.playerShip.rotation.y;
      turn = Math.atan2(Math.sin(turn), Math.cos(turn));
      this.playerShip.rotation.y = angle;
    }
    this.animateHull(turn);
    if (!this.isGameOver) {
      const { rotation } = this.playerShip;
      const heading = rotation.y;
      if (cockpit.isOn) rotation.y = cockpit.aim();
      this.updateWeapons();
      rotation.y = heading;
    }
    this.followPlayer();
  }

  createEnemyBullet({ id, x, z, a, d }) {
    const enemy = this.enemies[id];
    enemy.firedAt = this.tick;
    const { boss, side } = enemy.data;
    d *= this.threatOf(enemy);
    const mesh = createEnemyShot(boss, side);
    mesh.position.set(x, 5, z);
    const velocity = new THREE.Vector3(Math.sin(a), 0, Math.cos(a)).multiplyScalar(CONFIG.bullet.enemySpeed);
    faceStrip(mesh, velocity);
    this.enemyBullets.push({
      mesh,
      velocity,
      life: CONFIG.bullet.life,
      damage: d,
      side,
      type: QFWorld.SIDES[side]?.type ?? this.world.system.fire ?? 'kinetic',
      source: `Disparo de ${enemy.name}`
    });
    this.scene.add(mesh);
    this.audioManager.playFoe(this.enemyBullets[this.enemyBullets.length - 1].type, mesh.position);
  }

  updateBullets() {
    this.bullets = this.bullets.filter((bullet) => {
      const { position } = bullet.mesh;
      const { weapon } = bullet;
      bullet.life--;
      if (weapon.homing && bullet.maxLife - bullet.life > weapon.homing.delay) {
        if (!bullet.target || bullet.target.health <= 0) bullet.target = this.findNearestEnemy(position, 80);
        if (bullet.target) {
          const heading = new THREE.Vector3().subVectors(bullet.target.mesh.position, position).normalize();
          bullet.velocity.lerp(heading.multiplyScalar(bullet.speed), weapon.homing.turn);
        }
      }
      if (weapon.boomerang && bullet.life < bullet.maxLife / 2) {
        // De vuelta puede golpear otra vez a los mismos
        if (bullet.life === Math.floor(bullet.maxLife / 2) - 1) bullet.hit.clear();
        const back = new THREE.Vector3().subVectors(this.playerShip.position, position);
        if (back.length() < 4) bullet.life = 0;
        bullet.velocity.lerp(back.normalize().multiplyScalar(bullet.speed), 0.15);
      }
      position.add(bullet.velocity);
      this.animateBullet(bullet);
      const reach = weapon.reach || 0;
      const enemy = this.enemies.find(
        (e) => e.health > 0 && !bullet.hit?.has(e.id) && position.distanceTo(e.mesh.position) < e.hitRadius + reach
      );
      if (enemy) bullet.hit?.add(enemy.id);
      if (enemy && !bullet.visualOnly) {
        if (weapon.sticky) this.charges.push({ enemy, weapon, damage: bullet.damage, life: weapon.sticky });
        else if (!weapon.aoe) this.damageEnemy(enemy, bullet.damage, weapon);
      }
      if (!enemy && !bullet.visualOnly && this.saga.deflect(position)) bullet.life = 0;
      const crashed = !weapon.boomerang && this.planets.some((planet) => this.gapTo(planet, position) < 0);
      if (!crashed && bullet.life > 0 && (!enemy || weapon.pierce)) return true;
      if (weapon.aoe && !(enemy && weapon.sticky)) {
        if (bullet.visualOnly) this.flashArea(position, weapon.aoe, weaponColor(weapon));
        else this.explodeAt(position, weapon.aoe, bullet.damage, weapon);
        this.audioManager.playExplosion(1, position);
      }
      this.removeMesh(bullet.mesh);
      return false;
    });
  }
  updateEnemyBullets() {
    this.enemyBullets = this.enemyBullets.filter((bullet) => {
      const { position } = bullet.mesh;
      position.add(bullet.velocity);
      bullet.life--;
      if (this.landingState === 'none' && position.distanceTo(this.playerShip.position) < 3) {
        if (this.has('mirror') && Math.random() < 0.25) {
          const back = { type: bullet.type, damage: bullet.damage * 2, size: 0.5, tint: 0xffffff };
          const target = this.findNearestEnemy(position, 90);
          const aim = target ? target.mesh.position.clone().sub(position) : bullet.velocity.clone().negate();
          this.spawnShots(back, this.playerShip.position, Math.atan2(aim.x, aim.z));
          this.floatText(this.playerShip.position, 'Devuelto', 0xffffff, 'gain');
          this.removeMesh(bullet.mesh);
          return false;
        }
        if (Math.random() < this.stats.dodge) {
          this.floatText(this.playerShip.position, 'Esquivado', 0x8dffc4, 'gain');
          this.removeMesh(bullet.mesh);
          return false;
        }
        this.damagePlayer(bullet.damage, bullet.source, bullet.type);
        this.suffer(bullet.side, bullet.damage);
        this.removeMesh(bullet.mesh);
        return false;
      }
      const ally = this.allies.find((a) => a.health > 0 && position.distanceTo(a.mesh.position) < 3);
      if (ally) {
        ally.health -= bullet.damage;
        this.audioManager.playEnemyHit(ally.mesh.position);
        this.createDamageEffect(ally.mesh.position);
        if (ally.health <= 0) {
          this.createExplosion(ally.mesh.position);
          this.audioManager.playExplosion(1, ally.mesh.position);
        }
      }
      const guard = !ally && this.patrol.find(({ mesh }) => position.distanceTo(mesh.position) < 4);
      if (guard) ShipFactory.flash(guard.mesh, 0.5);
      const isBlocked = !ally && !guard && this.saga.strike(bullet);
      if (!ally && !guard && !isBlocked && bullet.life > 0) return true;
      this.removeMesh(bullet.mesh);
      return false;
    });
  }
  updateArtifacts() {
    this.artifacts = this.artifacts.filter((artifact) => {
      artifact.life--;
      const { mesh, phase } = artifact;
      const dx = this.playerShip.position.x - mesh.position.x;
      const dz = this.playerShip.position.z - mesh.position.z;
      const distance = Math.hypot(dx, dz);
      const isBarred = artifact.type === 'artifact' && this.cargo.isFull;
      // Lo que está cerca viene hacia la nave
      const pull = this.has('magnet') ? 3 : 1;
      if (!isBarred && distance < 30 * pull && distance > 1) {
        const step = Math.min(distance, 1.2 * pull);
        mesh.position.x += (dx / distance) * step;
        mesh.position.z += (dz / distance) * step;
      }
      mesh.children[1].rotation.y += 0.04;
      mesh.children[1].rotation.x += artifact.type === 'scrap' ? 0.03 : 0;
      const pulse = Math.sin(this.tick * 0.08 + phase);
      mesh.scale.setScalar(1 + 0.08 * pulse);
      mesh.children[0].material.opacity = 0.4 + 0.15 * pulse;
      if (isBarred && distance < 12 && this.tick >= this.fullNotice) {
        this.fullNotice = this.tick + 600;
        this.showNotification('Bodega llena: recicla artefactos en Equipo');
      }
      const taken = !isBarred && this.landingState === 'none' && distance < 6;
      if (taken) this.applyArtifactEffect(artifact);
      if (!taken && artifact.life > 0) return true;
      this.removeMesh(mesh);
      return false;
    });
  }
  updateMines() {
    this.mines = this.mines.filter((mine) => {
      mine.life--;
      mine.mesh.children[1].rotation.y += 0.02;
      mine.mesh.children[0].material.opacity = 0.5 + 0.3 * Math.sin(mine.life * 0.15);
      const triggered = this.enemies.some(
        (enemy) => enemy.health > 0 && mine.mesh.position.distanceTo(enemy.mesh.position) < 5 + enemy.hitRadius
      );
      if (triggered) this.explodeMine(mine);
      if (!triggered && mine.life > 0) return true;
      this.removeMesh(mine.mesh);
      return false;
    });
  }
  updateCollisions() {
    if (this.collisionCooldown > 0) {
      this.collisionCooldown--;
      return;
    }
    if (this.landingState !== 'none') return;
    const { position } = this.playerShip;
    const enemy = this.enemies.find((e) => e.health > 0 && e.mesh.position.distanceTo(position) < e.hitRadius + 1);
    if (!enemy) return;
    this.collisionCooldown = 60;
    this.audioManager.playCollision(position);
    if (enemy.dash) {
      this.playerVelocity.copy(position).sub(enemy.mesh.position).setY(0).normalize().multiplyScalar(2);
      this.damagePlayer(enemy.data.zoneDamage * this.threatOf(enemy), `Embestida de ${enemy.name}`);
    } else {
      this.damagePlayer(enemy.data.shotDamage * (enemy.data.boss ? 2 : 0.7) * this.threatOf(enemy), `Choque con ${enemy.name}`);
    }
  }
  updateBackground() {
    const { x, z } = this.playerShip.position;
    if (!this.warp) this.driftDust(x, z);
    this.backdrop.update(this.ground.x + this.sky.x, this.ground.z + this.sky.z, this.camera);
    this.playerHalo.position.set(x, 3, z);
    this.playerHalo.visible = this.landingState === 'none' && this.cloakTicks === 0;
    this.playerBubble.position.set(x, 6, z);
    this.playerBubble.material.opacity *= 0.93;
    ShipFactory.refresh(this.playerShip);
    if (!this.warp && !this.launch) {
      const push = Math.min(1.5, this.playerVelocity.length() / CONFIG.player.maxSpeed);
      this.thrust = push + (1 - Math.min(1, push)) * (0.1 + 0.07 * Math.sin(this.tick * 0.06)); // motores en espera
    }
    ShipFactory.setThrust(this.playerShip, this.thrust);
    this.allies.forEach(({ mesh }) => ShipFactory.setThrust(mesh, 0.6));
  }
  updateMinimap() {
    if (this.cockpit.isOn && !this.minimapManager.expanded) return; // desde la cabina está el radar
    this.minimapManager.update(
      this.playerShip.position,
      this.playerShip.rotation.y,
      this.planets,
      this.enemies,
      this.net.getPlayerPositions(),
      this.progress.conquered
    );
  }

  updateEffects() {
    const chips = [];
    Object.entries({ speed: 'Velocidad', damage: 'Daño doble' }).forEach(([type, label]) => {
      const effect = this.player.effects[type];
      const remaining = Math.ceil((effect.endTime - Date.now()) / 1000);
      if (effect.active && remaining <= 0) effect.active = false;
      if (effect.active) chips.push(`${label} ${remaining} s`);
    });
    if (this.has('frenzy') && this.tick < this.frenzy.until) chips.push(`Frenesí +${this.frenzy.count * 10}%`);
    if (this.isDesperate()) chips.push('Última Carta');
    if (this.acid > 0) chips.push('Ácido en el casco');
    if (this.cloakTicks > 0) chips.push(`Invisible ${Math.ceil(this.cloakTicks / 60)} s`);
    this.setText('effects', chips.join('\n'));
  }
  updateExplosions() {
    this.explosions = this.explosions.filter((explosion) => {
      explosion.age += 0.045;
      if (explosion.age < 1) {
        this.updateExplosion(explosion);
        return true;
      }
      this.removeMesh(explosion.mesh);
      return false;
    });
  }

  // amount: chatarra que da. item: el artefacto, o de dónde salió la cápsula
  createArtifact(position, type, amount = 0, item = null) {
    const mesh = createLoot(type, item?.lines && Artifacts.color(item));
    mesh.position.set(position.x, 3, position.z);
    this.artifacts.push({ mesh, type, amount, item, life: 1800, phase: Math.random() * Math.PI * 2 });
    this.scene.add(mesh);
  }

  dropArtifact(position) {
    const artifactTypes = ['speed', 'damage', 'health'];
    const randomType = artifactTypes[Math.floor(Math.random() * artifactTypes.length)];
    this.createArtifact(position, randomType);
  }
  applyArtifactEffect({ type, amount, item }) {
    const { position } = this.playerShip;
    if (type === 'scrap') {
      const total = Math.round(amount * (1 + this.stats.scrap));
      this.addScrap(total);
      this.floatText(position, `+${total} ◆`, CONFIG.artifacts.scrap.color, 'gain');
      this.audioManager.playScrap();
      return;
    } else if (type === 'artifact') this.gainArtifact(item, 'Artefacto');
    else if (type === 'crate') this.gainCapsule(item);
    else {
      // Las cápsulas de uso se guardan. Con la reserva llena, la que sobra se usa en el momento
      const { items } = this.progress;
      const isFull = items[type] >= ITEM_MAX;
      if (isFull) this.activateItem(type);
      else items[type]++;
      this.floatText(position, `${isFull ? '' : '+1 '}${ITEMS[type].name}`, ITEMS[type].color, 'gain');
      this.renderItems();
    }
    if (type !== 'artifact') this.audioManager.playPowerUp();
  }
  activateItem(type) {
    const { amount, duration } = CONFIG.artifacts[type];
    if (type === 'health') {
      const gain = Math.round(this.stats.health * amount);
      this.player.health = Math.min(this.stats.health, this.player.health + gain);
      this.floatText(this.playerShip.position, `+${short(gain)} casco`, 0x5dffa8, 'gain');
    } else this.player.effects[type] = { active: true, endTime: Date.now() + duration };
  }
  useItem(type) {
    const { items } = this.progress;
    if (!items[type] || this.isGameOver || this.landingState !== 'none') return;
    if (type === 'health' && this.player.health >= this.stats.health) {
      this.showNotification('El casco está intacto');
      return;
    }
    items[type]--;
    this.activateItem(type);
    this.audioManager.playPowerUp();
    this.renderItems();
  }
  renderItems() {
    const { items } = this.progress;
    const bar = document.getElementById('itemBar');
    bar.replaceChildren(
      ...Object.entries(ITEMS)
        .filter(([type]) => items[type] > 0)
        .map(([type, { name, detail, key, color, icon }]) => {
          const button = node('button', 'item-slot', pathIcon(icon), node('b', '', items[type]), node('kbd', '', key));
          button.style.setProperty('--type', cssColor(color));
          button.title = `${name}: ${detail}`;
          button.setAttribute('aria-label', `${button.title}. Tienes ${items[type]}`);
          button.addEventListener('pointerdown', (e) => {
            e.preventDefault();
            this.useItem(type);
          });
          return button;
        })
    );
  }

  // ---------- Artefactos y cápsulas ----------
  gainArtifact(item, title) {
    if (!this.cargo.add(item)) {
      // Lo que se gana sin recogerlo del espacio no se pierde: se paga en chatarra
      const worth = Artifacts.worth(item);
      this.addScrap(worth);
      this.showNotification(`Bodega llena: reciclado por ${worth} de chatarra`);
      return;
    }
    const count = item.lines.length;
    this.showNotification(`${title}: ${Artifacts.name(item)}, ${count} ${count === 1 ? 'línea' : 'líneas'}`, false, Artifacts.color(item));
    if (item.quirk) this.showNotification(`★ Cualidad: ${QUIRKS[item.quirk].name}`, true);
    this.eventLogger.logSystem(`${title}: ${Artifacts.name(item)}`);
    // Una nota por línea: cuanto mejor es, más larga la escala
    this.audioManager.chime([1, 3, 5, 8, 10].slice(0, count), 0.09);
    this.updateGearBadge();
  }
  gainCapsule(origin) {
    const { capsules } = this.progress;
    if (capsules.length >= CARGO.capsules) {
      this.addScrap(150);
      this.showNotification('Ya llevas demasiadas cápsulas: +150 de chatarra');
      return;
    }
    capsules.push(origin);
    this.progress.save();
    this.showNotification('Cápsula sellada: ábrela en Equipo', true);
    this.updateGearBadge();
  }
  // Devuelve qué había adentro, para contarlo en el panel
  openCapsule() {
    const { progress } = this;
    const capsule = progress.capsules.shift();
    if (!capsule) return '';
    const { system, danger } = capsule;
    const missing = STATION_WEAPONS[system].filter((id) => !progress.weapons.includes(id));
    let result;
    if (missing.length) {
      const id = missing[Math.floor(Math.random() * missing.length)];
      this.unlockWeapon(id);
      result = `Adentro había un arma: ${WEAPONS[id].name}.`;
    } else {
      const item = Artifacts.create({ danger, source: 'gift', minLines: 3, luck: this.stats.loot });
      this.gainArtifact(item, 'Cápsula');
      this.planetMenu.gear.pick(progress.nextArtifact - 1);
      result = `Adentro había un artefacto: ${Artifacts.name(item)}.`;
      this.audioManager.playPowerUp();
    }
    progress.save();
    return result;
  }
  // ---------- Mercado del refugio ----------
  stockMarket() {
    const { progress, world } = this;
    const { market } = progress;
    if (market?.system === world.id && market.until > Date.now() && market.until < Date.now() + MARKET.minutes * 60000 + 5000) return market.items;
    const danger = Math.max(...world.planets.map(({ level }) => level)) + MARKET.above;
    const items = Array.from({ length: MARKET.size }, (_, id) => ({ id, ...Artifacts.create({ danger, source: 'boss', minLines: 3, luck: this.stats.loot }) }));
    progress.market = { system: world.id, until: Date.now() + MARKET.minutes * 60000, items };
    progress.save();
    return items;
  }
  marketPrice(item) {
    return Math.round((Artifacts.worth(item) * MARKET.price) / 10) * 10;
  }
  buyArtifact(item) {
    const { market } = this.progress;
    if (this.cargo.isFull || !market.items.includes(item) || !this.pay(this.marketPrice(item))) return;
    market.items = market.items.filter((other) => other !== item);
    const { id, ...rest } = item;
    this.gainArtifact(rest, 'Compraste');
    this.progress.save();
  }
  buyCargo(price) {
    if (!this.pay(price)) return;
    this.progress.bigCargo = true;
    this.progress.save();
  }
  // Vuelve a calcular la nave sin regalar vida ni escudo
  refreshStats() {
    this.stats = this.progress.getStats();
    ['health', 'shield', 'energy'].forEach((key) => (this.player[key] = Math.min(this.player[key], this.stats[key])));
    this.progress.save();
  }
  isGearLocked() {
    return this.landingState === 'none' && this.gameStarted && this.tick - (this.lastCombat ?? -Infinity) < 300;
  }
  updateGearBadge() {
    const count = this.cargo.news;
    document.getElementById('gearBtn').classList.toggle('unread', count > 0);
    document.getElementById('starGear').hidden = count === 0;
    this.setText('starGear', count);
  }
  // Jugando solo, el juego espera mientras se lee o se cambia el equipo
  get isPaused() {
    return this.isReading && !this.net.connected;
  }
  get isReading() {
    return this.book.isOpen || this.isGearOpen;
  }
  // El equipo también se abre en vuelo. Jugando solo, el juego espera
  toggleGear(open = !this.isGearOpen) {
    if (open === Boolean(this.isGearOpen) || (open && (!this.gameStarted || this.landingState !== 'none' || this.isGameOver))) return;
    this.isGearOpen = open;
    this.audioManager.play('open', { volume: 0.7, rate: open ? 1 : 0.75 });
    this.keys = {};
    this.touchControls.firing = false;
    document.getElementById('dialogueSystem').classList.toggle('hidden', !open);
    if (!open) {
      this.planetMenu.gear.leave();
      this.updateGearBadge();
      return;
    }
    document.getElementById('dialogueBox').classList.add('station');
    this.setText('dialogueTitle', SHIPS[this.selectedShipType].name);
    this.setText('takeOffBtn', 'Volver');
    this.planetMenu.openGear();
  }
  createExplosion(position, size = 5, color = 0xff6a3a) {
    const { x, z } = position;
    this.fx.burst(x, z, Math.min(46, Math.round(4 + size * 3.5)), {
      speed: 0.25 + size * 0.07,
      life: 26 + size * 3,
      size: 1 + size * 0.14,
      color
    });
    if (size < 2) return;
    const mesh = new THREE.Group();
    const flash = createSprite(orbTexture(color), 1, { additive: true, order: 70, face: true });
    const ring = createSprite(ringTexture(), 1, { color, additive: true, order: 69, face: true });
    mesh.add(ring, flash);
    mesh.position.set(x, 6, z);
    this.scene.add(mesh);
    this.explosions.push({ mesh, flash, ring, size, age: 0 });
    this.updateExplosion(this.explosions[this.explosions.length - 1]);
  }
  createDamageEffect(position) {
    this.createExplosion(position, 3, 0xffffff);
  }

  explodeMine({ mesh, weapon }) {
    this.explodeAt(mesh.position, weapon.aoe, this.playerDamage(weapon.damage, weapon), weapon);
    this.audioManager.playExplosion(1, mesh.position);
  }
  updateHUD() {
    const { player, stats, progress, tick } = this;
    ['health', 'shield', 'energy'].forEach((key) => {
      document.getElementById(`${key}Bar`).style.transform = `scaleX(${Math.max(0, player[key] / stats[key])})`;
      this.setText(`${key}Value`, short(Math.floor(player[key])));
    });
    this.setText('level', `Nv ${progress.level}`);
    const isTop = progress.level >= QFWorld.TOP_PILOT;
    document.getElementById('levelBar').style.transform = `scaleX(${isTop ? 1 : progress.xp / levelCost(progress.level)})`;
    this.setText('scrap', progress.scrap);
    this.setText('playerCount', this.net.url ? this.net.statusText : '');
    document.getElementById('lowHealth').classList.toggle('hidden', player.health > stats.health * 0.25);

    this.weaponSlots.forEach(({ id, slot, cooldown }) => {
      const { energy, cooldown: base } = WEAPONS[id];
      const left = base ? Math.max(0, ((this.nextShot[id] || 0) - tick) / this.cooldownOf(WEAPONS[id])) : 0;
      // Las recargas muy cortas no se dibujan: solo parpadearían
      cooldown.style.transform = `scaleY(${base >= 30 ? Math.min(1, left) : 0})`;
      slot.classList.toggle('empty', player.energy < this.energyOf({ energy }));
    });

    const { x, z } = this.playerShip.position;
    const danger = this.world.dangerAt(x, z);
    this.setText('systemName', this.world.system.name);
    this.setText('zoneHud', danger === 0 ? 'Zona segura' : `Peligro ${danger}`);
    document.getElementById('zoneHud').classList.toggle('safe', danger === 0);
    document.getElementById('zoneHud').style.color = danger ? riskColor(danger, progress.level) : '';

    const goal = progress.mission && Progress.findMission(progress.mission);
    document.getElementById('missionHud').classList.toggle('hidden', !goal);
    if (goal) {
      const isDone = this.isMissionDone();
      this.setText('missionText', isDone ? `Cobra el trabajo en ${progress.mission.planet} o en la estación` : goal.text);
      this.setText('missionCount', goal.type === 'kill' && !isDone ? `${progress.mission.done} de ${goal.count}` : '');
    }

    // Último golpe recibido y qué lo causó
    const hit = this.lastHit && tick - this.lastHit.tick < 200 ? this.lastHit : null;
    document.getElementById('hitInfo').classList.toggle('hidden', !hit);
    if (hit) this.setText('hitInfo', `-${short(hit.amount)} ${hit.source}`);
    this.updateBossHUD(x, z);
  }
  gameOver() {
    if (this.isGameOver) return;
    if (this.has('phoenix') && this.tick >= this.nextPhoenix) {
      this.nextPhoenix = this.tick + 7200;
      this.player.health = Math.round(this.stats.health / 2);
      this.player.shield = this.stats.shield;
      this.acid = 0;
      this.fireEMPBurst();
      this.createExplosion(this.playerShip.position, 14, 0xffa92e);
      this.audioManager.playPowerUp();
      this.showNotification('Fénix: volviste con medio casco', true);
      return;
    }
    this.toggleGear(false);
    this.isGameOver = true;
    this.gameStarted = false;
    this.stopBeams();
    this.updateHUD();
    this.net.flush(); // avisa que la vida llegó a cero, para que los enemigos dejen de atacar
    const lost = this.saga.isPrologue ? 0 : Math.floor(this.progress.scrap * 0.2);
    this.progress.scrap -= lost;
    this.progress.save();
    setTimeout(() => this.showGameOverScreen(lost), 500);
  }
  // Se perdió la misión de la historia, no la nave: no cuesta nada y se reintenta desde ahí
  loseMission(reason) {
    if (this.isGameOver) return;
    this.toggleGear(false);
    this.isGameOver = true;
    this.gameStarted = false;
    this.stopBeams();
    setTimeout(() => {
      this.setText('gameOverTitle', 'Misión perdida');
      this.setText('deathCause', reason);
      this.setText('finalScore', '');
      this.setText('lostScrap', '');
      this.setText('playAgainBtn', 'Intentar de nuevo');
      document.getElementById('gameOver').classList.remove('hidden');
    }, 900);
  }
  showGameOverScreen(lost) {
    this.setText('gameOverTitle', 'Game Over');
    this.setText('playAgainBtn', 'Reaparecer');
    this.setText('finalScore', `Puntaje: ${this.progress.score}`);
    this.setText('deathCause', `Te destruyó: ${this.lastHit?.source ?? 'causa desconocida'}`);
    this.setText('lostScrap', lost ? `Perdiste ${lost} de chatarra. Tus mejoras y armas siguen a salvo.` : '');
    document.getElementById('gameOver').classList.remove('hidden');
  }
  createHealingBeam(ally, target) {
    this.flashBeam(ally.mesh.position, target.position, 0.25, 0x4affa0, 14);
  }

  setupEventListeners() {
    const on = (id, handler) => document.getElementById(id).addEventListener('click', handler);
    on('startBtn', () => this.startGame());
    on('continueBtn', () => this.continueGame());
    on('takeOffBtn', () => this.closeDialogue());
    on('gearBtn', () => this.toggleGear(true));
    on('controlsBtn', () => {
      this.toggleControls(!document.getElementById('controls').classList.contains('open'));
      document.getElementById('controlsBtn').blur();
    });
    on('playAgainBtn', () => {
      document.getElementById('gameOver').classList.add('hidden');
      this.gameStarted = true;
      this.saga.retry();
      this.setInitialWaypoint();
    });
    on('backToMenuBtn', () => {
      document.getElementById('gameOver').classList.add('hidden');
      document.getElementById('intro').classList.remove('hidden');
      this.net.disconnect();
      this.chat.stop();
      this.saga.clear();
      this.saga.radio.clear();
      this.updateMenu();
    });
    document.addEventListener('keydown', (e) => {
      if (e.target instanceof HTMLInputElement) return; // escribiendo en el chat
      if (e.code === 'Enter' && this.chat.running && !(e.target instanceof HTMLButtonElement)) {
        e.preventDefault();
        this.chat.panel.toggle(true, true);
        return;
      }
      if (this.isReading) {
        if (e.code === 'Escape' || e.code === 'KeyI') {
          if (this.book.isOpen) this.book.close();
          else this.toggleGear(false);
        }
        return;
      }
      if (!this.gameStarted || this.landingState === 'landed') return;
      if (e.code === 'Space' || e.code.startsWith('Arrow')) e.preventDefault();
      if (this.launch && ['Space', 'Escape'].includes(e.code)) this.skipTakeoff();
      this.keys[e.code] = true;
      if (e.repeat) return;
      if (e.code === 'Space') this.fireQueued = true;
      if (e.code === 'KeyE') this.startLanding();
      if (e.code === 'KeyF') this.spawnAlly();
      if (e.code === 'KeyI') this.toggleGear(true);
      if (e.code === 'KeyV') this.cockpit.toggle();
      Object.entries(ITEMS).forEach(([type, { key }]) => {
        if (e.code === `Key${key}`) this.useItem(type);
      });
      if (e.code === 'KeyM') this.minimapManager.toggleExpanded();
      if (e.code === 'KeyH') this.toggleControls(!document.getElementById('controls').classList.contains('open'));
      if (e.code.startsWith('Digit')) this.switchWeapon(this.progress.loadout[Number(e.code.slice(5)) - 1]);
    });
    document.addEventListener('keyup', (e) => (this.keys[e.code] = false));
    // Al cambiar de ventana no llega el keyup: sin esto la nave queda acelerando o disparando
    window.addEventListener('blur', () => {
      this.keys = {};
      this.touchControls.firing = false;
    });
    window.addEventListener('pagehide', () => {
      if (this.gameStarted) this.progress.save();
      this.net.disconnect();
    });
    window.addEventListener('pageshow', (e) => {
      if (e.persisted && this.gameStarted) this.net.start();
    });
    window.addEventListener('resize', () => this.resize());
    document.addEventListener('pointerdown', () => this.skipTakeoff());
    this.setupMobileControls();
    this.updateMenu();
  }
  setupMobileControls() {
    const dpad = document.getElementById('dpad');
    const dpadInner = document.getElementById('dpadInner');
    const fireBtn = document.getElementById('fireBtn');
    const maxDistance = 40;
    const setDpad = (x, y) => {
      dpadInner.style.transform = `translate(${x}px, ${y}px)`;
      this.touchControls.moveX = x / maxDistance;
      this.touchControls.moveY = y / maxDistance;
    };
    const moveDpad = (e) => {
      e.preventDefault();
      // targetTouches: solo el dedo que está sobre la cruceta, no el que dispara
      const touch = e.targetTouches[0];
      const rect = dpad.getBoundingClientRect();
      const x = touch.clientX - rect.left - rect.width / 2;
      const y = touch.clientY - rect.top - rect.height / 2;
      const scale = Math.min(1, maxDistance / (Math.hypot(x, y) || 1));
      setDpad(x * scale, y * scale);
    };
    const setFiring = (firing) => (e) => {
      e.preventDefault();
      this.touchControls.firing = firing;
      if (firing) this.fireQueued = true;
    };
    dpad.addEventListener('touchstart', moveDpad);
    dpad.addEventListener('touchmove', moveDpad);
    fireBtn.addEventListener('touchstart', setFiring(true));
    // Desde la cabina, sin soltar el disparo se apunta: el dedo que arrastra gira la nave
    let thumb = null;
    const place = ({ targetTouches: [touch] }) => ({ x: touch.clientX, y: touch.clientY });
    fireBtn.addEventListener('touchstart', (e) => (thumb = place(e)));
    fireBtn.addEventListener('touchmove', (e) => {
      e.preventDefault();
      const spot = place(e);
      if (this.cockpit.isOn && thumb) this.cockpit.drag(spot.x - thumb.x, spot.y - thumb.y);
      thumb = spot;
    });
    // Lo mismo sobre el vidrio, con un dedo o con el mouse
    const glass = this.renderer.domElement;
    let finger = null;
    glass.addEventListener('pointerdown', (e) => (finger = this.cockpit.isOn ? { id: e.pointerId, x: e.clientX, y: e.clientY } : null));
    glass.addEventListener('pointermove', (e) => {
      if (finger?.id !== e.pointerId || !this.cockpit.isOn) return;
      this.cockpit.drag(e.clientX - finger.x, e.clientY - finger.y);
      Object.assign(finger, { x: e.clientX, y: e.clientY });
    });
    ['pointerup', 'pointercancel'].forEach((type) => window.addEventListener(type, (e) => finger?.id === e.pointerId && (finger = null)));
    // Safari puede acercar la página con dos toques rápidos o con dos dedos
    ['gesturestart', 'dblclick'].forEach((type) => document.addEventListener(type, (e) => e.preventDefault()));
    ['touchend', 'touchcancel'].forEach((type) => {
      dpad.addEventListener(type, () => setDpad(0, 0));
      fireBtn.addEventListener(type, setFiring(false));
    });
  }
  startGame() {
    if (document.getElementById('shipSelector')) return;
    if (this.confirmNewGame) {
      // Primer clic avisa, el segundo empieza
      this.confirmNewGame = false;
      document.getElementById('startBtn').textContent = '¿BORRAR LA PARTIDA GUARDADA?';
      return;
    }
    document.getElementById('intro').classList.add('hidden');
    this.showShipSelector();
  }
  // Una nave grande con lo suyo, y las demás abajo para comparar
  showShipSelector() {
    const selector = node('div');
    selector.id = 'shipSelector';
    const canvas = document.createElement('canvas');
    canvas.width = canvas.height = 480;
    canvas.className = 'ship-view';
    const about = node('div', 'ship-about');
    const list = node('div', 'ship-list');
    const best = { health: 1600, shield: 500, energy: 140, speed: 1.4 };
    const labels = { health: 'Casco', shield: 'Escudo', energy: 'Energía', speed: 'Motor' };
    const pick = (type) => {
      const ship = SHIPS[type];
      const { role, tip } = perksOf(type);
      this.previews.show(SHIP_TEMPLATES[type]);
      const bars = Object.entries(labels).map(([key, label]) => {
        const meter = document.createElement('meter');
        meter.max = best[key];
        meter.value = ship[key];
        return node('div', 'ship-stat', node('span', '', label), meter);
      });
      const go = node('button', 'hud-btn main', `Volar con ${ship.name}`);
      go.addEventListener('click', () => this.selectShip(type));
      about.replaceChildren(
        node('h2', '', ship.name, node('span', '', role)),
        node('p', '', tip),
        node('div', 'ship-bars', ...bars),
        perkList(type)
      );
      fly.replaceChildren(go);
      [...list.children].forEach((button) => button.classList.toggle('active', button.dataset.ship === type));
    };
    Object.keys(SHIPS).forEach((type) => {
      const thumb = document.createElement('canvas');
      thumb.width = thumb.height = 120;
      this.renderShipPreview(thumb, type);
      const button = node('button', '', thumb);
      button.dataset.ship = type;
      button.setAttribute('aria-label', `${SHIPS[type].name}, ${perksOf(type).role}`);
      button.addEventListener('click', () => pick(type));
      list.append(button);
    });
    const fly = node('div', 'ship-fly');
    // Las demás naves van pegadas a la grande: se ven sin bajar
    selector.append(node('div', 'ship-stage', canvas, list, about), fly);
    document.body.append(selector);
    pick(SHIPS.custom ? 'custom' : 'player');
    this.spinPreview(canvas);
  }
  // La nave gira sola, y también se la puede girar arrastrando
  spinPreview(canvas) {
    const { previews } = this;
    const ctx = canvas.getContext('2d');
    let angle = 0.6;
    let speed = 0.012;
    let grip = null; // dónde está el dedo
    canvas.addEventListener('pointerdown', (e) => {
      grip = e.clientX;
      canvas.setPointerCapture(e.pointerId);
    });
    canvas.addEventListener('pointermove', (e) => {
      if (grip === null) return;
      speed = (e.clientX - grip) * 0.016;
      angle += speed;
      grip = e.clientX;
    });
    ['pointerup', 'pointercancel'].forEach((type) => canvas.addEventListener(type, () => (grip = null)));
    let last = performance.now();
    const draw = (now) => {
      if (this.previews !== previews) return; // ya eligió
      const steps = Math.min(4, (now - last) / STEP);
      last = now;
      if (grip === null) {
        angle += speed * steps;
        speed += (0.012 * (Math.sign(speed) || 1) - speed) * 0.04 * steps;
      }
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      ctx.drawImage(previews.spin(angle), 0, 0, canvas.width, canvas.height);
      requestAnimationFrame(draw);
    };
    draw(last);
  }
  renderShipPreview(canvas, type) {
    this.previews ??= new ShipPreview(480);
    canvas.getContext('2d').drawImage(this.previews.render(SHIP_TEMPLATES[type]), 0, 0, canvas.width, canvas.height);
  }
  selectShip(shipType) {
    const selector = document.getElementById('shipSelector');
    if (!selector) return;
    selector.remove();
    this.previews.dispose();
    this.previews = null;
    this.beginPlay(new Progress(shipType));
  }
  animate(now) {
    requestAnimationFrame((t) => this.animate(t));
    this.audioManager.update();
    let elapsed = now - this.lastFrame;
    this.lastFrame = now;
    if (Math.abs(elapsed - STEP) < 2) elapsed = STEP;
    this.pendingTime = Math.min(this.pendingTime + elapsed, STEP * 5);
    if (this.pendingTime < STEP * 0.99) return;
    while (this.pendingTime >= STEP * 0.99) {
      this.pendingTime -= STEP;
      this.update();
    }
    this.cockpit.review();
    if (this.cockpit.isSeen) this.cockpit.render(this.renderer);
    else this.renderer.render(this.scene, this.camera);
  }
  // Dónde se ve un punto del espacio, en píxeles y con la vista que se esté usando. isIn: entra en la pantalla
  toScreen(spot, margin = 1) {
    const { x, y, isAhead = true } = this.cockpit.isSeen ? this.cockpit.project(spot) : new THREE.Vector3(spot.x, spot.y ?? 5, spot.z).project(this.camera);
    return { x: (x * 0.5 + 0.5) * window.innerWidth, y: (y * -0.5 + 0.5) * viewHeight(), isIn: isAhead && Math.abs(x) < margin && Math.abs(y) < margin };
  }

  removeMesh(mesh) {
    this.scene.remove(mesh);
    mesh.userData.dispose?.();
    mesh.traverse((child) => {
      if (child.geometry && !child.geometry.userData.shared) child.geometry.dispose();
      if (child.material) child.material.dispose();
    });
  }

  resize() {
    document.documentElement.style.setProperty('--vh', `${viewHeight()}px`);
    document.documentElement.classList.toggle('app', Boolean(window.navigator.standalone));
    const aspectRatio = window.innerWidth / viewHeight();
    // En pantallas angostas se aleja, para que entren la nave y un jefe a la vez
    const distance = Math.max(50, 35 / aspectRatio);
    this.camera.left = -distance * aspectRatio;
    this.camera.right = distance * aspectRatio;
    this.camera.top = distance;
    this.camera.bottom = -distance;
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    this.renderer.setSize(window.innerWidth, viewHeight());
    this.setZoom(this.camera.zoom);
  }

  findSpawnPoint() {
    // Junto a la estación, con ella a la vista
    const { x, z } = this.world.station;
    const angle = Math.PI * (0.2 + Math.random() * 0.6);
    return new THREE.Vector3(x + Math.cos(angle) * 52, 5, z + Math.sin(angle) * 52);
  }

  showNotification(text, isGoal = false, color = null) {
    const notification = document.createElement('div');
    if (color) notification.style.setProperty('--rare', cssColor(color));
    notification.className = `notification${isGoal ? ' goal' : ''}${color ? ' rare' : ''}`;
    notification.textContent = text;
    document.getElementById('notifications').append(notification);
    setTimeout(() => notification.remove(), 3000);
  }

  // Con la historia en curso, el destino lo marca saga.js. Terminada, el trabajo aceptado o el planeta que falte
  setInitialWaypoint(wait = 500) {
    if (!this.saga.isOver) return;
    const { mission, conquered } = this.progress;
    const target = mission && Progress.findMission(mission).target;
    const next = this.world.system.planets.find(({ name }) => !conquered.includes(name));
    const name = target || next?.name;
    setTimeout(() => {
      if (name) this.setPlanetWaypoint(name);
      else this.setStationWaypoint();
    }, wait);
  }

  updateWeapons() {
    const firing = this.keys.Space || this.touchControls.firing || this.fireQueued;
    this.fireQueued = false;
    const id = this.player.currentWeapon;
    const weapon = WEAPONS[id];
    const cost = this.energyOf(weapon);
    if (!firing || this.player.energy < cost) {
      this.stopBeams();
      return;
    }
    if (weapon.kind !== 'cloak') this.endCloak();
    if (weapon.kind === 'beam') this.updateLaserBeam();
    if (weapon.kind === 'tractor') {
      if (!this.tractorBeam) this.activateTractorBeam();
      this.player.energy -= cost;
      return;
    }
    if (this.tick < (this.nextShot[id] || 0)) return;
    if (this.fireWeapon(weapon) === false) return;
    this.audioManager.playWeapon(weapon);
    if (this.has('echo') && DOUBLE_KINDS.includes(weapon.kind) && Math.random() < 0.3) this.fireWeapon(weapon);
    if (weapon.damage) this.lastShot = this.tick;
    this.quietTicks = 0;
    this.player.energy -= cost;
    this.nextShot[id] = this.tick + Math.max(1, Math.round(this.cooldownOf(weapon)));
    this.net.pendingShot = id;
  }

  cooldownOf({ cooldown }) {
    const { stats, frenzy } = this;
    const bonus = (this.tick < frenzy.until ? frenzy.count * FRENZY.step : 0) + (this.isDesperate() ? 0.5 : 0);
    // La cadencia extra se suma a la que ya tiene la nave
    return (cooldown / (1 / stats.cooldown + bonus)) * (cooldown >= HEAVY_COOLDOWN ? stats.recharge : 1);
  }
  energyOf({ energy }) {
    return this.has('reactor') ? energy / 2 : energy;
  }
  has(quirk) {
    return this.stats.quirks.has(quirk);
  }
  isDesperate() {
    return this.has('lastStand') && this.player.health < this.stats.health / 3;
  }

  stopBeams() {
    if (!this.laserBeam && !this.tractorBeam) return;
    if (this.laserBeam) this.removeMesh(this.laserBeam);
    if (this.tractorBeam) this.removeMesh(this.tractorBeam);
    this.laserBeam = null;
    this.tractorBeam = null;
    this.audioManager.stopLaser();
  }

  getPlayerDirection(angleOffset = 0) {
    const angle = this.playerShip.rotation.y + angleOffset;
    return new THREE.Vector3(Math.sin(angle), 0, Math.cos(angle));
  }

  playerDamage(base, { type, homing, aoe } = {}) {
    const { stats } = this;
    const bonus = this.player.effects.damage.active ? CONFIG.artifacts.damage.mult : 1;
    const extra = (homing ? stats.homing : 0) + (aoe ? stats.area : 0) + (this.isDesperate() ? 0.8 : 0);
    const factor = (stats.damageOf[type] ?? stats.damage) + extra * stats.power;
    return base * factor * bonus;
  }

  // desde: paso en el que se empezó a esperar. Un jefe se espera hasta el final, lo demás un minuto como máximo
  isFighting(since) {
    const quiet = this.tick - (this.lastCombat ?? -Infinity);
    if (this.isBossNear) return quiet < 900;
    return quiet < 300 && this.tick - since < 3600;
  }
  // Pelear contra algo de más nivel que uno pesa de los dos lados: pega más y se le hace menos daño.
  // Hasta LEVEL_GAP.free niveles no cambia nada: la historia se puede seguir sin juntar experiencia aparte
  levelGap(level) {
    return Math.max(0, level - this.progress.level - LEVEL_GAP.free);
  }
  threatOf(enemy) {
    return 1 + LEVEL_GAP.taken * this.levelGap(enemy.data.level);
  }
  damageEnemy(enemy, amount, weapon = {}, silent = false) {
    if (enemy.health <= 0) return;
    const { type = 'kinetic', dot = 0 } = weapon;
    const { stats } = this;
    this.lastCombat = this.tick;
    // Bonus de nave: contra quien casi no fue tocado, y de cerca
    let edge = 1;
    if (enemy.health > enemy.data.maxHp * 0.75) edge += stats.first;
    if (this.playerShip.position.distanceTo(enemy.mesh.position) < 26 + enemy.hitRadius) edge += stats.close;
    this.saga.betray(enemy);
    let against = 1 / (1 + LEVEL_GAP.dealt * this.levelGap(enemy.data.level));
    // La última darkship: mientras le queden partes, el casco casi no lo siente
    if (enemy.guard) {
      against *= enemy.guard;
      if (this.tick >= (this.guardNotice ?? 0)) this.showNotification('El casco aguanta: rompe primero sus partes');
      this.guardNotice = this.tick + 600;
    }
    // A los jefes y al Tanker hay que salir a pelearlos: dispararles desde la zona segura casi no les hace nada
    if (enemy.data.boss && !enemy.data.local && this.world.isSafe(this.playerShip.position.x, this.playerShip.position.z)) {
      against *= 0.12;
      if (this.tick >= (this.shellNotice ?? 0)) {
        this.shellNotice = this.tick + 480;
        this.showNotification('Desde la zona segura casi no le haces daño');
      }
    }
    amount *= edge * against;
    const dotDamage = dot && this.playerDamage(dot, weapon) * (1 + stats.dot) * against;
    if (this.net.connected && !enemy.data.local) this.net.hit(enemy.id, amount, type, dotDamage);
    else this.world.hit(enemy.id, amount, 'me', { type, dot: dotDamage });
    const factor = QFWorld.effectiveness(enemy.data.cls, type);
    enemy.numbers ??= { amount: 0, type, factor };
    enemy.numbers.amount += amount * factor;
    enemy.numbers.type = type;
    enemy.numbers.factor = factor;
    this.afterHit(enemy, amount, factor, weapon);
    ShipFactory.flash(enemy.mesh, silent ? 0.25 : 0.7);
    if (!silent) this.audioManager.playEnemyHit(enemy.mesh.position);
  }

  // Vampiro y Chispa Saltarina
  afterHit(enemy, amount, factor, weapon) {
    if (this.has('leech') && this.leechLeft > 0) {
      const heal = Math.min(this.leechLeft, amount * factor * 0.08);
      this.leechLeft -= heal;
      this.player.health = Math.min(this.stats.health, this.player.health + heal);
    }
    if (!this.has('arc') || weapon.isArc || this.tick < this.nextArc || Math.random() >= 0.25) return;
    const other = this.findNearestEnemy(enemy.mesh.position, 40, (item) => item === enemy);
    if (!other) return;
    this.nextArc = this.tick + 5;
    this.flashBolt(enemy.mesh.position, other.mesh.position, 0.35, weaponColor(weapon), 14);
    this.damageEnemy(other, amount * 0.5, { type: weapon.type, isArc: true }, true);
  }

  // Lo que agrega cada civilización: los Ion descargan escudo y energía, los Sarn dejan ácido en el casco
  suffer(side, damage) {
    const { player } = this;
    if (side === 'ion') {
      const force = 1 - this.stats.resist.energy;
      player.shield = Math.max(0, player.shield - damage * 0.5 * force);
      player.energy = Math.max(0, player.energy - 5 * force);
    } else if (side === 'sarn') this.acid = Math.min(this.acid + damage * 0.6, this.stats.health * 0.3);
  }
  updateAcid() {
    if (this.acid <= 0 || this.tick % 20) return;
    const bite = Math.min(this.acid, Math.max(this.stats.health * 0.004, this.acid * 0.16));
    const hurt = bite * (1 - this.stats.resist.corrosive);
    this.acid = this.acid - bite < 1 ? 0 : this.acid - bite;
    if (this.landingState !== 'none') return;
    this.player.health = Math.max(0, Math.round(this.player.health - hurt));
    this.quietTicks = 0;
    this.lastHit = { source: 'Ácido Sarn', amount: Math.round(hurt), tick: this.tick };
    const { x, z } = this.playerShip.position;
    this.fx.burst(x, z, 5, { color: 0xa8ff3a });
    if (this.player.health === 0) this.gameOver();
  }

  // La resistencia baja todo el golpe. El blindaje, solo lo que llega al casco, y deja pasar siempre un 30%
  damagePlayer(amount, source, type = 'kinetic') {
    this.lastCombat = this.tick;
    if (this.isGameOver) return;
    this.cockpit.hitAt = this.tick;
    const { stats } = this;
    amount *= 1 - stats.resist[type];
    const absorbed = Math.min(this.player.shield, amount);
    const rest = amount - absorbed;
    const pierced = Math.max(rest * 0.3, rest - stats.armor);
    amount = Math.round(absorbed + pierced);
    const hadShield = this.player.shield > 0;
    this.player.shield -= absorbed;
    this.player.health = Math.max(0, Math.round(this.player.health - pierced));
    if (stats.burst && hadShield && this.player.shield <= 0 && this.tick >= this.nextBurst) {
      this.nextBurst = this.tick + 1500;
      this.fireEMPBurst();
    }
    this.shieldDelay = 180;
    this.quietTicks = 0;
    const hull = rest > 0;
    this.audioManager.playHurt(hull, (amount / this.stats.health) * 1000);
    this.fx.burst(this.playerShip.position.x, this.playerShip.position.z, 8, { color: hull ? 0xff8a4a : 0x6ac8ff });
    ShipFactory.flash(this.playerShip, hull ? 0.9 : 0.4);
    if (!hull) this.playerBubble.material.opacity = 1;
    // Los golpes seguidos de lo mismo se suman en un solo aviso
    const isSame = this.lastHit?.source === source && this.tick - this.lastHit.tick < 90;
    this.lastHit = { source, amount: isSame ? this.lastHit.amount + amount : amount, tick: this.tick };
    this.floatText(this.playerShip.position, `-${short(amount)}`, hull ? 0xff6b6b : 0x7cc4ff, 'mine');
    if (amount >= this.stats.health * 0.04 || hull) this.flashScreen(hull);
    if (this.player.health === 0) this.gameOver();
  }

  showRemoteShot(id, x, z, angle) {
    const weapon = WEAPONS[id];
    if (weapon?.kind === 'shots') this.spawnShots(weapon, { x, z }, angle, true);
    else if (weapon?.kind === 'nova') this.flashArea({ x, z }, weapon.aoe, weaponColor(weapon));
  }

  updateLaserBeam() {
    const start = this.playerShip.position.clone();
    const end = start.clone().addScaledVector(this.getPlayerDirection(), CONFIG.weapons.laser.maxDist);
    if (!this.laserBeam) {
      this.laserBeam = this.createBeam(start, end, 0.35, weaponColor(WEAPONS[5]));
      this.scene.add(this.laserBeam);
    }
    this.placeBeam(this.laserBeam, start, end, 0.3 + Math.random() * 0.12);
    this.audioManager.playLaser();
  }

  // Al aterrizar la nave sube por la cara del planeta. La cámara mira en diagonal: lo que sube se ve más arriba,
  // y sin descontarlo el planeta quedaba corrido hacia abajo, más cuanto más grande
  followPlayer() {
    const { x, y, z } = this.playerShip.position;
    const isLanding = this.landingState !== 'none' && this.landingState !== 'warp';
    const lens = !isLanding && !this.warp && this.saga?.lens;
    if (lens) this.lookAtGround(x + lens.x, z + lens.z);
    else this.lookAtGround(x, isLanding ? z - (y - 5) : z);
  }

  // El mapa da la vuelta: lleva una posición al lado que queda más cerca de la nave
  near({ x, z }) {
    if (this.warp) return { x, z }; // durante el salto la nave está fuera del mapa
    const { position } = this.playerShip;
    return { x: position.x + this.world.wrap(x - position.x), z: position.z + this.world.wrap(z - position.z) };
  }
  // Distancia a la superficie de un planeta, un sol o la estación, medida como se la ve en la pantalla
  gapTo({ center, config }, { x, z } = this.playerShip.position) {
    return QFWorld.seen(this.world.wrap(x - center.x), this.world.wrap(z - center.z)) - config.radius;
  }
  // Saca la nave del planeta o sol en el que entró. Devuelve cuál fue y hacia dónde queda el afuera
  pushOutOfPlanets(position, margin) {
    let crash = null;
    this.planets.forEach((planet) => {
      const gap = this.gapTo(planet, position);
      if (gap >= margin) return;
      const { center, config } = planet;
      const normal = new THREE.Vector3(position.x - center.x, 0, position.z - center.z);
      if (normal.lengthSq() === 0) normal.x = 1;
      normal.normalize();
      const away = (config.radius + margin) / QFWorld.seen(normal.x, normal.z);
      position.x = center.x + normal.x * away;
      position.z = center.z + normal.z * away;
      crash = { normal, sun: planet.sun };
    });
    return crash;
  }
  // Cerca de un planeta la nave no choca: el rumbo se va doblando y pasa al costado con la misma velocidad.
  // Cuanto más cerca, menos puede avanzar hacia él. Contra la superficie solo queda el movimiento de costado
  flowAround(position, isMoving) {
    const { playerVelocity: velocity, cockpit } = this;
    cockpit.nudge = 0;
    this.planets.forEach((planet) => {
      const { center, sun } = planet;
      const close = 1 - (this.gapTo(planet, position) - 3) / 15;
      if (sun || close <= 0) return;
      // Hacia afuera del planeta como se lo ve, que en el mapa es un óvalo
      const normal = new THREE.Vector3(this.world.wrap(position.x - center.x), 0, this.world.wrap(position.z - center.z) * QFWorld.TILT ** 2).normalize();
      const inward = -velocity.dot(normal);
      if (inward <= 0) return;
      const along = new THREE.Vector3(-normal.z, 0, normal.x);
      const speed = velocity.length();
      const side = velocity.dot(along);
      // De frente al centro no hay un lado mejor: sigue por el que venía, para no dudar
      if (Math.abs(side) > speed * 0.2 || this.tick - (this.flowedAt ?? -99) > 40) this.flowSide = Math.sign(side) || 1;
      this.flowedAt = this.tick;
      along.multiplyScalar(this.flowSide);
      const left = inward * (1 - Math.min(1, close));
      velocity.copy(along).multiplyScalar(Math.sqrt(speed ** 2 - left ** 2)).addScaledVector(normal, -left);
      if (!cockpit.isOn || !isMoving) return;
      // Desde la cabina también gira la nave, para que el planeta pase por la ventana
      const turn = Math.atan2(along.x, along.z) - this.playerShip.rotation.y;
      cockpit.nudge = Math.max(-0.03, Math.min(0.03, -Math.atan2(Math.sin(turn), Math.cos(turn)) * 0.05)) * Math.min(1, close);
    });
  }
  // Un sol le quita entre un tercio y dos tercios de la vida total, y te tira para atrás
  crashInto({ normal, sun }) {
    this.playerVelocity.copy(normal).multiplyScalar(1.2);
    this.cruise = 0;
    if (this.sunHitCooldown > 0) return;
    this.sunHitCooldown = 45;
    const { position } = this.playerShip;
    this.audioManager.playCollision(position);
    this.createExplosion(position, 9, SUN_LOOKS[sun.kind].light);
    this.audioManager.playExplosion(1.5, position);
    this.damagePlayer((this.stats.health + this.stats.shield) * sun.crash, `Choque con una ${sun.name.toLowerCase()}`);
  }
  // Calor cerca de los soles: crece al acercarse. La enana blanca además atrae a la nave
  updateHeat(position) {
    if (this.heatCooldown > 0) this.heatCooldown--;
    this.world.suns.forEach((sun) => {
      const dx = sun.x - position.x;
      const dz = sun.z - position.z;
      const distance = QFWorld.seen(dx, dz);
      const grip = 1 - distance / (sun.radius * 7);
      if (sun.pull && grip > 0) {
        const length = Math.hypot(dx, dz) || 1;
        this.playerVelocity.x += (dx / length) * sun.pull * grip;
        this.playerVelocity.z += (dz / length) * sun.pull * grip;
      }
      const reach = sun.radius * sun.heat * (1 + 0.45 * sun.flaring);
      if (distance > reach || this.tick % 20) return;
      const depth = (reach - distance) / (reach - sun.radius);
      const total = this.stats.health + this.stats.shield;
      this.damagePlayer((total * sun.burn * (0.35 + 0.65 * depth)) / 3, `Calor de la ${sun.name.toLowerCase()}`, 'energy');
      if (this.heatCooldown === 0) this.showNotification('Demasiado calor: aléjate de la estrella');
      this.heatCooldown = 240;
    });
  }
  // Un agujero negro atrae cada vez más. Caer cuesta un tercio de la vida y te tira lejos; si está unido a otro, sales por ese
  updateHoles(position) {
    if (this.tick < this.freeUntil) return;
    this.holes.forEach((hole) => {
      const { data } = hole;
      const dx = this.world.wrap(data.x - position.x);
      const dz = this.world.wrap(data.z - position.z);
      const distance = QFWorld.seen(dx, dz);
      const reach = data.radius * data.reach;
      if (distance > reach || this.tick < this.freeUntil) return;
      const grip = 1 - (distance - data.radius) / (reach - data.radius);
      const force = data.pull * Math.min(1, grip) ** 1.7 * (1 + data.surge);
      const length = Math.hypot(dx, dz) || 1;
      this.playerVelocity.x += (dx / length) * force;
      this.playerVelocity.z += (dz / length) * force;
      if (this.tick >= (this.holeNotice ?? 0)) this.showNotification(data.to === undefined ? 'Un agujero negro te atrae' : 'Un agujero negro te atrae: lleva al otro lado del mapa');
      this.holeNotice = this.tick + 400;
      if (distance < data.radius * 0.75) this.fallInto(hole, position);
    });
  }
  fallInto(hole, position) {
    const { data } = hole;
    const exit = data.to === undefined ? hole : this.holes[data.to];
    const isLinked = exit !== hole;
    const angle = isLinked ? Math.atan2(this.playerVelocity.z, this.playerVelocity.x) : Math.random() * Math.PI * 2;
    // Sale despedido: si está unido, junto al otro. Si no, justo afuera de donde atrae
    const away = isLinked ? data.radius * 3 : data.radius * data.reach * 1.1;
    const to = { x: this.world.wrap(exit.data.x + Math.cos(angle) * away), z: this.world.wrap(exit.data.z + Math.sin(angle) * away) };
    this.freeUntil = this.tick + 210;
    this.createExplosion(position, 12, 0x9a4cff);
    this.audioManager.play('blink', { volume: 0.9, rate: 0.5, room: 0.5 });
    this.jumpSky(position, to);
    this.allies.forEach(({ mesh }) => {
      mesh.position.x += to.x - position.x;
      mesh.position.z += to.z - position.z;
    });
    position.set(to.x, 5, to.z);
    this.playerVelocity.set(Math.cos(angle), 0, Math.sin(angle)).multiplyScalar(1.6);
    this.cruise = 0;
    this.createExplosion(position, 12, isLinked ? 0x5cc8ff : 0x9a4cff);
    this.flashArea(position, 30, isLinked ? 0x5cc8ff : 0x9a4cff, 40);
    this.damagePlayer((this.stats.health + this.stats.shield) * (isLinked ? data.slip : data.crash), 'Agujero negro', 'energy');
    this.showNotification(isLinked ? 'Saliste por el otro agujero' : 'El agujero negro te escupió', true);
    this.saga.fell(data);
  }
  // Lejos del combate la nave acelera sola: las distancias son grandes y así no se hacen largas
  updateCruise(isMoving) {
    this.quietTicks++;
    const { position } = this.playerShip;
    const isBusy =
      !isMoving ||
      this.quietTicks < 90 ||
      this.planets.some((planet) => this.gapTo(planet) < 45) ||
      this.docks.some((dock) => this.gapTo(dock) < 20) ||
      this.holes.some((hole) => this.gapTo(hole) < 170) ||
      // Con alguien detrás no hay crucero: primero hay que sacárselo de encima
      this.enemies.some(
        ({ health, attacking, mesh }) => health > 0 && mesh.position.distanceTo(position) < (attacking ? 150 : 95)
      );
    this.cruise = Math.max(0, Math.min(1, this.cruise + (isBusy ? -0.035 : 0.014)));
    const zoom = Math.min(this.saga.lens?.zoom ?? 1, 1 - 0.13 * this.cruise);
    if (Math.abs(zoom - this.camera.zoom) > 0.0005) this.setZoom(zoom);
  }
  // Vida de la nave aunque nadie la toque: flota, se balancea y destella. Al doblar se inclina
  animateHull(turn) {
    const ship = this.playerShip;
    const still = 1 - Math.min(1, this.playerVelocity.length() / 0.5);
    this.still = (this.still ?? 1) + (still - (this.still ?? 1)) * 0.05;
    const t = this.tick / 60;
    this.bank += (Math.max(-0.6, Math.min(0.6, -turn * 5)) - this.bank) * 0.09;
    ship.position.y = 5 + this.still * (0.55 * Math.sin(t * 1.7) + 0.2 * Math.sin(t * 2.9));
    ship.rotation.z = this.bank + this.still * 0.13 * Math.sin(t * 1.15);
    this.navLights.forEach((lamp, i) => {
      const beat = (t * 0.7 + i * 0.5) % 1;
      lamp.visible = this.cloakTicks === 0;
      lamp.material.opacity = beat < 0.12 ? 1 : 0.18;
    });
  }
  // Polvo suelto alrededor de la nave y fondo que deriva: siempre hay algo en movimiento
  driftDust(x, z) {
    this.sky.x += 0.045;
    this.sky.z += 0.02;
    if (this.cockpit.isOn) {
      // Polvo que pasa a los costados: sin él no se nota la velocidad
      if (this.tick % 2) return;
      const way = this.playerShip.rotation.y + (Math.random() - 0.5) * 2;
      const away = 25 + Math.random() * 80;
      this.fx.emit(x + Math.sin(way) * away, z + Math.cos(way) * away, { y: 5 + (Math.random() - 0.35) * 34, life: 150, size: 0.25 + Math.random() * 0.3, drag: 1, color: 0x9fb4cc });
      return;
    }
    if (this.tick % 7) return;
    const { right, top, zoom } = this.camera;
    const at = (half) => ((Math.random() - 0.5) * 2 * half) / zoom;
    this.fx.emit(x + at(right), z + at(top / QFWorld.TILT), {
      angle: 1 + Math.random() * 1.4,
      speed: 0.05 + Math.random() * 0.09,
      life: 260,
      size: 0.35 + Math.random() * 0.5,
      drag: 1,
      color: 0x6f8096
    });
  }

  turnTowards(mesh, angle, factor) {
    const diff = angle - mesh.rotation.y;
    mesh.rotation.y += Math.atan2(Math.sin(diff), Math.cos(diff)) * factor;
  }

  getTargets() {
    const { x, z } = this.playerShip.position;
    const targets = [{ id: 'me', x, z, active: this.isTargetable(), friend: this.saga.friend }];
    this.allies.forEach((ally, index) => {
      targets.push({ id: `a${index}`, x: ally.mesh.position.x, z: ally.mesh.position.z, active: ally.health > 0 });
    });
    return targets;
  }

  handleWorldEvent(event) {
    if (event.x !== undefined) event = { ...event, ...this.near(event) };
    const enemy = this.enemies[event.id];
    if (!enemy && event.e !== 'patrol') return; // era de la historia y ya no está
    if (event.e === 'shot') this.createEnemyBullet(event);
    else if (event.e === 'patrol') {
      const weapon = { type: 'kinetic', damage: 0, size: event.id === 1 ? 0.45 : 0.25, life: 34, tint: 0x4dffc4 };
      this.spawnShots(weapon, event, event.a, true);
      this.audioManager.playFoe('energy', event);
    } else if (event.e === 'zone') this.createZone(event, enemy);
    else if (event.e === 'attack') {
      enemy.attack = { kind: event.k, until: this.tick + event.t + 40 };
      this.audioManager.play('warn', { at: event.x === undefined ? enemy.mesh.position : event, volume: 0.6, rate: event.k === 'charge' ? 0.75 : 1 });
      if (event.k === 'jump') {
        enemy.leap = enemy.leapTime = event.t;
        this.audioManager.play('blink', { at: enemy.mesh.position, volume: 0.7, rate: 0.6 });
      }
      if (event.k === 'charge') {
        enemy.windup = event.t;
        this.createLane(enemy, event.a, event.t);
      }
    } else if (event.e === 'boss') {
      enemy.attack = null;
      this.audioManager.play('roar', { at: enemy.mesh.position, volume: 1, room: 0.6, rate: enemy.data.titan ? 0.7 : 1 });
      if (this.world.gap(enemy.data, this.playerShip.position) < 220) {
        this.showNotification(`${enemy.data.titan ? 'Despertó' : 'Llegó el jefe'}: ${enemy.name}`, true);
      }
      this.eventLogger.logSystem(`Jefe a la vista: ${enemy.name}`);
    } else if (event.e === 'rage') {
      this.createExplosion(enemy.mesh.position, 16, enemy.mesh.userData.light);
      this.audioManager.play('roar', { volume: 1, room: 0.5 });
      this.showNotification(`${enemy.name} está a media vida y ataca más rápido`, true);
    } else if (event.e === 'kill') {
      const position = new THREE.Vector3(event.x, 5, event.z);
      this.createExplosion(position, enemy.data.titan ? 26 : enemy.data.boss ? 14 : enemy.data.rogue === 'blob' ? 11 : 5, enemy.data.rogue === 'blob' ? 0xb45cff : undefined);
      this.audioManager.playExplosion(enemy.data.boss ? 2 : 1, position);
      if (this.isOurKill(event.who, position)) this.rewardKill(enemy, position);
    }
  }

  // Cuenta lo propio, y lo del grupo si uno está cerca
  isOurKill(who, position) {
    if (who.includes('me') || who.includes('rhea')) return true;
    if (!this.net.connected) return false;
    if (who.includes(this.net.id)) return true;
    if (this.landingState !== 'none' || position.distanceTo(this.playerShip.position) > 120) return false;
    return who.some((id) => this.chat.isInGroup(this.net.players.get(id)?.user));
  }
  // Tanker y blobs: no son de ningún planeta y dejan mucho más
  rewardRogue(enemy, position) {
    const { rogue, scrap, level } = enemy.data;
    const { progress, stats } = this;
    const drop = (source, x, z) => {
      const item = Artifacts.create({ danger: level, source, luck: stats.loot });
      this.createArtifact(position.clone().add(new THREE.Vector3(x, 0, z)), 'artifact', 0, item);
    };
    this.createArtifact(position, 'scrap', scrap);
    if (rogue === 'blob') {
      drop('titan', 0, -6);
      this.advanceMission('kill');
    } else {
      drop('titan', 0, -8);
      drop('boss', -8, 4);
      drop('boss', 8, 4);
      this.createArtifact(position.clone().add(new THREE.Vector3(0, 0, 10)), 'crate', 0, { system: this.world.id, danger: level });
      this.showNotification(`Destruiste el ${enemy.name}: recoge lo que dejó`, true);
      this.audioManager.director?.won();
    }
    progress.save();
  }
  rewardKill(enemy, position) {
    const { boss, titan, score, scrap, planet, level } = enemy.data;
    const { progress, stats } = this;
    progress.score += score;
    this.learn(titan ? 50 : score / 100 / level, level);
    if (this.has('frenzy')) {
      const active = this.tick < this.frenzy.until ? this.frenzy.count : 0;
      this.frenzy = { count: Math.min(FRENZY.max, active + 1), until: this.tick + FRENZY.life };
    }
    if (this.has('reactor')) this.player.energy = Math.min(stats.energy, this.player.energy + stats.energy / 4);
    this.eventLogger.logEnemyDefeated(enemy);
    if (['blob', 'tanker'].includes(enemy.data.rogue)) {
      this.rewardRogue(enemy, position);
      return;
    }
    if (enemy.isLast) {
      // La última darkship no es de ningún planeta: deja lo mejor y nada más
      this.createArtifact(position, 'scrap', scrap * 3);
      [-14, 0, 14].forEach((x) => this.createArtifact(position.clone().add(new THREE.Vector3(x, 0, 12)), 'artifact', 0, Artifacts.create({ danger: level, source: 'titan', luck: stats.loot, sure: true })));
      return;
    }
    this.createArtifact(position, 'scrap', scrap);
    if (Math.random() < 0.3) this.dropArtifact(position.clone().add(new THREE.Vector3(4, 0, 3)));
    // Artefactos: los jefes siempre dejan uno. En la guardia son raros, pero no hay malas rachas de más de diez derribos
    progress.dryKills++;
    if (boss || progress.dryKills >= 10 || Math.random() < 0.12 * (1 + stats.loot / 100)) {
      if (!boss) progress.dryKills = 0;
      const source = titan ? 'titan' : boss ? 'boss' : 'guard';
      // El último jefe de cada sistema, la primera vez, deja una cualidad segura
      const { name } = planet.config;
      const sure = boss && !progress.conquered.includes(name) && (titan || this.world.system.planets.at(-1).name === name);
      const item = Artifacts.create({ danger: level, source, luck: stats.loot, sure });
      this.createArtifact(position.clone().add(new THREE.Vector3(0, 0, -5)), 'artifact', 0, item);
    }
    // Cápsula sellada: rara en la guardia, más probable en jefes que ya se vencieron
    const isRepeat = boss && progress.conquered.includes(planet.config.name);
    if (Math.random() < (isRepeat ? 0.4 : boss ? 0 : 0.025)) {
      const origin = { system: this.world.id, danger: level };
      this.createArtifact(position.clone().add(new THREE.Vector3(-4, 0, 3)), 'crate', 0, origin);
      this.showNotification('Soltó una cápsula sellada: recógela', true);
    }
    if (boss) this.conquerPlanet(planet.config);
    else this.advanceMission('kill');
  }

  conquerPlanet({ name, boss }) {
    const { progress } = this;
    this.advanceMission('boss', name);
    this.audioManager.director?.won();
    if (!progress.conquered.includes(name)) {
      progress.conquered.push(name);
      this.showNotification(`${name} liberado: ya puedes aterrizar`, true);
      if (progress.weapons.includes(boss.reward)) this.addScrap(200);
      else this.unlockWeapon(boss.reward);
    }
    progress.save();
  }

  // kills: cuánto vale, en derribos. foe: nivel del enemigo o del planeta
  learn(kills, foe) {
    const { progress } = this;
    const before = progress.level;
    if (before >= QFWorld.TOP_PILOT) return;
    progress.xp += experience(kills, foe, before);
    while (progress.level < QFWorld.TOP_PILOT && progress.xp >= levelCost(progress.level)) progress.xp -= levelCost(progress.level++);
    const { level } = progress;
    if (level === QFWorld.TOP_PILOT) progress.xp = 0;
    if (level === before) return;
    // Subir de nivel repara la nave: el casco y el escudo nuevos llegan llenos
    this.refreshStats();
    this.player.health = this.stats.health;
    this.player.shield = this.stats.shield;
    const gain = Math.round((QFWorld.powerOf(level) / QFWorld.powerOf(before) - 1) * 100);
    this.showNotification(`Nivel ${level}: +${gain}% de daño, casco y escudo`, true);
    if (ARTIFACT_SLOTS.some((need) => need > before && need <= level)) this.showNotification('Tienes un espacio más para artefactos', true);
    this.audioManager.chime([1, 3, 5, 8], 0.08);
    this.audioManager.play('shieldUp', { volume: 0.5 });
  }
  addScrap(amount) {
    this.progress.scrap += amount;
  }

  unlockWeapon(id) {
    const { weapons, loadout } = this.progress;
    if (weapons.includes(id)) return;
    weapons.push(id);
    weapons.sort((a, b) => a - b);
    const equipped = loadout.length < LOADOUT_SIZE;
    if (equipped) loadout.push(id);
    this.renderWeaponBar();
    this.showNotification(`Nueva arma: ${WEAPONS[id].name}`, true);
    if (!equipped) this.showNotification('Equípala al aterrizar o en la estación');
    this.eventLogger.logSystem(`Nueva arma: ${WEAPONS[id].name}`);
    this.audioManager.playPowerUp();
  }

  pay(cost) {
    if (this.progress.scrap < cost) return false;
    this.progress.scrap -= cost;
    this.audioManager.playPowerUp();
    return true;
  }

  buyUpgrade(key, cost) {
    if (!this.pay(cost)) return;
    this.progress.upgrades[key]++;
    this.refreshStats();
    this.player.shield = this.stats.shield;
  }

  buyRepair(cost) {
    if (!this.pay(cost)) return;
    this.player.health = this.stats.health;
    this.progress.save();
  }

  buyWeapon(id, cost) {
    if (!this.pay(cost)) return;
    this.unlockWeapon(id);
    this.progress.save();
  }

  acceptMission(id, planet) {
    this.progress.mission = { id, planet, done: 0 };
    const { target } = Progress.findMission(this.progress.mission);
    if (target) this.setPlanetWaypoint(target);
    this.progress.save();
  }

  dropMission() {
    this.progress.mission = null;
    this.progress.save();
  }

  advanceMission(type, target) {
    const { mission } = this.progress;
    if (!mission) return;
    const goal = Progress.findMission(mission);
    if (goal.type !== type || goal.target !== target) return;
    const total = goal.count || 1;
    if (mission.done >= total) return; // ya está: falta cobrarlo
    mission.done++;
    if (mission.done < total) return;
    this.progress.save();
    if (type === 'visit') {
      this.collectMission(null, true); // se cumple aterrizando
      return;
    }
    this.showNotification(`Trabajo listo: cóbralo en ${mission.planet} o en la estación`, true);
    this.audioManager.chime([1, 3, 5], 0.08);
  }
  isMissionDone() {
    const { mission } = this.progress;
    return Boolean(mission) && mission.done >= (Progress.findMission(mission).count || 1);
  }
  // Los trabajos se cobran al aterrizar en el planeta que los dio o al entrar a la estación
  collectMission(place, isStation) {
    const { mission } = this.progress;
    if (!this.isMissionDone() || (!isStation && place !== mission.planet)) return;
    const goal = Progress.findMission(mission);
    this.progress.mission = null;
    this.addScrap(goal.reward);
    this.showNotification(`Trabajo terminado: +${goal.reward} de chatarra`, true);
    this.gainArtifact(this.giftFor(mission.planet), 'Recompensa');
    this.learn(goal.type === 'kill' ? goal.count * 0.6 : 12, this.dangerOf(mission.planet));
    this.eventLogger.logSystem(`Trabajo terminado: ${goal.text}`);
    this.audioManager.playPowerUp();
    this.progress.save();
  }

  dangerOf(name) {
    const system = QFWorld.SYSTEMS[QFWorld.systemOf(name)];
    return QFWorld.planetLevel(system, system.planets.findIndex((item) => item.name === name));
  }
  // Artefacto por una misión o por explorar: del nivel de ese planeta
  giftFor(name) {
    return Artifacts.create({ danger: this.dangerOf(name), source: 'gift', luck: this.stats.loot });
  }

  setPlanetWaypoint(name) {
    const system = QFWorld.systemOf(name);
    if (system !== this.world.id) {
      this.setStationWaypoint();
      this.showNotification(`${name} está en ${QFWorld.SYSTEMS[system].name}: viaja desde la estación`);
      return;
    }
    const planet = this.findPlanetByName(name);
    this.minimapManager.waypoint = { x: planet.center.x, z: planet.center.z, planet, type: 'planet' };
    this.showNavigationNotification(name);
  }

  createZone({ k, x, z, r, t, d }, enemy) {
    const isStorm = k === 'storm' || k === 'grid'; // cae como rayo, no como proyectil
    const color = { storm: 0xe69aff, grid: 0x5cd4ff, flood: 0xa8ff2e, jump: 0xb45cff }[k] ?? 0xff8a2a;
    const mark = createArea(r * 1.25, color, 0.1);
    mark.position.set(x, 1, z);
    mark.renderOrder = -200;
    // El salto de un blob no cae del cielo: un aro se cierra sobre el lugar donde va a aparecer
    const isJump = k === 'jump';
    const body = isJump ? createSprite(ringTexture(), 1, { color: 0xe2a8ff, additive: true, order: -190, y: 1.5, floor: true }) : createSprite(orbTexture(color), 1, { additive: true, order: 120, face: true });
    this.scene.add(mark, body);
    const origin = enemy.mesh.position.clone();
    const source = `${QFWorld.ATTACKS[k].name} de ${enemy.name}`;
    this.zones.push({
      k,
      side: enemy.data.side,
      mark,
      body,
      isStorm,
      isJump,
      color,
      x,
      z,
      radius: r,
      life: t,
      total: t,
      damage: d * this.threatOf(enemy),
      origin,
      source
    });
    if (isStorm) this.flashBolt(origin, { x, y: STORM_HEIGHT, z }, 0.2, color, 22);
  }

  updateZones() {
    this.zones = this.zones.filter((zone) => {
      zone.life--;
      const { mark, body, isStorm, isJump, x, z, radius, origin } = zone;
      const progress = 1 - zone.life / zone.total;
      // La marca se intensifica de forma pareja hasta el impacto, sin parpadear
      mark.material.opacity = 0.32 + 0.66 * progress * progress;
      if (isStorm) {
        body.position.set(x, STORM_HEIGHT, z);
        body.scale.setScalar(1 + progress * 6);
        if (zone.life % 9 === 0) {
          const angle = Math.random() * Math.PI * 2;
          const reach = radius * (0.3 + progress * 0.7);
          this.flashBolt(
            body.position,
            { x: x + Math.sin(angle) * reach, y: 1, z: z + Math.cos(angle) * reach },
            0.12,
            zone.color,
            9
          );
        }
      } else if (isJump) {
        body.position.set(x, 1.5, z);
        body.scale.setScalar(radius * (2.7 - 1.1 * progress));
        body.material.opacity = 0.35 + 0.65 * progress;
        if (zone.life % 3 === 0) {
          // Burbujas que se juntan en el centro
          const angle = Math.random() * Math.PI * 2;
          this.fx.emit(x + Math.sin(angle) * radius, z + Math.cos(angle) * radius, { angle: angle + Math.PI, speed: radius / 34, life: 30, drag: 1, size: 1.6, color: 0xd9a8ff });
        }
      } else {
        const height = 5 + Math.sin(progress * Math.PI) * 34;
        body.position.set(origin.x + (x - origin.x) * progress, height, origin.z + (z - origin.z) * progress);
        body.scale.setScalar(3);
        if (zone.life % 2 === 0) this.addSmoke(body.position, zone.color, 2.6);
      }
      if (zone.life > 0) return true;

      const impact = new THREE.Vector3(x, 5, z);
      if (isStorm) this.strikeLightning(impact, radius, zone.color, zone.origin);
      this.createExplosion(impact, radius / 2, zone.color);
      this.flashArea(impact, radius * 1.25, zone.color, 45);
      this.audioManager.playExplosion(1.2, impact);
      // Como el degradé: daño completo en el centro y un tercio en el borde
      const damageAt = (position) => {
        const distance = Math.hypot(position.x - x, position.z - z);
        return distance < radius ? zone.damage * (1 - 0.67 * (distance / radius)) : 0;
      };
      const damage = this.landingState === 'none' ? damageAt(this.playerShip.position) : 0;
      if (damage) {
        this.damagePlayer(damage, zone.source, isStorm || zone.k === 'jump' ? 'energy' : zone.k === 'flood' ? 'corrosive' : 'kinetic');
        this.suffer(zone.side, damage * 0.4);
      }
      if (zone.k === 'flood') this.createPool(zone);
      this.allies.forEach((ally) => (ally.health -= damageAt(ally.mesh.position)));
      this.removeZone(zone);
      return false;
    });
  }

  // Charco de ácido: quema mientras se está encima
  createPool({ x, z, radius, damage }) {
    const mesh = createArea(radius * 1.5, 0x9aff2a, 0.75);
    mesh.position.set(x, 1, z);
    mesh.renderOrder = -190;
    this.scene.add(mesh);
    this.pools.push({ mesh, radius: radius * 1.15, damage: damage * 0.12, life: 420 });
  }
  updatePools() {
    this.pools = this.pools.filter((pool) => {
      pool.life--;
      const { position, material } = pool.mesh;
      material.opacity = Math.min(0.75, pool.life / 80) * (0.85 + 0.15 * Math.sin(pool.life * 0.09));
      if (pool.life % 6 === 0) {
        const angle = Math.random() * Math.PI * 2;
        const away = Math.random() * pool.radius;
        this.addSmoke(
          { x: position.x + Math.sin(angle) * away, y: 2, z: position.z + Math.cos(angle) * away },
          0xa8ff3a,
          1.4
        );
      }
      if (pool.life % 20 === 0 && this.landingState === 'none') {
        const { x, z } = this.playerShip.position;
        if (Math.hypot(x - position.x, z - position.z) < pool.radius) {
          this.damagePlayer(pool.damage, 'Charco de ácido', 'corrosive');
          this.suffer('sarn', pool.damage);
        }
      }
      if (pool.life > 0) return true;
      this.removeMesh(pool.mesh);
      return false;
    });
  }

  updateRecovery() {
    const { player, stats } = this;
    player.energy = Math.min(stats.energy, player.energy + 0.25 * stats.energyRegen);
    if (this.tick % 60 === 0) this.leechLeft = stats.health * 0.08;
    const isHit = this.shieldDelay > 0;
    if (isHit) this.shieldDelay--;
    if (!isHit || this.has('eternal')) {
      const speed = (stats.shield / 300) * stats.shieldRegen * (isHit ? 0.5 : 1);
      player.shield = Math.min(stats.shield, player.shield + speed);
    }
    if (this.repairTicks > 0) {
      this.repairTicks--;
      player.health = Math.min(stats.health, player.health + stats.health * 0.002);
      if (this.repairTicks === 0) player.health = Math.round(player.health);
    }
    if (this.cloakTicks === 1) this.endCloak();
    else if (this.cloakTicks > 0) this.cloakTicks--;
    const { x, z } = this.playerShip.position;
    if (this.world.isSafe(x, z) && this.tick % 2 === 0) {
      player.health = Math.min(stats.health, player.health + stats.health * 0.001);
    }
  }

  // El mapa es infinito: quien sale por un lado aparece en el opuesto. Todo lo que lo rodea se muda con la nave
  wrapAround(position) {
    const dx = this.world.wrap(position.x) - position.x;
    const dz = this.world.wrap(position.z) - position.z;
    if (Math.abs(dx) < 1 && Math.abs(dz) < 1) return;
    const { x, z } = position;
    const isNear = ({ mesh }) => Math.hypot(mesh.position.x - x, mesh.position.z - z) < 400;
    const lists = ['allies', 'bullets', 'enemyBullets', 'artifacts', 'mines', 'clouds', 'empBursts', 'explosions'];
    lists.push('enemies', 'patrol', 'lanes', 'pools');
    const moved = lists.flatMap((list) => this[list].filter(isNear)).concat(this.flashes);
    moved.forEach(({ mesh }) => {
      mesh.position.x += dx;
      mesh.position.z += dz;
    });
    this.fx.shift(dx, dz);
    this.jumpSky(position, { x: x + dx, z: z + dz });
    position.x += dx;
    position.z += dz;
  }
  // Compensa el fondo cuando la vista pasa de golpe de un lugar a otro
  jumpSky(from, to) {
    this.sky.x += from.x - to.x;
    this.sky.z += from.z - to.z;
  }

  setText(id, text) {
    const element = document.getElementById(id);
    if (element.textContent !== String(text)) element.textContent = text;
  }

  updateMenu() {
    const saved = Progress.load();
    document.getElementById('continueBtn').hidden = !saved;
    document.getElementById('startBtn').textContent = saved ? 'NUEVA PARTIDA' : 'PLAY';
    this.confirmNewGame = Boolean(saved);
  }

  continueGame() {
    const saved = Progress.load();
    if (!saved || this.gameStarted) return;
    document.getElementById('intro').classList.add('hidden');
    this.beginPlay(saved);
  }

  async beginPlay(progress) {
    this.progress = progress;
    this.selectedShipType = progress.ship;
    if (this.saga.isPrologue) progress.system = SAGA[0].system;
    this.createPlayer();
    this.loadSystem(progress.system);
    this.resetPlayer();
    this.progress.save();
    this.audioManager.start();
    this.audioManager.playPowerUp();
    this.gameStarted = true;
    this.renderItems();
    this.updateGearBadge();
    this.saga.begin();
    // Toda partida empieza saliendo de la estación. En el tutorial la salida la pide saga.js, hacia donde esperan los demás
    if (!this.launch) {
      const { x, z } = this.playerShip.position;
      const { center } = this.station;
      const way = new THREE.Vector3(this.world.wrap(x - center.x), 0, this.world.wrap(z - center.z));
      const end = { x: center.x + way.x, z: center.z + way.z };
      this.takeOff(this.station, way.normalize(), { end, duration: 4200, isDebut: true });
    }
    this.introduce();
    this.setInitialWaypoint();
    this.chat.start();
    this.net.start();
    // La ayuda de teclas se muestra al empezar y después se pliega sola
    this.toggleControls(true);
    clearTimeout(this.controlsTimer);
    this.controlsTimer = setTimeout(() => this.toggleControls(false), 9000);
  }

  resetPlayer() {
    this.isGameOver = false;
    this.stats = this.progress.getStats();
    Object.assign(this.player, { health: this.stats.health, shield: this.stats.shield, energy: this.stats.energy });
    this.player.effects.speed.active = false;
    this.player.effects.damage.active = false;
    this.nextShot = {};
    this.keys = {};
    this.fireQueued = false;
    this.lastHit = null;
    this.lastCombat = -Infinity;
    this.acid = 0;
    this.shieldDelay = 0;
    this.repairTicks = 0;
    this.collisionCooldown = 0;
    this.sunHitCooldown = 0;
    this.playerVelocity.set(0, 0, 0);
    this.clearObjects();
    this.switchWeapon(this.progress.loadout[0]);

    this.landingState = 'none';
    this.landingTarget = null;
    document.getElementById('dialogueSystem').classList.add('hidden');
    this.landingPrompts.forEach((prompt) => (prompt.style.display = 'none'));
    this.playerShip.scale.setScalar(1);
    this.playerShip.position.copy(this.findSpawnPoint());
    this.playerShip.rotation.y = Math.PI; // mirando a la estación
    this.cruise = 0;
    this.quietTicks = 0;
    this.followPlayer();
    this.updateHUD();
  }

  loadSystem(id) {
    this.saga?.clear();
    this.scenery.forEach((mesh) => this.removeMesh(mesh));
    this.landingPrompts.forEach((prompt) => prompt.remove());
    this.landingPrompts.clear();
    this.world = new QFWorld.World(id);
    this.look = skyFor(this.world.system.levels[0]); // el fondo sale de la dificultad
    this.backdrop.setSystem(this.look);
    this.reflections?.dispose();
    this.reflections = createReflections(this.renderer, this.look.nebula);
    this.scene.environment = this.reflections.texture;
    this.scenery = [];
    const add = (mesh) => {
      this.scenery.push(mesh);
      this.scene.add(mesh);
      return mesh;
    };
    const { safe, threat } = this.look;
    const { suns } = this.world;
    const clouds = this.backdrop.clouds.texture;
    // Los soles van en la misma lista que los planetas: se choca con ambos. Los distingue la propiedad sun
    this.planets = [
      ...suns.map((sun) => ({
        mesh: createSunMesh(sun, clouds),
        sun,
        body: null,
        center: new THREE.Vector3(),
        config: { radius: sun.radius, color: SUN_LOOKS[sun.kind].light }
      })),
      ...this.world.planets.map((body) => PlanetFactory.create(body, clouds, this.world.pivot(body)))
    ];
    // Cuánta luz da cada uno, según su tamaño
    const power = suns.reduce((sum, sun) => sum + sun.radius, 0);
    this.sunLights.forEach((lamp, i) => {
      const share = suns[i] ? suns[i].radius / power : 0;
      const light = suns[i] ? SUN_LOOKS[suns[i].kind].light : 0;
      lamp.intensity = share;
      lamp.color.setHex(light);
      SUNLIGHT.suns.value[i].z = share;
      SUNLIGHT.tints.value[i].setHex(light);
    });
    this.planets.forEach(({ mesh, air }) => {
      add(mesh);
      if (air) add(air);
    });

    const { name, radius } = QFWorld.STATION;
    const { x, z } = this.world.station;
    this.station = {
      isStation: true,
      name: `${name} ${this.world.system.name}`,
      mesh: add(createStation(this.look.color)),
      center: new THREE.Vector3(x, 0, z),
      config: { radius, color: 0xffffff }
    };
    this.station.mesh.position.copy(this.station.center);
    // Refugio: una estación más chica y de otro color
    this.haven = null;
    const { haven } = this.world;
    if (haven) {
      this.haven = {
        isStation: true,
        isHaven: true,
        name: haven.name,
        mesh: add(createStation(HAVEN_COLOR)),
        center: new THREE.Vector3(haven.x, 0, haven.z),
        config: { radius: radius * HAVEN_SCALE, color: HAVEN_COLOR }
      };
      this.haven.mesh.scale.setScalar(HAVEN_SCALE);
      this.haven.mesh.position.copy(this.haven.center);
      add(createArea(QFWorld.SAFE_RADIUS * 1.2, HAVEN_COLOR, 0.16)).position.set(haven.x, -1, haven.z);
    }
    this.holes = this.world.holes.map((data) => {
      const hole = { data, name: 'Agujero negro', mesh: add(createHoleMesh(data, clouds)), center: new THREE.Vector3(data.x, 0, data.z), config: { radius: data.radius, color: 0x9a4cff } };
      hole.mesh.position.copy(hole.center);
      // Hasta dónde atrae
      const reach = data.radius * data.reach;
      const floor = add(createArea(reach, data.to === undefined ? 0x6a2cc8 : 0x1c6ad8, 0.3));
      floor.position.set(data.x, -1, data.z);
      floor.scale.set(reach, reach / QFWorld.TILT, 1);
      return hole;
    });

    add(createArea(QFWorld.SAFE_RADIUS * 1.2, safe, 0.2)).position.set(x, -1, z);
    const hostile = this.planets.filter(({ body }) => body);
    this.threatAreas = hostile.map((planet) => {
      const guardRange = 50; // patrulla más alcance de los enemigos
      const reach = planet.config.radius + guardRange;
      return { planet, radius: reach, hostile: true, mesh: add(createArea(reach, threat, 0.4)) };
    });

    this.enemies = this.world.enemies.map((data) => new Enemy(data, this.world.id));
    this.enemies.forEach((enemy) => add(enemy.mesh));
    this.patrol = this.world.patrol.map((data) => new PatrolShip(data));
    this.patrol.forEach((ship) => add(ship.mesh));
    this.updatePlanets();
  }

  isTargetable() {
    return this.landingState === 'none' && !this.isGameOver && this.cloakTicks === 0;
  }

  // dx, dy: hacia dónde queda el sistema en el mapa estelar. La animación está en travel.js
  travel(id, dx, dy) {
    if (this.warp || this.landingState !== 'landed' || !this.starMap.canReach(id)) return;
    document.getElementById('dialogueSystem').classList.add('hidden');
    this.net.disconnect();
    this.landingState = 'warp';
    this.landingTarget = null;
    this.warp = new Warp(this, id, dx, dy);
  }
  arrive() {
    this.warp = null;
    this.landingState = 'none';
    this.followPlayer();
    this.net.start();
    const { name, levels } = this.world.system;
    this.showNotification(`Sistema ${name}. Dificultad ${skyFor(levels[0]).name.toLowerCase()}`, true);
    this.saga.begin();
    this.introduce();
    this.setInitialWaypoint();
  }
  // La primera vez en cada mapa, por radio: qué hay de nuevo
  introduce() {
    const { visited } = this.progress;
    const flag = `map_${this.world.id}`;
    const { intro } = MAPS[this.world.id];
    if (!intro || visited.includes(flag) || this.saga.isBusy) return; // en plena misión no se interrumpe: queda para la próxima
    visited.push(flag);
    this.progress.save();
    this.saga.radio.say(intro);
  }

  setStationWaypoint() {
    const { x, z } = this.station.center;
    this.minimapManager.waypoint = { x, z, planet: this.station, type: 'planet' };
  }

  landingRange({ isStation }) {
    return isStation ? 34 : 42;
  }

  showPlanetStory(name) {
    const { image, title } = STORIES[name];
    const scene = this.saga.landed(name); // si aquí pasa algo de la historia, se lee eso
    const frame = document.getElementById('planetImage');
    if (image) {
      const img = document.createElement('img');
      img.src = IMAGES + image;
      img.alt = name;
      img.onerror = () => this.landingTarget && frame.replaceChildren(this.takePortrait());
      frame.replaceChildren(img);
    } else frame.replaceChildren(this.takePortrait());
    const { visited } = this.progress;
    if (!visited.includes(Book.flagOf(name))) {
      visited.push(Book.flagOf(name));
      this.gainArtifact(this.giftFor(name), 'Encontraste');
      this.learn(8, this.dangerOf(name));
    }
    this.advanceMission('visit', name);
    this.planetMenu.open(name);
    this.setText('chapterTitle', scene?.title ?? title);
    this.typeWriter((scene?.text ?? STORIES[name].text).join('\n\n'), 'dialogueText');
    this.setAction(scene?.action);
  }
  // Botón de la historia en el cartel del planeta, antes de despegar
  setAction(label) {
    document.getElementById('sagaAction')?.remove();
    if (!label) return;
    const button = node('button', 'dialogue-btn', label);
    button.id = 'sagaAction';
    button.addEventListener('click', () => {
      this.setAction(null);
      this.planetMenu.show('story');
      this.typeWriter(this.saga.act().join('\n\n'), 'dialogueText');
    });
    document.getElementById('dialogueOptions').prepend(button);
  }

  // Retrato del planeta en el que se aterrizó, para los que no tienen ilustración
  takePortrait() {
    const { center, config } = this.landingTarget;
    const canvas = document.createElement('canvas');
    canvas.width = 1024;
    canvas.height = 440;
    canvas.className = 'portrait';
    const { camera, renderer, scene, ground } = this;
    const { left, right, top, bottom, zoom } = camera;
    const half = config.radius * 0.95;
    // Mismo recorte que la imagen: la pantalla se ajusta para que entre completo a lo ancho
    const screen = renderer.domElement;
    const shape = screen.width / screen.height;
    const wide = Math.max(half * (canvas.width / canvas.height), half * shape);
    Object.assign(camera, { left: -wide, right: wide, top: wide / shape, bottom: -wide / shape, zoom: 1 });
    camera.updateProjectionMatrix();
    this.lookAtGround(center.x + config.radius * 0.75, center.z - config.radius * 0.35);
    this.backdrop.update(this.ground.x + this.sky.x, this.ground.z + this.sky.z, camera);
    const hidden = [this.playerShip, this.playerHalo, this.fx.points].filter((item) => item.visible);
    hidden.forEach((item) => (item.visible = false));
    renderer.render(scene, camera);
    const height = (screen.width / canvas.width) * canvas.height;
    const from = [0, Math.max(0, (screen.height - height) / 2), screen.width, Math.min(screen.height, height)];
    canvas.getContext('2d').drawImage(screen, ...from, 0, 0, canvas.width, canvas.height);
    hidden.forEach((item) => (item.visible = true));
    Object.assign(camera, { left, right, top, bottom, zoom });
    camera.updateProjectionMatrix();
    this.lookAtGround(ground.x, ground.z);
    return canvas;
  }

  toggleWeapon(id) {
    const { loadout } = this.progress;
    const slot = loadout.indexOf(id);
    if (slot >= 0 && loadout.length > 1) loadout.splice(slot, 1);
    else if (slot < 0 && loadout.length < LOADOUT_SIZE) loadout.push(id);
    if (!loadout.includes(this.player.currentWeapon)) this.switchWeapon(loadout[0]);
    this.renderWeaponBar();
    this.progress.save();
  }

  renderWeaponBar() {
    const { loadout } = this.progress;
    this.weaponSlots = loadout.map((id, index) => {
      const weapon = WEAPONS[id];
      const slot = document.createElement('button');
      slot.className = 'weapon-slot';
      slot.classList.toggle('active', id === this.player.currentWeapon);
      slot.style.setProperty('--type', cssColor(weaponColor(weapon)));
      slot.title = weapon.name;
      slot.setAttribute('aria-label', weapon.name);
      const key = document.createElement('kbd');
      key.textContent = index + 1;
      const cooldown = document.createElement('i');
      slot.append(weaponIcon(id), cooldown, key);
      slot.addEventListener('pointerdown', (e) => {
        e.preventDefault();
        this.switchWeapon(id);
      });
      return { id, slot, cooldown };
    });
    document.getElementById('weaponSlots').replaceChildren(...this.weaponSlots.map(({ slot }) => slot));
    // El nombre se muestra un momento al cambiar de arma
    this.setText('weaponName', WEAPONS[this.player.currentWeapon].name);
    const label = document.getElementById('weaponName');
    label.getAnimations().forEach((animation) => animation.cancel());
    label.animate([{ opacity: 1 }, { opacity: 1, offset: 0.7 }, { opacity: 0 }], { duration: 1800, fill: 'forwards' });
  }

  spawnShots(weapon, position, angle, visualOnly = false) {
    const { count = 1, spread = 0, jitter = 0, speed = CONFIG.bullet.speed, life = CONFIG.bullet.life } = weapon;
    const color = weapon.tint ?? weaponColor(weapon);
    for (let i = 0; i < count; i++) {
      const offset = count === 1 ? 0 : (i / (count - 1) - 0.5) * spread;
      const direction = angle + offset + (Math.random() - 0.5) * 2 * jitter;
      const mesh = createShot(weapon, color);
      const heading = new THREE.Vector3(Math.sin(direction), 0, Math.cos(direction));
      mesh.position.set(position.x, 5.5, position.z).addScaledVector(heading, 3);
      this.scene.add(mesh);
      this.bullets.push({
        mesh,
        weapon,
        color,
        base: mesh.scale.x,
        velocity: heading.multiplyScalar(speed),
        speed,
        life,
        maxLife: life,
        damage: visualOnly ? 0 : this.playerDamage(weapon.damage, weapon),
        hit: weapon.pierce ? new Set() : null,
        target: null,
        visualOnly
      });
      this.animateBullet(this.bullets[this.bullets.length - 1]);
    }
  }

  findNearestEnemy(position, range, skip = () => false) {
    let nearest = null;
    this.enemies.forEach((enemy) => {
      if (enemy.health <= 0 || skip(enemy)) return;
      const distance = enemy.mesh.position.distanceTo(position) - enemy.hitRadius;
      if (distance >= range) return;
      range = distance;
      nearest = enemy;
    });
    return nearest;
  }

  explodeAt(position, radius, damage, weapon) {
    this.flashArea(position, radius, weaponColor(weapon));
    this.createExplosion(position, radius * 0.3, weaponColor(weapon));
    this.enemies.forEach((enemy) => {
      if (position.distanceTo(enemy.mesh.position) < radius + enemy.hitRadius * 0.6) {
        this.damageEnemy(enemy, damage, weapon, true);
      }
    });
  }

  updateCharges() {
    this.charges = this.charges.filter((charge) => {
      charge.life--;
      const { position } = charge.enemy.mesh;
      if (charge.life % 12 === 0) this.createExplosion(position, 1, 0xffffff);
      if (charge.life > 0 && charge.enemy.health > 0) return true;
      this.explodeAt(position.clone(), charge.weapon.aoe, charge.damage, charge.weapon);
      this.audioManager.playExplosion(1, position);
      return false;
    });
  }

  createCloud(position, weapon) {
    const mesh = new THREE.Group();
    for (let i = 0; i < 9; i++) {
      const puff = createSprite(puffTexture(), weapon.aoe * 1.5, {
        color: weaponColor(weapon),
        opacity: 0.5,
        additive: true,
        face: true,
        order: 45
      });
      const angle = (i / 9) * Math.PI * 2;
      const away = i ? weapon.aoe * 0.5 : 0;
      puff.position.set(Math.sin(angle) * away, 0, Math.cos(angle) * away);
      mesh.add(puff);
    }
    mesh.position.set(position.x, 3, position.z);
    this.scene.add(mesh);
    this.clouds.push({ mesh, weapon, life: 300, damage: this.playerDamage(weapon.damage, weapon) });
  }

  updateClouds() {
    this.clouds = this.clouds.filter((cloud) => {
      cloud.life--;
      const { mesh, weapon } = cloud;
      mesh.children.forEach((puff, i) => {
        const swell = 1 + 0.12 * Math.sin(cloud.life * 0.05 + i);
        puff.scale.setScalar(weapon.aoe * 0.75 * swell);
        puff.material.opacity = Math.min(0.5, cloud.life / 90);
      });
      if (cloud.life % 30 === 0) {
        this.enemies.forEach((enemy) => {
          const { x, z } = enemy.mesh.position;
          const distance = Math.hypot(x - mesh.position.x, z - mesh.position.z);
          if (distance < weapon.aoe + enemy.hitRadius * 0.6) this.damageEnemy(enemy, cloud.damage, weapon, true);
        });
      }
      if (cloud.life > 0) return true;
      this.removeMesh(mesh);
      return false;
    });
  }

  fireRail(weapon) {
    const end = this.hitAlongLine(weapon, weapon.range);
    this.flashBeam(this.playerShip.position, end, 0.6 + (weapon.width || 0) * 0.5, weaponColor(weapon), 22);
    return true;
  }

  hitAlongLine(weapon, range) {
    const start = this.playerShip.position;
    const end = start.clone().addScaledVector(this.getPlayerDirection(), range);
    const damage = this.playerDamage(weapon.damage, weapon);
    this.enemies.forEach((enemy) => {
      if (enemy.health <= 0) return;
      if (this.distancePointToLine(enemy.mesh.position, start, end) < enemy.hitRadius + (weapon.width || 0)) {
        this.damageEnemy(enemy, damage, weapon);
      }
    });
    return end;
  }

  fireChain(weapon) {
    const reached = new Set();
    let from = this.playerShip.position;
    let range = weapon.range;
    for (let i = 0; i < weapon.jumps; i++) {
      const enemy = this.findNearestEnemy(from, range, (e) => reached.has(e.id));
      if (!enemy) break;
      reached.add(enemy.id);
      this.flashBolt(from, enemy.mesh.position, 0.32, 0xc04aff, 14);
      this.damageEnemy(enemy, this.playerDamage(weapon.damage, weapon), weapon);
      from = enemy.mesh.position.clone();
      range = 28;
    }
    return reached.size > 0;
  }

  blink(weapon) {
    const { position } = this.playerShip;
    this.flashArea(position, 7, 0xb9a7ff);
    const start = position.clone();
    position.addScaledVector(this.getPlayerDirection(), weapon.range);
    this.pushOutOfPlanets(position, 4);
    this.wrapAround(position);
    this.flashBeam(start, position, 0.4, 0xb9a7ff, 16);
    this.flashArea(position, 7, 0xb9a7ff);
    return true;
  }

  setShipOpacity(opacity) {
    this.playerShip.traverse((child) => {
      if (!child.material) return;
      child.material.userData.opacity ??= child.material.opacity;
      child.material.transparent = true;
      child.material.opacity = Math.min(child.material.userData.opacity, opacity);
    });
  }

  endCloak() {
    if (this.cloakTicks === 0) return;
    this.cloakTicks = 0;
    this.setShipOpacity(1);
  }

  showDamageNumbers() {
    this.enemies.forEach((enemy) => {
      if (!enemy.numbers) return;
      const { amount, type, factor } = enemy.numbers;
      enemy.numbers = null;
      const mark = factor > 1 ? ' ▲' : factor < 1 ? ' ▼' : '';
      const className = factor > 1 ? 'weak' : factor < 1 ? 'resist' : '';
      this.floatText(enemy.mesh.position, short(amount) + mark, QFWorld.DAMAGE_TYPES[type].color, className);
    });
  }

  floatText(position, text, color, className = '') {
    const layer = document.getElementById('floatingTexts');
    if (layer.childElementCount > 40) return;
    const isMine = this.cockpit.isOn && position === this.playerShip.position; // lo propio, desde adentro, va al medio
    const point = isMine ? { x: window.innerWidth / 2, y: viewHeight() * 0.56, isIn: true } : this.toScreen({ x: position.x, y: this.cockpit.isOn ? 6 : 9, z: position.z });
    if (!point.isIn) return;
    const element = document.createElement('span');
    element.className = `floating-text ${className}`;
    element.textContent = text;
    element.style.color = cssColor(color);
    element.style.left = `${point.x + (Math.random() - 0.5) * 30}px`;
    element.style.top = `${point.y}px`;
    layer.append(element);
    setTimeout(() => element.remove(), 900);
  }

  flashScreen(hull) {
    const element = document.getElementById('hitFlash');
    element.className = hull ? 'hull' : 'shield';
    element.getAnimations().forEach((animation) => animation.cancel());
    element.animate([{ opacity: 0.9 }, { opacity: 0 }], 450);
  }

  removeZone({ mark, body }) {
    this.removeMesh(mark);
    this.removeMesh(body);
  }

  strikeLightning(impact, radius, color, origin) {
    this.flashBolt(origin, { ...impact, y: STORM_HEIGHT }, 0.2, color, 14);
    this.flashBolt({ ...impact, y: STORM_HEIGHT }, impact, 0.6, color, 20);
    for (let i = 0; i < 7; i++) {
      const angle = (i / 7) * Math.PI * 2 + Math.random();
      const end = { x: impact.x + Math.sin(angle) * radius, z: impact.z + Math.cos(angle) * radius };
      this.flashBolt(impact, end, 0.24, color, 22);
    }
  }

  addSmoke(position, color, size = 1.6) {
    this.fx.emit(position.x, position.z, {
      y: position.y,
      angle: Math.random() * 6.3,
      speed: 0.05,
      life: 26,
      size,
      color
    });
  }

  // Piezas que se desprenden de una nave y flotan hasta apagarse
  shedPieces(pieces, mesh) {
    const { x, z } = mesh.position;
    pieces.slice(0, 26).forEach((piece) => {
      const local = piece.position.clone().multiplyScalar(mesh.scale.x).applyAxisAngle(new THREE.Vector3(0, 1, 0), mesh.rotation.y);
      piece.position.set(x + local.x, 5 + local.y, z + local.z);
      piece.rotation.y = mesh.rotation.y;
      piece.scale.setScalar(mesh.scale.x);
      const away = Math.hypot(local.x, local.z) || 1;
      const speed = 0.12 + Math.random() * 0.22;
      this.scene.add(piece);
      this.debris.push({ mesh: piece, vx: (local.x / away) * speed, vz: (local.z / away) * speed, spin: (Math.random() - 0.5) * 0.07, roll: (Math.random() - 0.5) * 0.06, size: mesh.scale.x, life: 200 + Math.random() * 90 });
    });
  }
  updateDebris() {
    this.debris = this.debris.filter((item) => {
      const { mesh } = item;
      item.life--;
      mesh.position.x += item.vx;
      mesh.position.z += item.vz;
      item.vx *= 0.99;
      item.vz *= 0.99;
      mesh.rotation.y += item.spin;
      mesh.rotation.x += item.roll;
      mesh.scale.setScalar(item.size * Math.min(1, item.life / 70));
      if (item.life > 0) return true;
      this.removeMesh(mesh);
      return false;
    });
  }
  wearEnemy(enemy, stages) {
    const { mesh, scars } = enemy;
    const pieces = ShipFactory.wear(mesh, stages);
    pieces.slice(0, 3).forEach(({ position }) => scars.push([position.x * 0.7, position.z * 0.7]));
    this.shedPieces(pieces, mesh);
    this.createExplosion(mesh.position, 5 + mesh.scale.x * 1.4, 0xff7a2a);
    this.audioManager.playExplosion(1.3, mesh.position);
  }
  // Volvió entero: otra nave nueva
  renewEnemy(enemy) {
    const { mesh, data } = enemy;
    enemy.mesh = ShipFactory.createEnemy(data, this.world.id);
    enemy.mesh.scale.copy(mesh.scale);
    enemy.mesh.position.copy(mesh.position);
    enemy.mesh.rotation.copy(mesh.rotation);
    enemy.worn = 0;
    enemy.scars = [];
    this.scene.add(enemy.mesh);
    const at = this.scenery.indexOf(mesh);
    if (at >= 0) this.scenery[at] = enemy.mesh;
    this.removeMesh(mesh);
  }

  createLane(enemy, angle, windup) {
    const length = 78;
    const lane = createArea(1, 0xff5a2a, 0.1, 'lane');
    lane.scale.set(10, length / 2, 1);
    lane.position.set(0, 0, -length / 2);
    const mesh = new THREE.Group();
    mesh.add(lane);
    mesh.position.set(enemy.data.x, 1, enemy.data.z);
    mesh.rotation.y = angle + Math.PI;
    lane.renderOrder = 40;
    this.scene.add(mesh);
    this.lanes.push({ mesh, lane, enemy, life: windup + 25, total: windup + 25, windup });
  }

  updateLanes() {
    this.lanes = this.lanes.filter((item) => {
      item.life--;
      const age = item.total - item.life;
      item.lane.material.opacity = age < item.windup ? 0.15 + 0.75 * (age / item.windup) : item.life / 28;
      // El pulso EMP o la muerte del jefe cancelan la embestida
      const cancelled = item.enemy.health <= 0 || item.enemy.data.fx & 1;
      if (cancelled) item.enemy.windup = item.enemy.dash = 0;
      if (item.life > 0 && !cancelled) return true;
      this.removeMesh(item.mesh);
      return false;
    });
  }

  flashArea(position, radius, color, life = 26) {
    const mesh = createArea(radius, color, 0.9);
    mesh.position.set(position.x, 2, position.z);
    mesh.renderOrder = 42;
    this.scene.add(mesh);
    this.flashes.push({ mesh, material: mesh.material, life, total: life });
  }

  createBeam(start, end, width, color) {
    const mesh = createBeamMesh(color);
    this.placeBeam(mesh, start, end, width);
    return mesh;
  }

  placeBeam(mesh, start, end, width) {
    const line = new THREE.Vector3().subVectors(end, start);
    mesh.position.copy(start).addScaledVector(line, 0.5);
    mesh.scale.set(width * 3.4, 1, line.length() / 2 || 0.01);
    faceStrip(mesh, line);
  }

  flashBeam(start, end, width, color, life) {
    const mesh = this.createBeam(start, end, width, color);
    this.scene.add(mesh);
    this.flashes.push({ mesh, material: mesh.material, life, total: life });
  }

  updateFlashes() {
    this.flashes = this.flashes.filter((flash) => {
      flash.life--;
      flash.mesh.traverse(({ material }) => {
        if (!material) return;
        material.userData.opacity ??= material.opacity;
        material.opacity = material.userData.opacity * (flash.life / flash.total);
      });
      if (flash.life > 0) return true;
      this.removeMesh(flash.mesh);
      return false;
    });
  }

  updateBossHUD(x, z) {
    const isShown = (e) => (e.data.boss || e.data.rogue === 'blob') && e.health > 0 && this.world.gap(e.data, { x, z }) < (e.isLast ? 420 : e.data.titan ? 230 : e.data.rogue === 'tanker' ? 190 : 150);
    // Con más de uno cerca, el que está más próximo
    const boss = this.enemies.filter(isShown).sort((a, b) => this.world.gap(a.data, { x, z }) - this.world.gap(b.data, { x, z }))[0];
    this.isBossNear = Boolean(boss);
    document.getElementById('bossHud').classList.toggle('hidden', !boss);
    document.getElementById('gameContainer').classList.toggle('in-boss', Boolean(boss));
    if (!boss) return;
    const { CLASSES, DAMAGE_TYPES, ATTACKS } = QFWorld;
    const weak = DAMAGE_TYPES[CLASSES[boss.data.cls].weak];
    this.setText('bossName', `${boss.name} · Nv ${boss.data.level}`);
    this.setText('bossWeak', `Débil a ${weak.name.toLowerCase()}`);
    document.getElementById('bossWeak').style.color = cssColor(weak.color);
    document.getElementById('bossBar').style.transform = `scaleX(${boss.health / boss.data.maxHp})`;
    this.setText('bossHp', boss.rest > 0 ? 'Sin escudo' : `${short(Math.ceil(boss.health))} / ${short(boss.data.maxHp)}`);
    const attack = boss.attack && this.tick < boss.attack.until ? ATTACKS[boss.attack.kind] : null;
    document.getElementById('bossAttack').classList.toggle('hidden', !attack);
    if (!attack) return;
    if (boss.attack !== this.shownAttack) {
      this.shownAttack = boss.attack;
      this.attacksSeen[attack.name] = (this.attacksSeen[attack.name] || 0) + 1;
    }
    this.setText('attackName', attack.name);
    // El consejo aparece las primeras veces; después alcanza con el nombre
    this.setText('attackTip', this.attacksSeen[attack.name] <= 3 ? attack.tip : '');
  }

  toggleControls(open) {
    document.getElementById('controls').classList.toggle('open', open);
  }

  clearObjects() {
    this.stopBeams();
    this.endCloak();
    this.zones.forEach((zone) => this.removeZone(zone));
    this.zones = [];
    this.charges = [];
    this.fx.clear();
    this.smoke.clear();
    this.launch = null;
    this.showCinema(false);
    this.setZoom(1);
    const lists = ['allies', 'debris', 'bullets', 'enemyBullets', 'lanes', 'pools', 'artifacts', 'mines', 'clouds'];
    [...lists, 'empBursts', 'explosions', 'flashes'].forEach((list) => {
      this[list].forEach((item) => this.removeMesh(item.mesh));
      this[list] = [];
    });
    this.minimapManager.clearWaypoint();
    this.removeWaypointIndicator();
    this.waypointReachedCooldown = 0;
  }

  lookAtGround(x, z) {
    this.ground = { x, z };
    this.camera.position.set(x, 160, z + 160);
    this.camera.lookAt(x, 0, z);
  }

  setZoom(zoom) {
    this.camera.zoom = zoom;
    this.camera.updateProjectionMatrix();
    this.fx.scale.value = (this.renderer.domElement.height / (this.camera.top * 2)) * zoom;
  }

  driftCamera() {
    if (document.getElementById('intro').classList.contains('hidden')) return;
    // Menú: la cámara pasea alrededor de la estación, con la patrulla dando vueltas
    const angle = performance.now() / 40000;
    const { x, z } = this.world.station;
    this.world.ticks++;
    this.world.updateOrbits();
    this.updatePlanets();
    this.patrol.forEach((ship) => ship.update(false, (spot) => spot));
    this.lookAtGround(x + Math.sin(angle) * 26, z + 34 + Math.cos(angle) * 14);
    this.sky.x += 0.045;
    this.backdrop.update(this.ground.x + this.sky.x, this.ground.z + this.sky.z, this.camera);
  }

  updateExplosion({ flash, ring, size, age }) {
    const grow = 1 - (1 - age) ** 3;
    flash.scale.setScalar(size * (0.7 + grow * 1.3));
    flash.material.opacity = (1 - age) ** 2;
    ring.scale.setScalar(size * (0.4 + grow * 2));
    ring.material.opacity = 0.8 * (1 - age);
  }

  flashBolt(start, end, width, color, life) {
    const mesh = createBolt(start, end, width, color);
    this.scene.add(mesh);
    this.flashes.push({ mesh, life, total: life });
  }

  animateBullet({ mesh, weapon, color, base, velocity, life, maxLife }) {
    const isLight = weapon.grow || (weapon.size >= 0.5 && !weapon.boomerang && weapon.type !== 'kinetic');
    if (weapon.boomerang) mesh.rotation.y += 0.5;
    else if (weapon.homing && weapon.type === 'kinetic') mesh.rotation.y = Math.atan2(velocity.x, velocity.z);
    else if (!isLight) faceStrip(mesh, velocity);
    if (weapon.grow) {
      const age = 1 - life / maxLife;
      mesh.scale.setScalar(base * (1 + age * weapon.grow));
      mesh.material.opacity = 0.9 * (1 - age);
    } else if (weapon.homing && life % 2 === 0) {
      this.addSmoke(mesh.position, weapon.type === 'kinetic' ? 0xff9a4a : color, 1.3);
    } else if (weapon.size >= 0.5 && life % 2 === 0) this.addSmoke(mesh.position, color, 1 + weapon.size * 2);
  }
}
const game = new SpaceShooter();
