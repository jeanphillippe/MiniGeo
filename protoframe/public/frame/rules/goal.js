/*
 * Cuándo termina la partida. En la ficha, goal: { type, ... }
 *   last     queda un solo equipo con piezas vital
 *   survive  todos contra las oleadas. waves: cuántas hay que aguantar para ganar (0: hasta caer)
 *   score    gana el primer equipo que llega a to, o el que va primero al cumplirse minutes
 *   time     aguantar minutes
 */
const standing = (world) => new Set([...world.pieces.values()].filter((piece) => piece.def.vital && !piece.isDead && piece.owner >= 0).map(({ team }) => team));

export const goal = {
  id: 'goal',
  step(world) {
    const { type, to = 20, minutes = 0, waves = 0 } = world.game.goal;
    const secs = world.tick * world.dt;
    const isTime = minutes > 0 && secs >= minutes * 60;
    if (type === 'last' && world.every(0.5)) {
      const teams = standing(world);
      world.players.forEach((player) => {
        if (player.isOut || teams.has(player.team)) return;
        player.isOut = true;
        world.emit('beaten', 0, 0, player.slot);
        for (const piece of world.pieces.values()) if (piece.owner === player.slot) world.kill(piece);
      });
      const teamsAtStart = new Set(world.players.map(({ team }) => team)).size;
      if (teams.size <= 1 && teamsAtStart > 1) world.finish([...teams][0] ?? -1, 'last');
    }
    if (type === 'survive' || type === 'time') {
      const vital = Object.values(world.game.units).some((unit) => unit.vital);
      if (world.players.length && world.players.every(({ isOut }) => isOut)) world.finish(9, 'fallen');
      else if (vital && world.tick > 1 && !standing(world).size) world.finish(9, 'fallen');
      else if (type === 'time' ? isTime : waves > 0 && world.wave?.n >= waves && !world.wave.isOpen) world.finish(0, 'survived');
    }
    if (type === 'score') {
      const ranking = Object.entries(world.score).sort((a, b) => b[1] - a[1]);
      if (ranking[0]?.[1] >= to) world.finish(Number(ranking[0][0]), 'score');
      else if (isTime) world.finish(ranking.length && ranking[0][1] !== ranking[1]?.[1] ? Number(ranking[0][0]) : -1, 'time');
    }
  }
};
