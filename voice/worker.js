// Voix Siwis, calculée sur le téléphone. Messages : {load} puis {id, text, speed} → {id, pcm}.
import * as ort from './ort.wasm.min.mjs';
import createPhonemizer from './piper_phonemize.js';

const BOX = 'siwis-1', at = f => new URL(f, import.meta.url).href;
const FILES = [['siwis.onnx', 31879057], ['ort-wasm-simd-threaded.wasm', 11210254], ['piper_phonemize.wasm', 635212], ['piper_phonemize.data', 878481]];
let session = null, espeakWasm, espeakData;

async function bytes(file, tick) {
  const box = await caches.open(BOX), url = at(file), hit = await box.match(url);
  if (hit) { const b = await hit.arrayBuffer(); tick(b.byteLength); return b; }
  const r = await fetch(url, { cache: 'no-store' }); if (!r.ok) throw new Error('HTTP ' + r.status);
  const parts = [], rd = r.body.getReader();
  for (let c; !(c = await rd.read()).done;) { parts.push(c.value); tick(c.value.length); }
  const blob = new Blob(parts);
  if (blob.size !== FILES.find(f => f[0] === file)[1]) throw new Error('fichier incomplet');
  await box.put(url, new Response(blob)).catch(() => {});     // mémoire pleine : la voix marche quand même cette fois
  return blob.arrayBuffer();
}
async function load() {
  const total = FILES.reduce((n, f) => n + f[1], 0); let got = 0, shown = -1;
  const tick = n => { got += n; const p = Math.floor(got / total * 100); if (p !== shown) postMessage({ progress: shown = p }); };
  const model = await bytes(FILES[0][0], tick), wasm = await bytes(FILES[1][0], tick);
  espeakWasm = await bytes(FILES[2][0], tick); espeakData = await bytes(FILES[3][0], tick);
  ort.env.wasm.numThreads = 1; ort.env.wasm.wasmBinary = wasm; ort.env.wasm.wasmPaths = { mjs: at('ort-wasm-simd-threaded.mjs') };
  session = await ort.InferenceSession.create(new Uint8Array(model), { executionProviders: ['wasm'] });
  await say('Bonjour.', 1);
  postMessage({ ready: true });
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
async function say(text, speed) {
  const ids = await toIds(text);
  const out = await session.run({
    input: new ort.Tensor('int64', BigInt64Array.from(ids, BigInt), [1, ids.length]),
    input_lengths: new ort.Tensor('int64', BigInt64Array.of(BigInt(ids.length)), [1]),
    scales: new ort.Tensor('float32', Float32Array.of(.667, 1.08 / speed, .8), [3]),
  });
  return out.output.data;
}
onmessage = async ({ data: d }) => {
  try {
    if (d.load) return await load();
    if (d.ids) return postMessage({ id: d.id, ids: await toIds(d.text) });   // pour les tests
    const pcm = new Float32Array(await say(d.text, d.speed));
    postMessage({ id: d.id, pcm }, [pcm.buffer]);
  } catch (e) { postMessage({ id: d.id, error: String(e?.message || e) }); }
};
