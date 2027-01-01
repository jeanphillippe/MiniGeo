/*
 * Quantum Frontier: naves en 3D
 * Cada nave es una plantilla de números y colores. La usan el juego y el editor (shipeditor.html): lo que se
 * arma en el editor se ve igual en el juego.
 * Las siete del jugador son de tipo model: su forma está esculpida aparte, en fleet.js, y la plantilla dice cuál es y sus colores.
 * Para agregar una nave: copiar la plantilla desde el editor y pegarla en SHIP_TEMPLATES.
 */

// ---------- Ayudas de color y texturas, también las usa art.js ----------
const cssColor = (color) => `#${color.toString(16).padStart(6, '0')}`;
const color3 = (hex) => new THREE.Color(hex);
const rgba = (hex, alpha) => {
  const { r, g, b } = color3(hex);
  return `rgba(${Math.round(r * 255)},${Math.round(g * 255)},${Math.round(b * 255)},${alpha})`;
};
const textureCache = new Map();
function cached(key, create) {
  if (!textureCache.has(key)) textureCache.set(key, create());
  return textureCache.get(key);
}
function paint(width, height, draw) {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  draw(canvas.getContext('2d'), width, height);
  return new THREE.CanvasTexture(canvas);
}
// Para luces, que se suman al fondo: se pinta sobre negro opaco y no sobre transparente. El resultado es el mismo,
// pero en iPhone los degradés transparentes pierden un color en píxeles sueltos y se ven puntos
const paintLight = (width, height, draw) =>
  paint(width, height, (ctx, w, h) => {
    ctx.fillStyle = '#000';
    ctx.fillRect(0, 0, w, h);
    draw(ctx, w, h);
  });
// Números al azar pero siempre iguales, para que las texturas no cambien entre partidas
function seeded(seed) {
  return () => {
    seed = (seed * 16807) % 2147483647;
    return seed / 2147483647;
  };
}
// Chapas del casco: uniones, tornillos y desgaste, en gris para que el color lo ponga cada nave
const platingTexture = () =>
  cached('plating', () => {
    const texture = paint(512, 512, (ctx, size) => {
      const random = seeded(77);
      ctx.fillStyle = '#dcdcdc';
      ctx.fillRect(0, 0, size, size);
      const split = (x, y, w, h, depth) => {
        if (depth > 0 && (w > 150 || h > 150 || random() < 0.72)) {
          const at = 0.3 + random() * 0.4;
          if (w > h) {
            split(x, y, w * at, h, depth - 1);
            split(x + w * at, y, w * (1 - at), h, depth - 1);
          } else {
            split(x, y, w, h * at, depth - 1);
            split(x, y + h * at, w, h * (1 - at), depth - 1);
          }
          return;
        }
        const tone = Math.round(205 + random() * 50);
        ctx.fillStyle = `rgb(${tone},${tone},${tone})`;
        ctx.fillRect(x, y, w, h);
        ctx.fillStyle = 'rgba(255,255,255,0.75)';
        ctx.fillRect(x + 2, y + 2, w - 4, 2);
        ctx.fillRect(x + 2, y + 2, 2, h - 4);
        ctx.strokeStyle = 'rgba(0,0,0,0.6)';
        ctx.lineWidth = 3;
        ctx.strokeRect(x, y, w, h);
        if (w > 50 && h > 50) {
          ctx.fillStyle = 'rgba(0,0,0,0.45)';
          [
            [10, 10],
            [w - 12, 10],
            [10, h - 12],
            [w - 12, h - 12]
          ].forEach(([a, b]) => ctx.fillRect(x + a, y + b, 4, 4));
          if (random() < 0.3) for (let i = 0; i < 4; i++) ctx.fillRect(x + w * 0.28, y + h * 0.3 + i * 8, w * 0.44, 3);
        }
      };
      split(0, 0, size, size, 6);
      for (let i = 0; i < 240; i++) {
        ctx.fillStyle = random() < 0.65 ? 'rgba(0,0,0,0.10)' : 'rgba(255,255,255,0.16)';
        ctx.fillRect(random() * size, random() * size, 2 + random() * 34, 1 + random() * 5);
      }
    });
    texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
    texture.anisotropy = 4;
    return texture;
  });
// Estela afinada con la cabeza blanca: motores y disparos
const asStrip = (texture) => Object.assign(texture, { isStrip: true }); // tiene largo: ver Eye.strip
const streakTexture = (hex) =>
  cached(`streak/${hex}`, () =>
    asStrip(paintLight(64, 256, (ctx, w, h) => {
      const tail = ctx.createLinearGradient(0, 0, 0, h);
      tail.addColorStop(0, rgba(hex, 0));
      tail.addColorStop(0.1, rgba(hex, 0.95));
      tail.addColorStop(0.45, rgba(hex, 0.5));
      tail.addColorStop(1, rgba(hex, 0));
      ctx.filter = 'blur(3px)';
      ctx.fillStyle = tail;
      ctx.beginPath();
      ctx.moveTo(w / 2, 6);
      ctx.bezierCurveTo(w * 0.98, 30, w * 0.72, h * 0.6, w / 2, h - 6);
      ctx.bezierCurveTo(w * 0.28, h * 0.6, w * 0.02, 30, w / 2, 6);
      ctx.fill();
      ctx.filter = 'none';
      const head = ctx.createRadialGradient(w / 2, 30, 0, w / 2, 30, 26);
      head.addColorStop(0, 'rgba(255,255,255,1)');
      head.addColorStop(0.4, 'rgba(255,255,255,0.75)');
      head.addColorStop(1, rgba(hex, 0));
      ctx.fillStyle = head;
      ctx.fillRect(0, 0, w, 60);
    }))
  );
const glowTexture = () =>
  cached('glow', () =>
    paintLight(128, 128, (ctx, w) => {
      const gradient = ctx.createRadialGradient(w / 2, w / 2, 0, w / 2, w / 2, w / 2);
      [
        [0, 1],
        [0.3, 0.5],
        [0.65, 0.12],
        [1, 0]
      ].forEach(([at, alpha]) => gradient.addColorStop(at, `rgba(255,255,255,${alpha})`));
      ctx.fillStyle = gradient;
      ctx.fillRect(0, 0, w, w);
    })
  );

// ---------- Planos ----------
// Plano acostado de lado 2: lo pintado hacia arriba en la textura queda hacia adelante (+z)
const flatPlane = new THREE.PlaneGeometry(2, 2).rotateX(-Math.PI / 2).rotateY(Math.PI);
// Plano que mira a la cámara del juego, inclinada 45 grados
const facePlane = new THREE.PlaneGeometry(2, 2).rotateX(-Math.PI / 4);
flatPlane.userData.shared = facePlane.userData.shared = true;

// ---------- Vista desde la cabina ----------
// Desde arriba alcanza con dejar los planos quietos. Desde adentro de la nave hay que girarlos hacia los ojos: se hace en el
// momento de dibujar cada uno, sin tocar su posición. La maneja cockpit.js
const Eye = {
  on: false,
  camera: null,
  right: new THREE.Vector3(),
  up: new THREE.Vector3(),
  back: new THREE.Vector3(),
  spot: new THREE.Vector3(),
  set(camera) {
    this.camera = camera;
    camera.matrixWorld.extractBasis(this.right, this.up, this.back);
    this.spot.setFromMatrixPosition(camera.matrixWorld);
  },
  // Cada función recibe la malla que se está por dibujar
  // face: hacia la cámara. facePlane está inclinado 45 grados: se lo endereza
  face(mesh) {
    const { matrixWorld } = mesh;
    const size = mesh.getWorldScale(eyeA).x;
    eyeLean(matrixWorld, Eye.right, Eye.up, Eye.back, size);
  },
  // Soles, atmósferas y agujeros: miran hacia los ojos y crecen de cerca, como el borde de una esfera
  globe(mesh) {
    const { matrixWorld } = mesh;
    const size = mesh.getWorldScale(eyeA).x;
    const { ball } = mesh.userData;
    eyeC.setFromMatrixPosition(matrixWorld);
    const back = eyeA.subVectors(Eye.spot, eyeC);
    const away = Math.max(back.length(), ball * 1.03);
    back.normalize();
    const right = eyeB.crossVectors(Eye.up, back).normalize();
    eyeLean(matrixWorld, right, eyeC.crossVectors(back, right), back, size / Math.sqrt(1 - (ball / away) ** 2));
  },
  // Brillos redondos que desde arriba van acostados
  glow(mesh) {
    const { matrixWorld } = mesh;
    const { x, z } = mesh.getWorldScale(eyeA);
    const { elements: e } = matrixWorld;
    const { right, up, back } = Eye;
    [e[0], e[1], e[2]] = [-right.x * x, -right.y * x, -right.z * x];
    [e[4], e[5], e[6]] = [back.x, back.y, back.z];
    [e[8], e[9], e[10]] = [up.x * z, up.y * z, up.z * z];
  },
  // Tiras: motores, disparos y rayos. Siguen apuntando adonde iban y giran sobre su largo. Una corta vista de punta queda redonda
  strip(mesh) {
    const { matrixWorld } = mesh;
    const { x: wide, z: long } = mesh.getWorldScale(eyeA);
    const { elements: e } = matrixWorld;
    const along = eyeB.set(e[8], e[9], e[10]).normalize();
    const back = eyeA.set(Eye.spot.x - e[12], Eye.spot.y - e[13], Eye.spot.z - e[14]).normalize();
    let length = long;
    if (long < 8) {
      const depth = along.dot(back);
      along.addScaledVector(back, -depth);
      const seen = along.length();
      if (seen < 0.02) along.copy(Eye.up);
      along.normalize();
      length = Math.max(long * seen, wide * 0.9);
    }
    const side = eyeC.crossVectors(back, along).normalize();
    const normal = eyeA.crossVectors(along, side);
    [e[0], e[1], e[2]] = [side.x * wide, side.y * wide, side.z * wide];
    [e[4], e[5], e[6]] = [normal.x, normal.y, normal.z];
    [e[8], e[9], e[10]] = [along.x * length, along.y * length, along.z * length];
  }
};
const [eyeA, eyeB, eyeC] = [0, 1, 2].map(() => new THREE.Vector3());
function eyeLean({ elements: e }, right, up, back, size) {
  const k = Math.SQRT1_2 * size;
  [e[0], e[1], e[2]] = [right.x * size, right.y * size, right.z * size];
  [e[4], e[5], e[6]] = [(up.x + back.x) * k, (up.y + back.y) * k, (up.z + back.z) * k];
  [e[8], e[9], e[10]] = [(back.x - up.x) * k, (back.y - up.y) * k, (back.z - up.z) * k];
}
// kind: face, globe, glow o strip
function turnsToEye(mesh, kind) {
  mesh.onBeforeRender = (renderer, scene, camera) => {
    if (Eye.on && camera === Eye.camera) Eye[kind](mesh);
  };
  return mesh;
}
function createSprite(
  texture,
  size,
  { color = 0xffffff, opacity = 1, additive = false, order = 0, y = 0, face = false, floor = false } = {}
) {
  const mesh = new THREE.Mesh(
    face ? facePlane : flatPlane,
    new THREE.MeshBasicMaterial({
      map: texture,
      color,
      opacity,
      transparent: true,
      depthWrite: false,
      // Suma la luz sin tocar la transparencia, que importa en las vistas previas de las naves
      ...(additive && {
        blending: THREE.CustomBlending,
        blendSrc: THREE.SrcAlphaFactor,
        blendDst: THREE.OneFactor,
        blendSrcAlpha: THREE.ZeroFactor,
        blendDstAlpha: THREE.OneFactor
      })
    })
  );
  if (typeof size === 'number') mesh.scale.setScalar(size / 2);
  else mesh.scale.set(size[0] / 2, 1, size[1] / 2);
  mesh.position.y = y;
  mesh.renderOrder = order;
  if (!floor) turnsToEye(mesh, face ? 'face' : texture.isStrip ? 'strip' : 'glow'); // floor: queda acostado también desde la cabina
  return mesh;
}

// El erizo: un cuerpo redondo con púas largas alrededor. Fue la primera nave de los blobs
const HEDGEHOG = {
  type: 'tie',
  cockpit: 'sphere',
  cockpitScale: 1.9,
  panelCount: 7,
  panelShape: 'circle',
  panelSize: 0.75,
  panelDist: 1.75,
  panelThick: 1.1,
  panelRotX: 90,
  hasStruts: false,
  core: 1.15,
  spikes: 9,
  spikeLength: 1.5,
  spikeDist: 1.5,
  primaryColor: 0x1c0f2e,
  secondaryColor: 0x3d1d6a,
  accentColor: 0xb45cff,
  cockpitColor: 0xe2b0ff
};
const ION_HEDGEHOG = { ...HEDGEHOG, primaryColor: 0xeaf4ff, secondaryColor: 0x1f4a9a, accentColor: 0x5cd0ff, cockpitColor: 0x9af0ff };

// ---------- Plantillas ----------
// Lo que una plantilla no dice toma estos valores
const SHIP_DEFAULTS = {
  type: 'classic',
  scale: 1,
  // classic: fuselaje, alas, motores
  body: 'hull', // hull, box u organic
  bodyWidth: 2,
  bodyHeight: 0.8,
  bodyLength: 4,
  nose: 0.6, // 0 roma, 1 en punta
  hasWings: true,
  wingSpan: 5,
  wingThick: 0.2,
  wingPos: -1,
  wingLength: 1.8,
  wingSweep: 0.9,
  wingTip: 0.45,
  wingRotY: 0,
  wingDihedral: 0,
  wingGlass: false,
  fins: 0,
  finSize: 1,
  guns: 0,
  engineCount: 1,
  engineSize: 0.4,
  enginePosZ: -2,
  engineSpacing: 1,
  tanks: 0, // depósitos cilíndricos por lado
  tankSize: 0.9,
  tankLength: 5,
  hasCockpit: true,
  cockpit: 'sphere',
  cockpitScale: 0.6,
  cockpitY: 0.3,
  cockpitZ: 0.6,
  // tie: cabina con paneles alrededor
  panelCount: 2,
  panelShape: 'hexagon',
  panelSize: 2,
  panelDist: 2.5,
  panelThick: 0.1,
  panelY: 0,
  panelZ: 0,
  panelRotX: 0,
  panelRotY: 0,
  panelAngle: 0,
  hasStruts: true,
  strutType: 'cylinder',
  strutThick: 0.12,
  strutCount: 1,
  strutAngle: 90,
  // módulos, para cualquier tipo
  ring: 0, // radio del anillo, 0 = sin anillo
  ringThick: 0.3,
  ringPods: 0,
  spikes: 0,
  spikeLength: 1.5,
  spikeDist: 1.5,
  turrets: 0,
  turretDist: 2.5,
  core: 0, // tamaño del núcleo luminoso
  primaryColor: 0x3a7bd5,
  secondaryColor: 0x39424f,
  accentColor: 0x6ad0ff,
  cockpitColor: 0x20384a,
  trimColor: 0xe8ecf2, // solo en las esculpidas: franjas y flejes
  // model: cuál de las naves de fleet.js
  model: 'fighter'
};
// Las naves del jugador
const SHIP_TEMPLATES = {
  player: {
    type: 'model',
    model: 'player',
    scale: 0.98,
    primaryColor: 0x2c62f0,
    secondaryColor: 0x33405c,
    trimColor: 0xeaf1ff,
    accentColor: 0x70b4ff,
    cockpitColor: 0xff4757
  },
  fighter: {
    type: 'model',
    model: 'fighter',
    scale: 0.94,
    primaryColor: 0xe0241a,
    secondaryColor: 0x343843,
    trimColor: 0xfff2dc,
    accentColor: 0xffd23e,
    cockpitColor: 0x2b4664
  },
  interceptor: {
    type: 'model',
    model: 'interceptor',
    scale: 1.02,
    primaryColor: 0x9a4ff0,
    secondaryColor: 0x33234e,
    trimColor: 0xe6d6ff,
    accentColor: 0xff4f9a,
    cockpitColor: 0xff7ab8
  },
  heavy: {
    type: 'model',
    model: 'heavy',
    scale: 1.05,
    primaryColor: 0x9c3f2c,
    secondaryColor: 0x4a4d54,
    trimColor: 0xcf9142,
    accentColor: 0xff9a3a,
    cockpitColor: 0xffb02e
  },
  scout: {
    type: 'model',
    model: 'scout',
    scale: 0.98,
    primaryColor: 0xf2ead8,
    secondaryColor: 0x6a3fe0,
    trimColor: 0xff8a2a,
    accentColor: 0xffa04a,
    cockpitColor: 0xff9f1a
  },
  purplediamond: {
    type: 'model',
    model: 'purplediamond',
    scale: 0.92,
    primaryColor: 0xe6ecff,
    secondaryColor: 0xb98cff,
    trimColor: 0xffffff,
    accentColor: 0x3fe6f5,
    cockpitColor: 0x7af4ff
  },
  doradito: {
    type: 'model',
    model: 'doradito',
    scale: 1,
    primaryColor: 0xff9e14,
    secondaryColor: 0x8a4416,
    trimColor: 0xffd29a,
    accentColor: 0xffe07a,
    cockpitColor: 0xff7a1a
  }
};
// Los moldes: las primeras naves del juego. De aquí salen la guardia de Helios, la patrulla, Rhea, la nave VIP y varios jefes
const HULLS = {
  player: {
    type: 'tie',
    scale: 1.15,
    cockpit: 'octahedron',
    cockpitScale: 1.5,
    panelCount: 2,
    panelShape: 'diamond',
    panelSize: 4,
    panelDist: 2.2,
    panelY: 0.2,
    panelZ: 0.1,
    panelRotX: -50,
    strutType: 'hexagonal',
    strutThick: 0.19,
    strutAngle: -90,
    primaryColor: 0x4a55ff,
    secondaryColor: 0x3a4458,
    accentColor: 0x70a1ff,
    cockpitColor: 0xff4757
  },
  fighter: {
    scale: 1,
    bodyWidth: 1.9,
    bodyHeight: 1.1,
    bodyLength: 5.4,
    nose: 0.75,
    wingSpan: 6.4,
    wingThick: 0.28,
    wingPos: -0.7,
    wingLength: 2.6,
    wingSweep: 1.3,
    guns: 2,
    fins: 2,
    finSize: 1.1,
    engineCount: 2,
    engineSize: 0.48,
    enginePosZ: -2.7,
    engineSpacing: 0.55,
    cockpitScale: 0.62,
    cockpitY: 0.42,
    cockpitZ: 0.7,
    primaryColor: 0xe0261a,
    secondaryColor: 0x8a1712,
    accentColor: 0xffd23e,
    cockpitColor: 0x2b3846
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
    panelRotX: 5,
    panelRotY: -90,
    panelAngle: 90,
    strutThick: 0.14,
    strutAngle: 90,
    primaryColor: 0xa060e0,
    secondaryColor: 0x4a3560,
    accentColor: 0xff5a7a,
    cockpitColor: 0x2a4a5a
  },
  heavy: {
    scale: 1.15,
    bodyWidth: 3,
    bodyHeight: 1.5,
    bodyLength: 5.6,
    nose: 0.35,
    wingSpan: 6.6,
    wingThick: 0.6,
    wingPos: -0.4,
    wingLength: 3.2,
    wingSweep: 0.2,
    wingTip: 0.85,
    guns: 4,
    engineCount: 4,
    engineSize: 0.5,
    enginePosZ: -2.8,
    engineSpacing: 1.05,
    cockpitScale: 0.7,
    cockpitY: 0.55,
    cockpitZ: 1.3,
    primaryColor: 0x2eb86a,
    secondaryColor: 0x2c6a9a,
    accentColor: 0x7bed9f,
    cockpitColor: 0xff5252
  },
  scout: {
    scale: 1,
    bodyWidth: 1.8,
    bodyHeight: 1.1,
    bodyLength: 6.4,
    nose: 0.9,
    wingSpan: 8,
    wingThick: 0.22,
    wingPos: -0.6,
    wingLength: 2.8,
    wingSweep: 2.2,
    wingTip: 0.3,
    fins: 1,
    finSize: 1.4,
    engineCount: 2,
    engineSize: 0.6,
    enginePosZ: -2.6,
    engineSpacing: 1.1,
    cockpitScale: 0.65,
    cockpitY: 0.4,
    cockpitZ: 1,
    primaryColor: 0x7038e8,
    secondaryColor: 0x4a1f96,
    accentColor: 0xff9f43,
    cockpitColor: 0xe98d0c
  },
  purplediamond: {
    type: 'tie',
    scale: 1.5,
    cockpit: 'octahedron',
    cockpitScale: 2,
    panelCount: 2,
    panelShape: 'triangle',
    panelSize: 1.7,
    panelDist: 2.7,
    panelThick: 0.5,
    panelZ: 0.1,
    panelRotX: 35,
    panelRotY: 5,
    hasStruts: false,
    primaryColor: 0x6a32e0,
    secondaryColor: 0xfeca57,
    accentColor: 0xff8af0,
    cockpitColor: 0x8a4aff
  },
  doradito: {
    type: 'tie',
    scale: 0.62,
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
    strutType: 'box',
    strutThick: 0.29,
    strutCount: 2,
    strutAngle: -40,
    primaryColor: 0xff9f2a,
    secondaryColor: 0xc4502a,
    accentColor: 0xffe07a,
    cockpitColor: 0xffc040
  }
};
// Guardia de Helios: los moldes en gris oxidado
const MERCENARY = { primaryColor: 0x8c6a5c, secondaryColor: 0x3c3a3c, accentColor: 0xff4a2a, cockpitColor: 0x5a1c14 };
// Guardias de los demás sistemas, una por clase. En Vharok dependen del bando: ion y sarn
const ENEMY_TEMPLATES = {
  nyx: {
    light: {
      name: 'Zumbador',
      body: 'organic',
      scale: 1,
      bodyWidth: 1.7,
      bodyHeight: 1.4,
      bodyLength: 5,
      wingSpan: 7.4,
      wingThick: 0.06,
      wingPos: 0.3,
      wingLength: 1.5,
      wingSweep: 1.2,
      wingTip: 0.7,
      wingRotY: 0,
      wingGlass: true,
      engineCount: 0,
      spikes: 6,
      spikeLength: 1.3,
      spikeDist: 0.5,
      cockpitScale: 0.5,
      cockpitY: 0.35,
      cockpitZ: 2,
      primaryColor: 0xe04aa0,
      secondaryColor: 0x6a2060,
      accentColor: 0xe8ff6a,
      cockpitColor: 0xd8ff4a
    },
    shielded: {
      name: 'Medusa',
      type: 'tie',
      scale: 0.95,
      cockpit: 'sphere',
      cockpitScale: 2.2,
      panelCount: 6,
      panelShape: 'triangle',
      panelSize: 0.9,
      panelDist: 2.6,
      panelRotX: 60,
      hasStruts: false,
      ring: 2.3,
      ringThick: 0.28,
      core: 0.9,
      primaryColor: 0x2fb0d8,
      secondaryColor: 0x175a80,
      accentColor: 0x7affff,
      cockpitColor: 0x39c8e8
    },
    armored: {
      name: 'Escarabajo',
      body: 'organic',
      scale: 1.15,
      bodyWidth: 3.6,
      bodyHeight: 2,
      bodyLength: 5.4,
      hasWings: false,
      engineCount: 0,
      spikes: 6,
      spikeLength: 2.2,
      spikeDist: 1.5,
      guns: 2,
      cockpitScale: 0.6,
      cockpitY: 0.3,
      cockpitZ: 2.2,
      primaryColor: 0x9aba2a,
      secondaryColor: 0x4a4416,
      accentColor: 0xffe04a,
      cockpitColor: 0xff5a2a
    }
  },
  keth: {
    light: {
      name: 'Dardo de bronce',
      scale: 1,
      bodyWidth: 1.4,
      bodyHeight: 0.9,
      bodyLength: 5,
      nose: 1,
      wingSpan: 5.4,
      wingThick: 0.35,
      wingPos: -0.2,
      wingLength: 2.4,
      wingSweep: -1.6,
      wingTip: 0.2,
      engineSize: 0.6,
      enginePosZ: -2.5,
      hasCockpit: false,
      core: 0.55,
      primaryColor: 0xd0a050,
      secondaryColor: 0x4a4038,
      accentColor: 0xffc84a,
      cockpitColor: 0xff5a2a
    },
    shielded: {
      name: 'Centinela de piedra',
      type: 'tie',
      scale: 0.9,
      cockpit: 'octahedron',
      cockpitScale: 1.6,
      panelCount: 4,
      panelShape: 'diamond',
      panelSize: 1.7,
      panelDist: 3.2,
      panelRotX: 90,
      panelRotY: 0,
      hasStruts: false,
      ring: 2.5,
      ringThick: 0.3,
      ringPods: 4,
      core: 0.7,
      primaryColor: 0xb0a68e,
      secondaryColor: 0x4c4a50,
      accentColor: 0x5affe0,
      cockpitColor: 0x5affe0
    },
    armored: {
      name: 'Ariete',
      scale: 1.15,
      body: 'box',
      bodyWidth: 3.6,
      bodyHeight: 1.5,
      bodyLength: 4.6,
      wingSpan: 6.4,
      wingThick: 1,
      wingPos: 0.3,
      wingLength: 2.6,
      wingSweep: 0,
      wingTip: 1,
      guns: 4,
      engineCount: 2,
      engineSize: 0.7,
      enginePosZ: -2.4,
      engineSpacing: 1,
      cockpitScale: 0.7,
      cockpitY: 0.6,
      cockpitZ: 0.4,
      primaryColor: 0xb85a38,
      secondaryColor: 0x3a3436,
      accentColor: 0xff8a2a,
      cockpitColor: 0xffb03a
    }
  }
};
const restyle = (base, changes) => ({ ...base, ...changes });
Object.assign(ENEMY_TEMPLATES, {
  // Lyra: cristal rosa y agujas
  lyra: {
    light: restyle(ENEMY_TEMPLATES.keth.light, {
      name: 'Aguja',
      bodyLength: 6.4,
      bodyWidth: 1.1,
      wingSpan: 4.2,
      wingSweep: 1.8,
      spikes: 4,
      spikeLength: 1.6,
      spikeDist: 0.5,
      primaryColor: 0xff9ad0,
      secondaryColor: 0x7a2c62,
      accentColor: 0xffe0f4,
      cockpitColor: 0xffffff
    }),
    shielded: restyle(ENEMY_TEMPLATES.keth.shielded, {
      name: 'Prisma',
      cockpitScale: 1.9,
      panelCount: 3,
      panelSize: 2,
      panelRotX: 70,
      ringPods: 0,
      primaryColor: 0xf0b8e8,
      secondaryColor: 0x5a3078,
      accentColor: 0x8affe8,
      cockpitColor: 0xff7ac8
    }),
    armored: restyle(ENEMY_TEMPLATES.nyx.armored, {
      name: 'Geoda',
      spikes: 9,
      spikeLength: 2.6,
      guns: 0,
      turrets: 2,
      turretDist: 1.2,
      primaryColor: 0x8a4a80,
      secondaryColor: 0xff9ad8,
      accentColor: 0xff7ac0,
      cockpitColor: 0xffd0f0
    })
  },
  // Vesper: laboratorio, blanco y violeta
  vesper: {
    light: restyle(HULLS.scout, {
      name: 'Bisturí',
      primaryColor: 0xe6dcff,
      secondaryColor: 0x6a4ab0,
      accentColor: 0xc49aff,
      cockpitColor: 0x2a1a4a
    }),
    shielded: restyle(ENEMY_TEMPLATES.nyx.shielded, {
      name: 'Ampolla',
      panelCount: 4,
      panelShape: 'circle',
      panelSize: 1.2,
      primaryColor: 0xd8c8ff,
      secondaryColor: 0x54388c,
      accentColor: 0xb48aff,
      cockpitColor: 0xe8d8ff
    }),
    armored: restyle(ENEMY_TEMPLATES.keth.armored, {
      name: 'Autoclave',
      primaryColor: 0xb8b0cc,
      secondaryColor: 0x4a3c66,
      accentColor: 0xd09aff,
      cockpitColor: 0x9a6aff
    })
  },
  // Dominio Ion: placas blancas, anillos y luz celeste
  // Las vuela la IA: el erizo de los primeros blobs, en los colores del Dominio. Cada clase con su silueta
  ion: {
    light: {
      ...ION_HEDGEHOG,
      name: 'Chispa Ion',
      scale: 0.62,
      panelCount: 5,
      spikes: 5
    },
    shielded: {
      ...ION_HEDGEHOG,
      name: 'Custodio Ion',
      scale: 0.72,
      ring: 2.9,
      ringThick: 0.24,
      ringPods: 8,
      primaryColor: 0xe4f0ff,
      accentColor: 0x6ae0ff
    },
    armored: {
      ...ION_HEDGEHOG,
      name: 'Batería Ion',
      scale: 0.8,
      cockpit: 'dodecahedron',
      cockpitScale: 2.3,
      core: 1.5,
      spikes: 12,
      turrets: 4,
      turretDist: 1.7,
      primaryColor: 0xb4c8e4,
      secondaryColor: 0x1c3c80,
      accentColor: 0x4ab8ff
    }
  },
  // Enjambre Sarn: caparazones oscuros, púas y luz ácida
  sarn: {
    light: { type: 'model', model: 'sarnWasp', name: 'Avispa Sarn', scale: 0.84, primaryColor: 0x2c3012, secondaryColor: 0xe8b41c, trimColor: 0xe0a040, accentColor: 0xb8ff3a, cockpitColor: 0xff8a2a },
    shielded: { type: 'model', model: 'sarnDrone', name: 'Zángano Sarn', scale: 0.86, primaryColor: 0x3a3212, secondaryColor: 0xe09a1c, trimColor: 0xffce6a, accentColor: 0xa8ff2a, cockpitColor: 0xffb03a },
    armored: { type: 'model', model: 'sarnBeetle', name: 'Coraza Sarn', scale: 0.84, primaryColor: 0x24421e, secondaryColor: 0x6a8a26, trimColor: 0xb8924a, accentColor: 0xc8ff3a, cockpitColor: 0xff7a2a }
  }
});
// Jefes. Se dibujan 2,8 veces más grandes, y los superjefes 5
const TANKER_SHAPE = {
  // Proa afinada y depósitos redondos a los costados: con alas rectas parecía un avión sin terminar
  nose: 0.55,
  bodyWidth: 2.6,
  bodyHeight: 1.8,
  bodyLength: 10,
  hasWings: false,
  wingPos: 1.6,
  wingLength: 3,
  tanks: 2,
  tankSize: 0.82,
  tankLength: 5.6,
  guns: 4,
  fins: 2,
  finSize: 1.1,
  engineCount: 4,
  engineSize: 0.7,
  enginePosZ: -5,
  engineSpacing: 1.1,
  cockpitScale: 0.8,
  cockpitY: 0.8,
  cockpitZ: 2.2,
  turrets: 6,
  turretDist: 2.3,
  primaryColor: 0x6f8a3a,
  secondaryColor: 0x3a4430,
  accentColor: 0xd8ff5a,
  cockpitColor: 0xf0ffa0
};
const BOSS_TEMPLATES = {
  'Capataz Oxidado': {
    type: 'tie',
    cockpit: 'cylinder',
    cockpitScale: 1.5,
    panelCount: 8,
    panelShape: 'square',
    panelSize: 1.1,
    panelDist: 2.7,
    panelThick: 0.4,
    panelRotX: 60,
    ring: 2.7,
    ringThick: 0.5,
    turrets: 8,
    turretDist: 3.4,
    core: 0.8,
    primaryColor: 0xa06a40,
    secondaryColor: 0x55504a,
    accentColor: 0xff8a3a,
    cockpitColor: 0x6a5a48
  },
  'Comandante Mercenario': {
    bodyWidth: 2,
    bodyHeight: 1.4,
    bodyLength: 8.6,
    nose: 0.9,
    wingSpan: 7.4,
    wingThick: 0.5,
    wingPos: -1.8,
    wingLength: 3.6,
    wingSweep: 1.4,
    wingTip: 0.6,
    guns: 4,
    fins: 2,
    finSize: 1.5,
    engineCount: 4,
    engineSize: 0.5,
    enginePosZ: -4.3,
    engineSpacing: 0.8,
    cockpitScale: 0.7,
    cockpitY: 0.7,
    cockpitZ: -0.2,
    turrets: 2,
    turretDist: 1.6,
    primaryColor: 0x8590a4,
    secondaryColor: 0xb03a34,
    accentColor: 0x5ac8ff,
    cockpitColor: 0x3aa0d0
  },
  'Centinela de Hielo': {
    type: 'tie',
    cockpit: 'dodecahedron',
    cockpitScale: 1.6,
    panelCount: 6,
    panelShape: 'diamond',
    panelSize: 2.4,
    panelDist: 2.6,
    panelThick: 0.3,
    panelRotX: 90,
    hasStruts: false,
    spikes: 6,
    spikeLength: 3,
    spikeDist: 1.4,
    core: 0.9,
    primaryColor: 0x9ad8ff,
    secondaryColor: 0xe4f8ff,
    accentColor: 0x9ff0ff,
    cockpitColor: 0x5ab0f0
  },
  'Guardián de la Forja': {
    type: 'tie',
    cockpit: 'dodecahedron',
    cockpitScale: 2,
    panelCount: 7,
    panelShape: 'square',
    panelSize: 1.6,
    panelDist: 2.8,
    panelThick: 0.9,
    panelRotX: 75,
    panelRotY: 8,
    hasStruts: false,
    ring: 2,
    ringThick: 0.35,
    core: 1.6,
    primaryColor: 0x5a4440,
    secondaryColor: 0x2e2220,
    accentColor: 0xff6a10,
    cockpitColor: 0xff7a1a
  },
  'Cazador de las Dunas': {
    body: 'organic',
    bodyWidth: 2.8,
    bodyHeight: 1.6,
    bodyLength: 7,
    hasWings: true,
    wingSpan: 6.6,
    wingThick: 0.5,
    wingPos: 1.8,
    wingLength: 1.4,
    wingSweep: -2.2,
    wingTip: 0.4,
    engineCount: 1,
    engineSize: 0.6,
    enginePosZ: -3.6,
    spikes: 6,
    spikeLength: 2.4,
    spikeDist: 1.2,
    cockpitScale: 0.7,
    cockpitY: 0.4,
    cockpitZ: 2.8,
    primaryColor: 0xf0b03a,
    secondaryColor: 0xa0602a,
    accentColor: 0xff5a2a,
    cockpitColor: 0xff4a2a
  },
  'Señor de la Tormenta': {
    type: 'tie',
    cockpit: 'sphere',
    cockpitScale: 1.3,
    panelCount: 8,
    panelShape: 'hexagon',
    panelSize: 1.15,
    panelDist: 3.1,
    panelThick: 0.3,
    panelRotX: 22,
    hasStruts: false,
    ring: 2,
    ringThick: 0.22,
    ringPods: 8,
    core: 1.7,
    primaryColor: 0x7a52e0,
    secondaryColor: 0x3a2c70,
    accentColor: 0xd08aff,
    cockpitColor: 0xc08aff
  },
  'Tejedora de Esporas': {
    type: 'tie',
    cockpit: 'sphere',
    cockpitScale: 1.2,
    panelCount: 7,
    panelShape: 'circle',
    panelSize: 3.4,
    panelDist: 2.4,
    panelThick: 0.15,
    panelRotX: 16,
    hasStruts: false,
    spikes: 10,
    spikeLength: 1.4,
    spikeDist: 0.9,
    core: 1,
    primaryColor: 0xf05aa8,
    secondaryColor: 0xffa8d0,
    accentColor: 0xd8ff6a,
    cockpitColor: 0x4ac8b0
  },
  'Coloso de Ocre': {
    body: 'organic',
    bodyWidth: 5,
    bodyHeight: 2.6,
    bodyLength: 7,
    hasWings: false,
    engineCount: 0,
    spikes: 6,
    spikeLength: 3,
    spikeDist: 2,
    turrets: 4,
    turretDist: 1.8,
    cockpitScale: 0.8,
    cockpitY: 0.4,
    cockpitZ: 3,
    primaryColor: 0xe09a34,
    secondaryColor: 0x7a4a18,
    accentColor: 0xffe04a,
    cockpitColor: 0xff3a1a
  },
  'Madre del Nido': {
    body: 'organic',
    bodyWidth: 2.4,
    bodyHeight: 2,
    bodyLength: 7.6,
    wingSpan: 9.6,
    wingThick: 0.08,
    wingPos: 0.6,
    wingLength: 2.4,
    wingSweep: 1.4,
    wingTip: 0.8,
    wingGlass: true,
    engineCount: 0,
    spikes: 6,
    spikeLength: 1.8,
    spikeDist: 0.6,
    cockpitScale: 0.75,
    cockpitY: 0.3,
    cockpitZ: 3,
    core: 0.6,
    primaryColor: 0xf0803a,
    secondaryColor: 0x6a1a2a,
    accentColor: 0xffd04a,
    cockpitColor: 0xc8ff4a
  },
  'Vigía del Abismo': {
    bodyWidth: 3,
    bodyHeight: 1.2,
    bodyLength: 5,
    nose: 0.5,
    wingSpan: 9.6,
    wingThick: 0.7,
    wingPos: 0,
    wingLength: 4,
    wingSweep: 1.8,
    wingTip: 0.1,
    engineCount: 1,
    engineSize: 0.5,
    enginePosZ: -2.6,
    cockpitScale: 1.1,
    cockpitY: 0.4,
    cockpitZ: 0.2,
    core: 1,
    fins: 1,
    finSize: 1.4,
    primaryColor: 0x2f86d0,
    secondaryColor: 0x16508a,
    accentColor: 0x5affff,
    cockpitColor: 0x3ad0ff
  },
  'Contramaestre Keth': {
    body: 'box',
    bodyWidth: 4,
    bodyHeight: 2,
    bodyLength: 5,
    wingSpan: 7.6,
    wingThick: 1.4,
    wingPos: 0.4,
    wingLength: 3,
    wingSweep: -0.6,
    wingTip: 0.8,
    guns: 4,
    engineCount: 4,
    engineSize: 0.65,
    enginePosZ: -2.6,
    engineSpacing: 1.3,
    cockpitScale: 0.9,
    cockpitY: 0.9,
    cockpitZ: 0.6,
    ring: 1.7,
    ringThick: 0.25,
    turrets: 4,
    turretDist: 2.2,
    primaryColor: 0xe0a530,
    secondaryColor: 0x5a5e5a,
    accentColor: 0xffb84a,
    cockpitColor: 0xff9a3a
  },
  'Portadora del Faro': {
    type: 'tie',
    cockpit: 'octahedron',
    cockpitScale: 2.6,
    panelCount: 4,
    panelShape: 'square',
    panelSize: 2,
    panelDist: 3,
    panelThick: 0.6,
    panelRotX: 40,
    hasStruts: true,
    strutThick: 0.3,
    spikes: 4,
    spikeLength: 2,
    spikeDist: 2.8,
    core: 1.2,
    primaryColor: 0xe0cf9a,
    secondaryColor: 0x8f8262,
    accentColor: 0x5affe0,
    cockpitColor: 0xe8dcb0
  },
  Arquitecto: {
    type: 'tie',
    cockpit: 'dodecahedron',
    cockpitScale: 1.5,
    panelCount: 5,
    panelShape: 'triangle',
    panelSize: 1.3,
    panelDist: 3.2,
    panelThick: 0.6,
    panelRotX: 80,
    hasStruts: true,
    ring: 2.4,
    ringThick: 0.32,
    ringPods: 10,
    core: 1.2,
    primaryColor: 0x5aa888,
    secondaryColor: 0x2a443c,
    accentColor: 0x6affa0,
    cockpitColor: 0x8ac0a4
  },
  'Almirante Draxis': {
    bodyWidth: 2.8,
    bodyHeight: 1.8,
    bodyLength: 9.4,
    nose: 0.8,
    wingSpan: 9,
    wingThick: 0.7,
    wingPos: -2,
    wingLength: 4.4,
    wingSweep: 1,
    wingTip: 0.7,
    guns: 4,
    fins: 2,
    finSize: 1.9,
    engineCount: 6,
    engineSize: 0.6,
    enginePosZ: -4.7,
    engineSpacing: 1.3,
    cockpitScale: 0.9,
    cockpitY: 0.9,
    cockpitZ: -0.6,
    turrets: 6,
    turretDist: 2.2,
    core: 0,
    primaryColor: 0x746a70,
    secondaryColor: 0xc02a22,
    accentColor: 0xff4a2a,
    cockpitColor: 0xffb03a
  }
};
const ION_COLORS = { primaryColor: 0xeef6ff, secondaryColor: 0x2450b0, accentColor: 0x5cd4ff, cockpitColor: 0x9af4ff };
const variant = (name, changes) => ({ ...BOSS_TEMPLATES[name], ...changes });
Object.assign(BOSS_TEMPLATES, {
  'Farera Coral': variant('Portadora del Faro', {
    panelCount: 6,
    panelShape: 'triangle',
    panelSize: 1.5,
    spikes: 6,
    spikeLength: 3,
    primaryColor: 0xff9ac8,
    secondaryColor: 0x8a2c66,
    accentColor: 0x7affea,
    cockpitColor: 0xffe0f0
  }),
  'Eco Mayor': variant('Centinela de Hielo', {
    ring: 3.4,
    ringThick: 0.3,
    ringPods: 7,
    spikes: 7,
    primaryColor: 0xe88ad8,
    secondaryColor: 0xffd8f4,
    accentColor: 0xff8ad0,
    cockpitColor: 0xc060ff
  }),
  'Cartógrafo de Vidrio': variant('Señor de la Tormenta', {
    panelShape: 'diamond',
    panelSize: 1.7,
    panelRotX: 50,
    primaryColor: 0xf8c0e8,
    secondaryColor: 0x9a4a90,
    accentColor: 0xffffff,
    cockpitColor: 0xff9ae0
  }),
  'Custodio de Castra': variant('Contramaestre Keth', {
    primaryColor: 0xcfc4ea,
    secondaryColor: 0x4c3a78,
    accentColor: 0xb88aff,
    cockpitColor: 0xe8dcff
  }),
  'Doctora Nimbra': variant('Tejedora de Esporas', {
    panelCount: 5,
    panelSize: 2.6,
    ring: 3.2,
    ringThick: 0.25,
    primaryColor: 0xeae2ff,
    secondaryColor: 0x8a6ad0,
    accentColor: 0xd0a0ff,
    cockpitColor: 0x9a5aff
  }),
  // La misma silueta que la nave de R.
  // Una nave de entrenamiento: naranja, con aletas grandes para que los alumnos la sigan
  'Instructor Varo': {
    ...HULLS.scout,
    scale: 0.9,
    wingSpan: 7,
    wingSweep: 0.6,
    fins: 3,
    finSize: 2,
    guns: 4,
    ring: 1.7,
    ringThick: 0.2,
    primaryColor: 0xe8792a,
    secondaryColor: 0xf2e6d0,
    accentColor: 0xffd23e,
    cockpitColor: 0x2b3846
  },
  // Tankers: un casco largo con depósitos a los costados y torretas arriba
  Tanker: TANKER_SHAPE,
  'Tanker blindado': { ...TANKER_SHAPE, turrets: 8, guns: 6, primaryColor: 0xa8662c, secondaryColor: 0x4a4038, accentColor: 0xffa63a, cockpitColor: 0xffd06a },
  'Tanker de guerra': { ...TANKER_SHAPE, turrets: 10, guns: 8, fins: 4, primaryColor: 0x5a6472, secondaryColor: 0x2a2f3a, accentColor: 0xff4a6a, cockpitColor: 0xff8aa0 },
  // El erizo: la primera nave de los blobs, que ahora son células (ver createCell). De aquí salen las naves
  // que vuela la IA: la última darkship (IA_SHIP, en missions.js) y la guardia del Dominio Ion
  Blob: HEDGEHOG,
  'Heraldo Ion': variant('Comandante Mercenario', { ...ION_COLORS, ring: 2.4, ringThick: 0.25, core: 0.7 }),
  'Rastrero Sarn': { type: 'model', model: 'sarnCrawler', scale: 0.92, primaryColor: 0x40260f, secondaryColor: 0x9a7a1e, trimColor: 0xd0a050, accentColor: 0xb4ff2e, cockpitColor: 0xff6a2a },
  'Carcelera Galvan': variant('Arquitecto', { ...ION_COLORS, panelCount: 8, panelShape: 'square', panelSize: 1 }),
  'Nodriza Bilis': { type: 'model', model: 'sarnNurse', scale: 0.86, primaryColor: 0x5a5a26, secondaryColor: 0xc8b866, trimColor: 0xf0e0a0, accentColor: 0xbaff4a, cockpitColor: 0xffc04a },
  'Arconte Ion': {
    type: 'tie',
    cockpit: 'dodecahedron',
    cockpitScale: 1.7,
    panelCount: 8,
    panelShape: 'triangle',
    panelSize: 1.5,
    panelDist: 3.4,
    panelThick: 0.4,
    panelRotX: 35,
    hasStruts: true,
    strutThick: 0.2,
    ring: 2.5,
    ringThick: 0.28,
    ringPods: 12,
    turrets: 8,
    turretDist: 2.6,
    core: 1.9,
    ...ION_COLORS
  },
  'Reina Sarn': { type: 'model', model: 'sarnQueen', scale: 0.72, primaryColor: 0x241c26, secondaryColor: 0x7a5414, trimColor: 0xffbc3a, accentColor: 0xb4ff2e, cockpitColor: 0xff5a2a }
});
const BOSS_SCALE = 2.8;
const TITAN_SCALE = 5;
const TANKER_SCALE = 3.5;
const BLOB_SCALE = 1.7;
// Naves de la patrulla de la estación, en el orden de PATROL (world.js): blanco y verde agua, como la zona segura
const PATROL_COLORS = { primaryColor: 0xe8eef4, secondaryColor: 0x1f7a68, accentColor: 0x3dffc0, cockpitColor: 0x0e3a40 };
const PATROL_TEMPLATES = [
  { ...HULLS.interceptor, ...PATROL_COLORS },
  { ...HULLS.heavy, ...PATROL_COLORS, scale: (HULLS.heavy.scale || 1) * 1.35, turrets: 2 },
  { ...HULLS.scout, ...PATROL_COLORS }
];

// ---------- Construcción ----------
// Junta las piezas de una nave en una malla por material: muchas piezas, pocas órdenes de dibujo
function mergeParts(parts) {
  const positions = [];
  const normals = [];
  const ranges = []; // dónde empieza y termina cada pieza, para poder arrancarla (ver ShipFactory.tear), y de qué pata es
  parts.forEach((geometry) => {
    const flat = geometry.index ? geometry.toNonIndexed() : geometry;
    ranges.push([positions.length, positions.length + flat.attributes.position.array.length, geometry.userData.chain]);
    positions.push(...flat.attributes.position.array);
    normals.push(...flat.attributes.normal.array);
  });
  // Las chapas se proyectan según hacia dónde mira cada cara: mismo tamaño en todas las piezas
  const uvs = [];
  for (let i = 0; i < positions.length; i += 9) {
    const n = [0, 1, 2].map((axis) => Math.abs(normals[i + axis] + normals[i + 3 + axis] + normals[i + 6 + axis]));
    const axis = n.indexOf(Math.max(...n));
    for (let v = 0; v < 9; v += 3) {
      const [x, y, z] = [positions[i + v], positions[i + v + 1], positions[i + v + 2]];
      uvs.push(...(axis === 0 ? [z * 0.12, y * 0.12] : axis === 1 ? [x * 0.12, z * 0.12] : [x * 0.12, y * 0.12]));
    }
  }
  const merged = new THREE.BufferGeometry();
  merged.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  merged.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3));
  merged.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  merged.userData.shared = true;
  merged.userData.ranges = ranges;
  return merged;
}
// Caras a partir de anillos de puntos, con aristas marcadas
function loft(rings) {
  const positions = [];
  const quad = (a, b, c, d) => positions.push(...a, ...b, ...c, ...a, ...c, ...d);
  for (let r = 1; r < rings.length; r++) {
    const [back, front] = [rings[r - 1], rings[r]];
    back.forEach((point, i) => {
      const next = (i + 1) % back.length;
      quad(point, back[next], front[next], front[i]);
    });
  }
  const cap = (ring, reverse) => {
    for (let i = 1; i < ring.length - 1; i++) {
      const triangle = [ring[0], ring[i], ring[i + 1]];
      positions.push(...(reverse ? triangle.reverse() : triangle).flat());
    }
  };
  cap(rings[0], true);
  cap(rings[rings.length - 1], false);
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geometry.computeVertexNormals();
  return geometry;
}
// Fuselaje de sección octogonal que se afina hacia la nariz
function hullGeometry(width, height, length, nose) {
  const section = (w, h, z, lift = 0) => {
    const [x, y] = [w / 2, h / 2];
    const cut = Math.min(x, y) * 0.55;
    return [
      [x, -y + cut],
      [x, y - cut],
      [x - cut, y],
      [-x + cut, y],
      [-x, y - cut],
      [-x, -y + cut],
      [-x + cut, -y],
      [x - cut, -y]
    ].map(([px, py]) => [px, py + lift, z]);
  };
  const tip = 1 - nose * 0.86;
  return loft([
    section(width * 0.72, height * 0.72, -length / 2),
    section(width, height, -length * 0.36),
    section(width, height, length * 0.02),
    section(width * (0.45 + 0.55 * tip), height * (0.6 + 0.4 * tip), length * 0.28, -height * 0.05 * nose),
    section(width * tip, height * (0.3 + 0.7 * tip), length / 2, -height * 0.14 * nose)
  ]);
}
// Media ala: trapecio que se afina y se va hacia atrás
function wingGeometry(span, thick, length, sweep, tip, side) {
  const section = (x, chord, z, t) => {
    const points = [
      [z - chord / 2, 0],
      [z - chord * 0.2, t / 2],
      [z + chord * 0.25, t / 2],
      [z + chord / 2, 0],
      [z + chord * 0.25, -t / 2],
      [z - chord * 0.2, -t / 2]
    ];
    return points.map(([pz, py]) => [x * side, py, pz]);
  };
  const rings = [section(0, length, 0, thick), section(span / 2, length * tip, -sweep, thick * 0.45)];
  return loft(side > 0 ? rings : rings.reverse());
}
const PANELS = {
  hexagon: (size) => new THREE.CylinderGeometry(size, size, 0.1, 6),
  square: (size) => new THREE.BoxGeometry(size, size, 0.1),
  diamond: (size) => new THREE.OctahedronGeometry(size / 1.4).scale(1, 1, 0.1),
  circle: (size) => new THREE.CylinderGeometry(size / 2, size / 2, 0.1, 20),
  triangle: (size) => new THREE.ConeGeometry(size, 0.1, 3).rotateX(Math.PI / 2),
  star(size) {
    const shape = new THREE.Shape();
    for (let i = 0; i < 10; i++) {
      const angle = (i / 10) * Math.PI * 2;
      const radius = i % 2 ? size * 0.5 : size;
      shape[i ? 'lineTo' : 'moveTo'](Math.cos(angle) * radius, Math.sin(angle) * radius);
    }
    return new THREE.ExtrudeGeometry(shape, { depth: 0.1, bevelEnabled: false });
  }
};
const COCKPITS = {
  sphere: (size) => new THREE.SphereGeometry(size, 16, 12),
  box: (size) => new THREE.BoxGeometry(size, size, size),
  octahedron: (size) => new THREE.OctahedronGeometry(size),
  dodecahedron: (size) => new THREE.DodecahedronGeometry(size),
  cylinder: (size) => new THREE.CylinderGeometry(size, size, size, 10),
  cone: (size) => new THREE.ConeGeometry(size, size * 1.5, 10)
};

class ShipFactory {
  static shapes = new Map(); // geometrías ya armadas, por plantilla
  // Arma las geometrías de una plantilla: una por material (ver assemble)
  static build(template) {
    const key = JSON.stringify(template);
    if (this.shapes.has(key)) return this.shapes.get(key);
    const cfg = { ...SHIP_DEFAULTS, ...template };
    const parts = { primary: [], secondary: [], trim: [], metal: [], dark: [], panel: [], glass: [], wing: [], crystal: [], sac: [], eye: [], glow: [] };
    const swarm = cfg.type === 'model' && FLEET[cfg.model].swarm; // un Sarn: ver sarn.js
    const isModel = cfg.type === 'model';
    const ink = []; // las esculpidas llevan las aristas dibujadas
    const jets = [];
    const object = new THREE.Object3D();
    const add = (role, geometry, [x, y, z] = [0, 0, 0], [rx, ry, rz] = [0, 0, 0]) => {
      object.position.set(x, y, z);
      object.rotation.set(rx, ry, rz);
      object.updateMatrix();
      parts[role].push(geometry.applyMatrix4(object.matrix));
      if (!isModel || swarm || ['glow', 'crystal', 'glass'].includes(role)) return;
      const edges = new THREE.EdgesGeometry(geometry, 32);
      ink.push(...edges.attributes.position.array);
      edges.dispose();
    };
    const engine = (x, y, z, size) => {
      add('metal', new THREE.CylinderGeometry(size, size * 1.18, size * 1.9, 12), [x, y, z], [Math.PI / 2, 0, 0]);
      add('glow', new THREE.SphereGeometry(size * 0.82, 10, 8), [x, y, z - size * 0.75]);
      jets.push([x, y, z - size, size]);
    };
    const sculptor = isModel && (swarm ? new Hatcher(add) : new Sculptor(add, jets));
    if (isModel) FLEET[cfg.model].build(sculptor);
    else if (cfg.type === 'tie') this.buildTie(cfg, add, engine);
    else this.buildClassic(cfg, add, engine);
    if (!isModel) this.buildModules(cfg, add);
    const geometries = Object.entries(parts)
      .filter(([, list]) => list.length)
      .map(([role, list]) => [role, mergeParts(list).scale(cfg.scale, cfg.scale, cfg.scale)]);
    if (parts.crystal.length) faceted(geometries.find(([role]) => role === 'crystal')[1]);
    if (sculptor.wings?.length) geometries.push(['membrane', sculptor.membrane(cfg.scale)]);
    if (ink.length) {
      const lines = new THREE.BufferGeometry();
      lines.setAttribute('position', new THREE.Float32BufferAttribute(ink, 3));
      lines.userData.shared = true;
      geometries.push(['ink', lines.scale(cfg.scale, cfg.scale, cfg.scale)]);
    }
    const box = new THREE.Box3();
    geometries.forEach(([, geometry]) => {
      geometry.computeBoundingBox();
      box.union(geometry.boundingBox);
    });
    const size = Math.max(box.max.x - box.min.x, box.max.z - box.min.z);
    const shape = { cfg, geometries, size, tip: isModel ? this.tipOf(geometries) : null, jets: jets.map((jet) => jet.map((value) => value * cfg.scale)) };
    this.shapes.set(key, shape);
    return shape;
  }
  // El punto más ancho, para las luces de posición
  static tipOf(geometries) {
    let tip = [0, 0, 0];
    geometries.forEach(([, { attributes }]) => {
      const { array } = attributes.position;
      for (let i = 0; i < array.length; i += 3) if (array[i] > tip[0] + 0.001) tip = [array[i], array[i + 1], array[i + 2]];
    });
    return tip;
  }
  static buildClassic(cfg, add, engine) {
    const { bodyWidth: w, bodyHeight: h, bodyLength: l } = cfg;
    if (cfg.body === 'organic') {
      // Cabeza, tórax y abdomen
      add('primary', new THREE.SphereGeometry(1, 18, 14).scale(w * 0.5, h * 0.5, l * 0.32), [0, 0, -l * 0.18]);
      add('secondary', new THREE.SphereGeometry(1, 16, 12).scale(w * 0.4, h * 0.45, l * 0.17), [0, 0, l * 0.14]);
      add('primary', new THREE.SphereGeometry(1, 14, 10).scale(w * 0.32, h * 0.36, l * 0.13), [0, 0, l * 0.34]);
      for (let i = 0; i < 3; i++) {
        const z = -l * (0.08 + i * 0.1);
        const fit = Math.sqrt(1 - ((z + l * 0.18) / (l * 0.32)) ** 2);
        add('secondary', new THREE.TorusGeometry(1, 0.07, 6, 24).scale(w * 0.5 * fit, h * 0.5 * fit, 1), [0, 0, z]);
      }
      [1, -1].forEach((side) =>
        add('glow', new THREE.SphereGeometry(w * 0.07, 8, 6), [side * w * 0.26, h * 0.42, -l * 0.2])
      );
    } else {
      if (cfg.body === 'box') add('primary', hullGeometry(w, h, l, 0.12));
      else add('primary', hullGeometry(w, h, l, cfg.nose));
      // Lomo, tomas de aire y luces
      add('secondary', hullGeometry(w * 0.42, h * 0.45, l * 0.62, 0.7), [0, h * 0.42, -l * 0.14]);
      [1, -1].forEach((side) => {
        add('metal', hullGeometry(w * 0.2, h * 0.5, l * 0.34, 0.3), [side * w * 0.5, 0, -l * 0.12]);
        add('glow', new THREE.BoxGeometry(w * 0.05, h * 0.09, l * 0.16), [side * w * 0.61, h * 0.06, -l * 0.1]);
      });
    }
    const roll = (cfg.wingRotY * Math.PI) / 180;
    const pitch = (cfg.wingDihedral * Math.PI) / 180;
    if (cfg.hasWings) {
      [1, -1].forEach((side) => {
        const wing = (span, thick, length) => wingGeometry(span, thick, length, cfg.wingSweep, cfg.wingTip, side);
        const at = [0, -h * 0.08, cfg.wingPos];
        if (cfg.wingGlass) {
          add(
            'wing',
            wing(cfg.wingSpan, cfg.wingThick, cfg.wingLength),
            [0, h * 0.4, cfg.wingPos],
            [pitch, side * 0.3, side * (0.18 + roll)]
          );
          add(
            'wing',
            wing(cfg.wingSpan * 0.75, cfg.wingThick, cfg.wingLength * 0.8),
            [0, h * 0.38, cfg.wingPos - 0.5],
            [pitch, side * -0.35, side * (0.1 + roll)]
          );
          return;
        }
        add('secondary', wing(cfg.wingSpan, cfg.wingThick, cfg.wingLength), at, [pitch, 0, side * roll]);
        add('primary', wing(cfg.wingSpan * 0.72, cfg.wingThick * 1.5, cfg.wingLength * 0.55), at, [
          pitch,
          0,
          side * roll
        ]);
        const tipX = side * (cfg.wingSpan / 2) * Math.cos(roll);
        add('glow', new THREE.SphereGeometry(0.13, 8, 6), [
          tipX,
          at[1] + (cfg.wingSpan / 2) * Math.sin(roll),
          cfg.wingPos - cfg.wingSweep
        ]);
      });
    }
    for (let i = 0; i < cfg.guns; i++) {
      const side = i % 2 ? -1 : 1;
      const x = cfg.hasWings ? cfg.wingSpan * (i < 2 ? 0.36 : 0.24) : w * (i < 2 ? 0.34 : 0.2);
      const out = cfg.hasWings ? (x * 2) / cfg.wingSpan : 0; // sigue la inclinación del ala
      const z = cfg.wingPos - cfg.wingSweep * out + cfg.wingLength * 0.3 * (1 - out * (1 - cfg.wingTip));
      add('metal', new THREE.CylinderGeometry(0.09, 0.13, 1.9, 8), [side * x, 0.05, z + 0.5], [Math.PI / 2, 0, 0]);
      add('metal', new THREE.BoxGeometry(0.34, 0.34, 0.9), [side * x, 0.05, z - 0.4]);
    }
    for (let i = 0; i < cfg.fins; i++) {
      const x = cfg.fins === 1 ? 0 : (i ? -1 : 1) * w * 0.36;
      const lean = cfg.fins === 1 ? 0 : (i ? 1 : -1) * 0.35;
      const fin = wingGeometry(cfg.finSize * 2, 0.2, l * 0.26, l * 0.14, 0.45, 1).rotateZ(Math.PI / 2);
      add('secondary', fin, [x, h * 0.35, -l * 0.34], [0, 0, lean]);
    }
    // Depósitos con las puntas redondas, abrazados por dos aros
    for (let i = 0; i < cfg.tanks * 2; i++) {
      const side = i % 2 ? -1 : 1;
      const row = Math.floor(i / 2);
      const { tankSize: r } = cfg;
      const long = cfg.tankLength * (1 - row * 0.22);
      const at = [side * (w * 0.5 + r * (0.75 + row * 1.7)), -h * 0.1 - row * 0.12, cfg.wingPos - 1.6 - row * 0.35];
      add(row ? 'secondary' : 'primary', new THREE.CylinderGeometry(r, r, long, 14), at, [Math.PI / 2, 0, 0]);
      [1, -1].forEach((end) => {
        add('secondary', new THREE.SphereGeometry(r, 14, 10), [at[0], at[1], at[2] + (end * long) / 2]);
        add('metal', new THREE.TorusGeometry(r * 1.03, r * 0.1, 6, 18), [at[0], at[1], at[2] + end * long * 0.27]);
      });
      add('glow', new THREE.SphereGeometry(r * 0.16, 8, 6), [at[0], at[1] + r * 0.98, at[2]]);
    }
    const { engineSpacing: e, engineSize, enginePosZ: z } = cfg;
    const spots = {
      0: [],
      1: [[0, 0]],
      2: [
        [-e, 0],
        [e, 0]
      ],
      3: [
        [0, 0],
        [-e, 0],
        [e, 0]
      ],
      4: [
        [-e, -0.15],
        [e, -0.15],
        [-e * 0.36, 0.1],
        [e * 0.36, 0.1]
      ],
      6: [
        [-e, 0],
        [e, 0],
        [-e * 0.6, 0.35],
        [e * 0.6, 0.35],
        [-e * 0.2, 0],
        [e * 0.2, 0]
      ]
    };
    (spots[cfg.engineCount] || spots[2]).forEach(([x, y]) => engine(x, y, z, engineSize));
    if (cfg.hasCockpit) {
      const stretch = cfg.cockpit === 'sphere' ? [0.85, 0.75, 1.5] : [1, 1, 1];
      if (cfg.body === 'organic') {
        // Dos ojos en lugar de una cabina
        [1, -1].forEach((side) =>
          add('glass', COCKPITS.sphere(cfg.cockpitScale * 0.62), [side * w * 0.2, h * 0.2, l * 0.4])
        );
      } else add('glass', COCKPITS[cfg.cockpit](cfg.cockpitScale).scale(...stretch), [0, cfg.cockpitY, cfg.cockpitZ]);
    }
  }
  static buildTie(cfg, add, engine) {
    const rad = (degrees) => (degrees * Math.PI) / 180;
    const { cockpitScale: size, panelDist, panelCount } = cfg;
    add('primary', COCKPITS[cfg.cockpit](size));
    add('metal', new THREE.TorusGeometry(size * 0.86, size * 0.1, 6, 24), [0, 0, 0], [Math.PI / 2, 0, 0]);
    // Ventana al frente y motor atrás
    const view = cfg.cockpit === 'sphere' || cfg.cockpit === 'cylinder' ? 0.56 : 0.42;
    if (!cfg.core) add('glass', new THREE.SphereGeometry(size * view, 14, 10), [0, size * 0.34, size * (1.02 - view)]);
    if (panelCount <= 3) engine(0, 0, -size * 0.95, size * 0.3);
    for (let i = 0; i < panelCount; i++) {
      const angle = (i * Math.PI * 2) / panelCount;
      const x = Math.cos(angle) * panelDist;
      const z = Math.sin(angle) * panelDist;
      const at = [x, cfg.panelY, z + cfg.panelZ];
      const turn = [rad(cfg.panelRotX), -angle + Math.PI / 2 + rad(cfg.panelRotY), rad(cfg.panelAngle)];
      if (panelCount <= 2) turn[1] = angle + Math.PI / 2 + rad(cfg.panelRotY);
      const panel = () => PANELS[cfg.panelShape](cfg.panelSize).scale(1, 1, cfg.panelThick * 10);
      add('primary', panel(), at, turn);
      // Centro del panel, más angosto y más grueso, con una luz
      const inner = panel();
      inner.computeBoundingBox();
      const box = inner.boundingBox.getSize(new THREE.Vector3()).toArray();
      const thin = box.indexOf(Math.min(...box));
      add('secondary', inner.scale(...[0, 1, 2].map((axis) => (axis === thin ? 1.7 : 0.62))), at, turn);
      add('glow', new THREE.SphereGeometry(Math.max(0.12, cfg.panelSize * 0.1), 8, 6), at);
      if (!cfg.hasStruts) continue;
      for (let s = 0; s < cfg.strutCount; s++) {
        const length = panelDist * 0.8;
        const t = cfg.strutThick;
        const strut =
          cfg.strutType === 'box'
            ? new THREE.BoxGeometry(t * 2, length, t * 2)
            : new THREE.CylinderGeometry(t, t, length, cfg.strutType === 'hexagonal' ? 6 : 10);
        const offset = cfg.strutCount > 1 ? (s - (cfg.strutCount - 1) / 2) * 0.3 : 0;
        if (panelCount > 2)
          add(
            'metal',
            strut.rotateZ(Math.PI / 2),
            [x / 2, cfg.panelY / 2, (z + cfg.panelZ) / 2 + offset],
            [0, -angle, 0]
          );
        else {
          const spin = cfg.strutType === 'box' ? angle : 0;
          add(
            'metal',
            strut,
            [x / 2, cfg.panelY / 2, (z + cfg.panelZ) / 2 + offset],
            [0, spin, -angle + rad(cfg.strutAngle)]
          );
        }
      }
    }
  }
  static buildModules(cfg, add) {
    const around = (count, draw, offset = 0) => {
      for (let i = 0; i < count; i++) draw((i / count) * Math.PI * 2 + offset, i);
    };
    const at = (angle, distance, y = 0) => [Math.cos(angle) * distance, y, Math.sin(angle) * distance];
    if (cfg.ring) {
      add('secondary', new THREE.TorusGeometry(cfg.ring, cfg.ringThick, 8, 48), [0, 0, 0], [Math.PI / 2, 0, 0]);
      const lights = cfg.ringPods || 12;
      around(lights, (angle) =>
        add('glow', new THREE.SphereGeometry(cfg.ringThick * 0.34, 8, 6), at(angle, cfg.ring, cfg.ringThick * 0.9))
      );
      around(
        cfg.ringPods,
        (angle) =>
          add(
            'primary',
            new THREE.BoxGeometry(cfg.ringThick * 2.6, cfg.ringThick * 1.9, cfg.ringThick * 2.8),
            at(angle, cfg.ring),
            [0, -angle, 0]
          ),
        Math.PI / lights
      );
    }
    // Patas en los cuerpos orgánicos, púas en el resto
    const legs = cfg.type === 'classic' && cfg.body === 'organic';
    if (legs) {
      for (let i = 0; i < cfg.spikes; i++) {
        const side = i % 2 ? -1 : 1;
        const row = Math.floor(i / 2) - (cfg.spikes / 2 - 1) / 2;
        const reach = cfg.spikeDist + cfg.spikeLength / 2;
        const z = cfg.bodyLength * 0.06 - row * 0.9;
        add(
          'metal',
          new THREE.CylinderGeometry(0.07, 0.13, cfg.spikeLength, 6),
          [side * reach, 0.1, z],
          [0, side * row * 0.35, side * -1.35]
        );
        add(
          'metal',
          new THREE.CylinderGeometry(0.03, 0.08, cfg.spikeLength * 0.8, 6),
          [side * (reach + cfg.spikeLength * 0.62), -0.25, z - row * 0.45],
          [0, side * row * 0.5, side * -2.3]
        );
      }
    } else {
      around(
        cfg.spikes,
        (angle) => {
          const spike = new THREE.ConeGeometry(cfg.spikeLength * 0.14 + 0.08, cfg.spikeLength, 6).rotateZ(-Math.PI / 2);
          add('secondary', spike, at(angle, cfg.spikeDist + cfg.spikeLength / 2), [0, -angle, 0]);
        },
        Math.PI / Math.max(1, cfg.spikes)
      );
    }
    const top = cfg.type === 'classic' ? cfg.bodyHeight * 0.42 : 0.1;
    around(
      cfg.turrets,
      (angle) => {
        const flat = cfg.type === 'classic'; // en un fuselaje largo se reparten de adelante hacia atrás
        const [x, , z] = at(angle, cfg.turretDist);
        const spot = flat ? [x * 0.45, top, z] : [x, top, z];
        add('metal', new THREE.CylinderGeometry(0.26, 0.34, 0.4, 10), spot);
        const facing = flat ? -Math.PI / 2 : angle;
        [0.1, -0.1].forEach((gap) => {
          const barrel = new THREE.CylinderGeometry(0.06, 0.06, 1, 6).rotateZ(Math.PI / 2).translate(0.5, 0, gap);
          add('metal', barrel, [spot[0], spot[1] + 0.16, spot[2]], [0, flat ? facing : -facing, 0]);
        });
      },
      cfg.type === 'classic' ? Math.PI / Math.max(1, cfg.turrets) : 0
    );
    if (cfg.core)
      add('glow', new THREE.SphereGeometry(cfg.core * 0.62, 16, 12), [
        0,
        (cfg.type === 'tie' ? cfg.cockpitScale : cfg.bodyHeight * 0.5) * 0.8,
        0
      ]);
  }

  // ---------- Nave lista para la escena ----------
  static assemble(template) {
    const { cfg, geometries, size, tip, jets } = this.build(template);
    const ship = new THREE.Group();
    const isModel = cfg.type === 'model';
    const { metalness = 0.28, roughness = 0.46, steel = 0x8a94a2, steelShine = 0.85 } = (isModel && FLEET[cfg.model].finish) || {};
    const solid = (color, metalness, roughness) =>
      new THREE.MeshStandardMaterial({
        color,
        metalness,
        roughness,
        map: isModel ? armorTexture() : platingTexture(),
        envMapIntensity: 0.75,
        ...(isModel && { polygonOffset: true, polygonOffsetFactor: 1, polygonOffsetUnits: 1 }) // deja pasar las aristas
      });
    const materials = {
      primary: () => (isModel ? solid(cfg.primaryColor, metalness, roughness) : solid(cfg.primaryColor, 0.45, 0.42)),
      secondary: () => solid(cfg.secondaryColor, 0.55, 0.45),
      trim: () => solid(cfg.trimColor, metalness, roughness),
      metal: () => solid(steel, steelShine, 0.36),
      dark: () => solid(0x2b2f38, 0.5, 0.5),
      panel: () => solid(cfg.secondaryColor, 0.5, 0.22),
      glass: () =>
        new THREE.MeshStandardMaterial({
          color: cfg.cockpitColor,
          metalness: 0.2,
          roughness: 0.08,
          envMapIntensity: 1.2
        }),
      wing: () =>
        new THREE.MeshStandardMaterial({
          color: color3(cfg.accentColor).lerp(color3(0xffffff), 0.5),
          metalness: 0,
          roughness: 0.2,
          transparent: true,
          opacity: 0.32,
          side: THREE.DoubleSide,
          depthWrite: false
        }),
      glow: () => new THREE.MeshBasicMaterial({ color: color3(cfg.accentColor).lerp(color3(0xffffff), 0.35) })
    };
    const skin = isModel && FLEET[cfg.model].swarm ? sarnSkin(cfg) : null;
    if (skin) Object.assign(materials, skin);
    const lit = [];
    geometries.forEach(([role, geometry]) => {
      if (role === 'ink') {
        ship.add(new THREE.LineSegments(geometry, new THREE.LineBasicMaterial({ color: 0x05070c, transparent: true, opacity: 0.34 })));
        return;
      }
      if (role === 'membrane') {
        ship.add(wingMesh(geometry, cfg, skin.life));
        return;
      }
      if (role === 'crystal') {
        [true, false].forEach((isBack) => {
          const mesh = crystalMesh(geometry, cfg, isBack);
          Object.assign(mesh.userData, { isPart: !isBack, role });
          lit.push(mesh.material);
          ship.add(mesh);
        });
        return;
      }
      const mesh = new THREE.Mesh(geometry, materials[role]());
      if (mesh.material.emissive) lit.push(mesh.material);
      mesh.userData.isPart = true;
      mesh.userData.role = role;
      ship.add(mesh);
    });
    const halo = createSprite(glowTexture(), size * 1.7, {
      color: cfg.accentColor,
      opacity: 0.22,
      additive: true,
      y: -1.5,
      order: -300
    });
    const flames = jets.map(([x, y, z, radius]) => {
      const flame = createSprite(streakTexture(cfg.accentColor), [radius * 3.4, 1], { additive: true, order: 5 });
      flame.position.set(x, y, z);
      flame.userData.radius = radius;
      const flare = createSprite(glowTexture(), radius * 4.4, {
        color: cfg.accentColor,
        opacity: 0.8,
        additive: true,
        order: 6,
        face: true
      });
      flare.position.set(x, y, z - radius * 0.4);
      flame.userData.flare = flare;
      ship.add(flare);
      return flame;
    });
    ship.add(halo, ...flames);
    ship.userData = { halo, flames, lit, light: cfg.accentColor, size, tip, gore: skin ? cfg.accentColor : 0xff7a2a, waist: skin ? FLEET[cfg.model].swarm.life[0] * cfg.scale : null, flash: 0, tint: 0 }; // gore: de qué color es la rotura. waist: dónde empieza el vientre de un Sarn
    this.setThrust(ship, 0.3);
    return ship;
  }
  static create(type) {
    return this.assemble(SHIP_TEMPLATES[type] || SHIP_TEMPLATES.fighter);
  }
  static createEnemy({ ship, cls, look = cls, boss, name, side, rogue }, system) {
    if (rogue === 'blob') return createCell(cls);
    if (boss) return this.assemble(BOSS_TEMPLATES[name] || HULLS[ship]);
    const own = ENEMY_TEMPLATES[side || system]?.[look];
    const mesh = this.assemble(own || { ...HULLS[ship], ...MERCENARY });
    // Las naves escudadas se reconocen por la burbuja
    if (cls === 'shielded') {
      const bubble = createSprite(ringTexture(), mesh.userData.size * 1.35, {
        color: side === 'sarn' ? 0xb4ff2e : 0x6ad0ff, // la de los Sarn es una membrana
        opacity: side === 'sarn' ? 0.28 : 0.4,
        additive: true,
        order: 8,
        face: true
      });
      const counter = new THREE.Group(); // no gira con la nave
      counter.add(bubble);
      mesh.add(counter);
      mesh.userData.bubble = counter;
    }
    return mesh;
  }
  // Destello al recibir daño y color según el estado
  static flash(ship, amount) {
    ship.userData.flash = Math.max(ship.userData.flash, amount);
  }
  static setTint(ship, color) {
    ship.userData.nextTint = color;
  }
  static refresh(ship) {
    const data = ship.userData;
    if (data.bubble) data.bubble.rotation.y = -ship.rotation.y;
    const tint = data.nextTint || 0;
    if (!data.flash && tint === data.tint) return;
    data.flash = data.flash > 0.04 ? data.flash * 0.82 : 0;
    data.tint = tint;
    const color = color3(tint).lerp(color3(0xffffff), data.flash * 0.8);
    data.lit.forEach((material) => material.emissive.copy(color));
  }
  // ---------- Desgaste ----------
  // Las piezas de una nave, con su centro. La primera vez deja de compartir la geometría con las demás de su modelo
  static piecesOf(ship) {
    if (ship.userData.pieces) return ship.userData.pieces;
    const pieces = [];
    ship.children.forEach((mesh) => {
      if (!mesh.userData.isPart) return;
      const { ranges = [] } = mesh.geometry.userData;
      mesh.geometry = mesh.geometry.clone();
      mesh.geometry.userData = {};
      const { array } = mesh.geometry.attributes.position;
      ranges.forEach(([from, to, chain]) => {
        const center = [0, 0, 0];
        for (let i = from; i < to; i++) center[i % 3] += array[i];
        const middle = center.map((sum) => (sum * 3) / (to - from));
        // Lo más grande es el casco: se quema, pero no se cae
        let wide = 0;
        for (let i = from; i < to; i += 3) wide = Math.max(wide, Math.hypot(array[i] - middle[0], array[i + 2] - middle[2]));
        const away = Math.hypot(middle[0], middle[2]);
        const { size, waist } = ship.userData;
        let isHull = wide > size * 0.24 || (away < size * 0.06 && wide > size * 0.05);
        // De un Sarn quedan la cabeza, el pecho y la bolsa. Se caen las placas del vientre, las patas y los cuernos
        if (waist !== null) isHull = !chain && (['sac', 'eye'].includes(mesh.userData.role) || (wide > size * 0.06 && middle[2] > waist));
        pieces.push({ mesh, from, to, wide, chain, center: middle, isHull });
      });
    });
    ship.userData.pieces = pieces;
    return pieces;
  }
  // Arranca piezas: las borra de la nave y devuelve cada una como malla suelta, en coordenadas de la nave.
  // Donde estaban queda la rotura: el casco abollado y un muñón de chapas retorcidas
  static pluck(ship, chosen) {
    const all = this.piecesOf(ship);
    // Con una pieza se va lo que tenía pegado: la luz de un motor, el cañón de una torreta
    // En una pata o una cola se va también todo lo que sigue hacia la punta
    const isBeyond = ({ chain }, { chain: lost }) => chain && lost && chain[0] === lost[0] && chain[1] >= lost[1];
    const isStuck = (piece) =>
      !piece.isHull && chosen.some((item) => isBeyond(piece, item) || (item.wide > piece.wide && !piece.chain && Math.hypot(...item.center.map((value, i) => value - piece.center[i])) < item.wide * 1.1));
    const list = [...chosen, ...all.filter((piece) => !chosen.includes(piece) && isStuck(piece))];
    this.douse(ship, list);
    this.dent(ship, chosen);
    this.addStumps(ship, chosen);
    ship.userData.pieces = this.piecesOf(ship).filter((piece) => !list.includes(piece));
    return list.map(({ mesh, from, to, center }) => {
      const geometry = new THREE.BufferGeometry();
      const { position, normal, uv } = mesh.geometry.attributes;
      const spots = position.array.slice(from, to);
      for (let i = 0; i < spots.length; i++) spots[i] -= center[i % 3];
      geometry.setAttribute('position', new THREE.BufferAttribute(spots, 3));
      geometry.setAttribute('normal', new THREE.BufferAttribute(normal.array.slice(from, to), 3));
      geometry.setAttribute('uv', new THREE.BufferAttribute(uv.array.slice((from / 3) * 2, (to / 3) * 2), 2));
      position.array.fill(0, from, to); // triángulos sin tamaño: no se dibujan
      position.needsUpdate = true;
      const piece = new THREE.Mesh(geometry, mesh.material.clone());
      piece.position.set(...center);
      return piece;
    });
  }
  // Un motor arrancado no sigue echando fuego
  static douse(ship, list) {
    ship.userData.flames.forEach((flame) => {
      const { radius, z = flame.position.z, flare } = flame.userData;
      const { x, y } = flame.position;
      if (!list.some(({ center, wide }) => wide > radius && Math.hypot(center[0] - x, center[1] - y, center[2] - z) < radius * 2.4)) return;
      flame.visible = flare.visible = false;
    });
  }
  // Abolla lo que quedó alrededor de cada rotura: los bordes rectos se doblan hacia adentro
  static dent(ship, list) {
    const { size, waist } = ship.userData;
    if (waist !== null) return; // el caparazón se quiebra, no se abolla
    const spots = list.filter(({ wide }) => wide > size * 0.03).map(({ center }) => center);
    if (!spots.length) return;
    const reach = size * 0.2;
    // El mismo punto se corre siempre igual, así las caras vecinas no se separan
    const noise = (x, y, z) => {
      const value = Math.sin(Math.round(x * 50) * 12.9898 + Math.round(y * 50) * 78.233 + Math.round(z * 50) * 37.719) * 43758.5453;
      return value - Math.floor(value);
    };
    const meshes = new Set(this.piecesOf(ship).map(({ mesh }) => mesh));
    meshes.forEach((mesh) => {
      const { position, normal } = mesh.geometry.attributes;
      const { array } = position;
      const [a, b, c, side, face] = [0, 1, 2, 3, 4].map(() => new THREE.Vector3());
      for (let i = 0; i < array.length; i += 9) {
        let isBent = false;
        for (let v = i; v < i + 9; v += 3) {
          const [x, y, z] = [array[v], array[v + 1], array[v + 2]];
          const near = Math.min(...spots.map((spot) => Math.hypot(x - spot[0], y - spot[1], z - spot[2])));
          if (near > reach || (!x && !z)) continue;
          isBent = true;
          const force = (1 - near / reach) * (0.25 + 0.75 * noise(x, y, z));
          const pull = 1 - 0.3 * force;
          array[v] = x * pull + (noise(z, x, y) - 0.5) * size * 0.045 * force;
          array[v + 1] = y * (1 - 0.45 * force);
          array[v + 2] = z * pull + (noise(y, z, x) - 0.5) * size * 0.045 * force;
        }
        if (!isBent) continue;
        a.fromArray(array, i);
        b.fromArray(array, i + 3);
        c.fromArray(array, i + 6);
        face.subVectors(c, b).cross(side.subVectors(a, b)).normalize();
        for (let v = i; v < i + 9; v += 3) face.toArray(normal.array, v);
      }
      position.needsUpdate = normal.needsUpdate = true;
    });
  }
  // Chapas rotas y una brasa donde se arrancó cada pieza grande
  static addStumps(ship, list) {
    const { size } = ship.userData;
    const torn = list.filter(({ wide, chain }) => wide > size * 0.045 && !chain).slice(0, 7);
    if (!torn.length) return;
    const shards = [];
    const embers = [];
    const random = (from, to) => from + Math.random() * (to - from);
    torn.forEach(({ center, wide }) => {
      const [x, y, z] = center;
      const away = Math.hypot(x, z) || 1;
      const big = Math.min(wide, size * 0.13);
      const root = [x * Math.max(0.3, 1 - (wide * 0.55) / away), y * 0.6, z * Math.max(0.3, 1 - (wide * 0.55) / away)];
      const out = Math.atan2(x, z);
      for (let i = 0; i < (ship.userData.waist === null ? 5 : 2); i++) {
        const long = big * random(0.6, 1.5);
        shards.push(
          new THREE.ConeGeometry(big * random(0.12, 0.3), long, 3)
            .scale(1, 1, 0.4)
            .rotateY(random(0, 6))
            .translate(0, long * 0.35, 0)
            .rotateX(Math.PI / 2 - random(-0.5, 0.7))
            .rotateY(out + random(-0.9, 0.9))
            .translate(...root)
        );
      }
      embers.push(new THREE.IcosahedronGeometry(big * 0.22, 0).translate(...root));
    });
    const add = (parts, material) => {
      const geometry = mergeParts(parts);
      geometry.userData = {}; // es solo de esta nave: se borra con ella
      ship.add(new THREE.Mesh(geometry, material));
    };
    add(shards, new THREE.MeshStandardMaterial({ color: 0x2a2523, metalness: 0.7, roughness: 0.6, map: platingTexture(), side: THREE.DoubleSide }));
    add(embers, new THREE.MeshBasicMaterial({ color: ship.userData.gore }));
  }
  // Lo que está a menos de reach de un punto [x, z]
  static tear(ship, [x, z], reach) {
    const near = this.piecesOf(ship).filter(({ center, isHull }) => !isHull && Math.hypot(center[0] - x, center[2] - z) < reach);
    this.char(ship);
    return this.pluck(ship, near);
  }
  // Una etapa de desgaste: pierde una de cada cinco piezas de afuera y se oscurece
  static wear(ship, stages = 1) {
    const { size } = ship.userData;
    const lost = [];
    for (let i = 0; i < stages; i++) {
      const outer = this.piecesOf(ship).filter(({ center, isHull }) => !isHull && Math.hypot(center[0], center[2]) > size * 0.14);
      const count = Math.max(1, Math.round(outer.length * (ship.userData.waist === null ? 0.2 : 0.12)));
      const list = outer.sort(() => Math.random() - 0.5).slice(0, count);
      lost.push(...this.pluck(ship, list));
      this.char(ship);
    }
    return lost;
  }
  static char(ship) {
    // Las luces se apagan mucho más despacio que la chapa
    ship.children.forEach((mesh) => mesh.userData.isPart && mesh.material.color.lerp(color3(0x14100e), mesh.material.isMeshBasicMaterial ? 0.05 : 0.2));
    // A los Sarn además se les rompen las alas
    ship.children.forEach(({ userData: { role }, material }) => role === 'membrane' && (material.uniforms.torn.value += 0.17));
  }
  // power: 0 a 1, cuánto empujan los motores
  static setThrust(ship, power) {
    ship.userData.flames.forEach((flame) => {
      const { radius } = flame.userData;
      const length = radius * (2.5 + 9 * power) * (0.85 + Math.random() * 0.3);
      flame.scale.z = length / 2;
      flame.position.z = flame.userData.z ?? (flame.userData.z = flame.position.z);
      flame.position.z -= length * 0.42;
    });
  }
}
// ---------- Blob ----------
// Una célula blanda: la membrana ondula, y adentro flotan el núcleo y unas gotas. Se mueve sola: solo hay que pasarle el tiempo
const CELL_COLORS = {
  shielded: [0x7a3cff, 0xd9a8ff, 0xff7ae0],
  light: [0xc23cff, 0xffa8f4, 0xffd06a],
  armored: [0x3c5cff, 0xa8d0ff, 0x7affd8]
};
const cellGeometry = () => cached('cell', () => Object.assign(new THREE.IcosahedronGeometry(1, 5), { userData: { shared: true } }));
function cellMaterial(core, rim, { reach, solid, side = THREE.FrontSide }) {
  return new THREE.ShaderMaterial({
    uniforms: {
      time: { value: 0 },
      reach: { value: reach }, // cuánto se deforma
      solid: { value: solid }, // opacidad del centro
      core: { value: color3(core) },
      rim: { value: color3(rim) },
      flash: { value: new THREE.Color(0) }
    },
    vertexShader: `
      uniform float time; uniform float reach;
      varying vec3 vNormal; varying vec3 vSpot;
      float wave(vec3 p) {
        return sin(p.x * 2.6 + time * 1.7) * 0.5 + sin(p.z * 3.1 - time * 1.3 + p.x * 1.4) * 0.35 + sin(p.y * 4.0 + time * 2.1 + p.z * 2.0) * 0.25;
      }
      void main() {
        vec3 n = normalize(position);
        float h = wave(n);
        vec3 a = normalize(cross(n, abs(n.y) > 0.9 ? vec3(1.0, 0.0, 0.0) : vec3(0.0, 1.0, 0.0)));
        vec3 b = cross(n, a);
        float da = wave(normalize(n + a * 0.05)) - h;
        float db = wave(normalize(n + b * 0.05)) - h;
        vNormal = normalize(normalMatrix * normalize(n - (a * da + b * db) * reach * 14.0));
        vSpot = n;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(n * (1.0 + h * reach), 1.0);
      }`,
    fragmentShader: `
      uniform float time; uniform float solid;
      uniform vec3 core; uniform vec3 rim; uniform vec3 flash;
      varying vec3 vNormal; varying vec3 vSpot;
      void main() {
        float edge = 1.0 - abs(vNormal.z);
        float glint = pow(max(0.0, dot(vNormal, normalize(vec3(-0.45, 0.6, 0.66)))), 26.0);
        float drops = smoothstep(0.72, 0.9, sin(vSpot.x * 9.0 + time * 0.6) * sin(vSpot.z * 8.0 - time * 0.5) * sin(vSpot.y * 7.0 + 1.3));
        vec3 color = mix(core, rim, pow(edge, 1.7)) + rim * drops * 0.35 + glint * 0.9 + flash * 0.7;
        gl_FragColor = vec4(color, clamp(solid + pow(edge, 1.5) * 0.75 + glint + drops * 0.2, 0.0, 1.0));
      }`,
    transparent: true,
    depthWrite: false,
    side
  });
}
function createCell(cls) {
  const [skin, rim, heart] = CELL_COLORS[cls] ?? CELL_COLORS.shielded;
  const cell = new THREE.Group();
  const size = 9;
  const add = (radius, order, ...looks) => {
    const mesh = new THREE.Mesh(cellGeometry(), cellMaterial(...looks));
    mesh.scale.set(radius, radius * 0.72, radius);
    mesh.renderOrder = order;
    cell.add(mesh);
    return mesh;
  };
  const drops = [0.95, 0.7, 0.55].map((radius, i) => {
    const drop = add(radius, 3 + i, rim, 0xffffff, { reach: 0.06, solid: 0.35 });
    drop.userData.turn = i * 2.1;
    return drop;
  });
  const nucleus = add(1.75, 6, heart, 0xffffff, { reach: 0.14, solid: 0.75 });
  const skinMesh = add(size / 2, 7, skin, rim, { reach: 0.11, solid: 0.34 });
  const halo = createSprite(glowTexture(), size * 1.9, { color: skin, opacity: 0.22, additive: true, y: -1.5, order: -300 });
  cell.add(halo);
  const parts = [...drops, nucleus, skinMesh];
  const seed = Math.random() * 40;
  cell.userData = {
    halo,
    flames: [],
    lit: [{ emissive: skinMesh.material.uniforms.flash.value }, { emissive: nucleus.material.uniforms.flash.value }],
    light: rim,
    size,
    flash: 0,
    tint: 0,
    live(time) {
      parts.forEach((part, i) => (part.material.uniforms.time.value = time + seed + i * 3));
      drops.forEach((drop, i) => {
        const turn = drop.userData.turn + time * (0.35 + i * 0.12);
        drop.position.set(Math.cos(turn) * (2.5 - i * 0.2), Math.sin(turn * 1.7) * 0.6, Math.sin(turn) * (2.3 - i * 0.3));
      });
      nucleus.position.set(Math.sin(time * 0.7 + seed) * 0.8, 0, Math.cos(time * 0.9 + seed) * 0.7);
    }
  };
  return cell;
}
// Aro difuso: ondas expansivas y escudos
const ringTexture = () =>
  cached('ring', () =>
    paintLight(256, 256, (ctx, w) => {
      const gradient = ctx.createRadialGradient(w / 2, w / 2, 0, w / 2, w / 2, w / 2);
      [
        [0, 0],
        [0.55, 0.04],
        [0.78, 0.22],
        [0.9, 1],
        [0.94, 0.7],
        [1, 0]
      ].forEach(([at, alpha]) => gradient.addColorStop(at, `rgba(255,255,255,${alpha})`));
      ctx.fillStyle = gradient;
      ctx.fillRect(0, 0, w, w);
    })
  );

// ---------- Reflejos ----------
// El metal refleja los colores de la nebulosa. colors: [fondo, medio, brillo, secundario]
function createReflections(renderer, [empty, mid, hot, accent]) {
  const sky = paint(512, 256, (ctx, w, h) => {
    const gradient = ctx.createLinearGradient(0, 0, 0, h);
    [
      [0, 0xffffff],
      [0.1, 0xdfe8f5],
      [0.26, hot],
      [0.46, mid],
      [0.6, accent],
      [0.8, empty],
      [1, 0x000000]
    ].forEach(([at, color]) => gradient.addColorStop(at, cssColor(color)));
    ctx.fillStyle = gradient;
    ctx.fillRect(0, 0, w, h);
    ctx.globalCompositeOperation = 'lighter';
    [
      [0.2, 0.3, 90, 0xffffff],
      [0.7, 0.24, 60, 0xfff0d0],
      [0.45, 0.5, 80, hot],
      [0.92, 0.55, 90, accent]
    ].forEach(([x, y, r, color]) => {
      const spot = ctx.createRadialGradient(x * w, y * h, 0, x * w, y * h, r);
      spot.addColorStop(0, rgba(color, 0.9));
      spot.addColorStop(1, rgba(color, 0));
      ctx.fillStyle = spot;
      ctx.fillRect(0, 0, w, h);
    });
  });
  sky.mapping = THREE.EquirectangularReflectionMapping;
  const generator = new THREE.PMREMGenerator(renderer);
  const target = generator.fromEquirectangular(sky);
  generator.dispose();
  sky.dispose();
  return target;
}

// ---------- Nave propia, hecha en el editor ----------
const CUSTOM_SHIP_KEY = 'quantumfrontier-ship';
const SHIP_CHOICES = {
  type: ['classic', 'tie', 'model'],
  model: [...Object.keys(SHIP_TEMPLATES), 'sarnWasp', 'sarnDrone', 'sarnBeetle', 'sarnCrawler', 'sarnNurse', 'sarnQueen'],
  body: ['hull', 'box', 'organic'],
  cockpit: Object.keys(COCKPITS),
  panelShape: Object.keys(PANELS),
  strutType: ['cylinder', 'box', 'hexagonal']
};
// Deja pasar solo valores conocidos y dentro de límites: la plantilla puede venir de un archivo o de otra persona
function cleanTemplate(source) {
  const template = {};
  Object.entries(SHIP_DEFAULTS).forEach(([key, base]) => {
    const value = source?.[key];
    if (typeof base === 'boolean') {
      if (typeof value === 'boolean') template[key] = value;
    } else if (typeof base === 'string') {
      if (SHIP_CHOICES[key].includes(value)) template[key] = value;
    } else if (Number.isFinite(value)) {
      if (key.endsWith('Color')) template[key] = Math.max(0, Math.min(0xffffff, Math.floor(value)));
      else if (/Count$|^guns$|^fins$|^tanks$|^spikes$|^turrets$|^ringPods$/.test(key))
        template[key] = Math.max(0, Math.min(16, Math.floor(value)));
      else if (/Rot|Angle|Dihedral/.test(key)) template[key] = Math.max(-180, Math.min(180, value));
      else template[key] = Math.max(-12, Math.min(12, value));
    }
  });
  template.scale = Math.max(0.3, Math.min(3, template.scale ?? 1));
  return template;
}
const CustomShip = {
  load() {
    try {
      const data = JSON.parse(localStorage.getItem(CUSTOM_SHIP_KEY));
      if (!data?.template) return null;
      return {
        name: String(data.name || 'Mi nave').slice(0, 20),
        base: String(data.base),
        template: cleanTemplate(data.template)
      };
    } catch {
      return null;
    }
  },
  // La suma a las naves del juego, con un tamaño parecido al de las demás
  register(ships) {
    const custom = this.load();
    if (!custom) return;
    const { name, template } = custom;
    const { size } = ShipFactory.build(template);
    template.scale *= Math.min(10.5, Math.max(5, size)) / size;
    const base = Object.hasOwn(ships, custom.base) ? custom.base : 'fighter';
    SHIP_TEMPLATES.custom = template;
    ships.custom = { ...ships[base], name, base };
  },
  save(ship) {
    localStorage.setItem(CUSTOM_SHIP_KEY, JSON.stringify(ship));
  }
};

// Luz general, la misma en el juego y en el editor
function addShipLights(scene) {
  const key = new THREE.DirectionalLight(0xffffff, 0.75);
  key.position.set(-3, 6, 3);
  scene.add(new THREE.HemisphereLight(0xffffff, 0x182238, 0.25), key);
}
// Foto de una nave con fondo transparente, para las tarjetas
class ShipPreview {
  constructor(size = 256) {
    this.renderer = new THREE.WebGLRenderer({ alpha: true, antialias: true, preserveDrawingBuffer: true });
    this.renderer.setSize(size, size, false);
    this.renderer.setClearColor(0x000000, 0);
    this.scene = new THREE.Scene();
    this.reflections = createReflections(this.renderer, [0x01030c, 0x0b3186, 0x3d8dff, 0x2a1c78]);
    this.scene.environment = this.reflections.texture;
    addShipLights(this.scene);
    this.camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0.1, 200);
    this.camera.position.set(0, 60, 60);
    this.camera.lookAt(0, 0, 0);
  }
  // La nave que queda girando, ya armada. Se dibuja con spin
  put(ship) {
    if (this.ship) this.scene.remove(this.ship);
    this.ship = ship;
    this.frame(ship.userData.size * 0.72); // entra también la llama
    this.scene.add(ship);
  }
  spin(angle, thrust = 0.35) {
    this.ship.rotation.y = angle;
    ShipFactory.setThrust(this.ship, thrust);
    this.renderer.render(this.scene, this.camera);
    return this.renderer.domElement;
  }
  hide() {
    if (!this.ship) return;
    this.scene.remove(this.ship);
    this.ship.traverse((child) => child.material?.dispose());
    this.ship = null;
  }
  frame(half) {
    Object.assign(this.camera, { left: -half, right: half, top: half, bottom: -half });
    this.camera.updateProjectionMatrix();
  }
  render(template) {
    const ship = ShipFactory.assemble(template);
    ship.rotation.y = 0.6;
    this.frame(ship.userData.size * 0.64);
    this.scene.add(ship);
    this.renderer.render(this.scene, this.camera);
    this.scene.remove(ship);
    ship.traverse((child) => child.material?.dispose());
    return this.renderer.domElement;
  }
  dispose() {
    this.hide();
    this.reflections.dispose();
    this.renderer.dispose();
    this.renderer.forceContextLoss();
  }
}
