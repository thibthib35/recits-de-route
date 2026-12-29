import test from 'node:test';
import assert from 'node:assert/strict';
import { familyQuestion } from '../quiz.js';
import { pieces } from '../voice/text.js';
const S = (key, name, title, text) => ({ key, who: { id: name, name }, title, text, own: false });
test('questions de famille : trois choix distincts, sans la réponse dans l’indice', () => {
  const l = [S('1', 'Zoé', 'Bergues', 'Bergues est là. Le beffroi a été reconstruit deux fois après la guerre.'), S('2', 'Tom', 'Ambert', 'La mairie de cette ville est ronde comme un fromage.'), S('3', 'moi', 'Conques', 'Un moine a dérobé des reliques dans une église.')];
  for (let i = 0; i < 80; i++) {
    const q = familyQuestion(l, 'moi'); assert.equal(new Set(q.choices).size, 3); assert.ok(!/3$/.test(q.id), 'pas sur ses propres récits');
    if (q.id.startsWith('fl')) assert.ok(!q.q.includes(q.choices[0]));
  }
  assert.equal(familyQuestion(l.slice(0, 2), 'moi'), null); assert.equal(familyQuestion([], 'moi'), null);
  assert.ok(!familyQuestion([...l, S('4', 'Tom', 'Bergues', 'x')], 'moi', ['fl1', 'fl4', 'fl2', 'fq2'])?.id.startsWith('fq1'), 'pas de « qui » si plusieurs l’ont rapportée');
});
test('texte dicté sans ponctuation : morceaux courts, rien de perdu', () => {
  const t = 'nous allions tous les dimanches chez grand mère '.repeat(20).trim(), p = pieces(t);
  assert.ok(p.every(x => x.length <= 320)); assert.equal(p.join(' '), t);
});
