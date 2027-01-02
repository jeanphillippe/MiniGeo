/*
 * El servidor de protoframe. Se publica en la cuenta de Cloudflare de quien hace el juego y sirve para todos los juegos de public/games.
 * Las páginas las entrega Cloudflare directo, sin pasar por aquí y sin gastar cupo. Aquí solo llega /api:
 *   /api/status  si hay servidor y si queda cupo
 *   /api/match   a qué sala ir (Hub)
 *   /api/room    WebSocket de una partida (Room)
 *   /api/chat    WebSocket del chat y los grupos (Hub)
 */
import { ids } from './games.js';
import { CLOSE, isQuota, refuse } from './tools.js';
export { Room } from './room.js';
export { Hub } from './hub.js';

const hubOf = (env) => env.HUB.get(env.HUB.idFromName('hub'));

// Desde qué páginas se puede usar: la propia siempre, y las de ALLOWED_ORIGINS
function isAllowed(request, env) {
  const origin = request.headers.get('Origin');
  if (!origin) return request.headers.get('Upgrade') !== 'websocket';
  if (origin === new URL(request.url).origin) return true;
  return (env.ALLOWED_ORIGINS ?? '').split(',').map((item) => item.trim()).includes(origin);
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    const origin = request.headers.get('Origin');
    const headers = { 'Cache-Control': 'no-store', ...(origin && { 'Access-Control-Allow-Origin': origin, Vary: 'Origin' }) };
    if (!isAllowed(request, env)) return Response.json({ error: 'origin' }, { status: 403 });
    const isSocket = request.headers.get('Upgrade') === 'websocket';
    try {
      if (url.pathname === '/api/status') {
        // Preguntarle algo al Hub es la única forma de saber si queda cupo
        const quota = await hubOf(env).ping().then(() => false, isQuota);
        return Response.json({ protoframe: 1, games: ids, quota }, { headers });
      }
      if (url.pathname === '/api/match') {
        const game = url.searchParams.get('game');
        if (!ids.includes(game)) return Response.json({ error: 'game' }, { status: 404, headers });
        const group = (url.searchParams.get('group') ?? '').slice(0, 5);
        return Response.json({ room: await hubOf(env).match(game, group) }, { headers });
      }
      if (isSocket && url.pathname === '/api/room') {
        const [game, room] = [url.searchParams.get('game'), (url.searchParams.get('room') ?? '').toUpperCase()];
        if (!ids.includes(game) || !/^[A-Z0-9-]{3,16}$/.test(room)) return refuse(CLOSE.error, 'Sala');
        return await env.ROOM.get(env.ROOM.idFromName(`${game}/${room}`)).fetch(request);
      }
      if (isSocket && url.pathname === '/api/chat') return await hubOf(env).fetch(request);
    } catch (error) {
      const isOut = isQuota(error);
      if (!isOut) console.error(error);
      // El navegador no puede leer por qué falló una conexión: se acepta y se cierra con un código propio
      if (isSocket) return refuse(isOut ? CLOSE.quota : CLOSE.error, isOut ? 'Sin cupo' : 'Error');
      return Response.json({ error: isOut ? 'quota' : 'server' }, { status: isOut ? 200 : 500, headers });
    }
    return new Response('No encontrado', { status: 404 });
  }
};
