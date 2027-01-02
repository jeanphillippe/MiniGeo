/* Los juegos que se pueden jugar en línea: los mismos de public/games/index.js, ya leídos */
import list from '../public/games/index.js';
import { readGame } from '../public/frame/rules/game.js';

export const games = new Map(list.map(readGame).filter((game) => {
  if (game.problems.length) console.warn(`${game.id} no se puede jugar en línea:`, game.problems.join(' | '));
  return !game.problems.length && game.features.online && game.players.max > 1;
}).map((game) => [game.id, game]));
export const ids = [...games.keys()];
