/*
 * Cada jugador maneja una pieza. drive es la cuenta del movimiento: la usa también el navegador para adelantarse y que no se note la demora.
 */
import { number, turn } from './base.js';
import { WILD } from './game.js';

// spot: { x, z, vx, vz, r }. want: { x, z }, hacia dónde quiere ir, largo 1 como máximo
export function drive(nav, spot, want, { speed, accel, size, car }, dt) {
  if (car) steerCar(spot, want, speed, accel, car, dt);
  else {
    const ease = Math.min(1, accel * dt);
    spot.vx += (want.x * speed - spot.vx) * ease;
    spot.vz += (want.z * speed - spot.vz) * ease;
  }
  const [x, z] = [spot.x, spot.z];
  spot.x += spot.vx * dt;
  spot.z += spot.vz * dt;
  nav.settle(spot, size);
  // Contra una pared pierde la velocidad que la pared no deja usar
  const limit = (moved, v) => (Math.abs(moved) < Math.abs(v * dt) * 0.5 ? moved / dt : v);
  spot.vx = limit(spot.x - x, spot.vx);
  spot.vz = limit(spot.z - z, spot.vz);
}

// Un auto dobla solo si anda, y en las curvas derrapa. Si le piden ir para atrás, pone marcha atrás
// car: { turn: cuánto dobla por segundo, grip: qué tan rápido deja de irse de costado }
const wrap = (angle) => Math.atan2(Math.sin(angle), Math.cos(angle));
function steerCar(spot, want, speed, accel, { turn: bend = 2.6, grip = 4 }, dt) {
  const gas = Math.hypot(want.x, want.z);
  let off = gas > 0.01 ? wrap(Math.atan2(want.x, want.z) - spot.r) : 0;
  const isBack = Math.abs(off) > 2.1;
  if (isBack) off = wrap(off + Math.PI);
  let [sin, cos] = [Math.sin(spot.r), Math.cos(spot.r)];
  let ahead = spot.vx * sin + spot.vz * cos;
  let aside = spot.vx * cos - spot.vz * sin;
  const goal = gas * speed * (isBack ? -0.55 : 1);
  ahead += (goal - ahead) * Math.min(1, accel * dt * (gas > 0.01 ? 1 : 0.5));
  aside *= 1 - Math.min(1, grip * dt);
  spot.r += Math.max(-bend * dt, Math.min(bend * dt, off * 6 * dt)) * Math.min(1, Math.abs(ahead) / (speed * 0.3));
  [sin, cos] = [Math.sin(spot.r), Math.cos(spot.r)];
  spot.vx = sin * ahead + cos * aside;
  spot.vz = cos * ahead - sin * aside;
}

export const pilot = {
  id: 'pilot',
  commands: {
    // n: número de paso del navegador, para saber hasta dónde se aplicó
    steer(world, player, n, x, z, aim, fire) {
      const long = Math.max(1, Math.hypot(number(x, -1, 1, 0), number(z, -1, 1, 0)));
      player.input = {
        n: number(n, 0, 1e9), at: world.tick,
        x: number(x, -1, 1, 0) / long, z: number(z, -1, 1, 0) / long,
        aim: number(aim, -10, 10, 0), fire: fire === 1 || fire === true
      };
    }
  },
  start(world) {
    world.players.forEach((player) => enter(world, player));
  },
  step(world) {
    for (const player of world.players) {
      const unit = world.get(player.unit);
      if (!unit) {
        if (!player.isOut && player.backAt && world.tick >= player.backAt) enter(world, player);
        continue;
      }
      const { input } = player;
      const { dash, car } = unit.def;
      // Turbo: un empujón corto, con el botón de disparar
      if (dash && input.fire && world.tick >= (unit.dashAt ?? 0)) {
        unit.hasteUntil = world.after(dash.secs);
        unit.haste = dash.times;
        unit.dashAt = world.after(dash.every);
        world.emit('dash', unit.x, unit.z, unit.id);
      }
      drive(world.nav, unit, input, { speed: world.speedOf(unit), accel: unit.def.accel * (world.tick < (unit.hasteUntil ?? 0) ? 2.5 : 1), size: unit.size, car }, world.dt);
      if (!car) unit.r = turn(unit.r, input.aim, unit.def.turnSpeed * world.dt * 3);
      unit.state = input.fire && unit.arms.length ? 2 : Math.hypot(unit.vx, unit.vz) > 0.4 ? 1 : 0;
      unit.isFiring = input.fire;
      if (input.fire) unit.safeUntil = 0;
    }
  },
  on: {
    killed(world, piece) {
      const player = world.players[piece.owner];
      if (player?.unit !== piece.id) return;
      player.unit = null;
      player.falls++;
      if (player.lives > 0 && --player.lives === 0) player.isOut = true;
      else player.backAt = world.after(world.game.players.respawn);
    }
  }
};

// Aparece lejos de los enemigos, cerca de los suyos
export function enter(world, player) {
  const { players, units } = world.game;
  const def = units[players.unit];
  const mates = world.players.filter((other) => other !== player && other.team === player.team && world.get(other.unit));
  const foes = [...world.pieces.values()].filter((piece) => !piece.isDead && piece.team !== player.team && (piece.team === WILD || piece.owner >= 0));
  const [homeX, homeZ] = world.starts[player.slot % world.starts.length];
  let best = null;
  for (let i = 0; i < 10; i++) {
    const near = mates.length && i < 5 ? world.get(mates[i % mates.length].unit) : { x: homeX, z: homeZ };
    const spot = world.freeSpot(near.x, near.z, def.radius, i * 0.8);
    const danger = Math.min(20, ...foes.map((foe) => Math.hypot(foe.x - spot.x, foe.z - spot.z)));
    if (!best || danger > best.danger) best = { ...spot, danger };
    if (danger >= 12) break;
  }
  const unit = world.spawn(players.unit, best.x, best.z, { team: player.team, owner: player.slot, r: Math.atan2(-best.x, -best.z) });
  unit.safeUntil = world.after(players.safe);
  player.weapons.forEach((key) => unit.arms.push({ key, wait: 0 }));
  player.unit = unit.id;
  player.backAt = 0;
  world.emit('enter', unit.x, unit.z, unit.id);
}
