/* La ropa de la interfaz: los colores de la ficha pasan a variables de CSS, y de ahí a frame.css */
export function dress(element, { look }) {
  const { accent, ink, paper, sky, shade } = look;
  Object.entries({ accent, ink, paper, sky, shade }).forEach(([key, value]) => element.style.setProperty(`--${key}`, value));
  // Sobre el color principal, el texto que mejor se lee
  const [r, g, b] = [1, 3, 5].map((i) => parseInt(accent.slice(i, i + 2), 16) / 255).map((value) => (value <= 0.04 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4));
  element.style.setProperty('--on-accent', 0.2126 * r + 0.7152 * g + 0.0722 * b > 0.3 ? ink : '#fff');
}
