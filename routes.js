// Balades en boucle, détours pour les histoires et sentiers balisés (sans navigateur).
import { distance, bearing } from './core.js';

export const PACE = { foot: 4500, bike: 14000 };          // mètres par heure, sans se presser
const WIND = 1.35;                                        // un chemin réel est plus long que la ligne droite
const gap = (a, b) => Math.abs((a - b + 540) % 360 - 180);
export const perimeter = pts => pts.reduce((n, p, i) => n + distance(p, pts[(i + 1) % pts.length]), 0);
export function toward(p, deg, m) {
  const a = deg * Math.PI / 180, dlat = m * Math.cos(a) / 110540;
  return { lat: p.lat + dlat, lon: p.lon + m * Math.sin(a) / (111320 * Math.cos(p.lat * Math.PI / 180)) };
}
// Meilleure place où insérer un point dans la boucle : { at, extra }
function slot(ring, p) {
  let best = { extra: Infinity };
  for (let i = 0; i < ring.length; i++) {
    const a = ring[i], b = ring[(i + 1) % ring.length], extra = distance(a, p) + distance(p, b) - distance(a, b);
    if (extra < best.extra) best = { at: i + 1, extra };
  }
  return best;
}
// Lieux où l'on ne se promène pas, ou dont l'histoire n'a pas sa place dans une balade
const SKIP = /gare|autoroute|aéroport|entreprise|lycée|collège|école|université|hôpital|club|stade|échangeur|usine|prison|attentat|massacre|naufrage|accident|incendie|meurtre|assassin|commune|canton|quartier|ligne |bataille|personn|né en|élections|agglomération|intercommunal|festival|manifestation|compétition|course|association|société|journal|équipe|programme|navire|bateau/i;
export const walkable = p => !SKIP.test(`${p.title} ${p.description || ''}`) && !!p.description;

// Jusqu'à `max` boucles d'environ `meters`. `pool` : lieux avec `value`. Rend [{ points, stops }], départ non compris.
export function loops(from, pool, meters, max = 3) {
  const target = meters / WIND, near = pool.filter(p => { const d = distance(from, p); return d > 80 && d < target * .48; }), out = [];
  const space = Math.max(120, meters * .05);
  for (let dir = 0; dir < 360; dir += 45) {
    const seed = near.filter(p => gap(bearing(from, p), dir) <= 40 && distance(from, p) > target * .12)
      .sort((a, b) => b.value - a.value || distance(from, b) - distance(from, a))[0];
    if (!seed) continue;
    const ring = [from, seed];
    while (ring.length < 6) {
      const free = target - perimeter(ring); let best = null;
      for (const p of near) {
        if (ring.slice(1).some(q => q === p || distance(p, q) < space)) continue;
        const s = slot(ring, p), v = p.value / (200 + s.extra);
        if (s.extra <= free && (!best || v > best.v)) best = { ...s, p, v };
      }
      if (!best) break;
      ring.splice(best.at, 0, best.p);
    }
    fill(ring, target, dir);
    out.push({ points: ring.slice(1), stops: ring.slice(1).filter(p => p.id) });
  }
  out.sort((a, b) => b.stops.reduce((n, s) => n + s.value, 0) - a.stops.reduce((n, s) => n + s.value, 0));
  const kept = [];
  for (const l of out) {
    if (kept.some(k => l.stops.filter(s => k.stops.includes(s)).length > l.stops.length / 2)) continue;
    kept.push(l); if (kept.length === max) break;
  }
  // Rien à raconter autour : de simples boucles, dans des directions opposées
  if (!kept.length) for (const dir of [20, 200]) { const ring = [from, toward(from, dir - 35, target * .3)]; fill(ring, target, dir + 35); kept.push({ points: ring.slice(1), stops: [] }); }
  return kept;
}
// Ajoute un point de passage sans histoire quand la boucle est trop courte ou n'est qu'un aller-retour
function fill(ring, target, dir) {
  const now = perimeter(ring);
  if (now > target * .8 && ring.length > 2) return;
  let best = null;
  for (const turn of [75, -75]) for (let k = .08; k < .45; k += .03) {
    const p = toward(ring[0], dir + turn, target * k), s = slot(ring, p), miss = Math.abs(now + s.extra - target);
    if (!best || miss < best.miss) best = { p, miss, at: s.at };
  }
  ring.splice(best.at, 0, best.p);
}
// Point le moins utile d'une boucle trop longue : un passage sans histoire d'abord, sinon le plus coûteux
export function lighten(from, points) {
  if (points.length < 2) return null;
  const ring = [from, ...points], cost = i => distance(ring[i - 1], ring[i]) + distance(ring[i], ring[(i + 1) % ring.length]) - distance(ring[i - 1], ring[(i + 1) % ring.length]);
  let worst = 1;
  for (let i = 2; i < ring.length; i++) if (cost(i) / (ring[i].value || .5) > cost(worst) / (ring[worst].value || .5)) worst = i;
  return points.filter((_, i) => i !== worst - 1);
}

// Tracé allégé : { lat, lon, m }
export function sample(nav, step = 400) {
  const out = []; let next = 0;
  nav.path.forEach((p, i) => { if (nav.cum[i] >= next || i === nav.path.length - 1) { out.push({ lat: p.lat, lon: p.lon, m: nav.cum[i] }); next = nav.cum[i] + step; } });
  return out;
}
export function project(pts, p) {
  let best = { off: Infinity, m: 0 };
  for (const q of pts) { if (Math.abs(q.lat - p.lat) > best.off / 110000) continue; const off = distance(p, q); if (off < best.off) best = { off, m: q.m }; }
  return best;
}
// Lieux à histoires sur la route ou à un petit détour. `budget` en secondes ; `via` : il faut y passer exprès
export function detours(nav, pool, budget, speed = 14) {
  const pts = sample(nav), end = nav.total, apart = Math.max(4000, Math.min(20000, end / 12)), out = []; let left = budget;
  const list = pool.map(place => ({ place, ...project(pts, place) }))
    .map(s => ({ ...s, via: s.off > 1500, cost: s.off > 1500 ? 2 * s.off * WIND / speed : 0 }))
    .filter(s => s.cost <= budget && s.m > 1500 && s.m < end - 1500).sort((a, b) => a.cost - b.cost);
  // Les vrais détours d'abord : ce sont eux qu'on a demandés ; puis ce qui se trouve déjà sur la route
  for (const s of [...list.filter(s => s.via), ...list.filter(s => !s.via)]) {
    if (out.length >= 12 || s.cost > left || out.some(o => Math.abs(o.m - s.m) < apart)) continue;
    if (s.via && out.filter(o => o.via).length >= 6) continue;
    out.push(s); left -= s.cost;
  }
  return out.sort((a, b) => a.m - b.m).map(s => ({ place: s.place, at: s.m, via: s.via, cost: s.cost }));
}

// Met bout à bout les morceaux d'un sentier. Rend { path, part } : part du sentier réellement reliée
export function stitch(ways, tol = 60) {
  const rest = ways.filter(w => w?.length > 1).map(w => w.map(({ lat, lon }) => ({ lat, lon }))); if (!rest.length) return { path: [], part: 0 };
  const len = w => w.reduce((n, p, i) => n + (i ? distance(w[i - 1], p) : 0), 0), all = rest.reduce((n, w) => n + len(w), 0);
  let path = rest.shift();
  while (rest.length) {
    let best = { d: tol };
    rest.forEach((w, i) => {
      for (const [head, flip] of [[false, false], [false, true], [true, false], [true, true]]) {
        const d = distance(head ? path[0] : path.at(-1), flip ? w.at(-1) : w[0]);
        if (d < best.d) best = { d, i, head, flip };
      }
    });
    if (best.i == null) break;
    let w = rest.splice(best.i, 1)[0]; if (best.flip) w = [...w].reverse();
    path = best.head ? [...[...w].reverse(), ...path] : [...path, ...w];
  }
  return { path, part: all ? len(path) / all : 0 };
}
// Sentier prêt à suivre depuis l'endroit où l'on est
export function trail(path, from) {
  const closed = distance(path[0], path.at(-1)) < 80;
  if (closed) { let k = 0; path.forEach((p, i) => { if (distance(from, p) < distance(from, path[k])) k = i; }); path = [...path.slice(k), ...path.slice(0, k + 1)]; }
  else if (distance(from, path.at(-1)) < distance(from, path[0])) path = [...path].reverse();
  const total = path.reduce((n, p, i) => n + (i ? distance(path[i - 1], p) : 0), 0);
  return { closed, route: { geometry: { coordinates: path.map(p => [p.lon, p.lat]) }, distance: total, duration: total / PACE.foot * 3600, legs: [{ steps: [] }] } };
}
const S = (lat, lon) => `${lat.toFixed(4)},${lon.toFixed(4)}`;
export const trailsQuery = (p, bike) => `[out:json][timeout:20];relation[route~"^(${bike ? 'bicycle|mtb' : 'hiking|foot'})$"][name](around:5000,${S(p.lat, p.lon)});out tags 40;`;
export const trailQuery = id => `[out:json][timeout:25];relation(${+id});out geom;`;
const kmTag = t => { const n = parseFloat(String(t || '').replace(',', '.')); return n > 0 ? n : null; };
export const readTrails = d => (d.elements || []).filter(e => e.type === 'relation' && e.tags?.name)
  .map(e => ({ id: e.id, name: e.tags.name, km: kmTag(e.tags.distance), local: !/^[in][wc]n$/.test(e.tags.network || '') }))
  .filter(t => t.local && !(t.km > 60)).sort((a, b) => (a.km ?? 99) - (b.km ?? 99)).slice(0, 12);
export const readTrail = d => stitch((d.elements?.[0]?.members || []).filter(m => m.type === 'way' && !/alternat|excursion|approach|connection/.test(m.role)).map(m => m.geometry?.filter(Boolean)));

// Itinéraire Valhalla, pour éviter péages ou autoroutes ; réponse au même format que le service habituel
export function valhalla(points, avoid) {
  const q = { locations: points.map(p => ({ lat: +p.lat.toFixed(6), lon: +p.lon.toFixed(6) })), costing: 'auto', format: 'osrm', shape_format: 'geojson',
    costing_options: { auto: { ...(avoid !== 'highway' && { exclude_tolls: true, use_tolls: 0 }), ...(avoid !== 'toll' && { exclude_highways: true }) } } };
  return 'https://valhalla1.openstreetmap.de/route?json=' + encodeURIComponent(JSON.stringify(q));
}
