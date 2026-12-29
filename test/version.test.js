import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
test('même version partout, et fichiers hors ligne présents', () => {
  const sw = readFileSync(new URL('../sw.js', import.meta.url), 'utf8'), app = readFileSync(new URL('../app.js', import.meta.url), 'utf8');
  assert.equal(sw.match(/recits-v(\d+)/)[1], app.match(/VERSION = (\d+)/)[1]);
  for (const [, f] of sw.match(/FILES = \[([^]*?)\]/)[1].matchAll(/'([^']+)'/g)) if (f !== './') readFileSync(new URL('../' + f, import.meta.url));
  for (const [, f] of app.matchAll(/from '\.\/([^']+)'/g)) assert.ok(sw.includes(`'${f}'`), f);
});
