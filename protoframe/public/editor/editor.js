/*
 * El editor: cambia la ficha de un juego y lo muestra andando al lado. Todo queda en este navegador hasta que se baja game.js.
 */
import games from '../games/index.js';
import { readGame } from '../frame/rules/game.js';
import { Library, Portraits } from '../frame/view/models.js';
import { drafts } from '../frame/drafts.js';
import { el } from '../frame/ui/dom.js';
import { field, freeKey, toKey } from './fields.js';
import { fromCode, toCode } from './code.js';
import { ModelEditor } from './model.js';
import { mapEditor } from './map.js';
import { SECTIONS, TABS } from './schema.js';

const $ = (id) => document.getElementById(id);
const params = new URLSearchParams(location.search);
// Las reglas propias son código: se conservan del juego de origen y se avisa que se cambian en el archivo
const copy = (game) => {
  const { rules, onEvent, ...data } = game;
  return structuredClone(data);
};

let key = params.get('draft');
let game = key && drafts.get(key);
let tab = 'game';
let chosen = {}; // qué pieza, arma, mejora o modelo está abierto en cada solapa
let living = null; // lo que hay que apagar al cambiar de solapa

function start(base) {
  game = copy(base);
  if (base.rules?.length) game.borrowed = base.id;
  game.name = `${base.name} (mío)`;
  game.id = freeKey(Object.fromEntries(games.map(({ id }) => [id, 1])), `mi-${base.id}`);
  key = `b${Date.now().toString(36)}`;
  drafts.save(key, game);
  history.replaceState(null, '', `?draft=${key}`);
  open();
}
function welcome() {
  document.body.classList.add('is-welcome');
  $('form').replaceChildren(
    el('h1', {}, '¿Desde dónde empiezas?'),
    el('p', {}, 'Elige el que más se parezca a lo que quieres. Después puedes cambiarle todo.'),
    el('div', { class: 'bases' }, games.map((base) => el('button', { onclick: () => start(base) }, el('b', {}, base.name), el('span', {}, base.about))))
  );
}
function open() {
  document.body.classList.remove('is-welcome');
  $('name').value = game.name ?? '';
  $('full').href = `./play.html?draft=${key}`;
  drawTabs();
  drawTab();
  save(true);
}

// ---------- Guardar y mostrar ----------
let waiting = null;
const full = () => readGame({ ...game, rules: games.find(({ id }) => id === game.borrowed)?.rules ?? [] });
function change() {
  clearTimeout(waiting);
  $('status').textContent = 'Sin guardar';
  waiting = setTimeout(save, 500);
}
function save(isNow = false) {
  drafts.save(key, game);
  $('status').textContent = 'Guardado en este navegador';
  let problems;
  try {
    ({ problems } = full());
  } catch (error) {
    problems = [`La ficha no se puede leer: ${error.message}`];
  }
  $('problems').hidden = !problems.length;
  $('problems').replaceChildren(...problems.map((text) => el('li', {}, text)));
  if (!problems.length && ($('auto').checked || isNow)) show();
}
function show() {
  $('preview').src = `./play.html?draft=${key}&preview=1&t=${Date.now()}`;
}
$('reload').onclick = show;
$('name').oninput = (e) => {
  game.name = e.target.value;
  game.id = toKey(game.name) || 'mi-juego';
  change();
};
$('download').onclick = () => {
  const { borrowed, ...data } = game;
  const url = URL.createObjectURL(new Blob([toCode(data)], { type: 'text/javascript' }));
  el('a', { href: url, download: 'game.js' }).click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
  const note = borrowed ? ` Este juego usa reglas propias de "${borrowed}" (rules): cópialas de public/games/${borrowed}/game.js.` : '';
  $('status').textContent = `Guarda game.js en public/games/${game.id}/ y agrégalo en public/games/index.js.${note}`;
};
$('open').onclick = () => $('file').click();
$('file').onchange = async ({ target }) => {
  const [file] = target.files;
  target.value = '';
  if (!file) return;
  try {
    const found = await fromCode(await file.text());
    if (!found?.units) throw new Error('no tiene units');
    game = copy(found);
    key = `b${Date.now().toString(36)}`;
    history.replaceState(null, '', `?draft=${key}`);
    chosen = {};
    open();
  } catch (error) {
    $('status').textContent = `No se pudo abrir: ${error.message}`;
  }
};

// ---------- Solapas ----------
function drawTabs() {
  $('tabs').replaceChildren(...TABS.map(([id, text]) => el('button', { role: 'tab', 'aria-selected': id === tab, onclick: () => {
    tab = id;
    drawTabs();
    drawTab();
    $('form').scrollTop = 0;
  } }, text)));
}
let photos = null;
function photo(model) {
  photos ??= new Portraits(null, 96);
  photos.library = new Library(game);
  try {
    return photos.take(model, (game.look?.team ?? ['#2f7fd1'])[0]);
  } catch {
    return '';
  }
}
function drawTab() {
  living?.dispose?.();
  living = null;
  const form = $('form');
  if (tab === 'code') {
    drawCode(form);
    return;
  }
  const isList = ['units', 'weapons', 'upgrades', 'models'].includes(tab);
  if (isList) {
    drawItems(form);
    return;
  }
  const ctx = { game, root: game, baseRoot: readBase(), change };
  const board = tab === 'map' ? mapEditor({ game, readAll: full, change }) : null;
  if (board) {
    ctx.change = () => {
      change();
      clearTimeout(board.late);
      board.late = setTimeout(board.draw, 200);
    };
  }
  form.replaceChildren(...sections(tab, ctx), ...(board ? [board.root] : []));
}
function readBase() {
  try {
    return full();
  } catch {
    return readGame({});
  }
}
// Solo se abren las partes que el juego usa
const USES = { Oleadas: 'waves', Choques: 'crash', Crecer: 'growth', 'Automáticos que dan órdenes': 'rivals' };
const isUsed = (title, root) => {
  if (USES[title]) return game.systems?.includes(USES[title]);
  if (title === 'Luz') return Boolean(root.light);
  if (title === 'Auto') return Boolean(root.car || root.dash);
  if (title === 'Costo' || title === 'Trabajo') return game.controls === 'command' || Boolean(root.gives);
  if (title === 'Al caer y al levantarla') return Boolean(root.drops || root.pickup);
  if (title === 'Recursos') return Object.keys(game.resources ?? {}).length > 0;
  return true;
};
const sections = (id, ctx) =>
  SECTIONS[id].map(([title, fields]) => {
    const rows = fields.map((item) => field(item, ctx));
    return title ? el('details', { open: isUsed(title, ctx.root) }, el('summary', {}, title), rows) : el('div', { class: 'plain' }, rows);
  });

const NEW = {
  units: { name: 'Pieza nueva', hp: 50, speed: 3, size: 0.5 },
  weapons: { name: 'Arma nueva', damage: 10, range: 8, every: 0.5, speed: 16 },
  upgrades: { name: 'Mejora nueva', about: '+20% de daño', stat: 'damage', times: 1.2 }
};
function drawItems(form) {
  const all = (game[tab] ??= {});
  const names = Object.keys(all);
  if (!names.includes(chosen[tab])) chosen[tab] = names[0];
  const now = chosen[tab];
  const pick = (name) => {
    chosen[tab] = name;
    drawTab();
  };
  const add = (from) => {
    const isModel = tab === 'models';
    const source = from ? structuredClone(all[from]) : isModel ? [{ shape: 'box', size: [0.8, 0.8, 0.8], at: [0, 0.4, 0], color: 'team' }] : { ...NEW[tab], ...(tab === 'units' && { model: Object.keys(game.models ?? {})[0] }) };
    const name = freeKey(all, from ? `${from}-copia` : isModel ? 'modelo' : source.name);
    if (from && !isModel) source.name = `${source.name ?? from} (copia)`;
    all[name] = source;
    pick(name);
    change();
  };
  const isPhoto = tab === 'units' || tab === 'models';
  const shelf = el('div', { class: 'shelf' }, names.map((name) => el('button', { class: name === now ? 'on' : '', onclick: () => pick(name) }, isPhoto ? el('img', { src: photo(tab === 'models' ? name : all[name].model), alt: '' }) : null, el('span', {}, (!Array.isArray(all[name]) && all[name].name) || name))), el('button', { class: 'add', onclick: () => add() }, tab === 'models' ? 'Modelo nuevo' : 'Agregar'));
  const body = [];
  if (now) {
    const title = el('div', { class: 'title' }, el('code', { title: 'Así se llama en la ficha' }, now), el('button', { onclick: () => add(now) }, 'Duplicar'), el('button', { onclick: (e) => {
      if (!e.target.dataset.sure) {
        e.target.dataset.sure = 1;
        e.target.textContent = '¿Quitar?';
        return;
      }
      delete all[now];
      drawTab();
      change();
    } }, 'Quitar'));
    body.push(title);
    if (tab === 'models') {
      if (Array.isArray(all[now])) {
        living = new ModelEditor({ recipe: all[now], team: (game.look?.team ?? ['#2f7fd1'])[0], change });
        body.push(living.root);
      } else body.push(el('p', {}, `Este modelo viene de un archivo: ${all[now].file}`));
    } else body.push(...sections(tab, { game, root: all[now], baseRoot: readBase()[tab][now] ?? {}, change }));
  }
  form.replaceChildren(shelf, ...body);
}
function drawCode(form) {
  const { borrowed, ...data } = game;
  const area = el('textarea', { class: 'code', spellcheck: false, value: toCode(data), 'aria-label': 'La ficha' });
  const error = el('p', { class: 'error', role: 'alert' });
  form.replaceChildren(
    el('p', {}, 'Esto es todo el juego. Lo que no tiene su campo en las otras solapas se cambia aquí.'),
    area,
    error,
    el('div', { class: 'pair' }, el('button', { class: 'main', onclick: async () => {
      try {
        const found = await fromCode(area.value);
        if (!found?.units) throw new Error('falta units');
        game = { ...copy(found), ...(borrowed && { borrowed }) };
        $('name').value = game.name ?? '';
        error.textContent = '';
        save(true);
      } catch (problem) {
        error.textContent = `No se pudo leer: ${problem.message}`;
      }
    } }, 'Usar estos cambios'), el('button', { onclick: () => navigator.clipboard.writeText(area.value).then(() => ($('status').textContent = 'Ficha copiada')) }, 'Copiar'))
  );
}

// ---------- Empezar ----------
if (!game) {
  const base = games.find(({ id }) => id === params.get('base'));
  if (base) start(base);
  else welcome();
} else open();
