/*
 * Quantum Frontier: Oleada. Todos en el mismo equipo contra olas de naves cada vez más duras, y un jefe cada cinco.
 * Las olas salen de world.js (startRun, startWave, stepRun). En una sala las corre el servidor (Waves, en worker/worker.js); jugando solo, el
 * propio navegador, sin gastar cupo.
 * A favor de los jugadores: una mejora a elegir después de cada ola, reparación completa, vidas de repuesto, y los caídos vuelven
 * cuando los demás terminan la ola. Termina cuando no queda nadie.
 * Se carga después de arena.js.
 */
const WAVE_RULES = {
  lives: 1, // de repuesto, al empezar. Cada jefe vencido suma otra
  respawn: 240, // pasos hasta volver, si queda una vida
  record: 'quantumfrontier-oleada'
};
// Mejoras entre olas. Se suman como un artefacto más, así que valen las mismas líneas y cualidades (MODS y QUIRKS, en gear.js).
// most: cuántas veces puede salir. brief: el texto corto de la ficha, si text es largo
const WAVE_PERKS = [
  { name: 'Cañones', text: '+30% de daño', lines: [['damage', 30]] },
  { name: 'Gatillo', text: '+25% de cadencia', lines: [['rate', 25], ['recharge', 15]] },
  { name: 'Casco', text: '+40% de casco', lines: [['hull', 40]] },
  { name: 'Escudo', text: '+45% de escudo', lines: [['shield', 45]] },
  { name: 'Recarga', text: 'El escudo se recarga el doble de rápido', brief: 'Escudo se recarga ×2', lines: [['shieldRegen', 100]], most: 3 },
  { name: 'Reactor', text: '+40% de energía, y se recarga más rápido', brief: '+40% de energía', lines: [['power', 40], ['powerRegen', 60]], most: 3 },
  { name: 'Motores', text: '+15% de velocidad y +8% de esquivar', brief: 'Más veloz y esquiva más', lines: [['speed', 15], ['dodge', 8]], most: 3 },
  { name: 'Amortiguador', text: '+15% de resistencia a todo', brief: '+15% de resistencia', lines: [['resist', 15]], most: 3 },
  { name: 'Vida extra', text: 'Una vida de repuesto más', brief: 'Una de repuesto', life: 1, most: 3 },
  { name: 'Escolta', text: 'Una nave pelea a tu lado y vuelve en cada ola', brief: 'Una nave te ayuda', escort: 1, most: 3 },
  ...Object.entries({
    leech: 'Tu daño te repara',
    phoenix: 'Revives cada 2 min',
    eternal: 'Se recarga siempre',
    arc: '25% de saltar a otra nave',
    echo: '30% de doble disparo',
    frenzy: 'Derribar da cadencia',
    reactor: 'Las armas gastan la mitad',
    mirror: '25% de devolver disparos',
    lastStand: 'Con poca vida, +80% de daño'
  }).map(([quirk, brief]) => ({
    name: QUIRKS[quirk].name,
    text: QUIRKS[quirk].text.charAt(0).toUpperCase() + QUIRKS[quirk].text.slice(1),
    brief,
    lines: [],
    quirk,
    most: 1
  }))
];

class WaveMode extends ArenaMode {
  constructor(game) {
    super(game, 'starWaves');
    this.mode = 'wave';
    this.canSolo = true;
    this.title = 'Oleada';
    this.note = 'Todos juntos contra olas de naves. Nivel 100, con tu propia nave y equipo, y una mejora a elegir después de cada ola.';
    this.alone = 'Eres el único en la sala. Puedes esperar a otros o jugar solo.';
    this.box = document.getElementById('waveCards');
    document.addEventListener(
      'keydown',
      (e) => {
        const at = ['Digit1', 'Digit2', 'Digit3'].indexOf(e.code);
        if (at < 0 || !this.cards || e.target instanceof HTMLInputElement) return;
        e.stopImmediatePropagation();
        this.pick(this.cards[at]);
      },
      true
    );
  }
  // El botón de la sala: solo, sin servidor, o con los que ya están
  startNow() {
    if (this.lobby?.list.length > 1) {
      this.send({ t: 'go' });
      return;
    }
    this.drop();
    this.begin({ left: 300, players: [] });
  }

  handle(msg) {
    const { net } = this.game;
    if (msg.t === 'lobby') {
      this.painted = null;
      this.lobby = { ...msg, until: performance.now() + msg.left };
      this.paintLobby();
    } else if (msg.t === 'go') this.begin(msg);
    else if (!this.isOn) return;
    else if (msg.t === 'wave') {
      this.game.world.startWave(msg.n, msg.p);
      this.build();
    } else if (msg.t === 'soon') this.nextAt = Math.min(this.nextAt, performance.now() + msg.left * STEP);
    else if (msg.t === 'down') this.tell(msg);
    else if (msg.t === 'over') this.finish(msg);
    else {
      if (msg.t === 'bye' && this.names.has(msg.id)) this.game.showNotification(`${this.names.get(msg.id).n} dejó la partida`);
      net.handle(msg);
    }
  }

  // Sin id: jugando solo
  begin({ id, slot = 0, left, now, players }) {
    const { game } = this;
    this.enter('wave', players);
    this.isSolo = !id;
    this.slot = slot;
    Object.assign(this, { wave: 0, lives: WAVE_RULES.lives, escorts: 0, taken: [], cards: null, isOut: false });
    this.nextAt = performance.now() + left * STEP;
    this.spawn();
    if (this.isSolo) game.world.startRun(1);
    else {
      this.adopt(id, now - Date.now());
      players
        .filter((player) => player.id !== id)
        .forEach((player) => {
          const { x, z } = this.spotOf(player.slot);
          game.net.addPlayer({ ...player, x, z, r: 0, h: 1000 });
          const mate = game.net.players.get(player.id);
          mate.team = 0;
          mate.ship.userData.halo.material.color.setHex(TEAMS[0].hex);
        });
    }
    this.deal();
    game.updateHUD();
  }
  spotOf(slot) {
    return { x: Math.cos(slot * 1.05) * 26, z: Math.sin(slot * 1.05) * 26 };
  }
  spawn() {
    const { game } = this;
    this.refit();
    // Cerca de un compañero en pie, si hay
    const mate = this.mate();
    const { x, z } = mate ? { x: mate.ship.position.x + 14, z: mate.ship.position.z + 14 } : this.isSolo && this.wave ? this.fellAt : this.spotOf(this.slot);
    game.playerShip.position.set(x, 5, z);
    this.callEscorts();
    game.followPlayer();
  }
  mate() {
    return [...this.game.net.players.values()].find(({ health }) => health > 0);
  }
  callEscorts() {
    const { game } = this;
    const here = game.allies.filter(({ life }) => life === Infinity).length;
    for (let i = here; i < this.escorts; i++) game.spawnAlly('fighter');
  }
  restore() {
    this.hideCards();
    super.restore();
  }

  // ---------- Olas ----------
  handleEvent(event) {
    if (event.e === 'wave') this.build();
    else if (event.e === 'cleared') this.cleared(event);
    else return false;
    return true;
  }
  // Cambian las naves del mapa por las de esta ola
  build() {
    const { game } = this;
    const { world } = game;
    if (this.cards) this.pick(this.cards[0]); // no eligió a tiempo
    this.wave = world.wave;
    const old = new Set(game.enemies.map(({ mesh }) => mesh));
    old.forEach((mesh) => game.removeMesh(mesh));
    game.scenery = game.scenery.filter((mesh) => !old.has(mesh));
    game.charges = [];
    game.enemies = world.enemies.map((data) => new Enemy(data, world.theme));
    game.enemies.forEach(({ mesh }) => {
      mesh.visible = false;
      game.scenery.push(mesh);
      game.scene.add(mesh);
    });
    game.showNotification(world.enemies[0].boss ? `Ola ${this.wave}: viene ${world.enemies[0].name}` : `Ola ${this.wave}`, true);
    game.audioManager.play('warn', { volume: 0.7 });
  }
  cleared({ n, left, b }) {
    const { game } = this;
    this.wave = n;
    this.nextAt = performance.now() + left * STEP;
    if (b) {
      this.lives++;
      game.showNotification('Jefe vencido: una vida más para cada uno', true);
    } else game.showNotification(`Ola ${n} superada`, true);
    game.audioManager.chime([1, 3, 5, 8], 0.1);
    if (this.isDown) this.comeBack();
    this.repair();
    this.callEscorts();
    this.deal();
  }
  repair() {
    const { player, stats } = this.game;
    Object.assign(player, { health: stats.health, shield: stats.shield, energy: stats.energy });
  }
  comeBack() {
    this.isOut = false;
    this.spawn();
    this.send({ t: 'up' });
  }

  // ---------- Mejoras ----------
  deal() {
    const { game } = this;
    const count = (perk) => this.taken.filter((item) => item === perk).length;
    const free = WAVE_PERKS.filter((perk) => count(perk) < (perk.most ?? Infinity) && !(perk.quirk && game.has(perk.quirk)));
    this.cards = free
      .map((perk) => ({ perk, order: Math.random() }))
      .sort((a, b) => a.order - b.order)
      .slice(0, 3)
      .map(({ perk }) => perk);
    this.box.replaceChildren(
      ...this.cards.map((perk, i) => {
        const button = node('button', '', node('kbd', '', `${i + 1}`), node('strong', '', perk.name), perk.brief ?? perk.text);
        button.title = perk.text;
        button.setAttribute('aria-label', `${perk.name}: ${perk.text}`);
        button.addEventListener('click', () => this.pick(perk));
        return button;
      })
    );
    this.box.hidden = false;
  }
  hideCards() {
    this.cards = null;
    this.box.hidden = true;
  }
  pick(perk) {
    const { game } = this;
    if (!perk) return;
    this.hideCards();
    this.taken.push(perk);
    this.lives += perk.life ?? 0;
    this.escorts += perk.escort ?? 0;
    if (perk.lines) {
      const { progress } = game;
      const id = `ola-${this.taken.length}`;
      progress.artifacts.push({ id, level: 1, lines: perk.lines, quirk: perk.quirk, seen: true });
      progress.equipped.push(id);
      game.refreshStats();
    }
    if (!this.isDown) {
      if (game.world.run?.isResting !== false) this.repair();
      this.callEscorts();
    }
    game.showNotification(`${perk.name}: listo`);
    game.audioManager.playPowerUp();
    if (this.isSolo) {
      game.world.hurry();
      if (game.world.run.isResting) this.nextAt = Math.min(this.nextAt, performance.now() + game.world.run.left * STEP);
    } else this.send({ t: 'pick' });
  }

  // ---------- Cada paso ----------
  update() {
    const { game } = this;
    this.showPlayers();
    this.paintHud();
    if (this.result) return;
    const wait = Math.ceil((this.nextAt - performance.now()) / 1000);
    const isResting = game.enemies.every((enemy) => enemy.wasUp && enemy.health <= 0);
    game.enemies.forEach((enemy) => (enemy.wasUp ||= enemy.health > 0));
    // Descanso: la cuenta va en el marcador. En grande, solo al final y si ya eligió
    this.rest = isResting && wait > 0 ? wait : 0;
    let big = this.rest && wait <= 3 && !this.cards ? `Ola ${this.wave + 1} en ${wait}` : '';
    if (this.isDown) {
      const back = Math.ceil((this.backAt - game.tick) / 60);
      big = this.isOut ? 'Vuelves cuando termine la ola' : `Vuelves en ${Math.max(1, back)}`;
      if (!this.isOut && back <= 0) this.comeBack();
      else this.watchMate();
    }
    this.set('duelBig', big);
  }
  // Sin nave, la cámara acompaña a un compañero
  watchMate() {
    const mate = this.mate();
    if (!mate) return;
    this.game.playerShip.position.copy(mate.ship.position);
    this.game.followPlayer();
  }
  paintHud() {
    const left = this.game.enemies.filter((enemy) => enemy.health > 0 || !enemy.wasUp).length;
    document.getElementById('duelHud').className = 'waves';
    this.set('duelMine', `Ola ${Math.max(1, this.wave) + (this.rest && !left ? 1 : 0)}`); // en el descanso, la que viene
    this.set('duelClock', left ? `Quedan ${left}` : this.rest ? `en ${this.rest}` : 'Descanso');
    this.set('duelTheirs', `Vidas ${this.lives}`);
  }

  // La llama gameOver cuando el casco llega a cero
  die() {
    const { game } = this;
    if (this.isDown) return;
    this.isDown = true;
    this.isOut = this.lives <= 0;
    if (!this.isOut) this.lives--;
    this.backAt = game.tick + WAVE_RULES.respawn;
    this.fellAt = game.playerShip.position.clone();
    game.player.health = game.player.shield = 0;
    game.stopBeams();
    game.net.flush();
    this.send({ t: 'die', o: this.isOut ? 1 : 0 });
    this.burst(game.playerShip.position);
    game.playerShip.visible = false;
    game.playerVelocity.set(0, 0, 0);
    game.updateHUD();
    if (this.isSolo && this.isOut) this.finish({ n: this.wave, table: [] });
  }
  tell({ who, o }) {
    const { game } = this;
    const player = game.net.players.get(who);
    if (!player) return;
    if (player.health > 0) this.burst(player.ship.position);
    player.health = 0;
    game.showNotification(o ? `Cayó ${player.name}. Vuelve si terminan la ola` : `Cayó ${player.name}`, true);
  }
  // La mejor ola queda en este navegador. En el modo de prueba no cuenta
  record(n) {
    if (this.game.test.isOn) return '';
    let best = 0;
    try {
      best = Number(localStorage.getItem(WAVE_RULES.record)) || 0;
      if (n > best) localStorage.setItem(WAVE_RULES.record, n);
    } catch {
      // sin almacenamiento no hay marca
    }
    return n > best ? 'Es tu mejor marca.' : `Tu mejor marca es la ola ${best}.`;
  }
  finish({ n, table }) {
    const { game } = this;
    this.hideCards();
    this.set('duelBig', '');
    this.result = true;
    ArenaMode.current = this;
    this.show(this.isSolo ? `Llegaste a la ola ${n}` : `Llegaron a la ola ${n}`, this.record(n));
    const rows = table
      .sort((a, b) => b.k - a.k)
      .map(({ id, n: name, k }) => {
        const row = node('li', '', `${name}${id === game.net.id ? ' (tú)' : ''}`, node('b', '', `${k} ${k === 1 ? 'derribo' : 'derribos'}`));
        row.style.setProperty('--team', TEAMS[0].color);
        return row;
      });
    document.getElementById('duelList').replaceChildren(...rows);
    document.getElementById('duelAgain').hidden = false;
    this.set('duelAgain', 'Jugar otra');
    this.set('duelLeave', 'Volver a la estación');
    game.audioManager.chime([5, 3, 1], 0.1);
  }
}
