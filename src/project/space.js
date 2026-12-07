// A PROJECT SPACE · where one project keeps what it holds in this browser.
//
// The designer's own project uses the browser's storage as it always did. An address that names a space (?project=example)
// reads and writes the same keys under a prefix, so the Main Mall Composition Example lives BESIDE the designer's project
// and can be opened, changed, broken and rebuilt without touching it. `?store=0` still means: keep nothing.
export const SPACES = { example: 'Main Mall · Composition Example' };
export const spaceOf = (Q) => { const v = Q && Q.get ? Q.get('project') : null; return v && SPACES[v] ? v : null; };
export function storageFor(Q) {
  let ls = null; try { ls = Q && Q.get && Q.get('store') === '0' ? null : window.localStorage; } catch { ls = null; }
  const space = spaceOf(Q); if (!ls || !space) return ls; const pre = `gp.space.${space}::`;
  const keys = () => { const out = []; for (let i = 0; i < ls.length; i++) { const k = ls.key(i); if (k && k.startsWith(pre)) out.push(k.slice(pre.length)); } return out; };
  return { space, getItem: (k) => ls.getItem(pre + k), setItem: (k, v) => ls.setItem(pre + k, v), removeItem: (k) => ls.removeItem(pre + k), key: (i) => keys()[i] ?? null, get length() { return keys().length; }, clear: () => { for (const k of keys()) ls.removeItem(pre + k); } };
}
