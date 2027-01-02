/*
 * waves: oleadas de enemigos cada vez más duras. pickups: lo que se levanta del piso. growth: experiencia y mejoras a elegir.
 */
import { away } from './base.js';
import { WILD } from './game.js';

const LEVELS = { easy: 0.7, normal: 1, hard: 1.35 };

// ---------- Oleadas ----------
export const waves = {
  id: 'waves',
  start(world) {
    world.wave = { n: 0, left: world.game.waves.first * world.rate, toCome: [], alive: 0 };
  },
  commands: {
    // Empezar la que sigue sin esperar
    hurry(world) {
      if (!world.wave.toCome.length && !world.wave.alive) world.wave.left = 0;
    }
  },
  step(world) {
    const { wave } = world;
    const plan = world.game.waves;
    wave.alive = 0;
    for (const piece of world.pieces.values()) if (piece.team === WILD && !piece.isDead && !piece.def.pickup) wave.alive++;
    if (wave.toCome.length) {
      // Van entrando de a poco
      if (world.every(0.25) && wave.alive < plan.most) bring(world, wave.toCome.splice(0, Math.ceil(wave.n / 6) + 1));
      return;
    }
    if (wave.alive > (wave.n ? Math.floor(wave.size * 0.12) : 0)) return;
    if (wave.isOpen) {
      wave.isOpen = false;
      wave.left = plan.rest * world.rate;
      world.emit('cleared', 0, 0, wave.n);
      world.tell('cleared', wave.n);
      return;
    }
    if (--wave.left > 0) return;
    call(world);
  }
};
function call(world) {
  const { wave } = world;
  const plan = world.game.waves;
  const crowd = Math.max(1, world.players.filter(({ isOut }) => !isOut).length);
  wave.n++;
  wave.isOpen = true;
  // units: { zapallo: 1 } o { zapallo: [desde qué ola, peso] }
  const list = Object.entries(plan.units)
    .map(([type, value]) => [type, ...(Array.isArray(value) ? value : [1, value])])
    .filter(([, from]) => wave.n >= from)
    .map(([type, , weight]) => [type, weight]);
  const count = Math.round(plan.size * plan.grow ** (wave.n - 1) * (0.35 + crowd * 0.65) * LEVELS[world.level]);
  wave.toCome = Array.from({ length: Math.min(count, plan.most * 2) }, () => world.random.weighted(list));
  const { boss } = plan;
  const isBoss = boss && wave.n % boss.every === 0;
  if (isBoss) wave.toCome.splice(Math.floor(wave.toCome.length / 2), 0, boss.unit);
  wave.size = wave.toCome.length;
  wave.gate = world.random() * Math.PI * 2; // de qué lado vienen
  world.emit('wave', 0, 0, wave.n, isBoss ? 1 : 0);
}
function bring(world, types) {
  const { wave, game, random } = world;
  const plan = game.waves;
  types.forEach((type) => {
    const angle = plan.from === 'edge' ? random() * Math.PI * 2 : wave.gate + (random() - 0.5) * 0.7;
    const [x, z] = [Math.sin(angle), Math.cos(angle)];
    const reach = Math.min((world.w / 2 - 1) / Math.max(0.01, Math.abs(x)), (world.d / 2 - 1) / Math.max(0.01, Math.abs(z)));
    const spot = world.freeSpot(x * reach, z * reach, game.units[type].radius);
    const piece = world.spawn(type, spot.x, spot.z, { team: WILD, tough: plan.tough ** (wave.n - 1) * LEVELS[world.level] });
    if (piece) piece.order = { do: 'hunt', id: 0 };
  });
}

// ---------- Objetos ----------
const PICKUP_LIFE = 45; // segundos en el piso
export const pickups = {
  id: 'pickups',
  // map.items: [[pieza, x, z, segundos hasta volver], ...]. Estos no se vencen
  start(world) {
    world.items = world.game.map.items.map(([type, x, z, secs = 20]) => ({ type, x, z, secs, id: 0, at: 0 }));
  },
  on: {
    killed(world, piece, by) {
      if (piece.def.pickup || !by) return;
      piece.def.drops.forEach(([type, chance = 1]) => {
        if (world.random() >= chance) return;
        const spot = world.freeSpot(piece.x, piece.z, 0.2, 0.2 + world.random() * piece.size);
        world.spawn(type, spot.x, spot.z, { r: world.random() * 6 });
      });
    }
  },
  step(world) {
    world.items.forEach((item) => {
      if (world.get(item.id)) return;
      if (item.id) Object.assign(item, { id: 0, at: world.after(item.secs) });
      else if (world.tick >= item.at) {
        const piece = world.spawn(item.type, item.x, item.z);
        if (piece) Object.assign(piece, { isFixed: true }) && (item.id = piece.id);
      }
    });
    const pilots = world.players.map((player) => ({ player, unit: world.get(player.unit) })).filter(({ unit }) => unit);
    for (const piece of world.pieces.values()) {
      if (!piece.def.pickup || piece.isDead) continue;
      if (!piece.isFixed && world.tick - piece.born > PICKUP_LIFE * world.rate) {
        piece.isDead = true;
        continue;
      }
      // Los que están cerca vienen solos
      let best = null;
      for (const pilot of pilots) {
        const far = away(piece, pilot.unit);
        if (far < world.game.players.reach * world.boost(pilot.player.slot, 'reach') + pilot.unit.size && (!best || far < best.far)) best = { ...pilot, far };
      }
      if (!best) continue;
      const { unit, player, far } = best;
      if (far < unit.size + (piece.isFixed ? 0.7 : 0.35)) {
        take(world, player, unit, piece);
        continue;
      }
      if (piece.isFixed) continue;
      const pace = Math.min(far, 14 * world.dt);
      piece.x += ((unit.x - piece.x) / far) * pace;
      piece.z += ((unit.z - piece.z) / far) * pace;
    }
  }
};
function take(world, player, unit, piece) {
  const { heal = 0, points = 0, xp = 0, weapon, haste, ...rest } = piece.def.pickup;
  piece.isDead = true;
  if (heal) unit.hp = Math.min(unit.maxHp, unit.hp + heal);
  player.points += points;
  if (haste) Object.assign(unit, { haste: haste[0], hasteUntil: world.after(haste[1]) });
  if (xp) world.tell('earned', player, xp);
  if (weapon && !player.weapons.includes(weapon)) {
    player.weapons.push(weapon);
    unit.arms.push({ key: weapon, wait: 0 });
  }
  world.pay(player, rest, 1);
  world.emit('take', piece.x, piece.z, player.slot, world.game.types.indexOf(piece.type));
}

// ---------- Crecer ----------
export const needOf = ({ growth }, level) => Math.round(growth.first * growth.grow ** (level - 1));
function offer(world, player) {
  const { upgrades, growth: plan } = world.game;
  const open = Object.entries(upgrades).filter(([key, { max, weapon }]) => (player.upgrades[key] ?? 0) < max && !(weapon && player.weapons.includes(weapon)));
  const choices = [];
  while (choices.length < plan.choices && open.length) {
    const key = world.random.weighted(open.map(([name, { weight }]) => [name, weight]));
    choices.push(key);
    open.splice(open.findIndex(([name]) => name === key), 1);
  }
  player.choices = choices.length ? choices : null;
}
export const growth = {
  id: 'growth',
  commands: {
    choose(world, player, key) {
      if (!player.choices?.includes(key)) return;
      world.upgrade(player, key);
      player.choices = null;
      if (player.owed > 0) {
        player.owed--;
        offer(world, player);
      }
    }
  },
  step(world) {
    // Los automáticos eligen solos
    world.players.forEach((player) => player.isBot && player.choices && world.command(player, 'choose', player.choices[0]));
  },
  on: {
    // La experiencia es para todo el equipo: nadie se queda atrás por jugar de apoyo
    earned(world, player, amount) {
      world.players.filter(({ team }) => team === player.team).forEach((mate) => {
        mate.xp += amount;
        while (mate.xp >= needOf(world.game, mate.level)) {
          mate.xp -= needOf(world.game, mate.level);
          mate.level++;
          const unit = world.get(mate.unit);
          if (unit) world.emit('level', unit.x, unit.z, mate.slot, mate.level);
          if (mate.choices) mate.owed++;
          else offer(world, mate);
        }
      });
    }
  }
};
