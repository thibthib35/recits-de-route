// Circulation en direct avec TomTom (sans navigateur). La clé reste sur le téléphone.
// Les réponses sont ramenées au format du service habituel, que `prepare` sait lire.
const API = 'https://api.tomtom.com/routing/1/calculateRoute/';
const at = p => `${p.lat.toFixed(6)},${p.lon.toFixed(6)}`;
export const cleanKey = s => String(s || '').trim().replace(/^["'«\s]+|["'»\s]+$/g, '');
export const validKey = s => /^[\w-]{16,128}$/.test(s);

// `style` : '' la plus rapide, 'virages' ou 'sinueuse' ; `plain` : demande réduite, si TomTom refuse les options
function url(points, key, avoid, style = '', { plain, ...more } = {}) {
  const q = new URLSearchParams({ key, traffic: 'true', travelMode: 'car', instructionsType: 'coded', language: 'fr-FR', sectionType: 'traffic', ...more });
  if (!plain) for (const s of ['speedLimit', 'lanes']) q.append('sectionType', s);
  if (style) { q.set('routeType', 'thrilling'); q.set('windingness', style === 'sinueuse' ? 'high' : 'normal'); q.set('hilliness', 'normal'); }
  if (avoid === 'toll' || avoid === 'both') q.append('avoid', 'tollRoads');
  if (avoid === 'highway' || avoid === 'both') q.append('avoid', 'motorways');
  return `${API}${points.map(at).join(':')}/json?${q}`;
}
export const liveURL = url;

// Tracé compressé (algorithme « encoded polyline », cinq décimales)
export function encode(path) {
  let out = '', la = 0, lo = 0;
  const put = v => { v = v < 0 ? ~(v << 1) : v << 1; while (v >= 32) { out += String.fromCharCode((32 | v & 31) + 63); v >>= 5; } out += String.fromCharCode(v + 63); };
  for (const p of path) { const a = Math.round(p.lat * 1e5), o = Math.round(p.lon * 1e5); put(a - la); put(o - lo); la = a; lo = o; }
  return out;
}
// « Mon trajet est-il toujours le bon ? » : état du trajet restant et, si elle existe, une route nettement meilleure
export function reassess(nav, key, avoid, plain) {
  const i = Math.max(1, nav.cum.findIndex(c => c > nav.m)), a = nav.path[i - 1], b = nav.path[i], l = nav.cum[i] - nav.cum[i - 1];
  const k = l ? Math.max(0, Math.min(1, (nav.m - nav.cum[i - 1]) / l)) : 0;
  const rest = [{ lat: a.lat + (b.lat - a.lat) * k, lon: a.lon + (b.lon - a.lon) * k }, ...nav.path.slice(i)];
  // Des étapes sont prévues : on met le temps à jour, sans proposer une route qui les sauterait
  const free = !nav.scenic && !nav.stops?.some(s => s.via && !s.told && s.at > nav.m);
  return { url: url([rest[0], rest.at(-1)], key, avoid, '', free ? { maxAlternatives: '1', alternativeType: 'betterRoute', minDeviationTime: '60', plain } : { plain: true }),
    body: JSON.stringify({ encodedPolyline: encode(rest), encodedPolylinePrecision: 5 }) };
}

const TURNS = { KEEP_LEFT: ['fork', 'slight left'], KEEP_RIGHT: ['fork', 'slight right'], BEAR_LEFT: ['turn', 'slight left'], BEAR_RIGHT: ['turn', 'slight right'], TURN_LEFT: ['turn', 'left'], TURN_RIGHT: ['turn', 'right'],
  SHARP_LEFT: ['turn', 'sharp left'], SHARP_RIGHT: ['turn', 'sharp right'], MAKE_UTURN: ['turn', 'uturn'], TRY_MAKE_UTURN: ['turn', 'uturn'], ENTRANCE_RAMP: ['on ramp', ''], ENTER_MOTORWAY: ['on ramp', ''], ENTER_FREEWAY: ['on ramp', ''], ENTER_HIGHWAY: ['on ramp', ''],
  TAKE_EXIT: ['off ramp', ''], MOTORWAY_EXIT_LEFT: ['off ramp', 'left'], MOTORWAY_EXIT_RIGHT: ['off ramp', 'right'], TAKE_FERRY: ['ferry', ''], ARRIVE: ['arrive', ''], ARRIVE_LEFT: ['arrive', 'left'], ARRIVE_RIGHT: ['arrive', 'right'] };
const QUIET = /^(DEPART|STRAIGHT|FOLLOW|WAYPOINT)/;
function maneuver(i) {
  const m = i.maneuver || '', a = +i.turnAngleInDecimalDegrees || 0;
  if (QUIET.test(m)) return null;
  if (/^ROUNDABOUT/.test(m)) return { type: 'roundabout', modifier: '', exit: i.roundaboutExitNumber };
  const t = TURNS[m] || (/^SWITCH/.test(m) ? ['fork', a < 0 ? 'slight left' : a > 0 ? 'slight right' : ''] : Math.abs(a) > 30 ? ['turn', a < 0 ? 'left' : 'right'] : null);   // consigne encore inconnue : on se fie à l'angle
  return t && { type: t[0], modifier: t[1] };
}
function read(r) {
  const ins = [];
  for (const i of r.guidance?.instructions || []) {
    const m = maneuver(i); if (!m) continue;
    const last = ins.at(-1), step = { at: i.routeOffsetInMeters, maneuver: m, name: i.street || i.roadNumbers?.[0] || '' };
    // Grand rond-point : l'entrée et la sortie sont décrites à part, une seule consigne suffit
    if (m.type === 'roundabout' && last?.maneuver.type === 'roundabout' && step.at - last.at < 350 && !(last.maneuver.exit && m.exit)) { last.maneuver.exit ??= m.exit; last.name = step.name || last.name; continue; }
    ins.push(step);
  }
  const end = r.summary.lengthInMeters, all = [{ at: 0, maneuver: { type: 'depart', modifier: '' }, name: '' }, ...ins];
  if (all.at(-1).maneuver.type !== 'arrive') all.push({ at: end, maneuver: { type: 'arrive', modifier: '' }, name: '' });
  return {
    geometry: { coordinates: r.legs.flatMap(l => l.points.map(p => [p.longitude, p.latitude])) }, distance: end, duration: r.summary.travelTimeInSeconds, live: true, delay: r.summary.trafficDelayInSeconds || 0,
    legs: [{ distance: end, steps: all.map((s, i) => ({ maneuver: s.maneuver, name: s.name, distance: (all[i + 1]?.at ?? end) - s.at })) }],
    limits: (r.sections || []).filter(s => s.sectionType === 'SPEED_LIMIT' && s.maxSpeedLimitInKmh > 0).map(s => ({ from: s.startPointIndex, to: s.endPointIndex, max: Math.round(s.maxSpeedLimitInKmh) })),
    lanes: (r.sections || []).filter(s => s.sectionType === 'LANES' && s.lanes?.length > 1 && s.lanes.some(l => l.follow) && s.lanes.some(l => !l.follow)).map(s => ({ from: s.startPointIndex, to: s.endPointIndex, lanes: s.lanes.map(l => ({ go: l.follow || '', all: l.directions || [] })) })),
    jams: (r.sections || []).filter(s => s.sectionType === 'TRAFFIC').map(s => ({ from: s.startPointIndex, to: s.endPointIndex, delay: s.delayInSeconds || 0, kind: s.simpleCategory })),
  };
}
export const readLive = d => (d.routes || []).filter(r => r.legs?.some(l => l.points?.length)).map(read);

// Bouchons placés sur un itinéraire préparé ; ceux qui se touchent n'en font qu'un
export function placeJams(r, nav, shift = 0) {
  const out = [], last = nav.cum.length - 1;
  for (const j of [...r.jams || []].sort((a, b) => a.from - b.from)) {
    const from = nav.cum[Math.min(j.from, last)] + shift, to = nav.cum[Math.min(j.to, last)] + shift, p = out.at(-1);
    if (p && from - p.to < 1000) { p.to = Math.max(p.to, to); p.delay += j.delay; if (p.kind !== j.kind) p.kind = 'JAM'; } else out.push({ from, to, delay: j.delay, kind: j.kind });
  }
  return out.filter(j => j.delay >= 60);
}
const min = s => Math.max(1, Math.round(s / 60)), mins = s => `${min(s)} minute${min(s) > 1 ? 's' : ''}`;
export const minutes = mins;
// Prévenir une fois, assez tôt, pour les bouchons d'au moins trois minutes
export function warn(nav, speed) {
  const j = nav.jams?.find(j => !j.said && j.delay >= 180 && j.from > nav.m && j.from - nav.m < Math.max(1500, speed * 120));
  if (!j) return null;
  j.said = true; const km = Math.round((j.from - nav.m) / 1000);
  return `${km >= 1 ? `Dans ${km} kilomètre${km > 1 ? 's' : ''}` : 'Juste devant'}, ${j.kind === 'ROAD_WORK' ? 'des travaux' : 'un bouchon'} : environ ${mins(j.delay)} de plus.`;
}
// Ce qui a déjà été dit ne se répète pas après une mise à jour
export const keepSaid = (jams, old = []) => jams.map(j => ({ ...j, said: old.some(o => o.said && o.from < j.to + 2000 && o.to > j.from - 2000) }));
// Limitations et files, en mètres le long de l'itinéraire préparé
export const place = (list, nav) => (list || []).map(s => ({ ...s, from: nav.cum[Math.min(s.from, nav.cum.length - 1)], to: nav.cum[Math.min(s.to, nav.cum.length - 1)] }));
export const limitAt = nav => nav.limits?.find(l => nav.m >= l.from && nav.m < l.to)?.max;
export const lanesAt = (nav, speed) => nav.lanes?.find(l => nav.m >= l.from - Math.max(250, speed * 20) && nav.m <= l.to);
const NB = ['', '', 'les deux files', 'les trois files', 'les quatre files'];
// « Gardez la file de droite » : seulement quand c'est simple à dire
export function laneText({ lanes }) {
  const on = lanes.map(l => !!l.go), n = on.filter(Boolean).length, a = on.indexOf(true), z = on.lastIndexOf(true);
  if (z - a + 1 !== n || n > 4) return null;
  const side = z === lanes.length - 1 ? 'de droite' : a === 0 ? 'de gauche' : 'du milieu';
  return n === 1 ? `Prenez la file ${side}.` : `Prenez l’une ${NB[n].replace('les', 'des')} ${side}.`;
}
