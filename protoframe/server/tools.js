/* Lo que usan la sala y el chat */

// Códigos de cierre. Los mismos que lee public/frame/net/online.js
export const CLOSE = { idle: 4000, full: 4001, abuse: 4002, quota: 4003, error: 4004, over: 4005 };

// Al agotarse el cupo del día, usar un Durable Object da un error con alguna de estas palabras
export const isQuota = (error) => /free tier|exceeded|quota|limit/i.test(String(error?.message ?? error));

export function refuse(code, reason) {
  const { 0: client, 1: socket } = new WebSocketPair();
  socket.accept();
  socket.close(code, reason);
  return new Response(null, { status: 101, webSocket: client });
}
// Letras, números, espacio, guion y punto, de cualquier idioma
export const cleanName = (value) => (typeof value === 'string' ? value.normalize('NFC').replace(/[^\p{L}\p{N} ._-]/gu, '').replace(/\s+/g, ' ').trim().slice(0, 16) : '');
export const parse = (data, most) => {
  if (typeof data !== 'string' || data.length > most) return null;
  try {
    const message = JSON.parse(data);
    return message && typeof message === 'object' ? message : null;
  } catch {
    return null;
  }
};
