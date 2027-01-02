/*
 * Lo que pasa rápido: disparos, chispas, humo, aros de explosión y números que suben. Nada de esto cambia la partida.
 */
import * as THREE from '../vendor/three.js';

const MOST = { bits: 500, rings: 40, shots: 300 };
const HEIGHT = 0.62; // a qué altura vuelan los disparos

export class Effects {
  constructor(scene, mirror) {
    Object.assign(this, { mirror, bits: [], rings: [], shots: new Map(), texts: [], early: new Set() });
    const pool = (geometry, material, size) => {
      const mesh = new THREE.InstancedMesh(geometry, material, size);
      mesh.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(size * 3), 3);
      mesh.frustumCulled = false;
      mesh.count = 0;
      scene.add(mesh);
      return mesh;
    };
    this.bitMesh = pool(new THREE.IcosahedronGeometry(1, 1), new THREE.MeshLambertMaterial(), MOST.bits);
    this.ringMesh = pool(new THREE.RingGeometry(0.72, 1, 40).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ transparent: true, opacity: 0.55, depthWrite: false }), MOST.rings);
    this.shotMesh = pool(new THREE.SphereGeometry(1, 10, 8), new THREE.MeshBasicMaterial(), MOST.shots);
    this.matrix = new THREE.Matrix4();
    this.turn = new THREE.Quaternion();
    this.color = new THREE.Color();
  }

  // ---------- Crear ----------
  burst(x, z, { count = 8, color = '#ffffff', speed = 4, size = 0.14, y = 0.5, life = 0.5, rise = 2.5, fall = 9 } = {}) {
    for (let i = 0; i < count && this.bits.length < MOST.bits; i++) {
      const angle = Math.random() * Math.PI * 2;
      const pace = speed * (0.3 + Math.random() * 0.7);
      this.bits.push({ x, y, z, vx: Math.sin(angle) * pace, vy: rise * (0.4 + Math.random()), vz: Math.cos(angle) * pace, size: size * (0.6 + Math.random() * 0.8), color: Array.isArray(color) ? color[i % color.length] : color, age: 0, life: life * (0.7 + Math.random() * 0.6), fall });
    }
  }
  smoke(x, z, count = 8, color = '#d8d0c2', size = 0.4) {
    this.burst(x, z, { count, color, speed: 1.6, size, y: 0.3, life: 0.9, rise: 1.3, fall: -0.4 });
  }
  ring(x, z, size, color, life = 0.45) {
    if (this.rings.length < MOST.rings) this.rings.push({ x, z, size, color, age: 0, life });
  }
  text(x, z, text, color, size = 16) {
    if (this.texts.length > 40) this.texts.shift();
    this.texts.push({ x: x + (Math.random() - 0.5) * 0.5, z, text, color, size, age: 0, life: 0.9 });
  }
  // from: desde dónde sale, si la pieza propia ya está más adelante que en el servidor
  shoot(id, weapon, x, z, angle, target) {
    if (this.early.delete(id)) return; // ya había terminado
    const goal = this.mirror.pieces.get(target);
    this.shots.set(id, { weapon, x, z, angle, target, far: goal ? Math.hypot(goal.x - x, goal.z - z) : 0, gone: 0, age: 0 });
  }
  spend(id, x, z) {
    const shot = this.shots.get(id);
    this.shots.delete(id);
    if (!shot) {
      if (this.early.size > 200) this.early.clear();
      this.early.add(id);
    } else if (!shot.weapon.area) this.burst(x, z, { count: 3, color: shot.weapon.color, speed: 2, size: 0.07, y: HEIGHT, life: 0.25 });
  }

  // ---------- Mover y dibujar ----------
  update(secs) {
    const { matrix, color } = this;
    let i = 0;
    for (const shot of this.shots.values()) {
      shot.age += secs;
      if (shot.age > 6) {
        this.shots.delete(shot.id);
        continue;
      }
      const goal = shot.target && this.mirror.pieces.get(shot.target);
      if (goal) shot.angle = Math.atan2(goal.x - shot.x, goal.z - shot.z);
      const left = goal ? Math.hypot(goal.x - shot.x, goal.z - shot.z) : Infinity;
      const pace = Math.min(shot.weapon.speed * secs, left);
      shot.x += Math.sin(shot.angle) * pace;
      shot.z += Math.cos(shot.angle) * pace;
      shot.gone += pace;
      const arc = shot.far ? Math.sin(Math.min(1, shot.gone / shot.far) * Math.PI) * shot.far * 0.16 : 0;
      if (i >= MOST.shots) continue;
      const { size } = shot.weapon;
      const long = shot.weapon.area ? size : size + Math.min(0.5, shot.weapon.speed * 0.022);
      this.turn.setFromAxisAngle(new THREE.Vector3(0, 1, 0), shot.angle);
      matrix.compose(new THREE.Vector3(shot.x, HEIGHT + arc, shot.z), this.turn, new THREE.Vector3(size, size, long));
      this.shotMesh.setMatrixAt(i, matrix);
      this.shotMesh.setColorAt(i++, color.set(shot.weapon.color));
    }
    this.close(this.shotMesh, i);

    i = 0;
    this.bits = this.bits.filter((bit) => {
      bit.age += secs;
      if (bit.age >= bit.life) return false;
      bit.vy -= bit.fall * secs;
      bit.x += bit.vx * secs;
      bit.y = Math.max(bit.size * 0.5, bit.y + bit.vy * secs);
      bit.z += bit.vz * secs;
      bit.vx *= 1 - 2.2 * secs;
      bit.vz *= 1 - 2.2 * secs;
      const size = bit.size * (1 - (bit.age / bit.life) ** 2);
      matrix.makeScale(size, size, size).setPosition(bit.x, bit.y, bit.z);
      this.bitMesh.setMatrixAt(i, matrix);
      this.bitMesh.setColorAt(i++, color.set(bit.color));
      return true;
    });
    this.close(this.bitMesh, i);

    i = 0;
    this.rings = this.rings.filter((ring) => {
      ring.age += secs;
      if (ring.age >= ring.life) return false;
      const share = ring.age / ring.life;
      const size = ring.size * (0.25 + 0.75 * (1 - (1 - share) ** 3));
      matrix.makeScale(size, 1, size).setPosition(ring.x, 0.08 + i * 0.002, ring.z);
      this.ringMesh.setMatrixAt(i, matrix);
      this.ringMesh.setColorAt(i++, color.set(ring.color));
      return true;
    });
    this.close(this.ringMesh, i);
    this.texts = this.texts.filter((text) => (text.age += secs) < text.life);
  }
  close(mesh, count) {
    mesh.count = count;
    mesh.instanceMatrix.needsUpdate = true;
    mesh.instanceColor.needsUpdate = true;
  }
}
