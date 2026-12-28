// Pilote de la voix Siwis : téléchargement, file d'attente et préparation des phrases à l'avance.
const RATE = 22050;
const get = k => { try { return localStorage.getItem(k); } catch { return null; } };
const set = (k, v) => { try { v == null ? localStorage.removeItem(k) : localStorage.setItem(k, v); } catch { /* navigation privée */ } };

let worker = null, busy = null, seq = 0;
const waiting = [], cache = new Map(), sounds = new Map();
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
    if (d.error) j.no(new Error(d.error));
    else {
      const url = URL.createObjectURL(new Blob([wav(d.pcm, RATE)], { type: 'audio/wav' }));
      sounds.set(url, { pcm: d.pcm, gaps: pauses(d.pcm, RATE), end: speechEnd(d.pcm, RATE) }); j.ok(url);
    }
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
  while (cache.size > 24) { const [k, old] = cache.entries().next().value; cache.delete(k); const i = waiting.indexOf(old.job); if (i >= 0) { waiting.splice(i, 1); old.job.no(new Error('abandon')); } else old.url.then(u => { sounds.delete(u); URL.revokeObjectURL(u); }, () => {}); }
  pump(); return url;
}
// Un nouveau récit rend inutiles les phrases pas encore calculées
export function forget() { waiting.splice(0).forEach(j => j.no(new Error('abandon'))); }

// Fin réelle de la parole, en secondes (le modèle ajoute un peu de silence)
export function speechEnd(pcm, rate) {
  let peak = 0; for (const x of pcm) peak = Math.max(peak, Math.abs(x));
  let i = pcm.length - 1; while (i > 0 && Math.abs(pcm[i]) < peak * .02) i--;
  return (i + 1) / rate;
}
// Son PCM → fichier WAV 16 bits. Le long silence final laisse au Bluetooth et aux voitures, qui jouent
// en retard, le temps de sortir la fin de la phrase.
export function wav(pcm, rate, tail = 1.2) {
  const n = pcm.length + Math.round(rate * tail), v = new DataView(new ArrayBuffer(44 + n * 2));
  const w = (o, s) => [...s].forEach((c, i) => v.setUint8(o + i, c.charCodeAt(0)));
  let peak = .01; for (const x of pcm) peak = Math.max(peak, Math.abs(x));
  const gain = Math.min(2.5, .92 / peak);   // le modèle parle doucement : utile en voiture
  w(0, 'RIFF'); v.setUint32(4, 36 + n * 2, true); w(8, 'WAVEfmt '); v.setUint32(16, 16, true); v.setUint16(20, 1, true); v.setUint16(22, 1, true);
  v.setUint32(24, rate, true); v.setUint32(28, rate * 2, true); v.setUint16(32, 2, true); v.setUint16(34, 16, true); w(36, 'data'); v.setUint32(40, n * 2, true);
  for (let i = 0; i < pcm.length; i++) v.setInt16(44 + i * 2, Math.max(-1, Math.min(1, pcm[i] * gain)) * 32767, true);
  return v.buffer;
}

// Instants (en secondes) où la voix marque une petite pause : on peut y reprendre sans couper un mot
export function pauses(pcm, rate) {
  const step = Math.round(rate * .01), out = []; let peak = 0, quiet = 0;
  for (const x of pcm) peak = Math.max(peak, Math.abs(x));
  for (let i = 0; i + step <= pcm.length; i += step) {
    let m = 0; for (let k = i; k < i + step; k++) m = Math.max(m, Math.abs(pcm[k]));
    if (m < peak * .04) quiet++;
    else { if (quiet >= 5 && i > quiet * step) out.push(Math.max(0, i / rate - .04)); quiet = 0; }
  }
  return out;
}
// Où reprendre après une coupure à l'instant t : la dernière pause, sinon une seconde plus tôt
export function resumePoint(gaps, t) {
  const g = gaps.filter(x => x <= t - .15).at(-1);
  return g != null && t - g < 4 ? g : Math.max(0, t - 1);
}
// Suite d'une phrase déjà calculée, à partir de l'instant t
export function after(url, t) {
  const s = sounds.get(url); if (!s || t <= 0) return { url, from: 0, end: s?.end };
  const from = resumePoint(s.gaps, t);
  return { url: URL.createObjectURL(new Blob([wav(s.pcm.subarray(Math.floor(from * RATE)), RATE)], { type: 'audio/wav' })), from, end: s.end - from };
}
