/*
 * Quantum Frontier: lo que se ve de la nave propia desde adentro
 * Aquí solo se arman las piezas. Cómo se vuela y qué se marca está en cockpit.js, que se carga después.
 * La cabina casi no tiene tablero: los datos son luces que flotan. El blindaje se cierra en tramos alrededor del piloto,
 * y los mandos van justo debajo de los pulgares, con los guantes puestos.
 * Índice: chapa y tela (texturas) · formas · HOODS (el frente de cada nave) · guante y mando · Cabin (todo junto)
 * El frente no es la nave del juego vista de cerca, que tiene pocas piezas: es un modelo aparte, con sus mismos colores.
 */

// ---------- Texturas ----------
// Chapa fina: paneles chicos, remaches, tapas y marcas. La de las naves (platingTexture) de tan cerca parecía una pared de ladrillos
const skinTexture = () =>
  cached('skin', () => {
    const texture = paint(1024, 1024, (ctx, size) => {
      const random = seeded(311);
      ctx.fillStyle = '#d4d6d8';
      ctx.fillRect(0, 0, size, size);
      const split = (x, y, w, h, depth) => {
        if (depth > 0 && (w > 260 || h > 260 || (random() < 0.62 && Math.min(w, h) > 70))) {
          const at = [0.35, 0.5, 0.62][Math.floor(random() * 3)];
          if (w > h) {
            split(x, y, w * at, h, depth - 1);
            split(x + w * at, y, w * (1 - at), h, depth - 1);
          } else {
            split(x, y, w, h * at, depth - 1);
            split(x, y + h * at, w, h * (1 - at), depth - 1);
          }
          return;
        }
        const tone = Math.round(204 + random() * 24);
        ctx.fillStyle = `rgb(${tone},${tone + 1},${tone + 2})`;
        ctx.fillRect(x, y, w, h);
        ctx.strokeStyle = 'rgba(12,14,18,0.8)';
        ctx.lineWidth = 2.5;
        ctx.strokeRect(x, y, w, h);
        ctx.strokeStyle = 'rgba(255,255,255,0.55)';
        ctx.lineWidth = 1.5;
        ctx.strokeRect(x + 3, y + 3, w - 6, h - 6);
        if (w > 60 && h > 60) {
          ctx.fillStyle = 'rgba(20,22,26,0.5)';
          for (let i = 12; i < w - 8; i += 26) [9, h - 11].forEach((row) => ctx.fillRect(x + i, y + row, 3, 3));
          const kind = random();
          if (kind < 0.22) {
            // Rejilla
            ctx.fillStyle = 'rgba(10,12,16,0.75)';
            for (let i = 0; i < 6; i++) ctx.fillRect(x + w * 0.25, y + h * 0.3 + i * 8, w * 0.5, 4);
          } else if (kind < 0.42) {
            // Tapa de servicio
            ctx.strokeStyle = 'rgba(12,14,18,0.6)';
            ctx.lineWidth = 2;
            ctx.strokeRect(x + w * 0.28, y + h * 0.3, w * 0.44, h * 0.4);
            ctx.beginPath();
            ctx.arc(x + w * 0.64, y + h * 0.5, 4, 0, 6.3);
            ctx.stroke();
          } else if (kind < 0.5) {
            ctx.fillStyle = 'rgba(20,22,26,0.55)';
            ctx.font = '700 17px Oxanium, sans-serif';
            ctx.fillText(['QF-07', 'NO PISAR', 'A-12', '|||||'][Math.floor(random() * 4)], x + 16, y + h * 0.6);
          }
        }
      };
      split(0, 0, size, size, 9);
      // Roces, sobre todo a lo largo
      for (let i = 0; i < 420; i++) {
        ctx.fillStyle = random() < 0.6 ? 'rgba(0,0,0,0.07)' : 'rgba(255,255,255,0.13)';
        ctx.fillRect(random() * size, random() * size, 1 + random() * 3, 4 + random() * 40);
      }
    });
    texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
    texture.anisotropy = 8;
    return texture;
  });
// Tela del guante: trama apretada
const weaveTexture = () =>
  cached('weave', () => {
    const texture = paint(64, 64, (ctx, size) => {
      ctx.fillStyle = '#9a9a9a';
      ctx.fillRect(0, 0, size, size);
      for (let y = 0; y < 8; y++) {
        for (let x = 0; x < 8; x++) {
          const isUp = (x + y) % 2;
          ctx.fillStyle = isUp ? '#e2e2e2' : '#5c5c5c';
          ctx.fillRect(x * 8 + 1, y * 8 + 1, 6, 6);
        }
      }
    });
    texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
    return texture;
  });

// ---------- Formas ----------
const v3 = (x, y, z) => new THREE.Vector3(x, y, z);
const turnTo = (from, to) => new THREE.Matrix4().makeRotationFromQuaternion(new THREE.Quaternion().setFromUnitVectors(from, to.clone().normalize()));
// Junta piezas en una malla. grain: cuántas veces se repite la chapa por unidad
function weld(parts, material, grain = 4.5) {
  const geometry = mergeParts(parts);
  geometry.userData = {};
  const { array } = geometry.attributes.uv;
  for (let i = 0; i < array.length; i++) array[i] *= grain;
  return new THREE.Mesh(geometry, material);
}
// Cuerpo liso a partir de cortes de atrás hacia adelante. Cada corte: [z, ancho, alto, altura del centro].
// soft: 2 es un óvalo, 5 casi una caja, 1 un rombo. isSharp: con aristas, para los cristales
function shell(cuts, { soft = 3, points = 28, isSharp = false } = {}) {
  if (cuts[0][0] < cuts[cuts.length - 1][0]) cuts = [...cuts].reverse(); // siempre de atrás hacia adelante: si no, quedaría del revés
  const rings = cuts.map(([z, w, h, y = 0]) =>
    Array.from({ length: points }, (_, i) => {
      const angle = (i / points) * Math.PI * 2;
      const [c, s] = [Math.cos(angle), Math.sin(angle)];
      const bend = (value) => Math.sign(value) * Math.abs(value) ** (2 / soft);
      return [(bend(c) * w) / 2, y + (bend(s) * h) / 2, z];
    })
  );
  if (isSharp) return loft(rings);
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
  const turn = turnTo(UP, line);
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
// Blindaje en tramos a lo largo de una curva, siempre de canto hacia los ojos, con una luz entre tramo y tramo
function armorAlong(points, wide, deep, count, gap = 0.12) {
  const curve = new THREE.CatmullRomCurve3(points);
  const plates = [];
  for (let i = 0; i < count; i++) {
    const [from, to] = [(i + gap / 2) / count, (i + 1 - gap / 2) / count];
    const rings = [[0, 0.74], [0.1, 1], [0.5, 1.06], [0.9, 1], [1, 0.74]].map(([k, grow]) => {
      const t = from + (to - from) * k;
      const at = curve.getPointAt(t);
      const along = curve.getTangentAt(t);
      const side = new THREE.Vector3().crossVectors(along, at.clone().normalize()).normalize();
      const depth = new THREE.Vector3().crossVectors(side, along).normalize();
      const [w, d] = [(wide / 2) * grow, (deep / 2) * grow];
      return [[-w, d * 0.3], [-w * 0.72, -d * 0.7], [-w * 0.2, -d], [w * 0.2, -d], [w * 0.72, -d * 0.7], [w, d * 0.3], [w * 0.7, d], [-w * 0.7, d]].map(([a, b]) => at.clone().addScaledVector(side, a).addScaledVector(depth, b).toArray()).reverse();
    });
    plates.push(loft(rings));
  }
  return plates;
}

// ---------- El frente de cada nave ----------
// add(papel, forma). Papeles: primary y secondary (los colores de la nave), metal, dark y glow.
// Mirando hacia -z, con el piloto en el origen. La altura la decide Cabin, para que nunca tape la mira
const twin = (draw) => [1, -1].forEach(draw);
const cannon = (add, x, y, z, long, r) => {
  add('metal', new THREE.CylinderGeometry(r, r * 1.15, long, 16).rotateX(Math.PI / 2).translate(x, y, z - long / 2));
  add('dark', new THREE.CylinderGeometry(r * 1.5, r * 1.5, long * 0.16, 16).rotateX(Math.PI / 2).translate(x, y, z - long * 0.94));
  add('dark', new THREE.CylinderGeometry(r * 1.42, r * 1.42, long * 0.05, 16).rotateX(Math.PI / 2).translate(x, y, z - long * 0.62));
  add('glow', new THREE.TorusGeometry(r * 1.2, r * 0.16, 6, 20).translate(x, y, z - long * 0.5));
};
const HOODS = {
  // Pionera: proa facetada y una aleta en rombo a cada lado
  player(add) {
    add('primary', shell([[-0.5, 2.5, 1.1], [-1.9, 2.3, 1.05], [-3.4, 1.5, 0.8, -0.05], [-5, 0.5, 0.34, -0.12]], { soft: 1.35, points: 8, isSharp: true }));
    add('secondary', shell([[-0.7, 0.62, 0.3, 0.5], [-2.2, 0.56, 0.3, 0.46], [-3.9, 0.2, 0.16, 0.22]], { soft: 4 }));
    add('glow', shell([[-1, 0.1, 0.06, 0.67], [-2.3, 0.09, 0.06, 0.62], [-3.6, 0.04, 0.03, 0.36]], { soft: 3, points: 8 }));
    twin((side) => {
      add('metal', ...limb(v3(side * 0.9, -0.1, -2), v3(side * 2.5, -0.15, -3), 0.13, 0.1));
      add('primary', new THREE.OctahedronGeometry(1).scale(0.1, 0.85, 1.5).rotateY(side * 0.16).translate(side * 2.6, -0.2, -3.2));
      add('dark', new THREE.OctahedronGeometry(1).scale(0.13, 0.5, 0.95).rotateY(side * 0.16).translate(side * 2.6, -0.2, -3.2));
      add('glow', new THREE.SphereGeometry(0.1, 12, 8).translate(side * 2.48, -0.2, -3.2));
    });
  },
  // Caza: nariz larga, tomas de aire y dos cañones
  fighter(add) {
    add('primary', shell([[-0.4, 2.3, 1], [-1.6, 2.1, 0.98], [-3.2, 1.4, 0.78, -0.04], [-4.8, 0.72, 0.48, -0.1], [-6, 0.2, 0.18, -0.16]], { soft: 2.9 }));
    add('secondary', shell([[-0.6, 0.7, 0.34, 0.42], [-2, 0.6, 0.32, 0.4], [-3.8, 0.26, 0.18, 0.24]], { soft: 4 }));
    add('dark', shell([[-0.8, 0.28, 0.1, 0.6], [-1.9, 0.26, 0.1, 0.57]], { soft: 5 }));
    twin((side) => {
      add('secondary', shell([[-0.6, 0.66, 0.62, -0.02], [-1.9, 0.62, 0.6, -0.02], [-2.5, 0.54, 0.5, -0.02]], { soft: 4.5 }).translate(side * 1.3, 0, 0));
      add('dark', shell([[-2.4, 0.42, 0.36, -0.02], [-2.53, 0.42, 0.36, -0.02]], { soft: 4.5 }).translate(side * 1.3, 0, 0));
      add('primary', shell([[0, 1.8, 0.1], [-1, 1.5, 0.12], [-1.5, 1.3, 0.05]], { soft: 3 }).rotateY(side * 0.32).translate(side * 2.4, -0.2, -1.3));
      cannon(add, side * 2.15, -0.12, -1.7, 2.3, 0.09);
      add('glow', shell([[-1, 0.05, 0.05, 0.22], [-3.2, 0.05, 0.05, 0.16]], { points: 8 }).rotateY(side * 0.17).translate(side * 0.95, 0, 0));
    });
  },
  // Interceptor: proa redonda, muy pulida, entre dos escudos en hexágono
  interceptor(add) {
    add('primary', shell([[-0.4, 2.2, 1.06], [-1.8, 2.24, 1.1], [-2.8, 1.96, 0.96], [-3.5, 1.4, 0.7], [-3.9, 0.7, 0.36], [-4, 0.1, 0.05]], { soft: 2, points: 36 }));
    add('secondary', new THREE.TorusGeometry(0.98, 0.06, 8, 40).scale(1.13, 0.56, 1).translate(0, 0, -2));
    add('metal', new THREE.TorusGeometry(0.74, 0.04, 8, 40).scale(1.14, 0.58, 1).translate(0, 0, -3.3));
    add('dark', shell([[-0.8, 0.5, 0.12, 0.52], [-2.1, 0.44, 0.12, 0.5], [-2.7, 0.2, 0.1, 0.42]], { soft: 3 }));
    add('glow', shell([[-1.2, 0.03, 0.04, 0.6], [-2.1, 0.026, 0.04, 0.58]], { points: 8 }));
    twin((side) => {
      add('metal', ...limb(v3(side * 0.95, -0.1, -1.7), v3(side * 2.5, -0.12, -2.4), 0.16, 0.12));
      add('primary', new THREE.CylinderGeometry(1.15, 1.15, 0.14, 6).rotateZ(Math.PI / 2).scale(1, 0.72, 1.2).rotateY(side * 0.2).translate(side * 2.65, -0.25, -2.7));
      add('dark', new THREE.CylinderGeometry(0.82, 0.82, 0.18, 6).rotateZ(Math.PI / 2).scale(1, 0.72, 1.2).rotateY(side * 0.2).translate(side * 2.65, -0.25, -2.7));
      add('glow', new THREE.TorusGeometry(0.98, 0.012, 6, 6).rotateY(Math.PI / 2).rotateX(Math.PI / 6).scale(1, 0.72, 1.2).rotateY(side * 0.2).translate(side * 2.57, -0.25, -2.7));
    });
  },
  // Pesado: planchas encimadas y dos cañones gruesos
  heavy(add) {
    add('dark', shell([[-0.4, 3, 0.9], [-3.2, 2.5, 0.8], [-3.8, 2.1, 0.6]], { soft: 6 }));
    [[-0.5, 2.9, 1.4], [-1.55, 2.64, 1.2], [-2.5, 2.3, 1.05]].forEach(([z, w, d], i) => add(i % 2 ? 'secondary' : 'primary', block(w, 0.26, d, 0.3).rotateX(0.05).translate(0, 0.42 - i * 0.08, z - d / 2)));
    add('primary', shell([[-3.5, 2.05, 0.62, -0.04], [-4.1, 1.6, 0.42, -0.1]], { soft: 6 }));
    add('glow', block(1.1, 0.05, 0.08).translate(0, 0.1, -4.12));
    twin((side) => {
      add('primary', block(0.74, 0.66, 2.3, 0.34).translate(side * 2, -0.06, -2));
      add('metal', block(0.5, 0.12, 1.5, 0.4).translate(side * 2, 0.31, -2));
      cannon(add, side * 2, -0.02, -3, 1.7, 0.19);
      add('metal', ...limb(v3(side * 1.3, 0.2, -1.2), v3(side * 1.75, 0.12, -2.6), 0.055));
      [0, 1, 2].forEach((i) => add('dark', block(0.36, 0.05, 0.12).translate(side * 0.72, 0.56 - i * 0.012, -0.95 - i * 0.2)));
    });
  },
  // Explorador: aguja fina con antenas
  scout(add) {
    add('primary', shell([[-0.4, 1.7, 0.86], [-1.8, 1.5, 0.8], [-3.6, 0.86, 0.52, -0.05], [-5.4, 0.34, 0.24, -0.14], [-6.6, 0.07, 0.06, -0.2]], { soft: 2.3 }));
    add('secondary', shell([[-0.6, 0.54, 0.26, 0.36], [-2.4, 0.4, 0.24, 0.32], [-4.4, 0.12, 0.12, 0.13]], { soft: 3 }));
    add('metal', ...limb(v3(0, -0.2, -6.5), v3(0, -0.21, -7.6), 0.025, 0.008));
    twin((side) => {
      add('secondary', shell([[0, 1.7, 0.07], [-0.7, 1.2, 0.09], [-1.1, 0.7, 0.03]], { soft: 3 }).rotateY(side * 0.5).translate(side * 1.25, -0.12, -2.5));
      add('primary', shell([[-0.5, 0.42, 0.42], [-2.6, 0.38, 0.38], [-3.4, 0.12, 0.12]], { soft: 2.4 }).translate(side * 1.85, -0.2, -0.4));
      add('glow', new THREE.SphereGeometry(0.07, 12, 8).translate(side * 1.85, -0.2, -3.82));
      add('glow', shell([[-0.9, 0.05, 0.05, 0.3], [-4, 0.04, 0.04, 0.12]], { points: 8 }).rotateY(side * 0.13).translate(side * 0.52, 0, 0));
    });
  },
  // Diamante: cristal tallado con las aristas encendidas
  purplediamond(add) {
    const cut = { soft: 1.25, points: 8, isSharp: true };
    add('primary', shell([[-0.4, 2.7, 1], [-1.7, 2.5, 1.1], [-3.1, 1.5, 0.76, -0.05], [-4.9, 0.12, 0.08, -0.16]], cut));
    add('secondary', shell([[-0.9, 0.42, 0.24, 0.5], [-1.8, 0.36, 0.26, 0.54], [-3, 0.06, 0.05, 0.37]], cut));
    twin((side) => {
      add('glow', ...limb(v3(side * 1.25, 0.02, -1.7), v3(side * 0.06, -0.14, -4.88), 0.026, 0.014, 6));
      add('primary', shell([[0, 0.7, 0.5], [-0.8, 0.8, 0.56], [-2.6, 0.06, 0.05]], cut).rotateY(side * 0.12).translate(side * 1.95, -0.22, -1));
      add('glow', ...limb(v3(side * 1.95, 0.05, -1.8), v3(side * 1.65, -0.2, -3.56), 0.02, 0.012, 6));
    });
    add('glow', ...limb(v3(0, 0.68, -1.8), v3(0, 0.4, -2.98), 0.02, 0.01, 6));
  },
  // Doradito: proa ancha de bombardero, con un lanzador redondo a cada lado
  doradito(add) {
    add('primary', shell([[-0.4, 2.3, 1.02], [-1.9, 2.24, 1.04], [-3, 1.8, 0.86, -0.02], [-3.8, 1.1, 0.54, -0.08], [-4.2, 0.5, 0.24, -0.12]], { soft: 3.4 }));
    add('secondary', shell([[-0.6, 1, 0.2, 0.46], [-2.2, 0.9, 0.2, 0.45], [-3, 0.6, 0.16, 0.34]], { soft: 5 }));
    add('dark', shell([[-0.9, 0.34, 0.1, 0.56], [-2.1, 0.3, 0.1, 0.55]], { soft: 5 }));
    add('glow', block(0.6, 0.05, 0.06).translate(0, 0.1, -3.99));
    add('metal', new THREE.TorusGeometry(0.9, 0.05, 8, 36).scale(1.12, 0.52, 1).translate(0, 0, -2.7));
    twin((side) => {
      add('primary', shell([[-0.6, 0.86, 0.76], [-2.6, 0.9, 0.8], [-3.2, 0.8, 0.7]], { soft: 2.2 }).translate(side * 1.85, -0.14, 0));
      add('secondary', new THREE.TorusGeometry(0.41, 0.05, 8, 28).scale(1.06, 0.95, 1).translate(side * 1.85, -0.14, -3.1));
      add('dark', new THREE.CylinderGeometry(0.32, 0.32, 0.12, 24).rotateX(Math.PI / 2).translate(side * 1.85, -0.14, -3.2));
      [0, 1, 2, 3, 4].forEach((i) => add('glow', new THREE.SphereGeometry(0.055, 10, 8).translate(side * 1.85 + Math.cos(i * 1.257) * 0.19, -0.14 + Math.sin(i * 1.257) * 0.17, -3.27)));
      add('metal', ...limb(v3(side * 1, 0.16, -1.1), v3(side * 1.55, 0.06, -2.2), 0.05));
    });
  }
};

// ---------- Guante y mando ----------
// La mano derecha cerrada sobre la palanca: el índice en el gatillo y el pulgar sobre el botón. La izquierda es su reflejo
function buildGlove(side, tone, light) {
  const glove = new THREE.Group();
  const parts = { cloth: [], armor: [], tint: [], glow: [] };
  const add = (kind, ...list) => parts[kind].push(...list);
  // Cuatro dedos, de arriba hacia abajo. Cada uno: nudillo, primera y segunda articulación, y punta
  [0.085, 0.022, -0.04, -0.098].forEach((y, i) => {
    const r = [0.031, 0.032, 0.031, 0.027][i];
    const reach = [0.018, 0.008, 0, -0.012][i];
    const spots = i
      ? [v3(0.088, y, -0.035), v3(0.062, y - 0.006, -0.118 - reach), v3(-0.02, y - 0.012, -0.14 - reach), v3(-0.074, y - 0.016, -0.086)]
      : [v3(0.086, y, -0.035), v3(0.072, y + 0.002, -0.135), v3(0.016, y - 0.004, -0.172), v3(-0.03, y - 0.008, -0.142)]; // en el gatillo
    for (let k = 1; k < 4; k++) add('cloth', ...limb(spots[k - 1], spots[k], r * (1.06 - k * 0.05), r * (1 - k * 0.05)));
    // Placas articuladas sobre los dos primeros tramos y el nudillo
    [[0, 1, 0.92], [1, 2, 0.8]].forEach(([a, b, wide]) => {
      const line = spots[b].clone().sub(spots[a]);
      const out = v3(0.75, 0.3, -0.35).addScaledVector(line.clone().normalize(), -v3(0.75, 0.3, -0.35).dot(line.clone().normalize())).normalize();
      const across = new THREE.Vector3().crossVectors(out, line).normalize();
      const plate = block(r * 1.7 * wide, r * 0.7, line.length() * 0.74, 0.3);
      plate.applyMatrix4(new THREE.Matrix4().makeBasis(across, out, line.clone().normalize()));
      const at = spots[a].clone().lerp(spots[b], 0.54).addScaledVector(out, r * 0.86);
      add('armor', plate.translate(at.x, at.y, at.z));
    });
    add('armor', new THREE.SphereGeometry(r * 1.12, 12, 8).scale(1, 0.9, 1).translate(0.094, y + 0.004, -0.036));
    add('glow', new THREE.BoxGeometry(0.006, r * 0.5, 0.02).translate(0.129, y + 0.004, -0.034));
  });
  // Palma y dorso
  add('cloth', shell([[0.12, 0.1, 0.17, -0.02], [0.05, 0.105, 0.225, -0.008], [-0.04, 0.085, 0.235, -0.006]], { soft: 2.8 }).translate(0.072, 0, 0));
  add('armor', block(0.034, 0.17, 0.13, 0.4).rotateZ(0.1).translate(0.128, 0.004, 0.035));
  add('tint', block(0.022, 0.09, 0.085, 0.45).rotateZ(0.1).translate(0.148, 0.008, 0.034));
  add('glow', new THREE.BoxGeometry(0.008, 0.05, 0.012).rotateZ(0.1).translate(0.158, 0.01, 0.034));
  // Pulgar, apoyado arriba de la palanca
  const thumb = [v3(0.078, 0.07, 0.075), v3(0.05, 0.135, 0.03), v3(0.012, 0.164, -0.022), v3(-0.018, 0.162, -0.058)];
  for (let k = 1; k < 4; k++) add('cloth', ...limb(thumb[k - 1], thumb[k], 0.041 - k * 0.003, 0.039 - k * 0.003));
  add('armor', block(0.05, 0.022, 0.056, 0.35).rotateX(0.35).rotateY(0.6).translate(0.034, 0.188, 0.006));
  add('armor', block(0.05, 0.03, 0.07, 0.35).rotateX(-0.75).rotateY(0.3).translate(0.07, 0.125, 0.082));
  add('tint', block(0.07, 0.075, 0.03, 0.4).rotateY(0.35).translate(0.09, 0.03, 0.118));
  // Del guante para abajo, un puño blindado que se acopla a la consola: el brazo no se ve
  const wrist = v3(0.082, -0.03, 0.1);
  const elbow = v3(0.15, -0.36, 0.15);
  add('cloth', ...limb(wrist, elbow, 0.062, 0.07, 18));
  const turn = turnTo(v3(0, 0, 1), elbow.clone().sub(wrist));
  const along = (geometry, share) => {
    const at = wrist.clone().lerp(elbow, share);
    return geometry.applyMatrix4(turn).translate(at.x, at.y, at.z);
  };
  add('armor', along(shell([[0, 0.145, 0.15], [0.012, 0.165, 0.17], [0.075, 0.172, 0.177], [0.085, 0.155, 0.16]], { soft: 3.4 }), 0.06));
  add('tint', along(shell([[0, 0.155, 0.16], [0.012, 0.18, 0.185], [0.075, 0.19, 0.195], [0.085, 0.17, 0.175]], { soft: 3.4 }), 0.34));
  add('armor', along(shell([[0, 0.17, 0.175], [0.012, 0.2, 0.205], [0.12, 0.22, 0.225]], { soft: 3.4 }), 0.62));
  add('glow', along(new THREE.TorusGeometry(0.08, 0.005, 6, 28), 0.31), along(new THREE.TorusGeometry(0.088, 0.005, 6, 28), 0.6));
  const materials = {
    cloth: new THREE.MeshStandardMaterial({ color: 0x4a515e, roughness: 0.8, metalness: 0.05, map: weaveTexture(), envMapIntensity: 0.7 }),
    armor: new THREE.MeshStandardMaterial({ color: 0x9aa3ae, roughness: 0.52, metalness: 0.5, map: skinTexture(), bumpMap: skinTexture(), bumpScale: 0.003, envMapIntensity: 0.7 }),
    tint: new THREE.MeshStandardMaterial({ color: tone, roughness: 0.55, metalness: 0.3, map: skinTexture(), envMapIntensity: 0.7 }),
    glow: new THREE.MeshBasicMaterial({ color: light })
  };
  glove.add(...Object.entries(parts).map(([kind, list]) => weld(list, materials[kind], kind === 'cloth' ? 260 : 8)));
  glove.scale.x = side;
  return glove;
}
function buildStick(side, tone, light) {
  const stick = new THREE.Group();
  const metal = [new THREE.CylinderGeometry(0.1, 0.13, 0.05, 20).translate(0, -0.36, 0), new THREE.CylinderGeometry(0.036, 0.055, 0.26, 14).translate(0, -0.23, 0)];
  const dark = [
    shell([[-0.16, 0.088, 0.1], [0, 0.082, 0.094], [0.13, 0.09, 0.1], [0.155, 0.07, 0.08]], { soft: 2.8 }).rotateX(-Math.PI / 2),
    ...[0, 1, 2].map((i) => new THREE.TorusGeometry(0.062 - i * 0.006, 0.014, 8, 20).rotateX(Math.PI / 2).translate(0, -0.3 + i * 0.03, 0)) // fuelle
  ];
  const head = [block(0.115, 0.07, 0.125, 0.35).translate(0, 0.165, -0.012)];
  const glow = [new THREE.CylinderGeometry(0.02, 0.022, 0.018, 14).translate(-side * 0.024, 0.207, -0.045), new THREE.TorusGeometry(0.106, 0.006, 6, 28).rotateX(Math.PI / 2).translate(0, -0.33, 0)];
  stick.add(
    weld(metal, new THREE.MeshStandardMaterial({ color: 0x7c8794, metalness: 0.9, roughness: 0.3 }), 8),
    weld(dark, new THREE.MeshStandardMaterial({ color: 0x181b20, metalness: 0.2, roughness: 0.7 }), 8),
    weld(head, new THREE.MeshStandardMaterial({ color: 0x343b45, metalness: 0.6, roughness: 0.4 }), 8),
    weld(glow, new THREE.MeshBasicMaterial({ color: light })),
    buildGlove(side, tone, light)
  );
  return stick;
}

// ---------- Todo junto ----------
// tan: media pantalla a una unidad de distancia. grips: dónde van las manos en la pantalla, de -1 a 1
const HOLO = 0x6ff0ff;
class Cabin {
  constructor(tan, grips, ship) {
    this.group = new THREE.Group();
    this.tan = tan;
    this.isTall = tan.x < tan.y;
    this.at = (x, y, far) => v3(x * tan.x * far, y * tan.y * far, -far);
    const template = SHIP_TEMPLATES[ship] ?? SHIP_TEMPLATES.fighter;
    this.tone = template.primaryColor;
    this.light = color3(template.accentColor).lerp(color3(0xffffff), 0.25);
    // Cada grupo entra por su lado cuando se arma la cabina
    this.wings = [];
    const steel = new THREE.MeshStandardMaterial({ color: 0x4a525d, metalness: 0.72, roughness: 0.42, map: skinTexture(), bumpMap: skinTexture(), bumpScale: 0.004, envMapIntensity: 0.8 });
    this.materials = {
      steel,
      shade: new THREE.MeshStandardMaterial({ color: 0x20242b, metalness: 0.5, roughness: 0.6, map: skinTexture(), envMapIntensity: 0.6 }),
      tint: new THREE.MeshStandardMaterial({ color: this.tone, metalness: 0.5, roughness: 0.4, map: skinTexture(), envMapIntensity: 0.8 }),
      chrome: new THREE.MeshStandardMaterial({ color: 0xaab4c0, metalness: 0.95, roughness: 0.2 }),
      glow: new THREE.MeshBasicMaterial({ color: this.light })
    };
    this.buildFrame();
    this.buildConsole(grips);
    this.buildSticks(grips);
    this.buildHood(ship);
  }
  // Suelda un grupo de piezas. from: desde dónde entra
  assemble(parts, from) {
    const group = new THREE.Group();
    Object.entries(parts).forEach(([kind, list]) => list.length && group.add(weld(list, this.materials[kind], 9)));
    this.wings.push({ group, from });
    this.group.add(group);
    return group;
  }
  // El marco: dos costillas de blindaje en tramos, con pistones a la vista. Parado van pegadas a los bordes y dejan libre toda la vista
  buildFrame() {
    const { at, isTall, tan } = this;
    const size = Math.min(tan.x, tan.y);
    const path = isTall
      ? [[1.13, -0.5], [1.09, -0.05], [1.03, 0.4], [0.95, 0.78], [0.76, 1.12]]
      : [[1.02, -0.62], [0.9, -0.15], [0.8, 0.32], [0.62, 0.76], [0.36, 1.1]];
    const far = 1.7;
    const wide = size * (isTall ? 0.26 : 0.2);
    twin((side) => {
      const line = path.map(([x, y]) => at(x * side, y, far));
      const push = (grow) => line.map((point) => point.clone().multiplyScalar(grow));
      const inward = (x, grow) => path.map(([a, b]) => at((a - x) * side, b, far * grow));
      const parts = { steel: armorAlong(line, wide, wide * 0.8, isTall ? 5 : 6), shade: [], tint: [], chrome: [], glow: [] };
      const rail = (points, r) => new THREE.TubeGeometry(new THREE.CatmullRomCurve3(points), 40, r, 8);
      parts.glow.push(rail(line, wide * 0.15)); // se ve solo en las juntas
      parts.tint.push(...armorAlong(inward(isTall ? -0.035 : -0.012, 0.93), wide * 0.36, wide * 0.24, isTall ? 5 : 6, 0.42));
      // Pistones entre tramo y tramo, del lado de adentro
      const inner = new THREE.CatmullRomCurve3(inward(isTall ? 0.075 : 0.06, 0.99));
      [[0.2, 0.38], [0.52, 0.7]].forEach(([a, b]) => {
        const [from, to] = [inner.getPointAt(a), inner.getPointAt(b)];
        const middle = from.clone().lerp(to, 0.55);
        parts.shade.push(...limb(from, middle, wide * 0.095));
        parts.chrome.push(...limb(middle, to, wide * 0.052));
        parts.steel.push(new THREE.SphereGeometry(wide * 0.13, 12, 8).translate(to.x, to.y, to.z));
      });
      if (!isTall) parts.steel.push(...armorAlong([at(side * 0.79, 0.34, 1.68), at(side * 1.02, 0.5, 1.55), at(side * 1.3, 0.6, 1.4)], wide * 0.62, wide * 0.6, 2));
      this.assemble(parts, v3(side * size * 0.9, 0.1, 0));
    });
  }
  // Abajo: dos consolas bajo las manos y, en el medio, el proyector del radar
  buildConsole(grips) {
    const { at, isTall, tan } = this;
    const size = Math.min(tan.x, tan.y);
    const base = { steel: [], shade: [], tint: [], chrome: [], glow: [] };
    twin((side) => {
      const [gx, gy] = grips[side > 0 ? 'right' : 'left'];
      const parts = { steel: [], shade: [], tint: [], chrome: [], glow: [] };
      const foot = at(gx, gy, 1).add(v3(0, -0.36 * size * 1.25, 0.02));
      const pod = (w, h, d, y, z, kind) => parts[kind].push(block(w * size, h * size, d * size, 0.3).rotateX(0.16).translate(foot.x + side * 0.05 * size, foot.y + y * size, foot.z + z * size));
      pod(0.66, 0.2, 0.7, -0.13, 0.06, 'shade');
      pod(0.52, 0.08, 0.46, 0, 0, 'steel');
      pod(0.12, 0.05, 0.4, 0.045, 0.02, 'tint');
      parts.glow.push(block(0.5 * size, 0.012 * size, 0.012 * size).translate(foot.x + side * 0.05 * size, foot.y - 0.05 * size, foot.z - 0.24 * size));
      this.assemble(parts, v3(side * size * 0.7, -size * 0.7, 0));
    });
    const radar = isTall ? at(0, -0.63, 1.15) : at(0, -0.6, 1.25);
    this.radarSpot = radar;
    this.radarSize = size * (isTall ? 0.44 : 0.42);
    const lens = radar.clone().add(v3(0, -this.radarSize * 0.62, 0.05));
    // Un pie angosto, con dos tomas a los costados
    base.shade.push(block(0.62 * size, 0.5 * size, 0.5 * size, 0.3).translate(0, lens.y - 0.28 * size, lens.z + 0.05 * size));
    twin((side) => {
      base.steel.push(block(0.16 * size, 0.42 * size, 0.42 * size, 0.4).rotateZ(side * -0.2).translate(side * 0.36 * size, lens.y - 0.29 * size, lens.z));
      base.tint.push(block(0.05 * size, 0.3 * size, 0.3 * size, 0.4).rotateZ(side * -0.2).translate(side * 0.45 * size, lens.y - 0.27 * size, lens.z + 0.03 * size));
    });
    base.steel.push(new THREE.CylinderGeometry(0.2 * size, 0.26 * size, 0.09 * size, 28).translate(lens.x, lens.y, lens.z));
    base.chrome.push(new THREE.TorusGeometry(0.17 * size, 0.014 * size, 8, 36).rotateX(Math.PI / 2).translate(lens.x, lens.y + 0.05 * size, lens.z));
    base.glow.push(new THREE.CylinderGeometry(0.07 * size, 0.07 * size, 0.01, 28).translate(lens.x, lens.y + 0.048 * size, lens.z));
    this.lens = lens;
    this.assemble(base, v3(0, -size * 0.8, 0));
  }
  buildSticks(grips) {
    const { at, tan, tone, light } = this;
    const size = Math.min(tan.x, tan.y);
    this.sticks = [-1, 1].map((side) => {
      const [x, y] = grips[side > 0 ? 'right' : 'left'];
      const holder = new THREE.Group();
      const stick = buildStick(side, tone, light);
      // Gira desde la base, no desde la mano
      const scale = size * 1.25;
      holder.scale.setScalar(scale);
      holder.position.copy(at(x, y, 1)).add(v3(0, -0.36 * scale, 0));
      stick.position.y = 0.36;
      holder.add(stick);
      holder.rotation.order = 'YXZ';
      holder.rotation.y = side * -1.02; // el dorso de la mano hacia los ojos
      const wing = new THREE.Group();
      wing.add(holder);
      this.group.add(wing);
      this.wings.push({ group: wing, from: v3(side * size * 0.6, -size * 0.9, 0.1) });
      return holder;
    });
  }
  buildHood(ship) {
    const { tan, isTall } = this;
    const kind = HOODS[ship] ? ship : HOODS[SHIPS[ship]?.base] ? SHIPS[ship].base : 'fighter'; // la del editor usa el de su base, con sus colores
    const parts = { primary: [], secondary: [], metal: [], dark: [], glow: [] };
    HOODS[kind]((role, ...list) => parts[role].push(...list));
    const { primaryColor, secondaryColor } = SHIP_TEMPLATES[ship] ?? SHIP_TEMPLATES.fighter;
    const paintwork = (color, metalness, roughness) => // sin mucho brillo: de tan cerca, un reflejo tapa media nave
      new THREE.MeshStandardMaterial({ color, metalness, roughness, map: skinTexture(), bumpMap: skinTexture(), bumpScale: 0.006, envMapIntensity: 0.75 });
    const materials = {
      primary: paintwork(primaryColor, 0.25, 0.55),
      secondary: paintwork(secondaryColor, 0.3, 0.55),
      metal: paintwork(0x9aa4b0, 0.9, 0.3),
      dark: paintwork(0x1a1d22, 0.4, 0.65),
      glow: new THREE.MeshBasicMaterial({ color: this.light })
    };
    const hood = new THREE.Group();
    Object.entries(parts).forEach(([role, list]) => list.length && hood.add(weld(list, materials[role], 3.2)));
    // Se sube todo lo que se pueda sin que ninguna parte pase el límite: nunca tapa la mira
    let y = 0;
    const top = isTall ? -0.27 : -0.25;
    hood.children.forEach(({ geometry }) => {
      const { array } = geometry.attributes.position;
      for (let i = 0; i < array.length; i += 3) {
        const far = -array[i + 2];
        if (far < 0.9) continue;
        y = Math.min(y, top * far * tan.y - array[i + 1]);
      }
    });
    hood.position.y = y;
    this.hoodY = y;
    this.hood = hood;
  }
  dispose() {
    [this.group, this.hood].forEach((root) =>
      root.traverse(({ geometry, material }) => {
        geometry?.dispose();
        material?.dispose();
      })
    );
  }
}
