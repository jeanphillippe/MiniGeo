/* Los campos del editor. Cada uno recibe cómo leer y cómo guardar, y no sabe nada del resto */
import { el } from '../frame/ui/dom.js';

export const read = (object, path) => path.split('.').reduce((value, key) => value?.[key], object);
export function write(object, path, value) {
  const keys = path.split('.');
  const last = keys.pop();
  const isEmpty = value === undefined || value === null || value === '';
  const holder = keys.reduce((spot, key) => {
    if (spot === null) return null;
    if (spot[key] === null || typeof spot[key] !== 'object') {
      if (isEmpty) return null;
      spot[key] = {};
    }
    return spot[key];
  }, object);
  if (!holder) return;
  if (isEmpty) delete holder[last];
  else holder[last] = value;
}
const toNumber = (text) => (text === '' ? undefined : Number(String(text).replace(',', '.')));

// Lista de opciones a partir de un nombre: 'units', 'units?' (con ninguna), 'units+upgrades'
export function optionsOf(game, source) {
  if (Array.isArray(source)) return source;
  const isOptional = source.endsWith('?');
  const names = source.replace('?', '').split('+').flatMap((part) => {
    if (part === 'pickup') return [['xp', 'Experiencia'], ['heal', 'Vida'], ['points', 'Puntos'], ...Object.entries(game.resources ?? {}).map(([key, { name }]) => [key, name ?? key])];
    if (part === 'tags') return [...new Set(Object.values(game.units ?? {}).flatMap(({ tags }) => tags ?? []))].map((tag) => [tag, tag]);
    return Object.entries(game[part] ?? {}).map(([key, item]) => [key, (!Array.isArray(item) && item.name) || key]);
  });
  return isOptional ? [['', 'Ninguna'], ...names] : names;
}
const select = (options, value, onchange) => {
  const box = el('select', { onchange: () => onchange(box.value) }, options.map(([key, text]) => el('option', { value: key }, text)));
  if (value !== undefined && !options.some(([key]) => key === (value ?? ''))) box.append(el('option', { value }, `${value} (no está)`));
  box.value = value ?? '';
  return box;
};
const number = (value, [min, max, step] = [], placeholder, onchange, label) =>
  el('input', { type: 'number', value: value ?? '', min, max, step: step ?? 'any', placeholder: placeholder ?? '', 'aria-label': label, inputMode: 'decimal', oninput: (e) => e.target.value !== '-' && onchange(toNumber(e.target.value)) });

// ctx: { game (la ficha), base (lo mismo con los valores de fábrica), root (de dónde cuelgan las direcciones), baseRoot, change() }
export function field([path, type, label, help = '', options], ctx) {
  const { game, root, baseRoot, change } = ctx;
  const value = read(root, path);
  const normal = read(baseRoot, path);
  const set = (next) => {
    write(root, path, next);
    change();
  };
  const redraw = (next) => {
    set(next);
    row.replaceWith(field([path, type, label, help, options], ctx));
  };
  const wrap = (control, isWide = false) => el(isWide ? 'div' : 'label', { class: `row ${isWide ? 'wide' : ''}` }, el('span', { class: 'label' }, label, help ? el('small', {}, help) : null), control);
  let row;
  const make = {
    text: () => wrap(el('input', { value: value ?? '', placeholder: normal ?? '', oninput: (e) => set(e.target.value) })),
    words: () => wrap(el('input', { value: (value ?? []).join(', '), oninput: (e) => set(e.target.value.split(',').map((word) => word.trim()).filter(Boolean)) })),
    area: () => wrap(el('textarea', { rows: 3, value: value ?? '', oninput: (e) => set(e.target.value) })),
    lines: () => wrap(el('textarea', { rows: 5, value: (value ?? []).join('\n'), oninput: (e) => set(e.target.value.split('\n').filter((line) => line.trim())) })),
    number: () => wrap(number(value, options, normal, set)),
    range() {
      const shown = el('output', {}, String(value ?? normal ?? options[0]));
      return wrap(el('span', { class: 'range' }, el('input', { type: 'range', min: options[0], max: options[1], step: options[2], value: value ?? normal ?? options[0], oninput: (e) => {
        shown.textContent = e.target.value;
        set(Number(e.target.value));
      } }), shown));
    },
    color: () => wrap(el('input', { type: 'color', value: value ?? normal ?? '#888888', oninput: (e) => set(e.target.value) })),
    'color?': () => make.color(),
    colors: () => wrap(el('span', { class: 'colors' }, (value ?? normal).map((color, i) => el('input', { type: 'color', value: color, 'aria-label': `Color ${i + 1}`, oninput: (e) => {
      const list = [...(read(root, path) ?? normal)];
      list[i] = e.target.value;
      set(list);
    } }))), true),
    select: () => wrap(select(optionsOf(game, options), value ?? (typeof normal === 'object' ? '' : normal) ?? '', (next) => set(next || (normal ? null : undefined)))),
    check: () => el('label', { class: 'row check' }, el('input', { type: 'checkbox', checked: Boolean(value ?? normal), onchange: (e) => set(e.target.checked) }), el('span', { class: 'label' }, label, help ? el('small', {}, help) : null)),
    pair: () => wrap(el('span', { class: 'pair' }, [0, 1].map((i) => number((value ?? normal)[i], [1, 200, 1], '', (next) => {
      const list = [...(read(root, path) ?? normal)];
      list[i] = next;
      set(list);
    }, `${label} ${i + 1}`)))),
    size() {
      const now = value ?? normal;
      const isPlot = Array.isArray(now);
      return wrap(el('span', { class: 'pair' }, select([['one', 'Redonda'], ['plot', 'Edificio']], isPlot ? 'plot' : 'one', (next) => redraw(next === 'plot' ? [2, 2] : 0.5)), isPlot ? [0, 1].map((i) => number(now[i], [1, 12, 1], '', (next) => set(now.map((side, j) => (j === i ? next : side))), i ? 'Fondo' : 'Ancho')) : number(now, [0.1, 6, 0.05], '', set, 'Radio')), true);
    },
    chips: () => wrap(el('div', { class: 'chips' }, options.map(([key, text, about]) => el('label', { title: about }, el('input', { type: 'checkbox', checked: (value ?? []).includes(key), onchange: (e) => {
      const now = read(root, path) ?? [];
      // El orden de la lista es el orden en que se ejecutan
      set(options.map(([name]) => name).filter((name) => (name === key ? e.target.checked : now.includes(name))));
    } }), el('b', {}, text), el('small', {}, about)))), true),
    // Un nombre y uno o más números: { lancero: 3 } o { lancero: [2, 1] }
    table() {
      const names = optionsOf(game, options.key);
      const many = options.values.length > 1;
      const entries = Object.entries(value ?? {});
      const build = (list) => Object.fromEntries(list);
      return wrap(
        el('div', { class: 'table' },
          entries.map(([key, amount], i) => {
            const cells = many && !Array.isArray(amount) ? [1, amount] : [].concat(amount);
            return el('div', {}, select(names, key, (next) => redraw(build(entries.map((entry, j) => (j === i ? [next, amount] : entry))))), options.values.map((text, cell) => number(cells[cell], [0, 1e6], text, (next) => {
              cells[cell] = next ?? 0;
              entries[i][1] = many ? [...cells] : cells[0];
              set(build(entries));
            }, text)), el('button', { class: 'remove', title: 'Quitar', 'aria-label': 'Quitar', onclick: () => redraw(build(entries.filter((_, j) => j !== i))) }, '×'));
          }),
          many || entries.length ? el('small', {}, options.values.join(', ')) : null,
          names.some(([key]) => !(key in (value ?? {}))) ? el('button', { class: 'add', onclick: () => redraw({ ...(value ?? {}), [names.find(([key]) => !(key in (value ?? {})))[0]]: many ? options.values.map(() => 1) : 1 }) }, 'Agregar') : names.length ? null : el('small', {}, 'Todavía no hay nada para elegir')
        ), true);
    },
    // Lo mismo, pero se puede repetir: [['lena', 1], ['lena', 0.5]]
    pairs() {
      const names = optionsOf(game, options.key);
      const list = (value ?? []).map(([key, amount = 1]) => [key, amount]);
      return wrap(el('div', { class: 'table' }, list.map(([key, amount], i) => el('div', {}, select(names, key, (next) => redraw(list.map((item, j) => (j === i ? [next, amount] : item)))), number(amount, [0, 1, 0.01], options.values[0], (next) => {
        list[i][1] = next ?? 0;
        set(list);
      }, options.values[0]), el('button', { class: 'remove', title: 'Quitar', 'aria-label': 'Quitar', onclick: () => redraw(list.filter((_, j) => j !== i)) }, '×'))), names.length ? el('button', { class: 'add', onclick: () => redraw([...list, [names[0][0], 1]]) }, 'Agregar') : null), true);
    },
    list() {
      const names = optionsOf(game, options);
      const list = value ?? [];
      return wrap(el('div', { class: 'names' }, list.map((key, i) => el('button', { title: 'Quitar', onclick: () => redraw(list.filter((_, j) => j !== i)) }, names.find(([name]) => name === key)?.[1] ?? key, ' ×')), select([['', 'Agregar…'], ...names], '', (next) => next && redraw([...list, next]))), true);
    },
    scatter() {
      const names = optionsOf(game, 'units');
      const entries = Object.entries(value ?? {}).map(([key, plan]) => [key, typeof plan === 'number' ? { count: plan } : { ...plan }]);
      const save = () => set(Object.fromEntries(entries.map(([key, plan]) => [key, plan])));
      const part = (plan, key, text, limits) => el('label', {}, text, number(plan[key], limits, '', (next) => {
        if (next === undefined) delete plan[key];
        else plan[key] = next;
        save();
      }));
      return wrap(el('div', { class: 'table scatter' }, entries.map(([key, plan], i) => el('div', {}, select(names, key, (next) => redraw(Object.fromEntries(entries.map((entry, j) => (j === i ? [next, plan] : entry))))), part(plan, 'count', 'cuántas', [0, 400, 1]), part(plan, 'clumps', 'montes', [0, 40, 1]), part(plan, 'clear', 'lejos del inicio', [0, 60]), el('button', { class: 'remove', title: 'Quitar', 'aria-label': 'Quitar', onclick: () => redraw(Object.fromEntries(entries.filter((_, j) => j !== i))) }, '×'))), names.length ? el('button', { class: 'add', onclick: () => redraw({ ...(value ?? {}), [(names.find(([key]) => !(key in (value ?? {}))) ?? names[0])[0]]: { count: 10 } }) }, 'Agregar') : null), true);
    },
    resources() {
      const entries = Object.entries(value ?? {});
      return wrap(el('div', { class: 'table' }, entries.map(([key, item]) => el('div', {}, el('input', { value: item.name ?? key, 'aria-label': 'Nombre', oninput: (e) => {
        item.name = e.target.value;
        set(value);
      } }), el('input', { type: 'color', value: item.color ?? '#999999', 'aria-label': 'Color', oninput: (e) => {
        item.color = e.target.value;
        set(value);
      } }), el('button', { class: 'remove', title: 'Quitar', 'aria-label': 'Quitar', onclick: () => redraw(Object.fromEntries(entries.filter(([other]) => other !== key))) }, '×'))), el('button', { class: 'add', onclick: () => redraw({ ...(value ?? {}), [freeKey(value ?? {}, 'recurso')]: { name: 'Recurso', color: '#8b6fc0' } }) }, 'Agregar')), true);
    }
  };
  row = (make[type] ?? make.text)();
  return row;
}
// Un nombre interno que no esté usado: sin espacios ni acentos
export const toKey = (text) => text.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 24);
export function freeKey(holder, wanted) {
  const base = toKey(wanted) || 'nuevo';
  let key = base;
  for (let i = 2; key in holder; i++) key = `${base}-${i}`;
  return key;
}
