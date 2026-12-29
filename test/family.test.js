import test from 'node:test';
import assert from 'node:assert/strict';
import { newCode, readCode, showCode, members, stories, cut, pack } from '../family.js';
test('code du groupe : lien, message ou saisie', () => {
  for (let i = 0; i < 50; i++) {
    const c = newCode();
    for (const t of [c, showCode(c), showCode(c).toUpperCase(), `https://x.fr/app/#famille=${c}`, `Rejoins-nous : https://x.fr/#famille=${c}\nÀ bientôt`]) assert.equal(readCode(t), c);
  }
  for (const t of ['', 'abcd', 'bonjour tout le monde', 'a'.repeat(17), 'l'.repeat(16)]) assert.equal(readCode(t), null);
});
test('carnet commun', () => {
  const [k, v] = pack('aaaaaaaa', { id: 12, title: 'Bergues', lat: 50.96812345, lon: 2.43, text: 'Une histoire.', at: Date.now() });
  const data = { m: { bbbbbbbb: { n: 'Zoé', at: 2 }, aaaaaaaa: { n: 'éli', at: 1 } }, s: { [k]: v, cccccccc_3: { ...v, m: 'cccccccc' } } };
  assert.deepEqual(members(data).map(m => m.letter), ['É', 'Z']);
  const l = stories(data); assert.equal(l.length, 1); assert.equal(l[0].place, 12); assert.equal(l[0].lat, 50.96812);
  assert.equal(stories(data, 'bbbbbbbb').length, 0); assert.deepEqual(stories(null), []);
  assert.equal(new Date(v.at).getHours(), 12);
});
test('texte partagé en phrases entières', () => { const t = cut('Une phrase complète. '.repeat(100)); assert.ok(t.length <= 1200 && t.endsWith('.')); });
