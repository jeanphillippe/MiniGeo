/*
 * Choques entre piezas manejadas. Duele más cuanto más rápido, y menos a quien pega con la trompa: conviene agarrar a los demás de costado.
 * Los números están en crash, en la ficha.
 */
export const crash = {
  id: 'crash',
  step(world) {
    const { from, harm, nose, bounce } = world.game.crash;
    const cars = world.players.map(({ unit }) => world.get(unit)).filter(Boolean);
    cars.forEach((a, i) => cars.slice(i + 1).forEach((b) => {
      const [dx, dz] = [b.x - a.x, b.z - a.z];
      const far = Math.hypot(dx, dz) || 0.01;
      const room = a.size + b.size;
      if (far >= room) return;
      const [nx, nz] = [dx / far, dz / far];
      const push = (room - far) / 2;
      a.x -= nx * push;
      a.z -= nz * push;
      b.x += nx * push;
      b.z += nz * push;
      const closing = (a.vx - b.vx) * nx + (a.vz - b.vz) * nz;
      if (closing <= 0) return;
      const kick = closing * 0.5 * bounce;
      a.vx -= nx * kick;
      a.vz -= nz * kick;
      b.vx += nx * kick;
      b.vz += nz * kick;
      if (closing < from) return;
      const power = (closing - from) * harm;
      // Qué tan de frente pegó cada uno, de 0 a 1
      const face = (piece, side) => Math.max(0, (Math.sin(piece.r) * nx + Math.cos(piece.r) * nz) * side);
      const share = (own) => (own > 0.75 ? nose : 1);
      world.emit('crash', (a.x + b.x) / 2, (a.z + b.z) / 2, Math.round(closing * 10) / 10, a.id, b.id);
      if (a.team === b.team) return;
      const [toA, toB] = [power * share(face(a, 1)), power * share(face(b, -1))];
      world.emit('hit', a.x, a.z, a.id, Math.round(toA), b.owner);
      world.emit('hit', b.x, b.z, b.id, Math.round(toB), a.owner);
      world.hurt(a, toA, b);
      world.hurt(b, toB, a);
    }));
    cars.forEach((car) => world.nav.settle(car, car.size));
  }
};
