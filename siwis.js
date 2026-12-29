// Pilote de la voix Siwis : téléchargement, file d'attente et préparation des textes à l'avance.
import { pieces } from './voice/text.js';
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
    else j.ok(d.pcm);
    pump();
  };
  worker.postMessage({ load: true }); change('loading');
}
function pump() {
  if (busy || !waiting.length || siwis.state !== 'ready') return;
  busy = waiting.shift(); worker.postMessage({ id: ++seq, text: busy.text, speed: busy.speed });
}
// Un paragraphe entier devient un seul fichier son : aucune fin de phrase ne dépend d'un changement de fichier.
// Il est calculé phrase par phrase, pour qu'une consigne de route puisse passer devant.
export function prepare(text, speed, now) {
  const key = speed + '|' + text;
  let e = cache.get(key);
  if (e) { cache.delete(key); cache.set(key, e); if (now) first(e.jobs); return e.url; }
  const jobs = pieces(text).map(t => { const j = { text: t, speed }; j.pcm = new Promise((ok, no) => { j.ok = ok; j.no = no; }); j.pcm.catch(() => {}); return j; });
  const url = Promise.all(jobs.map(j => j.pcm)).then(list => {
    const s = join(list, RATE), u = URL.createObjectURL(new Blob([wav(s.pcm, RATE)], { type: 'audio/wav' }));
    sounds.set(u, { ...s, gaps: pauses(s.pcm, RATE), end: speechEnd(s.pcm, RATE) }); return u;
  });
  url.catch(() => { drop(jobs); cache.delete(key); });
  cache.set(key, { jobs, url }); waiting.push(...jobs);
  if (now) first(jobs);
  while (cache.size > 16) { const [k, old] = cache.entries().next().value; cache.delete(k); drop(old.jobs); old.url.then(u => { sounds.delete(u); URL.revokeObjectURL(u); }, () => {}); }
  pump(); return url;
}
const drop = jobs => { for (const j of jobs) { const i = waiting.indexOf(j); if (i >= 0) { waiting.splice(i, 1); j.no(new Error('abandon')); } } };
const first = jobs => { const mine = jobs.filter(j => waiting.includes(j)); for (const j of mine) waiting.splice(waiting.indexOf(j), 1); waiting.unshift(...mine); };
// Colle les phrases avec une respiration ; `stops` : début de chaque phrase, en secondes
export function join(list, rate, rest = .3) {
  const gap = Math.round(rate * rest), pcm = new Float32Array(list.reduce((n, p) => n + p.length + gap, -gap)), stops = [];
  let at = 0;
  for (const p of list) { let peak = .01; for (const x of p) peak = Math.max(peak, Math.abs(x)); stops.push(at / rate); for (let i = 0; i < p.length; i++) pcm[at + i] = p[i] * .9 / peak; at += p.length + gap; }
  return { pcm, stops };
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
export const LEAD = .15;            // petit silence au début : certains haut-parleurs avalent les premiers instants
export function wav(pcm, rate, tail = 1.2, lead = LEAD) {
  const pre = Math.round(rate * lead), n = pre + pcm.length + Math.round(rate * tail), v = new DataView(new ArrayBuffer(44 + n * 2));
  const w = (o, s) => [...s].forEach((c, i) => v.setUint8(o + i, c.charCodeAt(0)));
  let peak = .01; for (const x of pcm) peak = Math.max(peak, Math.abs(x));
  const gain = Math.min(2.5, .92 / peak);   // le modèle parle doucement : utile en voiture
  w(0, 'RIFF'); v.setUint32(4, 36 + n * 2, true); w(8, 'WAVEfmt '); v.setUint32(16, 16, true); v.setUint16(20, 1, true); v.setUint16(22, 1, true);
  v.setUint32(24, rate, true); v.setUint32(28, rate * 2, true); v.setUint16(32, 2, true); v.setUint16(34, 16, true); w(36, 'data'); v.setUint32(40, n * 2, true);
  for (let i = 0; i < pcm.length; i++) v.setInt16(44 + (pre + i) * 2, Math.max(-1, Math.min(1, pcm[i] * gain)) * 32767, true);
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
// Où reprendre après une coupure à l'instant t : au début de la phrase, sauf si elle est déjà loin
export function resumePoint(gaps, t, stops = []) {
  const s = stops.filter(x => x <= t + .2).at(-1);
  if (s != null && t - s < 4) return s;
  const g = gaps.filter(x => x <= t - .15).at(-1);
  return g != null && t - g < 4 ? g : Math.max(0, t - 1);
}
// Suite d'un texte déjà calculé, à partir de l'instant t. `stops` : débuts des phrases qui restent
export function after(url, t) {
  const s = sounds.get(url); if (!s || t <= 0) return { url, from: 0, end: s?.end, stops: s?.stops || [] };
  const from = resumePoint(s.gaps, t, s.stops);
  return { url: URL.createObjectURL(new Blob([wav(s.pcm.subarray(Math.floor(from * RATE)), RATE)], { type: 'audio/wav' })), from, end: s.end - from, stops: s.stops.map(x => x - from).filter(x => x > 0) };
}
