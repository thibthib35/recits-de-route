// Déménagement : emporter carnet, tampons, goûts et réglages d'une adresse à l'autre, par copier-coller.
export const HOME = 'https://aventuroad.github.io/';
const MARK = 'aventuroad:1:';
const text = (v, n) => typeof v === 'string' ? v.slice(0, n) : '';
const plain = v => v !== null && typeof v === 'object' && !Array.isArray(v);
const LISTS = ['dull', 'asked'], KEEP = ['prefs', 'stats', 'votes', 'taste', ...LISTS];
export function pack(load) {
  const o = { log: (load('log', null) || []).map(({ id, title, description, at, lat, lon }) => ({ id, title, description, at, lat, lon })) };
  for (const k of KEEP) { const v = load(k, null); if (v !== null) o[k] = v; }
  return MARK + JSON.stringify(o);
}
export function unpack(pasted) {
  const s = String(pasted), i = s.indexOf(MARK);
  if (i < 0) return null;
  let o; try { o = JSON.parse(s.slice(i + MARK.length).trim()); } catch { return null; }
  if (!plain(o) || !Array.isArray(o.log)) return null;
  const out = { log: o.log.filter(e => plain(e) && Number.isInteger(e.id) && typeof e.title === 'string' && Number.isFinite(e.at)).slice(0, 500)
    .map(e => ({ id: e.id, title: text(e.title, 200), description: text(e.description, 300), at: e.at, ...(Number.isFinite(e.lat) && Number.isFinite(e.lon) && { lat: e.lat, lon: e.lon }) })) };
  for (const k of KEEP) if (LISTS.includes(k) ? Array.isArray(o[k]) : plain(o[k])) out[k] = o[k];
  return out;
}
// Les deux carnets sont réunis ; pour le reste, ce qui arrive remplace
export function restore(data, load, save) {
  const by = new Map();
  for (const e of [...data.log, ...(load('log', null) || [])]) if (!by.has(e.id) || by.get(e.id).at < e.at) by.set(e.id, e);
  const log = [...by.values()].sort((a, b) => b.at - a.at).slice(0, 500);
  save('log', log);
  for (const k of KEEP) if (k in data) save(k, data[k]);
  return data.log.length;
}
