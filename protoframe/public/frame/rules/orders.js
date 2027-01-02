/*
 * Piezas que obedecen órdenes. Cada pieza hace la de order y después las de next.
 *   move (ir sin distraerse) · march (ir peleando) · attack (a una pieza) · follow · hunt (buscar al enemigo más cercano) · stop
 * economy.js agrega gather y build.
 */
import { angleTo, away, gap, turn } from './base.js';
import { engage, mayFight } from './combat.js';

// Camina hacia x, z rodeando lo que haya. Devuelve si llegó. target: la pieza adonde va, si es una
export function walkTo(world, piece, x, z, stop = 0.15, target = null) {
  const far = target ? gap(piece, target) : Math.hypot(x - piece.x, z - piece.z);
  if (far <= stop) {
    piece.vx = piece.vz = 0;
    return true;
  }
  const way = piece.way;
  const isOld = !way || (world.tick + piece.id) % 5 === 0 || Math.hypot(way.goalX - x, way.goalZ - z) > 1.5;
  if (isOld) piece.way = { ...world.nav.route(piece, x, z, piece.size, target), goalX: x, goalZ: z };
  const { way: next } = piece;
  const [dx, dz] = [next.x - piece.x, next.z - piece.z];
  const long = Math.hypot(dx, dz) || 1;
  const pace = Math.min(world.speedOf(piece) * world.dt, long);
  if (long < 0.3) piece.way = null; // llegó a la esquina: busca la siguiente
  piece.x += (dx / long) * pace;
  piece.z += (dz / long) * pace;
  piece.r = turn(piece.r, Math.atan2(dx, dz), piece.def.turnSpeed * world.dt);
  piece.state = 1;
  return false;
}
// Se quedó trabada: hace dos segundos que no avanza
function isStuck(world, piece) {
  if (!piece.mark || world.tick - piece.mark.at > 2 * world.rate) {
    const isStill = piece.mark && away(piece, piece.mark) < 0.4;
    piece.mark = { x: piece.x, z: piece.z, at: world.tick };
    return Boolean(isStill);
  }
  return false;
}

export function give(piece, order, isNext = false) {
  if (isNext && piece.order) {
    if (piece.next.length < 12) piece.next.push(order);
    return;
  }
  piece.order = order;
  piece.next = [];
  piece.target = 0;
  piece.way = piece.mark = piece.post = null;
}
export const mine = (world, player, ids, test = () => true) =>
  (Array.isArray(ids) ? ids.slice(0, 200) : [])
    .map((id) => world.get(id))
    .filter((piece) => piece && piece.owner === player.slot && piece.built >= 1 && test(piece));
const canWalk = (piece) => piece.def.speed > 0;

// Cada uno con su lugar en el destino, para que no se amontonen. Los que quedaron adelante van adelante
function spreadOut(world, pieces, x, z) {
  const wide = Math.max(...pieces.map(({ size }) => size)) * 2.3;
  const cols = Math.ceil(Math.sqrt(pieces.length * 1.6));
  const middle = { x: avg(pieces, 'x'), z: avg(pieces, 'z') };
  const face = angleTo(middle, { x, z });
  const [fx, fz] = [Math.sin(face), Math.cos(face)];
  const ahead = (piece) => piece.x * fx + piece.z * fz;
  const sorted = [...pieces].sort((a, b) => b.def.hp - a.def.hp || ahead(b) - ahead(a));
  return sorted.map((piece, i) => {
    const row = Math.floor(i / cols);
    const inRow = Math.min(cols, pieces.length - row * cols);
    const side = ((i % cols) - (inRow - 1) / 2) * wide;
    const spot = { x: x - fx * row * wide + fz * side, z: z - fz * row * wide - fx * side };
    return { piece, ...(world.nav.isFree(spot.x, spot.z) ? spot : { x, z }) };
  });
}
const avg = (list, key) => list.reduce((sum, item) => sum + item[key], 0) / list.length;

const isSpot = (x, z) => Number.isFinite(x) && Number.isFinite(z) && Math.abs(x) < 200 && Math.abs(z) < 200;

export const orders = {
  id: 'orders',
  commands: {
    // isNext: agregar al final en vez de reemplazar
    go(world, player, ids, x, z, isMarch, isNext) {
      const pieces = mine(world, player, ids, canWalk);
      if (!pieces.length || !isSpot(x, z)) return;
      spreadOut(world, pieces, x, z).forEach((spot) => give(spot.piece, { do: isMarch ? 'march' : 'move', x: spot.x, z: spot.z }, Boolean(isNext)));
    },
    attack(world, player, ids, id, isNext) {
      const target = world.get(id);
      if (!target) return;
      mine(world, player, ids, mayFight).forEach((piece) => world.isFoe(piece, target) && give(piece, { do: 'attack', id }, Boolean(isNext)));
    },
    follow(world, player, ids, id) {
      if (world.get(id)) mine(world, player, ids, canWalk).forEach((piece) => piece.id !== id && give(piece, { do: 'follow', id }));
    },
    stop(world, player, ids) {
      mine(world, player, ids).forEach((piece) => give(piece, null));
    }
  },
  orders: {
    move: (world, piece, { x, z }) => walkTo(world, piece, x, z) || isStuck(world, piece),
    march: (world, piece, { x, z }) => walkTo(world, piece, x, z) || isStuck(world, piece),
    attack(world, piece, { id }) {
      const target = world.get(id);
      if (!target || !world.isFoe(piece, target)) return true;
      piece.target = id;
      engage(world, piece, true);
      return false;
    },
    follow(world, piece, { id }) {
      const target = world.get(id);
      if (!target) return true;
      walkTo(world, piece, target.x, target.z, 1.5, target);
      return false;
    },
    hunt(world, piece, order) {
      if (world.every(1, piece.id) || !world.get(order.id)) order.id = pickPrey(world, piece)?.id ?? 0;
      const prey = world.get(order.id);
      if (prey) walkTo(world, piece, prey.x, prey.z, 0, prey);
      return false;
    }
  },
  step(world) {
    for (const piece of world.pieces.values()) {
      if (piece.isDead || piece.built < 1 || isPiloted(world, piece) || piece.def.pickup) continue;
      piece.state = 0;
      if (mayFight(piece) && piece.order?.do !== 'move' && piece.order?.do !== 'attack' && engage(world, piece)) continue;
      if (!piece.order) continue;
      const isDone = world.orders[piece.order.do]?.(world, piece, piece.order) ?? true;
      if (!isDone) continue;
      piece.order = piece.next.shift() ?? null;
      piece.way = piece.mark = null;
      piece.post = null;
    }
    separate(world);
  }
};
export const isPiloted = (world, piece) => world.players[piece.owner]?.unit === piece.id;

// A quién persiguen los de las oleadas: a las piezas manejadas y a lo vital, lo que esté más cerca
function pickPrey(world, piece) {
  let best = null;
  let least = Infinity;
  for (const other of world.pieces.values()) {
    if (other.isDead || !world.isFoe(piece, other) || other.def.pickup || !(other.def.vital || other.owner >= 0)) continue;
    const far = gap(piece, other) * (isPiloted(world, other) || other.def.vital ? 0.7 : 1);
    if (far < least) [best, least] = [other, far];
  }
  return best;
}
// Las que se pisan se corren mitad cada una. La más pesada se corre menos
function separate(world) {
  const { nav, grid } = world;
  for (const piece of world.pieces.values()) {
    if (piece.foot || piece.def.pickup || piece.isDead || !piece.def.speed) continue;
    grid.near(piece.x, piece.z, piece.size, (other) => {
      if (other.id <= piece.id || other.foot || other.isDead || other.def.pickup || !other.def.speed) return;
      const [dx, dz] = [piece.x - other.x, piece.z - other.z];
      const far = Math.hypot(dx, dz);
      const room = piece.size + other.size;
      if (far >= room) return;
      const share = (other.size ** 2) / (piece.size ** 2 + other.size ** 2);
      const [nx, nz] = far > 0.001 ? [dx / far, dz / far] : [Math.sin(piece.id), Math.cos(piece.id)];
      const push = (room - far) * 0.5;
      piece.x += nx * push * share * 1.4;
      piece.z += nz * push * share * 1.4;
      other.x -= nx * push * (1 - share) * 1.4;
      other.z -= nz * push * (1 - share) * 1.4;
    });
    if (!isPiloted(world, piece)) nav.settle(piece, piece.size);
  }
}
