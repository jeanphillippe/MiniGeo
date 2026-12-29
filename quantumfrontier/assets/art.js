/*
 * Quantum Frontier: escenario y efectos
 * Todo se dibuja por código, sin imágenes: nebulosas, estrellas, planetas, soles, objetos, disparos y explosiones.
 * Las naves están en ships.js, que se carga antes.
 * La cámara mira en diagonal: los planos acostados son del piso, los que miran a la cámara (face) son luces.
 * Índice: DANGER_SKIES y SUN_LOOKS (colores) · Baker (texturas calculadas en la placa) · Backdrop · PLANET_LOOKS, atmósferas y soles ·
 * estación y objetos · disparos y rayos · Particles · íconos de armas
 */

// El fondo de un sistema sale de su nivel de peligro: azul y celeste los fáciles, después verde, rosa,
// púrpura claro, naranja y rojo.
// Un sistema nuevo en world.js toma su color solo. nebula: vacío, media, brillo y color secundario.
// safe y threat: áreas del piso y del mapa
const DANGER_SKIES = [
  { upTo: 9, name: 'Inicial', color: 0x4f9bff, nebula: [0x01030c, 0x0b3186, 0x3d8dff, 0x2a1c78] },
  { upTo: 14, name: 'Fácil', color: 0x4fdcff, nebula: [0x00060a, 0x07506e, 0x58d8ec, 0x123a86] },
  { upTo: 26, name: 'Media', color: 0x6fdc3a, nebula: [0x000602, 0x0d4d12, 0x62c41e, 0x07656e] },
  { upTo: 37, name: 'Exigente', color: 0xff86c8, nebula: [0x06010a, 0x5e1c54, 0xf078bc, 0x222e78] },
  { upTo: 47, name: 'Alta', color: 0xc4a0ff, nebula: [0x04020c, 0x4c38a0, 0xbf9cff, 0x8a3a92] },
  { upTo: 73, name: 'Difícil', color: 0xffa040, nebula: [0x060200, 0x7a3208, 0xff9030, 0x4a0c22], threat: 0xffe23a },
  { upTo: Infinity, name: 'Extrema', color: 0xff4038, nebula: [0x050001, 0x7d0608, 0xff2c20, 0x30082e], threat: 0xffc02e }
];
const skyFor = (level) => ({ safe: 0x2dffc0, threat: 0xff4038, ...DANGER_SKIES.find(({ upTo }) => level <= upTo) });

// Soles: núcleo, cuerpo y borde. light: color con el que iluminan. spots: manchas. rays: destellos
const SUN_LOOKS = {
  yellow: { colors: [0xfff6c8, 0xffb52e, 0xff5a0c], light: 0xffd08a, spots: 0.5, rays: 0 },
  orange: { colors: [0xffe6a8, 0xff7e1e, 0xd42c08], light: 0xffa864, spots: 0.75, rays: 0 },
  blue: { colors: [0xffffff, 0x86dcff, 0x1f6ce8], light: 0xa4dcff, spots: 0.3, rays: 0.25 },
  red: { colors: [0xffc890, 0xf0401a, 0x8a0c06], light: 0xff7a52, spots: 1, rays: 0 },
  white: { colors: [0xffffff, 0xf2f6ff, 0xa8c4ff], light: 0xffffff, spots: 0, rays: 1 },
  green: { colors: [0xf6ffd0, 0xa4ec2c, 0x2c7a0c], light: 0xc4ff7a, spots: 0.85, rays: 0.15 }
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
      accent: { value: new THREE.Color() },
      heading: { value: new THREE.Vector2(0, 1) }, // hacia dónde va el salto entre sistemas, en la pantalla
      warp: { value: 0 }, // 0 a 1: cuánto se estira todo en esa dirección
      eye: EYE,
      inside: { value: 1 }, // en el pase a la cabina: 0 el cielo de siempre, 1 el que rodea la nave
      haze: { value: 0 }, // y cuánto se desenfoca mientras tanto: lee copias más chicas de la textura, no cuesta nada
      yaw: { value: 0 }, // desde la cabina: hacia dónde se mira, y los lados de la pantalla en el espacio
      eyeRight: { value: new THREE.Vector3() },
      eyeUp: { value: new THREE.Vector3() },
      eyeAhead: { value: new THREE.Vector3() }
    };
    this.sky = new THREE.Mesh(
      new THREE.PlaneGeometry(2, 2),
      new THREE.ShaderMaterial({
        uniforms: this.uniforms,
        depthTest: false,
        depthWrite: false,
        vertexShader: `varying vec2 local_; varying vec2 screen; uniform vec2 extent;
          void main() { screen = position.xy; local_ = position.xy * vec2(1.0, -1.0) * extent; gl_Position = vec4(position.xy, 0.0, 1.0); }`,
        // Dos capas de nubes a distinta profundidad, con vacíos negros entre ellas
        fragmentShader: `precision highp float;
          varying vec2 local_; varying vec2 screen;
          uniform float eye, yaw, inside, haze;
          uniform vec3 eyeRight, eyeUp, eyeAhead;
          uniform sampler2D map;
          uniform vec2 view;
          uniform vec3 empty, mid, hot, accent;
          uniform vec2 heading;
          uniform float warp;
          vec3 clouds(vec2 farAt, vec2 nearAt, vec2 regionAt) {
            vec3 far = texture2D(map, farAt, haze).rgb;
            vec3 near = texture2D(map, nearAt, haze).rgb;
            float region = texture2D(map, regionAt, haze).b;
            float density = far.r * 1.25 + near.r * 0.55 + near.g * 0.10 - 0.62;
            density *= 0.55 + smoothstep(0.34, 0.62, region) * 0.85;
            vec3 tone = mix(mid, accent, smoothstep(0.44, 0.60, near.b));
            vec3 color = mix(empty, tone, smoothstep(0.12, 0.52, density));
            color = mix(color, hot, smoothstep(0.40, 1.05, density) * 0.70);
            return color + hot * far.g * smoothstep(0.3, 0.8, density) * 0.12;
          }
          void main() {
            vec3 color = vec3(0.0);
            float around = eye > 0.5 ? inside : 0.0;
            vec2 local = local_ - heading * dot(local_, heading) * warp * 0.94;
            if (around < 1.0) {
              color = clouds((local + view * 0.10) / 260.0, vec2(local.y, -local.x) / 170.0 + view.yx * vec2(1.0, -1.0) * 0.22 / 170.0 + 0.37, (local * 0.5 + view * 0.10) / 620.0 + 0.13);
            }
            if (around > 0.0) {
              // Las mismas nubes, pegadas a un cilindro alrededor de la nave. Dan un número entero de vueltas: no hay costura
              vec3 way = eyeAhead + eyeRight * screen.x + eyeUp * screen.y;
              vec2 ahead = vec2(sin(yaw), cos(yaw));
              float turn = atan(dot(way.xz, vec2(-ahead.y, ahead.x)), dot(way.xz, ahead)) - yaw;
              vec2 at = vec2(turn, -way.y / length(way.xz)) / 6.2831853;
              color = mix(color, clouds(at * 2.0, vec2(at.y, -at.x) * 3.0 + 0.37, at + 0.13), around);
            }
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
      warp: this.uniforms.warp,
      time: { value: 0 },
      ratio: { value: Math.min(window.devicePixelRatio, 2) },
      eye: EYE,
      inside: this.uniforms.inside,
      eyeMatrix: { value: new THREE.Matrix4() }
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
          uniform vec2 view; uniform vec2 extent; uniform float time; uniform float ratio; uniform float warp;
          uniform float eye, inside; uniform mat4 eyeMatrix;
          varying vec3 tint; varying float flare;
          void main() {
            vec2 local = mod(position.xy - view * look.y, ${span}.0) - ${span / 2}.0;
            tint = color * (0.8 + 0.2 * sin(time * 1.5 + look.z)) * max(0.0, 1.0 - warp * 2.0);
            flare = step(5.0, look.x);
            gl_PointSize = look.x * ratio;
            gl_Position = vec4(local.x / extent.x, -local.y / extent.y, 0.0, 1.0);
            // En el pase se apagan, cambian de lugar y se vuelven a encender
            if (eye > 0.5) tint *= abs(inside * 2.0 - 1.0);
            if (eye > 0.5 && inside > 0.5) {
              float turn = position.x / ${span}.0 * 6.2831853;
              gl_Position = eyeMatrix * vec4(sin(turn), (position.y / ${span}.0 - 0.5) * 2.8, cos(turn), 0.0);
              gl_Position.z = 0.0;
            }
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
  // Desde la cabina: hacia dónde mira. view: qué parte del pase entre las dos vistas va, de 0 a 1. Nulo al terminar de dibujar
  look(camera, tan, view = 1) {
    const { eyeRight, eyeUp, eyeAhead, yaw, inside, haze } = this.uniforms;
    haze.value = 0;
    if (!camera) return;
    const share = Math.max(0, Math.min(1, (view - 0.12) / 0.46));
    inside.value = share * share * (3 - 2 * share);
    if (view < 1) haze.value = 6 * Math.sin(Math.PI * Math.min(1, view / 0.92)) ** 0.8;
    camera.matrixWorld.extractBasis(eyeRight.value, eyeUp.value, eyeAhead.value);
    eyeRight.value.multiplyScalar(tan.x);
    eyeUp.value.multiplyScalar(tan.y);
    eyeAhead.value.negate();
    yaw.value = Math.atan2(eyeAhead.value.x, eyeAhead.value.z);
    this.starUniforms.eyeMatrix.value.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse);
  }
  setSystem({ nebula }) {
    ['empty', 'mid', 'hot', 'accent'].forEach((key, i) => this.uniforms[key].value.setHex(nebula[i]));
  }
  // Durante el salto: mezcla los colores del sistema que se deja con los del que se alcanza
  blend(from, to, k) {
    ['empty', 'mid', 'hot', 'accent'].forEach((key, i) =>
      this.uniforms[key].value.setHex(from.nebula[i]).lerp(color3(to.nebula[i]), k)
    );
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
  Draxis: { kind: 6, colors: [0x06200e, 0x14642e, 0x6ac860], glow: 0xff3a2a, air: 0x6aff9a },
  Coralia: { kind: 6, colors: [0x0a2a40, 0x1a8a92, 0xff8ab0], glow: 0x7affea, air: 0x7ae8e0 },
  Sonara: { kind: 2, colors: [0x5a1c5a, 0xe07ac0, 0xffe8f8], glow: 0x000000, air: 0xffa8e0 },
  Vitrea: { kind: 7, colors: [0x2a2450, 0x9a7ac8, 0xffd8f4], glow: 0xff9ae8, air: 0xf0b0ff },
  Castra: { kind: 4, colors: [0x2c1c10, 0x8a6a3a, 0xe0c88a], glow: 0x000000, air: 0xe8c890 },
  Nimbra: { kind: 3, colors: [0x3a2a78, 0x9a84e0, 0xf0e8ff], glow: 0x000000, air: 0xc8b0ff },
  Ocaso: { kind: 5, colors: [0x120a24, 0x4a2a5e, 0xc87a8a], glow: 0xb48aff, air: 0xd890c0 },
  Voltaria: { kind: 7, colors: [0x141a34, 0x4a68a8, 0xcfe4ff], glow: 0x5cd4ff, air: 0x8ac8ff },
  Galvan: { kind: 1, colors: [0x0a1020, 0x1c2c54, 0x4a6aa8], glow: 0x4ac8ff, air: 0x5aa8ff },
  'Trono Ion': { kind: 3, colors: [0x0c2a7a, 0x4a9cf0, 0xf0faff], glow: 0x000000, air: 0x8adcff },
  Marjal: { kind: 6, colors: [0x2a3a08, 0x5a7a14, 0x8a6a2a], glow: 0xc8ff3a, air: 0xb0e84a },
  Bilis: { kind: 1, colors: [0x14140a, 0x34381a, 0x6a6a30], glow: 0xa8ff1a, air: 0xa0e83a },
  'Matriz Sarn': { kind: 5, colors: [0x1c2408, 0x4e6a18, 0xc0b050], glow: 0xd0ff3a, air: 0xb8f04a }
};
// Soles, planetas y atmósferas van al fondo: las naves se dibujan siempre delante
// Desde la cabina no: ahí un planeta tapa lo que tiene detrás. eye: 1 mientras se dibuja esa vista
const EYE = { value: 0 };
const PLANET_VERTEX = `uniform float eye; varying vec2 vUv; varying vec3 normal_; varying vec3 world; varying vec3 local;
  void main() {
    vUv = uv;
    local = normalize(position);
    normal_ = normalize(mat3(modelMatrix) * normal);
    world = (modelMatrix * vec4(position, 1.0)).xyz;
    gl_Position = projectionMatrix * viewMatrix * vec4(world, 1.0);
    if (eye < 0.5) gl_Position.z = 0.97 * gl_Position.w;
  }`;
// Hasta tres soles iluminan los planetas. xy: posición, z: parte de la luz que aporta. Los actualiza el juego
const SUNLIGHT = {
  suns: { value: [0, 1, 2].map(() => new THREE.Vector3()) },
  tints: { value: [0, 1, 2].map(() => new THREE.Color()) }
};
// Nubes y polvo que se mueven sobre la superficie, según el tipo de planeta
const PLANET_CLOUDS = { 2: 0.35, 4: 0.3, 5: 0.6, 6: 0.85 };
function createPlanetMesh(name, radius, clouds) {
  const { kind, colors, glow, air } = PLANET_LOOKS[name];
  const seed = [...name].reduce((sum, letter) => sum + letter.charCodeAt(0), 0) % 97;
  const width = window.innerWidth * Math.min(window.devicePixelRatio, 2) > 1100 ? 2048 : 1024;
  const surface = Baker.bake(
    width,
    width / 2,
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
    clouds: { value: clouds },
    cover: { value: PLANET_CLOUDS[kind] || 0 },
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
      transparent: true, // solo para dibujarse después de las áreas del piso
      vertexShader: PLANET_VERTEX,
      fragmentShader: `precision highp float;
        varying vec2 vUv; varying vec3 normal_; varying vec3 world; varying vec3 local;
        uniform sampler2D map, clouds; uniform vec3 glow, air, grain;
        uniform float cover, time, eye;
        uniform vec3 suns[3]; uniform vec3 tints[3];
        // Proyecta las nubes desde los tres ejes, sin costuras ni polos
        float wrapped(vec3 p) {
          vec3 w = abs(local) * abs(local) * abs(local);
          vec3 s = vec3(texture2D(clouds, p.yz).r, texture2D(clouds, p.zx + 0.3).r, texture2D(clouds, p.xy + 0.6).r);
          return dot(s, w) / (w.x + w.y + w.z);
        }
        void main() {
          vec3 n = normalize(normal_);
          vec3 day = vec3(0.0);
          float total = 0.0;
          for (int i = 0; i < 3; i++) total += suns[i].z / (1.0 + dot(suns[i].xy - world.xz, suns[i].xy - world.xz));
          for (int i = 0; i < 3; i++) {
            vec2 away = suns[i].xy - world.xz;
            float share = suns[i].z / (1.0 + dot(away, away)) / max(total, 1e-9);
            vec3 toSun = normalize(vec3(suns[i].x - world.x, 0.001, suns[i].y - world.z));
            float light = dot(n, normalize(toSun + vec3(0.0, 0.62, 0.30)));
            day += smoothstep(-0.15, 0.95, light) * share * mix(vec3(1.0), tints[i], 0.4);
          }
          float lit = max(day.r, max(day.g, day.b));
          vec4 surface = texture2D(map, vUv);
          float detail = wrapped(local * grain) * 0.55 + wrapped(local * grain * 4.3 + 0.2) * 0.45;
          vec3 ground = surface.rgb * (1.0 + (detail - 0.5) * 1.5);
          float mist = cover * smoothstep(0.46, 0.66, wrapped(local * 0.42 + vec3(time * 0.003, 0.0, 0.0)));
          ground = mix(ground, mix(air, vec3(1.0), 0.6) * 0.8, mist * 0.8);
          vec3 toEye = eye > 0.5 ? normalize(cameraPosition - world) : vec3(0.0, 0.7071, 0.7071); // desde arriba la cámara mira a 45 grados
          float edge = 1.0 - max(dot(n, toEye), 0.0);
          vec3 color = ground * (0.13 + 0.10 * air + 1.15 * day);
          color += glow * surface.a * (1.0 - mist) * (1.25 - 0.6 * lit);
          color += air * pow(edge, 3.0) * (0.22 + 0.85 * lit);
          gl_FragColor = vec4(color, 1.0);
        }`
    })
  );
  mesh.renderOrder = -400;
  mesh.rotation.set(-0.5, 0, 0.35); // el eje va hacia arriba en la pantalla, un poco inclinado: se lo ve girar
  mesh.userData.tick = () => (uniforms.time.value += STEP / 1000);
  mesh.userData.dispose = surface.dispose;
  return mesh;
}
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
// Cada sol tiene su color, sus manchas y sus destellos. La enana roja tiene llamaradas y la blanca palpita
const SUN_REACH = 3.4; // tamaño del dibujo, en radios
function createSunMesh({ kind, radius }, clouds) {
  const { colors, spots, rays } = SUN_LOOKS[kind];
  const uniforms = {
    map: { value: clouds },
    time: { value: 0 },
    flare: { value: 0 },
    size: { value: radius / 50 },
    spots: { value: spots },
    rays: { value: rays },
    core: { value: color3(colors[0]) },
    body: { value: color3(colors[1]) },
    rim: { value: color3(colors[2]) },
    eye: EYE
  };
  const mesh = new THREE.Mesh(
    facePlane,
    new THREE.ShaderMaterial({
      uniforms,
      transparent: true,
      depthWrite: false,
      vertexShader: PLANET_VERTEX,
      fragmentShader: `precision highp float;
        varying vec2 vUv;
        uniform sampler2D map; uniform float time, flare, size, spots, rays; uniform vec3 core, body, rim;
        void main() {
          vec2 p = (vUv * 2.0 - 1.0) * ${SUN_REACH.toFixed(1)};
          float d = length(p);
          vec2 way = p / max(d, 0.001);
          // Superficie: capas de nubes que se cruzan, curvadas hacia el borde, con grano fino
          vec2 q = p * (0.16 + 0.07 * d * d) * size;
          float a = texture2D(map, q + time * 0.004).r;
          float b = texture2D(map, q * 2.3 - time * 0.006 + 0.4).r;
          float c = texture2D(map, q * 6.0 + vec2(time, -time) * 0.008).r;
          float heat = clamp((a * 0.8 + b * 0.8 + c * 0.6 - 0.72) * 1.9, 0.0, 1.0);
          heat = mix(1.0, heat, 0.35 + 0.65 * spots);
          vec3 surface = mix(rim, body, smoothstep(0.05, 0.5, heat));
          surface = mix(surface, core, smoothstep(0.40, 1.0, heat + 0.30 * (1.0 - d) - 0.25 * spots));
          surface = mix(surface, body * 1.15, smoothstep(0.70, 1.0, d) * 0.65);
          // Corona. Se lee el ruido sobre un círculo y no por ángulo: por ángulo quedaba una costura con puntos
          float flame = texture2D(map, way * (0.30 + d * 0.022) + time * 0.0035).r;
          float fine = texture2D(map, way * (0.95 + d * 0.03) - time * 0.004).r;
          float reach = max(0.0, d - 1.0);
          float wide = 1.0 + flare * 1.1;
          float corona = exp(-reach * (6.0 - flame * 4.5 - fine * 1.2) / wide) * 0.95 + exp(-reach * 2.1 / wide) * 0.30;
          float star = pow(max(0.0, 1.0 - abs(way.x * way.y) * 9.0), 3.0) + 0.6 * pow(abs(fine * 1.7 - 0.3), 6.0);
          corona += rays * star * exp(-reach * 1.5) * (0.5 + 0.12 * sin(time * 5.0));
          corona *= smoothstep(${SUN_REACH.toFixed(1)}, 2.0, d);
          float disc = smoothstep(1.0, 0.985, d);
          vec3 light = mix(rim, body, exp(-reach * 3.0)) * (1.15 + flare * 0.5);
          gl_FragColor = vec4(mix(light, surface * (1.0 + flare * 0.25), disc), mix(min(corona, 1.0), 1.0, disc));
        }`
    })
  );
  mesh.scale.setScalar(radius * SUN_REACH);
  mesh.renderOrder = -420;
  mesh.userData.ball = radius;
  turnsToEye(mesh, 'globe');
  mesh.userData.tick = (flaring = 0) => {
    uniforms.time.value = performance.now() / 1000;
    uniforms.flare.value = flaring;
  };
  return mesh;
}

// Agujero negro: un disco sin luz, un aro fino que se curva alrededor y la materia que cae en espiral
const HOLE_REACH = 5; // tamaño del dibujo, en radios
function createHoleMesh({ radius, to }, clouds) {
  // Los que están unidos a otro se ven celestes; los demás, del naranja al violeta
  const [hot, cold] = to === undefined ? [0xffd9a0, 0x8a3cff] : [0xd8fbff, 0x1f8cff];
  const uniforms = { map: { value: clouds }, time: { value: 0 }, surge: { value: 0 }, hot: { value: color3(hot) }, cold: { value: color3(cold) }, eye: EYE };
  const mesh = new THREE.Mesh(
    facePlane,
    new THREE.ShaderMaterial({
      uniforms,
      transparent: true,
      depthWrite: false,
      vertexShader: PLANET_VERTEX,
      fragmentShader: `precision highp float;
        varying vec2 vUv;
        uniform sampler2D map; uniform float time, surge; uniform vec3 hot, cold;
        void main() {
          vec2 p = (vUv * 2.0 - 1.0) * ${HOLE_REACH.toFixed(1)};
          float d = length(p);
          float reach = max(0.0, d - 1.0);
          // Dos capas que giran en espiral: más rápido cuanto más adentro. Se funden para que la vuelta no se note
          float swirl = 0.0;
          for (int i = 0; i < 2; i++) {
            float age = fract(time * 0.05 + float(i) * 0.5);
            float turn = 3.2 / (d * 0.55 + 0.25) + age * 9.0 / (d + 0.4);
            vec2 q = mat2(cos(turn), -sin(turn), sin(turn), cos(turn)) * p;
            float grain = texture2D(map, q * 0.10 + float(i) * 0.37).r * 0.65 + texture2D(map, q * 0.31 + 0.2).r * 0.55;
            swirl += grain * (1.0 - abs(age * 2.0 - 1.0));
          }
          float bands = smoothstep(0.42, 0.95, swirl);
          float disk = bands * exp(-reach * (1.05 - 0.45 * surge)) * smoothstep(0.02, 0.35, reach);
          float ring = exp(-pow((d - 1.10) / 0.055, 2.0)) * 1.25 + exp(-pow((d - 1.32) / 0.05, 2.0)) * 0.35;
          float veil = exp(-reach * 0.85) * 0.30 * (1.0 + surge);
          float edge = smoothstep(${HOLE_REACH.toFixed(1)}, 3.0, d);
          vec3 light = mix(cold, hot, exp(-reach * 1.5)) * (disk * 1.7 * (1.0 + surge * 0.8) + veil) + hot * ring * (1.0 + surge * 0.6);
          float inside = smoothstep(1.03, 0.97, d);
          float alpha = clamp(max(disk * 1.3, max(ring, veil + 0.35 * exp(-reach * 0.7))), 0.0, 1.0) * edge;
          gl_FragColor = vec4(mix(light, vec3(0.0), inside), mix(alpha, 1.0, inside));
        }`
    })
  );
  mesh.scale.setScalar(radius * HOLE_REACH);
  mesh.renderOrder = -420;
  mesh.userData.ball = radius;
  turnsToEye(mesh, 'globe');
  mesh.userData.tick = (surging = 0) => {
    uniforms.time.value = performance.now() / 1000;
    uniforms.surge.value = surging;
  };
  return mesh;
}

// ---------- Estación, objetos y minas ----------
// La estación mide unas diez naves de lado a lado. Ventanas, muelles y lanzaderas dan la escala
function createStation(light) {
  const parts = { primary: [], secondary: [], metal: [], dark: [], glow: [], amber: [] };
  // Ubica una pieza a cierta distancia del centro y ángulo, mirando hacia afuera
  const place = (role, geometry, angle, distance, y = 0) =>
    parts[role].push(geometry.translate(distance, y, 0).rotateY(-angle));
  const around = (count, draw, offset = 0) => {
    for (let i = 0; i < count; i++) draw(offset + (i * Math.PI * 2) / count, i);
  };
  const box = (x, y, z) => new THREE.BoxGeometry(x, y, z);
  const torus = (radius, thick) => new THREE.TorusGeometry(radius, thick, 10, 96).rotateX(Math.PI / 2);
  const arm = (radius, length) => new THREE.CylinderGeometry(radius, radius, length, 10).rotateZ(Math.PI / 2);

  // Torre central
  parts.primary.push(new THREE.CylinderGeometry(6.4, 7.8, 4, 28));
  parts.secondary.push(new THREE.CylinderGeometry(8.4, 8.4, 1.2, 28).translate(0, -1, 0));
  parts.primary.push(new THREE.CylinderGeometry(3.6, 5.6, 2.4, 24).translate(0, 3.1, 0));
  parts.metal.push(new THREE.CylinderGeometry(0.25, 0.5, 5, 8).translate(0, 7, 0));
  parts.metal.push(new THREE.CylinderGeometry(1.8, 0.5, 0.7, 16).translate(1.9, 4.9, 1.2));
  around(36, (angle) => place('glow', box(0.25, 0.4, 0.6), angle, 7.35, 0.4));
  around(20, (angle) => place('amber', box(0.25, 0.35, 0.5), angle, 5.05, 2.8));
  // Anillos y rayos
  parts.secondary.push(torus(26, 1.6), torus(14.5, 0.7));
  around(4, (angle) => {
    place('secondary', arm(1.05, 19), angle, 16);
    place('primary', box(4.4, 2.6, 3), angle, 14.5);
    around(5, (_, i) => place('glow', box(0.5, 0.2, 0.5), angle, 17.6 + i * 1.6, 1));
  });
  // Paneles solares entre los anillos
  around(
    4,
    (angle) => {
      [-1, 1].forEach((side) => {
        const panel = () => box(7.6, 0.18, 3.4).translate(0, 0, side * 2.2);
        place('dark', panel(), angle, 20);
        for (let i = 0; i < 4; i++) {
          place('metal', box(0.14, 0.24, 3.5).translate(0, 0, side * 2.2), angle, 17.1 + i * 1.95);
        }
      });
      place('metal', arm(0.3, 9), angle, 20);
    },
    Math.PI / 4
  );
  // Módulos del anillo, con filas de ventanas
  around(
    16,
    (angle, i) => {
      place(i % 4 ? 'primary' : 'secondary', box(4.6, 3.4, 5.6), angle, 26);
      place('metal', box(2.6, 0.8, 3.2), angle, 26, 2);
      for (let w = 0; w < 6; w++) {
        const lit = (i * 7 + w * 5) % 9 < 6;
        const z = -2.2 + w * 0.88;
        place(lit ? 'glow' : 'dark', box(0.2, 0.42, 0.5).translate(0, 0, z), angle, 28.35, 0.5);
        place(lit ? 'dark' : 'amber', box(0.2, 0.42, 0.5).translate(0, 0, z), angle, 28.35, -0.6);
        place(lit ? 'amber' : 'dark', box(0.42, 0.2, 0.5).translate(0, 0, z), angle, 24.6, 1.72);
      }
    },
    Math.PI / 16
  );
  // Muelles con lanzaderas amarradas
  const lamps = [];
  around(4, (angle, i) => {
    place('metal', box(9, 0.9, 1.5), angle, 32);
    place('secondary', box(2, 1.4, 3.4), angle, 36);
    [-1, 1].forEach((side) => {
      if ((i + side) % 3 === 0) return;
      const at = (geometry) => geometry.translate(0, 0, side * 2.3);
      place('primary', at(hullGeometry(1.2, 0.8, 2.8, 0.7)), angle, 33.2, 0.4);
      place('amber', at(box(0.5, 0.25, 0.3)).translate(0, 0, -1.4), angle, 33.2, 0.5);
    });
    lamps.push([Math.cos(angle) * 37.2, 1.2, Math.sin(angle) * 37.2]);
  });

  const station = new THREE.Group();
  const solid = (color, metalness, roughness) =>
    new THREE.MeshStandardMaterial({ color, metalness, roughness, map: platingTexture(), envMapIntensity: 0.75 });
  const materials = {
    primary: solid(0xc2ccd8, 0.4, 0.45),
    secondary: solid(0x66738a, 0.55, 0.45),
    metal: solid(0x98a2b0, 0.85, 0.36),
    dark: new THREE.MeshStandardMaterial({ color: 0x16264e, metalness: 0.7, roughness: 0.25 }),
    glow: new THREE.MeshBasicMaterial({ color: 0xa8ecff }),
    amber: new THREE.MeshBasicMaterial({ color: 0xffd27a })
  };
  const shapes = cached('station', () =>
    Object.entries(parts).map(([role, list]) => {
      const geometry = mergeParts(list);
      const { array } = geometry.attributes.uv;
      array.forEach((value, i) => (array[i] = value * 0.42)); // chapas más grandes que las de una nave
      return [role, geometry];
    })
  );
  shapes.forEach(([role, geometry]) => station.add(new THREE.Mesh(geometry, materials[role])));
  const dome = new THREE.Mesh(
    new THREE.SphereGeometry(2.7, 20, 12, 0, Math.PI * 2, 0, Math.PI / 2).translate(0, 4.2, 0),
    new THREE.MeshStandardMaterial({ color: 0x4ac8ff, metalness: 0.2, roughness: 0.08, envMapIntensity: 1.3 })
  );
  station.add(dome, createSprite(glowTexture(), 120, { color: light, opacity: 0.28, additive: true, y: -4, order: -300 }));
  // Balizas: destellan de a una
  const beacons = [...lamps, [0, 9.6, 0]].map(([x, y, z], i) => {
    const beacon = createSprite(glowTexture(), 5, { color: i % 2 ? 0xff4a4a : 0x5dffb0, additive: true, order: 30, face: true });
    beacon.position.set(x, y, z);
    const holder = new THREE.Group(); // no gira con la estación
    holder.position.copy(beacon.position);
    beacon.position.set(0, 0, 0);
    holder.add(beacon);
    station.add(holder);
    return { beacon, holder, phase: i / (lamps.length + 1) };
  });
  station.userData.tick = () => {
    station.rotation.y += 0.0012;
    const now = performance.now() / 2200;
    beacons.forEach(({ beacon, holder, phase }) => {
      holder.rotation.y = -station.rotation.y;
      beacon.material.opacity = Math.max(0.08, Math.sin((now + phase) * Math.PI * 2)) ** 6;
    });
  };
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
  artifact: () => new THREE.OctahedronGeometry(1.7, 0).scale(0.8, 1.15, 0.8),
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
  boomerang: () => mergeParts(spikes(3, () => wingGeometry(4.6, 0.5, 1.2, 0.8, 0.4, 1)))
};
const propGeometry = (kind) =>
  cached(`prop/${kind}`, () => {
    const geometry = PROPS[kind]();
    geometry.userData.shared = true;
    return geometry;
  });
// tone: color de la rareza, en los artefactos
function createLoot(type, tone) {
  if (type === 'mine') return createProp(propGeometry('mine'), 0x7f93a8, 4, { glow: 0x5cc8ff, metalness: 0.8 });
  const { color } = CONFIG.artifacts[type];
  if (type === 'scrap')
    return createProp(propGeometry('scrap'), 0xd8a860, 3, { glow: color, metalness: 0.75, emissive: 0.15 });
  if (type === 'crate') return createProp(propGeometry('crate'), 0x9a70c8, 5, { glow: color, emissive: 0.25 });
  if (type === 'artifact') {
    const loot = createProp(propGeometry('artifact'), tone, 5, { emissive: 0.45, metalness: 0.2 });
    loot.add(createSprite(ringTexture(), 6.5, { color: tone, additive: true, face: true, order: 10 }));
    return loot;
  }
  const loot = createProp(propGeometry('capsule'), color, 4, { emissive: 0.7, metalness: 0.1 });
  loot.add(createSprite(ringTexture(), 5.4, { color, additive: true, face: true, order: 10 }));
  return loot;
}
// Flecha de destino: punta de navegación con borde oscuro, para que se lea sobre cualquier fondo
const arrowPath = (ctx, size) => {
  ctx.beginPath();
  ctx.moveTo(0, -size);
  ctx.lineTo(size * 0.78, size * 0.72);
  ctx.quadraticCurveTo(size * 0.7, size * 0.86, size * 0.54, size * 0.76);
  ctx.lineTo(0, size * 0.4);
  ctx.lineTo(-size * 0.54, size * 0.76);
  ctx.quadraticCurveTo(-size * 0.7, size * 0.86, -size * 0.78, size * 0.72);
  ctx.closePath();
};
// La misma punta como figura, con la forma hacia +z
const arrowGeometry = (size, grow) =>
  cached(`arrow/${size}/${grow}`, () => {
    const shape = new THREE.Shape();
    const outline = [
      [0, -1],
      [0.78, 0.74],
      [0.62, 0.84],
      [0, 0.44],
      [-0.62, 0.84],
      [-0.78, 0.74]
    ];
    outline.forEach(([x, y], i) => {
      // grow: borde parejo hacia afuera
      const length = Math.hypot(x, y - 0.1) || 1;
      const point = [(x + (x / length) * grow) * size, -(y + ((y - 0.1) / length) * grow) * size];
      if (i) shape.lineTo(...point);
      else shape.moveTo(...point);
    });
    const geometry = new THREE.ShapeGeometry(shape).rotateX(Math.PI / 2);
    geometry.userData.shared = true;
    return geometry;
  });
function createWaypointArrow() {
  const layer = (grow, color, order) => {
    const material = new THREE.MeshBasicMaterial({ color, side: THREE.DoubleSide, transparent: true, depthTest: false });
    const mesh = new THREE.Mesh(arrowGeometry(2.1, grow), material);
    mesh.renderOrder = order;
    return mesh;
  };
  const arrow = new THREE.Group();
  const halo = createSprite(glowTexture(), 9, { color: 0xffb020, opacity: 0.45, additive: true, order: 58 });
  arrow.add(halo, layer(0.2, 0x2a1a02, 59), layer(0, 0xffcf4a, 60));
  return arrow;
}

// ---------- Disparos ----------
const orbTexture = (hex) =>
  cached(`orb/${hex}`, () =>
    paintLight(128, 128, (ctx, w) => {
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
    asStrip(paintLight(128, 256, (ctx, w, h) => {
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
    }))
  );
// Bocanada irregular, para fuego y ácido
const puffTexture = () =>
  cached('puff', () =>
    paintLight(128, 128, (ctx, w) => {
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
const createEnemyShot = (boss, side) => {
  const color = { ion: 0x3cc0ff, sarn: 0x9aff2a }[side] ?? (boss ? 0xff2a6a : 0xff3a22);
  return createSprite(streakTexture(color), boss ? [2.8, 9] : [2.1, 6.5], { additive: true, order: 60 });
};
// Orienta una tira en una dirección, de frente a la cámara para que no se vea angosta
const VIEW = new THREE.Vector3(0, Math.SQRT1_2, Math.SQRT1_2);
const toEye = (spot) => (Eye.on ? Eye.spot.clone().sub(spot).normalize() : VIEW);
function faceStrip(mesh, direction) {
  const z = direction.clone().normalize();
  const x = new THREE.Vector3().crossVectors(VIEW, z).normalize();
  mesh.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(x, new THREE.Vector3().crossVectors(z, x), z));
}

// Rayo recto: tira con el centro blanco. Se ubica con placeBeam
const beamTexture = (hex) =>
  cached(`beam/${hex}`, () =>
    asStrip(paintLight(64, 4, (ctx, w, h) => {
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
    }))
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
  const view = toEye(from.clone().add(to).multiplyScalar(0.5));
  const across = new THREE.Vector3().crossVectors(view, line).normalize();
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
        const side = new THREE.Vector3().crossVectors(view, b.clone().sub(a)).normalize();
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
        uniforms: { scale: this.scale, eye: EYE },
        transparent: true,
        depthTest: false,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        vertexShader: `attribute vec3 tint; attribute float size; uniform float scale; uniform float eye; varying vec3 color_;
          void main() {
            color_ = tint;
            gl_PointSize = size * scale;
            gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
            if (eye > 0.5) gl_PointSize = min(gl_PointSize / max(gl_Position.w, 0.1), 120.0);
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
  // Desde la cabina las tapa lo que tienen delante
  look(isInside) {
    this.points.material.depthTest = isInside;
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
  shift(dx, dz) {
    this.items.forEach((item) => {
      item.x += dx;
      item.z += dz;
    });
  }
  clear() {
    this.items.forEach((item) => (item.life = 0));
  }
}

// ---------- Humo ----------
// Las partículas de arriba son luces: se suman al fondo. Este humo lo tapa, crece y se deshace. Solo para naves rotas:
// los motores no echan humo, echan plasma (ver SpaceShooter.plasma)
class Smoke {
  constructor(scene, count = 60) {
    this.next = 0;
    this.items = Array.from({ length: count }, () => {
      const mesh = new THREE.Mesh(
        facePlane,
        new THREE.MeshBasicMaterial({ alphaMap: puffTexture(), transparent: true, depthWrite: false, opacity: 0 })
      );
      mesh.renderOrder = 4;
      mesh.visible = false;
      turnsToEye(mesh, 'face');
      scene.add(mesh);
      return { mesh, life: 0 };
    });
  }
  // grow: cuántas veces su tamaño llega a medir. heat: 0 a 1, cuánto lo enciende el motor al nacer
  emit(x, y, z, { vx = 0, vz = 0, size = 2, grow = 3, life = 90, opacity = 0.5, color = 0xaab2c0, heat = 0 }) {
    const item = this.items[this.next];
    this.next = (this.next + 1) % this.items.length;
    Object.assign(item, { vx, vz, size, grow, life, total: life, opacity, heat, tint: color3(color) });
    item.mesh.position.set(x, y, z);
    item.mesh.setRotationFromAxisAngle(VIEW, Math.random() * Math.PI * 2);
    item.tint.multiplyScalar(0.7 + Math.random() * 0.4);
    item.mesh.visible = true;
    this.draw(item);
  }
  draw({ mesh, life, total, size, grow, opacity, heat, tint }) {
    const age = 1 - life / total;
    mesh.scale.setScalar(size * (1 + (grow - 1) * (1 - (1 - age) ** 2)));
    mesh.material.opacity = opacity * Math.min(1, age * 9) * (1 - age) ** 1.3;
    mesh.material.color.copy(tint).lerp(color3(0xffb070), heat * Math.max(0, 1 - age * 3.5));
  }
  update() {
    this.items.forEach((item) => {
      if (item.life <= 0) return;
      item.life--;
      item.mesh.position.x += item.vx;
      item.mesh.position.z += item.vz;
      item.vx *= 0.965;
      item.vz *= 0.965;
      this.draw(item);
      if (item.life <= 0) item.mesh.visible = false;
    });
  }
  clear() {
    this.items.forEach((item) => {
      item.life = 0;
      item.mesh.visible = false;
    });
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
  26: 'M12 3v18M7 6l2 12M17 6l-2 12M3 11l3 8M21 11l-3 8',
  27: 'M12 3 4 17h16zM12 3v14M2 10l6 2M16 12l6-3M17 14l5 1',
  28: 'M12 10v4M9 7v10M15 7v10M6 4v16M18 4v16M3 9v6M21 9v6',
  29: 'M7 12a4 4 0 0 1 0-8 5 5 0 0 1 10-1 4.5 4.5 0 0 1 0 9zM8 15l-1 4M12 15l-1 6M16 15l-1 4',
  30: 'M12 2v20M12 2l4 7h-8zM7 15c3 3 7 3 10 0M9 21h6',
  31: 'M12 11a2 2 0 1 0 0 4a2 2 0 0 0 0-4M5 5l3 3M19 5l-3 3M3 13h4M21 13h-4M6 20l3-3M18 20l-3-3M12 3v4',
  32: 'M12 2v7M12 15v7M8 9h8l-2 6h-4zM4 4l4 5M20 4l-4 5M4 20l5-5M20 20l-5-5',
  33: 'M12 21c-6-4-9-7-9-11a4.5 4.5 0 0 1 9-1 4.5 4.5 0 0 1 9 1c0 4-3 7-9 11zM9 12l3 2 3-2',
  34: 'M4 3l5 6-3 2 6 3-2 3 8 4M9 9l7-5M12 14l8-4M16 4l4 1',
  35: 'M8 4a3 3 0 1 0 0 6a3 3 0 0 0 0-6M16 7a3 3 0 1 0 0 6a3 3 0 0 0 0-6M10 14a3.500 3.500 0 1 0 0 7a3.500 3.500 0 0 0 0-7',
  36: 'M6 3v5M6 11v5M12 2v6M12 11v6M18 3v5M18 11v5M6 19v2M12 20v2M18 19v2',
  37: 'M12 4a8 8 0 1 0 8 8M12 9a3 3 0 1 0 3 3M12 4l3-2M20 12l2 3M12 20l-3 2M4 12l-2-3',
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
