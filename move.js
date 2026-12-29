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
  const body = s.slice(i + MARK.length).trim();
  let o; try { o = JSON.parse(body); } catch { try { o = JSON.parse(body.replace(/[“”«»„]\s?/g, '"')); } catch { return null; } }     // guillemets changés par une note ou une messagerie
  if (!plain(o) || !Array.isArray(o.log)) return null;
  const out = { log: o.log.filter(e => plain(e) && Number.isInteger(e.id) && typeof e.title === 'string' && Number.isFinite(e.at)).slice(0, 500)
    .map(e => ({ id: e.id, title: text(e.title, 200), description: text(e.description, 300), at: e.at, ...(Number.isFinite(e.lat) && Number.isFinite(e.lon) && { lat: e.lat, lon: e.lon }) })) };
  for (const k of KEEP) if (LISTS.includes(k) ? Array.isArray(o[k]) : plain(o[k])) out[k] = o[k];
  return out;
}
// Dit ce qui a été collé à la place du carnet
export function explain(pasted) {
  const s = String(pasted).trim();
  if (!s) return 'Rien à coller. Dans l’ancienne application, touchez Déménager, puis Copier mon carnet.';
  if (s.includes(MARK)) return 'Le carnet est arrivé abîmé ou coupé. Recopiez-le, puis collez-le ici directement, sans passer par une note ou un message.';
  if (/famille=/.test(s) || /^[a-z0-9]{4}([ -]?[a-z0-9]{4}){3}$/i.test(s)) return 'C’est le code du groupe famille. Il se colle dans Carnet, puis Famille.';
  return `Ce n’est pas le carnet : le texte collé commence par « ${s.slice(0, 30)}${s.length > 30 ? '…' : ''} ». Dans l’ancienne application, touchez Déménager, puis Copier mon carnet, et revenez coller ici sans rien copier d’autre.`;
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
