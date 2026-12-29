// Guidage : progression sur l'itinéraire et consignes en français (sans navigateur).
import { distance, bearing, offPath } from './core.js';

const SIDE = { left: 'à gauche', right: 'à droite', 'slight left': 'légèrement à gauche', 'slight right': 'légèrement à droite', 'sharp left': 'franchement à gauche', 'sharp right': 'franchement à droite' };
const side = m => /left/.test(m) ? 'à gauche' : /right/.test(m) ? 'à droite' : '';
const nth = n => n === 1 ? 'première' : n === 2 ? 'deuxième' : n === 3 ? 'troisième' : n === 4 ? 'quatrième' : `${n}e`;

// Consigne à dire, ou null quand il n'y a rien à faire
export function instruction({ type, modifier = '', exit, name }) {
  const s = side(modifier); let t;
  if (type === 'arrive') return `vous arrivez à destination${s ? `, ${s}` : ''}`;
  if (type === 'roundabout' || type === 'rotary') return (exit ? `au rond-point, prenez la ${nth(exit)} sortie` : 'prenez le rond-point') + (name ? `, ${name}` : '');
  if (/^(depart|new name|notification|exit r)/.test(type)) return null;
  if (modifier === 'uturn') t = 'faites demi-tour dès que possible';
  else if (type === 'merge') t = 'insérez-vous dans la circulation';
  else if (type === 'on ramp') t = `prenez la bretelle ${s}`.trim();
  else if (type === 'off ramp') t = `prenez la sortie ${s}`.trim();
  else if (type === 'ferry') t = 'prenez le bac';
  else if (type === 'fork') t = s ? `restez ${s}` : 'continuez tout droit';
  else if (modifier === 'straight' || !modifier) return null;
  else t = (type === 'end of road' ? 'au bout de la rue, ' : type === 'roundabout turn' ? 'au rond-point, ' : '') +
    (/slight/.test(modifier) ? 'prenez ' : 'tournez ') + SIDE[modifier];
  return t + (name ? `, ${name}` : '');
}
export const ARROWS = { left: '←', right: '→', 'slight left': '↖', 'slight right': '↗', 'sharp left': '↙', 'sharp right': '↘', uturn: '↶', straight: '↑' };
export const arrow = s => s.type === 'arrive' ? '⚑' : /^(roundabout|rotary)$/.test(s.type) ? '↻' : ARROWS[s.modifier] || '↑';

export function prepare(r) {
  const path = r.geometry.coordinates.map(([lon, lat]) => ({ lat, lon })), cum = [0];
  for (let i = 1; i < path.length; i++) cum.push(cum[i - 1] + distance(path[i - 1], path[i]));
  const total = cum.at(-1), k = r.distance ? total / r.distance : 1, steps = [];
  let at = 0;
  for (const leg of r.legs) for (const s of leg.steps) {
    // Étape en chemin : ni départ ni arrivée à annoncer
    if (leg !== r.legs.at(-1) && s.maneuver.type === 'arrive') continue;
    const step = { at: at * k, type: s.maneuver.type, modifier: s.maneuver.modifier, exit: s.maneuver.exit, name: s.name || s.ref || '', said: 0 };
    step.text = instruction(step); if (step.text) steps.push(step);
    at += s.distance;
  }
  return { path, cum, total, length: r.distance, duration: r.duration, steps, m: 0, off: 0 };
}

// Avance sur l'itinéraire. On cherche d'abord près de la dernière position : une route peut se recroiser.
export function progress(nav, p) {
  const scan = (from, to) => {
    let best = { off: Infinity, m: nav.m };
    for (let i = 1; i < nav.path.length; i++) {
      if (nav.cum[i] < from || nav.cum[i - 1] > to) continue;
      const seg = [nav.path[i - 1], nav.path[i]], off = offPath(p, seg);
      if (off < best.off - .5) {
        const l = nav.cum[i] - nav.cum[i - 1], d = distance(seg[0], p);
        best = { off, m: nav.cum[i - 1] + Math.min(l, Math.sqrt(Math.max(0, d * d - off * off))) };
      }
    }
    return best;
  };
  let b = scan(nav.m - 60, nav.m + 400);
  // Dans une boucle, le départ est aussi l'arrivée : on ne saute pas à la fin par erreur
  if (b.off > 50) b = scan(0, nav.loop && nav.m < nav.total * .6 ? nav.total * .8 : Infinity);
  nav.m = b.m; nav.off = b.off;
  return b;
}
export const nextStep = nav => nav.steps.find(s => s.at > nav.m - 5 && s.said < 3);

const spoken = m => m >= 950 ? `${(Math.round(m / 100) / 10).toString().replace('.', ',')} kilomètre${m >= 1950 ? 's' : ''}` : `${Math.max(50, Math.round(m / 50) * 50)} mètres`;
const cap = s => s[0].toUpperCase() + s.slice(1) + '.';

function nearText(nav, i, speed) {
  const s = nav.steps[i], then = nav.steps[i + 1];
  return cap(then && s.type !== 'arrive' && then.at - s.at < Math.max(40, speed * 6) ? `${s.text}, puis ${then.text}` : s.text);
}
// Prochaine consigne immédiate, pour préparer sa voix à l'avance
export function upcoming(nav, speed) {
  const i = nav.steps.indexOf(nextStep(nav));
  return i >= 0 && nav.steps[i].said < 2 && nav.steps[i].at - nav.m < Math.max(200, speed * 30) ? nearText(nav, i, speed) : null;
}

// Phrase à dire maintenant, ou null. Deux annonces par manœuvre : une pour se préparer, une pour agir.
export function announce(nav, speed) {
  const i = nav.steps.findIndex(s => s === nextStep(nav)); if (i < 0) return null;
  const s = nav.steps[i], d = s.at - nav.m;
  const near = Math.max(30, speed * 7), far = Math.max(150, Math.min(1500, speed * 28));
  if (d <= near && s.said < 2) {
    s.said = 2;
    return nearText(nav, i, speed);
  }
  if (d <= far && d > near * 1.6 && s.said < 1) { s.said = 1; return cap(`dans ${spoken(d)}, ${s.text}`); }
  return null;
}
// Pas de nouveau récit juste avant une manœuvre
export function calm(nav, speed) { const s = nextStep(nav); return !s || s.at - nav.m > Math.max(40, speed * 9); }
// Direction de la route juste devant soi, plus stable que le cap du GPS
export function roadAhead(nav, speed = 0) {
  const at = m => {
    let i = nav.cum.findIndex(c => c >= m); if (i < 0) i = nav.cum.length - 1; if (!i) return nav.path[0];
    const a = nav.path[i - 1], b = nav.path[i], l = nav.cum[i] - nav.cum[i - 1], k = l ? (m - nav.cum[i - 1]) / l : 0;
    return { lat: a.lat + (b.lat - a.lat) * k, lon: a.lon + (b.lon - a.lon) * k };
  };
  const from = Math.max(0, Math.min(nav.m, nav.total - 5)), a = at(from), b = at(Math.min(nav.total, from + 15 + speed * 1.2));
  return distance(a, b) > 1 ? bearing(a, b) : null;
}
