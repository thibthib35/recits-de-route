import test from 'node:test';
import assert from 'node:assert/strict';
import * as n from '../nav.js';
import { along } from '../core.js';
const st = (type, modifier, distance, name = '', exit) => ({ maneuver: { type, modifier, exit }, distance, name });
const make = () => n.prepare({ distance: 2224, duration: 200, geometry: { coordinates: [[1, 47], [1, 47.01], [1.01464, 47.01]] },
  legs: [{ steps: [st('depart', '', 1112, 'Rue A'), st('turn', 'right', 1112, 'Rue Denis Papin'), st('arrive', 'left', 0)] }] });
test('consignes', () => {
  assert.equal(n.instruction({ type: 'roundabout', exit: 2, name: 'D 751' }), 'au rond-point, prenez la deuxième sortie, D 751');
  assert.equal(n.instruction({ type: 'new name', modifier: 'straight', name: 'X' }), null);
  assert.equal(n.instruction({ type: 'turn', modifier: 'slight left' }), 'prenez légèrement à gauche');
  assert.equal(n.instruction({ type: 'end of road', modifier: 'left' }), 'au bout de la rue, tournez à gauche');
});
test('un trajet complet : chaque consigne une seule fois, au bon moment', () => {
  const nav = make(), said = [];
  for (let m = 0; m <= nav.total + 20; m += 14) { n.progress(nav, along(nav.path, m)); const t = n.announce(nav, 14); if (t) said.push(t); }
  assert.deepEqual(said, ['Dans 400 mètres, tournez à droite, Rue Denis Papin.', 'Tournez à droite, Rue Denis Papin.',
    'Dans 400 mètres, vous arrivez à destination, à gauche.', 'Vous arrivez à destination, à gauche.']);
});
test('écart et calme', () => {
  const nav = make();
  assert.ok(n.progress(nav, { lat: 47.005, lon: 1.003 }).off > 200);
  n.progress(nav, along(nav.path, 200)); assert.ok(n.calm(nav, 14));
  n.progress(nav, along(nav.path, 1000)); assert.ok(!n.calm(nav, 14));
});
