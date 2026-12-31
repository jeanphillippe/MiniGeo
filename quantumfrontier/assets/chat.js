/*
 * Quantum Frontier: chat y grupos
 * Usa el chat de MiniGEO.org (chat/worker.js, rutas /api/game/...). Funciona también sin el servidor multijugador.
 * GameChat habla con el servidor · ChatPanel dibuja el panel, los avisos y la lista del grupo.
 */
const CHAT_URL = 'https://chat.minigeo.org';
const CHAT_KEY = 'quantumfrontier-chat';
const CHAT_CHANNELS = ['global', 'local', 'group'];
// Milisegundos entre pedidos: seguido mientras se conversa, espaciado mientras se juega
// La sala multijugador avisa cuando hay algo nuevo: conectado a ella alcanza con preguntar cada tanto
const CHAT_POLL = { open: 2500, talking: 4000, quiet: 9000, room: 20000, away: 30000 };
const AWAY_MS = 3 * 60 * 1000; // sin tocar nada durante este tiempo figura como desconectado
const CHAT_ERRORS = {
  'Name taken': 'Ese nombre ya está en uso',
  'Invalid name': 'Usa entre 2 y 16 letras o números',
  'Invalid message': 'Ese mensaje no se puede enviar',
  'Not online': 'No hay nadie conectado con ese nombre',
  Self: 'No puedes invitarte a ti',
  'Already in group': 'Ya está en tu grupo',
  'Group full': 'El grupo está completo (6)',
  'No group': 'No estás en un grupo',
  'Invite expired': 'La invitación venció',
  'Too many invites': 'Demasiadas invitaciones, espera unos minutos',
  'Rate limit': 'Vas muy rápido, espera un momento'
};

class GameChat {
  constructor(game) {
    this.game = game;
    const saved = this.load();
    this.token = saved.token || '';
    this.id = saved.id || '';
    this.name = saved.name || '';
    this.muted = new Map(saved.muted || []); // id -> nombre, solo en este navegador
    this.group = null;
    this.invites = [];
    this.online = [];
    this.seen = new Set(); // ids de mensajes ya mostrados
    this.since = {};
    this.localSystem = null;
    this.answered = new Set(); // invitaciones que ya se contestaron
    this.running = false;
    this.lastTalk = 0;
    this.failures = 0;
    this.nearby = null; // { system, count }: otros jugadores en el sistema, según el último pedido
    this.lastInput = Date.now();
    this.panel = new ChatPanel(this);
    document.addEventListener('visibilitychange', () => {
      if (!document.hidden && this.running) this.schedule(300);
    });
    ['keydown', 'pointerdown'].forEach((type) =>
      document.addEventListener(type, () => {
        const wasAway = this.isAway;
        this.lastInput = Date.now();
        if (wasAway) this.schedule(0);
      })
    );
  }
  load() {
    try {
      const saved = JSON.parse(localStorage.getItem(CHAT_KEY)) || {};
      return typeof saved === 'object' ? saved : {};
    } catch {
      return {};
    }
  }
  save() {
    try {
      const { token, id, name, muted } = this;
      localStorage.setItem(CHAT_KEY, JSON.stringify({ token, id, name, muted: [...muted] }));
    } catch {
      // sin almacenamiento (modo privado): dura hasta cerrar la página
    }
  }
  get system() {
    return this.game.world.id;
  }
  get isAway() {
    return document.hidden || (Date.now() - this.lastInput > AWAY_MS && this.game.playerVelocity.length() < 0.1);
  }
  // Cuántos jugadores más hay en el sistema, o null si no se sabe
  get near() {
    return this.nearby?.system === this.system && this.failures < 2 ? this.nearby.count : null;
  }
  isInGroup(id) {
    return Boolean(id && this.group?.members.some((member) => member.u === id));
  }
  async request(action, body = {}) {
    const headers = { 'Content-Type': 'application/json' };
    if (this.token) headers.Authorization = `Bearer ${this.token}`;
    const response = await fetch(`${CHAT_URL}/api/game/${action}`, {
      method: 'POST',
      headers,
      body: JSON.stringify(body)
    });
    const data = await response.json().catch(() => ({}));
    if (!response.ok) throw Object.assign(new Error(data.error || 'Sin conexión'), { status: response.status, data });
    return data;
  }

  // ---------- Conexión ----------
  start() {
    if (this.running) return;
    this.running = true;
    this.schedule(0);
  }
  stop() {
    this.running = false;
    clearTimeout(this.timer);
  }
  schedule(delay) {
    clearTimeout(this.timer);
    this.due = Date.now() + delay;
    if (this.running) this.timer = setTimeout(() => this.sync(), delay);
  }
  // Hay algo nuevo: pregunta enseguida, con una espera al azar para que no lo haga toda la sala a la vez
  nudge() {
    const delay = 150 + Math.random() * 450;
    if (this.syncing) this.isStale = true;
    else if (!this.failures && this.due - Date.now() > delay) this.schedule(delay);
  }
  nextDelay() {
    if (this.failures) return Math.min(120000, 5000 * 2 ** this.failures);
    if (this.isAway) return CHAT_POLL.away;
    if (this.isStale) return 300;
    if (this.panel.isOpen) return CHAT_POLL.open;
    // A quien está en otro sistema o sala no le llegan los avisos
    const { connected, roomNumber } = this.game.net;
    const isApart = (mate) => mate.u !== this.id && mate.on && !(mate.s === this.system && mate.r === roomNumber);
    if (this.group?.members.some(isApart)) return CHAT_POLL.talking;
    const isTalking = Date.now() - this.lastTalk < 60000;
    if (connected) return isTalking ? CHAT_POLL.quiet : CHAT_POLL.room;
    return isTalking ? CHAT_POLL.talking : CHAT_POLL.quiet;
  }
  async openSession(name) {
    const session = await this.request('session', { name, system: this.system });
    const changed = session.id !== this.id || session.name !== this.name;
    Object.assign(this, { token: session.token, id: session.id, name: session.name });
    this.renewed = true;
    this.save();
    if (changed) this.panel.renderName();
    this.game.net.introduce();
  }
  async sync() {
    if (this.syncing) return;
    this.syncing = true;
    this.isStale = false;
    try {
      if (!this.renewed) await this.openSession();
      const { system, since } = this;
      if (system !== this.localSystem) {
        this.localSystem = system;
        since.local = null;
        this.panel.clear('local');
      }
      const wantsList = this.panel.isOpen && this.panel.channel === 'group';
      const { roomNumber } = this.game.net;
      const data = await this.request('sync', { system, since, list: wantsList, room: roomNumber, away: this.isAway });
      this.failures = 0;
      this.nearby = Number.isInteger(data.near) ? { system, count: data.near } : null;
      this.panel.setStatus('');
      this.receive(data);
    } catch (error) {
      // Sesión vencida o borrada: se pide otra. Lo demás se reintenta cada vez más espaciado
      if (error.status === 401) {
        this.token = '';
        this.renewed = false;
      }
      this.failures = Math.min(6, this.failures + 1);
      this.panel.setStatus(error.status === 503 ? 'El chat todavía no está configurado' : 'Sin conexión con el chat');
      if (error.status === 429 || (!error.status && navigator.onLine && this.failures > 1)) {
        this.panel.setStatus(`El chat no responde. Quizás se terminó el cupo gratis de hoy: se renueva a las ${Quota.hour}`);
      }
    } finally {
      this.syncing = false;
      this.schedule(this.nextDelay());
    }
  }
  receive({ global, local, group, invites, online }) {
    const isFirst = !this.synced;
    this.synced = true;
    this.add('global', global, isFirst);
    this.add('local', local, isFirst);
    if (group?.id !== this.group?.id) {
      this.panel.clear('group');
      if (group) this.game.showNotification('Estás en un grupo', true);
    }
    const before = this.group;
    this.group = group || null;
    if (group) {
      this.add('group', group.messages, isFirst && !before);
      if (group.messages.length) this.since.group = group.messages[group.messages.length - 1].id;
    } else this.since.group = 0;
    this.invites = invites.filter(({ g, u }) => !this.muted.has(u) && !this.answered.has(g));
    if (online) this.online = online;
    this.panel.renderGroup();
    this.panel.renderInvite();
  }
  add(channel, messages, isHistory) {
    messages.forEach((message) => {
      const key = `${channel}/${message.id}`;
      if (this.seen.has(key)) return;
      this.seen.add(key);
      if (this.muted.has(message.u)) return;
      if (!isHistory && message.u !== this.id) this.lastTalk = Date.now();
      this.panel.add(channel, message, isHistory);
    });
    // Se vuelve a pedir desde unos segundos antes, por si dos mensajes llegaron cruzados
    const last = messages[messages.length - 1];
    if (last?.t) this.since[channel] = new Date(Date.parse(last.t) - 5000).toISOString();
  }

  // ---------- Acciones ----------
  async act(action, body, done) {
    try {
      const data = await this.request(action, body);
      if (done) this.panel.note(typeof done === 'function' ? done(data) : done);
      this.lastTalk = Date.now();
      this.schedule(0);
      this.game.net.notifyChat();
      return true;
    } catch (error) {
      if (error.message === 'Muted') {
        const minutes = Math.max(1, Math.ceil((new Date(error.data.until) - Date.now()) / 60000));
        this.panel.note(`Un moderador te silenció. Faltan ${minutes} min.`, true);
      } else this.panel.note(CHAT_ERRORS[error.message] || 'No se pudo. Revisa la conexión.', true);
      return false;
    }
  }
  invite(target, name) {
    const body = target ? { to: target } : { name };
    return this.act('invite', body, (data) => `Invitaste a ${data.name}`);
  }
  answer(group, accept) {
    this.answered.add(group);
    this.invites = this.invites.filter(({ g }) => g !== group);
    this.panel.renderInvite();
    return this.act('answer', { group, accept });
  }
  leave() {
    return this.act('leave', {}, 'Saliste del grupo');
  }
  mute(id, name) {
    if (this.muted.delete(id)) this.panel.note(`Vuelves a ver los mensajes de ${name}`);
    else {
      this.muted.set(id, name);
      this.panel.removeFrom(id);
      this.panel.note(`Ya no verás mensajes ni invitaciones de ${name}`);
    }
    this.save();
    this.panel.renderInvite();
  }
  async rename(name) {
    try {
      await this.openSession(name);
      this.panel.note(`Ahora te llamas ${this.name}`);
    } catch (error) {
      this.panel.note(CHAT_ERRORS[error.message] || 'No se pudo cambiar el nombre', true);
    }
  }
  // Devuelve false si hay que conservar lo escrito
  async submit(text, channel) {
    const [, command, rest] = text.match(/^\/(\S+)\s*(.*)$/s) || [];
    if (!command) return this.say(channel, text);
    const actions = {
      invitar: () => (rest ? this.invite(null, rest) : this.panel.note('Escribe /invitar y el nombre', true)),
      aceptar: () => this.answerLast(true),
      rechazar: () => this.answerLast(false),
      salir: () => this.leave(),
      nombre: () => this.rename(rest),
      silenciar: () => this.muteByName(rest),
      grupo: () => this.say('group', rest),
      local: () => this.say('local', rest),
      global: () => this.say('global', rest)
    };
    const shortcuts = { g: 'grupo', l: 'local', invite: 'invitar', leave: 'salir', accept: 'aceptar' };
    const action = actions[shortcuts[command] || command.toLowerCase()];
    if (action) await action();
    else
      this.panel.note(
        '/invitar nombre · /aceptar · /rechazar · /salir · /nombre · /silenciar nombre · /g mensaje al grupo'
      );
    return true;
  }
  say(channel, text) {
    if (channel !== this.panel.channel) this.panel.show(channel); // para ver lo que se acaba de enviar
    if (channel === 'group' && !this.group) {
      this.panel.note('No estás en un grupo. Invita a alguien con /invitar y su nombre.', true);
      return false;
    }
    return this.act('say', { channel, text });
  }
  answerLast(accept) {
    const [invite] = this.invites;
    if (invite) return this.answer(invite.g, accept);
    return this.panel.note('No tienes invitaciones', true);
  }
  muteByName(name) {
    const wanted = name.trim().toLowerCase();
    const known = [...this.panel.people].find(([, other]) => other.toLowerCase() === wanted);
    if (known) this.mute(...known);
    else this.panel.note('No encontré a nadie con ese nombre en el chat', true);
  }
}

class ChatPanel {
  constructor(chat) {
    this.chat = chat;
    this.isOpen = false;
    this.channel = 'global';
    this.lines = { global: [], local: [], group: [] }; // elementos de cada canal
    this.unread = { global: 0, local: 0, group: 0 };
    this.people = new Map(); // id -> nombre de quienes hablaron o están conectados
    const $ = (id) => document.getElementById(id);
    this.root = $('chatPanel');
    this.list = $('chatList');
    this.input = $('chatInput');
    this.feed = $('chatFeed');
    this.button = $('chatBtn');
    const on = (element, action) =>
      element.addEventListener('pointerdown', (e) => {
        e.preventDefault();
        action(e);
      });
    on(this.button, () => this.toggle());
    on($('chatClose'), () => this.toggle(false));
    on($('chatName'), () => {
      this.input.value = '/nombre ';
      this.input.focus();
    });
    document.querySelectorAll('[data-channel]').forEach((tab) => on(tab, () => this.show(tab.dataset.channel)));
    on($('inviteYes'), () => this.answer(true));
    on($('inviteNo'), () => this.answer(false));
    $('chatForm').addEventListener('submit', (e) => {
      e.preventDefault();
      this.send();
    });
    this.input.addEventListener('keydown', (e) => {
      if (e.key !== 'Escape') return;
      e.stopPropagation();
      this.toggle(false);
    });
  }
  toggle(open = !this.isOpen, focus = false) {
    this.isOpen = open;
    this.root.classList.toggle('hidden', !open);
    document.getElementById('gameContainer').classList.toggle('in-chat', open);
    if (open) {
      const { minimapManager } = this.chat.game;
      if (minimapManager.expanded && isSmallScreen()) minimapManager.toggleExpanded(); // en el celular ocupan el mismo lugar
      this.show(this.channel);
      this.renderName();
      if (focus) this.input.focus();
    } else this.input.blur();
    this.chat.schedule(open ? 0 : CHAT_POLL.talking);
  }
  show(channel) {
    this.channel = channel;
    this.unread[channel] = 0;
    document
      .querySelectorAll('[data-channel]')
      .forEach((tab) => tab.classList.toggle('active', tab.dataset.channel === channel));
    this.list.replaceChildren(...this.lines[channel]);
    this.list.scrollTop = this.list.scrollHeight;
    this.renderGroup();
    this.renderUnread();
    if (channel === 'group') this.chat.schedule(0);
  }
  async send() {
    const text = this.input.value.trim();
    if (!text) {
      this.toggle(false); // Enter sin escribir nada: vuelve al juego
      return;
    }
    this.input.value = '';
    if ((await this.chat.submit(text, this.channel)) === false && !this.input.value) this.input.value = text;
  }
  answer(accept) {
    const [invite] = this.chat.invites;
    if (invite) this.chat.answer(invite.g, accept);
  }

  // ---------- Mensajes ----------
  createLine(channel, { u, n, m }) {
    const line = document.createElement('div');
    line.className = `chat-line ${channel}`;
    if (!u) {
      line.classList.add('system');
      line.textContent = m;
      return line;
    }
    line.dataset.user = u;
    const name = document.createElement('button');
    name.type = 'button';
    name.className = 'chat-user';
    name.textContent = n;
    if (u === this.chat.id) name.classList.add('me');
    else name.addEventListener('click', () => this.openMenu(line, u, n));
    line.append(name, document.createTextNode(` ${m}`));
    return line;
  }
  add(channel, message, isHistory) {
    const { u, n, m } = message;
    // Solo jugadores: a quien escribe desde la página del chat no se lo puede invitar
    if (u?.startsWith('qf_') && u !== this.chat.id) this.people.set(u, n);
    const lines = this.lines[channel];
    const line = this.createLine(channel, message);
    const isAtEnd = this.list.scrollHeight - this.list.scrollTop - this.list.clientHeight < 40;
    lines.push(line);
    if (lines.length > 80) lines.shift().remove();
    const isVisible = this.isOpen && this.channel === channel;
    if (isVisible) {
      this.list.append(line);
      if (isAtEnd) this.list.scrollTop = this.list.scrollHeight;
    }
    if (isHistory || isVisible || u === this.chat.id) return;
    this.unread[channel]++;
    this.renderUnread();
    if (!this.isOpen) this.addToFeed(channel, u ? `${n}: ${m}` : m);
  }
  // Últimos mensajes sobre el juego, se borran solos
  addToFeed(channel, text) {
    const line = document.createElement('div');
    line.className = `feed-line ${channel}`;
    line.textContent = text;
    this.feed.append(line);
    while (this.feed.childElementCount > 3) this.feed.firstElementChild.remove();
    setTimeout(() => line.remove(), 7000);
  }
  // Respuestas a lo que hizo el jugador: en el panel si está abierto, si no como aviso
  note(text, isError = false) {
    if (!this.isOpen) {
      this.chat.game.showNotification(text);
      return;
    }
    const line = document.createElement('div');
    line.className = `chat-line system ${isError ? 'error' : ''}`;
    line.textContent = text;
    this.list.append(line);
    this.list.scrollTop = this.list.scrollHeight;
  }
  clear(channel) {
    this.lines[channel] = [];
    this.unread[channel] = 0;
    if (this.channel === channel) this.list.replaceChildren();
    this.renderUnread();
  }
  removeFrom(id) {
    CHAT_CHANNELS.forEach((channel) => {
      this.lines[channel] = this.lines[channel].filter((line) => {
        if (line.dataset.user !== id) return true;
        line.remove();
        return false;
      });
    });
  }
  openMenu(line, id, name) {
    const old = this.list.querySelector('.chat-menu');
    old?.remove();
    if (old?.dataset.user === id) return;
    const menu = document.createElement('div');
    menu.className = 'chat-menu';
    menu.dataset.user = id;
    const add = (text, action) => {
      const button = document.createElement('button');
      button.type = 'button';
      button.textContent = text;
      button.addEventListener('click', () => {
        menu.remove();
        action();
      });
      menu.append(button);
    };
    if (id.startsWith('qf_') && !this.chat.isInGroup(id)) add('Invitar al grupo', () => this.chat.invite(id));
    add('Silenciar', () => this.chat.mute(id, name));
    line.after(menu);
    menu.scrollIntoView({ block: 'nearest' });
  }

  // ---------- Estado ----------
  setStatus(text) {
    this.root.querySelector('#chatStatus').textContent = text;
  }
  renderName() {
    document.getElementById('chatName').textContent = this.chat.name ? `${this.chat.name} ✎` : '';
  }
  renderUnread() {
    const titles = { global: 'Global', local: 'Local', group: 'Grupo' };
    document.querySelectorAll('[data-channel]').forEach((tab) => {
      const { channel } = tab.dataset;
      tab.textContent = titles[channel];
      tab.classList.toggle('unread', this.unread[channel] > 0);
    });
    // El globo avisa solo por lo cercano: el canal global puede no parar nunca
    this.button.classList.toggle('unread', this.unread.local + this.unread.group > 0 || this.chat.invites.length > 0);
  }
  renderInvite() {
    const [invite] = this.chat.invites;
    document.getElementById('inviteBox').classList.toggle('hidden', !invite);
    if (invite) document.getElementById('inviteText').textContent = `${invite.n} te invita a su grupo`;
    this.renderUnread();
  }
  // Pestaña Grupo: miembros, salir, y a quién invitar
  renderGroup() {
    const { group, online, id } = this.chat;
    this.renderGroupHUD();
    const box = document.getElementById('chatGroup');
    box.classList.toggle('hidden-tab', this.channel !== 'group');
    if (!this.isOpen || this.channel !== 'group') return;
    const systemName = (system) => QFWorld.SYSTEMS[system]?.name ?? '';
    const chip = (text, label, action) => {
      const element = document.createElement('span');
      element.className = 'chat-chip';
      element.append(text);
      if (label) {
        const button = document.createElement('button');
        button.type = 'button';
        button.textContent = label;
        button.addEventListener('click', action);
        element.append(button);
      }
      return element;
    };
    const rows = [];
    if (group) {
      const members = document.createElement('div');
      members.append(
        ...group.members.map((member) => {
          const element = chip(`${member.n} · ${member.on ? systemName(member.s) : 'desconectado'}`);
          element.classList.toggle('me', member.u === id);
          return element;
        })
      );
      const leave = document.createElement('button');
      leave.type = 'button';
      leave.className = 'chat-leave';
      leave.textContent = 'Salir del grupo';
      leave.addEventListener('click', () => this.chat.leave());
      members.prepend(leave);
      rows.push(members);
    }
    const others = online.filter(({ u }) => !this.chat.isInGroup(u) && !this.chat.muted.has(u));
    const invites = document.createElement('div');
    if (others.length) {
      invites.append(
        ...others.map((player) => {
          this.people.set(player.u, player.n);
          return chip(`${player.n} · ${systemName(player.s)}`, 'Invitar', () => this.chat.invite(player.u));
        })
      );
    } else invites.textContent = 'No hay otros pilotos conectados ahora.';
    rows.push(invites);
    box.replaceChildren(...rows);
  }
  // Lista corta sobre el juego: nombre, y dónde está o cuánta vida tiene
  renderGroupHUD() {
    const { group, id, game } = this.chat;
    const others = group?.members.filter((member) => member.u !== id && member.on) ?? [];
    const signature = JSON.stringify(others) + game.world.id;
    if (signature === this.hudSignature) return;
    this.hudSignature = signature;
    document.getElementById('groupHud').replaceChildren(
      ...others.map((member) => {
        const row = document.createElement('div');
        row.textContent = member.n;
        if (member.s !== game.world.id) {
          const place = document.createElement('small');
          place.textContent = ` ${QFWorld.SYSTEMS[member.s]?.name ?? ''}`;
          row.append(place);
        } else {
          const life = document.createElement('i');
          life.dataset.user = member.u;
          row.append(life);
        }
        return row;
      })
    );
  }
}
