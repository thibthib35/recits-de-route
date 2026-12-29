import test from 'node:test';
import assert from 'node:assert/strict';
import * as s from '../streets.js';
import { readFileSync } from 'node:fs';
import { anecdote, brief, buildStory } from '../core.js';
import { figure, fullName, COUNT } from '../noms.js';
test('noms connus', () => {
  assert.match(s.knownName('Rue du Four'), /pain/);
  assert.match(s.knownName('Place de l’Église'), /facteurs/);
  assert.match(s.knownName('Avenue du 8-Mai-1945'), /capitule/);
  assert.equal(s.knownName('Rue Denis Papin'), null);
  assert.equal(s.knownName('Rue Fournier'), null);
  assert.match(s.knownKind('Impasse Truc'), /Voltaire/);
});
test('personnes', () => {
  assert.equal(s.person('Rue Denis Papin'), 'Denis Papin');
  assert.equal(s.person('Rue du Docteur Émile Roux'), 'Émile Roux');
  assert.equal(s.person('Rue de Chartres'), null);
  assert.equal(s.person('Rue des Trois Clefs'), null);
  assert.equal(s.person('D 751'), null);
});
test('rues proches', () => {
  const near = (name, dlat) => ({ name, path: [{ lat: 47 + dlat, lon: .99 }, { lat: 47 + dlat, lon: 1.01 }] });
  assert.deepEqual(s.streetsNear({ lat: 47, lon: 1 }, [near('B', .0002), near('A', .00005), near('loin', .001)]).map(x => x.name), ['A', 'B']);
});
test('anecdote', () => {
  const l = ['Truc est un village.', 'Le bourg compte une place carrée.', 'La légende raconte que le diable y perdit son chapeau.', "Il fut surnommé le fou."];
  assert.match(anecdote(l), /diable/); assert.match(brief(l)[1], /diable/); assert.equal(brief(l).length, 4);
  assert.equal(anecdote(['Le roi ordonna un massacre dans la ville.']), null);
});
test('reconnaît une personne malgré les accents', () => {
  assert.ok(s.isPerson('Denis Papin, né en 1647, est un physicien.')); assert.ok(s.isPerson('Marie Curie (1867-1934) est une physicienne.'));
  assert.ok(!s.isPerson('La porte Neuve est une ancienne porte de la ville.'));
  assert.match(anecdote(['Truc existe.', 'Un âne aurait mangé la charte.']), /âne/);
});
test('plaques : la personne derrière le nom, sans réseau', () => {
  const id = n => figure(n)?.id;
  for (const n of ['Rue du Maréchal Leclerc', 'Avenue du Général-Leclerc', 'Rue Leclerc']) assert.match(id(n), /Leclerc/);
  assert.equal(id('Rue Jacques Cœur'), 'Jacques Cœur'); assert.equal(id('Boulevard Chateaubriand'), 'François-René de Chateaubriand'); assert.equal(id('Rue de Lesseps'), 'Ferdinand de Lesseps');
  for (const n of ['Rue de la Corneille', 'Rue des Lilas', 'D 751', 'Rue du Moulin', 'Leclerc']) assert.equal(id(n), undefined, n);
  assert.ok(fullName('Rue Clemenceau').includes('georges clemenceau')); assert.ok(COUNT > 110);
});
test('plaques : phrases prêtes à être dites', () => {
  const src = readFileSync(new URL('../noms.js', import.meta.url), 'utf8'), people = JSON.parse(readFileSync(new URL('../data/gems.json', import.meta.url))).people, seen = new Set();
  for (const [, names, title, text] of src.matchAll(/^  \['([^']+)', '([^']+)', '([^']+)'\],$/gm)) {
    assert.ok(text.length < 175 && /[.!]$/.test(text), text); assert.ok(!/wikip/i.test(text)); assert.ok(title);
    for (const n of names.split('|')) { assert.match(n, /^[a-z ]+$/); assert.ok(!seen.has(n), n); seen.add(n); }
  }
  assert.ok(seen.size > 200);
  for (const n of ['Clemenceau', 'Mozart', 'Lamartine', 'du Guesclin', 'Mendès France']) assert.ok(fullName('Rue ' + n).some(k => people[k]), n);
  assert.ok(!/wikip/i.test(JSON.stringify(people)));
});
test('noms ordinaires et rue donnée par Photon', () => {
  for (const [n, re] of [['Rue des Lilas', /fleur/], ['Rue Saint-Jacques', /saint/], ['Route de Rennes', /mène/], ['Rue de Paris', /mène/], ['Rue du 19 Mars 1962', /Algérie/]]) assert.match(s.knownName(n) || s.knownKind(n), re);
  const at = { lat: 48.6, lon: -1.97, heading: 90 }, d = { features: [{ properties: { name: 'Rue du Four', city: 'Saint-Malo' } }] }, net = s.readSign(d, at);
  assert.equal(net.commune.name, 'Saint-Malo'); assert.equal(s.streetsNear({ lat: 48.6, lon: -1.9693 }, net.streets)[0].name, 'Rue du Four'); assert.equal(s.streetsNear({ lat: 48.601, lon: -1.97 }, net.streets).length, 0);
  assert.deepEqual(s.readSign({ features: [] }, at), { streets: [], commune: null });
});
test('l’encyclopédie ne parle pas d’elle-même', () => {
  assert.ok(!buildStory('Le manoir est un vieux bâtiment de pierre.\nSelon Wikipédia, le manoir aurait été hanté par un notaire.').join(' ').includes('Wikip'));
});
