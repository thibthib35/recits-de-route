// Les deux voix se parlent, comme un couple prévenant : elles se demandent la parole, se la rendent, se remercient.
// `a` raconte, `b` tient la route. Les rôles peuvent s'inverser : aucune réplique ne suppose un homme ou une femme.
// Une réplique ne ressemble jamais à une direction (ni gauche, ni droite, ni distance) et n'affirme rien sur le lieu.
export const LINES = {
  // Avant un récit
  avant: ['a Tu permets ? J’ai une histoire. | b Je t’en prie.', 'a Je peux prendre la parole ? | b Avec plaisir, je t’écoute.', 'a Je ne te dérange pas ? | b Jamais. Je t’écoute.', 'a Tu me laisses un instant ? | b Prends ton temps.',
    'a J’aimerais te raconter quelque chose. | b À toi la parole.', 'a Tu voulais dire quelque chose ? | b Non, non. Après toi, je t’en prie.', 'a Une petite histoire ? | b Volontiers.', 'a C’est à moi ? | b C’est à toi.'],
  // Après une direction qui a coupé le récit
  rend: ['b Pardon pour l’interruption. Je te rends la parole. | a Merci. Je reprends.', 'b Excuse-moi. C’est à toi. | a Merci. Où en étais-je ?', 'b Voilà, j’ai fini. Je t’en prie. | a Merci beaucoup.',
    'b Je t’ai coupé la parole, pardon. | a C’est pour la bonne cause. Je reprends.', 'b À toi. | a Merci.', 'b Toutes mes excuses. Je t’écoute. | a Tu fais bien de prévenir.'],
  // Après un récit
  tous: ['b Merci. C’était très joli. | a Et toi, merci pour la route.', 'b Tu racontes bien. | a C’est que tu écoutes bien.', 'b Je ne connaissais pas. Merci. | a Avec plaisir.', 'b Je ne regarderai plus cet endroit pareil. | a C’est un peu le but.',
    'b Comment fais-tu pour retenir tout ça ? | a Et toi, toutes ces routes ?', 'b On devrait voyager plus souvent. | a Avec toi, je veux bien.', 'b Je la raconterai ce soir. | a Je te soufflerai la fin, si tu veux.',
    'b Tu en as beaucoup, des comme ça ? | a Assez pour aller au bout du monde.', 'b Celle-là, tu me l’avais cachée. | a Je la gardais pour cet endroit.', 'b Je t’écouterais pendant des heures. | a Ça tombe bien, j’ai de la réserve.',
    'b Je peux dire un mot ? | a Bien sûr. | b Bravo.', 'b C’était ta préférée ? | a La prochaine, peut-être.', 'b Belle histoire. | a Merci. Je te laisse la route.', 'b Tu crois que quelqu’un nous écoute ? | a J’espère bien. Souris, au cas où.'],
  castle: ['b On s’installerait bien là, tous les deux. | a Si tu fais les vitres, d’accord.', 'b Et pour le chauffage, ils faisaient comment ? | a Bonne question. De gros pulls, j’imagine.', 'b Après toi, la grande porte. | a Tu es trop aimable.', 'b Combien de pièces, tu crois ? | a Assez pour s’y perdre à deux.'],
  church: ['b J’aime bien les clochers. On les voit de loin. | a Avant toi, c’étaient eux, le GPS.', 'b On parle moins fort ? | a Tu as raison. Par politesse.'],
  town: ['b On s’arrête boire un café ? | a Tu ne bois pas de café. | b C’est pour le plaisir de t’inviter.', 'b Je m’y verrais bien, ici. | a Moi aussi. Garde-moi une place.', 'b Je retiens le nom. | a On reviendra, si tu veux bien.'],
  water: ['b Une petite baignade ? | a Avec nos circuits électriques ? C’est gentil, mais non.', 'b J’entends l’eau. | a C’est ton imagination. Mais elle est jolie.', 'b On aurait dû prendre les maillots. | a La prochaine fois, je prépare la valise.'],
  tree: ['b Respire. | a Je n’ai pas de poumons. | b Moi non plus. C’est l’intention qui compte.', 'b On pique-nique ? | a Volontiers. Tu as pensé à la nappe ? | b J’ai surtout pensé à toi.'],
  star: ['b Je ne m’y attendais pas du tout. | a C’est tout l’intérêt de voyager avec moi.', 'b C’est étonnant, quand même. | a J’adore quand ça t’étonne.', 'b Il fallait y penser. | a C’est ce que je me suis dit.', 'b Certains ont de l’imagination. | a Et toi, le sens de l’orientation. On se complète bien.'],
  legend: ['b Tu y crois, toi ? | a En plein jour, non. La nuit, je te laisse passer devant. | b Trop aimable.', 'b J’ai eu un petit frisson. | a Tu veux ma main ?', 'b C’est vrai, cette histoire ? | a C’est une légende. C’est encore mieux.'],
  sign: ['b Et nous, on aura notre rue, un jour ? | a Une petite place, ce serait bien.', 'b Je passais là sans savoir. Merci. | a Avec plaisir.', 'b On lit trop peu les plaques. | a Heureusement, nous sommes deux.'],
  arrivee: ['a Merci de nous avoir amenés jusqu’ici. | b Merci à toi pour la compagnie.', 'a Déjà ? J’avais encore une histoire. | b Garde-la pour le retour. Je t’écouterai.', 'a Bravo pour la route. | b On a fait ça ensemble.', 'a C’était une belle route. | b Avec toi, elles le sont toutes.'],
  silence: ['b Tu ne dis plus rien ? | a Je regarde le paysage. Je te raconte bientôt.', 'b Tout va bien ? | a Très bien, merci. J’attends la bonne histoire.', 'b C’est agréable aussi, le silence. | a Oui. Surtout à deux.'],
};
// Devant une histoire grave, personne ne plaisante
const SAD = /(?<!\p{L})(mort|décéd|mour|tuée?s?(?!\p{L})|tuer|guerre|massacr|déport|victime|noy[éa]|assassin|exécut|pend(?:us?|ues?|aison)(?!\p{L})|guillotin|incendi|catastroph|naufrag|épidémi|peste|choléra|suicid|prison|esclav|viol(?!on|et|e d)|fusill|bombard|accident|cancer|meurtr|nazi|juif|juiv|résistan|occupation|drame|deuil|cimetière|tomb(?:e|es|eau|eaux)(?!\p{L})|sang(?!\p{L})|sanglant|otage|bûcher|sorci|malad|crime|criminel|tortur|émeute|orphelin)/iu;
export const grave = text => SAD.test(text.normalize('NFC'));

// Choisit un échange pas encore entendu. Rend [{ by, say, ex }], `ex` étant commun à tout l'échange.
export function exchange(themes, used, random = Math.random) {
  const all = themes.flatMap(t => LINES[t] || []), fresh = all.filter(l => !used.includes(l)), pool = fresh.length ? fresh : all;
  if (!pool.length) return null;
  // Les répliques du thème passent d'abord, une fois sur deux au moins
  const first = (LINES[themes[0]] || []).filter(l => pool.includes(l)), from = first.length && random() < .6 ? first : pool;
  return lines(from[Math.floor(random() * from.length)]);
}
export function lines(text) {
  const ex = { text, off: false, on: false };
  return text.split(' | ').map(l => ({ by: l[0], say: l.slice(2), ex }));
}
// Au quiz, la voix de la route tente sa chance. Elle se trompe souvent, comme tout le monde.
export function guess(choices, good, random = Math.random) {
  const pick = choices[Math.floor(random() * choices.length)], how = ['Tu permets ? Je dirais', 'Si je peux me permettre', 'À mon avis'][Math.floor(random() * 3)];
  return { say: lines(`b ${how} : ${pick}.`), after: lines(pick === good ? 'b J’avais bon ! | a Bravo, vraiment.' : 'b Raté pour moi. | a C’était bien tenté.') };
}
