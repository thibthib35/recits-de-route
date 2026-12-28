import test from 'node:test';
import assert from 'node:assert/strict';
import { remarkable, pickGem, strike } from '../core.js';
test('un article banal ne donne rien', () => {
  assert.equal(remarkable(`Truc est une commune française.
== Histoire ==
L'église est classée au titre des monuments historiques en 1913.
Le village fut fondé au 12e siècle par un seigneur local, qui y fit bâtir une chapelle.
== Population ==
La légende du graphique mentionne un canular, mais on ne lit pas cette partie.`), null);
});
test('la phrase frappante sort, avec son contexte si besoin', () => {
  assert.deepEqual(remarkable(`== Histoire ==
Le maire fit venir un architecte de Paris. Il s'agissait en fait d'un faussaire déguisé, qui disparut avec la caisse.`),
    ['Le maire fit venir un architecte de Paris.', "Il s'agissait en fait d'un faussaire déguisé, qui disparut avec la caisse."]);
  assert.equal(remarkable('== Histoire ==\nTruc possède la plus petite prison de France, longtemps gardée par une chèvre.').length, 1);
});
test('rien de sinistre', () => assert.ok(strike('La légende raconte un massacre et un trésor maudit.') < 0));
test('pépite : la plus proche devant, jamais deux fois', () => {
  const g = [{ id: 1, title: 'A', lat: 47.02, lon: 1 }, { id: 2, title: 'B', lat: 46.99, lon: 1 }, { id: 3, title: 'C', lat: 48, lon: 1 }], p = { lat: 47, lon: 1 };
  assert.equal(pickGem(g, p, 0, 12000, new Set()).id, 1); assert.equal(pickGem(g, p, 0, 12000, new Set([1])).id, 2);
  assert.equal(pickGem(g, p, 0, 12000, new Set([1, 2])), null);
});
