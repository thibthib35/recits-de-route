import test from 'node:test';
import assert from 'node:assert/strict';
import { pieces } from '../voice/text.js';
import { wav, pauses, resumePoint, speechEnd } from '../siwis.js';
test('phrases longues coupées sans rien perdre', () => {
  const s = 'Le château fut bâti par un comte très ambitieux, '.repeat(9) + 'puis oublié.';
  const p = pieces(s); assert.ok(p.length > 2 && p.every(x => x.length <= 180)); assert.equal(p.join(' '), s);
  assert.deepEqual(pieces('Court.'), ['Court.']);
});
test('fichier wav', () => { assert.equal(wav(new Float32Array(100), 1000, .1).byteLength, 44 + 400); });
test('reprise à la dernière pause', () => {
  const pcm = new Float32Array(3000).map((_, i) => i >= 1000 && i < 1100 ? 0 : Math.sin(i));   // pause de 1,0 à 1,1 s
  const g = pauses(pcm, 1000); assert.equal(g.length, 1); assert.ok(Math.abs(g[0] - 1.06) < .02);
  assert.equal(resumePoint(g, 2), g[0]);
  assert.equal(resumePoint([], 2), 1); assert.equal(resumePoint([.5], 9), 8); assert.equal(resumePoint([], .3), 0);
});
test('fin réelle de la parole', () => { const p = new Float32Array(1000); p.fill(.5, 100, 700); assert.equal(speechEnd(p, 1000), .7); });
