import test from 'node:test';
import assert from 'node:assert/strict';
import { BANK, recall, nextQuestion, shuffle } from '../quiz.js';
import { add, BADGES, goal } from '../collection.js';
import { vote, pick } from '../core.js';
import { common, riddle } from '../streets.js';
test('questions bien formées', () => {
  for (const b of BANK) { assert.equal(new Set(b.choices).size, 3); assert.ok(b.q.endsWith('?') && b.why); }
  assert.equal(nextQuestion(BANK.map(b => b.id)), null);
  assert.deepEqual(shuffle([1, 2, 3]).sort(), [1, 2, 3]);
});
test('question de mémoire, sans donner la réponse', () => {
  const t = [{ title: 'Château de Blois', clue: 'Le château abrita un ours.' }, { title: 'Pont Neuf', clue: 'Un moine y tomba à l’eau.' }, { title: 'Orchaise', clue: 'On y vola la cloche.' }];
  for (let i = 0; i < 20; i++) { const q = recall(t); assert.notEqual(q.choices[0], 'Château de Blois'); assert.equal(new Set(q.choices).size, 3); }
  assert.equal(recall(t.slice(0, 2)), null);
});
test('tampons', () => {
  const s = {}; assert.equal(add(s, 'castle').level, 1); for (let i = 0; i < 3; i++) assert.equal(add(s, 'castle'), null);
  assert.equal(add(s, 'castle').level, 2); assert.equal(goal(BADGES[0], 5), 15);
});
test('goûts : votes annulables, influence sur le choix', () => {
  const v = {}, t = {}; vote(v, t, 'a', 'church', 1); vote(v, t, 'a', 'church', -1); assert.equal(t.church, -1); vote(v, t, 'a', 'church', -1); assert.equal(t.church, 0); assert.deepEqual(v, {});
  const l = [{ id: 1, title: 'Église Truc', lat: 47.01, lon: 1, length: 2e4 }, { id: 2, title: 'Château Truc', lat: 47.0101, lon: 1, length: 2e4 }];
  const go = taste => pick(l, { lat: 47, lon: 1 }, 0, 5000, new Set(), taste).id;
  assert.equal(go({ church: 3 }), 1); assert.equal(go({ church: -3 }), 2);
});
test('devinette de rue', () => { const of = n => riddle(n, common(n)), q = of('Rue du Four'); assert.equal(q.choices[0], 'cuire son pain'); assert.match(q.why, /four/); assert.equal(of('Rue Truc'), null); });
