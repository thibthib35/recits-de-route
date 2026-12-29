// Voix Siwis et Pierre, calculées sur le téléphone. Messages : {load: voix} puis {id, who, text, speed} → {id, pcm}.
import * as ort from './ort.wasm.min.mjs';
import createPhonemizer from './piper_phonemize.js';

const BOX = 'siwis-1', at = f => new URL(f, import.meta.url).href;
const SIZE = { 'siwis.onnx': 31879057, 'pierre.onnx': 38647581, 'ort-wasm-simd-threaded.wasm': 11210254, 'piper_phonemize.wasm': 635212, 'piper_phonemize.data': 878481 };
const ENGINE = Object.keys(SIZE).slice(2);
const sessions = {}; let engine = null, espeakWasm, espeakData;
// Un seul calcul à la fois, même pendant l'installation de la deuxième voix
let line = Promise.resolve();
const turn = f => { const p = line.then(f); line = p.catch(() => {}); return p; };

async function bytes(file, tick) {
  const box = await caches.open(BOX), url = at(file), hit = await box.match(url);
  if (hit) { const b = await hit.arrayBuffer(); tick(b.byteLength); return b; }
  const r = await fetch(url, { cache: 'no-store' }); if (!r.ok) throw new Error('HTTP ' + r.status);
  const parts = [], rd = r.body.getReader();
  for (let c; !(c = await rd.read()).done;) { parts.push(c.value); tick(c.value.length); }
  const blob = new Blob(parts);
  if (blob.size !== SIZE[file]) throw new Error('fichier incomplet');
  await box.put(url, new Response(blob)).catch(() => {});     // mémoire pleine : la voix marche quand même cette fois
  return blob.arrayBuffer();
}
async function load(who) {
  const files = [who + '.onnx', ...(engine ? [] : ENGINE)], total = files.reduce((n, f) => n + SIZE[f], 0); let got = 0, shown = -1;
  const tick = n => { got += n; const p = Math.floor(got / total * 100); if (p !== shown) postMessage({ load: who, progress: shown = p }); };
  const model = await bytes(files[0], tick);
  if (!engine) {
    const wasm = await bytes(ENGINE[0], tick);
    espeakWasm = await bytes(ENGINE[1], tick); espeakData = await bytes(ENGINE[2], tick);
    ort.env.wasm.numThreads = 1; ort.env.wasm.wasmBinary = wasm; ort.env.wasm.wasmPaths = { mjs: at('ort-wasm-simd-threaded.mjs') };
    engine = true;
  }
  await turn(async () => { sessions[who] = await ort.InferenceSession.create(new Uint8Array(model), { executionProviders: ['wasm'], enableCpuMemArena: false, enableMemPattern: false }); });
  await turn(() => say('Bonjour.', 1, who));
  postMessage({ load: who, ready: true });
}
// Le programme eSpeak se termine après chaque texte : on en relance un à chaque fois (quelques millisecondes)
async function toIds(text) {
  const lines = [], errors = [];
  const m = await createPhonemizer({
    print: l => lines.push(l), printErr: l => errors.push(l), noInitialRun: true, locateFile: at,
    wasmBinary: espeakWasm, getPreloadedPackage: () => espeakData,
  });
  try { m.callMain(['-l', 'fr', '--input', JSON.stringify([{ text }]), '--espeak_data', '/espeak-ng-data']); }
  catch (e) { if (e?.name !== 'ExitStatus') throw e; }
  const ids = lines.flatMap(l => JSON.parse(l).phoneme_ids);
  if (!ids.length) throw new Error('eSpeak : ' + errors.join(' ').slice(0, 200));
  return ids;
}
async function say(text, speed, who) {
  const ids = await toIds(text);
  const out = await sessions[who].run({
    input: new ort.Tensor('int64', BigInt64Array.from(ids, BigInt), [1, ids.length]),
    input_lengths: new ort.Tensor('int64', BigInt64Array.of(BigInt(ids.length)), [1]),
    scales: new ort.Tensor('float32', Float32Array.of(.667, 1.08 / speed, .8), [3]),
  });
  return out.output.data;
}
onmessage = async ({ data: d }) => {
  if (d.load) return load(d.load).catch(e => { delete sessions[d.load]; postMessage({ load: d.load, error: String(e?.message || e) }); });
  try {
    if (d.ids) return postMessage({ id: d.id, ids: await toIds(d.text) });   // pour les tests
    const pcm = new Float32Array(await turn(() => say(d.text, d.speed, d.who)));
    postMessage({ id: d.id, pcm }, [pcm.buffer]);
  } catch (e) { postMessage({ id: d.id, error: String(e?.message || e) }); }
};
