/*
 * Quantum Frontier: las naves del jugador
 * Cada una está esculpida a mano con formas propias, acorde a su nombre. Las de los enemigos, Rhea y la patrulla salen de
 * los moldes de ships.js (HULLS): así la del jugador no se confunde con ninguna otra.
 * La plantilla (SHIP_TEMPLATES, en ships.js) dice cuál es y de qué colores; aquí está la forma.
 * Índice: formas · pintura (chapa y cristal) · Sculptor (herramientas) · FLEET (las siete naves)
 * Adelante es +z, arriba es +y. Lo usan el juego y el editor. Se carga después de ships.js y antes de cabin.js, que usa las formas.
 */

// ---------- Formas ----------
const v3 = (x, y, z) => new THREE.Vector3(x, y, z);
const turnTo = (from, to) => new THREE.Matrix4().makeRotationFromQuaternion(new THREE.Quaternion().setFromUnitVectors(from, to.clone().normalize()));
const twin = (draw) => [1, -1].forEach(draw);
// Cuerpo liso a partir de cortes. Cada corte: [z, ancho, alto, altura del centro].
// soft: 2 es un óvalo, 5 casi una caja, 1 un rombo. isSharp: con aristas, para los cristales
function shell(cuts, { soft = 3, points = 28, isSharp = false } = {}) {
  if (cuts[0][0] < cuts[cuts.length - 1][0]) cuts = [...cuts].reverse(); // siempre de +z a -z: si no, quedaría del revés
  const rings = cuts.map(([z, w, h, y = 0]) =>
    Array.from({ length: points }, (_, i) => {
      const angle = (i / points) * Math.PI * 2;
      const [c, s] = [Math.cos(angle), Math.sin(angle)];
      const bend = (value) => Math.sign(value) * Math.abs(value) ** (2 / soft);
      return [(bend(c) * w) / 2, y + (bend(s) * h) / 2, z];
    })
  );
  if (isSharp) return loft(rings.reverse());
  const geometry = new THREE.BufferGeometry();
  const spots = rings.flat(2);
  const index = [];
  for (let r = 1; r < rings.length; r++) {
    for (let i = 0; i < points; i++) {
      const next = (i + 1) % points;
      const [a, b, c, d] = [(r - 1) * points + i, (r - 1) * points + next, r * points + next, r * points + i];
      index.push(a, c, b, a, d, c);
    }
  }
  // Tapas
  [0, rings.length - 1].forEach((r) => {
    for (let i = 1; i < points - 1; i++) index.push(r * points, r * points + (r ? i + 1 : i), r * points + (r ? i : i + 1));
  });
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(spots, 3));
  geometry.setIndex(index);
  geometry.computeVertexNormals();
  return geometry;
}
// Barra redondeada entre dos puntos
function limb(from, to, startRadius, endRadius = startRadius, sides = 12) {
  const line = to.clone().sub(from);
  const turn = turnTo(v3(0, 1, 0), line);
  const middle = from.clone().add(to).multiplyScalar(0.5);
  return [
    new THREE.CylinderGeometry(endRadius, startRadius, line.length(), sides, 1, true).applyMatrix4(turn).translate(middle.x, middle.y, middle.z),
    new THREE.SphereGeometry(startRadius, sides, 8).translate(from.x, from.y, from.z),
    new THREE.SphereGeometry(endRadius, sides, 8).translate(to.x, to.y, to.z)
  ];
}
// Bloque con los bordes rebajados
function block(w, h, d, cut = 0.22) {
  const [x, y] = [w / 2, h / 2];
  const c = Math.min(x, y) * cut * 2;
  const face = (grow) => [[x, y - c], [x - c, y], [-x + c, y], [-x, y - c], [-x, -y + c], [-x + c, -y], [x - c, -y], [x, -y + c]].map(([a, b]) => [a * grow, b * grow]);
  const rings = [[-d / 2, 0.86], [-d / 2 + c * 0.6, 1], [d / 2 - c * 0.6, 1], [d / 2, 0.86]].map(([z, grow]) => face(grow).map(([a, b]) => [a, b, z]));
  return loft(rings);
}
// Viga de sección rebajada que cambia de ancho en el camino. Cada corte: [z, x, y, ancho, alto], de atrás hacia adelante
function beam(cuts, cut = 0.24) {
  return loft(
    cuts.map(([z, x, y, w, h]) => {
      const [a, b] = [w / 2, h / 2];
      const c = Math.min(a, b) * cut * 2;
      return [[a, b - c], [a - c, b], [-a + c, b], [-a, b - c], [-a, -b + c], [-a + c, -b], [a - c, -b], [a, -b + c]].map(([px, py]) => [x + px, y + py, z]);
    })
  );
}
// Placa: un contorno visto desde arriba [x, z], con espesor y los bordes rebajados. lift: cuánto sube cada punto según su x
function plate(outline, thick, { bevel = 0.1, y = 0, lift = 0 } = {}) {
  const area = outline.reduce((sum, [x, z], i) => {
    const [nx, nz] = outline[(i + 1) % outline.length];
    return sum + x * nz - nx * z;
  }, 0);
  const points = area > 0 ? [...outline].reverse() : outline;
  const middle = [0, 1].map((axis) => points.reduce((sum, point) => sum + point[axis], 0) / points.length);
  const ring = (height, inset) =>
    points.map(([x, z]) => {
      const away = Math.hypot(x - middle[0], z - middle[1]) || 1;
      const k = 1 - Math.min(0.5, inset / away);
      return [middle[0] + (x - middle[0]) * k, y + height + Math.abs(x) * lift, middle[1] + (z - middle[1]) * k];
    });
  const half = thick / 2;
  return loft([ring(-half, bevel), ring(-half * 0.3, 0), ring(half * 0.3, 0), ring(half, bevel)]);
}
// Tubo que pasa por varios puntos
const pipe = (points, radius, sides = 8) =>
  new THREE.TubeGeometry(new THREE.CatmullRomCurve3(points.map((point) => v3(...point))), points.length * 5, radius, sides);
// Pieza torneada a lo largo de z. profile: [radio, z]
const turned = (profile, sides = 20) =>
  new THREE.LatheGeometry(profile.map(([radius, z]) => new THREE.Vector2(radius, z)), sides).rotateX(Math.PI / 2);
// La misma pieza, del otro lado
function mirrored(source) {
  const geometry = source.index ? source.toNonIndexed() : source.clone();
  ['position', 'normal'].forEach((name) => {
    const { array } = geometry.attributes[name];
    for (let i = 0; i < array.length; i += 9) {
      for (let v = 0; v < 3; v++) [array[i + 3 + v], array[i + 6 + v]] = [array[i + 6 + v], array[i + 3 + v]];
      for (let v = 0; v < 9; v += 3) array[i + v] *= -1;
    }
  });
  return geometry;
}
// Cristal tallado: anillos girados medio paso uno del otro y unidos en zigzag, para que todas las caras sean triángulos.
// cuts: [z, x, y, ancho, alto]. Empieza y termina en punta. wobble: cuánto se aparta cada vértice de su lugar, siempre igual
function gem(tail, cuts, tip, { sides = 7, wobble = 0.12, seed = 5 } = {}) {
  const random = seeded(seed);
  const rings = cuts.map(([z, x, y, w, h], r) =>
    Array.from({ length: sides }, (_, i) => {
      const angle = ((i + (r % 2) / 2) / sides) * Math.PI * 2 + Math.PI / 2;
      const grow = 1 - wobble / 2 + random() * wobble;
      return [x + (Math.cos(angle) * w * grow) / 2, y + (Math.sin(angle) * h * grow) / 2, z + (random() - 0.5) * wobble * 3];
    })
  );
  const spots = [];
  const face = (...points) => spots.push(...points.flat());
  rings[0].forEach((point, i) => face(tail, rings[0][(i + 1) % sides], point));
  for (let r = 1; r < rings.length; r++) {
    const [from, to] = [rings[r - 1], rings[r]];
    const isOdd = r % 2; // el anillo impar va medio paso adelante
    for (let i = 0; i < sides; i++) {
      const next = (i + 1) % sides;
      if (isOdd) {
        face(from[i], from[next], to[i]);
        face(from[next], to[next], to[i]);
      } else {
        face(from[i], to[next], to[i]);
        face(from[i], from[next], to[next]);
      }
    }
  }
  const last = rings[rings.length - 1];
  last.forEach((point, i) => face(point, last[(i + 1) % sides], tip));
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(spots, 3));
  geometry.computeVertexNormals();
  return geometry;
}

// ---------- Pintura ----------
// Chapa del jugador: paños grandes de tono parejo, juntas finas, roces y manchas de uso. En gris: el color lo pone cada pieza
const armorTexture = () =>
  cached('armor', () => {
    const texture = paint(1024, 1024, (ctx, size) => {
      const random = seeded(1207);
      ctx.fillStyle = '#e2e2e2';
      ctx.fillRect(0, 0, size, size);
      const split = (x, y, w, h, depth) => {
        if (depth > 0 && (w > 300 || h > 300 || (random() < 0.66 && Math.min(w, h) > 90))) {
          const at = [0.34, 0.5, 0.66][Math.floor(random() * 3)];
          if (w > h) {
            split(x, y, w * at, h, depth - 1);
            split(x + w * at, y, w * (1 - at), h, depth - 1);
          } else {
            split(x, y, w, h * at, depth - 1);
            split(x, y + h * at, w, h * (1 - at), depth - 1);
          }
          return;
        }
        const tone = Math.round(206 + random() * 44);
        ctx.fillStyle = `rgb(${tone},${tone},${tone})`;
        ctx.fillRect(x, y, w, h);
        ctx.strokeStyle = 'rgba(0,0,0,0.5)';
        ctx.lineWidth = 5;
        ctx.strokeRect(x, y, w, h);
        ctx.fillStyle = 'rgba(255,255,255,0.6)';
        ctx.fillRect(x + 4, y + 4, w - 8, 3);
        if (w > 110 && h > 110 && random() < 0.3) {
          ctx.fillStyle = 'rgba(0,0,0,0.42)';
          for (let i = 0; i < 4; i++) ctx.fillRect(x + w * 0.25, y + h * 0.32 + i * 15, w * 0.5, 6);
        }
      };
      split(0, 0, size, size, 8);
      // Manchas anchas y suaves, y encima roces
      for (let i = 0; i < 46; i++) {
        const [x, y, r] = [random() * size, random() * size, 30 + random() * 110];
        const stain = ctx.createRadialGradient(x, y, 0, x, y, r);
        stain.addColorStop(0, `rgba(0,0,0,${0.06 + random() * 0.14})`);
        stain.addColorStop(1, 'rgba(0,0,0,0)');
        ctx.fillStyle = stain;
        ctx.fillRect(x - r, y - r, r * 2, r * 2);
      }
      for (let i = 0; i < 380; i++) {
        ctx.fillStyle = random() < 0.5 ? 'rgba(0,0,0,0.13)' : 'rgba(255,255,255,0.3)';
        ctx.fillRect(random() * size, random() * size, 2 + random() * 5, 5 + random() * 42);
      }
    });
    texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
    texture.anisotropy = 8;
    return texture;
  });
// El cristal necesita saber, en cada punto, qué tan cerca está de una arista y a qué cara pertenece
function faceted(geometry) {
  const { count } = geometry.attributes.position;
  const corner = new Float32Array(count * 3);
  const facet = new Float32Array(count);
  const random = seeded(91);
  for (let i = 0; i < count; i += 3) {
    const own = random();
    for (let v = 0; v < 3; v++) {
      corner[(i + v) * 3 + v] = 1;
      facet[i + v] = own;
    }
  }
  geometry.setAttribute('corner', new THREE.BufferAttribute(corner, 3));
  geometry.setAttribute('facet', new THREE.BufferAttribute(facet, 1));
  return geometry;
}
// Cristal translúcido: caras irisadas, aristas encendidas y energía que corre por adentro. No usa las luces de la escena.
// isBack: las caras de atrás, que se ven a través de las de adelante
function crystalMaterial({ primaryColor, secondaryColor, accentColor }, isBack = false) {
  const material = new THREE.ShaderMaterial({
    uniforms: {
      time: { value: 0 },
      fade: { value: 1 },
      body: { value: color3(primaryColor) },
      tint: { value: color3(secondaryColor) },
      power: { value: color3(accentColor) },
      flash: { value: new THREE.Color(0) },
      depth: { value: isBack ? 1 : 0 }
    },
    vertexShader: `
      attribute vec3 corner; attribute float facet;
      varying vec3 vCorner; varying float vFacet; varying vec3 vSpot; varying vec3 vView; varying vec3 vNormal; varying vec3 vLocal;
      void main() {
        vCorner = corner; vFacet = facet; vSpot = position; vLocal = normal;
        vec4 at = modelViewMatrix * vec4(position, 1.0);
        vView = at.xyz;
        vNormal = normalMatrix * normal;
        gl_Position = projectionMatrix * at;
      }`,
    fragmentShader: `
      uniform float time; uniform float fade; uniform float depth;
      uniform vec3 body; uniform vec3 tint; uniform vec3 power; uniform vec3 flash;
      varying vec3 vCorner; varying float vFacet; varying vec3 vSpot; varying vec3 vView; varying vec3 vNormal; varying vec3 vLocal;
      void main() {
        vec3 normal = normalize(vNormal) * (gl_FrontFacing ? 1.0 : -1.0);
        vec3 eye = isOrthographic ? vec3(0.0, 0.0, 1.0) : normalize(-vView);
        float facing = abs(dot(normal, eye));
        // Aristas: una línea fina y su resplandor
        float near = min(vCorner.x, min(vCorner.y, vCorner.z));
        vec3 wide = min(fwidth(vCorner) * 1.35, vec3(0.06));
        vec3 clear = smoothstep(vec3(0.0), wide, vCorner);
        float line = 1.0 - min(clear.x, min(clear.y, clear.z));
        float small = 1.0 / (1.0 + 16.0 * max(fwidth(vCorner.x), max(fwidth(vCorner.y), fwidth(vCorner.z)))); // de lejos se apagan: si no, tapan el color
        line *= small;
        float bloom = exp(-near * 20.0) * small;
        // Cada cara descompone la luz a su manera
        float turn = vFacet * 0.7 + (1.0 - facing) * 0.9 + dot(vSpot, vec3(0.05, 0.08, 0.06));
        vec3 rainbow = mix(tint, vec3(1.0, 0.62, 0.86), 0.5 + 0.5 * sin(6.2832 * turn));
        rainbow = mix(rainbow, power, smoothstep(0.1, 0.9, sin(6.2832 * turn * 1.3 + 1.7)));
        vec3 glass = mix(body, tint, 0.25 + 0.55 * fract(vFacet * 3.7));
        glass = mix(glass, rainbow, 0.68);
        float sun = 0.16 + 0.56 * pow(max(0.0, dot(normal, normalize(vec3(-0.35, 0.75, 0.55)))), 2.2) + 0.3 * pow(fract(vFacet * 7.3), 2.0);
        float glint = pow(max(0.0, dot(normal, normalize(vec3(-0.3, 0.55, 0.78)))), 14.0);
        // Energía: filamentos que se retuercen adentro, corridos según desde dónde se mira
        vec3 q = (vSpot - vLocal * 0.7 * facing) * vec3(1.5, 1.9, 0.9);
        q += 0.85 * sin(q.yzx * 1.6 + vec3(time * 0.7, time * 0.5, -time * 0.9));
        q += 0.45 * sin(q.zxy * 2.7 - time * 0.6);
        float vein = pow(1.0 - abs(sin(q.x + q.y * 0.8 + q.z)), 5.0);
        float cloud = 0.5 + 0.5 * sin(q.z * 1.1 - q.x * 0.7 + time * 0.4);
        cloud *= cloud;
        float energy = (vein * 0.95 + cloud * cloud * 0.55) * (0.35 + 0.65 * facing);
        vec3 color = glass * sun + power * energy * 0.85 + vec3(glint) * 0.3;
        color += mix(power, vec3(1.0), 0.72) * (line * 0.7 + bloom * 0.2);
        color += mix(glass, power, 0.6) * (1.0 - small) * 0.22;
        color = mix(color, glass * 0.2 + power * (energy * 0.35 + line * 0.5), depth) + flash;
        float alpha = clamp(0.5 + energy * 0.35 + glint + line + bloom * 0.3, 0.0, 1.0);
        gl_FragColor = vec4(color, mix(alpha, 0.55 + line * 0.3, depth) * fade);
      }`,
    extensions: { derivatives: true },
    transparent: true,
    depthWrite: !isBack,
    side: isBack ? THREE.BackSide : THREE.FrontSide
  });
  // Con los nombres de un material común, para el destello al recibir daño y para los hologramas de la cabina
  material.color = material.uniforms.body.value;
  material.emissive = material.uniforms.flash.value;
  return material;
}
// Cada cuadro toma la hora y la opacidad, que baja cuando la nave se vuelve invisible
function crystalMesh(geometry, colors, isBack) {
  const mesh = new THREE.Mesh(geometry, crystalMaterial(colors, isBack));
  mesh.renderOrder = isBack ? 1 : 2;
  mesh.onBeforeRender = () => {
    const { material } = mesh;
    material.uniforms.time.value = performance.now() / 1000;
    material.uniforms.fade.value = material.opacity;
    material.uniformsNeedUpdate = true;
  };
  return mesh;
}

// ---------- Herramientas ----------
// add(papel, forma, [x, y, z], [giros]). Papeles: primary, secondary y trim (los colores de la nave), metal, dark, glass, panel, crystal y glow
class Sculptor {
  constructor(add, jets) {
    this.add = add;
    this.jets = jets;
  }
  // La pieza y su espejo
  pair(role, geometry, [x, y, z] = [0, 0, 0], [rx, ry, rz] = [0, 0, 0]) {
    const copy = mirrored(geometry);
    this.add(role, geometry, [x, y, z], [rx, ry, rz]);
    this.add(role, copy, [-x, y, z], [rx, -ry, -rz]);
  }
  // Motor: tobera torneada con el fuego adentro. tone: color de la carcasa
  jet(x, y, z, size, tone = 'metal') {
    this.add(tone, turned([[size, 0], [size * 1.1, size * 0.2], [size * 1.06, size * 1.1], [size * 0.86, size * 1.5]]), [x, y, z]);
    this.add('dark', turned([[size * 1.14, size * 0.08], [size * 1.2, size * 0.18], [size * 1.2, size * 0.42], [size * 1.14, size * 0.52]]), [x, y, z]);
    this.add('metal', turned([[size * 0.7, 0], [size * 0.78, -size * 0.66], [size * 0.9, -size * 0.66], [size * 1.02, -size * 0.3], [size * 0.98, size * 0.05]]), [x, y, z]);
    this.add('glow', turned([[0.001, -size * 0.34], [size * 0.55, -size * 0.3], [size * 0.8, -size * 0.1], [size * 0.8, size * 0.1]], 16), [x, y, z]);
    this.jets.push([x, y, z - size * 0.62, size]);
  }
  jets2(x, y, z, size, tone) {
    [1, -1].forEach((side) => this.jet(side * x, y, z, size, tone));
  }
  // Cañón apoyado en z, hacia adelante. Devuelve las piezas sin ponerlas
  barrel(long, r) {
    return [
      ['metal', turned([[r * 1.25, 0], [r * 1.25, long * 0.18], [r, long * 0.22], [r, long * 0.84]], 12)],
      ['dark', turned([[r * 1.45, long * 0.8], [r * 1.5, long * 0.84], [r * 1.5, long * 0.96], [r * 1.3, long], [r * 0.7, long], [r * 0.6, long * 0.9], [0.001, long * 0.9]], 12)]
    ];
  }
  // Torreta de dos cañones: base, cabeza blindada y la mira encendida
  turret(x, y, z, size, { turn = 0, tone = 'primary', rest = 'dark', isDown = false } = {}) {
    const up = isDown ? -1 : 1;
    const put = (role, geometry) => this.pair(role, geometry.scale(size, size, size).rotateY(turn), [x, y, z]);
    put(rest, new THREE.CylinderGeometry(0.62, 0.74, 0.34, 14).translate(0, 0.12 * up, 0));
    put('metal', new THREE.CylinderGeometry(0.68, 0.68, 0.08, 14).translate(0, 0.2 * up, 0));
    put(tone, beam([[-0.72, 0, 0.56 * up, 0.8, 0.44], [-0.4, 0, 0.58 * up, 1.16, 0.62], [0.2, 0, 0.56 * up, 1.14, 0.6], [0.66, 0, 0.48 * up, 0.78, 0.36]], 0.3));
    put('glow', new THREE.BoxGeometry(0.3, 0.07, 0.06).translate(0, 0.62 * up, 0.55));
    [0.27, -0.27].forEach((gap) => this.barrel(1.5, 0.115).forEach(([role, geometry]) => put(role, geometry.translate(gap, 0.5 * up, 0.5))));
  }
}

// ---------- Las siete naves ----------
// finish: cuánto brilla el casco y el tono del acero. build recibe las herramientas
const FLEET = {
  // Pionera: la que va adelante por terreno desconocido. Proa en cuña con faros, cabina alta y una aleta en rombo a cada lado
  player: {
    build(s) {
      s.add('primary', beam([[-3, 0, 0, 1.7, 0.9], [-2.2, 0, 0.05, 2.3, 1.2], [-0.4, 0, 0.05, 2.5, 1.25], [1.4, 0, -0.04, 1.9, 1], [3, 0, -0.16, 1.15, 0.62], [3.7, 0, -0.22, 0.7, 0.34]], 0.34));
      s.add('dark', beam([[-2.9, 0, -0.5, 1.4, 0.5], [1.8, 0, -0.42, 1.1, 0.4]]));
      // Lomo blanco con la cabina
      s.add('trim', beam([[-2.5, 0, 0.56, 0.8, 0.36], [-1.5, 0, 0.72, 1.3, 0.56], [0.3, 0, 0.64, 1.25, 0.5], [1.5, 0, 0.4, 0.8, 0.3], [2.6, 0, 0.1, 0.34, 0.2]], 0.4));
      s.add('glass', gem([0, 0.72, -0.75], [[-0.3, 0, 0.86, 0.9, 0.56], [0.55, 0, 0.78, 0.84, 0.56]], [0, 0.42, 1.6], { sides: 8, wobble: 0 }));
      s.add('dark', beam([[-1.9, 0, 1.02, 0.46, 0.2], [-0.9, 0, 1.08, 0.6, 0.24]]));
      // Mejillas blindadas y faros
      s.pair('trim', plate([[0.28, 3.62], [0.86, 2.5], [1.12, 1.3], [0.86, 1.3], [0.5, 2.5]], 0.14, { y: 0.24, bevel: 0.04 }));
      s.pair('dark', beam([[1.5, 0.98, -0.1, 0.36, 0.42], [2.5, 0.78, -0.16, 0.34, 0.36]]));
      s.pair('glow', new THREE.BoxGeometry(0.26, 0.18, 0.08), [0.77, -0.15, 2.54]);
      // Brazos con las aletas en rombo
      s.pair('metal', beam([[-0.95, 0, 0, 0.5, 0.3], [0.05, 0, 0, 0.5, 0.3]]).rotateY(Math.PI / 2), [1.75, 0, -0.5]);
      s.pair('metal', beam([[-0.95, 0, 0, 0.34, 0.24], [0.05, 0, 0, 0.34, 0.24]]).rotateY(Math.PI / 2), [1.75, 0, -1.4]);
      const rhomb = (size, thick) => plate([[0, 2.75], [0.95, 0.2], [0.72, -1.6], [0, -2.2], [-0.72, -1.6], [-0.95, 0.2]].map(([x, z]) => [x * size, z * size]), thick, { bevel: 0.2 });
      const lean = -0.95;
      s.pair('primary', rhomb(1, 0.34), [2.55, 0.05, -0.7], [0, 0, lean]);
      s.pair('trim', rhomb(0.66, 0.46), [2.55, 0.05, -0.75], [0, 0, lean]);
      s.pair('dark', rhomb(0.42, 0.58), [2.55, 0.05, -0.8], [0, 0, lean]);
      s.pair('glow', new THREE.BoxGeometry(0.1, 0.62, 1).translate(0, 0, 0), [2.55, 0.05, -0.8], [0, 0, lean]);
      // Carga, antena y motores
      s.pair('secondary', turned([[0.001, -0.62], [0.3, -0.5], [0.34, 0.5], [0.001, 0.64]], 10), [0.72, 0.62, -2.1]);
      s.pair('metal', turned([[0.36, -0.09], [0.38, 0], [0.36, 0.09]], 10), [0.72, 0.62, -2.1]);
      s.add('metal', new THREE.CylinderGeometry(0.02, 0.04, 1.1, 6), [0.3, 1.45, -1.7], [-0.35, 0, 0]);
      s.add('glow', new THREE.SphereGeometry(0.07, 8, 6), [0.3, 1.96, -1.89]);
      s.jets2(0.62, 0.02, -3.05, 0.5, 'secondary');
    }
  },
  // Caza: nariz larga, alas en delta con cañones, tomas de aire y dos derivas
  fighter: {
    build(s) {
      s.add('primary', shell([[4.6, 0.1, 0.1, -0.2], [3.9, 0.42, 0.34, -0.16], [2.4, 0.95, 0.72, -0.06], [0.6, 1.35, 1, 0.02], [-1.4, 1.5, 1, 0.02], [-3, 1.2, 0.74, 0.04]], { soft: 2.7, points: 20 }));
      s.add('trim', shell([[4.72, 0.05, 0.05, -0.2], [4.05, 0.4, 0.33, -0.165], [3.7, 0.53, 0.43, -0.14]], { soft: 2.7, points: 20 }));
      s.add('metal', turned([[0.03, 0], [0.012, 0.8]], 6), [0, -0.2, 4.6]);
      // Cabina en gota y lomo
      s.add('glass', shell([[2.5, 0.06, 0.06, 0.26], [1.9, 0.5, 0.48, 0.34], [1, 0.72, 0.72, 0.5], [0.1, 0.6, 0.62, 0.5], [-0.5, 0.2, 0.3, 0.52]], { soft: 2.1, points: 18 }));
      s.add('dark', shell([[0.15, 0.68, 0.66, 0.46], [-0.1, 0.68, 0.68, 0.46]], { soft: 2.2, points: 18 }));
      s.add('secondary', beam([[-3, 0, 0.42, 0.36, 0.3], [-1.6, 0, 0.56, 0.5, 0.42], [-0.05, 0, 0.56, 0.52, 0.5]], 0.5));
      // Tomas de aire
      s.pair('primary', beam([[-2.9, 0.84, -0.02, 0.7, 0.7], [-0.6, 0.98, -0.02, 0.78, 0.8], [0.9, 0.92, 0, 0.56, 0.66]], 0.3));
      s.pair('dark', beam([[0.86, 0.92, 0, 0.44, 0.52], [0.98, 0.92, 0, 0.44, 0.52]], 0.3));
      s.pair('trim', plate([[0.66, 0.95], [1.3, 0.5], [1.34, -0.2], [0.72, 0.2]], 0.07, { y: 0.42, bevel: 0.02 }));
      // Ala, con una franja blanca y la punta
      const wing = (inset, thick) => plate([[1.1, 0.9 - inset], [3.5 - inset, -1.5 - inset * 0.4], [3.72 - inset, -2.7 + inset * 0.3], [1.1, -2.4 + inset]], thick, { bevel: 0.1, lift: -0.06 });
      s.pair('primary', wing(0, 0.24));
      s.pair('trim', plate([[2.5, -0.5], [2.92, -0.92], [2.98, -2.56], [2.5, -2.51]], 0.3, { bevel: 0.03, lift: -0.06 }));
      s.pair('secondary', plate([[1.2, -1.7], [2.35, -1.95], [2.35, -2.5], [1.2, -2.4]], 0.3, { bevel: 0.05, lift: -0.06 }));
      s.pair('glow', new THREE.BoxGeometry(0.1, 0.13, 0.8), [3.66, -0.21, -2.15], [0, 0.18, 0]);
      // Alerones delanteros
      s.pair('primary', plate([[0.4, 2.7], [1.5, 1.75], [1.56, 1.42], [0.46, 1.8]], 0.12, { bevel: 0.04, y: -0.04 }));
      // Cañones en el ala
      s.barrel(2.3, 0.11).forEach(([role, geometry]) => s.pair(role, geometry, [2.05, -0.24, -0.3]));
      s.pair('secondary', beam([[-1.4, 2.05, -0.24, 0.3, 0.34], [-0.1, 2.05, -0.24, 0.38, 0.4], [0.2, 2.05, -0.24, 0.28, 0.3]], 0.4));
      // Derivas y motores
      s.pair('primary', plate([[0, 0.9], [1.25, -0.5], [1.3, -1.1], [0, -0.75]], 0.14, { bevel: 0.05 }), [0.82, 0.28, -2.3], [0, 0, 1.22]);
      s.pair('trim', plate([[0.92, -0.14], [1.25, -0.5], [1.3, -1.1], [0.94, -1]], 0.19, { bevel: 0.03 }), [0.82, 0.28, -2.3], [0, 0, 1.22]);
      s.jets2(0.66, 0.03, -3.1, 0.5, 'secondary');
    }
  },
  // Interceptor: una horquilla. Dos puntas largas hacia adelante, alas que avanzan y un solo motor enorme
  interceptor: {
    build(s) {
      // Cuerpo bajo, entre las dos puntas
      s.add('primary', beam([[-2.6, 0, 0.05, 1.5, 0.9], [-1.4, 0, 0.1, 1.9, 1.06], [0.2, 0, 0.06, 1.5, 0.9], [1.5, 0, -0.06, 0.66, 0.42], [2, 0, -0.1, 0.2, 0.16]], 0.42));
      s.add('glass', gem([0, 0.42, -0.9], [[-0.3, 0, 0.56, 0.72, 0.5], [0.5, 0, 0.44, 0.58, 0.46]], [0, 0.1, 1.72], { sides: 8, wobble: 0 }));
      s.add('dark', beam([[-2.5, 0, 0.56, 0.4, 0.34], [-0.75, 0, 0.66, 0.66, 0.34]], 0.5));
      s.add('glow', new THREE.BoxGeometry(0.1, 0.06, 1.1), [0, 0.82, -1.5], [0.06, 0, 0]);
      // Las puntas: filosas, separadas del cuerpo por una luz
      const prong = (grow) => beam([[-2.5, 1.2, 0, 0.5, 0.56], [-1.1, 1.36, 0.02, 0.78, 0.74], [1, 1.26, 0, 0.62, 0.56], [3, 0.98, -0.08, 0.32, 0.3], [4.5, 0.74, -0.14, 0.05, 0.05]].map(([z, x, y, w, h]) => [z, x, y, w * grow, h * grow]), 0.44);
      s.pair('primary', prong(1));
      s.pair('trim', plate([[1.3, 2.35], [1.5, 1], [1.62, -0.9], [1.24, -0.9], [1.1, 1]], 0.1, { y: 0.34, bevel: 0.03 }));
      s.pair('glow', beam([[-0.9, 0.95, 0.04, 0.08, 0.14], [1, 0.95, 0, 0.08, 0.12], [3.4, 0.76, -0.1, 0.05, 0.06]]));
      // Alas hacia adelante
      s.pair('primary', plate([[1.5, 0.35], [3.2, 1.35], [3.5, 2.5], [3.62, 2.5], [3.66, 0.7], [3.1, -0.7], [1.5, -1.9]], 0.22, { bevel: 0.1, lift: 0.04, y: -0.1 }));
      s.pair('secondary', plate([[1.6, -0.3], [2.7, 0.35], [3.05, 0.2], [2.75, -0.55], [1.6, -1.45]], 0.3, { bevel: 0.08, lift: 0.04, y: -0.1 }));
      s.pair('glow', plate([[3.44, 2.3], [3.52, 2.3], [3.56, 0.8], [3.46, 0.8]], 0.27, { bevel: 0.005, lift: 0.04, y: -0.1 }));
      // Aletas de atrás, hacia afuera
      s.pair('secondary', plate([[0, 0.6], [1.15, -0.7], [1.1, -1.2], [0, -0.6]], 0.13, { bevel: 0.05 }), [1.2, 0.2, -2.1], [0, 0, 0.85]);
      // Un motor grande y dos chicos
      s.jet(0, 0.06, -2.85, 0.78, 'secondary');
      s.jets2(1.22, 0, -2.6, 0.26, 'metal');
    }
  },
  // Pesado: un acorazado. Dos proas blindadas, un cañón enorme en el medio, torretas arriba y en las alas, y cuatro motores
  heavy: {
    finish: { steel: 0x8d8880, steelShine: 0.55 },
    build(s) {
      // Cuerpo y cubierta
      s.add('primary', beam([[-3.3, 0, 0, 2.7, 1.3], [-2.6, 0, 0.02, 3.3, 1.6], [0.2, 0, 0, 3.1, 1.5], [0.9, 0, -0.1, 2.4, 1.1]], 0.26));
      s.add('dark', beam([[-3.1, 0, -0.8, 2.2, 0.5], [1.7, 0, -0.7, 1.9, 0.5]]));
      s.add('primary', beam([[-3, 0, 0.86, 1.5, 0.5], [-2.5, 0, 0.98, 2.3, 0.78], [-0.9, 0, 0.98, 2.3, 0.78], [-0.1, 0, 0.76, 1.5, 0.4]], 0.3));
      s.add('metal', beam([[-2.9, 0, 1.3, 0.7, 0.24], [-1.5, 0, 1.38, 0.9, 0.26]], 0.3));
      // Puente, con la ranura encendida
      s.add('trim', beam([[-0.9, 0, 1.06, 1.24, 0.62], [-0.1, 0, 0.96, 1.16, 0.58], [0.75, 0, 0.62, 0.8, 0.3]], 0.36));
      s.add('primary', beam([[-0.95, 0, 1.18, 0.9, 0.6], [-0.15, 0, 1.08, 0.86, 0.56], [0.45, 0, 0.8, 0.66, 0.3]], 0.36));
      s.add('glass', new THREE.BoxGeometry(0.56, 0.1, 0.3), [0, 1.2, 0.2], [0.72, 0, 0]);
      // Las dos proas: viga, puntera de acero, flejes de bronce y costado a la vista
      const prow = (from, to, grow) => {
        const cuts = [[-1.5, 1.72, -0.02, 1.3, 1.36], [0.4, 1.8, -0.02, 1.5, 1.5], [2.3, 1.74, -0.1, 1.36, 1.24], [3.9, 1.6, -0.24, 0.94, 0.8]];
        const at = (z) => {
          const i = Math.max(1, cuts.findIndex((cut) => cut[0] >= z));
          const [a, b] = [cuts[i - 1], cuts[i]];
          const k = (z - a[0]) / (b[0] - a[0]);
          return [z, ...[1, 2].map((v) => a[v] + (b[v] - a[v]) * k), ...[3, 4].map((v) => (a[v] + (b[v] - a[v]) * k) * grow)];
        };
        const stops = [from, ...cuts.map(([z]) => z).filter((z) => z > from && z < to), to];
        return beam(stops.map(at), 0.3);
      };
      s.pair('primary', prow(-1.5, 3.3, 1));
      s.pair('metal', prow(2.75, 3.9, 1.07));
      s.pair('dark', prow(3.3, 3.55, 1.11));
      s.pair('trim', prow(1.75, 2.2, 1.06));
      s.pair('trim', prow(-0.15, 0.3, 1.06));
      s.pair('primary', plate([[1.3, 1.6], [2.3, 1.6], [2.42, 0.42], [1.2, 0.42]], 0.16, { y: 0.72, bevel: 0.07 }));
      s.pair('trim', plate([[1.28, 1.5], [1.5, 1.5], [1.42, 0.5], [1.2, 0.5]], 0.14, { y: 0.84, bevel: 0.03 }));
      s.pair('dark', beam([[0.5, 2.5, -0.05, 0.2, 0.7], [1.6, 2.44, -0.07, 0.2, 0.62]]));
      [0.7, 1.05, 1.4].forEach((z) => s.pair('metal', new THREE.BoxGeometry(0.16, 0.5, 0.14), [2.56, -0.06, z]));
      // El cañón
      s.add('dark', beam([[-0.2, 0, -0.1, 1.5, 1.1], [1.5, 0, -0.14, 1.24, 1]], 0.34));
      s.add('metal', turned([[0.56, 0.9], [0.56, 2.9]], 8), [0, -0.06, 0], [0, 0, Math.PI / 8]);
      s.add('metal', turned([[0.66, 1.3], [0.7, 1.4], [0.7, 1.8], [0.66, 1.9]], 8), [0, -0.06, 0], [0, 0, Math.PI / 8]);
      s.add('metal', turned([[0.57, 2.66], [0.74, 2.8], [0.74, 3.5], [0.66, 3.62], [0.42, 3.62], [0.38, 3]], 8), [0, -0.06, 0], [0, 0, Math.PI / 8]);
      s.add('dark', turned([[0.001, 3.06], [0.4, 3.04]].reverse(), 8), [0, -0.06, 0]);
      s.add('glow', turned([[0.4, 3.4], [0.001, 3.46]], 12), [0, -0.06, 0]);
      s.pair('glow', new THREE.BoxGeometry(0.1, 0.1, 0.72), [0.36, 0.37, 2.24], [0, 0, 0.8]);
      // Torretas: dos grandes arriba, una en cada ala y una debajo
      s.turret(0.98, 1.3, -1.75, 0.92, { turn: 0.1 });
      // Alas cortas, con su raíz de bronce
      s.pair('trim', beam([[-2.5, 1.9, 0, 0.9, 1], [-0.7, 1.95, 0, 1, 1.1]], 0.3));
      s.pair('dark', beam([[-2.3, 2.5, -0.06, 0.5, 0.6], [-0.9, 2.5, -0.06, 0.5, 0.6]], 0.3));
      s.pair('primary', plate([[2.5, -0.7], [3.4, -0.85], [4.35, -1.9], [4.35, -2.75], [2.5, -2.55]], 0.36, { bevel: 0.13, y: -0.06 }));
      s.pair('trim', plate([[3.98, -1.5], [4.35, -1.9], [4.35, -2.75], [3.98, -2.71]], 0.42, { bevel: 0.05, y: -0.06 }));
      s.pair('glow', new THREE.BoxGeometry(0.12, 0.14, 0.3), [4.34, -0.06, -2.3]);
      s.turret(3.3, 0.14, -1.72, 0.58, { tone: 'trim', turn: 0.16 });
      s.turret(3.1, -0.28, -1.5, 0.52, { tone: 'dark', isDown: true });
      // Caños que salen del puente
      [0, 1, 2].forEach((i) => s.pair('metal', pipe([[1.1, 1.05, -0.62 - i * 0.27], [1.44, 1.16, -0.56 - i * 0.27], [1.72, 0.92, -0.5 - i * 0.27], [1.84, 0.5, -0.46 - i * 0.27]], 0.105)));
      // Cuatro motores con fleje
      [[1.28, 0.62, 0.56], [1.5, -0.42, 0.62]].forEach(([x, y, size]) => {
        s.pair('primary', turned([[size * 0.9, -3.2], [size * 1.22, -3], [size * 1.22, -2.2], [size * 0.9, -1.9]], 12), [x, y, 0]);
        s.pair('trim', turned([[size * 1.24, -2.8], [size * 1.3, -2.74], [size * 1.3, -2.52], [size * 1.24, -2.46]], 12), [x, y, 0]);
        s.jets2(x, y, -3.6, size * 0.92, 'metal');
      });
    }
  },
  // Explorador: una sonda. Casco claro y fino, antena de plato, cabina de vidrio en la punta y paneles solares
  scout: {
    build(s) {
      s.add('primary', shell([[2.9, 0.86, 0.8, -0.02], [2.2, 1.06, 1, 0], [0.4, 1.16, 1.06, 0], [-1.6, 1.02, 0.94, 0], [-2.8, 0.7, 0.66, 0]], { soft: 2.3, points: 20 }));
      // Burbuja de vidrio adelante, con su marco
      s.add('glass', shell([[4, 0.05, 0.05, -0.02], [3.84, 0.46, 0.44, -0.02], [3.4, 0.8, 0.76, -0.02], [2.8, 0.86, 0.82, -0.02]], { soft: 2, points: 20 }));
      s.add('trim', turned([[0.44, 2.72], [0.52, 2.78], [0.52, 2.98], [0.45, 3.04]], 20), [0, -0.02, 0]);
      s.pair('metal', pipe([[0.25, 0.3, 3.02], [0.2, 0.26, 3.5], [0.06, 0.08, 3.98]], 0.028, 6));
      s.add('metal', turned([[0.03, 0], [0.01, 1.2]], 6), [0, -0.03, 3.9]);
      // Franjas naranjas
      s.add('trim', shell([[0.5, 1.2, 1.1, 0], [0.1, 1.2, 1.1, 0]], { soft: 2.3, points: 20 }));
      s.add('trim', shell([[-1.3, 1.1, 1.02, 0], [-1.55, 1.08, 1, 0]], { soft: 2.3, points: 20 }));
      s.add('dark', beam([[-2.3, 0, 0.5, 0.4, 0.26], [-0.1, 0, 0.58, 0.46, 0.3]], 0.4));
      // Plato que rastrea, apuntado hacia adelante y arriba
      s.add('metal', new THREE.CylinderGeometry(0.08, 0.12, 0.7, 8), [0, 0.9, -0.85]);
      const dish = [[0.12, 0], [0.42, 0.08], [0.7, 0.25], [0.82, 0.44], [0.77, 0.47], [0.64, 0.31], [0.38, 0.16], [0.001, 0.1]];
      s.add('primary', turned(dish, 24), [0, 1.3, -0.85], [-0.72, 0, 0]);
      s.add('trim', turned([[0.78, 0.42], [0.86, 0.44], [0.84, 0.51], [0.76, 0.49]], 24), [0, 1.3, -0.85], [-0.72, 0, 0]);
      s.add('metal', new THREE.CylinderGeometry(0.03, 0.03, 0.56, 6).translate(0, 0.35, 0).rotateX(Math.PI / 2), [0, 1.3, -0.85], [-0.72, 0, 0]);
      s.add('glow', new THREE.SphereGeometry(0.13, 10, 8).translate(0, 0, 0.66), [0, 1.3, -0.85], [-0.72, 0, 0]);
      // Paneles solares sobre dos brazos
      s.pair('metal', new THREE.CylinderGeometry(0.07, 0.07, 3.4, 8).rotateZ(Math.PI / 2), [1.9, 0, -0.35], [0, 0.22, 0]);
      const sail = [[1.15, 0.55], [3.9, -0.35], [4.05, -1.75], [1.15, -1.35]];
      s.pair('metal', plate(sail, 0.1, { bevel: 0.02, y: -0.04, lift: 0.08 }));
      [[1.28, 2.06], [2.16, 2.94], [3.04, 3.8]].forEach(([a, b]) => {
        const front = (x) => 0.43 - (x - 1.15) * 0.327;
        const back = (x) => -1.23 - (x - 1.15) * 0.138;
        const middle = (x) => (front(x) + back(x)) / 2;
        s.pair('panel', plate([[a, front(a)], [b, front(b)], [b, middle(b) + 0.05], [a, middle(a) + 0.05]], 0.15, { bevel: 0.01, y: -0.04, lift: 0.08 }));
        s.pair('panel', plate([[a, middle(a) - 0.05], [b, middle(b) - 0.05], [b, back(b)], [a, back(a)]], 0.15, { bevel: 0.01, y: -0.04, lift: 0.08 }));
      });
      s.pair('trim', plate([[3.9, -0.3], [4.1, -0.38], [4.25, -1.8], [4.05, -1.8]], 0.2, { bevel: 0.03, y: -0.04, lift: 0.08 }));
      s.pair('glow', new THREE.SphereGeometry(0.1, 10, 8), [4.15, 0.32, -1.1]);
      // Depósitos y motores
      s.pair('secondary', turned([[0.001, -1.1], [0.3, -0.95], [0.38, -0.6], [0.38, 0.5], [0.26, 0.86], [0.001, 1]], 14), [0.78, -0.12, -2]);
      s.pair('trim', turned([[0.39, -0.14], [0.42, -0.1], [0.42, 0.1], [0.39, 0.14]], 14), [0.78, -0.12, -2]);
      s.jets2(0.78, -0.12, -3.3, 0.36, 'metal');
      s.jet(0, 0.02, -3.1, 0.34, 'metal');
      s.add('secondary', plate([[0, 0.8], [1.1, -0.35], [1.14, -0.8], [0, -0.5]], 0.11, { bevel: 0.04 }), [0, 0.3, -2.3], [0, 0, Math.PI / 2]);
    }
  },
  // Diamante: cristal tallado de punta a punta, abierto en dos atrás, con energía que corre por adentro
  purplediamond: {
    build(s) {
      s.add('crystal', gem([0, 0.1, -3.2], [[-2.1, 0, 0.1, 3, 1.9], [-0.5, 0, 0.14, 4.3, 2.7], [1.5, 0, 0.02, 3.1, 1.9]], [0, -0.2, 5.2], { sides: 7, wobble: 0.16 }));
      s.pair('crystal', gem([1.3, 0.2, -4.9], [[-4, 1.4, 0.16, 1.2, 1.1], [-1.7, 1.66, 0.1, 2, 1.7]], [1.5, -0.1, 2.3], { sides: 6, wobble: 0.14, seed: 23 }));
      // Dos agujas sueltas a los costados
      s.pair('crystal', gem([2.95, 0.05, -3.6], [[-1.9, 3.1, 0.02, 0.72, 0.6]], [2.86, -0.06, 1.1], { sides: 5, wobble: 0.1, seed: 41 }));
      // Engarces y salidas de luz
      s.pair('glow', gem([1.3, 0.2, -5.1], [[-4.6, 1.31, 0.18, 0.5, 0.46]], [1.38, 0.16, -3.4], { sides: 6, wobble: 0 }));
      [1, -1].forEach((side) => s.jets.push([side * 1.3, 0.2, -4.75, 0.5]));
    }
  },
  // Doradito: redondo, pulido y lleno de bombas. Caparazón en gajos de oro y un lanzador a cada lado
  doradito: {
    finish: { metalness: 0.3, roughness: 0.24 },
    build(s) {
      const dome = (w, h, l, from, to, y = 0, z = 0) => {
        // Un gajo del caparazón: un tramo de huevo entre dos cortes
        const cuts = [];
        for (let i = 0; i <= 5; i++) {
          const k = from + ((to - from) * i) / 5;
          const round = Math.sqrt(Math.max(0.0004, 1 - k * k));
          cuts.push([z + k * l, w * round * 2, h * round * 2, y]);
        }
        return shell(cuts, { soft: 2.15, points: 24 });
      };
      s.add('dark', dome(1.86, 1.12, 2.5, -0.99, 0.99));
      [[-0.97, -0.6], [-0.55, -0.1], [-0.05, 0.38], [0.43, 0.7]].forEach(([a, b], i) => s.add(i % 2 ? 'trim' : 'primary', dome(2.02, 1.26, 2.62, a, b)));
      // Cabina en la punta y luces entre los gajos
      s.add('glass', dome(1.72, 1.06, 2.6, 0.74, 0.998));
      s.add('secondary', dome(2.0, 1.25, 2.62, 0.7, 0.76));
      [-0.575, -0.075, 0.405].forEach((k) => s.add('glow', dome(1.93, 1.19, 2.6, k - 0.02, k + 0.02)));
      // Cresta
      s.add('secondary', beam([[-2, 0, 0.94, 0.36, 0.4], [-0.9, 0, 1.24, 0.5, 0.4], [0.7, 0, 1.2, 0.4, 0.3], [1.3, 0, 1, 0.16, 0.2]], 0.4));
      // Lanzadores: un tambor con seis minas a la vista
      s.pair('metal', beam([[-0.9, 1.9, -0.05, 0.9, 0.5], [0.5, 1.9, -0.05, 0.9, 0.5]], 0.3));
      s.pair('primary', turned([[0.001, -1.7], [0.5, -1.55], [0.76, -1.1], [0.82, 0.7], [0.74, 0.96], [0.62, 0.98], [0.6, 0.7], [0.001, 0.68]], 18), [2.6, -0.05, 0.1]);
      s.pair('trim', turned([[0.83, -0.86], [0.89, -0.8], [0.89, -0.5], [0.83, -0.44]], 18), [2.6, -0.05, 0.1]);
      s.pair('secondary', turned([[0.83, 0.3], [0.9, 0.36], [0.9, 0.62], [0.83, 0.7]], 18), [2.6, -0.05, 0.1]);
      for (let i = 0; i < 6; i++) s.pair('glow', new THREE.SphereGeometry(0.16, 10, 8), [2.6 + Math.cos((i * Math.PI) / 3) * 0.36, -0.05 + Math.sin((i * Math.PI) / 3) * 0.36, 0.84]);
      s.pair('secondary', new THREE.SphereGeometry(0.16, 10, 8), [2.6, -0.05, 0.84]);
      // Alitas y motores
      s.pair('trim', plate([[0, 0.75], [1, -0.35], [1.05, -0.95], [0, -0.75]], 0.15, { bevel: 0.05 }), [3.3, 0.1, -0.75], [0, 0, 0.35]);
      s.jets2(0.72, 0, -2.5, 0.46, 'secondary');
      s.jets2(2.6, -0.05, -1.75, 0.3, 'secondary');
    }
  }
};
