/* Escribe la ficha como un archivo game.js que se entiende, y lee uno que se abra */
const isName = (key) => /^[A-Za-z_$][\w$]*$/.test(key);
const text = (value) => `'${value.replace(/\\/g, '\\\\').replace(/'/g, "\\'").replace(/\n/g, '\\n')}'`;
function show(value, indent = '') {
  if (typeof value === 'string') return text(value);
  if (value === null || typeof value !== 'object') return String(value);
  const isList = Array.isArray(value);
  const parts = isList ? value.map((item) => [null, item]) : Object.entries(value).filter(([, item]) => item !== undefined);
  if (!parts.length) return isList ? '[]' : '{}';
  const label = (key) => (key === null ? '' : `${isName(key) ? key : text(key)}: `);
  const short = parts.map(([key, item]) => label(key) + show(item)).join(', ');
  const line = isList ? `[${short}]` : `{ ${short} }`;
  if (line.length + indent.length < 150 && !line.includes('\n')) return line;
  const inner = `${indent}  `;
  const body = parts.map(([key, item]) => inner + label(key) + show(item, inner)).join(',\n');
  return isList ? `[\n${body}\n${indent}]` : `{\n${body}\n${indent}}`;
}
export const toCode = (game) => `/*\n * ${(game.name ?? '').replace(/\*\//g, '')}: hecho con el editor de protoframe.\n * Va en public/games/${game.id}/game.js, y se agrega en public/games/index.js. La guía está en docs/CREAR-UN-JUEGO.md.\n */\nexport default ${show(game)};\n`;
export async function fromCode(code) {
  const url = URL.createObjectURL(new Blob([code], { type: 'text/javascript' }));
  try {
    return (await import(url)).default;
  } finally {
    URL.revokeObjectURL(url);
  }
}
