import { distance, along, searchRadius, pick, buildStory, brief, opening, kind, vote, remarkable, passages, compose, paragraphs, LENGTHS, lengthOf, pickGem, nameKey } from './core.js';
import { BADGES, add, level, goal } from './collection.js';
import { recall, nextQuestion, shuffle, spokenChoices, familyQuestion } from './quiz.js';
import { streetsNear, common, knownKind, riddle, person, trusted, tribute, overpassQuery, readOverpass, readSign } from './streets.js';
import { figure } from './noms.js';
import { exchange, guess, grave } from './duo.js';
import { PACE, loops, lighten, walkable, detours, sample, project, trail, trailsQuery, trailQuery, readTrails, readTrail, valhalla } from './routes.js';
import { cleanKey, validKey, liveURL, reassess, readLive, placeJams, warn, keepSaid, minutes, place as onRoute, limitAt, lanesAt, laneText } from './traffic.js';
import { roadAhead, prepare, progress, announce, upcoming, nextStep, calm, arrow } from './nav.js';
import { siwis, pierre, other, installed, risky, weight, loadVoice, prepare as record, forget, after, wav, LEAD } from './siwis.js';
import { pieces } from './voice/text.js';
import { DEMO } from './demo.js';
import { HOME, pack as packMove, unpack, explain, restore } from './move.js';
import { DB, family, readCode, showCode, members, stories, crossed, nearby, tidy } from './family.js';

const $ = id => document.getElementById(id);
const WIKI = 'https://fr.wikipedia.org/w/api.php';
const ROUTERS = {
  car: 'https://router.project-osrm.org/route/v1/driving/',
  bike: 'https://routing.openstreetmap.de/routed-bike/route/v1/driving/',
  foot: 'https://routing.openstreetmap.de/routed-foot/route/v1/driving/',
};
const PHOTON = 'https://photon.komoot.io/api/?', SIGN = 'https://photon.komoot.io/reverse?';
const OVERPASS = 'https://overpass-api.de/api/interpreter?data=';

// ---------- Mémoire locale ----------
const load = (k, d) => { try { return JSON.parse(localStorage.getItem(k)) ?? d; } catch { return d; } };
const save = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch { /* navigation privée */ } };
const prefs = { len: 'moyenne', gap: '45', rate: '1', rues: 'oui', silence: 'oui', theme: '', quiz: 'oui', choice: 'rare', move: 'car', voice: '', roadvoice: 'autre', duo: 'parfois', still: 'non', signal: '', cross: 'oui', ours: 'oui', famquiz: 'oui', avoid: '', orient: 'route', flow: 'oui', panel: 'petit', ...load('prefs', {}) };
prefs.len = lengthOf(prefs.len);
let log = load('log', []);
const heard = new Set(log.map(e => e.id));
const votes = load('votes', {}), taste = load('taste', {});
let asked = load('asked', []);
// Première ouverture avec la collection : on compte les lieux déjà dans le carnet
let stats = load('stats', null) || log.reduce((n, e) => { const k = kind(e); n[k] = (n[k] || 0) + 1; return n; }, {});
// Ajoute un point et rend la phrase à dire si un tampon est gagné
function collect(id) {
  const b = add(stats, id); save('stats', stats);
  if (!b) return [];
  toast(b.level === 1 ? `Nouveau tampon : ${b.name}` : `${b.name}, niveau ${b.level}`);
  return [];      // à l'écran seulement : la voix se garde pour les histoires
}
let toastTimer;
function toast(t) { const e = document.getElementById('toast'); e.textContent = t; e.hidden = false; clearTimeout(toastTimer); toastTimer = setTimeout(() => { e.hidden = true; }, 5000); }

// ---------- État ----------
let mode = null;                 // null | 'gps' | 'demo'
let pos = null;                  // { lat, lon, heading, speed, at }
let places = [], fetchedAt = null, fetchedRadius = 0, fetchedTime = 0;
let current = null;              // { place, all, from }
let paused = false, busy = false, quietUntil = 0;
let net = null, netAt = null, netRetry = 0, netFails = 0, signRetry = 0, netBusy = false;   // rues autour de nous
let commune = '', streetQuiet = 0;
let lastStreet = 0, sinceQuiz = 0; const trip = [];     // lieux racontés pendant ce trajet, pour les questions de mémoire
const missed = new Set(), toldStreets = new Set(), tripPhrases = new Set();
// Explications de rues déjà données, avec leur date. Les anciennes listes, sans date, comptent comme oubliées :
// une même phrase servait une seule fois pour toujours, et les rues finissaient par se taire.
const explained = (d => new Map(Array.isArray(d) ? [] : Object.entries(d)))(load('phrases', {}));
const remember = (...keys) => { for (const k of keys) { tripPhrases.add(k); explained.delete(k); explained.set(k, Date.now()); } save('phrases', Object.fromEntries([...explained].slice(-600))); };
const known = (street, phrase) => tripPhrases.has(phrase) || within(explained.get(phrase), .8) || within(explained.get('rue ' + street), 2.8);
const within = (at, days) => at > Date.now() - days * 864e5;
let run = 0;                     // change à chaque nouveau récit : annule les réponses en retard
let nav = null, dest = null, routing = 0, reroutedAt = 0, astray = 0, demoDest = false;
let watchId = null, simTimer = null, lock = null;

// home : accueil illustré ; plan : itinéraire prêt ; drive : en route
const view = () => {
  document.body.dataset.view = mode ? 'drive' : dest ? 'plan' : 'home';
  $('plan').hidden = !dest || !!mode || demoDest; if (dest && !mode) drawPlan();
  $('go').querySelector('span').textContent = dest ? 'Démarrer' : 'Partir sans destination';
  layout(); drawFlow();
};
const use = (svg, name, flip) => { svg.firstElementChild.setAttribute('href', `#i-${name}`); svg.style.transform = flip ? 'scaleX(-1)' : ''; };
const status = t => { $('status').textContent = t; };

// ---------- Carte ----------
const map = L.map('map', { zoomControl: false }).setView([46.8, 2.4], 6);
L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', { maxZoom: 19, attribution: '© contributeurs OpenStreetMap' }).addTo(map);
new ResizeObserver(() => map.invalidateSize()).observe($('map')); new ResizeObserver(() => layout()).observe($('mapbox'));
$('mapbox').append(map.attributionControl.getContainer());       // ne tourne pas avec la carte
const dots = L.layerGroup().addTo(map);
const flags = L.layerGroup().addTo(map);       // étapes prévues, numérotées
const line = L.polyline([], { color: '#2458e6', weight: 7, opacity: .9 }).addTo(map);
const toStart = L.polyline([], { color: '#c2188f', weight: 7, opacity: .95, dashArray: '1 12', interactive: false }).addTo(map);     // pour rejoindre une balade
const jamLines = L.layerGroup().addTo(map);     // bouchons, par-dessus le tracé
// Notre pastille : voiture, vélo ou marcheur, toujours droit ; la pointe autour montre la direction
const meIcon = () => L.divIcon({ className: 'me', html: `<i class="dir" hidden></i><svg class="i"><use href="#i-${prefs.move}"/></svg>`, iconSize: [48, 48] });
let faced = 0;
function face(heading) {
  const e = me.getElement()?.firstElementChild; if (!e || heading == null) return;
  faced += ((heading - faced) % 360 + 540) % 360 - 180;      // par le plus court chemin
  e.hidden = false; e.style.transform = `rotate(${faced}deg)`;
}
const me = L.marker([0, 0], { icon: meIcon(), keyboard: false, zIndexOffset: 1000 });
let follow = true;
// ---------- Orientation : nord en haut, ou route droit devant ----------
// La carte qui tourne est un grand carré centré sur la position : ses coins ne se voient jamais
let rot = 0, facing = null, turning = false, whole = false, touching = false, touchedAt = 0, zoomed = false, shift = 0;
function layout() {
  const box = $('mapbox'), w = box.clientWidth, h = box.clientHeight, el = $('map'); if (!w || !h) return;
  const r = box.getBoundingClientRect(), top = $('trip').hidden ? 0 : Math.max(0, $('trip').getBoundingClientRect().bottom - r.top), bottom = h - (r.bottom > $('stage').getBoundingClientRect().bottom + 1 ? 28 : 0);
  const y = top + Math.max(40, bottom - top) * (nav ? .68 : .55), want = !!mode && prefs.orient === 'route' && !whole;
  shift = nav || mode ? y - h / 2 : 0;
  if (want) {
    const s = 2 * Math.ceil(Math.hypot(w / 2, Math.max(y, h - y))) + 4;
    Object.assign(el.style, { inset: 'auto', width: s + 'px', height: s + 'px', left: Math.round(w / 2 - s / 2) + 'px', top: Math.round(y - s / 2) + 'px' });
  }
  if (want === turning) return;
  turning = want; document.body.classList.toggle('turning', want); map.options.touchZoom = map.options.doubleClickZoom = map.options.scrollWheelZoom = want ? 'center' : true;
  if (!want) { el.removeAttribute('style'); rot = 0; el.style.setProperty('--rot', '0deg'); $('orient').firstElementChild.style.transform = ''; }
  map.invalidateSize({ pan: false }); if (want) turn();
  if (pos && follow) map.setView(ahead(pos), map.getZoom(), { animate: false });
}
function turn() {
  if (!turning || facing == null) return;
  rot += ((-facing - rot) % 360 + 540) % 360 - 180;       // par le plus court chemin
  $('map').style.transform = $('orient').firstElementChild.style.transform = `rotate(${rot}deg)`; $('map').style.setProperty('--rot', rot + 'deg');
}
// Le doigt glisse sur l'écran, pas sur la carte tournée : on corrige le sens et l'échelle
map.dragging._draggable.on('predrag', function () {
  if (!turning || !rot) return;
  const d = this._newPos.subtract(this._startPos), k = this._parentScale, a = -rot * Math.PI / 180, x = d.x * k.x, y = d.y * k.y;
  this._newPos = this._startPos.add([x * Math.cos(a) - y * Math.sin(a), x * Math.sin(a) + y * Math.cos(a)]);
});
// Le bandeau couvre le haut de la carte : on place la position un peu plus bas que le centre
const ahead = (p, z = map.getZoom()) => turning || !shift ? p : map.unproject(map.project(p, z).subtract([0, shift]), z);
// Plus on va vite, plus on voit loin
function bestZoom() {
  if (!nav) return 14;
  const z = map.getZoom(), v = pos?.speed || 0; if (prefs.move === 'foot') return 17;
  return v > 25 ? 15 : v < 19 || z < 15 || z > 16 ? 16 : z;
}
const recenter = () => { follow = true; whole = zoomed = false; $('recenter').hidden = true; $('whole').setAttribute('aria-pressed', false); layout(); if (pos) map.setView(ahead(pos, bestZoom()), bestZoom()); turn(); };
map.on('dragstart', () => { follow = false; $('recenter').hidden = !pos; });
map.on('zoomstart', () => { if (touching) zoomed = true; });
$('mapbox').addEventListener('pointerdown', () => { touching = true; }, true);
for (const e of ['pointerup', 'pointercancel']) addEventListener(e, () => { if (touching) { touching = false; touchedAt = Date.now(); } }, true);
$('recenter').onclick = recenter;
function setOrient(v) { prefs.orient = $('orientset').value = v; save('prefs', prefs); $('orient').setAttribute('aria-label', v === 'route' ? 'Orientation : route droit devant. Passer au nord en haut' : 'Orientation : nord en haut. Passer à la route droit devant'); }
setOrient(prefs.orient);
$('orient').onclick = () => { setOrient(prefs.orient === 'route' ? 'nord' : 'route'); recenter(); toast(prefs.orient === 'route' ? 'Route droit devant' : 'Nord en haut'); };
$('orientset').onchange = () => { setOrient($('orientset').value); if (mode) recenter(); };
$('whole').onclick = () => { if (whole) return recenter(); whole = true; follow = false; touchedAt = Date.now(); $('recenter').hidden = false; $('whole').setAttribute('aria-pressed', true); layout(); fitLine(true); };
const zoomBy = n => { zoomed = true; touchedAt = Date.now(); const z = Math.max(5, Math.min(19, map.getZoom() + n)); if (follow && pos) map.setView(ahead(pos, z), z); else map.setZoom(z); };
$('zin').onclick = () => zoomBy(1); $('zout').onclick = () => zoomBy(-1);

// Circulation colorée sur les routes, avec la clé TomTom
map.createPane('flow').style.zIndex = 250;
let flowLayer = null;
function drawFlow() {
  const on = !!liveKey && prefs.flow === 'oui' && prefs.move === 'car' && (!!mode || !!dest);
  $('flow').hidden = !liveKey || prefs.move !== 'car'; $('flow').setAttribute('aria-pressed', prefs.flow === 'oui'); $('whole').hidden = !nav;
  if (on && !flowLayer) flowLayer = L.tileLayer(`https://api.tomtom.com/traffic/map/4/tile/flow/relative0/{z}/{x}/{y}.png?key=${encodeURIComponent(liveKey)}`, { pane: 'flow', maxZoom: 19, minZoom: 6, opacity: .75, crossOrigin: true, attribution: 'Circulation © TomTom' }).addTo(map);
  else if (!on && flowLayer) { flowLayer.remove(); flowLayer = null; }
}
$('flow').onclick = () => { prefs.flow = prefs.flow === 'oui' ? 'non' : 'oui'; save('prefs', prefs); drawFlow(); toast(prefs.flow === 'oui' ? 'Bouchons affichés' : 'Bouchons masqués'); };
setInterval(() => { if (flowLayer && document.visibilityState === 'visible') flowLayer.redraw(); }, 300000);

// Vitesse, limitation et files
function drawSpeed() {
  const on = mode === 'gps' && prefs.move === 'car' && !!pos, v = Math.round((pos?.speed || 0) * 3.6), max = on && nav && !nav.access && nav.off < 45 ? limitAt(nav) : null;
  $('speed').hidden = !on; $('kmh').textContent = v; $('limit').hidden = !max; $('limit').textContent = max || ''; $('speed').classList.toggle('fast', !!max && v > max + 3);
}
const LANES = { STRAIGHT: ['straight'], SLIGHT_RIGHT: ['slight'], RIGHT: ['turn'], SHARP_RIGHT: ['sharp'], SLIGHT_LEFT: ['slight', 1], LEFT: ['turn', 1], SHARP_LEFT: ['sharp', 1], LEFT_U_TURN: ['uturn'], RIGHT_U_TURN: ['uturn', 1] };
let shownLanes = null;
function drawLanes() {
  const l = mode === 'gps' && nav && !nav.access && !astray && nav.off < 45 && lanesAt(nav, pos.speed) || null; if (l === shownLanes) return;
  shownLanes = l; $('lanes').hidden = !l; if (!l) return $('lanes').replaceChildren();
  $('lanes').replaceChildren(...l.lanes.slice(0, 7).map(x => {
    const s = el('span', x.go ? 'on' : ''), [name, flip] = LANES[x.go || x.all[0]] || LANES.STRAIGHT; s.innerHTML = '<svg class="i"><use/></svg>'; use(s.firstElementChild, 't-' + name, flip); return s;
  }));
}

function drawPlaces() {
  dots.clearLayers();
  for (const p of places) {
    const on = current?.place.id === p.id;
    const label = document.createElement('span');
    label.textContent = p.title;     // jamais de HTML venu de l'extérieur
    const icon = L.divIcon({ className: `pin${on ? ' on' : heard.has(p.id) ? ' old' : ''}`, html: `<svg class="i"><use href="#i-${kind(p)}"/></svg>`, iconSize: on ? [46, 46] : [34, 34] });
    L.marker(p, { icon, title: p.title, alt: p.title, zIndexOffset: on ? 500 : 0 })
      .bindTooltip(label, { direction: 'top', offset: [0, -16] }).on('click', () => mode && tell(p)).addTo(dots);
  }
}

// ---------- Réseau ----------
async function getJSON(url, more) {
  const r = await fetch(url, { ...more, signal: AbortSignal.timeout(12000) });
  if (!r.ok) throw Object.assign(new Error('HTTP ' + r.status), { status: r.status, wait: +r.headers.get('retry-after') || 0 });
  const d = await r.json();
  if (d.error) throw new Error(d.error.code);   // certaines pannes arrivent avec un statut 200
  return d;
}
// L'encyclopédie limite le nombre de demandes : ce qui a été lu est gardé un mois, et après un refus on attend de plus en plus longtemps
const MONTH = 30 * 864e5;
let wikiUntil = 0, wikiFails = 0;
// Au réveil du téléphone, cette réserve peut ne jamais répondre : passé trois secondes, on lit en ligne
const soon = (p, ms = 3000) => Promise.race([p, new Promise(r => setTimeout(r, ms, null))]);
async function reread(url) {
  try { const r = await soon(caches.open('lectures').then(c => c.match(url))); return r && Date.now() - r.headers.get('x-date') < MONTH ? await r.json() : null; } catch { return null; }
}
async function retain(url, d) {
  try {
    const c = await caches.open('lectures'); await c.put(url, new Response(JSON.stringify(d), { headers: { 'x-date': String(Date.now()) } }));
    const all = await c.keys(); if (all.length > 400) for (const old of all.slice(0, 50)) await c.delete(old);
  } catch { /* navigation privée ou plus de place */ }
}
async function wiki(params) {
  const url = `${WIKI}?${new URLSearchParams({ action: 'query', format: 'json', formatversion: 2, origin: '*', ...params })}`;
  const kept = await reread(url); if (kept) return kept;
  if (Date.now() < wikiUntil) throw Object.assign(new Error('en attente'), { wait: (wikiUntil - Date.now()) / 1000 });
  try {
    const d = await getJSON(url); wikiFails = wikiUntil = 0; retain(url, d);
    for (const s of missed) toldStreets.delete(s); missed.clear();       // les noms de rues restés sans explication auront leur chance
    return d;
  } catch (e) {
    e.wait = Math.min(300, Math.max(e.wait || 0, 20 * 2 ** wikiFails++)); wikiUntil = Date.now() + e.wait * 1000; throw e;
  }
}
addEventListener('online', () => { wikiFails = wikiUntil = netFails = netRetry = signRetry = 0; });
const toPlace = p => p.coordinates?.[0] && {
  id: p.pageid, title: p.title, lat: p.coordinates[0].lat, lon: p.coordinates[0].lon,
  description: p.description || '', length: p.length || 0, thumb: p.thumbnail?.source || '',
};
const PROPS = { prop: 'coordinates|description|info|pageimages', piprop: 'thumbnail', pithumbsize: 320, pilimit: 50, colimit: 50 };

// Les cinquante lieux les plus proches, en une seule demande : en ville ils sont tout près, à la campagne ils vont jusqu'à dix kilomètres.
// La position est arrondie au kilomètre : le même trajet, plus tard, redonne la même demande.
async function refreshPlaces() {
  const here = { lat: +pos.lat.toFixed(2), lon: +pos.lon.toFixed(2) };
  const d = await wiki({ ...PROPS, generator: 'geosearch', ggscoord: `${here.lat}|${here.lon}`, ggsradius: 10000, ggslimit: 50 });
  places = (d.query?.pages || []).map(toPlace).filter(Boolean);
  fetchedAt = { ...pos }; fetchedRadius = places.length < 45 ? 10000 : Math.max(...places.map(p => distance(here, p))); fetchedTime = Date.now();
  drawPlaces();
}
async function article(id) {
  const d = await wiki({ prop: 'extracts', explaintext: 1, exsectionformat: 'wiki', pageids: id });
  return d.query?.pages?.[0]?.extract || '';
}

// ---------- Pépites « Le saviez-vous ? » ----------
let gems = [];
const rare = () => prefs.choice === 'rare';
getJSON('data/gems.json').then(d => {
  gems = d.places.map(([id, title, lat, lon, description, ...texts]) => ({ id, title, lat, lon, description, texts, short: d.short?.[id] || texts[0], long: d.long?.[id] || '', length: 0, thumb: '' }));
}).catch(() => {});
// Une histoire est due au départ et quand on touche « Autre lieu » : là, on ne reste jamais muet
let owed = false, toldAt = 0;
const WIDE = 40000;
const again = () => {        // la pépite des environs entendue il y a le plus longtemps, jamais deux fois dans le même trajet
  const at = new Map(log.map(e => [e.id, e.at]));
  return gems.filter(g => heard.has(g.id) && !trip.some(t => t.id === g.id) && distance(pos, g) < WIDE)
    .sort((a, b) => (at.get(a.id) || 0) - (at.get(b.id) || 0))[0];
};
const gemRadius = () => prefs.move === 'foot' && (pos.speed || 0) < 4 ? 3000 : 12000;
// Articles déjà lus sans rien d'étonnant : on ne les relit pas
const dull = new Set(load('dull', [])), found = new Map();
let reads = [], readAt = 0;
async function findRemarkable(place) {
  if (dull.has(place.id)) return null;
  if (!found.has(place.id)) {
    readAt = Date.now();
    const parts = passages(await article(place.id), LENGTHS[prefs.len]).flat();
    if (!parts.length) { dull.add(place.id); save('dull', [...dull].slice(-3000)); return null; }
    found.set(place.id, parts);
  }
  return found.get(place.id);
}

// ---------- Voix ----------
const synth = window.speechSynthesis;
let voices = [];
function loadVoices() {
  voices = (synth?.getVoices() || []).filter(v => /^fr/i.test(v.lang));
  $('voice').replaceChildren(new Option('Siwis (femme)', ''), new Option('Pierre (homme)', 'pierre'), new Option('Voix du téléphone', 'sys'), ...voices.map(v => new Option(v.name, v.voiceURI)));
  $('voice').value = ['sys', 'pierre'].includes(prefs.voice) || voices.some(v => v.voiceURI === prefs.voice) ? prefs.voice : '';
}
loadVoices(); synth?.addEventListener?.('voiceschanged', loadVoices);

// iPhone : le mode silencieux coupe la voix des pages web. On se déclare lecteur audio, et une piste
// muette en boucle garde cette session ouverte. À appeler pendant un toucher.
const IOS = /iP(hone|ad|od)/.test(navigator.userAgent) || (/Mac/.test(navigator.platform) && navigator.maxTouchPoints > 1);
const SILENCE = URL.createObjectURL(new Blob([wav(new Float32Array(8000), 8000, 0, 0)], { type: 'audio/wav' }));
// Deux lecteurs débloqués au premier toucher, qui se relaient : changer la source d'un lecteur efface le son
// pas encore sorti du haut-parleur, donc la fin de la phrase quand il y a du retard (Bluetooth, voiture)
const players = [new Audio(), new Audio()];
let player = players[0], playTimer = null;
const GAP = .7;                   // secondes entre la fin d'une phrase et le début de la suivante
let listening = null, aloud = false;      // histoire de famille en cours ; aloud : demandée par le bouton « Écouter »
let mute = null, unlocked = false, unlocking = false;
function openSound() {
  if (still()) {      // rien n'est dit : on ne prend pas la main sur la musique du téléphone
    mute?.pause(); try { if (navigator.audioSession) navigator.audioSession.type = 'ambient'; } catch { /* ancien iOS */ }
    if (prefs.signal === 'son' && !bell.ready) { bell.src = SILENCE; bell.play().then(() => { bell.ready = true; }, () => {}); }
    return;
  }
  if ((mode || listening) && !unlocked) {
    unlocking = true;
    // Remplacé par une vraie phrase avant la fin (AbortError) : le toucher a quand même compté
    Promise.all(players.map(p => { p.src = SILENCE; return p.play().then(() => true, e => e.name !== 'NotAllowedError'); }))
      .then(ok => { unlocked = ok.every(Boolean); unlocking = false; });
  }
  if (!IOS) return;
  const on = prefs.silence === 'oui' && !!(mode || listening);
  try { if (navigator.audioSession) navigator.audioSession.type = on ? 'playback' : 'auto'; } catch { /* ancien iOS */ }
  if (!on) { mute?.pause(); return; }
  if (!mute) {
    mute = new Audio(SILENCE); mute.loop = true;
  }
  mute.play().catch(() => {});
}

// Écran de la voiture et écran verrouillé : le nom de l'application plutôt que l'adresse du site
const media = navigator.mediaSession;
function nowPlaying(title) {
  if (!media || !window.MediaMetadata) return;
  if (title) media.metadata = new MediaMetadata({ title, artist: title === 'Aventuroad' ? 'Récits de route' : 'Aventuroad', album: 'Aventuroad',
    artwork: [192, 512].map(n => ({ src: new URL(`icon-${n}.png`, location.href).href, sizes: `${n}x${n}`, type: 'image/png' })) });
  media.playbackState = !mode ? 'none' : paused ? 'paused' : 'playing';
}
for (const [action, f] of [['play', () => { openSound(); setPaused(false); }], ['pause', () => setPaused(true)], ['nexttrack', () => $('next').click()]])
  try { media?.setActionHandler(action, () => { if (mode) f(); }); } catch { /* bouton non géré */ }

// Une phrase à la fois : Chrome coupe les longs textes, et la pause native ne marche pas sur Android.
// Les consignes de route passent devant le récit, même en pause ; le récit reprend ensuite là où il s'était arrêté.
const speech = { queue: [], i: 0, token: 0, live: null, done: null, urgent: null,
  next: null,    // annonce lointaine qui attend la fin de la phrase
  now: null,     // phrase de récit en train d'être dite : { text, kind, at() }
  mark: null };  // où reprendre une phrase coupée : { text, kind, at }
function bookmark() {
  const n = speech.now; speech.now = null;
  if (n) speech.mark = { text: n.text, kind: n.kind, at: n.at() };
}
// ---------- Mode silencieux ----------
// À pied seulement : tout s'affiche, un signal prévient, rien n'est dit. En voiture ou à vélo, on ne lit pas en roulant.
const canBuzz = 'vibrate' in navigator && !IOS, bell = new Audio();      // Safari ne sait pas faire vibrer l'iPhone
const HURRY = 'Vous allez trop vite pour lire. Les récits attendent que vous marchiez.';
let rushed = 0, tooFast = false, wasStill = false, shown = null, tapAt = 0;
addEventListener('pointerdown', () => { tapAt = Date.now(); }, { capture: true, passive: true });
const still = () => prefs.still === 'oui' && prefs.move === 'foot' && !(listening && aloud) && !(nav?.access && nav.by === 'car');
const SIGNAL = { gauche: [[90, 110, 90], [880, 620]], droite: [[350], [660]], arrivee: [[350, 150, 350], [660, 830, 990]], info: [[180], [740]], recit: [[50], [520]] };
const tones = {};
function tone(kind) {
  return tones[kind] ||= URL.createObjectURL(new Blob([wav(Float32Array.from({ length: SIGNAL[kind][1].length * 4000 }, (_, i) => .12 * Math.sin(2 * Math.PI * SIGNAL[kind][1][Math.floor(i / 4000)] * i / 22050) * Math.exp(-(i % 4000) / 1300)), 22050, .1, 0)], { type: 'audio/wav' }));
}
const meaning = t => /destination|arriv|au départ|au bout/i.test(t) ? 'arrivee' : /(gauche|droite)/i.exec(t)?.[1].toLowerCase() || 'info';
function signal(kind) {
  if (canBuzz) navigator.vibrate(SIGNAL[kind][0]);
  if (prefs.signal === 'son') { bell.src = tone(kind); bell.play().catch(() => {}); }
  const e = kind === 'recit' ? $('sheet') : $('trip').hidden ? $('toast') : $('trip');
  e.classList.remove('signal'); void e.offsetWidth; e.classList.add('signal');
}
// L'équivalent muet de la voix : affiche, prévient, laisse le temps de lire
function show(text, urgent, go) {
  if (urgent) {
    if (/^C’est parti/.test(text)) return go();
    const kind = meaning(text); if (kind === 'arrivee' || kind === 'info' || $('trip').hidden) toast(text);
    signal(kind); return setTimeout(go, 1200);
  }
  $('text').textContent = current?.asking || text;
  if (shown !== text) { shown = text; $('sheet').scrollTop = 0; if (Date.now() - tapAt > 1500) signal('recit'); }
  setTimeout(go, current?.asking ? 1000 : Math.max(8000, text.length * 65));
}
function stillUI() {
  const foot = prefs.move === 'foot', on = prefs.still === 'oui';
  $('stillrow').hidden = $('stillbtn').hidden = !foot; $('still').checked = on; $('stillbtn').setAttribute('aria-pressed', on);
}
// Passe d'un mode à l'autre sans perdre le récit en cours
function switchStill() {
  wasStill = still(); openSound(); shown = null; const c = current;
  if (speech.done && c?.all?.length && !c.quiz && !paused) { hush(); startPart(c.all.slice(0, c.from)); }
  else { speech.token++; quiet(); if (still() && speech.done) { speech.queue = joined(speech.queue.slice(speech.i)); speech.i = 0; } if (speech.urgent || (speech.done && !paused)) sayNext(); }
}
function setStill(on) {
  prefs.still = on ? 'oui' : 'non'; save('prefs', prefs); stillUI();
  if (!mode || listening && aloud) return;
  if (!on && synth) { const u = new SpeechSynthesisUtterance(' '); u.volume = 0; synth.speak(u); }      // iPhone : la voix se débloque pendant un toucher
  switchStill(); toast(on ? 'Mode silencieux : rien ne sera dit' : 'La voix est de retour');
}
$('still').onchange = () => setStill($('still').checked);
$('stillbtn').onclick = () => setStill(prefs.still !== 'oui');
$('stilltext').textContent = canBuzz ? 'Rien n’est dit. Tout s’affiche, et le téléphone vibre.' : 'Rien n’est dit. Tout s’affiche, et l’écran vous fait signe.';
$('signal').options[0].textContent = canBuzz ? 'Vibration' : 'Écran seul'; $('signal').options[1].textContent = canBuzz ? 'Vibration et petit son' : 'Petit son';
$('signaltext').textContent = 'Le mode silencieux existe seulement à pied. ' + (canBuzz ? 'Deux vibrations : à gauche. Une longue : à droite. Deux longues : l’arrivée. Une toute courte : une histoire à lire.'
  : 'L’iPhone ne laisse pas un site le faire vibrer : le bandeau clignote, ou un petit son vous prévient.');
stillUI();

// Les récits ont une voix, la route a l'autre : on sait tout de suite si c'est une histoire ou une direction
const teller = () => prefs.voice === '' ? siwis : prefs.voice === 'pierre' ? pierre : null;      // null : voix du téléphone
const twoVoices = () => prefs.roadvoice !== 'meme';
function natural(road) {
  const v = teller(); if (!v) return null;
  return (road && twoVoices() ? [other(v), v] : [v, other(v)]).find(x => x.state === 'ready') || null;
}
const sexOf = v => !v ? '' : /thomas|nicolas|daniel|jacques|henri|claude|paul|antoine|alain|gérard|rémy|yves|maurice|jérôme/i.test(v.name) ? 'm' : /am[ée]lie|audrey|aur[ée]lie|marie|chantal|hortense|julie|denise|[ée]loise|virginie|google/i.test(v.name) ? 'f' : '';
// Voix du téléphone : pour la route, une voix française de l'autre sexe s'il y en a une
function phoneVoice(road) {
  const own = voices.find(v => v.voiceURI === prefs.voice); if (!road || !twoVoices()) return own;
  const mine = teller()?.sex || sexOf(own || voices.find(v => v.default)), want = mine === 'f' ? 'm' : 'f';
  return mine && voices.find(v => /fr.FR/i.test(v.lang) && sexOf(v) === want) || own;
}
function quiet() { synth?.cancel(); clearInterval(playTimer); player.onended = player.onerror = null;
  if (!unlocking && !player.spoken) player.pause();     // phrase finie : on laisse sortir sa fin
}
// Joue une phrase sur l'autre lecteur et appelle `next` peu après la fin de la parole
function play(url, end, next, fail) {
  clearInterval(playTimer); player.onended = player.onerror = null;
  player = players[player === players[0] ? 1 : 0];
  const p = player; p.spoken = false; p.src = url;
  const finish = () => { if (p.spoken) return; p.spoken = true; clearInterval(playTimer); next(); };
  p.onended = finish; p.onerror = fail;
  // iPhone suspend le son sans prévenir (demande d'autorisation, appel, Siri) : on relance, puis on passe la main.
  // Sans cela, l'application attendrait pour toujours la fin d'une phrase.
  let last = -1, alive = Date.now(), tries = 0;
  playTimer = setInterval(() => {
    const t = p.currentTime;
    if (p.ended || (end && t >= end + LEAD + GAP)) return finish();
    if (speech.next && speech.now && t >= speech.now.stop) return guide(speech.next);
    if (t !== last) { last = t; alive = Date.now(); return; }
    if (Date.now() - alive < 2000) return;
    alive = Date.now();
    if (++tries > 2) { clearInterval(playTimer); p.onended = p.onerror = null; p.pause(); fail(); }
    else p.play().catch(() => {});
  }, 40);
  p.play().catch(fail);
}
// Les phrases qui se suivent sont réunies : le récit est lu d'un trait
function joined(list) {
  if (still()) {      // à lire : le récit entier d'un coup
    const out = []; for (const t of list) if (typeof t === 'string') typeof out.at(-1) === 'string' ? out[out.length - 1] += '\n\n' + t : out.push(t); else if (!t.say) out.push(t);
    return out;
  }
  const out = []; let run = [];
  for (const t of list) if (typeof t === 'string') run.push(t); else { out.push(...paragraphs(run), t); run = []; }
  return [...out, ...paragraphs(run)];
}
// Les deux voix se parlent : de temps en temps, et seulement si on peut les distinguer
let cutShort = false, duoUsed = load('duo', []), talkedAt = 0, yieldedAt = 0, sinceTalk = 0;
const duet = () => prefs.duo !== 'non' && !still() && twoVoices() && (teller() && natural() ? siwis.state === 'ready' && pierre.state === 'ready'
  : !!phoneVoice(true) && phoneVoice(true) !== phoneVoice(false));
function talk(...themes) {
  const e = exchange(themes, duoUsed); if (!e) return [];
  duoUsed = [...duoUsed, e[0].ex.text].slice(-60); save('duo', duoUsed); return e;
}
const chat = theme => { if (!duet()) return; const l = talk(theme); if (l.length) { talkedAt = Date.now(); speak(l, () => {}); } };
const chatty = () => prefs.duo === 'souvent';
// Un échange autour d'un récit : { avant, apres }. Une demande de parole, ou une réaction, jamais les deux.
function around(theme, told, ask = true) {
  sinceTalk++;
  if (!duet() || (!chatty() && (sinceTalk < 2 || Date.now() - talkedAt < 180000) && talkedAt)) return { avant: [], apres: [] };
  const sad = grave(told.join(' ')); if (sad) return { avant: [], apres: [] };
  sinceTalk = 0; talkedAt = Date.now();
  return ask && Math.random() < .4 ? { avant: talk('avant'), apres: [] } : { avant: [], apres: talk(...(told.some(t => /légende/i.test(t)) ? ['legend'] : []), theme, 'tous') };
}
function speak(queue, done) { queue = joined(queue); cutShort = false; Object.assign(speech, { queue, done, i: 0, now: null, mark: null }); if (!speech.urgent) sayNext(); }
function guide(text, soft) {
  // Une annonce lointaine attend la fin de la phrase en cours
  const n = speech.now;
  if (soft && n?.kind === 'siwis' && !player.spoken) {
    const t = player.currentTime, stop = n.stops.map(x => x + LEAD - .1).find(x => x > t);
    if ((stop ?? n.end + LEAD) - t < 7) { n.stop = stop ?? Infinity; speech.next = text; return; }
  }
  // Une direction met fin au bavardage. Lointaine, elle laisse finir la réplique.
  const it = speech.done && !speech.urgent && speech.queue[speech.i];
  if (it?.ex) { it.ex.off = true; cutShort ||= it.ex.on; if (soft && it.ex.on) { speech.next = text; return; } }
  bookmark(); speech.next = null; speech.urgent = text; speech.token++; quiet(); sayNext();
}
// Barre d'avancement et animation du lecteur
function paint() {
  document.body.classList.toggle('speaking', !still() && !!(speech.urgent || (speech.done && !paused)));
  const n = speech.done ? speech.queue.length : 0;
  $('steps').replaceChildren(...Array.from({ length: n }, (_, i) => { const e = document.createElement('i'); e.className = i < speech.i ? 'past' : i === speech.i ? 'now' : ''; return e; }));
}
function sayNext() {
  paint();
  const token = ++speech.token, urgent = speech.urgent;
  if (!urgent) {
    if (paused) return;
    if (speech.i >= speech.queue.length) { const f = speech.done; speech.done = null; f?.(); paint(); return; }
  }
  let text = urgent || speech.queue[speech.i], item = null;
  if (text.say) {      // réplique : abandonnée si un virage approche
    item = text; text = item.say;
    if (!item.ex.on && nav && pos && (!calm(nav.access || nav, pos.speed * 1.5) || !item.ex.quick && upcoming(nav.access || nav, pos.speed))) item.ex.off = true;
    if (item.ex.off || still()) { speech.i++; return sayNext(); }
    item.ex.on = true;
  }
  const second = !!urgent || item?.by === 'b';
  if (typeof text === 'object') {      // { wait: ms } ou { run: fonction }, pour le quiz
    text.run?.();
    if (token !== speech.token) return;
    setTimeout(() => { if (token === speech.token) { speech.i++; sayNext(); } }, text.wait || 0); return;
  }
  if (item) status('— ' + text);          // le récit reste affiché
  else if (still()) ;
  else if (!urgent) $('text').textContent = (current?.asking || text).replace(/ ([:;?!»])/g, '\u00a0$1');
  const mark = !urgent && speech.mark?.text === text ? speech.mark : null;
  const go = () => {
    if (token !== speech.token) return;
    if (urgent) speech.urgent = null; else { speech.i++; speech.now = null; if (!item) speech.mark = null; }
    if (speech.next) { speech.urgent = speech.next; speech.next = null; }
    // Le récit a été coupé par une direction : la voix de la route rend la parole
    else if (urgent && !paused && speech.done && (speech.mark || cutShort) && speech.queue.slice(speech.i).some(t => typeof t === 'string') && !current?.quiz && Date.now() - yieldedAt > (chatty() ? 45000 : 150000) && duet()) {
      yieldedAt = Date.now(); cutShort = false; const l = talk('rend'); if (l[0]) l[0].ex.quick = true; speech.queue.splice(speech.i, 0, ...l);
    }
    sayNext();
  };
  if (still()) return show(text, urgent, go);
  const who = natural(second)?.id;
  if (who) {
    const speed = +prefs.rate, url = record(text, speed, true, who);
    if (!urgent) speech.queue.slice(speech.i + 1, speech.i + 5).filter(t => typeof t === 'string' || t.say).slice(0, 2).forEach(t => record(t.say || t, speed, false, natural(t.by === 'b')?.id || who).catch(() => {}));
    // Si le calcul traîne, la voix du téléphone prend le relais : une consigne ne doit pas arriver en retard
    let over = false;
    const relay = () => { if (over || token !== speech.token) return; over = true; clearTimeout(late); saySystem(text, urgent, token, go, mark, second); };
    const late = setTimeout(relay, urgent ? 2500 : 12000 + text.length * 40);
    url.then(u => {
      if (over || token !== speech.token) return clearTimeout(late);
      clearTimeout(late);
      const part = after(u, mark?.kind === 'siwis' ? mark.at : 0);
      if (!urgent && !item) speech.now = { text, kind: 'siwis', at: () => part.from + Math.max(0, player.currentTime - LEAD), end: part.end, stops: part.stops, stop: Infinity };
      play(part.url, part.end, go, relay);
    }, relay);
    return;
  }
  saySystem(text, urgent, token, go, mark, second);
}
function saySystem(text, urgent, token, go, mark, second) {
  const start = mark?.kind === 'sys' ? mark.at : 0;
  let char = start;
  if (!urgent && !speech.queue[speech.i]?.say) speech.now = { text, kind: 'sys', at: () => char };
  // Phrase par phrase : Chrome coupe les longs textes
  let at = start; const list = pieces(text.slice(start)).map(t => { const i = text.indexOf(t, at); at = i + t.length; return { t, i }; });
  const next = () => {
    if (token !== speech.token) return;
    const s = list.shift(); if (!s) return go();
    char = s.i;
    if (speech.next && !urgent && s.i > start) return guide(speech.next);
    // Secours si le moteur vocal est muet ou n'annonce jamais la fin
    let over = false; const step = () => { if (over) return; over = true; clearTimeout(limit); next(); };
    const limit = setTimeout(() => { if (token === speech.token && !over) { synth?.cancel(); step(); } }, synth ? 8000 + s.t.length * 160 : 1500 + s.t.length * 65);
    if (!synth) return;
    const u = speech.live = new SpeechSynthesisUtterance(s.t);   // référence gardée, sinon « end » peut se perdre
    u.lang = 'fr-FR'; u.rate = +prefs.rate;
    const v = phoneVoice(second);
    if (v) u.voice = v;
    u.onend = step;
    u.onerror = e => {
      if (over || token !== speech.token) return clearTimeout(limit);
      clearTimeout(limit);
      if (urgent) return step();
      if (e.error === 'not-allowed') { over = true; setPaused(true); status('Le téléphone a bloqué la voix. Touchez le bouton lecture.'); }
      else setTimeout(step, 1500 + s.t.length * 65);   // le texte reste lisible à l'écran
    };
    synth.speak(u);
  };
  next();
}
// Fait taire le récit, jamais une consigne en cours
function hush() {
  speech.done = null; speech.queue = []; speech.i = 0; speech.now = speech.mark = null; forget();
  if (!speech.urgent) { speech.token++; quiet(); }
  if (speech.next) guide(speech.next);
  paint();
}
function setPaused(p) {
  paused = p; nowPlaying();
  $('pause').setAttribute('aria-label', p ? 'Reprendre' : 'Pause'); $('pause').classList.toggle('off', p);
  if (p) { if (!speech.urgent) { bookmark(); speech.token++; quiet(); } if (speech.next) guide(speech.next); status(nav ? 'Récits en pause, le guidage continue' : 'En pause'); }
  else { status(current ? 'Récit en cours' : 'À l’écoute du paysage…'); if (speech.done && !speech.urgent) sayNext(); }
  paint();
}

// ---------- Récit ----------
const talking = () => !!(speech.done || speech.urgent);

// Une pépite est déjà écrite : résumé, histoire complète, ou histoire et suite selon la longueur choisie
// Rend false si l'article n'a pas pu être lu
async function tell(place, hello, gem) {
  gem ||= gems.find(g => g.id === place.id);
  const id = ++run; listening = null;
  hush(); if (paused) setPaused(false);
  busy = true; status(`Je me renseigne sur ${place.title}…`);
  let told, rest = [];
  try {
    if (!gem) ({ told, rest } = compose(await article(place.id), prefs.len));
    else if (Array.isArray(gem)) told = gem;       // passage déjà choisi dans l'article
    else if (prefs.len === 'courte') { told = [gem.short]; rest = gem.texts.filter(t => t !== gem.short); }
    else told = prefs.len === 'longue' && gem.long ? [...gem.texts, gem.long] : gem.texts;
    if (gem?.long && prefs.len !== 'longue') rest = [...rest, gem.long];
  }
  catch (e) { if (id === run) { busy = false; offline(e); } return false; }
  const texts = !!gem;
  if (id !== run) return;
  const fresh = !heard.has(place.id);
  busy = false; heard.add(place.id);
  if (!texts && told.length < 2) { status('Pas assez à raconter ici, je cherche plus loin.'); drawPlaces(); return; }
  const theme = kind(place);
  current = { place, all: [...told, ...rest], from: told.length, lazy: texts, key: 'p' + place.id, theme };
  owed = false; toldAt = Date.now();
  sinceQuiz++; trip.push({ id: place.id, title: place.title, clue: texts ? told[0] : told[1] });
  const won = fresh ? [...collect(theme), ...(told.some(t => /légende/i.test(t)) ? collect('legend') : [])] : [];
  log = [{ id: place.id, title: place.title, description: place.description, lat: place.lat, lon: place.lon, text: told.join(' ').slice(0, 1400), at: Date.now() }, ...log.filter(e => e.id !== place.id)].slice(0, 500);
  save('log', log);
  if (mode === 'gps' && fresh) shareStories([{ ...place, text: told.join(' '), at: Date.now() }]);
  const intro = hello || opening(place, pos, pos.heading);
  $('story').hidden = false; $('title').textContent = place.title;
  $('where').textContent = hello ? 'Vous êtes ici' : intro.split(' : ')[0];
  badge(kind(place)); $('photo').hidden = !place.thumb; if (place.thumb) $('photo').src = place.thumb; else $('photo').removeAttribute('src');
  credit(place.id);
  drawPlaces();
  const duo = around(theme, told);
  card(); startPart([...duo.avant, ...(still() ? [] : [intro]), ...told, ...duo.apres, ...won]);      // à lire, le titre suffit
}
// Votes pour un récit, réponses pour un quiz
function card(quiz) {
  $('choices').hidden = !quiz; $('votes').hidden = !!quiz;
  const v = votes[current?.key] || 0;
  $('like').setAttribute('aria-pressed', v > 0); $('nope').setAttribute('aria-pressed', v < 0);
}
function voted(v) {
  if (!current?.key) return;
  const now = vote(votes, taste, current.key, current.theme, v); save('votes', votes); save('taste', taste); card();
  if (now < 0 && speech.done) { hush(); quietUntil = Date.now() + 5000; streetQuiet = Date.now() + 12000; if (paused) setPaused(false); }
  status(now > 0 ? 'C’est noté, il y en aura d’autres comme ça.' : now < 0 ? 'C’est noté, il y en aura moins.' : 'Vote annulé.');
}
$('like').onclick = () => voted(1);
$('nope').onclick = () => voted(-1);

// ---------- Quiz ----------
// Au volant ou au guidon, on répond à voix haute : pas de boutons à toucher
const touchable = () => mode === 'demo' || prefs.move === 'foot' || prefs.quiz === 'passager' || (pos?.speed || 0) < 1;
function ask(question, sub = 'Quiz') {
  const good = question.choices[0], choices = shuffle(question.choices), tap = touchable();
  let done = false;
  current = { place: { id: null }, all: [], from: 0, quiz: true, street: true, asking: question.q };
  const card0 = current;
  sinceQuiz = 0;
  asked = [...asked, question.id].slice(-60); save('asked', asked);
  const reveal = () => { done = true; card0.asking = null; status('La réponse'); for (const b of $('choices').children) { b.disabled = true; b.classList.toggle('good', b.dataset.c === good); } };
  const end = [`La réponse : ${good}.`, question.why].filter(Boolean);
  $('choices').replaceChildren(...choices.map((c, i) => {
    const b = document.createElement(tap ? 'button' : 'p'), n = document.createElement('b');
    n.textContent = i + 1; b.append(n, c); b.dataset.c = c;
    if (tap) b.onclick = () => {
      if (done) return;
      reveal(); if (paused) setPaused(false);
      const right = c === good; if (!right) b.classList.add('bad');
      const won = right ? collect('quiz') : [];
      hush(); startPart([...(right ? ['Bravo !', question.why] : ['Raté !', ...end]).filter(Boolean), ...won]);
    };
    return b;
  }));
  $('story').hidden = false; $('title').textContent = sub; $('where').textContent = tap ? 'Touchez votre réponse' : 'Répondez à voix haute';
  badge('quiz'); $('photo').hidden = true; credit(null); card(true); drawPlaces();
  const g = duet() && Math.random() < .5 && guess(choices, good);
  startPart([question.q, spokenChoices(choices), ...(g ? [{ wait: 3500 }, ...g.say, { wait: 2500 }] : [{ wait: still() ? 40000 : 6000 }]), { run: reveal }, ...end, ...(g ? g.after : [])]);
}
function quizNow() {
  // Une fois sur deux, une question sur ce qu'on vient d'entendre
  let q = trip.length >= 3 && Math.random() < .5 ? recall(trip.slice(-8)) : null;
  if (q && asked.includes(q.id)) q = null;
  if (!q && prefs.famquiz === 'oui' && fam.me && Math.random() < .4) q = familyQuestion(stories(fam.data), fam.me.id, asked);
  if (!q && !(q = nextQuestion(asked))) { asked = []; q = nextQuestion(asked); }
  ask(q);
}
$('askquiz').onclick = () => { if (!pos) return; run++; busy = false; hush(); if (paused) setPaused(false); quizNow(); };

$('photo').onerror = () => { $('photo').hidden = true; };
function badge(name) { use($('badge').firstElementChild, name); }
function credit(id) { $('source').hidden = !id; if (id) $('source').href = typeof id === 'string' ? `https://fr.wikipedia.org/wiki/${encodeURIComponent(id)}` : `https://fr.wikipedia.org/?curid=${id}`; }
function startPart(list) {
  nowPlaying($('title').textContent);
  status(current.asking ? 'À vous de jouer' : current.quiz ? 'La réponse' : still() ? 'À lire' : 'Récit en cours');
  $('more').disabled = !current.lazy && current.from >= current.all.length;
  speak(list, () => {
    streetQuiet = Date.now() + (current.street ? 40000 : 12000);      // après une rue, un lieu passe avant la rue suivante
    quietUntil = Math.max(quietUntil, Date.now() + (current.street ? 15 : +prefs.gap) * 1000);
    status('Récit terminé. Le prochain viendra tout seul.');
  });
}
$('more').onclick = async () => {
  if (!current) return;
  if (current.lazy) {       // pépite : la suite vient de l'article complet
    const c = current; $('more').disabled = true;
    try { const more = buildStory(await article(c.place.id)); c.all = [...c.all, ...more.filter(t => !c.all.some(x => x.includes(t)))]; c.lazy = false; }
    catch { if (c === current) { $('more').disabled = false; status('Pas de réseau pour lire la suite.'); } return; }
    if (c !== current) return;
  }
  if (paused) setPaused(false);
  const add = current.all.slice(current.from, current.from + 8);
  current.from += 8; $('more').disabled = !current.lazy && current.from >= current.all.length;
  // Si le récit n'est pas fini, la suite s'ajoute derrière, sans l'interrompre
  if (speech.done && !still()) { speech.queue.push(...paragraphs(add)); paint(); } else startPart(add);
};
$('next').onclick = () => {
  run++; busy = false; hush(); if (paused) setPaused(false);
  quietUntil = 0; owed = true; status('Je cherche un autre lieu…'); think();
};
$('pause').onclick = () => { openSound(); setPaused(!paused); };

function offline(e) {
  if (!e?.wait) { console.error(e); status('Un petit souci de mon côté. Je passe à la suite.'); return; }      // une erreur de l'application n'est pas une panne de réseau
  const wait = e.wait;
  status(`${navigator.onLine ? 'Les histoires en ligne ne répondent pas' : 'Pas de réseau ici'}. Je réessaie dans ${wait < 50 ? 'un instant' : wait < 90 ? 'une minute' : `${Math.round(wait / 60)} minutes`}.`);
}
// Les histoires embarquées, qui ne demandent aucun réseau
const nearGem = radius => pickGem(unplanned(gems), pos, pos.heading, radius, heard, taste);
const longSilence = () => owed || Date.now() - toldAt > 300000;
// En ligne, plus rien ne répond : l'application raconte ce qu'elle a déjà
async function instead() {
  const g = nearGem(gemRadius()) || longSilence() && (nearGem(WIDE) || again());
  if (g) await tell(g, null, g);
}

// ---------- Rues et communes ----------
async function refreshNet() {
  const radius = Math.round(Math.max(350, Math.min(1000, (pos.speed || 0) * 60))), full = Date.now() >= netRetry;
  if (netBusy || (!full && Date.now() < signRetry) || (netAt && distance(netAt, pos) < netAt.radius * .6)) return;
  netBusy = true;
  const here = { ...pos, radius: full ? radius : 60 };
  try {
    // Quand le plan des rues ne répond pas, un autre service donne au moins le nom de celle où l'on est
    const n = full ? readOverpass(await getJSON(OVERPASS + encodeURIComponent(overpassQuery(here, radius))))
      : readSign(await getJSON(SIGN + new URLSearchParams({ lat: here.lat.toFixed(5), lon: here.lon.toFixed(5), lang: 'fr', layer: 'street', limit: 1, radius: .1 })), here);
    if (mode) { net = n; netAt = here; }
    if (full) netFails = 0; else signRetry = Date.now() + 8000;
  } catch (e) {     // sans les rues, les lieux continuent
    if (full) netRetry = Date.now() + Math.max(Math.min(600, 60 * 2 ** netFails++), e.wait || 0) * 1000; else signRetry = Date.now() + 45000;
  } finally { netBusy = false; }
}
const ABOUT = { prop: 'extracts|pageprops|description', ppprop: 'disambiguation', explaintext: 1, exsectionformat: 'wiki', redirects: 1 };
async function page(title) {
  const p = (await wiki({ ...ABOUT, titles: title })).query?.pages?.[0];
  return p && !p.missing && p.extract && p.pageprops?.disambiguation == null ? p : null;
}
// Ce qu'on peut dire d'une rue, du plus sûr au plus général
async function streetStory(s) {
  // D'abord ce qui est déjà dans l'application
  const star = !s.place && figure(s.name); if (star) return star;
  const who = s.place ? null : person(s.name);
  const word = common(s.name, pos, s.place); if (word) return word;
  try { const it = await readStreet(s, who); if (it) return it; }
  catch { missed.add(s.name + commune); }
  if (s.place) return null;
  const kind = knownKind(s.name); return kind && { all: [kind] };
}
const LATER = { later: true };
async function named(id) {
  const q = new URLSearchParams({ action: 'wbgetentities', format: 'json', origin: '*', ids: id, props: 'sitelinks', sitefilter: 'frwiki' });
  return (await getJSON('https://www.wikidata.org/w/api.php?' + q).catch(() => null))?.entities?.[id]?.sitelinks?.frwiki?.title || '';
}
async function readStreet(s, who) {
  if (rare()) {
    const tagged = /^Q\d+$/.test(s.wikidata); if (!who && !tagged) return null;
    if (Date.now() - readAt < 6000) return LATER;      // une lecture à la fois : cette rue sera reprise dans un instant
    readAt = Date.now();
    // Le plan dit parfois lui-même de qui il s'agit : plus sûr que le nom seul
    const title = tagged && await named(s.wikidata), p = title ? await page(title) : who && await page(who);
    if (!p || !title && !trusted(s.name, who, p.title, p.extract)) return null;
    const all = tribute(p, remarkable(p.extract), !!title);
    return all && { id: p.pageid, all };
  }
  if (s.wikidata || s.origin) {
    let title = '', desc = s.origin;
    if (/^Q\d+$/.test(s.wikidata) && Date.now() >= wikiUntil) {
      const q = new URLSearchParams({ action: 'wbgetentities', format: 'json', origin: '*', ids: s.wikidata, props: 'labels|descriptions|sitelinks', languages: 'fr', sitefilter: 'frwiki' });
      const e = (await getJSON('https://www.wikidata.org/w/api.php?' + q).catch(() => null))?.entities?.[s.wikidata];
      title = e?.sitelinks?.frwiki?.title || '';
      desc = [e?.labels?.fr?.value, e?.descriptions?.fr?.value].filter(Boolean).join(', ') || desc;
    }
    const p = title && await page(title).catch(() => null), all = p ? brief(buildStory(p.extract)) : [];
    if (all.length) return { id: p.pageid, all };
    if (desc) return { all: [`Ce nom évoque ${desc}.`] };
  }
  const p = who && await page(who);
  if (p && trusted(s.name, who, p.title, p.extract)) {
    const all = brief(buildStory(p.extract));
    if (all.length) return { id: p.pageid, all: [`Sans doute en hommage à ${p.title}.`, ...all], sure: false };
  }
  return null;
}
async function street() {
  // Les noms de rues ne plaisent pas : un toutes les cinq minutes au plus
  if ((taste.sign || 0) <= -2 && Date.now() - lastStreet < 300000) return false;
  if (prefs.rues !== 'oui' || !net || pos.speed > 20 || Date.now() < streetQuiet) return false;
  const s = streetsNear(pos, net.streets, Math.max(20, Math.min(35, pos.accuracy || 0))).find(s => !toldStreets.has(s.name + commune));
  if (!s) return false;
  const id = run, found = await streetStory(s);
  if (id !== run) return true;
  if (found === LATER) return false;
  toldStreets.add(s.name + commune);
  const ask1 = prefs.quiz !== 'non' && sinceQuiz >= 2 && riddle(s.name, found);
  if (ask1 && !known(s.name, ask1.why)) { remember(ask1.why, 'rue ' + s.name); collect('sign'); ask(ask1, s.name); return true; }
  // Un même mot revient souvent dans un pays, « la Ville », « le Clos » : on change de phrase, puis on se tait
  const line = found && [found.all[0], ...(found.others || [])].find(t => !known(s.name, t)); if (!line) return false;
  if (found.others) found.all = [line];
  remember(found.all[0], 'rue ' + s.name);
  const n = rare() ? found.all.length : found.id ? (found.sure === false ? 3 : 2) : found.all.length;
  current = { place: { id: null }, all: found.all, from: n, street: true, key: 'r' + s.name, theme: 'sign' };
  sinceQuiz++; lastStreet = Date.now(); const won = collect('sign');
  $('story').hidden = false; $('title').textContent = s.name; $('where').textContent = s.place ? 'Le nom du lieu-dit' : 'Le nom de la rue';
  badge('sign'); $('photo').hidden = true; credit(found.id); drawPlaces();
  const said = found.all.slice(0, n), duo = found.id ? around('sign', said, false) : { apres: [] };
  card(); startPart([...(still() ? [] : [`${s.name}.`]), ...said, ...duo.apres, ...won]);
  return true;
}
async function newCommune() {
  const c = net?.commune; if (!c || c.name === commune) return false;
  const g = gems.find(g => g.title === c.wiki && !heard.has(g.id) && distance(pos, g) < 20000);     // deux communes peuvent porter le même nom
  if (g || rare()) { commune = c.name; if (g) await tell(g, `Vous êtes à ${c.name}.`, g); return !!g; }
  const id = run, d = await wiki({ ...PROPS, titles: c.wiki, redirects: 1 }).catch(() => null);
  if (id !== run) return true;
  commune = c.name;
  const p = (d?.query?.pages || []).map(toPlace).find(Boolean);
  if (!p || heard.has(p.id) || distance(pos, p) > 20000) return false;
  await tell(p, `Vous êtes à ${c.name}.`); return true;
}

// Étapes prévues d'une balade ou d'un détour : leur histoire est gardée pour le bon endroit
const unplanned = list => { const s = nav?.stops?.filter(s => !s.told && s.at > nav.m); return s?.length ? list.filter(p => !s.some(x => x.place.id === p.id)) : list; };
function stopNow() {
  if (nav?.access) return false;
  const lead = Math.max(45, (pos.speed || 0) * 40), s = nav?.stops?.find(s => !s.told && nav.off < 120 && nav.m >= s.at - lead && nav.m < s.at + lead * 2 + 150);
  if (!s) return false;
  s.told = true; tellStop(s.place); return true;
}
async function tellStop(p) {
  const id = ++run; busy = true;
  try {
    const parts = p.texts ? p : rare() ? await findRemarkable(p) : null;
    if (id === run) await tell(places.find(x => x.id === p.id) || p, null, parts);
  } catch (e) { if (id === run) { busy = false; offline(e); } }
}
let stuck = 0;
// Le cœur : faut-il raconter quelque chose maintenant ?
async function think() {
  // Un récit qui n'arrive jamais ne doit pas bloquer les suivants
  if (!busy || talking() || paused) stuck = 0;
  else if (Date.now() - (stuck ||= Date.now()) > 45000) { stuck = 0; run++; busy = false; status('Ce récit n’arrive pas. J’en prends un autre.'); return instead(); }
  if (!mode || !pos || paused || busy || talking() || (nav && !calm(nav.access || nav, pos.speed))) return;
  if (still() && tooFast) return status(HURRY);
  const id = run;
  if (prefs.rues === 'oui' && !(pos.accuracy > 300)) refreshNet();
  if (stopNow()) return;
  if (Date.now() >= quietUntil && familyNow()) return;
  busy = true;
  try {
    // Une panne sur les rues ne doit pas empêcher de raconter les lieux
    try { if (!((pos.accuracy || 0) > 300) && (await newCommune() || await street())) return; }
    catch (e) { if (id !== run) return; streetQuiet = Date.now() + Math.max(30, e.wait || 0) * 1000; }
    if (id !== run || Date.now() < quietUntil) return;
    if (prefs.quiz !== 'non' && sinceQuiz >= 4) return quizNow();
    const near = searchRadius(pos.speed), g = nearGem(rare() ? gemRadius() : near) || rare() && longSilence() && nearGem(WIDE);
    if (g) return await tell(places.find(p => p.id === g.id) || g, null, g);
    if (!fetchedAt || distance(fetchedAt, pos) > Math.max(near, fetchedRadius) / 4 || Date.now() - fetchedTime > 3600e3) await refreshPlaces();
    if (id !== run) return;
    for (const radius of new Set([near, 10000])) {
      const p = pick(unplanned(rare() ? places.filter(p => !dull.has(p.id)) : places), pos, pos.heading, radius, heard, taste);
      if (p && rare()) {
        // Lit les articles un par un, sans insister ; se tait si rien n'étonne
        reads = reads.filter(t => Date.now() - t < 300000);
        if (reads.length >= (owed ? 5 : 12)) break;
        reads.push(Date.now()); status('Je cherche quelque chose d’étonnant…');
        const parts = await findRemarkable(p); if (id !== run) return;
        if (parts) await tell(p, null, parts);
        return;
      }
      if (p) { if (await tell(p) === false) await instead(); return; }
    }
    if (owed && rare()) {
      const g = again(); if (g) return await tell(g, null, g);
      const p = pick(places, pos, pos.heading, 10000, heard, taste); if (p) return await tell(p);
    }
    status(rare() ? 'Rien d’exceptionnel par ici. Je guette la prochaine histoire.' : 'Rien de nouveau par ici. Je continue d’écouter.'); quietUntil = Date.now() + 15000;
    if (mode === 'gps' && Math.min(Date.now() - toldAt, Date.now() - talkedAt) > 420000) chat('silence');
  } catch (e) { if (id === run) { offline(e); await instead(); } }
  finally { if (id === run) busy = false; }
}
setInterval(think, 3000);

// ---------- Position ----------
function moved(p) {
  const first = !pos, fast = tooFast;
  if (mode === 'gps') { const v = p.speed || 0; rushed = v > 4.5 ? Math.min(8, rushed + 1) : v < 2.5 ? Math.max(0, rushed - 2) : rushed; tooFast = tooFast ? rushed > 0 : rushed >= 6; }
  pos = p; if (!(listening && aloud) && still() !== wasStill) switchStill();
  if (still() && tooFast !== fast) { status(tooFast ? HURRY : speech.done ? 'À lire' : 'Je cherche une histoire…'); if (!tooFast) think(); }
   me.setLatLng(p); if (!map.hasLayer(me)) me.addTo(map);
  face(p.heading);
  if (nav) navigate();
  // Sur l'itinéraire, la route elle-même donne la direction, sauf si l'on roule à contresens
  const n = nav?.access || nav, road = n && n.off < 45 ? roadAhead(n, p.speed) : null, gap = road == null || p.heading == null ? 0 : Math.abs((road - p.heading + 540) % 360 - 180);
  facing = (road != null && !(gap > 100 && p.speed > 2) ? road : p.heading) ?? facing;
  layout(); drawSpeed(); drawLanes();
  if (first) { map.setView(ahead(p, bestZoom()), bestZoom()); turn(); }
  else if (follow && !touching) {
    const z = zoomed ? map.getZoom() : bestZoom(); turn();
    if (z !== map.getZoom()) map.setView(ahead(p, z), z); else map.panTo(ahead(p), { duration: .9, easeLinearity: 1 });
  } else if (!follow && !touching && p.speed > 2 && Date.now() - touchedAt > 20000 && !document.querySelector('dialog[open]')) recenter();     // la carte revient seule, sans y toucher en conduisant
  if (first) think();
}
const km = m => m < 1000 ? `${Math.round(m / 10) * 10} m` : `${(m / 1000).toFixed(m < 10000 ? 1 : 0).replace('.', ',')} km`;

// ---------- Guidage ----------
const hm = s => { const m = Math.max(1, Math.round(s / 60)); return m < 60 ? `${m} min` : `${Math.floor(m / 60)} h ${String(m % 60).padStart(2, '0')}`; };
const SIGNS = { '←': ['turn', 1], '→': ['turn'], '↖': ['slight', 1], '↗': ['slight'], '↙': ['sharp', 1], '↘': ['sharp'], '↶': ['uturn'], '↑': ['straight'], '↻': ['round'], '⚑': ['flag'], '…': ['wait'], '!': ['alert'], '↺': ['redo'] };
function banner(sign, big, text, small) {
  $('trip').hidden = false; view();
  const [name, flip] = SIGNS[sign] || SIGNS['↑']; use($('sign'), 't-' + name, flip);
  for (const [id, t] of [['dist', big], ['turn', text], ['left', small]]) $(id).textContent = t;
}
// Aller jusqu'au départ d'une balade ou d'un sentier : tracé rose, guidé comme un trajet
let accessAt = 0, accessId = 0;
async function findAccess(from) {
  const n = nav, id = ++accessId; if (!n?.loop) return; accessAt = Date.now(); liveFailed = avoidFailed = false;
  const say = (t, found) => { $('accesstext').hidden = !t; $('accesstext').textContent = t; $('accesstext').classList.toggle('found', !!found); };
  if (distance(from, n.path[0]) < 60) { n.access = null; drawAccess(); return; }
  n.by ??= distance(from, n.path[0]) > (prefs.move === 'bike' ? 10000 : 3000) ? 'car' : 'walk';
  $('access').value = n.by; $('access').options[0].textContent = prefs.move === 'bike' ? 'À vélo' : 'À pied'; $('accessrow').hidden = false;
  if (!mode) say('Je cherche comment rejoindre le départ…');
  try {
    const a = prepare(await route([from, n.path[0]], n.by === 'car' ? 'car' : prefs.move)); if (nav !== n || id !== accessId) return;
    const end = a.steps.at(-1); if (end?.type === 'arrive') end.text = 'vous arrivez au départ de la balade';
    n.access = a; say(`En rose : ${km(a.total)}, ${hm(a.duration)} pour rejoindre le départ`, true); drawAccess(); astray = 0; if (!mode) fitLine();
  } catch { if (nav === n && id === accessId && !mode) say('Chemin vers le départ introuvable. Vérifiez le réseau : je réessaierai en route.'); }
}
function drawAccess() {
  toStart.setLatLngs(nav?.access?.path || []);
  if (!nav?.access) $('accesstext').hidden = $('accessrow').hidden = true;
}
$('access').onchange = async () => { nav.by = $('access').value; nav.access = null; toStart.setLatLngs([]); findAccess(pos || await locate().catch(() => nav.path[0])); };
function approach() {
  const a = nav.access; progress(a, pos);
  const left = a.total - a.m;
  if ((left < 25 && a.off < 50) || distance(pos, nav.path[0]) < 35) {
    nav.access = null; drawAccess(); astray = 0;
    // En voiture, la route s'arrête parfois loin du sentier : la fin se fait à pied
    if (nav.by === 'car') { nav.by = 'walk'; guide('Vous êtes près du départ. Garez-vous où c’est permis, puis continuez sans la voiture.'); if (distance(pos, nav.path[0]) > 60) findAccess(pos); }
    else { nav.arrived = true; guide('Vous êtes au départ. Suivez maintenant le tracé bleu.'); }
    return banner('⚑', '', 'Vous êtes au départ', dest.title);
  }
  astray = a.off > Math.max(45, pos.accuracy || 0) ? astray + 1 : 0;
  if (astray >= 3) { if (Date.now() - accessAt > 15000) findAccess(pos); return banner('↺', '', 'Vous avez quitté le chemin rose', 'Je recalcule…'); }
  const s = nextStep(a), small = `Départ dans ${km(left)}, ${hm(a.duration * left / a.total)}`;
  if (s) banner(arrow(s), km(Math.max(0, s.at - a.m)), s.text[0].toUpperCase() + s.text.slice(1), small); else banner('↑', '', 'Suivez le tracé rose', small);
  const t = announce(a, pos.speed); if (t) guide(t, nextStep(a)?.said === 1);
}
function navigate() {
  if (nav.access && mode === 'gps') return approach();
  progress(nav, pos);
  const left = nav.total - nav.m;
  if (left < 25 && nav.off < 50) {
    guide(dest.loop ? dest.closed ? 'Vous êtes de retour au départ. Belle balade !' : 'Vous êtes au bout du sentier.' : `Vous êtes à destination : ${dest.title}.`); endNav();
    status('Vous êtes à destination. Les récits continuent.'); if (!speech.done) chat('arrivee'); return;
  }
  if (nav.loop) {          // une balade ne se recalcule pas : on y revient
    const lost = nav.off > Math.max(60, pos.accuracy || 0);
    if (lost && !nav.joined && !nav.arrived && mode === 'gps' && distance(pos, nav.path[0]) > 60 && Date.now() - accessAt > 20000) findAccess(pos);
    if (lost && !nav.joined) return banner('⚑', km(nav.off), 'Rejoignez le tracé', dest.title);
    astray = lost ? astray + 1 : 0; if (!lost) { nav.joined = true; nav.warned = false; }
    if (astray >= 3) {
      if (!nav.warned) { nav.warned = true; guide('Vous vous éloignez de la balade. Regardez la carte pour y revenir.'); }
      return banner('↺', km(nav.off), 'Vous avez quitté la balade', 'Revenez vers le tracé bleu');
    }
  }
  // Trois positions de suite hors du tracé avant de recalculer : le GPS saute parfois
  astray = nav.off > Math.max(45, pos.accuracy || 0) ? astray + 1 : 0;
  if (astray >= 3 && mode === 'gps') {
    banner('↺', '', 'Vous avez quitté l’itinéraire', 'Je recalcule…');
    if (Date.now() - reroutedAt > 15000) drawRoute();
    return;
  }
  const s = nextStep(nav), secs = nav.duration * left / nav.total;
  const arrival = new Date(Date.now() + secs * 1000).toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' });
  if (s) banner(arrow(s), km(Math.max(0, s.at - nav.m)), s.text[0].toUpperCase() + s.text.slice(1), `Reste ${km(left)}, ${hm(secs)}. Arrivée à ${arrival}`);
  else if (nav.loop) banner('↑', '', nav.steps.length ? 'Continuez' : 'Suivez le tracé et les balises', `Reste ${km(left)}, ${hm(secs)}`);
  const t = announce(nav, pos.speed);
  if (t) guide(t, nextStep(nav)?.said === 1);
  else if (calm(nav, pos.speed)) { const w = warn(nav, pos.speed); if (w) guide(w, true); }
  const lane = !t && pos.speed > 8 && lanesAt(nav, pos.speed);
  if (lane && !lane.said && lane.to - nav.m > pos.speed * 8) { lane.said = true; const w = laneText(lane); if (w) guide(w, true); }
  checkTraffic();
  const road = natural(true)?.id; if (!t && road) { const soon = upcoming(nav, pos.speed); if (soon) record(soon, +prefs.rate, false, road).catch(() => {}); }
}
function endNav() {
  nav = dest = null; demoDest = false; astray = 0; routing++; line.setLatLngs([]); flags.clearLayers(); jamLines.clearLayers(); drawAccess();
  $('trip').hidden = true; $('search').hidden = false; view();
}

let anchor = null, fixAt = 0, watchAt = 0, sharp = true, gpsTimer = null, vague = false;
function onGPS({ coords: c }) {
  if (mode !== 'gps') return;
  // Une position approximative suffit pour raconter ; elle ne remplace pas une position précise récente
  if (c.accuracy > 500 && pos && pos.accuracy < c.accuracy / 2 && Date.now() - fixAt < 60000) return;
  if (c.accuracy > 1500 && !vague) { vague = true; toast('Position approximative. Pour être guidé, activez « Position exacte » pour le navigateur dans les réglages du téléphone.'); }
  fixAt = Date.now();
  const p = { lat: c.latitude, lon: c.longitude, speed: c.speed || 0, accuracy: c.accuracy, heading: null };
  // Le cap du GPS n'est fiable qu'en mouvement ; sinon on le déduit du chemin parcouru
  const far = Math.max(30, c.accuracy > 100 ? c.accuracy : 0);
  if (c.heading != null && !Number.isNaN(c.heading) && p.speed > 1) p.heading = c.heading;
  else if (anchor && distance(anchor, p) > far) p.heading = along([anchor, p], 1).heading;
  else if (anchor) p.heading = pos?.heading ?? null;
  if (!anchor || distance(anchor, p) > far) anchor = p;
  if (!pos) {
    status('À l’écoute du paysage…');
    openSound();                                       // la demande d'autorisation a pu couper le son
    if (Date.now() - started > 4000) synth?.cancel();  // et laisser le premier mot en suspens
    if (natural(true)) guide(nav ? go() : 'C’est parti, sans destination.');
  }
  moved(p);
}
function gpsError(e) {
  if (mode !== 'gps') return;
  if (e.code === 1) { stop(); fail('L’accès à la position est refusé. Autorisez-le pour ce site dans les réglages du téléphone, puis relancez.'); }
  else if (!pos) status('Je cherche toujours votre position…');
}
// Le suivi du téléphone reste parfois muet. On demande donc aussi une position simple, comme pour calculer
// un itinéraire, et on relance le suivi tant que rien n'arrive.
function track() {
  if (watchId != null) navigator.geolocation.clearWatch(watchId);
  watchAt = Date.now();
  watchId = navigator.geolocation.watchPosition(onGPS, gpsError, { enableHighAccuracy: sharp, maximumAge: 5000, timeout: 20000 });
  navigator.geolocation.getCurrentPosition(onGPS, gpsError, { enableHighAccuracy: false, maximumAge: pos ? 5000 : 300000, timeout: 15000 });
}
// Au départ, la même demande simple que pour un itinéraire, faite seule ; le suivi prend le relais ensuite
async function firstFix(id) {
  try {
    if (!(fix && Date.now() - fix.at < 60000)) await locate();
    if (started === id) onGPS(fix.g);
  } catch (e) { if (started === id) gpsError(e || {}); }
  if (started === id && mode === 'gps') track();
}
function checkGPS() {
  if (mode !== 'gps') return;
  const now = Date.now();
  if (now - Math.max(fixAt, watchAt) < (pos ? 30000 : 12000)) return;
  sharp = pos ? true : !sharp;                 // sans résultat : on alterne précis et approximatif
  if (!pos) status(now - started > 40000 ? 'Toujours pas de position. Vérifiez que le service de localisation est activé pour ce navigateur.' : 'Je cherche toujours votre position…');
  track();
}
let started = 0;
const fail = t => { $('notice').textContent = t; $('notice').hidden = false; };

function simulate(path, kmh = 30) {
  clearInterval(simTimer);
  let m = 0, t = Date.now();
  const step = () => {
    const now = Date.now(); if (!paused) m += (now - t) / 1000 * kmh / 3.6; t = now;
    const p = along(path, m);
    moved({ lat: p.lat, lon: p.lon, heading: p.heading ?? pos?.heading ?? null, speed: p.done ? 0 : kmh / 3.6 });
    if (p.done) clearInterval(simTimer);
  };
  step(); simTimer = setInterval(step, 1000);
}

async function keepAwake() {
  try { if (mode && document.visibilityState === 'visible') lock = await navigator.wakeLock?.request('screen'); } catch { /* batterie faible */ }
}
document.addEventListener('visibilitychange', () => { keepAwake(); if (mode && document.visibilityState === 'visible') { openSound(); if (mode === 'gps' && Date.now() - fixAt > 10000) track(); } });

const go = () => nav?.access ? 'C’est parti. Je vous guide d’abord jusqu’au départ de la balade.' : 'C’est parti.';
function start(kind) {
  if (kind === 'gps' && !navigator.geolocation) return fail('Ce navigateur ne donne pas accès à la position.');
  mode = kind; pos = null; net = netAt = null; netRetry = netFails = signRetry = streetQuiet = 0; commune = ''; toldStreets.clear(); tripPhrases.clear(); missed.clear(); trip.length = 0; sinceQuiz = 0; anchor = null; quietUntil = 0; follow = true; owed = true; toldAt = Date.now();
  crossBy = kind === 'gps' ? Date.now() + 120000 : 0; if (fam.me && kind === 'gps') fam.sync().catch(() => {});
  me.setIcon(meIcon());
  openSound(); nowPlaying('Aventuroad');
  // Un premier mot dit pendant le toucher : sans cela, iPhone bloque la voix ensuite
  const hi = nav || kind === 'demo' ? go() : 'C’est parti, sans destination.';
  wasStill = still(); rushed = 0; tooFast = false; shown = null;
  if (synth && !still()) { synth.cancel(); const u = new SpeechSynthesisUtterance(natural(true) ? ' ' : hi); u.lang = 'fr-FR'; const v = phoneVoice(true); if (natural(true)) u.volume = 0; else if (v) u.voice = v; synth.speak(u); }
  $('notice').hidden = true; view(); $('welcome').hidden = true; $('player').hidden = false; $('story').hidden = true; $('more').disabled = true;
  panel(prefs.panel === 'petit'); facing = null; recenter();
  setPaused(false); if (natural(true) && kind === 'demo') guide(hi);       // sinon, une fois la position trouvée
  $('search').hidden = !!nav; $('results').hidden = true; layout();
  if (nav) { nav.m = 0; nav.joined = nav.warned = nav.arrived = false; if (nav.access) { nav.access.m = 0; nav.access.steps.forEach(x => { x.said = 0; }); } nav.steps.forEach(x => { x.said = 0; }); for (const j of [...nav.jams || [], ...nav.lanes || []]) j.said = false; nav.stops?.forEach(s => { s.told = false; }); }
  if (kind === 'gps') {
    status('Je cherche votre position…');
    started = watchAt = Date.now(); fixAt = 0; sharp = true; vague = false; firstFix(started);
    clearInterval(gpsTimer); gpsTimer = setInterval(checkGPS, 3000);
  } else {
    simulate(nav?.path || DEMO);
    if (!nav) { dest = { title: 'Amboise', lat: 47.413, lon: 0.985 }; demoDest = true; line.setLatLngs(DEMO); drawRoute(); }
  }
  keepAwake();
}
function stop() {
  listening = null;
  run++; speech.urgent = speech.next = null; hush(); $('search').hidden = false; if (demoDest) endNav(); mode = null; current = null; busy = false; paused = false;
  if (watchId != null) navigator.geolocation.clearWatch(watchId);
  watchId = null; clearInterval(gpsTimer); clearInterval(simTimer); lock?.release(); lock = null;
  openSound(); nowPlaying('Aventuroad'); me.remove(); pos = null; places = []; fetchedAt = null; drawPlaces();
  if (!nav) line.setLatLngs([]); $('search').hidden = !!dest?.loop;
  $('recenter').hidden = true; $('player').hidden = true; $('welcome').hidden = false; whole = false; panel(false); drawSpeed(); drawLanes(); view();
}
$('go').onclick = () => start('gps');
$('demo').onclick = () => start('demo');
$('stop').onclick = stop;

// ---------- Destination ----------
const readPlaces = d => d.features.map(f => {
  const p = f.properties, addr = [p.housenumber, p.street].filter(Boolean).join(' ');
  const title = p.name || addr || p.city;
  return { title, lat: f.geometry.coordinates[1], lon: f.geometry.coordinates[0],
    description: [...new Set([addr, p.postcode, p.city, p.county, p.country])].filter(x => x && x !== title).join(', ') };
}).filter(p => p.title);
$('search').onsubmit = async e => {
  e.preventDefault();
  const q = $('dest').value.trim(); if (!q) return;
  $('dest').blur(); showNote('Recherche…');
  try {
    const c = pos || map.getCenter(), near = pos || map.getZoom() > 8 ? { lat: c.lat.toFixed(2), lon: (c.lon ?? c.lng).toFixed(2) } : {};
    const d = await getJSON(PHOTON + new URLSearchParams({ q, lang: 'fr', limit: 7, ...near }));
    const found = readPlaces(d);
    if (!found.length) return showNote('Aucun lieu trouvé. Essayez une adresse avec la ville.');
    $('results').replaceChildren(...found.map(p => {
      const li = document.createElement('li'), b = document.createElement('button'), s = document.createElement('small');
      b.textContent = p.title; s.textContent = p.description; b.append(s);
      b.onclick = () => { dest = p; nav = null; detour = 0; $('detour').value = '0'; routeStyle = $('style').value = ''; demoDest = false; $('results').hidden = true; $('dest').value = ''; drawRoute(true); };
      li.append(b); return li;
    }));
  } catch { showNote('La recherche a échoué. Vérifiez le réseau.'); }
};
function showNote(t) {
  const li = document.createElement('li'); li.className = 'note'; li.textContent = t;
  $('results').replaceChildren(li); $('results').hidden = false;
}
$('dest').oninput = () => { $('results').hidden = true; };

let fix = null;       // dernière position obtenue par une demande simple
const locate = () => new Promise((ok, no) => navigator.geolocation
  ? navigator.geolocation.getCurrentPosition(g => { fix = { g, at: Date.now() }; ok({ lat: g.coords.latitude, lon: g.coords.longitude }); }, no, { timeout: 15000, maximumAge: 60000 }) : no());

// Calcule un itinéraire ; pour éviter péages ou autoroutes, un autre service est interrogé
let routeStyle = '', avoidFailed = false, liveFailed = false, liveKey = load('tomtom', '');       // hors des réglages : la clé n'est jamais copiée avec le carnet
async function route(points, move = prefs.move) {
  if (move === 'car' && liveKey && !demoDest && !liveFailed) {
    try {
      const ask = plain => getJSON(liveURL(points, liveKey, prefs.avoid, routeStyle, { plain }));
      const r = readLive(await ask(false).catch(e => { if (e.status !== 400) throw e; return ask(true); }))[0]; if (r) return Object.assign(r, { scenic: !!routeStyle }); throw new Error();
    }
    catch (e) {
      liveFailed = true;
      toast([401, 403].includes(e.status) ? 'TomTom refuse la clé. Vérifiez-la dans Réglages.' : e.status === 429 ? 'Trop de demandes à TomTom. Itinéraire sans la circulation.' : routeStyle ? 'Route sinueuse introuvable ici. Itinéraire habituel.' : 'Circulation indisponible. Itinéraire habituel.');
    }
  }
  if (move === 'car' && prefs.avoid && !demoDest && !avoidFailed) {
    try { const d = await getJSON(valhalla(points, prefs.avoid)); if (d.routes?.[0]) return d.routes[0]; } catch { /* repli ci-dessous */ }
    avoidFailed = true; toast('Impossible d’éviter péages ou autoroutes cette fois. Itinéraire habituel.');
  }
  const d = await getJSON(`${ROUTERS[move]}${points.map(p => `${p.lon},${p.lat}`).join(';')}?overview=full&geometries=geojson&steps=true`);
  return Object.assign(d.routes[0], { snapped: d.waypoints?.map(w => w.distance) });
}
const ready = r => { const n = prepare(r); if (r.live) Object.assign(n, { live: true, delay: r.delay, jams: placeJams(r, n), limits: onRoute(r.limits, n), lanes: onRoute(r.lanes, n), scenic: !!r.scenic }); return n; };
function drawJams() {
  jamLines.clearLayers();
  for (const j of nav?.jams || []) {
    const pts = nav.path.filter((p, i) => nav.cum[i] >= j.from && nav.cum[i] <= j.to);
    if (pts.length > 1) L.polyline(pts, { color: j.delay >= 300 ? '#c1121f' : '#f77f00', weight: 7, interactive: false }).addTo(jamLines);
  }
}
// Pendant le trajet, toutes les cinq minutes : temps à jour et, si le gain est réel, une meilleure route
let checkedAt = 0;
async function checkTraffic() {
  if (mode !== 'gps' || !nav?.live || !liveKey || prefs.move !== 'car' || nav.off > 60 || nav.total - nav.m < 3000 || Date.now() - checkedAt < 300000) return;
  checkedAt = Date.now(); const n = nav, id = routing, from = nav.m, ask = plain => { const q = reassess(n, liveKey, prefs.avoid, plain); return getJSON(q.url, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: q.body }); };
  try {
    const [same, better] = readLive(await ask(false).catch(e => { if (e.status !== 400) throw e; return ask(true); }));
    if (id !== routing || nav !== n || mode !== 'gps') return;
    if (better && same.duration - better.duration >= 120) {
      const told = nav.stops?.filter(s => !s.told && s.at > nav.m) || []; nav = ready(better);
      const pts = sample(nav, 150); nav.stops = told.map(s => ({ ...s, ...project(pts, s.place) })).filter(s => s.off < 1500).map(s => ({ ...s, at: s.m }));
      astray = 0; line.setLatLngs(nav.path); drawFlags(); drawJams();
      return guide(`La circulation a changé. Je prends une autre route : ${minutes(same.duration - better.duration)} de gagnées.`);
    }
    if (!same) return;
    nav.duration = same.duration * nav.total / Math.max(1, nav.total - from); nav.delay = same.delay;
    nav.jams = keepSaid(placeJams(same, prepare(same), from), nav.jams); drawJams();
  } catch { /* on garde les derniers temps connus */ }
}
let detour = 0;
// Tout le tracé sous le bandeau, une fois la page redessinée
function fitLine(force) {
  requestAnimationFrame(() => {
    if ((mode && !force) || !line.getLatLngs().length) return;
    map.invalidateSize({ pan: false }); const box = $('map').getBoundingClientRect(), top = Math.max(20, $('trip').getBoundingClientRect().bottom - box.top);
    map.fitBounds(L.latLngBounds(line.getBounds()).extend(toStart.getLatLngs().length ? toStart.getBounds() : line.getBounds()), { paddingTopLeft: [28, Math.min(top + 22, box.height * .72)], paddingBottomRight: [28, 34] });
  });
}
function drawFlags() {
  flags.clearLayers();
  if (nav?.loop) L.marker(nav.path[0], { icon: L.divIcon({ className: 'startflag', html: '<span>D</span>', iconSize: [30, 30] }), title: 'Départ', alt: 'Départ', zIndexOffset: 300 }).addTo(flags);
  nav?.stops?.forEach((s, i) => L.marker(s.place, { icon: L.divIcon({ className: 'stopno', html: `<span>${i + 1}</span>`, iconSize: [30, 30] }), title: s.place.title, alt: s.place.title, zIndexOffset: 400 }).addTo(flags));
  if (!mode) drawPlan();
}
function drawPlan() {
  $('stylerow').hidden = !liveKey || prefs.move !== 'car' || !!dest?.loop;
  $('avoidrow').hidden = prefs.move !== 'car' || !!dest?.loop; $('detourrow').hidden = prefs.move === 'foot' || !!dest?.loop;
  $('planstops').replaceChildren(...(nav?.stops || []).map(s => el('li', '', s.place.title)));
  $('shareloop').hidden = !dest?.loop || !fam.me || dest.shared;
}
$('detour').onchange = () => { detour = +$('detour').value; nav = null; drawRoute(true); };
$('style').onchange = () => { routeStyle = $('style').value; nav = null; drawRoute(true); };
$('avoid').value = prefs.avoid;
$('avoid').onchange = () => { prefs.avoid = $('avoid').value; save('prefs', prefs); nav = null; drawRoute(true); };

// ---------- Balades ----------
let hunt = 0;           // change à chaque recherche : annule les réponses en retard
$('openwalk').onclick = () => { $('wmove').value = prefs.move === 'bike' ? 'bike' : 'foot'; $('walk').showModal(); };
$('walk').addEventListener('close', () => { hunt++; });
$('wmove').onchange = $('wtime').onchange = $('wfrom').oninput = () => { hunt++; $('wlist').replaceChildren(); $('wstate').textContent = ''; };
async function walkStart() {
  const q = $('wfrom').value.trim();
  if (!q) { $('wstate').textContent = 'Je cherche votre position…'; return pos && mode === 'gps' ? { lat: pos.lat, lon: pos.lon, title: '' } : { ...await locate(), title: '' }; }
  $('wstate').textContent = 'Je cherche le départ…';
  const p = readPlaces(await getJSON(PHOTON + new URLSearchParams({ q, lang: 'fr', limit: 1 })))[0];
  if (!p) throw Object.assign(new Error(), { say: 'Départ introuvable. Essayez avec le nom de la ville.' });
  return p;
}
const walkFail = e => { $('wstate').textContent = e?.say || (e?.code ? 'Position introuvable. Écrivez plutôt un lieu de départ.' : 'Pas de réponse. Vérifiez le réseau et réessayez.'); };
function walkItem(title, sub, go) { const li = el('li'), b = el('button', '', title); b.type = 'button'; b.append(el('small', '', sub)); b.onclick = go; li.append(b); $('wlist').append(li); return b; }
$('walkform').onsubmit = async e => {
  e.preventDefault();
  const id = ++hunt, move = $('wmove').value, meters = PACE[move] * $('wtime').value; $('wlist').replaceChildren();
  try {
    const from = await walkStart(); if (id !== hunt) return;
    $('wstate').textContent = 'Je cherche des histoires autour…';
    const reach = Math.min(10000, Math.round(meters * .36)), pool = new Map();
    try {
      const d = await wiki({ ...PROPS, generator: 'geosearch', ggscoord: `${from.lat}|${from.lon}`, ggsradius: Math.max(500, reach), ggslimit: 50 });
      for (const p of (d.query?.pages || []).map(toPlace)) if (p && walkable(p) && p.length > 2500 && !dull.has(p.id)) pool.set(p.id, { ...p, value: (p.length > 8000 ? 1.4 : 1) * (heard.has(p.id) ? .4 : 1) });
    } catch { /* restent les histoires de l'application */ }
    for (const g of gems) if (distance(from, g) < reach) pool.set(g.id, { ...g, value: heard.has(g.id) ? 1 : 3 });
    if (id !== hunt) return;
    $('wstate').textContent = 'Je trace les boucles…';
    let found = 0;
    for (const l of loops(from, [...pool.values()], meters)) {
      let points = l.points, r = null;
      for (let i = 0; i < 4 && points; i++) {
        const t = await route([from, ...points, from], move); if (id !== hunt) return;
        // Un lieu loin de tout chemin (île, autre rive) n'est pas une étape
        const far = points.filter((p, i) => t.snapped?.[i + 1] > 200);
        if (far.length) { points = points.filter(p => !far.includes(p)); if (!points.length) break; continue; }
        if (t.distance > meters * 1.25) { points = lighten(from, points); continue; }
        r = t; break;
      }
      if (!r || r.distance < meters * .4) continue;
      found++;
      // Position de chaque étape sur la boucle : fin de chaque tronçon
      const stops = []; let at = 0;
      points.forEach((p, i) => { at += r.legs[i].distance; if (p.id) stops.push({ place: p, at }); });
      const n = stops.length, names = stops.map(s => s.place.title).join(', ');
      walkItem(`${km(r.distance)}, ${hm(r.duration)}`, n ? `${n} étape${n > 1 ? 's' : ''} : ${names}` : 'Sans étape prévue : les histoires viendront en chemin', () => takeWalk(prepare(r), stops, move, { closed: true, title: `Balade de ${km(r.distance)}`, near: from.title }));
    }
    if (id === hunt) $('wstate').textContent = found ? 'Choisissez votre boucle :' : 'Aucune boucle correcte ici. Essayez une autre durée ou un autre départ.';
  } catch (e) { if (id === hunt) walkFail(e); }
};
$('wtrails').onclick = async () => {
  const id = ++hunt, move = $('wmove').value; $('wlist').replaceChildren();
  try {
    const from = await walkStart(); if (id !== hunt) return;
    $('wstate').textContent = 'Je cherche les sentiers balisés…';
    const list = readTrails(await getJSON(OVERPASS + encodeURIComponent(trailsQuery(from, move === 'bike')))); if (id !== hunt) return;
    $('wstate').textContent = list.length ? 'À moins de cinq kilomètres :' : 'Aucun sentier balisé connu à moins de cinq kilomètres.';
    for (const t of list) walkItem(t.name, t.km ? `${String(t.km).replace('.', ',')} km` : 'Longueur non précisée', async () => {
      const id = ++hunt; $('wstate').textContent = `Je charge ${t.name}…`;
      try {
        const { path, part } = readTrail(await getJSON(OVERPASS + encodeURIComponent(trailQuery(t.id)))); if (id !== hunt) return;
        if (path.length < 2 || part < .8) { $('wstate').textContent = 'Ce sentier est incomplet sur la carte. Choisissez-en un autre.'; return; }
        const { closed, route: r } = trail(path, from); if (move === 'bike') r.duration = r.distance / PACE.bike * 3600;
        takeWalk(prepare(r), [], move, { closed, title: t.name, near: '' });
      } catch (e) { if (id === hunt) walkFail(e); }
    });
  } catch (e) { if (id === hunt) walkFail(e); }
};
function takeWalk(n, stops, move, about) {
  if (mode) stop();
  endNav(); prefs.move = move; save('prefs', prefs); for (const m of document.querySelectorAll('#moves input')) m.checked = m.value === move; stillUI();
  const k = n.total / (n.length || n.total);
  nav = Object.assign(n, { loop: true, stops: stops.map(s => ({ ...s, at: s.at * k })) }); dest = { ...about, ...n.path.at(-1), loop: true };
  line.setLatLngs(nav.path); $('results').hidden = $('search').hidden = true;
  banner('⚑', '', dest.title, `${km(nav.total)}, ${hm(nav.duration)}. Touchez Démarrer pour partir`); drawFlags();
  $('walk').close(); fitLine();
  accessId++; (pos ? Promise.resolve(pos) : locate()).then(findAccess).catch(() => {});       // sans position, on s'en occupera au départ
}
$('shareloop').onclick = () => {
  const names = nav.stops.map(s => s.place.title), list = names.length > 1 ? names.slice(0, -1).join(', ') + ' et ' + names.at(-1) : names[0];
  fam.write({ title: `${dest.title}${dest.near ? ' à ' + dest.near : ''}`.slice(0, 100), lat: nav.path[0].lat, lon: nav.path[0].lon,
    text: `Une balade ${prefs.move === 'bike' ? 'à vélo' : 'à pied'} d’environ ${km(nav.total).replace(' km', ' kilomètres').replace(/ m$/, ' mètres')}${dest.closed ? ', qui revient au départ' : ''}.${list ? ` Elle passe par ${list}.` : ''}` });
  dest.shared = true; drawPlan(); toast('Balade ajoutée au carnet de famille'); fam.sync().catch(() => {});
};

const traffic = () => nav?.live && nav.delay >= 180 ? ` Comptez ${minutes(nav.delay)} de bouchons.` : '';
async function drawRoute(fit) {
  if (dest.loop) return;
  avoidFailed = liveFailed = false;
  const id = ++routing, target = dest; reroutedAt = Date.now();
  if (fit) banner('…', '', target.title, 'Calcul de l’itinéraire');
  try {
    const from = demoDest ? DEMO[0] : pos || await locate();
    const keep = !fit && nav?.stops?.filter(s => !s.told && s.at > nav.m) || [];
    let fresh = ready(await route([from, ...keep.filter(s => s.via).map(s => s.place), target])), stops = keep;
    if (id !== routing) return;
    if (fit && detour && prefs.move !== 'foot' && !demoDest) {
      const base = fresh; stops = detours(base, gems.filter(g => !heard.has(g.id)), detour, prefs.move === 'bike' ? 4 : 14);
      // Le vrai temps se connaît après calcul : on retire l'étape la plus coûteuse tant que le détour est trop long
      for (let i = 0; stops.some(s => s.via); i++) {
        const r = ready(await route([from, ...stops.filter(s => s.via).map(s => s.place), target]));
        if (id !== routing) return;
        if (r.duration - base.duration <= detour * 1.2) { fresh = r; break; }
        if (i === 4) { stops = stops.filter(s => !s.via); break; }
        const worst = stops.filter(s => s.via).sort((a, b) => b.cost - a.cost)[0]; stops = stops.filter(s => s !== worst);
      }
      fresh.extra = fresh.duration - base.duration;
    }
    nav = fresh; if (stops.length) { const pts = sample(nav, 150); nav.stops = stops.map(s => ({ ...s, at: project(pts, s.place).m })).sort((a, b) => a.at - b.at); }
    astray = 0; line.setLatLngs(nav.path); drawFlags(); drawJams(); checkedAt = Date.now();
    if (mode) {
      $('search').hidden = true;
      if (fit) guide(`En route vers ${target.title}.` + traffic());
      recenter();
      if (mode === 'demo') simulate(nav.path); else navigate();
    } else {
      banner('⚑', '', target.title, `${km(nav.total)}, ${hm(nav.duration)}${nav.live ? nav.delay >= 60 ? `, dont ${hm(nav.delay)} de bouchons` : ', route fluide' : ''}. Touchez Démarrer pour partir`);
      if (detour && !avoidFailed) toast(nav.stops?.length ? `${nav.stops.length} histoire${nav.stops.length > 1 ? 's' : ''} prévue${nav.stops.length > 1 ? 's' : ''}, ${hm(nav.extra)} de plus` : 'Aucune histoire à si petit détour');
      fitLine();
    }
  } catch {
    if (id !== routing) return;
    if (demoDest) { dest = null; demoDest = false; }        // l'essai continue sur le trajet enregistré
    else if (!nav) banner('!', '', target.title, 'Itinéraire indisponible. Vérifiez le réseau et la position.');
  }
}
$('clear').onclick = () => { endNav(); $('search').hidden = false; if (mode === 'demo') { clearInterval(simTimer); pos.speed = 0; } };

// ---------- Carnet et réglages ----------
// ---------- Voix naturelle ----------
// La voix qui manque : d'abord celle des récits, puis celle de la route
function missingVoice() {
  const v = teller(); if (!v) return null;
  return [v, ...(twoVoices() ? [other(v)] : [])].find(x => (x.state === 'loading' && (x === v || !installed(x))) || x.state === 'failed' || (x.state === 'off' && (!installed(x) || risky(x)))) || null;
}
// Rien d'installé : un seul bouton pour les deux voix
const bothMissing = v => v === teller() && twoVoices() && !installed(v) && !installed(other(v));
let both = false;
function siwisUI() {
  const v = missingVoice(), road = v && v !== teller(), b = $('getsiwis'), t = $('siwistext'), man = v?.sex === 'm' ? 'd’homme' : 'de femme';
  $('siwis').hidden = !v; if (!v) return;
  b.hidden = v.state === 'loading'; $('nosiwis').hidden = !road || b.hidden; $('siwis').classList.toggle('duo', !$('nosiwis').hidden); $('siwisbar').style.width = v.state === 'loading' ? v.progress + '%' : 0;
  t.textContent = v.state === 'loading' ? (v.progress < 100 ? `Voix de ${v.name} : ${v.progress} %. Gardez l’application ouverte.` : `Voix de ${v.name} : préparation…`)
    : v.state === 'failed' ? `La voix de ${v.name} n’a pas pu s’installer. ${road ? 'La route garde la voix des récits.' : 'Une autre voix la remplace.'}`
    : bothMissing(v) ? `Deux voix naturelles : ${v.name} raconte, ${other(v).name} guide. ${weight(v) + other(v).mo} Mo, en wifi si possible.`
    : road ? `Pour la route, une voix ${man} : ${v.name}. ${weight(v)} Mo, en wifi si possible.` : `Une voix ${man} plus naturelle : ${v.name}. ${weight(v)} Mo, en wifi si possible.`;
  b.textContent = v.state === 'failed' ? 'Réessayer' : 'Installer';
}
// Voix déjà installées : chargées l'une après l'autre, pour ménager la mémoire
function wakeVoices() {
  siwisUI(); const v = teller(); if (!v || siwis.state === 'loading' || pierre.state === 'loading') return;
  const x = [v, ...(twoVoices() ? [other(v)] : [])].find(x => x.state === 'off' && (installed(x) || both && v.state === 'ready') && !risky(x));
  if (x) loadVoice(x);
}
siwis.onchange = pierre.onchange = wakeVoices;
$('getsiwis').onclick = () => { const v = missingVoice(); navigator.storage?.persist?.().catch(() => {}); if (v) { both ||= bothMissing(v); loadVoice(v); } };
$('nosiwis').onclick = () => { prefs.roadvoice = $('roadvoice').value = 'meme'; save('prefs', prefs); siwisUI(); };
wakeVoices();

for (const m of document.querySelectorAll('#moves input')) {
  m.checked = m.value === prefs.move;
  m.onchange = () => { prefs.move = m.value; save('prefs', prefs); stillUI(); if (dest?.loop && !mode) endNav(); else if (dest && !mode) { nav = null; drawRoute(true); } };
}
function panel(small) { $('sheet').scrollTop = 0; document.body.classList.toggle('mini', small); $('grip').setAttribute('aria-expanded', !small); }
const isSmall = () => document.body.classList.contains('mini');
function setPanel(small) { if (!mode || !$('grip').offsetParent) return; prefs.panel = small ? 'petit' : 'grand'; save('prefs', prefs); panel(small); }
$('grip').onclick = $('head').onclick = () => setPanel(!isSmall());
// Glisser vers le haut agrandit ; vers le bas réduit, depuis la poignée ou quand le texte est tout en haut
let pull = null;
$('sheet').addEventListener('touchstart', e => {
  const t = e.touches[0]; pull = mode && e.touches.length === 1 && $('grip').offsetParent ? { x: t.clientX, y: t.clientY, dy: 0, free: isSmall() || $('sheet').scrollTop <= 0 || !!e.target.closest('#grip') } : null;
}, { passive: true });
$('sheet').addEventListener('touchmove', e => {
  if (!pull) return;
  const t = e.touches[0], dy = t.clientY - pull.y, dx = t.clientX - pull.x;
  if (!pull.on) { if (!pull.free || Math.abs(dy) < 6 && Math.abs(dx) < 6) return; if (Math.abs(dx) > Math.abs(dy) || (isSmall() ? dy > 0 : dy < 0)) { pull = null; return; } pull.on = true; }
  if (e.cancelable) e.preventDefault();
  pull.dy = dy; if (!isSmall()) $('sheet').style.translate = `0 ${Math.max(0, Math.min(160, dy))}px`;
}, { passive: false });
for (const n of ['touchend', 'touchcancel']) $('sheet').addEventListener(n, () => {
  $('sheet').style.translate = ''; const p = pull; pull = null; if (!p?.on) return;
  if (isSmall() ? p.dy < -30 : p.dy > 45) setPanel(!isSmall());
});
$('silencerow').hidden = !IOS;
function showTab(t) {
  for (const k of ['stamps', 'places', 'family']) { $(k).hidden = k !== t; $('tab-' + k).setAttribute('aria-selected', k === t); }
  $('wipe').hidden = t !== 'places' || !log.length;
  if (t === 'family') { drawFamily(); refreshFamily(); }
}
$('tab-stamps').onclick = () => showTab('stamps'); $('tab-places').onclick = () => showTab('places'); $('tab-family').onclick = () => showTab('family');
$('forget').onclick = () => { for (const o of [votes, taste]) for (const k in o) delete o[k]; save('votes', votes); save('taste', taste); card(current?.quiz); $('forget').textContent = 'C’est oublié'; setTimeout(() => { $('forget').textContent = 'Oublier mes goûts'; }, 2500); };
$('openlog').onclick = $('openlog2').onclick = () => {
  const ol = document.querySelector('#log ol');
  ol.replaceChildren(...log.map(e => {
    const li = document.createElement('li'), a = document.createElement('a'), s = document.createElement('small');
    a.href = `https://fr.wikipedia.org/?curid=${e.id}`; a.target = '_blank'; a.rel = 'noopener'; a.textContent = e.title;
    s.textContent = [votes['p' + e.id] > 0 ? '♥' : '', e.description, new Date(e.at).toLocaleDateString('fr-FR', { day: 'numeric', month: 'long', year: 'numeric' })].filter(Boolean).join(' · ');
    const ic = document.createElement('span'), d = document.createElement('div'); ic.innerHTML = '<svg class="i"><use/></svg>'; use(ic.firstElementChild, kind(e));
    d.append(a, s); li.append(ic, d); return li;
  }));
  $('count').textContent = log.length ? `${log.length} ${log.length > 1 ? 'lieux racontés' : 'lieu raconté'}` : 'Les lieux racontés s’inscriront ici, au fil de vos trajets.';
  $('wipe').textContent = 'Effacer les lieux et les tampons'; $('wipe').dataset.sure = '';
  $('stamps').replaceChildren(...BADGES.map((b, i) => {
    const n = stats[b.id] || 0, l = level(b, n), g = goal(b, n), d = document.createElement('div');
    d.className = 'stamp l' + l; d.innerHTML = '<span><svg class="i"><use/></svg></span><b></b><small></small><i><i></i></i>';
    use(d.querySelector('svg'), b.icon); d.firstElementChild.style.rotate = [-6, 4, -3, 7, -5, 3, -7, 5, -2][i] + 'deg';
    d.querySelector('b').textContent = b.name; d.querySelector('small').textContent = g ? `${n} sur ${g}` : `${n}, au complet`;
    d.querySelector('i i').style.width = (g ? n / g * 100 : 100) + '%';
    return d;
  }));
  showTab('stamps'); $('log').showModal();
};
$('wipe').onclick = () => {
  if (!$('wipe').dataset.sure) { $('wipe').dataset.sure = 1; $('wipe').textContent = 'Toucher encore pour tout effacer'; return; }
  log = []; heard.clear(); stats = {}; save('log', log); save('stats', stats); globalThis.caches?.delete('lectures').catch(() => {}); $('log').close(); drawPlaces(); };

// ---------- Famille ----------
const local = location.hostname === 'localhost' && load('familyDB', '');       // essais sur ordinateur
const fam = family({ load, save, base: local || DB });
const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; };
const face0 = m => { const e = el('i', 'who', m.letter); e.style.background = m.color; return e; };
let onlyWho = null, opened = null, fmap = null, fpins = null, famTimer = null;
const sayDay = t => {
  const n = Math.round((new Date().setHours(12, 0, 0, 0) - t) / 864e5);
  return n <= 0 ? 'aujourd’hui' : n === 1 ? 'hier' : 'le ' + new Date(t).toLocaleDateString('fr-FR', { day: 'numeric', month: 'long', ...(n > 300 && { year: 'numeric' }) });
};
function shareStories(list) {
  if (!fam.ready || !fam.me) return;
  fam.add(list.filter(e => e.text && Number.isFinite(e.lat) && Number.isInteger(e.id)));
  clearTimeout(famTimer); famTimer = setTimeout(() => fam.sync().catch(() => {}), 3000);
}
addEventListener('online', () => { if (fam.waiting) fam.sync().catch(() => {}); });
async function refreshFamily() {
  if (!fam.me) return;
  try { await fam.sync(); $('famstate').textContent = fam.refused ? 'Vos histoires et vos écoutes attendent : les règles de la base doivent d’abord être mises à jour.' : ''; }
  catch { $('famstate').textContent = navigator.onLine ? 'Le carnet commun ne répond pas. Voici la dernière version reçue.' : 'Pas de réseau. Voici la dernière version reçue.'; }
  drawFamily();
}
// Écoutée jusqu'au bout ou lue dans le carnet : comptée une seule fois par téléphone, sans nom
const famHeard = new Set(load('famHeard', []));
function counted(s) {
  if (!fam.me || !s.who || s.who.id === fam.me.id || famHeard.has(s.key)) return;
  famHeard.add(s.key); save('famHeard', [...famHeard].slice(-2000)); fam.listened(s.key);
  clearTimeout(famTimer); famTimer = setTimeout(() => fam.sync().catch(() => {}), 3000);
}
let crossBy = 0, nearAt = 0;       // jusqu'à quand le récit croisé du départ est attendu ; dernière recherche alentour
function familyNow() {
  if (!fam.me || mode !== 'gps') return false;
  const id = fam.me.id;
  if (prefs.ours === 'oui' && Date.now() - nearAt > 5000) {
    nearAt = Date.now();
    const s = nearby(stories(fam.data), id, famHeard, pos, distance, prefs.move === 'foot' ? 1500 : 5000);
    if (s) { hear(s, `Une histoire de la famille, à ${sayFar(distance(pos, s))} d’ici. ${s.who.name} raconte : ${s.title}.`); return true; }
  }
  if (prefs.cross !== 'oui' || Date.now() > crossBy) return false;
  const s = crossed(stories(fam.data).filter(s => !s.own || prefs.ours === 'oui'), id, famHeard, pos, distance, load('crossLast', ''));
  if (!s) return false;
  crossBy = 0; save('crossLast', s.who.id);
  hear(s, s.own ? `Avant de partir, une histoire racontée par ${s.who.name} : ${s.title}.` : `Avant de partir, une découverte de ${s.who.name}, ${sayDay(s.at)} : ${s.title}.`);
  return true;
}
const sayFar = m => m < 950 ? `${Math.max(50, Math.round(m / 50) * 50)} mètres` : m < 1500 ? 'un kilomètre' : `${Math.round(m / 1000)} kilomètres`;
// Écoute d'une histoire, à l'arrêt comme en route ; toucher à nouveau l'arrête
function hear(s, hello) {
  const same = !hello && listening === s.key;
  run++; busy = false; hush(); listening = null;
  if (same) { quietUntil = Date.now() + 15000; openSound(); return drawHear(); }
  listening = s.key; aloud = !hello; if (paused) setPaused(false); openSound();
  const who = hello || (s.own ? `${s.who.id === fam.me?.id ? 'Votre histoire' : s.who.name + ' raconte'} : ${s.title}.` : `${s.who.id === fam.me?.id ? 'Vous' : s.who.name}, ${sayDay(s.at)} : ${s.title}.`);
  if (mode) { current = { place: { id: null }, all: [], from: 0, street: true }; $('story').hidden = false; $('title').textContent = s.title; $('where').textContent = hello ? (s.own ? 'Racontée par ' : 'Découverte de ') + s.who.name : 'Carnet de famille'; badge('town'); status(still() ? 'À lire' : 'Récit en cours'); $('photo').hidden = true; credit(s.place); card(); $('votes').hidden = true; $('more').disabled = true; }
  nowPlaying(s.title);
  speak([who, ...still() ? [s.text] : s.text.split(/(?<=[.!?…]) (?=[A-ZÀ-Ý«])/)], () => { counted(s); listening = null; quietUntil = Date.now() + +prefs.gap * 1000; openSound(); drawHear(); if (mode) status('Récit terminé. Le prochain viendra tout seul.'); });
  drawHear();
}
const drawHear = () => document.querySelectorAll('.hear').forEach(b => { b.textContent = b.dataset.key === listening ? 'Arrêter' : 'Écouter'; });
function hearButton(s) { const b = el('button', 'hear', 'Écouter'); b.type = 'button'; b.dataset.key = s.key; b.onclick = () => hear(s); return b; }
function drawChips() {
  const list = members(fam.data);
  for (const box of document.querySelectorAll('.chips')) box.replaceChildren(...list.map(m => {
    const b = el('button'); b.type = 'button'; b.append(face0(m), m.id === fam.me?.id ? `${m.name} (vous)` : m.name);
    b.setAttribute('aria-pressed', onlyWho === m.id);
    b.onclick = () => { onlyWho = onlyWho === m.id ? null : m.id; drawFamily(); if ($('fammap').open) drawFamilyMap(true); };
    return b;
  }));
}
const byline = s => s.own ? `${s.who.id === fam.me.id ? 'Votre histoire' : 'Racontée par ' + s.who.name}, ${sayDay(s.at)}` : `${s.who.id === fam.me.id ? 'Vous' : s.who.name}, ${sayDay(s.at)}`;
function drawFamily() {
  $('setfam').hidden = !fam.me;
  $('famjoin').hidden = !!fam.me; $('famhome').hidden = !fam.me;
  if (!fam.me) return;
  if (onlyWho && !fam.data?.m?.[onlyWho]) onlyWho = null;
  drawChips();
  const list = stories(fam.data, onlyWho).slice(0, 300);
  $('openmap').disabled = !stories(fam.data).length;
  if (!list.length && !$('famstate').textContent) $('famstate').textContent = fam.data ? 'Aucune découverte pour l’instant. La prochaine histoire entendue en route apparaîtra ici.' : 'Je cherche vos découvertes…';
  document.querySelector('#famhome ol').replaceChildren(...list.map(s => {
    const li = el('li'), d = el('div'), t = el('button', 'story'), more = el('div');
    t.type = 'button'; t.append(el('b', '', s.title), el('small', '', byline(s)));
    if (s.who.id === fam.me.id && s.listens) t.append(el('small', 'listens', `Écoutée par ${s.listens} personne${s.listens > 1 ? 's' : ''}`));
    const show = on => { more.replaceChildren(...(on ? [el('p', '', s.text), ...(s.own && s.who.id === fam.me.id ? [ownButtons(s)] : [hearButton(s)])] : [])); t.setAttribute('aria-expanded', on); drawHear(); };
    t.onclick = () => { opened = opened === s.key ? null : s.key; if (opened) counted(s); drawFamily(); };
    d.append(t, more); li.append(face0(s.who), d); show(opened === s.key); return li;
  }));
  drawHear();
}
function drawFamilyMap(fit) {
  drawChips(); fpins.clearLayers(); $('fmcard').hidden = true;
  const list = stories(fam.data, onlyWho), at = new Map();
  for (const s of list) {
    const k = s.place ?? s.key, n = at.get(k) || 0; at.set(k, n + 1);        // même lieu, plusieurs personnes : côte à côte
    L.marker(s, { icon: L.divIcon({ className: 'fpin', html: face0(s.who), iconSize: [38, 38], iconAnchor: [19 - n * 26, 19] }), title: s.title, alt: `${s.title}, ${s.who.name}` })
      .on('click', () => {
        const x = el('button', 'hear', 'Fermer'); x.type = 'button'; x.onclick = () => { $('fmcard').hidden = true; }; x.classList.remove('hear'); x.style.marginLeft = '8px'; x.style.minHeight = '44px';
        counted(s);
        $('fmcard').replaceChildren(el('small', '', byline(s)), el('h2', '', s.title), el('p', '', s.text), hearButton(s), x);
        $('fmcard').hidden = false; $('fmcard').scrollTop = 0; drawHear(); fmap.panTo(s);
      }).addTo(fpins);
  }
  if (fit && list.length) fmap.fitBounds(L.latLngBounds(list), { paddingTopLeft: [40, 100], paddingBottomRight: [40, 60], maxZoom: 12 });
}
$('openmap').onclick = () => {
  $('fammap').showModal();
  if (!fmap) {
    fmap = L.map('fmap', { zoomControl: false }).setView([46.8, 2.4], 5);
    L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', { maxZoom: 19, attribution: '© contributeurs OpenStreetMap' }).addTo(fmap);
    fpins = L.layerGroup().addTo(fmap);
  }
  fmap.invalidateSize(); drawFamilyMap(true);
};
$('famcode').oninput = () => { $('famgo').textContent = $('famcode').value.trim() ? 'Rejoindre le groupe' : 'Créer notre groupe'; };
$('famjoin').onsubmit = async e => {
  e.preventDefault();
  const name = $('famname').value.trim(), typed = $('famcode').value.trim(), code = typed && readCode(typed);
  if (!name) return;
  if (typed && !code) return toast('Ce code est incomplet');
  $('famgo').disabled = true;
  try {
    if (code) await fam.join(code, name); else await fam.create(name);
    if ($('fampast').checked) {
      const by = new Map(gems.map(g => [g.id, g]));
      fam.add(log.map(l => { const g = by.get(l.id); return { ...l, lat: l.lat ?? g?.lat, lon: l.lon ?? g?.lon, text: l.text || g?.texts.join(' ') }; }).filter(l => l.text && Number.isFinite(l.lat) && Number.isInteger(l.id)));
    }
    $('famcode').value = ''; $('famcode').oninput(); drawFamily(); await refreshFamily();
    if (!code) toast('Groupe créé. Invitez la famille !');
  } catch (err) { toast(err.message === 'inconnu' ? 'Aucun groupe avec ce code' : 'Pas de réponse, réessayez'); }
  $('famgo').disabled = false;
};
$('invite').onclick = async () => {
  const link = `${location.origin}${location.pathname}#famille=${fam.me.code}`;
  const text = `Rejoins notre carnet de famille dans Aventuroad : ${link}\n\nSi l’application est déjà sur ton écran d’accueil, ouvre-la, puis Carnet, Famille, et colle ce code : ${showCode(fam.me.code)}`;
  try { if (navigator.share) await navigator.share({ text }); else { await navigator.clipboard.writeText(text); toast('Invitation copiée'); } }
  catch (e) { if (e.name !== 'AbortError') $('famstate').textContent = `Code du groupe : ${showCode(fam.me.code)}`; }
};
$('famleave').onclick = async () => {
  const b = $('famleave');
  if (!b.dataset.sure) { b.dataset.sure = 1; b.textContent = 'Toucher encore pour tout retirer'; setTimeout(() => { b.dataset.sure = ''; b.textContent = 'Quitter le groupe et retirer mes lieux'; }, 4000); return; }
  try { await fam.leave(); toast('Vous avez quitté le groupe'); } catch { return toast('Pas de réseau, réessayez'); }
  drawFamily();
};

// ---------- Raconter sa propre histoire ----------
const draft = { key: undefined, at: null };        // histoire corrigée et lieu choisi
function drawDraft() {
  $('minetitle').textContent = draft.key ? 'Corriger l’histoire' : 'Raconter une histoire';
  $('msend').textContent = draft.key ? 'Enregistrer' : 'Partager avec la famille';
  $('mat').textContent = draft.at ? `Lieu choisi : ${draft.at.title}` : '';
  const n = $('mtext').value.length; $('mleft').textContent = n > 1100 ? `Encore ${1400 - n} caractères` : '';
}
const keepDraft = () => { if (!draft.key) save('draft', { title: $('mtitle').value, text: $('mtext').value, at: draft.at }); drawDraft(); };
function openMine(s) {
  const d = s ? { title: s.title, text: s.text, at: { title: 'celui d’avant', lat: s.lat, lon: s.lon } } : load('draft', {});
  draft.key = s?.key; draft.at = d.at || null; $('mtitle').value = d.title || ''; $('mtext').value = d.text || '';
  $('mplace').value = $('mhint').textContent = ''; $('mresults').hidden = true; drawDraft(); $('mine').showModal();
}
$('openmine').onclick = () => openMine();
$('mtitle').oninput = $('mtext').oninput = keepDraft;
function choosePlace(p) { draft.at = p; $('mresults').hidden = true; $('mplace').value = ''; keepDraft(); }
$('mplace').onkeydown = e => { if (e.key === 'Enter') { e.preventDefault(); $('mfind').click(); } };
$('mfind').onclick = async () => {
  const q = $('mplace').value.trim(); if (!q) return $('mplace').focus();
  $('mat').textContent = 'Recherche…';
  try {
    const found = readPlaces(await getJSON(PHOTON + new URLSearchParams({ q, lang: 'fr', limit: 6 })));
    drawDraft(); if (!found.length) { $('mat').textContent = 'Aucun lieu trouvé. Essayez avec le nom de la ville.'; return; }
    $('mresults').replaceChildren(...found.map(p => { const li = el('li'), b = el('button', '', p.title); b.type = 'button'; b.append(el('small', '', p.description)); b.onclick = () => choosePlace(p); li.append(b); return li; }));
    $('mresults').hidden = false;
  } catch { $('mat').textContent = 'La recherche a échoué. Vérifiez le réseau.'; }
};
$('mhere').onclick = async () => {
  $('mat').textContent = 'Je cherche votre position…';
  try { choosePlace({ title: 'là où vous êtes maintenant', ...(mode === 'gps' && pos ? { lat: pos.lat, lon: pos.lon } : await locate()) }); }
  catch { $('mat').textContent = 'Position introuvable. Cherchez plutôt le lieu par son nom.'; }
};
// Dictée. Sur iPhone, celle du clavier est la seule fiable dans une application de l'écran d'accueil.
const Ear = window.SpeechRecognition || window.webkitSpeechRecognition;
let ear = null;
function stopEar() { const e = ear; ear = null; e?.stop(); $('dictate').textContent = 'Dicter'; $('dictate').setAttribute('aria-pressed', false); }
function byKeyboard(why = '') { stopEar(); $('mhint').textContent = why + 'Touchez le micro du clavier, puis parlez. Dites « point » et « virgule » si besoin.'; $('mtext').focus(); }
$('dictate').onclick = () => {
  if (ear) { stopEar(); $('mhint').textContent = 'Relisez le texte avant de le partager.'; return; }
  if (!Ear || IOS) return byKeyboard();
  if (listening) { hush(); listening = null; drawHear(); }
  const e = ear = new Ear(); let failed = false;
  e.lang = 'fr-FR'; e.interimResults = false; e.continuous = false;
  // Une pause termine la phrase : on ajoute majuscule et point, puis on écoute la suite
  e.onresult = r => {
    const t = r.results[r.results.length - 1][0].transcript.trim(); if (!t) return;
    const before = $('mtext').value.trimEnd();
    $('mtext').value = `${before}${before ? ' ' : ''}${t[0].toUpperCase()}${t.slice(1)}${/[.!?…]$/.test(t) ? '' : '.'}`.slice(0, 1400); $('mtext').scrollTop = 1e6; keepDraft();
  };
  e.onerror = x => { if (x.error === 'no-speech' || x.error === 'aborted') return; failed = true; if (ear === e) byKeyboard('La dictée ne répond pas ici. '); };
  e.onend = () => { if (ear === e && !failed) try { e.start(); } catch { stopEar(); } };
  try { e.start(); } catch { return byKeyboard('La dictée ne répond pas ici. '); }
  $('dictate').textContent = 'Arrêter la dictée'; $('dictate').setAttribute('aria-pressed', true); $('mhint').textContent = 'Je vous écoute. Relisez ensuite le texte avant de le partager.';
};
$('mhear').onclick = () => {
  const text = tidy($('mtext').value); if (!text) return $('mtext').focus();
  stopEar(); hear({ key: 'brouillon', own: true, who: { id: fam.me.id }, title: $('mtitle').value.trim() || 'Sans titre', text, at: Date.now() });
};
$('mineform').onsubmit = e => {
  e.preventDefault(); stopEar();
  const title = $('mtitle').value.trim(), text = tidy($('mtext').value);
  if (!title || !text) return toast('Il manque le titre ou l’histoire');
  if (!draft.at) { $('mat').textContent = 'Choisissez le lieu de l’histoire.'; $('mplace').focus(); return; }
  opened = fam.write({ title, text, lat: draft.at.lat, lon: draft.at.lon }, draft.key);
  if (!draft.key) save('draft', {});
  $('mine').close(); toast(draft.key ? 'Histoire corrigée' : 'Histoire ajoutée au carnet de famille'); drawFamily(); refreshFamily();
};
$('mine').addEventListener('close', () => { stopEar(); if (listening === 'brouillon') { hush(); listening = null; openSound(); drawHear(); } });
function ownButtons(s) {
  const box = el('div', 'own'), fixIt = el('button', '', 'Corriger'), out = el('button', '', 'Supprimer');
  fixIt.type = out.type = 'button'; fixIt.onclick = () => openMine(s);
  out.onclick = () => { if (!out.dataset.sure) { out.dataset.sure = 1; out.textContent = 'Toucher encore pour supprimer'; return; } fam.remove(s.key); opened = null; drawFamily(); refreshFamily(); };
  box.append(hearButton(s), fixIt, out); return box;
}

// ---------- Quiz de famille, à l'arrêt ----------
let fqAsked = [], fqGood = 0, fqCount = 0;
function nextFamilyQuestion() {
  const q = fqCount < 5 && familyQuestion(stories(fam.data), fam.me.id, fqAsked);
  $('fqc').replaceChildren(); $('fqw').textContent = ''; $('fqnext').hidden = !!q;
  if (!q) {
    $('fqn').textContent = ''; $('fqnext').textContent = 'Rejouer'; $('fqnext').hidden = !fqCount;
    $('fqq').textContent = fqCount ? `${fqGood} bonne${fqGood > 1 ? 's' : ''} réponse${fqGood > 1 ? 's' : ''} sur ${fqCount}.` : 'Il faut au moins trois lieux dans le carnet de famille, dont un rapporté par quelqu’un d’autre.';
    fqCount = 0; return;
  }
  fqAsked.push(q.id); if (!fqCount++) fqGood = 0;
  $('fqn').textContent = `Question ${fqCount}`; $('fqq').textContent = q.q.replace('Carnet de famille. ', '');
  $('fqc').replaceChildren(...shuffle(q.choices).map(c => {
    const b = el('button', '', c); b.type = 'button';
    b.onclick = () => {
      const right = c === q.choices[0]; if (right) { fqGood++; collect('quiz'); } else b.classList.add('bad');
      for (const x of $('fqc').children) { x.disabled = true; if (x.textContent === q.choices[0]) x.classList.add('good'); }
      $('fqw').textContent = `${right ? 'Bravo !' : 'Raté !'} ${q.why}`; $('fqnext').textContent = 'Suite'; $('fqnext').hidden = false;
    };
    return b;
  }));
}
$('fqnext').onclick = nextFamilyQuestion;
$('openfq').onclick = () => { fqAsked = []; fqCount = 0; $('fq').showModal(); nextFamilyQuestion(); };
$('log').addEventListener('close', () => { if (listening && !mode) { hush(); listening = null; openSound(); nowPlaying(); } });
if (fam.ready) {
  $('tab-family').hidden = false; $('setfam').hidden = !fam.me;
  const code = /^#famille=/.test(location.hash) && readCode(location.hash);
  if (code) {
    history.replaceState(null, '', location.pathname);
    if (!fam.me) { $('openlog2').click(); showTab('family'); $('famcode').value = code; $('famcode').oninput(); }
  }
  if (fam.waiting) fam.sync().catch(() => {});
}

// ---------- Changement d'adresse ----------
if (location.origin !== new URL(HOME).origin && /\.github\.io$/.test(location.hostname))       // seulement quand la nouvelle adresse répond
  fetch(HOME + 'manifest.webmanifest', { cache: 'no-store' }).then(r => r.ok ? r.json() : null).then(m => { if (m?.name === 'Aventuroad') $('moved').hidden = false; }).catch(() => {});
$('newhome').href = HOME;
$('openmove').onclick = () => $('move').showModal();
$('copylog').onclick = async () => {
  try { await navigator.clipboard.writeText(packMove(load)); $('copylog').textContent = 'Carnet copié'; } catch { $('copylog').textContent = 'Copie refusée, réessayez'; }
};
$('take').onsubmit = async e => {
  e.preventDefault();
  let pasted = $('taken').value;
  if (!pasted.trim()) try { pasted = await navigator.clipboard.readText(); } catch { $('takestate').textContent = 'Touchez longuement le cadre, puis Coller.'; return; }       // cadre vide : on lit ce qui a été copié
  const data = unpack(pasted);
  if (!data) { $('takestate').textContent = explain(pasted); $('taken').value = ''; return; }
  const n = restore(data, load, save);
  $('takestate').textContent = `Carnet repris : ${n} lieu${n > 1 ? 'x' : ''}.`;
  setTimeout(() => location.reload(), 1500);
};
$('openset').onclick = $('openset2').onclick = () => $('set').showModal();
document.querySelectorAll('dialog').forEach(d => { d.onclick = e => { if (e.target === d) d.close(); }; });
document.querySelectorAll('.close').forEach(b => { b.onclick = () => b.closest('dialog').close(); });
function liveUI(text) {
  $('liveoff').hidden = !!liveKey; $('liveout').hidden = !liveKey;
  $('livestate').textContent = text ?? (liveKey ? 'Circulation activée pour les trajets en voiture.' : '');
}
$('live').onsubmit = async e => {
  e.preventDefault(); const key = cleanKey($('livekey').value);
  if (!validKey(key)) return liveUI('Cette clé semble incomplète. Copiez-la en entier depuis TomTom.');
  liveUI('Je vérifie la clé…');
  try {
    // Un petit trajet au centre de Paris, sans rapport avec vous
    if (!readLive(await getJSON(liveURL([{ lat: 48.8584, lon: 2.2945 }, { lat: 48.8606, lon: 2.3376 }], key))).length) throw new Error();
    liveKey = key; save('tomtom', key); $('livekey').value = ''; liveUI(); if (dest && !mode && !dest.loop) { nav = null; drawRoute(true); }
  } catch (e) {
    liveUI([401, 403].includes(e.status) ? 'TomTom refuse cette clé. Vérifiez qu’elle est copiée en entier et que « Routing API » est cochée. Une clé toute neuve peut demander quelques minutes.'
      : e.status === 429 ? 'Trop de demandes à la fois. Réessayez dans une minute.' : `Pas de réponse de TomTom. Vérifiez le réseau et, si la clé est limitée à un site, que ce site est bien ${location.host}.`);
  }
};
$('liveout').onclick = () => { liveKey = ''; localStorage.removeItem('tomtom'); drawFlow(); liveUI('Clé retirée de ce téléphone.'); };
liveUI();
for (const k of ['len', 'gap', 'rate', 'rues', 'silence', 'theme', 'quiz', 'choice', 'voice', 'roadvoice', 'duo', 'signal', 'cross', 'ours', 'famquiz']) {
  if (k !== 'voice') $(k).value = prefs[k];
  $(k).onchange = () => { prefs[k] = $(k).value; save('prefs', prefs); if (k === 'silence' || k === 'signal') openSound(); if (k === 'voice' || k === 'roadvoice') wakeVoices(); if (k === 'theme') document.documentElement.dataset.theme = prefs.theme; };
}

// Mises à jour : cherchées à chaque retour dans l'application, installées seulement quand elle ne sert pas
const VERSION = 33; $('version').textContent = `Aventuroad, version ${VERSION}`;
if ('serviceWorker' in navigator) {
  const sw = navigator.serviceWorker; let had = !!sw.controller, stale = false;
  const renew = () => { if (stale && !mode && !dest && !$('dest').value && !document.querySelector('dialog[open]')) { stale = false; location.reload(); } };
  sw.addEventListener('controllerchange', () => { stale = had; had = true; renew(); });
  sw.register('sw.js', { updateViaCache: 'none' }).then(r => {
    const look = () => { if (document.visibilityState === 'visible') { r?.update().catch(() => {}); renew(); } };
    document.addEventListener('visibilitychange', look); setInterval(look, 60000);
  }).catch(() => {});
}
