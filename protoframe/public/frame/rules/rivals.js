/*
 * Jugadores automáticos. Usan las mismas órdenes que una persona y cumplen las mismas reglas: no reciben nada de regalo, salvo en difícil,
 * donde juntan un poco más rápido. Hay dos: el que da órdenes (estratega) y el que maneja una pieza (piloto).
 */
import { angleTo, away, gap } from './base.js';
import { costOf, findSource, freePlot } from './economy.js';

const SKILL = {
  easy: { think: 2.6, size: 0.7, peace: 1.7, gather: 0.8, aim: 0.3, dodge: 0.3 },
  normal: { think: 1.4, size: 1, peace: 1, gather: 1, aim: 0.16, dodge: 0.7 },
  hard: { think: 0.8, size: 1.25, peace: 0.7, gather: 1.2, aim: 0.07, dodge: 1 }
};

export const rivals = {
  id: 'rivals',
  start(world) {
    const { gather } = SKILL[world.level];
    world.players.forEach((player) => {
      if (player.isBot && world.game.controls === 'command') player.boosts.gather = gather;
    });
  },
  step(world) {
    const skill = SKILL[world.level];
    world.players.forEach((player) => {
      if (!player.isBot || player.isOut) return;
      if (world.game.controls === 'pilot') flyBot(world, player, skill);
      else if (world.every(skill.think, player.slot * 7)) plan(world, player, skill);
    });
  }
};

// ---------- Estratega ----------
function plan(world, player, skill) {
  const { game } = world;
  const { bot, units } = { bot: game.bot, units: game.units };
  const own = [...world.pieces.values()].filter((piece) => piece.owner === player.slot && !piece.isDead);
  const base = own.find((piece) => piece.def.vital && piece.def.isBuilding) ?? own.find((piece) => piece.def.isBuilding);
  if (!base) return;
  const workers = own.filter((piece) => piece.def.builds > 0);
  const army = own.filter((piece) => piece.def.speed && piece.arms.length && !piece.def.builds);
  const count = (type) => own.filter((piece) => piece.type === type).length;
  const order = (name, ...data) => world.command(player, name, ...data);
  const memory = (player.memory ??= { size: bot.attack * skill.size, isOut: false });

  // Lo que le falta para lo próximo decide a qué se dedican los libres
  const goal = bot.plan.find((type, i) => count(type) < bot.plan.slice(0, i + 1).filter((name) => name === type).length);
  const isTight = player.room < (game.players.room || 999) && player.room - player.used <= 3;
  const house = Object.keys(units).find((type) => units[type].houses > 0 && !units[type].vital && workers[0]?.def.makes.includes(type));
  const isHousing = own.some((piece) => piece.type === house && piece.built < 1);
  const wanted = isTight && house && !isHousing ? house : goal;
  workers.filter(({ order: job }) => !job).forEach((worker) => sendToWork(world, player, worker, workers, wanted, order));
  if (world.every(12, player.slot)) rebalance(world, player, workers, wanted, order);

  if (wanted) raise(world, player, wanted, base, workers, order);
  const canSpend = (key) => {
    // Guarda para el edificio que sigue, salvo que sobre
    const cost = costOf(world, player, key);
    const saved = wanted ? units[wanted].cost : {};
    return Object.entries(cost).every(([name, amount]) => player.resources[name] >= amount + (workers.length >= 5 ? (saved[name] ?? 0) * 0.6 : 0));
  };
  for (const maker of own.filter((piece) => piece.def.trains.length && piece.built >= 1 && piece.queue.length < 2)) {
    const options = maker.def.trains.filter((key) => {
      if (game.upgrades[key]) return (player.upgrades[key] ?? 0) < game.upgrades[key].max && army.length > 4 && world.random() < 0.25;
      if (units[key].builds > 0) return workers.length + maker.queue.length < bot.workers * skill.size;
      return bot.army[key] && (workers.length > bot.workers * 0.45 || army.length < 2);
    });
    const key = options.length && world.random.weighted(options.map((name) => [name, bot.army[name] ?? 2]));
    if (key && canSpend(key)) order('train', maker.id, key);
  }
  command(world, player, base, army, memory, order);
}
function needs(world, player, wanted) {
  const { game } = world;
  const need = {};
  const add = (cost, weight) => Object.entries(cost ?? {}).forEach(([name, amount]) => (need[name] = (need[name] ?? 0) + amount * weight));
  Object.keys(game.bot.army).forEach((type) => add(game.units[type].cost, game.bot.army[type]));
  Object.values(game.units).filter((unit) => unit.builds > 0).forEach((unit) => add(unit.cost, 2));
  if (wanted) add(game.units[wanted].cost, 2);
  const have = (name) => (player.resources[name] ?? 0) / 90 + 1;
  return Object.entries(need).map(([name, amount]) => [name, amount / have(name)]).sort((a, b) => b[1] - a[1]);
}
function sendToWork(world, player, worker, workers, wanted, order) {
  const site = world.closest(worker, 30, (piece) => piece.owner === player.slot && piece.built < 1);
  if (site) {
    order('help', [worker.id], site.id);
    return;
  }
  const ranking = needs(world, player, wanted);
  const total = ranking.reduce((sum, [, amount]) => sum + amount, 0) || 1;
  const busy = (name) => workers.filter(({ order: job }) => job?.do === 'gather' && job.of === name).length;
  // Al que esté más lejos de su parte
  const sorted = ranking.map(([name, amount]) => [name, amount / total - busy(name) / Math.max(1, workers.length)]).sort((a, b) => b[1] - a[1]);
  for (const [name] of sorted) {
    const source = worker.def.gathers[name] && findSource(world, worker, name, worker, 40);
    if (!source) continue;
    order('gather', [worker.id], source.id);
    return;
  }
}
function rebalance(world, player, workers, wanted, order) {
  const [[most] = [], ...rest] = needs(world, player, wanted);
  const least = rest.at(-1)?.[0];
  const idle = workers.find(({ order: job }) => job?.do === 'gather' && job.of === least);
  const source = most && idle && (player.resources[most] ?? 0) < 60 && findSource(world, idle, most, idle, 40);
  if (source) order('gather', [idle.id], source.id);
}
function raise(world, player, type, base, workers, order) {
  const def = world.game.units[type];
  if (!world.canPay(player, def.cost)) return;
  const builders = workers.filter((worker) => worker.def.makes.includes(type) && worker.order?.do !== 'build').slice(0, 2);
  if (!builders.length) return;
  // Un depósito va cerca de lo que guarda; lo demás, alrededor de la base
  let near = base;
  if (def.stores.length && !def.vital) {
    near = [...world.pieces.values()].filter((piece) => def.stores.includes(piece.def.gives) && piece.team === -1 && gap(piece, base) > 7 && gap(piece, base) < 30).sort((a, b) => gap(a, base) - gap(b, base))[0] ?? base;
  }
  const spot = freePlot(world, def, near.x, near.z, near === base ? base.size + def.radius + 1 : 2, 1);
  if (spot) order('build', builders.map(({ id }) => id), type, spot.x, spot.z);
}
function command(world, player, base, army, memory, order) {
  const ids = (list) => list.map(({ id }) => id);
  const threat = world.closest(base, 16, (piece) => world.isFoe(piece, base) && !piece.def.isBuilding);
  if (threat && army.length) {
    order('go', ids(army.filter((piece) => away(piece, base) < 40)), threat.x, threat.z, true);
    memory.isOut = false;
    return;
  }
  if (memory.isOut && army.length < memory.size * 0.3) {
    memory.isOut = false; // se retira
    order('go', ids(army), base.x * 0.85, base.z * 0.85, false);
    memory.size += world.game.bot.grow * SKILL[world.level].size;
    return;
  }
  const isPeace = world.tick * world.dt < world.game.bot.peace * 60 * SKILL[world.level].peace;
  if (!memory.isOut && !isPeace && army.length >= memory.size) memory.isOut = true;
  if (!memory.isOut) {
    const loose = army.filter((piece) => !piece.order && away(piece, base) > 13);
    if (loose.length) order('go', ids(loose), base.x * 0.85, base.z * 0.85, true);
    return;
  }
  const targets = [...world.pieces.values()].filter((piece) => !piece.isDead && piece.owner >= 0 && world.isFoe(piece, base) && piece.def.isBuilding);
  const target = targets.sort((a, b) => away(a, base) - away(b, base))[0] ?? [...world.pieces.values()].find((piece) => piece.owner >= 0 && world.isFoe(piece, base));
  const free = army.filter((piece) => !piece.target && piece.order?.do !== 'march');
  if (target && free.length) order('go', ids(free), target.x, target.z, true);
}

// ---------- Piloto ----------
function flyBot(world, player, skill) {
  const unit = world.get(player.unit);
  if (!unit) return;
  const memory = (player.memory ??= { side: 1, error: 0 });
  if (unit.def.car) {
    driveBot(world, player, unit, memory, skill);
    return;
  }
  if (world.every(0.4, player.slot * 3)) {
    memory.foe = nearestFoe(world, unit)?.id ?? 0;
    memory.error = (world.random() - 0.5) * 2 * skill.aim;
    if (world.random() < 0.3) memory.side *= -1;
    const isHurt = unit.hp < unit.maxHp * 0.45;
    memory.item = world.closest(unit, isHurt ? 30 : 7, (piece) => piece.def.pickup && (isHurt ? piece.def.pickup.heal : true))?.id ?? 0;
  }
  const foe = world.get(memory.foe);
  const item = world.get(memory.item);
  const weapon = world.game.weapons[unit.arms[0]?.key];
  const range = (weapon?.range ?? 4) * world.boost(player.slot, 'range');
  let want = { x: 0, z: 0 };
  let aim = unit.r;
  let isFiring = false;
  const head = (to, share = 1) => {
    if (world.every(0.25, unit.id) || !unit.way) unit.way = world.nav.route(unit, to.x, to.z, unit.size);
    const angle = angleTo(unit, unit.way);
    want = { x: want.x + Math.sin(angle) * share, z: want.z + Math.cos(angle) * share };
    return angle;
  };
  if (foe) {
    const far = gap(unit, foe);
    const time = weapon?.speed ? far / weapon.speed : 0;
    const isSeen = world.nav.isClear(unit.x, unit.z, foe.x, foe.z, 0.2, foe.cells ? foe.id : 0);
    aim = angleTo(unit, { x: foe.x + (foe.vx || 0) * time, z: foe.z + (foe.vz || 0) * time }) + memory.error;
    isFiring = isSeen && far < range * 0.95;
    if (item) head(item);
    else if (!isSeen || far > range * 0.7) {
      const angle = head(foe);
      if (!isSeen) aim = angle;
    } else {
      // A tiro: se mueve de costado y no se deja acercar
      const angle = angleTo(unit, foe);
      const close = far < range * 0.4 ? -0.8 : 0;
      want.x = (Math.cos(angle) * memory.side * 0.9 + Math.sin(angle) * close) * skill.dodge;
      want.z = (-Math.sin(angle) * memory.side * 0.9 + Math.cos(angle) * close) * skill.dodge;
    }
  } else if (item) aim = head(item);
  world.command(player, 'steer', 0, want.x, want.z, aim, isFiring);
}
// Al volante: busca a quien tenga cerca y a mano, lo embiste y se aleja para tomar envión otra vez
function driveBot(world, player, unit, memory, skill) {
  const speed = Math.hypot(unit.vx, unit.vz);
  const go = (angle, gas = 1, isTurbo = false) => world.command(player, 'steer', 0, Math.sin(angle) * gas, Math.cos(angle) * gas, 0, isTurbo);
  if (unit.hurtAt > (memory.hitAt ?? 0)) Object.assign(memory, { hitAt: unit.hurtAt, leaveUntil: world.after(0.5 + world.random()) });
  if (speed > 1.5) memory.movedAt = world.tick;
  else if (world.tick - (memory.movedAt ?? world.tick) > world.rate) Object.assign(memory, { backUntil: world.after(0.9), movedAt: world.tick });
  if (world.tick < (memory.backUntil ?? 0)) {
    go(unit.r + Math.PI + memory.side * 0.7); // trabado: marcha atrás
    return;
  }
  if (world.every(0.5, player.slot * 3)) {
    const foes = world.players.map((other) => world.get(other.unit)).filter((other) => other && world.isFoe(unit, other) && world.tick > other.safeUntil);
    const worth = (foe) => away(unit, foe) + Math.abs(Math.atan2(Math.sin(angleTo(unit, foe) - unit.r), Math.cos(angleTo(unit, foe) - unit.r))) * 5 + world.random() * 6;
    memory.foe = foes.map((foe) => [worth(foe), foe]).sort((a, b) => a[0] - b[0])[0]?.[1].id ?? 0;
    memory.item = world.closest(unit, unit.hp < unit.maxHp * 0.5 ? 30 : 6, (piece) => Boolean(piece.def.pickup))?.id ?? 0;
    memory.error = (world.random() - 0.5) * 3 * skill.aim;
    if (world.random() < 0.2) memory.side *= -1;
  }
  const foe = world.get(memory.foe);
  const goal = world.get(memory.item) ?? foe ?? { x: 0, z: 0 };
  const lead = goal === foe ? Math.min(0.8, away(unit, goal) / 12) : 0;
  const spot = { x: goal.x + (goal.vx || 0) * lead, z: goal.z + (goal.vz || 0) * lead };
  const way = world.nav.route(unit, spot.x, spot.z, unit.size);
  let angle = angleTo(unit, way) + memory.error;
  if (world.tick < (memory.leaveUntil ?? 0)) angle += Math.PI * 0.6 * memory.side;
  const off = Math.abs(Math.atan2(Math.sin(angle - unit.r), Math.cos(angle - unit.r)));
  go(angle, skill.dodge * 0.3 + 0.7, goal === foe && off < 0.25 && away(unit, goal) < 13);
}
function nearestFoe(world, unit) {
  let best = null;
  let least = Infinity;
  for (const piece of world.pieces.values()) {
    if (piece.isDead || !world.isFoe(unit, piece) || piece.def.pickup || piece.maxHp <= 0 || world.tick < piece.safeUntil) continue;
    const far = gap(unit, piece);
    if (far < least) [best, least] = [piece, far];
  }
  return best;
}
