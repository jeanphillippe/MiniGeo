/*
 * Quantum Frontier: modo admin y modo de prueba
 * AdminMode: se entra tocando cuatro veces el nivel del piloto (debajo de la energía) y escribiendo la clave. Trae todas las armas, un selector
 * de nivel que funciona mientras se juega, un salto a cualquier paso de la historia y todas las naves, también las de los enemigos.
 * Juega sobre una copia: no guarda nada, y al salir vuelve la partida de siempre. Tampoco se conecta a las salas, así no afecta a nadie.
 * TestMode (QF TEST MODE): se enciende desde ese panel y vale para todos. Mientras dura, quien entra al juego empieza en nivel 100 con todas las
 * armas, buenos artefactos puestos y la historia terminada, y los jugadores se pueden dañar fuera de las zonas seguras (Versus, en arena.js).
 * Tampoco guarda nada.
 * La clave está resumida en world.js. Igual es código que corre en el navegador: frena a un curioso, no a quien sepa programar.
 * Se carga después de saga.js y missions.js y antes de quantumfrontier.js.
 */
const ADMIN = {
  taps: 4,
  gap: 1500 // milisegundos, como mucho, entre un toque y el siguiente
};
const STEP_NAMES = {
  tutorial: 'Escolta con Rhea',
  boss: 'Vencer al jefe',
  land: 'Aterrizar',
  carry: 'Volver a la estación con alguien a bordo',
  escort: 'Escoltar la nave VIP',
  dock: 'Entrar a la estación',
  defend: 'Defender la nave VIP',
  chargers: 'Destruir cargadores o antenas',
  rescue: 'Rescatar a Rhea',
  seek: 'Buscar la señal',
  cross: 'Cruzar el agujero negro',
  hack: 'Copiar los archivos',
  sneak: 'Entrar al hangar sin que te vean',
  haven: 'Entrar al refugio',
  cloak: 'Entrar a la nave prisión',
  tow: 'Remolcar la nave rota',
  cub: 'Llevar la cría a su nido',
  final: 'La última darkship'
};
// Cómo vuela cada nave ajena: los bonus y los números de una de las del jugador
const FLIES_LIKE = { light: 'interceptor', shielded: 'purplediamond', armored: 'heavy' };
const foreignShips = () => {
  const { nyx, keth, lyra, vesper, ion, sarn } = ENEMY_TEMPLATES;
  const guards = (list, place) => Object.entries(list).map(([cls, template]) => ({ name: template.name, note: place, base: FLIES_LIKE[cls], template }));
  return {
    Guardias: [
      ...['fighter', 'scout', 'interceptor', 'purplediamond', 'doradito', 'heavy'].map((type) => ({ name: SHIPS[type].name, note: 'Helios', base: type, template: { ...SHIP_TEMPLATES[type], ...MERCENARY } })),
      ...guards(nyx, 'Nyx'),
      ...guards(lyra, 'Lyra'),
      ...guards(vesper, 'Vesper'),
      ...guards(keth, 'Keth'),
      ...guards(ion, 'Dominio Ion'),
      ...guards(sarn, 'Enjambre Sarn')
    ],
    Jefes: Object.entries(BOSS_TEMPLATES).map(([name, template]) => ({ name, base: 'heavy', template })),
    'De la historia': [
      { name: 'Nave de Rhea', base: 'fighter', template: RHEA_SHIP },
      { name: 'Nave VIP', base: 'heavy', template: VIP_SHIP },
      { name: 'Darkship', base: 'interceptor', template: BLACK_SHIP },
      { name: 'La última darkship', base: 'heavy', template: IA_SHIP },
      ...PATROL_TEMPLATES.map((template, i) => ({ name: ['Centinela', 'Bastión', 'Vigía'][i], note: 'Patrulla', base: ['interceptor', 'heavy', 'scout'][i], template }))
    ]
  };
};

class AdminMode {
  constructor(game) {
    this.game = game;
    this.isOn = false;
    this.parked = []; // artefactos que se sacaron al bajar de nivel
    this.taps = 0;
    this.lastTap = -Infinity;
    this.gate = document.getElementById('adminGate');
    this.bar = document.getElementById('adminBar');
    this.panel = document.getElementById('adminPanel');
    const input = document.getElementById('adminKey');
    document.getElementById('level').addEventListener('click', (e) => this.tap(e.timeStamp));
    document.getElementById('adminCancel').addEventListener('click', () => this.ask(false));
    this.gate.addEventListener('submit', (e) => {
      e.preventDefault();
      if (QFWorld.secretOf(input.value) !== QFWorld.ADMIN_KEY) {
        document.getElementById('adminError').textContent = 'Esa no es la clave.';
        input.select();
        return;
      }
      this.key = input.value; // para encender el modo de prueba en el servidor
      this.ask(false);
      this.enter();
    });
    this.gate.addEventListener('keydown', (e) => e.key === 'Escape' && this.ask(false));
    this.hold(document.getElementById('adminLess'), -1);
    this.hold(document.getElementById('adminMore'), 1);
    document.getElementById('adminOpen').addEventListener('click', (e) => {
      this.toggle();
      e.currentTarget.blur(); // si no, la barra espaciadora lo aprieta de nuevo
    });
  }
  get progress() {
    return this.game.progress;
  }
  // Con la clave o el panel a la vista el juego espera
  get isOpen() {
    return !this.gate.hidden || !this.panel.hidden;
  }

  // ---------- Entrar y salir ----------
  tap(now) {
    this.taps = now - this.lastTap < ADMIN.gap ? this.taps + 1 : 1;
    this.lastTap = now;
    if (this.taps < ADMIN.taps) return;
    this.taps = 0;
    if (this.isOn) this.toggle(true);
    else if (this.game.gameStarted) this.ask(true);
  }
  ask(open) {
    const input = document.getElementById('adminKey');
    this.gate.hidden = !open;
    input.value = document.getElementById('adminError').textContent = '';
    this.game.keys = {};
    if (open) input.focus();
    else input.blur();
  }
  enter() {
    const { game } = this;
    if (this.isOn || !game.gameStarted) return;
    // Lo último de la partida de siempre, antes de separarla
    game.progress.save();
    this.saved = JSON.stringify(game.progress);
    this.isOn = Progress.isTest = true;
    this.parked = [];
    game.net.disconnect();
    game.chat.stop();
    this.addShips();
    const { progress } = this;
    progress.weapons = Object.keys(WEAPONS).map(Number);
    progress.loadout = [...new Set([...progress.loadout, ...progress.weapons])].slice(0, LOADOUT_SIZE); // la barra, completa
    game.renderWeaponBar();
    this.bar.hidden = false;
    this.review();
    this.toggle(true);
    game.showNotification('Modo admin: tienes todas las armas. Nada de esto se guarda', true);
    game.audioManager.playPowerUp();
  }
  // Vuelve la partida guardada, desde la estación
  leave() {
    const { game } = this;
    if (this.isBusy()) return;
    this.reset();
    game.enterWorld(Progress.load(this.saved));
    game.chat.start();
    game.net.start();
    game.showNotification('Saliste del modo admin: volvió tu partida', true);
  }
  // También al volver al menú
  reset() {
    if (!this.isOn) return;
    this.isOn = false;
    Progress.isTest = this.game.test.isOn;
    this.bar.hidden = this.panel.hidden = true;
    this.panel.replaceChildren();
    Object.keys(SHIPS).forEach((key) => {
      if (!key.startsWith('foe-')) return;
      delete SHIPS[key];
      delete SHIP_TEMPLATES[key];
    });
  }

  // Durante un salto entre sistemas o al aterrizar no se puede mover la nave
  isBusy() {
    const { game } = this;
    const isBusy = Boolean(game.warp) || ['landing', 'taking_off', 'warp'].includes(game.landingState);
    if (isBusy) game.showNotification('Espera a que termine la maniobra', false);
    return isBusy;
  }

  // ---------- QF TEST MODE ----------
  testRows() {
    const { test } = this.game;
    const light = node('span', 'admin-light');
    const button = this.button('', () => this.switchTest());
    button.className = 'admin-switch';
    button.setAttribute('role', 'switch');
    button.append(node('strong', '', 'QF TEST MODE'), light);
    const note = node('p');
    note.setAttribute('role', 'status');
    const play = this.button('Entrar a probar', () => this.joinTest(), 'main');
    this.testBox = { button, note, play };
    this.showTest();
    test.check().then(() => this.showTest());
    return node('section', '', button, note, play);
  }
  // problem: qué salió mal al cambiarlo
  showTest(problem = '') {
    const { button, note, play } = this.testBox;
    const { isActive, left } = this.game.test;
    button.setAttribute('aria-checked', isActive);
    play.hidden = !isActive;
    const hours = Math.floor(left / 36e5);
    const time = `${hours ? `${hours} h ` : ''}${Math.floor((left % 36e5) / 6e4)} min`;
    note.textContent =
      problem ||
      (isActive
        ? `Encendido para todos. Quien entre ahora empieza en nivel 100, con todas las armas y buenos artefactos, sin pasar por la historia. Se apaga solo en ${time}.`
        : 'Al encenderlo, cualquiera que entre al juego empieza en nivel 100, con todas las armas y buenos artefactos, sin pasar por la historia. Las partidas guardadas no cambian.');
  }
  async switchTest() {
    const { test } = this.game;
    const { button, note } = this.testBox;
    button.disabled = true;
    note.textContent = 'Un momento…';
    const wasActive = test.isActive;
    const problem = await test.set(!wasActive, this.key);
    button.disabled = false;
    this.showTest(problem ?? (wasActive ? 'Apagado. A los que estaban probando les sale un aviso y vuelven al menú.' : ''));
  }
  // Del modo admin a la partida de prueba, con la misma nave
  joinTest() {
    if (this.isBusy()) return;
    const { ship } = this.progress;
    const type = SHIPS[ship].base || ship;
    this.reset();
    this.game.test.begin(type);
  }

  // ---------- Nivel ----------
  setLevel(value) {
    const { game, progress } = this;
    const level = Math.max(1, Math.min(QFWorld.TOP_PILOT, Math.round(value)));
    if (level !== progress.level) {
      const { player } = game;
      const share = { health: player.health / game.stats.health, shield: player.shield / game.stats.shield };
      progress.level = level;
      progress.xp = 0;
      this.fitArtifacts();
      game.refreshStats();
      // La misma parte de vida que tenía
      if (player.health > 0) player.health = Math.max(1, Math.round(game.stats.health * share.health));
      player.shield = game.stats.shield * share.shield;
      game.updateHUD();
    }
    this.review();
  }
  // Los artefactos que quedan altos, o sin lugar, se sacan. Vuelven solos cuando entran
  fitArtifacts() {
    const { progress } = this;
    const { cargo } = this.game;
    const wanted = [...new Set([...progress.equipped, ...this.parked])].filter((id) => cargo.find(id));
    progress.equipped = wanted.filter((id) => cargo.canEquip(cargo.find(id))).slice(0, Cargo.slots(progress));
    this.parked = wanted.filter((id) => !progress.equipped.includes(id));
  }
  // Un toque cambia de a uno. Apretado sigue, cada vez más rápido
  hold(button, step) {
    let timer = null;
    const stop = () => clearTimeout(timer);
    button.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      stop();
      let turns = 0;
      const go = () => {
        this.setLevel(this.progress.level + step * (turns > 25 ? 5 : 1));
        timer = setTimeout(go, turns++ ? 90 : 420);
      };
      go();
    });
    ['pointerup', 'pointercancel', 'pointerleave'].forEach((type) => button.addEventListener(type, stop));
    // Con el teclado no hay pointerdown
    button.addEventListener('click', (e) => e.detail === 0 && this.setLevel(this.progress.level + step));
    button.addEventListener('contextmenu', (e) => e.preventDefault());
  }

  // ---------- Historia ----------
  // Deja todo como si se hubiera llegado jugando: los planetas de antes liberados y los de después con su jefe
  jump(index, step = 0) {
    const { game, progress } = this;
    if (this.isBusy()) return;
    const chapter = SAGA[index];
    const bossAt = chapter?.steps.findIndex((item) => item.do === 'boss') ?? -1;
    const hasBoss = ({ steps }) => steps.some((item) => item.do === 'boss');
    const freed = new Set(SAGA.slice(0, index).filter(hasBoss).map(({ planet }) => planet));
    if (bossAt >= 0) freed[step > bossAt ? 'add' : 'delete'](chapter.planet);
    const inStory = new Set(SAGA.filter(hasBoss).map(({ planet }) => planet));
    progress.conquered = [...progress.conquered.filter((name) => !inStory.has(name)), ...freed];
    Object.assign(progress.saga, { chapter: index, step, back: null });
    if (chapter) progress.system = chapter.system;
    document.getElementById('gameOver').classList.add('hidden');
    game.enterWorld(progress, () => chapter && this.spotFor(chapter.steps[step]));
    this.review();
  }
  // Dónde aparece la nave, para no volar hasta ahí. Sin lugar propio, sale de la estación
  spotFor(step) {
    const { saga, world } = this.game;
    const own = saga.spotOf(step);
    if (own) return own;
    if (step.do === 'cross') return { ...world.holes[step.hole], away: 330 };
    if (!['boss', 'land'].includes(step.do)) return null;
    const { x, z, config } = saga.planet();
    return { x, z, away: config.radius + (step.do === 'boss' ? 230 : 90) };
  }
  // Da por hecho el paso en curso
  skip() {
    const { game, progress } = this;
    const { saga } = game;
    const { chapter } = progress.saga;
    if (!SAGA[chapter]) return;
    const { steps } = SAGA[chapter];
    if (saga.step?.do === 'travel') return this.jump(chapter, progress.saga.step);
    let next = (saga.index ?? progress.saga.step) + 1;
    // Las recompensas se dan solas al pasar
    while (steps[next]?.do === 'reward') next++;
    if (next < steps.length) this.jump(chapter, next);
    else this.jump(chapter + 1);
  }

  // ---------- Naves ----------
  addShips() {
    this.fleet = { 'Del jugador': Object.keys(SHIPS).map((key) => ({ key, name: SHIPS[key].name, note: perksOf(key).role })) };
    Object.entries(foreignShips()).forEach(([group, list]) => {
      this.fleet[group] = list.map(({ name, note = '', base, template }, i) => {
        const key = `foe-${group.slice(0, 2).toLowerCase()}-${i}`;
        // Un jefe a su tamaño no entraría ni en su propia estela
        const { size } = ShipFactory.build(template);
        SHIP_TEMPLATES[key] = { ...template, scale: ((template.scale || 1) * Math.min(12, Math.max(5.5, size))) / size };
        SHIPS[key] = { ...SHIPS[base], name, base };
        return { key, name, note };
      });
    });
  }
  setShip(key) {
    const { game, progress } = this;
    if (!SHIPS[key] || this.isBusy()) return;
    const { position, rotation } = game.playerShip;
    const [at, turn] = [position.clone(), rotation.y];
    progress.ship = game.selectedShipType = key;
    game.createPlayer();
    game.playerShip.position.copy(at);
    game.playerShip.rotation.y = turn;
    if (game.cloakTicks > 0) game.setShipOpacity(0.25);
    this.fitArtifacts();
    game.refreshStats();
    Object.assign(game.player, { health: game.stats.health, shield: game.stats.shield, energy: game.stats.energy });
    game.createExplosion(at, 4, 0x6ff0ff);
    this.review();
  }

  // ---------- Pantalla ----------
  toggle(open = this.panel.hidden) {
    this.panel.hidden = !open;
    this.game.keys = {};
    this.game.touchControls.firing = false;
    if (open) this.render();
  }
  // Lo que cambia mientras se juega
  review() {
    document.getElementById('adminLevel').textContent = `Nv ${this.progress.level}`;
    if (this.panel.hidden || !this.slider) return;
    this.slider.value = this.progress.level;
    this.count.textContent = this.progress.level;
    this.panel.querySelectorAll('[data-ship]').forEach((button) => button.classList.toggle('active', button.dataset.ship === this.progress.ship));
    this.showStep();
  }
  showStep() {
    const { saga } = this.game;
    const { chapter } = this.progress.saga;
    const item = SAGA[chapter];
    const step = item?.steps[saga.index]?.do;
    this.now.textContent = item ? `Ahora: ${chapter}. ${item.title}. ${STEP_NAMES[step] ?? ''}` : 'Ahora: la historia está terminada';
  }
  button(label, onClick, className = '') {
    const button = node('button', className, label);
    button.type = 'button';
    button.addEventListener('click', () => {
      onClick();
      button.blur();
    });
    return button;
  }
  render() {
    const close = this.button('Cerrar', () => this.toggle(false));
    this.panel.replaceChildren(
      node('div', 'admin-head', node('strong', '', 'Modo admin'), close),
      node('div', 'admin-body', this.testRows(), this.levelRows(), this.storyRows(), this.shipRows(), node('section', '', this.button('Salir del modo admin', () => this.leave(), 'off'), node('p', '', 'Vuelve tu partida, tal como estaba.')))
    );
    this.review();
  }
  levelRows() {
    this.slider = document.createElement('input');
    Object.assign(this.slider, { type: 'range', min: 1, max: QFWorld.TOP_PILOT, value: this.progress.level });
    this.slider.setAttribute('aria-label', 'Nivel del piloto');
    this.slider.addEventListener('input', () => this.setLevel(Number(this.slider.value)));
    this.slider.addEventListener('change', () => this.slider.blur()); // para que el teclado vuelva a la nave
    this.count = node('output', '', this.progress.level);
    const jumps = [1, 10, 25, 50, 75, 100, 150].map((level) => this.button(String(level), () => this.setLevel(level)));
    const match = this.button('El del planeta de la misión', () => {
      const chapter = SAGA[this.progress.saga.chapter] ?? SAGA[SAGA.length - 1];
      const { planets, levels } = QFWorld.SYSTEMS[chapter.system];
      this.setLevel(levels[planets.findIndex(({ name }) => name === chapter.planet)]);
    });
    return node('section', '', node('h3', '', 'Nivel ', this.count), this.slider, node('div', 'admin-row levels', ...jumps), match);
  }
  storyRows() {
    const { progress } = this;
    const chapters = document.createElement('select');
    chapters.setAttribute('aria-label', 'Misión');
    const groups = {};
    SAGA.forEach(({ system, title }, i) => {
      if (!groups[system]) {
        groups[system] = document.createElement('optgroup');
        groups[system].label = QFWorld.SYSTEMS[system].name;
        chapters.append(groups[system]);
      }
      groups[system].append(new Option(`${i}. ${title}`, i));
    });
    chapters.append(new Option('Historia terminada', SAGA.length));
    const steps = document.createElement('select');
    steps.setAttribute('aria-label', 'Paso');
    const fill = () => {
      const list = SAGA[chapters.value]?.steps ?? [];
      steps.replaceChildren(...list.map((item, i) => (item.do === 'reward' ? null : new Option(`Paso ${i + 1}: ${STEP_NAMES[item.do]}`, i))).filter(Boolean));
      steps.hidden = !list.length;
    };
    chapters.value = Math.min(progress.saga.chapter, SAGA.length);
    fill();
    chapters.addEventListener('change', () => {
      fill();
      chapters.blur();
    });
    steps.addEventListener('change', () => steps.blur());
    this.now = node('p');
    const go = this.button('Ir a esta misión', () => {
      this.jump(Number(chapters.value), Number(steps.value) || 0);
      this.toggle(false);
    }, 'main');
    const skip = this.button('Saltar el paso actual', () => {
      this.skip();
      this.render();
    });
    return node('section', '', node('h3', '', 'Misión'), this.now, chapters, steps, node('div', 'admin-row', go, skip));
  }
  shipRows() {
    const rows = Object.entries(this.fleet).map(([group, list]) => {
      const grid = node('div', 'admin-ships');
      const box = node('details', '', node('summary', '', `${group} (${list.length})`), grid);
      const show = () => {
        if (!box.open || grid.children.length) return;
        this.photos ??= new Map();
        const missing = list.filter(({ key }) => !this.photos.has(key));
        const camera = missing.length ? new ShipPreview(112) : null;
        missing.forEach(({ key }) => this.photos.set(key, camera.render(SHIP_TEMPLATES[key]).toDataURL()));
        camera?.dispose();
        grid.append(
          ...list.map(({ key, name, note }) => {
            const picture = Object.assign(new Image(56, 56), { src: this.photos.get(key), alt: '' });
            const button = this.button('', () => this.setShip(key));
            button.dataset.ship = key;
            button.append(picture, node('span', '', name), node('small', '', note));
            return button;
          })
        );
        this.review();
      };
      box.addEventListener('toggle', show);
      return box;
    });
    return node('section', '', node('h3', '', 'Nave'), node('p', '', 'Las ajenas vuelan con los números y bonus de una de las tuyas. Se cambia en vuelo.'), ...rows);
  }
}

// ---------- QF TEST MODE ----------
// El servidor guarda hasta cuándo está encendido (testMode, en worker.js). El juego lo pregunta al abrirse y antes de empezar
const TEST_KIT = {
  level: 100,
  scrap: 5000,
  loadout: [34, 26, 37, 6, 24], // las que lleva en la barra: una de cada tipo de daño, el EMP y Nanobots. Las demás, manteniendo apretada una
  // Artefactos púrpura de nivel 100, con el valor completo. Se dan tantos como espacios tenga la nave
  artifacts: [
    ['damage', 'rate', 'powerRegen', 'hull'],
    ['shield', 'shieldFlat', 'resist', 'damage'],
    ['hullFlat', 'hull', 'armor', 'resist'],
    ['rate', 'recharge', 'power', 'damage'],
    ['speed', 'shieldRegen', 'shield', 'powerRegen'],
    ['damage', 'hullFlat', 'rate', 'resist']
  ],
  fresh: 20000 // milisegundos que vale la última respuesta del servidor
};
class TestMode {
  constructor(game) {
    this.game = game;
    this.isOn = false; // jugando una partida de prueba
    this.until = 0; // hasta cuándo está encendido, en la hora de este navegador
    this.askedAt = -Infinity;
    setTimeout(() => this.check());
    setInterval(() => this.review(), 1000);
  }
  get left() {
    return Math.max(0, this.until - Date.now());
  }
  get isActive() {
    return this.left > 0;
  }

  // ---------- Servidor ----------
  async request(options = {}) {
    const { url } = this.game.net;
    const response = await fetch(url.replace(/^ws/, 'http'), { cache: 'no-store', signal: AbortSignal.timeout(4000), ...options });
    if (response.status === 403) return { error: 'La clave no coincide con la del servidor.' };
    const { test } = await response.json();
    if (!Number.isFinite(test)) return { error: 'El servidor todavía no conoce este modo: falta publicar la versión nueva.' };
    this.until = test > 0 ? Date.now() + test : 0;
    return {};
  }
  // Si no contesta queda como estaba
  check() {
    if (!this.game.net.url) return Promise.resolve();
    this.askedAt = performance.now();
    this.pending = this.request()
      .catch(() => {})
      .then(() => {
        this.pending = null;
        if (!this.game.gameStarted) this.game.updateMenu();
      });
    return this.pending;
  }
  refresh() {
    if (this.pending) return this.pending;
    return performance.now() - this.askedAt > TEST_KIT.fresh ? this.check() : Promise.resolve();
  }
  // Lo cambia para todos. Devuelve qué salió mal, o nada
  async set(on, key) {
    if (!this.game.net.url) return 'El multijugador no está configurado.';
    try {
      const { error } = await this.request({ method: 'POST', body: JSON.stringify({ key, on }) });
      return error;
    } catch {
      return 'El servidor no responde. Prueba de nuevo en un rato.';
    }
  }

  // ---------- La partida ----------
  static progress(ship) {
    const progress = new Progress(ship);
    const { level, scrap, loadout, artifacts } = TEST_KIT;
    Object.assign(progress, { level, scrap, loadout: [...loadout], weapons: Object.keys(WEAPONS).map(Number) });
    Object.keys(UPGRADES).forEach((key) => (progress.upgrades[key] = UPGRADE_COSTS.length));
    progress.artifacts = artifacts.slice(0, Cargo.slots(progress)).map((keys, i) => ({
      id: i + 1,
      level,
      grade: 0,
      lines: keys.map((key) => [key, Math.round(lineValue(key, level) * LINE_SHARE[keys.length - 1])]),
      quirk: null,
      kept: true,
      seen: true
    }));
    progress.equipped = progress.artifacts.map(({ id }) => id);
    progress.nextArtifact = progress.artifacts.length + 1;
    // La historia terminada: rutas abiertas, planetas liberados y sin presentaciones
    const systems = Object.entries(QFWorld.SYSTEMS);
    const names = systems.flatMap(([, { planets }]) => planets.map(({ name }) => name));
    progress.conquered = names;
    progress.visited = [...names.map((name) => Book.flagOf(name)), ...systems.map(([id]) => `map_${id}`)];
    progress.saga.chapter = SAGA.length;
    return progress;
  }
  begin(ship) {
    this.isOn = Progress.isTest = true;
    this.game.beginPlay(TestMode.progress(ship));
    this.game.showNotification('Modo de prueba: nada de esto se guarda', true);
  }
  // Lo apagaron: el servidor avisa a todas las salas
  stop() {
    this.until = 0;
    this.review();
  }
  // Si ya no está encendido, saca de la prueba y lo avisa. También cuando se cumple el tiempo. En pleno Deathmatch, Oleada, salto entre sistemas o
  // modo admin espera a que termine
  review() {
    const { game } = this;
    if (!this.isOn || this.isActive || game.duel.isOn || game.admin.isOn || game.warp) return;
    game.arenas.forEach((arena) => arena.ws && arena.leave()); // estaba en la sala de espera
    game.closeScreens();
    document.getElementById('dialogueSystem').classList.add('hidden');
    document.getElementById('duelScreen').classList.add('hidden');
    game.clearObjects();
    game.gameStarted = false;
    game.isGameOver = false;
    game.landingState = 'none';
    game.landingTarget = null;
    game.openMenu();
    document.getElementById('testOverNote').textContent = Progress.load() ? 'Tu partida está tal como la dejaste.' : 'Ya puedes empezar tu propia partida.';
    document.getElementById('testOver').classList.remove('hidden');
    document.getElementById('testOverBtn').focus();
  }
  // Al volver al menú
  reset() {
    this.isOn = Progress.isTest = false;
  }
}
