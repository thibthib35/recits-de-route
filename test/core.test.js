import test from 'node:test';
import assert from 'node:assert/strict';
import * as c from '../core.js';
const blois = { lat: 47.586, lon: 1.336 }, chambord = { lat: 47.616, lon: 1.517 };

test('géométrie', () => {
  assert.ok(Math.abs(c.distance(blois, chambord) - 13970) < 300);
  assert.equal(Math.round(c.bearing({ lat: 0, lon: 0 }, { lat: 0, lon: 1 })), 90);
  assert.equal(c.turn(350, 10), 20); assert.equal(c.turn(10, 350), -20);
  const m = c.along([blois, chambord], 5000);
  assert.ok(Math.abs(c.distance(blois, m) - 5000) < 20);
  assert.ok(c.offPath(m, [blois, chambord]) < 20);
  assert.ok(c.along([blois, chambord], 1e6).done);
});
test('choix : devant, intéressant, jamais deux fois', () => {
  const pos = { lat: 47, lon: 1 };
  const P = (id, title, dlat, length = 20000) => ({ id, title, lat: 47 + dlat, lon: 1, length });
  const l = [P(1, 'Château derrière', -.01), P(2, 'Château devant', .01), P(3, 'Gare de Truc', .005)];
  assert.equal(c.pick(l, pos, 0, 5000, new Set()).id, 2);
  assert.equal(c.pick(l, pos, 180, 5000, new Set()).id, 1);
  assert.equal(c.pick([l[2]], pos, 0, 1000, new Set()), null);
  assert.equal(c.pick(l, pos, 0, 5000, new Set([1, 2, 3])), null);
});
test('texte pour la voix', () => {
  assert.equal(c.forVoice('Bâti au XIXe siècle (1820 (env.)) sur 12 km² [1].'), 'Bâti au 19e siècle sur 12 kilomètres carrés.');
  assert.equal(c.forVoice('Vers 52 av. J.-C. César passe.'), 'Vers 52 avant Jésus-Christ César passe.');
  assert.equal(c.forVoice('Du XIIe au XIVe siècle'), 'Du 12e au 14e siècle');
  assert.deepEqual(c.sentences('Le comte J. Dupont arrive. Il repart.'), ['Le comte J. Dupont arrive.', 'Il repart.']);
});
test('récit : présentation, légendes, histoire, sans démographie', () => {
  const s = c.buildStory(`Truc est un village perché au bord de la Loire.
== Histoire ==
=== Moyen Âge ===
Le seigneur fit bâtir un donjon au bord du fleuve.
== Population et société ==
La commune comptait 300 habitants au dernier recensement.
== Légendes ==
On raconte qu'une dame blanche hante encore le donjon.
== Notes et références ==
Une référence très longue qui ne doit pas être lue.`);
  assert.equal(s.length, 3);
  assert.match(s[1], /dame blanche/); assert.match(s[2], /donjon au bord/);
});
test('annonce', () => {
  const pos = { lat: 47, lon: 1 };
  assert.equal(c.opening({ title: 'X', lat: 47, lon: 1.027 }, pos, 0), 'À 2 kilomètres, sur votre droite : X.');
  assert.equal(c.opening({ title: 'X', lat: 47.0001, lon: 1 }, pos, 0), 'Juste ici : X.');
});
