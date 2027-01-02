/*
 * Lo que se escribe encima del dibujo: barras de vida, nombres, números, recuadro de selección, mira y avisos de los costados.
 */
export class Overlay {
  constructor(canvas, stage, mirror) {
    Object.assign(this, { canvas, stage, mirror, ctx: canvas.getContext('2d') });
    this.font = getComputedStyle(canvas).fontFamily;
  }
  begin() {
    const ratio = Math.min(devicePixelRatio, 2);
    const { width, height } = this.stage;
    if (this.canvas.width !== Math.round(width * ratio) || this.canvas.height !== Math.round(height * ratio)) {
      this.canvas.width = Math.round(width * ratio);
      this.canvas.height = Math.round(height * ratio);
    }
    this.ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
    this.ctx.clearRect(0, 0, width, height);
  }
  bars(selected, hidden) {
    const { stage, mirror, ctx } = this;
    const { look } = mirror.game;
    for (const piece of mirror.pieces.values()) {
      const { def, hp, max, extra } = piece;
      const isSelected = selected.has(piece.id);
      const isWork = extra < 0;
      if (piece.id === hidden || max <= 0 || def.pickup || !(isSelected || isWork || (hp < max && hp > 0))) continue;
      const spot = stage.toScreen(piece.x, this.topOf(piece), piece.z);
      if (!spot.isAhead || spot.x < -50 || spot.x > stage.width + 50 || spot.y < -20 || spot.y > stage.height) continue;
      const wide = def.isBuilding ? 46 : Math.max(22, Math.min(60, piece.size * 46));
      const share = isWork ? 1 + extra / 1000 : hp / max;
      const isOwn = piece.team === mirror.team;
      ctx.fillStyle = 'rgba(20,24,22,.62)';
      ctx.fillRect(spot.x - wide / 2 - 1, spot.y - 1, wide + 2, 6);
      ctx.fillStyle = isWork ? look.accent : isOwn ? (share > 0.35 ? '#7fc25a' : '#f0a53a') : '#e2533f';
      ctx.fillRect(spot.x - wide / 2, spot.y, wide * Math.max(0, share), 4);
    }
  }
  topOf(piece) {
    return piece.def.isBuilding ? 2.6 + piece.size * 0.5 : piece.size * 2.6 + 0.35;
  }
  names(hidden) {
    const { stage, mirror, ctx } = this;
    ctx.font = `600 13px ${this.font}`;
    ctx.textAlign = 'center';
    mirror.players.forEach((player) => {
      const unit = player.unit && player.unit !== hidden && mirror.pieces.get(player.unit);
      if (!unit || player.slot === mirror.slot) return;
      const spot = stage.toScreen(unit.x, this.topOf(unit), unit.z);
      // Desde adentro, solo los que están cerca y a la vista
      const { seat } = stage;
      if (!spot.isAhead || (stage.inside > 0.5 && (Math.hypot(unit.x - seat.x, unit.z - seat.z) > 22 || !mirror.nav.isClear(seat.x, seat.z, unit.x, unit.z, 0.1)))) return;
      this.write(player.name, spot.x, spot.y - 7, mirror.colorOf(unit));
    });
  }
  write(text, x, y, color) {
    const { ctx } = this;
    ctx.lineWidth = 3.5;
    ctx.lineJoin = 'round';
    ctx.strokeStyle = 'rgba(20,24,22,.7)';
    ctx.strokeText(text, x, y);
    ctx.fillStyle = color === undefined ? '#fff' : `color-mix(in srgb, ${color} 45%, #fff)`;
    ctx.fillText(text, x, y);
  }
  texts(list) {
    const { ctx, stage } = this;
    ctx.textAlign = 'center';
    list.forEach(({ x, z, text, color, size, age, life }) => {
      const spot = stage.toScreen(x, 1.1 + age * 1.5, z);
      if (!spot.isAhead) return;
      ctx.globalAlpha = Math.min(1, (1 - age / life) * 2.5);
      ctx.font = `600 ${size}px ${this.font}`;
      this.write(text, spot.x, spot.y, color);
    });
    ctx.globalAlpha = 1;
  }
  box(from, to) {
    const { ctx } = this;
    ctx.strokeStyle = '#fff';
    ctx.lineWidth = 1.5;
    ctx.fillStyle = 'rgba(255,255,255,.14)';
    const rect = [Math.min(from.x, to.x), Math.min(from.y, to.y), Math.abs(to.x - from.x), Math.abs(to.y - from.y)];
    ctx.fillRect(...rect);
    ctx.strokeRect(...rect);
  }

  // ---------- Desde adentro ----------
  // locked: la pieza que corrige la puntería, si hay
  aim(x, y, locked, color) {
    const { ctx } = this;
    const reach = locked ? 9 : 13;
    ctx.lineWidth = 2.5;
    [['rgba(20,24,22,.55)', 1.2], [locked ? color : '#fff', 0]].forEach(([tone, shift]) => {
      ctx.strokeStyle = tone;
      ctx.beginPath();
      [[1, 0], [-1, 0], [0, 1], [0, -1]].forEach(([dx, dy]) => {
        ctx.moveTo(x + dx * reach + shift, y + dy * reach + shift);
        ctx.lineTo(x + dx * (reach + 9) + shift, y + dy * (reach + 9) + shift);
      });
      ctx.stroke();
    });
    ctx.fillStyle = '#fff';
    ctx.fillRect(x - 1.5, y - 1.5, 3, 3);
  }
  // Una flecha en el borde hacia un enemigo que no se ve. side: ángulo desde el frente, a la derecha positivo
  threat(side, far, color) {
    const { ctx, stage } = this;
    const [cx, cy] = [stage.width / 2, stage.height / 2];
    const reach = Math.min(cx, cy) * 0.72;
    const [x, y] = [cx + Math.sin(side) * reach, cy - Math.cos(side) * reach * 0.75];
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(side);
    ctx.globalAlpha = Math.max(0.25, 1 - far / 30);
    ctx.fillStyle = color;
    ctx.strokeStyle = 'rgba(20,24,22,.6)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(0, -11);
    ctx.lineTo(8, 6);
    ctx.lineTo(0, 2);
    ctx.lineTo(-8, 6);
    ctx.closePath();
    ctx.stroke();
    ctx.fill();
    ctx.restore();
  }
}

// El mapa chico, y el radar de la cabina. Los dos pintan lo mismo: uno con el norte fijo, el otro girando con la pieza
export class Chart {
  constructor(mirror, size = 220) {
    Object.assign(this, { mirror, size });
    this.canvas = Object.assign(document.createElement('canvas'), { width: size, height: size });
    this.ctx = this.canvas.getContext('2d');
  }
  get scale() {
    return this.size / Math.max(...this.mirror.game.map.size);
  }
  toMap(px, py) {
    return { x: (px * this.size - this.size / 2) / this.scale, z: (py * this.size - this.size / 2) / this.scale };
  }
  isHidden({ x, z, team, def }) {
    const { vision } = this.mirror;
    return vision && team !== this.mirror.team && !vision.known[vision.at(x, z)] && !def.pickup;
  }
  dot(piece, x, y, scale) {
    const { ctx, mirror } = this;
    const { def, team } = piece;
    if (team === -1) {
      if (!def.gives && !def.isBuilding && !def.pickup && !this.isFull) return;
      ctx.fillStyle = def.pickup ? mirror.game.look.accent : (mirror.game.resources[def.gives]?.color ?? 'rgba(40,40,36,.45)');
    } else ctx.fillStyle = mirror.colorOf(piece);
    const [w, h] = piece.foot ? piece.foot.map((side) => Math.max(2, side * scale)) : [Math.max(4, piece.size * 3 * scale), Math.max(4, piece.size * 3 * scale)];
    ctx.fillRect(x - w / 2, y - h / 2, w, h);
  }
  drawMap(corners) {
    const { ctx, size, mirror, scale } = this;
    const { look, map } = mirror.game;
    ctx.fillStyle = map.ground.color ?? '#c9cfc4';
    ctx.fillRect(0, 0, size, size);
    const at = (value) => value * scale + size / 2;
    ctx.fillStyle = '#4f93a6';
    map.water.forEach(([x, z, r]) => (ctx.beginPath(), ctx.arc(at(x), at(z), r * scale, 0, 7), ctx.fill()));
    for (const piece of mirror.pieces.values()) if (!this.isHidden(piece)) this.dot(piece, at(piece.x), at(piece.z), scale);
    const { vision } = mirror;
    if (vision) {
      const side = 2 * scale;
      for (let i = 0; i < vision.now.length; i++) {
        if (vision.now[i]) continue;
        ctx.globalAlpha = vision.known[i] ? 0.35 : 1;
        ctx.fillStyle = look.ink;
        ctx.fillRect(Math.floor((i % vision.cols) * side), Math.floor(Math.floor(i / vision.cols) * side), Math.ceil(side), Math.ceil(side));
      }
      ctx.globalAlpha = 1;
    }
    if (!corners) return;
    ctx.strokeStyle = '#fff';
    ctx.lineWidth = 2;
    ctx.beginPath();
    corners.forEach(({ x, z }) => ctx.lineTo(at(x), at(z)));
    ctx.closePath();
    ctx.stroke();
  }
  drawRadar(unit, yaw, reach = 22) {
    const { ctx, size, mirror } = this;
    const c = size / 2;
    const { look } = mirror.game;
    ctx.fillStyle = look.paper;
    ctx.fillRect(0, 0, size, size);
    ctx.strokeStyle = look.ink;
    ctx.globalAlpha = 0.35;
    ctx.lineWidth = 2.5;
    [0.3, 0.62, 0.94].forEach((share) => (ctx.beginPath(), ctx.arc(c, c, c * share, 0, 7), ctx.stroke()));
    ctx.globalAlpha = 1;
    const [sin, cos] = [Math.sin(yaw), Math.cos(yaw)];
    const scale = (c * 0.92) / reach;
    for (const piece of mirror.pieces.values()) {
      if (piece.id === unit.id) continue;
      const [dx, dz] = [piece.x - unit.x, piece.z - unit.z];
      const far = Math.hypot(dx, dz);
      if (far > reach) continue;
      const [ahead, side] = [dx * sin + dz * cos, -dx * cos + dz * sin];
      ctx.save();
      ctx.translate(c + side * scale, c - ahead * scale);
      if (piece.foot) ctx.rotate(yaw);
      const isLive = piece.team !== -1;
      if (isLive) {
        ctx.fillStyle = mirror.colorOf(piece);
        ctx.beginPath();
        ctx.arc(0, 0, 11, 0, 7);
        ctx.fill();
      } else {
        if (piece.def.isBuilding) ctx.fillStyle = 'rgba(60,44,30,.45)';
        else ctx.fillStyle = look.accent;
        const [w, h] = piece.foot ?? [0.7, 0.7];
        ctx.fillRect((-w * scale) / 2, (-h * scale) / 2, w * scale, h * scale);
      }
      ctx.restore();
    }
    ctx.fillStyle = look.ink;
    ctx.beginPath();
    ctx.moveTo(c, c - 15);
    ctx.lineTo(c + 10, c + 11);
    ctx.lineTo(c - 10, c + 11);
    ctx.fill();
  }
}
