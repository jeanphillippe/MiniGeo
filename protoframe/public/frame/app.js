/*
 * Arranca un juego: lee la ficha, prepara lo necesario y muestra la portada. Es lo único que llama play.html.
 */
import { readGame } from './rules/game.js';
import { Library } from './view/models.js';
import { dress } from './view/look.js';
import { Sound } from './sound/sound.js';
import { LocalHost } from './net/local.js';
import { Api, RoomHost } from './net/online.js';
import { Session } from './session.js';
import { Screens } from './ui/screens.js';
import { Chat } from './ui/chat.js';
import { el } from './ui/dom.js';

const NAMES = ['Ombú', 'Chimango', 'Piche', 'Jarilla', 'Médano', 'Tero', 'Alpataco', 'Mara'];

export class App {
  constructor(given, root) {
    this.root = root;
    this.game = readGame(given);
    this.params = new URLSearchParams(location.search);
    document.title = this.game.name;
    dress(root, this.game);
  }
  async open() {
    const { game, root } = this;
    if (game.problems.length) {
      root.append(el('div', { class: 'pf-problems' }, el('h1', {}, `${game.name}: falta arreglar algo`), el('ul', {}, game.problems.map((text) => el('li', {}, text)))));
      return;
    }
    this.sound = new Sound(game);
    this.library = new Library(game);
    this.screens = new Screens(this);
    try {
      await Promise.all([this.library.load(), document.fonts?.load('600 16px "Barlow Condensed"')]);
    } catch (error) {
      root.append(el('div', { class: 'pf-problems' }, el('h1', {}, 'No se pudo cargar un modelo'), el('p', {}, error.message)));
      return;
    }
    const isPreview = this.params.has('preview');
    if (isPreview) {
      this.playSolo(); // en el editor se va directo a jugar
      return;
    }
    this.playDemo();
    this.screens.title();
    if (this.params.has('draft') || !game.features.online || game.players.max < 2) return;
    // Mientras tanto se pregunta si hay servidor
    this.server = await Api.status();
    if (!this.server) return;
    if (game.features.chat && !this.server.isOut) this.chat = new Chat(this);
    this.screens.showOnline();
    if (this.params.get('room')) this.screens.online();
  }

  // ---------- Guardado ----------
  // Nombre, marcas y preferencias quedan en este navegador
  get saved() {
    try {
      return JSON.parse(localStorage.getItem(`protoframe-${this.game.id}`)) ?? {};
    } catch {
      return {};
    }
  }
  save(data) {
    try {
      localStorage.setItem(`protoframe-${this.game.id}`, JSON.stringify({ ...this.saved, ...data }));
    } catch {
      // sin permiso para guardar
    }
  }
  get name() {
    try {
      return localStorage.getItem('protoframe-nombre') ?? '';
    } catch {
      return '';
    }
  }
  set name(text) {
    try {
      localStorage.setItem('protoframe-nombre', text);
    } catch {
      // sin permiso para guardar
    }
  }

  // ---------- Partidas ----------
  // rivals: cuántos automáticos. Con equipos se completan los dos
  seats(rivals, isDemo = false) {
    const { sides, max } = this.game.players;
    const count = Math.min(max, 1 + rivals);
    const first = Math.floor(Math.random() * NAMES.length);
    return Array.from({ length: count }, (_, i) => ({
      id: `p${i}`,
      name: i === 0 && !isDemo ? this.name || 'Tú' : NAMES[(first + i) % NAMES.length],
      team: sides === 'coop' ? 0 : sides === 'teams' ? i % 2 : i,
      color: sides === 'teams' ? i % 2 : i,
      isBot: i > 0 || isDemo
    }));
  }
  show(host, options) {
    this.session?.dispose();
    this.session = new Session(this, host, options);
    if (this.params.has('debug') && !options?.isDemo) this.session.showMeter();
    this.root.classList.toggle('is-playing', !options?.isDemo);
  }
  playDemo() {
    const { game } = this;
    const rivals = game.players.sides === 'coop' ? 0 : Math.max(1, game.players.bots);
    this.show(new LocalHost(game, this.seats(rivals, true), { level: 'easy', seed: game.map.seed }), { isDemo: true, onOver: () => setTimeout(() => this.session?.isDemo && this.playDemo(), 2500) });
    this.sound.mood('title');
  }
  playSolo({ level = 'normal', rivals = this.game.players.bots } = {}) {
    this.last = { level, rivals };
    this.save({ level, rivals });
    const host = new LocalHost(this.game, this.seats(rivals), { level, seed: this.game.map.isFixed === false ? Math.floor(Math.random() * 1e9) : this.game.map.seed });
    this.screens.close();
    this.show(host, { onOver: (over) => this.finish(over) });
  }
  // room: a qué sala. Vacío: el servidor busca una
  async playOnline(room = '') {
    this.leaveRoom();
    this.screens.lobby(null);
    try {
      this.room = room || (await Api.match(this.game.id, this.chat?.group?.code ?? ''));
    } catch (error) {
      this.screens.lost(error.isOut ? 'quota' : 'down');
      return;
    }
    const host = new RoomHost(this.game, {
      room: this.room,
      name: this.name,
      on: {
        lobby: (info) => {
          if (this.session && !this.session.isDemo) this.playDemo();
          this.screens.lobby(info);
        },
        go: () => {
          this.last = { isOnline: true };
          this.screens.close();
          this.show(host, { onOver: (over) => this.finish(over) });
        },
        back: () => this.session.hud?.say('Volviste a la partida'),
        lost: (why) => {
          if (why === 'retry') {
            this.session?.hud?.say('Se cortó la conexión. Volviendo a entrar');
            return;
          }
          if (why === 'full' && !room) this.playOnline();
          else this.screens.lost(why);
        }
      }
    });
    this.host = host;
    this.chat?.at(this.room);
  }
  leaveRoom() {
    this.host?.close();
    this.host = null;
    this.chat?.at('');
  }
  finish(over) {
    const { mirror } = this.session;
    const isWin = over.winner === mirror.team;
    const { saved } = this;
    const wave = mirror.wave?.n ?? 0;
    const record = { wins: (saved.wins ?? 0) + (isWin ? 1 : 0), games: (saved.games ?? 0) + 1, wave: Math.max(saved.wave ?? 0, wave) };
    this.save(record);
    this.sound.mood(isWin ? 'win' : 'lose');
    setTimeout(() => this.screens.end(over, isWin, wave > (saved.wave ?? 0) && wave > 1), 1400);
  }
  quit() {
    this.leaveRoom();
    this.playDemo();
    this.screens.title();
  }
}
