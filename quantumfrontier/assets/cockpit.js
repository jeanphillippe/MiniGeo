/*
 * Quantum Frontier: la vista desde la cabina
 * El juego sigue siendo el mismo: todo vuela en un solo plano, y esta vista lo mira desde adentro de la nave en vez de desde arriba.
 * La nave se inclina, sube, baja y cabecea, pero solo a la vista: no cambia dónde está ni adónde pegan los disparos.
 * Se dibuja en tres pasadas: el espacio con una cámara con perspectiva, el frente de la nave y la cabina (cabin.js).
 * No hay barras ni mapa en las esquinas: los datos son luces alrededor de la mira, y el radar flota en el medio.
 * Los planos con luz (motores, disparos, soles) están pensados para verse desde arriba: Eye, en ships.js, los gira hacia los ojos.
 * Índice: COCKPIT (medidas) · Radar y TargetHologram (hologramas) · Dissolve (fundido) · CockpitView (mandos, cámara, puntería y marcas)
 * Al despegar, aterrizar, saltar de sistema o perder se ve desde afuera. El pase de una vista a la otra es un viaje de la cámara (advance y placeBetween).
 * Se carga después de cabin.js y antes de quantumfrontier.js.
 */

// ---------- Medidas ----------
const COCKPIT = {
  height: 3.6, // cuánto más arriba que las naves van los ojos: así las que están cerca se ven más abajo y se nota la distancia
  pitch: 0.085, // cuánto mira hacia abajo
  wide: 1.06, // medio ancho de lo que se ve, acostado (tangente del ángulo)
  narrow: 0.6, // lo mismo, parado
  tall: 1.06, // medio alto máximo
  turn: 0.036, // giro por paso con el mando a fondo
  lean: 0.42, // cuánto se inclina la vista en un giro a fondo, en radianes
  rise: 2.2, // cuánto sube en los giros
  gain: 0.06, // qué tan rápido toma velocidad
  glide: 0.026, // qué tan rápido la pierde al soltar: menos es más inercia
  grip: 0.075, // qué tan rápido deja de irse de costado después de girar
  back: 0.6, // qué parte del empuje queda marcha atrás
  drag: 0.0055, // giro por píxel al arrastrar el dedo sobre el vidrio o desde el botón de disparo
  help: 0.1, // la puntería se corrige sola hasta este ángulo
  boot: 45, // pasos que tarda en armarse
  fly: 78, // pasos del viaje entre las dos vistas
  calm: 24, // lo mismo, para quien pidió menos movimiento
  fade: 0.28, // qué parte del viaje es también un fundido
  near: 0.8, // en qué parte del viaje se empieza a armar la cabina
  far: 700 // de dónde parte: cuanto más lejos, más parecida a la vista de siempre
};
const COCKPIT_KEY = 'quantumfrontier-cabina';
const ease = (value) => 1 - (1 - Math.max(0, Math.min(1, value))) ** 3;

// ---------- Hologramas ----------
const holoMaterial = (props) => new THREE.MeshBasicMaterial({ transparent: true, depthWrite: false, depthTest: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, ...props });
const radarTexture = () =>
  cached('radar', () =>
    paintLight(512, 512, (ctx, w) => {
      const c = w / 2;
      const glow = ctx.createRadialGradient(c, c, 0, c, c, c);
      glow.addColorStop(0, 'rgba(111,240,255,0.30)');
      glow.addColorStop(0.75, 'rgba(60,170,210,0.10)');
      glow.addColorStop(1, 'rgba(60,170,210,0)');
      ctx.fillStyle = glow;
      ctx.fillRect(0, 0, w, w);
      ctx.strokeStyle = 'rgba(111,240,255,0.55)';
      [0.32, 0.63, 0.94].forEach((share, i) => {
        ctx.lineWidth = i === 2 ? 5 : 2;
        ctx.beginPath();
        ctx.arc(c, c, c * share, 0, 6.3);
        ctx.stroke();
      });
      ctx.lineWidth = 2;
      for (let i = 0; i < 60; i++) {
        const [cos, sin] = [Math.cos(i * 0.10472), Math.sin(i * 0.10472)];
        const from = i % 5 ? 0.89 : 0.83;
        ctx.beginPath();
        ctx.moveTo(c + cos * c * from, c + sin * c * from);
        ctx.lineTo(c + cos * c * 0.93, c + sin * c * 0.93);
        ctx.stroke();
      }
    })
  );
const sweepTexture = () =>
  cached('sweep', () =>
    paintLight(256, 256, (ctx, w) => {
      const c = w / 2;
      for (let i = 0; i < 60; i++) {
        ctx.fillStyle = `rgba(111,240,255,${(0.34 * (1 - i / 60) ** 2).toFixed(3)})`;
        ctx.beginPath();
        ctx.moveTo(c, c);
        ctx.arc(c, c, c * 0.92, -i * 0.02 - 0.021, -i * 0.02);
        ctx.fill();
      }
    })
  );
// Lo de alrededor, proyectado entre las manos con el frente de la nave hacia adelante. Lo que está lejos queda en el borde
class Radar {
  constructor({ radarSpot, radarSize, lens }) {
    this.group = new THREE.Group();
    this.size = radarSize;
    this.disc = new THREE.Group();
    this.disc.position.copy(radarSpot);
    this.disc.rotation.x = 0.3;
    const flat = () => new THREE.PlaneGeometry(2, 2).rotateX(-Math.PI / 2);
    // Un velo oscuro debajo: sobre una nave clara, la luz sola no se leería
    const veil = new THREE.Mesh(new THREE.CircleGeometry(0.95, 40).rotateX(-Math.PI / 2), holoMaterial({ color: 0x03121c, opacity: 0.6, blending: THREE.NormalBlending }));
    this.floor = new THREE.Mesh(flat(), holoMaterial({ map: radarTexture(), opacity: 0.9 }));
    this.sweep = new THREE.Mesh(flat(), holoMaterial({ map: sweepTexture() }));
    [veil, this.floor, this.sweep].forEach((mesh) => mesh.scale.setScalar(radarSize));
    // El haz que sale de la lente
    const beam = new THREE.Mesh(new THREE.CylinderGeometry(radarSize * 0.92, radarSize * 0.22, 1, 40, 1, true), holoMaterial({ color: HOLO, opacity: 0.07 }));
    beam.position.copy(radarSpot).add(lens).multiplyScalar(0.5);
    beam.scale.y = radarSpot.distanceTo(lens);
    const shapes = {
      ship: new THREE.ConeGeometry(0.036, 0.1, 4).rotateX(-Math.PI / 2),
      ball: new THREE.SphereGeometry(1, 16, 12),
      dock: new THREE.OctahedronGeometry(0.05),
      goal: new THREE.TorusGeometry(0.07, 0.012, 6, 24).rotateX(Math.PI / 2)
    };
    this.shapes = shapes;
    this.dots = Array.from({ length: 44 }, () => {
      const dot = new THREE.Mesh(shapes.ship, holoMaterial({ color: HOLO, blending: THREE.NormalBlending }));
      dot.visible = false;
      this.disc.add(dot);
      return dot;
    });
    const own = new THREE.Mesh(new THREE.ConeGeometry(0.05, 0.15, 3).rotateX(-Math.PI / 2).scale(1, 0.4, 1), holoMaterial({ color: 0xffffff }));
    own.scale.setScalar(radarSize);
    this.disc.add(veil, this.floor, this.sweep, own);
    [beam, veil, this.floor, this.sweep, own].forEach((mesh, i) => (mesh.renderOrder = 10 + i));
    this.dots.forEach((dot) => (dot.renderOrder = 16));
    this.beam = beam;
    this.group.add(beam, this.disc);
  }
  update(game) {
    const { world, playerShip, tick } = game;
    const { position } = playerShip;
    const heading = playerShip.rotation.y;
    const [cos, sin] = [Math.cos(heading), Math.sin(heading)];
    let next = 0;
    // near: hasta dónde llega el radar. Los planetas se ven de mucho más lejos, apretados contra el borde
    const put = (spot, shape, color, scale, { reach = 200, lift = 0.05, turn = null } = {}) => {
      const dot = this.dots[next];
      if (!dot) return;
      const [dx, dz] = [world.wrap(spot.x - position.x), world.wrap(spot.z - position.z)];
      const away = Math.hypot(dx, dz) || 1;
      if (away > reach) return;
      next++;
      const share = away < 200 ? (away / 200) * 0.72 : 0.72 + 0.2 * Math.min(1, (away - 200) / 900);
      const right = ((-dx * cos + dz * sin) / away) * share;
      const front = ((dx * sin + dz * cos) / away) * share;
      dot.visible = true;
      dot.geometry = this.shapes[shape];
      dot.material.color.setHex(color);
      dot.scale.setScalar(this.size * scale);
      dot.position.set(right * this.size, lift * this.size, -front * this.size);
      dot.rotation.y = turn === null ? 0 : turn - heading;
    };
    const { waypoint } = game.minimapManager;
    if (waypoint) put(waypoint, 'goal', 0xffd35c, 1 + 0.25 * Math.sin(tick / 9), { reach: Infinity, lift: 0.02 });
    game.docks.forEach(({ center }) => put(center, 'dock', 0x7dffc0, 1.1, { reach: Infinity }));
    game.enemies.forEach(({ health, data, attacking }) => {
      if (health > 0 && !data.stealth) put(data, 'ship', attacking ? 0xff4a5a : 0xff9a6a, data.boss ? 1.9 : 1.1, { turn: data.r });
    });
    game.saga.actors.forEach((actor) => actor.mark && put(actor, 'ship', new THREE.Color(actor.mark).getHex(), 1.4, { turn: actor.r, reach: 900 }));
    game.net.getPlayerPositions().forEach((player) => put(player.position, 'ship', 0x6fffb0, 1.2));
    game.holes.forEach(({ center }) => put(center, 'ball', 0xa060ff, 0.07, { reach: 1200, lift: 0 }));
    game.planets.forEach(({ center, config, sun }) => put(center, 'ball', sun ? 0xffd890 : config.color, Math.max(0.035, config.radius / 620), { reach: 1200, lift: 0 }));
    for (let i = next; i < this.dots.length; i++) this.dots[i].visible = false;
    this.sweep.rotation.y = -tick * 0.035;
  }
}
// El enemigo más cercano, en chico y girando, con su vida
class TargetHologram {
  constructor(spot, size) {
    this.size = size;
    this.group = new THREE.Group();
    this.group.position.copy(spot);
    this.model = new THREE.Group();
    this.model.rotation.x = 0.45;
    this.wire = holoMaterial({ color: 0xff5a68, wireframe: true, opacity: 0.09 });
    this.fill = holoMaterial({ color: 0xff2a3c, opacity: 0.07 });
    const base = new THREE.Mesh(new THREE.TorusGeometry(size * 0.95, size * 0.018, 6, 40).rotateX(Math.PI / 2 - 0.35), holoMaterial({ color: 0xff7a84, opacity: 0.7 }));
    base.position.y = -size * 0.62;
    this.canvas = document.createElement('canvas');
    this.canvas.width = 384;
    this.canvas.height = 144;
    this.texture = new THREE.CanvasTexture(this.canvas);
    this.texture.minFilter = THREE.LinearFilter;
    this.texture.generateMipmaps = false;
    const label = new THREE.Mesh(new THREE.PlaneGeometry(size * 2.5, size * 0.94), holoMaterial({ map: this.texture }));
    label.position.y = -size * 1.18;
    this.group.add(this.model, base, label);
    this.open = 0;
  }
  update(near, tick) {
    const enemy = near?.enemy ?? null;
    this.open += ((enemy ? 1 : 0) - this.open) * 0.16;
    this.group.visible = this.open > 0.03;
    this.group.scale.set(this.open, Math.max(0.03, this.open ** 2), this.open);
    if (enemy && (enemy !== this.enemy || enemy.mesh !== this.mesh)) this.take(enemy);
    if (!this.group.visible) return;
    this.model.rotation.y += 0.018;
    if (enemy && tick % 6 === 0) this.write(near);
  }
  take(enemy) {
    this.enemy = enemy;
    this.mesh = enemy.mesh;
    this.model.clear();
    const spin = new THREE.Group();
    const scale = (this.size * 1.7) / (enemy.mesh.userData.size || 8);
    enemy.mesh.children.forEach((part) => {
      if (!part.isMesh || !(part.userData.isPart || part.geometry.type === 'IcosahedronGeometry')) return;
      [this.fill, this.wire].forEach((material) => {
        const copy = new THREE.Mesh(part.geometry, material);
        copy.scale.copy(part.scale);
        spin.add(copy);
      });
    });
    spin.scale.setScalar(scale);
    this.model.add(spin);
  }
  write({ enemy, away }) {
    const { canvas, texture } = this;
    const ctx = canvas.getContext('2d');
    ctx.fillStyle = '#000';
    ctx.fillRect(0, 0, 384, 144);
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = '#ffb4ba';
    ctx.font = '700 40px Oxanium, sans-serif';
    ctx.fillText(enemy.name, 192, 34, 370);
    ctx.fillStyle = 'rgba(255,90,104,0.35)';
    ctx.fillRect(40, 68, 304, 12);
    ctx.fillStyle = '#ff5a68';
    ctx.fillRect(40, 68, 304 * Math.max(0, enemy.health / enemy.data.maxHp), 12);
    ctx.fillStyle = '#ffffff';
    ctx.font = '700 38px Oxanium, sans-serif';
    ctx.fillText(Math.round(away), 192, 114);
    texture.needsUpdate = true;
  }
  dispose() {
    this.texture.dispose();
  }
}

// ---------- El pase entre las dos vistas ----------
// Copia lo que hay en la pantalla y después lo dibuja encima, cada vez más transparente
class Dissolve {
  constructor() {
    this.scene = new THREE.Scene();
    this.camera = new THREE.Camera();
    this.uniforms = { map: { value: null }, opacity: { value: 1 } };
    const sheet = new THREE.Mesh(
      new THREE.PlaneGeometry(2, 2),
      new THREE.ShaderMaterial({
        uniforms: this.uniforms,
        transparent: true,
        depthTest: false,
        depthWrite: false,
        vertexShader: 'varying vec2 at; void main() { at = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }',
        fragmentShader: 'precision mediump float; varying vec2 at; uniform sampler2D map; uniform float opacity; void main() { gl_FragColor = vec4(texture2D(map, at).rgb, opacity); }'
      })
    );
    sheet.frustumCulled = false;
    this.scene.add(sheet);
  }
  take(renderer) {
    const { width, height } = renderer.domElement;
    if (this.width !== width || this.height !== height) {
      this.uniforms.map.value?.dispose();
      const texture = new THREE.DataTexture(new Uint8Array(width * height * 3), width, height, THREE.RGBFormat);
      texture.minFilter = texture.magFilter = THREE.LinearFilter;
      Object.assign(this, { width, height });
      this.uniforms.map.value = texture;
    }
    renderer.copyFramebufferToTexture(new THREE.Vector2(), this.uniforms.map.value);
  }
  draw(renderer, opacity) {
    this.uniforms.opacity.value = opacity;
    renderer.autoClear = false;
    renderer.render(this.scene, this.camera);
    renderer.autoClear = true;
  }
}
const mix = (from, to, share) => from + (to - from) * share;
const slow = (value) => value * value * (3 - 2 * value); // arranca y termina despacio
const nearTurn = (turn) => Math.atan2(Math.sin(turn), Math.cos(turn));

// ---------- La vista ----------
class CockpitView {
  constructor(game) {
    this.game = game;
    this.isOn = false; // se maneja desde adentro
    this.isSeen = false; // la dibuja esta cámara: también mientras viaja
    this.view = 0;
    this.boot = 0; // cuánto de la cabina está armado
    this.nudge = 0; // lo que un planeta desvía el rumbo, por paso
    this.ground = null;
    this.dissolve = new Dissolve();
    this.yaw = 0; // giro por paso
    this.turned = 0; // lo que falta girar por el dedo que arrastra
    this.glance = 0; // cuánto se mira hacia arriba o abajo con ese dedo
    this.pose = { roll: 0, pitch: 0, rise: 0, rush: 0 }; // solo a la vista
    this.input = { turn: 0, push: 0 };
    this.isCalm = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    this.camera = new THREE.PerspectiveCamera(60, 1, 0.4, 6000);
    this.camera.rotation.order = 'YXZ';
    this.inner = new THREE.PerspectiveCamera(60, 1, 0.05, 60);
    this.scene = new THREE.Scene();
    addShipLights(this.scene);
    const rim = new THREE.DirectionalLight(0xffffff, 0.5); // recorta los guantes contra el fondo
    rim.position.set(1.5, 2, -3);
    this.lamp = new THREE.PointLight(HOLO, 0.7, 3); // la luz del holograma
    this.rim = rim;
    this.scene.add(rim, this.lamp);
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
  // Un paso del pase entre las dos vistas. view va de 0, desde afuera, a 1, desde adentro.
  // Al despegar entra mientras la nave termina de salir, así al tomar el mando ya casi llegó
  advance() {
    const { game, pose } = this;
    const isFlying = this.wanted && !game.warp && !game.isGameOver;
    const isFree = isFlying && game.landingState === 'none';
    const isLeaving = isFlying && game.landingState === 'taking_off' && game.landingProgress > 0.7;
    if (isFlying && game.landingState === 'taking_off') this.prepare();
    const goal = isFree || isLeaving ? 1 : 0;
    const step = 1 / (this.isCalm ? COCKPIT.calm : COCKPIT.fly);
    this.view = goal ? Math.min(1, this.view + step) : Math.max(0, this.view - step);
    if (goal && this.view > COCKPIT.near && !this.boot) game.audioManager.play('open', { volume: 0.5, rate: 0.6 });
    // La cabina se arma cuando los ojos ya están llegando, y se abre apenas empiezan a salir
    this.boot = goal && this.view > COCKPIT.near ? Math.min(COCKPIT.boot, this.boot + 1) : Math.max(0, this.boot - (goal ? 0 : 2.6));
    this.setOn(isFree && this.view > 0.66);
    if (!this.isOn) Object.keys(pose).forEach((key) => (pose[key] *= 0.93));
  }
  // Mientras se está adentro, los mandos y los datos son los de la cabina
  setOn(isOn) {
    if (isOn === this.isOn) return;
    this.isOn = isOn;
    document.getElementById('gameContainer').classList.toggle('in-cockpit', isOn);
    this.yaw = this.turned = this.glance = this.nudge = 0;
  }
  // Arma todo antes de que haga falta, para que el pase no se trabe
  prepare() {
    const { cabin } = this;
    this.resize();
    if (this.cabin !== cabin) this.game.renderer.compile(this.scene, this.inner);
  }
  // Se decide en cada cuadro: con view en 0 dibuja la cámara de siempre
  review() {
    if (!this.game.gameStarted) {
      this.view = this.boot = 0;
      this.setOn(false);
    }
    const isSeen = this.view > 0;
    if (isSeen === this.isSeen) return;
    this.isSeen = Eye.on = isSeen;
    if (isSeen) return;
    this.ctx.clearRect(0, 0, this.width, this.height);
    this.ground = null;
  }
  resize() {
    const width = window.innerWidth;
    const height = viewHeight();
    const ship = this.game.selectedShipType;
    if (this.width === width && this.height === height && this.ship === ship) return;
    Object.assign(this, { width, height, ship });
    const aspect = width / height;
    // Parado se abre hacia arriba y abajo; acostado, hacia los costados
    const tanY = aspect < 1 ? Math.min(COCKPIT.tall, COCKPIT.narrow / aspect) : COCKPIT.wide / Math.max(1.5, aspect);
    this.still = { x: tanY * aspect, y: tanY }; // la cabina no cambia. this.tan, la del espacio, se abre con la velocidad
    this.setLens(this.inner, 1);
    this.setLens(this.camera, 1);
    const ratio = Math.min(window.devicePixelRatio || 1, 2);
    this.hud.width = width * ratio;
    this.hud.height = height * ratio;
    this.ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
    if (this.cabin) {
      this.scene.remove(this.cabin.group, this.cabin.hood);
      this.cabin.dispose();
      this.target.dispose();
    }
    this.cabin = new Cabin(this.still, this.findGrips(), ship);
    this.radar = new Radar(this.cabin);
    const { isTall } = this.cabin;
    const size = Math.min(this.still.x, this.still.y);
    this.target = new TargetHologram(isTall ? this.cabin.at(0.7, 0.45, 1.5) : this.cabin.at(0.56, -0.2, 1.7), size * (isTall ? 0.27 : 0.27));
    this.cabin.group.add(this.radar.group, this.target.group);
    this.scene.add(this.cabin.group, this.cabin.hood);
    this.lamp.position.copy(this.cabin.radarSpot).add(new THREE.Vector3(0, 0.12, 0.1));
  }
  // El mando y el disparo van debajo de los aros que se tocan. Sin aros, en computadora, a los costados
  findGrips() {
    // En la cabina el de disparo cambia de tamaño: se miden como van a quedar
    const { classList } = document.getElementById('gameContainer');
    classList.add('in-cockpit');
    const place = (id, side) => {
      const { left, top, width, height } = document.getElementById(id).getBoundingClientRect();
      if (!width) return [side * 0.6, -0.74];
      return [((left + width / 2) / this.width) * 2 - 1, 1 - ((top + height / 2) / this.height) * 2];
    };
    const grips = { left: place('dpad', -1), right: place('fireBtn', 1) };
    classList.toggle('in-cockpit', this.isOn);
    return grips;
  }
  // open: cuánto más ancho se ve. A toda velocidad la vista se abre
  setLens(camera, open) {
    const tanY = this.still.y * open;
    camera.fov = (Math.atan(tanY) * 360) / Math.PI;
    camera.aspect = this.width / this.height;
    if (camera === this.camera) camera.near = 0.4;
    camera.updateProjectionMatrix();
    if (camera === this.camera) this.tan = { x: this.still.x * open, y: tanY };
  }

  // ---------- Mandos ----------
  // Lo que se pide con el teclado o la cruceta. Con el dedo es gradual: apenas corrido, apenas gira
  read(keys, { moveX, moveY }) {
    const soft = (value, dead) => {
      const size = Math.max(0, Math.abs(value) - dead) / (1 - dead);
      return Math.sign(value) * Math.min(1, size) ** 1.35;
    };
    const right = (keys.KeyD || keys.ArrowRight ? 1 : 0) - (keys.KeyA || keys.ArrowLeft ? 1 : 0);
    const ahead = (keys.KeyW || keys.ArrowUp ? 1 : 0) - (keys.KeyS || keys.ArrowDown ? 1 : 0);
    const turn = right || soft(moveX, 0.12);
    const push = ahead || -soft(moveY, 0.16);
    this.input = { turn, push: push < 0 ? push * COCKPIT.back : push };
    return this.input;
  }
  // El dedo que arrastra sobre el vidrio, o desde el botón de disparo, gira la nave: se dispara y apunta con el mismo pulgar
  drag(dx, dy) {
    this.turned = Math.max(-0.9, Math.min(0.9, this.turned + dx * COCKPIT.drag));
    this.glance = Math.max(-0.3, Math.min(0.3, this.glance + dy * 0.0022));
  }
  // Un paso: cuánto gira la nave. Lo demás es para la vista
  step({ turn, push }, speed) {
    const { pose, game } = this;
    this.yaw += (turn * COCKPIT.turn - this.yaw) * 0.11;
    const swipe = this.turned * 0.24;
    this.turned -= swipe;
    this.glance *= 0.94;
    const total = this.yaw + swipe + this.nudge;
    const calm = this.isCalm ? 0.25 : 1;
    const bank = Math.max(-1, Math.min(1, total / COCKPIT.turn));
    const lerp = (key, goal, rate) => (pose[key] += (goal - pose[key]) * rate);
    lerp('roll', bank * COCKPIT.lean * calm, 0.055);
    // Al acelerar baja la nariz, al frenar la levanta
    lerp('pitch', (push * -0.05 + Math.abs(bank) * 0.045) * calm + this.glance, 0.06);
    const t = game.tick / 60;
    const wave = (Math.sin(t * 0.55) * 1.1 + Math.sin(t * 0.23) * 0.8) * Math.min(1, speed) + 0.16 * Math.sin(t * 1.7);
    lerp('rise', (Math.abs(bank) * COCKPIT.rise + wave) * calm, 0.04);
    lerp('rush', Math.min(1, speed / 1.9), 0.05);
    return total;
  }
  // Toma velocidad de a poco y la pierde de a poco. Después de girar sigue un momento de costado, sin patinar
  thrust(velocity, { push }, top) {
    const way = this.game.getPlayerDirection();
    let ahead = velocity.x * way.x + velocity.z * way.z;
    const [sideX, sideZ] = [velocity.x - way.x * ahead, velocity.z - way.z * ahead].map((value) => value * (1 - COCKPIT.grip));
    const goal = push * top;
    const isBraking = goal * ahead < 0;
    ahead += (goal - ahead) * (push ? (isBraking ? COCKPIT.gain * 1.4 : COCKPIT.gain) : COCKPIT.glide);
    if (!push && Math.abs(ahead) < 0.012) ahead = 0;
    velocity.set(way.x * ahead + sideX, 0, way.z * ahead + sideZ);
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
    const { x, z } = this.game.playerShip.position;
    const heading = this.game.playerShip.rotation.y;
    const angle = heading - Math.atan2(spot.x - x, spot.z - z);
    return { x: point.x / far / this.tan.x, y: point.y / far / this.tan.y, isAhead: point.z < -0.5, side: Math.atan2(Math.sin(angle), Math.cos(angle)) };
  }
  // Las demás naves también suben y bajan, solo a la vista: de cerca vuelven al plano, para que los tiros peguen donde se ven
  liftOf(enemy) {
    if (enemy.part || enemy.isLast || enemy.hold) return 0;
    const { x, z } = this.game.playerShip.position;
    const away = Math.hypot(enemy.mesh.position.x - x, enemy.mesh.position.z - z);
    return Math.sin(this.game.tick / 75 + enemy.id * 1.7) * 2.3 * Math.min(1, Math.max(0, away - 12) / 50);
  }

  // ---------- Dibujo ----------
  // Con view a mitad de camino, la cámara viaja: sale de la vista de siempre y baja por detrás de la nave hasta los ojos.
  // La de siempre no tiene perspectiva: de muy lejos y con mucho aumento se ve igual, y de ahí se parte
  placeCamera() {
    const { game, camera, pose } = this;
    const { x, y, z } = game.playerShip.position;
    const share = slow(this.view);
    const shake = Math.max(0, 1 - (game.tick - (this.hitAt ?? -99)) / 16) * (this.isCalm ? 0.08 : 0.32) * share;
    const jolt = () => (Math.random() - 0.5) * shake;
    this.setLens(camera, 1 + 0.13 * pose.rush);
    // Al aterrizar y despegar la nave sube; en vuelo solo se mece, y eso no se sigue
    const goal = game.landingState === 'none' ? 5 : y;
    this.ground = this.ground === null ? goal : this.ground + (goal - this.ground) * 0.12;
    camera.position.set(x + jolt(), this.ground + COCKPIT.height + pose.rise + jolt(), z + jolt());
    // De más alto se mira un poco más abajo: el horizonte se queda en su lugar
    camera.rotation.set(-COCKPIT.pitch + pose.pitch - pose.rise * 0.006, game.playerShip.rotation.y + Math.PI, -pose.roll);
    this.gap = 0;
    if (share < 1) this.placeBetween(share);
    camera.updateMatrixWorld();
    Eye.set(camera);
  }
  placeBetween(share) {
    const { game, camera } = this;
    const { ground, planets } = game;
    const half = game.camera.top / game.camera.zoom; // media pantalla, en unidades
    const outside = half / COCKPIT.far;
    const tanY = outside * (this.tan.y / outside) ** share;
    // Si justo queda de frente, elige siempre el mismo lado para dar la vuelta
    const { rotation, position } = camera;
    const yaw = nearTurn(rotation.y);
    rotation.set(mix(-Math.PI / 4, rotation.x, share), yaw * slow(share), rotation.z * share); // empieza a girar cuando el fundido ya terminó
    const focus = new THREE.Vector3(mix(ground.x, position.x, share), mix(5, position.y, share), mix(ground.z + 5, position.z, share));
    this.gap = (half * (1 - share)) / tanY;
    position.copy(new THREE.Vector3(0, 0, 1).applyEuler(rotation)).multiplyScalar(this.gap).add(focus);
    // El camino no atraviesa ningún planeta
    planets.forEach(({ center, config }) => {
      const near = game.near(center);
      const out = new THREE.Vector3(position.x - near.x, position.y - center.y, position.z - near.z);
      const reach = config.radius + 6;
      if (out.length() < reach) position.y = center.y + Math.sqrt(reach ** 2 - out.x ** 2 - out.z ** 2);
    });
    camera.near = Math.max(0.4, this.gap * 0.25);
    camera.fov = (Math.atan(tanY) * 360) / Math.PI;
    camera.updateProjectionMatrix();
    this.tan = { x: tanY * camera.aspect, y: tanY };
  }
  render(renderer) {
    const { game, view } = this;
    const { scene, fx, backdrop } = game;
    // La primera parte del pase es también un fundido: tapa lo que las dos vistas dibujan distinto, como el fondo
    const fade = 1 - view / COCKPIT.fade;
    if (fade > 0) {
      renderer.render(scene, game.camera);
      this.dissolve.take(renderer);
    }
    this.resize();
    this.placeCamera();
    const share = slow(view);
    // Lo que solo sirve visto desde arriba se esconde, y el mapa se arma alrededor de la nave, que en los bordes da la vuelta
    // La nave se ve hasta que los ojos están adentro
    const hidden = [...(this.gap < 1.2 ? [game.playerShip, game.playerBubble] : []), game.playerHalo, game.waypointIndicator].filter((mesh) => mesh?.visible);
    hidden.forEach((mesh) => (mesh.visible = false));
    const bodies = [...game.planets.flatMap(({ mesh, air }) => (air ? [mesh, air] : [mesh])), ...game.docks.map(({ mesh }) => mesh), ...game.holes.map(({ mesh }) => mesh), ...game.threatAreas.map(({ mesh }) => mesh)];
    // Las zonas pintadas en el piso, de tan bajo, parecían un mar
    const floor = game.scenery.filter(({ geometry }) => geometry === unitPlane);
    floor.forEach((mesh) => (mesh.visible = false));
    const places = bodies.map(({ position }) => position.clone());
    bodies.forEach(({ position }) => Object.assign(position, game.near(position)));
    const lifts = game.enemies.filter(({ mesh }) => mesh.visible).map((enemy) => [enemy.mesh.position, enemy.mesh.position.y, this.liftOf(enemy) * share]);
    lifts.forEach(([position, y, lift]) => (position.y = y + lift));
    // La estación se inclina hacia quien la mira: de canto no se entendería qué es
    const spins = game.docks.map(({ mesh }) => mesh.rotation.y);
    game.docks.forEach(({ mesh }) => {
      const { x, z } = mesh.position;
      const [dx, dz] = [this.camera.position.x - x, this.camera.position.z - z];
      const length = Math.hypot(dx, dz) || 1;
      mesh.quaternion.premultiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(dz / length, 0, -dx / length), 0.62 * share));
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
    lifts.forEach(([position, y]) => (position.y = y));
    hidden.forEach((mesh) => (mesh.visible = true));
    this.findThreats();
    if (this.boot) this.drawInside(renderer);
    if (fade > 0) this.dissolve.draw(renderer, slow(fade));
    this.drawHud();
  }
  findThreats() {
    const { game } = this;
    const { x, z } = game.playerShip.position;
    this.threats = game.enemies
      .filter(({ health, mesh }) => health > 0 && mesh.visible)
      .map((enemy) => ({ enemy, away: Math.hypot(enemy.mesh.position.x - x, enemy.mesh.position.z - z) }))
      .filter(({ enemy, away }) => away < (enemy.data.boss ? 260 : 170))
      .sort((a, b) => a.away - b.away)
      .slice(0, 8);
  }
  drawInside(renderer) {
    const { game, cabin, pose, input, radar, target } = this;
    const { player, stats, tick } = game;
    // Se arma en tramos: primero el marco, después las consolas y las manos, y al final se encienden los hologramas
    const boot = this.boot / COCKPIT.boot;
    cabin.wings.forEach(({ group, from }, i) => group.position.copy(from).multiplyScalar(1 - ease((boot - i * 0.06) * 1.7)));
    const lit = ease((boot - 0.55) * 2.2);
    radar.disc.scale.setScalar(Math.max(0.01, lit));
    radar.group.visible = lit > 0;
    // La cabina acompaña apenas: lo que se inclina es el espacio
    const sway = pose.roll / COCKPIT.lean;
    const push = Math.max(0, 1 - (tick - (this.hitAt ?? -99)) / 12) * 0.012;
    cabin.group.position.set(-sway * 0.012 + (Math.random() - 0.5) * push, (Math.random() - 0.5) * push, 0);
    cabin.group.rotation.z = sway * 0.018;
    cabin.hood.position.set(-sway * 0.1, cabin.hoodY - 1.4 * (1 - ease(boot * 1.4)) + pose.pitch * 0.5, 0);
    cabin.hood.rotation.z = sway * 0.035;
    const isFiring = tick - (game.lastShot ?? -99) < 7;
    const { stick, glove, trigger } = cabin;
    const lean = Math.max(-1, Math.min(1, input.turn + this.turned * 4));
    stick.rotation.z += (-lean * 0.34 - stick.rotation.z) * 0.2;
    stick.rotation.x += (-input.push * 0.3 - stick.rotation.x) * 0.2;
    // El guante flota: va un poco atrás de la palanca y respira
    const t = tick / 60;
    glove.position.y = 0.012 * Math.sin(t * 1.9);
    glove.rotation.set(0.03 * Math.sin(t * 1.3) - stick.rotation.x * 0.35, 0.05 * Math.sin(t * 0.8) - lean * 0.12, -stick.rotation.z * 0.4);
    trigger.cap.position.y += ((isFiring ? -0.035 : 0) - trigger.cap.position.y) * 0.5;
    trigger.paint.emissiveIntensity += ((isFiring ? 0.9 : 0.12) - trigger.paint.emissiveIntensity) * 0.4;
    radar.update(game);
    target.update(lit > 0.9 ? this.threats[0] : null, tick);
    const isHurt = player.health < stats.health * 0.3;
    this.lamp.color.setHex(isHurt && tick % 50 < 25 ? 0xff5a5a : HOLO);
    this.lamp.intensity = 0.4 * lit;
    this.scene.environment = game.scene.environment;
    // Primero el frente de la nave y después la cabina, que siempre queda por delante
    renderer.autoClear = false;
    [cabin.hood, cabin.group].forEach((layer) => {
      cabin.hood.visible = layer === cabin.hood;
      cabin.group.visible = !cabin.hood.visible;
      this.rim.visible = this.lamp.visible = cabin.group.visible;
      renderer.clearDepth();
      renderer.render(this.scene, this.inner);
    });
    renderer.autoClear = true;
  }

  // ---------- Luces sobre el vidrio ----------
  drawHud() {
    const { game, ctx, width, height, pose } = this;
    ctx.clearRect(0, 0, width, height);
    const lit = ease((this.boot / COCKPIT.boot - 0.6) * 2.5);
    if (!lit) return;
    ctx.globalAlpha = lit;
    ctx.lineJoin = ctx.lineCap = 'round';
    const { position } = game.playerShip;
    const heading = game.playerShip.rotation.y;
    const toPixels = ({ x, y }) => [(x * 0.5 + 0.5) * width, (y * -0.5 + 0.5) * height];
    const { isTall } = this.cabin;
    const middle = { x: width / 2, y: (0.5 - (COCKPIT.pitch / this.still.y) * 0.5) * height };
    const radius = isTall ? Math.min(width * 0.36, height * 0.24) : Math.min(height * 0.33, width * 0.22);
    this.drawLevel(middle, radius, pose.roll);
    this.drawVitals(middle, radius);
    // Nada se marca sobre las manos
    ctx.save();
    ctx.beginPath();
    ctx.rect(0, 0, width, height * (isTall ? 0.7 : 0.72));
    ctx.clip();
    this.threats.forEach(({ enemy, away }, i) => this.markThreat(enemy, away, i === 0, toPixels));
    this.markGoal(toPixels, middle);
    ctx.restore();
    // Mira: donde llegan los disparos
    const [x, y] = toPixels(this.project({ x: position.x + Math.sin(heading) * 75, y: 5, z: position.z + Math.cos(heading) * 75 }));
    this.drawAim(x, y);
    ctx.globalAlpha = 1;
  }
  drawAim(x, y) {
    const { ctx, game } = this;
    const color = this.locked ? '#ffd35c' : '#8ff4ff';
    // Al fijar un blanco se cierra
    this.closing = (this.closing ?? 0) + ((this.locked ? 1 : 0) - (this.closing ?? 0)) * 0.2;
    const size = 17 - 5 * this.closing;
    const turn = this.closing * 0.785 + game.tick * 0.004;
    this.stroke(color, 2, () => {
      for (let i = 0; i < 3; i++) {
        const from = turn + (i * Math.PI * 2) / 3;
        ctx.moveTo(x + Math.cos(from) * size, y + Math.sin(from) * size);
        ctx.arc(x, y, size, from, from + 1.25);
      }
      ctx.moveTo(x + 1.2, y);
      ctx.arc(x, y, 1.2, 0, Math.PI * 2);
    });
  }
  // Horizonte: se inclina con el espacio, y así se nota el giro
  drawLevel({ x, y }, radius, roll) {
    const { ctx } = this;
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(-roll);
    ctx.strokeStyle = 'rgba(143, 244, 255, 0.45)';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    [1, -1].forEach((side) => {
      ctx.moveTo(side * radius * 0.42, 0);
      ctx.lineTo(side * radius * 0.7, 0);
      ctx.lineTo(side * radius * 0.7, 6);
    });
    ctx.stroke();
    ctx.restore();
  }
  // Escudo y casco a la izquierda; energía y velocidad a la derecha
  drawVitals({ x, y }, radius) {
    const { ctx, game } = this;
    const { player, stats, tick } = game;
    const span = 0.62;
    const arc = (side, reach, share, color, wide) => {
      const center = side > 0 ? 0 : Math.PI;
      const line = (from, to, style, thick) => {
        ctx.beginPath();
        ctx.arc(x, y, reach, from, to);
        ctx.strokeStyle = style;
        ctx.lineWidth = thick;
        ctx.stroke();
      };
      line(center - span, center + span, 'rgba(4, 18, 26, 0.55)', wide + 3);
      line(center - span, center + span, 'rgba(143, 244, 255, 0.16)', wide);
      const full = Math.max(0, Math.min(1, share)) * span * 2;
      if (full < 0.01) return;
      ctx.shadowColor = color;
      ctx.shadowBlur = 7;
      // Se llenan desde abajo
      if (side > 0) line(center + span - full, center + span, color, wide);
      else line(center - span, center - span + full, color, wide);
      ctx.shadowBlur = 0;
    };
    ctx.lineCap = 'butt';
    const hull = player.health / stats.health;
    const isLow = hull < 0.3;
    arc(-1, radius, player.shield / stats.shield, '#5a9bff', 6);
    arc(-1, radius - 10, hull, isLow && tick % 40 < 20 ? '#ff4a5a' : isLow ? '#ff9a5a' : '#5fe86a', 6);
    arc(1, radius, player.energy / stats.energy, '#ffc24a', 6);
    arc(1, radius - 10, game.playerVelocity.length() / 1.9, '#8ff4ff', 3);
    ctx.lineCap = 'round';
    const [cos, sin] = [Math.cos(span) * radius, Math.sin(span) * radius];
    const small = (text, px, py, color, align) => this.write(text, px, py, color, align);
    small(short(Math.ceil(player.shield)), x - cos - 2, y + sin + 12, '#a9caff', 'center');
    small(short(Math.ceil(player.health)), x - cos + 22, y + sin + 25, isLow ? '#ff9a9a' : '#a6f5ac', 'center');
    small(short(Math.ceil(player.energy)), x + cos + 2, y + sin + 12, '#ffdf9a', 'center');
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
    return isAhead && Math.abs(x) < 0.96 && Math.abs(y) < 0.96;
  }
  // Por dónde está algo que no se ve: una punta sobre un aro alrededor de la mira, del lado hacia el que hay que girar.
  // Justo atrás queda abajo
  ringArrow(side, { x, y }, reach, color, text = '') {
    const { ctx } = this;
    const angle = Math.max(-2.6, Math.min(2.6, side)) - Math.PI / 2;
    const [cos, sin] = [Math.cos(angle), Math.sin(angle)];
    const [px, py] = [x + cos * reach, y + sin * reach];
    const at = (out, across) => [px + cos * out - sin * across, py + sin * out + cos * across];
    this.stroke(color, 3, () => {
      ctx.moveTo(...at(-5, -8));
      ctx.lineTo(...at(5, 0));
      ctx.lineTo(...at(-5, 8));
    });
    if (text) this.write(text, px - cos * 20, py - sin * 16, color);
  }
  markThreat(enemy, away, isNearest, toPixels) {
    const { ctx, height, width, cabin } = this;
    const { x: ex, y: ey, z: ez } = enemy.mesh.position;
    const spot = this.project({ x: ex, y: ey + this.liftOf(enemy), z: ez });
    if (!this.isInView(spot)) {
      if (away > 130 || !enemy.attacking) return;
      const middle = { x: width / 2, y: (0.5 - (COCKPIT.pitch / this.still.y) * 0.5) * height };
      this.ringArrow(spot.side, middle, cabin.isTall ? width * 0.27 : height * 0.25, '#ff5a68');
      return;
    }
    const [x, y] = toPixels(spot);
    const size = Math.max(11, Math.min(70, ((enemy.hitRadius * 1.4) / away / this.tan.y) * height * 0.5));
    const corner = size * 0.36;
    this.stroke(isNearest ? '#ff5a68' : 'rgba(255, 120, 130, 0.7)', isNearest ? 2 : 1.3, () =>
      [[1, 1], [1, -1], [-1, 1], [-1, -1]].forEach(([sx, sy]) => {
        ctx.moveTo(x + sx * size, y + sy * (size - corner));
        ctx.lineTo(x + sx * size, y + sy * size);
        ctx.lineTo(x + sx * (size - corner), y + sy * size);
      })
    );
  }
  // El destino: un rombo donde está, o una punta en el aro si quedó afuera
  markGoal(toPixels, middle) {
    const { game, ctx, height, width, cabin } = this;
    const { waypoint } = game.minimapManager;
    if (!waypoint || !game.waypointIndicator) return;
    const { position } = game.playerShip;
    const place = game.near(waypoint);
    const away = Math.max(0, Math.hypot(place.x - position.x, place.z - position.z) - (waypoint.planet?.config.radius ?? 0));
    const spot = this.project({ ...place, y: 5 });
    const text = String(Math.round(away));
    if (!this.isInView(spot)) {
      this.ringArrow(spot.side, middle, cabin.isTall ? width * 0.27 : height * 0.25, '#ffd35c', text);
      return;
    }
    const [x, center] = toPixels(spot);
    const y = Math.min(center, height * 0.62) - 28;
    this.stroke('#ffd35c', 2.4, () => {
      ctx.moveTo(x, y - 8);
      ctx.lineTo(x + 7, y);
      ctx.lineTo(x, y + 8);
      ctx.lineTo(x - 7, y);
      ctx.closePath();
    });
    if (waypoint.actor?.tag) this.write(text, x + 14, y, '#ffe08a', 'left'); // arriba va su cartel
    else this.write(text, x, y - 18, '#ffe08a');
  }
}
