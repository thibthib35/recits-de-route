import test from 'node:test';
import assert from 'node:assert/strict';
import { LINES, exchange, guess, grave, lines } from '../duo.js';
const all = Object.values(LINES).flat();
test('répliques : courtes, jamais prises pour une direction, sans genre ni doublon', () => {
  assert.equal(new Set(all).size, all.length); assert.ok(all.length > 55);
  for (const l of all) for (const { by, say } of lines(l)) {
    assert.ok('ab'.includes(by) && say.length < 80 && /[.!?]$/.test(say), l);
    assert.ok(!/gauche|droite|tourne|prenez|sortie|mètre|rond-point|demi-tour|continue|tout droit|virage|kilom|\d|wikip/i.test(say), say);
    assert.ok(!/siwis|pierre|désolé|sûre\b|content|seule?\b/i.test(say), say);
  }
  for (const l of all) { const w = lines(l).map(x => x.by); assert.ok(w.every((x, i) => !i || x !== w[i - 1]), l); }     // chacun son tour
  for (const l of [...LINES.avant, ...LINES.arrivee]) assert.equal(l[0], 'a'); for (const l of [...LINES.rend, ...LINES.tous, ...LINES.silence]) assert.equal(l[0], 'b');
});
test('échange : tout est entendu avant de se répéter', () => {
  const used = []; for (let i = 0; i < LINES.castle.length + LINES.tous.length; i++) { const e = exchange(['castle', 'tous'], used); assert.ok(!used.includes(e[0].ex.text)); used.push(e[0].ex.text); }
  assert.ok(exchange(['castle', 'tous'], used)); assert.equal(exchange(['rien'], []), null);
});
test('on ne plaisante pas après une histoire grave', () => {
  for (const t of ['Il est mort en 1802.', 'Un incendie détruit la nef.', 'La peste vide le bourg.', 'Des résistants y furent fusillés.', 'Une tombe anonyme.', 'Élevé par une sorcière.', 'Il fut décédé.']) assert.ok(grave(t), t);
  for (const t of ['Un boulanger y élevait des paons.', 'Une montgolfière s’est posée ici.', 'Le sanglier du blason amuse.', 'La réputation du cidre.']) assert.ok(!grave(t), t);
});
test('la supposition du quiz est l’un des choix', () => {
  for (let i = 0; i < 20; i++) { const g = guess(['un', 'deux', 'trois'], 'deux'); assert.match(g.say[0].say, /(un|deux|trois)\.$/); assert.equal(/bon/.test(g.after[0].say), /deux\.$/.test(g.say[0].say)); }
});
