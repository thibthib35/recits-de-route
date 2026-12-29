import test from 'node:test';
import assert from 'node:assert/strict';
import * as R from '../routes.js';
import { distance } from '../core.js';
import * as N from '../nav.js';
const O = { lat: 48.6, lon: -2 }, P = (id, deg, m, value = 1) => ({ id, title: 'L' + id, ...R.toward(O, deg, m), value });
test('boucles : bonne longueur, étapes utiles, différentes', () => {
  const pool = Array.from({ length: 24 }, (_, i) => P(i + 1, i * 47, 300 + i * 60, i % 5 ? 1 : 3));
  const l = R.loops(O, pool, 5000); assert.equal(l.length, 3);
  for (const { points, stops } of l) {
    const m = R.perimeter([O, ...points]); assert.ok(m > 2400 && m < 4300, 'longueur ' + m); assert.ok(stops.length >= 2);
    assert.equal(new Set(stops).size, stops.length);
  }
});
test('sans histoire autour : une vraie boucle quand même', () => {
  const l = R.loops(O, [], 4000); assert.equal(l.length, 2);
  for (const x of l) { assert.ok(x.points.length >= 2); const m = R.perimeter([O, ...x.points]); assert.ok(m > 2000 && m < 3600, m); assert.equal(x.stops.length, 0); }
});
test('boucle trop longue : on retire d’abord un passage sans histoire', () => {
  const far = R.toward(O, 0, 3000), a = P(1, 90, 500, 3), b = P(2, 120, 600, 3);
  assert.deepEqual(R.lighten(O, [a, far, b]), [a, b]); assert.equal(R.lighten(O, [a]), null);
});
test('lieux où l’on ne se promène pas', () => {
  assert.ok(R.walkable({ title: 'Fort National', description: 'fort à Saint-Malo' }));
  for (const p of [{ title: 'Gare de Saint-Malo', description: 'gare' }, { title: 'Saint-Malo Agglomération', description: 'x' }, { title: 'X', description: '' }]) assert.ok(!R.walkable(p));
});
const st = (type, distance, modifier = '') => ({ maneuver: { type, modifier }, distance, name: '' });
const lineTo = (pts, legs) => ({ geometry: { coordinates: pts.map(p => [p.lon, p.lat]) }, distance: pts.reduce((n, p, i) => n + (i ? distance(pts[i - 1], p) : 0), 0), duration: 1000, legs });
test('étapes en chemin : une seule arrivée annoncée, et la boucle ne se termine pas au départ', () => {
  const a = R.toward(O, 0, 1000), b = R.toward(a, 90, 1000), leg = () => ({ steps: [st('depart', 1000), st('arrive', 0)] });
  const nav = Object.assign(N.prepare(lineTo([O, a, b, O].flatMap((p, i, l) => i ? Array.from({ length: 20 }, (_, j) => ({ lat: l[i - 1].lat + (p.lat - l[i - 1].lat) * (j + 1) / 20, lon: l[i - 1].lon + (p.lon - l[i - 1].lon) * (j + 1) / 20 })) : [p]), [leg(), leg(), leg()])), { loop: true });
  assert.deepEqual(nav.steps.map(s => s.type), ['arrive']);
  N.progress(nav, R.toward(O, 135, 70)); assert.ok(nav.m < nav.total * .85, 'reste au départ');
});
test('détours : budget tenu, étapes espacées et dans l’ordre', () => {
  const nav = N.prepare(lineTo(Array.from({ length: 101 }, (_, i) => R.toward(O, 90, i * 1000)), [{ steps: [] }]));
  const at = (id, km, off) => ({ id, title: 'L' + id, ...R.toward(R.toward(O, 90, km * 1000), 0, off) });
  const l = R.detours(nav, [at(1, 70, 500), at(2, 30, 3000), at(3, 31, 2000), at(4, 50, 40000), at(5, 55, 2500)], 900);
  assert.deepEqual(l.map(s => s.place.id), [3, 5, 1]); assert.deepEqual(l.map(s => s.via), [true, true, false]);
  assert.ok(l.reduce((n, s) => n + s.cost, 0) <= 900); assert.ok(Math.abs(l[2].at - 70000) < 600);
});
test('sentier : morceaux en désordre remis bout à bout', () => {
  const a = R.toward(O, 0, 1000), b = R.toward(a, 90, 1000), far = R.toward(O, 200, 20000);
  const { path, part } = R.stitch([[O, a], [O, b], [b, a]]); assert.equal(part, 1); assert.equal(path.length, 6); assert.ok(distance(path[0], path.at(-1)) < 1);
  assert.ok(R.stitch([[O, a], [far, R.toward(far, 0, 5000)]]).part < .5); assert.deepEqual(R.stitch([]), { path: [], part: 0 });
  const t = R.trail(path, b); assert.ok(t.closed); assert.ok(distance({ lon: t.route.geometry.coordinates[0][0], lat: t.route.geometry.coordinates[0][1] }, b) < 1);
  assert.ok(N.prepare(t.route).total > 3300);
});
test('liste des sentiers : grands itinéraires écartés', () => {
  const e = (id, name, distance, network) => ({ type: 'relation', id, tags: { name, distance, network } });
  assert.deepEqual(R.readTrails({ elements: [e(1, 'GR 34', '2000', 'nwn'), e(2, 'La Rance', '12,5', 'lwn'), e(3, 'Le Bosc', '6', 'lwn'), e(4, 'Tour', '', undefined)] }).map(t => t.id), [3, 2, 4]);
});
test('éviter : bonnes options envoyées', () => {
  const o = a => JSON.parse(new URL(R.valhalla([O, O], a)).searchParams.get('json')).costing_options.auto;
  assert.deepEqual([o('toll').exclude_tolls, o('toll').exclude_highways], [true, undefined]); assert.deepEqual([o('highway').exclude_tolls, o('highway').exclude_highways], [undefined, true]); assert.ok(o('both').exclude_tolls && o('both').exclude_highways);
});
