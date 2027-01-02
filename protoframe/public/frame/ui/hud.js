/*
 * Lo que se ve durante la partida: vida, recursos, olas, mapa chico, lo elegido con sus botones, mejoras para elegir y avisos.
 * Se arma según la ficha: un juego sin recursos no muestra recursos.
 */
import { clock, el, icon, put } from './dom.js';
import { Chart } from '../view/overlay.js';

const LETTERS = ['KeyQ', 'KeyE', 'KeyR', 'KeyT', 'KeyF', 'KeyG', 'KeyZ', 'KeyX', 'KeyC', 'KeyV'];

export class Hud {
  constructor(session) {
    const { game, mirror, app } = session;
    Object.assign(this, { session, game, mirror, app, buttons: [], shownAt: 0 });
    this.isCommand = game.controls === 'command';
    this.root = el('div', { class: `pf-hud ${this.isCommand ? 'is-command' : 'is-pilot'}` });
    session.root.append(this.root);
    this.buildTop();
    if (this.isCommand) this.buildCommand();
    else this.buildPilot();
    this.notes = el('div', { class: 'pf-notes', 'aria-live': 'polite' });
    this.title = el('div', { class: 'pf-title' });
    this.root.append(this.notes, this.title);
    this.showSelection();
  }
  color(slot) {
    const player = this.mirror.players[slot];
    return this.game.look.team[(player?.color ?? 0) % this.game.look.team.length];
  }

  // ---------- Arriba ----------
  buildTop() {
    const { game } = this;
    const button = (name, label, onclick) => el('button', { class: 'pf-icon', 'aria-label': label, title: label, onclick }, icon(name));
    this.resources = Object.entries(game.resources).map(([key, { name, color }]) => {
      const amount = el('b', {}, '0');
      return { key, amount, box: el('span', { class: 'pf-res', title: name }, el('i', { style: { background: color } }), amount, el('small', {}, name)) };
    });
    this.people = el('b', {}, '0');
    this.status = el('div', { class: 'pf-status' });
    this.eye = game.camera.switch && !this.isCommand ? button('eye', 'Cambiar de vista', () => this.session.controls.toggle()) : null;
    this.chatButton = this.app.chat ? button('chat', 'Chat', () => this.app.chat.toggle()) : null;
    this.root.append(
      el(
        'div',
        { class: 'pf-top' },
        el('div', { class: 'pf-stock' }, this.resources.map(({ box }) => box), this.isCommand && game.players.room ? el('span', { class: 'pf-res', title: 'Lugar' }, icon('worker'), this.people, el('small', {}, 'Lugar')) : null),
        this.status,
        el('div', { class: 'pf-tools' }, this.eye, this.chatButton, button('menu', 'Menú', () => this.pause()))
      )
    );
    if (this.eye) this.showView(game.camera.view === 'inside');
  }
  showView(isInside) {
    this.eye?.classList.toggle('on', isInside);
  }
  pause() {
    this.app.screens.pause(this.session);
  }
  fillStatus() {
    const { mirror, game } = this;
    const { goal } = game;
    const secs = mirror.tick / game.rate;
    const parts = [];
    if (mirror.wave) parts.push(mirror.wave.left ? `Ola ${mirror.wave.n + 1} en ${mirror.wave.left}` : `Ola ${mirror.wave.n}${goal.waves ? ` de ${goal.waves}` : ''}, quedan ${mirror.wave.alive}`);
    if (goal.type === 'score') {
      // Con muchos bandos, los que van adelante y el propio
      let teams = [...new Set(mirror.players.map(({ team }) => team))].sort((a, b) => a - b);
      if (teams.length > 3) {
        teams.sort((a, b) => (mirror.score[b] ?? 0) - (mirror.score[a] ?? 0));
        teams = [...new Set([mirror.team, ...teams])].slice(0, 4);
      }
      const text = teams.map((team) => `${team}:${mirror.score[team] ?? 0}`).join();
      if (this.scoreText !== text || !this.scores) {
        this.scoreText = text;
        this.scores = el('div', { class: 'pf-score' }, teams.map((team) => el('b', { class: team === mirror.team ? 'me' : '', style: { '--team': this.color(mirror.players.findIndex((player) => player.team === team)) } }, String(mirror.score[team] ?? 0))));
        this.status.replaceChildren(this.scores, (this.line = el('span')));
      }
    }
    parts.push(goal.minutes ? clock(Math.max(0, goal.minutes * 60 - secs)) : clock(secs));
    if (!this.line) this.status.append((this.line = el('span')));
    put(this.line, parts.join('   '));
  }

  // ---------- Para manejar una pieza ----------
  buildPilot() {
    this.health = el('i');
    this.healthText = el('b');
    this.growth = el('i');
    this.level = el('b');
    this.lives = el('span');
    this.dash = el('i');
    this.dashText = el('b');
    // Lo que hay que cuidar, si el juego tiene algo así
    this.vital = Object.values(this.game.units).find(({ vital, isBuilding }) => vital && isBuilding);
    this.guard = el('i');
    this.guardText = el('b');
    this.hurt = el('div', { class: 'pf-hurt' });
    this.back = el('div', { class: 'pf-back', hidden: true });
    this.cards = el('div', { class: 'pf-cards', hidden: true });
    this.root.append(
      this.hurt,
      el('div', { class: 'pf-vitals' }, el('div', { class: 'pf-bar' }, this.health, this.healthText), this.game.systems.includes('growth') ? el('div', { class: 'pf-bar pf-xp' }, this.growth, this.level) : null, Object.values(this.game.units).some(({ dash }) => dash) ? el('div', { class: 'pf-bar pf-xp' }, this.dash, this.dashText) : null, this.vital ? el('div', { class: 'pf-bar pf-guard' }, this.guard, this.guardText) : null, this.lives),
      this.back,
      this.cards
    );
  }
  fillPilot() {
    const { mirror } = this;
    const { me, unit } = mirror;
    const share = unit ? Math.max(0, unit.hp / unit.max) : 0;
    this.health.style.scale = `${share} 1`;
    this.health.parentElement.classList.toggle('low', share < 0.35);
    put(this.healthText, unit ? Math.max(0, unit.hp) : 0);
    this.growth.style.scale = `${Math.min(1, me.xp / me.need)} 1`;
    put(this.level, `Nivel ${me.level}`);
    put(this.lives, this.game.players.lives ? (me.lives === 1 ? 'Última vida' : me.lives ? `${me.lives} vidas` : '') : '');
    if (me.dash !== undefined) {
      const { every } = this.game.units[this.game.players.unit].dash;
      this.dash.style.scale = `${1 - me.dash / every} 1`;
      put(this.dashText, me.dash ? 'Turbo cargando' : 'Turbo listo');
    }
    if (this.vital) {
      const piece = [...mirror.pieces.values()].find(({ def, team }) => def === this.vital && team === mirror.team);
      const left = piece ? piece.hp / piece.max : 0;
      this.guard.style.scale = `${left} 1`;
      this.guard.parentElement.classList.toggle('low', left < 0.35);
      put(this.guardText, this.vital.name);
    }
    const isDown = !unit && !mirror.over;
    this.back.hidden = !isDown;
    if (isDown) put(this.back, me.out ? 'Sin vidas. Miras hasta que termine' : `Vuelves en ${me.back}`);
    this.showCards();
  }
  showCards() {
    const { pick, ups, more } = this.mirror.me;
    const text = pick?.join() ?? '';
    if (this.picking === text) return;
    this.picking = text;
    this.cards.hidden = !pick;
    const { host } = this.session;
    if (!host.isOnline) host.isPaused = Boolean(pick);
    this.session.isBusy = Boolean(pick) && !host.isOnline;
    if (!pick) return;
    this.cards.replaceChildren(
      el('p', {}, more ? `Elige una mejora (te quedan ${more + 1})` : 'Elige una mejora'),
      ...pick.map((key, i) => {
        const { name, about, max } = this.game.upgrades[key];
        const has = ups[key] ?? 0;
        return el('button', { class: 'pf-card', onclick: () => this.choose(key) }, el('kbd', {}, String(i + 1)), el('strong', {}, name), el('span', {}, about), has && max < 50 ? el('small', {}, `Ya tienes ${has}`) : null);
      })
    );
  }
  choose(key) {
    this.session.sound.play('level', { volume: 0.7 });
    this.session.host.send('choose', key);
  }

  // ---------- Para dar órdenes ----------
  buildCommand() {
    this.chart = new Chart(this.mirror, 220);
    const map = el('div', { class: 'pf-map' }, this.chart.canvas);
    const go = (e) => {
      if (e.type === 'pointermove' && !e.buttons) return;
      const box = this.chart.canvas.getBoundingClientRect();
      const spot = this.chart.toMap((e.clientX - box.left) / box.width, (e.clientY - box.top) / box.height);
      if (e.button === 2) this.session.host.send('go', this.session.controls.pieces.map(({ id }) => id), spot.x, spot.z, true);
      else this.session.controls.goTo(spot.x, spot.z);
    };
    ['pointerdown', 'pointermove'].forEach((type) => map.addEventListener(type, go));
    this.info = el('div', { class: 'pf-info' });
    this.actions = el('div', { class: 'pf-actions' });
    this.queue = el('div', { class: 'pf-queue' });
    this.idle = el('button', { class: 'pf-idle', hidden: true, onclick: () => this.nextIdle() }, icon('worker'), el('b', {}, '0'), el('small', {}, 'sin trabajo'));
    this.panel = el('div', { class: 'pf-panel' }, this.info, this.actions);
    this.root.append(map, this.idle, this.panel);
  }
  nextIdle() {
    const { controls } = this.session;
    const { idle } = controls;
    if (!idle.length) return;
    this.idleAt = ((this.idleAt ?? -1) + 1) % idle.length;
    const piece = idle[this.idleAt];
    controls.pick([piece.id]);
    controls.goTo(piece.x, piece.z);
  }
  photo(type, slot = this.mirror.slot) {
    return el('img', { src: this.session.portraits.of(this.game.units[type].model, slot === -1 ? '#b9b4a4' : this.color(slot)), alt: '', draggable: false });
  }
  costLine(cost) {
    return el('span', { class: 'pf-cost' }, Object.entries(cost ?? {}).map(([key, amount]) => el('i', { 'data-key': key, 'data-amount': amount, style: { '--res': this.game.resources[key].color } }, String(amount))));
  }
  showSelection() {
    if (!this.isCommand || !this.session.controls) return;
    const { controls, host } = this.session;
    const { pieces } = controls;
    const mine = pieces.filter(({ owner }) => owner === this.mirror.slot);
    this.buttons = [];
    this.queueKey = '';
    this.shown = pieces.map(({ id, extra }) => `${id}${extra < 0 ? 'o' : ''}`).join();
    this.panel.classList.toggle('empty', !pieces.length);
    if (!pieces.length) {
      this.info.replaceChildren();
      this.actions.replaceChildren();
      return;
    }
    const types = Map.groupBy ? Map.groupBy(pieces, ({ type }) => type) : groupBy(pieces);
    if (types.size === 1 && pieces.length === 1) this.showOne(pieces[0]);
    else this.info.replaceChildren(el('div', { class: 'pf-crowd' }, [...types].map(([type, list]) => el('button', { title: `Elegir solo ${this.game.units[type].name}`, onclick: () => controls.pick(list.map(({ id }) => id)) }, this.photo(type, list[0].owner), el('b', {}, String(list.length))))));
    const ready = mine.filter(({ extra }) => extra >= 0);
    const add = (button) => this.buttons.push(button);
    const makes = new Set(ready.filter(({ def }) => def.builds > 0).flatMap(({ def }) => def.makes));
    makes.forEach((type) => {
      const def = this.game.units[type];
      add({ name: def.name, about: def.about, image: this.photo(type), cost: () => def.cost, run: () => controls.setPlan(type) });
    });
    if (types.size === 1 && !makes.size) {
      ready[0]?.def.trains.forEach((key) => {
        const unit = this.game.units[key];
        const upgrade = this.game.upgrades[key];
        const { name, about, max } = unit ?? upgrade;
        add({
          name, about, image: unit ? this.photo(key) : el('em', {}, name.slice(0, 2)),
          cost: () => (unit ? unit.cost : (this.mirror.me.cost[key] ?? upgrade.cost)),
          isDone: () => upgrade && (this.mirror.me.ups[key] ?? 0) >= max,
          // Con varios edificios elegidos, al que tenga menos en espera
          run: () => {
            const [least] = [...ready].sort((a, b) => (this.mirror.me.q[a.id]?.[0].length ?? 0) - (this.mirror.me.q[b.id]?.[0].length ?? 0));
            host.send('train', least.id, key);
          }
        });
      });
    }
    const fighters = ready.filter(({ def }) => def.speed > 0 && def.weapon && !def.builds);
    const ids = () => controls.pieces.map(({ id }) => id);
    if (fighters.length) add({ name: 'Ir peleando', about: 'Encendido, pelean con lo que encuentren en el camino. Apagado, van sin parar', image: icon('swords'), isOn: () => controls.isMarch, run: () => (controls.isMarch = !controls.isMarch) });
    if (ready.some(({ def }) => def.speed > 0)) add({ name: 'Parar', about: 'Dejan lo que están haciendo', image: icon('stop'), run: () => host.send('stop', ids()) });
    if (mine.length === 1 && mine[0].def.isBuilding && !mine[0].def.vital) add({ name: mine[0].extra < 0 ? 'Cancelar obra' : 'Demoler', about: mine[0].extra < 0 ? 'Devuelve lo que costó' : 'No devuelve nada', image: icon('trash'), run: () => host.send('remove', mine[0].id) });
    this.actions.replaceChildren(
      ...this.buttons.map((item, i) => {
        item.cost ??= null;
        item.element = el(
          'button',
          { class: 'pf-action', title: `${item.name}. ${item.about}`, onclick: () => this.run(item) },
          item.image, el('span', {}, item.name), item.cost ? this.costLine(item.cost()) : null, i < LETTERS.length ? el('kbd', {}, LETTERS[i].slice(3)) : null
        );
        return item.element;
      })
    );
    this.fillActions();
  }
  showOne(piece) {
    const { def } = piece;
    this.life = el('b');
    this.detail = el('p');
    this.info.replaceChildren(this.photo(piece.type, piece.owner), el('div', {}, el('strong', {}, def.name), this.life, this.detail), this.queue);
    this.fillOne();
  }
  fillOne() {
    const { pieces } = this.session.controls;
    if (pieces.length !== 1 || !this.life) return;
    const [{ id, def, hp, max, extra, owner }] = pieces;
    put(this.life, extra < 0 ? `En obra, ${Math.round(100 + extra / 10)}%` : max > 0 ? `${Math.max(0, hp)} de ${max}` : '');
    const source = this.game.resources[def.gives]?.name.toLowerCase();
    put(this.detail, def.gives && def.amount ? `Le quedan ${extra} de ${source}` : def.about);
    const line = owner === this.mirror.slot && this.mirror.me.q[id];
    const text = line ? line.slice(0, 1).join() : '';
    if (text !== this.queueKey) {
      this.queueKey = text;
      this.progress = el('i');
      this.queue.replaceChildren(
        ...(line?.[0].length
          ? [
              el('div', { class: 'pf-progress' }, this.progress),
              ...line[0].map((key) => el('button', { title: 'Tocar para sacar el último', onclick: () => this.session.host.send('cancel', id) }, this.game.units[key] ? this.photo(key) : el('em', {}, this.game.upgrades[key].name.slice(0, 2))))
            ]
          : [])
      );
    }
    if (line && this.progress) {
      this.progress.style.scale = `${line[1] / 100} 1`;
      this.progress.parentElement.classList.toggle('full', line[2] === 1);
      if (line[2] === 1 && !this.hasToldRoom) {
        this.hasToldRoom = true;
        this.say('No hay más lugar: levanta un rancho'.replace('un rancho', this.houseName()));
      } else if (!line[2]) this.hasToldRoom = false;
    }
  }
  houseName() {
    const house = Object.values(this.game.units).find(({ houses, vital }) => houses > 0 && !vital);
    return house ? house.name.toLowerCase() : 'algo que dé lugar';
  }
  fillActions() {
    const { res } = this.mirror.me;
    this.buttons.forEach(({ element, cost, isOn, isDone }) => {
      if (isOn) element.classList.toggle('on', isOn());
      if (!cost) return;
      const line = element.querySelector('.pf-cost');
      const price = cost();
      if (line.textContent !== Object.values(price).join('')) line.replaceWith(this.costLine(price));
      let isShort = false;
      element.querySelectorAll('.pf-cost i').forEach((item) => {
        const lacks = (res[item.dataset.key] ?? 0) < Number(item.dataset.amount);
        item.classList.toggle('short', lacks);
        isShort ||= lacks;
      });
      element.classList.toggle('off', isShort || Boolean(isDone?.()));
    });
  }
  run(item) {
    const { res } = this.mirror.me;
    if (item.isDone?.()) {
      this.say('Ya está al máximo');
      return;
    }
    const lacks = Object.entries(item.cost?.() ?? {}).find(([key, amount]) => (res[key] ?? 0) < amount);
    if (lacks) {
      this.say(`Falta ${this.game.resources[lacks[0]].name.toLowerCase()}`);
      this.session.sound.play('alert', { volume: 0.4 });
      return;
    }
    this.session.sound.play('click');
    item.run();
    this.fillActions();
  }
  press(code) {
    const item = this.buttons[LETTERS.indexOf(code)];
    if (item) this.run(item);
  }
  showPlan(type) {
    this.plan?.remove();
    this.plan = null;
    if (!type) return;
    const isTouch = matchMedia('(pointer: coarse)').matches;
    this.plan = el('div', { class: 'pf-plan' }, el('span', {}, `${this.game.units[type].name}: ${isTouch ? 'arrastra y suelta donde va' : 'clic donde va. Con Shift pones varios'}`), el('button', { onclick: () => this.session.controls.setPlan(null) }, 'Cancelar'));
    this.root.append(this.plan);
  }
  // Atacan algo propio que no está a la vista
  alarm(x, z) {
    const now = performance.now();
    if (now - (this.alarmAt ?? -1e5) < 12000) return;
    this.alarmAt = now;
    this.session.sound.play('alert');
    this.say('Te están atacando', () => this.session.controls.goTo(x, z));
  }

  // ---------- Avisos ----------
  say(text, onclick) {
    if ([...this.notes.children].some((note) => note.dataset.text === text)) return;
    const note = el(onclick ? 'button' : 'div', { class: 'pf-note', onclick, 'data-text': text }, text, onclick ? el('u', {}, 'Ver') : null);
    this.notes.append(note);
    setTimeout(() => note.remove(), 3800);
    while (this.notes.children.length > 4) this.notes.firstChild.remove();
  }
  shout(text, detail = '') {
    this.title.replaceChildren(el('strong', {}, text), ...(detail ? [el('span', {}, detail)] : []));
    this.title.classList.remove('show');
    void this.title.offsetWidth; // vuelve a empezar la animación
    this.title.classList.add('show');
  }
  flash() {
    this.hurt?.animate([{ opacity: 0.75 }, { opacity: 0 }], { duration: 420, easing: 'ease-out' });
  }

  // ---------- Cada tanto ----------
  update(now) {
    if (now - this.shownAt < 100) return;
    this.shownAt = now;
    const { mirror } = this;
    if (!mirror.me) return;
    this.fillStatus();
    this.resources.forEach(({ key, amount }) => put(amount, mirror.me.res[key] ?? 0));
    if (!this.isCommand) {
      this.fillPilot();
      return;
    }
    put(this.people, `${mirror.me.used}/${mirror.me.room}`);
    this.people.parentElement.classList.toggle('short', mirror.me.used >= mirror.me.room);
    const { controls, stage } = this.session;
    const shown = controls.pieces.map(({ id, extra }) => `${id}${extra < 0 ? 'o' : ''}`).join();
    if (shown !== this.shown) this.showSelection();
    this.fillOne();
    if (this.buttons.length) this.fillActions();
    const idle = controls.idle.length;
    this.idle.hidden = !idle;
    put(this.idle.querySelector('b'), idle);
    const { width, height } = stage;
    const corners = [[0, 0], [width, 0], [width, height], [0, height]].map(([x, y]) => stage.toGround(x, y)).filter(Boolean);
    this.chart.drawMap(corners.length === 4 ? corners : null);
  }
  dispose() {
    this.root.remove();
  }
}
function groupBy(pieces) {
  const groups = new Map();
  pieces.forEach((piece) => groups.set(piece.type, [...(groups.get(piece.type) ?? []), piece]));
  return groups;
}
