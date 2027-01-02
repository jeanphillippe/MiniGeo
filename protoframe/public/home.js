/* La portada del proyecto: los juegos publicados, cada uno con sus piezas, y los que se están armando */
import games from './games/index.js';
import { readGame } from './frame/rules/game.js';
import { Library, Portraits } from './frame/view/models.js';
import { dress } from './frame/view/look.js';
import { drafts } from './frame/drafts.js';
import { keepOffline } from './frame/ui/install.js';
import { el } from './frame/ui/dom.js';

const MOST = 8;
const box = document.getElementById('games');
const jobs = [];
games.forEach((given) => {
  const game = readGame(given);
  const parts = el('div', { class: 'parts', 'aria-hidden': 'true' });
  const card = el('article', { class: 'sprue' }, el('div', { class: 'label' }, el('h2', {}, game.name), el('p', {}, game.about), el('div', {}, el('a', { href: `./play.html?game=${game.id}` }, 'Jugar'), el('a', { href: `./editor.html?base=${game.id}` }, 'Desarmar'))), parts);
  dress(card, game);
  card.style.setProperty('--plastic', `color-mix(in srgb, ${game.look.accent} 62%, #b9c3bf)`);
  box.append(card);
  // Primero lo que se mueve, después lo que importa en cada tipo de juego, y al final el resto
  const isCommand = game.controls === 'command';
  const rank = ({ speed, isBuilding, pickup, vital }) => (speed ? 0 : vital ? 1 : isBuilding ? (isCommand ? 2 : 3) : pickup ? 2 : 4);
  const list = Object.values(game.units).sort((a, b) => rank(a) - rank(b));
  const shown = [...list.filter((unit) => unit.speed).slice(0, 4), ...list.filter((unit) => !unit.speed)].slice(0, Math.min(MOST, Math.max(4, Math.floor(list.length / 4) * 4)));
  shown.forEach((unit) => {
    const part = el('div', { class: 'part' }, el('span', {}, unit.name));
    parts.append(part);
    jobs.push(() => part.append(el('img', { src: photos(game).of(unit.model, game.look.team[0]), alt: '' })));
  });
});
// Las fotos se sacan de a una por cuadro, para que la página aparezca enseguida
let current = null;
function photos(game) {
  if (current?.game !== game) {
    const maker = current?.maker ?? new Portraits(null, 220);
    maker.library = new Library(game);
    maker.made.clear();
    current = { game, maker };
  }
  return current.maker;
}
(function next() {
  const job = jobs.shift();
  if (!job) {
    current?.maker.dispose();
    return;
  }
  job();
  requestAnimationFrame(next);
})();

function showDrafts() {
  const list = drafts.list();
  document.getElementById('mine').hidden = !list.length;
  document.getElementById('drafts').replaceChildren(
    ...list.map(({ key, game }) => {
      const remove = el('button', { onclick: () => {
        if (remove.dataset.sure) {
          drafts.remove(key);
          showDrafts();
        } else {
          remove.dataset.sure = 1;
          remove.textContent = '¿Borrar para siempre?';
        }
      } }, 'Borrar');
      return el('li', {}, el('b', {}, game.name), el('a', { href: `./play.html?draft=${key}` }, 'Jugar'), el('a', { href: `./editor.html?draft=${key}` }, 'Seguir armando'), remove);
    })
  );
}
showDrafts();
keepOffline();
