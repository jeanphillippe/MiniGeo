/*
 * La escena: cámara, luz, cielo y niebla. Dos miradas: desde afuera y desde adentro de la pieza (inside). Pasar de una a otra es un viaje de la cámara.
 * La cabina se dibuja aparte, encima: así una pared cercana nunca se mete adentro.
 */
import * as THREE from '../vendor/three.js';
import { clamp } from '../rules/base.js';

const RAD = Math.PI / 180;
const slow = (share) => share * share * (3 - 2 * share);

export class Stage {
  constructor(canvas, game, library) {
    Object.assign(this, { canvas, game, library });
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFShadowMap;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.autoClear = false;
    this.ratio = Math.min(devicePixelRatio, 2);
    this.scene = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(game.camera.fov, 1, 0.5, 400);
    this.focus = new THREE.Vector3();
    this.goal = new THREE.Vector3();
    this.distance = this.wanted = game.camera.distance;
    this.inside = game.camera.view === 'inside' ? 1 : 0; // 0 afuera, 1 adentro
    this.pose = { yaw: 0, pitch: 0, roll: 0, rush: 0, bob: 0, kick: 0 };
    this.shaking = 0;
    this.isCalm = matchMedia('(prefers-reduced-motion: reduce)').matches;
    this.light();
    this.resize();
    addEventListener('resize', (this.onResize = () => this.resize()));
  }
  light() {
    const { look } = this.game;
    const { scene } = this;
    scene.fog = new THREE.Fog(look.sky, 60, 190);
    scene.add(new THREE.HemisphereLight(new THREE.Color(look.sky).lerp(new THREE.Color('#ffffff'), 0.5), look.shade, 1.9 * look.light));
    this.sun = new THREE.DirectionalLight(look.sun, 3.1 * look.light);
    this.sun.castShadow = true;
    this.sun.shadow.mapSize.setScalar(Math.min(innerWidth, innerHeight) < 600 ? 1024 : 2048);
    this.sun.shadow.bias = -0.0006;
    this.sun.shadow.normalBias = 0.03;
    const height = 0.35 + look.hour * 1.3;
    this.sunWay = new THREE.Vector3(-0.75, height, 0.45).normalize();
    scene.add(this.sun, this.sun.target);
    // Cielo: más claro en el horizonte
    const geometry = new THREE.SphereGeometry(300, 24, 12);
    const top = new THREE.Color(look.sky).lerp(new THREE.Color(look.shade), 0.45);
    const low = new THREE.Color(look.sky);
    const color = [];
    for (let i = 0; i < geometry.attributes.position.count; i++) {
      const up = clamp(geometry.attributes.position.getY(i) / 220, 0, 1);
      color.push(...low.clone().lerp(top, up ** 0.7).toArray());
    }
    geometry.setAttribute('color', new THREE.Float32BufferAttribute(color, 3));
    this.sky = new THREE.Mesh(geometry, new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.BackSide, fog: false, toneMapped: false }));
    scene.add(this.sky);
  }
  resize() {
    const { clientWidth: w, clientHeight: h } = this.canvas.parentElement;
    this.width = Math.max(1, w);
    this.height = Math.max(1, h);
    this.renderer.setPixelRatio(this.ratio);
    this.renderer.setSize(this.width, this.height, false);
    this.camera.aspect = this.width / this.height;
    this.camera.updateProjectionMatrix();
  }
  // Si el equipo no llega, baja la nitidez antes que la fluidez
  ease(secs) {
    this.slowness = (this.slowness ?? 0.016) * 0.97 + Math.min(0.1, secs) * 0.03;
    this.eased = (this.eased ?? 0) + secs;
    if (this.eased < 3 || this.slowness < 0.027 || this.ratio <= 0.8) return;
    this.eased = 0;
    this.ratio = Math.max(0.8, this.ratio * 0.8);
    this.resize();
  }

  // ---------- Desde afuera ----------
  look(x, z, isNow = false) {
    const [w, d] = this.game.map.size;
    this.goal.set(clamp(x, -w / 2, w / 2), 0, clamp(z, -d / 2, d / 2));
    if (isNow) this.focus.copy(this.goal);
  }
  zoom(times) {
    const { nearest, farthest } = this.game.camera;
    this.wanted = clamp(this.wanted * times, nearest, farthest);
  }
  shake(amount, x = this.focus.x, z = this.focus.z) {
    const far = Math.hypot(x - this.focus.x, z - this.focus.z);
    this.shaking = Math.min(1, this.shaking + (amount * this.game.camera.shake) / (1 + far * 0.12));
  }
  outsideSpot(position, turn) {
    const angle = this.game.camera.angle * RAD;
    // En una pantalla angosta se aleja un poco, para ver lo mismo a los costados
    const far = this.distance * (this.camera.aspect < 1 ? 1 + (1 - this.camera.aspect) * 0.55 : 1);
    position.set(this.focus.x, Math.sin(angle) * far, this.focus.z + Math.cos(angle) * far);
    turn.setFromEuler(new THREE.Euler(-angle, 0, 0));
  }

  // ---------- Desde adentro ----------
  // steer: { yaw, turn (-1 a 1), push (-1 a 1), speed (0 a 1) }
  sit(unit, { yaw, turn, push, speed }, secs) {
    const { inside } = this.game.camera;
    const { pose } = this;
    const calm = this.isCalm ? 0.2 : 1;
    const ease = (key, goal, rate) => (pose[key] += (goal - pose[key]) * Math.min(1, rate * secs));
    pose.yaw = yaw;
    ease('roll', turn * inside.lean * calm, 5);
    ease('pitch', push * -0.018 * calm, 5); // al acelerar baja la nariz, al frenar la levanta
    ease('rush', speed, 3);
    ease('kick', 0, 9);
    pose.step = (pose.step ?? 0) + speed * secs * 11;
    pose.bob = Math.sin(pose.step) * 0.022 * speed * calm;
    this.seat = unit;
  }
  insideSpot(position, turn) {
    const { inside } = this.game.camera;
    const { pose, seat } = this;
    const way = new THREE.Vector3(Math.sin(pose.yaw), 0, Math.cos(pose.yaw));
    position.set(seat.x, inside.height + pose.bob, seat.z).addScaledVector(way, -inside.back - pose.kick * 0.1);
    turn.setFromEuler(new THREE.Euler(-inside.pitch + pose.pitch + pose.kick * 0.03, pose.yaw + Math.PI, pose.roll, 'YXZ'));
  }

  // ---------- Dibujar ----------
  update(secs, isInside) {
    this.focus.lerp(this.goal, Math.min(1, secs * 9));
    this.distance += (this.wanted - this.distance) * Math.min(1, secs * 10);
    this.shaking = Math.max(0, this.shaking - secs * 2.2);
    if (!this.seat) this.inside = 0;
    else this.inside = clamp(this.inside + (isInside ? 1 : -1) * secs * (this.isCalm ? 4 : 1.25), 0, 1);
    const { camera } = this;
    const share = slow(this.inside);
    const [fromSpot, fromTurn] = [new THREE.Vector3(), new THREE.Quaternion()];
    this.outsideSpot(fromSpot, fromTurn);
    camera.position.copy(fromSpot);
    camera.quaternion.copy(fromTurn);
    let { fov } = this.game.camera;
    if (share > 0) {
      const [toSpot, toTurn] = [new THREE.Vector3(), new THREE.Quaternion()];
      this.insideSpot(toSpot, toTurn);
      camera.position.lerp(toSpot, share);
      camera.quaternion.slerp(toTurn, share);
      fov += (this.game.camera.inside.fov * (1 + 0.07 * this.pose.rush) - fov) * share;
    }
    if (this.shaking > 0 && !this.isCalm) {
      const jolt = () => (Math.random() - 0.5) * this.shaking * (0.5 - 0.38 * share);
      camera.position.add(new THREE.Vector3(jolt(), jolt(), jolt()));
    }
    camera.near = share > 0.5 ? 0.08 : 0.5;
    camera.fov = fov;
    camera.updateProjectionMatrix();
    camera.updateMatrixWorld();
    this.aimSun(share);
  }
  // La sombra se calcula solo alrededor de lo que se ve
  aimSun(share) {
    const reach = share > 0.5 ? 26 : clamp(this.distance * 0.95, 16, 52);
    const center = share > 0.5 && this.seat ? new THREE.Vector3(this.seat.x + Math.sin(this.pose.yaw) * 14, 0, this.seat.z + Math.cos(this.pose.yaw) * 14) : this.focus;
    const { sun } = this;
    // De a saltos de un píxel de sombra, para que los bordes no tiemblen
    const grain = (reach * 2) / sun.shadow.mapSize.x;
    sun.target.position.set(Math.round(center.x / grain) * grain, 0, Math.round(center.z / grain) * grain);
    sun.position.copy(sun.target.position).addScaledVector(this.sunWay, 90);
    const { camera } = sun.shadow;
    if (camera.right !== reach) {
      Object.assign(camera, { left: -reach, right: reach, top: reach, bottom: -reach, near: 1, far: 190 });
      camera.updateProjectionMatrix();
    }
    this.sky.position.copy(this.camera.position);
  }
  render(cabin = null) {
    const { renderer } = this;
    renderer.clear();
    renderer.render(this.scene, this.camera);
    if (!cabin || this.inside < 0.82) return;
    renderer.clearDepth();
    renderer.shadowMap.autoUpdate = false;
    renderer.render(cabin.scene, cabin.camera);
    renderer.shadowMap.autoUpdate = true;
  }

  // ---------- Entre la pantalla y el mapa ----------
  toScreen(x, y, z) {
    const spot = new THREE.Vector3(x, y, z).project(this.camera);
    return { x: (spot.x * 0.5 + 0.5) * this.width, y: (-spot.y * 0.5 + 0.5) * this.height, isAhead: spot.z < 1 };
  }
  // El punto del piso (o a la altura y) que está debajo de un punto de la pantalla
  toGround(px, py, y = 0) {
    const ray = new THREE.Raycaster();
    ray.setFromCamera(new THREE.Vector2((px / this.width) * 2 - 1, -(py / this.height) * 2 + 1), this.camera);
    const spot = new THREE.Vector3();
    return ray.ray.intersectPlane(new THREE.Plane(new THREE.Vector3(0, 1, 0), -y), spot) ? { x: spot.x, z: spot.z } : null;
  }
  dispose() {
    removeEventListener('resize', this.onResize);
    this.renderer.dispose();
  }
}

// ---------- Cabina ----------
// El modelo camera.inside.cabin, con los ojos en 0, 0, 0. Las figuras con part se mueven: wheel gira, gun apunta y retrocede, radar muestra el mapa
export class Cabin {
  constructor(game, library, team, radar) {
    this.scene = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(60, 1, 0.02, 10);
    const { look } = game;
    this.scene.add(new THREE.HemisphereLight('#fff6e6', look.shade, 1.5 * Math.max(0.75, look.light)));
    const sun = new THREE.DirectionalLight(look.sun, 2.2 * Math.max(0.6, look.light));
    sun.position.set(-0.7, 1.5, 1.3); // desde atrás de los ojos: ilumina lo que se ve
    this.scene.add(sun);
    this.body = new THREE.Group();
    this.body.rotation.y = Math.PI;
    this.scene.add(this.body);
    const recipe = game.models[game.camera.inside.cabin].map((item) => ({ turn: [0, 0, 0], ...item, isNear: true }));
    const still = recipe.filter(({ part }) => !part);
    this.body.add(library.single(still, team));
    this.parts = { wheel: new THREE.Group(), gun: new THREE.Group() };
    recipe.filter(({ part }) => part).forEach((item) => {
      if (item.part === 'radar') {
        this.radar = new THREE.CanvasTexture(radar);
        this.radar.colorSpace = THREE.SRGBColorSpace;
        const disc = new THREE.Mesh(new THREE.CircleGeometry(item.size[0] / 2, 32), new THREE.MeshBasicMaterial({ map: this.radar, side: THREE.DoubleSide }));
        disc.position.set(...item.at);
        disc.rotation.set(...item.turn.map((value) => value * RAD));
        disc.rotateY(Math.PI);
        this.body.add(disc);
        return;
      }
      const group = this.parts[item.part];
      if (!group) return;
      if (!group.parent) {
        group.position.set(...item.at);
        this.body.add(group);
      }
      const at = item.at.map((value, i) => value - group.position.getComponent(i));
      // El volante gira sobre su propio eje
      if (item.part === 'wheel') {
        group.rotation.x = item.turn[0] * RAD;
        group.add(library.single([{ ...item, at, turn: [0, 0, item.turn[2]] }], team));
      } else group.add(library.single([{ ...item, at }], team));
    });
  }
  update(stage, { turn, aimOff, kick }) {
    this.camera.aspect = stage.camera.aspect;
    this.camera.fov = stage.game.camera.inside.fov;
    this.camera.updateProjectionMatrix();
    const { pose } = stage;
    // Se mueve un poco menos que los ojos: se nota que es algo aparte
    this.body.position.set(-turn * 0.02, -pose.bob * 0.5, kick * 0.02);
    this.body.rotation.z = -pose.roll * 0.5;
    const rate = 0.2;
    this.parts.wheel.rotation.z += (turn * 1.3 - this.parts.wheel.rotation.z) * rate;
    this.parts.gun.rotation.y += (aimOff - this.parts.gun.rotation.y) * 0.4;
    this.parts.gun.position.z = (this.gunZ ??= this.parts.gun.position.z) - kick * 0.16;
  }
}
