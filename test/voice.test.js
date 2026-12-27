import test from 'node:test';
import assert from 'node:assert/strict';
import { pieces } from '../voice/text.js';
import { wav } from '../siwis.js';
test('phrases longues coupées sans rien perdre', () => {
  const s = 'Le château fut bâti par un comte très ambitieux, '.repeat(9) + 'puis oublié.';
  const p = pieces(s); assert.ok(p.length > 2 && p.every(x => x.length <= 180)); assert.equal(p.join(' '), s);
  assert.deepEqual(pieces('Court.'), ['Court.']);
});
test('fichier wav', () => { assert.equal(wav(new Float32Array(100), 1000, .1).byteLength, 44 + 400); });
