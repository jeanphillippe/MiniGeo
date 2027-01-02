/*
 * Qué muestra el editor de cada parte de la ficha. Cada campo: [dirección, tipo, nombre, ayuda, opciones].
 * Tipos: text, area, lines, number, range, color, colors, select, check, pair, table, list, chips. Lo que no está aquí se cambia en la solapa Ficha.
 */
import { SHAPES } from '../frame/view/models.js';

const SOUNDS = [['shot', 'Disparo'], ['pop', 'Corcho'], ['bow', 'Arco'], ['swish', 'Pasada'], ['thump', 'Golpe seco'], ['bell', 'Campana'], ['hit', 'Golpe']];
export const TABS = [
  ['game', 'Juego'], ['rules', 'Reglas'], ['units', 'Piezas'], ['weapons', 'Armas'], ['upgrades', 'Mejoras'], ['map', 'Mapa'], ['models', 'Modelos'], ['code', 'Ficha']
];
export const SYSTEMS = [
  ['pilot', 'Manejar una pieza', 'Cada jugador mueve una'], ['orders', 'Obedecer órdenes', 'Ir, atacar, seguir. También lo usan los enemigos de las olas'], ['combat', 'Pelear', 'Armas, proyectiles y explosiones'],
  ['crash', 'Chocar', 'Las piezas manejadas se dañan al golpearse'], ['economy', 'Juntar recursos', 'Árboles, rocas, granjas y depósitos'], ['building', 'Construir y fabricar', 'Edificios, entrenar piezas, investigar'],
  ['waves', 'Oleadas', 'Enemigos cada vez más duros'], ['pickups', 'Objetos del piso', 'Lo que se levanta al pasar'], ['growth', 'Crecer', 'Experiencia y mejoras a elegir'],
  ['rivals', 'Automáticos', 'Juegan en los lugares vacíos'], ['goal', 'Final', 'Cuándo termina y quién gana']
];
export const SECTIONS = {
  game: [
    ['Presentación', [
      ['about', 'area', 'De qué se trata'],
      ['how', 'lines', 'Cómo se juega', 'Una frase por renglón']
    ]],
    ['Colores', [
      ['look.accent', 'color', 'Botones y detalles'], ['look.ink', 'color', 'Textos y fondos oscuros'], ['look.paper', 'color', 'Paneles'],
      ['look.sky', 'color', 'Cielo'], ['look.sun', 'color', 'Luz'], ['look.shade', 'color', 'Sombras'],
      ['look.light', 'range', 'Cuánta luz', 'Cerca de 0,3 es de noche', [0.1, 1.6, 0.05]], ['look.hour', 'range', 'Altura del sol', '', [0.05, 1, 0.05]],
      ['look.team', 'colors', 'Equipos o jugadores']
    ]],
    ['Música', [
      ['music.mood', 'select', 'Ánimo', '', [['alegre', 'Alegre'], ['mayor', 'Luminosa'], ['dorica', 'Aventura'], ['blues', 'Blues'], ['menor', 'Seria'], ['triste', 'Triste'], ['oscuro', 'Oscura']]],
      ['music.color', 'select', 'Instrumento', '', [['cuerda', 'Cuerda'], ['bronce', 'Bronce'], ['juguete', 'Cajita de música'], ['aire', 'Aire']]],
      ['music.tempo', 'range', 'Velocidad', '', [60, 170, 2]], ['music.root', 'range', 'Nota grave', 'Más a la izquierda, más profunda', [36, 60, 1]]
    ]],
    ['Qué incluye', [
      ['features.online', 'check', 'Jugar en línea'], ['features.chat', 'check', 'Chat y grupos'], ['features.sound', 'check', 'Sonido'], ['features.install', 'check', 'Instalar en el celular']
    ]]
  ],
  rules: [
    ['Cómo se juega', [
      ['controls', 'select', 'Mandos', '', [['pilot', 'Manejar una pieza'], ['command', 'Dar órdenes a muchas']]],
      ['systems', 'chips', 'Reglas que usa', '', SYSTEMS]
    ]],
    ['Cámara', [
      ['camera.view', 'select', 'Vista al empezar', '', [['outside', 'Desde afuera'], ['inside', 'En primera persona']]], ['camera.switch', 'check', 'Dejar cambiar de vista'],
      ['camera.distance', 'range', 'Distancia', '', [8, 60, 1]], ['camera.angle', 'range', 'Inclinación', '90 es desde arriba', [25, 85, 1]],
      ['camera.inside.drive', 'select', 'En primera persona', '', [['vehicle', 'Como un vehículo'], ['walk', 'Caminando']]], ['camera.inside.height', 'range', 'Altura de los ojos', '', [0.3, 4, 0.05]],
      ['camera.inside.back', 'range', 'Cuánto más atrás', '', [0, 3, 0.05]], ['camera.inside.fov', 'range', 'Amplitud', '', [50, 100, 1]], ['camera.inside.cabin', 'select', 'Cabina', 'El modelo que se ve alrededor', 'models?']
    ]],
    ['Jugadores', [
      ['players.max', 'number', 'Máximo por partida', '', [1, 12]], ['players.sides', 'select', 'Bandos', '', [['coop', 'Todos juntos'], ['teams', 'Dos equipos'], ['all', 'Todos contra todos']]],
      ['players.unit', 'select', 'Pieza que manejan', '', 'units?'], ['players.lives', 'number', 'Vidas', '0 es sin límite', [0, 99]], ['players.respawn', 'number', 'Segundos para volver', '', [0, 60]],
      ['players.bots', 'number', 'Automáticos al jugar solo', '', [0, 11]], ['players.fill', 'check', 'Completar con automáticos en línea'], ['players.wait', 'number', 'Segundos de espera en la sala', '', [5, 300]],
      ['players.start', 'select', 'En línea', '', [['lobby', 'Con sala de espera'], ['open', 'Entrar y salir cuando sea']]], ['players.fog', 'check', 'Niebla: solo se ve lo cercano'],
      ['players.room', 'number', 'Tope de piezas', '0 es sin tope', [0, 200]], ['players.reach', 'number', 'Desde dónde se levantan objetos', 'En casillas', [0, 10, 0.1]],
      ['players.camp', 'table', 'Con qué empieza cada uno', '', { key: 'units', values: ['cuántos'] }], ['players.around', 'table', 'Qué hay cerca al empezar', '', { key: 'units', values: ['cuántos', 'a qué distancia'] }],
      ['players.resources', 'table', 'Recursos al empezar', '', { key: 'resources', values: ['cuánto'] }]
    ]],
    ['Final', [
      ['goal.type', 'select', 'Termina cuando', '', [['none', 'Nunca'], ['last', 'Queda un solo bando con algo vital'], ['survive', 'Se aguantan las olas'], ['score', 'Alguien llega a los puntos'], ['time', 'Se cumple el tiempo']]],
      ['goal.waves', 'number', 'Olas a aguantar', '0 es hasta caer', [0, 100]], ['goal.to', 'number', 'Puntos para ganar', '', [1, 1000]], ['goal.minutes', 'number', 'Minutos', '0 es sin límite', [0, 120, 0.5]]
    ]],
    ['Oleadas', [
      ['waves.units', 'table', 'Quiénes vienen', '', { key: 'units', values: ['desde la ola', 'peso'] }],
      ['waves.size', 'number', 'Cuántos en la primera', '', [1, 200]], ['waves.grow', 'range', 'Cuántos más en cada una', '1,2 es 20% más', [1, 2, 0.01]], ['waves.tough', 'range', 'Cuánto más aguantan', '', [1, 1.5, 0.01]],
      ['waves.first', 'number', 'Segundos hasta la primera', '', [0, 120]], ['waves.rest', 'number', 'Segundos entre olas', '', [0, 120]], ['waves.most', 'number', 'Máximo a la vez', '', [5, 200]],
      ['waves.boss.unit', 'select', 'Jefe', '', 'units?'], ['waves.boss.every', 'number', 'Jefe cada cuántas olas', '', [1, 50]]
    ]],
    ['Choques', [
      ['crash.from', 'range', 'Velocidad desde la que duele', '', [0, 15, 0.5]], ['crash.harm', 'range', 'Cuánto duele', '', [0, 20, 0.5]], ['crash.nose', 'range', 'Daño a quien pega de frente', '1 es igual para los dos', [0, 1, 0.05]], ['crash.bounce', 'range', 'Rebote', '', [0, 2, 0.05]]
    ]],
    ['Crecer', [['growth.first', 'number', 'Experiencia para el nivel 2', '', [1, 1000]], ['growth.grow', 'range', 'Cuánta más en cada nivel', '', [1, 2, 0.01]], ['growth.choices', 'number', 'Mejoras para elegir', '', [1, 5]]]],
    ['Automáticos que dan órdenes', [
      ['bot.plan', 'list', 'Qué construyen, en orden', '', 'units'], ['bot.army', 'table', 'Qué entrenan', '', { key: 'units', values: ['peso'] }], ['bot.workers', 'number', 'Cuántos trabajadores', '', [1, 60]],
      ['bot.attack', 'number', 'Cuántos juntan para atacar', '', [1, 60]], ['bot.peace', 'number', 'Minutos sin que ataquen', '', [0, 60, 0.5]]
    ]],
    ['Recursos', [['resources', 'resources', 'Recursos del juego', 'Lo que se junta y se gasta']]]
  ],
  units: [
    ['', [['name', 'text', 'Nombre'], ['about', 'text', 'Descripción'], ['model', 'select', 'Modelo', '', 'models']]],
    ['Cuerpo', [
      ['size', 'size', 'Tamaño', 'Una persona: radio. Un edificio: ancho y fondo'], ['hp', 'number', 'Vida', '0 es irrompible', [0, 100000]], ['armor', 'number', 'Protección', 'Se resta a cada golpe', [0, 100]], ['speed', 'number', 'Velocidad', 'Casillas por segundo', [0, 40, 0.1]],
      ['sight', 'number', 'Hasta dónde ve', '', [0, 40]], ['move', 'select', 'Cómo se mueve', '', [['hop', 'A saltitos'], ['roll', 'Rodando'], ['float', 'Flotando'], ['none', 'Quieta']]], ['weapon', 'select', 'Arma', '', 'weapons?'], ['tags', 'words', 'Marcas', 'Para que un arma le pegue más. Separadas por coma'],
      ['vital', 'check', 'Perderla es perder'], ['solid', 'check', 'No se puede atravesar']
    ]],
    ['Luz', [['light.color', 'color?', 'Color'], ['light.reach', 'number', 'Hasta dónde alumbra', '', [0, 40]], ['light.height', 'number', 'A qué altura', '', [0, 10, 0.1]], ['light.beam', 'check', 'Hacia adelante, como una linterna'], ['light.flicker', 'range', 'Parpadeo', '', [0, 0.6, 0.02]]]],
    ['Auto', [['car.turn', 'number', 'Cuánto dobla', 'Con un número aquí, se maneja como un auto', [0, 8, 0.1]], ['car.grip', 'number', 'Agarre', 'Menos es más derrape', [0, 12, 0.1]], ['accel', 'number', 'Aceleración', '', [0.2, 30, 0.1]], ['dash.times', 'number', 'Turbo: cuántas veces más rápido', '', [0, 5, 0.05]], ['dash.secs', 'number', 'Turbo: cuántos segundos', '', [0, 10, 0.1]], ['dash.every', 'number', 'Turbo: cada cuántos segundos', '', [0, 60]]]],
    ['Costo', [['cost', 'table', 'Cuánto cuesta', '', { key: 'resources', values: ['cuánto'] }], ['time', 'number', 'Segundos en hacerse', '', [0, 600]], ['space', 'number', 'Lugar que ocupa', '', [0, 50]], ['houses', 'number', 'Lugar que da', '', [0, 200]]]],
    ['Trabajo', [
      ['trains', 'list', 'Qué fabrica', 'Piezas o mejoras', 'units+upgrades'], ['stores', 'list', 'Qué guarda', '', 'resources'], ['gives', 'select', 'Recurso que da', '', 'resources?'], ['amount', 'number', 'Cuánto tiene', '0 no se acaba', [0, 100000]], ['workers', 'number', 'Cuántos la trabajan', '0 es sin límite', [0, 50]],
      ['gathers', 'table', 'Qué junta', '', { key: 'resources', values: ['por segundo'] }], ['carries', 'number', 'Cuánto carga', '', [1, 1000]], ['builds', 'number', 'Velocidad para construir', '0 es que no construye', [0, 20, 0.1]], ['makes', 'list', 'Qué construye', '', 'units']
    ]],
    ['Al caer y al levantarla', [['drops', 'pairs', 'Qué deja', '', { key: 'units', values: ['probabilidad, de 0 a 1'] }], ['points', 'number', 'Puntos', '', [0, 1000]], ['pickup', 'table', 'Qué da al levantarla', 'xp, heal, points o un recurso', { key: 'pickup', values: ['cuánto'] }]]]
  ],
  weapons: [
    ['', [['name', 'text', 'Nombre']]],
    ['Golpe', [
      ['damage', 'number', 'Daño', '', [0, 10000]], ['range', 'number', 'Alcance', 'En casillas', [0, 60, 0.1]], ['every', 'number', 'Segundos entre golpes', '', [0.05, 60, 0.05]], ['area', 'number', 'Radio de la explosión', '0 pega a uno solo', [0, 20, 0.1]], ['push', 'number', 'Empujón', '', [0, 20, 0.1]], ['slow', 'range', 'Frena', '0 no frena; 0,5 a la mitad', [0, 1, 0.05]],
      ['auto', 'check', 'Dispara sola', 'En manos de un piloto'], ['bonus', 'table', 'Pega más a', 'Marca y cuántas veces', { key: 'tags', values: ['veces'] }]
    ]],
    ['Proyectil', [
      ['speed', 'number', 'Velocidad', '0 pega al instante', [0, 80, 0.5]], ['homing', 'check', 'Persigue'], ['count', 'number', 'Cuántos', '', [1, 30]], ['spread', 'range', 'Abanico', '', [0, 1.5, 0.02]], ['pierce', 'number', 'A cuántos atraviesa', '', [0, 50]], ['size', 'range', 'Tamaño', '', [0.03, 1, 0.01]], ['color', 'color', 'Color'], ['sound', 'select', 'Sonido', '', SOUNDS]
    ]]
  ],
  upgrades: [
    ['', [
      ['name', 'text', 'Nombre'], ['about', 'text', 'Qué hace, para quien juega'],
      ['stat', 'select', 'Qué cambia', '', [['', 'Nada'], ['damage', 'Daño'], ['hp', 'Vida'], ['speed', 'Velocidad'], ['rate', 'Cadencia'], ['range', 'Alcance'], ['area', 'Explosión'], ['count', 'Cantidad de tiros'], ['pierce', 'Atravesar'], ['armor', 'Protección'], ['gather', 'Juntar'], ['carries', 'Cargar'], ['build', 'Construir'], ['train', 'Entrenar'], ['reach', 'Levantar objetos']]],
      ['times', 'number', 'Por cuánto lo multiplica', '1,2 es 20% más', [0.1, 10, 0.01]], ['plus', 'number', 'Cuánto le suma', 'Solo cantidad de tiros, atravesar y protección', [0, 100]], ['weapon', 'select', 'O da un arma', '', 'weapons?'], ['heal', 'range', 'O cura', 'Parte de la vida', [0, 1, 0.05]],
      ['max', 'number', 'Cuántas veces se puede', '', [1, 99]], ['weight', 'range', 'Qué tan seguido sale', '', [0, 3, 0.1]], ['cost', 'table', 'Cuánto cuesta investigarla', '', { key: 'resources', values: ['cuánto'] }], ['time', 'number', 'Segundos en investigarse', '', [0, 600]]
    ]]
  ],
  map: [
    ['Terreno', [
      ['map.size', 'pair', 'Ancho y fondo', 'Números pares, de 16 a 200'], ['map.seed', 'number', 'Semilla', 'Otro número, otro reparto', [1, 99999]], ['map.ground.style', 'select', 'Piso', '', [['plain', 'Liso'], ['grass', 'Pasto'], ['soil', 'Tierra arada'], ['sand', 'Arena'], ['snow', 'Nieve'], ['wood', 'Tablas'], ['grid', 'Cuadrícula']]],
      ['map.ground.color', 'color', 'Color'], ['map.ground.accent', 'color', 'Segundo color'], ['map.ground.border.height', 'range', 'Alto del borde', '', [0, 4, 0.05]]
    ]],
    ['Repartido al azar', [['map.scatter', 'scatter', 'Piezas', 'Con montes, se juntan en grupos'], ['map.decor', 'table', 'Adornos', 'No se chocan ni se tocan', { key: 'units', values: ['cuántos'] }]]]
  ]
};
export { SHAPES };
