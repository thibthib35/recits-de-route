// Groupe famille : les histoires entendues par chacun, réunies dans un carnet et sur une carte.
// On partage des lieux racontés et le jour, jamais la position des personnes. Le code du groupe sert de clé :
// lui seul permet de lire ou d'écrire (règles d'accès : famille/regles.json).
export const DB = 'https://aventuroad-default-rtdb.europe-west1.firebasedatabase.app';      // adresse de la base Firebase ; vide : la fonction est cachée
const LETTERS = 'abcdefghijkmnpqrstuvwxyz23456789';       // ni l, ni o, ni 0, ni 1 : on les confond
const random = n => Array.from(crypto.getRandomValues(new Uint8Array(n)), b => LETTERS[b % 32]).join('');
export const newCode = () => random(16);
export const showCode = c => c.match(/.{4}/g).join(' ');
// Accepte le lien, le message entier de l'invitation, ou le code tapé à la main
export function readCode(text) {
  const t = String(text).toLowerCase(), link = t.match(/famille=([a-z0-9]{16})(?![a-z0-9])/);
  const c = link ? link[1] : t.replace(/[\s-]/g, '');
  return /^[a-km-np-z2-9]{16}$/.test(c) ? c : null;
}
export const COLORS = ['#c8321f', '#2458e6', '#1f7a4d', '#8a3fc2', '#a85a00', '#0b7285', '#b3206b', '#4b5563'];
// Couleur et initiale stables : dans l'ordre d'arrivée dans le groupe
export function members(data) {
  return Object.entries(data?.m || {}).sort((a, b) => a[1].at - b[1].at || (a[0] < b[0] ? -1 : 1))
    .map(([id, m], i) => ({ id, name: m.n, letter: [...m.n][0].toUpperCase(), color: COLORS[i % COLORS.length] }));
}
export function stories(data, only) {
  const who = new Map(members(data).map(m => [m.id, m]));
  const read = own => ([key, s]) => ({ key, own, who: who.get(s.m), place: own ? null : +key.split('_')[1], title: s.t, description: s.d || '', text: s.x, lat: s.la, lon: s.lo, at: s.at, listens: Object.keys(data.e?.[key] || {}).length });
  const list = (o, own) => Object.entries(o || {}).filter(([, s]) => who.has(s.m) && (!only || s.m === only)).map(read(own));
  return [...list(data?.s, false), ...list(data?.o, true)]
    .sort((a, b) => b.at - a.at || a.title.localeCompare(b.title, 'fr'));
}
export function cut(text, max = 1200) {        // garde des phrases entières
  if (text.length <= max) return text;
  const t = text.slice(0, max), end = Math.max(...['. ', '! ', '? '].map(x => t.lastIndexOf(x)));
  return end > 0 ? t.slice(0, end + 1) : t;
}
const day = t => new Date(t).setHours(12, 0, 0, 0);       // le jour suffit : pas d'heure de passage
export const pack = (me, e) => [`${me}_${e.id}`, { m: me, t: e.title.slice(0, 150), d: (e.description || '').slice(0, 200), x: cut(e.text), la: +e.lat.toFixed(5), lo: +e.lon.toFixed(5), at: day(e.at) }];

// Texte écrit ou dicté : espaces propres et point final
export function tidy(text, max = 1400) {
  const t = String(text).replace(/\s+/g, ' ').trim().slice(0, max);
  return !t || /[.!?…»]$/.test(t) ? t : t + '.';
}
// Récit croisé du départ : un récit d'un autre, pas encore écouté, en laissant parler chacun à son tour.
// Une histoire personnelle proche attend plutôt qu'on passe devant.
export function crossed(list, me, heard, pos, far, last) {
  const ok = list.filter(s => s.who.id !== me && !heard.has(s.key) && !(s.own && far(pos, s) < 100000));
  return ok.find(s => s.who.id !== last) || ok[0] || null;
}
export const nearby = (list, me, heard, pos, far, radius) => list.filter(s => s.own && s.who.id !== me && !heard.has(s.key) && far(pos, s) < radius).sort((a, b) => far(pos, a) - far(pos, b))[0] || null;

export function family({ load, save, base = DB }) {
  let me = load('family', null), data = load('familyData', null), wait = load('familyWait', {}), busy = null;
  let more = load('familyMore', {}), refused = false;     // histoires personnelles et écoutes, envoyées à part : { chemin: valeur }
  const url = code => `${base.replace(/\/$/, '')}/g/${code}.json`;
  async function call(code, body) {
    const r = await fetch(url(code), { signal: AbortSignal.timeout(15000), ...(body && { method: 'PATCH', body: JSON.stringify(body) }) });
    if (!r.ok) throw new Error('HTTP ' + r.status);
    return r.json();
  }
  const keep = d => { data = d; save('familyData', d); };
  // Envoie ce qui attend, puis lit le groupe
  async function sync() {
    if (!me) return null;
    if (busy) return busy;
    return busy = (async () => {
      const mine = me, sent = { ...wait };
      if (Object.keys(sent).length) {
        await call(mine.code, Object.fromEntries(Object.entries(sent).map(([k, v]) => ['s/' + k, v])));
        for (const k in sent) if (wait[k] === sent[k]) delete wait[k];
        save('familyWait', wait);
      }
      const extra = { ...more };
      if (Object.keys(extra).length) {
        try {
          await call(mine.code, extra); refused = false;
          for (const k in extra) if (more[k] === extra[k]) delete more[k];
          save('familyMore', more);
        } catch (e) { if (!/ 40[013]$/.test(e.message)) throw e; refused = true; }      // règles de la base pas encore à jour : on garde
      }
      const d = await call(mine.code);
      if (me === mine) keep(d || { m: {}, s: {} });
      return data;
    })().finally(() => { busy = null; });
  }
  async function enter(code, name) {
    const id = me?.id || random(8);
    await call(code, { ['m/' + id]: { n: name.trim().slice(0, 24), at: Date.now() } });
    me = { code, id }; save('family', me); wait = {}; save('familyWait', wait); more = {}; save('familyMore', more);
  }
  // Ce qui attend d'être envoyé se voit déjà sur ce téléphone
  function view() {
    if (!data) return data;
    const o = { ...data.o };
    for (const k in more) if (k.startsWith('o/')) { if (more[k]) o[k.slice(2)] = more[k]; else delete o[k.slice(2)]; }
    return { ...data, o };
  }
  return {
    ready: !!base, get me() { return me; }, get data() { return view(); }, get refused() { return refused; }, get waiting() { return Object.keys(wait).length + Object.keys(more).length; }, sync,
    async create(name) { await enter(newCode(), name); },
    async join(code, name) { if (!(await call(code))?.m) throw new Error('inconnu'); await enter(code, name); },
    add(list) {                 // sans réseau, l'envoi se fera à la prochaine occasion
      if (!me) return;
      for (const e of list) { const [k, v] = pack(me.id, e); wait[k] = v; }
      save('familyWait', wait);
    },
    // Une histoire à soi ; `key` pour en corriger une
    write({ title, text, lat, lon }, key = `${me.id}_${Math.floor(Date.now() / 1000)}`) {
      more['o/' + key] = { m: me.id, t: title.trim().slice(0, 100), x: tidy(text), la: +lat.toFixed(4), lo: +lon.toFixed(4), at: view()?.o?.[key]?.at ?? day(Date.now()) };
      save('familyMore', more); return key;
    },
    remove(key) { more['o/' + key] = null; more['e/' + key] = null; save('familyMore', more); },
    // Une écoute : une clé tirée au sort, sans rien qui dise de qui elle vient
    listened(key) { if (!me) return; more[`e/${key}/${random(8)}`] = true; save('familyMore', more); },
    async leave() {             // retire aussi tout ce qu'on a partagé
      const d = await call(me.code), gone = { ['m/' + me.id]: null };
      for (const k in d?.s || {}) if (d.s[k].m === me.id) gone['s/' + k] = null;
      for (const k in d?.o || {}) if (d.o[k].m === me.id) gone['o/' + k] = null;
      for (const k in d?.e || {}) if (k.startsWith(me.id + '_')) gone['e/' + k] = null;
      await call(me.code, gone);
      me = null; wait = {}; save('family', null); save('familyWait', wait); more = {}; save('familyMore', more); keep(null);
    },
  };
}
