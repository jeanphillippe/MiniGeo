/*
 * Quantum Frontier: los Sarn
 * No son naves ni tienen piloto: son insectos del espacio, de cuerpo duro, parecidos a avispas y abejas. Por eso no usan la chapa ni los
 * motores de las demás: tienen caparazón, alas que aletean, patas, aguijón y bolsas de ácido que laten.
 * Son de tipo model, como las naves del jugador (fleet.js): la plantilla está en ships.js (ENEMY_TEMPLATES y BOSS_TEMPLATES) y la forma aquí.
 * Índice: formas vivas · piel (caparazón, bolsas, ojos y alas) · Hatcher (herramientas) · los seis Sarn
 * Adelante es +z, arriba es +y. Se carga después de fleet.js.
 */

// ---------- Formas ----------
// Da vuelta las caras si quedaron hacia adentro
function outward(geometry) {
  const { array } = geometry.attributes.position;
  const { array: index } = geometry.index;
  let volume = 0;
  for (let i = 0; i < index.length; i += 3) {
    const [a, b, c] = [index[i] * 3, index[i + 1] * 3, index[i + 2] * 3];
    volume += array[a] * (array[b + 1] * array[c + 2] - array[b + 2] * array[c + 1]) - array[a + 1] * (array[b] * array[c + 2] - array[b + 2] * array[c]) + array[a + 2] * (array[b] * array[c + 1] - array[b + 1] * array[c]);
  }
  if (volume < 0) for (let i = 0; i < index.length; i += 3) [index[i], index[i + 1]] = [index[i + 1], index[i]];
  geometry.computeVertexNormals();
  return geometry;
}
// Une anillos de la misma cantidad de puntos, con las puntas cerradas
function skinOver(rings) {
  const count = rings[0].length;
  const spots = rings.flat(2);
  const index = [];
  for (let r = 1; r < rings.length; r++) {
    for (let i = 0; i < count; i++) {
      const next = (i + 1) % count;
      const [a, b, c, d] = [(r - 1) * count + i, (r - 1) * count + next, r * count + next, r * count + i];
      index.push(a, b, c, a, c, d);
    }
  }
  [0, rings.length - 1].forEach((r) => {
    const middle = [0, 1, 2].map((axis) => rings[r].reduce((sum, point) => sum + point[axis], 0) / count);
    const at = spots.push(...middle) / 3 - 1;
    for (let i = 0; i < count; i++) index.push(...(r ? [r * count + i, r * count + ((i + 1) % count), at] : [(i + 1) % count, i, at]));
  });
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(spots, 3));
  geometry.setIndex(index);
  return outward(geometry);
}
// Cuerpo que sigue una línea en el plano del medio. path: [y, z]. cuts: [en qué parte de la línea, ancho, alto].
// arc: en grados, solo una parte del contorno, como una teja (0 es la derecha, 90 arriba)
function sweep(path, cuts, { arc = null, sides = 20 } = {}) {
  const curve = new THREE.CatmullRomCurve3(path.map(([y, z]) => v3(0, y, z)));
  const outline = [];
  if (arc) {
    const turn = (k) => ((arc[0] + (arc[1] - arc[0]) * k) * Math.PI) / 180;
    for (let i = 0; i <= 12; i++) outline.push([turn(i / 12), 1]);
    for (let i = 12; i >= 0; i--) outline.push([turn(i / 12), 0.86]);
  } else for (let i = 0; i < sides; i++) outline.push([(i / sides) * Math.PI * 2, 1]);
  return skinOver(
    cuts.map(([t, w, h]) => {
      const at = curve.getPointAt(Math.max(0, Math.min(1, t)));
      const along = curve.getTangentAt(Math.max(0, Math.min(1, t)));
      const [uy, uz] = along.z < 0 ? [-along.z, along.y] : [along.z, -along.y];
      return outline.map(([angle, grow]) => {
        const up = (Math.sin(angle) * h * grow) / 2;
        return [(Math.cos(angle) * w * grow) / 2, at.y + uy * up, at.z + uz * up];
      });
    })
  );
}
// Pieza que se afina siguiendo unos puntos: patas, cuernos, mandíbulas. flat: 1 redonda, menos la aplasta
function taper(points, from, to = 0.01, { sides = 8, flat = 1, swell = 0 } = {}) {
  const curve = new THREE.CatmullRomCurve3(points.map((point) => v3(...point)));
  const steps = Math.max(4, points.length * 3);
  const up = v3(0, 1, 0);
  return skinOver(
    Array.from({ length: steps + 1 }, (_, i) => {
      const t = i / steps;
      const at = curve.getPointAt(t);
      const along = curve.getTangentAt(t);
      const side = new THREE.Vector3().crossVectors(along, Math.abs(along.y) > 0.95 ? v3(0, 0, 1) : up).normalize();
      const top = new THREE.Vector3().crossVectors(side, along);
      const r = (from + (to - from) * t) * (1 + swell * Math.sin(t * Math.PI));
      return Array.from({ length: sides }, (_, k) => {
        const angle = (k / sides) * Math.PI * 2;
        return at.clone().addScaledVector(side, Math.cos(angle) * r).addScaledVector(top, Math.sin(angle) * r * flat).toArray();
      });
    })
  );
}
const egg = (w, h, l, detail = 16) => new THREE.SphereGeometry(0.5, detail, Math.round(detail * 0.7)).scale(w, h, l);

// ---------- Piel ----------
// Caparazón: vetas a lo largo, poros y manchas
const chitinTexture = () =>
  cached('chitin', () => {
    const texture = paint(512, 512, (ctx, size) => {
      const random = seeded(404);
      ctx.fillStyle = '#d2d2d2';
      ctx.fillRect(0, 0, size, size);
      for (let i = 0; i < 60; i++) {
        const [x, y, r] = [random() * size, random() * size, 20 + random() * 70];
        const spot = ctx.createRadialGradient(x, y, 0, x, y, r);
        const tone = random() < 0.55 ? 0 : 255;
        spot.addColorStop(0, `rgba(${tone},${tone},${tone},${0.1 + random() * 0.2})`);
        spot.addColorStop(1, `rgba(${tone},${tone},${tone},0)`);
        ctx.fillStyle = spot;
        ctx.fillRect(x - r, y - r, r * 2, r * 2);
      }
      for (let i = 0; i < 260; i++) {
        ctx.strokeStyle = random() < 0.6 ? 'rgba(0,0,0,0.16)' : 'rgba(255,255,255,0.22)';
        ctx.lineWidth = 1 + random() * 2.5;
        const [x, y] = [random() * size, random() * size];
        ctx.beginPath();
        ctx.moveTo(x, y);
        ctx.quadraticCurveTo(x + (random() - 0.5) * 16, y + 24, x + (random() - 0.5) * 12, y + 30 + random() * 60);
        ctx.stroke();
      }
      for (let i = 0; i < 420; i++) {
        const [x, y, r] = [random() * size, random() * size, 1 + random() * 3];
        ctx.fillStyle = 'rgba(0,0,0,0.34)';
        ctx.beginPath();
        ctx.arc(x, y, r, 0, 7);
        ctx.fill();
        ctx.fillStyle = 'rgba(255,255,255,0.3)';
        ctx.fillRect(x - r, y + r, r * 1.6, 1);
      }
    });
    texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
    texture.anisotropy = 4;
    return texture;
  });
// Ojo compuesto: celdas en hexágono, más claras en el centro
const facetTexture = () =>
  cached('facets', () => {
    const texture = paint(128, 128, (ctx, size) => {
      ctx.fillStyle = '#3a3a3a';
      ctx.fillRect(0, 0, size, size);
      for (let row = -1; row < 9; row++) {
        for (let col = -1; col < 9; col++) {
          const [x, y] = [(col + (row % 2 ? 0.5 : 0)) * 16 + 8, row * 16 + 8];
          const cell = ctx.createRadialGradient(x - 2, y - 2, 0, x, y, 8.5);
          cell.addColorStop(0, '#fff');
          cell.addColorStop(0.6, '#b8b8b8');
          cell.addColorStop(1, 'rgba(58,58,58,0)');
          ctx.fillStyle = cell;
          ctx.fillRect(x - 9, y - 9, 18, 18);
        }
      }
    });
    texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
    texture.repeat.set(12, 12);
    return texture;
  });
// El cuerpo se mueve entero en la placa de video: la cola se curva y las patas se agitan. Cuesta lo mismo que una nave quieta.
// body: desde dónde se dobla la cola, cuánto, desde dónde empiezan las patas y cuánto se mueven
const ALIVE_GLSL = `
  uniform float time, phase; uniform vec4 body;
  vec3 alive(vec3 p) {
    float back = max(0.0, body.x - p.z), out_ = max(0.0, abs(p.x) - body.z);
    p.y += sin(time * 4.2 + p.z * 1.7 + phase + (p.x > 0.0 ? 0.0 : 3.1)) * body.w * out_;
    p.x += sin(time * 1.5 + phase - back * 0.22) * body.y * back * back;
    p.y += cos(time * 1.1 + phase - back * 0.18) * body.y * 0.7 * back * back;
    return p;
  }
`;
const SWARM_CLOCK = { value: 0 };
// Lo que comparten todas las partes de un mismo Sarn
const lifeOf = ({ scale }, [waist, bend, reach, swing]) => ({
  time: SWARM_CLOCK,
  phase: { value: Math.random() * 20 },
  body: { value: new THREE.Vector4(waist * scale, bend / scale, reach * scale, swing) }
});
// Agrega el movimiento a un material común. sheen: reflejo de color en los bordes, como el de un escarabajo
function enliven(material, life, sheen = null) {
  const tone = { value: color3(sheen ?? 0) };
  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, life, { sheen: tone });
    shader.vertexShader = ALIVE_GLSL + shader.vertexShader.replace('#include <begin_vertex>', 'vec3 transformed = alive(position);');
    if (!material.isMeshStandardMaterial) return;
    shader.fragmentShader = `uniform vec3 sheen;\n${shader.fragmentShader}`.replace(
      '#include <dithering_fragment>',
      `float rim_ = 1.0 - abs(dot(normal, isOrthographic ? vec3(0.0, 0.0, 1.0) : normalize(vViewPosition)));
       gl_FragColor.rgb += sheen * (pow(rim_, 2.6) * 0.75 + pow(rim_, 7.0) * 0.5);`
    );
  };
  // Los comunes y los brillantes no comparten programa
  material.customProgramCacheKey = () => `sarn${material.type}`;
  return material;
}
// Bolsa de ácido: piel fina y oscura en los bordes, y adentro un líquido que late con burbujas que suben
// comb: panal, con una cría en cada celda
function sacMaterial({ primaryColor, accentColor }, life, comb = 0) {
  const material = new THREE.ShaderMaterial({
    uniforms: { ...life, skin: { value: color3(primaryColor) }, acid: { value: color3(accentColor) }, comb: { value: comb }, flash: { value: new THREE.Color(0) } },
    vertexShader: `${ALIVE_GLSL}
      varying vec3 vNormal; varying vec3 vSpot; varying vec3 vView;
      void main() {
        vSpot = position;
        vec3 p = position + normal * 0.035 * sin(time * 2.4 + phase + position.z * 0.9);
        vNormal = normalMatrix * normal;
        vec4 at = modelViewMatrix * vec4(alive(p), 1.0);
        vView = at.xyz;
        gl_Position = projectionMatrix * at;
      }`,
    fragmentShader: `
      uniform float time, phase, comb; uniform vec3 skin, acid, flash;
      // Distancia al borde de un hexágono, y su centro
      vec3 hive(vec2 p) {
        vec2 size = vec2(1.0, 1.7320508);
        vec2 a = mod(p, size) - size * 0.5, b = mod(p - size * 0.5, size) - size * 0.5;
        vec2 g = dot(a, a) < dot(b, b) ? a : b;
        vec2 q = abs(g);
        return vec3(0.5 - max(q.x, dot(q, size * 0.5)), g);
      }
      varying vec3 vNormal; varying vec3 vSpot; varying vec3 vView;
      void main() {
        vec3 normal = normalize(vNormal);
        float facing = abs(dot(normal, isOrthographic ? vec3(0.0, 0.0, 1.0) : normalize(-vView)));
        vec3 q = vSpot * 2.1;
        q += 0.6 * sin(q.yzx * 1.3 + vec3(time * 0.5, -time * 0.4, time * 0.3));
        float veins = pow(1.0 - abs(sin(q.x * 1.2 + q.y * 0.8 + q.z * 1.1)), 7.0);
        vec3 b = vSpot * 3.4 + vec3(0.0, -time * 0.5, 0.0);
        float bubbles = smoothstep(0.72, 0.93, sin(b.x * 1.7) * sin(b.y * 1.5 + b.x) * sin(b.z * 1.6 - b.x * 0.5));
        float beat = 0.82 + 0.18 * sin(time * 2.4 + phase + vSpot.z * 0.9);
        vec3 color = mix(skin * 0.55, acid * 0.95, pow(facing, 1.5) * beat);
        color = mix(color, skin * 0.5, veins * 0.6 * (1.0 - bubbles));
        if (comb > 0.0) {
          vec3 cell = hive(vec2(atan(vSpot.x, vSpot.y + 1.6) * 3.1, vSpot.z * 1.25));
          float wall = smoothstep(0.10, 0.02, cell.x);
          // La cría: un cuerpo enroscado que se mueve apenas
          vec2 at = cell.yz + 0.04 * sin(time * 1.3 + floor(vSpot.z * 1.25) * 2.0);
          float curl_ = smoothstep(0.10, 0.05, abs(length(at) - 0.17)) * smoothstep(-0.9, -0.2, at.x * 5.0 + at.y * 3.0);
          color = mix(color, mix(acid, vec3(1.0, 0.95, 0.5), 0.45) * (0.75 + 0.35 * beat) * pow(facing, 0.8), comb * smoothstep(0.05, 0.4, cell.x) * 0.55);
          color = mix(color, skin * 0.5 + acid * 0.10, comb * max(wall * 0.95, curl_ * 0.7));
        }
        color += mix(acid, vec3(1.0), 0.6) * bubbles * 0.5 * facing;
        color += vec3(1.0) * pow(max(0.0, dot(normal, normalize(vec3(-0.35, 0.6, 0.72)))), 30.0) * 0.65;
        gl_FragColor = vec4(color + flash, 1.0);
      }`
  });
  // Con los nombres de un material común: el destello, el desgaste y los hologramas los usan
  material.color = material.uniforms.skin.value;
  material.emissive = material.uniforms.flash.value;
  return material;
}
// Ala: transparente, con nervaduras, reflejo de aceite y el borde de adelante duro. torn: cuánto está rota
function wingMaterial({ trimColor, accentColor, primaryColor }, life, [rate, swing]) {
  return new THREE.ShaderMaterial({
    uniforms: {
      ...life,
      fade: { value: 1 },
      torn: { value: 0 },
      beat: { value: new THREE.Vector2(rate, swing) },
      vein: { value: color3(primaryColor).lerp(color3(0x000000), 0.45) },
      warm: { value: color3(trimColor) },
      cool: { value: color3(accentColor) }
    },
    vertexShader: `
      attribute vec3 hinge; attribute vec3 leaf;
      uniform float time, phase; uniform vec2 beat;
      varying vec3 vLeaf; varying vec3 vNormal; varying vec3 vSpot;
      void main() {
        vec3 p = position - hinge;
        float side = p.x < 0.0 ? -1.0 : 1.0;
        // La punta llega tarde: el ala se dobla en cada golpe
        float turn = (sin(time * beat.x + leaf.z + phase - leaf.x * 0.9) + 0.25) * beat.y;
        float far = abs(p.x);
        p.x = side * far * cos(turn);
        p.y += far * sin(turn) + (leaf.y - 0.4) * sin(time * beat.x + leaf.z + phase - 1.5) * beat.y * 0.5;
        vLeaf = leaf; vSpot = position;
        vNormal = normalMatrix * normalize(vec3(-side * sin(turn), cos(turn), 0.15));
        gl_Position = projectionMatrix * modelViewMatrix * vec4(p + hinge, 1.0);
      }`,
    fragmentShader: `
      uniform float fade, torn; uniform vec3 vein, warm, cool;
      varying vec3 vLeaf; varying vec3 vNormal; varying vec3 vSpot;
      vec2 spot(vec2 cell) { return fract(sin(vec2(dot(cell, vec2(127.1, 311.7)), dot(cell, vec2(269.5, 183.3)))) * 43758.5453); }
      void main() {
        float s = vLeaf.x, c = vLeaf.y;
        // Celdas entre las nervaduras, más chicas hacia la punta y el borde de atrás
        vec2 p = vec2(s * 8.5 + c * 1.2, c * 4.4);
        vec2 cell = floor(p), f = fract(p), own = cell;
        float first = 9.0, second = 9.0;
        for (int x = -1; x <= 1; x++) for (int y = -1; y <= 1; y++) {
          vec2 g = vec2(float(x), float(y));
          float d = length(g + 0.15 + 0.7 * spot(cell + g) - f);
          if (d < first) { second = first; first = d; own = cell + g; } else if (d < second) second = d;
        }
        float net = smoothstep(0.11, 0.02, second - first);
        // Nervaduras principales, en abanico desde la raíz
        float fan = c * 3.6 * (0.55 + 0.45 * s);
        float main_ = smoothstep(0.16 * (1.0 - s * 0.6), 0.02, abs(fract(fan + 0.12 * sin(s * 7.0)) - 0.5)) * step(c, 0.94);
        float edge = smoothstep(0.075, 0.03, c) + smoothstep(0.97, 0.995, c) * 0.6 + smoothstep(0.985, 1.0, s) * 0.6;
        float line = clamp(net * 0.75 + main_ + edge, 0.0, 1.0);
        float turn = vSpot.x * 0.25 + vSpot.z * 0.35 + normalize(vNormal).y * 1.4 + spot(own).x * 0.35;
        vec3 oil = mix(mix(cool, warm, 0.5 + 0.5 * sin(turn * 3.0)), vec3(0.55, 0.85, 1.0), 0.35 + 0.25 * sin(turn * 4.3 + 2.0));
        float shine = pow(abs(normalize(vNormal).z), 6.0) * 0.35;
        float alpha = mix(0.20 + 0.16 * (1.0 - s) + shine, 0.92, line);
        // Rota: se van cayendo celdas enteras, primero las de atrás y las de la punta
        float weak = spot(own + 7.0).y * 0.75 + (1.0 - c) * 0.35 + (1.0 - s) * 0.25;
        if (weak < torn) discard;
        vec3 color = mix(oil * (0.85 + shine * 2.0), mix(vein, warm, 0.18 + 0.3 * edge), line);
        gl_FragColor = vec4(color, alpha * fade);
      }`,
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide
  });
}

// ---------- Herramientas ----------
// Papeles: primary (caparazón), secondary (bandas), trim (cuernos, garras y filos), dark (articulaciones), eye, sac y glow
class Hatcher extends Sculptor {
  constructor(add) {
    // Lo que forma parte de una pata o una cola sabe de cuál es y en qué tramo va: si se rompe un tramo, se cae todo lo que sigue
    super((role, geometry, at = [0, 0, 0], turn) => {
      if (this.chain) {
        geometry.computeBoundingBox();
        const middle = at[0] + (geometry.boundingBox.min.x + geometry.boundingBox.max.x) / 2;
        geometry.userData.chain = [`${this.chain}${Math.abs(middle) < 0.05 ? '' : middle > 0 ? 'd' : 'i'}`, this.link];
      }
      add(role, geometry, at, turn);
    }, []);
    this.wings = [];
    this.chains = 0;
    this.chain = this.link = 0; // en qué pata y en qué tramo se está
  }
  limb(draw) {
    this.chain = ++this.chains;
    this.link = 0;
    draw();
    this.chain = 0;
  }
  // Un ala y su espejo. hinge: dónde nace. sweep: cuánto va hacia atrás, en grados. lift: cuánto sube la punta. phase: a qué destiempo bate
  wing([hx, hy, hz], long, wide, { sweep = 20, lift = 0.12, phase = 0 } = {}) {
    const [rows, lanes] = [16, 6];
    const back = (sweep * Math.PI) / 180;
    [1, -1].forEach((side) => {
      const point = (i, k) => {
        const [s, c] = [i / rows, k / lanes];
        const chord = wide * Math.sqrt(Math.max(0, Math.sin(Math.PI * (0.05 + 0.945 * s ** 0.8)))) * (0.55 + 0.45 * s);
        const x = s * long;
        const z = Math.sin(s * Math.PI * 0.85) * wide * 0.16 - c * chord;
        return {
          spot: [side * (hx + x * Math.cos(back) + z * Math.sin(back)), hy + s * long * lift + Math.sin(c * Math.PI) * chord * 0.06, hz - x * Math.sin(back) + z * Math.cos(back)],
          leaf: [s, c, phase]
        };
      };
      for (let i = 0; i < rows; i++) {
        for (let k = 0; k < lanes; k++) {
          const [a, b, c, d] = [point(i, k), point(i + 1, k), point(i + 1, k + 1), point(i, k + 1)];
          [a, b, c, a, c, d].forEach((corner) => this.wings.push({ ...corner, hinge: [side * hx, hy, hz] }));
        }
      }
    });
  }
  // Agranda lo que se agregue adentro, alrededor de un punto
  grow(size, pivot, draw) {
    const { add } = this;
    this.add = (role, geometry, at = [0, 0, 0], turn) =>
      add(role, geometry.scale(size, size, size), at.map((value, i) => pivot[i] + (value - pivot[i]) * size), turn);
    draw();
    this.add = add;
  }
  membrane(scale) {
    const geometry = new THREE.BufferGeometry();
    const fill = (name, pick) => geometry.setAttribute(name, new THREE.Float32BufferAttribute(this.wings.flatMap(pick), 3));
    fill('position', ({ spot }) => spot.map((value) => value * scale));
    fill('hinge', ({ hinge }) => hinge.map((value) => value * scale));
    fill('leaf', ({ leaf }) => leaf);
    geometry.userData.shared = true;
    return geometry;
  }
  // Vientre en anillos que se montan uno sobre otro. size(t): [ancho, alto] en cada punto de la línea. Entre anillo y anillo se ve luz
  rings(path, count, size, { roles = ['primary', 'secondary'], from = 0, to = 1, arc = null, seam = 'glow' } = {}) {
    const step = (to - from) / count;
    for (let i = 0; i < count; i++) {
      const at = (k, grow) => {
        const t = from + step * (i + k);
        const [w, h] = size(t);
        return [t, w * grow, h * grow];
      };
      this.add(roles[i % roles.length], sweep(path, [at(-0.1, 0.8), at(0.06, 0.98), at(0.35, 1.05), at(0.72, 1.06), at(0.9, 1.02), at(0.96, 0.9)], { arc }));
    }
    if (!seam) return;
    const cuts = Array.from({ length: count * 2 + 1 }, (_, i) => {
      const t = from + ((to - from) * i) / (count * 2);
      const [w, h] = size(t);
      return [t, w * 0.93, h * 0.93];
    });
    this.add(seam, sweep(path, cuts));
  }
  // Pata: cadera, rodilla, tobillo y garra
  leg(points, thick, tone = 'primary') {
    if (!this.chain) return this.limb(() => this.leg(points, thick, tone));
    for (let i = 1; i < points.length; i++) {
      this.link++;
      const r = thick * (1 - (i - 1) * 0.24);
      const last = i === points.length - 1;
      this.pair(last ? 'trim' : tone, taper([points[i - 1], points[i]], r, last ? 0.015 : r * 0.62, { sides: 7, swell: last ? 0 : 0.35 }));
      this.pair('dark', new THREE.SphereGeometry(r * 1.02, 8, 6), points[i - 1]);
    }
  }
  horn(points, from, options, role = 'trim') {
    this.add(role, taper(points, from, 0.012, options));
  }
  horns(points, from, options, role = 'trim') {
    this.pair(role, taper(points, from, 0.012, options));
  }
  // Ojos compuestos, con su borde
  eyes([x, y, z], [w, h, l], turn = 0.3) {
    this.pair('dark', egg(w * 1.06, h * 1.04, l * 1.04), [x * 0.88, y - h * 0.03, z - l * 0.1], [0, turn, 0]);
    this.pair('eye', egg(w, h, l, 18), [x, y, z], [0, turn, 0]);
  }
}
const bell = (t, peak, sharp = 1) => Math.max(0.02, Math.sin(Math.PI * Math.min(1, Math.max(0, t) ** peak)) ** sharp);

// ---------- Los Sarn ----------
// life: cintura, cuánto se curva la cola, desde dónde se mueven las patas y cuánto. beat: velocidad y amplitud del aleteo
Object.assign(FLEET, {
  // Avispa: la ligera. Fina, de cintura angosta, con el vientre curvado y el aguijón listo
  sarnWasp: {
    swarm: { life: [-0.6, 0.016, 0.9, 0.1], beat: [34, 0.42] },
    build(s) {
      s.add('primary', sweep([[0.1, -0.6], [0.26, 0.5], [0.06, 1.9]], [[0, 0.4, 0.4], [0.12, 0.95, 0.9], [0.4, 1.35, 1.25], [0.7, 1.15, 1.05], [1, 0.45, 0.45]]));
      s.add('secondary', sweep([[0.3, -0.35], [0.5, 0.5], [0.3, 1.5]], [[0, 0.3, 0.2], [0.2, 0.75, 0.86], [0.6, 0.8, 0.9], [1, 0.3, 0.3]], { arc: [35, 145] }));
      s.pair('trim', plate([[0.35, 1.35], [0.95, 0.85], [1.05, 0.1], [0.5, 0.35]], 0.12, { bevel: 0.05, y: 0.42, lift: -0.25 }));
      s.add('dark', taper([[0, 0.1, -0.5], [0, 0.14, -0.85], [0, 0.12, -1.25]], 0.17, 0.2));
      const tail = [[0.12, -1.05], [0.34, -2], [0.1, -3.2], [-0.62, -4.2]];
      s.rings(tail, 6, (t) => [1.42 * bell(t * 0.94 + 0.03, 0.62), 1.3 * bell(t * 0.94 + 0.03, 0.62)]);
      s.horn([[0, -0.55, -4.1], [0, -1, -4.6], [0, -1.75, -4.85]], 0.15);
      s.add('glow', new THREE.SphereGeometry(0.1, 8, 6), [0, -1.72, -4.85]);
      // Cabeza
      s.add('primary', egg(1.12, 0.86, 0.95), [0, 0, 2.3]);
      s.add('secondary', egg(0.42, 0.3, 0.6), [0, 0.28, 2.5]);
      s.eyes([0.44, 0.12, 2.42], [0.42, 0.62, 0.74], 0.35);
      s.horns([[0.16, -0.24, 2.66], [0.4, -0.34, 3.1], [0.1, -0.38, 3.46]], 0.12, { flat: 0.7 });
      s.horns([[0.16, 0.34, 2.6], [0.42, 0.72, 3.15], [0.8, 0.74, 3.9], [1, 0.5, 4.4]], 0.05, {}, 'dark');
      // Patas recogidas para volar
      s.leg([[0.42, -0.35, 1.2], [1.25, -0.25, 1.5], [1.75, -0.95, 0.9], [1.95, -1.45, 0.3]], 0.12);
      s.leg([[0.46, -0.42, 0.6], [1.4, -0.3, 0.4], [1.9, -1.1, -0.5], [2.02, -1.6, -1.2]], 0.12);
      s.leg([[0.4, -0.4, 0], [1.15, -0.2, -0.7], [1.5, -1, -1.9], [1.5, -1.5, -2.8]], 0.13);
      s.wing([0.4, 0.68, 0.85], 4.3, 1.5, { sweep: 22, lift: 0.14 });
      s.wing([0.38, 0.62, 0.3], 3.1, 1.25, { sweep: 46, lift: 0.1, phase: 0.9 });
    }
  },
  // Zángano: la escudada. Gordo, peludo, con una bolsa de ácido enorme
  sarnDrone: {
    swarm: { life: [-0.5, 0.014, 1.2, 0.08], beat: [44, 0.36] },
    build(s) {
      s.add('primary', sweep([[0.1, -0.9], [0.3, 0.4], [0.1, 1.6]], [[0, 1, 1], [0.25, 1.9, 1.75], [0.6, 1.95, 1.8], [0.9, 1.25, 1.15], [1, 0.7, 0.7]]));
      // Cuello de pelos duros
      for (let i = 0; i < 22; i++) {
        const angle = (i / 22) * Math.PI * 2;
        const [c, n] = [Math.cos(angle), Math.sin(angle)];
        s.add(i % 2 ? 'trim' : 'secondary', taper([[c * 0.72, 0.2 + n * 0.66, 1.25], [c * 1.12, 0.22 + n * 1.02, 1], [c * 1.3, 0.24 + n * 1.18, 0.5]], 0.13, 0.01, { sides: 5 }));
      }
      // La bolsa, sujeta por costillas
      const belly = [[0.15, -0.7], [0.3, -2.1], [0.05, -3.9]];
      const size = (t) => [2.85 * bell(t * 0.95 + 0.03, 0.72), 2.6 * bell(t * 0.95 + 0.03, 0.72)];
      s.add('sac', sweep(belly, Array.from({ length: 14 }, (_, i) => [i / 13, ...size(i / 13)]), { sides: 26 }));
      s.rings(belly, 5, size, { roles: ['primary', 'secondary'], from: 0.04, to: 0.97, arc: [52, 128], seam: null });
      [0.2, 0.4, 0.6, 0.8].forEach((t) => s.add('dark', sweep(belly, [[t - 0.016, ...size(t).map((value) => value * 1.03)], [t, ...size(t).map((value) => value * 1.07)], [t + 0.016, ...size(t).map((value) => value * 1.03)]], { arc: [-50, 230] })));
      s.horn([[0, -0.1, -3.7], [0, -0.4, -4.2], [0, -0.9, -4.5]], 0.16);
      s.add('primary', egg(1.3, 1.05, 0.95), [0, -0.02, 2.05]);
      s.eyes([0.5, 0.16, 2.12], [0.6, 0.86, 0.86], 0.3);
      s.horns([[0.18, -0.3, 2.42], [0.36, -0.44, 2.8], [0.1, -0.5, 3.05]], 0.12, { flat: 0.7 });
      s.horns([[0.2, 0.42, 2.3], [0.5, 0.82, 2.7], [0.9, 0.8, 3.2]], 0.06, {}, 'dark');
      s.leg([[0.7, -0.5, 1], [1.5, -0.55, 1.3], [1.75, -1.25, 0.8]], 0.17);
      s.leg([[0.75, -0.6, 0.3], [1.7, -0.6, 0.1], [1.95, -1.4, -0.5]], 0.17);
      s.leg([[0.65, -0.55, -0.4], [1.6, -0.5, -0.9], [1.8, -1.3, -1.7]], 0.18);
      s.wing([0.62, 1, 0.75], 3.3, 1.4, { sweep: 24, lift: 0.2 });
      s.wing([0.6, 0.95, 0.15], 2.3, 1.1, { sweep: 50, lift: 0.16, phase: 0.9 });
    }
  },
  // Coraza: la blindada. Un cascarudo con cuerno, élitros entreabiertos y luz por la ranura
  sarnBeetle: {
    swarm: { life: [-2.5, 0.01, 1.7, 0.07], beat: [30, 0.3] },
    build(s) {
      s.add('dark', egg(3, 1.7, 4.9, 20), [0, -0.12, -0.9]);
      s.add('glow', egg(0.5, 1.3, 4.3), [0, 0.32, -1]);
      // Élitros: dos medias cúpulas con canaletas
      const half = new THREE.SphereGeometry(1, 16, 18, Math.PI / 2, Math.PI).scale(1.78, 1.32, 2.75);
      s.pair('primary', half, [0.1, 0.02, -1.05], [0.05, -0.07, -0.05]);
      [0.3, 0.62, 0.92].forEach((angle) => {
        const line = Array.from({ length: 7 }, (_, i) => {
          const k = -0.86 + (i / 6) * 1.62;
          const round = Math.sqrt(1 - k * k) * 1.015;
          return [0.1 + Math.sin(angle) * 1.78 * round, 0.02 + Math.cos(angle) * 1.32 * round, -1.05 + k * 2.75];
        });
        s.pair('secondary', taper(line, 0.1, 0.05, { sides: 6, flat: 0.6 }));
      });
      [[1.5, 0.45, -0.2], [1.62, 0.3, -1.2], [1.42, 0.3, -2.2]].forEach((at) => s.pair('glow', egg(0.2, 0.3, 0.5, 10), at));
      // Escudo del cuello, con púas
      s.add('primary', sweep([[0.05, 0.9], [0.2, 1.6], [-0.05, 2.35]], [[0, 2.5, 1.4], [0.2, 3.15, 1.9], [0.6, 2.7, 1.66], [1, 1.1, 0.8]]));
      s.add('secondary', sweep([[0.05, 0.86], [0.1, 1.15]], [[0, 2.7, 1.5], [0.5, 3.3, 2], [1, 3.1, 1.86]]));
      s.horns([[1.35, 0.3, 1.5], [1.95, 0.45, 1.75], [2.35, 0.35, 2.4]], 0.26);
      s.horn([[0, 0.95, 1.5], [0, 1.6, 2], [0, 1.85, 3]], 0.3);
      // Cabeza con el cuerno grande partido en la punta
      s.add('primary', egg(1.25, 0.95, 1.15), [0, -0.1, 2.75]);
      s.horn([[0, 0.05, 3], [0, 0.35, 3.9], [0, 1.25, 4.7], [0, 1.9, 4.75]], 0.34, { swell: 0.1 });
      s.horns([[0.02, 1, 4.5], [0.3, 1.4, 4.85], [0.42, 1.95, 4.95]], 0.13);
      s.eyes([0.55, 0.06, 2.9], [0.3, 0.36, 0.42], 0.5);
      s.horns([[0.3, -0.35, 3.1], [0.78, -0.42, 3.55], [0.3, -0.45, 4]], 0.17, { flat: 0.7 });
      s.leg([[1, -0.55, 1.4], [2.2, -0.2, 2], [2.75, -1.1, 2.5], [3, -1.5, 2.9]], 0.27);
      s.leg([[1.2, -0.6, -0.3], [2.6, -0.2, -0.3], [3.15, -1.2, -0.7], [3.35, -1.65, -1]], 0.27);
      s.leg([[1, -0.6, -1.8], [2.3, -0.2, -2.5], [2.7, -1.2, -3.4], [2.75, -1.65, -4]], 0.28);
      s.wing([0.9, 0.75, 0.4], 3.5, 1.3, { sweep: 38, lift: 0.14 });
    }
  },
  // Rastrero: cuerpo chato de muchas patas, pinzas adelante y la cola de escorpión por encima
  sarnCrawler: {
    swarm: { life: [-3, 0.004, 1.2, 0.13], beat: [20, 0.2] },
    build(s) {
      const spine = [[0, 2.7], [0.16, 0.9], [0.16, -1.2], [0, -3.3]];
      const size = (t) => [2.9 * (0.62 + 0.38 * Math.sin(Math.PI * t ** 0.8)), 1.3 * (0.7 + 0.3 * Math.sin(Math.PI * t))];
      s.rings(spine, 7, size, { from: 0.02, to: 0.98 });
      for (let i = 0; i < 7; i++) {
        const t = (i + 0.5) / 7;
        const z = 2.7 - t * 6;
        const w = size(t)[0] / 2;
        s.horns([[w * 0.8, 0.25, z], [w * 1.22, 0.32, z - 0.25], [w * 1.42, 0.12, z - 0.85]], 0.2, { flat: 0.6 });
        if (i % 2) s.pair('glow', egg(0.24, 0.16, 0.4, 10), [w * 0.5, size(t)[1] * 0.49, z]);
        if (i === 6) continue;
        const lean = (i - 2.5) * 0.42;
        s.leg([[w * 0.75, -0.25, z], [w + 1.15, 0.5, z - lean * 0.5], [w + 1.95, -0.55, z - lean * 1.15], [w + 2.2, -1.35, z - lean * 1.5]], 0.19);
      }
      // Cola
      const tail = [[0, 0.1, -3.1], [0, 1.1, -4.3], [0, 2.5, -4.6], [0, 3.6, -3.8], [0, 4, -2.7]];
      const arch = new THREE.CatmullRomCurve3(tail.map((point) => v3(...point)));
      s.limb(() => {
      for (let i = 0; i < 8; i++) {
        s.link = i;
        const at = arch.getPointAt(i / 7.4);
        const way = arch.getTangentAt(i / 7.4);
        s.add(i % 2 ? 'secondary' : 'primary', egg(0.98 - i * 0.055, 0.9 - i * 0.05, 1), at.toArray(), [-Math.atan2(way.y, way.z), 0, 0]);
      }
      s.add('sac', egg(1.15, 1.15, 1.4, 18), [0, 3.95, -2.35], [0.3, 0, 0]);
      s.horn([[0, 3.8, -1.8], [0, 3.7, -1.1], [0, 2.95, -0.55]], 0.26);
      s.add('glow', new THREE.SphereGeometry(0.15, 8, 6), [0, 2.98, -0.56]);
      });
      // Cabeza y pinzas
      s.add('primary', egg(1.9, 1.05, 1.5), [0, 0, 3]);
      s.eyes([0.6, 0.3, 3.3], [0.34, 0.34, 0.46], 0.5);
      s.pair('eye', egg(0.18, 0.18, 0.22, 10), [0.3, 0.45, 3.5]);
      s.horns([[0.25, -0.25, 3.5], [0.6, -0.35, 4], [0.14, -0.4, 4.35]], 0.18, { flat: 0.7 });
      s.limb(() => {
      s.leg([[0.9, -0.1, 2.9], [2.3, 0.2, 3.3], [2.7, 0.05, 4.5]], 0.34);
      s.pair('primary', egg(1, 0.75, 1.7), [2.66, 0.05, 4.9], [0, -0.12, 0]);
      s.horns([[2.95, 0.05, 5.4], [3.35, 0.08, 6.3], [2.7, 0.05, 7.15]], 0.34, { flat: 0.6 });
      s.horns([[2.35, 0.05, 5.5], [2.1, 0.06, 6.2], [2.5, 0.05, 6.85]], 0.24, { flat: 0.6 });
      });
    }
  },
  // Nodriza: lleva los huevos en el lomo y uno entre los brazos
  sarnNurse: {
    swarm: { life: [-0.9, 0.007, 1.5, 0.08], beat: [17, 0.34] },
    build(s) {
      s.add('primary', sweep([[0.1, -0.9], [0.35, 0.6], [0.2, 2.1]], [[0, 0.7, 0.7], [0.25, 1.6, 1.55], [0.6, 1.7, 1.6], [1, 0.6, 0.6]]));
      s.pair('trim', plate([[0.4, 1.7], [1.25, 1.1], [1.35, 0.1], [0.6, 0.4]], 0.16, { bevel: 0.06, y: 0.66, lift: -0.25 }));
      const belly = [[0.1, -0.8], [0.2, -2.4], [-0.1, -4.6], [-0.7, -6]];
      const size = (t) => [3.1 * bell(t * 0.95 + 0.03, 0.66), 2.3 * bell(t * 0.95 + 0.03, 0.66)];
      s.rings(belly, 7, size);
      // Huevos: cada uno en su cuna
      const curve = new THREE.CatmullRomCurve3(belly.map(([y, z]) => v3(0, y, z)));
      [[0.2, [0]], [0.34, [-0.62, 0.62]], [0.48, [0, -1.15, 1.15]], [0.62, [-0.6, 0.6]], [0.75, [0, -1.05, 1.05]], [0.86, [-0.45, 0.45]]].forEach(([t, spots], row) => {
        const at = curve.getPointAt(t);
        const [w, h] = size(t);
        spots.forEach((angle) => {
          const big = (row === 5 ? 0.62 : 0.95) * (angle ? 0.92 : 1.08);
          const [x, y] = [Math.sin(angle) * w * 0.52, at.y + Math.cos(angle) * h * 0.54];
          s.add('dark', new THREE.TorusGeometry(big * 0.44, 0.09, 6, 16).rotateX(Math.PI / 2), [x, y, at.z], [0, 0, -angle]);
          s.add('sac', egg(big * 0.9, big * 1.15, big * 1, 14), [x + Math.sin(angle) * big * 0.3, y + Math.cos(angle) * big * 0.3, at.z], [0, 0, -angle]);
        });
      });
      s.horn([[0, -0.66, -5.8], [0, -1.2, -6.4], [0, -2, -6.6]], 0.17);
      // Cabeza fina, con antenas largas
      s.add('primary', egg(1.15, 0.95, 1.15), [0, 0.25, 2.6]);
      s.add('trim', egg(0.5, 0.3, 0.9), [0, 0.62, 2.55]);
      s.eyes([0.46, 0.34, 2.8], [0.46, 0.6, 0.74], 0.35);
      s.horns([[0.14, 0, 3], [0.3, -0.12, 3.4], [0.08, -0.16, 3.7]], 0.1, { flat: 0.7 });
      s.horns([[0.18, 0.62, 2.9], [0.7, 1.3, 3.5], [1.5, 1.4, 4.3], [2.1, 1, 5]], 0.07, {}, 'dark');
      // Brazos que abrazan un huevo
      s.leg([[0.6, -0.1, 1.9], [1.6, 0.2, 2.7], [1.35, -0.35, 4], [0.45, -0.55, 4.6]], 0.2);
      s.add('sac', egg(1.25, 1.2, 1.5, 18), [0, -0.5, 4]);
      s.leg([[0.7, -0.4, 1], [1.9, -0.1, 1.2], [2.6, -1.1, 0.5], [2.8, -1.7, -0.2]], 0.17);
      s.leg([[0.7, -0.45, 0.2], [2, -0.15, -0.3], [2.7, -1.2, -1.4], [2.85, -1.8, -2.3]], 0.17);
      s.wing([0.6, 1, 1.2], 5.6, 1.9, { sweep: 20, lift: 0.16 });
      s.wing([0.58, 0.95, 0.5], 4.2, 1.6, { sweep: 42, lift: 0.12, phase: 0.9 });
    }
  },
  // Reina: corona, collar de placas, seis alas, brazos en guadaña y un vientre larguísimo, encendido, con huevos adentro
  sarnQueen: {
    swarm: { life: [-1.2, 0.0045, 2, 0.06], beat: [11, 0.3], comb: 1 },
    build(s) {
      // Tórax
      s.add('primary', sweep([[0.1, -1.2], [0.5, 0.6], [0.45, 2.6]], [[0, 0.8, 0.8], [0.2, 2, 1.9], [0.55, 2.4, 2.2], [0.85, 1.6, 1.5], [1, 0.8, 0.8]]));
      s.add('secondary', sweep([[0.3, -0.9], [0.75, 0.6], [0.6, 2.2]], [[0, 0.5, 0.4], [0.25, 1.5, 1.66], [0.65, 1.5, 1.72], [1, 0.4, 0.5]], { arc: [40, 140] }));
      [[0.1, 1.75, -0.45], [0.95, 1.9, 0.4], [1.7, 1.6, 1.3]].forEach(([z, y, tip]) => s.horn([[0, y * 0.72, z], [0, y * 1.12, z - 0.35], [0, y * 1.3, z - 1.1]], 0.2, { flat: 1.3 }));
      s.pair('trim', plate([[0.6, 2.15], [1.75, 1.5], [2.25, 0.4], [1.9, -0.3], [0.9, 0.5]], 0.2, { bevel: 0.08, y: 1.05, lift: -0.3 }));
      s.pair('glow', egg(0.24, 0.3, 0.7, 10), [1.13, 0.75, 1.2]);
      // Vientre: una bolsa encendida bajo tejas de caparazón
      s.add('dark', taper([[0, 0.1, -0.9], [0, 0.2, -1.5], [0, 0.15, -2]], 0.42, 0.5));
      const belly = [[0.15, -1.6], [0.75, -3.6], [0.6, -6.4], [-0.3, -9], [-1.7, -10.6]];
      const size = (t) => [3.7 * bell(t * 0.95 + 0.025, 0.66), 3.3 * bell(t * 0.95 + 0.025, 0.66)];
      s.add('sac', sweep(belly, Array.from({ length: 26 }, (_, i) => [i / 25, ...size(i / 25).map((value) => value * 0.93)]), { sides: 30 }));
      s.rings(belly, 9, size, { from: 0.01, to: 0.99, arc: [41, 139], seam: null });
      s.rings(belly, 9, (t) => size(t).map((value) => value * 1.02), { roles: ['dark'], from: 0.01, to: 0.99, arc: [222, 318], seam: null });
      const curve = new THREE.CatmullRomCurve3(belly.map(([y, z]) => v3(0, y, z)));
      for (let i = 0; i < 8; i++) {
        const t = 0.1 + i * 0.1;
        const at = curve.getPointAt(t);
        const [w, h] = size(t);
        // Cresta de espinas y costillas que sujetan la bolsa
        s.horn([[0, at.y + h * 0.5, at.z], [0, at.y + h * 0.5 + 0.55, at.z - 0.3], [0, at.y + h * 0.5 + 0.75, at.z - 0.95]], 0.2 - i * 0.008, { flat: 1.4 });
        s.add('trim', sweep(belly, [[t - 0.009, w * 1.05, h * 1.05], [t, w * 1.1, h * 1.1], [t + 0.009, w * 1.05, h * 1.05]], { arc: [-34, 34] }));
        s.add('trim', sweep(belly, [[t - 0.009, w * 1.05, h * 1.05], [t, w * 1.1, h * 1.1], [t + 0.009, w * 1.05, h * 1.05]], { arc: [146, 214] }));
      }
      s.horn([[0, -1.5, -10.3], [0, -2.5, -11.2], [0, -4, -11.4]], 0.3);
      s.add('glow', new THREE.SphereGeometry(0.17, 10, 8), [0, -3.96, -11.4]);
      s.horns([[0.3, -1.3, -10.1], [0.95, -1.7, -11], [1.15, -2.4, -11.9]], 0.15);
      s.grow(1.34, [0, 0.45, 2.1], () => {
        // Collar: un abanico de placas detrás de la cabeza
        for (let i = 0; i < 9; i++) {
          const angle = ((i - 4) / 4) * 1.85;
          const long = 2.1 + 0.75 * Math.cos(angle * 0.9);
          const [c, n] = [Math.cos(angle), Math.sin(angle)];
          const at = (k, back) => [n * k, 0.5 + c * k * 0.92, 2.45 - back];
          s.add(i % 2 ? 'secondary' : 'trim', taper([at(0.5, 0), at(long * 0.55, 0.15), at(long * 0.85, 0.6), at(long, 1.25)], 0.34, 0.02, { flat: 0.3, swell: 0.5 }));
          s.add('glow', new THREE.SphereGeometry(0.09, 8, 6), at(long, 1.25));
        }
        // Cabeza y corona
        s.add('primary', sweep([[0.45, 2.3], [0.55, 3.2], [0.15, 4.4]], [[0, 0.7, 0.7], [0.3, 1.55, 1.2], [0.6, 1.3, 1], [1, 0.4, 0.34]]));
        s.add('trim', sweep([[0.75, 2.6], [0.85, 3.3], [0.4, 4.3]], [[0, 0.3, 0.2], [0.4, 0.6, 0.8], [1, 0.16, 0.2]], { arc: [30, 150] }));
        s.horn([[0, 1.05, 3.2], [0, 1.9, 3.1], [0, 2.9, 2.3], [0, 3.3, 1.2]], 0.22);
        s.horns([[0.3, 1, 3.15], [0.62, 1.75, 3], [1.05, 2.55, 2.2], [1.25, 2.8, 1.3]], 0.19);
        s.horns([[0.5, 0.85, 3], [1.05, 1.3, 2.9], [1.75, 1.75, 2.2], [2, 1.85, 1.5]], 0.16);
        s.eyes([0.58, 0.68, 3.35], [0.46, 0.6, 1], 0.28);
        s.pair('eye', egg(0.2, 0.22, 0.34, 10), [0.36, 0.82, 3.95]);
        s.horns([[0.22, 0.05, 4.1], [0.75, -0.1, 4.8], [0.18, -0.2, 5.5]], 0.2, { flat: 0.7 });
        s.horns([[0.14, -0.1, 4], [0.38, -0.3, 4.5], [0.1, -0.38, 4.9]], 0.13, { flat: 0.7 }, 'dark');
        s.horns([[0.24, 0.95, 3.8], [1, 1.6, 4.9], [2.2, 1.6, 5.9], [3.1, 1, 6.5]], 0.075, {}, 'dark');
      });
      // Brazos en guadaña
      s.limb(() => {
      s.leg([[1, 0.1, 2], [2.6, 0.9, 2.9], [3, 0.2, 4.6]], 0.36);
      s.horns([[3, 0.25, 4.5], [3.25, 0.3, 5.9], [2.5, 0.05, 7.2], [1.3, -0.25, 7.9]], 0.34, { flat: 0.32, swell: 0.3 });
      [0.3, 0.5, 0.7].forEach((k) => s.horns([[3.08 - k * 0.5, 0.25, 4.9 + k * 2.6], [2.8 - k * 0.7, 0.2, 5 + k * 2.6], [2.5 - k * 0.8, 0.15, 5.3 + k * 2.5]], 0.11));
      });
      // Patas largas hacia atrás
      s.leg([[1.1, -0.2, 0.9], [3, 0.4, 1], [4.2, -0.9, 0], [4.7, -2, -1.2]], 0.27);
      s.leg([[1, -0.25, 0], [2.9, 0.3, -0.9], [3.9, -1, -2.7], [4.2, -2.1, -4.2]], 0.27);
      // Seis alas
      s.wing([0.85, 1.45, 1.6], 8.2, 2.7, { sweep: 14, lift: 0.17 });
      s.wing([0.9, 1.4, 0.8], 7.2, 2.5, { sweep: 34, lift: 0.13, phase: 0.7 });
      s.wing([0.8, 1.3, 0], 5.2, 2.1, { sweep: 55, lift: 0.1, phase: 1.4 });
    }
  }
});
// Los nombres, para el editor de naves
const SARN_NAMES = { sarnWasp: 'Avispa Sarn', sarnDrone: 'Zángano Sarn', sarnBeetle: 'Coraza Sarn', sarnCrawler: 'Rastrero Sarn', sarnNurse: 'Nodriza Bilis', sarnQueen: 'Reina Sarn' };

// Los materiales de un Sarn. Cada uno late a su propio tiempo
function sarnSkin(cfg) {
  const { life: body } = FLEET[cfg.model].swarm;
  const life = lifeOf(cfg, body);
  const shell = (color, roughness, sheen) =>
    enliven(new THREE.MeshStandardMaterial({ color, metalness: 0.22, roughness, map: chitinTexture(), envMapIntensity: 0.85 }), life, sheen);
  const rim = color3(cfg.accentColor).lerp(color3(cfg.trimColor), 0.35).multiplyScalar(0.62).getHex();
  return {
    life,
    primary: () => shell(cfg.primaryColor, 0.34, rim),
    secondary: () => shell(cfg.secondaryColor, 0.38, rim),
    trim: () => shell(cfg.trimColor, 0.28, color3(cfg.trimColor).multiplyScalar(0.4).getHex()),
    dark: () => shell(0x17150f, 0.4, color3(rim).multiplyScalar(0.5).getHex()),
    sac: () => sacMaterial(cfg, life, FLEET[cfg.model].swarm.comb),
    eye: () => enliven(new THREE.MeshBasicMaterial({ color: cfg.cockpitColor, map: facetTexture() }), life),
    glow: () => enliven(new THREE.MeshBasicMaterial({ color: color3(cfg.accentColor).lerp(color3(0xffffff), 0.3) }), life)
  };
}
function wingMesh(geometry, cfg, life) {
  const mesh = new THREE.Mesh(geometry, wingMaterial(cfg, life, FLEET[cfg.model].swarm.beat));
  mesh.renderOrder = 3;
  mesh.userData.role = 'membrane';
  mesh.onBeforeRender = () => {
    SWARM_CLOCK.value = (performance.now() / 1000) % 3600;
    mesh.material.uniforms.fade.value = mesh.material.opacity;
    mesh.material.uniformsNeedUpdate = true;
  };
  return mesh;
}
