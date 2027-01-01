/*
 * Quantum Frontier: la vista desde la cabina
 * El juego sigue siendo el mismo: todo vuela en un solo plano, y esta vista lo mira desde adentro de la nave en vez de desde arriba.
 * La nave se inclina, sube, baja y cabecea, pero solo a la vista: no cambia dónde está ni adónde pegan los disparos.
 * Se dibuja en tres pasadas: el espacio con una cámara con perspectiva, lo quieto de la cabina y lo que se mueve en ella (cabin.js).
 * Lo quieto (el frente de la nave, el marco y las consolas) son tres imágenes hechas una sola vez, con la misma calidad: Layers. Es lo que más pesaba.
 * No hay barras ni mapa en las esquinas: los datos son luces alrededor de la mira, y el radar flota en el medio.
 * Los planos con luz (motores, disparos, soles) están pensados para verse desde arriba: Eye, en ships.js, los gira hacia los ojos.
 * Índice: COCKPIT (medidas) · Radar, Tactical y TargetHologram (hologramas) · Layers (lo quieto) · Dissolve (fundido) · CockpitView (mandos, cámara, puntería y marcas)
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
  fade: 0.1, // qué parte del viaje es también un fundido. El cielo cambia aparte, desenfocado: Backdrop.look
  near: 0.8, // en qué parte del viaje se empieza a armar la cabina
  margin: 1.12, // cuánto más grandes que la pantalla son las imágenes de la cabina, para que al inclinarse no se vea el borde
  around: 72, // hasta dónde llega la vista táctica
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
// Lo de alrededor, proyectado en el medio con el frente de la nave hacia adelante. Lo que está lejos queda en el borde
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
    game.prey.forEach((enemy) => {
      const { health, data, attacking } = enemy;
      if (health > 0 && !data.stealth && !enemy.isHidden) put(data, 'ship', game.saga.isFriendly(enemy) ? 0xb4ff2e : attacking ? 0xff4a5a : 0xff9a6a, data.boss ? 1.9 : 1.1, { turn: data.r });
    });
    game.saga.actors.forEach((actor) => actor.mark && put(actor, 'ship', new THREE.Color(actor.mark).getHex(), 1.4, { turn: actor.r, reach: 900 }));
    game.net.getPlayerPositions().forEach((player) => !player.isFoe && put(player.position, 'ship', 0x6fffb0, 1.2));
    game.holes.forEach(({ center }) => put(center, 'ball', 0xa060ff, 0.07, { reach: 1200, lift: 0 }));
    game.planets.forEach(({ center, config, sun }) => put(center, 'ball', sun ? 0xffd890 : config.color, Math.max(0.035, config.radius / 620), { reach: 1200, lift: 0 }));
    for (let i = next; i < this.dots.length; i++) this.dots[i].visible = false;
    this.sweep.rotation.y = -tick * 0.035;
  }
}
// Una nave en líneas de colores: sus aristas, sin lo que queda en el medio de una cara. Se arma una vez por modelo
const holoLines = (() => {
  const known = new Map();
  const edgesOf = (geometry, color, from, scale) => {
    const edges = new THREE.EdgesGeometry(geometry, 38);
    const { array } = edges.attributes.position;
    edges.dispose();
    for (let i = 0; i < array.length; i += 3) {
      from.spots.push(array[i] * scale.x, array[i + 1] * scale.y, array[i + 2] * scale.z);
      from.tints.push(color.r, color.g, color.b);
    }
  };
  // Los colores oscuros no se verían como luz
  const bright = (color) => {
    const { h, s, l } = color.getHSL({});
    return new THREE.Color().setHSL(h, Math.min(1, s * 1.25), Math.max(0.68, l));
  };
  return (mesh) => {
    const parts = mesh.children.filter((part) => part.isMesh && part.userData.isPart && ['primary', 'secondary', 'trim', 'crystal', 'glow', 'wing'].includes(part.userData.role));
    const key = parts.map(({ geometry, material }) => geometry.uuid + material.color.getHex()).join() || 'otro';
    if (known.has(key)) return known.get(key);
    const lines = { spots: [], tints: [] };
    parts.forEach(({ geometry, material, scale }) => edgesOf(geometry, bright(material.color), lines, scale));
    if (!parts.length) edgesOf(new THREE.IcosahedronGeometry(3.4, 1), new THREE.Color(0xff7ad0), lines, new THREE.Vector3(1, 1, 1));
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.Float32BufferAttribute(lines.spots, 3));
    geometry.setAttribute('color', new THREE.Float32BufferAttribute(lines.tints, 3));
    geometry.computeBoundingSphere();
    known.set(key, geometry);
    return geometry;
  };
})();
// La vista de siempre, en chico y en líneas: tu nave en el medio, vista desde atrás y arriba, y alrededor quién anda cerca.
// Siempre apunta hacia adelante: lo que está abajo viene detrás. Aparece cuando hay enemigos
class Tactical {
  constructor(spot, size) {
    this.size = size;
    this.group = new THREE.Group();
    this.group.position.copy(spot);
    this.disc = new THREE.Group();
    this.group.rotation.y = Math.atan2(-spot.x, -spot.z);
    this.disc.rotation.x = 1 + Math.atan2(spot.y, -spot.z); // la misma inclinación que la vista de siempre, esté donde esté en la pantalla
    this.group.add(this.disc);
    const add = (geometry, props, order) => {
      const mesh = new THREE.Mesh(geometry, holoMaterial(props));
      mesh.renderOrder = order;
      this.disc.add(mesh);
      return mesh;
    };
    add(new THREE.CircleGeometry(size, 48).rotateX(-Math.PI / 2), { color: 0x03121c, opacity: 0.62, blending: THREE.NormalBlending }, 20);
    add(new THREE.PlaneGeometry(size * 2.1, size * 2.1).rotateX(-Math.PI / 2), { map: radarTexture(), opacity: 0.8 }, 21);
    // De dónde viene el que ataca: un gajo que late en el borde
    this.alarm = add(new THREE.RingGeometry(size * 0.3, size * 0.98, 20, 1, Math.PI / 2 - 0.34, 0.68).rotateX(-Math.PI / 2), { color: 0xff3a4a, opacity: 0 }, 22);
    // Planetas y soles: una esfera de líneas
    const globe = new THREE.EdgesGeometry(new THREE.IcosahedronGeometry(1, 2), 1);
    const line = (geometry, props) => {
      const mesh = new THREE.LineSegments(geometry, new THREE.LineBasicMaterial({ transparent: true, depthWrite: false, depthTest: false, blending: THREE.AdditiveBlending, ...props }));
      mesh.visible = false;
      mesh.renderOrder = 24;
      this.disc.add(mesh);
      return mesh;
    };
    this.globes = [0, 1].map(() => line(globe, { opacity: 0.5 }));
    this.ships = Array.from({ length: 10 }, () => line(globe, { vertexColors: true, blending: THREE.NormalBlending }));
    // Bajo cada nave, una marca del color de su bando
    const mark = new THREE.RingGeometry(0.82, 1, 24).rotateX(-Math.PI / 2);
    this.marks = this.ships.map(() => {
      const mesh = add(mark, { color: 0xffffff, blending: THREE.NormalBlending }, 23);
      mesh.visible = false;
      return mesh;
    });
    // Los disparos, todos en un solo dibujo
    this.shots = new THREE.Points(new THREE.BufferGeometry(), new THREE.PointsMaterial({ size: size * 0.075, vertexColors: true, transparent: true, depthWrite: false, depthTest: false, blending: THREE.AdditiveBlending, map: glowTexture() }));
    this.shots.geometry.setAttribute('position', new THREE.BufferAttribute(new Float32Array(64 * 3), 3).setUsage(THREE.DynamicDrawUsage));
    this.shots.geometry.setAttribute('color', new THREE.BufferAttribute(new Float32Array(64 * 3), 3).setUsage(THREE.DynamicDrawUsage));
    this.shots.frustumCulled = false;
    this.shots.renderOrder = 25;
    this.disc.add(this.shots);
    this.open = 0;
  }
  update(game, threats, isLit) {
    const isNeeded = isLit && threats.length > 0;
    this.open += ((isNeeded ? 1 : 0) - this.open) * 0.14;
    this.group.visible = this.open > 0.03;
    if (!this.group.visible) return;
    this.group.scale.set(this.open, Math.max(0.03, this.open ** 2), this.open);
    const { size, ships, marks } = this;
    const { playerShip, world, tick } = game;
    const { position } = playerShip;
    const heading = playerShip.rotation.y;
    const [cos, sin] = [Math.cos(heading), Math.sin(heading)];
    const unit = size / COCKPIT.around;
    // Del mapa al disco, con el frente de la nave hacia adelante. Lo que está pegado se aparta un poco, para que no se encime
    // con la nave propia, y lo que queda lejos se junta en el borde
    const place = ({ x, z }, isExact = false) => {
      const [dx, dz] = [world.wrap(x - position.x), world.wrap(z - position.z)];
      const away = Math.hypot(dx, dz) || 1;
      const fit = isExact ? unit : (size * (0.42 + 0.44 * Math.min(1, away / COCKPIT.around))) / away;
      return { x: (-dx * cos + dz * sin) * fit, z: -(dx * sin + dz * cos) * fit, away };
    };
    let next = 0;
    const put = (mesh, spot, turn, color, { grow = 1, tone = 0xffffff } = {}) => {
      const [ship, mark] = [ships[next], marks[next]];
      if (!ship) return;
      next++;
      const at = mesh === playerShip ? { x: 0, z: 0, away: 0 } : place(spot);
      const isFar = at.away > COCKPIT.around;
      // Más grandes que a escala, para reconocerlas
      const span = (size * 0.5 * grow * (isFar ? 0.62 : 1)) / (mesh.userData.size || 7);
      ship.geometry = holoLines(mesh);
      ship.visible = mark.visible = true;
      ship.material.opacity = isFar ? 0.6 : 1;
      ship.material.color.setHex(tone);
      ship.position.set(at.x, size * 0.1, at.z);
      ship.scale.setScalar(span);
      ship.rotation.y = Math.PI + turn - heading;
      mark.position.set(at.x, 0, at.z);
      mark.scale.setScalar(size * 0.19 * grow * (isFar ? 0.6 : 1));
      mark.material.color.setHex(color);
      mark.material.opacity = isFar ? 0.35 : 0.6;
    };
    put(playerShip, position, heading, 0x6ff0ff);
    threats.forEach(({ enemy }) => put(enemy.mesh, enemy.mesh.position, enemy.mesh.rotation.y, enemy.attacking ? 0xff3a4a : 0xff9a5a, { grow: enemy.data.boss ? 1.6 : 1, tone: enemy.attacking ? 0xff8a80 : 0xffc09a }));
    game.saga.actors.forEach((actor) => {
      if (actor.mark && actor.mesh && place(actor).away < 170) put(actor.mesh, actor, actor.r, new THREE.Color(actor.mark).getHex());
    });
    for (let i = next; i < ships.length; i++) ships[i].visible = marks[i].visible = false;
    // Planetas cerca
    const bodies = game.planets.filter((planet) => game.gapTo(planet) < COCKPIT.around * 0.7);
    this.globes.forEach((globe, i) => {
      const planet = bodies[i];
      globe.visible = Boolean(planet);
      if (!planet) return;
      const { center, config, sun } = planet;
      const at = place(center, true);
      const reach = Math.hypot(at.x, at.z);
      const radius = Math.min(config.radius * unit, size * 0.62);
      // Que asome desde el borde sin taparlo todo
      const far = Math.min(1, (size * 0.96) / Math.max(0.001, reach - radius + size * 0.2)) * Math.min(1, (size * 0.75 + radius * 0.5) / Math.max(0.001, reach));
      globe.position.set(at.x * far, 0, at.z * far);
      globe.scale.setScalar(radius);
      globe.material.color.setHex(sun ? 0xffc860 : config.color);
      globe.rotation.y = tick * 0.002;
    });
    const attackers = threats.filter(({ enemy }) => enemy.attacking);
    if (attackers.length) {
      const { x, z } = place(attackers[0].enemy.mesh.position);
      this.alarm.rotation.y = Math.atan2(-x, -z);
    }
    this.alarm.material.opacity = attackers.length ? 0.2 + 0.14 * Math.sin(tick * 0.16) : this.alarm.material.opacity * 0.9;
    this.placeShots(game, place, size);
  }
  placeShots(game, place, size) {
    const { position: spots, color: tints } = this.shots.geometry.attributes;
    let count = 0;
    const add = (list, r, g, b) =>
      list.forEach(({ mesh }) => {
        if (count >= 64) return;
        const at = place(mesh.position);
        if (at.away > COCKPIT.around * 0.93) return;
        spots.setXYZ(count, at.x, size * 0.07, at.z);
        tints.setXYZ(count++, r, g, b);
      });
    add(game.enemyBullets, 1, 0.25, 0.2);
    add(game.bullets, 0.4, 0.95, 1);
    this.shots.geometry.setDrawRange(0, count);
    spots.needsUpdate = tints.needsUpdate = true;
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
      if (!part.isMesh || !(part.userData.isPart || part.userData.role === 'membrane' || part.geometry.type === 'IcosahedronGeometry')) return;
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
// ---------- Lo quieto de la cabina ----------
// El frente de la nave, el marco y las consolas, cada uno en una imagen un poco más grande que la pantalla. Se hacen con las luces y
// materiales de siempre, y en cada cuadro solo se corren y se giran
class Layers {
  constructor() {
    this.scene = new THREE.Scene();
    this.camera = new THREE.Camera();
    this.list = {};
    // Cada hoja: [desde x, desde y, hasta x, hasta y, lado]. El marco va en dos mitades, que entran cada una por su lado
    const { margin: m } = COCKPIT;
    const sheets = { hood: [[-m, -m, m, 0, 0]], frame: [[-m, -m, -0.2, m, -1], [0.2, -m, m, m, 1]], desk: [[-m, -m, m, 0, 0]] };
    Object.entries(sheets).forEach(([name, parts], order) => {
      const geometry = new THREE.BufferGeometry();
      const spots = parts.flatMap(([x0, y0, x1, y1, side]) => [[x0, y0], [x1, y0], [x1, y1], [x0, y0], [x1, y1], [x0, y1]].flatMap(([x, y]) => [x, y, side]));
      geometry.setAttribute('position', new THREE.Float32BufferAttribute(spots, 3));
      // floor: hasta dónde llega la imagen. Las de abajo ocupan media pantalla
      const uniforms = { map: { value: null }, shift: { value: new THREE.Vector2() }, turn: { value: 0 }, aspect: { value: 1 }, top: { value: name === 'frame' ? m : 0 }, tint: { value: new THREE.Color(0xffffff) } };
      const mesh = new THREE.Mesh(
        geometry,
        new THREE.ShaderMaterial({
          uniforms,
          transparent: true,
          premultipliedAlpha: true,
          depthTest: false,
          depthWrite: false,
          vertexShader: `uniform vec2 shift; uniform float turn, aspect, top; varying vec2 at;
            void main() {
              at = (position.xy + ${m.toFixed(2)}) / vec2(${(m * 2).toFixed(2)}, top + ${m.toFixed(2)});
              vec2 p = vec2(position.x * aspect, position.y);
              p = vec2(p.x * cos(turn) - p.y * sin(turn), p.x * sin(turn) + p.y * cos(turn));
              gl_Position = vec4(p.x / aspect + shift.x * (position.z == 0.0 ? 1.0 : position.z), p.y + shift.y, 0.0, 1.0);
            }`,
          fragmentShader: 'precision mediump float; varying vec2 at; uniform sampler2D map; uniform vec3 tint; void main() { vec4 color = texture2D(map, at); gl_FragColor = vec4(color.rgb * tint, color.a); }'
        })
      );
      mesh.frustumCulled = false;
      mesh.renderOrder = order;
      this.scene.add(mesh);
      this.list[name] = { mesh, uniforms };
    });
  }
  // draw: dibuja la escena que corresponde, con la cámara que se le pasa
  bake(name, renderer, camera, draw) {
    const { mesh, uniforms } = this.list[name];
    const screen = renderer.getDrawingBufferSize(new THREE.Vector2());
    const isHalf = !uniforms.top.value;
    const [wide, tall] = [Math.ceil(screen.x * COCKPIT.margin), Math.ceil(screen.y * COCKPIT.margin)];
    const height = isHalf ? Math.ceil(tall / 2) : tall;
    const make = (Kind, props) => new Kind(wide, height, props);
    const { isWebGL2 } = renderer.capabilities;
    // Con bordes suavizados, como en la pantalla. Esa copia es grande: se usa y se tira
    const fine = make(isWebGL2 ? THREE.WebGLMultisampleRenderTarget : THREE.WebGLRenderTarget, {});
    if (isWebGL2) fine.samples = 4;
    const keep = make(THREE.WebGLRenderTarget, { depthBuffer: false });
    if (isHalf) camera.setViewOffset(wide, height * 2, 0, height, wide, height);
    const clear = renderer.getClearAlpha();
    renderer.setClearAlpha(0);
    renderer.setRenderTarget(fine);
    draw(camera);
    if (isHalf) camera.clearViewOffset();
    // La pasa a la imagen que queda
    const copy = new THREE.Mesh(
      new THREE.PlaneGeometry(2, 2),
      new THREE.ShaderMaterial({
        uniforms: { map: { value: fine.texture } },
        blending: THREE.NoBlending,
        depthTest: false,
        vertexShader: 'varying vec2 at; void main() { at = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }',
        fragmentShader: 'precision mediump float; varying vec2 at; uniform sampler2D map; void main() { gl_FragColor = texture2D(map, at); }'
      })
    );
    copy.frustumCulled = false;
    const scene = new THREE.Scene();
    scene.add(copy);
    renderer.setRenderTarget(keep);
    renderer.render(scene, this.camera);
    renderer.setRenderTarget(null);
    renderer.setClearAlpha(clear);
    [copy.geometry, copy.material, fine].forEach((item) => item.dispose());
    mesh.userData.target?.dispose();
    mesh.userData.target = keep;
    uniforms.map.value = keep.texture;
    uniforms.aspect.value = screen.x / screen.y;
  }
  move(name, x, y, turn) {
    const { shift, turn: angle } = this.list[name].uniforms;
    shift.value.set(x, y);
    angle.value = turn;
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
    this.layers = new Layers();
    game.renderer.domElement.addEventListener('webglcontextrestored', () => (this.width = null)); // las imágenes se pierden: se hacen de nuevo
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
    const rim = new THREE.DirectionalLight(0xffffff, 0.5); // recorta la palanca y los bordes contra el fondo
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
    if (game.landingState === 'taking_off') this.prepare(); // aunque todavía no la use: así el botón responde al instante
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
    if (this.seat !== this.game.pads.key) this.width = null; // los pulgares se acostumbraron a otro lugar: las consolas van ahí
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
      this.scene.remove(this.cabin.group);
      this.cabin.dispose();
      this.target.dispose();
    }
    this.cabin = new Cabin(this.still, this.findGrips(), ship);
    this.radar = new Radar(this.cabin);
    const { isTall } = this.cabin;
    const size = Math.min(this.still.x, this.still.y);
    this.target = new TargetHologram(isTall ? this.cabin.at(0.7, 0.45, 1.5) : this.cabin.at(0.56, -0.2, 1.7), size * (isTall ? 0.27 : 0.27));
    // Del otro lado, la vista táctica
    this.tactical = new Tactical(isTall ? this.cabin.at(-0.6, 0.46, 1.5) : this.cabin.at(-0.56, -0.12, 1.7), size * (isTall ? 0.66 : 0.56));
    this.cabin.group.add(this.radar.group, this.target.group, this.tactical.group);
    this.lamp.position.copy(this.cabin.radarSpot).add(new THREE.Vector3(0, 0.12, 0.1));
    this.bakeCabin();
    this.scene.add(this.cabin.group);
  }
  // Las imágenes de lo quieto. Las piezas ya no hacen falta después
  bakeCabin() {
    const { cabin, layers, scene, inner, rim, lamp, game } = this;
    const { renderer } = game;
    scene.environment = game.scene.environment;
    this.setLens(inner, COCKPIT.margin);
    lamp.color.setHex(HOLO);
    lamp.intensity = 0.4;
    ['hood', 'frame', 'desk'].forEach((name) => {
      rim.visible = lamp.visible = name !== 'hood';
      scene.add(cabin[name]);
      layers.bake(name, renderer, inner, (camera) => renderer.render(scene, camera));
      scene.remove(cabin[name]);
    });
    rim.visible = lamp.visible = true;
    this.setLens(inner, 1);
    cabin.release();
  }
  // El mando y el disparo van debajo de los aros que se tocan. Sin aros, en computadora, a los costados
  findGrips() {
    // En la cabina el de disparo cambia de tamaño: se miden como van a quedar
    const { classList } = document.getElementById('gameContainer');
    const { pads } = this.game;
    this.seat = pads.key;
    classList.add('in-cockpit');
    const grips = Object.fromEntries(
      [['left', -0.6], ['right', 0.6]].map(([side, x]) => {
        const spot = pads[side].spot(pads[side].home);
        return [side, spot ? this.toView(spot) : [x, -0.74]];
      })
    );
    classList.toggle('in-cockpit', this.isOn);
    this.held = { left: [...grips.left], right: [...grips.right] };
    return grips;
  }
  toView({ x, y }) {
    return [(x / this.width) * 2 - 1, 1 - (y / this.height) * 2];
  }
  // La palanca y el botón van detrás de los aros
  followThumbs() {
    Object.entries(this.held).forEach(([side, held]) => {
      const spot = this.isOn && this.game.pads[side].spot();
      if (!spot) return;
      this.toView(spot).forEach((goal, i) => (held[i] += (goal - held[i]) * 0.4));
      this.cabin.moveGrip(side, ...held);
    });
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
  // weapon: para saber hasta dónde llega y cuánto tarda. La vista de siempre usa esto mismo, con más ayuda (AIM_HELP)
  aim(weapon = {}, help = COCKPIT.help) {
    const { game } = this;
    const isInstant = weapon.kind === 'beam' || weapon.kind === 'rail' || weapon.kind === 'tractor';
    const speed = weapon.speed || CONFIG.bullet.speed;
    const reach = help === COCKPIT.help ? 100 : (isInstant ? weapon.range || 100 : speed * (weapon.life || CONFIG.bullet.life)) + (weapon.aoe || 0);
    const { x, z } = game.playerShip.position;
    const heading = game.playerShip.rotation.y;
    let best = heading;
    let least = Infinity;
    game.prey.forEach((enemy) => {
      if (enemy.health <= 0 || !enemy.mesh.visible) return;
      const { position } = enemy.mesh;
      const away = Math.hypot(position.x - x, position.z - z);
      if (away > Math.min(110, reach + enemy.hitRadius)) return;
      const time = isInstant ? 0 : Math.min(45, away / speed);
      const angle = Math.atan2(position.x + (enemy.data.vx || 0) * time - x, position.z + (enemy.data.vz || 0) * time - z);
      const off = Math.abs(Math.atan2(Math.sin(angle - heading), Math.cos(angle - heading)));
      if (off > help + Math.min(0.3, enemy.hitRadius / away)) return;
      const worth = off + away * 0.004; // entre dos parecidas, la que está más cerca
      if (worth > least) return;
      least = worth;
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
    backdrop.look(this.camera, this.tan, view);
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
    this.threats = game.prey
      .filter((enemy) => enemy.health > 0 && enemy.mesh.visible && !game.saga.isFriendly(enemy))
      .map((enemy) => ({ enemy, away: Math.hypot(enemy.mesh.position.x - x, enemy.mesh.position.z - z) }))
      .filter(({ enemy, away }) => away < (enemy.data.boss ? 260 : 170))
      .sort((a, b) => a.away - b.away)
      .slice(0, 8);
  }
  drawInside(renderer) {
    const { game, cabin, pose, input, radar, target } = this;
    const { player, stats, tick } = game;
    // Se arma en tramos: primero el frente, después el marco y las consolas, y al final se encienden los hologramas
    const boot = this.boot / COCKPIT.boot;
    const rest = (from, speed) => 1 - ease((boot - from) * speed);
    const lit = ease((boot - 0.55) * 2.2);
    radar.disc.scale.setScalar(Math.max(0.01, lit));
    radar.group.visible = lit > 0;
    // La cabina acompaña apenas: lo que se inclina es el espacio
    const sway = pose.roll / COCKPIT.lean;
    const push = Math.max(0, 1 - (tick - (this.hitAt ?? -99)) / 12) * 0.012;
    const [px, py] = [-sway * 0.012 + (Math.random() - 0.5) * push, (Math.random() - 0.5) * push];
    const { layers, still } = this;
    const size = Math.min(still.x, still.y);
    // Corrimiento en la pantalla de algo que está a esa distancia
    const seen = (x, y, far) => [x / (far * still.x), y / (far * still.y)];
    const drop = -size * 0.8 * rest(0.12, 1.7);
    layers.move('hood', ...seen(-sway * 0.1, -1.4 * rest(0, 1.4) + pose.pitch * 0.5, 2.6), sway * 0.035);
    layers.move('frame', (size * 0.9 * rest(0, 1.7)) / (1.7 * still.x), py / still.y, sway * 0.018);
    layers.move('desk', ...seen(px, py + drop, 1.05), sway * 0.018);
    cabin.group.position.set(px, py + drop, 0);
    cabin.group.rotation.z = sway * 0.018;
    const isFiring = tick - (game.lastShot ?? -99) < 7;
    this.followThumbs();
    const { stick, trigger } = cabin;
    const lean = Math.max(-1, Math.min(1, input.turn + this.turned * 4));
    stick.rotation.z += (-lean * 0.34 - stick.rotation.z) * 0.2;
    stick.rotation.x += (-input.push * 0.3 - stick.rotation.x) * 0.2;
    trigger.position.y += ((isFiring ? -0.035 : 0) - trigger.position.y) * 0.5;
    const { material } = trigger.children[0];
    material.emissiveIntensity += ((isFiring ? 0.9 : 0.12) - material.emissiveIntensity) * 0.4;
    radar.update(game);
    const isReady = lit > 0.9;
    target.update(isReady ? this.threats[0] : null, tick);
    this.tactical.update(game, this.threats, isReady);
    // Con el casco al límite la cabina titila en rojo
    const isHurt = player.health < stats.health * 0.3 && tick % 50 < 25;
    this.lamp.color.setHex(isHurt ? 0xff5a5a : HOLO);
    this.lamp.intensity = 0.4 * lit;
    ['frame', 'desk'].forEach((name) => layers.list[name].uniforms.tint.value.setHex(isHurt ? 0xff9a94 : 0xffffff));
    renderer.autoClear = false;
    renderer.render(layers.scene, layers.camera);
    renderer.clearDepth();
    renderer.render(this.scene, this.inner);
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
    // Nada se marca sobre los mandos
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
      // Se llenan desde abajo
      const ends = side > 0 ? [center + span - full, center + span] : [center - span, center - span + full];
      // El brillo son trazos anchos casi transparentes: una sombra difuminada cuesta mucho más
      const { globalAlpha } = ctx;
      ctx.globalAlpha = globalAlpha * 0.07;
      [12, 9, 6, 3].forEach((more) => line(...ends, color, wide + more));
      ctx.globalAlpha = globalAlpha;
      line(...ends, color, wide);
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
