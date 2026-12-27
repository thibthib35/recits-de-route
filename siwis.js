// Pilote de la voix Siwis : téléchargement, file d'attente et préparation des phrases à l'avance.
const RATE = 22050;
const get = k => { try { return localStorage.getItem(k); } catch { return null; } };
const set = (k, v) => { try { v == null ? localStorage.removeItem(k) : localStorage.setItem(k, v); } catch { /* navigation privée */ } };

let worker = null, busy = null, seq = 0;
const waiting = [], cache = new Map();
export const siwis = { state: 'off', progress: 0, onchange: () => {} };   // off | loading | ready | failed
export const installed = () => get('siwis') === '1';
// Si deux chargements de suite ont fait planter la page (mémoire), on ne recommence pas tout seul
export const risky = () => +get('siwisTry') >= 2;

export function loadSiwis() {
  if (siwis.state === 'loading' || siwis.state === 'ready') return;
  const change = s => { siwis.state = s; siwis.onchange(); };
  set('siwisTry', +get('siwisTry') + 1); siwis.progress = 0;
  const fail = () => { set('siwisTry', null); worker?.terminate(); worker = null; busy?.no(new Error('voix arrêtée')); busy = null; waiting.splice(0).forEach(j => j.no(new Error('voix arrêtée'))); cache.clear(); change('failed'); };
  try { worker = new Worker(new URL('voice/worker.js', import.meta.url), { type: 'module' }); } catch { return fail(); }
  worker.onerror = fail;
  worker.onmessage = ({ data: d }) => {
    if (d.progress != null) { siwis.progress = d.progress; return siwis.onchange(); }
    if (d.ready) { set('siwis', '1'); set('siwisTry', null); return change('ready'); }
    if (!busy) return d.error && fail();
    const j = busy; busy = null;
    d.error ? j.no(new Error(d.error)) : j.ok(URL.createObjectURL(new Blob([wav(d.pcm, RATE)], { type: 'audio/wav' })));
    pump();
  };
  worker.postMessage({ load: true }); change('loading');
}
function pump() {
  if (busy || !waiting.length || siwis.state !== 'ready') return;
  busy = waiting.shift(); worker.postMessage({ id: ++seq, text: busy.text, speed: busy.speed });
}
// Adresse audio de la phrase. `now` : à calculer avant tout le reste (consigne de route).
export function prepare(text, speed, now) {
  const key = speed + '|' + text;
  let e = cache.get(key);
  if (e) { cache.delete(key); cache.set(key, e); if (now) { const i = waiting.indexOf(e.job); if (i > 0) waiting.unshift(...waiting.splice(i, 1)); } return e.url; }
  const job = { text, speed };
  const url = new Promise((ok, no) => { job.ok = ok; job.no = no; });
  url.catch(() => cache.delete(key));
  cache.set(key, { job, url });
  now ? waiting.unshift(job) : waiting.push(job);
  while (cache.size > 24) { const [k, old] = cache.entries().next().value; cache.delete(k); const i = waiting.indexOf(old.job); if (i >= 0) { waiting.splice(i, 1); old.job.no(new Error('abandon')); } else old.url.then(URL.revokeObjectURL, () => {}); }
  pump(); return url;
}
// Un nouveau récit rend inutiles les phrases pas encore calculées
export function forget() { waiting.splice(0).forEach(j => j.no(new Error('abandon'))); }

// Son PCM → fichier WAV 16 bits, avec un court silence final entre les phrases
export function wav(pcm, rate, tail = .18) {
  const n = pcm.length + Math.round(rate * tail), v = new DataView(new ArrayBuffer(44 + n * 2));
  const w = (o, s) => [...s].forEach((c, i) => v.setUint8(o + i, c.charCodeAt(0)));
  let peak = .01; for (const x of pcm) peak = Math.max(peak, Math.abs(x));
  const gain = Math.min(2.5, .92 / peak);   // le modèle parle doucement : utile en voiture
  w(0, 'RIFF'); v.setUint32(4, 36 + n * 2, true); w(8, 'WAVEfmt '); v.setUint32(16, 16, true); v.setUint16(20, 1, true); v.setUint16(22, 1, true);
  v.setUint32(24, rate, true); v.setUint32(28, rate * 2, true); v.setUint16(32, 2, true); v.setUint16(34, 16, true); w(36, 'data'); v.setUint32(40, n * 2, true);
  for (let i = 0; i < pcm.length; i++) v.setInt16(44 + i * 2, Math.max(-1, Math.min(1, pcm[i] * gain)) * 32767, true);
  return v.buffer;
}
