/*
 * Modelos hechos de figuras simples. Una receta es una lista de figuras:
 *   { shape, size: [ancho, alto, fondo], at: [x, y, z], turn: [x, y, z] en grados, color, twin, glow, top, arc }
 * shape: box, soft, ball, half, cylinder, cone, pyramid, roof, ring, rock. Adelante es +z, arriba +y, y +x queda a la izquierda.
 * color 'team' toma el del equipo. twin la repite en espejo. glow brilla sola. top: ancho de arriba del cilindro. arc: qué parte del aro.
 * También se puede usar un archivo: model: { file: './games/mi-juego/auto.glb', scale: 1 }.
 * Índice: figuras · build (receta a geometría) · Batch (muchas copias en un solo dibujo) · Library · Portraits (fotos para los botones)
 */
import * as THREE from '../vendor/three.js';
import { random } from '../rules/base.js';

const RAD = Math.PI / 180;
export const SHAPES = { box: 'Caja', soft: 'Caja redondeada', ball: 'Bola', half: 'Media bola', cylinder: 'Cilindro', cone: 'Cono', pyramid: 'Pirámide', roof: 'Techo', ring: 'Aro', rock: 'Roca' };

// ---------- Figuras ----------
// Todas miden 1 x 1 x 1 y se estiran con size, salvo soft y ring, que cuidan su borde
function softBox([w, h, d]) {
  const geometry = new THREE.BoxGeometry(w, h, d, 4, 4, 4);
  const radius = Math.min(w, h, d) * 0.3;
  const { position, normal } = geometry.attributes;
  const spot = new THREE.Vector3();
  const inner = new THREE.Vector3();
  const half = new THREE.Vector3(w / 2 - radius, h / 2 - radius, d / 2 - radius);
  for (let i = 0; i < position.count; i++) {
    spot.fromBufferAttribute(position, i);
    inner.copy(spot).clamp(half.clone().negate(), half);
    spot.sub(inner).normalize();
    normal.setXYZ(i, spot.x, spot.y, spot.z);
    spot.multiplyScalar(radius).add(inner);
    position.setXYZ(i, spot.x, spot.y, spot.z);
  }
  return geometry;
}
function roof() {
  // La cumbrera va a lo ancho
  const [a, b, c, d, e, f] = [[-0.5, -0.5, 0.5], [0.5, -0.5, 0.5], [0.5, -0.5, -0.5], [-0.5, -0.5, -0.5], [-0.5, 0.5, 0], [0.5, 0.5, 0]];
  const faces = [a, b, f, a, f, e, c, d, e, c, e, f, b, c, f, d, a, e, d, c, b, d, b, a];
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(faces.flat(), 3));
  geometry.computeVertexNormals();
  return geometry;
}
function rock() {
  const geometry = new THREE.IcosahedronGeometry(0.5, 1);
  const { position } = geometry.attributes;
  const known = new Map();
  const next = random(11);
  for (let i = 0; i < position.count; i++) {
    const key = [position.getX(i), position.getY(i), position.getZ(i)].map((value) => value.toFixed(3)).join();
    if (!known.has(key)) known.set(key, 0.84 + next() * 0.3);
    const grow = known.get(key);
    position.setXYZ(i, position.getX(i) * grow, position.getY(i) * grow, position.getZ(i) * grow);
  }
  geometry.computeVertexNormals();
  return geometry;
}
function half() {
  const dome = new THREE.SphereGeometry(0.5, 18, 8, 0, Math.PI * 2, 0, Math.PI / 2);
  return dome.scale(1, 2, 1).translate(0, -0.5, 0);
}
// Lo chico lleva menos caras: de lejos se ve igual y se dibuja mucho más rápido
const fine = ({ size, isNear }, around, tall = 0) => {
  const big = isNear ? 1 : Math.max(...size);
  const share = big < 0.2 ? 0.4 : big < 0.6 ? 0.65 : 1;
  return [Math.max(5, Math.round(around * share)), Math.max(4, Math.round(tall * share))];
};
const MAKE = {
  box: () => new THREE.BoxGeometry(1, 1, 1),
  soft: ({ size }) => softBox(size),
  ball: (item) => new THREE.SphereGeometry(0.5, ...fine(item, 16, 10)),
  half,
  cylinder: (item) => new THREE.CylinderGeometry(0.5 * (item.top ?? 1), 0.5, 1, fine(item, item.isNear ? 32 : 18)[0]),
  cone: (item) => new THREE.ConeGeometry(0.5, 1, fine(item, 14)[0]),
  pyramid: () => new THREE.ConeGeometry(Math.SQRT1_2, 1, 4).rotateY(Math.PI / 4).toNonIndexed(),
  roof,
  ring: ({ size: [w, h, d], arc = 1 }) => {
    const tube = Math.min(d / 2, Math.min(w, h) / 4);
    return new THREE.TorusGeometry(Math.min(w, h) / 2 - tube, tube, 8, 24, Math.PI * 2 * arc).rotateZ(-Math.PI * arc + Math.PI / 2 - Math.PI / 2).scale(1, 1, d / 2 / tube);
  },
  rock
};
const isSized = (shape) => shape === 'soft' || shape === 'ring';

export function shapeOf(item, isMirror = false) {
  const { shape = 'box', size = [1, 1, 1], at = [0, 0, 0], turn = [0, 0, 0] } = item;
  const made = (MAKE[shape] ?? MAKE.box)({ ...item, size });
  const geometry = made.index ? made.toNonIndexed() : made;
  if (shape === 'pyramid') geometry.computeVertexNormals();
  const side = isMirror ? -1 : 1;
  const matrix = new THREE.Matrix4().compose(
    new THREE.Vector3(at[0] * side, at[1], at[2]),
    new THREE.Quaternion().setFromEuler(new THREE.Euler(turn[0] * RAD, turn[1] * RAD * side, turn[2] * RAD * side, 'YXZ')),
    isSized(shape) ? new THREE.Vector3(1, 1, 1) : new THREE.Vector3(...size.map((value) => Math.max(0.001, value)))
  );
  return geometry.applyMatrix4(matrix);
}

// ---------- De receta a geometría ----------
// Tres partes: body (con sus colores), team (del color del equipo) y glow (brilla sola). Cada una puede faltar
export function build(recipe) {
  const parts = { body: [], team: [], glow: [] };
  recipe.forEach((item) => {
    const isTeam = item.color === 'team';
    const color = new THREE.Color(isTeam ? '#ffffff' : (item.color ?? '#cccccc'));
    const copies = item.twin ? [false, true] : [false];
    copies.forEach((isMirror) => parts[item.glow ? 'glow' : isTeam ? 'team' : 'body'].push([shapeOf(item, isMirror), color]));
  });
  return Object.fromEntries(Object.entries(parts).map(([key, list]) => [key, list.length ? join(list) : null]));
}
function join(list) {
  const count = list.reduce((sum, [geometry]) => sum + geometry.attributes.position.count, 0);
  const [position, normal, color] = [new Float32Array(count * 3), new Float32Array(count * 3), new Float32Array(count * 3)];
  let at = 0;
  list.forEach(([geometry, tint]) => {
    position.set(geometry.attributes.position.array, at);
    normal.set(geometry.attributes.normal.array, at);
    for (let i = at; i < at + geometry.attributes.position.array.length; i += 3) {
      const shade = 0.8 + 0.2 * Math.min(1, Math.max(0, position[i + 1] / 0.6)); // más oscuro contra el piso
      color.set([tint.r * shade, tint.g * shade, tint.b * shade], i);
    }
    at += geometry.attributes.position.array.length;
    geometry.dispose();
  });
  const joined = new THREE.BufferGeometry();
  joined.setAttribute('position', new THREE.BufferAttribute(position, 3));
  joined.setAttribute('normal', new THREE.BufferAttribute(normal, 3));
  joined.setAttribute('color', new THREE.BufferAttribute(color, 3));
  return joined;
}

// ---------- Muchas copias ----------
const MATERIALS = {
  body: new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.82 }),
  team: new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.7 }),
  glow: new THREE.MeshBasicMaterial({ vertexColors: true })
};
// Dibuja todas las piezas de un tipo de una sola vez. En cada cuadro: clear, add por cada una y flush
export class Batch {
  constructor(scene, layers, { hasShadow = true, size = 16 } = {}) {
    Object.assign(this, { scene, layers, hasShadow, size: 0, count: 0, meshes: [] });
    this.grow(size);
  }
  grow(size) {
    const old = this.meshes;
    this.meshes = this.layers.map(({ geometry, material, role }) => {
      const mesh = new THREE.InstancedMesh(geometry, material, size);
      mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
      mesh.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(size * 3).fill(1), 3);
      mesh.castShadow = this.hasShadow && role !== 'glow';
      mesh.receiveShadow = role !== 'glow';
      mesh.frustumCulled = false;
      mesh.userData.role = role;
      this.scene.add(mesh);
      return mesh;
    });
    old.forEach((mesh, i) => {
      this.meshes[i].instanceMatrix.array.set(mesh.instanceMatrix.array);
      this.meshes[i].instanceColor.array.set(mesh.instanceColor.array);
      this.scene.remove(mesh);
      mesh.dispose();
    });
    this.size = size;
  }
  clear() {
    this.count = 0;
  }
  // light: cuánto brilla de más, para el destello al recibir un golpe
  add(matrix, team = null, light = 1) {
    if (this.count === this.size) this.grow(this.size * 2);
    const i = this.count++;
    for (const mesh of this.meshes) {
      mesh.setMatrixAt(i, matrix);
      const { array } = mesh.instanceColor;
      const tint = mesh.userData.role === 'team' && team;
      array[i * 3] = (tint ? team.r : 1) * light;
      array[i * 3 + 1] = (tint ? team.g : 1) * light;
      array[i * 3 + 2] = (tint ? team.b : 1) * light;
    }
  }
  flush() {
    for (const mesh of this.meshes) {
      mesh.count = this.count;
      mesh.visible = this.count > 0;
      mesh.instanceMatrix.needsUpdate = true;
      mesh.instanceColor.needsUpdate = true;
    }
  }
  dispose() {
    this.meshes.forEach((mesh) => {
      this.scene.remove(mesh);
      mesh.dispose();
    });
  }
}

// ---------- Los modelos de un juego ----------
export class Library {
  constructor(game) {
    this.game = game;
    this.known = new Map();
  }
  // Los modelos de archivo se bajan antes de empezar
  async load() {
    const files = Object.entries(this.game.models).concat(Object.values(this.game.units).map(({ model }) => [model, model])).filter(([, model]) => model?.file);
    if (!files.length) return;
    const { GLTFLoader } = await import('../vendor/gltf.js');
    await Promise.all(
      files.map(async ([key, { file, scale = 1, turn = 0, lift = 0 }]) => {
        const { scene } = await new GLTFLoader().loadAsync(new URL(file, document.baseURI).href);
        scene.updateMatrixWorld(true);
        const fit = new THREE.Matrix4().compose(new THREE.Vector3(0, lift, 0), new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), turn * RAD), new THREE.Vector3(scale, scale, scale));
        const layers = [];
        scene.traverse((mesh) => {
          // En un archivo, el material que se llame team toma el color del equipo
          if (mesh.isMesh) layers.push({ geometry: mesh.geometry.clone().applyMatrix4(mesh.matrixWorld).applyMatrix4(fit), material: mesh.material, role: mesh.material.name === 'team' ? 'team' : 'body' });
        });
        this.known.set(key, layers);
      })
    );
  }
  layersOf(model) {
    if (!this.known.has(model)) {
      const recipe = Array.isArray(model) ? model : this.game.models[model];
      const parts = build(Array.isArray(recipe) ? recipe : [{ shape: 'box', size: [0.8, 0.8, 0.8], at: [0, 0.4, 0], color: '#cc44aa' }]);
      this.known.set(model, Object.entries(parts).filter(([, geometry]) => geometry).map(([role, geometry]) => ({ geometry, material: MATERIALS[role], role })));
    }
    return this.known.get(model);
  }
  // Un solo ejemplar, para la cabina, la obra que se está por ubicar y las fotos
  single(model, team = '#ffffff', change = (material) => material) {
    const group = new THREE.Group();
    this.layersOf(model).forEach(({ geometry, material, role }) => {
      const own = change(role === 'team' ? Object.assign(material.clone(), { color: new THREE.Color(team) }) : material);
      const mesh = new THREE.Mesh(geometry, own);
      mesh.castShadow = role !== 'glow';
      group.add(mesh);
    });
    return group;
  }
}

// ---------- Fotos ----------
// Una imagen de cada pieza, para los botones y las tarjetas
export class Portraits {
  constructor(library, size = 160) {
    Object.assign(this, { library, size, made: new Map() });
    this.canvas = Object.assign(document.createElement('canvas'), { width: size, height: size });
  }
  of(model, team) {
    const key = `${typeof model === 'string' ? model : JSON.stringify(model)}|${team}`;
    if (!this.made.has(key)) this.made.set(key, this.take(model, team));
    return this.made.get(key);
  }
  take(model, team) {
    this.renderer ??= new THREE.WebGLRenderer({ canvas: this.canvas, alpha: true, antialias: true, preserveDrawingBuffer: true });
    const scene = new THREE.Scene();
    scene.add(new THREE.HemisphereLight('#ffffff', '#8c8478', 2.2));
    const sun = new THREE.DirectionalLight('#fff4de', 2.6);
    sun.position.set(-2, 4, 3);
    scene.add(sun);
    const subject = this.library.single(model, team);
    scene.add(subject);
    const ball = new THREE.Box3().setFromObject(subject).getBoundingSphere(new THREE.Sphere());
    const camera = new THREE.PerspectiveCamera(24, 1, 0.1, 200);
    const far = (ball.radius / Math.sin(12 * RAD)) * 0.94;
    camera.position.copy(ball.center).add(new THREE.Vector3(-0.55, 0.52, 0.85).normalize().multiplyScalar(far));
    camera.lookAt(ball.center);
    this.renderer.render(scene, camera);
    return this.canvas.toDataURL();
  }
  dispose() {
    this.renderer?.dispose();
    this.renderer?.forceContextLoss();
  }
}
