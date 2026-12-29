import test from 'node:test';
import assert from 'node:assert/strict';
import * as s from '../streets.js';
import { readFileSync } from 'node:fs';
import { anecdote, brief, buildStory } from '../core.js';
import { figure, bearer, COUNT } from '../noms.js';
const say = n => (figure(n) || s.common(n))?.all[0] || null, quiz = n => s.riddle(n, figure(n) || s.common(n));
test('noms connus', () => {
  assert.match(say('Rue du Four'), /pain/);
  assert.match(say('Place de l’Église'), /facteurs/);
  assert.match(say('Avenue du 8-Mai-1945'), /capitule/);
  assert.equal(say('Rue Fournier'), null);
  assert.match(s.knownKind('Impasse Truc'), /Voltaire/);
});
// Une explication fausse est pire que pas d'explication : ces noms ont tous été mal compris un jour
test('jamais un nom pris pour un autre', () => {
  for (const n of ['Rue Jean Moulin', 'Rue Jean-Moulin', 'Rue Jean MOULIN', 'RUE JEAN MOULIN', 'Place Jean Moulin']) {
    assert.match(say(n), /Résistance/, n); assert.equal(quiz(n), null, n); assert.equal(s.common(n), null, n);
  }
  for (const n of ['Rue du Docteur Leclerc', 'Rue Leclerc', 'Rue du Docteur Rousseau', 'Rue Rousseau', 'Rue du Docteur Charcot', 'Rue Rose Valland', 'Rue Augustin Thierry',
    'Rue du Pasteur Martin Luther King', 'Rue du Pasteur William Jones', 'Rue Saint-Just', 'Rue Henri Champ', 'Rue Jean de La Fontaine', 'Rue de la Croix-Rouge', 'Rue de la Croix du Sud',
    'Rue Hélène Boucher', 'Rue François Boucher', 'Rue Henri Poissonnier', 'Rue Geneviève de Gaulle-Anthonioz', 'Rue de Terre-Neuve', 'Rue de la Maison Neuve', 'Route du Bois',
    'Route Nationale 25', 'Rue du Moulin à Tan', 'Rue du Marché aux Bestiaux', 'Rue Moulin', 'Rue Pierre Moulin', 'Rue du Capitaine Moulin', 'Rue Dupuits', 'Rue Lefour', 'Rue du Docteur Pasteur', 'Rue du Colonel Foch',
    'Rue Marcel Paul', 'Rue Paul Lafargue', 'Rue Louise de Bettignies', 'Rue de Marseille', 'Rue Lavoisier', 'Rue Olivier Messiaen', 'Rue Sainte-Claire Deville', 'Rue Lucien Rose', 'Rue Lilas Truc', 'Route de Verdun', 'Rue de Paris', 'Rue Courbet', 'Rue de l’Amiral Courbet'])
    { const f = say(n); assert.equal(f, null, `${n} → ${f}`); assert.equal(quiz(n), null, n); }
});
test('la question du quiz parle toujours de la même chose que l’explication', () => {
  for (const n of ['Rue des Moulins', 'Rue du Vieux Moulin']) { assert.match(quiz(n).q, /meuniers/); assert.equal(quiz(n).why, say(n)); }
  assert.equal(quiz('Rue Victor Hugo').why, say('Rue Victor Hugo')); assert.equal(quiz('Rue des Lilas'), null);
});
test('un article trouvé par le nom seul doit être corroboré', () => {
  const bio = (lead, n = 10000) => lead + ' ' + 'Il voyage. '.repeat(n / 10), roux = 'Émile Roux, né en 1853 et mort en 1933, est un médecin français.';
  const ok = (street, title, text) => s.trusted(street, s.person(street), title, text);
  assert.ok(ok('Rue du Docteur Émile Roux', 'Émile Roux', bio(roux)));
  assert.ok(!ok('Rue du Général Émile Roux', 'Émile Roux', bio(roux)));                    // le métier ne colle pas
  assert.ok(!ok('Rue Émile Roux', 'Émile Roux (chanteur)', bio(roux)));                    // il en existe d'autres
  assert.ok(!ok('Rue Émile Roux', 'Pierre Roux', bio(roux)));                              // redirection vers quelqu'un d'autre
  assert.ok(!ok('Rue Émile Roux', 'Émile Roux', bio('Émile Roux, né en 1990, est un footballeur.')));   // vivant
  assert.ok(!ok('Rue Émile Roux', 'Émile Roux', bio(roux, 500)));                          // trop peu connu pour être sûr
});
test('personnes', () => {
  assert.equal(s.person('Rue Denis Papin'), 'Denis Papin');
  assert.equal(s.person('Rue du Docteur Émile Roux'), 'Émile Roux');
  assert.equal(s.person('Rue de Chartres'), null);
  assert.equal(s.person('Rue des Trois Clefs'), null);
  assert.equal(s.person('D 751'), null);
});
test('rues proches', () => {
  const near = (name, dlat) => ({ name, path: [{ lat: 47 + dlat, lon: .99 }, { lat: 47 + dlat, lon: 1.01 }] });
  assert.deepEqual(s.streetsNear({ lat: 47, lon: 1 }, [near('B', .0002), near('A', .00005), near('loin', .001)]).map(x => x.name), ['A', 'B']);
});
test('anecdote', () => {
  const l = ['Truc est un village.', 'Le bourg compte une place carrée.', 'La légende raconte que le diable y perdit son chapeau.', "Il fut surnommé le fou."];
  assert.match(anecdote(l), /diable/); assert.match(brief(l)[1], /diable/); assert.equal(brief(l).length, 4);
  assert.equal(anecdote(['Le roi ordonna un massacre dans la ville.']), null);
});
test('reconnaît une personne malgré les accents', () => {
  assert.ok(s.isPerson('Denis Papin, né en 1647, est un physicien.')); assert.ok(s.isPerson('Marie Curie (1867-1934) est une physicienne.'));
  assert.ok(!s.isPerson('La porte Neuve est une ancienne porte de la ville.'));
  assert.match(anecdote(['Truc existe.', 'Un âne aurait mangé la charte.']), /âne/);
});
test('plaques : la personne derrière le nom, sans réseau', () => {
  const id = n => figure(n)?.id;
  for (const n of ['Rue du Maréchal Leclerc', 'Avenue du Général-Leclerc']) assert.match(id(n), /Leclerc/);
  assert.equal(id('Rue Jacques Cœur'), 'Jacques Cœur'); assert.equal(id('Boulevard Chateaubriand'), 'François-René de Chateaubriand'); assert.equal(id('Rue de Lesseps'), 'Ferdinand de Lesseps');
  for (const n of ['Rue de la Corneille', 'Rue des Lilas', 'D 751', 'Rue du Moulin', 'Leclerc']) assert.equal(id(n), undefined, n);
  assert.equal(id('Rue Clemenceau'), 'Georges Clemenceau'); assert.ok(COUNT > 280);
  assert.deepEqual(bearer('Rue du Docteur Leclerc'), ['docteur leclerc']);
});
test('plaques : phrases prêtes à être dites', () => {
  const src = readFileSync(new URL('../noms.js', import.meta.url), 'utf8'), seen = new Set();
  for (const [, names, title, text] of src.matchAll(/^  \['([^']+)', '([^']+)', '([^']+)'(?:, .*)?\],$/gm)) {
    assert.ok(text.length < 175 && /[.!]$/.test(text), text); assert.ok(!/wikip/i.test(text)); assert.ok(title);
    for (const n of names.split('|')) { assert.match(n, /^[a-z ]+$/); assert.ok(!seen.has(n), n); seen.add(n); }
  }
  assert.ok(seen.size > 200);
  assert.equal([...src.matchAll(/^  \['/gm)].length, COUNT);
  for (const n of ['Clemenceau', 'Mozart', 'Lamartine', 'du Guesclin', 'Mendès France']) assert.ok(figure('Rue ' + n), n);
});
test('noms ordinaires et rue donnée par Photon', () => {
  for (const [n, re] of [['Rue des Lilas', /lilas/], ['Rue des Orchidées', /fleur/], ['Rue du Château d’Eau', /l'eau en hauteur/], ['Rue du Four à Chaux', /calcaire/], ['Rue Saint-Jacques', /saint/], ['Route de Rennes', /mène/], ['Rue du 19 Mars 1962', /Algérie/]]) assert.match(say(n), re);
  const at = { lat: 48.6, lon: -1.97, heading: 90 }, d = { features: [{ properties: { name: 'Rue du Four', city: 'Saint-Malo' } }] }, net = s.readSign(d, at);
  assert.equal(net.commune.name, 'Saint-Malo'); assert.equal(s.streetsNear({ lat: 48.6, lon: -1.9693 }, net.streets)[0].name, 'Rue du Four'); assert.equal(s.streetsNear({ lat: 48.601, lon: -1.97 }, net.streets).length, 0);
  assert.deepEqual(s.readSign({ features: [] }, at), { streets: [], commune: null });
});
test('l’encyclopédie ne parle pas d’elle-même', () => {
  assert.ok(!buildStory('Le manoir est un vieux bâtiment de pierre.\nSelon Wikipédia, le manoir aurait été hanté par un notaire.').join(' ').includes('Wikip'));
});

const MALO = { lat: 48.6, lon: -1.98 }, TOULOUSE = { lat: 43.6, lon: 1.44 }, ici = (n, at = MALO, place) => s.common(n, at, place)?.all[0] || null;
test('mots de tous les jours et noms de lieux-dits', () => {
  for (const [n, re] of [['Rue de la Ville ès Nonais', /« ès » veut dire « des »/], ['Chemin de la Ville Boutier', /villa/], ['Rue du Clos Laval', /champ fermé/], ['Impasse des Mésanges', /lait/], ['Rue du Goéland', /tache rouge/], ['Rue des Trois Chênes', /chêne/],
    ['Rue de la Rance', /marée/], ['Rue des Terre-Neuvas', /morue/], ['Rue de Kermeur', /breton/], ['Rue du Clos Poulet', /Aleth/], ['Rue de la Ville d’Ys', /cloches/], ['Rue d’Armor', /mer/]]) assert.match(ici(n) || '', re, n);
  assert.match(ici('La Ville ès Prévost', MALO, true), /domaine/); assert.match(ici('Les Châtaigniers', MALO, true), /arbre à pain/); assert.equal(ici('Gariau', MALO, true), null);
  assert.equal(s.common('Rue de la Ville ès Ray', MALO).others.length, 1);
});
test('un mot n’a son sens que dans son pays, et jamais dans un nom de famille', () => {
  for (const [n, at] of [['Rue de Kermeur', TOULOUSE], ['Rue du Barry', MALO], ['Rue de la Ville Martin', TOULOUSE], ['Rue de la Carrière', TOULOUSE], ['Rue de Kermeur', null]]) assert.equal(s.common(n, at), null, n);
  assert.match(ici('Rue du Barry', TOULOUSE), /faubourg/);
  for (const n of ['Rue Olivier', 'Rue d’Olivier', 'Rue Marin', 'Rue Merle', 'Rue Charron', 'Rue Meunier', 'Rue Paul Chêne', 'Rue Rose', 'Rue du Docteur Pin', 'Rue de la Lumière', 'Rue de la Rivière', 'Rue de la Clairière', 'Rue Là Derrière', 'Rue de la Chaumière', 'Rue de la Verrière', 'Rue du Gâtinais', 'Rue des Portugais', 'Rue du Palais', 'Rue de la Ville Neuve', 'Rue Violette Szabo', 'Rue du Lieutenant Tonnelier', 'Rue de Calais', 'Rue de la Kermesse', 'Rue Du Breuil de Pontbriand'])
    assert.equal(ici(n), null, `${n} → ${ici(n)}`);
});
test('hommage : qui c’était, ce qu’elle a fait, jamais sa mort', () => {
  const p = (title, description, extract) => ({ title, description, extract });
  assert.deepEqual(s.tribute(p('Florence Arthaud', 'navigatrice française (1957-2015)', 'Florence Arthaud, née le 28 octobre 1957 et morte le 9 mars 2015, est une navigatrice française.\nEn 1990, elle est la première femme à remporter la Route du Rhum.')),
    ['Sans doute en hommage à Florence Arthaud, navigatrice française.', 'En 1990, elle est la première femme à remporter la Route du Rhum.']);
  assert.deepEqual(s.tribute(p('X Y', 'peintre français', 'X Y, né en 1900 et mort en 1950, est un peintre.\nIl est le premier peintre assassiné dans son atelier, un soir de mai.')), ['Sans doute en hommage à X Y, peintre français.']);
  assert.equal(s.tribute(p('X Y', '', 'X Y, né en 1900 et mort en 1950, est un peintre.')), null);
});
test('lieux-dits du plan', () => {
  const net = s.readOverpass({ elements: [{ type: 'node', lat: 48.6, lon: -1.98, tags: { name: 'La Ville ès Ray', place: 'hamlet' } }, { type: 'way', geometry: [{ lat: 48.6, lon: -1.98 }, { lat: 48.601, lon: -1.98 }], tags: { name: 'Rue du Four' } }] });
  assert.equal(net.streets[0].place, true); assert.deepEqual(s.streetsNear({ lat: 48.6005, lon: -1.98 }, net.streets).map(x => x.name), ['Rue du Four', 'La Ville ès Ray']);
  assert.match(s.overpassQuery(MALO, 350), /node\(around:350,48\.60000,-1\.98000\)\[place/);
});
