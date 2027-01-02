/* El mapa visto desde arriba. Con una herramienta elegida, tocar pone algo, y arrastrar lo mueve */
import { el } from '../frame/ui/dom.js';
import { Mirror } from '../frame/net/mirror.js';
import { Chart } from '../frame/view/overlay.js';
import { Match } from '../frame/rules/match.js';

export function mapEditor({ game, readAll, change }) {
  const map = (game.map ??= {});
  const size = 640;
  const canvas = el('canvas', { class: 'board', width: size, height: size });
  const ctx = canvas.getContext('2d');
  const kinds = () => Object.entries(game.units ?? {});
  const tool = el('select', { 'aria-label': 'Herramienta' }, el('option', { value: 'move' }, 'Mover'), el('option', { value: 'erase' }, 'Borrar'), el('option', { value: 'start' }, 'Poner un inicio'), el('option', { value: 'water' }, 'Poner agua'), el('optgroup', { label: 'Poner una pieza' }, kinds().map(([key, { name }]) => el('option', { value: `place:${key}` }, name ?? key))), el('optgroup', { label: 'Poner un objeto que vuelve' }, kinds().filter(([, { pickup }]) => pickup).map(([key, { name }]) => el('option', { value: `items:${key}` }, name ?? key))));
  const side = () => Math.max(...(map.size ?? [60, 60]));
  const scale = () => size / side();
  const at = (value) => value * scale() + size / 2;
  // Todo lo puesto a mano: qué es, dónde está y cómo moverlo
  const things = () => [
    ...(map.water ?? []).map((item, i) => ({ list: 'water', i, x: item[0], z: item[1], r: item[2], move: (x, z) => ([item[0], item[1]] = [x, z]) })),
    ...(map.place ?? []).map((item, i) => ({ list: 'place', i, x: item[1], z: item[2], name: item[0], move: (x, z) => ([item[1], item[2]] = [x, z]) })),
    ...(map.items ?? []).map((item, i) => ({ list: 'items', i, x: item[1], z: item[2], name: item[0], move: (x, z) => ([item[1], item[2]] = [x, z]) })),
    ...(map.starts ?? []).map((item, i) => ({ list: 'starts', i, x: item[0], z: item[1], name: `Inicio ${i + 1}`, move: (x, z) => ([item[0], item[1]] = [x, z]) }))
  ];
  function draw() {
    const full = readAll();
    ctx.clearRect(0, 0, size, size);
    try {
      // El mapa de verdad, tal como sale al empezar
      const count = full.players.sides === 'coop' ? 1 : Math.min(full.players.max, 2);
      const match = new Match({ ...full, players: { ...full.players, fog: false } }, { players: Array.from({ length: count }, (_, i) => ({ id: `p${i}`, name: '', team: i, color: i })) });
      match.viewOf(match.world.players[0]);
      const mirror = new Mirror({ ...full, players: { ...full.players, fog: false } }, 0);
      mirror.apply(match.hello(match.world.players[0]));
      const chart = new Chart(mirror, size);
      chart.isFull = true;
      chart.drawMap();
      const [w, d] = full.map.size;
      ctx.drawImage(chart.canvas, 0, 0);
      ctx.clearRect(0, 0, size, (size - d * scale()) / 2);
      ctx.clearRect(0, size - (size - d * scale()) / 2, size, size);
      ctx.clearRect(0, 0, (size - w * scale()) / 2, size);
      ctx.clearRect(size - (size - w * scale()) / 2, 0, size, size);
    } catch (error) {
      console.warn(error);
      ctx.fillStyle = '#7d8a84';
      ctx.fillRect(0, 0, size, size);
    }
    ctx.font = '600 14px Barlow, sans-serif';
    ctx.textAlign = 'center';
    things().forEach(({ list, x, z, r, name }) => {
      ctx.lineWidth = 3;
      ctx.strokeStyle = list === 'starts' ? '#f2b632' : '#ffffff';
      ctx.beginPath();
      ctx.arc(at(x), at(z), r ? r * scale() : 9, 0, 7);
      ctx.stroke();
      ctx.lineWidth = 4;
      ctx.strokeStyle = '#10211e';
      const label = game.units?.[name]?.name ?? name ?? 'Agua';
      ctx.strokeText(label, at(x), at(z) - 14);
      ctx.fillStyle = '#fff';
      ctx.fillText(label, at(x), at(z) - 14);
    });
  }
  const spot = (e) => {
    const box = canvas.getBoundingClientRect();
    const value = (px) => Math.round(((px * size - size / 2) / scale()) * 2) / 2;
    return [value((e.clientX - box.left) / box.width), value((e.clientY - box.top) / box.height)];
  };
  let held = null;
  const done = () => {
    draw();
    change();
  };
  canvas.addEventListener('pointerdown', (e) => {
    const [x, z] = spot(e);
    const [kind, key] = tool.value.split(':');
    const near = things().map((thing) => [Math.hypot(thing.x - x, thing.z - z), thing]).filter(([far, { r }]) => far < Math.max(1.5, r ?? 0)).sort((a, b) => a[0] - b[0])[0]?.[1];
    if (kind === 'move') {
      held = near;
      canvas.setPointerCapture(e.pointerId);
      return;
    }
    if (kind === 'erase') {
      if (!near) return;
      map[near.list].splice(near.i, 1);
    } else if (kind === 'start') (map.starts ??= []).push([x, z]);
    else if (kind === 'water') (map.water ??= []).push([x, z, 4]);
    else if (kind === 'place') (map.place ??= []).push([key, x, z]);
    else (map.items ??= []).push([key, x, z, 20]);
    done();
  });
  canvas.addEventListener('pointermove', (e) => {
    if (!held) return;
    held.move(...spot(e));
    draw();
  });
  canvas.addEventListener('pointerup', () => {
    if (held) done();
    held = null;
  });
  canvas.addEventListener('wheel', (e) => {
    const [x, z] = spot(e);
    const lake = (map.water ?? []).find(([wx, wz, r]) => Math.hypot(wx - x, wz - z) < r);
    if (!lake) return;
    e.preventDefault();
    lake[2] = Math.max(1, Math.min(40, lake[2] - Math.sign(e.deltaY)));
    done();
  }, { passive: false });
  requestAnimationFrame(draw);
  return { root: el('fieldset', {}, el('legend', {}, 'A mano'), el('label', { class: 'row' }, el('span', { class: 'label' }, 'Herramienta', el('small', {}, 'La rueda sobre el agua cambia su tamaño')), tool), canvas), draw };
}
