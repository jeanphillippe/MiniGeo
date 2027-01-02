/*
 * Dónde está el servidor para jugar en línea.
 *   'auto'  en la misma dirección que esta página. Es lo normal al publicar todo junto en Cloudflare. Si no hay servidor, se juega solo
 *   'https://protoframe.tu-cuenta.workers.dev'  si la página está en otro lado (GitHub Pages, tu web). Agrega esa web en ALLOWED_ORIGINS, en wrangler.jsonc
 *   ''  sin servidor: nunca se conecta
 */
export const SERVER = 'auto';
