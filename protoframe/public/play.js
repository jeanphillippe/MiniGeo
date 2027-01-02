/* Abre el juego que dice la dirección: play.html?game=aldeas. Con ?draft=... abre uno de los que se están armando en el editor */
import games from './games/index.js';
import { App } from './frame/app.js';
import { drafts } from './frame/drafts.js';
import { keepOffline } from './frame/ui/install.js';

const params = new URLSearchParams(location.search);
// Un borrador que salió de un juego con reglas propias las toma de ahí: el editor no guarda código
const withRules = (draft) => draft && { ...draft, rules: games.find(({ id }) => id === draft.borrowed)?.rules ?? [] };
const game = params.has('draft') ? withRules(drafts.get(params.get('draft'))) : games.find(({ id }) => id === (params.get('game') ?? games[0].id));
if (game) {
  if (game.css) document.head.append(Object.assign(document.createElement('link'), { rel: 'stylesheet', href: game.css }));
  const app = new App(game, document.getElementById('game'));
  app.open();
  if (['localhost', '127.0.0.1'].includes(location.hostname) || params.has('debug')) window.protoframe = app; // para mirar desde la consola
  keepOffline();
} else location.replace('./');
