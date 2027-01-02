# Publicar en tu cuenta de Cloudflare

Cada persona usa su propia cuenta. Un solo proyecto publica todo: las páginas, las salas, el chat y los grupos. El plan gratis alcanza
para empezar y no pide tarjeta.

## Desde el panel, sin terminal

1. Tener una cuenta en [GitHub](https://github.com) y otra en [Cloudflare](https://dash.cloudflare.com).
2. Subir esta carpeta a un repositorio propio de GitHub.
3. En Cloudflare, **Workers & Pages**, **Create application**, **Import a repository**. Autorizar GitHub y elegir el repositorio.
4. Completar:
   - Nombre del proyecto: `protoframe`. Para usar otro, cambiar también `name` en `wrangler.jsonc`: tienen que ser iguales.
   - Build command: vacío.
   - Deploy command: `npx wrangler deploy` (es el que viene puesto).
   - Root directory, en Advanced settings: la carpeta donde está `wrangler.jsonc`. Si está en la raíz del repositorio, se deja como está.
5. **Save and Deploy**. Al terminar muestra la dirección, terminada en `.workers.dev`. Ahí están la portada, los juegos y el editor.
6. Probarlo: entrar a un juego desde dos dispositivos, **Jugar con otros**, **Partida rápida**. Si el botón no aparece, abrir
   `/api/status` en esa dirección: tiene que contestar `"protoframe":1`.

Desde entonces, cada cambio que se suba a GitHub se publica solo. Publicar corta las partidas en curso.

### Un botón para que otros lo publiquen

Con el repositorio público, este botón en su página de GitHub crea una copia en la cuenta de quien lo toca y la publica en su Cloudflare:

```md
[![Deploy to Cloudflare](https://deploy.workers.cloudflare.com/button)](https://deploy.workers.cloudflare.com/?url=https://github.com/USUARIO/REPOSITORIO)
```

Si protoframe está en una subcarpeta, la dirección termina en `/tree/main/protoframe`.

## Opciones

| Qué | Dónde |
|---|---|
| Moderar el chat | En el proyecto, **Settings**, **Variables and Secrets**, agregar el secreto `ADMIN_PASSWORD`, de 12 caracteres o más. Después, en el chat, escribir `/admin` y la clave: al tocar un nombre aparecen Borrar y Callar |
| La página está en otro lado (GitHub Pages, tu web) | En `public/config.js`, poner la dirección del servidor. En `wrangler.jsonc`, agregar esa web en `ALLOWED_ORIGINS` |
| Dominio propio | En el proyecto, **Settings**, **Domains & Routes** |
| Un juego sin parte en línea | En su ficha, `features: { online: false }` |

## Cuánto alcanza gratis

Valores del plan gratis consultados en enero de 2027. Pueden cambiar: [Durable Objects](https://developers.cloudflare.com/durable-objects/platform/pricing/)
y [archivos estáticos](https://developers.cloudflare.com/workers/static-assets/billing-and-limitations/).

- **Abrir las páginas y jugar solo no gasta nada.** Los archivos estáticos son gratis y sin límite, y la partida corre en el navegador.
- **Salas abiertas:** 13.000 GB-s por día. Con 128 MB por sala son unas 28 horas de sala diarias, entre todas. Una sala gasta lo mismo con una persona que con seis.
- **Solicitudes:** 100.000 por día. Veinte mensajes que llegan al servidor cuentan como una, y los que salen no se cobran. Quien maneja
  una pieza manda hasta 10 mensajes por segundo; quien da órdenes, muchos menos.
- El cupo es de toda la cuenta: si hay otros proyectos en ella, lo comparten.

Se renueva a las 00:00 UTC (21:00 en Argentina). Si se termina, el juego lo dice, muestra la hora en que vuelve y se puede seguir jugando solo.

Para cuidarlo, el servidor ya hace esto:

- La sala se apaga cuando no queda nadie, y a los 3 minutos saca a quien no toca nada.
- El chat duerme mientras nadie escribe.
- Solo se manda lo que cambió.

## Seguridad

- La partida corre en el servidor: cada navegador manda órdenes, no resultados. Nadie puede darse vida o recursos cambiando su copia.
- Con niebla, a cada equipo le llega solo lo que ve.
- El nombre del chat queda atado a una clave guardada en el navegador. El servidor guarda solo su resumen.
- En las partidas contra la máquina en el navegador sí se puede hacer trampa: las marcas de ahí no prueban nada.

## Probarlo en la computadora

Es opcional y necesita [Node](https://nodejs.org). En esta carpeta: `npm install` y `npm run dev`. Abre en `http://localhost:8787`.
