import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { passages, compose, paragraphs, lengthOf } from '../core.js';
const A = `Truc est une commune de France, en Touraine. Elle est au bord de la Loire depuis longtemps.
== Histoire ==
Un faussaire déguisé en moine s'installa au château. Il y fabriqua de la fausse monnaie pendant dix ans. Le roi vint au village plus tard.
Un canular célèbre fit croire à la présence d'un fantôme dans la tour. Cette farce dura tout un hiver.
La légende raconte qu'un trésor dort sous le pont de pierre.`;
test('chaque longueur donne une histoire entière', () => {
  const [c, m, l] = ['courte', 'moyenne', 'longue'].map(x => compose(A, x).told);
  assert.ok(c.length <= 2 && c.length < l.length && m.length < l.length);
  for (const p of passages(A, { bar: 4, n: 3, max: 0 })) assert.equal(p.length, 1);
  assert.deepEqual(passages(A, { bar: 4, n: 3, max: 550 })[0], ["Un faussaire déguisé en moine s'installa au château.", 'Il y fabriqua de la fausse monnaie pendant dix ans.']);
});
test('paragraphes', () => assert.deepEqual(paragraphs(['A.', 'B.', 'C'.repeat(460)]).length, 2));
test('anciens réglages', () => assert.deepEqual(['2', '8', '16', 'courte'].map(lengthOf), ['moyenne', 'moyenne', 'longue', 'courte']));
test('résumés plus courts que l’histoire, tous ponctués', () => {
  const d = JSON.parse(readFileSync(new URL('../data/gems.json', import.meta.url)));
  const by = new Map(d.places.map(p => [String(p[0]), p.slice(5).join(' ')]));
  for (const [id, t] of Object.entries(d.short)) { assert.ok(t.length < by.get(id).length, t); assert.match(t, /[.!?]$/); }
});
test('suites : du nouveau, ponctué, pour un lieu connu', () => {
  const d = JSON.parse(readFileSync(new URL('../data/gems.json', import.meta.url)));
  const by = new Map(d.places.map(p => [String(p[0]), p.slice(5).join(' ')]));
  for (const [id, t] of Object.entries(d.long)) {
    assert.ok(by.has(id), id); assert.match(t, /[.!?]$/); assert.ok(t.length < 450, t);
    for (const s of t.split(/(?<=[.!?]) /)) if (s.length > 30) assert.ok(!by.get(id).includes(s), s);
  }
});
