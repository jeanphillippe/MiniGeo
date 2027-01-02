/* Los juegos que se están armando en el editor. Quedan en este navegador hasta que se bajan */
const KEY = 'protoframe-borradores';
const all = () => {
  try {
    return JSON.parse(localStorage.getItem(KEY)) ?? {};
  } catch {
    return {};
  }
};
const keep = (drafts) => localStorage.setItem(KEY, JSON.stringify(drafts));
export const drafts = {
  list: () => Object.values(all()).sort((a, b) => b.at - a.at),
  get: (key) => all()[key]?.game ?? null,
  save: (key, game) => keep({ ...all(), [key]: { key, game, at: Date.now() } }),
  remove(key) {
    const { [key]: gone, ...rest } = all();
    keep(rest);
  }
};
