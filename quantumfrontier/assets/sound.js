/*
 * Quantum Frontier: todo lo que se oye
 * Índice: LOOPS y AMBIENCE (fondo de cada sistema) · AudioManager (mezcla, efectos y sonidos continuos) ·
 * Director (elige el momento de la música según la partida) · SoundPanel
 * Los efectos están en music/efectos.bin: cada uno son varias capas (golpe, cuerpo y cola) ya mezcladas, con sus variantes.
 * Mezcla: música, efectos y fondo van a un compresor general. Las explosiones grandes bajan la música un instante.
 */
const LOOPS = { engine: 4, beam: 2, star: 4, tunnel: 3, wind: 8 }; // los que se repiten: cuántos segundos dura la vuelta

// Fondo de cada sistema. wind: [brillo en Hz, volumen]. far: sonido suelto que aparece a lo lejos, cada cuántos segundos
const AMBIENCE = {
  helios: { wind: [420, 0.5], far: [['knock', 0.55, 0.5], ['boomSmall', 0.4, 0.14]], every: [6, 15] },
  nyx: { wind: [240, 0.55], far: [['corrosive', 0.45, 0.25], ['roar', 0.55, 0.08]], every: [3, 9] },
  lyra: { wind: [900, 0.32], chime: true, every: [4, 10] },
  vesper: { wind: [310, 0.6], far: [['cloak', 0.45, 0.25], ['arrive', 0.5, 0.06]], every: [7, 16] },
  keth: { wind: [200, 0.65], far: [['flyby', 0.6, 0.2], ['knock', 0.4, 0.4]], every: [5, 13] },
  vharok: { wind: [260, 0.6], far: [['boomBig', 0.6, 0.22], ['boomSmall', 0.5, 0.2], ['flyby', 0.7, 0.16]], every: [2, 6] }
};

class AudioManager {
  static KEY = 'quantumfrontier-sonido';
  constructor(game) {
    this.game = game;
    this.ctx = null;
    this.buffers = {};
    this.lastPlayed = {};
    this.near = new WeakMap(); // qué tan cerca estaba cada enemigo la última vez
    this.voices = 0;
    this.volume = { music: 0.8, effects: 0.8, ...this.saved() };
    this.gust = 0; // cuánto se viene disparando sin parar: baja el volumen de cada tiro
    this.fromAt = 0;
    // El navegador deja sonar recién después de un toque
    const wake = () => this.start();
    ['pointerdown', 'touchend', 'keydown'].forEach((type) => document.addEventListener(type, wake, { passive: true }));
    document.addEventListener('visibilitychange', () => {
      if (!this.ctx) return;
      if (document.hidden) this.ctx.suspend();
      else this.ctx.resume();
    });
    document.addEventListener('click', (e) => {
      if (e.target.closest?.('button, summary')) this.play('click', { volume: 0.5 });
    });
  }
  saved() {
    try {
      const { music, effects } = JSON.parse(localStorage.getItem(AudioManager.KEY)) || {};
      const isLevel = (value) => value >= 0 && value <= 1;
      return isLevel(music) && isLevel(effects) ? { music, effects } : {};
    } catch {
      return {};
    }
  }
  setVolume(kind, value) {
    this.volume[kind] = value;
    try {
      localStorage.setItem(AudioManager.KEY, JSON.stringify(this.volume));
    } catch {
      // sin almacenamiento: vale para esta partida
    }
    if (!this.ctx) return;
    const now = this.ctx.currentTime;
    this.musicOut.gain.setTargetAtTime(this.volume.music ** 1.6, now, 0.05);
    this.effectsOut.gain.setTargetAtTime(this.volume.effects ** 1.6, now, 0.05);
  }

  async start() {
    if (this.ctx) {
      if (this.ctx.state !== 'running' && !document.hidden) this.ctx.resume();
      return;
    }
    const Context = window.AudioContext || window.webkitAudioContext;
    if (!Context) return;
    this.connect(new Context({ latencyHint: 'interactive' }));
    this.ctx.resume();
    this.director.begin();
    setInterval(() => this.score.tick(this.ctx.currentTime + 0.35), 60);
    try {
      await readBank(this.ctx, 'efectos', (file, buffer) => {
        const [, name] = file.match(/^(.*)_\d+$/);
        (this.buffers[name] ??= []).push(LOOPS[name] ? buffer : trimStart(this.ctx, buffer));
      });
      this.startLoops();
    } catch (error) {
      console.warn('Efectos:', error);
    }
  }
  connect(ctx) {
    this.ctx = ctx;
    const gain = (value, to) => {
      const item = ctx.createGain();
      item.gain.value = value;
      item.connect(to);
      return item;
    };
    const limit = ctx.createDynamicsCompressor();
    Object.entries({ threshold: -9, knee: 6, ratio: 8, attack: 0.003, release: 0.18 }).forEach(([key, value]) => (limit[key].value = value));
    this.master = gain(0.92, ctx.destination);
    limit.connect(this.master);
    this.musicOut = gain(this.volume.music ** 1.6, limit);
    this.duck = gain(1, this.musicOut); // las explosiones la empujan hacia abajo
    this.effectsOut = gain(this.volume.effects ** 1.6, gain(0.75, limit));
    this.score = new Score(ctx, gain(1.3, this.duck));
    // Los efectos comparten la sala de la música: suenan en el mismo lugar
    this.room = gain(0.5, this.score.hall);
    this.director = new Director(this, this.score);
  }

  // ---------- Efectos ----------
  // at: dónde pasa, para el volumen y el lado. gap: ms mínimos entre dos iguales. room: cuánta sala. later: segundos de espera
  play(name, { at = null, volume = 1, rate = 1, gap = 0, room = 0.12, later = 0, steady = false } = {}) {
    if (!this.ctx || this.ctx.state !== 'running') return;
    const now = performance.now();
    if (gap && now - (this.lastPlayed[name] ?? -1e9) < gap) return;
    if (this.voices > 36 && volume < 0.7) return;
    let pan = 0;
    if (at && this.game.playerShip) {
      const { x, z } = this.game.playerShip.position;
      const [dx, dz] = [at.x - x, at.z - z];
      const distance = Math.hypot(dx, dz);
      volume /= 1 + (distance / 38) ** 2;
      if (volume < 0.02) return;
      pan = Math.max(-0.85, Math.min(0.85, dx / 60));
      room += Math.min(0.5, distance / 160);
    }
    const list = this.buffers[name];
    if (!list) return; // todavía se está cargando
    this.lastPlayed[name] = now;
    const { ctx } = this;
    const source = ctx.createBufferSource();
    source.buffer = list[Math.floor(Math.random() * list.length)];
    source.playbackRate.value = steady ? rate : rate * (0.96 + Math.random() * 0.08);
    const gain = ctx.createGain();
    gain.gain.value = volume;
    source.connect(gain);
    let end = gain;
    if (pan && ctx.createStereoPanner) {
      end = ctx.createStereoPanner();
      end.pan.value = pan;
      gain.connect(end);
    }
    end.connect(this.effectsOut);
    if (room > 0.05) {
      const send = ctx.createGain();
      send.gain.value = room * this.volume.effects;
      end.connect(send);
      send.connect(this.room);
    }
    this.voices++;
    source.onended = () => this.voices--;
    source.start(ctx.currentTime + later);
  }
  // Baja la música: hasta dónde, en cuántos segundos vuelve y cuánto espera antes de volver
  push(depth, seconds, hold = 0.12) {
    if (!this.ctx) return; // todavía sin un toque, o un navegador sin audio
    const { gain } = this.duck;
    const now = this.ctx.currentTime;
    gain.cancelScheduledValues(now);
    gain.setTargetAtTime(depth, now, 0.02);
    gain.setTargetAtTime(1, now + hold, seconds);
  }

  // Disparo propio, según el arma. Con cadencias muy altas se oyen menos tiros y más bajos: si no, cansa y tapa todo
  playWeapon(weapon) {
    const now = performance.now();
    const pause = now - (this.lastShot ?? 0);
    this.lastShot = now;
    this.gust = pause < 140 ? Math.min(1, this.gust + 0.08) : pause < 400 ? this.gust * 0.8 : 0;
    const quiet = 1 - this.gust * 0.5;
    const { kind, type, cooldown = 0, count = 1, homing, aoe } = weapon;
    const special = { rail: 'rail', nova: 'nova', chain: 'chain', cloud: 'cloud', emp: 'emp', blink: 'blink', cloak: 'cloak', mine: 'drop' }[kind];
    if (special) this.play(special, { volume: 0.75, gap: 90, room: 0.3 });
    else if (kind === 'shots') {
      const isHeavy = cooldown >= 30;
      if (homing) this.play('missile', { volume: 0.5 * quiet, gap: 90, rate: aoe ? 0.8 : 1.05 });
      if (count > 2 || aoe) this.play('spread', { volume: (isHeavy ? 0.6 : 0.36) * quiet, gap: 85, rate: aoe ? 0.72 : 1 });
      if (!homing || type !== 'kinetic') this.play(type, { volume: (isHeavy ? 0.46 : 0.28) * quiet, gap: 62, rate: isHeavy ? 0.7 : cooldown <= 5 ? 1.2 : 1 });
    }
    if (aoe >= 20 || cooldown > 90) this.push(0.7, 0.35);
  }
  playFoe(type, at) {
    const name = { kinetic: 'foeKinetic', energy: 'foeEnergy', corrosive: 'foeCorrosive' }[type] || 'foeKinetic';
    this.play(name, { at, volume: 0.3, gap: 55 });
  }
  playExplosion(size = 1, at = null) {
    if (size >= 2) {
      // Un jefe: todo se chupa hacia adentro, medio segundo casi en silencio, y recién entonces estalla
      this.play('boomBoss', { at, volume: 1, gap: 900, room: 0.35, steady: true });
      this.push(0.06, 0.5, 0.6);
    } else if (size >= 1.5) {
      this.play('boomBig', { at, volume: Math.min(1, 0.55 * size), gap: 120, room: 0.4 });
      this.push(0.55, 0.5);
    } else this.play('boomSmall', { at, volume: 0.62 * size, gap: 50, room: 0.25 });
  }
  playHurt(isHull, amount) {
    this.play(isHull ? 'hullHit' : 'shieldHit', { volume: Math.min(0.9, 0.35 + amount / 160), gap: 70 });
  }
  playEnemyHit(at) {
    this.play('tick', { at, volume: 0.14, gap: 55, room: 0 });
  }
  playCollision(at) {
    this.play('hullHit', { at, volume: 0.9, gap: 300, rate: 0.8 });
  }
  playWeaponSwitch() {
    this.play('switch', { volume: 0.55 });
  }
  playMine() {
    this.play('drop', { volume: 0.6 });
  }
  playLanding() {
    this.play('land', { volume: 0.5, room: 0.3 });
  }
  playTakeoff() {
    this.play('takeoff', { volume: 0.55, room: 0.3 });
  }
  // Lo bueno suena en el tono de la música
  playPowerUp() {
    this.chime([1, 3, 5]);
  }
  chime(values, spacing, volume = 0.8) {
    if (this.ctx?.state === 'running' && this.volume.effects) this.score.chime(values, spacing, volume);
  }
  // La chatarra sube de nota mientras se junta seguido
  playScrap() {
    const now = performance.now();
    this.scrapNote = now - (this.lastScrap ?? 0) < 1400 ? (this.scrapNote % 8) + 1 : 1;
    this.lastScrap = now;
    this.chime([this.scrapNote], 0, 0.45);
  }

  // ---------- Sonidos continuos ----------
  startLoops() {
    const loop = (name, cut) => {
      const source = this.ctx.createBufferSource();
      source.buffer = this.buffers[name][0];
      source.loop = true;
      source.loopStart = 0.04;
      source.loopEnd = 0.04 + LOOPS[name];
      const filter = this.ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.value = cut;
      const gain = this.ctx.createGain();
      gain.gain.value = 0;
      source.connect(filter);
      filter.connect(gain);
      gain.connect(this.effectsOut);
      source.start();
      return { source, filter, gain };
    };
    this.loops = { engine: loop('engine', 400), beam: loop('beam', 3000), star: loop('star', 900), tunnel: loop('tunnel', 4000), wind: loop('wind', 400) };
  }
  setLoop(name, volume, cut, rate = 1, speed = 0.12) {
    const { source, filter, gain } = this.loops[name];
    const now = this.ctx.currentTime;
    gain.gain.setTargetAtTime(volume, now, speed);
    if (cut) filter.frequency.setTargetAtTime(cut, now, speed);
    source.playbackRate.setTargetAtTime(rate, now, speed);
  }
  playLaser() {
    this.isBeaming = true;
  }
  stopLaser() {
    this.isBeaming = false;
  }

  // Una vez por cuadro, desde el juego
  update() {
    if (this.ctx?.state !== 'running') return;
    const now = performance.now();
    if (now - this.fromAt < 90) return;
    this.fromAt = now;
    this.director.update(now);
    if (!this.loops) return;
    const { game } = this;
    const { player, stats } = game;
    const isFlying = game.gameStarted && game.landingState === 'none' && !game.isPaused;
    const thrust = Math.min(1.6, game.thrust || 0);
    this.setLoop('engine', isFlying ? 0.05 + thrust * 0.1 : 0, 240 + thrust * 900 + game.cruise * 700, 0.8 + thrust * 0.3 + game.cruise * 0.25);
    this.setLoop('beam', this.isBeaming && isFlying ? 0.16 : 0, game.tractorBeam ? 700 : 3200, game.tractorBeam ? 0.5 : 1, 0.03);
    this.setLoop('tunnel', game.warp && game.backdrop.uniforms.warp.value > 0.3 ? 0.32 : 0, 5000, 1.2, 0.15);
    // Las estrellas rugen al acercarse
    let heat = 0;
    if (isFlying) game.planets.forEach((body) => body.sun && (heat = Math.max(heat, 1 - game.gapTo(body) / (body.config.radius * 2.6))));
    if (isFlying) game.holes.forEach((hole) => (heat = Math.max(heat, 0.85 - game.gapTo(hole) / (hole.config.radius * 7))));
    this.setLoop('star', Math.max(0, heat) ** 1.5 * 0.5, 300 + Math.max(0, heat) * 2600);
    const place = AMBIENCE[game.world.tune];
    this.setLoop('wind', game.warp ? 0 : place.wind[1] * (isFlying ? 0.085 : 0.05), place.wind[0], 1, 1);
    if (isFlying && now > (this.nextFar ?? now + 4000)) {
      const [least, most] = place.every;
      this.nextFar = now + (least + Math.random() * (most - least)) * 1000;
      if (place.chime) this.chime([5 + Math.floor(Math.random() * 6)], 0, 0.25);
      else {
        const [name, rate, volume] = place.far[Math.floor(Math.random() * place.far.length)];
        this.play(name, { volume: volume * 0.4, rate, room: 0.9 });
      }
    }
    this.nextFar ??= now + 4000;
    // Escudo: avisa cuando cae y cuando vuelve a estar lleno
    if (isFlying) {
      const shield = player.shield / stats.shield;
      if (this.hadShield && shield <= 0) this.play('shieldDown', { volume: 0.7, room: 0.3 });
      if (this.wasBroken && shield >= 0.999) this.play('shieldUp', { volume: 0.6 });
      this.hadShield = shield > 0;
      this.wasBroken = shield <= 0 || (this.wasBroken && shield < 0.999);
    }
    // Poca vida: latidos, más rápidos cuanto menos queda
    const life = player.health / stats.health;
    if (isFlying && life > 0 && life < 0.3 && now > (this.nextBeat ?? 0)) {
      this.nextBeat = now + 520 + life * 1700;
      this.play('heart', { volume: 0.8, room: 0 });
      this.play('heart', { volume: 0.55, rate: 0.9, room: 0, later: 0.19 });
    }
    if (isFlying) this.passes(now);
  }
  // Una nave que se acerca rápido y pasa cerca se oye pasar
  passes(now) {
    const { x, z } = this.game.playerShip.position;
    this.game.enemies.forEach((enemy) => {
      const { position } = enemy.mesh;
      const distance = Math.hypot(position.x - x, position.z - z);
      const last = this.near.get(enemy);
      const isPassing = last && enemy.health > 0 && distance < 26 && (last.distance - distance) / (now - last.at) > 0.013 && now > last.next;
      if (isPassing) this.play('flyby', { at: position, volume: 0.5, gap: 900, room: 0.3, rate: enemy.data.boss ? 0.6 : 1 });
      this.near.set(enemy, { distance, at: now, next: isPassing ? now + 5000 : (last?.next ?? 0) });
    });
  }
}

// ---------- Quién elige el momento ----------
class Director {
  constructor(audio, score) {
    this.audio = audio;
    this.score = score;
    this.game = audio.game;
    this.since = {}; // desde cuándo se cumple cada cosa, para no saltar de un momento a otro por un instante
    this.winUntil = 0;
    this.kills = 0;
    this.system = null;
  }
  // La primera música, apenas se toca la pantalla
  async begin() {
    await this.enter(this.game.world.tune, this.game.gameStarted ? 'calm' : 'title');
  }
  async enter(id, moment) {
    this.system = id;
    try {
      const theme = await this.score.load(id);
      if (this.system === id) this.score.start(theme, moment, this.score.ctx.currentTime + 0.12);
    } catch (error) {
      console.warn('Música:', error);
      this.system = null;
      this.retryAt = performance.now() + 8000;
    }
  }
  // Cuántos ms seguidos lleva pasando algo
  held(name, is, now) {
    if (!is) delete this.since[name];
    else this.since[name] ??= now;
    return is ? now - this.since[name] : -1;
  }
  // Cayó un planeta: el festejo entra después del estallido y dura una vuelta entera
  won(now = performance.now()) {
    if (!this.score.theme) return; // la música todavía no cargó
    this.winFrom = now + 1500;
    this.winUntil = this.winFrom + this.score.lengthOf('win') * 1000;
  }
  update(now) {
    const { game, score } = this;
    const theme = score.themes[this.system];
    if (this.system === null && now > this.retryAt) this.enter(game.world.tune, 'calm');
    if (!theme || !score.theme) return;
    // Al llegar a otro sistema empieza su tema, con la nave saliendo del túnel
    if (game.world.tune !== this.system) {
      this.enter(game.world.tune, 'warp');
      return;
    }
    const moment = this.choose(now);
    score.go(moment);
    const life = game.player.health / game.stats.health;
    const isMuffled = game.isPaused && moment !== 'title';
    const isWeak = game.gameStarted && game.landingState === 'none' && life < 0.25;
    score.muffle(isMuffled ? 900 : isWeak ? 2400 : undefined, score.ctx.currentTime);
  }
  choose(now) {
    const { game, score } = this;
    if (game.isGameOver) return 'lost';
    if (!game.gameStarted) return 'title';
    if (game.warp) return 'warp';
    if (game.landingState === 'landed') return game.landingTarget?.isStation ? 'station' : 'story';
    // Quién pelea con el jugador y a qué distancia está el enemigo más cercano
    const { position } = game.playerShip;
    let foes = 0;
    let nearest = Infinity;
    let boss = null;
    game.enemies.forEach((enemy) => {
      if (enemy.health <= 0) return;
      const distance = enemy.mesh.position.distanceTo(position);
      nearest = Math.min(nearest, distance);
      if (!enemy.attacking || distance > 150) return;
      foes += enemy.data.titan ? 6 : enemy.data.boss ? 4 : 1;
      if (enemy.data.boss) boss = enemy;
    });
    score.intensity += (Math.min(1, foes / 5) - score.intensity) * 0.15;
    // Cayó el jefe: festejo, salvo que otro enemigo siga atacando
    if (now < this.winUntil) {
      if (foes === 0) {
        this.kills = 0;
        this.lastBoss = this.lastWild = undefined;
        return now < this.winFrom ? score.moment : 'win';
      }
      this.winUntil = 0;
    }
    const isFlying = game.landingState === 'none';
    // La darkship del tutorial no figura en ningún lado, pero la música sí la conoce
    if (game.saga.menace) {
      this.lastBoss = now;
      foes = Math.max(foes, 4);
    }
    const isHot = isFlying && (foes > 0 || game.tick - (game.lastCombat ?? -1e9) < 100);
    const hot = this.held('hot', isHot, now);
    const cold = this.held('cold', !isHot, now);
    const wasHot = HOT.includes(score.moment) || HOT.includes(score.pending);
    if (isHot) {
      if (boss) this.lastBoss = now;
      if (boss || now - (this.lastBoss ?? -1e9) < 4000) {
        const isWild = boss && (boss.data.raging || boss.health < boss.data.maxHp * 0.3);
        if (isWild) this.lastWild = now;
        return isWild || now - (this.lastWild ?? -1e9) < 6000 ? 'rage' : 'boss';
      }
      if (hot > 250 || wasHot) return 'fight';
    }
    if (wasHot && cold < 2600) return score.pending || score.moment; // espera un poco: quizás la pelea sigue
    if (wasHot && this.kills > 0 && nearest > 120) {
      // Limpió la zona: un respiro con la respuesta de la melodía
      this.kills = 0;
      score.playMotif(score.ctx.currentTime + 0.15, 2, 0.9);
      return 'calm';
    }
    if (wasHot) this.kills = 0;
    const isNear = isFlying && nearest < 120;
    if (this.held('near', isNear, now) > 500) return 'tension';
    if (score.moment === 'tension' && this.held('far', !isNear, now) < 2000) return 'tension';
    if (this.held('fast', game.cruise > 0.55, now) > 900) return 'travel';
    if (score.moment === 'travel' && game.cruise > 0.2) return 'travel';
    return 'calm';
  }
}

// ---------- Volumen ----------
class SoundPanel {
  constructor(audio) {
    this.audio = audio;
    this.panel = document.getElementById('soundPanel');
    ['soundBtn', 'introSound'].forEach((id) => {
      document.getElementById(id).addEventListener('click', (e) => {
        e.stopPropagation();
        this.panel.hidden = !this.panel.hidden;
        e.currentTarget.blur();
      });
    });
    this.panel.querySelectorAll('input').forEach((input) => {
      input.value = audio.volume[input.name] * 100;
      input.addEventListener('input', () => audio.setVolume(input.name, input.value / 100));
      input.addEventListener('change', () => audio.play('click', { volume: 0.6 }));
    });
    document.addEventListener('pointerdown', (e) => {
      if (!this.panel.hidden && !e.target.closest('#soundPanel, #soundBtn, #introSound')) this.panel.hidden = true;
    });
  }
}
