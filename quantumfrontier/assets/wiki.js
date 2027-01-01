/*
 * Quantum Frontier: la wiki (quantumfrontier-wiki.html)
 * Las tablas salen de los mismos archivos que usa el juego: world.js (sistemas y jefes), story.js (historia y tiendas), gear.js (bonus,
 * artefactos y cualidades) y arsenal.js (naves y armas). Si se cambia un número ahí, la wiki lo muestra sola.
 * El HTML también trae las tablas ya escritas, para los buscadores: al abrir la página se reemplazan por estas.
 * Lo que sí se escribe aquí son las explicaciones: PLANET_NOTES, MOD_NOTES y QUIRK_KIND.
 * Las miniaturas están en assets/wiki. Son fotos hechas con el juego: si se cambia una nave o un planeta, hay que sacarlas de nuevo.
 */

// ---------- Textos ----------
const PLANET_NOTES = {
  'Asteria Prime': 'Océanos, continentes y ciudades que brillan de noche. En su puerto minero empieza todo.',
  'Helion IV': 'Un mercado donde los secuestradores venden a la gente que capturan.',
  Glacialis: 'Una prisión de hielo donde juntan a los secuestrados.',
  Pyrrhos: 'Una forja entre ríos de lava. Aquí se fabrican las esposas y las jaulas.',
  Aridus: 'Dunas. El jefe persigue a los que logran escapar.',
  'Tempest Major': 'Tormentas sin pausa. Es el planeta más difícil de Helios.',
  Micelia: 'Bosques de hongos. Las esporas duermen a los que pasan cerca.',
  Fungaria: 'El campamento donde separan a los que saben pilotar.',
  Nidaria: 'De aquí salen las naves que atacan a los transportes. Es el más difícil de Nyx.',
  Abisal: 'Un océano sin luz, con una fábrica bajo el agua.',
  Coralia: 'Arrecifes y un faro que no deja de transmitir.',
  Sonara: 'Cristales que guardan sonidos. Las darkships vienen a recargar energía.',
  Vitrea: 'Un mundo de vidrio. En sus paredes están las rutas de los secuestradores.',
  Castra: 'Laboratorios viejos y muy vigilados.',
  Nimbra: 'Nubes claras que tapan otro laboratorio.',
  Ocaso: 'Siempre atardece. Aquí obligan a volar a los pilotos capturados.',
  'Keth Menor': 'El puerto por donde pasaron todos los secuestrados.',
  Obelia: 'Pirámides, y un faro que avisa cuando llega una nave de rescate.',
  Ankhara: 'Ruinas verdes rodeadas de antenas.',
  Draxis: 'La base de la flota de los secuestradores.',
  Voltaria: 'Una base del Dominio Ion donde no se ve a nadie.',
  Marjal: 'Pantanos de ácido donde crecen los Sarn.',
  Galvan: 'Los generadores que alimentan al Dominio Ion.',
  Bilis: 'Donde el Enjambre Sarn cuida sus huevos.',
  'Trono Ion': 'Desde aquí comanda la IA el Dominio Ion. Es el planeta más difícil del juego.',
  'Matriz Sarn': 'El nido más grande de los Sarn. Su Reina, una superjefa, vuela alrededor sin una ruta fija.'
};
// Para qué sirve cada modificador, en una frase
const MOD_NOTES = {
  damage: 'Todas las armas pegan más',
  resist: 'Recibes menos daño de cualquier tipo',
  kinetic: 'Pegan más el Blaster, los misiles, las balas y las demás cinéticas',
  kineticResist: 'Recibes menos daño de balas y choques',
  energy: 'Pegan más los láseres, el plasma, los rayos y las demás de energía',
  energyResist: 'Recibes menos daño de rayos y láseres',
  corrosive: 'Pegan más el ácido, las esporas y las demás corrosivas',
  corrosiveResist: 'Recibes menos daño del ácido',
  hull: 'Más vida, en proporción a la que tiene tu nave',
  hullFlat: 'Más vida, en puntos. Rinde más en naves con poco casco',
  armor: 'Resta puntos a cada golpe que llega al casco. Muy bueno contra muchos disparos chicos',
  bigHull: 'Cambia escudo por casco y sales ganando, pero en vuelo el casco no se recarga solo',
  shield: 'Más escudo, en proporción al que tiene tu nave',
  shieldFlat: 'Más escudo, en puntos. Rinde más en naves con poco escudo',
  shieldRegen: 'El escudo vuelve más rápido cuando dejan de pegarte',
  bigShield: 'Cambia casco por escudo y sales ganando. Va bien con recarga de escudo',
  power: 'Más disparos antes de quedarte sin energía',
  powerRegen: 'La energía vuelve más rápido. Hace falta con armas de mucha cadencia',
  speed: 'Tu nave va más rápido',
  rate: 'Todas las armas disparan más seguido',
  recharge: 'Las armas que tardan 1,4 segundos o más recargan antes'
};
const FAMILY_NAMES = { omni: 'General', kinetic: 'Cinético', energy: 'Energía', corrosive: 'Corrosivo', hull: 'Casco', shield: 'Escudo', power: 'Batería', engine: 'Motor', system: 'Sistemas' };
const FAMILY_COLORS = { omni: '#e8eef6', kinetic: '#ffe08a', energy: '#5cc8ff', corrosive: '#8dff5a', hull: '#5fdc4a', shield: '#7fb0ff', power: '#ffd84a', engine: '#6ff0ff', system: '#d9a0ff' };
const QUIRK_KIND = {
  rapid: 'Ataque', split: 'Ataque', echo: 'Ataque', arc: 'Ataque', glass: 'Ataque', lastStand: 'Ataque', frenzy: 'Ataque',
  leech: 'Defensa', eternal: 'Defensa', mirror: 'Defensa', colossus: 'Defensa', phoenix: 'Defensa',
  reactor: 'Sistemas', lightning: 'Sistemas', magnet: 'Sistemas'
};

// ---------- Ayudas ----------
const cssColor = (color) => `#${color.toString(16).padStart(6, '0')}`;
const slug = (text) => text.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-');
const comma = (value, digits = 1) => String(Number(value.toFixed(digits))).replace('.', ',');
const thousands = (value) => String(Math.round(value)).replace(/\B(?=(\d{3})+$)/g, '.');
const big = (text) => text[0].toUpperCase() + text.slice(1);
const listOf = (items) => (items.length > 1 ? `${items.slice(0, -1).join(', ')} y ${items[items.length - 1]}` : items[0] ?? '');
const { SYSTEMS, DAMAGE_TYPES, CLASSES } = QFWorld;
const typeName = (type) => DAMAGE_TYPES[type]?.name ?? 'Utilidad';
const typeColor = (type) => cssColor(weaponColor({ type }));
function photo(name, alt, size, className = '') {
  const img = node('img', className);
  Object.assign(img, { src: `./quantumfrontier/assets/wiki/${name}.webp`, alt, width: size, height: size, loading: 'lazy', decoding: 'async' });
  return img;
}
const tint = (element, color) => {
  element.style.setProperty('--type', color);
  return element;
};
const typeTag = (type) => tint(node('span', 'tag', typeName(type)), typeColor(type));
const weaponMark = (id) => {
  const mark = tint(node('a', 'mark', weaponIcon(id), WEAPONS[id].name), typeColor(WEAPONS[id].type));
  mark.href = `#arma-${id}`;
  return mark;
};
const named = (picture, name, note, id) => {
  const box = node('div', 'named', picture, node('div', '', node('strong', '', name), node('small', '', note)));
  if (id) box.id = id;
  return box;
};

// ---------- Tablas ----------
// columns: { label, hint, text } (text: se ordena por letra). rows: { group, cells: [[lo que se ve, por qué se ordena]] }
class SortTable {
  constructor(id, columns, rows, start = null) {
    this.root = document.getElementById(id);
    this.rows = rows;
    this.group = null;
    this.sorted = null; // { column, way }
    this.heads = columns.map(({ label, hint, text }, column) => {
      const button = node('button', '', label);
      button.type = 'button';
      if (hint) button.title = hint;
      button.addEventListener('click', () => this.sort(column, this.sorted?.column === column ? -this.sorted.way : text ? 1 : -1));
      const head = node('th', text ? '' : 'num', button);
      head.scope = 'col';
      return head;
    });
    this.columns = columns;
    this.body = node('tbody');
    const table = node('table', '', node('thead', '', node('tr', '', ...this.heads)), this.body);
    this.root.replaceChildren(table);
    if (start) this.sort(...start);
    else this.draw();
  }
  sort(column, way) {
    this.sorted = { column, way };
    this.heads.forEach((head, i) => {
      if (i === column) head.setAttribute('aria-sort', way > 0 ? 'ascending' : 'descending');
      else head.removeAttribute('aria-sort');
    });
    this.draw();
  }
  // Muestra solo un grupo. null: todos
  only(group) {
    this.group = group;
    this.draw();
  }
  draw() {
    const rows = this.rows.filter(({ group }) => !this.group || group === this.group);
    if (this.sorted) {
      const { column, way } = this.sorted;
      const value = ({ cells }) => cells[column][1];
      rows.sort((a, b) => {
        const [x, y] = [value(a), value(b)];
        if (x === null || y === null) return (x === null) - (y === null); // lo que no tiene valor va siempre al final
        return way * (typeof x === 'string' ? x.localeCompare(y, 'es') : x - y);
      });
    }
    this.body.replaceChildren(
      ...rows.map(({ cells }) =>
        node('tr', '', ...cells.map(([content], i) => node(i ? 'td' : 'th', this.columns[i].text ? '' : 'num', ...[content].flat())))
      )
    );
    this.body.querySelectorAll('tr > th').forEach((head) => (head.scope = 'row'));
  }
}
// Botones para ver un solo grupo de una tabla
function chips(id, options, table, all = 'Todos') {
  const buttons = [[null, all], ...options].map(([group, label, color]) => {
    const button = node('button', '', label);
    button.type = 'button';
    if (color) tint(button, color);
    button.setAttribute('aria-pressed', group === null);
    button.addEventListener('click', () => {
      buttons.forEach((other) => other.setAttribute('aria-pressed', other === button));
      table.only(group);
    });
    return button;
  });
  document.getElementById(id).replaceChildren(...buttons);
}
// Un número con una barra detrás, para comparar de un vistazo
const bar = (text, value, most) => {
  const box = node('span', 'bar', text);
  box.style.setProperty('--part', `${Math.round((value / most) * 100)}%`);
  return [box, value];
};

// ---------- Tipos de daño ----------
function showTypes() {
  new SortTable(
    'tipos',
    [{ label: 'Clase de nave', text: true }, { label: 'Es débil a', text: true }, { label: 'Resiste', text: true }],
    Object.values(CLASSES).map(({ name, weak, resists }) => ({
      cells: [
        [name, name],
        [[typeTag(weak), ' +50% de daño'], typeName(weak)],
        [[typeTag(resists), ' -30% de daño'], typeName(resists)]
      ]
    }))
  );
}

// ---------- Naves ----------
function showShips() {
  const ships = Object.keys(SHIP_PERKS);
  document.getElementById('naves-fotos').replaceChildren(
    ...ships.map((type) => {
      const { name, weapon } = SHIPS[type];
      const { role, tip } = SHIP_PERKS[type];
      const text = node('div', '', node('h3', '', name, node('span', '', role)), node('p', '', tip), bonusList(type), node('p', 'first', 'Arma inicial: ', weaponMark(weapon)));
      return node('article', 'ship', photo(`nave-${type}`, `Nave ${name}`, 210), text);
    })
  );
  const most = (key) => Math.max(...ships.map((type) => SHIPS[type][key]));
  new SortTable(
    'naves-tabla',
    [
      { label: 'Nave', text: true },
      { label: 'Casco', hint: 'Vida. Se repara en las zonas seguras' },
      { label: 'Escudo', hint: 'Se recarga cuando dejan de pegarte' },
      { label: 'Casco y escudo' },
      { label: 'Energía', hint: 'Lo que gastan las armas' },
      { label: 'Velocidad' },
      { label: 'Espacios', hint: 'Para artefactos, con el piloto en nivel 40' },
      { label: 'Arma inicial', text: true }
    ],
    ships.map((type) => {
      const { name, health, shield, energy, speed, weapon } = SHIPS[type];
      const { role, slots = 0 } = SHIP_PERKS[type];
      const room = ARTIFACT_SLOTS.length + slots;
      return {
        cells: [
          [named(photo(`nave-${type}`, '', 58), name, role), name],
          bar(thousands(health), health, most('health')),
          bar(shield, shield, most('shield')),
          bar(thousands(health + shield), health + shield, 2000),
          bar(energy, energy, most('energy')),
          bar(`${Math.round(speed * 100)}%`, speed, most('speed')),
          [room, room],
          [weaponMark(weapon), WEAPONS[weapon].name]
        ]
      };
    })
  );
}
// Los bonus de una nave: primero lo que solo hace ella, y al final lo que le resta
function bonusList(type) {
  const { mods, perk, quirk } = SHIP_PERKS[type];
  const own = quirk ? `★ ${quirkText(quirk)}` : perk;
  const rest = Object.entries(mods).sort(([, a], [, b]) => Math.sign(b) - Math.sign(a));
  return node('ul', 'bonus', node('li', 'own', own), ...rest.map(([key, value]) => node('li', value < 0 ? 'cost' : '', modText(key, value))));
}

// ---------- Armas ----------
// Con la nave sin mejoras, si todo pega en un solo blanco y sin contar su clase
function measure({ kind, type, damage = 0, dot = 0, count = 1, cooldown, boomerang, last }) {
  const rate = cooldown ? 60 / cooldown : 60;
  const hits = count * (boomerang ? 2 : 1) * (kind === 'cloud' ? last / CLOUD_EVERY : 1); // el búmeran vuelve, y una nube pega varias veces mientras dura
  // El daño continuo se acumula hasta un tope, distinto para cada tipo
  const stacks = dot ? Math.min(DOT_LIMIT[type], hits * rate * 3) : 0;
  return { rate, hits, shot: hits * (damage + dot), second: hits * rate * damage + (stacks * dot) / 3 };
}
const DOT_LIMIT = { kinetic: 3, energy: 6, corrosive: 10 }; // DOT_STACKS, en world.js
function rateText(cooldown) {
  if (!cooldown) return 'continuo';
  const rate = 60 / cooldown;
  return rate >= 1 ? `${comma(rate)} por s` : `cada ${comma(cooldown / 60)} s`;
}
function sourcesOf(id) {
  const from = [];
  const add = (level, text) => from.push([level, text]);
  if (id === 1) add(0, 'La llevan todas las naves');
  const starter = Object.values(SHIPS).find(({ weapon }) => weapon === id);
  if (starter) add(0, `Inicial de ${starter.name}`);
  if (SHOP_WEAPONS.includes(id)) add(3, 'Tiendas de planetas');
  Object.entries(SYSTEMS).forEach(([key, { name, planets, levels }]) => {
    if (STATION_WEAPONS[key].includes(id)) add(levels[0], `Estación de ${name}`);
    if (STORY_WEAPONS[key]?.includes(id)) add(levels[0], `Historia de ${name}`);
    planets.forEach((planet, i) => planet.boss.reward === id && add(levels[i], `Jefe de ${planet.name}`));
  });
  return from.sort(([a], [b]) => a - b);
}
function showWeapons() {
  const ids = Object.keys(WEAPONS).map(Number);
  const table = new SortTable(
    'armas-tabla',
    [
      { label: 'Arma', text: true },
      { label: 'Daño por segundo', hint: 'Sin mejoras, contra un solo blanco' },
      { label: 'Daño por disparo', hint: 'Si pegan todos los proyectiles, con el daño continuo incluido' },
      { label: 'Tipo', text: true },
      { label: 'Disparos' },
      { label: 'Energía', hint: 'Por disparo. La batería recupera 15 por segundo' },
      { label: 'Área', hint: 'Radio de la explosión. Una nave mide 6' },
      { label: 'Precio' },
      { label: 'Cómo conseguirla', hint: 'Se ordena por el lugar más fácil', text: true }
    ],
    ids.map((id) => {
      const weapon = WEAPONS[id];
      const { name, detail, type, damage, dot, aoe, cooldown, energy, price, ramp } = weapon;
      const { rate, hits, shot, second } = measure(weapon);
      const from = sourcesOf(id);
      const isSold = SHOP_WEAPONS.includes(id) || Object.values(STATION_WEAPONS).some((list) => list.includes(id));
      const cost = price ?? WEAPON_PRICE;
      const parts = [damage, dot && `${dot} en 3 s`].filter(Boolean).join(' + ');
      const isPlain = hits === 1 && !dot;
      return {
        group: type ?? 'tool',
        cells: [
          [named(tint(node('span', 'icon', weaponIcon(id)), typeColor(type)), name, detail, `arma-${id}`), name],
          damage ? [[thousands(second), ...(ramp ? [node('small', '', `hasta ${thousands(second * (1 + ramp * RAMP_MAX))}`)] : [])], second] : ['', null],
          damage ? [[thousands(shot), ...(isPlain ? [] : [node('small', '', hits > 1 ? `${hits} × ${dot ? `(${parts})` : parts}` : parts)])], shot] : ['', null],
          [typeTag(type), typeName(type)],
          [rateText(cooldown), rate],
          [comma(energy), energy],
          aoe ? [aoe, aoe] : ['', null],
          isSold ? [`◆ ${thousands(cost)}`, cost] : ['', null],
          [node('ul', 'from', ...from.map(([, text]) => node('li', '', text))), from[0]?.[0] ?? 999]
        ]
      };
    }),
    [8, 1]
  );
  chips('armas-filtro', [...Object.entries(DAMAGE_TYPES).map(([type, { name }]) => [type, name, typeColor(type)]), ['tool', 'Utilidad', typeColor()]], table, 'Todas');
}

// ---------- Artefactos ----------
function showArtifacts() {
  new SortTable(
    'colores-tabla',
    [
      { label: 'Color', text: true },
      { label: 'Líneas', hint: 'Cuántas cosas mejora a la vez' },
      { label: 'Valor de cada línea' },
      { label: 'Total', hint: 'Sumando todas sus líneas' },
      { label: 'Trae una cualidad ★', hint: 'Los jefes duplican la probabilidad' }
    ],
    RARITY.map(({ name, color }, i) => ({
      cells: [
        [tint(node('span', 'gem', name), cssColor(color)), name],
        [i + 1, i + 1],
        [`${Math.round(LINE_SHARE[i] * 100)}%`, LINE_SHARE[i]],
        [`${Math.round(LINE_SHARE[i] * (i + 1) * 100)}%`, LINE_SHARE[i] * (i + 1)],
        [`${QUIRK_ODDS[i]}%`, QUIRK_ODDS[i]]
      ]
    }))
  );
  const level = document.getElementById('nivel');
  const rowsAt = (at) =>
    Object.entries(MODS).map(([key, { family, name, text, flat, grade }]) => {
      const value = lineValue(key, at);
      const gives = { bigHull: 'del escudo pasa a casco, por 1,5', bigShield: 'del casco pasa a escudo, por 1,5' }[key] ?? text;
      return {
        group: family,
        cells: [
          [named(tint(node('span', 'icon', pathIcon(FAMILY_ICONS[family])), FAMILY_COLORS[family]), name, MOD_NOTES[key]), name],
          [[node('b', '', `${flat ? thousands(value) : Math.round(value)}${flat ? '' : '%'}`), ` ${gives}`], value],
          [FAMILY_NAMES[family], FAMILY_NAMES[family]],
          [grade ? 'Sí' : 'No', grade ? 'Sí' : 'No']
        ]
      };
    });
  const table = new SortTable(
    'mods-tabla',
    [{ label: 'Artefacto', text: true }, { label: 'Qué da', hint: 'Lo máximo de una sola línea en ese nivel' }, { label: 'Familia', text: true }, { label: 'Superior o excepcional', text: true }],
    rowsAt(Number(level.value))
  );
  const show = () => {
    document.getElementById('nivel-valor').textContent = level.value;
    table.rows = rowsAt(Number(level.value));
    table.draw();
  };
  level.addEventListener('input', show);
  show();
  chips('mods-filtro', Object.entries(FAMILY_NAMES).map(([family, name]) => [family, name, FAMILY_COLORS[family]]), table);
  const quirks = new SortTable(
    'cualidades-tabla',
    [{ label: 'Cualidad', text: true }, { label: 'Qué hace', text: true }, { label: 'Sirve para', text: true }, { label: 'Nave que ya la trae', text: true }],
    Object.entries(QUIRKS).map(([id, { name, text }]) => {
      const owner = Object.keys(SHIP_PERKS).find((type) => SHIP_PERKS[type].quirk === id);
      return {
        group: QUIRK_KIND[id],
        cells: [
          [node('strong', 'star', `★ ${name}`), name],
          [node('div', 'wide', big(text)), text],
          [QUIRK_KIND[id], QUIRK_KIND[id]],
          owner ? [named(photo(`nave-${owner}`, '', 34), SHIPS[owner].name, ''), SHIPS[owner].name] : ['', null]
        ]
      };
    })
  );
  chips('cualidades-filtro', ['Ataque', 'Defensa', 'Sistemas'].map((kind) => [kind, kind]), quirks, 'Todas');
}

// ---------- Sistemas y planetas ----------
// En el orden en que se abren
const ROUTE = Object.keys(SYSTEMS).sort((a, b) => SYSTEMS[a].levels[0] - SYSTEMS[b].levels[0] || 0);
function specials({ features = {} }) {
  const { haven, tanker, holes = [] } = features;
  const items = [];
  if (haven) items.push('Refugio');
  if (tanker) items.push(`${tanker.name}, peligro ${tanker.level}`);
  if (holes.length) {
    const blobs = holes.reduce((sum, hole) => sum + hole.blobs, 0);
    const kind = holes.length > 1 ? 'Dos agujeros negros unidos' : holes[0].tide ? 'Agujero negro con marea' : 'Agujero negro';
    items.push(`${kind}, ${blobs} blobs de peligro ${holes[0].level}`);
  }
  return items.length ? items : ['La estación y su patrulla'];
}
function showSystems() {
  new SortTable(
    'sistemas-tabla',
    [
      { label: 'Sistema', text: true },
      { label: 'Peligro', hint: 'Del planeta más fácil al más difícil' },
      { label: 'Planetas' },
      { label: 'Se abre', text: true },
      { label: 'Qué tiene de propio', text: true },
      { label: 'Armas que solo hay aquí' }
    ],
    ROUTE.map((id, order) => {
      const { name, detail, levels, planets, needs, suns } = SYSTEMS[id];
      const [low, high] = [Math.min(...levels), Math.max(...levels)];
      const extras = specials(SYSTEMS[id]);
      const own = EXCLUSIVE_WEAPONS[id];
      const opens = needs.length ? `Al terminar la historia de ${listOf(needs.map((from) => SYSTEMS[from].name))}` : 'Desde el inicio';
      return {
        cells: [
          [named(photo(`sol-${suns[0].kind}`, '', 56, 'sky sun'), name, detail), name],
          [`${low} a ${high}`, low],
          [planets.length, planets.length],
          [node('div', 'wide', opens), String(order)],
          [node('ul', 'from', ...extras.map((text) => node('li', '', text))), extras[0]],
          [node('div', 'marks', ...own.map(weaponMark)), own.length]
        ]
      };
    }),
    [1, 1]
  );
  const story = new Set(SAGA.map(({ planet }) => planet));
  const table = new SortTable(
    'planetas-tabla',
    [
      { label: 'Planeta', text: true },
      { label: 'Sistema', text: true },
      { label: 'Peligro', hint: 'Nivel de sus enemigos' },
      { label: 'Jefe', text: true },
      { label: 'Débil a', hint: 'Qué daño le hace un 50% más al jefe', text: true },
      { label: 'Guardia', hint: 'Naves que hay que derribar para que aparezca el jefe' },
      { label: 'Arma que deja', text: true },
      { label: 'Historia', text: true },
      { label: 'Al aterrizar', text: true }
    ],
    ROUTE.flatMap((id) =>
      SYSTEMS[id].planets.map(({ name, guards, boss }, i) => {
        const level = SYSTEMS[id].levels[i];
        const { shop, workshop } = PLANET_SERVICES[name] ?? {};
        const services = [shop && 'Tienda', workshop && 'Taller'].filter(Boolean).join(' y ');
        const { weak } = CLASSES[boss.cls];
        return {
          group: id,
          cells: [
            [named(photo(`planeta-${slug(name)}`, `Planeta ${name}`, 60, 'sky'), name, PLANET_NOTES[name] ?? ''), name],
            [SYSTEMS[id].name, SYSTEMS[id].name],
            [level, level],
            [named(photo(`jefe-${slug(boss.name)}`, '', 48), boss.name, boss.titan ? 'Superjefe' : `Clase ${CLASSES[boss.cls].name}`), boss.name],
            [typeTag(weak), typeName(weak)],
            [guards.length, guards.length],
            [weaponMark(boss.reward), WEAPONS[boss.reward].name],
            [story.has(name) ? 'Sí' : 'Opcional', story.has(name) ? 'Sí' : 'Opcional'],
            [services, services || null]
          ]
        };
      })
    ),
    [2, 1]
  );
  chips('planetas-filtro', ROUTE.map((id) => [id, SYSTEMS[id].name]), table);
}

showTypes();
showShips();
showWeapons();
showArtifacts();
showSystems();
// Un enlace a un arma la busca aunque el filtro la haya escondido
document.addEventListener('click', (e) => {
  const link = e.target.closest?.('a.mark');
  if (link && !document.querySelector(link.getAttribute('href'))) document.querySelector('#armas-filtro button').click();
});
