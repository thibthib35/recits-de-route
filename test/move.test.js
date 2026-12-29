import test from 'node:test';
import assert from 'node:assert/strict';
import { pack, unpack, explain, restore } from '../move.js';
const store = o => [(k, d) => o[k] ?? d, (k, v) => { o[k] = v; }];
test('carnet emporté puis réuni au nouveau', () => {
  const a = { log: [{ id: 1, title: 'Bergues', description: 'x', at: 5, lat: 50, lon: 2, text: 'long' }, { id: 2, title: 'Vieux', at: 1 }], stats: { town: 2 }, votes: { 1: 1 }, dull: [3], prefs: { gap: '45' } };
  const b = { log: [{ id: 2, title: 'Vieux', at: 9 }] };
  const d = unpack('Voici : ' + pack(...store(a)) + '\n');
  assert.equal(restore(d, ...store(b)), 2);
  assert.deepEqual(b.log.map(e => [e.id, e.at]), [[2, 9], [1, 5]]);
  assert.deepEqual([b.stats, b.votes, b.dull, b.prefs], [a.stats, a.votes, a.dull, a.prefs]); assert.equal(b.log[1].text, undefined);
});
test('texte abîmé ou étranger refusé', () => {
  for (const t of ['', 'bonjour', 'aventuroad:1:', 'aventuroad:1:{"log":3}', 'aventuroad:1:{"log":[', 'aventuroad:1:null']) assert.equal(unpack(t), null);
  const d = unpack('aventuroad:1:{"log":[{"id":"a","title":"x","at":1},{"id":1,"title":2,"at":1},null],"dull":{},"votes":[]}');
  assert.deepEqual(d, { log: [] });
});
test('explique ce qui a été collé à la place du carnet', () => {
  assert.match(explain(''), /Rien à coller/);
  assert.match(explain('abcd efgh jkmn pqrs'), /code du groupe famille/);
  assert.match(explain('https://aventuroad.github.io/#famille=abcdefghjkmnpqrs'), /code du groupe famille/);
  assert.match(explain('https://aventuroad.github.io/'), /Ce n’est pas le carnet.*aventuroad/);
  assert.match(explain('aventuroad:1:{"log":['), /abîmé ou coupé/);
});
test('accepte un carnet dont les guillemets ont été changés', () => {
  assert.equal(unpack('aventuroad:1:{“log”:[{“id”:1,“title”:“Rennes”,“at”:5}]}').log[0].title, 'Rennes');
});
