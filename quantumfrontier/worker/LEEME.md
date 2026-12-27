# Cooperativo de Quantum Frontier

Hasta completar el paso 7 el juego funciona en modo solo y no se conecta a ningún servidor.

## Publicarlo desde el panel de Cloudflare, sin terminal

Cloudflare toma los archivos del repositorio de GitHub y publica solo. Se usa GitHub porque el Worker necesita un
Durable Object, y esa configuración se lee de `wrangler.jsonc`.

1. Subir a GitHub la carpeta `quantumfrontier` completa, con `worker` y `assets` (el Worker usa `assets/world.js`).
2. Entrar a dash.cloudflare.com con la cuenta de MiniGeo y abrir **Workers & Pages**.
3. **Create application**, después **Get started** junto a **Import a repository**.
4. Autorizar GitHub si lo pide y elegir el repositorio de MiniGeo.
5. Completar así:
   - Nombre del proyecto: `quantumfrontier-multiplayer` (tiene que ser exactamente ese)
   - Build command: vacío
   - Deploy command: `npx wrangler deploy` (es el que viene puesto)
   - Path o Root directory, en Advanced settings: `quantumfrontier/worker`
6. **Save and Deploy**. Al terminar, el panel muestra la dirección, terminada en `.workers.dev`.
7. En `quantumfrontier/assets/quantumfrontier.js`, dentro de `CONFIG.net`, poner esa dirección en `url`, empezando
   con `wss://` en lugar de `https://`. Subir el archivo.
8. Abrir el juego en dos dispositivos con redes distintas. El contador debe decir "Jugadores: 2".

Desde ahí, cada cambio que se suba a GitHub se publica solo.

Para jugar en una sala aparte: `quantumfrontier.html?room=amigos`.

## Qué se comparte

- Cada sistema solar es un espacio aparte: se ven los jugadores que están en el mismo sistema y la misma sala.
- Naves, disparos, planetas, enemigos y jefes. La vida de los enemigos la controla el servidor.
- Cada jugador que dañó a un enemigo recibe su propia chatarra y puntaje. El jefe suma 60% de vida por jugador extra.
- El progreso (chatarra, mejoras, armas) se guarda en el navegador de cada uno.
- Aliados, drones, minas, nubes, rayos y teletransportes los ve solo quien los usa, pero el daño cuenta para todos.
- Hasta 12 jugadores por sala y sistema. Si se llena, el juego prueba con la siguiente.
