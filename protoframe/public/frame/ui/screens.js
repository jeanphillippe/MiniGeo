/*
 * Las pantallas de alrededor de la partida: portada, cómo se juega, jugar con otros, sala de espera, pausa y final.
 */
import { clock, el, icon, put } from './dom.js';
import { Api } from '../net/online.js';
import { install } from './install.js';

const LEVELS = [['easy', 'Fácil'], ['normal', 'Normal'], ['hard', 'Difícil']];

export class Screens {
  constructor(app) {
    this.app = app;
    this.game = app.game;
    this.box = el('div', { class: 'pf-screens' });
    app.root.append(this.box);
  }
  open(name, ...children) {
    this.now = name;
    clearInterval(this.counting);
    this.box.className = `pf-screens is-${name}`;
    this.box.replaceChildren(el('div', { class: 'pf-sheet' }, ...children));
    this.box.hidden = false;
  }
  close() {
    this.now = null;
    clearInterval(this.counting);
    this.box.hidden = true;
    this.box.replaceChildren();
  }
  button(text, onclick, kind = '') {
    return el('button', {
      class: `pf-button ${kind}`,
      onclick: () => {
        this.app.sound.play('click');
        onclick();
      }
    }, text);
  }
  choice(label, options, value, onchange) {
    const group = el('div', { class: 'pf-choice', role: 'radiogroup', 'aria-label': label }, el('span', {}, label));
    options.forEach(([key, text]) => {
      const button = el('button', { role: 'radio', 'aria-checked': key === value, onclick: () => {
        group.querySelectorAll('button').forEach((other) => other.setAttribute('aria-checked', other === button));
        onchange(key);
      } }, text);
      group.append(button);
    });
    return group;
  }

  // ---------- Portada ----------
  title() {
    const { game, app } = this;
    const { saved } = app;
    const { players } = game;
    const pick = { level: saved.level ?? 'normal', rivals: Math.min(players.max - 1, saved.rivals ?? players.bots) };
    const hasLevel = game.systems.includes('rivals') || game.systems.includes('waves');
    const canCount = players.sides === 'all' && players.max > 2 && players.bots > 0;
    this.onlineSlot = el('div', { class: 'pf-online' });
    const record = [saved.wins && `Ganaste ${saved.wins} de ${saved.games}`, saved.wave > 1 && `Tu mejor ola: ${saved.wave}`].filter(Boolean).join('. ');
    this.open(
      'title',
      el('h1', {}, game.name),
      el('p', { class: 'pf-about' }, game.about),
      hasLevel ? this.choice('Dificultad', LEVELS, pick.level, (level) => (pick.level = level)) : null,
      canCount ? this.choice('Rivales', Array.from({ length: players.max - 1 }, (_, i) => [i + 1, String(i + 1)]), pick.rivals, (rivals) => (pick.rivals = rivals)) : null,
      el('div', { class: 'pf-row' }, this.button('Jugar', () => app.playSolo(pick), 'main'), this.onlineSlot),
      el('div', { class: 'pf-row pf-small' }, this.button('Cómo se juega', () => this.how(() => this.title())), this.button('Sonido', () => this.sounds(() => this.title())), install(this), app.params.has('preview') ? null : el('a', { class: 'pf-button', href: './' }, 'Otros juegos')),
      record ? el('p', { class: 'pf-record' }, record) : null
    );
    this.showOnline();
  }
  showOnline() {
    const { server, game } = this.app;
    if (this.now !== 'title' || !server || !game.features.online || game.players.max < 2) return;
    if (server.isOut) this.onlineSlot.replaceChildren(el('span', {}, `Jugar en línea vuelve a las ${Api.quotaHour}`));
    else this.onlineSlot.replaceChildren(this.button('Jugar con otros', () => this.online()));
  }
  how(back) {
    this.open('how', el('h2', {}, 'Cómo se juega'), el('ul', {}, this.game.how.map((text) => el('li', {}, text))), this.keys(), el('div', { class: 'pf-row' }, this.button('Listo', back, 'main')));
  }
  keys() {
    const { controls, camera } = this.game;
    const isTouch = matchMedia('(pointer: coarse)').matches;
    const { car, dash, weapon } = this.game.units[this.game.players.unit] ?? {};
    const view = camera.switch && ['V', 'cambiar de vista'];
    const list = car
      ? isTouch
        ? [['Pulgar izquierdo', 'acelerar y doblar'], dash && ['Pulgar derecho', 'turbo']]
        : [['W y S', 'acelerar y marcha atrás'], ['A y D', 'doblar'], dash && ['Espacio', 'turbo'], view]
      : controls === 'pilot'
      ? isTouch
        ? [['Pulgar izquierdo', 'mover'], ['Pulgar derecho', 'apuntar y disparar']]
        : [['W A S D', 'mover'], ['Mouse', 'apuntar'], weapon && ['Clic o Espacio', 'usar el arma'], view]
      : isTouch
        ? [['Tocar', 'elegir, y después ordenar'], ['Tocar dos veces', 'elegir todos los iguales'], ['Mantener y arrastrar', 'recuadro'], ['Dos dedos', 'acercar']]
        : [['Clic o arrastrar', 'elegir'], ['Clic derecho', 'ordenar'], ['Rueda', 'acercar'], ['W A S D', 'mover el mapa'], ['Ctrl + número', 'armar un grupo'], ['Espacio', 'volver a casa']];
    return el('dl', { class: 'pf-keys' }, list.filter(Boolean).flatMap(([key, text]) => [el('dt', {}, key), el('dd', {}, text)]));
  }
  sounds(back) {
    const { sound } = this.app;
    const slider = (name, label) => el('label', { class: 'pf-slider' }, el('span', {}, label), el('input', { type: 'range', min: 0, max: 1, step: 0.05, value: sound.level[name], oninput: (e) => {
      sound.start();
      sound.set(name, Number(e.target.value));
      if (name === 'effects') sound.play('pop');
    } }));
    this.open('sound', el('h2', {}, 'Sonido'), slider('effects', 'Efectos'), slider('music', 'Música'), el('div', { class: 'pf-row' }, this.button('Listo', back, 'main')));
  }

  // ---------- En línea ----------
  online() {
    const { app, game } = this;
    const invited = app.params.get('room') ?? '';
    const name = el('input', { value: app.name, maxLength: 16, placeholder: 'Tu nombre', 'aria-label': 'Tu nombre', autocomplete: 'nickname' });
    const code = el('input', { value: invited, maxLength: 12, placeholder: 'Código', 'aria-label': 'Código de la sala', class: 'pf-code' });
    const error = el('p', { class: 'pf-error', role: 'alert' });
    const go = (room) => {
      const text = name.value.trim();
      if (text.length < 2) {
        put(error, 'Escribe un nombre de 2 letras o más');
        name.focus();
        return;
      }
      app.name = text;
      app.chat?.introduce();
      app.playOnline(room);
    };
    const enter = () => {
      const room = code.value.trim().toUpperCase();
      if (!/^[A-Z0-9-]{3,12}$/.test(room)) put(error, 'El código tiene entre 3 y 12 letras o números');
      else go(room);
    };
    this.open(
      'online',
      el('h2', {}, 'Jugar con otros'),
      name,
      invited ? el('div', { class: 'pf-row' }, this.button(`Entrar a la sala ${invited}`, () => go(invited.toUpperCase()), 'main')) : el('div', { class: 'pf-row' }, this.button('Partida rápida', () => go(''), 'main'), this.button('Crear sala para amigos', () => go(newCode()))),
      invited ? null : el('div', { class: 'pf-row pf-join' }, code, this.button('Entrar', enter)),
      error,
      el('p', { class: 'pf-note-line' }, `Hasta ${game.players.max} por partida.`),
      el('div', { class: 'pf-row pf-small' }, this.button('Volver', () => this.title()))
    );
    if (!name.value) name.focus();
  }
  // info: { list, left, max, canGo }. null mientras conecta
  lobby(info) {
    const { app, game } = this;
    if (!info) {
      this.open('lobby', el('h2', {}, 'Buscando sala'), el('div', { class: 'pf-row pf-small' }, this.button('Cancelar', () => app.quit())));
      return;
    }
    const colors = game.look.team;
    const until = performance.now() + info.left * 1000;
    const left = el('b');
    const count = () => put(left, info.left < 0 ? '' : Math.max(0, Math.ceil((until - performance.now()) / 1000)));
    const isPrivate = !info.isPublic;
    const link = `${location.origin}${location.pathname}?game=${game.id}&room=${app.room}`;
    const copy = this.button('Copiar invitación', async () => {
      try {
        if (navigator.share && matchMedia('(pointer: coarse)').matches) await navigator.share({ title: game.name, url: link });
        else await navigator.clipboard.writeText(link);
        put(copy, 'Invitación copiada');
      } catch {
        prompt('Copia esta dirección', link);
      }
    });
    this.open(
      'lobby',
      el('h2', {}, isPrivate ? `Sala ${app.room}` : 'Sala de espera'),
      el('ul', { class: 'pf-seats' }, Array.from({ length: info.max }, (_, i) => {
        const person = info.list[i];
        return el('li', { class: person ? '' : 'empty', style: { '--team': colors[(game.players.sides === 'teams' ? i % 2 : i) % colors.length] } }, person ? `${person.name}${person.id === info.id ? ' (tú)' : ''}` : 'Libre');
      })),
      el('p', {}, info.list.length < info.min && info.left < 0 ? 'Falta al menos una persona más.' : info.fill ? 'Empieza en ' : 'Empieza, aunque no se llene, en ', left),
      el('div', { class: 'pf-row' }, info.canGo ? this.button('Empezar ya', () => app.host.rush(), 'main') : null, copy),
      el('div', { class: 'pf-row pf-small' }, this.button('Salir', () => app.quit()))
    );
    count();
    this.counting = setInterval(count, 250);
  }
  lost(why) {
    const { app } = this;
    const texts = {
      quota: ['Se terminó el cupo gratis de hoy', `El servidor vuelve a las ${Api.quotaHour}. Mientras tanto puedes jugar solo.`],
      full: ['No puedes entrar a esa sala', 'Está llena o ya empezó la partida. Espera a que termine o crea otra.'],
      idle: ['Saliste por inactividad', 'Pasaron varios minutos sin que tocaras nada.'],
      abuse: ['El servidor cortó la conexión', 'Llegaron demasiados mensajes juntos.'],
      down: ['No se pudo conectar', 'Revisa tu conexión y prueba de nuevo.'],
      error: ['El servidor tuvo un problema', 'Prueba de nuevo en un rato.']
    };
    const [title, text] = texts[why] ?? texts.down;
    this.open('lost', el('h2', {}, title), el('p', {}, text), el('div', { class: 'pf-row' }, this.button('Volver', () => app.quit(), 'main'), why === 'quota' ? null : this.button('Probar de nuevo', () => this.online())));
  }

  // ---------- Pausa y final ----------
  pause(session) {
    const { app } = this;
    const { host } = session;
    if (this.now === 'pause') {
      this.resume?.();
      return;
    }
    const wasPaused = host.isPaused;
    host.isPaused = !host.isOnline;
    this.resume = () => {
      host.isPaused = wasPaused;
      this.close();
    };
    const show = () =>
      this.open(
        'pause',
        el('h2', {}, host.isOnline ? 'Menú' : 'Pausa'),
        el('div', { class: 'pf-stack' }, this.button('Seguir', this.resume, 'main'), this.button('Cómo se juega', () => this.how(show)), this.button('Sonido', () => this.sounds(show)), this.button(host.isOnline ? 'Salir de la partida' : 'Terminar la partida', () => app.quit()))
      );
    show();
  }
  end(over, isWin, isRecord) {
    const { app, game } = this;
    const { mirror } = app.session;
    const reasons = { time: 'Se cumplió el tiempo', fallen: mirror.wave ? `Llegaste a la ola ${mirror.wave.n}` : 'No quedó nadie en pie', survived: 'Aguantaron todas las olas', score: 'Llegaron primero', last: isWin ? 'No queda nadie enfrente' : 'Cayó lo que tenías que cuidar' };
    const colors = game.look.team;
    const ranking = [...mirror.players].sort((a, b) => b.points - a.points || a.falls - b.falls);
    this.open(
      'end',
      el('h2', {}, over.winner === -1 ? 'Empate' : isWin ? 'Ganaste' : 'Perdiste'),
      el('p', {}, `${reasons[over.reason] ?? ''}. Duró ${clock(over.secs)}.${isRecord ? ' Es tu mejor marca.' : ''}`),
      el('table', {}, el('thead', {}, el('tr', {}, ['', 'Derribos', 'Caídas', 'Puntos'].map((text) => el('th', {}, text)))), el('tbody', {}, ranking.map((player) => el('tr', { class: player.slot === mirror.slot ? 'me' : '', style: { '--team': colors[player.color % colors.length] } }, el('td', {}, player.name), el('td', {}, String(player.kills)), el('td', {}, String(player.falls)), el('td', {}, String(player.points)))))),
      el('div', { class: 'pf-row' }, this.button('Otra vez', () => (app.last?.isOnline ? app.playOnline(app.params.get('room') || (app.room?.startsWith('P-') ? '' : app.room)) : app.playSolo(app.last)), 'main'), this.button('Salir', () => app.quit()))
    );
  }
}
// Sin letras que se confundan al dictarlas
const newCode = () => Array.from(crypto.getRandomValues(new Uint8Array(5)), (value) => 'ABCDEFGHJKMNPQRSTUVWXYZ23456789'[value % 31]).join('');
export { icon };
