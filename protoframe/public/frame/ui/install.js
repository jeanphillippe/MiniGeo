/* Instalar en la pantalla de inicio, y jugar sin conexión. La copia la maneja sw.js */
import { el } from './dom.js';

let prompt = null;
addEventListener('beforeinstallprompt', (event) => {
  event.preventDefault();
  prompt = event;
  document.querySelectorAll('.pf-install').forEach((button) => (button.hidden = false));
});
export function install(screens) {
  const { game } = screens;
  const isInstalled = matchMedia('(display-mode: standalone), (display-mode: fullscreen)').matches || navigator.standalone;
  if (!game.features.install || isInstalled || screens.app.params.has('preview')) return null;
  const isApple = /iPhone|iPad|iPod/.test(navigator.userAgent) || (/Mac/.test(navigator.userAgent) && navigator.maxTouchPoints > 1);
  const button = el('button', {
    class: 'pf-button pf-install',
    hidden: !prompt && !isApple,
    onclick: async () => {
      if (!prompt) {
        button.textContent = 'Toca Compartir y después Agregar a inicio';
        return;
      }
      prompt.prompt();
      await prompt.userChoice;
      prompt = null;
      button.hidden = true;
    }
  }, 'Instalar');
  return button;
}
export function keepOffline() {
  if ('serviceWorker' in navigator && isSecureContext && !new URLSearchParams(location.search).has('preview')) navigator.serviceWorker.register('./sw.js').catch((error) => console.warn('No se pudo preparar el juego sin conexión:', error));
}
