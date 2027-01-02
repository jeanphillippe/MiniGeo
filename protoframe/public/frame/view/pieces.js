/*
 * Dibuja las piezas: elige la copia, la pone en su lugar y le da vida según move (salta al caminar, rueda, flota).
 */
import * as THREE from '../vendor/three.js';
import { Batch } from './models.js';

const UP = new THREE.Vector3(0, 1, 0);

export class Pieces {
  constructor(scene, mirror, library) {
    Object.assign(this, { scene, mirror, library, batches: new Map(), life: new Map() });
    this.matrix = new THREE.Matrix4();
    this.spot = new THREE.Vector3();
    this.turn = new THREE.Quaternion();
    this.lean = new THREE.Quaternion();
    this.size = new THREE.Vector3();
    this.colors = new Map();
  }
  colorOf(piece) {
    const text = this.mirror.colorOf(piece);
    if (!this.colors.has(text)) this.colors.set(text, new THREE.Color(text));
    return this.colors.get(text);
  }
  // Algo que le pasó a una pieza: lunge (pega o dispara)
  note(id, name, time) {
    const life = this.life.get(id);
    if (life) life[name] = time;
  }
  // hidden: la pieza propia, cuando se mira desde adentro
  draw(time, secs, hidden = 0) {
    const { mirror } = this;
    for (const batch of this.batches.values()) batch.clear();
    for (const [id] of this.life) if (!mirror.pieces.has(id)) this.life.delete(id);
    for (const piece of mirror.pieces.values()) {
      if (piece.id === hidden) continue;
      if (!this.batches.has(piece.type)) this.batches.set(piece.type, new Batch(this.scene, this.library.layersOf(piece.def.model)));
      if (!this.life.has(piece.id)) this.life.set(piece.id, { x: piece.x, z: piece.z, step: piece.id, born: time, lean: 0, lunge: -9 });
      const life = this.life.get(piece.id);
      this.pose(piece, life, time, secs);
      const light = time - (piece.hurtAt ?? -9) < 0.1 ? 2.2 : 1;
      this.batches.get(piece.type).add(this.matrix, this.colorOf(piece), light);
    }
    for (const batch of this.batches.values()) batch.flush();
  }
  pose(piece, life, time, secs) {
    const { def, x, z, r, state, extra } = piece;
    const moved = Math.hypot(x - life.x, z - life.z);
    const speed = secs > 0 ? moved / secs : 0;
    Object.assign(life, { x, z });
    let y = 0;
    let [pitch, roll] = [0, 0];
    let [wide, tall] = [1, 1];
    if (def.move === 'hop') {
      life.step += moved * (2.6 / Math.max(0.35, piece.size));
      const isGoing = speed > 0.2;
      life.lean += ((isGoing ? 1 : 0) - life.lean) * Math.min(1, secs * 10);
      y = Math.abs(Math.sin(life.step)) * 0.22 * piece.size * life.lean;
      roll = Math.sin(life.step) * 0.1 * life.lean;
      pitch = 0.07 * life.lean;
      if (state === 3) pitch = Math.max(0, Math.sin(time * 9 + piece.id)) * 0.35; // trabaja
    } else if (def.move === 'roll') {
      const spin = Math.atan2(Math.sin(r - (life.r ?? r)), Math.cos(r - (life.r ?? r)));
      life.r = r;
      life.lean += ((secs > 0 ? Math.max(-1, Math.min(1, spin / secs / 4)) : 0) * Math.min(1, speed / 3) - life.lean) * Math.min(1, secs * 7);
      roll = -life.lean * 0.1;
      life.step += moved * 5;
      y = Math.abs(Math.sin(life.step)) * 0.03;
    } else if (def.move === 'float') {
      y = 0.12 + Math.sin(time * 2.6 + piece.id) * 0.08;
    }
    const since = time - life.lunge;
    const push = since >= 0 && since < 0.24 && !piece.foot ? Math.sin((since / 0.24) * Math.PI) : 0;
    const way = def.move === 'roll' ? -0.1 : 0.22; // un vehículo retrocede al disparar
    const age = time - life.born;
    if (age < 0.25 && !def.isBuilding && def.speed) wide = tall = 0.4 + 0.6 * (age / 0.25);
    if (extra < 0) tall = 0.12 + 0.88 * (1 + extra / 1000); // obra a medias
    if (def.move === 'float') this.turn.setFromAxisAngle(UP, time * 1.8 + piece.id);
    else this.turn.setFromAxisAngle(UP, def.isBuilding ? 0 : r);
    this.lean.setFromEuler(new THREE.Euler(pitch + push * (way > 0 ? 0.25 : -0.05), 0, roll));
    this.turn.multiply(this.lean);
    this.spot.set(x + Math.sin(r) * push * way, y, z + Math.cos(r) * push * way);
    this.matrix.compose(this.spot, this.turn, this.size.set(wide, tall, wide));
  }
}

// Aros en el piso: lo elegido, el destino de una orden, el punto de reunión
export class Marks {
  constructor(scene) {
    const flat = (geometry) => geometry.rotateX(-Math.PI / 2);
    const material = (opacity) => new THREE.MeshBasicMaterial({ transparent: true, opacity, depthWrite: false });
    this.rings = this.make(scene, flat(new THREE.RingGeometry(0.88, 1, 40)), material(0.95));
    this.discs = this.make(scene, flat(new THREE.CircleGeometry(1, 40)), material(0.16));
    this.frames = this.make(scene, flat(new THREE.RingGeometry(0.94, 1, 4, 1).rotateZ(Math.PI / 4)), material(0.95));
    this.matrix = new THREE.Matrix4();
    this.color = new THREE.Color();
  }
  make(scene, geometry, material) {
    const mesh = new THREE.InstancedMesh(geometry, material, 260);
    mesh.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(260 * 3), 3);
    mesh.frustumCulled = false;
    mesh.renderOrder = 2;
    scene.add(mesh);
    return mesh;
  }
  clear() {
    [this.rings, this.discs, this.frames].forEach((mesh) => (mesh.count = 0));
  }
  put(mesh, x, z, sx, sz, color, y = 0.06) {
    if (mesh.count >= 260) return;
    this.matrix.makeScale(sx, 1, sz).setPosition(x, y, z);
    mesh.setMatrixAt(mesh.count, this.matrix);
    mesh.setColorAt(mesh.count++, this.color.set(color));
  }
  ring(x, z, size, color) {
    this.put(this.rings, x, z, size, size, color);
    this.put(this.discs, x, z, size, size, color, 0.05);
  }
  under(piece, color) {
    if (!piece.foot) this.ring(piece.x, piece.z, piece.size * 1.45, color);
    else this.put(this.frames, piece.x, piece.z, (piece.foot[0] / 2 + 0.25) * Math.SQRT2, (piece.foot[1] / 2 + 0.25) * Math.SQRT2, color);
  }
  flush() {
    [this.rings, this.discs, this.frames].forEach((mesh) => {
      mesh.instanceMatrix.needsUpdate = mesh.instanceColor.needsUpdate = true;
    });
  }
}

// La niebla: un velo sobre lo que no se ve
export class Shroud {
  constructor(scene, mirror) {
    const { vision, game } = mirror;
    this.vision = vision;
    this.data = new Uint8Array(vision.now.length * 4);
    this.soft = new Float32Array(vision.now.length).fill(1);
    this.texture = new THREE.DataTexture(this.data, vision.cols, vision.rows);
    this.texture.magFilter = this.texture.minFilter = THREE.LinearFilter;
    const ink = new THREE.Color(game.look.ink).lerp(new THREE.Color(game.look.shade), 0.25);
    this.mesh = new THREE.Mesh(
      new THREE.PlaneGeometry(...game.map.size).rotateX(-Math.PI / 2),
      new THREE.MeshBasicMaterial({ color: ink, alphaMap: this.texture, transparent: true, depthTest: false, depthWrite: false, fog: false })
    );
    this.mesh.scale.z = -1; // la primera fila de la imagen es la de arriba del mapa
    this.mesh.material.side = THREE.DoubleSide;
    this.mesh.renderOrder = 5;
    scene.add(this.mesh);
  }
  update(secs) {
    const { now, known } = this.vision;
    const ease = Math.min(1, secs * 5);
    for (let i = 0; i < now.length; i++) {
      this.soft[i] += ((now[i] ? 0 : known[i] ? 0.4 : 0.93) - this.soft[i]) * ease;
      this.data[i * 4 + 1] = this.soft[i] * 255;
    }
    this.texture.needsUpdate = true;
  }
}
