import test from 'node:test';
import assert from 'node:assert/strict';
import { newCode, readCode, showCode, members, stories, cut, pack, tidy, crossed, nearby } from '../family.js';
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

test('texte dicté : espaces et point final', () => {
  assert.equal(tidy('  Papi   avait\nune cabane '), 'Papi avait une cabane.'); assert.equal(tidy('Ah !'), 'Ah !'); assert.equal(tidy(' '), '');
});
test('histoires personnelles et écoutes dans le carnet', () => {
  const o = { m: 'aaaaaaaa', t: 'La cabane', x: 'Papi.', la: 48, lo: -2, at: 9 };
  const l = stories({ m: { aaaaaaaa: { n: 'Éli', at: 1 } }, o: { aaaaaaaa_17: o }, e: { aaaaaaaa_17: { bcdfghjk: true, bcdfghjm: true } } });
  assert.deepEqual([l[0].own, l[0].place, l[0].listens], [true, null, 2]);
});
test('récit croisé et histoire toute proche', () => {
  const far = (a, b) => Math.abs(a.lat - b.lat) * 111000, S = (key, who, lat, own) => ({ key, who: { id: who }, lat, lon: 0, own });
  const l = [S('m1', 'moi', 40), S('a1', 'a', 41), S('a2', 'a', 42), S('b1', 'b', 48.01, true), S('b2', 'b', 44)], pos = { lat: 48, lon: 0 };
  assert.equal(crossed(l, 'moi', new Set(), pos, far, '').key, 'a1');
  assert.equal(crossed(l, 'moi', new Set(), pos, far, 'a').key, 'b2', 'chacun son tour, et l’histoire proche attend');
  assert.equal(crossed(l, 'moi', new Set(['a1', 'a2', 'b2']), pos, far, ''), null);
  assert.equal(nearby(l, 'moi', new Set(), pos, far, 5000).key, 'b1'); assert.equal(nearby(l, 'b', new Set(), pos, far, 5000), null);
});
