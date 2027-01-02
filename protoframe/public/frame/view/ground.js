/*
 * El piso, el borde, el agua y los adornos. Todo se pinta por código con los dos colores de map.ground.
 * style: grass, soil, sand, snow, wood, grid, plain. border: { height, color }, el zócalo que marca hasta dónde se puede ir.
 */
import * as THREE from '../vendor/three.js';
import { random } from '../rules/base.js';
import { Batch } from './models.js';

const SIZE = 1024; // píxeles de la textura, que cubre TILE casillas y se repite
const TILE = 16;
const mix = (a, b, share) => `#${new THREE.Color(a).lerp(new THREE.Color(b), share).getHexString()}`;

const PAINT = {
  plain() {},
  grass(ctx, { color, accent }, next) {
    for (let i = 0; i < 9000; i++) {
      const [x, y, long] = [next() * SIZE, next() * SIZE, 5 + next() * 12];
      ctx.strokeStyle = mix(color, next() < 0.6 ? accent : next() < 0.5 ? '#ffffff' : '#4a3d22', next() * 0.2);
      ctx.lineWidth = 1 + next() * 1.6;
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(x + (next() - 0.5) * 7, y - long);
      ctx.stroke();
    }
  },
  sand(ctx, { color, accent }, next) {
    for (let i = 0; i < 12000; i++) {
      ctx.fillStyle = mix(color, next() < 0.5 ? accent : '#ffffff', next() * 0.3);
      ctx.fillRect(next() * SIZE, next() * SIZE, 2, 2);
    }
    ctx.lineWidth = 3;
    for (let i = 0; i < 32; i++) {
      ctx.strokeStyle = mix(color, accent, 0.25);
      ctx.beginPath();
      for (let x = 0; x <= SIZE; x += 16) ctx.lineTo(x, i * 32 + Math.sin((x / SIZE) * Math.PI * 4 + i) * 7);
      ctx.stroke();
    }
  },
  snow(ctx, { color, accent }, next) {
    for (let i = 0; i < 260; i++) {
      const [x, y, r] = [next() * SIZE, next() * SIZE, 20 + next() * 70];
      const soft = ctx.createRadialGradient(x, y, 0, x, y, r);
      soft.addColorStop(0, mix(color, next() < 0.5 ? accent : '#ffffff', 0.3));
      soft.addColorStop(1, `${color}00`);
      ctx.fillStyle = soft;
      ctx.fillRect(x - r, y - r, r * 2, r * 2);
    }
  },
  // Surcos de tierra arada
  soil(ctx, { color, accent }, next) {
    const wide = SIZE / TILE;
    for (let i = 0; i < TILE; i++) {
      const shade = ctx.createLinearGradient(0, i * wide, 0, (i + 1) * wide);
      shade.addColorStop(0, accent);
      shade.addColorStop(0.45, mix(color, '#ffffff', 0.07));
      shade.addColorStop(0.7, color);
      shade.addColorStop(1, accent);
      ctx.fillStyle = shade;
      ctx.fillRect(0, i * wide, SIZE, wide);
    }
    for (let i = 0; i < 3600; i++) {
      const r = 1 + next() * 2.6;
      ctx.fillStyle = mix(next() < 0.5 ? accent : color, next() < 0.6 ? '#2a1a10' : '#ffffff', next() * 0.16);
      ctx.beginPath();
      ctx.ellipse(next() * SIZE, next() * SIZE, r * 1.4, r, next() * 3, 0, 7);
      ctx.fill();
    }
  },
  // Tablas
  wood(ctx, { color, accent }, next) {
    const wide = SIZE / 8;
    for (let i = 0; i < 8; i++) {
      const cut = next() * SIZE;
      [0, 1].forEach((part) => {
        const [from, long] = part ? [cut, SIZE * 0.55] : [cut + SIZE * 0.55, SIZE * 0.45];
        const tone = mix(color, next() < 0.5 ? accent : '#ffffff', next() * 0.15);
        [0, -SIZE].forEach((shift) => {
          ctx.save();
          ctx.beginPath();
          ctx.rect(from + shift, i * wide, long, wide);
          ctx.clip();
          ctx.fillStyle = tone;
          ctx.fillRect(from + shift, i * wide, long, wide);
          const grain = random(i * 7 + part + 1);
          for (let line = 0; line < 22; line++) {
            const y = i * wide + grain() * wide;
            ctx.strokeStyle = mix(tone, accent, 0.25 + grain() * 0.4);
            ctx.lineWidth = 0.6 + grain() * 1.6;
            ctx.beginPath();
            ctx.moveTo(from + shift, y);
            ctx.bezierCurveTo(from + shift + long * 0.3, y + (grain() - 0.5) * 18, from + shift + long * 0.7, y + (grain() - 0.5) * 18, from + shift + long, y);
            ctx.stroke();
          }
          ctx.strokeStyle = mix(accent, '#000000', 0.45);
          ctx.lineWidth = 3;
          ctx.strokeRect(from + shift, i * wide, long, wide);
          ctx.restore();
        });
      });
    }
  },
  grid(ctx, { accent }) {
    ctx.strokeStyle = accent;
    for (let i = 0; i <= TILE; i++) {
      ctx.lineWidth = i % 4 ? 1.5 : 4;
      const at = (i / TILE) * SIZE;
      ctx.beginPath();
      ctx.moveTo(at, 0);
      ctx.lineTo(at, SIZE);
      ctx.moveTo(0, at);
      ctx.lineTo(SIZE, at);
      ctx.stroke();
    }
  }
};

export function paintGround({ style = 'plain', color = '#c9cfc4', accent = '#aab4a6' }, seed = 1) {
  const canvas = Object.assign(document.createElement('canvas'), { width: SIZE, height: SIZE });
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = color;
  ctx.fillRect(0, 0, SIZE, SIZE);
  (PAINT[style] ?? PAINT.plain)(ctx, { color, accent }, random(seed));
  return canvas;
}

export class Ground {
  constructor(scene, game, library, nav) {
    this.group = new THREE.Group();
    scene.add(this.group);
    const { map } = game;
    const [w, d] = map.size;
    this.colors = { color: '#c9cfc4', accent: '#aab4a6', ...map.ground };
    const texture = new THREE.CanvasTexture(paintGround(map.ground, map.seed));
    texture.colorSpace = THREE.SRGBColorSpace;
    texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
    texture.anisotropy = 8;
    this.lay(texture, w, d, 0, 1, map.seed);
    this.lay(texture, w + 120, d + 120, -0.06, 0.74, map.seed + 1); // lo de afuera sigue, más oscuro
    this.fence(w, d, map.ground.border ?? {});
    this.fill(map.water);
    this.plant(scene, game, library, nav);
  }
  lay(texture, w, d, y, light, seed) {
    const geometry = new THREE.PlaneGeometry(w, d, Math.round(w / 2), Math.round(d / 2)).rotateX(-Math.PI / 2);
    const { position, uv } = geometry.attributes;
    const color = new Float32Array(position.count * 3);
    const next = random(seed * 31);
    const waves = Array.from({ length: 5 }, () => [next() * 0.24 + 0.05, next() * 0.24 + 0.05, next() * 6]);
    for (let i = 0; i < position.count; i++) {
      const [x, z] = [position.getX(i), position.getZ(i)];
      uv.setXY(i, x / TILE, -z / TILE);
      // Manchas grandes y suaves, para que no se note que se repite
      const patch = waves.reduce((sum, [fx, fz, phase]) => sum + Math.sin(x * fx + phase) * Math.cos(z * fz - phase), 0) / 5;
      color.fill((1 + patch * 0.16) * light, i * 3, i * 3 + 3);
    }
    geometry.setAttribute('color', new THREE.BufferAttribute(color, 3));
    const mesh = new THREE.Mesh(geometry, new THREE.MeshStandardMaterial({ map: texture, vertexColors: true, roughness: 0.95 }));
    mesh.position.y = y;
    mesh.receiveShadow = true;
    this.group.add(mesh);
  }
  fence(w, d, { height = 0.35, color = this.colors.accent }) {
    if (!height) return;
    const material = new THREE.MeshStandardMaterial({ color, roughness: 0.85 });
    [[w + 0.8, 0.4, 0, d / 2 + 0.2], [w + 0.8, 0.4, 0, -d / 2 - 0.2], [0.4, d, w / 2 + 0.2, 0], [0.4, d, -w / 2 - 0.2, 0]].forEach(([wide, deep, x, z]) => {
      const wall = new THREE.Mesh(new THREE.BoxGeometry(wide, height, deep), material);
      wall.position.set(x, height / 2, z);
      wall.castShadow = wall.receiveShadow = true;
      this.group.add(wall);
    });
  }
  fill(lakes) {
    const shore = new THREE.MeshStandardMaterial({ color: new THREE.Color(this.colors.color).multiplyScalar(0.62), roughness: 1 });
    const water = new THREE.MeshStandardMaterial({ color: '#4f93a6', roughness: 0.18, metalness: 0.1 });
    lakes.forEach(([x, z, radius]) => {
      [[shore, radius + 0.55, 0.012], [water, radius - 0.1, 0.03]].forEach(([material, size, y]) => {
        const disc = new THREE.Mesh(new THREE.CircleGeometry(size, 40).rotateX(-Math.PI / 2), material);
        disc.position.set(x, y, z);
        disc.receiveShadow = true;
        this.group.add(disc);
      });
    });
  }
  // map.decor: { pasto: 900 }. No son piezas: nadie las toca ni las manda el servidor
  plant(scene, { map, units }, library, nav) {
    const next = random(map.seed + 5);
    const [w, d] = map.size;
    const matrix = new THREE.Matrix4();
    this.decor = Object.entries(map.decor).map(([type, count]) => {
      const batch = new Batch(scene, library.layersOf(units[type]?.model ?? type), { size: count, hasShadow: count < 200 });
      for (let i = 0; i < count; i++) {
        const [x, z, size] = [(next() - 0.5) * (w - 1), (next() - 0.5) * (d - 1), 0.75 + next() * 0.6];
        if (!nav.isFree(x, z)) continue;
        matrix.makeRotationY(next() * 6.28).scale(new THREE.Vector3(size, size, size)).setPosition(x, 0, z);
        batch.add(matrix);
      }
      batch.flush();
      return batch;
    });
  }
}
