/*
 * Chat y grupos. Tres canales: todos, la sala y el grupo. Un grupo es un código de 5 letras: quien lo escribe entra, y juegan juntos.
 * Habla con el servidor por una conexión que duerme cuando nadie escribe, así casi no gasta cupo.
 */
import { el, put } from './dom.js';
import { Api } from '../net/online.js';

const CHANNELS = [['all', 'Todos'], ['room', 'Sala'], ['group', 'Grupo']];
const KEY = 'protoframe-chat';
const WHY = { muted: 'No puedes escribir por un rato', fast: 'Vas muy rápido, espera un momento', group: 'Ese grupo no existe o está completo', name: 'Ese nombre ya lo usa otra persona', admin: 'Clave incorrecta' };

export class Chat {
  constructor(app) {
    Object.assign(this, { app, channel: 'all', logs: { all: [], room: [], group: [] }, unread: 0, group: null, hidden: new Set(), room: '', isOpen: false });
    this.list = el('ol', { class: 'pf-log', 'aria-live': 'polite' });
    this.input = el('input', { maxLength: 200, placeholder: 'Escribe un mensaje', 'aria-label': 'Mensaje', enterKeyHint: 'send' });
    this.tabs = CHANNELS.map(([key, text]) => el('button', { role: 'tab', onclick: () => this.show(key) }, text));
    this.status = el('p', { class: 'pf-chat-status' });
    this.party = el('div', { class: 'pf-party' });
    this.form = el('form', { onsubmit: (e) => {
      e.preventDefault();
      this.say();
    } }, this.input, el('button', { class: 'pf-button' }, 'Enviar'));
    this.box = el('section', { class: 'pf-chat', hidden: true, 'aria-label': 'Chat' }, el('header', {}, el('div', { role: 'tablist' }, this.tabs), el('button', { class: 'pf-icon', 'aria-label': 'Cerrar', onclick: () => this.toggle() }, '×')), this.party, this.list, this.status, this.form);
    this.opener = el('button', { class: 'pf-chat-open', onclick: () => this.toggle() }, 'Chat', (this.badge = el('b', { hidden: true })));
    app.root.append(this.box, this.opener);
    this.saved = this.load();
    if (app.name) this.connect();
  }
  load() {
    try {
      return JSON.parse(localStorage.getItem(KEY)) ?? {};
    } catch {
      return {};
    }
  }
  keep() {
    try {
      localStorage.setItem(KEY, JSON.stringify(this.saved));
    } catch {
      // sin permiso para guardar
    }
  }
  toggle() {
    this.isOpen = !this.isOpen;
    this.box.hidden = !this.isOpen;
    if (!this.isOpen) return;
    this.count(0);
    this.show(this.channel);
    if (!this.app.name) {
      this.askName();
      return;
    }
    if (!this.socket) this.connect();
    if (!matchMedia('(pointer: coarse)').matches) this.input.focus();
  }
  askName() {
    const name = el('input', { maxLength: 16, placeholder: 'Tu nombre para el chat', 'aria-label': 'Tu nombre para el chat' });
    const form = el('form', { onsubmit: (e) => {
      e.preventDefault();
      if (name.value.trim().length < 2) return;
      this.app.name = name.value.trim();
      form.replaceWith(this.form);
      this.connect();
    } }, name, el('button', { class: 'pf-button' }, 'Entrar'));
    this.form.replaceWith(form);
    name.focus();
  }

  // ---------- Conexión ----------
  connect() {
    if (this.socket) return;
    const socket = (this.socket = Api.socket('chat', {}));
    socket.onopen = () => {
      this.tries = 0;
      this.introduce();
      if (this.saved.group) this.post({ t: 'group', do: 'join', code: this.saved.group });
      if (this.room) this.post({ t: 'at', room: this.room });
    };
    socket.onmessage = ({ data }) => this.handle(JSON.parse(data));
    socket.onclose = ({ code }) => {
      this.socket = null;
      if (code === 4003) {
        put(this.status, `Se terminó el cupo gratis de hoy. El chat vuelve a las ${Api.quotaHour}`);
        return;
      }
      this.tries = (this.tries ?? 0) + 1;
      if (this.tries < 8) setTimeout(() => this.connect(), 2000 * this.tries);
      else put(this.status, 'Sin conexión con el chat');
    };
  }
  post(message) {
    if (this.socket?.readyState === 1) this.socket.send(JSON.stringify(message));
  }
  introduce() {
    if (!this.socket) this.connect();
    else this.post({ t: 'hi', token: this.saved.token ?? '', name: this.app.name });
  }
  at(room) {
    this.room = room ? `${this.app.game.id}/${room}` : '';
    this.logs.room = [];
    this.post({ t: 'at', room: this.room });
    if (this.channel === 'room') this.draw();
  }
  handle(message) {
    const { t } = message;
    if (t === 'you') {
      this.id = message.id;
      this.isAdmin = message.admin;
      this.saved.token = message.token;
      this.keep();
      if (message.name !== this.app.name) this.app.name = message.name;
      put(this.status, message.isNew === false && message.admin ? 'Entraste como administrador' : '');
    } else if (t === 'log') {
      this.logs[message.c] = message.list;
      if (this.channel === message.c) this.draw();
    } else if (t === 'msg') {
      const list = this.logs[message.c];
      list.push(message.m);
      if (list.length > 80) list.shift();
      if (this.hidden.has(message.m.u)) return;
      if (this.isOpen && this.channel === message.c) this.add(message.m);
      else if (message.m.u !== this.id) {
        this.count(this.unread + 1);
        if (message.c !== 'all') this.app.session?.hud?.say(`${message.m.n}: ${message.m.x}`, () => this.isOpen || (this.show(message.c), this.toggle()));
      }
    } else if (t === 'erase') {
      Object.keys(this.logs).forEach((key) => (this.logs[key] = this.logs[key].filter(({ i }) => i !== message.i)));
      this.draw();
    } else if (t === 'group') {
      this.group = message.code ? { code: message.code, members: message.members } : null;
      this.saved.group = message.code || undefined;
      this.keep();
      if (!this.group) this.logs.group = [];
      this.drawParty();
    } else if (t === 'no') {
      put(this.status, WHY[message.why] ?? 'No se pudo');
      if (message.why === 'group') {
        delete this.saved.group;
        this.keep();
      }
      setTimeout(() => put(this.status, ''), 4000);
    }
  }
  count(amount) {
    this.unread = amount;
    this.badge.hidden = !amount;
    put(this.badge, amount > 9 ? '9+' : amount);
    this.app.session?.hud?.chatButton?.classList.toggle('on', amount > 0);
  }

  // ---------- Mostrar ----------
  show(channel) {
    this.channel = channel;
    this.tabs.forEach((tab, i) => tab.setAttribute('aria-selected', CHANNELS[i][0] === channel));
    this.party.hidden = channel !== 'group';
    this.drawParty();
    this.draw();
  }
  draw() {
    const list = this.logs[this.channel].filter(({ u }) => !this.hidden.has(u));
    this.list.replaceChildren();
    if (!list.length) {
      const empty = { all: 'Todavía no escribió nadie.', room: this.room ? 'Los mensajes de esta sala se borran al terminar.' : 'Entra a una sala para hablar con quienes juegan contigo.', group: this.group ? 'Solo lo lee tu grupo.' : '' };
      this.list.append(el('li', { class: 'empty' }, empty[this.channel]));
    }
    list.forEach((message) => this.add(message));
  }
  add({ i, u, n, x }) {
    this.list.querySelector('.empty')?.remove();
    const isMe = u === this.id;
    const row = el('li', { class: isMe ? 'me' : '' }, el('button', { title: isMe ? '' : 'Opciones', onclick: () => !isMe && this.options(row, i, u, n) }, n), ' ', el('span', {}, x));
    this.list.append(row);
    this.list.scrollTop = this.list.scrollHeight;
  }
  options(row, i, u, n) {
    if (row.querySelector('menu')) {
      row.querySelector('menu').remove();
      return;
    }
    const item = (text, run) => el('button', { onclick: () => (run(), row.querySelector('menu')?.remove()) }, text);
    row.append(
      el('menu', {}, item(`No leer más a ${n}`, () => (this.hidden.add(u), this.draw())), this.isAdmin ? item('Borrar', () => this.post({ t: 'erase', i })) : null, this.isAdmin ? item('Callar 1 hora', () => this.post({ t: 'mute', u, mins: 60 })) : null)
    );
  }
  drawParty() {
    const { group } = this;
    if (group) {
      this.party.replaceChildren(el('p', {}, 'Código del grupo ', el('b', {}, group.code), '. Quien lo escriba entra, y la partida rápida los pone juntos.'), el('p', {}, group.members.map(({ n, on }) => (on ? n : `${n} (ausente)`)).join(', ')), el('button', { class: 'pf-button', onclick: () => this.post({ t: 'group', do: 'leave' }) }, 'Salir del grupo'));
      return;
    }
    const code = el('input', { maxLength: 5, placeholder: 'Código', 'aria-label': 'Código del grupo', class: 'pf-code' });
    this.party.replaceChildren(
      el('button', { class: 'pf-button', onclick: () => this.post({ t: 'group', do: 'new' }) }, 'Armar un grupo'),
      el('form', { onsubmit: (e) => {
        e.preventDefault();
        this.post({ t: 'group', do: 'join', code: code.value.trim().toUpperCase() });
      } }, code, el('button', { class: 'pf-button' }, 'Entrar'))
    );
  }
  say() {
    const text = this.input.value.trim();
    if (!text) return;
    this.input.value = '';
    // /admin y la clave, para moderar. La clave es el secreto ADMIN_PASSWORD del servidor
    if (text.startsWith('/admin ')) this.post({ t: 'admin', key: text.slice(7) });
    else this.post({ t: 'say', c: this.channel, x: text });
  }
}
