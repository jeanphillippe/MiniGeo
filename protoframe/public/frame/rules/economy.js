/*
 * economy: sacar recursos de lo que tenga gives y llevarlos a un edificio con ese recurso en stores.
 * building: levantar edificios (makes), fabricar piezas e investigar mejoras (trains).
 */
import { angleTo, gap } from './base.js';
import { give, mine, walkTo } from './orders.js';
import { freePlot, snap } from './map.js';

const REACH = 0.7; // a qué distancia trabaja

// ---------- Recursos ----------
const isFull = (world, source, except) =>
  source.def.workers > 0 && [...world.pieces.values()].filter((other) => other !== except && !other.isDead && other.order?.do === 'gather' && other.order.id === source.id).length >= source.def.workers;
const maySource = (piece, source) => source.built >= 1 && source.def.gives && piece.def.gathers[source.def.gives] > 0 && (source.team === -1 || source.team === piece.team);

export function findSource(world, piece, resource, from = piece, reach = 18) {
  return world.closest({ x: from.x, z: from.z }, reach, (source) => source.def.gives === resource && maySource(piece, source) && !isFull(world, source, piece));
}
export function findStore(world, piece, resource) {
  let best = null;
  let least = Infinity;
  for (const other of world.pieces.values()) {
    if (other.owner !== piece.owner || other.isDead || other.built < 1 || !other.def.stores.includes(resource)) continue;
    const far = gap(piece, other);
    if (far < least) [best, least] = [other, far];
  }
  return best;
}

export const economy = {
  id: 'economy',
  commands: {
    gather(world, player, ids, id, isNext) {
      const source = world.get(id);
      if (!source?.def.gives) return;
      mine(world, player, ids, (piece) => maySource(piece, source)).forEach((piece) => give(piece, { do: 'gather', id, of: source.def.gives }, Boolean(isNext)));
    }
  },
  orders: {
    gather(world, piece, order) {
      const { of } = order;
      if (piece.loadOf !== of) Object.assign(piece, { load: 0, loadOf: of });
      const carries = piece.def.carries * world.boost(piece.owner, 'carries', piece.type);
      if (piece.load >= carries || order.isReturning) {
        order.isReturning = true;
        const store = findStore(world, piece, of);
        if (!store) return false; // espera a que haya un depósito
        if (!walkTo(world, piece, store.x, store.z, REACH, store)) return false;
        const player = world.players[piece.owner];
        player.resources[of] = (player.resources[of] ?? 0) + Math.round(piece.load);
        if (piece.load >= 1) world.emit('store', piece.x, piece.z, piece.owner, Object.keys(world.game.resources).indexOf(of), Math.round(piece.load));
        piece.load = 0;
        order.isReturning = false;
      }
      let source = world.get(order.id);
      if (!source || (isFull(world, source, piece) && gap(piece, source) > REACH + 0.3)) {
        source = findSource(world, piece, of, source ?? order.last ?? piece);
        if (!source) {
          if (piece.load < 1) return true;
          order.isReturning = true;
          return false;
        }
        order.id = source.id;
      }
      order.last = { x: source.x, z: source.z };
      if (!walkTo(world, piece, source.x, source.z, REACH, source)) return false;
      piece.r = angleTo(piece, source);
      piece.state = 3;
      let amount = piece.def.gathers[of] * world.boost(piece.owner, 'gather', piece.type) * world.dt;
      if (source.def.amount > 0) {
        amount = Math.min(amount, source.left);
        source.left -= amount;
        if (source.left <= 0.001) world.kill(source);
      }
      piece.load = Math.min(carries, piece.load + amount);
      if (world.every(0.9, piece.id)) world.emit('work', source.x, source.z, piece.id, Object.keys(world.game.resources).indexOf(of));
      return false;
    }
  }
};

// ---------- Construir y fabricar ----------
export function canBuild(world, player, type, x, z) {
  const def = world.game.units[type];
  if (!def?.isBuilding || !world.canPay(player, def.cost)) return false;
  const spot = snap(def, x, z);
  return world.nav.fits(spot.x, spot.z, def.foot) && !isCrowded(world, spot, def);
}
// Nadie puede quedar encerrado abajo: las piezas enemigas frenan la obra, las propias se corren solas
function isCrowded(world, spot, def) {
  let isIt = false;
  const plot = { ...spot, foot: def.foot, size: 0 };
  world.grid.near(spot.x, spot.z, def.radius, (piece) => {
    if (!piece.foot && !piece.isDead && !piece.def.speed && !piece.def.pickup && gap(plot, piece) < 0) isIt = true;
  });
  return isIt;
}
const isUpgrade = (world, key) => Object.hasOwn(world.game.upgrades, key);
export function costOf(world, player, key) {
  if (!isUpgrade(world, key)) return world.game.units[key].cost;
  const times = 1 + (player.upgrades[key] ?? 0);
  return Object.fromEntries(Object.entries(world.game.upgrades[key].cost ?? {}).map(([name, amount]) => [name, amount * times]));
}

export const building = {
  id: 'building',
  commands: {
    build(world, player, ids, type, x, z, isNext) {
      const builders = mine(world, player, ids, (piece) => piece.def.builds > 0 && piece.def.makes.includes(type));
      if (!builders.length || !Number.isFinite(x) || !Number.isFinite(z) || !canBuild(world, player, type, x, z)) return;
      const def = world.game.units[type];
      const spot = snap(def, x, z);
      world.pay(player, def.cost);
      const site = world.spawn(type, spot.x, spot.z, { team: player.team, owner: player.slot, built: 0.001 });
      world.emit('site', site.x, site.z, site.id);
      builders.forEach((piece) => give(piece, { do: 'build', id: site.id }, Boolean(isNext)));
    },
    help(world, player, ids, id) {
      const site = world.get(id);
      if (site?.owner === player.slot && site.def.isBuilding) mine(world, player, ids, (piece) => piece.def.builds > 0).forEach((piece) => give(piece, { do: 'build', id }));
    },
    train(world, player, id, key) {
      const [maker] = mine(world, player, [id], (piece) => piece.def.trains.includes(key));
      if (!maker || maker.queue.length >= 5) return;
      if (isUpgrade(world, key)) {
        const waiting = [...world.pieces.values()].filter((piece) => piece.owner === player.slot && piece.queue.includes(key)).length;
        if ((player.upgrades[key] ?? 0) + waiting >= world.game.upgrades[key].max) return;
      }
      const cost = costOf(world, player, key);
      if (!world.canPay(player, cost)) return;
      world.pay(player, cost);
      maker.queue.push(key);
    },
    cancel(world, player, id) {
      const [maker] = mine(world, player, [id]);
      if (!maker?.queue.length) return;
      world.pay(player, costOf(world, player, maker.queue.pop()), 1);
      if (!maker.queue.length) maker.spent = 0;
    },
    rally(world, player, id, x, z, targetId) {
      const [maker] = mine(world, player, [id], (piece) => piece.def.trains.length > 0);
      if (maker && Number.isFinite(x) && Number.isFinite(z)) maker.rally = { x, z, id: world.get(targetId)?.id ?? 0 };
    },
    // Tirar abajo lo propio. Una obra sin terminar devuelve lo que costó
    remove(world, player, id) {
      const piece = world.get(id);
      if (piece?.owner !== player.slot || piece.id === player.unit) return;
      if (piece.built < 1) world.pay(player, piece.def.cost, 1);
      world.kill(piece);
    }
  },
  orders: {
    // También repara
    build(world, piece, { id }) {
      const site = world.get(id);
      if (!site) return nextJob(world, piece, null);
      if (site.built >= 1 && site.hp >= site.maxHp) return nextJob(world, piece, site);
      if (!walkTo(world, piece, site.x, site.z, REACH, site)) return false;
      piece.state = 3;
      piece.r = angleTo(piece, site);
      const pace = (piece.def.builds * world.boost(piece.owner, 'build') * world.dt) / site.def.time;
      site.hp = Math.min(site.maxHp, site.hp + site.maxHp * pace * 0.92);
      if (world.every(0.7, piece.id)) world.emit('work', piece.x, piece.z, piece.id, -1);
      if (site.built < 1) {
        site.built = Math.min(1, site.built + pace);
        if (site.built >= 1) world.emit('ready', site.x, site.z, site.id, site.owner);
      }
      return false;
    }
  },
  step(world) {
    world.players.forEach((player) => Object.assign(player, { used: 0, room: 0 }));
    for (const piece of world.pieces.values()) {
      const player = world.players[piece.owner];
      if (!player || piece.isDead) continue;
      player.used += piece.def.space;
      if (piece.built >= 1) player.room += piece.def.houses;
      piece.queue.forEach((key, i) => i === 0 && piece.spent > 0 && (player.used += world.game.units[key]?.space ?? 0)); // el lugar se aparta al empezar
    }
    const most = world.game.players.room;
    world.players.forEach((player) => (player.room = most ? Math.min(most, player.room) : 999));
    for (const piece of world.pieces.values()) if (piece.queue.length && !piece.isDead && piece.built >= 1) make(world, piece);
  }
};
function make(world, piece) {
  const player = world.players[piece.owner];
  const [key] = piece.queue;
  const upgrade = world.game.upgrades[key];
  const def = upgrade ?? world.game.units[key];
  if (!upgrade && piece.spent === 0 && player.used + def.space > player.room) {
    piece.isFull = true; // falta lugar: espera
    return;
  }
  piece.isFull = false;
  piece.spent += world.dt * world.boost(piece.owner, 'train', piece.type);
  if (piece.spent < def.time) return;
  piece.spent = 0;
  piece.queue.shift();
  if (upgrade) {
    world.upgrade(player, key);
    world.emit('learned', piece.x, piece.z, piece.owner, Object.keys(world.game.upgrades).indexOf(key));
    return;
  }
  const aim = piece.rally ? angleTo(piece, piece.rally) : angleTo(piece, { x: 0, z: 0 });
  const out = Math.max(...piece.foot) / 2 + 0.9;
  const spot = world.freeSpot(piece.x + Math.sin(aim) * out, piece.z + Math.cos(aim) * out, def.radius);
  const born = world.spawn(key, spot.x, spot.z, { team: piece.team, owner: piece.owner, r: aim });
  if (!born) return;
  world.emit('born', born.x, born.z, born.id, born.owner);
  if (!piece.rally) return;
  const goal = world.get(piece.rally.id);
  if (goal && maySource(born, goal)) give(born, { do: 'gather', id: goal.id, of: goal.def.gives });
  else give(born, { do: 'move', x: piece.rally.x, z: piece.rally.z });
}
// Terminó la obra: sigue con otra cercana, o se pone a trabajar en lo que el edificio necesita
function nextJob(world, piece, done) {
  if (piece.next.length) return true;
  const near = done ?? piece;
  const site = world.closest({ x: near.x, z: near.z }, 12, (other) => other.owner === piece.owner && other.built < 1);
  if (site) {
    piece.order = { do: 'build', id: site.id };
    return false;
  }
  const wanted = done?.def.gives ? [done.def.gives] : (done?.def.stores ?? []);
  for (const resource of wanted) {
    const source = done.def.gives && maySource(piece, done) && !isFull(world, done, piece) ? done : findSource(world, piece, resource, done, 10);
    if (!source || !piece.def.gathers[resource]) continue;
    piece.order = { do: 'gather', id: source.id, of: resource };
    return false;
  }
  return true;
}
export { freePlot };
