/*
 * Quantum Frontier: los planetas
 * Cada uno se calcula una sola vez en la placa de video, en tres pasadas: el relieve, los colores y la forma (pendientes, brillo y nubes).
 * Al dibujarlo, la luz del sol se apoya en ese relieve: se ven los cráteres, las montañas, el reflejo en el agua y la sombra de las nubes.
 * Índice: PLANET_LOOKS (colores y tipo de cada uno) · TERRA (los continentes de Asteria Prime) · RELIEF, PAINT y SHAPE (las pasadas) ·
 * planeta · anillos · atmósfera
 * Se carga después de art.js, que tiene el ruido, Baker, EYE y SUNLIGHT.
 */

// colors: de lo más bajo a lo más alto. glow: color que brilla en las grietas, las ciudades o las manchas. air: atmósfera
// kind: 0 roca con cráteres, 1 lava, 2 hielo, 3 gas, 4 dunas, 5 hongos, 6 océano, 7 ruinas, 8 como la Tierra
// rings: anillos [desde, hasta, color], en radios. face: qué longitud mira al jugador al llegar
const PLANET_LOOKS = {
  'Asteria Prime': { kind: 8, colors: [0x041c4a, 0x1560a8, 0x3f7a32], glow: 0xffc274, air: 0x62b0ff, face: -38 },
  'Helion IV': { kind: 4, colors: [0x5a1f12, 0xb5532a, 0xf0a868], glow: 0x000000, air: 0xffa060 },
  Glacialis: { kind: 2, colors: [0x1c4f86, 0x7fc4ec, 0xf4fcff], glow: 0x000000, air: 0x9fe0ff },
  Pyrrhos: { kind: 1, colors: [0x0d0808, 0x2c1512, 0x5a2a1c], glow: 0xff5a10, air: 0xff4a1a },
  Aridus: { kind: 4, colors: [0x8a4a14, 0xdc962e, 0xffe19a], glow: 0x000000, air: 0xffd070 },
  'Tempest Major': { kind: 3, colors: [0x24104e, 0x6a35c4, 0xd9a6ff], glow: 0xe8dcff, air: 0xb07cff, rings: [1.42, 2.15, 0xcbb2ff] },
  Micelia: { kind: 5, colors: [0x1a0f38, 0x4b2a86, 0x9a62d8], glow: 0x4affd0, air: 0x9a7cff },
  Fungaria: { kind: 5, colors: [0x4a2408, 0xb06a1c, 0xf0c060], glow: 0xffe27a, air: 0xffb050 },
  Nidaria: { kind: 5, colors: [0x12280c, 0x3f6a1e, 0xa2c850], glow: 0xe8ff5a, air: 0xa8ff6a },
  Abisal: { kind: 6, colors: [0x020c2e, 0x0a3a8e, 0x2fa0d8], glow: 0xff4a3a, air: 0x4aa0ff },
  'Keth Menor': { kind: 0, colors: [0x1c1f22, 0x59605f, 0xaab4aa], glow: 0xffc04a, air: 0xb8c8c0 },
  Obelia: { kind: 7, colors: [0x3c352a, 0x8f836a, 0xe0d4b4], glow: 0x5affe0, air: 0xe8dcb8 },
  Ankhara: { kind: 7, colors: [0x10261e, 0x3e6e58, 0x9fd0ac], glow: 0x6affa0, air: 0x8affc0 },
  Draxis: { kind: 6, colors: [0x06200e, 0x14642e, 0x6ac860], glow: 0xff3a2a, air: 0x6aff9a },
  Coralia: { kind: 6, colors: [0x0a2a40, 0x1a8a92, 0xff8ab0], glow: 0x7affea, air: 0x7ae8e0 },
  Sonara: { kind: 2, colors: [0x5a1c5a, 0xe07ac0, 0xffe8f8], glow: 0x000000, air: 0xffa8e0, rings: [1.5, 1.95, 0xffc4ea] },
  Vitrea: { kind: 7, colors: [0x2a2450, 0x9a7ac8, 0xffd8f4], glow: 0xff9ae8, air: 0xf0b0ff },
  Castra: { kind: 4, colors: [0x2c1c10, 0x8a6a3a, 0xe0c88a], glow: 0x000000, air: 0xe8c890 },
  Nimbra: { kind: 3, colors: [0x3a2a78, 0x9a84e0, 0xf0e8ff], glow: 0xffffff, air: 0xc8b0ff },
  Ocaso: { kind: 5, colors: [0x120a24, 0x4a2a5e, 0xc87a8a], glow: 0xb48aff, air: 0xd890c0 },
  Voltaria: { kind: 7, colors: [0x141a34, 0x4a68a8, 0xcfe4ff], glow: 0x5cd4ff, air: 0x8ac8ff },
  Galvan: { kind: 1, colors: [0x0a1020, 0x1c2c54, 0x4a6aa8], glow: 0x4ac8ff, air: 0x5aa8ff },
  'Trono Ion': { kind: 3, colors: [0x0c2a7a, 0x4a9cf0, 0xf0faff], glow: 0xffffff, air: 0x8adcff, rings: [1.35, 2.2, 0xbfe6ff] },
  Marjal: { kind: 6, colors: [0x2a3a08, 0x5a7a14, 0x8a6a2a], glow: 0xc8ff3a, air: 0xb0e84a },
  Bilis: { kind: 1, colors: [0x14140a, 0x34381a, 0x6a6a30], glow: 0xa8ff1a, air: 0xa0e83a },
  'Matriz Sarn': { kind: 5, colors: [0x1c2408, 0x4e6a18, 0xc0b050], glow: 0xd0ff3a, air: 0xb8f04a }
};
// Cuánto tapan las nubes o el polvo, según el tipo
const PLANET_CLOUDS = { 2: 0.45, 4: 0.3, 5: 0.5, 6: 0.85, 8: 1 };

// ---------- Los continentes de Asteria Prime ----------
// Contornos simples, en [longitud, latitud]: la costa fina la pone el ruido. lakes se resta
const TERRA = {
  land: [
    [[-168, 66], [-156, 71], [-128, 70], [-110, 68], [-95, 70], [-84, 68], [-86, 64], [-94, 60], [-92, 57], [-82, 55], [-80, 51], [-78, 56], [-77, 62], [-70, 61], [-64, 58], [-56, 52], [-65, 49], [-62, 46], [-70, 43], [-74, 40], [-76, 35], [-81, 31], [-80, 25], [-83, 29], [-90, 30], [-97, 27], [-97, 21], [-94, 18], [-90, 21], [-87, 21], [-88, 16], [-83, 15], [-83, 10], [-78, 9], [-80, 7], [-85, 10], [-92, 14], [-105, 20], [-109, 25], [-113, 31], [-109, 23], [-115, 30], [-118, 34], [-124, 40], [-124, 48], [-131, 55], [-140, 60], [-152, 59], [-162, 55], [-158, 59], [-165, 62]],
    [[-73, 78], [-60, 82], [-30, 83], [-20, 76], [-22, 70], [-40, 65], [-44, 60], [-52, 65], [-55, 70], [-62, 76]],
    [[-78, 8], [-72, 12], [-62, 10], [-51, 4], [-50, 0], [-44, -3], [-35, -6], [-38, -13], [-40, -21], [-48, -26], [-53, -33], [-57, -36], [-62, -39], [-65, -43], [-67, -50], [-67, -55], [-74, -52], [-74, -42], [-72, -30], [-70, -18], [-76, -14], [-81, -5], [-78, 2]],
    [[-6, 36], [10, 37], [11, 33], [20, 31], [32, 31], [35, 27], [39, 18], [43, 11], [51, 12], [47, 3], [40, -4], [40, -15], [35, -22], [32, -29], [26, -34], [18, -34], [14, -22], [12, -12], [9, -1], [9, 4], [-3, 5], [-8, 4], [-14, 9], [-17, 15], [-16, 23], [-10, 31]],
    [[49, -12], [50, -16], [47, -25], [44, -24], [44, -17]],
    [[-9, 37], [-9, 43], [-2, 43], [-4, 48], [3, 51], [8, 54], [13, 54], [21, 55], [23, 59], [30, 60], [22, 61], [25, 65], [18, 62], [17, 57], [12, 56], [5, 59], [6, 63], [15, 69], [26, 71], [40, 67], [45, 68], [60, 69], [70, 73], [90, 75], [105, 78], [113, 74], [140, 73], [160, 70], [180, 69], [178, 64], [163, 59], [162, 54], [156, 51], [157, 58], [150, 59], [141, 59], [136, 54], [141, 50], [132, 43], [128, 38], [126, 35], [125, 39], [121, 40], [118, 38], [122, 37], [120, 33], [122, 30], [117, 23], [109, 21], [106, 18], [109, 12], [105, 9], [100, 13], [103, 3], [101, 3], [98, 9], [97, 16], [92, 22], [87, 21], [80, 15], [80, 10], [77, 8], [73, 17], [72, 21], [67, 25], [57, 26], [50, 30], [52, 25], [57, 24], [59, 22], [53, 16], [44, 13], [39, 21], [35, 28], [35, 36], [28, 37], [26, 40], [23, 38], [20, 40], [13, 45], [18, 40], [16, 38], [10, 44], [3, 43], [0, 39], [-5, 36]],
    [[-180, 69], [-170, 66], [-180, 64]],
    [[-5, 50], [1, 51], [0, 54], [-3, 58], [-6, 56], [-4, 53]],
    [[131, 32], [140, 35], [142, 40], [145, 44], [141, 45], [139, 38], [133, 35]],
    [[95, 5], [104, -2], [106, -6], [101, -3]],
    [[106, -6], [114, -7], [114, -8.5], [106, -7.5]],
    [[131, -1], [141, -3], [150, -10], [141, -9], [135, -5]],
    [[114, -22], [122, -18], [130, -12], [136, -12], [140, -17], [142, -11], [146, -19], [153, -26], [150, -37], [144, -39], [138, -35], [131, -31], [124, -33], [115, -34]],
    [[173, -35], [178, -38], [174, -41], [171, -46], [167, -46], [172, -41]],
    [[-80, 73], [-68, 70], [-62, 66], [-72, 63], [-78, 68]],
    [[-180, -78], [-150, -76], [-110, -73], [-75, -72], [-60, -64], [-58, -66], [-62, -75], [-30, -77], [-10, -70], [40, -68], [90, -66], [140, -66], [165, -71], [180, -78], [180, -90], [-180, -90]]
  ],
  // Islas y lagos: [longitud, latitud, ancho, alto]
  isles: [[-19, 65, 4, 1.7], [-8, 53, 1.8, 2], [114, 1, 4.6, 4.4], [121, -2, 1.7, 3.6], [122, 12, 2, 5.5], [-79, 22, 4.2, 0.9], [-71, 19, 2.4, 1], [81, 7.5, 1, 1.7], [-110, 73, 9, 3], [-86, 79, 9, 3.5], [55, 74, 3, 3.4], [146.5, -42, 1.7, 1.5], [-59, -51.7, 1.9, 0.8], [-68, -54, 2.2, 0.9]],
  lakes: [[34, 43, 5.5, 2], [51, 42, 2.2, 4.6], [-86, 45, 3.4, 2.2], [32.5, -1, 1.5, 1.4]],
  // Cordilleras: recorrido y fuerza
  peaks: [
    [[-72, 9], [-77, 0], [-77, -10], [-69, -17], [-67, -25], [-70, -33], [-71, -42], [-73, -50]],
    [[-150, 62], [-130, 58], [-118, 50], [-110, 42], [-106, 34], [-102, 24], [-97, 18]],
    [[70, 36], [78, 33], [86, 29], [95, 29], [102, 28]],
    [[75, 40], [88, 43], [100, 50], [115, 54]],
    [[6, 45], [11, 47], [16, 47]],
    [[38, 9], [37, 0], [33, -10], [30, -28]],
    [[44, 40], [50, 33], [56, 29]],
    [[59, 66], [59, 52]],
    [[148, -37], [151, -30], [145, -18]],
    [[7, 61], [14, 67]],
    [[-6, 32], [5, 35]]
  ],
  // Desiertos: [longitud, latitud, ancho, alto]
  sands: [[0, 23, 18, 7.5], [20, 23, 15, 7.5], [46, 23, 9, 8], [60, 32, 8, 5], [66, 41, 9, 4], [102, 42, 12, 4.5], [84, 39, 8, 3], [72, 27, 4, 3.5], [132, -25, 13, 6.5], [20, -24, 6, 5], [-112, 35, 6, 6], [-104, 28, 4, 4], [-69, -24, 2.5, 6], [-68, -44, 4, 6]]
};
// rojo: tierra. verde: montañas. azul: desierto
const terraMap = () =>
  cached('terra', () => {
    const [width, height] = [1024, 512];
    const layer = (blur, draw) => {
      const canvas = Object.assign(document.createElement('canvas'), { width, height });
      const ctx = canvas.getContext('2d');
      ctx.fillStyle = '#000';
      ctx.fillRect(0, 0, width, height);
      ctx.scale(width / 360, height / 180);
      ctx.translate(180, 90);
      ctx.scale(1, -1);
      ctx.fillStyle = ctx.strokeStyle = '#fff';
      ctx.lineCap = ctx.lineJoin = 'round';
      draw(ctx);
      // Sin ctx.filter, que Safari no tiene: se achica y se vuelve a agrandar
      const small = Object.assign(document.createElement('canvas'), { width: width / blur, height: height / blur });
      const soft = small.getContext('2d');
      soft.imageSmoothingQuality = 'high';
      soft.drawImage(canvas, 0, 0, small.width, small.height);
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.imageSmoothingQuality = 'high';
      ctx.drawImage(small, 0, 0, width, height);
      return ctx.getImageData(0, 0, width, height).data;
    };
    const line = (ctx, points) => {
      ctx.beginPath();
      points.forEach(([x, y], i) => ctx[i ? 'lineTo' : 'moveTo'](x, y));
    };
    const ovals = (ctx, list) =>
      list.forEach(([x, y, w, h]) => {
        ctx.beginPath();
        ctx.ellipse(x, y, w, h, 0, 0, 7);
        ctx.fill();
      });
    const land = layer(4, (ctx) => {
      TERRA.land.forEach((points) => {
        line(ctx, points);
        ctx.fill();
      });
      ovals(ctx, TERRA.isles);
      ctx.fillStyle = '#000';
      ovals(ctx, TERRA.lakes);
    });
    const peaks = layer(8, (ctx) => {
      ctx.lineWidth = 5;
      TERRA.peaks.forEach((points) => {
        line(ctx, points);
        ctx.stroke();
      });
    });
    const sands = layer(16, (ctx) => ovals(ctx, TERRA.sands));
    return paint(width, height, (ctx) => {
      const image = ctx.createImageData(width, height);
      for (let i = 0; i < image.data.length; i += 4) image.data.set([land[i], peaks[i], sands[i], 255], i);
      ctx.putImageData(image, 0, 0);
    });
  });

// ---------- Las pasadas ----------
const SPHERE_GLSL = `
  #define PI 3.14159265
  vec3 onSphere(vec2 uv) {
    float a = uv.x * 2.0 * PI, b = (uv.y - 0.5) * PI;
    return vec3(-cos(a) * cos(b), sin(b), sin(a) * cos(b));
  }
  float pack_(vec4 t) { return t.r + t.g / 255.0; }`;
// Relieve. rg: altura, b: luz propia, a: dato de cada tipo (agua, calor, tono)
const RELIEF_GLSL = `${SPHERE_GLSL}
  uniform float seed; uniform sampler2D terra;
  float ridge(float v) { return 1.0 - abs(v * 2.0 - 1.0); }
  // Cráteres: cuenco, borde levantado y material alrededor. share: cuántos hay. Devuelve altura y, aparte, lo claro de los más nuevos
  vec2 craters(vec3 p, float scale, float share) {
    vec3 cell = floor(p * scale), f = fract(p * scale);
    vec2 sum = vec2(0.0);
    for (int x = -1; x <= 1; x++) for (int y = -1; y <= 1; y++) for (int z = -1; z <= 1; z++) {
      vec3 g = vec3(float(x), float(y), float(z));
      vec3 at = cell + g;
      if (hash(at + 53.3) > share) continue;
      vec3 h = vec3(hash(at + 3.1), hash(at + 17.7), hash(at + 29.3));
      float size = 0.14 + 0.34 * pow(hash(at + 41.9), 2.0);
      vec3 away = g + h - f;
      float d = length(away) / size;
      float bowl = d < 1.0 ? -1.0 + 1.25 * d * d * d : 0.25 * exp(-(d - 1.0) * 5.0);
      bowl += 0.34 * exp(-d * d * 22.0) * step(0.3, size); // pico del centro
      sum.x += bowl * smoothstep(2.2, 1.6, d) * (0.4 + size * 1.6);
      float fresh = step(0.72, hash(at + 71.7));
      sum.y += fresh * smoothstep(2.3, 0.9, d) * (0.45 + 0.55 * noise(normalize(away) * 7.0 + at));
    }
    return sum;
  }
  // Gira lo que está cerca de un punto, como un remolino
  vec3 whirl(vec3 n, vec3 eye, float size, float turn) {
    float d = length(n - eye) / size;
    float a = turn * exp(-d * d * 1.6);
    return n * cos(a) + cross(eye, n) * sin(a) + eye * dot(eye, n) * (1.0 - cos(a));
  }
  vec3 stormAt(float i) {
    float a = hash(vec3(seed, i, 3.0)) * 6.28, y = (hash(vec3(seed, i, 9.0)) - 0.5) * 1.1;
    return normalize(vec3(cos(a), y, sin(a)));
  }
  void main() {
    vec3 n = onSphere(vUv);
    vec3 p = n * 2.2 + seed;
    vec3 warp = vec3(fbm(p), fbm(p + 9.0), fbm(p + 19.0)) - 0.5;
    float h = 0.5, light = 0.0, own = 0.0;
    #if KIND == 0
      float plains = smoothstep(0.42, 0.58, fbm(n * 1.3 + seed + warp));
      vec2 big = craters(n + seed, 1.9, 0.55), mid = craters(n + seed + 5.0, 4.5, 0.7), small = craters(n + seed + 11.0, 11.0, 0.75);
      h = 0.36 + 0.24 * plains + (fbm(p * 2.6 + warp) - 0.5) * 0.24;
      h += big.x * 0.24 + mid.x * 0.15 * (0.4 + 0.6 * plains) + small.x * 0.07;
      own = clamp(0.25 + 0.3 * plains + big.y * 0.4 + mid.y * 0.45 + small.y * 0.25, 0.0, 1.0);
    #elif KIND == 1
      float veins = ridge(fbm(p * 1.5 + warp * 2.2));
      float thin = ridge(fbm(p * 4.2 + warp * 2.5));
      float basin = smoothstep(0.42, 0.32, fbm(n * 1.5 + seed * 1.7 + warp * 0.8));
      float crust = fbm(p * 5.0);
      float heat = 0.9 * pow(smoothstep(0.84, 1.0, veins), 1.8) + 0.45 * smoothstep(0.93, 1.0, thin) * smoothstep(0.55, 0.85, veins);
      heat += basin * pow(smoothstep(0.60, 0.36, crust), 1.5) * 0.8;
      light = clamp(heat, 0.0, 1.0);
      h = 0.34 + 0.34 * fbm(p * 2.0 + warp) + 0.22 * crust - 0.34 * smoothstep(0.66, 1.0, veins) - 0.20 * basin;
      vec2 cones = craters(n + seed, 3.2, 0.35);
      h += cones.x * 0.14;
      own = clamp(heat * 0.6 + 0.4 * smoothstep(0.55, 1.0, veins), 0.0, 1.0);
    #elif KIND == 2
      float cracks = smoothstep(0.90, 0.995, ridge(fbm(p * 2.2 + warp * 0.9)));
      float fine = smoothstep(0.92, 1.0, ridge(fbm(p * 6.0 + warp * 1.4)));
      float plates = fbm(p * 1.3 + warp * 2.0);
      h = 0.40 + 0.42 * plates + 0.20 * (fbm(p * 7.0) - 0.5) - 0.34 * cracks - 0.14 * fine;
      h += 0.16 * pow(ridge(fbm(p * 2.2 + warp * 0.9 + 0.02)), 8.0); // el hielo empujado a los lados de cada grieta
      h += craters(n + seed, 3.6, 0.3).x * 0.10;
      own = clamp(cracks + 0.5 * fine, 0.0, 1.0);
    #elif KIND == 3
      vec3 w = n;
      for (int i = 0; i < 5; i++) {
        vec3 eye = stormAt(float(i));
        w = whirl(w, eye, i == 0 ? 0.42 : 0.16 + 0.05 * float(i), i == 0 ? 4.2 : 3.0);
      }
      vec3 q = w * vec3(1.6, 7.0, 1.6) + seed;
      vec3 curl = vec3(fbm(q), fbm(q + 7.0), fbm(q * 2.1 + 3.0)) - 0.5;
      float lat = w.y + curl.x * 0.13 + curl.z * 0.05;
      float bands = 0.5 + 0.26 * sin(lat * 13.0 + seed) + 0.17 * sin(lat * 29.0 + 1.7) + 0.09 * sin(lat * 61.0);
      float strands = fbm(vec3(w.x * 3.0, lat * 34.0, w.z * 3.0) + curl * 2.4);
      h = bands * 0.74 + strands * 0.44 - 0.10;
      float d = length(n - stormAt(0.0)) / 0.27;
      own = smoothstep(1.15, 0.55, d); // la gran tormenta
      h = mix(h, 0.42 + 0.5 * strands + 0.2 * sin(d * 16.0), own * 0.75);
      light = smoothstep(0.90, 1.0, ridge(fbm(p * 3.0 + warp * 3.0))) * smoothstep(0.56, 0.70, fbm(p * 1.4 + 40.0)) * 0.5; // relámpagos
    #elif KIND == 4
      float base = fbm(p + warp * 1.6);
      float canyon = smoothstep(0.80, 1.0, ridge(fbm(p * 1.5 + warp * 1.2 + 31.0))) * smoothstep(0.40, 0.55, base);
      float steps = floor(base * 9.0) / 9.0 + smoothstep(0.0, 0.25, fract(base * 9.0)) / 9.0; // mesetas
      float sea = smoothstep(0.50, 0.40, base); // mares de arena
      vec3 wind = p * 1.0 + warp * 1.2;
      float dunes = ridge(fract((dot(wind, vec3(2.0, 9.0, 1.0)) + fbm(p * 3.0) * 2.4) * 1.9));
      h = mix(steps * 0.95, base * 0.9, 0.45) + sea * (dunes - 0.5) * 0.10 - canyon * 0.30 + (fbm(p * 8.0) - 0.5) * 0.12 + 0.06;
      h += craters(n + seed, 3.0, 0.22).x * 0.10 * (1.0 - sea);
      own = clamp(sea * 0.7 * (0.6 + 0.8 * dunes) + canyon, 0.0, 1.0);
    #elif KIND == 5
      vec2 caps = craters(n + seed, 2.6, 0.75), buds = craters(n + seed + 5.0, 7.0, 0.8);
      float roots = smoothstep(0.84, 1.0, ridge(fbm(p * 2.4 + warp * 2.4)));
      float big = max(0.0, -caps.x), small = max(0.0, -buds.x);
      h = 0.30 + 0.34 * fbm(p + warp * 1.6) + big * 0.42 + small * 0.26 + roots * 0.10 + (fbm(p * 7.0) - 0.5) * 0.14;
      float woods = smoothstep(0.42, 0.56, fbm(p * 1.3 + 4.0));
      light = clamp(pow(smoothstep(0.16, 0.95, small), 1.4) * woods + roots * smoothstep(0.50, 0.66, fbm(p * 1.8 + 9.0)) * 0.55, 0.0, 1.0);
      own = clamp(big * 1.3 + small, 0.0, 1.0);
    #elif KIND == 6
      float base = fbm(p + warp * 1.7);
      float hills = pow(ridge(fbm(p * 3.0 + warp * 1.5)), 2.0);
      float shore = base + (fbm(p * 5.0) - 0.5) * 0.10;
      float land = smoothstep(0.515, 0.53, shore);
      h = mix(0.20 + shore * 0.52, 0.50 + (shore - 0.52) * 1.5 + hills * 0.30 * smoothstep(0.52, 0.64, shore), land);
      light = step(0.80, noise(n * 90.0)) * land * smoothstep(0.5, 0.62, fbm(p * 2.0));
      own = 1.0 - land;
    #elif KIND == 7
      float base = fbm(p + warp * 1.5);
      float city = smoothstep(0.47, 0.56, fbm(p * 1.3 + 30.0));
      vec2 at = vec2(vUv.x * 48.0, vUv.y * 24.0);
      vec2 block = floor(at), in_ = abs(fract(at) - 0.5);
      // Una cuadra sí y otra no: patios, torres bajas y avenidas
      float tall = hash(vec3(block, seed));
      float street = smoothstep(0.40, 0.45, max(in_.x, in_.y));
      vec2 inner = abs(fract(at * 3.0) - 0.5);
      float lanes = smoothstep(0.38, 0.44, max(inner.x, inner.y));
      float worn = smoothstep(0.36, 0.52, fbm(p * 4.0 + 8.0)); // lo que no se derrumbó
      city *= worn * smoothstep(1.25, 1.0, abs(vUv.y - 0.5) * PI);
      float grand = smoothstep(0.47, 0.485, max(in_.x, in_.y)) * step(0.35, hash(vec3(floor(at * 0.5), seed + 3.0)));
      h = 0.16 + base * 0.72 + craters(n + seed, 4.0, 0.5).x * 0.12 * (1.0 - city) + (fbm(p * 7.0) - 0.5) * 0.16;
      h += city * ((tall - 0.35) * 0.20 * (1.0 - street) - street * 0.10 - lanes * 0.05 * (1.0 - street));
      light = city * (grand * step(0.38, noise(n * 9.0)) + 0.5 * lanes * (1.0 - street) * step(0.80, tall) * step(0.5, noise(n * 40.0)));
      own = city * 0.8;
    #else
      // Como la Tierra: los continentes vienen dibujados y el ruido les pone la costa, las sierras y los valles
      vec2 shift = (vec2(fbm(n * 9.0), fbm(n * 9.0 + 5.0)) - 0.5) * vec2(0.022, 0.030);
      vec3 mark = texture2D(terra, vUv + shift).rgb;
      float rough = fbm(n * 14.0 + 3.0) - 0.5;
      float shore = mark.r + rough * 0.42;
      float land = smoothstep(0.47, 0.53, shore);
      float hills = pow(ridge(fbm(n * 11.0 + warp * 1.2)), 2.2);
      float sea = 0.10 + 0.34 * smoothstep(0.0, 0.5, mark.r + rough * 0.25) + 0.05 * fbm(n * 6.0);
      float ground = 0.52 + 0.10 * fbm(n * 7.0) + hills * (0.06 + 0.34 * mark.g) + mark.g * 0.08;
      h = mix(sea, ground, land);
      float ice = smoothstep(0.90, 0.95, abs(n.y) + rough * 0.14);
      h = mix(h, 0.60 + 0.10 * fbm(n * 9.0), ice);
      land = max(land, ice);
      // Ciudades: en la costa y en los valles templados, agrupadas
      float crowd = smoothstep(0.50, 0.70, fbm(n * 5.0 + 21.0)) * smoothstep(1.0, 0.75, abs(n.y) * 1.25) * (1.0 - mark.b * 0.85) * (1.0 - mark.g);
      float coast = smoothstep(0.98, 0.55, mark.r);
      float dots = pow(noise(n * 130.0), 5.0) * 3.2 + pow(noise(n * 60.0), 6.0) * 2.0;
      light = clamp(land * dots * (crowd * 0.75 + coast * 0.45 + 0.03) * (1.0 - mark.b * 0.6), 0.0, 1.0);
      own = 1.0 - land;
    #endif
    h = clamp(h, 0.0, 0.999);
    float fine_ = fract(h * 255.0);
    gl_FragColor = vec4(h - fine_ / 255.0, fine_, clamp(light, 0.0, 1.0), clamp(own, 0.0, 1.0));
  }`;
// Colores. rgb: color, a: luz propia
const PAINT_GLSL = `${SPHERE_GLSL}
  uniform float seed; uniform sampler2D relief, terra; uniform vec2 texel; uniform vec3 low, mid, high;
  float heightAt(vec2 shift) { return pack_(texture2D(relief, vUv + shift * texel)); }
  void main() {
    vec3 n = onSphere(vUv);
    vec4 own = texture2D(relief, vUv);
    float h = pack_(own);
    // Lo hundido junta sombra y las crestas quedan gastadas
    float around = 0.0;
    for (int i = 0; i < 8; i++) {
      float a = float(i) * 0.7854;
      vec2 way = vec2(cos(a), sin(a));
      around += heightAt(way * 3.0) + heightAt(way * 8.0);
    }
    float bump = h - around / 16.0;
    float tone = fbm(n * 3.1 + seed * 1.3) - 0.5;
    vec3 color;
    #if KIND == 8
      vec3 mark = texture2D(terra, vUv + (vec2(fbm(n * 9.0), fbm(n * 9.0 + 5.0)) - 0.5) * vec2(0.022, 0.030)).rgb;
      float cold = abs(n.y) + tone * 0.16 + (fbm(n * 16.0) - 0.5) * 0.10;
      vec3 deep = mix(low, mid, smoothstep(0.10, 0.44, h));
      deep = mix(deep, vec3(0.10, 0.62, 0.66), smoothstep(0.38, 0.47, h) * 0.5 * smoothstep(0.75, 0.45, abs(n.y)));
      float wet = smoothstep(0.34, 0.05, abs(n.y + tone * 0.2)) + smoothstep(0.12, 0.0, abs(abs(n.y) - 0.70)) * 0.25;
      vec3 soil = mix(vec3(0.44, 0.42, 0.20), high, clamp(0.55 + tone * 1.6, 0.0, 1.0)); // praderas
      soil = mix(soil, vec3(0.05, 0.25, 0.09), clamp(wet * (0.9 + tone), 0.0, 1.0) * 0.9); // selva
      soil = mix(soil, vec3(0.82, 0.63, 0.36) * (1.0 + tone * 0.5), smoothstep(0.18, 0.62, mark.b + tone * 0.35)); // desierto
      soil = mix(soil, vec3(0.10, 0.25, 0.14), smoothstep(0.66, 0.76, cold) * 0.75); // bosque frío
      soil = mix(soil, vec3(0.42, 0.33, 0.25), smoothstep(0.66, 0.80, h)); // roca
      soil = mix(soil, vec3(0.95, 0.97, 1.0), smoothstep(0.86, 0.97, h + cold * 0.10)); // nieve
      color = mix(soil, deep, own.a);
      color = mix(color, vec3(0.90, 0.95, 1.0), smoothstep(0.91, 0.955, cold + (1.0 - own.a) * 0.035 + step(n.y, 0.0) * (1.0 - own.a) * 0.03)); // casquetes
      color *= 1.0 + clamp(bump * 3.0, -0.35, 0.3) * (1.0 - own.a);
    #else
      color = mix(low, mid, smoothstep(0.20, 0.48, h));
      color = mix(color, high, smoothstep(0.46, 0.80, h));
      #if KIND == 0
        color = mix(mix(low, mid, 0.55 + tone), mix(mid, high, 0.5 + tone), own.a) * (0.85 + 0.6 * h);
        color = mix(color, high * 1.15, smoothstep(0.48, 0.9, own.a) * 0.8);
      #elif KIND == 1
        color = mix(color, low * 0.6, own.a * 0.7);
      #elif KIND == 2
        color = mix(mix(mix(low, mid, 0.72), high, smoothstep(0.36, 0.74, h + tone * 0.25)), low, own.a * 0.85);
        color = mix(color, high, smoothstep(0.72, 0.9, abs(n.y) + tone * 0.3) * 0.7);
      #elif KIND == 3
        vec3 spot = mix(high, mix(low, mid, 0.3).brg, 0.45);
        color = mix(color, mix(spot * 0.7, high, smoothstep(0.35, 0.8, h)), own.a * 0.8);
        color = mix(color, mix(low, mid, 0.5), smoothstep(0.74, 0.98, abs(n.y)) * 0.6);
      #elif KIND == 4
        color = mix(color, mix(mid, high, 0.75), own.a * 0.45 * step(0.3, h));
        color *= 1.0 + 0.12 * sin(h * 70.0 + tone * 3.0) * (1.0 - own.a); // capas de piedra
        color = mix(color, mix(high, vec3(1.0), 0.5), smoothstep(0.93, 0.97, abs(n.y) + tone * 0.12) * 0.7);
      #elif KIND == 5
        color = mix(color, mix(high, mid, 0.25) * 1.05, own.a * 0.55);
      #elif KIND == 6
        vec3 sea = mix(low, mid, smoothstep(0.28, 0.48, h));
        sea = mix(sea, mix(mid, high, 0.35) * 1.25, smoothstep(0.455, 0.475, h));
        vec3 ground = mix(mix(mid, high, 0.55) * 0.75, high, smoothstep(0.50, 0.66, h + tone * 0.2));
        ground = mix(ground, mix(high, vec3(1.0), 0.45), smoothstep(0.74, 0.92, h));
        color = mix(ground, sea, own.a);
      #elif KIND == 7
        color = mix(color, mix(mid, high, 0.35) * 0.82, own.a * 0.6);
      #endif
      color *= 1.0 + tone * 0.35;
      color *= 1.0 + clamp(bump * (KIND == 3 ? 0.6 : 3.4), -0.45, 0.40) * (KIND == 6 ? 1.0 - own.a : 1.0);
    #endif
    gl_FragColor = vec4(clamp(color, 0.0, 1.0), own.b);
  }`;
// Forma. rg: pendiente hacia el este y el norte, b: cuánto refleja, a: nubes
const SHAPE_GLSL = `${SPHERE_GLSL}
  uniform float seed, depth; uniform sampler2D relief; uniform vec2 texel;
  float heightAt(vec2 shift) {
    vec4 t = texture2D(relief, vUv + shift * texel);
    float h = pack_(t);
    #if KIND == 6 || KIND == 8
      h = mix(h, 0.5, t.a); // el agua es lisa
    #endif
    return h;
  }
  void main() {
    vec3 n = onSphere(vUv);
    float flat_ = max(0.12, cos((vUv.y - 0.5) * PI));
    // Dos distancias: el detalle y la forma grande
    vec2 slope = vec2(heightAt(vec2(1.0, 0.0)) - heightAt(vec2(-1.0, 0.0)), heightAt(vec2(0.0, 1.0)) - heightAt(vec2(0.0, -1.0))) * 0.5;
    slope += vec2(heightAt(vec2(3.0, 0.0)) - heightAt(vec2(-3.0, 0.0)), heightAt(vec2(0.0, 3.0)) - heightAt(vec2(0.0, -3.0))) / 6.0;
    slope *= 0.5 / texel.y / PI * vec2(1.0 / flat_, 1.0);
    slope *= depth;
    vec4 own = texture2D(relief, vUv);
    float gloss = 0.0, clouds = 0.0;
    #if KIND == 1
      gloss = 0.35;
    #elif KIND == 2
      gloss = 0.55 + 0.35 * own.a;
    #elif KIND == 6 || KIND == 8
      gloss = own.a;
    #elif KIND == 7
      gloss = 0.25 + own.a * 0.35;
    #endif
    #if KIND == 2 || KIND == 4 || KIND == 5 || KIND == 6 || KIND == 8
      // Frentes que se enroscan y grumos sueltos. Más hacia los polos y el ecuador, como en la Tierra
      vec3 q = n * 1.9 + seed * 2.0;
      vec3 pull = vec3(fbm(q), fbm(q + 5.0), fbm(q + 11.0)) - 0.5;
      q = n * vec3(2.0, 3.1, 2.0) + pull * 2.1 + seed;
      pull = vec3(fbm(q * 1.4), fbm(q * 1.4 + 5.0), fbm(q * 1.4 + 11.0)) - 0.5;
      float front = fbm(q * 1.2 + pull * 1.9);
      float belts = 0.05 * cos(abs(n.y) * 9.5);
      clouds = smoothstep(KIND == 8 ? 0.455 : 0.50, KIND == 8 ? 0.68 : 0.74, front + belts + (fbm(n * 15.0 + pull * 3.0) - 0.5) * 0.30);
    #endif
    gl_FragColor = vec4(clamp(0.5 + 0.5 * -slope, 0.0, 1.0), gloss, clouds);
  }`;
// Cuánto sobresale el relieve de cada tipo
const PLANET_DEPTH = [0.085, 0.06, 0.05, 0.012, 0.06, 0.07, 0.07, 0.05, 0.075];

// ---------- Planeta ----------
const PLANET_SURFACE = `precision highp float;
  varying vec2 vUv; varying vec3 normal_; varying vec3 world; varying vec3 local; varying vec3 east_;
  uniform sampler2D map, shape, clouds; uniform vec3 glow, air, grain, pole; uniform vec2 rings;
  uniform float cover, time, eye, radius;
  uniform vec3 suns[3]; uniform vec3 tints[3];
  // Proyecta las nubes desde los tres ejes, sin costuras ni polos
  float wrapped(vec3 p) {
    vec3 w = abs(local) * abs(local) * abs(local);
    vec3 s = vec3(texture2D(clouds, p.yz).r, texture2D(clouds, p.zx + 0.3).r, texture2D(clouds, p.xy + 0.6).r);
    return dot(s, w) / (w.x + w.y + w.z);
  }
  void main() {
    vec3 n0 = normalize(normal_);
    vec3 east = normalize(east_ + 1e-5), north = cross(n0, east);
    vec3 toEye = eye > 0.5 ? normalize(cameraPosition - world) : vec3(0.0, 0.7071, 0.7071); // desde arriba la cámara mira a 45 grados
    float detail = wrapped(local * grain) * 0.55 + wrapped(local * grain * 4.3 + 0.2) * 0.45 - 0.5;
    #if KIND == 3
      // Las bandas corren a distinta velocidad: dos copias corridas que se turnan
      float wind = sin(local.y * 13.0) * 0.5 + sin(local.y * 31.0) * 0.3;
      float age = fract(time * 0.02);
      vec2 blow = vec2(wind * 0.035, 0.0);
      float turn_ = abs(age * 2.0 - 1.0);
      vec4 surface = mix(texture2D(map, vUv + blow * (age - 0.5)), texture2D(map, vUv + blow * (fract(age + 0.5) - 0.5)), turn_);
      vec4 form = texture2D(shape, vUv + blow * (turn_ > 0.5 ? fract(age + 0.5) - 0.5 : age - 0.5));
    #else
      vec4 surface = texture2D(map, vUv);
      vec4 form = texture2D(shape, vUv);
    #endif
    vec2 slope = (form.rg - 0.5) * 2.0;
    vec3 n = normalize(n0 + (east * slope.x + north * slope.y) * 1.6);
    vec3 day = vec3(0.0), shine = vec3(0.0), veil = vec3(0.0), sunward = vec3(0.0);
    float total = 0.0, low = 0.0;
    for (int i = 0; i < 3; i++) total += suns[i].z / (1.0 + dot(suns[i].xy - world.xz, suns[i].xy - world.xz));
    for (int i = 0; i < 3; i++) {
      vec2 away = suns[i].xy - world.xz;
      float share = suns[i].z / (1.0 + dot(away, away)) / max(total, 1e-9);
      // El sol está en el mismo plano que las naves. Se lo sube un poco: si no, desde arriba se vería solo media cara
      vec3 toSun = normalize(normalize(vec3(away.x, 0.001, away.y)) + vec3(0.0, 0.78, 0.42));
      vec3 tint = mix(vec3(1.0), tints[i], 0.4);
      float smooth_ = dot(n0, toSun), bumpy = dot(n, toSun);
      float open = smoothstep(-0.16, 0.14, smooth_);
      float shade = 1.0;
      #ifdef RINGS
        // La sombra de los anillos
        vec3 from = n0 * radius;
        float reach = -dot(from, pole) / dot(toSun, pole);
        float far = length(from + toSun * reach) / radius;
        shade = 1.0 - 0.6 * step(0.0, reach) * smoothstep(rings.x, rings.x + 0.05, far) * smoothstep(rings.y, rings.y - 0.05, far) * (0.55 + 0.45 * sin(far * 42.0));
      #endif
      day += clamp(smoothstep(-0.16, 0.95, smooth_) * 0.35 + max(0.0, bumpy) * 0.85, 0.0, 1.25) * open * share * tint * shade;
      veil += smoothstep(-0.14, 0.9, smooth_) * share * tint * shade;
      float mirror = max(0.0, dot(normalize(n0 * 0.35 + n * 0.65), normalize(toSun + toEye)));
      shine += (pow(mirror, 90.0) * 0.9 + pow(mirror, 14.0) * 0.20) * open * share * tint;
      low += share * smoothstep(0.34, 0.0, abs(smooth_ - 0.04));
      sunward += toSun * share;
    }
    float lit = max(veil.r, max(veil.g, veil.b));
    vec3 ground = surface.rgb * (1.0 + detail * GRAIN);
    float mist = 0.0;
    #ifdef CLOUDS
      vec2 drift = vec2(time * 0.0006, 0.0);
      float torn = detail * 0.9;
      mist = clamp(texture2D(shape, vUv + drift).a * (1.0 + torn) + torn * 0.15, 0.0, 1.0) * cover;
      // Su sombra cae del lado contrario al sol
      vec2 toward = vec2(dot(sunward, east), dot(sunward, north)) * vec2(0.5, 1.0) * 0.011;
      float under = texture2D(shape, vUv + drift + toward).a * cover;
      ground *= 1.0 - 0.5 * under * (1.0 - mist);
    #endif
    vec3 color = ground * ((KIND == 8 ? 0.06 : 0.11) + 0.08 * air + (KIND == 8 ? 1.4 : 1.15) * day);
    color += shine * form.b * mix(vec3(1.0), air, 0.35) * (1.0 - mist);
    float night = smoothstep(0.42, 0.10, lit);
    #if KIND == 1
      // La lava respira: lo más caliente llega al amarillo
      float heat = surface.a * (0.72 + 0.75 * wrapped(local * 0.5 + vec3(time * 0.012, 0.0, time * 0.008)));
      color += glow * heat * 1.15 + mix(glow, vec3(1.0, 0.95, 0.75), 0.5) * pow(heat, 5.0) * 0.45;
    #elif KIND == 3
      color += glow * surface.a * pow(max(0.0, sin(time * 2.2 + floor(local.x * 5.0) * 2.1 + floor(local.y * 6.0) * 4.7)), 18.0) * (0.25 + 1.2 * night);
    #elif KIND == 8
      color += glow * surface.a * (1.0 - mist * 0.8) * night * 1.5;
    #else
      color += glow * surface.a * (1.0 - mist) * (0.45 + 0.85 * night);
    #endif
    #ifdef CLOUDS
      vec3 puff = mix(air, vec3(1.0), KIND == 8 ? 0.92 : 0.55);
      color = mix(color, puff * (0.05 + 0.06 * air + (KIND == 8 ? 1.35 : 1.05) * veil * (0.85 + 0.4 * detail)), mist * 0.9);
    #endif
    // Atardecer en el límite de la noche, y el aire que se junta en el borde
    color *= mix(vec3(1.0), vec3(1.22, 0.86, 0.66), low * 0.55);
    float edge = 1.0 - max(dot(n0, toEye), 0.0);
    color = mix(color, air * (0.10 + 0.95 * lit), pow(edge, 2.2) * 0.55);
    color += air * pow(edge, 5.0) * (0.10 + 0.95 * lit);
    gl_FragColor = vec4(color, 1.0);
  }`;
function createPlanetMesh(name, radius, clouds) {
  const { kind, colors, glow, air, rings, face = 0 } = PLANET_LOOKS[name];
  const seed = [...name].reduce((sum, letter) => sum + letter.charCodeAt(0), 0) % 97;
  const width = window.innerWidth * Math.min(window.devicePixelRatio, 2) > 1100 ? 2048 : 1024;
  const head = `\n#define KIND ${kind}\n`;
  const terra = kind === 8 ? terraMap() : null;
  const shared = { seed, terra, texel: new THREE.Vector2(1 / width, 2 / width), depth: PLANET_DEPTH[kind] };
  const [map, shape] = Baker.bakeFrom(width, width / 2, { fragment: head + RELIEF_GLSL, uniforms: shared }, [
    { fragment: head + PAINT_GLSL, uniforms: { ...shared, low: color3(colors[0]), mid: color3(colors[1]), high: color3(colors[2]) } },
    { fragment: head + SHAPE_GLSL, uniforms: shared }
  ]);
  const cover = PLANET_CLOUDS[kind] || 0;
  const uniforms = {
    map: { value: map.texture },
    shape: { value: shape.texture },
    glow: { value: color3(glow) },
    air: { value: color3(air) },
    clouds: { value: clouds },
    cover: { value: cover },
    radius: { value: radius },
    rings: { value: new THREE.Vector2(...(rings ?? [0, 0])) },
    pole: { value: new THREE.Vector3(0, 1, 0) },
    // El detalle fino se repite más en los planetas grandes. En los gaseosos va en bandas
    grain: { value: kind === 3 ? new THREE.Vector3(0.25, 1.6, 0.25) : new THREE.Vector3().setScalar(radius * 0.016) },
    time: { value: Math.random() * 100 },
    eye: EYE,
    ...SUNLIGHT
  };
  const mesh = new THREE.Mesh(
    new THREE.SphereGeometry(radius, 96, 64),
    new THREE.ShaderMaterial({
      uniforms,
      defines: { KIND: kind, GRAIN: kind === 8 ? '0.55' : '0.95', ...(cover && { CLOUDS: 1 }), ...(rings && { RINGS: 1 }) },
      transparent: true, // solo para dibujarse después de las áreas del piso
      vertexShader: PLANET_VERTEX,
      fragmentShader: PLANET_SURFACE
    })
  );
  mesh.renderOrder = -400;
  // El eje va hacia arriba en la pantalla, un poco inclinado, y el giro es alrededor de él
  mesh.rotation.order = 'XZY';
  mesh.rotation.set(-0.5, 0, 0.35);
  uniforms.pole.value.applyEuler(mesh.rotation);
  // Al llegar se ve la longitud face
  const front = new THREE.Vector3(0, Math.SQRT1_2, Math.SQRT1_2).applyQuaternion(mesh.quaternion.clone().invert());
  const at = ((face + 180) / 180) * Math.PI;
  mesh.rotation.y = Math.atan2(front.x, front.z) - Math.atan2(-Math.cos(at), Math.sin(at));
  if (rings) mesh.add(createRings(radius, rings, uniforms, clouds));
  mesh.userData.tick = () => (uniforms.time.value += STEP / 1000);
  mesh.userData.dispose = () => [map, shape].forEach((item) => item.dispose());
  return mesh;
}

// ---------- Anillos ----------
// Un disco fino en el plano del ecuador. Cada punto calcula si el planeta lo tapa o le da sombra: no hace falta partirlo en dos
function createRings(radius, [from, to, color], { radius: size, pole }, clouds) {
  const mesh = new THREE.Mesh(
    new THREE.PlaneGeometry(2, 2).rotateX(-Math.PI / 2),
    new THREE.ShaderMaterial({
      uniforms: { tone: { value: color3(color) }, span: { value: new THREE.Vector2(from, to) }, radius: size, pole, clouds: { value: clouds }, eye: EYE, ...SUNLIGHT },
      transparent: true,
      depthWrite: false,
      side: THREE.DoubleSide,
      vertexShader: `uniform float eye; varying vec2 spot; varying vec3 world; varying vec3 center;
        void main() {
          spot = position.xz * ${to.toFixed(2)};
          center = modelMatrix[3].xyz;
          world = (modelMatrix * vec4(position, 1.0)).xyz;
          gl_Position = projectionMatrix * viewMatrix * vec4(world, 1.0);
          if (eye < 0.5) gl_Position.z = 0.965 * gl_Position.w;
        }`,
      fragmentShader: `precision highp float;
        varying vec2 spot; varying vec3 world; varying vec3 center;
        uniform vec3 tone, pole; uniform vec2 span; uniform float radius, eye; uniform sampler2D clouds;
        uniform vec3 suns[3]; uniform vec3 tints[3];
        // Distancia al centro del planeta de la recta que sale de p, o lejos si va para el otro lado
        float pass(vec3 p, vec3 way) {
          float ahead = -dot(p, way);
          return ahead > 0.0 ? length(p + way * ahead) / radius : 9.0;
        }
        void main() {
          float d = length(spot);
          if (d < span.x || d > span.y) discard;
          vec3 p = world - center;
          vec3 toEye = eye > 0.5 ? normalize(cameraPosition - world) : vec3(0.0, 0.7071, 0.7071);
          float seen = smoothstep(0.992, 1.004, pass(p, toEye));
          if (seen <= 0.0) discard;
          float k = (d - span.x) / (span.y - span.x);
          // Surcos finos y una separación ancha
          float grooves = texture2D(clouds, vec2(k * 0.9, 0.31)).r * 0.6 + texture2D(clouds, vec2(k * 3.7, 0.77)).r * 0.55;
          float body = smoothstep(0.30, 0.78, grooves) * smoothstep(0.0, 0.07, k) * smoothstep(1.0, 0.86, k);
          body *= 1.0 - 0.88 * smoothstep(0.035, 0.02, abs(k - 0.62));
          vec3 light = vec3(0.0);
          for (int i = 0; i < 3; i++) {
            vec2 away = suns[i].xy - center.xz;
            vec3 toSun = normalize(normalize(vec3(away.x, 0.001, away.y)) + vec3(0.0, 0.30, 0.15));
            light += suns[i].z * mix(vec3(1.0), tints[i], 0.4) * smoothstep(0.96, 1.05, pass(p, toSun));
          }
          vec3 color = mix(tone * 0.6, mix(tone, vec3(1.0), 0.4), smoothstep(0.3, 0.75, grooves)) * (0.12 + 1.25 * light);
          gl_FragColor = vec4(color, body * 0.85 * seen);
        }`
    })
  );
  mesh.scale.setScalar(radius * to);
  mesh.renderOrder = -395;
  return mesh;
}

// ---------- Atmósfera ----------
// Resplandor de la atmósfera, por fuera del planeta y más fuerte del lado del sol
// pivot: el punto alrededor del que gira el planeta, donde está su sol
function createAtmosphere(radius, name, center, pivot) {
  const size = radius * 1.24; // delgada: así el planeta se siente grande
  const mesh = new THREE.Mesh(
    facePlane,
    new THREE.ShaderMaterial({
      uniforms: { air: { value: color3(PLANET_LOOKS[name].air) }, center: { value: center }, pivot: { value: pivot }, eye: EYE },
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      vertexShader: PLANET_VERTEX,
      fragmentShader: `precision highp float;
        varying vec2 vUv; varying vec3 world; varying vec3 normal_;
        uniform vec3 air, center, pivot; uniform float eye;
        void main() {
          vec2 p = vUv * 2.0 - 1.0;
          float d = length(p) * 1.24;
          vec2 toSun = normalize(eye > 0.5 ? (viewMatrix * vec4(pivot.x - center.x, 0.0, pivot.z - center.z, 0.0)).xy + 0.001 : vec2(pivot.x - center.x, (center.z - pivot.z) * 0.7071));
          float side = 0.45 + 0.55 * dot(normalize(p + 0.0001), toSun);
          float halo = d < 1.0 ? 1.0 : pow(max(0.0, 1.0 - (d - 1.0) / 0.24), 3.0);
          gl_FragColor = vec4(air * halo * (0.18 + 0.56 * side), 1.0);
        }`
    })
  );
  mesh.scale.setScalar(size);
  mesh.renderOrder = -410;
  mesh.userData.ball = radius;
  turnsToEye(mesh, 'globe');
  return mesh;
}
