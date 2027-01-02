/* La cámara de la portada: mira una partida de automáticos, sin tocar nada */
export class DemoControls {
  constructor(session) {
    Object.assign(this, { session, time: 0, isInside: false });
    this.selected = new Set();
  }
  step() {}
  frame(secs) {
    const { mirror, stage, game } = this.session;
    this.time += secs;
    const { unit } = mirror;
    if (unit) stage.look(unit.x, unit.z, this.time < 0.1);
    else {
      const home = [...mirror.pieces.values()].find(({ owner, def }) => owner === 0 && def.isBuilding);
      const reach = game.controls === 'command' ? 5 : 0;
      if (home) stage.look(home.x + Math.sin(this.time * 0.07) * reach, home.z + Math.cos(this.time * 0.05) * reach, this.time < 0.1);
    }
  }
  mark() {}
  draw() {}
  dispose() {}
}
