// Logique pure (sans navigateur) : géométrie, choix du lieu, écriture du récit.
const R = 6371000, rad = d => d * Math.PI / 180;

export function distance(a, b) {
  const h = Math.sin(rad(b.lat - a.lat) / 2) ** 2 +
    Math.cos(rad(a.lat)) * Math.cos(rad(b.lat)) * Math.sin(rad(b.lon - a.lon) / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(h));
}
export function bearing(a, b) {
  const y = Math.sin(rad(b.lon - a.lon)) * Math.cos(rad(b.lat));
  const x = Math.cos(rad(a.lat)) * Math.sin(rad(b.lat)) -
    Math.sin(rad(a.lat)) * Math.cos(rad(b.lat)) * Math.cos(rad(b.lon - a.lon));
  return (Math.atan2(y, x) * 180 / Math.PI + 360) % 360;
}
// Écart signé entre deux caps, de -180 (gauche) à 180 (droite)
export const turn = (from, to) => ((to - from + 540) % 360) - 180;

// Position et cap après `meters` le long d'un tracé
export function along(path, meters) {
  for (let i = 1; i < path.length; i++) {
    const a = path[i - 1], b = path[i], d = distance(a, b);
    if (d > 0 && meters <= d) {
      const t = meters / d;
      return { lat: a.lat + (b.lat - a.lat) * t, lon: a.lon + (b.lon - a.lon) * t, heading: bearing(a, b), done: false };
    }
    meters -= d;
  }
  return { ...path.at(-1), heading: null, done: true };
}

// Distance (en mètres) entre un point et un tracé
export function offPath(p, path) {
  const kx = 111320 * Math.cos(rad(p.lat)), ky = 110540;
  let best = Infinity;
  for (let i = 1; i < path.length; i++) {
    const ax = (path[i - 1].lon - p.lon) * kx, ay = (path[i - 1].lat - p.lat) * ky;
    const dx = (path[i].lon - p.lon) * kx - ax, dy = (path[i].lat - p.lat) * ky - ay;
    const l = dx * dx + dy * dy;
    const t = l ? Math.max(0, Math.min(1, -(ax * dx + ay * dy) / l)) : 0;
    best = Math.min(best, Math.hypot(ax + t * dx, ay + t * dy));
  }
  return best;
}

// Plus on va vite, plus on regarde loin (environ 4 minutes de trajet)
export const searchRadius = speed => Math.round(Math.max(1000, Math.min(10000, (speed || 0) * 240)));

const RICH = /château|abbaye|cathédrale|basilique|prieuré|chapelle|église|monastère|ruine|bataille|siège de|grotte|mégalith|dolmen|menhir|légende|fort|citadelle|rempart|tour |moulin|pont|phare|musée|manoir|palais|site archéologique|oppidum|village|commune|ville|cité|forêt|col |mont |île|lac|gorge|cascade|volcan|mine/i;
const DULL = /^(liste|canton|arrondissement|communauté (de communes|d'agglomération)|élections?|ligne |autoroute|route (nationale|départementale)|gare|aire urbaine|unité urbaine|circonscription|lycée|collège|école|stade|championnat|réseau)|entreprise|club (sportif|de)|homonymie/i;

// Thème d'un lieu : symbole sur la carte, tampon et goûts
export function kind(p) {
  const t = `${p.title} ${p.description || ''}`;
  return /château|fort|citadelle|rempart|manoir|palais|tour /i.test(t) ? 'castle' : /église|abbaye|cathédrale|basilique|chapelle|prieuré|monastère/i.test(t) ? 'church'
    : /lac|rivière|fleuve|cascade|pont|île|phare|affluent/i.test(t) ? 'water' : /forêt|parc|jardin|mont |col |gorge|volcan|grotte/i.test(t) ? 'tree' : /commune|ville|village|quartier/i.test(t) ? 'town' : 'star';
}
// `taste` : { thème: -4 à 4 }, appris avec « J'aime » et « Pas pour moi »
export function score(place, pos, heading, radius, taste = {}) {
  const d = distance(pos, place);
  if (d > radius) return -Infinity;
  const text = `${place.title} ${place.description || ''}`;
  let s = Math.log2(1 + (place.length || 0) / 1000) - 3 * d / radius;
  s += (taste[kind(place)] || 0) * .8;
  if (RICH.test(text)) s += 2;
  if (DULL.test(place.title) || DULL.test(place.description || '')) s -= 5;
  if (heading != null && d > 150) {
    const a = Math.abs(turn(heading, bearing(pos, place)));
    s += a < 60 ? 2 : a > 110 ? -4 : 0;   // devant nous / déjà dépassé
  }
  return s;
}
export function pick(places, pos, heading, radius, heard, taste) {
  let best = null, top = 0;
  for (const p of places) {
    if (heard.has(p.id)) continue;
    const s = score(p, pos, heading, radius, taste);
    if (s > top) { top = s; best = p; }
  }
  return best;
}

const ROMAN = { I: 1, V: 5, X: 10, L: 50, C: 100 };
const roman = s => [...s].reduce((n, c, i) => n + (ROMAN[c] < (ROMAN[s[i + 1]] || 0) ? -ROMAN[c] : ROMAN[c]), 0);

// Rend un texte encyclopédique agréable à écouter
export function forVoice(t) {
  t = t.replace(/\[[^\]]*\]/g, '');
  for (let p = ''; p !== t;) { p = t; t = t.replace(/\s*\([^()]*\)/g, ''); }
  return t
    .replace(/\bav(?:ant|\.)\s*J\.?[-\s]*C\.?/g, 'avant Jésus-Christ')
    .replace(/\bapr?(?:ès|\.)\s*J\.?[-\s]*C\.?/g, 'après Jésus-Christ')
    .replace(/\b([IVXLC]+)(er|e|ème)(?=\s+(?:et\b|ou\b|au\b|siècles?|s\.))/g, (_, r, x) => roman(r) + x)
    .replace(/\bs\.(?=\s)/g, 'siècle')
    .replace(/km²|km2/g, 'kilomètres carrés').replace(/(\d)\s*km\b/g, '$1 kilomètres')
    .replace(/(\d)\s*ha\b/g, '$1 hectares').replace(/(\d)\s*m\b(?!²)/g, '$1 mètres')
    .replace(/\bSt[- ](?=[A-ZÉ])/g, 'Saint-').replace(/\bSte[- ](?=[A-ZÉ])/g, 'Sainte-')
    .replace(/\s+([,.])/g, '$1').replace(/,\s*,/g, ',').replace(/\s+/g, ' ').trim();
}

export function sentences(t) {
  const out = [];
  for (const part of t.split(/(?<=[.!?…]["»]?)\s+(?=[A-ZÀ-ÖØ-Þ«"0-9])/)) {
    const last = out.at(-1);
    // Ne pas couper après une abréviation ou une initiale (« M. », « J. »)
    if (last && /(^|[\s.'’-])([A-Z]|MM|Mme|Dr|Mgr|cf|env|vol|etc)\.$/.test(last)) out[out.length - 1] += ' ' + part;
    else if (part.trim()) out.push(part.trim());
  }
  return out;
}

export function sections(extract) {
  const out = [{ path: '', text: '' }], stack = [];
  for (const line of extract.split('\n')) {
    const m = line.match(/^(={2,6})\s*(.+?)\s*\1\s*$/);
    if (m) {
      stack.length = Math.min(stack.length, m[1].length - 2);
      stack[m[1].length - 2] = m[2];
      out.push({ path: stack.filter(Boolean).join(' / '), text: '' });
    } else if (line.trim()) out.at(-1).text += line.trim() + '\n';
  }
  return out.filter(s => s.text);
}

const ORDER = [
  /légende|anecdote|tradition|folklore|mystère|trésor|fantôme/i,
  /histoire|historique|origine|moyen âge|antiquité|préhistoire|révolution|guerre|époque|siècle/i,
  /toponym|étymolog|\bnom\b/i,
  /personnalit|patrimoine|culture|monument|architecture|description/i,
];
const SKIP = /référence|bibliograph|voir aussi|lien|notes|source|démograph|population|politique|administrat|élection|climat|urbanisme|économie|héraldique|jumelage|transport|enseignement|sport|liste/i;

// Transforme un article en phrases à dire : une présentation, puis les passages les plus racontables.
export function buildStory(extract) {
  const all = sections(extract), intro = [], body = [];
  const clean = text => text.split('\n').flatMap(l => sentences(forVoice(l)))
    .filter(s => s.length > 25 && s.length < 600 && /[.!?…»"]$/.test(s) && !/wikip/i.test(s));
  const lead = all[0]?.path === '' ? clean(all[0].text) : [];
  intro.push(...lead.slice(0, 2));
  const used = new Set();
  for (const re of ORDER) for (const s of all)
    if (s.path && !used.has(s) && re.test(s.path) && !SKIP.test(s.path)) { used.add(s); body.push(...clean(s.text)); }
  return [...new Set([...intro, ...body, ...lead.slice(2)])];
}

export function opening(place, pos, heading) {
  const d = distance(pos, place);
  if (pos.accuracy > 500) return `Près d’ici : ${place.title}.`;
  const far = d < 150 ? 'Juste ici' : d < 950 ? `À ${Math.max(200, Math.round(d / 100) * 100)} mètres`
    : d < 1500 ? 'À un kilomètre environ' : `À ${Math.round(d / 1000)} kilomètres`;
  if (heading == null || d < 150) return `${far} : ${place.title}.`;
  const a = turn(heading, bearing(pos, place));
  const side = Math.abs(a) < 25 ? 'devant vous' : Math.abs(a) > 140 ? 'derrière vous' : a > 0 ? 'sur votre droite' : 'sur votre gauche';
  return `${far}, ${side} : ${place.title}.`;
}

const FUN = [
  [/légende|raconte|racontait|rumeur|diable|fantôme|sorci|dragon|trésor|miracle/i, 4],
  [/surnom|sobriquet|insolite|curieu|étrange|cocasse|bizarre|anecdote|plaisant|moqu|rire|farce|ironi|pari\b/i, 4],
  [/par erreur|oubli|refus|scandale|dispute|querelle|(?<!\p{L})vol(ée?s?|er|eurs?)(?!\p{L})|évad|s'enfui|amant|maîtresse|duel|ivre|\bvin\b|cochon|(?<!\p{L})ânes?\b|\bchats?\b/iu, 3],
  [/tradition|selon|viendrait|doit son nom|\brois?\b|\breine\b|premi[eè]re? fois|record|unique|le plus|la plus/i, 1.5],
];
// La phrase la plus savoureuse qui se comprend toute seule
export function anecdote(list) {
  let best = null, top = 0;
  for (const s of list) {
    if (s.length > 280 || /^(il|elle|ils|elles|ce|cet|cette|ces|celui|celle|ceux|celles|mais|puis|ainsi|cependant|toutefois|en effet|de plus|son|sa|ses|leurs?)\b/i.test(s)) continue;
    if (/massacre|déport|tortur|viol|exécut|génocide|suicid/i.test(s)) continue;   // jamais présenté comme amusant
    const v = FUN.reduce((n, [re, w]) => n + (re.test(s) ? w : 0), 0);
    if (v > top) { top = v; best = s; }
  }
  return best;
}
// Version « petite phrase » : l'essentiel, puis l'anecdote ; le reste vient avec « En savoir plus »
export function brief(all) {
  const a = anecdote(all.slice(1)) || all[1];
  return [all[0], a, ...all.slice(1).filter(s => s !== a)].filter(Boolean);
}

// Vote sur un thème ; revoter pareil annule. Rend le vote retenu (1, -1 ou 0).
export function vote(votes, taste, key, theme, v) {
  const old = votes[key] || 0, now = old === v ? 0 : v;
  if (now) votes[key] = now; else delete votes[key];
  taste[theme] = Math.max(-4, Math.min(4, (taste[theme] || 0) + now - old));
  return now;
}

// ---------- Mode « seulement l'insolite » ----------
const L = '(?<!\\p{L})', E = '(?!\\p{L})', w = (re, v) => [new RegExp(L + '(?:' + re + ')' + E, 'iu'), v];
const STRIKING = [
  w('canular|supercherie|insolite|cocasse|rocambolesque|malédiction|maudite?s?|fantômes?|hantée?s?|dragons?|sorci[eè]re?s?|loups?-garous?|ovnis?|soucoupes? volantes?', 6),
  w('par erreur|déguisée?s?|travestie?s?|faussaires?|espionn?e?s?|contrebandiers?|pirates?|brigands?|alchimistes?|momies?|momifiée?s?|sosies?', 5),
  w('légende|diable|trésors?|miracles?|ironie|paradoxalement|duels?|s.évad\\p{L}+|évasion|guillotin\\p{L}+|scandales?|absurde|ridicule|moqueries?|éléphants?|girafes?|ours|singes?|chameaux?', 4),
  w('volée?s?|dérobée?s?|perdue?s?|disparut|mystérieu\\p{L}+|étrange\\p{L}*|curieu\\p{L}+|squelettes?|crânes?|paris? (?:avec|que|de)|en échange d\\p{L}*|refus\\p{L}+|interdit\\p{L}*|cochons?|ânes?|chèvres?|chats?|loups?', 3),
  w('surnomm\\p{L}+|jamais (?:été )?(?:achevée?|terminée?|construite?|utilisée?)|s.effondr\\p{L}+|raconte\\p{L}*|rumeurs?|cach\\p{L}+|secr\\p{L}+|ivresse|ivres?|farces?', 2.5),
  [/(?:seule?|uniques?|premi[eè]re?|plus (?:petite?|grande?|vieux|vieille|ancien(?:ne)?|haute?|longue?|courte?|étroite?|profonde?))(?!\p{L}).{0,60}(?:de France|au monde|du monde|d['’]Europe|en Europe|en France)/iu, 5],
];
const DRY = [w('classée?s? (?:au titre|monument)|monuments? historiques?|inscrite? (?:au titre|à l.inventaire)|superficie|hectares|habitants|canton|arrondissement|intercommunalité|recensement|limitrophes?|inventaire|restaur\\p{L}+|style (?:roman|gothique)|nef|chœur|travées?', -2.5)];
const GRIM = w('viols?|violée?s?|inceste|massacr\\p{L}+|génocide|déport\\p{L}+|tortur\\p{L}+|suicid\\p{L}+|fusill\\p{L}+|camps? de concentration|assassin\\p{L}+|attentats?|enfants? mort', 1)[0];
const WEAK = /^(il|elle|ils|elles|ce|cet|cette|ces|celui|celle|ceux|celles|c['’]|on|en|y|mais|puis|ainsi|cependant|toutefois|de plus|son|sa|ses|leurs?|le premier|le second|ce dernier|cette dernière|l['’]édifice|selon (?:lui|elle|eux))(?!\p{L})/iu;
export function strike(s) {
  if (GRIM.test(s)) return -9;
  const v = [...STRIKING, ...DRY].reduce((n, [re, x]) => n + (re.test(s) ? x : 0), 0);
  return v - Math.max(0, (s.match(/\d+/g) || []).length - 2) * 1.5;   // les phrases bourrées de dates lassent
}
// Les passages les plus frappants d'un article, chacun complet : la phrase d'avant si elle est nécessaire,
// et celles d'après tant qu'elles en dépendent (« Il… », « Ce… »), dans la limite de `max` caractères.
export function passages(extract, { bar = 6, n = 1, max = 0 } = {}) {
  const all = [];
  sections(extract).forEach((s, a) => {
    if (SKIP.test(s.path) && !ORDER[0].test(s.path)) return;
    s.text.split('\n').forEach((line, b) => {
      const list = sentences(forVoice(line)), ok = t => t && t.length <= 300 && /[.!?…»"]$/.test(t) && !/wikip/i.test(t);
      let best = null;
      list.forEach((t, i) => {
        if (t.length < 40 || !ok(t)) return;
        const v = strike(t); if (v < bar || v <= (best?.v ?? -Infinity)) return;
        const parts = [t];
        if (WEAK.test(t)) { const p = list[i - 1]; if (!p || WEAK.test(p) || p.length + t.length > 420 || strike(p) < -5) return; parts.unshift(p); }
        let size = parts.join(' ').length;
        for (let k = i + 1; ok(list[k]) && WEAK.test(list[k]) && strike(list[k]) > -5 && (size += list[k].length + 1) <= max; k++) parts.push(list[k]);
        best = { v, at: a * 1e4 + b, parts };
      });
      if (best) all.push(best);
    });
  });
  return all.sort((x, y) => y.v - x.v || x.at - y.at).slice(0, n).sort((x, y) => x.at - y.at).map(x => x.parts);
}
export const remarkable = (extract, bar = 6) => passages(extract, { bar })[0] || null;

// ---------- Longueur des récits : une histoire entière à chaque fois, jamais un texte interrompu ----------
export const LENGTHS = { courte: { n: 1, max: 0 }, moyenne: { n: 1, max: 550 }, longue: { n: 3, max: 700 } };
export const lengthOf = v => LENGTHS[v] ? v : +v >= 16 ? 'longue' : 'moyenne';   // anciens réglages : nombre de phrases
// Mode « Tous les lieux » : { told, rest }
export function compose(extract, len) {
  const all = buildStory(extract), size = LENGTHS[len];
  if (all.length < 2) return { told: all, rest: [] };
  const found = passages(extract, { bar: 4, ...size }).flat();
  let told = len === 'courte' ? brief(all).slice(0, 2) : [...new Set([...all.slice(0, 2), ...found])];
  if (len !== 'courte' && !found.length) told = all.slice(0, len === 'longue' ? 8 : 4);
  return { told, rest: all.filter(t => !told.includes(t)) };
}
// Rassemble les phrases en paragraphes : chaque paragraphe est lu d'un trait
export function paragraphs(list, max = 450) {
  const out = [];
  for (const t of list) if (out.length && out.at(-1).length + t.length < max) out[out.length - 1] += ' ' + t; else out.push(t);
  return out;
}

// Pépite la plus proche devant nous : [id, titre, lat, lon, description, phrases…]
export function pickGem(gems, pos, heading, radius, heard, taste = {}) {
  let best = null, top = -Infinity;
  const dlat = radius / 111000;
  for (const g of gems) {
    if (Math.abs(g.lat - pos.lat) > dlat || heard.has(g.id)) continue;
    const d = distance(pos, g); if (d > radius) continue;
    let s = -d / radius * 3 + (taste[kind(g)] || 0) * .5;
    if (heading != null && d > 200) { const a = Math.abs(turn(heading, bearing(pos, g))); s += a < 60 ? 1.5 : a > 110 ? -2.5 : 0; }
    if (s > top) { top = s; best = g; }
  }
  return best;
}
export const nameKey = s => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
