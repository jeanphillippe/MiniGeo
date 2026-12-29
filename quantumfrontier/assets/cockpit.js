/*
 * Quantum Frontier: la vista desde la cabina
 * El juego sigue siendo el mismo: todo vuela en un solo plano, y esta vista lo mira desde adentro de la nave en vez de desde arriba.
 * Se dibuja en dos pasadas: el espacio con una cámara con perspectiva y, encima, la cabina con el frente de la nave elegida.
 * La cabina es una sola para todas. Se arma con piezas ubicadas en proporción a la pantalla: entra igual parada que acostada.
 * Los planos con luz (motores, disparos, soles) están pensados para verse desde arriba: Eye, en ships.js, los gira hacia los ojos.
 * Índice: medidas · piezas · Cockpit (la cabina) · CockpitView (cámara, puntería, marcas e instrumentos)
 * Al despegar, aterrizar, saltar de sistema o perder se ve siempre desde afuera.
 * Se carga después de saga.js y antes de quantumfrontier.js.
 */

// ---------- Medidas ----------
const COCKPIT = {
  height: 3.4, // cuánto más arriba que las naves van los ojos: así las que están cerca se ven más abajo y se nota la distancia
  pitch: 0.085, // cuánto mira hacia abajo
  wide: 1.06, // medio ancho de lo que se ve, acostado (tangente del ángulo)
  narrow: 0.6, // lo mismo, parado
  tall: 1.06, // medio alto máximo
  turn: 0.034, // giro por paso con la cruceta a fondo
  back: 0.6, // qué parte del empuje queda marcha atrás
  help: 0.1 // la puntería se corrige sola hasta este ángulo
};
// A qué distancia de los ojos va el centro de cada nave, y su tamaño. La altura sale sola: ver fitNose
// sides: hasta dónde pueden asomar las alas en las ventanas de los costados
const NOSES = {
  player: { sides: 0.03 },
  fighter: { sides: 0.08 },
  interceptor: { sides: 0.16 },
  scout: { away: 1.5 }, // la aleta del medio queda atrás del asiento
  purplediamond: { scale: 0.9 }
};
const NOSE_TOP = { middle: -0.2, sides: -0.1 }; // hasta dónde puede asomar, de -1 a 1: nunca tapa la mira
const COCKPIT_KEY = 'quantumfrontier-cabina';
const COCKPIT_COLORS = { frame: 0x343a42, panel: 0x1d2127, trim: 0x59626e, seal: 0x101216, red: 0xa82a22 };

// ---------- Piezas ----------
// Una viga que sigue unos puntos, siempre de canto hacia los ojos. wide: ancho a la vista. deep: espesor
function beamAlong(points, wide, deep) {
  const curve = new THREE.CatmullRomCurve3(points);
  const steps = points.length * 7;
  const rings = [];
  for (let i = 0; i <= steps; i++) {
    const at = curve.getPointAt(i / steps);
    const along = curve.getTangentAt(i / steps);
    const away = at.clone().normalize();
    const side = new THREE.Vector3().crossVectors(along, away).normalize();
    const depth = new THREE.Vector3().crossVectors(side, along).normalize();
    const [w, d] = [wide / 2, deep / 2];
    rings.push(
      [[-w, -d * 0.4], [-w * 0.6, -d], [w * 0.6, -d], [w, -d * 0.4], [w, d], [-w, d]].map(([a, b]) => at.clone().addScaledVector(side, a).addScaledVector(depth, b).toArray())
    );
  }
  return loft(rings);
}
// Chapa de cuatro puntas, en orden contrario al reloj visto desde el asiento
function plate(a, b, c, d) {
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute([a, b, c, a, c, d].flatMap((point) => point.toArray()), 3));
  geometry.computeVertexNormals();
  return geometry;
}
// Punto de una chapa: u de izquierda a derecha y v de abajo hacia arriba. lift: cuánto se despega
function onPlate([a, b, c, d], u, v, lift = 0) {
  const low = a.clone().lerp(b, u);
  const high = d.clone().lerp(c, u);
  const normal = new THREE.Vector3().subVectors(b, a).cross(new THREE.Vector3().subVectors(d, a)).normalize();
  return low.lerp(high, v).addScaledVector(normal, lift);
}

// ---------- La cabina ----------
class Cockpit {
  constructor(tanX, tanY) {
    this.group = new THREE.Group();
    this.parts = { frame: [], panel: [], trim: [], key: [], seal: [], red: [], amber: [], cyan: [], alarm: [] };
    this.screens = [];
    // Un lugar de la pantalla (de -1 a 1) a cierta distancia de los ojos
    this.at = (x, y, far) => new THREE.Vector3(x * tanX * far, y * tanY * far, -far);
    this.isTall = tanX < tanY;
    this.size = Math.min(tanX, tanY); // para que los gruesos no dependan de la forma de la pantalla
    this.buildFrame();
    this.buildDash();
    this.buildSticks();
    this.finish();
  }
  both(draw) {
    [1, -1].forEach(draw);
  }
  buildFrame() {
    const { parts, at, isTall, size } = this;
    const thick = size * 0.2;
    // Arco del parabrisas y parantes de los costados
    const arch = isTall
      ? [[-0.86, -0.5], [-1.0, -0.05], [-0.98, 0.45], [-0.72, 0.84], [0, 1.03]]
      : [[-0.4, -0.5], [-0.56, 0.02], [-0.6, 0.45], [-0.4, 0.9], [0, 1.06]];
    const far = 1.9;
    const left = arch.map(([x, y]) => at(x, y, far));
    const line = [...left, ...left.slice(0, -1).reverse().map((point) => new THREE.Vector3(-point.x, point.y, point.z))];
    parts.frame.push(beamAlong(line, thick, thick * 1.5));
    parts.seal.push(beamAlong(line.map((point) => point.clone().multiplyScalar(1.03)), thick * 1.35, thick * 0.5));
    parts.trim.push(beamAlong(line.map((point) => point.clone().multiplyScalar(0.955)), thick * 0.16, thick * 0.1));
    this.both((side) => {
      const point = (x, y, d) => at(x * side, y, d);
      if (!isTall) {
        // Parante que cruza hacia atrás y la baranda de la ventana lateral
        parts.frame.push(beamAlong([point(0.6, 0.45, 1.88), point(0.86, 0.72, 1.7), point(1.25, 0.98, 1.5)], thick * 0.9, thick * 1.2));
        parts.frame.push(beamAlong([point(0.42, -0.5, 1.75), point(0.75, -0.53, 1.6), point(1.2, -0.5, 1.4)], thick * 1.3, thick * 1.4));
        parts.seal.push(beamAlong([point(0.43, -0.43, 1.78), point(0.76, -0.46, 1.63), point(1.2, -0.43, 1.43)], thick * 0.5, thick * 0.5));
        parts.red.push(beamAlong([point(0.7, 0.56, 1.72), point(0.79, 0.65, 1.66), point(0.88, 0.73, 1.6)], thick * 0.24, thick * 0.3));
      }
      // Manijas y tornillos del arco
      const grip = isTall ? [[0.93, 0.1], [0.955, 0.24], [0.945, 0.38]] : [[0.555, 0.06], [0.585, 0.2], [0.592, 0.34]];
      parts.red.push(beamAlong(grip.map(([x, y]) => point(x, y, 1.76)), thick * 0.26, thick * 0.34));
      [0.12, 0.3, 0.7, 0.86].forEach((share) => {
        const spot = new THREE.CatmullRomCurve3(left).getPointAt(share).multiplyScalar(0.93);
        parts.trim.push(new THREE.SphereGeometry(thick * 0.1, 8, 6).translate(spot.x * -side, spot.y, spot.z));
      });
    });
    // Consola del techo, con tres luces
    const top = isTall ? 0.985 : 0.97;
    const lid = [at(-0.2, top - 0.09, 1.62), at(0.2, top - 0.09, 1.62), at(0.26, top + 0.12, 1.5), at(-0.26, top + 0.12, 1.5)];
    parts.panel.push(plate(...lid));
    [0.3, 0.5, 0.7].forEach((u, i) => parts[i === 1 ? 'amber' : 'cyan'].push(new THREE.SphereGeometry(thick * 0.07, 8, 6).translate(...onPlate(lid, u, 0.28).toArray())));
  }
  buildDash() {
    const { parts, at, isTall, size } = this;
    const thick = size * 0.2;
    const top = isTall ? -0.47 : -0.44;
    const half = isTall ? 0.62 : 0.4;
    // Visera: el borde de arriba del tablero
    const edge = [[-1.3, top - 0.12, 1.25], [-half - 0.14, top - 0.09, 1.42], [-half, top, 1.5], [0, top + 0.015, 1.52]];
    const line = [...edge, ...edge.slice(0, -1).reverse().map(([x, y, d]) => [-x, y, d])].map((spot) => at(...spot));
    parts.frame.push(beamAlong(line, thick * 0.62, thick * 1.8));
    parts.trim.push(beamAlong(line.map((point) => point.clone().multiplyScalar(0.94)), thick * 0.07, thick * 0.05));
    const low = -1.25;
    const middle = [at(-half * 0.8, low, 0.86), at(half * 0.8, low, 0.86), at(half, top - 0.05, 1.38), at(-half, top - 0.05, 1.38)];
    parts.panel.push(plate(...middle));
    const wings = [1, -1].map((side) => {
      const inner = [at(side * half * 0.8, low, 0.86), at(side * half, top - 0.05, 1.38)];
      const far = at(side * 1.35, top - 0.17, 1.12);
      const outer = [inner[0].clone().add(far).sub(inner[1]), far]; // plana: si no, las pantallas se hunden
      const corners = side > 0 ? [inner[0], outer[0], outer[1], inner[1]] : [outer[0], inner[0], inner[1], outer[1]];
      parts.panel.push(plate(...corners));
      parts.trim.push(beamAlong([inner[0], inner[0].clone().lerp(inner[1], 0.5), inner[1]], thick * 0.1, thick * 0.1));
      return corners;
    });
    // Pantallas: radar en el medio, y a los costados los sistemas y el blanco
    if (isTall) {
      this.addScreen('radar', middle, [0.27, 0.73], [0.52, 0.95]);
      this.addScreen('systems', middle, [0.03, 0.24], [0.68, 0.95]);
      this.addScreen('target', middle, [0.76, 0.97], [0.68, 0.95]);
    } else {
      this.addScreen('radar', middle, [0.24, 0.76], [0.5, 0.95]);
      this.addScreen('systems', wings[1], [0.56, 0.94], [0.52, 0.93]);
      this.addScreen('target', wings[0], [0.06, 0.44], [0.52, 0.93]);
    }
    const light = (kind, corners, u, v, wide = 0.05) => {
      const spot = onPlate(corners, u, v, 0.012);
      const box = new THREE.BoxGeometry(wide * size, 0.028 * size, 0.02);
      box.rotateX(-0.85).translate(...spot.toArray());
      parts[kind].push(box);
    };
    // Teclas
    for (let row = 0; row < 3; row++) {
      for (let i = 0; i < 8; i++) {
        const kind = ['key', 'key', 'amber', 'key', 'cyan', 'key', 'key', 'red'][(i * 3 + row * 5) % 8];
        light(kind, middle, 0.29 + i * 0.06, 0.44 - row * 0.065, 0.04);
      }
    }
    if (!isTall) {
      wings.forEach((corners, w) => {
        for (let row = 0; row < 2; row++) for (let i = 0; i < 5; i++) light(['key', 'amber', 'key', 'key', 'cyan'][(i + row * 2 + w) % 5], corners, (w ? 0.6 : 0.1) + i * 0.065, 0.44 - row * 0.07, 0.045);
      });
    }
    // Luces de alarma arriba del radar: se encienden cuando te apuntan de cerca
    for (let i = 0; i < 7; i++) {
      const spot = at((i - 3) * (isTall ? 0.075 : 0.034), top - 0.012, 1.36);
      parts.alarm.push(new THREE.BoxGeometry(0.05 * size, 0.018 * size, 0.02).translate(...spot.toArray()));
    }
  }
  addScreen(name, corners, [left, right], [low, high]) {
    const points = [[left, low], [right, low], [right, high], [left, high]].map(([u, v]) => onPlate(corners, u, v, 0.012));
    const canvas = document.createElement('canvas');
    canvas.width = 256;
    canvas.height = Math.round((256 * points[0].distanceTo(points[3])) / points[0].distanceTo(points[1]));
    const texture = new THREE.CanvasTexture(canvas);
    texture.minFilter = THREE.LinearFilter;
    texture.generateMipmaps = false;
    const geometry = plate(...points);
    geometry.setAttribute('uv', new THREE.Float32BufferAttribute([0, 0, 1, 0, 1, 1, 0, 0, 1, 1, 0, 1], 2));
    const mesh = new THREE.Mesh(geometry, new THREE.MeshBasicMaterial({ map: texture }));
    this.group.add(mesh);
    const [w, h] = [points[0].distanceTo(points[1]), points[0].distanceTo(points[3])];
    const rim = [[-0.05, -0.05 * (w / h)], [1.05, -0.05 * (w / h)], [1.05, 1 + 0.05 * (w / h)], [-0.05, 1 + 0.05 * (w / h)]].map(([u, v]) => onPlate(points, u, v, -0.004));
    this.parts.seal.push(plate(...rim));
    this.screens.push({ name, canvas, ctx: canvas.getContext('2d'), texture });
  }
  // Las dos palancas se mueven con lo que hace el jugador
  buildSticks() {
    const { at, isTall, size } = this;
    const dark = new THREE.MeshStandardMaterial({ color: 0x23272d, metalness: 0.35, roughness: 0.55 });
    const bright = new THREE.MeshStandardMaterial({ color: 0x7b8592, metalness: 0.8, roughness: 0.35 });
    const lamps = [0xff4a3a, 0xffc04a, 0x4ad8ff].map((color) => new THREE.MeshBasicMaterial({ color }));
    this.sticks = [-1, 1].map((side) => {
      const stick = new THREE.Group();
      const add = (geometry, material) => stick.add(new THREE.Mesh(geometry, material));
      add(new THREE.CylinderGeometry(0.075, 0.12, 0.12, 14).translate(0, 0, 0), bright);
      add(new THREE.CylinderGeometry(0.03, 0.045, 0.34, 10).translate(0, 0.2, 0), bright);
      add(new THREE.CylinderGeometry(0.062, 0.05, 0.3, 12).translate(0, 0.42, 0), dark);
      add(new THREE.SphereGeometry(0.088, 14, 10).scale(1, 0.72, 0.9).translate(0, 0.59, 0), dark);
      add(new THREE.BoxGeometry(0.035, 0.09, 0.05).translate(0, 0.5, -0.07), lamps[0]);
      lamps.forEach((lamp, i) => add(new THREE.SphereGeometry(0.017, 8, 6).translate((i - 1) * 0.045, 0.648 - Math.abs(i - 1) * 0.012, 0.03), lamp));
      stick.scale.setScalar(size * 0.62);
      stick.position.copy(at(side * (isTall ? 0.36 : 0.3), isTall ? -0.98 : -1.02, 0.92));
      stick.rotation.order = 'ZXY';
      stick.userData.lean = side * -0.08;
      this.group.add(stick);
      return stick;
    });
  }
  finish() {
    const solid = (color, metalness, roughness) => new THREE.MeshStandardMaterial({ color, metalness, roughness, map: platingTexture(), envMapIntensity: 0.6, side: THREE.DoubleSide });
    const light = (color) => new THREE.MeshBasicMaterial({ color });
    const { frame, panel, trim, seal, red } = COCKPIT_COLORS;
    const materials = {
      frame: solid(frame, 0.55, 0.5),
      panel: solid(panel, 0.35, 0.7),
      trim: solid(trim, 0.8, 0.35),
      seal: solid(seal, 0.1, 0.9),
      key: solid(0x5a626c, 0.05, 0.95),
      red: solid(red, 0.3, 0.45),
      amber: light(0xffa63a),
      cyan: light(0x4ad8ff),
      alarm: light(0x4a1512)
    };
    Object.entries(this.parts).forEach(([kind, list]) => {
      if (!list.length) return;
      const geometry = mergeParts(list);
      geometry.userData = {};
      this.group.add(new THREE.Mesh(geometry, materials[kind]));
    });
    this.alarm = materials.alarm;
  }
  dispose() {
    this.group.traverse(({ geometry, material }) => {
      geometry?.dispose();
      material?.dispose();
    });
    this.screens.forEach(({ texture }) => texture.dispose());
  }
}

// ---------- La vista ----------
class CockpitView {
  constructor(game) {
    this.game = game;
    this.isOn = false; // se está dibujando desde adentro
    this.yaw = 0; // giro por paso
    this.sway = { x: 0, y: 0, roll: 0 };
    this.camera = new THREE.PerspectiveCamera(60, 1, 0.4, 6000);
    this.camera.rotation.order = 'YXZ';
    this.inner = new THREE.PerspectiveCamera(60, 1, 0.05, 60);
    this.scene = new THREE.Scene();
    addShipLights(this.scene);
    this.lamp = new THREE.PointLight(0x7fc8ff, 0.35, 6); // el reflejo de las pantallas
    this.lamp.position.set(0, -0.5, -0.9);
    this.scene.add(this.lamp);
    this.hud = document.getElementById('cockpitHud');
    this.ctx = this.hud.getContext('2d');
    this.button = document.getElementById('viewBtn');
    this.button.addEventListener('click', () => {
      this.toggle();
      this.button.blur(); // si no, la barra espaciadora la aprieta de nuevo
    });
    try {
      this.wanted = localStorage.getItem(COCKPIT_KEY) === '1';
    } catch {
      this.wanted = false;
    }
    this.showButton();
  }
  toggle() {
    this.wanted = !this.wanted;
    try {
      localStorage.setItem(COCKPIT_KEY, this.wanted ? '1' : '0');
    } catch {
      // sin permiso para guardar: vale para esta partida
    }
    this.showButton();
    this.game.audioManager.play('switch', { volume: 0.6, rate: this.wanted ? 0.8 : 1.1 });
  }
  showButton() {
    this.button.setAttribute('aria-pressed', this.wanted);
    this.button.title = this.wanted ? 'Ver desde afuera (V)' : 'Ver desde la cabina (V)';
    this.button.setAttribute('aria-label', this.button.title);
  }
  // Se decide en cada cuadro: en los despegues y los saltos se sale solo, y después vuelve
  review() {
    const { game } = this;
    const isOn = this.wanted && game.gameStarted && game.landingState === 'none' && !game.warp && !game.isGameOver;
    if (isOn === this.isOn) return;
    this.isOn = isOn;
    Eye.on = isOn;
    document.getElementById('gameContainer').classList.toggle('in-cockpit', isOn);
    this.yaw = 0;
    game.minimapManager.canvas.style.transform = '';
    if (isOn) {
      this.resize();
      this.placeCamera();
    } else this.ctx.clearRect(0, 0, this.hud.width, this.hud.height);
  }
  resize() {
    const width = window.innerWidth;
    const height = viewHeight();
    if (this.width === width && this.height === height) return;
    Object.assign(this, { width, height });
    const aspect = width / height;
    // Parado se abre hacia arriba y abajo; acostado, hacia los costados
    const tanY = aspect < 1 ? Math.min(COCKPIT.tall, COCKPIT.narrow / aspect) : COCKPIT.wide / Math.max(1.5, aspect);
    this.tan = { x: tanY * aspect, y: tanY };
    [this.camera, this.inner].forEach((camera) => {
      camera.fov = (Math.atan(tanY) * 360) / Math.PI;
      camera.aspect = aspect;
      camera.updateProjectionMatrix();
    });
    const ratio = Math.min(window.devicePixelRatio || 1, 2);
    this.hud.width = width * ratio;
    this.hud.height = height * ratio;
    this.ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
    if (this.cockpit) {
      this.scene.remove(this.cockpit.group);
      this.cockpit.dispose();
    }
    this.cockpit = new Cockpit(this.tan.x, this.tan.y);
    this.scene.add(this.cockpit.group);
    this.nose = null;
  }
  // El frente de la nave elegida, visto desde el asiento: la misma nave del juego, sin motores ni brillo
  fitNose() {
    const type = this.game.selectedShipType;
    if (this.nose?.type === type) return;
    if (this.nose) this.scene.remove(this.nose.mesh);
    const mesh = ShipFactory.create(type);
    const { halo, flames, size } = mesh.userData;
    const glass = mesh.children.find((part) => part.userData.role === 'glass'); // la cúpula es esta misma cabina
    [halo, glass, ...flames, ...flames.map(({ userData }) => userData.flare)].forEach((part) => part && (part.visible = false));
    const { scale: grow = 1, away = 3.6, sides = NOSE_TOP.sides } = NOSES[type] ?? {};
    const scale = (7 * grow) / size;
    mesh.scale.setScalar(scale);
    mesh.rotation.y = Math.PI;
    // Los ojos van atrás y arriba: se sube la nave todo lo que se pueda sin que ninguna parte pase el límite
    let y = 0;
    mesh.children.forEach((part) => {
      if (!part.userData.isPart || !part.visible) return;
      const { array } = part.geometry.attributes.position;
      for (let i = 0; i < array.length; i += 3) {
        const far = array[i + 2] * scale + away;
        if (far < 0.5) continue;
        const isMiddle = Math.abs((array[i] * scale) / far / this.tan.x) < (this.tan.x < this.tan.y ? 0.6 : 0.36);
        y = Math.min(y, (isMiddle ? NOSE_TOP.middle : sides) * far * this.tan.y - array[i + 1] * scale);
      }
    });
    mesh.position.set(0, y, -away);
    this.scene.add(mesh);
    this.nose = { type, mesh, y: mesh.position.y };
  }
  placeCamera() {
    const { game, camera, sway } = this;
    const { x, z } = game.playerShip.position;
    const heading = game.playerShip.rotation.y;
    const shake = Math.max(0, 1 - (game.tick - (this.hitAt ?? -99)) / 14) * 0.35;
    const jolt = () => (Math.random() - 0.5) * shake;
    camera.position.set(x + jolt(), 5 + COCKPIT.height + sway.y + jolt(), z + jolt());
    camera.rotation.set(-COCKPIT.pitch, heading + Math.PI, sway.roll);
    camera.updateMatrixWorld();
    Eye.set(camera);
  }
  // Un paso del juego: la cabina se balancea con los giros
  step(turnInput) {
    const { sway, game } = this;
    this.yaw += (turnInput * COCKPIT.turn - this.yaw) * 0.13;
    sway.roll += (-this.yaw * 2.6 - sway.roll) * 0.08;
    sway.x += (this.yaw * 2.2 - sway.x) * 0.1;
    const t = game.tick / 60;
    sway.y = 0.1 * Math.sin(t * 1.7) + 0.05 * Math.sin(t * 2.9);
    return this.yaw;
  }
  // Hacia dónde van los disparos: si hay un enemigo casi en la mira, se corrige un poco. Con el pulgar no se apunta tan fino
  aim() {
    const { game } = this;
    const { x, z } = game.playerShip.position;
    const heading = game.playerShip.rotation.y;
    let best = heading;
    let least = Infinity;
    game.enemies.forEach((enemy) => {
      if (enemy.health <= 0 || !enemy.mesh.visible) return;
      const { position } = enemy.mesh;
      const away = Math.hypot(position.x - x, position.z - z);
      if (away > 100) return;
      const time = Math.min(45, away / CONFIG.bullet.speed);
      const angle = Math.atan2(position.x + (enemy.data.vx || 0) * time - x, position.z + (enemy.data.vz || 0) * time - z);
      const off = Math.abs(Math.atan2(Math.sin(angle - heading), Math.cos(angle - heading)));
      if (off > COCKPIT.help + Math.min(0.3, enemy.hitRadius / away) || off > least) return;
      least = off;
      best = angle;
    });
    this.locked = least < Infinity;
    return best;
  }
  // Dónde se ve un punto del espacio. isAhead: está delante de los ojos
  project(spot) {
    const point = new THREE.Vector3(spot.x, spot.y ?? 5, spot.z).applyMatrix4(this.camera.matrixWorldInverse);
    const far = Math.max(0.01, -point.z);
    return { x: point.x / far / this.tan.x, y: point.y / far / this.tan.y, isAhead: point.z < -0.5, side: Math.atan2(point.x, -point.z) };
  }

  // ---------- Dibujo ----------
  render(renderer) {
    const { game } = this;
    const { scene, fx, backdrop } = game;
    this.resize();
    this.fitNose();
    this.placeCamera();
    // Lo que solo sirve visto desde arriba se esconde, y el mapa se arma alrededor de la nave, que en los bordes da la vuelta
    const hidden = [game.playerShip, game.playerHalo, game.playerBubble, game.waypointIndicator].filter((mesh) => mesh?.visible);
    hidden.forEach((mesh) => (mesh.visible = false));
    const bodies = [...game.planets.flatMap(({ mesh, air }) => (air ? [mesh, air] : [mesh])), ...game.docks.map(({ mesh }) => mesh), ...game.holes.map(({ mesh }) => mesh), ...game.threatAreas.map(({ mesh }) => mesh)];
    // Las zonas pintadas en el piso, de tan bajo, parecían un mar
    const floor = game.scenery.filter(({ geometry }) => geometry === unitPlane);
    floor.forEach((mesh) => (mesh.visible = false));
    const places = bodies.map(({ position }) => position.clone());
    bodies.forEach(({ position }) => Object.assign(position, game.near(position)));
    // La estación se inclina hacia quien la mira: de canto no se entendería qué es
    const spins = game.docks.map(({ mesh }) => mesh.rotation.y);
    game.docks.forEach(({ mesh }) => {
      const { x, z } = mesh.position;
      const [dx, dz] = [this.camera.position.x - x, this.camera.position.z - z];
      const length = Math.hypot(dx, dz) || 1;
      mesh.quaternion.premultiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(dz / length, 0, -dx / length), 0.62));
    });
    const { domElement } = renderer;
    const before = fx.scale.value;
    fx.scale.value = domElement.height / (this.tan.y * 2);
    fx.look(true);
    backdrop.look(this.camera, this.tan);
    EYE.value = 1;
    renderer.render(scene, this.camera);
    EYE.value = 0;
    backdrop.look(null);
    fx.look(false);
    fx.scale.value = before;
    game.docks.forEach(({ mesh }, i) => mesh.rotation.set(0, spins[i], 0));
    floor.forEach((mesh) => (mesh.visible = true));
    bodies.forEach(({ position }, i) => position.copy(places[i]));
    hidden.forEach((mesh) => (mesh.visible = true));
    this.drawInside(renderer);
    this.drawHud();
  }
  drawInside(renderer) {
    const { game, cockpit, sway, nose } = this;
    const { player, stats, tick } = game;
    cockpit.group.position.set(sway.x * 0.35, sway.y * 0.05, 0);
    cockpit.group.rotation.z = -sway.roll * 0.12;
    nose.mesh.position.x = sway.x * 1.2;
    nose.mesh.position.y = nose.y + sway.y * 0.25;
    nose.mesh.rotation.z = sway.roll * 0.5;
    const { moveX = 0, moveZ = 0 } = this.input ?? {};
    cockpit.sticks.forEach((stick, i) => {
      const { lean } = stick.userData;
      stick.rotation.z += (lean - moveX * 0.24 - stick.rotation.z) * 0.2;
      stick.rotation.x += ((i ? 0 : moveZ * 0.24) - 0.12 - stick.rotation.x) * 0.2;
    });
    const isTargeted = this.threats?.some(({ away, enemy }) => away < 90 && enemy.attacking);
    cockpit.alarm.color.setHex(isTargeted && tick % 30 < 18 ? 0xff3a2a : 0x4a1512);
    this.lamp.color.setHex(player.health < stats.health * 0.3 ? 0xff6a5a : 0x7fc8ff);
    if (tick % 5 === 0 || !this.wasDrawn) this.drawScreens();
    this.wasDrawn = true;
    this.scene.environment = game.scene.environment;
    // Primero el frente de la nave y después la cabina, que siempre queda por delante
    renderer.autoClear = false;
    [nose.mesh, cockpit.group].forEach((layer) => {
      nose.mesh.visible = layer === nose.mesh;
      cockpit.group.visible = !nose.mesh.visible;
      renderer.clearDepth();
      renderer.render(this.scene, this.inner);
    });
    renderer.autoClear = true;
  }
  drawScreens() {
    const { game } = this;
    this.cockpit.screens.forEach(({ name, canvas, ctx, texture }) => {
      const { width: w, height: h } = canvas;
      ctx.fillStyle = '#04141c';
      ctx.fillRect(0, 0, w, h);
      ctx.strokeStyle = 'rgba(90, 210, 240, 0.35)';
      ctx.lineWidth = 2;
      this[`draw_${name}`](ctx, w, h, game);
      texture.needsUpdate = true;
    });
  }
  // Lo de alrededor, con el frente de la nave hacia arriba
  draw_radar(ctx, w, h, game) {
    const [cx, cy] = [w / 2, h * 0.62];
    const reach = 190;
    const scale = (h * 0.56) / reach;
    [0.33, 0.66, 1].forEach((share) => {
      ctx.beginPath();
      ctx.arc(cx, cy, h * 0.56 * share, 0, Math.PI * 2);
      ctx.stroke();
    });
    ctx.beginPath();
    [-this.tan.x, this.tan.x].forEach((side) => {
      ctx.moveTo(cx, cy);
      ctx.lineTo(cx + side * h, cy - h);
    });
    ctx.stroke();
    const heading = game.playerShip.rotation.y;
    const { position } = game.playerShip;
    const dot = (spot, radius, color) => {
      const [dx, dz] = [game.world.wrap(spot.x - position.x), game.world.wrap(spot.z - position.z)];
      const right = -dx * Math.cos(heading) + dz * Math.sin(heading);
      const front = dx * Math.sin(heading) + dz * Math.cos(heading);
      ctx.fillStyle = color;
      ctx.beginPath();
      ctx.arc(cx + right * scale, cy - front * scale, radius, 0, Math.PI * 2);
      ctx.fill();
    };
    game.planets.forEach(({ center, config, sun }) => dot(center, Math.max(4, config.radius * scale), sun ? '#ffe9b0' : 'rgba(120, 170, 200, 0.6)'));
    game.docks.forEach(({ center }) => dot(center, 7, '#7dffc0'));
    game.saga.actors.forEach((actor) => actor.mark && dot(actor, 6, actor.mark));
    game.enemies.forEach(({ health, data }) => health > 0 && !data.stealth && dot(data, data.boss ? 8 : 5, '#ff5a68'));
    ctx.fillStyle = '#6ff4ff';
    ctx.beginPath();
    ctx.moveTo(cx, cy - 11);
    ctx.lineTo(cx + 8, cy + 8);
    ctx.lineTo(cx - 8, cy + 8);
    ctx.fill();
  }
  draw_systems(ctx, w, h, { player, stats }) {
    const rows = [
      ['ESC', player.shield / stats.shield, '#4f8cff'],
      ['CAS', player.health / stats.health, '#4fdc5a'],
      ['ENE', player.energy / stats.energy, '#ffc24a']
    ];
    ctx.font = `700 ${Math.round(h * 0.15)}px Oxanium, sans-serif`;
    ctx.textBaseline = 'middle';
    rows.forEach(([label, share, color], i) => {
      const y = h * (0.2 + i * 0.3);
      ctx.fillStyle = '#9fdcec';
      ctx.textAlign = 'left';
      ctx.fillText(label, w * 0.05, y);
      for (let k = 0; k < 10; k++) {
        ctx.fillStyle = k < Math.ceil(share * 10) ? color : 'rgba(120, 160, 180, 0.18)';
        ctx.fillRect(w * (0.34 + k * 0.062), y - h * 0.09, w * 0.046, h * 0.18);
      }
    });
  }
  draw_target(ctx, w, h) {
    const [near] = this.threats ?? [];
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = near ? '#ff8a94' : '#5f9fb0';
    ctx.font = `700 ${Math.round(h * 0.15)}px Oxanium, sans-serif`;
    if (!near) {
      ctx.fillText('SIN BLANCO', w / 2, h / 2);
      return;
    }
    const { enemy, away } = near;
    ctx.fillText(enemy.name.toUpperCase(), w / 2, h * 0.22, w * 0.92);
    ctx.fillStyle = '#e8f8ff';
    ctx.font = `700 ${Math.round(h * 0.26)}px Oxanium, sans-serif`;
    ctx.fillText(Math.round(away), w / 2, h * 0.53);
    ctx.strokeRect(w * 0.1, h * 0.76, w * 0.8, h * 0.12);
    ctx.fillStyle = '#ff5a68';
    ctx.fillRect(w * 0.1, h * 0.76, w * 0.8 * Math.max(0, enemy.health / enemy.data.maxHp), h * 0.12);
  }

  // ---------- Marcas sobre el parabrisas ----------
  drawHud() {
    const { game, ctx, width, height } = this;
    ctx.clearRect(0, 0, width, height);
    const { position } = game.playerShip;
    const heading = game.playerShip.rotation.y;
    const toPixels = ({ x, y }) => [(x * 0.5 + 0.5) * width, (y * -0.5 + 0.5) * height];
    this.threats = game.enemies
      .filter(({ health, mesh }) => health > 0 && mesh.visible)
      .map((enemy) => ({ enemy, away: Math.hypot(enemy.mesh.position.x - position.x, enemy.mesh.position.z - position.z) }))
      .filter(({ enemy, away }) => away < (enemy.data.boss ? 260 : 170))
      .sort((a, b) => a.away - b.away)
      .slice(0, 8);
    ctx.lineJoin = ctx.lineCap = 'round';
    // Nada se marca sobre el tablero
    ctx.save();
    ctx.beginPath();
    ctx.rect(0, 0, width, height * (this.cockpit.isTall ? 0.735 : 0.71));
    ctx.clip();
    this.threats.forEach(({ enemy, away }, i) => this.markThreat(enemy, away, i === 0, toPixels));
    this.markGoal(toPixels);
    ctx.restore();
    // Mira: donde llegan los disparos
    const [x, y] = toPixels(this.project({ x: position.x + Math.sin(heading) * 75, y: 5, z: position.z + Math.cos(heading) * 75 }));
    const color = this.locked ? '#ffd35c' : '#7af0ff';
    this.stroke(color, 2, () => {
      ctx.arc(x, y, 13, 0, Math.PI * 2);
      [0, 1, 2, 3].forEach((i) => {
        const [dx, dy] = [Math.round(Math.cos((i * Math.PI) / 2)), Math.round(Math.sin((i * Math.PI) / 2))];
        ctx.moveTo(x + dx * 8, y + dy * 8);
        ctx.lineTo(x + dx * 20, y + dy * 20);
      });
      ctx.moveTo(x + 1, y);
      ctx.arc(x, y, 1, 0, Math.PI * 2);
    });
  }
  // Línea de color con borde oscuro, para que se lea sobre cualquier fondo
  stroke(color, wide, draw) {
    const { ctx } = this;
    ctx.beginPath();
    draw();
    ctx.strokeStyle = 'rgba(0, 10, 16, 0.7)';
    ctx.lineWidth = wide + 2.5;
    ctx.stroke();
    ctx.strokeStyle = color;
    ctx.lineWidth = wide;
    ctx.stroke();
  }
  // Al costado de la pantalla, por dónde está algo que no se ve
  edgeArrow(side, y, color, text = '') {
    const { ctx, width } = this;
    const x = side > 0 ? width - 16 : 16;
    const way = side > 0 ? 1 : -1;
    this.stroke(color, 3, () => {
      ctx.moveTo(x - way * 5, y - 9);
      ctx.lineTo(x + way * 5, y);
      ctx.lineTo(x - way * 5, y + 9);
    });
    if (text) this.write(text, x - way * 14, y, color, side > 0 ? 'right' : 'left');
  }
  write(text, x, y, color, align = 'center') {
    const { ctx } = this;
    ctx.font = '700 12px Oxanium, sans-serif';
    ctx.textAlign = align;
    ctx.textBaseline = 'middle';
    ctx.strokeStyle = 'rgba(0, 0, 0, 0.8)';
    ctx.lineWidth = 3;
    ctx.strokeText(text, x, y);
    ctx.fillStyle = color;
    ctx.fillText(text, x, y);
  }
  isInView({ x, y, isAhead }) {
    return isAhead && Math.abs(x) < 0.97 && Math.abs(y) < 0.97;
  }
  markThreat(enemy, away, isNearest, toPixels) {
    const { ctx, height } = this;
    const spot = this.project(enemy.mesh.position);
    if (!this.isInView(spot)) {
      if (away < 120 && enemy.attacking) this.edgeArrow(spot.side, height * (0.42 + 0.028 * (enemy.id % 5)), '#ff5a68');
      return;
    }
    const [x, y] = toPixels(spot);
    const size = Math.max(11, Math.min(90, ((enemy.hitRadius * 1.5) / away / this.tan.y) * height * 0.5));
    const corner = size * 0.4;
    this.stroke(isNearest ? '#ff5a68' : 'rgba(255, 120, 130, 0.75)', isNearest ? 2 : 1.4, () =>
      [[1, 1], [1, -1], [-1, 1], [-1, -1]].forEach(([sx, sy]) => {
        ctx.moveTo(x + sx * size, y + sy * (size - corner));
        ctx.lineTo(x + sx * size, y + sy * size);
        ctx.lineTo(x + sx * (size - corner), y + sy * size);
      })
    );
    if (isNearest) this.write(Math.round(away), x, y + size + 11, '#ffb0b6');
  }
  // El destino: un rombo donde está, o una flecha al costado si quedó afuera
  markGoal(toPixels) {
    const { game, ctx, height } = this;
    const { waypoint } = game.minimapManager;
    if (!waypoint || !game.waypointIndicator) return;
    const { position } = game.playerShip;
    const place = game.near(waypoint);
    const away = Math.max(0, Math.hypot(place.x - position.x, place.z - position.z) - (waypoint.planet?.config.radius ?? 0));
    const spot = this.project({ ...place, y: 5 });
    const text = String(Math.round(away));
    if (!this.isInView(spot)) {
      this.edgeArrow(spot.side, height * 0.36, '#ffd35c', text);
      return;
    }
    const [x, middle] = toPixels(spot);
    const y = Math.min(middle, height * 0.62) - 26;
    this.stroke('#ffd35c', 2.4, () => {
      ctx.moveTo(x, y - 9);
      ctx.lineTo(x + 8, y);
      ctx.lineTo(x, y + 9);
      ctx.lineTo(x - 8, y);
      ctx.closePath();
    });
    if (waypoint.actor?.tag) this.write(text, x + 14, y, '#ffe08a', 'left'); // arriba va su cartel
    else this.write(text, x, y - 19, '#ffe08a');
  }
}
