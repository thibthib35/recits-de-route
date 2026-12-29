// Petites phrases sur les noms de rues. Fonctionne sans réseau pour les noms les plus courants.
import { offPath, nameKey, sentences, forVoice } from './core.js';
import { word } from './mots.js';

// Une phrase n'est dite que si le nom ENTIER correspond. « Rue des Moulins » parle de moulins, « Rue Jean Moulin » jamais.
// Dans le doute, l'application se tait : mieux vaut pas d'explication qu'une explication fausse.
const TYPE = /^(?:(?:petite?|grande?|vieille|vieux) )?(?:rue|avenue|av|boulevard|bd|place|placette|quai|impasse|allees?|chemin|route|passage|ruelle|venelle|cours|square|esplanade|promenade|mail|sentier|sente|montee|cote|faubourg|rond point|traverse|voie|cite|residence|lotissement|rampe|parvis)(?= |$)/;
// Le type de voie et le reste, sans accents ni tirets : « Place du 8-Mai » → ['place', 'du 8 mai']
export function split(name) {
  const n = nameKey(name.replace(/œ/g, 'oe').replace(/Œ/g, 'Oe')), type = n.match(TYPE)?.[0];
  return type ? [type, n.slice(type.length).trim()] : [null, n];
}
const AGE = '(?:vieux |vieille |ancien |ancienne |anciens |anciennes |petit |petite |grand |grande )?';
// [nom entier sans le type de voie, phrase, question du quiz (la bonne réponse d'abord)]
const NAMES = [
  [`du ${AGE}four(?: banal| a pain)?`, "Ici chauffait sans doute le four du village. Souvent, il appartenait au seigneur : on payait pour cuire son propre pain. L'ancêtre de l'abonnement, en somme.", 'que venait-on faire ici ?', ['cuire son pain', 'forger des épées', 'se chauffer']],
  [`(?:du|des) ${AGE}moulins?(?: a (?:vent|eau|ble|farine))?`, "Un moulin tournait sans doute par ici. Les meuniers avaient la réputation de se servir un peu dans les sacs des clients.", 'quelle réputation avaient les meuniers ?', ['se servir dans les sacs', 'dormir le jour', 'chanter faux']],
  [`(?:du|des) ${AGE}puits`, "Avant le robinet, on venait au puits pour l'eau, et tout autant pour les potins."],
  [`(?:du|des) ${AGE}lavoirs?`, "Au lavoir, on battait le linge et on refaisait le monde. Le réseau social du quartier, avec les mains dans l'eau froide.", 'que faisait-on au lavoir, à part laver ?', ['bavarder', 'pêcher', 'abreuver les chevaux']],
  [`(?:du )?(?:8|huit) mai(?: 1945)?`, "Le 8 mai 1945, l'Allemagne nazie capitule. C'est la fin de la guerre en Europe."],
  [`(?:du )?(?:19|dix neuf) mars(?: 1962)?`, "Le 19 mars 1962, le cessez-le-feu entre en vigueur en Algérie, au lendemain des accords d'Évian."],
  [`(?:du )?(?:11|onze) novembre(?: 1918)?`, "Le 11 novembre 1918, l'armistice est signé dans un wagon, en forêt de Compiègne.", 'où l’armistice de 1918 a-t-il été signé ?', ['dans un wagon', 'dans un château', 'sur un bateau']],
  [`(?:du )?(?:14|quatorze) juillet(?: 1789)?`, "Le 14 juillet 1789, dans son journal, Louis 16 écrit : « Rien ». Il parlait de sa chasse : ce jour-là, il était rentré bredouille.", 'qu’a écrit Louis 16 dans son journal, ce jour-là, en 1789 ?', ['« Rien »', '« Quel vacarme »', '« Fuyons »']],
  [`(?:du )?(?:4|quatre) septembre(?: 1870)?`, "Le 4 septembre 1870, la Troisième République est proclamée à Paris, deux jours après la capture de Napoléon 3 à Sedan."],
  [`de la republique`, "La République a donné son nom à des rues partout en France, souvent parmi les plus passantes. Marianne a de bons emplacements."],
  [`de la liberation`, "Ce nom célèbre la fin de l'Occupation, en 1944 ou 1945. Beaucoup de rues ont alors changé de nom."],
  [`de la resistance`, "Ce nom salue ceux qui ont résisté pendant l'Occupation. Beaucoup de rues l'ont reçu à la Libération."],
  [`de la paix`, "La Paix : un nom que l'on donne souvent juste après une guerre."],
  [`de verdun`, "Verdun, c'est l'une des plus longues batailles de 1916 : dix mois. Son nom s'est gravé sur les rues de toute la France."],
  [`(?:de l )?alsace(?: et)?(?: de)?(?: la)? lorraine`, "Après la défaite de 1870, beaucoup de villes ont donné à leurs rues le nom de l'Alsace et de la Lorraine, pour ne pas oublier les provinces perdues."],
  [`de la (?:vieille )?juiverie|des juifs`, "Ce nom rappelle sans doute un quartier où vivait, au Moyen Âge, une communauté juive."],
  [`des bouchers|de la (?:grande |petite |vieille )?boucherie|des boucheries`, "Au Moyen Âge, les métiers se regroupaient souvent par rue. Ici, sans doute les bouchers : on devait trouver l'adresse à l'odeur.", 'pourquoi ce nom ?', ['les bouchers y étaient regroupés', 'une auberge s’appelait ainsi', 'on y logeait les gourmands']],
  [`des tanneurs|des tanneries|de la tannerie`, "Les tanneurs travaillaient les peaux près de l'eau, avec des odeurs mémorables. On les installait volontiers à l'écart."],
  [`des orfevres`, "Les orfèvres travaillaient l'or et l'argent. Au Moyen Âge, les métiers se regroupaient souvent par rue."],
  [`des poissonniers|de la (?:vieille |ancienne )?poissonnerie`, "On vendait sans doute du poisson ici. Avant les frigos, mieux valait venir tôt."],
  [`des halles|de la halle|du ${AGE}marche`, "Un marché se tenait sans doute ici. Le nom reste, même quand les choux sont partis."],
  [`des cordeliers`, "Les Cordeliers, ce sont les moines franciscains. Leur surnom vient de la corde nouée qui leur servait de ceinture.", 'qui étaient les Cordeliers ?', ['des moines', 'des fabricants de cordes', 'des marins']],
  [`des jacobins`, "Avant d'être des révolutionnaires, les Jacobins étaient des moines dominicains. Le club politique s'était simplement installé dans leur couvent parisien.", 'avant la Révolution, qui étaient les Jacobins ?', ['des moines', 'des bouchers', 'des soldats']],
  [`des (?:ursulines|capucins|carmes|carmelites|augustins)`, "Un couvent se trouvait sans doute par ici. Les religieux sont partis, la plaque est restée."],
  [`du palais de justice`, "Le palais de justice est ou était ici. Le meilleur endroit pour bien se garer."],
  [`(?:du|des) (?:vieux |anciens )?remparts?`, "Les remparts passaient sans doute par ici. En marchant, vous suivez peut-être l'ancienne limite de la ville."],
  [`du ${AGE}cimetiere`, "Le cimetière n'est sans doute pas loin. Un voisinage réputé pour son calme."],
  [`de la ${AGE}croix(?: de (?:pierre|bois|mission))?`, "Une croix se dressait sans doute ici. Elle servait à prier, mais aussi à se repérer."],
  [`du ${AGE}calvaire`, "Un calvaire se dressait sans doute ici. On le saluait en passant, et il servait aussi de repère."],
  [`de la ${AGE}chapelle`, "Une chapelle a sans doute donné son nom à cet endroit. Elle a parfois disparu, la plaque s'en souvient."],
  [`de la ${AGE}fontaine`, "Une fontaine coulait sans doute par ici. Tout le quartier venait y remplir ses seaux, et échanger les nouvelles."],
  [`de la (?:vieille |ancienne )?gare`, "Le train a parfois disparu, mais la plaque de la gare, elle, attend toujours."],
  [`de l (?:ancienne |vieille )?eglise`, "Rue ou place de l'Église : l'un des noms les plus courants de France. Pratique pour les fidèles, moins pour les facteurs."],
  [`de la (?:vieille |ancienne )?mairie`, "Pas de mystère, la mairie est ou était ici. Ce nom ne remonte guère avant la Révolution : les communes datent de 1789."],
  [`du ${AGE}presbytere`, "Le presbytère, c'est la maison du curé. Il logeait sans doute par ici."],
  [`du (?:vieux |ancien )?chateau`, "Il y avait sans doute un château par ici, ou au moins un voisin qui en avait l'air."],
  [`de l (?:ancienne |vieille )?ecole|des ecoles`, "Des générations d'écoliers ont sans doute couru par ici, le matin, avec cinq minutes de retard."],
  [`du (?:vieux |ancien )?stade`, "Un stade, sans doute tout près. Le dimanche, on doit entendre les buts avant de les voir."],
  [`de la (?:vieille |ancienne )?poste`, "Avant les facteurs, la poste, c'étaient des relais où l'on changeait de chevaux."],
  [`du (?:vieux |petit |ancien )?port`, "Un port, petit ou grand, se trouve ou se trouvait par ici. Les rivières aussi avaient les leurs."],
  [`du commerce`, "Le Commerce : au moins, l'enseigne était claire. On venait sans doute ici pour acheter."],
  [`des vignes`, "Des vignes poussaient sans doute ici. On en cultivait autrefois bien plus au nord qu'aujourd'hui."],
  [`des jardins|des vergers|du verger`, "Avant les maisons, il y avait sans doute ici des jardins ou des vergers. La plaque garde la récolte."],
  [`des (?:grands |petits )?champs|des pres|des prairies|de la prairie|des landes|de la lande|des courtils|du courtil`, "Avant les maisons, c'était sans doute la campagne. Le nom du terrain est devenu celui de la rue."],
  [`des (?:lilas|tilleuls|acacias|marronniers|platanes|bouleaux|erables|peupliers|cerisiers|pommiers|roses|rosiers|mimosas|genets|ajoncs|bruyeres|camelias|hortensias|glycines|violettes|coquelicots|bleuets|jonquilles|iris|primeveres|noisetiers|saules|sapins|cedres|magnolias|aubepines|tulipes|dahlias|lavandes|muguets|marguerites|pivoines|jasmins|tamaris|amandiers|pruniers|poiriers|orchidees|pervenches|anemones|azalees|fougeres|charmilles)`, "Un nom de fleur ou d'arbre : un grand classique des quartiers récents. C'est joli, et cela ne fâche personne."],
  [`des (?:mesanges|hirondelles|alouettes|rossignols|goelands|mouettes|cormorans|pinsons|fauvettes|merles|rouges gorges|courlis|bergeronnettes|sternes|petrels|macareux|bouvreuils|chardonnerets|martinets|tourterelles|loriots|verdiers|roitelets)`, "Un nom d'oiseau, comme souvent dans les quartiers récents. Ici, au moins, on peut le dire sans vexer le voisin."],
  [`(?:saint|st) (?:pierre|paul|jean|jean baptiste|jacques|martin|michel|nicolas|vincent|georges|andre|laurent|etienne|antoine|yves|joseph|roch|marc|luc|philippe|thomas|christophe|sebastien|eloi|hubert|gildas|corentin|guenole|sulpice|julien|maurice|barthelemy|matthieu)|(?:sainte|ste) (?:anne|marie|catherine|marguerite|barbe|genevieve|madeleine|cecile|therese|agathe|claire)`, "Un saint sur la plaque, c'est souvent le souvenir d'une église, d'une chapelle ou d'une croix du quartier."],
  [`du pot de fer|du chat qui peche|du lion d or|des trois rois|de l ecu`, "Ce nom vient probablement d'une enseigne. Avant les numéros, on se repérait aux dessins accrochés aux façades."],
];
// Ceux où le type de voie fait partie du nom
const WHOLE = [
  [/^(?:la )?grande? rue$/, "La Grande Rue n'est pas toujours grande. C'était surtout la principale."],
  [/^(?:rue|ruelle) (?:basse|haute)$/, "Une rue haute, une rue basse : avant le GPS, le relief suffisait pour indiquer le chemin."],
  [/^rue nationale$/, "Une rue Nationale, c'est souvent la grande traversée de la ville, celle que tout le monde a prise un jour."],
  [/^rue neuve$/, "La rue Neuve ne l'est sans doute plus depuis longtemps. Personne n'a osé le lui dire."],
  [/^route de (?:paris|rennes|nantes|brest|quimper|lorient|vannes|dinan|dinard|saint malo|fougeres|angers|tours|poitiers|limoges|bordeaux|toulouse|lyon|marseille|lille|dunkerque|calais|rouen|caen|orleans|blois|chartres|foix|montauban|cahors|chateauroux)$/, "Cette route dit simplement où elle mène. Avant les panneaux, c'était le plus pratique."],
];
const LIST = NAMES.map(([re, say, q, choices]) => ({ re: new RegExp(`^(?:${re})$`), all: [say], quiz: q && { q, choices }, vague: /^Un nom d/.test(say) }));
// Seulement l'histoire du mot « rue », « avenue »… : toujours vrai, mais ne dit rien du nom
const KINDS = [
  [/^impasse/, "Impasse : on devrait dire cul-de-sac, mais Voltaire trouvait le mot si vulgaire qu'il a défendu « impasse »."],
  [/^(boulevard|bd)/, "Le mot boulevard vient du néerlandais « bolwerk », le rempart. Beaucoup ont été tracés à la place des anciennes fortifications."],
  [/^(rue|ruelle)/, "Le mot rue vient du latin « ruga », qui veut dire la ride. Vous êtes donc sur une ride de la ville."],
  [/^avenue/, "Le mot avenue vient du vieux verbe « avenir », qui voulait dire arriver. C'est donc, au départ, le chemin par lequel on arrive."],
  [/^quai/, "Un quai servait à charger et décharger les bateaux. Imaginez ici des tonneaux, des cordages et quelques jurons."],
];
// Nom commun reconnu : { all, quiz? }, ou null. at : où l'on est ; place : lieu-dit, sans « rue » devant
export function common(name, at, place) {
  if (place) return word(name, at, true);
  const [type, rest] = split(name), whole = type ? `${type} ${rest}`.trim() : rest;
  const w = WHOLE.find(([re]) => re.test(whole)); if (w) return { all: [w[1]] };
  if (type === 'route' && rest === 'de verdun') return null;      // une direction, pas la bataille
  const known = type && LIST.find(x => x.re.test(rest));
  return known && !known.vague ? known : word(name, at) || known || null;      // « des Mésanges » : la mésange d'abord, les oiseaux en général sinon
}
export const knownKind = name => { const [type] = split(name); return type && KINDS.find(([re]) => re.test(type))?.[1] || null; };
// La question du quiz vient toujours de la même fiche que l'explication : elles ne peuvent plus se contredire
export const riddle = (name, found) => found?.quiz ? { id: 's' + found.quiz.q, q: `${name}. D’après vous, ${found.quiz.q}`, choices: found.quiz.choices, why: found.all[0] } : null;

// « Rue du Docteur Émile Roux » → « Émile Roux » ; null si ce n'est pas un nom de personne plausible
export function person(name) {
  const [type] = split(name); if (!type) return null;
  let rest = name.trim().split(/\s+/).slice(type.split(' ').length).join(' ');
  const title = /^(?:du |de la |de l['’]|de |d['’])?(?:(?:général|maréchal|docteur|dr|professeur|président|colonel|commandant|capitaine|lieutenant|amiral|abbé|sergent|adjudant)\s+)+/i;
  const rank = rest.match(title);
  if (rank) rest = rest.slice(rank[0].length);
  else if (/^((du|de|des|la|le|les|aux?)\s|[dl]['’])/i.test(rest)) return null;
  const words = rest.split(' ');
  return words.length >= 2 && words.length <= 5 && /^[A-ZÀ-Þ]/.test(words[0]) && /^[A-ZÀ-Þ]/.test(words.at(-1)) && !/\d/.test(rest) ? rest.replace(/\p{Lu}{2,}/gu, w => /^[IVXLC]+$/.test(w) ? w : w[0] + w.slice(1).toLowerCase()) : null;      // « PAUL FÉVAL » → « Paul Féval »
}
export const isPerson = extract => /(?<!\p{L})(née?|morte?)(?!\p{L})|\(\s*\d{3,4}\s*[-–]\s*\d{3,4}/u.test(extract.slice(0, 700));
// Un article trouvé seulement par le nom peut parler d'un homonyme. On ne le croit que si la personne est célèbre
// (long article), disparue, et si son métier colle au titre écrit sur la plaque.
const JOBS = [[/\b(docteur|dr|professeur)\b/, /médecin|chirurgi|docteur|biolog|pharmac|professeur|vétérinaire/i], [/\b(general|marechal|colonel|commandant|capitaine|lieutenant|sergent|adjudant)\b/, /général|maréchal|militaire|officier|colonel|commandant|capitaine|lieutenant|sergent|aviateur|résistant|soldat/i],
  [/\bamiral\b/, /amiral|marin/i], [/\babbe\b/, /abbé|prêtre|curé|ecclésiast|religieux/i], [/\bpresident\b/, /présid/i]];
export function trusted(street, who, title, extract) {
  // « Pierre Dupont (chansonnier) » : il en existe d'autres. Et une redirection peut mener à quelqu'un d'autre.
  if (/\(/.test(title) || nameKey(title) !== nameKey(who)) return false;
  const lead = extract.slice(0, 900), rest = split(street)[1];
  return extract.length > 9000 && isPerson(extract) && (/(?<!\p{L})(morte?|décédée?|assassinée?|exécutée?|fusillée?|guillotinée?)(?!\p{L})/u.test(lead) || /\(\s*(vers )?\d{3,4}\s*[-–]\s*(vers )?\d{3,4}/.test(lead))
    && JOBS.every(([title, job]) => !title.test(rest) || job.test(lead));
}

// Ce qu'on dit d'une personne : qui c'était, puis ce qu'elle a fait de plus marquant. Jamais sa mort.
const DID = /(?<!\p{L})(premi[eè]re?s?(?! guerre)|seule?|uniques?|célèbres?|connue?s? pour|invent(?:eure?|rice|a|é\p{L}*)|fond[ea]\p{L}*|cré[eéa]\p{L}*|découv\p{L}+|record\p{L}*|remport\p{L}+|champion\p{L}*|pri[xs] \p{Lu}\p{L}+|pionni\p{L}+|chef-d.œuvre|auteure? d\p{L}*|autrice d\p{L}*|surnomm\p{L}+|à l.origine)(?!\p{L})/iu;
const DEATH = /(?<!\p{L})(née?s?|mort\p{L}*|meur\p{L}+|mour\p{L}+|décè\p{L}+|décéd\p{L}+|tuée?s?|assassin\p{L}+|fusill\p{L}+|exécut\p{L}+|suicid\p{L}+|déport\p{L}+|guillotin\p{L}+|disparaî\p{L}+|accident\p{L}*|cancer|noyée?|viols?|violée?s?|tortur\p{L}+|génocid\p{L}+|massacr\p{L}+|nazi\p{L}*|collabor\p{L}+|antisémit\p{L}+|inhum\p{L}+|enterr\p{L}+|avort\p{L}+|sexu\p{L}+|érotiq\p{L}+|Mauthausen|Auschwitz)(?!\p{L})/iu;
export function tribute(p, striking, sure) {
  const human = isPerson(p.extract), title = p.title.replace(/\s*\(.*\)$/, '');
  const job = forVoice(p.description || '').replace(/\s*\([^)]*\)/g, '').replace(/,? ?(?<!\p{L})(née?|morte?|\d{3,4})(?!\p{L}).*$/u, '').replace(/(?: (?:de|du|des|en|à|au|entre|depuis|vers|et))+$/, '').trim();
  const plain = human && /^\p{Ll}/u.test(job) && job.length < 90 && !DEATH.test(job) && !/homonym|page|article/.test(job);
  const lead = `${human ? sure ? 'En hommage à' : 'Sans doute en hommage à' : 'Ce nom évoque'} ${title}${plain ? ', ' + job : ''}.`;
  if (striking) return [lead, ...striking];
  const intro = p.extract.split(/\n==/)[0].split('\n').flatMap(l => sentences(forVoice(l))).slice(1, 9);
  const best = intro.filter(t => t.length > 35 && t.length < 260 && /[.!?…»]$/.test(t) && DID.test(t) && !DEATH.test(t) && !/wikip/i.test(t) && (t.match(/\d+/g) || []).length < 4)[0];
  return best ? [lead, best] : plain ? [lead] : null;
}

// Rues à portée, de la plus proche à la plus lointaine
export function streetsNear(pos, streets, reach = 25) {
  const by = new Map();
  for (const s of streets) {
    const d = offPath(pos, s.path);
    if (d <= (s.reach || reach) && d < (by.get(s.name)?.d ?? Infinity)) by.set(s.name, { ...s, d });
  }
  return [...by.values()].sort((a, b) => a.d - b.d);
}

export const overpassQuery = (p, radius) => `[out:json][timeout:15];
(way(around:${radius},${p.lat.toFixed(5)},${p.lon.toFixed(5)})[highway][name];node(around:${radius},${p.lat.toFixed(5)},${p.lon.toFixed(5)})[place~"^(hamlet|isolated_dwelling|locality)$"][name];);out tags geom;
is_in(${p.lat.toFixed(5)},${p.lon.toFixed(5)})->.a;area.a[boundary=administrative][admin_level=8];out tags;`;

export function readOverpass(d) {
  const streets = [], out = { streets, commune: null };
  for (const e of d.elements || []) {
    const t = e.tags || {};
    if (e.type === 'area') out.commune = { name: t.name, wiki: t.wikipedia?.startsWith('fr:') ? t.wikipedia.slice(3) : t.name };
    else if (e.type === 'node') streets.push({ name: t.name, path: [{ lat: e.lat, lon: e.lon }, { lat: e.lat, lon: e.lon }], reach: 120, place: true, origin: '', wikidata: '' });      // lieu-dit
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
