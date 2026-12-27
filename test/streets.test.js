import test from 'node:test';
import assert from 'node:assert/strict';
import * as s from '../streets.js';
import { anecdote, brief } from '../core.js';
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
