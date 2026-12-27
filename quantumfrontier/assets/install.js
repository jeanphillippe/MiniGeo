/*
 * Quantum Frontier: instalar el juego en la pantalla de inicio
 * El manifiesto es quantumfrontier.webmanifest y la copia para jugar sin conexión, quantumfrontier-sw.js (en la raíz del sitio).
 */
(() => {
  const button = document.getElementById('installBtn');
  const help = document.getElementById('installHelp');
  const isInstalled =
    matchMedia('(display-mode: fullscreen), (display-mode: standalone)').matches || navigator.standalone;
  // iPad se presenta como Mac, pero con pantalla táctil
  const isApple =
    /iPhone|iPad|iPod/.test(navigator.userAgent) || (/Mac/.test(navigator.userAgent) && navigator.maxTouchPoints > 1);
  let prompt = null;

  if ('serviceWorker' in navigator && isSecureContext) {
    navigator.serviceWorker
      .register('./quantumfrontier-sw.js', { scope: './quantumfrontier' })
      .catch((error) => console.warn('No se pudo preparar el juego sin conexión:', error));
  }
  // Los demás navegadores avisan cuando se puede instalar; en iPhone y iPad solo se puede a mano
  if (isApple && !isInstalled) button.hidden = false;
  addEventListener('beforeinstallprompt', (event) => {
    event.preventDefault();
    prompt = event;
    button.hidden = false;
  });
  addEventListener('appinstalled', () => (button.hidden = true));
  button.addEventListener('click', async () => {
    if (!prompt) {
      help.hidden = !help.hidden;
      return;
    }
    prompt.prompt();
    await prompt.userChoice;
    prompt = null; // cada aviso sirve una sola vez
    button.hidden = true;
  });
})();
