/*
 * Armas, proyectiles y explosiones. Los números están en weapons, en la ficha de cada juego.
 * Las piezas que obedecen apuntan solas (engage). Las manejadas por un jugador disparan hacia donde mira, y sus armas auto, solas.
 */
import { angleTo, gap, turn } from './base.js';
import { isPiloted, walkTo } from './orders.js';

export const mayFight = (piece) => piece.arms.length > 0;
const LEASH = 7; // cuánto persigue una pieza sin órdenes antes de volver a su lugar

const rangeOf = (world, piece, weapon) => weapon.range * world.boost(piece.owner, 'range', piece.type);

// Busca a quién pegarle, se acerca y pega. Devuelve si está ocupada en eso
export function engage(world, piece, isOrdered = false) {
  const weapon = world.game.weapons[piece.arms[0].key];
  const range = rangeOf(world, piece, weapon);
  let target = world.get(piece.target);
  if (target && !world.isFoe(piece, target)) target = null;
  if (target && !isOrdered && gap(piece, target) > piece.def.sight * 1.4 + range) target = null;
  if (!target && !isOrdered && world.every(0.35, piece.id)) target = findFoe(world, piece, Math.max(range, piece.def.sight));
  piece.target = target?.id ?? 0;
  if (!target) {
    if (piece.post && !piece.order) {
      if (walkTo(world, piece, piece.post.x, piece.post.z, 0.4)) piece.post = null;
      return true;
    }
    return false;
  }
  if (gap(piece, target) <= range) {
    piece.r = turn(piece.r, angleTo(piece, target), piece.def.turnSpeed * world.dt * 1.5);
    piece.state = 2;
    piece.way = null;
    return true; // el disparo sale en step
  }
  if (!piece.def.speed) {
    piece.target = 0;
    return false;
  }
  if (!isOrdered && !piece.order) {
    piece.post ??= { x: piece.x, z: piece.z };
    if (Math.hypot(piece.x - piece.post.x, piece.z - piece.post.z) > LEASH) {
      piece.target = 0;
      return true;
    }
  }
  walkTo(world, piece, target.x, target.z, range * 0.92, target);
  return true;
}
// La más cercana, con preferencia por las que pelean
function findFoe(world, piece, reach) {
  let best = null;
  let least = Infinity;
  world.grid.near(piece.x, piece.z, reach, (other) => {
    if (other.isDead || other.def.pickup || !world.isFoe(piece, other) || other.maxHp <= 0) return;
    const far = gap(piece, other);
    if (far > reach) return;
    const worth = far + (other.def.isBuilding ? (other.arms.length ? 2 : 6) : 0);
    if (worth < least) [best, least] = [other, worth];
  });
  return best;
}

// ---------- Disparar ----------
export function fire(world, piece, arm, aim, target = null) {
  const weapon = world.game.weapons[arm.key];
  const { owner, type } = piece;
  arm.wait = weapon.every / world.boost(owner, 'rate', type);
  const damage = weapon.damage * world.boost(owner, 'damage', type);
  const index = world.game.arms.indexOf(arm.key);
  if (!weapon.speed) {
    if (!weapon.isQuiet) world.emit('swing', piece.x, piece.z, index, piece.id, target?.id ?? 0, Math.round(aim * 100) / 100);
    if (target && weapon.area) explode(world, target.x, target.z, weapon, damage, piece);
    else if (target) hit(world, target, weapon, damage, piece, aim);
    else strikeAhead(world, piece, weapon, damage, aim);
    return;
  }
  const count = weapon.count + world.extra(owner, 'count');
  const range = rangeOf(world, piece, weapon);
  for (let i = 0; i < count; i++) {
    const angle = aim + (i - (count - 1) / 2) * weapon.spread;
    const nose = piece.foot ? 0.3 : piece.size + 0.1;
    const shot = {
      id: world.nextShot++, index, weapon, damage, owner, team: piece.team, by: piece,
      x: piece.x + Math.sin(angle) * nose, z: piece.z + Math.cos(angle) * nose, angle,
      left: weapon.life || (range + 1) / weapon.speed, target: weapon.homing ? (target?.id ?? 0) : 0,
      pierce: weapon.pierce + world.extra(owner, 'pierce'), struck: [], from: piece.id
    };
    world.shots.push(shot);
    world.emit('shot', shot.x, shot.z, index, shot.id, Math.round(angle * 100) / 100, piece.id, shot.target);
  }
}
// Arma cuerpo a cuerpo de un piloto: lo que tenga adelante
function strikeAhead(world, piece, weapon, damage, aim) {
  const reach = rangeOf(world, piece, weapon);
  world.grid.near(piece.x, piece.z, reach, (other) => {
    if (other.isDead || other.def.pickup || !world.isFoe(piece, other) || gap(piece, other) > reach) return;
    if (reach > 2 && !world.nav.isClear(piece.x, piece.z, other.x, other.z, 0.1, other.cells ? other.id : 0)) return;
    const off = angleTo(piece, other) - aim;
    if (Math.abs(Math.atan2(Math.sin(off), Math.cos(off))) < weapon.cone) hit(world, other, weapon, damage, piece, aim);
  });
}
function hit(world, target, weapon, damage, by, angle) {
  const bonus = target.def.tags.reduce((times, tag) => times * (weapon.bonus[tag] ?? 1), 1);
  if (weapon.push && target.def.speed) {
    const push = (weapon.push * 0.5) / Math.max(0.5, target.size);
    target.x += Math.sin(angle) * push;
    target.z += Math.cos(angle) * push;
    world.nav.settle(target, target.size);
  }
  const amount = Math.round(damage * bonus);
  world.emit('hit', target.x, target.z, target.id, amount, by?.owner ?? -1);
  if (weapon.slow) Object.assign(target, { slow: weapon.slow, slowUntil: world.after(0.5) });
  world.hurt(target, amount, by);
}
export function explode(world, x, z, weapon, damage, by) {
  const area = weapon.area * world.boost(by?.owner, 'area');
  world.emit('boom', x, z, Math.round(area * 10) / 10);
  const caught = [];
  world.grid.near(x, z, area, (other) => {
    const far = gap({ x, z, size: 0 }, other);
    if (!other.isDead && world.isFoe(by, other) && far < area) caught.push([other, far]);
  });
  caught.forEach(([other, far]) => hit(world, other, weapon, damage * (1 - 0.5 * Math.max(0, far / area)), by, angleTo({ x, z }, other)));
}

function stepShot(world, shot) {
  const { weapon } = shot;
  shot.left -= world.dt;
  const target = shot.target ? world.get(shot.target) : null;
  if (target) shot.angle = angleTo(shot, target);
  const pace = weapon.speed * world.dt;
  // De a tramos cortos, para no atravesar a nadie
  const count = Math.ceil(pace / 0.5);
  for (let i = 0; i < count; i++) {
    shot.x += Math.sin(shot.angle) * (pace / count);
    shot.z += Math.cos(shot.angle) * (pace / count);
    const struck = target ? (gap({ x: shot.x, z: shot.z, size: weapon.size }, target) <= 0.1 ? target : null) : findStruck(world, shot);
    const isWall = !struck && !weapon.homing && !world.nav.isFree(shot.x, shot.z) && !isOwn(world, shot);
    if (!struck && !isWall) continue;
    if (weapon.area) {
      explode(world, shot.x, shot.z, weapon, shot.damage, shot.by);
      return false;
    }
    if (isWall) return false;
    hit(world, struck, weapon, shot.damage, shot.by, shot.angle);
    shot.struck.push(struck.id);
    if (shot.struck.length > shot.pierce) return false;
  }
  if (shot.left > 0) return true;
  if (weapon.area) explode(world, shot.x, shot.z, weapon, shot.damage, shot.by);
  return false;
}
// Los edificios propios y del equipo no frenan sus disparos
function isOwn(world, shot) {
  const piece = world.pieces.get(world.nav.taken[world.nav.cell(shot.x, shot.z)]);
  return piece?.team === shot.team;
}
function findStruck(world, shot) {
  const spot = { x: shot.x, z: shot.z, size: shot.weapon.size };
  let found = null;
  world.grid.near(shot.x, shot.z, shot.weapon.size, (other) => {
    if (found || other.isDead || other.maxHp <= 0 || other.def.pickup || !world.isFoe(shot, other) || shot.struck.includes(other.id)) return;
    if (gap(spot, other) <= 0) found = other;
  });
  return found;
}

export const combat = {
  id: 'combat',
  step(world) {
    for (const piece of world.pieces.values()) {
      if (piece.isDead || piece.built < 1 || !piece.arms.length) continue;
      const isManual = isPiloted(world, piece);
      piece.arms.forEach((arm, i) => {
        arm.wait -= world.dt;
        if (arm.wait > 0) return;
        const weapon = world.game.weapons[arm.key];
        if (isManual && !weapon.auto) {
          if (piece.isFiring) fire(world, piece, arm, world.players[piece.owner].input.aim);
          return;
        }
        const range = rangeOf(world, piece, weapon);
        const target = isManual || i > 0 ? (arm.wait < -0.15 || arm.wait > -world.dt ? findFoe(world, piece, range) : null) : world.get(piece.target);
        if (target && world.isFoe(piece, target) && gap(piece, target) <= range * 1.05) fire(world, piece, arm, angleTo(piece, target), target);
      });
    }
    const shots = world.shots.filter((shot) => stepShot(world, shot) || (world.emit('spent', shot.x, shot.z, shot.id), false));
    world.shots = shots;
  }
};
