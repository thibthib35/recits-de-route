// Petites phrases sur les noms de rues. Fonctionne sans réseau pour les noms les plus courants.
import { offPath } from './core.js';

const plain = s => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[’']/g, "'").replace(/-/g, ' ').replace(/\s+/g, ' ').trim();
const TYPE = /^(rue|avenue|av|boulevard|bd|place|quai|impasse|allees?|chemin|route|passage|ruelle|venelle|cours|square|esplanade|promenade|mail|sentier|sente|montee|cote|faubourg|rond point|pont|traverse|voie|villa|cite)\b/;

// Noms fréquents : [motif sur le nom sans accent, phrase à dire]
export const NAMES = [
  [/\bfours?\b/, "Ici chauffait sans doute le four du village. Souvent, il appartenait au seigneur : on payait pour cuire son propre pain. L'ancêtre de l'abonnement, en somme."],
  [/\bmoulins?\b/, "Un moulin tournait sans doute par ici. Les meuniers avaient la réputation de se servir un peu dans les sacs des clients."],
  [/\bpuits\b/, "Avant le robinet, on venait au puits pour l'eau, et tout autant pour les potins."],
  [/\blavoirs?\b/, "Au lavoir, on battait le linge et on refaisait le monde. Le réseau social du quartier, avec les mains dans l'eau froide."],
  [/\b(8|huit) mai( 1945)?\b/, "Le 8 mai 1945, l'Allemagne nazie capitule. C'est la fin de la guerre en Europe."],
  [/\b(19|dix neuf) mars( 1962)?\b/, "Le 19 mars 1962, le cessez-le-feu entre en vigueur en Algérie, au lendemain des accords d'Évian."],
  [/\b(11|onze) novembre( 1918)?\b/, "Le 11 novembre 1918, l'armistice est signé dans un wagon, en forêt de Compiègne."],
  [/\b(14|quatorze) juillet\b/, "Le 14 juillet 1789, dans son journal, Louis 16 écrit : « Rien ». Il parlait de sa chasse : ce jour-là, il était rentré bredouille."],
  [/\b(4|quatre) septembre\b/, "Le 4 septembre 1870, la Troisième République est proclamée à Paris, deux jours après la capture de Napoléon 3 à Sedan."],
  [/\bde la republique\b/, "La République a donné son nom à des rues partout en France, souvent parmi les plus passantes. Marianne a de bons emplacements."],
  [/\bde la liberation\b/, "Ce nom célèbre la fin de l'Occupation, en 1944 ou 1945. Beaucoup de rues ont alors changé de nom."],
  [/\bverdun\b/, "Verdun, c'est l'une des plus longues batailles de 1916 : dix mois. Son nom s'est gravé sur les rues de toute la France."],
  [/\bjean jaures\b/, "Jean Jaurès, grande voix du socialisme et de la paix, est assassiné dans un café parisien le 31 juillet 1914, à la veille de la guerre."],
  [/\bvictor hugo\b/, "Victor Hugo a eu son avenue de son vivant. À Paris, on pouvait lui écrire « À Monsieur Victor Hugo, en son avenue ». La classe."],
  [/\b(louis )?pasteur\b/, "Louis Pasteur est célèbre pour le vaccin contre la rage. On oublie qu'il était aussi un excellent dessinateur : ses portraits au pastel datent de sa jeunesse."],
  [/\bde gaulle\b/, "Charles de Gaulle mesurait près de deux mètres. C'est aussi l'un des noms les plus répandus sur nos plaques de rue."],
  [/\bjules ferry\b/, "Jules Ferry a rendu l'école gratuite, laïque et obligatoire. Des générations d'écoliers se demandent encore s'il faut le remercier."],
  [/\bgambetta\b/, "En 1870, Léon Gambetta quitte Paris assiégé en ballon. Difficile de faire plus chic comme départ."],
  [/\bjeanne d'? ?arc\b/, "Jeanne d'Arc avait environ dix-sept ans quand elle a pris la route pour convaincre un futur roi. À cet âge, d'autres négocient l'heure du retour."],
  [/\bmarechal foch\b|\bfoch\b/, "Ferdinand Foch commandait les armées alliées à la fin de la Première Guerre mondiale."],
  [/\bjuiverie\b|\bdes juifs\b/, "Ce nom rappelle un quartier où vivait, au Moyen Âge, une communauté juive."],
  [/\bbouche(rie|r)s?\b/, "Au Moyen Âge, les métiers se regroupaient souvent par rue. Ici, les bouchers : on devait trouver l'adresse à l'odeur."],
  [/\btanneurs?\b|\btannerie/, "Les tanneurs travaillaient les peaux près de l'eau, avec des odeurs mémorables. On les installait volontiers à l'écart."],
  [/\borfevres?\b/, "Les orfèvres travaillaient l'or et l'argent. Au Moyen Âge, les métiers se regroupaient souvent par rue."],
  [/\bpoissonn(erie|iers?)\b/, "On vendait sans doute du poisson ici. Avant les frigos, mieux valait venir tôt."],
  [/\bhalles?\b|\bdu marche\b/, "Un marché se tenait ici. Le nom reste, même quand les choux sont partis."],
  [/\bcordeliers?\b/, "Les Cordeliers, ce sont les moines franciscains. Leur surnom vient de la corde nouée qui leur servait de ceinture."],
  [/\bjacobins?\b/, "Avant d'être des révolutionnaires, les Jacobins étaient des moines dominicains. Le club politique s'était simplement installé dans leur couvent parisien."],
  [/\bursulines?\b|\bcapucins?\b|\bcarmes\b|\bcarmelites?\b|\baugustins?\b/, "Un couvent se trouvait sans doute par ici. Les religieux sont partis, la plaque est restée."],
  [/\bpalais de justice\b/, "Voici la rue du palais de justice. Le meilleur endroit pour bien se garer."],
  [/\bremparts?\b|\bdes fosses\b/, "Les remparts passaient sans doute par ici. En marchant, vous suivez peut-être l'ancienne limite de la ville."],
  [/\bcimetiere\b/, "La rue du Cimetière. Un voisinage réputé pour son calme."],
  [/\bcroix\b/, "Une croix se dressait sans doute ici. Elle servait à prier, mais aussi à se repérer."],
  [/\bfontaine\b/, "Une fontaine a sans doute donné son nom à ces lieux. À moins que ce ne soit Jean de La Fontaine, qui aurait sûrement fait parler les pigeons."],
  [/\bde la gare\b/, "La rue de la Gare. Le train a parfois disparu, mais la rue, elle, attend toujours."],
  [/\bde l'eglise\b/, "Rue de l'Église, c'est l'un des noms de rue les plus courants de France. Pratique pour les fidèles, moins pour les facteurs."],
  [/\bde la mairie\b/, "Pas de mystère, la mairie est ou était ici. Ce nom ne remonte guère avant la Révolution : les communes datent de 1789."],
  [/\bgrande? rue\b/, "La Grande Rue n'est pas toujours grande. C'était surtout la principale."],
  [/\b(rue|ruelle) basse\b|\b(rue|ruelle) haute\b/, "Une rue haute, une rue basse : avant le GPS, le relief suffisait pour indiquer le chemin."],
  [/\bpot de fer\b|\bchat qui\b|\blion d'or\b|\becu\b|\btrois rois\b/, "Ce nom vient probablement d'une enseigne. Avant les numéros, on se repérait aux dessins accrochés aux façades. Et le Lion d'or cachait souvent un jeu de mots : au lit, on dort."],
];
// Questions liées aux noms : [motif, question, réponses (la bonne d'abord)]. L'explication est la phrase de NAMES.
const QUESTIONS = [
  [/\bfours?\b/, 'que venait-on faire ici ?', ['cuire son pain', 'forger des épées', 'se chauffer']],
  [/\blavoirs?\b/, 'que faisait-on au lavoir, à part laver ?', ['bavarder', 'pêcher', 'abreuver les chevaux']],
  [/\b(14|quatorze) juillet\b/, 'qu’a écrit Louis 16 dans son journal, ce jour-là, en 1789 ?', ['« Rien »', '« Quel vacarme »', '« Fuyons »']],
  [/\b(11|onze) novembre( 1918)?\b/, 'où l’armistice de 1918 a-t-il été signé ?', ['dans un wagon', 'dans un château', 'sur un bateau']],
  [/\bvictor hugo\b/, 'où Victor Hugo habitait-il, à la fin de sa vie ?', ['dans l’avenue Victor Hugo', 'dans une tour de Notre-Dame', 'à la Bastille']],
  [/\b(louis )?pasteur\b/, 'quel talent caché avait Louis Pasteur ?', ['le dessin', 'le violon', 'l’escrime']],
  [/\bgambetta\b/, 'comment Gambetta a-t-il quitté Paris assiégé, en 1870 ?', ['en ballon', 'par les égouts', 'déguisé en boulanger']],
  [/\bcordeliers?\b/, 'qui étaient les Cordeliers ?', ['des moines', 'des fabricants de cordes', 'des marins']],
  [/\bjacobins?\b/, 'avant la Révolution, qui étaient les Jacobins ?', ['des moines', 'des bouchers', 'des soldats']],
  [/\bmoulins?\b/, 'quelle réputation avaient les meuniers ?', ['se servir dans les sacs', 'dormir le jour', 'chanter faux']],
  [/\bbouche(rie|r)s?\b/, 'pourquoi ce nom de rue ?', ['les bouchers y étaient regroupés', 'une auberge s’appelait ainsi', 'on y logeait les gourmands']],
];
export function streetQuestion(name) {
  const n = plain(name), q = QUESTIONS.find(([re]) => re.test(n)), why = q && knownName(name);
  return why ? { id: 's' + q[1], q: `${name}. D’après vous, ${q[1]}`, choices: q[2], why } : null;
}
// Ce qu'un nom courant laisse deviner, quand on n'a rien de plus précis
const KINDS = [
  [/\bde la resistance\b/, "Ce nom salue ceux qui ont résisté pendant l'Occupation. Beaucoup de rues l'ont reçu à la Libération."],
  [/\bde la paix\b/, "La rue de la Paix. En général, on lui donne ce nom juste après une guerre."],
  [/\bnationale\b/, "Une rue Nationale, c'est souvent la grande traversée de la ville. À Tours, avant la République, elle s'appelait la rue Royale."],
  [/\b(alsace|lorraine|strasbourg|metz|belfort)\b/, "Après la défaite de 1870, beaucoup de villes ont donné à leurs rues des noms d'Alsace et de Lorraine, pour ne pas oublier les provinces perdues."],
  [/\bneuve\b/, "La rue Neuve ne l'est sans doute plus depuis longtemps. Personne n'a osé le lui dire."],
  [/\bpresbyteres?\b|\bdu cure\b/, "Le presbytère, c'est la maison du curé. Il logeait sans doute par ici."],
  [/\bcalvaires?\b/, "Un calvaire se dressait sans doute ici. On le saluait en passant, et il servait aussi de repère."],
  [/\bchapelle\b/, "Une chapelle a sans doute donné son nom à la rue. Elle a parfois disparu, la plaque s'en souvient."],
  [/\bchateau\b/, "Il y avait sans doute un château au bout de cette rue, ou au moins un voisin qui en avait l'air."],
  [/\b(ancienne )?ecoles?\b/, "Rue de l'École : des générations y ont couru, le matin, avec cinq minutes de retard."],
  [/\b(ancien |vieux )?stade\b|\bdes sports\b/, "La rue du Stade. Le dimanche, on doit entendre les buts avant de les voir."],
  [/\bde la poste\b|\bdes postes\b/, "Avant les facteurs, la poste, c'étaient des relais où l'on changeait de chevaux. Le nom des postes vient de là."],
  [/\bdu port\b/, "Un port, même tout petit, se trouvait au bout de la rue. Les rivières aussi avaient les leurs."],
  [/\bdu commerce\b/, "Rue du Commerce : au moins, l'enseigne était claire. On venait ici pour acheter."],
  [/\bvignes?\b|\bvigneaux?\b/, "Des vignes poussaient sans doute ici. On en cultivait autrefois bien plus au nord qu'aujourd'hui."],
  [/\b(jardins?|vergers?|potagers?)\b/, "Avant les maisons, il y avait sans doute ici des jardins ou des vergers. La plaque garde la récolte."],
  [/\b(champs?|pres?|prairies?|landes?|courtils?)\b/, "Avant les maisons, c'était sans doute la campagne. Le nom du champ est devenu celui de la rue."],
  [/\b(lilas|tilleuls?|acacias?|marronniers?|platanes?|chenes?|hetres?|bouleaux?|erables?|peupliers?|cerisiers?|pommiers?|roses?|rosiers?|mimosas?|genets?|ajoncs?|bruyeres?|camelias?|hortensias?|glycines?|violettes?|coquelicots?|bleuets?|jonquilles?|iris|primeveres?|chataigniers?|noyers?|saules?|frenes?|ormes?|sapins?|pins?|cedres?|magnolias?|aubepines?)\b/, "Un nom de fleur ou d'arbre : le grand classique des quartiers récents. C'est joli, et cela ne fâche personne."],
  [/\b(mesanges?|hirondelles?|alouettes?|rossignols?|goelands?|mouettes?|cormorans?|pinsons?|fauvettes?|merles?|rouges? gorges?|courlis|bergeronnettes?|sternes?|petrels?|macareux)\b/, "Un nom d'oiseau, comme souvent dans les quartiers récents. Ici, au moins, on peut le dire sans vexer le voisin."],
  [/^\S+ (saint|sainte|st|ste) /, "Un saint sur la plaque, c'est souvent le souvenir d'une église, d'une chapelle ou d'une croix du quartier."],
  [/^route d(e|u|es)\b|^route d'|^(rue|avenue|faubourg|boulevard) (de |d')(paris|rennes|nantes|brest|quimper|lorient|vannes|dinan|dinard|saint malo|fougeres|le mans|angers|tours|poitiers|limoges|bordeaux|toulouse|lyon|marseille|lille|dunkerque|calais|rouen|caen|orleans|blois|chartres|bretagne|normandie)$/, "Cette route dit simplement où elle mène. Avant les panneaux, c'était le plus pratique."],
  [/^impasse/, "Impasse : on devrait dire cul-de-sac, mais Voltaire trouvait le mot si vulgaire qu'il a défendu « impasse »."],
  [/^boulevard/, "Le mot boulevard vient du néerlandais « bolwerk », le rempart. Beaucoup ont été tracés à la place des anciennes fortifications."],
  [/^(rue|ruelle)/, "Le mot rue vient du latin « ruga », qui veut dire la ride. Vous roulez donc sur une ride de la ville."],
  [/^avenue/, "Le mot avenue vient du vieux verbe « avenir », qui voulait dire arriver. C'est donc, au départ, le chemin par lequel on arrive."],
  [/^quai/, "Un quai servait à charger et décharger les bateaux. Imaginez ici des tonneaux, des cordages et quelques jurons."],
];

export function knownName(name) {
  const n = plain(name);
  return NAMES.find(([re]) => re.test(n))?.[1] || null;
}
export const knownKind = name => KINDS.find(([re]) => re.test(plain(name)))?.[1] || null;

// « Rue du Docteur Émile Roux » → « Émile Roux » ; null si ce n'est pas un nom de personne plausible
export function person(name) {
  const type = plain(name).match(TYPE); if (!type) return null;
  const skip = type[0].split(' ').length;
  let rest = name.split(/[\s]+/).slice(skip).join(' ');
  const title = /^(?:du |de la |de l['’]|de |d['’])?(?:(?:général|maréchal|docteur|dr|professeur|président|colonel|commandant|capitaine|lieutenant|amiral|abbé|sergent|adjudant)\s+)+/i;
  const hadTitle = title.test(rest);
  rest = rest.replace(title, '');
  if (!hadTitle && /^((du|de|des|la|le|les|aux?)\s|[dl]['’])/i.test(rest)) return null;
  const words = rest.split(' ');
  return words.length >= 2 && words.length <= 5 && /^[A-ZÀ-Þ]/.test(words[0]) && /^[A-ZÀ-Þ]/.test(words.at(-1)) && !/\d/.test(rest) ? rest : null;
}
export const isPerson = extract => /(?<!\p{L})(née?|morte?)(?!\p{L})|\(\s*\d{3,4}\s*[-–]\s*\d{3,4}/u.test(extract.slice(0, 700));

// Rues à portée, de la plus proche à la plus lointaine
export function streetsNear(pos, streets, reach = 25) {
  const by = new Map();
  for (const s of streets) {
    const d = offPath(pos, s.path);
    if (d <= reach && d < (by.get(s.name)?.d ?? Infinity)) by.set(s.name, { ...s, d });
  }
  return [...by.values()].sort((a, b) => a.d - b.d);
}

export const overpassQuery = (p, radius) => `[out:json][timeout:15];
way(around:${radius},${p.lat.toFixed(5)},${p.lon.toFixed(5)})[highway][name];out tags geom;
is_in(${p.lat.toFixed(5)},${p.lon.toFixed(5)})->.a;area.a[boundary=administrative][admin_level=8];out tags;`;

export function readOverpass(d) {
  const streets = [], out = { streets, commune: null };
  for (const e of d.elements || []) {
    const t = e.tags || {};
    if (e.type === 'area') out.commune = { name: t.name, wiki: t.wikipedia?.startsWith('fr:') ? t.wikipedia.slice(3) : t.name };
    else if (e.geometry?.length > 1) streets.push({
      name: t.name, path: e.geometry, origin: t['name:etymology'] || '',
      wikidata: (t['name:etymology:wikidata'] || '').split(';')[0].trim(),
    });
  }
  return out;
}

// Photon : la rue la plus proche et sa commune. Le tracé manque, on suppose que la rue continue tout droit.
export function readSign(d, at) {
  const p = d.features?.[0]?.properties; if (!p?.name) return { streets: [], commune: null };
  const a = (at.heading || 0) * Math.PI / 180, to = m => ({ lat: at.lat + m * Math.cos(a) / 111320, lon: at.lon + m * Math.sin(a) / (111320 * Math.cos(at.lat * Math.PI / 180)) });
  return { streets: [{ name: p.name, path: [to(0), to(at.heading == null ? 1 : 70)], origin: '', wikidata: '' }], commune: p.city ? { name: p.city, wiki: p.city } : null };
}
