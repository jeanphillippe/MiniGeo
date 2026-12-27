/*
 * Quantum Frontier: escenario y efectos
 * Todo se dibuja por código, sin imágenes: nebulosas, estrellas, planetas, soles, objetos, disparos y explosiones.
 * Las naves están en ships.js, que se carga antes.
 * La cámara mira en diagonal: los planos acostados son del piso, los que miran a la cámara (face) son luces.
 * Índice: SYSTEM_LOOKS · Baker (texturas calculadas en la placa) · Backdrop · PLANET_LOOKS, atmósferas y soles ·
 * estación y objetos · disparos y rayos · Particles · íconos de armas
 */

// Colores de cada sistema. nebula: vacío, media, brillo y color secundario. safe y threat: áreas del piso y del mapa
const SYSTEM_LOOKS = {
  helios: {
    sunRadius: 11,
    sun: [0xfff6c8, 0xffb52e, 0xff5a0c],
    light: 0xffc56b,
    nebula: [0x01030c, 0x0b3186, 0x3d8dff, 0x2a1c78],
    safe: 0x2dffc0,
    threat: 0xff4038
  },
  nyx: {
    sunRadius: 8,
    sun: [0xffffff, 0x9fe8ff, 0x2a86e0],
    light: 0x9fe8ff,
    nebula: [0x000602, 0x0d4d12, 0x62c41e, 0x07656e],
    safe: 0x4fd8ff,
    threat: 0xff4038
  },
  keth: {
    sunRadius: 16,
    sun: [0xfff0c0, 0xff7a2a, 0xc4160a],
    light: 0xff9a5c,
    nebula: [0x060001, 0x7d0706, 0xff3020, 0x35082c],
    safe: 0x2dffc0,
    threat: 0xffc02e
  }
};

// ---------- Texturas de ruido, calculadas una vez en la placa de video ----------
const NOISE_GLSL = `
  precision highp float;
  varying vec2 vUv;
  float hash(vec3 p) {
    p = fract(p * 0.1031);
    p += dot(p, p.zyx + 31.32);
    return fract((p.x + p.y) * p.z);
  }
  float noise(vec3 p) {
    vec3 i = floor(p), f = fract(p);
    f = f * f * f * (f * (f * 6.0 - 15.0) + 10.0);
    vec2 e = vec2(0.0, 1.0);
    return mix(
      mix(mix(hash(i), hash(i + e.yxx), f.x), mix(hash(i + e.xyx), hash(i + e.yyx), f.x), f.y),
      mix(mix(hash(i + e.xxy), hash(i + e.yxy), f.x), mix(hash(i + e.xyy), hash(i + 1.0), f.x), f.y), f.z);
  }
  // Ruido que se repite sin costura cada "period" celdas
  float tiled(vec2 p, float period, float seed) {
    vec2 i = floor(p), f = fract(p);
    f = f * f * f * (f * (f * 6.0 - 15.0) + 10.0);
    vec2 a = mod(i, period), b = mod(i + 1.0, period);
    return mix(
      mix(hash(vec3(a, seed)), hash(vec3(b.x, a.y, seed)), f.x),
      mix(hash(vec3(a.x, b.y, seed)), hash(vec3(b, seed)), f.x), f.y);
  }
  float tiledFbm(vec2 p, float period, float seed) {
    float value = 0.0, amplitude = 0.5;
    for (int i = 0; i < 7; i++) {
      value += tiled(p, period, seed + float(i)) * amplitude;
      p *= 2.0; period *= 2.0; amplitude *= 0.53;
    }
    return value;
  }
  float fbm(vec3 p) {
    float value = 0.0, amplitude = 0.5;
    for (int i = 0; i < 6; i++) {
      value += noise(p) * amplitude;
      p = p * 2.03 + 7.1; amplitude *= 0.5;
    }
    return value;
  }`;
const PLAIN_VERTEX = 'varying vec2 vUv; void main() { vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }';

const Baker = {
  renderer: null,
  jobs: new Set(), // se repiten si el navegador pierde el contexto gráfico (pasa en celulares)
  start(renderer) {
    this.renderer = renderer;
    renderer.domElement.addEventListener('webglcontextrestored', () => this.jobs.forEach((job) => job.run()));
  },
  bake(width, height, fragment, uniforms = {}) {
    const target = new THREE.WebGLRenderTarget(width, height, {
      wrapS: THREE.RepeatWrapping,
      wrapT: THREE.RepeatWrapping,
      minFilter: THREE.LinearMipmapLinearFilter,
      generateMipmaps: true,
      depthBuffer: false
    });
    const run = () => {
      const values = Object.fromEntries(Object.entries(uniforms).map(([key, value]) => [key, { value }]));
      const material = new THREE.ShaderMaterial({
        vertexShader: PLAIN_VERTEX,
        fragmentShader: NOISE_GLSL + fragment,
        uniforms: values,
        depthTest: false,
        depthWrite: false
      });
      const quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), material);
      quad.frustumCulled = false;
      const scene = new THREE.Scene();
      scene.add(quad);
      this.renderer.setRenderTarget(target);
      this.renderer.render(scene, new THREE.Camera());
      this.renderer.setRenderTarget(null);
      quad.geometry.dispose();
      material.dispose();
    };
    const job = { run };
    this.jobs.add(job);
    run();
    return {
      texture: target.texture,
      dispose: () => {
        this.jobs.delete(job);
        target.dispose();
      }
    };
  }
};

// ---------- Fondo ----------
class Backdrop {
  constructor(scene) {
    // Una sola textura de nubes para todos los sistemas: r nubes, g filamentos, b manchas grandes
    const size =
      Math.max(window.innerWidth, window.innerHeight) * Math.min(window.devicePixelRatio, 2) > 1100 ? 2048 : 1024;
    this.clouds = Baker.bake(
      size,
      size,
      `void main() {
        vec2 p = vUv * 4.0;
        vec2 warp = vec2(tiledFbm(p, 4.0, 1.0), tiledFbm(p, 4.0, 11.0)) - 0.5;
        vec2 warp2 = vec2(tiledFbm(p + warp * 2.2, 4.0, 21.0), tiledFbm(p + warp * 2.2, 4.0, 31.0)) - 0.5;
        float clouds = tiledFbm(p + warp2 * 2.6, 4.0, 41.0);
        float ridge = 1.0 - abs(tiledFbm(p * 2.0 + warp2 * 3.0, 8.0, 51.0) * 2.0 - 1.0);
        float mask = tiledFbm(p * 0.5 + warp, 2.0, 61.0);
        gl_FragColor = vec4(clouds, pow(ridge, 5.0), mask, 1.0);
      }`
    );
    this.uniforms = {
      map: { value: this.clouds.texture },
      view: { value: new THREE.Vector2() },
      extent: { value: new THREE.Vector2(1, 1) }, // media pantalla, en unidades
      empty: { value: new THREE.Color() },
      mid: { value: new THREE.Color() },
      hot: { value: new THREE.Color() },
      accent: { value: new THREE.Color() }
    };
    this.sky = new THREE.Mesh(
      new THREE.PlaneGeometry(2, 2),
      new THREE.ShaderMaterial({
        uniforms: this.uniforms,
        depthTest: false,
        depthWrite: false,
        vertexShader: `varying vec2 local; uniform vec2 extent;
          void main() { local = position.xy * vec2(1.0, -1.0) * extent; gl_Position = vec4(position.xy, 0.0, 1.0); }`,
        // Dos capas de nubes a distinta profundidad, con vacíos negros entre ellas
        fragmentShader: `precision highp float;
          varying vec2 local;
          uniform sampler2D map;
          uniform vec2 view;
          uniform vec3 empty, mid, hot, accent;
          void main() {
            vec3 far = texture2D(map, (local + view * 0.10) / 260.0).rgb;
            vec3 near = texture2D(map, vec2(local.y, -local.x) / 170.0 + view.yx * vec2(1.0, -1.0) * 0.22 / 170.0 + 0.37).rgb;
            float region = texture2D(map, (local * 0.5 + view * 0.10) / 620.0 + 0.13).b;
            float density = far.r * 1.25 + near.r * 0.55 + near.g * 0.10 - 0.62;
            density *= 0.55 + smoothstep(0.34, 0.62, region) * 0.85;
            vec3 tone = mix(mid, accent, smoothstep(0.44, 0.60, near.b));
            vec3 color = mix(empty, tone, smoothstep(0.12, 0.52, density));
            color = mix(color, hot, smoothstep(0.40, 1.05, density) * 0.70);
            color += hot * far.g * smoothstep(0.3, 0.8, density) * 0.12;
            float grain = fract(sin(dot(gl_FragCoord.xy, vec2(12.9898, 78.233))) * 43758.5453);
            gl_FragColor = vec4(color * 0.82 + (grain - 0.5) / 160.0, 1.0);
          }`
      })
    );
    this.sky.renderOrder = -1000;
    this.sky.frustumCulled = false;
    scene.add(this.sky, this.createStars());
  }
  createStars() {
    const count = 3400;
    const span = 280;
    const position = new Float32Array(count * 3);
    const color = new Float32Array(count * 3);
    const look = new Float32Array(count * 3); // tamaño en píxeles, profundidad, fase del titileo
    const tints = [0xffffff, 0xffffff, 0xcfe2ff, 0xffe9c4, 0xffd0c0].map(color3);
    for (let i = 0; i < count; i++) {
      position.set([Math.random() * span, Math.random() * span, 0], i * 3);
      const big = Math.random() < 0.02;
      const dim = big ? 1 : 0.25 + Math.random() ** 2 * 0.75;
      const tint = tints[Math.floor(Math.random() * tints.length)];
      color.set([tint.r * dim, tint.g * dim, tint.b * dim], i * 3);
      look.set(
        [big ? 9 + Math.random() * 8 : 1.4 + Math.random() * 1.6, 0.06 + Math.random() * 0.3, Math.random() * 6.3],
        i * 3
      );
    }
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.BufferAttribute(position, 3));
    geometry.setAttribute('color', new THREE.BufferAttribute(color, 3));
    geometry.setAttribute('look', new THREE.BufferAttribute(look, 3));
    this.starUniforms = {
      view: this.uniforms.view,
      extent: this.uniforms.extent,
      time: { value: 0 },
      ratio: { value: Math.min(window.devicePixelRatio, 2) }
    };
    const stars = new THREE.Points(
      geometry,
      new THREE.ShaderMaterial({
        uniforms: this.starUniforms,
        transparent: true,
        depthTest: false,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        // Cada estrella se repite alrededor de la cámara: son pocas y nunca se acaban
        vertexShader: `attribute vec3 color; attribute vec3 look;
          uniform vec2 view; uniform vec2 extent; uniform float time; uniform float ratio;
          varying vec3 tint; varying float flare;
          void main() {
            vec2 local = mod(position.xy - view * look.y, ${span}.0) - ${span / 2}.0;
            tint = color * (0.8 + 0.2 * sin(time * 1.5 + look.z));
            flare = step(5.0, look.x);
            gl_PointSize = look.x * ratio;
            gl_Position = vec4(local.x / extent.x, -local.y / extent.y, 0.0, 1.0);
          }`,
        fragmentShader: `precision mediump float;
          varying vec3 tint; varying float flare;
          void main() {
            vec2 p = gl_PointCoord * 2.0 - 1.0;
            float d = length(p);
            float dot_ = smoothstep(1.0, 0.2, d);
            float cross_ = exp(-d * d * 28.0) + 0.22 * max(0.0, 1.0 - d) * (exp(-abs(p.x) * 22.0) + exp(-abs(p.y) * 22.0))
              + 0.10 * pow(max(0.0, 1.0 - d), 2.0);
            gl_FragColor = vec4(tint * mix(dot_, cross_, flare), 1.0);
          }`
      })
    );
    stars.renderOrder = -990;
    stars.frustumCulled = false;
    return stars;
  }
  setSystem({ nebula }) {
    ['empty', 'mid', 'hot', 'accent'].forEach((key, i) => this.uniforms[key].value.setHex(nebula[i]));
  }
  // x, z: lo que mira la cámara. El piso se ve inclinado, así que z avanza menos en la pantalla
  update(x, z, camera) {
    this.uniforms.view.value.set(x, z * Math.SQRT1_2);
    this.uniforms.extent.value.set(camera.right / camera.zoom, camera.top / camera.zoom);
    this.starUniforms.time.value = performance.now() / 1000;
  }
}

// ---------- Planetas y soles ----------
// colors: de lo más bajo a lo más alto. glow: color que brilla en las grietas o manchas. air: atmósfera
// kind: 0 roca con cráteres, 1 lava, 2 hielo, 3 gas, 4 dunas, 5 hongos, 6 océano, 7 ruinas
const PLANET_LOOKS = {
  'Asteria Prime': { kind: 0, colors: [0x2b1712, 0x7a3f2a, 0xc98a5e], glow: 0xffa04a, air: 0xff9a6a },
  'Helion IV': { kind: 4, colors: [0x5a1f12, 0xb5532a, 0xf0a868], glow: 0x000000, air: 0xffa060 },
  Glacialis: { kind: 2, colors: [0x1c4f86, 0x7fc4ec, 0xf4fcff], glow: 0x000000, air: 0x9fe0ff },
  Pyrrhos: { kind: 1, colors: [0x0d0808, 0x2c1512, 0x5a2a1c], glow: 0xff5a10, air: 0xff4a1a },
  Aridus: { kind: 4, colors: [0x8a4a14, 0xdc962e, 0xffe19a], glow: 0x000000, air: 0xffd070 },
  'Tempest Major': { kind: 3, colors: [0x24104e, 0x6a35c4, 0xd9a6ff], glow: 0x000000, air: 0xb07cff },
  Micelia: { kind: 5, colors: [0x1a0f38, 0x4b2a86, 0x9a62d8], glow: 0x4affd0, air: 0x9a7cff },
  Fungaria: { kind: 5, colors: [0x4a2408, 0xb06a1c, 0xf0c060], glow: 0xffe27a, air: 0xffb050 },
  Nidaria: { kind: 5, colors: [0x12280c, 0x3f6a1e, 0xa2c850], glow: 0xe8ff5a, air: 0xa8ff6a },
  Abisal: { kind: 6, colors: [0x020c2e, 0x0a3a8e, 0x2fa0d8], glow: 0xff4a3a, air: 0x4aa0ff },
  'Keth Menor': { kind: 0, colors: [0x1c1f22, 0x59605f, 0xaab4aa], glow: 0xffc04a, air: 0xb8c8c0 },
  Obelia: { kind: 7, colors: [0x3c352a, 0x8f836a, 0xe0d4b4], glow: 0x5affe0, air: 0xe8dcb8 },
  Ankhara: { kind: 7, colors: [0x10261e, 0x3e6e58, 0x9fd0ac], glow: 0x6affa0, air: 0x8affc0 },
  Draxis: { kind: 6, colors: [0x06200e, 0x14642e, 0x6ac860], glow: 0xff3a2a, air: 0x6aff9a }
};
const PLANET_VERTEX = `varying vec2 vUv; varying vec3 normal_; varying vec3 world;
  void main() {
    vUv = uv;
    normal_ = normalize(mat3(modelMatrix) * normal);
    world = (modelMatrix * vec4(position, 1.0)).xyz;
    gl_Position = projectionMatrix * viewMatrix * vec4(world, 1.0);
  }`;
function createPlanetMesh(name, radius) {
  const { kind, colors, glow, air } = PLANET_LOOKS[name];
  const seed = [...name].reduce((sum, letter) => sum + letter.charCodeAt(0), 0) % 97;
  const surface = Baker.bake(
    1024,
    512,
    `uniform float seed; uniform int kind; uniform vec3 low, mid, high;
    // Cráteres: el piso oscuro y el borde claro
    float craters(vec3 p, float scale) {
      vec3 cell = floor(p * scale), f = fract(p * scale);
      float value = 0.0;
      for (int x = -1; x <= 1; x++) for (int y = -1; y <= 1; y++) for (int z = -1; z <= 1; z++) {
        vec3 g = vec3(float(x), float(y), float(z));
        vec3 h = vec3(hash(cell + g + 3.1), hash(cell + g + 17.7), hash(cell + g + 29.3));
        float size = 0.18 + 0.30 * hash(cell + g + 41.9);
        float d = length(g + h - f) / size;
        value += smoothstep(1.35, 1.0, d) * smoothstep(0.75, 1.0, d) - 0.9 * smoothstep(0.95, 0.5, d);
      }
      return value;
    }
    void main() {
      float a = vUv.x * 6.2831853, b = (vUv.y - 0.5) * 3.14159265;
      vec3 n = vec3(cos(b) * cos(a), sin(b), cos(b) * sin(a));
      vec3 p = n * 2.2 + seed;
      vec3 warp = vec3(fbm(p), fbm(p + 9.0), fbm(p + 19.0)) - 0.5;
      float h = fbm(p + warp * 1.6);
      float fine = fbm(p * 6.0 + warp * 3.0);
      float light = 0.0;
      if (kind == 0) h += craters(n + seed, 3.0) * 0.16 + craters(n + seed, 7.0) * 0.10;
      if (kind == 1) light = smoothstep(0.90, 0.99, 1.0 - abs(fbm(p * 1.6 + warp * 2.0) * 2.0 - 1.0));
      if (kind == 2) h = 0.35 + h * 0.6 - 0.35 * smoothstep(0.90, 0.99, 1.0 - abs(fbm(p * 2.5) * 2.0 - 1.0));
      if (kind == 3) {
        float band = n.y * 7.0 + warp.x * 3.0 + fbm(p * vec3(1.5, 5.0, 1.5)) * 2.0;
        h = 0.5 + 0.32 * sin(band) + (fine - 0.5) * 0.5;
      }
      if (kind == 4) h = h * 0.8 + 0.14 + 0.10 * sin((n.y + warp.x * 0.7) * 60.0) * smoothstep(0.35, 0.6, h);
      if (kind == 5) {
        float spots = craters(n * 1.2 + seed, 4.0);
        h += max(0.0, -spots) * 0.25;
        light = smoothstep(0.45, 0.9, -craters(n + seed + 5.0, 9.0)) * smoothstep(0.45, 0.6, fbm(p * 1.3 + 4.0));
      }
      if (kind == 6) {
        float land = smoothstep(0.52, 0.56, h);
        h = mix(h * 0.55, h * 1.15, land);
        light = step(0.80, noise(n * 90.0)) * land * smoothstep(0.5, 0.62, fbm(p * 2.0));
      }
      if (kind == 7) {
        vec2 grid = abs(fract(vec2(vUv.x * 24.0, vUv.y * 12.0)) - 0.5);
        float lines = smoothstep(0.44, 0.47, max(grid.x, grid.y)) * smoothstep(0.48, 0.58, fbm(p * 1.4 + 30.0));
        h += craters(n + seed, 4.0) * 0.08 - lines * 0.12;
        light = lines * step(0.6, noise(n * 14.0));
      }
      h += (fine - 0.5) * 0.35;
      vec3 color = mix(low, mid, smoothstep(0.22, 0.50, h));
      color = mix(color, high, smoothstep(0.48, 0.78, h));
      gl_FragColor = vec4(color, light);
    }`,
    { seed, kind, low: color3(colors[0]), mid: color3(colors[1]), high: color3(colors[2]) }
  );
  const uniforms = {
    map: { value: surface.texture },
    glow: { value: color3(glow) },
    air: { value: color3(air) },
    sunColor: { value: color3(0xffffff) }
  };
  const mesh = new THREE.Mesh(
    new THREE.SphereGeometry(radius, 64, 40),
    new THREE.ShaderMaterial({
      uniforms,
      transparent: true, // solo para dibujarse después de las áreas del piso
      vertexShader: PLANET_VERTEX,
      // La luz llega desde el sol, en el centro del sistema
      fragmentShader: `precision highp float;
        varying vec2 vUv; varying vec3 normal_; varying vec3 world;
        uniform sampler2D map; uniform vec3 glow, air, sunColor;
        void main() {
          vec3 n = normalize(normal_);
          vec3 toSun = normalize(vec3(-world.x, 0.0, -world.z));
          float light = dot(n, normalize(toSun + vec3(0.0, 0.62, 0.30)));
          float day = smoothstep(-0.15, 0.95, light);
          vec4 surface = texture2D(map, vUv);
          float edge = 1.0 - max(dot(n, vec3(0.0, 0.7071, 0.7071)), 0.0); // la cámara mira a 45 grados
          vec3 color = surface.rgb * (0.10 + 1.35 * day * sunColor);
          color += glow * surface.a * (1.25 - 0.6 * day);
          color += air * pow(edge, 2.6) * (0.12 + 0.95 * day);
          gl_FragColor = vec4(color, 1.0);
        }`
    })
  );
  mesh.renderOrder = -400;
  mesh.rotation.x = 0.7; // eje inclinado: se lo ve rodar
  mesh.userData.dispose = surface.dispose;
  return mesh;
}
// Resplandor de la atmósfera, por fuera del planeta y más fuerte del lado del sol
function createAtmosphere(radius, name, center) {
  const size = radius * 1.45;
  const mesh = new THREE.Mesh(
    facePlane,
    new THREE.ShaderMaterial({
      uniforms: { air: { value: color3(PLANET_LOOKS[name].air) }, center: { value: center } },
      transparent: true,
      depthTest: false,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      vertexShader: PLANET_VERTEX,
      fragmentShader: `precision highp float;
        varying vec2 vUv; varying vec3 world; varying vec3 normal_;
        uniform vec3 air, center;
        void main() {
          vec2 p = vUv * 2.0 - 1.0;
          float d = length(p) * 1.45;
          vec2 toSun = normalize(vec2(-center.x, center.z * 0.7071));
          float side = 0.45 + 0.55 * dot(normalize(p + 0.0001), toSun);
          float halo = d < 1.0 ? 1.0 : pow(max(0.0, 1.0 - (d - 1.0) / 0.45), 3.0);
          gl_FragColor = vec4(air * halo * (0.10 + 0.55 * side), 1.0);
        }`
    })
  );
  mesh.scale.setScalar(size);
  mesh.renderOrder = -410;
  return mesh;
}
function createSunMesh(radius, colors, clouds) {
  const uniforms = {
    map: { value: clouds },
    time: { value: 0 },
    core: { value: color3(colors[0]) },
    body: { value: color3(colors[1]) },
    rim: { value: color3(colors[2]) }
  };
  const mesh = new THREE.Mesh(
    facePlane,
    new THREE.ShaderMaterial({
      uniforms,
      transparent: true,
      depthTest: false,
      depthWrite: false,
      vertexShader: PLANET_VERTEX,
      fragmentShader: `precision highp float;
        varying vec2 vUv; varying vec3 world; varying vec3 normal_;
        uniform sampler2D map; uniform float time; uniform vec3 core, body, rim;
        void main() {
          vec2 p = (vUv * 2.0 - 1.0) * 4.0;
          float d = length(p);
          // Superficie: dos capas de nubes que se cruzan, curvadas hacia el borde
          vec2 q = p * (0.10 + 0.05 * d * d);
          float a = texture2D(map, q + time * 0.004).r;
          float b = texture2D(map, q * 1.9 - time * 0.006 + 0.4).r;
          float heat = clamp((a + b - 0.62) * 1.9, 0.0, 1.0);
          vec3 surface = mix(rim, body, smoothstep(0.05, 0.5, heat));
          surface = mix(surface, core, smoothstep(0.35, 0.95, heat + 0.35 * (1.0 - d)));
          surface = mix(surface, body * 1.2, smoothstep(0.75, 1.0, d) * 0.6);
          // Corona: llamaradas que se deforman despacio
          float angle = atan(p.y, p.x);
          float flame = texture2D(map, vec2(angle / 6.2831853 * 2.0, d * 0.16 - time * 0.012)).r;
          float reach = max(0.0, d - 1.0);
          float corona = exp(-reach * (3.6 - flame * 3.0)) * 0.95 + exp(-reach * 1.25) * 0.28;
          corona *= smoothstep(4.0, 2.4, d);
          float disc = smoothstep(1.0, 0.96, d);
          vec3 color = mix(mix(rim, body, exp(-reach * 2.5)) * 1.15, surface, disc);
          gl_FragColor = vec4(color, mix(corona, 1.0, disc));
        }`
    })
  );
  mesh.scale.setScalar(radius * 4);
  mesh.renderOrder = -400;
  mesh.userData.tick = () => (uniforms.time.value = performance.now() / 1000);
  return mesh;
}

// ---------- Estación, objetos y minas ----------
function createStation(light) {
  const station = ShipFactory.assemble(STATION_TEMPLATE);
  station.add(createSprite(glowTexture(), 40, { color: light, opacity: 0.4, additive: true, y: -4, order: -300 }));
  return station;
}
// Pieza sólida con brillo alrededor. children: [brillo, pieza]
function createProp(geometry, color, size, { glow = color, metalness = 0.5, emissive = 0 } = {}) {
  const prop = new THREE.Group();
  const material = new THREE.MeshStandardMaterial({
    color,
    metalness,
    roughness: 0.35,
    map: platingTexture(),
    emissive: color,
    emissiveIntensity: emissive
  });
  const halo = createSprite(glowTexture(), size * 2.6, {
    color: glow,
    opacity: 0.45,
    additive: true,
    order: -100,
    face: true
  });
  prop.add(halo, new THREE.Mesh(geometry, material));
  return prop;
}
const spikes = (count, geometry) =>
  Array.from({ length: count }, (_, i) => geometry().rotateY((i * Math.PI * 2) / count));
const PROPS = {
  scrap: () => new THREE.TetrahedronGeometry(1.5, 1).scale(1, 0.5, 1.3),
  crate: () => new THREE.BoxGeometry(3.4, 2, 2.2),
  capsule: () => new THREE.IcosahedronGeometry(1.3, 1),
  mine: () =>
    mergeParts([
      new THREE.SphereGeometry(1.1, 14, 10),
      ...spikes(6, () => new THREE.ConeGeometry(0.28, 1.5, 6).rotateZ(-Math.PI / 2).translate(1.5, 0, 0))
    ]),
  missile: () =>
    mergeParts([
      new THREE.CylinderGeometry(0.26, 0.26, 1.9, 10).rotateX(Math.PI / 2),
      new THREE.ConeGeometry(0.26, 0.8, 10).rotateX(Math.PI / 2).translate(0, 0, 1.35),
      ...[0, 1, 2, 3].map((i) =>
        new THREE.BoxGeometry(0.06, 0.9, 0.6).translate(0, 0.4, -0.9).rotateZ((i * Math.PI) / 2)
      )
    ]),
  boomerang: () => mergeParts(spikes(3, () => wingGeometry(4.6, 0.5, 1.2, 0.8, 0.4, 1))),
  arrow: () => new THREE.ConeGeometry(1.1, 3.4, 4).rotateX(Math.PI / 2).scale(1.3, 0.5, 1)
};
const propGeometry = (kind) =>
  cached(`prop/${kind}`, () => {
    const geometry = PROPS[kind]();
    geometry.userData.shared = true;
    return geometry;
  });
function createLoot(type) {
  if (type === 'mine') return createProp(propGeometry('mine'), 0x7f93a8, 4, { glow: 0x5cc8ff, metalness: 0.8 });
  const { color } = CONFIG.artifacts[type];
  if (type === 'scrap')
    return createProp(propGeometry('scrap'), 0xd8a860, 3, { glow: color, metalness: 0.75, emissive: 0.15 });
  if (type === 'crate') return createProp(propGeometry('crate'), 0x9a70c8, 5, { glow: color, emissive: 0.25 });
  const loot = createProp(propGeometry('capsule'), color, 4, { emissive: 0.7, metalness: 0.1 });
  loot.add(createSprite(ringTexture(), 5.4, { color, additive: true, face: true, order: 10 }));
  return loot;
}
function createWaypointArrow() {
  const material = new THREE.MeshBasicMaterial({ color: 0xffd35c, transparent: true, opacity: 0.9, depthTest: false });
  const arrow = new THREE.Mesh(propGeometry('arrow'), material);
  arrow.renderOrder = 60;
  return arrow;
}

// ---------- Disparos ----------
const orbTexture = (hex) =>
  cached(`orb/${hex}`, () =>
    paint(128, 128, (ctx, w) => {
      const gradient = ctx.createRadialGradient(w / 2, w / 2, 0, w / 2, w / 2, w / 2);
      gradient.addColorStop(0, 'rgba(255,255,255,1)');
      gradient.addColorStop(0.2, 'rgba(255,255,255,0.9)');
      gradient.addColorStop(0.36, rgba(hex, 0.95));
      gradient.addColorStop(0.6, rgba(hex, 0.3));
      gradient.addColorStop(1, rgba(hex, 0));
      ctx.fillStyle = gradient;
      ctx.fillRect(0, 0, w, w);
    })
  );
// Cono del rayo tractor: nace en la nave y se abre hacia adelante
const coneTexture = () =>
  cached('cone', () =>
    paint(128, 256, (ctx, w, h) => {
      for (let i = 1; i <= 12; i++) {
        const gradient = ctx.createLinearGradient(0, h, 0, 0);
        gradient.addColorStop(0, 'rgba(255,255,255,0.12)');
        gradient.addColorStop(0.75, 'rgba(255,255,255,0.05)');
        gradient.addColorStop(1, 'rgba(255,255,255,0)');
        ctx.fillStyle = gradient;
        ctx.beginPath();
        ctx.moveTo(w / 2, h);
        ctx.lineTo(w / 2 - (w / 2) * (i / 12), 0);
        ctx.lineTo(w / 2 + (w / 2) * (i / 12), 0);
        ctx.fill();
      }
    })
  );
// Bocanada irregular, para fuego y ácido
const puffTexture = () =>
  cached('puff', () =>
    paint(128, 128, (ctx, w) => {
      const random = seeded(23);
      for (let i = 0; i < 26; i++) {
        const angle = random() * 6.3;
        const away = random() * w * 0.26;
        const [x, y, r] = [w / 2 + Math.cos(angle) * away, w / 2 + Math.sin(angle) * away, w * (0.1 + random() * 0.13)];
        const gradient = ctx.createRadialGradient(x, y, 0, x, y, r);
        gradient.addColorStop(0, 'rgba(255,255,255,0.42)');
        gradient.addColorStop(1, 'rgba(255,255,255,0)');
        ctx.fillStyle = gradient;
        ctx.fillRect(0, 0, w, w);
      }
    })
  );
// Aspecto del proyectil según el arma
function createShot(weapon, color) {
  const size = weapon.size || 0.25;
  const glowing = { additive: true, order: 60 };
  if (weapon.grow) return createSprite(puffTexture(), size * 6, { ...glowing, color, face: true });
  if (weapon.boomerang)
    return createProp(propGeometry('boomerang'), 0xf0c060, 3, { glow: color, metalness: 0.7, emissive: 0.2 });
  if (weapon.homing && weapon.type === 'kinetic') {
    const missile = createProp(propGeometry('missile'), 0xe4e9f0, 2, { glow: 0xff9a4a });
    missile.scale.setScalar(0.6 + size);
    return missile;
  }
  if (size >= 0.5) return createSprite(orbTexture(color), size * 7, { ...glowing, face: true });
  return createSprite(streakTexture(color), [1.1 + size * 2.2, 6 + size * 6], glowing);
}
const createEnemyShot = (boss) =>
  createSprite(streakTexture(boss ? 0xff2a6a : 0xff3a22), boss ? [2.8, 9] : [2.1, 6.5], { additive: true, order: 60 });
// Orienta una tira en una dirección, de frente a la cámara para que no se vea angosta
const VIEW = new THREE.Vector3(0, Math.SQRT1_2, Math.SQRT1_2);
function faceStrip(mesh, direction) {
  const z = direction.clone().normalize();
  const x = new THREE.Vector3().crossVectors(VIEW, z).normalize();
  mesh.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(x, new THREE.Vector3().crossVectors(z, x), z));
}

// Rayo recto: tira con el centro blanco. Se ubica con placeBeam
const beamTexture = (hex) =>
  cached(`beam/${hex}`, () =>
    paint(64, 4, (ctx, w, h) => {
      const gradient = ctx.createLinearGradient(0, 0, w, 0);
      [
        [0, 0],
        [0.3, 0.45],
        [0.42, 1],
        [0.58, 1],
        [0.7, 0.45],
        [1, 0]
      ].forEach(([at, alpha]) => gradient.addColorStop(at, alpha === 1 ? 'rgba(255,255,255,1)' : rgba(hex, alpha)));
      ctx.fillStyle = gradient;
      ctx.fillRect(0, 0, w, h);
    })
  );
function createBeamMesh(color) {
  return createSprite(beamTexture(color), 1, { additive: true, order: 100 });
}
// Relámpago quebrado, con ramas. Dos tiras: una ancha de color y una fina blanca
function createBolt(start, end, width, color) {
  const bolt = new THREE.Group();
  const from = new THREE.Vector3(start.x, start.y ?? 5, start.z);
  const to = new THREE.Vector3(end.x, end.y ?? 5, end.z);
  const line = to.clone().sub(from);
  const length = line.length() || 0.01;
  const steps = Math.max(3, Math.min(14, Math.round(length / 4)));
  const across = new THREE.Vector3().crossVectors(VIEW, line).normalize();
  const main = [];
  for (let i = 0; i <= steps; i++) {
    const wobble = i === 0 || i === steps ? 0 : (Math.random() - 0.5) * Math.min(7, length * 0.22);
    main.push(
      from
        .clone()
        .addScaledVector(line, i / steps)
        .addScaledVector(across, wobble)
    );
  }
  const paths = [main];
  for (let i = 1; i < steps; i += 2) {
    const direction = line.clone().normalize();
    direction.addScaledVector(across, (Math.random() - 0.5) * 2.4).normalize();
    const middle = main[i].clone().addScaledVector(direction, 2 + Math.random() * 4);
    direction.addScaledVector(across, Math.random() - 0.5);
    paths.push([main[i], middle, middle.clone().addScaledVector(direction, 3)]);
  }
  const layers = [
    [width * 3.2, color, 0.75],
    [width, 0xffffff, 1]
  ];
  layers.forEach(([size, hex, opacity], layer) => {
    const positions = [];
    paths.forEach((path, index) => {
      if (index && layer) return;
      for (let i = 1; i < path.length; i++) {
        const [a, b] = [path[i - 1], path[i]];
        const side = new THREE.Vector3().crossVectors(VIEW, b.clone().sub(a)).normalize();
        side.multiplyScalar((index ? size * 0.3 : size) / 2);
        const corners = [a.clone().add(side), b.clone().add(side), b.clone().sub(side), a.clone().sub(side)];
        [0, 1, 2, 0, 2, 3].forEach((c) => positions.push(...corners[c].toArray()));
      }
    });
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
    const material = new THREE.MeshBasicMaterial({
      color: hex,
      opacity,
      transparent: true,
      depthTest: false,
      depthWrite: false,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending
    });
    const strip = new THREE.Mesh(geometry, material);
    strip.renderOrder = 100 + layer;
    strip.frustumCulled = false;
    bolt.add(strip);
  });
  return bolt;
}

// ---------- Partículas ----------
// Chispas, humo y estelas en una sola tanda de dibujo
class Particles {
  constructor(scene, count = 1600) {
    this.count = count;
    this.next = 0;
    this.items = Array.from({ length: count }, () => ({ life: 0 }));
    const geometry = new THREE.BufferGeometry();
    const attribute = (name, size) => {
      const buffer = new THREE.BufferAttribute(new Float32Array(count * size), size);
      buffer.setUsage(THREE.DynamicDrawUsage);
      geometry.setAttribute(name, buffer);
      return buffer;
    };
    this.position = attribute('position', 3);
    this.tint = attribute('tint', 3);
    this.size = attribute('size', 1);
    this.scale = { value: 10 }; // píxeles por unidad
    this.points = new THREE.Points(
      geometry,
      new THREE.ShaderMaterial({
        uniforms: { scale: this.scale },
        transparent: true,
        depthTest: false,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        vertexShader: `attribute vec3 tint; attribute float size; uniform float scale; varying vec3 color_;
          void main() {
            color_ = tint;
            gl_PointSize = size * scale;
            gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
          }`,
        fragmentShader: `precision mediump float; varying vec3 color_;
          void main() {
            float d = length(gl_PointCoord * 2.0 - 1.0);
            float light = max(0.0, 1.0 - d);
            gl_FragColor = vec4(color_ * light * light + color_ * 0.8 * smoothstep(0.35, 0.0, d), 1.0);
          }`
      })
    );
    this.points.frustumCulled = false;
    this.points.renderOrder = 55;
    scene.add(this.points);
  }
  emit(x, z, { y = 5, angle = 0, speed = 0, life = 40, size = 1, color = 0xffffff, drag = 0.96 }) {
    const item = this.items[this.next];
    const { r, g, b } = color3(color);
    Object.assign(item, {
      x,
      y,
      z,
      vx: Math.sin(angle) * speed,
      vz: Math.cos(angle) * speed,
      life,
      total: life,
      size,
      r,
      g,
      b,
      drag
    });
    this.next = (this.next + 1) % this.count;
  }
  burst(x, z, amount, { speed = 0.6, life = 40, size = 1, color }) {
    for (let i = 0; i < amount; i++) {
      this.emit(x, z, {
        angle: Math.random() * Math.PI * 2,
        speed: speed * (0.25 + Math.random()),
        life: life * (0.5 + Math.random() * 0.7),
        size: size * (0.5 + Math.random()),
        color
      });
    }
  }
  update() {
    this.items.forEach((item, i) => {
      if (item.life <= 0) {
        if (item.shown) this.size.setX(i, 0);
        item.shown = false;
        return;
      }
      item.shown = true;
      item.life--;
      item.x += item.vx;
      item.z += item.vz;
      item.vx *= item.drag;
      item.vz *= item.drag;
      const fade = item.life / item.total;
      this.position.setXYZ(i, item.x, item.y, item.z);
      this.tint.setXYZ(i, item.r * fade, item.g * fade, item.b * fade);
      this.size.setX(i, item.life ? item.size * (0.4 + 0.6 * fade) : 0);
    });
    this.position.needsUpdate = this.tint.needsUpdate = this.size.needsUpdate = true;
  }
  clear() {
    this.items.forEach((item) => (item.life = 0));
  }
}

// ---------- Íconos de armas ----------
// Trazos sobre una grilla de 24 por 24
const WEAPON_ICONS = {
  1: 'M12 3v11M9 18h6M10 21h4',
  2: 'M12 20V4M10 20 5 6M14 20l5-14',
  3: 'M12 20V3M10 20 7 5M14 20l3-15M9 20 3 9M15 20l6-11',
  4: 'M12 7a5 5 0 1 0 0 10a5 5 0 0 0 0-10M12 2v3M12 19v3M2 12h3M19 12h3M5 5l2 2M17 17l2 2M19 5l-2 2M7 17l-2 2',
  5: 'M12 2v20M8 6v12M16 6v12',
  6: 'M13 2 6 13h5l-1 9 8-12h-5z',
  7: 'M12 2c3 3 3 7 3 11v4H9v-4c0-4 0-8 3-11zM9 13l-3 4v3l3-2M15 13l3 4v3l-3-2M12 19v3',
  8: 'M10 21 4 4h16l-6 17zM6 10h12M8 15h8',
  9: 'M12 3c3 5 5 7 5 10a5 5 0 0 1-10 0c0-3 2-5 5-10zM9.5 13.5a2.5 2.5 0 0 0 2.5 2.5',
  10: 'M12 2c1 4 6 6 6 12a6 6 0 0 1-12 0c0-3 2-4 2-7 2 1 3 2 4 4 1-3 1-6 0-9z',
  11: 'M12 2v20M7 7l5-5 5 5M9 12h6M9 16h6',
  12: 'M12 8a4 4 0 1 0 0 8a4 4 0 0 0 0-8M12 2a10 10 0 1 0 0 20a10 10 0 0 0 0-20',
  13: 'M4 3l6 6-3 3 8 3-2 3 7 3M10 9l6-3M15 15l5-2',
  14: 'M12 6a6 6 0 1 0 0 12a6 6 0 0 0 0-12M12 9a3 3 0 0 0-3 3M12 2v2M12 20v2M2 12h2M20 12h2',
  15: 'M12 3v7M10 6l2-3 2 3M5 8v7M3 11l2-3 2 3M19 8v7M17 11l2-3 2 3M9 14v7M15 14v7',
  16: 'M11 9a6 6 0 1 0 0 12a6 6 0 0 0 0-12M15 10l3-3c0-2 1-3 3-4M8 15h6',
  17: 'M12 4a2.5 2.5 0 1 0 0 5a2.5 2.5 0 0 0 0-5M6 13a2.5 2.5 0 1 0 0 5a2.5 2.5 0 0 0 0-5M18 13a2.5 2.5 0 1 0 0 5a2.5 2.5 0 0 0 0-5M11 9l-4 4M13 9l4 4',
  18: 'M7 3v4M7 10v4M7 17v4M12 5v4M12 12v4M17 3v4M17 10v4M17 17v4',
  19: 'M7 18a4 4 0 0 1 0-8 5 5 0 0 1 10-1 4.5 4.5 0 0 1 0 9z',
  20: 'M4 4c9 0 16 7 16 16l-5-1c0-6-4-10-10-10z',
  21: 'M12 8l4 4-4 4-4-4zM4 4l5 5M20 4l-5 5M4 20l5-5M20 20l-5-5M2 6l4-4M18 2l4 4M2 18l4 4M18 22l4-4',
  22: 'M12 10a2 2 0 1 0 0 4a2 2 0 0 0 0-4M9 8 6.5 4a10 10 0 0 1 11 0L15 8M8 13H2a10 10 0 0 0 5.5 8l2.5-4.5M16 13h6a10 10 0 0 1-5.5 8L14 16.5',
  23: 'M3 12h5M12 12h9M17 8l4 4-4 4M8 5v14M12 5v14',
  24: 'M12 2l9 5v10l-9 5-9-5V7zM12 8v8M8 12h8',
  25: 'M2 12c4-7 16-7 20 0-4 7-16 7-20 0zM12 9a3 3 0 1 0 0 6a3 3 0 0 0 0-6M4 4l16 16'
};
function weaponIcon(id) {
  const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  svg.setAttribute('viewBox', '0 0 24 24');
  svg.setAttribute('aria-hidden', 'true');
  const path = document.createElementNS('http://www.w3.org/2000/svg', 'path');
  path.setAttribute('d', WEAPON_ICONS[id]);
  svg.append(path);
  return svg;
}
