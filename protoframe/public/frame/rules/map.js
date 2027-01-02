/*
 * Arma el mapa de una ficha: agua, lo que va puesto a mano, lo que se reparte al azar y los campamentos.
 * Con starts de más de un lugar, lo repartido se copia girado, para que nadie empiece con ventaja.
 */
import { NOBODY } from './game.js';

export function layMap(world, count) {
  const { game, nav } = world;
  const { map, players } = game;
  map.water.forEach(([x, z, radius]) => nav.block(lake(nav, x, z, radius)));
  world.starts = pickStarts(game, count);
  map.place.forEach(([type, x, z, team = NOBODY, r = 0]) => {
    const spot = snap(game.units[type], x, z);
    world.spawn(type, spot.x, spot.z, { team, r, owner: world.players.find((player) => player.team === team)?.slot ?? -1 });
  });
  // Primero los campamentos, así el azar los rodea
  const isCommand = Object.keys(players.camp).length > 0;
  if (isCommand) world.players.forEach((player) => settleCamp(world, player));
  Object.entries(map.scatter).forEach(([type, plan]) => scatter(world, type, plan));
}

const lake = (nav, x, z, radius) => {
  const cells = [];
  for (let i = -radius; i <= radius; i++) for (let j = -radius; j <= radius; j++) if (Math.hypot(i, j) < radius && nav.isInside(x + i, z + j)) cells.push(nav.cell(x + i, z + j));
  return cells;
};
// Lo que ocupa casillas se acomoda a la grilla: con lado impar, al centro de una casilla
export function snap(def, x, z) {
  if (!def.foot) return { x, z };
  const fit = (value, side) => (side % 2 ? Math.floor(value) + 0.5 : Math.round(value));
  return { x: fit(x, def.foot[0]), z: fit(z, def.foot[1]) };
}
function pickStarts(game, count) {
  const { starts, size } = game.map;
  if (starts.length) return Array.from({ length: Math.max(count, 1) }, (_, i) => starts[i % starts.length]);
  if (game.players.sides === 'coop') return Array.from({ length: Math.max(count, 1) }, () => [0, 0]);
  const reach = Math.min(...size) * 0.36;
  return Array.from({ length: count }, (_, i) => {
    const angle = (i / count) * Math.PI * 2 + Math.PI / 4;
    return [Math.sin(angle) * reach, Math.cos(angle) * reach];
  });
}
function settleCamp(world, player) {
  const { camp, around } = world.game.players;
  const [x, z] = world.starts[player.slot];
  const mine = { team: player.team, owner: player.slot };
  Object.entries(camp).forEach(([type, count]) => {
    const def = world.game.units[type];
    for (let i = 0; i < count; i++) {
      if (def.foot) {
        const spot = i === 0 ? snap(def, x, z) : freePlot(world, def, x, z, 6);
        if (spot) world.spawn(type, spot.x, spot.z, mine);
      } else {
        const spot = world.freeSpot(x, z, def.size, 3.2);
        world.spawn(type, spot.x, spot.z, { ...mine, r: world.random() * 6 });
      }
    }
  });
  const inward = Math.atan2(-x, -z); // hacia el centro del mapa queda despejado
  Object.entries(around).forEach(([type, [count, distance]], kind, all) => {
    const angle = inward + Math.PI / 2 + ((kind + 0.5) / all.length) * Math.PI;
    const [cx, cz] = [x + Math.sin(angle) * distance, z + Math.cos(angle) * distance];
    for (let i = 0; i < count; i++) {
      const spot = freePlot(world, world.game.units[type], cx, cz, 0);
      if (spot) world.spawn(type, spot.x, spot.z, { r: world.random() * 6 });
    }
  });
}
// Lugar libre para algo que ocupa casillas, cerca de x, z
export function freePlot(world, def, x, z, from = 0, margin = 0) {
  const foot = def.foot ?? [1, 1];
  const wide = foot.map((side) => side + margin * 2);
  for (let ring = from; ring < from + 16; ring++) {
    const count = Math.max(1, ring * 6);
    const first = world.random() * Math.PI * 2;
    for (let i = 0; i < count; i++) {
      const angle = first + (i / count) * Math.PI * 2;
      const spot = snap({ foot }, x + Math.sin(angle) * ring, z + Math.cos(angle) * ring);
      if (world.nav.fits(spot.x, spot.z, wide)) return spot;
    }
  }
  return null;
}
// plan: cantidad, o { count, clumps, spread, clear }. clumps: en cuántos montes se junta. clear: a cuánto de los inicios
function scatter(world, type, plan) {
  const { count, clumps = 0, spread = 4, clear = 9 } = typeof plan === 'number' ? { count: plan } : plan;
  const def = world.game.units[type];
  const { random, nav, w, d } = world;
  const isPaired = world.game.map.starts.length > 1;
  const isFarFromStarts = ({ x, z }) => world.starts.every(([sx, sz]) => Math.hypot(x - sx, z - sz) > clear);
  const anywhere = () => ({ x: (random() - 0.5) * (w - 4), z: (random() - 0.5) * (d - 4) });
  const centers = Array.from({ length: clumps }, () => {
    for (let i = 0; i < 20; i++) {
      const spot = anywhere();
      if (isFarFromStarts(spot)) return spot;
    }
    return anywhere();
  });
  const put = (x, z) => {
    const spot = snap(def, x, z);
    if (def.foot ? !nav.fits(spot.x, spot.z, def.foot) : !nav.isFree(spot.x, spot.z)) return false;
    world.spawn(type, spot.x, spot.z, { r: random() * Math.PI * 2 });
    return true;
  };
  for (let placed = 0, tries = 0; placed < count && tries < count * 12; tries++) {
    let spot = anywhere();
    if (clumps) {
      const center = random.pick(centers);
      const far = Math.sqrt(random()) * spread;
      const angle = random() * Math.PI * 2;
      spot = { x: center.x + Math.sin(angle) * far, z: center.z + Math.cos(angle) * far };
    }
    if (!nav.isInside(spot.x, spot.z, 1.5) || !isFarFromStarts(spot) || !put(spot.x, spot.z)) continue;
    placed++;
    if (isPaired && put(-spot.x, -spot.z)) placed++;
  }
}
