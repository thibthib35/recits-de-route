import test from 'node:test';
import assert from 'node:assert/strict';
import * as T from '../traffic.js';
import * as N from '../nav.js';
const pts = Array.from({ length: 101 }, (_, i) => ({ latitude: 48 + i * .001, longitude: -2 }));
const ins = (routeOffsetInMeters, maneuver, more) => ({ routeOffsetInMeters, maneuver, ...more });
const answer = (instructions, sections = [], more = {}) => ({ routes: [{ summary: { lengthInMeters: 11057, travelTimeInSeconds: 900, trafficDelayInSeconds: 240, ...more }, legs: [{ points: pts.slice(0, 51) }, { points: pts.slice(50) }], guidance: { instructions }, sections }] });
test('clé nettoyée et contrôlée', () => { assert.equal(T.cleanKey(' "abcDEF1234567890xyz"\n'), 'abcDEF1234567890xyz'); assert.ok(!T.validKey('abc')); assert.ok(!T.validKey('une clé avec des espaces')); assert.ok(T.validKey('aB3'.repeat(11))); });
test('demande : étapes dans l’ordre, circulation, évitements', () => {
  const u = new URL(T.liveURL([{ lat: 48.6, lon: -1.95 }, { lat: 48.1, lon: -1.7 }, { lat: 47.2, lon: -1.5 }], 'k', 'both'));
  assert.match(u.pathname, /48\.600000,-1\.950000:48\.100000,-1\.700000:47\.200000,-1\.500000\/json$/); assert.deepEqual(u.searchParams.getAll('avoid'), ['tollRoads', 'motorways']); assert.equal(u.searchParams.get('traffic'), 'true');
  assert.equal(new URL(T.liveURL([{ lat: 1, lon: 1 }], 'k', '')).searchParams.has('avoid'), false);
});
test('consignes en français, au bon endroit', () => {
  const [r] = T.readLive(answer([ins(0, 'DEPART'), ins(1000, 'TURN_LEFT', { street: 'Rue du Port' }), ins(2000, 'FOLLOW'), ins(3000, 'ROUNDABOUT_CROSS', { roundaboutExitNumber: 2 }), ins(3100, 'ROUNDABOUT_RIGHT', { street: 'D137' }),
    ins(5000, 'WAYPOINT_REACHED'), ins(6000, 'ENTER_MOTORWAY', { roadNumbers: ['A84'] }), ins(7000, 'MOTORWAY_EXIT_RIGHT'), ins(8000, 'CODE_INCONNU', { turnAngleInDecimalDegrees: -90 }), ins(8500, 'TAKE_FERRY'), ins(11057, 'ARRIVE_LEFT')]));
  const n = N.prepare(r);
  assert.deepEqual(n.steps.map(s => s.text), ['tournez à gauche, Rue du Port', 'au rond-point, prenez la deuxième sortie, D137', 'prenez la bretelle, A84', 'prenez la sortie à droite', 'tournez à gauche', 'prenez le bac', 'vous arrivez à destination, à gauche']);
  assert.ok(Math.abs(n.steps[0].at - 1000) < 15 && Math.abs(n.steps.at(-1).at - n.total) < 15);
});
test('réponse sans guidage : une arrivée quand même', () => { const d = answer([]); delete d.routes[0].guidance; assert.deepEqual(N.prepare(T.readLive(d)[0]).steps.map(s => s.type), ['arrive']); assert.deepEqual(T.readLive({}), []); });
const jam = (startPointIndex, endPointIndex, delayInSeconds, simpleCategory = 'JAM') => ({ sectionType: 'TRAFFIC', startPointIndex, endPointIndex, delayInSeconds, simpleCategory });
test('bouchons : réunis, placés, annoncés une seule fois', () => {
  const [r] = T.readLive(answer([], [jam(60, 65, 200), jam(66, 70, 100), jam(10, 12, 20), { sectionType: 'TRAVEL_MODE', startPointIndex: 0, endPointIndex: 100 }])), n = N.prepare(r);
  n.jams = T.placeJams(r, n); assert.equal(n.jams.length, 1); assert.equal(n.jams[0].delay, 300);
  assert.equal(T.warn(n, 10), null); n.m = 4600; assert.equal(T.warn(n, 25), 'Dans 2 kilomètres, un bouchon : environ 5 minutes de plus.'); assert.equal(T.warn(n, 25), null);
  assert.equal(T.keepSaid(T.placeJams(r, n), n.jams)[0].said, true);
});
test('tracé compressé : exemple de référence', () => assert.equal(T.encode([{ lat: 38.5, lon: -120.2 }, { lat: 40.7, lon: -120.95 }, { lat: 43.252, lon: -126.453 }]), '_p~iF~ps|U_ulLnnqC_mqNvxq`@'));
test('meilleure route : demandée depuis la position, jamais en sautant une étape', () => {
  const n = N.prepare(T.readLive(answer([]))[0]); n.m = n.total / 2 + 50;
  const q = T.reassess(n, 'k', ''), u = new URL(q.url); assert.equal(u.searchParams.get('alternativeType'), 'betterRoute'); assert.match(u.pathname, /\/48\.0504\d\d,-2\.000000:48\.100000,-2\.000000\/json/); assert.equal(JSON.parse(q.body).encodedPolylinePrecision, 5);
  n.stops = [{ via: true, at: n.total - 10 }]; assert.equal(new URL(T.reassess(n, 'k', '').url).searchParams.has('alternativeType'), false);
});

test('limitations et files : placées, dites simplement', () => {
  const lane = (follow, d = 'STRAIGHT') => follow ? { directions: [follow], follow } : { directions: [d] };
  const sec = [{ sectionType: 'SPEED_LIMIT', startPointIndex: 0, endPointIndex: 50, maxSpeedLimitInKmh: 110 }, { sectionType: 'SPEED_LIMIT', startPointIndex: 50, endPointIndex: 100, maxSpeedLimitInKmh: 80 },
    { sectionType: 'LANES', startPointIndex: 40, endPointIndex: 42, lanes: [lane(), lane(), lane('SLIGHT_RIGHT')] }, { sectionType: 'LANES', startPointIndex: 60, endPointIndex: 61, lanes: [lane('STRAIGHT'), lane('STRAIGHT')] }];
  const [r] = T.readLive(answer([], sec)), n = N.prepare(r); n.limits = T.place(r.limits, n); n.lanes = T.place(r.lanes, n);
  assert.equal(T.limitAt(n), 110); n.m = n.total * .7; assert.equal(T.limitAt(n), 80); assert.equal(n.lanes.length, 1, 'inutile si toutes les files conviennent');
  n.m = 0; assert.equal(T.lanesAt(n, 30), undefined); n.m = 4000; assert.ok(T.lanesAt(n, 30)); assert.equal(T.laneText(n.lanes[0]), 'Prenez la file de droite.');
  const say = s => T.laneText({ lanes: [...s].map(c => ({ go: c === 'x' ? 'STRAIGHT' : '' })) });
  assert.equal(say('xx-'), 'Prenez l’une des deux files de gauche.'); assert.equal(say('-x-'), 'Prenez la file du milieu.'); assert.equal(say('x-x'), null);
});
test('route sinueuse', () => {
  const q = (s, o) => new URL(T.liveURL([{ lat: 1, lon: 1 }], 'k', '', s, o)).searchParams;
  assert.equal(q('').get('routeType'), null); assert.equal(q('virages').get('routeType'), 'thrilling'); assert.equal(q('sinueuse').get('windingness'), 'high');
  assert.deepEqual(q('').getAll('sectionType'), ['traffic', 'speedLimit', 'lanes']); assert.deepEqual(q('', { plain: true }).getAll('sectionType'), ['traffic']); assert.equal(q('', { plain: true }).has('plain'), false);
});
test('direction de la route devant soi', () => {
  const r = { geometry: { coordinates: [[-2, 48], [-2, 48.01], [-1.98, 48.01]] }, distance: 0, duration: 1, legs: [{ steps: [] }] }, n = N.prepare(r);
  n.m = 100; assert.ok(Math.abs(N.roadAhead(n)) < 1 || Math.abs(N.roadAhead(n) - 360) < 1); n.m = n.cum[1] + 5; assert.ok(Math.abs(N.roadAhead(n) - 90) < 1); n.m = n.total; assert.ok(Math.abs(N.roadAhead(n) - 90) < 2);
});
