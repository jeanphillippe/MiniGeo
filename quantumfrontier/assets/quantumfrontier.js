/*
 * Quantum Frontier
 * Índice: CONFIG y WEAPONS (balance) · SYSTEM_LOOKS · áreas y estación · ShipFactory · PlanetFactory · fondos ·
 * NetClient (cooperativo) · MinimapManager · AudioManager · EventLogger · Enemy ·
 * Progress (guardado, naves, mejoras y misiones) · PlanetMenu (planetas y estación) · SpaceShooter (juego)
 * Sistemas, planetas, enemigos y jefes están en world.js, que también usa el servidor.
 * La lógica corre a 60 pasos por segundo fijos: todas las duraciones "en pasos" son 1/60 s.
 */
const CONFIG = {
  net: {
    url: '', // wss://... del Worker. Vacío = modo solo, no se conecta a nada
    room: 'lobby', // sala por defecto, se puede cambiar con ?room=nombre
    sendEvery: 6, // pasos entre envíos (6 = 10 mensajes por segundo como máximo)
    delay: 150 // ms de retraso al dibujar otras naves, para interpolar
  },
  maxAllies: 6,
  player: {
    acc: 0.1,
    maxSpeed: 0.8,
    friction: 0.92
  },
  space: {
    starCount: 3000,
    rotSpeed: 0.0001,
    size: 900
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
  artifacts: {
    scrap: {
      color: 0xffb142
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
      amount: 200,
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
  }
};
const LOADOUT_SIZE = 5;
const weaponColor = (weapon) => QFWorld.DAMAGE_TYPES[weapon.type]?.color ?? 0xb9a7ff;
const cssColor = (color) => `#${color.toString(16).padStart(6, '0')}`;
function weaponTags({ type, aoe, dot, homing }) {
  const tags = [QFWorld.DAMAGE_TYPES[type]?.name ?? 'Utilidad'];
  if (aoe) tags.push('Área');
  if (dot) tags.push('Daño continuo');
  if (homing) tags.push('Guiada');
  return tags.join(' · ');
}

// Aspecto de cada sistema. sky y tint multiplican o mezclan colores del fondo y de las naves enemigas
const SYSTEM_LOOKS = {
  helios: { sunRadius: 10, sun: 0xffdf22, light: 0xffaa00, sky: [1, 1, 1], tint: null },
  nyx: { sunRadius: 7, sun: 0xbfe9ff, light: 0x7fc4ff, sky: [0.7, 1.15, 1.2], tint: 0x3f8f6a },
  keth: { sunRadius: 15, sun: 0xff6a3c, light: 0xff7a4a, sky: [1.25, 0.8, 0.75], tint: 0xb06a3a }
};
// Armas que vende la estación de cada sistema y las que pueden salir de una cápsula
const STATION_WEAPONS = { helios: [18, 20, 23, 12], nyx: [16, 24, 25], keth: [21, 15] };
const SHOP_WEAPONS = [2, 3, 4, 5, 6, 7, 8];
const CRATE_WEAPONS = [12, 13, 15, 16, 17, 18, 20, 21];

const STEP = 1000 / 60;
// Geometrías compartidas: se crean una vez y no se liberan al quitar cada bala o explosión
const sharedSpheres = {};
function sharedSphere(radius, segments = 8) {
  const key = radius + '/' + segments;
  if (!sharedSpheres[key]) {
    sharedSpheres[key] = new THREE.SphereGeometry(radius, segments, segments);
    sharedSpheres[key].userData.shared = true;
  }
  return sharedSpheres[key];
}
function hashStringToHue(str) {
  let hash = 0;
  for (let i = 0; i < str.length; i++) hash = str.charCodeAt(i) + ((hash << 5) - hash);
  return (((hash % 360) + 360) % 360) / 360;
}

// Texturas suaves para marcar áreas: blancas, el color lo pone cada material
const softTextures = {};
function softTexture(kind) {
  if (softTextures[kind]) return softTextures[kind];
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 256;
  const ctx = canvas.getContext('2d');
  const stops = {
    area: [
      [0, 1],
      [0.35, 0.72],
      [0.7, 0.3],
      [0.9, 0.08],
      [1, 0]
    ], // intenso en el centro, se desvanece
    rim: [
      [0, 0],
      [0.78, 0],
      [0.9, 0.55],
      [0.97, 0.9],
      [1, 0]
    ] // borde del mapa
  };
  let gradient;
  if (kind === 'lane') {
    // Franja: difusa a los costados y hacia la punta
    gradient = ctx.createLinearGradient(0, 0, 256, 0);
    [
      [0, 0],
      [0.5, 1],
      [1, 0]
    ].forEach(([at, alpha]) => gradient.addColorStop(at, `rgba(255,255,255,${alpha})`));
    ctx.fillStyle = gradient;
    ctx.fillRect(0, 0, 256, 256);
    ctx.globalCompositeOperation = 'destination-in';
    gradient = ctx.createLinearGradient(0, 0, 0, 256);
    [
      [0, 0],
      [0.4, 0.8],
      [1, 1]
    ].forEach(([at, alpha]) => gradient.addColorStop(at, `rgba(255,255,255,${alpha})`));
  } else {
    gradient = ctx.createRadialGradient(128, 128, 0, 128, 128, 128);
    stops[kind].forEach(([at, alpha]) => gradient.addColorStop(at, `rgba(255,255,255,${alpha})`));
  }
  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, 256, 256);
  softTextures[kind] = new THREE.CanvasTexture(canvas);
  return softTextures[kind];
}
const unitPlane = new THREE.PlaneGeometry(2, 2);
unitPlane.userData.shared = true;
const unitCylinder = new THREE.CylinderGeometry(1, 1, 1, 8, 1, true);
unitCylinder.userData.shared = true;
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

function createStation(color) {
  const mesh = new THREE.Group();
  const metal = () => new THREE.MeshLambertMaterial({ color: 0xc8d4e6 });
  const light = () => new THREE.MeshBasicMaterial({ color });
  const add = (geometry, material, x = 0, y = 0, z = 0) => {
    const part = new THREE.Mesh(geometry, material);
    part.position.set(x, y, z);
    mesh.add(part);
    return part;
  };
  add(new THREE.CylinderGeometry(1.8, 2.4, 6, 8), metal());
  add(new THREE.SphereGeometry(1.5, 12, 8), light(), 0, 3.4);
  const ring = add(new THREE.TorusGeometry(6.4, 0.6, 8, 32), metal());
  ring.rotation.x = Math.PI / 2;
  for (let i = 0; i < 4; i++) {
    const arm = new THREE.Group();
    const beam = new THREE.Mesh(new THREE.BoxGeometry(5, 0.5, 0.7), metal());
    beam.position.x = 3.8;
    const lamp = new THREE.Mesh(new THREE.SphereGeometry(0.6, 8, 6), light());
    lamp.position.x = 6.9;
    arm.add(beam, lamp);
    arm.rotation.y = (i * Math.PI) / 2;
    mesh.add(arm);
  }
  return mesh;
}

class ShipFactory {
  static templates = {
    player: {
      type: 'tie',
      scale: 0.9,
      cockpit: 'octahedron',
      cockpitScale: 1.5,
      panelCount: 2,
      panelShape: 'diamond',
      panelSize: 4,
      panelDist: 2.2,
      panelThick: 0.1,
      panelY: 0.2,
      panelZ: 0.1,
      panelRotX: -50,
      panelRotY: 0,
      panelAngle: 0,
      hasStruts: !0,
      strutType: 'hexagonal',
      strutThick: 0.19,
      strutCount: 1,
      strutAngle: -90,
      primaryColor: 0x3742fa,
      secondaryColor: 0x2f3542,
      accentColor: 0x70a1ff,
      cockpitColor: 0xff4757
    },
    fighter: {
      type: 'classic',
      scale: 1,
      bodyWidth: 1.9,
      bodyHeight: 0.9,
      bodyLength: 4,
      hasWings: true,
      wingSpan: 4,
      wingThick: 0.2,
      wingPos: -1,
      wingRotY: 0,
      wingDihedral: 0,
      engineCount: 1,
      engineSize: 0.6,
      enginePosZ: -2.4,
      engineSpacing: 1.5,
      hasCockpit: true,
      cockpit: 'sphere',
      cockpitScale: 0.7,
      cockpitY: 0.2,
      cockpitZ: 1,
      primaryColor: 0xff1100,
      secondaryColor: 0xff1900,
      accentColor: 0xfff700,
      cockpitColor: 0x2e2d2f
    },
    interceptor: {
      type: 'tie',
      scale: 1.33,
      cockpit: 'sphere',
      cockpitScale: 1.2,
      panelCount: 2,
      panelShape: 'hexagon',
      panelSize: 2,
      panelDist: 2.5,
      panelThick: 0.1,
      panelY: 0,
      panelZ: 0,
      panelRotX: 5,
      panelRotY: -90,
      panelAngle: 90,
      hasStruts: !0,
      strutType: 'cylinder',
      strutThick: 0.11,
      strutCount: 1,
      strutAngle: 90,
      primaryColor: 0x9b59b6,
      secondaryColor: 0x8e44ad,
      accentColor: 0xd63031,
      cockpitColor: 0x2d3436
    },
    heavy: {
      type: 'classic',
      scale: 1.2,
      bodyWidth: 2.5,
      bodyHeight: 0.4,
      bodyLength: 5,
      hasWings: !0,
      wingSpan: 5,
      wingThick: 0.3,
      wingPos: -1.5,
      wingRotY: 0,
      wingDihedral: 0,
      engineCount: 4,
      engineSize: 0.4,
      enginePosZ: -2.5,
      engineSpacing: 1.5,
      hasCockpit: !0,
      cockpit: 'sphere',
      cockpitScale: 0.5,
      cockpitY: 0.4,
      cockpitZ: 1.5,
      primaryColor: 0x2ed573,
      secondaryColor: 0x1e90ff,
      accentColor: 0x7bed9f,
      cockpitColor: 0xff5252
    },
    scout: {
      type: 'classic',
      scale: 1.1,
      bodyWidth: 2.8,
      bodyHeight: 1.2,
      bodyLength: 6,
      hasWings: true,
      wingSpan: 7.7,
      wingThick: 0.15,
      wingPos: -1.3,
      wingRotY: 0,
      wingDihedral: 0,
      engineCount: 6,
      engineSize: 0.5,
      enginePosZ: -1.1,
      engineSpacing: 1.3,
      hasCockpit: true,
      cockpit: 'cylinder',
      cockpitScale: 1.1,
      cockpitY: 0.2,
      cockpitZ: 1.2,
      primaryColor: 0x5f27cd,
      secondaryColor: 0x4a0b89,
      accentColor: 0xff9f43,
      cockpitColor: 0xe98d0c
    },
    purplediamond: {
      type: 'tie',
      scale: 1.8,
      cockpit: 'octahedron',
      cockpitScale: 2.1,
      panelCount: 2,
      panelShape: 'triangle',
      panelSize: 1.4,
      panelDist: 2,
      panelThick: 0.5,
      panelY: 0,
      panelZ: 0.1,
      panelRotX: 35,
      panelRotY: 5,
      panelAngle: 0,
      hasStruts: !1,
      strutType: 'cylinder',
      strutThick: 0.19,
      strutCount: 3,
      strutAngle: -10,
      primaryColor: 0x5f27cd,
      secondaryColor: 0xfeca57,
      accentColor: 0x96ceb4,
      cockpitColor: 0x5f27cd
    },
    doradito: {
      type: 'tie',
      scale: 0.5,
      cockpit: 'dodecahedron',
      cockpitScale: 2.1,
      panelCount: 2,
      panelShape: 'diamond',
      panelSize: 4,
      panelDist: 3.3,
      panelThick: 0.4,
      panelY: 0.2,
      panelZ: -2,
      panelRotX: -90,
      panelRotY: 90,
      panelAngle: 0,
      hasStruts: !0,
      strutType: 'box',
      strutThick: 0.29,
      strutCount: 2,
      strutAngle: -40,
      primaryColor: 0xff9f43,
      secondaryColor: 0xff6b6b,
      accentColor: 0xfeca57,
      cockpitColor: 0xfeca57
    }
  };
  static geometries = {
    hexagon: (sz) => new THREE.CylinderGeometry(sz, sz, 0.1, 6),
    square: (sz) => new THREE.BoxGeometry(sz, sz, 0.1),
    diamond: (sz) => {
      const g = new THREE.OctahedronGeometry(sz / 1.4);
      g.scale(1, 1, 0.1);
      return g;
    },
    circle: (sz) => new THREE.CylinderGeometry(sz / 2, sz / 2, 0.1, 16),
    triangle: (sz) => {
      const g = new THREE.ConeGeometry(sz, 0.1, 3);
      g.rotateX(Math.PI / 2);
      return g;
    },
    star: (sz) => {
      const shape = new THREE.Shape();
      const outerRadius = sz;
      const innerRadius = sz * 0.5;
      const spikes = 5;
      for (let i = 0; i < spikes * 2; i++) {
        const angle = (i / (spikes * 2)) * Math.PI * 2;
        const radius = i % 2 === 0 ? outerRadius : innerRadius;
        const x = Math.cos(angle) * radius;
        const y = Math.sin(angle) * radius;
        if (i === 0) shape.moveTo(x, y);
        else shape.lineTo(x, y);
      }
      return new THREE.ExtrudeGeometry(shape, {
        depth: 0.1,
        bevelEnabled: !1
      });
    }
  };
  static create(templateName, customProps = {}) {
    const template = {
      ...this.templates[templateName],
      ...customProps
    };
    if (!Object.hasOwn(this.templates, templateName)) {
      console.warn(`Ship template '${templateName}' not found`);
      return this.create('fighter');
    }
    return template.type === 'tie' ? this.createTieShip(template) : this.createClassicShip(template);
  }
  static createTieShip(cfg) {
    const ship = new THREE.Group();
    const sc = cfg.scale || 1.8;
    let cockpitGeom;
    switch (cfg.cockpit || 'sphere') {
      case 'sphere':
        cockpitGeom = new THREE.SphereGeometry((cfg.cockpitScale || 1.2) * sc, 12, 12);
        break;
      case 'box':
        cockpitGeom = new THREE.BoxGeometry(
          (cfg.cockpitScale || 1.2) * sc,
          (cfg.cockpitScale || 1.2) * sc,
          (cfg.cockpitScale || 1.2) * sc
        );
        break;
      case 'octahedron':
        cockpitGeom = new THREE.OctahedronGeometry((cfg.cockpitScale || 1.2) * sc);
        break;
      case 'cylinder':
        cockpitGeom = new THREE.CylinderGeometry(
          (cfg.cockpitScale || 1.2) * sc,
          (cfg.cockpitScale || 1.2) * sc,
          (cfg.cockpitScale || 1.2) * sc,
          8
        );
        break;
      case 'dodecahedron':
        cockpitGeom = new THREE.DodecahedronGeometry((cfg.cockpitScale || 1.2) * sc);
        break;
      default:
        cockpitGeom = new THREE.SphereGeometry((cfg.cockpitScale || 1.2) * sc, 12, 12);
    }
    const cockpitMat = new THREE.MeshLambertMaterial({
      color: cfg.cockpitColor || 0xff5252
    });
    const cockpit = new THREE.Mesh(cockpitGeom, cockpitMat);
    ship.add(cockpit);
    for (let i = 0; i < (cfg.panelCount || 2); i++) {
      const panelGeom = this.geometries[cfg.panelShape || 'hexagon']((cfg.panelSize || 2) * sc);
      panelGeom.scale(1, 1, (cfg.panelThick || 0.1) * sc * 10);
      const panelMat = new THREE.MeshLambertMaterial({
        color: cfg.primaryColor || 0x2ed573
      });
      const panel = new THREE.Mesh(panelGeom, panelMat);
      const angle = (i * Math.PI * 2) / (cfg.panelCount || 2);
      const x = Math.cos(angle) * (cfg.panelDist || 2.5) * sc;
      const z = Math.sin(angle) * (cfg.panelDist || 2.5) * sc;
      panel.position.set(x, (cfg.panelY || 0) * sc, z + (cfg.panelZ || 0) * sc);
      panel.rotation.x = ((cfg.panelRotX || 0) * Math.PI) / 180;
      panel.rotation.y = angle + Math.PI / 2 + ((cfg.panelRotY || 0) * Math.PI) / 180;
      panel.rotation.z = ((cfg.panelAngle || 0) * Math.PI) / 180;
      ship.add(panel);
      if (cfg.hasStruts !== !1) {
        for (let s = 0; s < (cfg.strutCount || 1); s++) {
          let strutGeom;
          const strutLength = (cfg.panelDist || 2.5) * sc * 0.8;
          switch (cfg.strutType || 'cylinder') {
            case 'cylinder':
              strutGeom = new THREE.CylinderGeometry(
                (cfg.strutThick || 0.1) * sc,
                (cfg.strutThick || 0.1) * sc,
                strutLength,
                8
              );
              break;
            case 'box':
              strutGeom = new THREE.BoxGeometry(
                (cfg.strutThick || 0.1) * sc * 2,
                strutLength,
                (cfg.strutThick || 0.1) * sc * 2
              );
              break;
            case 'hexagonal':
              strutGeom = new THREE.CylinderGeometry(
                (cfg.strutThick || 0.1) * sc,
                (cfg.strutThick || 0.1) * sc,
                strutLength,
                6
              );
              break;
            default:
              strutGeom = new THREE.CylinderGeometry(
                (cfg.strutThick || 0.1) * sc,
                (cfg.strutThick || 0.1) * sc,
                strutLength,
                8
              );
          }
          const strutMat = new THREE.MeshLambertMaterial({
            color: cfg.secondaryColor || 0x1e90ff
          });
          const strut = new THREE.Mesh(strutGeom, strutMat);
          const strutOffset = (cfg.strutCount || 1) > 1 ? (s - ((cfg.strutCount || 1) - 1) / 2) * 0.3 * sc : 0;
          const strutX = x / 2;
          const strutZ = (z + (cfg.panelZ || 0) * sc) / 2 + strutOffset;
          strut.position.set(strutX, ((cfg.panelY || 0) * sc) / 2, strutZ);
          strut.rotation.z = -angle + ((cfg.strutAngle || 0) * Math.PI) / 180;
          if ((cfg.strutType || 'cylinder') === 'box') {
            strut.rotation.y = angle;
          }
          ship.add(strut);
        }
      }
    }
    return ship;
  }
  static createClassicShip(cfg) {
    const ship = new THREE.Group();
    const sc = cfg.scale || 1.8;
    const bodyGeom = new THREE.BoxGeometry(
      (cfg.bodyWidth || 2) * sc,
      (cfg.bodyHeight || 0.3) * sc,
      (cfg.bodyLength || 4) * sc
    );
    const bodyMat = new THREE.MeshLambertMaterial({
      color: cfg.primaryColor || 0x2ed573
    });
    const body = new THREE.Mesh(bodyGeom, bodyMat);
    ship.add(body);
    if (cfg.hasWings !== !1) {
      const wingGeom = new THREE.BoxGeometry((cfg.wingSpan || 4) * sc, (cfg.wingThick || 0.2) * sc, 1 * sc);
      const wingMat = new THREE.MeshLambertMaterial({
        color: cfg.secondaryColor || 0x1e90ff
      });
      const wing = new THREE.Mesh(wingGeom, wingMat);
      wing.position.set(0, -0.1 * sc, (cfg.wingPos || -1) * sc);
      wing.rotation.z = ((cfg.wingRotY || 0) * Math.PI) / 180;
      wing.rotation.x = ((cfg.wingDihedral || 0) * Math.PI) / 180;
      ship.add(wing);
    }
    const engineCount = cfg.engineCount || 2;
    const engineSpacing = cfg.engineSpacing || 1.5;
    const enginePositions = [];
    if (engineCount === 1) {
      enginePositions.push([0, 0]);
    } else if (engineCount === 2) {
      enginePositions.push([-(engineSpacing * sc), 0], [engineSpacing * sc, 0]);
    } else if (engineCount === 3) {
      enginePositions.push([0, 0], [-(engineSpacing * sc), 0], [engineSpacing * sc, 0]);
    } else if (engineCount === 4) {
      enginePositions.push(
        [-(engineSpacing * sc), 0],
        [engineSpacing * sc, 0],
        [-(engineSpacing * sc), 0.3 * sc],
        [engineSpacing * sc, 0.3 * sc]
      );
    } else if (engineCount === 6) {
      enginePositions.push(
        [-(engineSpacing * sc), 0],
        [engineSpacing * sc, 0],
        [-(engineSpacing * sc) * 0.7, 0.3 * sc],
        [engineSpacing * sc * 0.7, 0.3 * sc],
        [-(engineSpacing * sc) * 0.7, -0.3 * sc],
        [engineSpacing * sc * 0.7, -0.3 * sc]
      );
    }
    for (let i = 0; i < enginePositions.length; i++) {
      const engineGeom = new THREE.SphereGeometry((cfg.engineSize || 0.3) * sc, 8, 8);
      const engineMat = new THREE.MeshBasicMaterial({
        color: cfg.accentColor || 0x7bed9f,
        transparent: !0,
        opacity: 0.8
      });
      const engine = new THREE.Mesh(engineGeom, engineMat);
      engine.position.set(enginePositions[i][0], enginePositions[i][1], (cfg.enginePosZ || -2) * sc);
      ship.add(engine);
    }
    if (cfg.hasCockpit !== !1) {
      let cockpitGeom;
      switch (cfg.cockpit || 'sphere') {
        case 'sphere':
          cockpitGeom = new THREE.SphereGeometry((cfg.cockpitScale || 0.4) * sc, 8, 8);
          break;
        case 'box':
          cockpitGeom = new THREE.BoxGeometry(
            (cfg.cockpitScale || 0.4) * sc,
            (cfg.cockpitScale || 0.4) * sc,
            (cfg.cockpitScale || 0.4) * sc
          );
          break;
        case 'cylinder':
          cockpitGeom = new THREE.CylinderGeometry(
            (cfg.cockpitScale || 0.4) * sc,
            (cfg.cockpitScale || 0.4) * sc,
            (cfg.cockpitScale || 0.4) * sc,
            8
          );
          break;
        case 'cone':
          cockpitGeom = new THREE.ConeGeometry((cfg.cockpitScale || 0.4) * sc, (cfg.cockpitScale || 0.4) * sc * 1.5, 8);
          break;
        default:
          cockpitGeom = new THREE.SphereGeometry((cfg.cockpitScale || 0.4) * sc, 8, 8);
      }
      const cockpitMat = new THREE.MeshLambertMaterial({
        color: cfg.cockpitColor || 0xff5252
      });
      const cockpit = new THREE.Mesh(cockpitGeom, cockpitMat);
      cockpit.position.set(0, (cfg.cockpitY || 0.3) * sc, (cfg.cockpitZ || 0.5) * sc);
      ship.add(cockpit);
    }
    return ship;
  }
}
class PlanetFactory {
  static configs = [
    {
      color: 0xff6b6b,
      style: 'sharp', // 🔧 Angular mining/industrial surface
      irregularity: 0,
      dialogue: {
        name: 'Asteria Prime',
        image: './quantumfrontier/assets/images/planets.jpeg',
        setStoryWaypoint: 'Helion IV',
        baseText:
          'Asteria Prime fue una vez el mayor exportador de minerales raros del sector, con flotas de cargueros despegando diariamente hacia los mundos centrales. Ahora solo quedan torres de perforación oxidadas y pueblos fantasma barridos por tormentas de polvo. Entre los datos fragmentados de las últimas semanas antes del abandono, algo no encaja. Transferencias nocturnas, códigos de embarque alterados, y un patrón que solo alguien con tu experiencia podría reconocer: contrabando a gran escala. El rastro apunta hacia los cañones rocosos de Helion IV, donde los mercenarios no hacen preguntas.',
        flagTexts: {
          visited_proxima:
            'Energy readings from Proxima Centauri b indicate this planet was part of an interconnected network.',
          visited_trappist:
            'The quantum signatures resonate with TRAPPIST-1e readings - confirming the ancient network theory.'
        }
      }
    },
    {
      color: 0xff0000,
      dialogue: {
        name: 'Pyrrhos',
        setStoryWaypoint: 'Helion IV',
        image: './quantumfrontier/assets/images/planets44.jpeg',
        baseText:
          'Pyrrhos es un infierno de lava y roca fundida donde los ríos de magma serpentean entre picos de basalto negro. El calor es tan intenso que incluso los drones más resistentes fallan después de pocas horas de exposición. Aquí, la supervivencia se mide en minutos. Enterrada en las profundidades rocosas, una forja milenaria late con el resplandor de cristales semi-formados. Los grabados en las paredes hablan de una civilización que dominaba energías capaces de abrir puertas entre mundos. Pero también advierten sobre el precio de tal poder. Las inscripciones apuntan hacia los cañones rocosos de Helion IV: la fortaleza de los mercenarios se levantó sobre las ruinas de sus antiguos guardianes.',
        flagTexts: {
          visited_kepler:
            'The crystalline formations here match those found on Kepler-442b - part of the same stellar engineering project.',
          visited_trappist:
            'Cross-referencing with TRAPPIST-1e data reveals this is a mining outpost for the ancient network.'
        }
      }
    },
    {
      color: 0x00ff88,
      irregularity: 0.4,
      dialogue: {
        name: 'Helion IV',
        image: 'quantumfrontier/assets/images/planets3.jpeg',
        baseText:
          'Los cañones de arenisca roja de Helion IV ocultan una de las fortalezas mercenarias más temidas del sector exterior. Durante décadas, estas paredes rocosas han protegido operaciones que los mundos centrales prefieren ignorar: tráfico de armas, información clasificada, y cargamentos que oficialmente nunca existieron. Las patrullas aéreas que surcan los desfiladeros son solo la primera advertencia. Aquí, la lealtad se compra con créditos y las preguntas equivocadas pueden costarte más que tu nave. Pero los registros de Asteria Prime no mienten: algo importante pasó por esta fortaleza. Un contacto en las cantinas subterráneas menciona algo perturbador: el FSA intentó un asalto reciente que terminó en desastre. Los mercenarios hablan de "fragmentos cristalinos" y una guerra que apenas está comenzando.',
        flagTexts: {
          visited_kepler:
            'The quantum signatures here resonate with similar readings from Kepler-442b. This confirms the ancient network theory.',
          visited_proxima:
            'Data correlation with Proxima Centauri b suggests this was the central hub of an ancient civilization.'
        }
      }
    },
    {
      color: 0x87ceeb,
      type: 'ice',
      irregularity: 0,
      dialogue: {
        name: 'Glacialis',
        image: './quantumfrontier/assets/images/planets.jpeg',
        setStoryWaypoint: 'Asteria Prime',
        baseText:
          'Glacialis es un mundo de hielo eterno donde las temperaturas nunca superan los -200°C. Vastas llanuras de hielo azul se extienden hasta el horizonte, interrumpidas por imponentes cordilleras cristalinas que brillan bajo la luz de estrellas distantes. Bajo la superficie helada, antiguos complejos de investigación permanecen preservados en el tiempo. Los laboratorios criogénicos aún funcionan con energía geotérmica, manteniendo muestras de civilizaciones perdidas y experimentos que desafían la comprensión actual. Los registros hablan de "muestras de Asteria Prime" almacenadas en las bóvedas más profundas.',
        flagTexts: {
          visited_asteria:
            'Los registros criogénicos confirman que acá se guardaron muestras minerales de Asteria Prime antes de la evacuación.',
          visited_pyrrhos:
            'Los estudios térmicos entre este mundo de hielo y Pyrrhos revelan proyectos de investigación conectados.'
        }
      }
    },
    {
      color: 0x4b0082,
      type: 'gas',
      irregularity: 0.6,
      dialogue: {
        name: 'Tempest Major',
        image: './quantumfrontier/assets/images/planets44.jpeg',
        setStoryWaypoint: 'Pyrrhos',
        baseText:
          'Tempest Major es un gigante gaseoso de tormentas perpetuas donde vientos de 2000 km/h crean un ballet caótico de nubes violetas y relámpagos plasmáticos. Sus tres lunas principales orbitan en formación, cada una equipada con estaciones de investigación atmosférica abandonadas. En las capas superiores de la atmósfera, plataformas flotantes extraen gases raros utilizados en la fabricación de cristales de energía. Los trabajadores que sobrevivieron al abandono masivo hablan de extrañas resonancias que emergían desde las profundidades del planeta. Las frecuencias registradas coinciden con las emanaciones cristalinas de Pyrrhos.',
        flagTexts: {
          visited_pyrrhos:
            'Los patrones de resonancia atmosférica coinciden con las formaciones de cristal de Pyrrhos.',
          visited_helion: 'Los registros de extracción de gas muestran envíos a las bases mercenarias de Helion IV.'
        }
      }
    },
    {
      color: 0xffa500,
      style: 'sharp',
      irregularity: 0.2,
      dialogue: {
        name: 'Aridus',
        image: './quantumfrontier/assets/images/planets3.jpeg',
        setStoryWaypoint: 'Glacialis',
        baseText:
          'Aridus es un desierto sin fin de dunas doradas que cambian con los vientos solares. Dos soles gemelos baten este mundo durante 30 horas al día, creando un paisaje de espejismos y oasis efímeros donde la realidad se distorsiona. Ocultas entre las dunas, estructuras piramidales de metal oxidado emergen ocasionalmente después de las tormentas. Estas ruinas contienen archivos holográficos de una civilización nómada que dominaba la navegación interdimensional. Los archivos mencionan "refugios de hielo" donde guardaban sus descubrimientos más valiosos.',
        flagTexts: {
          visited_glacialis:
            'Los archivos confirman que se ocultaron depósitos de investigación en el mundo helado de Glacialis.',
          visited_tempest:
            'Los registros de navegación muestran que esta civilización usaba la gravedad de los gigantes gaseosos para viajar entre dimensiones.'
        }
      }
    },
    {
      color: 0x9a6bff,
      irregularity: 0.35,
      dialogue: {
        name: 'Micelia',
        image: './quantumfrontier/assets/images/planetsplanets2.jpeg',
        setStoryWaypoint: 'Fungaria',
        baseText:
          'En Micelia los hongos crecen hasta la altura de un edificio. Sus habitantes viven entre las raíces, junto a lagos tibios, y usan las esporas secas como combustible. Hace dos años aparecieron naves automáticas que atacan todo lo que despega. Un piloto local siguió su rumbo hasta Fungaria, el mundo seco de al lado, y no volvió.'
      }
    },
    {
      color: 0xffa24d,
      irregularity: 0.25,
      dialogue: {
        name: 'Fungaria',
        image: './quantumfrontier/assets/images/planetsplanets22.jpeg',
        setStoryWaypoint: 'Nidaria',
        baseText:
          'Fungaria tiene la misma vida que Micelia, pero sin agua. En las llanuras de ocre hay plataformas de aterrizaje nuevas y contenedores vacíos con sellos de Helion IV: alguien trajo mercenarios desde Helios. Los registros de carga nombran un solo destino, Nidaria, y un producto que no figura en ningún catálogo.',
        flagTexts: {
          visited_helion: 'Reconoces los sellos: son los mismos que viste en la fortaleza de Helion IV.'
        }
      }
    },
    {
      color: 0x8fae5c,
      irregularity: 0.45,
      dialogue: {
        name: 'Nidaria',
        image: './quantumfrontier/assets/images/planetsplanets3%202.jpeg',
        setStoryWaypoint: 'Abisal',
        baseText:
          'Bajo los hongos de Nidaria los recolectores guardan huevos luminosos en canastos. Cada uno emite tanta energía como un reactor pequeño. Los mercenarios se llevaban cientos por mes. Los recolectores marcaron las naves de carga con pintura y saben adónde iban: a las plataformas submarinas de Abisal.'
      }
    },
    {
      color: 0x3a63ff,
      irregularity: 0.15,
      type: 'gas',
      dialogue: {
        name: 'Abisal',
        image: './quantumfrontier/assets/images/planets7.jpeg',
        baseText:
          'Las plataformas de Abisal están a dos kilómetros de profundidad, iluminadas de rojo. Aquí convertían los huevos de Nidaria en núcleos para naves de guerra. La última orden de compra viene de otro sistema: Keth. Está firmada por el almirante Draxis. Para seguir la pista hay que viajar desde la estación.'
      }
    },
    {
      color: 0x9fb0a8,
      style: 'sharp',
      irregularity: 0.5,
      dialogue: {
        name: 'Keth Menor',
        image: './quantumfrontier/assets/images/planetsplanets3.jpeg',
        setStoryWaypoint: 'Obelia',
        baseText:
          'Keth Menor es una base tallada en la roca, rodeada de asteroides. Los mecánicos trabajan para quien pague y hoy reparan naves de Draxis. Uno de ellos habla a cambio de repuestos: el almirante no fabrica los núcleos, los copia. El diseño original está en Obelia, y es mucho más viejo que cualquier flota.'
      }
    },
    {
      color: 0xc9c2b0,
      irregularity: 0.2,
      dialogue: {
        name: 'Obelia',
        image: './quantumfrontier/assets/images/planetsplanetsplanets2.jpeg',
        setStoryWaypoint: 'Ankhara',
        baseText:
          'En Obelia hay pirámides que flotan sobre los cráteres. Sus cuidadores llevan generaciones encendiendo faros y anotando qué naves pasan. Según sus libros, Draxis vino tres veces: la primera midió las pirámides, la segunda se llevó una, y la tercera pidió el mapa de Ankhara.'
      }
    },
    {
      color: 0x7fae8c,
      style: 'sharp',
      irregularity: 0.15,
      dialogue: {
        name: 'Ankhara',
        image: './quantumfrontier/assets/images/planetsplanetsplanetsplanets2.jpeg',
        setStoryWaypoint: 'Draxis',
        baseText:
          'La pirámide que falta en Obelia está en Ankhara, abierta y conectada a cables. Los técnicos la usan como molde: de ahí salen los núcleos de toda la flota. Los planos indican que el molde se apaga desde la nave insignia, estacionada en Draxis.'
      }
    },
    {
      color: 0x3fae6a,
      irregularity: 0.35,
      dialogue: {
        name: 'Draxis',
        image: './quantumfrontier/assets/images/planets6.jpeg',
        baseText:
          'Sin su almirante, la guarnición de Draxis se rinde en pocas horas. El molde de Ankhara queda apagado y las naves automáticas de Micelia dejan de despegar. En el puente encuentras una lista de compradores con sistemas que no figuran en tu mapa. La guerra terminó aquí, pero el negocio sigue.'
      }
    }
  ];

  static createPlanetTexture(color, radius, type) {
    const canvas = document.createElement('canvas');
    canvas.width = 512;
    canvas.height = 512;
    const ctx = canvas.getContext('2d');
    const gradient = ctx.createRadialGradient(256, 256, 0, 256, 256, 256);
    if (type === 'gas') {
      gradient.addColorStop(0, `hsl(${(color >> 16) & 255}, 70%, 60%)`);
      gradient.addColorStop(0.3, `hsl(${((color >> 8) & 255) + 20}, 80%, 45%)`);
      gradient.addColorStop(0.7, `hsl(${(color & 255) + 40}, 60%, 35%)`);
      gradient.addColorStop(1, `hsl(${(color >> 16) & 255}, 50%, 25%)`);
      ctx.fillStyle = gradient;
      ctx.fillRect(0, 0, 512, 512);
      for (let i = 0; i < 8; i++) {
        ctx.strokeStyle = `hsla(${((color >> 8) & 255) + i * 10}, 60%, ${40 + i * 3}%, 0.6)`;
        ctx.lineWidth = 2 + Math.random() * 3;
        ctx.beginPath();
        ctx.moveTo(0, 100 + i * 40 + Math.sin(i) * 20);
        for (let x = 0; x < 512; x += 10) {
          ctx.lineTo(x, 100 + i * 40 + Math.sin(x * 0.02 + i) * 15 + Math.cos(x * 0.01) * 10);
        }
        ctx.stroke();
      }
    } else if (type === 'ice') {
      const iceGrad = ctx.createLinearGradient(0, 0, 512, 512);
      iceGrad.addColorStop(0, '#b3e5fc');
      iceGrad.addColorStop(0.5, '#81d4fa');
      iceGrad.addColorStop(1, '#4fc3f7');
      ctx.fillStyle = iceGrad;
      ctx.fillRect(0, 0, 512, 512);
      ctx.fillStyle = 'rgba(255, 255, 255, 0.4)';
      for (let i = 0; i < 200; i++) {
        const x = Math.random() * 512;
        const y = Math.random() * 512;
        const size = Math.random() * 3 + 1;
        ctx.fillRect(x, y, size, size);
      }
      for (let i = 0; i < 50; i++) {
        ctx.strokeStyle = 'rgba(200, 230, 255, 0.6)';
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.arc(Math.random() * 512, Math.random() * 512, Math.random() * 20 + 5, 0, Math.PI * 2);
        ctx.stroke();
      }
    } else {
      const baseHue = (color >> 16) & 255;
      ctx.fillStyle = `hsl(${baseHue}, 40%, 35%)`;
      ctx.fillRect(0, 0, 512, 512);
      for (let i = 0; i < 100; i++) {
        const x = Math.random() * 512;
        const y = Math.random() * 512;
        const size = Math.random() * 15 + 5;
        ctx.fillStyle = `hsla(${baseHue + Math.random() * 30 - 15}, 50%, ${25 + Math.random() * 20}%, 0.7)`;
        ctx.beginPath();
        ctx.arc(x, y, size, 0, Math.PI * 2);
        ctx.fill();
      }
      for (let i = 0; i < 50; i++) {
        const x = Math.random() * 512;
        const y = Math.random() * 512;
        const size = Math.random() * 8 + 3;
        ctx.fillStyle = `hsla(${baseHue}, 30%, 20%, 0.8)`;
        ctx.beginPath();
        ctx.arc(x, y, size, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    return new THREE.CanvasTexture(canvas);
  }
  static createIrregularPlanet(radius, irregularity = 0, style = 'highdetail') {
    // Configurar subdivisiones según el estilo

    let subdivisions;
    switch (style) {
      case 'lowpoly':
        subdivisions = [8, 6];
        break; // 🔧 Muy angular
      case 'sharp':
        subdivisions = [16, 12];
        break; // 🔧 Angular pero con más detalle
      case 'medium':
        subdivisions = [32, 24];
        break; // 🔧 Balance
      case 'smooth':
        subdivisions = [64, 64];
        break; // 🔧 Suave (original)
      case 'highdetail':
        subdivisions = [128, 96];
        break; // 🔧 Muy detallado
      default:
        subdivisions = [32, 24];
    }

    let geometry = new THREE.SphereGeometry(radius, subdivisions[0], subdivisions[1]);
    const positions = geometry.attributes.position.array;
    const noise = new PerlinNoise(Math.random());

    for (let i = 0; i < positions.length; i += 3) {
      const x = positions[i];
      const y = positions[i + 1];
      const z = positions[i + 2];
      const distance = Math.sqrt(x * x + y * y + z * z);

      const nx = x / radius;
      const ny = y / radius;
      const nz = z / radius;

      // Aplicar ruido según el estilo
      let heightVariation = 0;

      if (style === 'lowpoly') {
        // 🔧 ESTILO LOW POLY - Pocos detalles, cambios dramáticos
        heightVariation += noise.noise(nx * 2, ny * 2, nz * 2) * 0.8;
        heightVariation += noise.noise(nx * 4, ny * 4, nz * 4) * 0.4;

        // Cuantizar para crear "steps" más marcados
        heightVariation = Math.floor(heightVariation * 4) / 4;
      } else if (style === 'sharp') {
        // 🔧 ESTILO SHARP - Detalles medios con bordes definidos
        heightVariation += noise.noise(nx * 3, ny * 3, nz * 3) * 0.7;
        heightVariation += noise.noise(nx * 6, ny * 6, nz * 6) * 0.3;
        heightVariation += noise.noise(nx * 12, ny * 12, nz * 12) * 0.1;

        // Aplicar función que acentúa los contrastes
        heightVariation = Math.sign(heightVariation) * Math.pow(Math.abs(heightVariation), 0.7);
      } else if (style === 'terraced') {
        // 🔧 ESTILO TERRAZAS - Como mesas/escalones
        heightVariation += noise.noise(nx * 4, ny * 4, nz * 4) * 0.6;
        heightVariation += noise.noise(nx * 8, ny * 8, nz * 8) * 0.3;

        // Crear terrazas/escalones
        const steps = 6;
        heightVariation = Math.floor(heightVariation * steps) / steps;
      } else {
        // 🔧 ESTILO SMOOTH (original)
        heightVariation += noise.noise(nx * 4, ny * 4, nz * 4) * 0.6;
        heightVariation += noise.noise(nx * 8, ny * 8, nz * 8) * 0.3;
        heightVariation += noise.noise(nx * 16, ny * 16, nz * 16) * 0.1;
      }

      const newDistance = radius + heightVariation * irregularity * radius;
      const factor = newDistance / distance;

      positions[i] = x * factor;
      positions[i + 1] = y * factor;
      positions[i + 2] = z * factor;
    }

    geometry.attributes.position.needsUpdate = true;

    // 🔧 CONTROL DE SUAVIZADO
    if (style === 'lowpoly' || style === 'sharp' || style === 'terraced') {
      // Una normal por cara: bordes marcados
      geometry = geometry.toNonIndexed();
      geometry.computeVertexNormals();
    } else {
      // Computar normales suaves para apariencia "blobby"
      geometry.computeVertexNormals();
    }

    return geometry;
  }
  static create(body, config = this.configs.find((c) => c.dialogue.name === body.config.name)) {
    const radius = body ? body.config.radius : config.radius;
    const { irregularity = 0.3, style = 'medium', type = 'rocky' } = config;
    const geometry =
      irregularity === 0
        ? new THREE.SphereGeometry(radius, 32, 24)
        : this.createIrregularPlanet(radius, irregularity, style);
    let material;
    if (body) {
      const map = this.createPlanetTexture(config.color, radius, type);
      material = new THREE.MeshLambertMaterial({ color: config.color, map, transparent: true });
    } else {
      material = new THREE.MeshBasicMaterial({ color: config.color, transparent: true }); // siempre a pleno color
    }
    const mesh = new THREE.Mesh(geometry, material);
    // Transparente solo para que se dibuje después de las áreas del piso y no se le vean encima
    mesh.renderOrder = -400;
    mesh.rotation.y = Math.random() * Math.PI * 2;
    return {
      mesh,
      body,
      center: new THREE.Vector3(body ? body.x : 0, 0, body ? body.z : 0),
      config: { ...config, radius }
    };
  }
}
class PerlinNoise {
  constructor(seed = Math.random()) {
    this.seed = seed;
    this.p = [];
    for (let i = 0; i < 512; i++) {
      this.p[i] = Math.floor(Math.random() * 256);
    }
    for (let i = 0; i < 256; i++) {
      this.p[256 + i] = this.p[i];
    }
  }
  fade(t) {
    return t * t * t * (t * (t * 6 - 15) + 10);
  }
  lerp(t, a, b) {
    return a + t * (b - a);
  }
  grad(hash, x, y, z) {
    const h = hash & 15;
    const u = h < 8 ? x : y;
    const v = h < 4 ? y : h === 12 || h === 14 ? x : z;
    return ((h & 1) === 0 ? u : -u) + ((h & 2) === 0 ? v : -v);
  }
  noise(x, y, z) {
    const X = Math.floor(x) & 255;
    const Y = Math.floor(y) & 255;
    const Z = Math.floor(z) & 255;
    x -= Math.floor(x);
    y -= Math.floor(y);
    z -= Math.floor(z);
    const u = this.fade(x);
    const v = this.fade(y);
    const w = this.fade(z);
    const A = this.p[X] + Y;
    const AA = this.p[A] + Z;
    const AB = this.p[A + 1] + Z;
    const B = this.p[X + 1] + Y;
    const BA = this.p[B] + Z;
    const BB = this.p[B + 1] + Z;
    return this.lerp(
      w,
      this.lerp(
        v,
        this.lerp(u, this.grad(this.p[AA], x, y, z), this.grad(this.p[BA], x - 1, y, z)),
        this.lerp(u, this.grad(this.p[AB], x, y - 1, z), this.grad(this.p[BB], x - 1, y - 1, z))
      ),
      this.lerp(
        v,
        this.lerp(u, this.grad(this.p[AA + 1], x, y, z - 1), this.grad(this.p[BA + 1], x - 1, y, z - 1)),
        this.lerp(u, this.grad(this.p[AB + 1], x, y - 1, z - 1), this.grad(this.p[BB + 1], x - 1, y - 1, z - 1))
      )
    );
  }
  turbulence2d(x, y, octaves, persistence) {
    let value = 0;
    let amplitude = 1;
    let frequency = 1;
    let maxValue = 0;
    for (let i = 0; i < octaves; i++) {
      value += Math.abs(this.noise(x * frequency, y * frequency, 0)) * amplitude;
      maxValue += amplitude;
      amplitude *= persistence;
      frequency *= 2;
    }
    return value / maxValue;
  }
}
class Gradient {
  constructor() {
    this.points = [];
  }
  add(point) {
    this.points.push(point);
    this.points.sort((a, b) => a[0] - b[0]);
  }
  get(t) {
    if (this.points.length === 0) return [0, 0, 0];
    if (t <= this.points[0][0]) return [this.points[0][1], this.points[0][2], this.points[0][3]];
    if (t >= this.points[this.points.length - 1][0]) {
      const last = this.points[this.points.length - 1];
      return [last[1], last[2], last[3]];
    }
    for (let i = 0; i < this.points.length - 1; i++) {
      const p1 = this.points[i];
      const p2 = this.points[i + 1];
      if (t >= p1[0] && t <= p2[0]) {
        const factor = (t - p1[0]) / (p2[0] - p1[0]);
        return [
          Math.floor(p1[1] + (p2[1] - p1[1]) * factor),
          Math.floor(p1[2] + (p2[2] - p1[2]) * factor),
          Math.floor(p1[3] + (p2[3] - p1[3]) * factor)
        ];
      }
    }
    return [0, 0, 0];
  }
}
class DeepSpaceGenerator {
  constructor() {
    this.createTexture();
  }
  createTexture() {
    const canvas = document.createElement('canvas');
    canvas.width = canvas.height = 512;
    const ctx = canvas.getContext('2d');
    const imageData = ctx.getImageData(0, 0, 512, 512);
    const noise1 = new PerlinNoise(Math.random());
    const noise2 = new PerlinNoise(Math.random());
    const noise3 = new PerlinNoise(Math.random());
    const gradient = new Gradient();
    const colorThemes = [
      [
        [5, 5, 15],
        [15, 25, 45],
        [25, 15, 60],
        [10, 5, 25]
      ],
      [
        [15, 5, 5],
        [45, 15, 25],
        [60, 25, 15],
        [25, 10, 5]
      ],
      [
        [5, 15, 10],
        [15, 45, 35],
        [25, 60, 45],
        [10, 25, 15]
      ],
      [
        [15, 5, 15],
        [35, 15, 45],
        [50, 25, 60],
        [20, 10, 25]
      ]
    ];
    const theme = colorThemes[Math.floor(Math.random() * colorThemes.length)];
    gradient.add([0, theme[0][0], theme[0][1], theme[0][2]]);
    gradient.add([0.3, theme[1][0], theme[1][1], theme[1][2]]);
    gradient.add([0.6, theme[2][0], theme[2][1], theme[2][2]]);
    gradient.add([1, theme[3][0], theme[3][1], theme[3][2]]);
    const data = imageData.data;
    for (let y = 0; y < 512; y++) {
      for (let x = 0; x < 512; x++) {
        const nx = (x / 512) * 4;
        const ny = (y / 512) * 4;
        let noiseValue = noise1.turbulence2d(nx, ny, 8, 0.6);
        noiseValue += noise2.turbulence2d(nx * 2, ny * 2, 4, 0.3) * 0.5;
        noiseValue += noise3.noise(nx * 4, ny * 4, 0) * 0.3;
        noiseValue = Math.pow(Math.max(0, Math.min(1, noiseValue)), 2);
        const color = gradient.get(noiseValue);
        const index = (y * 512 + x) * 4;
        data[index] = color[0];
        data[index + 1] = color[1];
        data[index + 2] = color[2];
        data[index + 3] = 255;
      }
    }
    ctx.putImageData(imageData, 0, 0);
    const texture = new THREE.CanvasTexture(canvas);
    texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
    texture.repeat.set(1, 1);
    texture.needsUpdate = !0;
    const geometry = new THREE.PlaneGeometry(1500, 1500);
    const material = new THREE.MeshBasicMaterial({
      map: texture,
      transparent: !1,
      depthWrite: false, // ADD THIS LINE
      depthTest: true, // ADD THIS LINE
      opacity: 1
    });
    this.mesh = new THREE.Mesh(geometry, material);
    this.drift = 0;
    this.mesh.renderOrder = -1000;
    this.texture = texture;
  }
  update(playerX, playerZ, sky, mapRadius) {
    this.mesh.position.set(playerX, -795, playerZ - 800);
    this.drift += 0.000001;
    this.texture.offset.set(this.drift + playerX * 0.0002, this.drift - playerZ * 0.0002);
    // Hacia el borde del mapa el fondo vira al rojo
    const danger = Math.min(1, Math.hypot(playerX, playerZ) / mapRadius);
    this.mesh.material.color.setRGB(sky[0], sky[1] * (1 - danger * 0.45), sky[2] * (1 - danger * 0.5));
  }
}
class NebulaGenerator {
  constructor() {
    this.group = new THREE.Group();
    this.createNebulas();
  }
  createNebulas() {
    const nebulaColors = [
      [
        [0, 0, 0],
        [30, 60, 120],
        [60, 150, 255],
        [120, 200, 255]
      ], // Brighter blue
      [
        [0, 0, 0],
        [120, 30, 60],
        [255, 80, 150],
        [255, 150, 200]
      ], // Brighter pink
      [
        [0, 0, 0],
        [30, 80, 60],
        [100, 255, 150],
        [150, 255, 200]
      ], // Brighter green
      [
        [0, 0, 0],
        [80, 30, 120],
        [180, 100, 255],
        [220, 150, 255]
      ], // Brighter purple
      [
        [0, 0, 0],
        [120, 60, 30],
        [255, 150, 100],
        [255, 200, 150]
      ] // Brighter orange
    ];

    for (let layer = 0; layer < 1; layer++) {
      const nebulaTexture = this.createNebulaTexture(layer, nebulaColors[layer]);
      const size = 800 + layer * 200;
      const geometry = new THREE.PlaneGeometry(size, size);
      const material = new THREE.MeshBasicMaterial({
        map: nebulaTexture,
        transparent: !0,
        opacity: 0.33 - layer * 0.03,
        blending: THREE.AdditiveBlending,
        depthWrite: false, // ADD THIS LINE
        depthTest: true // ADD THIS LINE
      });
      const nebula = new THREE.Mesh(geometry, material);
      nebula.position.set((Math.random() - 0.5) * 300, (Math.random() - 0.5) * 300, -100 - layer * 50);
      nebula.rotation.z = Math.random() * Math.PI * 2;
      nebula.renderOrder = -900 + layer;
      this.group.add(nebula);
    }
  }
  createNebulaTexture(layer, colorScheme) {
    const canvas = document.createElement('canvas');
    canvas.width = canvas.height = 512;
    const ctx = canvas.getContext('2d');
    const imageData = ctx.getImageData(0, 0, 512, 512);
    const noise = new PerlinNoise(Math.random());
    const gradient = new Gradient();
    gradient.add([0, colorScheme[0][0], colorScheme[0][1], colorScheme[0][2]]);
    gradient.add([0.2, colorScheme[1][0], colorScheme[1][1], colorScheme[1][2]]);
    gradient.add([0.6, colorScheme[2][0], colorScheme[2][1], colorScheme[2][2]]);
    gradient.add([1, colorScheme[3][0], colorScheme[3][1], colorScheme[3][2]]);
    const data = imageData.data;
    for (let y = 0; y < 512; y++) {
      for (let x = 0; x < 512; x++) {
        const nx = ((x - 256) / 512) * 8;
        const ny = ((y - 256) / 512) * 8;
        const distance = Math.sqrt(nx * nx + ny * ny);
        const angle = Math.atan2(ny, nx);
        const spiral = Math.sin(angle * 3 + distance * 2) * 0.3;
        const radialFalloff = Math.max(0, 1 - distance / 4 + spiral * 0.2);
        let noiseValue = noise.turbulence2d(x / 80, y / 80, 6, 0.6);
        noiseValue += noise.turbulence2d(x / 40, y / 40, 4, 0.4) * 0.7;
        noiseValue += noise.noise(x / 20, y / 20, layer * 5) * 0.5;
        const flow = Math.sin(x / 30 + y / 20) * Math.cos(y / 25) * 0.3;
        noiseValue += flow;
        let intensity = noiseValue * radialFalloff;
        intensity = Math.pow(Math.max(0, Math.min(1, intensity)), 1.8);
        const color = gradient.get(intensity);
        const index = (y * 512 + x) * 4;
        data[index] = color[0];
        data[index + 1] = color[1];
        data[index + 2] = color[2];
        data[index + 3] = Math.floor(intensity * 200 * radialFalloff);
      }
    }
    ctx.putImageData(imageData, 0, 0);
    const texture = new THREE.CanvasTexture(canvas);
    texture.needsUpdate = !0;
    return texture;
  }
  update(playerX, playerZ) {
    this.group.position.set(playerX * 0.8, -95 + playerZ * 0.2, playerZ);
    this.group.children.forEach((nebula, index) => (nebula.rotation.z += 0.0001 * (index + 1)));
  }
}
class BackgroundManager {
  constructor(scene) {
    this.scene = scene;
    this.createStarField();
    this.createDeepSpace();
    this.createNebulas();
  }
  createStarField() {
    const starGeom = new THREE.BufferGeometry();
    const starCount = CONFIG.space.starCount;
    const positions = new Float32Array(starCount * 3);
    const colors = new Float32Array(starCount * 3);
    const sizes = new Float32Array(starCount);
    for (let i = 0; i < starCount; i++) {
      const i3 = i * 3;
      positions[i3] = (Math.random() - 0.5) * CONFIG.space.size;
      positions[i3 + 1] = (Math.random() - 0.5) * CONFIG.space.size;
      positions[i3 + 2] = (Math.random() - 0.5) * CONFIG.space.size;
      const starType = Math.random();
      if (starType < 0.7) {
        colors[i3] = colors[i3 + 1] = colors[i3 + 2] = 1.0;
      } else if (starType < 0.85) {
        colors[i3] = 0.7;
        colors[i3 + 1] = 0.8;
        colors[i3 + 2] = 1.0;
      } else if (starType < 0.95) {
        colors[i3] = 1.0;
        colors[i3 + 1] = 1.0;
        colors[i3 + 2] = 0.7;
      } else {
        colors[i3] = 1.0;
        colors[i3 + 1] = 0.7;
        colors[i3 + 2] = 0.7;
      }
      sizes[i] = Math.random() * 2 + 0.5;
    }
    starGeom.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    starGeom.setAttribute('color', new THREE.BufferAttribute(colors, 3));
    starGeom.setAttribute('size', new THREE.BufferAttribute(sizes, 1));
    const starMat = new THREE.PointsMaterial({
      size: 1.0,
      vertexColors: !0,
      transparent: !0,
      opacity: 0.8,
      sizeAttenuation: !0
    });
    this.stars = new THREE.Points(starGeom, starMat);
    this.scene.add(this.stars);
  }
  createDeepSpace() {
    this.deepSpaceGenerator = new DeepSpaceGenerator();
    this.scene.add(this.deepSpaceGenerator.mesh);
  }
  createNebulas() {
    this.nebulaGenerator = new NebulaGenerator();
    this.scene.add(this.nebulaGenerator.group);
  }
  update(playerX, playerZ, sky, mapRadius) {
    this.stars.rotation.y += CONFIG.space.rotSpeed;
    this.stars.position.set(playerX * 0.5, 0, playerZ * 0.5);
    this.deepSpaceGenerator.update(playerX, playerZ, sky, mapRadius);
    this.nebulaGenerator.update(playerX, playerZ);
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
    return this.connected ? `Jugadores: ${this.players.size + 1}` : 'Sin conexión';
  }
  connect() {
    if (!this.url || this.ws) return;
    clearTimeout(this.retryTimer);
    this.idle = false;
    const room = this.roomTry > 1 ? `${this.room}-${this.roomTry}` : this.room;
    const { system } = this.game.progress;
    let ws;
    try {
      ws = new WebSocket(`${this.url}?room=${encodeURIComponent(room)}&system=${system}`);
    } catch (err) {
      console.warn('Dirección de multijugador inválida:', err);
      return;
    }
    this.ws = ws;
    ws.onopen = () => ws.send(JSON.stringify({ t: 'join', ship: this.game.selectedShipType, ...this.getState() }));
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
  handleClose(code) {
    const wasConnected = this.connected;
    this.reset();
    if (wasConnected) this.game.eventLogger.logSystem('Conexión multijugador perdida');
    if (code === 4000) {
      this.idle = true; // desconectado por inactividad: vuelve al moverse
      return;
    }
    if (code === 4001 && this.roomTry < 5) {
      this.roomTry++; // sala llena: prueba la siguiente
      this.connect();
      return;
    }
    this.retryTimer = setTimeout(() => this.connect(), this.retryDelay);
    this.retryDelay = Math.min(this.retryDelay * 2, 60000);
  }
  handle(msg) {
    if (msg.t === 'w') {
      this.game.world.unpack(msg.e);
      msg.v.forEach((event) => this.game.handleWorldEvent(event));
    } else if (msg.t === 'hi') {
      this.id = msg.id;
      this.clockOffset = msg.now - Date.now();
      this.retryDelay = 2000;
      this.clearActions();
      this.game.world.unpack(msg.w);
      msg.players.forEach((p) => this.addPlayer(p));
      this.game.eventLogger.logSystem(`Conectado a la sala (${this.players.size + 1} en línea)`);
    } else if (msg.t === 'join') {
      this.addPlayer(msg.p);
      this.game.eventLogger.logSystem('Entró otro piloto');
    } else if (msg.t === 's') {
      this.addSnapshot(msg);
    } else if (msg.t === 'bye') {
      this.removePlayer(msg.id);
      this.game.eventLogger.logSystem('Un piloto salió');
    }
  }
  addPlayer(p) {
    if (this.players.has(p.id)) return;
    const ship = this.createShip(p.ship, p.id);
    ship.position.set(p.x, 5, p.z);
    ship.rotation.y = p.r;
    this.game.scene.add(ship);
    this.players.set(p.id, { ship, health: p.h, snaps: [{ time: performance.now(), x: p.x, z: p.z, r: p.r }] });
  }
  removePlayer(id) {
    const player = this.players.get(id);
    if (!player) return;
    this.game.removeMesh(player.ship);
    this.players.delete(id);
  }
  createShip(shipType, id) {
    const ship = ShipFactory.create(shipType);
    const hue = hashStringToHue(id);
    ship.traverse((child) => {
      if (!child.isMesh) return;
      child.material.color.multiplyScalar(0.7);
      child.material.emissive?.setHSL(hue, 0.5, 0.3);
    });
    return ship;
  }
  addSnapshot(msg) {
    const player = this.players.get(msg.id);
    if (!player) return;
    player.health = msg.h;
    const now = performance.now();
    const last = player.snaps[player.snaps.length - 1];
    // Quien está quieto no envía nada: se repite la última posición para no interpolar toda la pausa
    if (now - last.time > 250) player.snaps.push({ ...last, shot: 0, time: now - 100 });
    player.snaps.push({ time: now, x: msg.x, z: msg.z, r: msg.r, shot: msg.f });
    if (player.snaps.length > 30) player.snaps.shift();
  }
  // Un solo mensaje con posición, vida y disparo, como máximo cada CONFIG.net.sendEvery pasos
  getState() {
    const { position, rotation } = this.game.playerShip;
    return {
      x: +position.x.toFixed(1),
      z: +position.z.toFixed(1),
      r: +rotation.y.toFixed(2),
      h: Math.ceil((this.game.player.health / this.game.stats.health) * 1000), // milésimas de la vida máxima
      l: this.game.isTargetable() ? 0 : 1
    };
  }

  update(tick) {
    if (this.idle && this.game.playerVelocity.length() > 0.1) this.connect();
    if (!this.connected) return;
    if (tick % CONFIG.net.sendEvery === 0) this.flush();
    this.interpolate();
  }
  interpolate() {
    const time = performance.now() - CONFIG.net.delay;
    this.players.forEach(({ ship, snaps }) => {
      while (snaps.length > 1 && snaps[1].time <= time) {
        snaps.shift();
        const { shot, x, z, r } = snaps[0];
        if (shot) this.game.showRemoteShot(shot, x, z, r);
      }
      const [a, b] = snaps;
      if (!b) {
        ship.position.set(a.x, 5, a.z);
        ship.rotation.y = a.r;
        return;
      }
      const k = Math.max(0, Math.min(1, (time - a.time) / (b.time - a.time || 1)));
      ship.position.set(a.x + (b.x - a.x) * k, 5, a.z + (b.z - a.z) * k);
      const turn = Math.atan2(Math.sin(b.r - a.r), Math.cos(b.r - a.r));
      ship.rotation.y = a.r + turn * k;
    });
  }
  // Las órbitas salen del reloj del servidor: todos ven los planetas en el mismo lugar sin enviar mensajes
  worldTicks() {
    return (Date.now() + this.clockOffset - Date.UTC(2026, 11, 1)) / STEP;
  }
  getPlayerPositions() {
    return [...this.players].map(([id, p]) => ({ id, position: p.ship.position, health: p.health }));
  }
  disconnect() {
    clearTimeout(this.retryTimer);
    this.roomTry = 1;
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
      this.ws.send(state);
      this.lastSent = state;
    }
    this.clearActions();
  }
}
class MinimapManager {
  constructor() {
    this.canvas = document.getElementById('minimapCanvas');
    this.ctx = this.canvas.getContext('2d');
    this.expanded = !1;
    this.waypoint = null;
    this.setupEvents();
  }

  setupEvents() {
    document.getElementById('minimapToggle').addEventListener('click', () => this.toggleExpanded());
    this.canvas.addEventListener('click', (e) => {
      if (this.expanded) this.setWaypoint(e);
      else this.toggleExpanded();
    });
  }

  updateWaypoint() {
    if (!this.waypoint?.planet) return;
    this.waypoint.x = this.waypoint.planet.center.x;
    this.waypoint.z = this.waypoint.planet.center.z;
  }
  setWaypoint(event) {
    const rect = this.canvas.getBoundingClientRect();
    const view = this.getView(game.playerShip.position);
    const x = (((event.clientX - rect.left) / rect.width - 0.5) * view.size) / view.scale + view.x;
    const z = (((event.clientY - rect.top) / rect.height - 0.5) * view.size) / view.scale + view.z;
    let planet = null;
    let nearest = Infinity;
    [...game.planets, game.station].forEach((candidate) => {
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
    document.getElementById('minimap').classList.toggle('expanded', this.expanded);
    document.getElementById('minimapToggle').textContent = this.expanded ? '×' : '⤢';
    this.expandedSize = document.getElementById('minimap').clientWidth;
  }
  update(playerPos, playerAngle, planets, enemies, otherPlayers, conquered) {
    const { ctx, canvas, expanded } = this;
    const view = this.getView(playerPos);
    const { size, scale } = view;
    const ratio = Math.min(window.devicePixelRatio || 1, 2);
    if (canvas.width !== size * ratio) canvas.width = canvas.height = size * ratio;
    ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
    const toMap = (x, z) => [(x - view.x) * scale + size / 2, (z - view.z) * scale + size / 2];
    const circle = (x, z, radius) => {
      ctx.beginPath();
      ctx.arc(...toMap(x, z), radius, 0, Math.PI * 2);
    };
    // Área difusa: intensa en el centro y transparente en el borde, igual que en el espacio
    const area = (x, z, radius, rgb, alpha) => {
      const [mapX, mapY] = toMap(x, z);
      const r = radius * scale;
      if (mapX + r < 0 || mapY + r < 0 || mapX - r > size || mapY - r > size) return;
      const gradient = ctx.createRadialGradient(mapX, mapY, 0, mapX, mapY, r);
      gradient.addColorStop(0, `rgba(${rgb}, ${alpha})`);
      gradient.addColorStop(0.55, `rgba(${rgb}, ${alpha * 0.55})`);
      gradient.addColorStop(1, `rgba(${rgb}, 0)`);
      ctx.fillStyle = gradient;
      ctx.fillRect(mapX - r, mapY - r, r * 2, r * 2);
    };

    ctx.clearRect(0, 0, size, size);
    ctx.fillStyle = 'rgba(4, 8, 24, 0.92)';
    ctx.fillRect(0, 0, size, size);

    // Fuera del sistema: rojo que crece hacia afuera
    const [sunX, sunY] = toMap(0, 0);
    const edge = game.world.mapRadius * scale;
    const rim = ctx.createRadialGradient(sunX, sunY, edge * 0.86, sunX, sunY, edge * 1.08);
    rim.addColorStop(0, 'rgba(255, 60, 70, 0)');
    rim.addColorStop(1, 'rgba(255, 60, 70, 0.22)');
    ctx.fillStyle = rim;
    ctx.fillRect(0, 0, size, size);

    area(0, 0, QFWorld.SAFE_RADIUS * 1.15, '0, 255, 150', 0.75);
    game.threatAreas.forEach(({ planet, radius, hostile }) => {
      if (hostile) area(planet.center.x, planet.center.z, radius, '255, 70, 70', 0.6);
      else area(planet.center.x, planet.center.z, radius * 0.7, '80, 200, 255', 0.45);
    });
    game.zones.forEach((zone) => area(zone.x, zone.z, zone.radius * 1.4, '255, 170, 60', 0.9));

    const labels = [];
    planets.forEach((planet) => {
      const { center, body, config } = planet;
      if (expanded && body) {
        ctx.lineWidth = 1;
        ctx.strokeStyle = 'rgba(150, 170, 200, 0.18)';
        circle(0, 0, body.config.distance * scale);
        ctx.stroke();
      }
      const radius = Math.max(3.5, config.radius * scale * (expanded ? 1 : 0.4));
      ctx.fillStyle = cssColor(config.color);
      circle(center.x, center.z, radius);
      ctx.fill();
      if (expanded && body) {
        const [x, y] = toMap(center.x, center.z);
        const free = conquered.includes(body.config.name);
        ctx.fillStyle = free ? '#7dffc0' : '#ffffff';
        ctx.font = '600 12px system-ui, sans-serif';
        ctx.textAlign = 'center';
        const label = `${free ? '✓ ' : ''}${body.config.name} · ${body.level}`;
        // Arriba del planeta, o abajo si pisaría otro nombre
        const half = ctx.measureText(label).width / 2 + 3;
        const labelX = Math.max(half, Math.min(size - half, x));
        const overlaps = (labelY) =>
          labels.some((other) => Math.abs(other.y - labelY) < 13 && Math.abs(other.x - labelX) < other.half + half);
        const labelY = overlaps(y - radius - 5) ? y + radius + 14 : y - radius - 5;
        labels.push({ x: labelX, y: labelY, half });
        ctx.fillText(label, labelX, labelY);
      }
    });

    // Estación: rombo
    const [stationX, stationY] = toMap(game.station.center.x, game.station.center.z);
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.moveTo(stationX, stationY - 5);
    ctx.lineTo(stationX + 5, stationY);
    ctx.lineTo(stationX, stationY + 5);
    ctx.lineTo(stationX - 5, stationY);
    ctx.fill();
    if (expanded) {
      ctx.font = '600 12px system-ui, sans-serif';
      ctx.textAlign = 'left';
      ctx.fillText('Estación', stationX + 9, stationY - 4);
    }

    enemies.forEach((enemy) => {
      if (enemy.health <= 0) return;
      const { x, z } = enemy.mesh.position;
      ctx.fillStyle = enemy.data.boss ? '#ff4fe0' : enemy.attacking ? '#ff5a68' : '#ffae5c';
      circle(x, z, enemy.data.boss ? 4.5 : expanded ? 1.2 : 2);
      ctx.fill();
    });

    ctx.lineWidth = 1;
    otherPlayers.forEach((player) => {
      ctx.fillStyle = `hsl(${hashStringToHue(player.id) * 360}, 70%, 60%)`;
      ctx.strokeStyle = '#ffffff';
      circle(player.position.x, player.position.z, 3);
      ctx.fill();
      ctx.stroke();
    });

    const [playerX, playerY] = toMap(playerPos.x, playerPos.z);
    if (this.waypoint) {
      ctx.fillStyle = '#ffd35c';
      ctx.strokeStyle = '#ffffff';
      circle(this.waypoint.x, this.waypoint.z, 3);
      ctx.fill();
      ctx.stroke();
      const dx = this.waypoint.x - playerPos.x;
      const dz = this.waypoint.z - playerPos.z;
      if (!expanded && Math.hypot(dx, dz) * scale > size * 0.45) {
        // Flecha en el borde, apuntando al destino
        const angle = Math.atan2(dx, dz);
        const x = playerX + Math.sin(angle) * size * 0.43;
        const y = playerY + Math.cos(angle) * size * 0.43;
        ctx.fillStyle = '#ffd35c';
        ctx.beginPath();
        ctx.moveTo(x, y);
        ctx.lineTo(x - 9 * Math.sin(angle + 0.5), y - 9 * Math.cos(angle + 0.5));
        ctx.lineTo(x - 9 * Math.sin(angle - 0.5), y - 9 * Math.cos(angle - 0.5));
        ctx.fill();
      }
    }

    // La nave: triángulo que apunta hacia donde mira
    const tip = (turn, length) => [
      playerX + Math.sin(playerAngle + turn) * length,
      playerY + Math.cos(playerAngle + turn) * length
    ];
    ctx.fillStyle = '#5ff2ff';
    ctx.beginPath();
    ctx.moveTo(...tip(0, 7));
    ctx.lineTo(...tip(2.5, 6));
    ctx.lineTo(...tip(-2.5, 6));
    ctx.fill();
  }
  clearWaypoint() {
    this.waypoint = null;
  }

  getView(playerPos) {
    if (this.expanded) {
      const size = this.expandedSize;
      return { size, scale: (size * 0.47) / game.world.mapRadius, x: 0, z: 0 };
    }
    return { size: 150, scale: 0.42, x: playerPos.x, z: playerPos.z };
  }
}
class AudioManager {
  constructor() {
    this.initialized = false;
    this.audioContext = null;
    this.audioBuffer = null;
    this.masterGain = null;
    this.lastDamageTime = 0;
    // Sprite definitions (start time in seconds, duration in seconds)
    this.spriteMap = {
      blaster: [0, 0.132],
      enemyShot: [0.392, 0.628],
      scatter: [0.63, 1.372],
      shotgun: [0.242, 0.553],
      laser: [4.252, 4.425],
      explosion: [1.996, 2.527],
      damage: [3.092, 3.542],
      collision: [6.144, 6.53],
      enemyHit: [2.538, 3.034],
      weaponSwitch: [5.278, 5.573],
      powerUp: [5.278, 5.573],
      mine: [5.278, 5.573],
      landing: [5.607, 7.007],
      takeoff: [7.112, 8.414]
    };

    // Sound management
    this.activeSounds = new Map();
    this.maxConcurrentSounds = {
      blaster: 3,
      enemyShot: 4,
      explosion: 2,
      collision: 1
    };

    // Timing constraints
    this.lastCollisionTime = 0;
    this.lastBlasterTime = 0;
    this.lastEnemyShotTime = 0;

    // Laser state
    this.laserActive = false;
    this.laserSource = null;
    this.laserGain = null;

    // Volume settings
    this.masterVolume = 0.7;
    this.sfxVolume = 0.7;

    this.setup();
  }

  async setup() {
    try {
      // Initialize Web Audio Context
      this.audioContext = new (window.AudioContext || window.webkitAudioContext)();

      // Create master gain node
      this.masterGain = this.audioContext.createGain();
      this.masterGain.gain.value = this.masterVolume;
      this.masterGain.connect(this.audioContext.destination);

      // Load audio file
      await this.loadAudioFile('sfx-sprite.mp3');
    } catch (error) {
      console.warn('Audio setup failed:', error);
    }
  }

  async loadAudioFile(url) {
    try {
      const response = await fetch(url);
      const arrayBuffer = await response.arrayBuffer();
      this.audioBuffer = await this.audioContext.decodeAudioData(arrayBuffer);
    } catch (error) {
      console.warn('Failed to load audio file:', error);
      throw error;
    }
  }

  async start() {
    if (!this.initialized) {
      try {
        // Resume context if suspended (required for mobile)
        if (this.audioContext.state === 'suspended') {
          await this.audioContext.resume();
        }
        this.initialized = true;
      } catch (error) {
        console.warn('Audio start failed:', error);
      }
    }
  }

  createSpatialAudioSource(spriteName, sourcePos = null, listenerPos = null, baseVolume = 1.0) {
    if (!this.audioBuffer || !this.initialized) return null;

    const sprite = this.spriteMap[spriteName];
    if (!sprite) {
      console.warn(`Sprite '${spriteName}' not found`);
      return null;
    }

    // Create audio nodes
    const source = this.audioContext.createBufferSource();
    const gainNode = this.audioContext.createGain();
    const pannerNode = this.audioContext.createPanner();

    // Configure source
    source.buffer = this.audioBuffer;

    // Configure panner for 3D spatial audio
    pannerNode.panningModel = 'HRTF';
    pannerNode.distanceModel = 'inverse';
    pannerNode.refDistance = 10;
    pannerNode.maxDistance = 200;
    pannerNode.rolloffFactor = 2;
    pannerNode.coneInnerAngle = 360;
    pannerNode.coneOuterAngle = 0;
    pannerNode.coneOuterGain = 0;

    // Calculate spatial positioning and volume
    let finalVolume = baseVolume * this.sfxVolume;

    if (sourcePos && listenerPos) {
      // Set 3D position
      pannerNode.positionX.value = sourcePos.x;
      pannerNode.positionY.value = sourcePos.y;
      pannerNode.positionZ.value = sourcePos.z;

      // Calculate distance-based volume
      const distance = sourcePos.distanceTo(listenerPos);
      const maxDistance = 100;
      if (distance >= maxDistance) {
        finalVolume = 0;
      } else {
        const spatialVolume = Math.max(0, 1 - distance / maxDistance);
        finalVolume *= spatialVolume;
      }

      // Set listener position (assuming listener is always at origin in local space)
      if (this.audioContext.listener.positionX) {
        this.audioContext.listener.positionX.value = listenerPos.x;
        this.audioContext.listener.positionY.value = listenerPos.y;
        this.audioContext.listener.positionZ.value = listenerPos.z;
      } else {
        // Fallback for older browsers
        this.audioContext.listener.setPosition(listenerPos.x, listenerPos.y, listenerPos.z);
      }
    }

    // Set volume
    gainNode.gain.value = finalVolume;

    // Connect nodes
    if (sourcePos && listenerPos) {
      source.connect(pannerNode);
      pannerNode.connect(gainNode);
    } else {
      source.connect(gainNode);
    }
    gainNode.connect(this.masterGain);

    return { source, gainNode, pannerNode };
  }

  playSprite(spriteName, sourcePos = null, listenerPos = null, baseVolume = 1.0, loop = false) {
    if (!this.initialized || !this.audioBuffer) return null;

    const sprite = this.spriteMap[spriteName];
    if (!sprite) return null;

    // Check concurrent sound limits
    if (!this.canPlaySound(spriteName)) return null;

    const audioNodes = this.createSpatialAudioSource(spriteName, sourcePos, listenerPos, baseVolume);
    if (!audioNodes) return null;

    const { source, gainNode } = audioNodes;
    const [startTime, endTime] = sprite;
    const duration = endTime - startTime;

    // Configure playback
    source.loop = loop;
    if (loop) {
      source.loopStart = startTime;
      source.loopEnd = startTime + duration;
    }

    // Start playback
    source.start(0, startTime, loop ? undefined : duration);

    // Track the sound
    const soundId = this.generateSoundId();
    this.trackSound(spriteName, soundId);

    // También en los sonidos en bucle: onended se dispara al llamar a stop()
    source.onended = () => {
      this.removeSoundFromTracking(spriteName, soundId);
    };

    return { source, gainNode, soundId };
  }

  generateSoundId() {
    return Date.now() + Math.random();
  }

  canPlaySound(soundType) {
    const maxConcurrent = this.maxConcurrentSounds[soundType] || 1;
    const activeSoundsOfType = this.activeSounds.get(soundType) || [];
    return activeSoundsOfType.length < maxConcurrent;
  }

  trackSound(soundType, soundId) {
    if (!this.activeSounds.has(soundType)) {
      this.activeSounds.set(soundType, []);
    }
    this.activeSounds.get(soundType).push(soundId);
  }

  removeSoundFromTracking(soundType, soundId) {
    const sounds = this.activeSounds.get(soundType);
    if (sounds) {
      const index = sounds.indexOf(soundId);
      if (index > -1) {
        sounds.splice(index, 1);
      }
    }
  }

  // Public API methods (maintaining compatibility with existing code)
  playBlaster(sourcePos = null, listenerPos = null) {
    if (!this.initialized) return;

    const currentTime = Date.now();
    if (currentTime - this.lastBlasterTime < 50) return;
    this.lastBlasterTime = currentTime;

    this.playSprite('blaster', sourcePos, listenerPos, 0.7);
  }

  playEnemyShot(sourcePos = null, listenerPos = null) {
    if (!this.initialized) return;

    const currentTime = Date.now();
    if (currentTime - this.lastEnemyShotTime < 30) return;
    this.lastEnemyShotTime = currentTime;

    this.playSprite('enemyShot', sourcePos, listenerPos, 0.6);
  }

  playExplosion(size = 1, sourcePos = null, listenerPos = null) {
    if (!this.initialized) return;

    const volume = Math.min(size * 0.7, 1.0);
    this.playSprite('explosion', sourcePos, listenerPos, volume);
  }

  playCollision(sourcePos = null, listenerPos = null) {
    if (!this.initialized) return;
    const currentTime = Date.now();
    if (currentTime - this.lastCollisionTime < 300) return;
    this.lastCollisionTime = currentTime;
    this.playSprite('collision', sourcePos, listenerPos, 0.8);
  }
  playDamage(sourcePos = null, listenerPos = null) {
    if (!this.initialized) return;
    const currentTime = Date.now();
    if (currentTime - this.lastDamageTime < 200) return; // Changed from lastCollisionTime
    this.lastDamageTime = currentTime; // Changed from lastCollisionTime
    this.playSprite('damage', sourcePos, listenerPos, 0.7);
  }

  playLaser() {
    if (!this.initialized || this.laserActive) return;

    try {
      const audioNodes = this.playSprite('laser', null, null, 0.5, true);
      if (audioNodes) {
        this.laserActive = true;
        this.laserSource = audioNodes.source;
        this.laserGain = audioNodes.gainNode;
      }
    } catch (e) {
      this.laserActive = false;
    }
  }

  stopLaser() {
    if (!this.initialized || !this.laserActive || !this.laserSource) return;

    try {
      this.laserSource.stop();
      this.laserActive = false;
      this.laserSource = null;
      this.laserGain = null;
    } catch (e) {
      this.laserActive = false;
    }
  }

  playScatter() {
    if (this.initialized) {
      this.playSprite('scatter', null, null, 0.6);
    }
  }

  playShotgun() {
    if (this.initialized) {
      this.playSprite('shotgun', null, null, 0.7);
    }
  }

  playEnemyHit() {
    if (this.initialized) {
      this.playSprite('enemyHit', null, null, 0.5);
    }
  }

  playWeaponSwitch() {
    if (this.initialized) {
      this.playSprite('weaponSwitch', null, null, 0.6);
    }
  }

  playPowerUp() {
    if (this.initialized) {
      this.playSprite('powerUp', null, null, 0.6);
    }
  }

  playMine() {
    if (this.initialized) {
      this.playSprite('mine', null, null, 0.5);
    }
  }

  playLanding() {
    if (this.initialized) {
      this.playSprite('landing', null, null, 0.7);
    }
  }

  playTakeoff() {
    if (this.initialized) {
      this.playSprite('takeoff', null, null, 0.7);
    }
  }

  // Volume controls
  setMasterVolume(volume) {
    this.masterVolume = Math.max(0, Math.min(1, volume));
    if (this.masterGain) {
      this.masterGain.gain.value = this.masterVolume;
    }
  }

  setSFXVolume(volume) {
    this.sfxVolume = Math.max(0, Math.min(1, volume));
  }

  mute() {
    if (this.masterGain) {
      this.masterGain.gain.value = 0;
    }
  }

  unmute() {
    if (this.masterGain) {
      this.masterGain.gain.value = this.masterVolume;
    }
  }

  // Legacy compatibility methods (empty implementations to maintain interface)

  dispose() {
    try {
      this.stopLaser();

      // Stop all active sounds
      this.activeSounds.clear();

      if (this.audioContext && this.audioContext.state !== 'closed') {
        this.audioContext.close();
      }

      this.audioContext = null;
      this.audioBuffer = null;
      this.masterGain = null;
      this.initialized = false;
    } catch (error) {
      console.warn('Audio disposal error:', error);
    }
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
    openBtn.className = 'panel';
    openBtn.textContent = 'Eventos';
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
// Mejoras del taller: cada nivel suma step a la base
const UPGRADES = {
  damage: { name: 'Daño', step: 0.15, detail: '+15% de daño' },
  rate: { name: 'Cadencia', step: 0.1, detail: '+10% de cadencia' },
  shield: { name: 'Escudo', step: 0.2, detail: '+20% de escudo' },
  engine: { name: 'Motor', step: 0.06, detail: '+6% de velocidad' }
};
const UPGRADE_COSTS = [40, 80, 150, 260, 420, 700, 1100, 1700];
const WEAPON_PRICE = 350;

// Qué ofrece cada planeta al aterrizar. Misiones: kill (derribar), visit (aterrizar en), boss (vencer al jefe de)
const PLANET_SERVICES = {
  'Asteria Prime': {
    workshop: true,
    missions: [
      { id: 'asteria-1', text: 'Derriba 8 naves enemigas.', type: 'kill', count: 8, reward: 80 },
      {
        id: 'asteria-2',
        text: 'Sigue el rastro del contrabando: aterriza en Helion IV.',
        type: 'visit',
        target: 'Helion IV',
        reward: 120
      }
    ]
  },
  'Helion IV': {
    shop: true,
    missions: [
      { id: 'helion-1', text: 'Derriba 12 naves enemigas.', type: 'kill', count: 12, reward: 150 },
      {
        id: 'helion-2',
        text: 'Vence al Centinela de Hielo, en Glacialis.',
        type: 'boss',
        target: 'Glacialis',
        reward: 260
      }
    ]
  },
  Glacialis: {
    workshop: true,
    missions: [
      {
        id: 'glacialis-1',
        text: 'Lleva las muestras criogénicas a Pyrrhos.',
        type: 'visit',
        target: 'Pyrrhos',
        reward: 240
      },
      { id: 'glacialis-2', text: 'Derriba 15 naves enemigas.', type: 'kill', count: 15, reward: 240 }
    ]
  },
  Pyrrhos: {
    workshop: true,
    missions: [
      {
        id: 'pyrrhos-1',
        text: 'Vence al Cazador de las Dunas, en Aridus.',
        type: 'boss',
        target: 'Aridus',
        reward: 480
      },
      { id: 'pyrrhos-2', text: 'Derriba 18 naves enemigas.', type: 'kill', count: 18, reward: 340 }
    ]
  },
  Aridus: {
    shop: true,
    missions: [
      {
        id: 'aridus-1',
        text: 'Explora la tormenta: aterriza en Tempest Major.',
        type: 'visit',
        target: 'Tempest Major',
        reward: 420
      },
      { id: 'aridus-2', text: 'Derriba 20 naves enemigas.', type: 'kill', count: 20, reward: 450 }
    ]
  },
  'Tempest Major': {
    workshop: true,
    shop: true,
    missions: [
      { id: 'tempest-1', text: 'Derriba 25 naves enemigas.', type: 'kill', count: 25, reward: 650 },
      {
        id: 'tempest-2',
        text: 'Lleva los registros de gas a Asteria Prime.',
        type: 'visit',
        target: 'Asteria Prime',
        reward: 400
      }
    ]
  },
  Micelia: {
    shop: true,
    missions: [
      { id: 'micelia-1', text: 'Derriba 20 naves enemigas.', type: 'kill', count: 20, reward: 500 },
      {
        id: 'micelia-2',
        text: 'Busca al piloto perdido: aterriza en Fungaria.',
        type: 'visit',
        target: 'Fungaria',
        reward: 550
      }
    ]
  },
  Fungaria: {
    workshop: true,
    missions: [
      {
        id: 'fungaria-1',
        text: 'Vence a la Madre del Nido, en Nidaria.',
        type: 'boss',
        target: 'Nidaria',
        reward: 800
      },
      { id: 'fungaria-2', text: 'Derriba 22 naves enemigas.', type: 'kill', count: 22, reward: 600 }
    ]
  },
  Nidaria: {
    workshop: true,
    missions: [
      { id: 'nidaria-1', text: 'Sigue la carga: aterriza en Abisal.', type: 'visit', target: 'Abisal', reward: 700 },
      { id: 'nidaria-2', text: 'Derriba 25 naves enemigas.', type: 'kill', count: 25, reward: 750 }
    ]
  },
  Abisal: {
    workshop: true,
    shop: true,
    missions: [
      {
        id: 'abisal-1',
        text: 'Sigue la pista hasta Keth: aterriza en Keth Menor.',
        type: 'visit',
        target: 'Keth Menor',
        reward: 900
      },
      { id: 'abisal-2', text: 'Derriba 28 naves enemigas.', type: 'kill', count: 28, reward: 900 }
    ]
  },
  'Keth Menor': {
    shop: true,
    missions: [
      { id: 'keth-1', text: 'Derriba 25 naves enemigas.', type: 'kill', count: 25, reward: 1000 },
      {
        id: 'keth-2',
        text: 'Encuentra el diseño original: aterriza en Obelia.',
        type: 'visit',
        target: 'Obelia',
        reward: 1000
      }
    ]
  },
  Obelia: {
    workshop: true,
    missions: [
      { id: 'obelia-1', text: 'Vence al Arquitecto, en Ankhara.', type: 'boss', target: 'Ankhara', reward: 1400 },
      { id: 'obelia-2', text: 'Derriba 28 naves enemigas.', type: 'kill', count: 28, reward: 1200 }
    ]
  },
  Ankhara: {
    workshop: true,
    missions: [
      { id: 'ankhara-1', text: 'Vence al almirante, en Draxis.', type: 'boss', target: 'Draxis', reward: 2000 },
      { id: 'ankhara-2', text: 'Derriba 30 naves enemigas.', type: 'kill', count: 30, reward: 1400 }
    ]
  },
  Draxis: {
    workshop: true,
    shop: true,
    missions: [
      { id: 'draxis-1', text: 'Derriba 40 naves enemigas.', type: 'kill', count: 40, reward: 2200 },
      { id: 'draxis-2', text: 'Lleva la noticia a Micelia, en Nyx.', type: 'visit', target: 'Micelia', reward: 1800 }
    ]
  }
};

// Progreso del jugador, guardado en este navegador
class Progress {
  static KEY = 'quantumfrontier-v1';
  constructor(ship = 'player') {
    this.ship = ship;
    this.system = 'helios';
    this.score = 0;
    this.scrap = 0;
    this.weapons = [1, SHIPS[ship].weapon].sort((a, b) => a - b);
    this.loadout = [...this.weapons]; // armas equipadas, en el orden de las teclas 1 a 5
    this.upgrades = { damage: 0, rate: 0, shield: 0, engine: 0 };
    this.visited = []; // planetas visitados, para los textos de la historia
    this.conquered = []; // planetas con el jefe vencido: se puede aterrizar aunque vuelva la guardia
    this.mission = null; // { id, planet, done }
  }
  static load() {
    let data;
    try {
      data = JSON.parse(localStorage.getItem(this.KEY));
    } catch {
      return null;
    }
    if (!data || !Object.hasOwn(SHIPS, data.ship)) return null;
    const progress = new Progress(data.ship);
    const number = (value, max) => (Number.isFinite(value) ? Math.max(0, Math.min(max, Math.floor(value))) : 0);
    const list = (value) => (Array.isArray(value) ? value : []);
    const names = (value) => list(value).filter((name) => typeof name === 'string');
    if (Object.hasOwn(QFWorld.SYSTEMS, data.system)) progress.system = data.system;
    progress.score = number(data.score, 1e9);
    progress.scrap = number(data.scrap, 1e9);
    const owned = new Set([...progress.weapons, ...list(data.weapons).filter((id) => Object.hasOwn(WEAPONS, id))]);
    progress.weapons = [...owned].map(Number).sort((a, b) => a - b);
    // Las partidas anteriores no tenían equipo: se arma con las primeras armas
    const equipped = [...new Set(list(data.loadout))].filter((id) => progress.weapons.includes(id));
    progress.loadout = (equipped.length ? equipped : progress.weapons).slice(0, LOADOUT_SIZE);
    Object.keys(UPGRADES).forEach((key) => {
      progress.upgrades[key] = number(data.upgrades?.[key], UPGRADE_COSTS.length);
    });
    progress.visited = names(data.visited);
    progress.conquered = names(data.conquered);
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
  // Valores finales de la nave con sus mejoras
  getStats() {
    const ship = SHIPS[this.ship];
    const { damage, rate, shield, engine } = this.upgrades;
    return {
      health: ship.health,
      shield: Math.round(ship.shield * (1 + shield * UPGRADES.shield.step)),
      energy: ship.energy,
      speed: ship.speed * (1 + engine * UPGRADES.engine.step),
      damage: 1 + damage * UPGRADES.damage.step,
      cooldown: 1 / (1 + rate * UPGRADES.rate.step)
    };
  }
}

// Pestañas que aparecen al aterrizar: Historia, Taller, Tienda y Misiones
class PlanetMenu {
  constructor(game) {
    this.game = game;
    this.tabs = document.getElementById('planetTabs');
    this.story = document.getElementById('dialogueText');
    this.panel = document.getElementById('planetPanel');
    this.scrap = document.getElementById('planetScrap');
  }
  open(planetName) {
    this.planetName = planetName;
    this.services = PLANET_SERVICES[planetName];
    const tabs = [['story', 'Historia']];
    if (this.services.workshop) tabs.push(['workshop', 'Taller']);
    if (this.services.shop) tabs.push(['shop', 'Tienda']);
    tabs.push(['missions', 'Misiones'], ['loadout', 'Equipo']);
    this.setTabs(tabs);
  }
  show(tab) {
    this.tab = tab;
    [...this.tabs.children].forEach((button) => button.classList.toggle('active', button.dataset.tab === tab));
    this.story.hidden = tab !== 'story';
    this.panel.hidden = tab === 'story';
    this.render();
  }
  render() {
    const { progress } = this.game;
    this.scrap.textContent = `◆ ${progress.scrap} de chatarra`;
    const rows = {
      workshop: () => this.workshopRows(),
      shop: () => [this.repairRow(), ...this.weaponRows(SHOP_WEAPONS)],
      armory: () => [this.repairRow(), ...this.weaponRows(STATION_WEAPONS[progress.system])],
      missions: () => this.missionRows(),
      loadout: () => this.loadoutRows(),
      travel: () => this.travelRows()
    }[this.tab];
    if (rows) this.panel.replaceChildren(...rows());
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
      rows.push(this.row('Misión en curso', active.text + count, 'Dejar', () => game.dropMission()));
    }
    this.services.missions.forEach((item) => {
      if (mission?.id === item.id) return;
      const accept = () => game.acceptMission(item.id, this.planetName);
      rows.push(this.row(`Paga ${item.reward} de chatarra`, item.text, 'Aceptar', accept, !mission));
    });
    return rows;
  }

  openStation() {
    this.setTabs([
      ['travel', 'Viajar'],
      ['armory', 'Armería'],
      ['workshop', 'Taller'],
      ['loadout', 'Equipo']
    ]);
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
    return row;
  }

  repairRow() {
    const { game } = this;
    const missing = game.stats.health - game.player.health;
    if (missing <= 0) return this.row('Reparar casco', 'El casco está intacto');
    const cost = Math.ceil(missing / 20);
    const enabled = game.progress.scrap >= cost;
    return this.row('Reparar casco', `Recupera ${missing} de vida`, `◆ ${cost}`, () => game.buyRepair(cost), enabled);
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

  loadoutRows() {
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
      const enabled = equipped ? loadout.length > 1 : loadout.length < LOADOUT_SIZE;
      const row = this.weaponRow(id, equipped ? 'Quitar' : 'Equipar', () => game.toggleWeapon(id), enabled);
      if (equipped) row.querySelector('strong').textContent = `${slot + 1}. ${WEAPONS[id].name}`;
      rows.push(row);
    });
    return rows;
  }

  travelRows() {
    const { game } = this;
    const { system, conquered } = game.progress;
    return Object.entries(QFWorld.SYSTEMS).map(([id, { name, detail, level, planets }]) => {
      const free = planets.filter((planet) => conquered.includes(planet.name)).length;
      const info = `${detail}. Peligro ${level} a ${level + planets.length - 1}. Planetas liberados: ${free} de ${planets.length}`;
      return this.row(name, info, id === system ? 'Estás aquí' : 'Viajar', () => game.travel(id), id !== system);
    });
  }
}

// Lo que se ve de un enemigo. La vida, la posición y la conducta están en world.js (data)
class Enemy {
  constructor(data, tint) {
    this.data = data;
    this.id = data.id;
    this.name = data.name;
    this.hitRadius = data.boss ? 8 : 3;
    this.glow = null;
    this.windup = 0; // pasos que faltan para que el jefe embista
    this.dash = 0; // pasos que le quedan de embestida
    this.numbers = null; // daño acumulado que todavía no se mostró
    this.mesh = ShipFactory.create(data.ship);
    this.mesh.position.set(data.x, 5, data.z);
    if (data.boss) this.mesh.scale.setScalar(2.8);
    if (tint) this.mesh.traverse((child) => child.material?.color.lerp(new THREE.Color(tint), 0.45));
  }
  get health() {
    return this.data.hp;
  }
  get attacking() {
    return this.data.state === 1;
  }
  // smooth: en cooperativo las posiciones llegan 10 veces por segundo y hay que suavizarlas
  update(smooth) {
    const { data, mesh } = this;
    const appeared = !mesh.visible && data.hp > 0;
    mesh.visible = data.hp > 0;
    if (!mesh.visible) {
      this.windup = this.dash = 0;
      return;
    }
    const distance = Math.hypot(data.x - mesh.position.x, data.z - mesh.position.z);
    const factor = smooth && !appeared && distance < 30 ? 0.2 : 1;
    mesh.position.x += (data.x - mesh.position.x) * factor;
    mesh.position.z += (data.z - mesh.position.z) * factor;
    const turn = data.r - mesh.rotation.y;
    mesh.rotation.y += Math.atan2(Math.sin(turn), Math.cos(turn)) * 0.25;
    if (this.windup > 0 && --this.windup === 0) this.dash = 35;
    else if (this.dash > 0) this.dash--;
    // Color según el estado: paralizado, por embestir, con ácido, quemado
    let glow = data.boss ? 0x330808 : 0;
    if (data.fx & 2) glow = 0x7a2a00;
    if (data.fx & 4) glow = 0x1f5a08;
    if (this.windup || this.dash) glow = 0xaa3300;
    if (data.fx & 1) glow = 0x142257;
    if (glow === this.glow) return;
    this.glow = glow;
    mesh.traverse((child) => child.material?.emissive?.setHex(glow));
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

  updatePlanets() {
    this.planets.forEach((planet) => {
      planet.mesh.rotation.y += 0.004;
      if (!planet.body) return;
      planet.center.set(planet.body.x, 0, planet.body.z);
      planet.mesh.position.copy(planet.center);
    });
    this.station.mesh.rotation.y += 0.004;
    this.threatAreas.forEach((area) => {
      const { planet, mesh, radius } = area;
      area.hostile = this.enemies.some((enemy) => enemy.data.planet === planet.body && enemy.health > 0);
      mesh.position.set(planet.center.x, -1, planet.center.z);
      mesh.material.color.setHex(area.hostile ? 0xff4646 : 0x50c8ff);
      mesh.material.opacity = area.hostile ? 0.38 : 0.25;
      mesh.scale.setScalar(area.hostile ? radius : radius * 0.7);
    });
  }
  initializeRenderer() {
    this.scene = new THREE.Scene();
    this.camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0.1, 2000);
    this.renderer = new THREE.WebGLRenderer({ antialias: true });
    this.renderer.setClearColor(0x000011);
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
      health: 100,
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

    // Create a bigger arrow indicator
    const arrowGeometry = new THREE.ConeGeometry(1.2, 4, 8); // CHANGED: bigger size (was 0.5, 2)
    const arrowMaterial = new THREE.MeshBasicMaterial({
      color: 0x6effee,
      transparent: true,
      opacity: 0.8
    });
    this.waypointIndicator = new THREE.Mesh(arrowGeometry, arrowMaterial);
    // REMOVED: this.waypointIndicator.rotation.x = -Math.PI / 2; // Let lookAt handle direction
    this.scene.add(this.waypointIndicator);
  }

  removeWaypointIndicator() {
    if (this.waypointIndicator) {
      this.removeMesh(this.waypointIndicator);
      this.waypointIndicator = null;
    }
  }

  updateWaypointIndicator() {
    const waypoint = this.minimapManager.waypoint;

    if (!waypoint) {
      this.removeWaypointIndicator();
      return;
    }

    // Check if we've reached the waypoint
    const distance = Math.sqrt(
      Math.pow(this.playerShip.position.x - waypoint.x, 2) + Math.pow(this.playerShip.position.z - waypoint.z, 2)
    );

    const reachDistance = waypoint.type === 'planet' ? (waypoint.planet ? waypoint.planet.config.radius + 25 : 20) : 20;

    if (distance < reachDistance) {
      if (this.waypointReachedCooldown <= 0) {
        this.showWaypointReachedNotification(waypoint);
        this.minimapManager.waypoint = null; // Clear waypoint
        this.removeWaypointIndicator();
        this.waypointReachedCooldown = 180; // 3 second cooldown
      }
      return;
    }

    // Create indicator if it doesn't exist
    if (!this.waypointIndicator) {
      this.createWaypointIndicator();
    }

    // Position the indicator
    const direction = new THREE.Vector3(
      waypoint.x - this.playerShip.position.x,
      0,
      waypoint.z - this.playerShip.position.z
    ).normalize();

    // Place indicator in front of player
    const indicatorDistance = 8;
    this.waypointIndicator.position.copy(this.playerShip.position);
    this.waypointIndicator.position.add(direction.multiplyScalar(indicatorDistance));
    this.waypointIndicator.position.y = 6;

    // Point toward waypoint
    // Point toward waypoint - UPDATED FOR PROPER DIRECTION
    const waypointTarget = new THREE.Vector3(waypoint.x, this.waypointIndicator.position.y, waypoint.z);
    this.waypointIndicator.lookAt(waypointTarget);
    this.waypointIndicator.rotateX(Math.PI / 2); // ADDED: Adjust for cone orientation

    // Add subtle pulsing animation
    const pulse = 0.8 + 0.2 * Math.sin(Date.now() * 0.005);
    this.waypointIndicator.scale.setScalar(pulse);
  }

  showWaypointReachedNotification(waypoint) {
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
    this.stats = this.progress.getStats();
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
    this.touchControls = { moveX: 0, moveY: 0, firing: false };
    this.fireQueued = false;
    this.nextShot = {};
    this.collisionCooldown = 0;
    this.planetHitCooldown = 0;
    this.limitCooldown = 0;
    this.shieldDelay = 0;
    this.cloakTicks = 0;
    this.repairTicks = 0;
    this.lastHit = null; // { source, amount, tick }

    this.planets = [];
    this.station = null;
    this.threatAreas = []; // área de cada planeta en el piso y en el mapa
    this.scenery = []; // todo lo que se cambia al viajar a otro sistema
    this.enemies = [];
    this.allies = [];
    this.bullets = [];
    this.enemyBullets = [];
    this.zones = [];
    this.lanes = [];
    this.artifacts = [];
    this.mines = [];
    this.charges = [];
    this.clouds = [];
    this.empBursts = [];
    this.explosions = [];
    this.flashes = [];
    this.trails = [];
    this.laserBeam = null;
    this.tractorBeam = null;

    this.landingState = 'none'; // none, landing, landed, taking_off
    this.landingTarget = null;
    this.landingStartPos = null;
    this.landingStartTime = 0;
    this.landingProgress = 0;
    this.landingDuration = 5000;
    this.takeoffDirection = null;
    this.landingGlow = null;
    this.originalPlayerMaterials = null;
    this.landingPrompts = new Map();
    this.typewriterSpeed = 7;
    this.typewriterTimer = null;
    this.isTravelling = false;

    this.waypointIndicator = null;
    this.waypointReachedCooldown = 0;
    this.previewRenderer = null;

    this.audioManager = new AudioManager();
    this.minimapManager = new MinimapManager();
    this.eventLogger = new EventLogger();
    this.planetMenu = new PlanetMenu(this);
    this.net = new NetClient(this);
  }
  initializeScene() {
    this.camera.position.set(0, 60, 60);
    this.camera.lookAt(0, 0, 0);
    this.scene.add(new THREE.AmbientLight(0x404040, 0.3));
    const directionalLight = new THREE.DirectionalLight(0xffeedd, 0.8);
    directionalLight.position.set(1, 10, 5);
    this.scene.add(directionalLight);
    this.sunLight = new THREE.PointLight(0xffaa00, 1, 1400);
    this.scene.add(this.sunLight);
    this.backgroundManager = new BackgroundManager(this.scene);
    // Halo bajo la nave propia, para no confundirla con las enemigas
    this.playerHalo = createArea(6, 0x5ff2ff, 0.55);
    this.playerHalo.position.y = 4;
    this.playerHalo.renderOrder = 30;
    this.scene.add(this.playerHalo);
    this.loadSystem('helios');
  }
  createPlayer() {
    if (this.playerShip) this.removeMesh(this.playerShip);
    this.playerShip = ShipFactory.create(this.selectedShipType);
    this.playerShip.userData.shipType = this.selectedShipType;
    this.playerShip.position.copy(this.findSpawnPoint());
    this.scene.add(this.playerShip);
  }

  switchWeapon(id) {
    if (!this.progress.loadout.includes(id)) return;
    this.player.currentWeapon = id;
    const slot = this.progress.loadout.indexOf(id) + 1;
    document.getElementById('weaponBtn').innerHTML = `ARMA<br>${slot}`;
    this.stopBeams();
    this.audioManager.playWeaponSwitch();
    this.renderWeaponBar();
  }
  cycleWeapon() {
    const { loadout } = this.progress;
    this.switchWeapon(loadout[(loadout.indexOf(this.player.currentWeapon) + 1) % loadout.length]);
  }
  isPlanetLandable({ body, isStation }) {
    if (isStation) return true;
    if (!body) return false;
    if (this.progress.conquered.includes(body.config.name)) return true;
    return this.world.enemies.every((enemy) => enemy.planet !== body || enemy.hp <= 0);
  }
  renderLandingPrompts() {
    [...this.planets, this.station].forEach((planet) => {
      let prompt = this.landingPrompts.get(planet);
      const isVisible =
        this.landingState === 'none' &&
        planet.center.distanceTo(this.playerShip.position) <= this.landingRange(planet) &&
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
      const point = planet.center.clone().project(this.camera);
      prompt.style.display = '';
      prompt.style.left = `${(point.x * 0.5 + 0.5) * window.innerWidth}px`;
      prompt.style.top = `${(point.y * -0.5 + 0.5) * window.innerHeight - (planet.isStation ? 105 : 70)}px`;
    });
  }
  startLanding(planet = null) {
    if (!this.gameStarted || this.landingState !== 'none') return;
    if (!planet) {
      let nearestDistance = Infinity;
      [...this.planets, this.station].forEach((candidate) => {
        const distance = candidate.center.distanceTo(this.playerShip.position);
        if (distance > this.landingRange(candidate) || distance >= nearestDistance) return;
        if (!this.isPlanetLandable(candidate)) return;
        nearestDistance = distance;
        planet = candidate;
      });
    }
    if (!planet) return;
    this.stopBeams();
    this.endCloak();
    this.landingState = 'landing';
    this.landingTarget = planet;
    this.landingStartPos = this.playerShip.position.clone();
    this.landingStartTime = Date.now();
    this.playerVelocity.set(0, 0, 0);
    this.makePlayerAlwaysVisible();
    this.createLandingGlow();
    this.audioManager.playLanding();
  }
  updateLanding() {
    if (this.landingState === 'none') return;
    const { center, isStation, config } = this.landingTarget;
    const ship = this.playerShip;
    if (this.landingState === 'landed') {
      // La nave acompaña al planeta en su órbita mientras se lee el diálogo
      ship.position.copy(center);
      this.followPlayer();
      return;
    }
    const duration = isStation ? this.landingDuration * 0.3 : this.landingDuration;
    this.landingProgress = Math.min((Date.now() - this.landingStartTime) / duration, 1);
    const progress = this.easeInOutCubic(this.landingProgress);
    if (this.landingState === 'landing') {
      ship.position.lerpVectors(this.landingStartPos, center, progress);
      ship.scale.setScalar(Math.max(0.05, 1 - this.landingProgress * 0.95));
      if (isStation) this.followPlayer();
      else {
        const { radius } = config;
        const angle = this.landingProgress * 0.3;
        this.camera.position.set(
          center.x + Math.cos(angle) * radius * 2.2,
          center.y + radius * 1.2,
          center.z + Math.sin(angle) * radius * 2.2
        );
        this.camera.lookAt(ship.position);
      }
      if (this.landingProgress >= 1) {
        this.removeLandingGlow();
        this.restorePlayerDepth();
        this.landingState = 'landed';
        this.showDialogue();
      }
    } else {
      const end = center.clone().addScaledVector(this.takeoffDirection, config.radius + (isStation ? 8 : 20));
      end.y = 5;
      ship.position.lerpVectors(center, end, progress);
      ship.scale.setScalar(0.05 + this.landingProgress * 0.95);
      if (isStation) this.followPlayer();
      else {
        const cameraStart = new THREE.Vector3(center.x, center.y + 20, center.z + 30);
        this.camera.position.lerpVectors(cameraStart, new THREE.Vector3(end.x, 60, end.z + 60), progress);
        this.camera.lookAt(ship.position);
      }
      if (this.landingProgress >= 1) {
        this.landingState = 'none';
        this.landingTarget = null;
        this.removeLandingGlow();
        this.restorePlayerDepth();
        ship.rotation.y = Math.atan2(this.takeoffDirection.x, this.takeoffDirection.z);
        this.playerVelocity.copy(this.takeoffDirection).multiplyScalar(0.5);
        return;
      }
    }
    this.updateLandingGlowEffect();
  }
  findSafeTakeoffDirection(planetCenter) {
    // Hacia afuera del sol: los planetas no comparten órbita, así que ese lado está libre
    return planetCenter.clone().setY(0).normalize();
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
    if (isStation) this.planetMenu.openStation();
    else this.showPlanetStory(name);
    document.getElementById('dialogueSystem').classList.remove('hidden');
    this.progress.save();
  }
  typeWriter(text, elementId) {
    const element = document.getElementById(elementId);
    clearInterval(this.typewriterTimer);
    element.textContent = '';
    const start = Date.now();
    this.typewriterTimer = setInterval(() => {
      const index = Math.ceil((Date.now() - start) / this.typewriterSpeed);
      element.textContent = text.slice(0, index);
      element.scrollTop = element.scrollHeight;
      if (index >= text.length) clearInterval(this.typewriterTimer);
    }, this.typewriterSpeed);
  }
  closeDialogue() {
    if (this.landingState !== 'landed' || this.isTravelling) return;
    clearInterval(this.typewriterTimer);
    document.getElementById('dialogueSystem').classList.add('hidden');
    this.landingState = 'taking_off';
    this.landingStartTime = Date.now();
    this.takeoffDirection = this.findSafeTakeoffDirection(this.landingTarget.center);
    this.makePlayerAlwaysVisible();
    this.createLandingGlow();
    this.audioManager.playTakeoff();
    if (this.landingTarget.isStation) return;
    // La misión en curso tiene prioridad sobre el destino de la historia
    const { mission } = this.progress;
    const target = mission && Progress.findMission(mission).target;
    this.setStoryWaypoint(target || this.landingTarget.config.dialogue.setStoryWaypoint);
  }
  getPlanetName(planet) {
    return planet.isStation ? planet.name : planet.body.config.name;
  }
  fireWeapon(weapon) {
    const { position, rotation } = this.playerShip;
    const { audioManager } = this;
    if (weapon.kind === 'shots') {
      this.spawnShots(weapon, position, rotation.y);
      if (weapon.count === 5 && !weapon.homing) audioManager.playShotgun();
      else if (weapon.count) audioManager.playScatter();
      else audioManager.playBlaster(position, position);
      return true;
    }
    if (weapon.kind === 'beam') return this.fireLaser(weapon);
    if (weapon.kind === 'mine') return this.fireMine(weapon);
    if (weapon.kind === 'emp') return this.fireEMPBurst();
    if (weapon.kind === 'rail') return this.fireRail(weapon);
    if (weapon.kind === 'nova') {
      this.explodeAt(position, weapon.aoe, this.playerDamage(weapon.damage), weapon);
      audioManager.playExplosion(1, position, position);
      return true;
    }
    if (weapon.kind === 'chain') return this.fireChain(weapon);
    if (weapon.kind === 'cloud') {
      const direction = this.getPlayerDirection();
      this.createCloud(position.clone().addScaledVector(direction, 24), weapon);
      audioManager.playScatter();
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
      this.allies.forEach((ally) => (ally.health = 100));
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
    const mesh = new THREE.Mesh(
      sharedSphere(2, 16),
      new THREE.MeshBasicMaterial({ color: 0x4169e1, transparent: true, opacity: 0.6, wireframe: true })
    );
    mesh.position.copy(this.playerShip.position);
    mesh.renderOrder = 150;
    this.empBursts.push({ mesh, life: 40, maxLife: 40, expansion: 0.8, maxRadius: 25, reached: new Set() });
    this.scene.add(mesh);
    this.audioManager.playWeaponSwitch();
    return true;
  }

  activateTractorBeam() {
    this.tractorBeam = new THREE.Mesh(
      new THREE.CylinderGeometry(0.5, 2, 40, 12),
      new THREE.MeshBasicMaterial({ color: 0xff69b4, transparent: true, opacity: 0.4 })
    );
    this.scene.add(this.tractorBeam);
    this.audioManager.playLaser();
  }
  updateEMPBursts() {
    this.empBursts = this.empBursts.filter((emp) => {
      emp.life--;
      emp.expansion += 0.8;
      const radius = Math.min(emp.expansion, emp.maxRadius);
      emp.mesh.scale.setScalar(radius / 2);
      emp.mesh.material.opacity = (emp.life / emp.maxLife) * 0.6;
      emp.mesh.rotation.y += 0.1;
      emp.mesh.rotation.x += 0.05;
      this.enemies.forEach((enemy) => {
        if (enemy.health <= 0 || emp.reached.has(enemy.id)) return;
        if (enemy.mesh.position.distanceTo(emp.mesh.position) >= radius) return;
        emp.reached.add(enemy.id);
        if (this.net.connected) this.net.disabled.add(enemy.id);
        else this.world.disable(enemy.id, 300);
      });
      if (emp.life > 0) return true;
      this.removeMesh(emp.mesh);
      return false;
    });
  }

  updateTractorBeam() {
    if (!this.tractorBeam) return;
    const { position } = this.playerShip;
    const direction = this.getPlayerDirection();
    this.tractorBeam.position.copy(position).addScaledVector(direction, 20);
    this.tractorBeam.lookAt(position.clone().addScaledVector(direction, 60));
    this.tractorBeam.rotateX(Math.PI / 2);
    this.tractorBeam.material.opacity = 0.3 + 0.15 * Math.sin(Date.now() * 0.01);
    this.enemies.forEach((enemy) => {
      if (enemy.health <= 0) return;
      const toEnemy = new THREE.Vector3().subVectors(enemy.mesh.position, position);
      const distance = toEnemy.length();
      // Cono de 22,5 grados hacia adelante
      if (distance >= 40 || direction.angleTo(toEnemy) >= Math.PI / 8) return;
      const amount = Math.max(0.5, ((40 - distance) / 40) * 2);
      if (this.net.connected) this.net.pull(enemy.id, amount);
      else this.world.pull(enemy.id, position.x, position.z, amount);
      this.damageEnemy(enemy, this.playerDamage(WEAPONS[8].damage), WEAPONS[8], true);
    });
  }

  fireMine(weapon) {
    const mesh = new THREE.Mesh(
      sharedSphere(0.6, 12),
      new THREE.MeshBasicMaterial({ color: weaponColor(weapon), transparent: true, opacity: 0.9 })
    );
    mesh.position.copy(this.playerShip.position);
    mesh.position.y += 0.5;
    this.mines.push({ mesh, weapon, life: 600, pulseTime: 0, pulseSpeed: 0.08 + Math.random() * 0.04 });
    this.scene.add(mesh);
    this.audioManager.playMine();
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
  makePlayerAlwaysVisible() {
    if (!this.originalPlayerMaterials) {
      this.originalPlayerMaterials = [];
      this.playerShip.traverse((child) => {
        if (child.isMesh) {
          this.originalPlayerMaterials.push({
            mesh: child,
            material: child.material.clone()
          });
        }
      });
    }
    this.playerShip.traverse((child) => {
      if (child.isMesh) {
        child.material.depthTest = !1;
        child.material.depthWrite = !1;
        child.renderOrder = 999;
      }
    });
    this.playerShip.renderOrder = 999;
  }
  restorePlayerDepth() {
    if (this.originalPlayerMaterials) {
      this.originalPlayerMaterials.forEach(({ mesh, material }) => {
        // ✅ Actually restore the original material
        mesh.material = material;
        mesh.renderOrder = 0;
      });
      this.playerShip.renderOrder = 0;
      // Clear the backup to prevent memory leaks
      this.originalPlayerMaterials = null;
    }
  }
  createLandingGlow() {
    this.removeLandingGlow();
    this.landingGlow = this.playerShip.clone();
    this.landingGlow.traverse((child) => {
      if (!child.isMesh) return;
      child.material = new THREE.MeshBasicMaterial({
        color: 0x00ffff,
        transparent: true,
        opacity: 0.4,
        side: THREE.DoubleSide,
        depthTest: false,
        depthWrite: false
      });
      child.renderOrder = 998;
    });
    this.scene.add(this.landingGlow);
  }
  removeLandingGlow() {
    if (!this.landingGlow) return;
    this.scene.remove(this.landingGlow);
    // La geometría es la de la nave, solo se liberan los materiales
    this.landingGlow.traverse((child) => child.material?.dispose());
    this.landingGlow = null;
  }
  updateLandingGlowEffect() {
    if (this.landingGlow && this.playerShip) {
      this.landingGlow.position.copy(this.playerShip.position);
      this.landingGlow.rotation.copy(this.playerShip.rotation);
      const baseScale = this.playerShip.scale.x * 1.3;
      this.landingGlow.scale.setScalar(baseScale);
      const pulseIntensity = 0.2 + 0.8 * Math.sin(Date.now() * 0.008);
      this.landingGlow.traverse((child) => {
        if (child.isMesh && child.material) {
          child.material.opacity = 0.2 + pulseIntensity * 0.4;
          const hue = (Date.now() * 0.001) % 1;
          child.material.color.setHSL(0.5 + hue * 0.2, 1, 0.6);
        }
      });
    }
  }

  update() {
    if (!this.gameStarted) return;
    this.tick++;
    if (this.net.connected) {
      this.world.ticks = this.net.worldTicks();
      this.world.updateOrbits();
    } else {
      this.world.step(this.getTargets());
      this.world.takeEvents().forEach((event) => this.handleWorldEvent(event));
    }
    this.updatePlanets();
    this.enemies.forEach((enemy) => enemy.update(this.net.connected));
    this.updateLanding();
    if (this.landingState === 'none') this.updatePlayer();
    this.updateRecovery();
    this.updateTrails();
    this.updateAllies();
    this.updateBullets();
    this.updateEnemyBullets();
    this.updateZones();
    this.updateLanes();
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
    this.updateHUD();
    if (this.tick % 600 === 0) this.progress.save();
  }
  updateAllies() {
    this.allies = this.allies.filter((ally) => {
      if (--ally.life <= 0) ally.health = 0; // los drones duran un tiempo
      if (ally.health <= 0) {
        this.audioManager.playDamage();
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
          ally.mesh.position.add(moveDirection.multiplyScalar(0.7));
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
          this.player.health = Math.min(this.stats.health, this.player.health + 3);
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
    this.spawnShots({ type: 'kinetic', damage: 0, speed: CONFIG.bullet.speed * 1.8 }, { x, z }, angle);
    const bullet = this.bullets[this.bullets.length - 1];
    bullet.damage = 30;
    bullet.mesh.material.color.setHex(0x00ff88);
    this.audioManager.playBlaster(ally.mesh.position, this.playerShip.position);
  }

  createTrail() {
    if (Math.random() > 0.3) return;
    for (let i = 0; i < 3; i++) {
      const angle = this.playerShip.rotation.y + Math.PI + (Math.random() - 0.5) * (Math.PI / 4);
      const distance = 3 + Math.random() * 2;
      const intensity = Math.random() * 0.5;
      const material = new THREE.MeshBasicMaterial({ transparent: true, opacity: 0.7, depthWrite: false });
      material.color.setHSL(((intensity * 360 + 200) % 360) / 360, 0.8, 0.6);
      const mesh = new THREE.Mesh(sharedSphere(1, 6), material);
      mesh.position.set(
        this.playerShip.position.x + Math.sin(angle) * distance,
        3.5 + Math.random() * 0.5,
        this.playerShip.position.z + Math.cos(angle) * distance
      );
      mesh.renderOrder = 50;
      const life = 60 + Math.random() * 40;
      this.trails.push({ mesh, life, maxLife: life, size: 0.3 + intensity * 0.5 });
      this.scene.add(mesh);
    }
  }

  updateTrails() {
    this.trails = this.trails.filter((trail) => {
      trail.life--;
      if (trail.life <= 0) {
        this.removeMesh(trail.mesh);
        return false;
      }
      const fade = trail.life / trail.maxLife;
      trail.mesh.material.opacity = fade * 0.7;
      trail.mesh.scale.setScalar(fade * trail.size);
      return true;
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
    const boost = this.stats.speed * (this.player.effects.speed.active ? CONFIG.artifacts.speed.mult : 1);
    if (moveX || moveZ) {
      const acceleration = (CONFIG.player.acc * boost) / Math.hypot(moveX, moveZ);
      this.playerVelocity.x += moveX * acceleration;
      this.playerVelocity.z += moveZ * acceleration;
    }
    this.playerVelocity.multiplyScalar(CONFIG.player.friction).clampLength(0, CONFIG.player.maxSpeed * boost);
    const position = this.playerShip.position;
    position.add(this.playerVelocity);
    position.y = 5;

    if (this.planetHitCooldown > 0) this.planetHitCooldown--;
    const bounce = this.pushOutOfPlanets(position, 3);
    if (bounce) {
      this.playerVelocity.copy(bounce).multiplyScalar(0.5);
      if (this.planetHitCooldown === 0) {
        this.planetHitCooldown = 45;
        this.audioManager.playSprite('collision', position, position, 0.8);
        this.damagePlayer(10, 'Choque con un planeta');
      }
    }
    this.keepInsideMap(position);
    if (this.playerVelocity.length() > 0.1) {
      this.createTrail();
      this.playerShip.rotation.y = Math.atan2(this.playerVelocity.x, this.playerVelocity.z);
    }
    if (!this.isGameOver) this.updateWeapons();
    this.followPlayer();
  }

  createEnemyBullet({ id, x, z, a, d }) {
    const mesh = new THREE.Mesh(sharedSphere(0.45), new THREE.MeshBasicMaterial({ color: 0xff4757 }));
    mesh.position.set(x, 5, z);
    const velocity = new THREE.Vector3(Math.sin(a), 0, Math.cos(a)).multiplyScalar(CONFIG.bullet.enemySpeed);
    this.enemyBullets.push({
      mesh,
      velocity,
      life: CONFIG.bullet.life,
      damage: d,
      source: `Disparo de ${this.enemies[id].name}`
    });
    this.scene.add(mesh);
    this.audioManager.playEnemyShot(mesh.position, this.playerShip.position);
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
      if (weapon.grow) {
        const age = 1 - bullet.life / bullet.maxLife;
        bullet.mesh.scale.setScalar(1 + age * weapon.grow);
        bullet.mesh.material.opacity = 0.75 * (1 - age);
      }
      const reach = weapon.reach || 0;
      const enemy = this.enemies.find(
        (e) => e.health > 0 && !bullet.hit?.has(e.id) && position.distanceTo(e.mesh.position) < e.hitRadius + reach
      );
      if (enemy) bullet.hit?.add(enemy.id);
      if (enemy && !bullet.visualOnly) {
        if (weapon.sticky) this.charges.push({ enemy, weapon, damage: bullet.damage, life: weapon.sticky });
        else if (!weapon.aoe) this.damageEnemy(enemy, bullet.damage, weapon);
      }
      const crashed = !weapon.boomerang && this.planets.some((p) => position.distanceTo(p.center) < p.config.radius);
      if (!crashed && bullet.life > 0 && (!enemy || weapon.pierce)) return true;
      if (weapon.aoe && !(enemy && weapon.sticky)) {
        if (bullet.visualOnly) this.flashArea(position, weapon.aoe, weaponColor(weapon));
        else this.explodeAt(position, weapon.aoe, bullet.damage, weapon);
        this.audioManager.playExplosion(1, position, this.playerShip.position);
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
        const sound = Math.random() < 0.5 ? 'damage' : 'enemyHit';
        this.audioManager.playSprite(sound, this.playerShip.position, this.playerShip.position, 0.7);
        this.damagePlayer(bullet.damage, bullet.source);
        this.removeMesh(bullet.mesh);
        return false;
      }
      const ally = this.allies.find((a) => a.health > 0 && position.distanceTo(a.mesh.position) < 3);
      if (ally) {
        ally.health -= bullet.damage;
        this.audioManager.playDamage();
        this.createDamageEffect(ally.mesh.position);
        if (ally.health <= 0) {
          this.createExplosion(ally.mesh.position);
          this.audioManager.playExplosion();
        }
      }
      if (!ally && bullet.life > 0) return true;
      this.removeMesh(bullet.mesh);
      return false;
    });
  }
  updateArtifacts() {
    this.artifacts = this.artifacts.filter((artifact) => {
      artifact.life--;
      const { mesh, mainBody, edges } = artifact;
      const dx = this.playerShip.position.x - mesh.position.x;
      const dz = this.playerShip.position.z - mesh.position.z;
      const distance = Math.hypot(dx, dz);
      // La chatarra cercana viene hacia la nave
      if (artifact.type === 'scrap' && distance < 30 && distance > 1) {
        mesh.position.x += (dx / distance) * 1.2;
        mesh.position.z += (dz / distance) * 1.2;
      }
      mesh.position.y = 1 + Math.sin(Date.now() * 0.005 + artifact.bobOffset) * 0.8;
      mesh.rotation.y += 0.08;
      mesh.rotation.x += 0.03;
      const pulse = 0.3 + 0.4 * Math.sin(Date.now() * 0.008 + artifact.pulseOffset);
      mainBody.material.opacity = 0.7 + 0.2 * pulse;
      edges.material.opacity = 0.6 + 0.3 * pulse;
      const taken = this.landingState === 'none' && distance < 6;
      if (taken) this.applyArtifactEffect(artifact);
      if (!taken && artifact.life > 0) return true;
      this.removeMesh(mesh);
      return false;
    });
  }
  updateMines() {
    this.mines = this.mines.filter((mine) => {
      mine.life--;
      mine.pulseTime += mine.pulseSpeed;
      mine.mesh.material.opacity = 0.7 + 0.3 * Math.sin(mine.pulseTime);
      mine.mesh.scale.setScalar(1 + 0.1 * Math.sin(mine.pulseTime * 0.7));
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
    this.audioManager.playCollision(enemy.mesh.position, position);
    if (enemy.dash) {
      this.playerVelocity.copy(position).sub(enemy.mesh.position).setY(0).normalize().multiplyScalar(2);
      this.damagePlayer(enemy.data.zoneDamage, `Embestida de ${enemy.name}`);
    } else {
      this.damagePlayer(enemy.data.boss ? 40 : 10, `Choque con ${enemy.name}`);
    }
  }
  updateBackground() {
    const { x, z } = this.playerShip.position;
    this.playerHalo.position.x = x;
    this.playerHalo.position.z = z;
    this.playerHalo.visible = this.landingState === 'none' && this.cloakTicks === 0;
    this.backgroundManager.update(x, z, this.look.sky, this.world.mapRadius);
  }
  updateMinimap() {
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
    if (this.cloakTicks > 0) chips.push(`Invisible ${Math.ceil(this.cloakTicks / 60)} s`);
    this.setText('effects', chips.join('\n'));
  }
  updateExplosions() {
    this.explosions = this.explosions.filter((explosion) => {
      explosion.scale += 0.1;
      explosion.mesh.scale.setScalar(explosion.scale * explosion.size);
      explosion.mesh.material.opacity = Math.max(0, 0.8 - explosion.scale * 0.4);
      if (explosion.scale < 2) return true;
      this.removeMesh(explosion.mesh);
      return false;
    });
  }

  createArtifact(position, type, amount = 0) {
    const { color } = CONFIG.artifacts[type];
    const geometry = type === 'scrap' ? new THREE.OctahedronGeometry(1) : new THREE.BoxGeometry(2, 0.6, 1.2);
    const mainBody = new THREE.Mesh(geometry, new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.9 }));
    const edges = new THREE.LineSegments(
      new THREE.EdgesGeometry(geometry),
      new THREE.LineBasicMaterial({ color, transparent: true, opacity: 0.8 })
    );
    const mesh = new THREE.Group();
    mesh.add(mainBody, edges);
    mesh.position.set(position.x, 1, position.z);
    mesh.rotation.y = Math.random() * Math.PI * 2;
    this.artifacts.push({
      mesh,
      mainBody,
      edges,
      type,
      amount,
      life: type === 'scrap' ? 1800 : 600,
      bobOffset: Math.random() * Math.PI * 2,
      pulseOffset: Math.random() * Math.PI * 2
    });
    this.scene.add(mesh);
  }

  dropArtifact(position) {
    const artifactTypes = ['speed', 'damage', 'health'];
    const randomType = artifactTypes[Math.floor(Math.random() * artifactTypes.length)];
    this.createArtifact(position, randomType);
  }
  applyArtifactEffect({ type, amount }) {
    const config = CONFIG.artifacts[type];
    if (type === 'scrap') {
      this.addScrap(amount);
      this.floatText(this.playerShip.position, `+${amount} ◆`, config.color, 'gain');
    } else if (type === 'crate') this.openCrate();
    else if (type === 'health') {
      this.player.health = Math.min(this.stats.health, this.player.health + config.amount);
      this.floatText(this.playerShip.position, `+${config.amount} casco`, 0x5dffa8, 'gain');
    } else this.player.effects[type] = { active: true, endTime: Date.now() + config.duration };
    this.audioManager.playWeaponSwitch();
  }
  createExplosion(position, size = 5, color = 0xff4757) {
    const mesh = new THREE.Mesh(
      sharedSphere(1, 16),
      new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.8 })
    );
    mesh.position.copy(position);
    mesh.scale.setScalar(0.01);
    this.scene.add(mesh);
    this.explosions.push({ mesh, size, scale: 0 });
  }
  createDamageEffect(position) {
    this.createExplosion(position, 3, 0xffffff);
  }

  explodeMine({ mesh, weapon }) {
    this.explodeAt(mesh.position, weapon.aoe, this.playerDamage(weapon.damage), weapon);
    this.audioManager.playExplosion(1.5, mesh.position, this.playerShip.position);
  }
  updateHUD() {
    const { player, stats, progress, tick } = this;
    ['health', 'shield', 'energy'].forEach((key) => {
      document.getElementById(`${key}Bar`).style.transform = `scaleX(${Math.max(0, player[key] / stats[key])})`;
      this.setText(`${key}Value`, Math.floor(player[key]));
    });
    this.setText('shipName', SHIPS[progress.ship].name);
    this.setText('score', progress.score);
    this.setText('scrap', progress.scrap);
    this.setText('playerCount', this.net.statusText);
    document.getElementById('lowHealth').classList.toggle('hidden', player.health > stats.health * 0.25);

    this.weaponSlots.forEach(({ id, slot, cooldown }) => {
      const { energy, cooldown: base } = WEAPONS[id];
      const left = base ? Math.max(0, ((this.nextShot[id] || 0) - tick) / (base * stats.cooldown)) : 0;
      // Las recargas muy cortas no se dibujan: solo parpadearían
      cooldown.style.transform = `scaleY(${base >= 30 ? Math.min(1, left) : 0})`;
      slot.classList.toggle('empty', player.energy < energy);
    });

    const { x, z } = this.playerShip.position;
    const danger = this.world.dangerAt(Math.hypot(x, z));
    this.setText('systemName', this.world.system.name);
    this.setText('zoneHud', danger === 0 ? 'Zona segura' : `Peligro ${danger}`);
    document.getElementById('zoneHud').classList.toggle('safe', danger === 0);

    const goal = progress.mission && Progress.findMission(progress.mission);
    document.getElementById('missionHud').classList.toggle('hidden', !goal);
    if (goal) {
      this.setText('missionText', goal.text);
      this.setText('missionCount', goal.type === 'kill' ? `${progress.mission.done} de ${goal.count}` : '');
    }

    // Último golpe recibido y qué lo causó
    const hit = this.lastHit && tick - this.lastHit.tick < 200 ? this.lastHit : null;
    document.getElementById('hitInfo').classList.toggle('hidden', !hit);
    if (hit) this.setText('hitInfo', `-${hit.amount} ${hit.source}`);
    this.updateBossHUD(x, z);
  }
  gameOver() {
    if (this.isGameOver) return;
    this.isGameOver = true;
    this.gameStarted = false;
    this.stopBeams();
    this.updateHUD();
    this.net.flush(); // avisa que la vida llegó a cero, para que los enemigos dejen de atacar
    const lost = Math.floor(this.progress.scrap * 0.2);
    this.progress.scrap -= lost;
    this.progress.save();
    setTimeout(() => this.showGameOverScreen(lost), 500);
  }
  showGameOverScreen(lost) {
    this.setText('finalScore', `Puntaje: ${this.progress.score}`);
    this.setText('deathCause', `Te destruyó: ${this.lastHit?.source ?? 'causa desconocida'}`);
    this.setText('lostScrap', lost ? `Perdiste ${lost} de chatarra. Tus mejoras y armas siguen a salvo.` : '');
    document.getElementById('gameOver').classList.remove('hidden');
  }
  createHealingBeam(ally, target) {
    const healGeom = new THREE.BufferGeometry().setFromPoints([
      ally.mesh.position.clone().add(new THREE.Vector3(0, 0.5, 0)),
      target.position.clone().add(new THREE.Vector3(0, 0.5, 0))
    ]);
    const healMat = new THREE.LineBasicMaterial({
      color: 0x00ff88,
      transparent: true,
      opacity: 0.8
    });
    const healBeam = new THREE.Line(healGeom, healMat);
    this.scene.add(healBeam);

    // Remove beam after short time
    setTimeout(() => {
      this.removeMesh(healBeam);
    }, 200);
  }

  setupEventListeners() {
    const on = (id, handler) => document.getElementById(id).addEventListener('click', handler);
    on('startBtn', () => this.startGame());
    on('continueBtn', () => this.continueGame());
    on('takeOffBtn', () => this.closeDialogue());
    on('controlsBtn', () => {
      this.toggleControls(!document.getElementById('controls').classList.contains('open'));
      document.getElementById('controlsBtn').blur();
    });
    on('playAgainBtn', () => {
      document.getElementById('gameOver').classList.add('hidden');
      this.resetPlayer();
      this.setInitialWaypoint();
      this.gameStarted = true;
    });
    on('backToMenuBtn', () => {
      document.getElementById('gameOver').classList.add('hidden');
      document.getElementById('intro').classList.remove('hidden');
      this.net.disconnect();
      this.updateMenu();
    });
    document.addEventListener('keydown', (e) => {
      if (!this.gameStarted || this.landingState === 'landed') return;
      if (e.code === 'Space' || e.code.startsWith('Arrow')) e.preventDefault();
      this.keys[e.code] = true;
      if (e.repeat) return;
      if (e.code === 'Space') this.fireQueued = true;
      if (e.code === 'KeyE') this.startLanding();
      if (e.code === 'KeyF') this.spawnAlly();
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
      if (e.persisted && this.gameStarted) this.net.connect();
    });
    window.addEventListener('resize', () => this.resize());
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
    ['touchend', 'touchcancel'].forEach((type) => {
      dpad.addEventListener(type, () => setDpad(0, 0));
      fireBtn.addEventListener(type, setFiring(false));
    });
    document.getElementById('weaponBtn').addEventListener('touchstart', (e) => {
      e.preventDefault();
      if (this.gameStarted) this.cycleWeapon();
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
  showShipSelector() {
    const selector = document.createElement('div');
    selector.id = 'shipSelector';
    const title = document.createElement('h2');
    title.textContent = 'ELIGE TU NAVE';
    const grid = document.createElement('div');
    grid.className = 'ship-grid';
    const best = { health: 1600, shield: 500, energy: 140, speed: 1.4 };
    const labels = { health: 'Casco', shield: 'Escudo', energy: 'Energía', speed: 'Motor' };
    Object.entries(SHIPS).forEach(([type, ship]) => {
      const card = document.createElement('button');
      card.className = 'ship-card';
      const canvas = document.createElement('canvas');
      canvas.width = canvas.height = 200;
      const name = document.createElement('strong');
      name.textContent = ship.name;
      card.append(canvas, name);
      Object.entries(labels).forEach(([key, label]) => {
        const row = document.createElement('div');
        row.className = 'ship-stat';
        const text = document.createElement('span');
        text.textContent = label;
        const meter = document.createElement('meter');
        meter.max = best[key];
        meter.value = ship[key];
        row.append(text, meter);
        card.append(row);
      });
      const weapon = document.createElement('small');
      weapon.textContent = `Blaster + ${WEAPONS[ship.weapon].name}`;
      card.append(weapon);
      card.addEventListener('click', () => this.selectShip(type));
      grid.append(card);
      this.renderShipPreview(canvas, type);
    });
    selector.append(title, grid);
    document.body.append(selector);
  }
  async renderShipPreview(canvas, shipType) {
    // Create shared renderer only once
    if (!this.previewRenderer) {
      this.previewRenderer = new THREE.WebGLRenderer({
        alpha: true,
        antialias: true
      });
      this.previewRenderer.setSize(200, 200);
      this.previewRenderer.setClearColor(0x000000, 0);
    }

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(45, 1, 0.1, 100);

    const ship = ShipFactory.create(shipType);
    ship.rotation.y = Math.PI * 0.3;
    ship.rotation.x = 0;
    scene.add(ship);

    const light = new THREE.DirectionalLight(0xffffff, 1);
    light.position.set(1, 1, 1);
    scene.add(light);

    camera.position.set(5, 10, 7);
    camera.lookAt(0, 0, 0);

    // Render once and copy to canvas
    this.previewRenderer.render(scene, camera);
    const ctx = canvas.getContext('2d');
    ctx.drawImage(this.previewRenderer.domElement, 0, 0);
  }
  selectShip(shipType) {
    const selector = document.getElementById('shipSelector');
    if (!selector) return;
    selector.remove();
    this.previewRenderer.dispose();
    this.previewRenderer.forceContextLoss();
    this.previewRenderer = null;
    this.beginPlay(new Progress(shipType));
  }
  animate(now) {
    requestAnimationFrame((t) => this.animate(t));
    let elapsed = now - this.lastFrame;
    this.lastFrame = now;
    if (Math.abs(elapsed - STEP) < 2) elapsed = STEP;
    this.pendingTime = Math.min(this.pendingTime + elapsed, STEP * 5);
    if (this.pendingTime < STEP * 0.99) return;
    while (this.pendingTime >= STEP * 0.99) {
      this.pendingTime -= STEP;
      this.update();
    }
    this.renderer.render(this.scene, this.camera);
  }

  removeMesh(mesh) {
    this.scene.remove(mesh);
    mesh.traverse((child) => {
      if (child.geometry && !child.geometry.userData.shared) child.geometry.dispose();
      if (child.material) child.material.dispose();
    });
  }

  resize() {
    const aspectRatio = window.innerWidth / window.innerHeight;
    const distance = 44;
    this.camera.left = -distance * aspectRatio;
    this.camera.right = distance * aspectRatio;
    this.camera.top = distance;
    this.camera.bottom = -distance;
    this.camera.updateProjectionMatrix();
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    this.renderer.setSize(window.innerWidth, window.innerHeight);
  }

  findSpawnPoint() {
    const angle = Math.random() * Math.PI * 2;
    return new THREE.Vector3(Math.cos(angle) * 35, 5, Math.sin(angle) * 35);
  }

  showNotification(text, isGoal = false) {
    const notification = document.createElement('div');
    notification.className = isGoal ? 'notification goal' : 'notification';
    notification.textContent = text;
    document.getElementById('notifications').append(notification);
    setTimeout(() => notification.remove(), 3000);
  }

  setInitialWaypoint() {
    const { mission, conquered } = this.progress;
    const target = mission && Progress.findMission(mission).target;
    const next = this.world.system.planets.find(({ name }) => !conquered.includes(name));
    const name = target || next?.name;
    setTimeout(() => {
      if (name) this.setPlanetWaypoint(name);
      else {
        this.setStationWaypoint();
        this.showNotification('Sistema liberado: viaja a otro desde la estación');
      }
    }, 500);
  }

  updateWeapons() {
    const firing = this.keys.Space || this.touchControls.firing || this.fireQueued;
    this.fireQueued = false;
    const id = this.player.currentWeapon;
    const weapon = WEAPONS[id];
    if (!firing || this.player.energy < weapon.energy) {
      this.stopBeams();
      return;
    }
    if (weapon.kind !== 'cloak') this.endCloak();
    if (weapon.kind === 'beam') this.updateLaserBeam();
    if (weapon.kind === 'tractor') {
      if (!this.tractorBeam) this.activateTractorBeam();
      this.player.energy -= weapon.energy;
      return;
    }
    if (this.tick < (this.nextShot[id] || 0)) return;
    if (this.fireWeapon(weapon) === false) return;
    this.player.energy -= weapon.energy;
    this.nextShot[id] = this.tick + Math.max(1, Math.round(weapon.cooldown * this.stats.cooldown));
    this.net.pendingShot = id;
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

  playerDamage(base) {
    const bonus = this.player.effects.damage.active ? CONFIG.artifacts.damage.mult : 1;
    return base * this.stats.damage * bonus;
  }

  damageEnemy(enemy, amount, { type = 'kinetic', dot = 0 } = {}, silent = false) {
    if (enemy.health <= 0) return;
    const dotDamage = dot && this.playerDamage(dot);
    if (this.net.connected) this.net.hit(enemy.id, amount, type, dotDamage);
    else this.world.hit(enemy.id, amount, 'me', { type, dot: dotDamage });
    const factor = QFWorld.effectiveness(enemy.data.cls, type);
    enemy.numbers ??= { amount: 0, type, factor };
    enemy.numbers.amount += amount * factor;
    enemy.numbers.type = type;
    enemy.numbers.factor = factor;
    if (!silent) this.audioManager.playEnemyHit();
  }

  damagePlayer(amount, source) {
    if (this.isGameOver) return;
    amount = Math.round(amount);
    const absorbed = Math.min(this.player.shield, amount);
    this.player.shield -= absorbed;
    this.player.health = Math.max(0, Math.round(this.player.health - (amount - absorbed)));
    this.shieldDelay = 180;
    const hull = absorbed < amount;
    this.createExplosion(this.playerShip.position, 3, hull ? 0xffffff : 0x4facfe);
    // Los golpes seguidos de lo mismo se suman en un solo aviso
    const isSame = this.lastHit?.source === source && this.tick - this.lastHit.tick < 90;
    this.lastHit = { source, amount: isSame ? this.lastHit.amount + amount : amount, tick: this.tick };
    this.floatText(this.playerShip.position, `-${amount}`, hull ? 0xff6b6b : 0x7cc4ff, 'mine');
    if (amount >= 40 || hull) this.flashScreen(hull);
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

  setStoryWaypoint(target) {
    if (!target) return;
    if (typeof target === 'string') {
      this.setPlanetWaypoint(target);
      return;
    }
    this.minimapManager.waypoint = { x: target.x, z: target.z, type: 'static' };
    this.showNavigationNotification(`Coordenadas (${target.x}, ${target.z})`);
  }

  followPlayer() {
    const { x, z } = this.playerShip.position;
    this.camera.position.set(x, 60, z + 60);
    this.camera.lookAt(this.playerShip.position);
  }

  pushOutOfPlanets(position, margin) {
    let exit = null;
    for (const planet of this.planets) {
      const height = position.y - planet.center.y;
      const minDistance = Math.sqrt((planet.config.radius + margin) ** 2 - height * height);
      const normal = new THREE.Vector3(position.x - planet.center.x, 0, position.z - planet.center.z);
      if (normal.length() >= minDistance) continue;
      if (normal.lengthSq() === 0) normal.x = 1;
      normal.normalize();
      position.x = planet.center.x + normal.x * minDistance;
      position.z = planet.center.z + normal.z * minDistance;
      exit = normal;
    }
    return exit;
  }

  turnTowards(mesh, angle, factor) {
    const diff = angle - mesh.rotation.y;
    mesh.rotation.y += Math.atan2(Math.sin(diff), Math.cos(diff)) * factor;
  }

  getTargets() {
    const { x, z } = this.playerShip.position;
    const targets = [{ id: 'me', x, z, active: this.isTargetable() }];
    this.allies.forEach((ally, index) => {
      targets.push({ id: `a${index}`, x: ally.mesh.position.x, z: ally.mesh.position.z, active: ally.health > 0 });
    });
    return targets;
  }

  handleWorldEvent(event) {
    const enemy = this.enemies[event.id];
    if (event.e === 'shot') this.createEnemyBullet(event);
    else if (event.e === 'zone') this.createZone(event, enemy);
    else if (event.e === 'attack') {
      enemy.attack = { kind: event.k, until: this.tick + event.t + 40 };
      if (event.k === 'charge') {
        enemy.windup = event.t;
        this.createLane(enemy, event.a, event.t);
      }
    } else if (event.e === 'boss') {
      enemy.attack = null;
      const distance = Math.hypot(enemy.data.x - this.playerShip.position.x, enemy.data.z - this.playerShip.position.z);
      if (distance < 200) this.showNotification(`Llegó el jefe: ${enemy.name}`, true);
      this.eventLogger.logSystem(`Jefe a la vista: ${enemy.name}`);
    } else if (event.e === 'kill') {
      const position = new THREE.Vector3(event.x, 5, event.z);
      this.createExplosion(position, enemy.data.boss ? 14 : 5);
      this.audioManager.playExplosion(1, position, this.playerShip.position);
      if (event.who.includes(this.net.connected ? this.net.id : 'me')) this.rewardKill(enemy, position);
    }
  }

  rewardKill(enemy, position) {
    const { boss, score, scrap, planet } = enemy.data;
    this.progress.score += score;
    this.eventLogger.logEnemyDefeated(enemy);
    this.createArtifact(position, 'scrap', scrap);
    if (Math.random() < 0.3) this.dropArtifact(position.clone().add(new THREE.Vector3(4, 0, 3)));
    // Cápsula con un arma: rara en la guardia, más probable en jefes que ya se vencieron
    const isRepeat = boss && this.progress.conquered.includes(planet.config.name);
    if (Math.random() < (isRepeat ? 0.4 : boss ? 0 : 0.025)) {
      this.createArtifact(position.clone().add(new THREE.Vector3(-4, 0, 3)), 'crate');
      this.showNotification('Soltó una cápsula: recógela', true);
    }
    if (boss) this.conquerPlanet(planet.config);
    else this.advanceMission('kill');
  }

  conquerPlanet({ name, boss }) {
    const { progress } = this;
    this.advanceMission('boss', name);
    if (!progress.conquered.includes(name)) {
      progress.conquered.push(name);
      this.showNotification(`${name} liberado: ya puedes aterrizar`, true);
      if (progress.weapons.includes(boss.reward)) this.addScrap(200);
      else this.unlockWeapon(boss.reward);
    }
    progress.save();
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
    this.stats = this.progress.getStats();
    this.player.shield = this.stats.shield;
    this.progress.save();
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
    mission.done++;
    if (mission.done < (goal.count || 1)) return;
    this.progress.mission = null;
    this.addScrap(goal.reward);
    this.showNotification(`Misión cumplida: +${goal.reward} de chatarra`, true);
    this.eventLogger.logSystem(`Misión cumplida: ${goal.text}`);
    this.audioManager.playPowerUp();
    this.progress.save();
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
    const isStorm = k === 'storm';
    const color = isStorm ? 0xb48cff : 0xff8a2a;
    const mark = createArea(r * 1.25, color, 0.1);
    mark.position.set(x, 1, z);
    mark.renderOrder = 40;
    const body = new THREE.Mesh(
      sharedSphere(1, 12),
      new THREE.MeshBasicMaterial({ color: isStorm ? 0xe4d6ff : 0xffd9a0 })
    );
    body.renderOrder = 120;
    this.scene.add(mark, body);
    const origin = enemy.mesh.position.clone();
    const source = `${QFWorld.ATTACKS[k].name} de ${enemy.name}`;
    this.zones.push({ mark, body, isStorm, color, x, z, radius: r, life: t, total: t, damage: d, origin, source });
    if (isStorm) this.flashBeam(origin, new THREE.Vector3(x, 30, z), 0.25, color, 25);
  }

  updateZones() {
    this.zones = this.zones.filter((zone) => {
      zone.life--;
      const { mark, body, isStorm, x, z, radius, origin } = zone;
      const progress = 1 - zone.life / zone.total;
      // La marca se intensifica de forma pareja hasta el impacto, sin parpadear
      mark.material.opacity = 0.12 + 0.83 * progress * progress;
      if (isStorm) {
        body.position.set(x, 30, z);
        body.scale.setScalar(0.4 + progress * 2.2);
      } else {
        body.position.set(
          origin.x + (x - origin.x) * progress,
          5 + Math.sin(progress * Math.PI) * 34,
          origin.z + (z - origin.z) * progress
        );
        body.scale.setScalar(1.3);
        if (zone.life % 3 === 0) this.addSmoke(body.position, zone.color);
      }
      if (zone.life > 0) return true;

      const impact = new THREE.Vector3(x, 5, z);
      if (isStorm) this.strikeLightning(impact, zone.color);
      this.createExplosion(impact, radius / 2, zone.color);
      this.flashArea(impact, radius * 1.25, zone.color, 45);
      this.audioManager.playExplosion(1.5, impact, this.playerShip.position);
      // Como el degradé: daño completo en el centro y un tercio en el borde
      const damageAt = (position) => {
        const distance = Math.hypot(position.x - x, position.z - z);
        return distance < radius ? zone.damage * (1 - 0.67 * (distance / radius)) : 0;
      };
      const damage = this.landingState === 'none' ? damageAt(this.playerShip.position) : 0;
      if (damage) this.damagePlayer(damage, zone.source);
      this.allies.forEach((ally) => (ally.health -= damageAt(ally.mesh.position)));
      this.removeZone(zone);
      return false;
    });
  }

  updateRecovery() {
    const { player, stats } = this;
    player.energy = Math.min(stats.energy, player.energy + 0.25);
    if (this.shieldDelay > 0) this.shieldDelay--;
    else player.shield = Math.min(stats.shield, player.shield + stats.shield / 300);
    if (this.repairTicks > 0) {
      this.repairTicks--;
      player.health = Math.min(stats.health, player.health + stats.health * 0.002);
      if (this.repairTicks === 0) player.health = Math.round(player.health);
    }
    if (this.cloakTicks === 1) this.endCloak();
    else if (this.cloakTicks > 0) this.cloakTicks--;
    const { x, z } = this.playerShip.position;
    if (Math.hypot(x, z) < QFWorld.SAFE_RADIUS && this.tick % 2 === 0) {
      player.health = Math.min(stats.health, player.health + 1);
    }
  }

  keepInsideMap(position) {
    if (this.limitCooldown > 0) this.limitCooldown--;
    const distance = Math.hypot(position.x, position.z);
    const { mapRadius } = this.world;
    if (distance <= mapRadius) return;
    position.x *= mapRadius / distance;
    position.z *= mapRadius / distance;
    if (this.limitCooldown > 0) return;
    this.limitCooldown = 300;
    this.showNotification('Límite del sistema');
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
    this.createPlayer();
    this.loadSystem(progress.system);
    this.resetPlayer();
    this.progress.save();
    await this.audioManager.start();
    this.audioManager.playPowerUp();
    this.gameStarted = true;
    this.setInitialWaypoint();
    this.net.connect();
    // La ayuda de teclas se muestra al empezar y después se pliega sola
    this.toggleControls(true);
    clearTimeout(this.controlsTimer);
    this.controlsTimer = setTimeout(() => this.toggleControls(false), 14000);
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
    this.shieldDelay = 0;
    this.repairTicks = 0;
    this.collisionCooldown = 0;
    this.planetHitCooldown = 0;
    this.playerVelocity.set(0, 0, 0);
    this.clearObjects();
    this.switchWeapon(this.progress.loadout[0]);

    this.landingState = 'none';
    this.landingTarget = null;
    this.removeLandingGlow();
    this.restorePlayerDepth();
    document.getElementById('dialogueSystem').classList.add('hidden');
    this.landingPrompts.forEach((prompt) => (prompt.style.display = 'none'));
    this.playerShip.scale.setScalar(1);
    this.playerShip.position.copy(this.findSpawnPoint());
    this.followPlayer();
    this.updateHUD();
  }

  loadSystem(id) {
    this.planets.forEach(({ mesh }) => mesh.material.map?.dispose());
    this.scenery.forEach((mesh) => this.removeMesh(mesh));
    this.landingPrompts.forEach((prompt) => prompt.remove());
    this.landingPrompts.clear();
    this.world = new QFWorld.World(id);
    this.look = SYSTEM_LOOKS[this.world.id];
    this.scenery = [];
    const add = (mesh) => {
      this.scenery.push(mesh);
      this.scene.add(mesh);
      return mesh;
    };
    this.sunLight.color.setHex(this.look.light);

    const sun = PlanetFactory.create(null, { radius: this.look.sunRadius, color: this.look.sun, irregularity: 0 });
    this.planets = [sun, ...this.world.planets.map((body) => PlanetFactory.create(body))];
    this.planets.forEach((planet) => add(planet.mesh));

    const { name, radius, x, z } = QFWorld.STATION;
    this.station = {
      isStation: true,
      name: `${name} ${this.world.system.name}`,
      mesh: add(createStation(this.look.light)),
      center: new THREE.Vector3(x, 0, z),
      config: { radius, color: 0xffffff }
    };
    this.station.mesh.position.copy(this.station.center);

    add(createArea(QFWorld.SAFE_RADIUS * 1.15, 0x00ff96, 0.4));
    add(createArea(this.world.mapRadius * 1.1, 0xff3c46, 0.55, 'rim'));
    this.threatAreas = this.planets.slice(1).map((planet) => {
      const guardRange = 48; // patrulla más alcance de los enemigos
      const radius = planet.config.radius + guardRange;
      return { planet, radius, hostile: true, mesh: add(createArea(radius, 0xff4646, 0.4)) };
    });

    this.enemies = this.world.enemies.map((data) => new Enemy(data, this.look.tint));
    this.enemies.forEach((enemy) => add(enemy.mesh));
  }

  isTargetable() {
    return this.landingState === 'none' && !this.isGameOver && this.cloakTicks === 0;
  }

  travel(id) {
    if (this.isTravelling || this.landingState !== 'landed' || id === this.world.id) return;
    this.isTravelling = true;
    const screen = document.getElementById('warp');
    this.setText('warpName', QFWorld.SYSTEMS[id].name);
    screen.classList.remove('hidden');
    this.audioManager.playTakeoff();
    this.net.disconnect();
    // Se cambia el sistema con la pantalla cubierta
    setTimeout(() => {
      document.getElementById('dialogueSystem').classList.add('hidden');
      this.progress.system = id;
      this.clearObjects();
      this.loadSystem(id);
      this.landingState = 'none';
      this.landingTarget = null;
      this.playerShip.scale.setScalar(1);
      this.playerShip.position.set(this.station.center.x - 14, 5, this.station.center.z + 14);
      this.playerVelocity.set(0, 0, 0);
      this.followPlayer();
      this.progress.save();
      this.net.connect();
    }, 700);
    setTimeout(() => {
      screen.classList.add('hidden');
      this.isTravelling = false;
      this.showNotification(`Sistema ${QFWorld.SYSTEMS[id].name}`, true);
      this.setInitialWaypoint();
    }, 1500);
  }

  setStationWaypoint() {
    const { x, z } = this.station.center;
    this.minimapManager.waypoint = { x, z, planet: this.station, type: 'planet' };
  }

  landingRange({ isStation }) {
    return isStation ? 24 : 80;
  }

  showPlanetStory(name) {
    const { dialogue } = this.landingTarget.config;
    const image = document.getElementById('planetImage');
    const img = document.createElement('img');
    img.src = dialogue.image;
    img.alt = name;
    img.onerror = () => (image.textContent = '🪐');
    image.replaceChildren(img);
    // "Asteria Prime" marca visited_asteria, que es como lo nombran los flagTexts
    const { visited } = this.progress;
    let text = dialogue.baseText;
    const extra = Object.entries(dialogue.flagTexts || {}).find(([flag]) => visited.includes(flag));
    if (extra) text += ' ' + extra[1];
    const flag = `visited_${name.toLowerCase().split(' ')[0]}`;
    if (!visited.includes(flag)) visited.push(flag);
    this.advanceMission('visit', name);
    this.planetMenu.open(name);
    this.typeWriter(text, 'dialogueText');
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
      const key = document.createElement('kbd');
      key.textContent = index + 1;
      const name = document.createElement('span');
      name.textContent = weapon.name;
      const cooldown = document.createElement('i');
      slot.append(cooldown, key, name);
      slot.addEventListener('pointerdown', (e) => {
        e.preventDefault();
        this.switchWeapon(id);
      });
      return { id, slot, cooldown };
    });
    document.getElementById('weaponBar').replaceChildren(...this.weaponSlots.map(({ slot }) => slot));
  }

  spawnShots(weapon, position, angle, visualOnly = false) {
    const { count = 1, spread = 0, jitter = 0, size = 0.25, speed = CONFIG.bullet.speed } = weapon;
    const { life = CONFIG.bullet.life } = weapon;
    const color = weaponColor(weapon);
    for (let i = 0; i < count; i++) {
      const offset = count === 1 ? 0 : (i / (count - 1) - 0.5) * spread;
      const direction = angle + offset + (Math.random() - 0.5) * 2 * jitter;
      const mesh = new THREE.Mesh(
        sharedSphere(size),
        new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.95, depthWrite: false })
      );
      mesh.renderOrder = 60;
      mesh.position.set(position.x, 5.5, position.z);
      this.scene.add(mesh);
      this.bullets.push({
        mesh,
        weapon,
        velocity: new THREE.Vector3(Math.sin(direction), 0, Math.cos(direction)).multiplyScalar(speed),
        speed,
        life,
        maxLife: life,
        damage: visualOnly ? 0 : this.playerDamage(weapon.damage),
        hit: weapon.pierce ? new Set() : null,
        target: null,
        visualOnly
      });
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
      this.audioManager.playExplosion(1, position, this.playerShip.position);
      return false;
    });
  }

  createCloud(position, weapon) {
    const mesh = createArea(weapon.aoe, weaponColor(weapon), 0.7);
    mesh.position.set(position.x, 3, position.z);
    mesh.renderOrder = 45;
    this.scene.add(mesh);
    this.clouds.push({ mesh, weapon, life: 300, damage: this.playerDamage(weapon.damage) });
  }

  updateClouds() {
    this.clouds = this.clouds.filter((cloud) => {
      cloud.life--;
      const { mesh, weapon } = cloud;
      mesh.material.opacity = Math.min(0.7, cloud.life / 60);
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
    this.flashBeam(this.playerShip.position, end, 0.6, weaponColor(weapon), 22);
    this.audioManager.playShotgun();
    return true;
  }

  hitAlongLine(weapon, range) {
    const start = this.playerShip.position;
    const end = start.clone().addScaledVector(this.getPlayerDirection(), range);
    const damage = this.playerDamage(weapon.damage);
    this.enemies.forEach((enemy) => {
      if (enemy.health <= 0) return;
      if (this.distancePointToLine(enemy.mesh.position, start, end) < enemy.hitRadius) {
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
      this.flashBeam(from, enemy.mesh.position, 0.3, weaponColor(weapon), 12);
      this.damageEnemy(enemy, this.playerDamage(weapon.damage), weapon);
      from = enemy.mesh.position.clone();
      range = 28;
    }
    if (reached.size) this.audioManager.playBlaster(this.playerShip.position, this.playerShip.position);
    return reached.size > 0;
  }

  blink(weapon) {
    const { position } = this.playerShip;
    this.flashArea(position, 7, 0xb9a7ff);
    const start = position.clone();
    position.addScaledVector(this.getPlayerDirection(), weapon.range);
    this.pushOutOfPlanets(position, 4);
    this.keepInsideMap(position);
    this.flashBeam(start, position, 0.4, 0xb9a7ff, 16);
    this.flashArea(position, 7, 0xb9a7ff);
    this.audioManager.playWeaponSwitch();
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
      this.floatText(enemy.mesh.position, Math.round(amount) + mark, QFWorld.DAMAGE_TYPES[type].color, className);
    });
  }

  floatText(position, text, color, className = '') {
    const layer = document.getElementById('floatingTexts');
    if (layer.childElementCount > 40) return;
    const point = new THREE.Vector3(position.x, 9, position.z).project(this.camera);
    if (Math.abs(point.x) > 1 || Math.abs(point.y) > 1) return;
    const element = document.createElement('span');
    element.className = `floating-text ${className}`;
    element.textContent = text;
    element.style.color = cssColor(color);
    element.style.left = `${(point.x * 0.5 + 0.5) * window.innerWidth + (Math.random() - 0.5) * 30}px`;
    element.style.top = `${(point.y * -0.5 + 0.5) * window.innerHeight}px`;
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

  strikeLightning(impact, color) {
    let from = new THREE.Vector3(impact.x, 32, impact.z);
    for (let i = 1; i <= 5; i++) {
      const wobble = i === 5 ? 0 : 5;
      const to = new THREE.Vector3(
        impact.x + (Math.random() - 0.5) * wobble,
        32 - (27 * i) / 5,
        impact.z + (Math.random() - 0.5) * wobble
      );
      this.flashBeam(from, to, 0.5, i % 2 ? 0xffffff : color, 16);
      from = to;
    }
  }

  addSmoke(position, color) {
    const mesh = new THREE.Mesh(
      sharedSphere(1, 6),
      new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.6, depthWrite: false })
    );
    mesh.position.copy(position);
    mesh.renderOrder = 110;
    this.trails.push({ mesh, life: 28, maxLife: 28, size: 0.8 });
    this.scene.add(mesh);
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
    const mesh = new THREE.Mesh(
      unitCylinder,
      new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.9, depthWrite: false })
    );
    mesh.renderOrder = 100;
    this.placeBeam(mesh, start, end, width);
    return mesh;
  }

  placeBeam(mesh, start, end, width) {
    const direction = new THREE.Vector3().subVectors(end, start);
    mesh.position.copy(start).addScaledVector(direction, 0.5);
    mesh.scale.set(width, direction.length() || 0.01, width);
    mesh.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), direction.normalize());
  }

  flashBeam(start, end, width, color, life) {
    const mesh = this.createBeam(start, end, width, color);
    this.scene.add(mesh);
    this.flashes.push({ mesh, material: mesh.material, life, total: life });
  }

  updateFlashes() {
    this.flashes = this.flashes.filter((flash) => {
      flash.life--;
      flash.material.opacity = 0.9 * (flash.life / flash.total);
      if (flash.life > 0) return true;
      this.removeMesh(flash.mesh);
      return false;
    });
  }

  openCrate() {
    const missing = CRATE_WEAPONS.filter((id) => !this.progress.weapons.includes(id));
    if (missing.length) this.unlockWeapon(missing[Math.floor(Math.random() * missing.length)]);
    else {
      this.addScrap(150);
      this.showNotification('Cápsula: +150 de chatarra', true);
    }
    this.progress.save();
  }

  updateBossHUD(x, z) {
    const boss = this.enemies.find((e) => e.data.boss && e.health > 0 && Math.hypot(e.data.x - x, e.data.z - z) < 120);
    document.getElementById('bossHud').classList.toggle('hidden', !boss);
    if (!boss) return;
    const { CLASSES, DAMAGE_TYPES, ATTACKS } = QFWorld;
    const weak = DAMAGE_TYPES[CLASSES[boss.data.cls].weak];
    this.setText('bossName', boss.name);
    this.setText('bossWeak', `Débil a ${weak.name.toLowerCase()}`);
    document.getElementById('bossWeak').style.color = cssColor(weak.color);
    document.getElementById('bossBar').style.transform = `scaleX(${boss.health / boss.data.maxHp})`;
    const attack = boss.attack && this.tick < boss.attack.until ? ATTACKS[boss.attack.kind] : null;
    document.getElementById('bossAttack').classList.toggle('hidden', !attack);
    if (!attack) return;
    this.setText('attackName', attack.name);
    this.setText('attackTip', attack.tip);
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
    const lists = ['allies', 'trails', 'bullets', 'enemyBullets', 'lanes', 'artifacts', 'mines', 'clouds'];
    [...lists, 'empBursts', 'explosions', 'flashes'].forEach((list) => {
      this[list].forEach((item) => this.removeMesh(item.mesh));
      this[list] = [];
    });
    this.minimapManager.clearWaypoint();
    this.removeWaypointIndicator();
    this.waypointReachedCooldown = 0;
  }
}
const game = new SpaceShooter();
