import test from 'node:test';
import assert from 'node:assert/strict';
import { pieces } from '../voice/text.js';
import { wav, pauses, resumePoint, speechEnd, join } from '../siwis.js';
test('un texte se coupe aux fins de phrase, jamais à une virgule', () => {
  const t = "Dame Hélène fit un vœu : si elle s'en sortait, elle s'occuperait des pauvres, des pèlerins, des malades et de tous les voyageurs perdus dans la boue du vallon, hiver comme été. Elle tint parole. Le village en garde le nom.";
  assert.equal(pieces(t).length, 3); assert.ok(pieces(t).every(x => /\.$/.test(x))); assert.equal(pieces(t).join(' '), t);
  const s = 'Le château fut bâti par un comte très ambitieux, '.repeat(12) + 'puis oublié.';   // phrase interminable
  assert.ok(pieces(s).every(x => x.length <= 320)); assert.equal(pieces(s).join(' '), s);
});
test('phrases collées dans un seul son, reprise au début de la phrase', () => {
  const { pcm, stops } = join([new Float32Array(1000).fill(.5), new Float32Array(500).fill(.2)], 1000, .3);
  assert.equal(pcm.length, 1800); assert.deepEqual(stops, [0, 1.3]); assert.equal(pcm[1100], 0);
  assert.equal(resumePoint([], 1.6, stops), 1.3); assert.equal(resumePoint([], 1.2, stops), 1.3); assert.equal(resumePoint([], .9, stops), 0);
  assert.equal(resumePoint([11], 12, [0]), 11);
});
test('fichier wav', () => { assert.equal(wav(new Float32Array(100), 1000, .1, 0).byteLength, 44 + 400); });
test('reprise à la dernière pause', () => {
  const pcm = new Float32Array(3000).map((_, i) => i >= 1000 && i < 1100 ? 0 : Math.sin(i));   // pause de 1,0 à 1,1 s
  const g = pauses(pcm, 1000); assert.equal(g.length, 1); assert.ok(Math.abs(g[0] - 1.06) < .02);
  assert.equal(resumePoint(g, 2), g[0]);
  assert.equal(resumePoint([], 2), 1); assert.equal(resumePoint([.5], 9), 8); assert.equal(resumePoint([], .3), 0);
});
test('fin réelle de la parole', () => { const p = new Float32Array(1000); p.fill(.5, 100, 700); assert.equal(speechEnd(p, 1000), .7); });
