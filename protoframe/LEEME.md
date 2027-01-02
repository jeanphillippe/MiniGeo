# protoframe

Una base para hacer juegos web de distinto tipo. Trae el motor, un editor para armar un juego sin programar, tres juegos de muestra
y el servidor para jugar con otros, que cada persona publica gratis en su propia cuenta de Cloudflare.

No hace falta Node ni compilar nada: son archivos HTML, CSS y JavaScript.

## Empezar

| Quiero | Cómo |
|---|---|
| Probar los juegos | Abrir `public/index.html` desde una web (GitHub Pages sirve). Con doble clic no anda: el navegador no deja cargar módulos desde un archivo suelto |
| Armar uno sin programar | En la portada, **Armar un juego**. Se ve andando al lado mientras lo cambias |
| Hacerlo escribiendo | Copiar `public/games/plantilla`. La guía es [docs/CREAR-UN-JUEGO.md](docs/CREAR-UN-JUEGO.md) |
| Publicarlo con salas, chat y grupos | [docs/CLOUDFLARE.md](docs/CLOUDFLARE.md), sin terminal |

## Los juegos de muestra

| Juego | Tipo | Qué muestra |
|---|---|---|
| **Feudo** | Estrategia medieval, tipo Age of Empires | Recursos, edificios, unidades, mejoras, niebla y rivales automáticos |
| **Chapa y pintura** | Autos de choque en primera persona | Cabina, manejo con derrape, turbo, choques, todos contra todos |
| **Noche de campamento** | Oleadas, todos juntos | Luces en la oscuridad, mejoras a elegir, jefe y una regla propia |
| **Plantilla** | Lo mínimo | Para copiar |

## Qué trae el motor

- Dos formas de jugar: manejar una pieza o dar órdenes a muchas. Desde afuera o en primera persona, y se puede cambiar en plena partida.
- Reglas que se combinan: pelear, chocar, juntar recursos, construir, oleadas, objetos, crecer, automáticos y final.
- Modelos hechos con figuras simples, o archivos `.glb`. Pisos, luces, efectos, sonidos y música, todo hecho por código.
- Teclado y mouse, o pulgares en el celular. Se instala en la pantalla de inicio y se juega sin conexión.
- En línea: partida rápida, salas con código, equipos parejos, automáticos que completan lugares, volver después de un corte, chat, grupos
  y aviso cuando se termina el cupo gratis.

## Carpetas

```
public/            lo que se ve. Cloudflare lo entrega sin gastar cupo
  games/           los juegos, uno por carpeta, y la lista (index.js)
  frame/           el motor
    rules/         la simulación. No dibuja: corre igual en el navegador y en el servidor
    view/          dibujo        input/   mandos        sound/   sonido y música
    net/           conexión      ui/      pantallas     vendor/  three.js
  editor/          el editor
  config.js        dónde está el servidor
server/            el servidor: salas (room.js), chat y grupos (hub.js)
wrangler.jsonc     cómo lo publica Cloudflare
```

## Tres reglas para que siga siendo una base

1. En `frame` no se nombra ningún juego. Lo propio de un juego va en su carpeta.
2. Algo pasa a `frame` cuando lo usan dos juegos.
3. Nada de `frame/rules` toca la página ni usa `three`: tiene que poder correr en el servidor.

## Lo que usa de otros

[three.js](https://threejs.org) (licencia MIT) y la letra Barlow (SIL Open Font License). Las licencias están junto a los archivos.
