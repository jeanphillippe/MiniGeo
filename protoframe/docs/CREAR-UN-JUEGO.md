# Crear un juego

Un juego es un archivo, `game.js`, con su ficha: qué piezas hay, qué hacen y cómo se gana. Lo que no se escribe toma su valor de fábrica.
Todos esos valores, con una explicación corta, están en `public/frame/rules/game.js`.

## Los pasos

1. Armarlo en el editor y bajar `game.js`, o copiar `public/games/plantilla`.
2. Guardarlo en `public/games/mi-juego/game.js`, con `id: 'mi-juego'`. El `id` y la carpeta se llaman igual: minúsculas, sin espacios ni acentos.
3. Agregarlo en `public/games/index.js`:

   ```js
   import miJuego from './mi-juego/game.js';
   export default [miJuego, feudo, choque, campamento];
   ```

4. Abrir `play.html?game=mi-juego`. Si la ficha tiene un error, la página dice cuál y dónde.

Para sacar los de muestra, alcanza con quitarlos de esa lista y borrar sus carpetas.

Con `&debug` en la dirección se ven los cuadros por segundo, las piezas y lo que baja de la red.

## Las medidas

- El piso es una grilla. Una casilla mide 1. El centro del mapa es 0, 0; x va a la derecha y z hacia abajo.
- Las velocidades son casillas por segundo, y los tiempos, segundos.
- Los nombres internos (`lancero`, `arco`) son cortos y sin acentos. Lo que ve la gente va en `name`.

## Qué tipo de juego es

`controls` dice cómo se maneja y `systems`, qué reglas usa. Se ejecutan en el orden en que se escriben.

| Tipo | controls | systems |
|---|---|---|
| Estrategia | `command` | orders, combat, economy, building, rivals, goal |
| Acción por oleadas | `pilot` | pilot, orders, combat, waves, pickups, growth, rivals, goal |
| Autos de choque | `pilot` | pilot, crash, pickups, rivals, goal |
| Tiros por equipos | `pilot` | pilot, combat, pickups, rivals, goal, con `players: { sides: 'teams' }` |
| Defender una base | `command` | orders, combat, economy, building, waves, goal |

`orders` hace falta siempre que haya oleadas: es lo que mueve a los enemigos.

## Piezas

Todo lo que está en el mapa es una pieza: una persona, un castillo, un árbol, un objeto.

```js
units: {
  lancero: {
    name: 'Lancero', about: 'Pega el doble a los caballeros.', model: 'lancero',
    size: 0.34,            // radio. Un edificio lleva [ancho, fondo]
    hp: 70, speed: 2.5, sight: 9, weapon: 'lanza',
    cost: { comida: 40, madera: 20 }, time: 11, space: 1, tags: ['a pie']
  },
  castillo: { size: [4, 4], hp: 1300, vital: true, trains: ['campesino'], stores: ['comida'], houses: 6 },
  roble: { solid: true, hp: 0, gives: 'madera', amount: 110 },   // hp 0: irrompible
  botiquin: { hp: 0, size: 0.3, move: 'float', pickup: { heal: 40 } }
}
```

- `vital`: perder todas las que tengan esto es perder.
- `trains` (qué fabrica) acepta piezas y mejoras. `makes` es qué sabe construir un trabajador.
- `drops: [['botiquin', 0.1]]`: qué deja al caer y con qué probabilidad.
- `light: { color: '#ffb060', reach: 12 }`: ilumina. Con `beam: true`, hacia adelante.
- `car: { turn: 2.7, grip: 3.4 }`: se maneja como un auto. `dash: { times: 1.6, secs: 1, every: 5 }` le da turbo.

## Armas

```js
weapons: {
  arco: { damage: 7, range: 6, every: 1.3, speed: 13, homing: true, bonus: { lancero: 1.5 } },
  espada: { damage: 9, range: 0.5, every: 1 },           // sin speed, pega al instante
  bomba: { damage: 40, range: 9, every: 3, speed: 9, area: 2.5 }   // daño en área
}
```

`count` y `spread` hacen un abanico, `pierce` atraviesa, `push` empuja, `slow: 0.5` frena a la mitad. Con `auto: true`, el arma de un piloto
dispara sola.

## Modelos

Una lista de figuras. Adelante es +z, arriba es +y, y +x queda a la izquierda de la pieza.

```js
models: {
  robot: [
    { shape: 'soft', size: [0.8, 0.9, 0.6], at: [0, 0.6, 0], color: 'team' },          // el color de cada jugador
    { shape: 'ball', size: [0.15, 0.15, 0.1], at: [0.18, 0.9, 0.3], color: '#fff3a0', glow: true, twin: true }
  ]
}
```

- Figuras: `box`, `soft`, `ball`, `half`, `cylinder`, `cone`, `pyramid`, `roof`, `ring`, `rock`.
- `turn` va en grados, `twin` la repite en espejo, `glow` brilla en la oscuridad.
- También sirve un archivo: `auto: { file: './games/mi-juego/auto.glb', scale: 1 }`. Un material llamado `team` toma el color del equipo.
  Las animaciones del archivo no se usan.

## Primera persona

`camera: { view: 'inside', switch: true }` empieza adentro y deja cambiar con V. En `camera.inside`:

- `height` y `back`: dónde están los ojos. `fov`: cuánto se ve. `drive`: `'vehicle'` o `'walk'`.
- `cabin`: el modelo que se ve alrededor, con los ojos en 0, 0, 0. Sin cabina se ve el frente de la pieza.
- Una figura de la cabina con `part: 'wheel'` gira con el volante, con `part: 'gun'` apunta, y con `shape: 'radar', part: 'radar'` muestra el mapa.

## Mapa

```js
map: {
  size: [60, 44], seed: 8,
  ground: { style: 'sand', color: '#b98d5c', accent: '#9a7046' },   // plain, grass, soil, sand, snow, wood, grid
  water: [[0, 0, 6]],                                // x, z, radio
  starts: [[-24, -16], [24, 16]],
  place: [['tambor', 5, 3]],                         // puesto a mano
  scatter: { roble: { count: 120, clumps: 6, clear: 13 } },   // al azar, en 6 montes, lejos de los inicios
  items: [['llave', 0, 9, 18]],                      // un objeto que vuelve a los 18 segundos
  decor: { pasto: 800 }                              // solo se ve
}
```

Con más de un inicio, lo que va al azar se copia girado para que nadie tenga ventaja.

## Reglas propias

Cuando la ficha no alcanza, se agrega una regla. Tiene la misma forma que las del motor:

```js
const marea = {
  id: 'marea',
  start(world) {},
  step(world) {                                 // en cada paso
    if (!world.every(1)) return;                // una vez por segundo
    for (const piece of world.pieces.values()) if (piece.x > 20) world.hurt(piece, 5);
  },
  commands: { saltar(world, player) {} },       // lo que puede pedir un jugador: host.send('saltar')
  on: { killed(world, piece, by) {} }
};
export default { /* ... */ rules: [marea] };
```

El ejemplo completo es el fogón, en `public/games/campamento/game.js`. Dos cuidados:

- Corre también en el servidor: nada de `document`, `window` ni imágenes.
- Lo que llega en `commands` lo manda el navegador de otra persona. Hay que revisar cada dato antes de usarlo.

Para efectos y sonidos propios está `onEvent(session, nombre, x, z, datos)`, que corre solo en el navegador. Para cambiar la interfaz,
`css: './games/mi-juego/estilo.css'`.

## Lo que no hace

- Pisos con altura: los mapas son planos, aunque se ven en 3D.
- Puertas: una muralla frena también a los propios.
- Guardar una partida a medias. Se guardan el nombre, las marcas y las preferencias.
- Más de unas 600 piezas a la vez.
