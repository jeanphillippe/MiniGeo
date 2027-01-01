/*
 * Quantum Frontier: lo que se ve de la nave propia desde adentro
 * Aquí solo se arman las piezas. Cómo se vuela y qué se marca está en cockpit.js, que se carga después.
 * La cabina casi no tiene tablero: los datos son luces que flotan. El blindaje se cierra en tramos alrededor del piloto,
 * y el mando y el botón de disparo van justo debajo de los pulgares: si el aro que se toca se corre, van con él (moveGrip).
 * Las formas (shell, limb, block, twin) están en fleet.js.
 * Índice: chapa (textura) · HOODS (el frente de cada nave) · mando y disparo · Cabin (todo junto)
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
// ---------- Formas ----------
// Junta piezas en una malla. grain: cuántas veces se repite la chapa por unidad
function weld(parts, material, grain = 4.5) {
  const geometry = mergeParts(parts);
  geometry.userData = {};
  const { array } = geometry.attributes.uv;
  for (let i = 0; i < array.length; i++) array[i] *= grain;
  return new THREE.Mesh(geometry, material);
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
// add(papel, forma). Papeles: primary, secondary y trim (los colores de la nave), metal, dark, crystal y glow.
// Mirando hacia -z, con el piloto en el origen. La altura la decide Cabin, para que nunca tape la mira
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
    add('trim', shell([[-5, 0.67, 0.46, -0.11], [-6.05, 0.18, 0.17, -0.16]], { soft: 2.9 }));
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
  // Interceptor: la horquilla. Un cuerpo bajo y corto entre dos puntas largas y filosas
  interceptor(add) {
    add('primary', beam([[-3.3, 0, -0.12, 0.16, 0.1], [-2.6, 0, -0.06, 0.9, 0.4], [-1.3, 0, 0, 1.7, 0.72], [-0.4, 0, 0, 1.9, 0.8]], 0.42));
    add('dark', beam([[-2.3, 0, 0.18, 0.3, 0.16], [-0.6, 0, 0.4, 0.6, 0.22]], 0.4));
    add('glow', block(0.05, 0.04, 1.1).rotateX(0.1).translate(0, 0.43, -1.4));
    twin((side) => {
      const prong = (cuts, dx = 0) => beam(cuts.map(([z, x, y, w, h]) => [z, side * (x + dx), y, w, h]), 0.44);
      add('primary', prong([[-6, 1.02, -0.2, 0.04, 0.04], [-4.2, 1.3, -0.14, 0.34, 0.3], [-2, 1.58, -0.06, 0.66, 0.54], [-0.4, 1.7, 0, 0.74, 0.62]]));
      add('trim', prong([[-4, 1.33, 0.02, 0.16, 0.06], [-2, 1.58, 0.22, 0.34, 0.08], [-0.6, 1.68, 0.31, 0.38, 0.08]]));
      add('glow', prong([[-4.9, 1.02, -0.16, 0.03, 0.05], [-2, 1.22, -0.04, 0.05, 0.09], [-0.6, 1.3, 0, 0.05, 0.1]]));
      add('primary', plate([[side * 1.9, -0.4], [side * 3.4, -1.8], [side * 3.7, -3.1], [side * 3.3, -2.9], [side * 1.9, -2.2]], 0.16, { bevel: 0.07, y: -0.24 }));
      add('glow', plate([[side * 3.42, -1.9], [side * 3.69, -3.06], [side * 3.6, -3.02], [side * 3.34, -1.9]], 0.19, { bevel: 0.005, y: -0.24 }));
    });
  },
  // Pesado: las dos proas blindadas a los costados y el cañón grande en el medio
  heavy(add) {
    add('dark', beam([[-3.2, 0, -0.05, 1.5, 0.66], [-0.4, 0, -0.05, 2.2, 0.8]], 0.3));
    add('primary', beam([[-2.1, 0, 0.3, 1.3, 0.24], [-0.5, 0, 0.36, 1.9, 0.32]], 0.4), block(0.94, 0.2, 1.05, 0.4).translate(0, 0.5, -1.15));
    add('trim', beam([[-2.34, 0, 0.27, 1.34, 0.26], [-2.1, 0, 0.3, 1.4, 0.28]], 0.4));
    add('metal', turned([[0.3, -4.5], [0.3, -2.3]], 24), turned([[0.34, -5.3], [0.4, -5.2], [0.4, -4.6], [0.31, -4.45]], 24), turned([[0.34, -3.5], [0.38, -3.44], [0.38, -3.1], [0.34, -3.04]], 24));
    twin((side) => {
      add('glow', block(0.05, 0.05, 0.62).translate(side * 0.19, 0.24, -3.94));
      const prow = (cuts, grow = 1) => beam(cuts.map(([z, w, h, y]) => [z, side * 1.82, y, w * grow, h * grow]), 0.3);
      add('primary', prow([[-4.1, 0.8, 0.52, -0.14], [-2.6, 1.02, 0.74, -0.06], [-0.5, 1.1, 0.84, 0]]));
      add('metal', prow([[-5, 0.56, 0.36, -0.2], [-4.1, 0.84, 0.56, -0.14]]));
      add('trim', prow([[-3.5, 0.9, 0.64, -0.11], [-3.15, 0.95, 0.68, -0.09]], 1.05), prow([[-1.95, 1.05, 0.78, -0.03], [-1.55, 1.06, 0.79, -0.02]], 1.05));
      add('primary', block(0.72, 0.1, 0.95, 0.4).translate(side * 1.82, 0.36, -2.55));
      add('trim', block(0.16, 0.09, 0.85, 0.4).translate(side * 1.62, 0.43, -2.55));
      [0, 1, 2].forEach((i) => add('metal', pipe([[side * 0.8, 0.3, -0.95 - i * 0.24], [side * 1.05, 0.42, -0.98 - i * 0.24], [side * 1.36, 0.2, -1 - i * 0.24]], 0.07, 12)));
    });
  },
  // Explorador: aguja fina con antenas
  scout(add) {
    add('primary', shell([[-0.4, 1.7, 0.86], [-1.8, 1.5, 0.8], [-3.6, 0.86, 0.52, -0.05], [-5.4, 0.34, 0.24, -0.14], [-6.6, 0.07, 0.06, -0.2]], { soft: 2.3 }));
    add('secondary', shell([[-0.6, 0.54, 0.26, 0.36], [-2.4, 0.4, 0.24, 0.32], [-4.4, 0.12, 0.12, 0.13]], { soft: 3 }));
    add('metal', ...limb(v3(0, -0.2, -6.5), v3(0, -0.21, -7.6), 0.025, 0.008));
    add('trim', shell([[-3.3, 1, 0.61, -0.04], [-3.66, 0.9, 0.55, -0.05]], { soft: 2.3 }), shell([[-5.3, 0.4, 0.29, -0.13], [-6.64, 0.08, 0.07, -0.2]], { soft: 2.3 }));
    twin((side) => {
      add('secondary', shell([[0, 1.7, 0.07], [-0.7, 1.2, 0.09], [-1.1, 0.7, 0.03]], { soft: 3 }).rotateY(side * 0.5).translate(side * 1.25, -0.12, -2.5));
      add('primary', shell([[-0.5, 0.42, 0.42], [-2.6, 0.38, 0.38], [-3.4, 0.12, 0.12]], { soft: 2.4 }).translate(side * 1.85, -0.2, -0.4));
      add('glow', new THREE.SphereGeometry(0.07, 12, 8).translate(side * 1.85, -0.2, -3.82));
      add('glow', shell([[-0.9, 0.05, 0.05, 0.3], [-4, 0.04, 0.04, 0.12]], { points: 8 }).rotateY(side * 0.13).translate(side * 0.52, 0, 0));
    });
  },
  // Diamante: la punta de cristal, con la energía que corre por adentro, y una aguja a cada lado
  purplediamond(add) {
    add('crystal', gem([0, -0.16, -5.6], [[-3.3, 0, -0.04, 1.35, 0.8], [-1.7, 0, 0, 2.3, 1.24], [-0.5, 0, 0, 2.8, 1.2]], [0, 0, 0.4], { sides: 8, wobble: 0.12 }));
    twin((side) => {
      add('crystal', gem([side * 1.7, -0.24, -4], [[-2.2, side * 1.95, -0.2, 0.7, 0.56], [-0.9, side * 2, -0.2, 0.8, 0.6]], [side * 2, -0.2, 0.2], { sides: 6, wobble: 0.1, seed: 23 }));
    });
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

// ---------- Mando y disparo ----------
// La palanca se mueve; su pie, con el fuelle, queda fijo en la consola. El cero es el centro de la bola
function buildStick(tone, light) {
  const stick = new THREE.Group();
  const paint = new THREE.MeshStandardMaterial({ color: tone, metalness: 0.25, roughness: 0.32 });
  stick.add(
    weld([new THREE.CylinderGeometry(0.036, 0.046, 0.34, 16).translate(0, -0.21, 0)], new THREE.MeshStandardMaterial({ color: 0x9aa4b0, metalness: 0.9, roughness: 0.28 }), 8),
    weld([new THREE.SphereGeometry(0.108, 32, 22)], paint),
    weld([new THREE.CylinderGeometry(0.062, 0.075, 0.06, 20).translate(0, -0.125, 0)], new THREE.MeshStandardMaterial({ color: 0x343b45, metalness: 0.6, roughness: 0.45 })),
    weld([new THREE.TorusGeometry(0.066, 0.008, 8, 32).rotateX(Math.PI / 2).translate(0, -0.1, 0)], new THREE.MeshBasicMaterial({ color: light }))
  );
  return stick;
}
function stickFoot() {
  return {
    steel: [new THREE.CylinderGeometry(0.17, 0.21, 0.05, 28).translate(0, -0.42, 0)],
    shade: [0, 1, 2, 3].map((i) => new THREE.TorusGeometry(0.112 - i * 0.018, 0.024, 10, 28).rotateX(Math.PI / 2).translate(0, -0.38 + i * 0.036, 0)), // fuelle
    glow: [new THREE.TorusGeometry(0.176, 0.007, 6, 36).rotateX(Math.PI / 2).translate(0, -0.392, 0)]
  };
}
// El disparo: un botón grande que se hunde y se enciende. El pie también queda fijo
function buildTrigger() {
  const cap = new THREE.Group();
  cap.add(
    weld(
      [new THREE.CylinderGeometry(0.146, 0.152, 0.07, 32).translate(0, 0.05, 0), new THREE.SphereGeometry(1, 32, 10, 0, Math.PI * 2, 0, Math.PI / 2).scale(0.146, 0.032, 0.146).translate(0, 0.085, 0)],
      new THREE.MeshStandardMaterial({ color: 0x9c1420, metalness: 0.1, roughness: 0.42, emissive: 0xff2a3c, emissiveIntensity: 0.12 })
    )
  );
  return cap;
}
function triggerFoot() {
  return {
    steel: [new THREE.CylinderGeometry(0.2, 0.23, 0.09, 32)],
    chrome: [new THREE.TorusGeometry(0.182, 0.014, 10, 40).rotateX(Math.PI / 2).translate(0, 0.05, 0)],
    alarm: [new THREE.TorusGeometry(0.162, 0.007, 6, 40).rotateX(Math.PI / 2).translate(0, 0.053, 0)]
  };
}

// ---------- Todo junto ----------
// tan: media pantalla a una unidad de distancia. grips: dónde van el mando y el disparo en la pantalla, de -1 a 1
const HOLO = 0x6ff0ff;
const HAND_REACH = 0.42; // largo de la palanca
class Cabin {
  constructor(tan, grips, ship) {
    this.group = new THREE.Group();
    this.tan = tan;
    this.isTall = tan.x < tan.y;
    this.hand = Math.min(tan.x, tan.y) * 1.3; // tamaño del mando y del botón
    this.at = (x, y, far) => v3(x * tan.x * far, y * tan.y * far, -far);
    const template = SHIP_TEMPLATES[ship] ?? SHIP_TEMPLATES.fighter;
    this.tone = template.primaryColor;
    this.light = color3(template.accentColor).lerp(color3(0xffffff), 0.25);
    // Lo quieto (marco, consolas y frente) se dibuja una sola vez y queda como imagen: cockpit.js lo pinta en cada cuadro casi gratis.
    // En group va solo lo que se mueve: la palanca, el botón y los hologramas
    this.frame = new THREE.Group();
    this.desk = new THREE.Group();
    const steel = new THREE.MeshStandardMaterial({ color: 0x4a525d, metalness: 0.72, roughness: 0.42, map: skinTexture(), bumpMap: skinTexture(), bumpScale: 0.004, envMapIntensity: 0.8 });
    this.materials = {
      steel,
      shade: new THREE.MeshStandardMaterial({ color: 0x20242b, metalness: 0.5, roughness: 0.6, map: skinTexture(), envMapIntensity: 0.6 }),
      tint: new THREE.MeshStandardMaterial({ color: this.tone, metalness: 0.5, roughness: 0.4, map: skinTexture(), envMapIntensity: 0.8 }),
      chrome: new THREE.MeshStandardMaterial({ color: 0xaab4c0, metalness: 0.95, roughness: 0.2 }),
      glow: new THREE.MeshBasicMaterial({ color: this.light }),
      alarm: new THREE.MeshBasicMaterial({ color: 0xff5a68 })
    };
    this.buildFrame();
    this.buildConsole(grips);
    this.buildControls(grips);
    this.buildHood(ship);
  }
  assemble(parts, group) {
    Object.entries(parts).forEach(([kind, list]) => list.length && group.add(weld(list, this.materials[kind], 9)));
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
      this.assemble(parts, this.frame);
    });
  }
  // Abajo: dos consolas, la del mando y la del disparo, y, en el medio, el proyector del radar
  buildConsole(grips) {
    const { at, isTall, tan, hand } = this;
    const size = Math.min(tan.x, tan.y);
    const base = { steel: [], shade: [], tint: [], chrome: [], glow: [] };
    twin((side) => {
      const [gx, gy] = grips[side > 0 ? 'right' : 'left'];
      const parts = { steel: [], shade: [], tint: [], chrome: [], glow: [] };
      const foot = at(gx, gy, 1).add(v3(0, side > 0 ? -0.12 * hand : -(HAND_REACH + 0.03) * hand, 0.02)); // el botón va apoyado; la palanca sube
      const pod = (w, h, d, y, z, kind) => parts[kind].push(block(w * size, h * size, d * size, 0.3).rotateX(0.16).translate(foot.x + side * 0.05 * size, foot.y + y * size, foot.z + z * size));
      pod(0.66, 0.2, 0.7, -0.13, 0.06, 'shade');
      pod(0.52, 0.08, 0.46, 0, 0, 'steel');
      pod(0.12, 0.05, 0.4, 0.045, 0.02, 'tint');
      parts.glow.push(block(0.5 * size, 0.012 * size, 0.012 * size).translate(foot.x + side * 0.05 * size, foot.y - 0.05 * size, foot.z - 0.24 * size));
      this.assemble(parts, this.desk);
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
    this.assemble(base, this.desk);
  }
  // Un solo mando, bajo el pulgar que mueve la nave. Del otro lado, el botón de disparo
  buildControls(grips) {
    const { at, tone, light, hand } = this;
    const place = (object, scale, [x, y], drop, lean = 0) => {
      object.scale.setScalar(scale);
      object.position.copy(at(x, y, 1)).add(v3(0, -drop * scale, 0));
      object.rotation.x = lean;
      return object;
    };
    const stand = (parts, ...where) => {
      const foot = place(new THREE.Group(), ...where);
      this.assemble(parts, foot);
      return foot;
    };
    // Cada mando se mueve entero, con su pie. El brazo lo une a la consola y se ve solo cuando está corrido
    const hold = (spot, ...pieces) => {
      const arm = weld([new THREE.CylinderGeometry(0.05 * hand, 0.075 * hand, 1, 14).translate(0, 0.5, 0)], this.materials.chrome);
      arm.visible = false;
      this.group.add(arm, ...pieces);
      return { home: at(...spot, 1), foot: pieces[0].position.clone(), arm, pieces: pieces.map((piece) => [piece, piece.position.clone()]) };
    };
    // La palanca gira desde el pie, no desde la bola
    this.stick = new THREE.Group();
    const lever = buildStick(tone, light);
    lever.position.y = HAND_REACH;
    this.stick.add(lever);
    place(this.stick, hand, grips.left, HAND_REACH);
    const holder = place(new THREE.Group(), hand * 0.8, grips.right, 0, 0.35);
    this.trigger = buildTrigger();
    holder.add(this.trigger);
    this.grips = {
      left: hold(grips.left, this.stick, stand(stickFoot(), hand, grips.left, 0)),
      right: hold(grips.right, holder, stand(triggerFoot(), hand * 0.8, grips.right, 0, 0.35))
    };
  }
  // x, y: dónde está ahora el aro en la pantalla, de -1 a 1
  moveGrip(side, x, y) {
    const { home, foot, arm, pieces } = this.grips[side];
    const shift = this.at(x, y, 1).sub(home);
    pieces.forEach(([piece, rest]) => piece.position.copy(rest).add(shift));
    const long = shift.length();
    arm.visible = long > 0.02;
    if (!arm.visible) return;
    arm.position.copy(foot).add(v3(0, 0, -0.03)); // por detrás del pie
    arm.scale.set(1, long, 1);
    arm.quaternion.setFromUnitVectors(UP, shift.normalize());
  }
  buildHood(ship) {
    const { tan, isTall } = this;
    const template = SHIP_TEMPLATES[ship] ?? SHIP_TEMPLATES.fighter;
    const own = template.type === 'model' && template.model;
    const kind = own ? own : HOODS[ship] ? ship : HOODS[SHIPS[ship]?.base] ? SHIPS[ship].base : 'fighter'; // la del editor usa el de su base, con sus colores
    const parts = { primary: [], secondary: [], trim: [], metal: [], dark: [], crystal: [], glow: [] };
    HOODS[kind]((role, ...list) => parts[role].push(...list));
    const { primaryColor, secondaryColor, trimColor = secondaryColor } = template;
    const paintwork = (color, metalness, roughness) => // sin mucho brillo: de tan cerca, un reflejo tapa media nave
      new THREE.MeshStandardMaterial({ color, metalness, roughness, map: skinTexture(), bumpMap: skinTexture(), bumpScale: 0.006, envMapIntensity: 0.75 });
    const materials = {
      primary: paintwork(primaryColor, 0.25, 0.55),
      secondary: paintwork(secondaryColor, 0.3, 0.55),
      trim: paintwork(trimColor, 0.25, 0.5),
      metal: paintwork(0x9aa4b0, 0.9, 0.3),
      dark: paintwork(0x1a1d22, 0.4, 0.65),
      glow: new THREE.MeshBasicMaterial({ color: this.light })
    };
    const hood = new THREE.Group();
    Object.entries(parts).forEach(([role, list]) => {
      if (!list.length) return;
      if (role === 'crystal') [true, false].forEach((isBack) => hood.add(crystalMesh(faceted(weld(list).geometry), template, isBack)));
      else hood.add(weld(list, materials[role], 3.2));
    });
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
  // Lo que ya quedó en las imágenes
  release() {
    this.empty(this.hood, this.frame, this.desk);
  }
  dispose() {
    this.empty(this.group);
  }
  empty(...roots) {
    roots.forEach((root) => {
      root.traverse(({ geometry, material }) => {
        geometry?.dispose();
        material?.dispose();
      });
      root.clear();
    });
  }
}
