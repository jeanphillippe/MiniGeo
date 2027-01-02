/* Ayudas para armar la interfaz sin librerías */
export function el(tag, props = {}, ...children) {
  const element = document.createElement(tag);
  Object.entries(props ?? {}).forEach(([key, value]) => {
    if (value === undefined || value === null || value === false) return;
    if (key === 'class') element.className = value;
    else if (key.startsWith('on')) element.addEventListener(key.slice(2), value);
    else if (key === 'style') Object.entries(value).forEach(([name, text]) => element.style.setProperty(name, text));
    else if (key in element && key !== 'list') element[key] = value;
    else element.setAttribute(key, value);
  });
  element.append(...children.flat().filter((child) => child !== null && child !== undefined && child !== false));
  return element;
}
// Cambia el texto solo si es otro: tocar la página en cada cuadro cuesta
export const put = (element, text) => {
  const value = String(text);
  if (element.textContent !== value) element.textContent = value;
};
const ICONS = {
  menu: 'M4 6h16M4 12h16M4 18h16',
  eye: 'M2 12s4-7 10-7 10 7 10 7-4 7-10 7S2 12 2 12zM12 9a3 3 0 1 0 0 6 3 3 0 0 0 0-6z',
  chat: 'M4 5h16v11H10l-5 4v-4H4z',
  close: 'M5 5l14 14M19 5L5 19',
  hand: 'M5 12l7-8 7 8M12 4v16',
  swords: 'M4 4l12 12M20 4L8 16M14 18l4-4M6 14l4 4',
  stop: 'M6 6h12v12H6z',
  box: 'M4 4h5M15 4h5v5M20 15v5h-5M9 20H4v-5M4 9V4',
  home: 'M4 11l8-7 8 7v9H4z',
  worker: 'M12 4a3 3 0 1 0 0 6 3 3 0 0 0 0-6zM5 21c0-5 3-8 7-8s7 3 7 8',
  trash: 'M5 7h14M9 7V4h6v3M7 7l1 13h8l1-13',
  full: 'M4 9V4h5M15 4h5v5M20 15v5h-5M9 20H4v-5'
};
export function icon(name) {
  const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  svg.setAttribute('viewBox', '0 0 24 24');
  svg.setAttribute('aria-hidden', 'true');
  svg.innerHTML = `<path d="${ICONS[name]}"/>`;
  return svg;
}
export const clock = (secs) => `${Math.floor(secs / 60)}:${String(Math.floor(secs % 60)).padStart(2, '0')}`;
