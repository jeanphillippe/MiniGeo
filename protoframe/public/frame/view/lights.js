/*
 * Luces de las piezas (light, en la ficha): un fogón, una lámpara, una linterna. Se encienden solo las más cercanas a la cámara: cada luz cuesta.
 * Las luces existen desde el principio, apagadas: agregar una en plena partida obligaría a preparar todos los materiales de nuevo.
 */
import * as THREE from '../vendor/three.js';

const MOST = { lamp: 5, beam: 3 };

export class Lights {
  constructor(scene, game) {
    const used = Object.values(game.units).map(({ light }) => light).filter(Boolean);
    const count = (isBeam) => (used.some(({ beam }) => Boolean(beam) === isBeam) ? MOST[isBeam ? 'beam' : 'lamp'] : 0);
    this.lamps = Array.from({ length: count(false) }, () => new THREE.PointLight('#ffffff', 0, 10, 1.4));
    this.beams = Array.from({ length: count(true) }, (_, i) => {
      const beam = new THREE.SpotLight('#ffffff', 0, 20, 0.5, 0.55, 1.1);
      // Solo la propia hace sombra: es la que da miedo
      if (i === 0) {
        beam.castShadow = true;
        beam.shadow.mapSize.setScalar(1024);
        beam.shadow.camera.near = 0.5;
        beam.shadow.bias = -0.002;
      }
      scene.add(beam.target);
      return beam;
    });
    if (this.lamps.length + this.beams.length) scene.add(...this.lamps, ...this.beams);
  }
  // own: la pieza de quien juega, que va primero
  update(pieces, focus, own, time) {
    if (!this.lamps.length && !this.beams.length) return;
    const near = [...pieces.values()].filter(({ def, extra }) => def.light && extra >= 0).map((piece) => ({ piece, far: piece.id === own ? -1 : Math.hypot(piece.x - focus.x, piece.z - focus.z) })).sort((a, b) => a.far - b.far).map(({ piece }) => piece);
    const put = (lights, list, place) => lights.forEach((light, i) => {
      const piece = list[i];
      if (!piece) {
        light.intensity = 0;
        return;
      }
      const { color = '#ffd9a0', reach = 8, height = 1, power = 1, flicker = 0, fades = false } = piece.def.light;
      const share = fades ? 0.25 + 0.75 * Math.max(0, piece.hp / piece.max) : 1;
      const wave = 1 - flicker * (0.5 + 0.5 * Math.sin(time * 11 + piece.id) * Math.sin(time * 7.3));
      light.color.set(color);
      light.position.set(piece.x, height, piece.z);
      place(light, piece, reach * share, power * wave * share);
    });
    put(this.lamps, near.filter(({ def }) => !def.light.beam), (light, piece, reach, power) => {
      light.distance = reach * 1.5;
      light.intensity = power * reach * 2.4;
    });
    put(this.beams, near.filter(({ def }) => def.light.beam), (light, piece, reach, power) => {
      const [sin, cos] = [Math.sin(piece.r), Math.cos(piece.r)];
      light.position.x += sin * 0.5;
      light.position.z += cos * 0.5;
      light.target.position.set(piece.x + sin * 6, 0.1, piece.z + cos * 6);
      const isFocused = piece.state === 2; // usando el arma, el haz se cierra y alumbra más
      light.angle = (piece.def.light.wide ?? 0.45) * (isFocused ? 0.72 : 1);
      light.distance = reach * 1.6;
      light.intensity = power * reach * (isFocused ? 20 : 9);
    });
  }
}
