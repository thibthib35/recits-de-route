// Questions du quiz. Première réponse = la bonne ; l'ordre est mélangé au moment de poser.
export const BANK = [
  ['À l’origine, que voulait dire le mot rue, en latin ?', ['une ride', 'une rivière', 'une ruine'], 'Ruga, en latin, c’est la ride. Une rue est donc une ride de la ville.'],
  ['Quel pays d’Europe compte le plus de communes ?', ['la France', 'l’Allemagne', 'l’Italie'], 'La France en compte près de trente-cinq mille. Vous n’avez pas fini de lire des panneaux.'],
  ['Quel est le plus long fleuve de France ?', ['la Loire', 'la Seine', 'le Rhône'], 'La Loire parcourt environ mille kilomètres, et sans se presser.'],
  ['Sur les bornes kilométriques, quelle couleur coiffait les routes nationales ?', ['le rouge', 'le jaune', 'le vert'], 'Chapeau rouge pour les nationales, jaune pour les départementales.'],
  ['Quelle ville surnomme-t-on la ville rose ?', ['Toulouse', 'Albi', 'Montpellier'], 'À cause de ses briques en terre cuite, qui rosissent au soleil.'],
  ['Comment s’appellent les habitants de Saint-Étienne ?', ['les Stéphanois', 'les Étiennois', 'les Saintais'], 'Stéphanois vient de Stephanos, la forme grecque du prénom Étienne.'],
  ['Comment s’appellent les habitants de Fontainebleau ?', ['les Bellifontains', 'les Fontainois', 'les Bleaulais'], 'Bellifontains : la ville est devenue, en latin fantaisiste, la belle fontaine.'],
  ['Comment s’appellent les habitants de Besançon ?', ['les Bisontins', 'les Besançonnais', 'les Bensonnois'], 'Bisontins vient d’une forme latine du nom de la ville. Le bison n’y est pour rien.'],
  ['Comment s’appellent les habitants de Pont-à-Mousson ?', ['les Mussipontains', 'les Moussus', 'les Pontois'], 'Mussipontains : le nom de la ville, mais à l’envers et en latin.'],
  ['Quel est le plus vaste château de la Loire ?', ['Chambord', 'Chenonceau', 'Amboise'], 'Chambord, plus de quatre cents pièces. François premier n’y a passé que quelques semaines.'],
  ['Quel est le nom de commune le plus court de France ?', ['Y', 'Eu', 'Oz'], 'Y, dans la Somme. Une seule lettre : le panneau ne coûte pas cher en peinture.'],
  ['Quel est le plus haut col routier de France ?', ['l’Iseran', 'le Galibier', 'le Tourmalet'], 'Le col de l’Iseran, en Savoie, à deux mille sept cent soixante-quatre mètres.'],
  ['Dans un château fort, à quoi servaient les mâchicoulis ?', ['à jeter des projectiles', 'à garder le grain', 'à loger les gardes'], 'Ces ouvertures, en haut des murs, permettaient d’arroser l’assaillant de pierres. Un accueil peu chaleureux.'],
  ['Au Moyen Âge, qu’était le donjon ?', ['la tour principale', 'la prison', 'l’écurie'], 'Le donjon était la tour maîtresse, souvent la demeure du seigneur. C’est l’anglais dungeon qui en a fait un cachot.'],
  ['Une lieue, c’était environ combien ?', ['quatre kilomètres', 'un kilomètre', 'dix kilomètres'], 'Environ quatre kilomètres, à peu près une heure de marche.'],
  ['Cognac, Figeac, Aurillac : que signifie souvent cette fin en ac ?', ['le domaine de quelqu’un', 'une rivière', 'une colline'], 'Elle vient du gaulois et désigne souvent le domaine d’un propriétaire d’autrefois.'],
  ['En Bretagne, que signifie Plou au début d’un nom de commune ?', ['la paroisse', 'la plage', 'la pluie'], 'Plou désigne la paroisse. Pour la pluie, les Bretons vous diront que c’est une légende.'],
  ['En Bretagne, que désigne Ker dans un nom de lieu ?', ['un lieu habité', 'un rocher', 'une forêt'], 'Ker désigne un lieu habité : une maison, une ferme ou un hameau.'],
  ['Autrefois, que montrait un grand pigeonnier ?', ['le rang du seigneur', 'l’entrée du village', 'la direction du vent'], 'Dans bien des régions, c’était un privilège seigneurial. Les pigeons, eux, picoraient chez tout le monde.'],
  ['Dans Languedoc, que veut dire oc ?', ['oui', 'pays', 'soleil'], 'La langue d’oc, c’est celle où oui se disait oc. Au nord, on disait oïl.'],
  ['Qui a imaginé le canal du Midi ?', ['Pierre-Paul Riquet', 'Vauban', 'Gustave Eiffel'], 'Pierre-Paul Riquet, au 17e siècle. Il est mort quelques mois avant l’ouverture.'],
  ['Quel surnom donne-t-on aux autoroutes A6 et A7 ?', ['l’autoroute du Soleil', 'la Transalpine', 'l’Aquitaine'], 'L’autoroute du Soleil. L’été, on a largement le temps d’en profiter.'],
].map(([q, choices, why], i) => ({ id: 'b' + i, q, choices, why }));

export function shuffle(list, rnd = Math.random) {
  const a = [...list];
  for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; }
  return a;
}
// Question de mémoire sur les lieux racontés pendant ce trajet : [{ title, clue }]
export function recall(told, rnd = Math.random) {
  const words = t => t.toLowerCase().split(/[^\p{L}]+/u).filter(w => w.length > 3);
  const uniq = [...new Map(told.map(t => [t.title, t])).values()];
  // L'indice ne doit nommer aucun mot du titre, sinon la réponse est donnée
  const ok = uniq.filter(t => { const c = new Set(words(t.clue)); return !words(t.title).some(w => c.has(w)); });
  if (uniq.length < 3 || !ok.length) return null;
  const t = shuffle(ok, rnd)[0];
  return { id: 'r' + t.title, q: `Vous vous souvenez ? De quel lieu parlait-on : « ${t.clue} »`, choices: [t.title, ...shuffle(uniq.filter(u => u !== t), rnd).slice(0, 2).map(u => u.title)], why: '' };
}
export const nextQuestion = (asked, rnd = Math.random) => shuffle(BANK.filter(b => !asked.includes(b.id)), rnd)[0] || null;
export const spokenChoices = c => `Un : ${c[0]}. Deux : ${c[1]}. Ou trois : ${c[2]} ?`;
// Quiz de famille : retrouver le lieu d'un récit, ou la personne qui l'a rapporté. `list` : récits du carnet commun
export function familyQuestion(list, me, asked = [], rnd = Math.random) {
  const words = t => t.toLowerCase().split(/[^\p{L}]+/u).filter(w => w.length > 3);
  const uniq = [...new Map(list.map(s => [s.title, s])).values()], names = [...new Set(list.map(s => s.who.name))], out = [];
  for (const s of shuffle(uniq.filter(s => s.who.id !== me), rnd)) {
    const w = new Set(words(s.title));
    const clue = s.text.split(/(?<=[.!?…]) (?=[A-ZÀ-Ý«])/).find(t => t.length > 30 && t.length < 220 && !words(t).some(x => w.has(x)));
    const by = `C’est ${s.who.name} qui ${s.own ? 'raconte cette histoire' : 'l’a rapportée dans le carnet'}.`;
    if (clue && uniq.length > 2) out.push({ id: 'fl' + s.key, q: `Carnet de famille. De quel lieu parle-t-on : « ${clue} »`, choices: [s.title, ...shuffle(uniq.filter(u => u !== s), rnd).slice(0, 2).map(u => u.title)], why: by });
    // Une même histoire rapportée par plusieurs personnes aurait plusieurs bonnes réponses
    if (names.length > 2 && new Set(list.filter(u => u.title === s.title).map(u => u.who.name)).size === 1)
      out.push({ id: 'fq' + s.key, q: `Carnet de famille. Qui a rapporté l’histoire « ${s.title} » ?`, choices: [s.who.name, ...shuffle(names.filter(n => n !== s.who.name), rnd).slice(0, 2)], why: s.text.split(/(?<=[.!?…]) (?=[A-ZÀ-Ý«])/)[0] });
  }
  const fresh = out.filter(q => !asked.includes(q.id));
  return fresh.length ? shuffle(fresh, rnd)[0] : null;
}
