// Voix Piper dans le navigateur (gratuit, sans compte) : modèle français « mls » à 125 locuteurs.
// Le modèle (~75 Mo) vient de Hugging Face et reste en cache ; le moteur et le phonémiseur sont servis avec le jeu.
// Tant que le modèle n'est pas prêt, le jeu utilise la voix du navigateur.
import type * as ORT from 'onnxruntime-web';

const MODELE = 'https://huggingface.co/rhasspy/piper-voices/resolve/main/fr/fr_FR/mls/medium/fr_FR-mls-medium.onnx';
const CACHE = 'dispatch-voix-v1';
const BASE = new URL('piper/', document.baseURI).href;

interface Config { audio: { sample_rate: number }; espeak: { voice: string }; inference: { noise_scale: number; length_scale: number; noise_w: number }; num_speakers: number }
type Phonemiseur = { callMain: (a: string[]) => void };
declare global { interface Window { createPiperPhonemize?: (o: Record<string, unknown>) => Promise<Phonemiseur> } }

export const PIPER = { etat: 'off' as 'off' | 'charge' | 'pret' | 'erreur', pct: 0, err: '' };
let ort: typeof ORT, session: ORT.InferenceSession, cfg: Config;
let surChange: () => void = () => {};

/** Télécharge un fichier en le gardant dans le cache du navigateur (une seule fois). */
async function telecharger(url: string, progres?: (p: number) => void): Promise<ArrayBuffer> {
  let cache: Cache | null = null;
  try { cache = await caches.open(CACHE); const r = await cache.match(url); if (r) return r.arrayBuffer(); } catch { /* pas de cache (navigation privée) */ }
  const r = await fetch(url); if (!r.ok || !r.body) throw new Error(`HTTP ${r.status}`);
  const total = +(r.headers.get('content-length') || 0), parts: Uint8Array[] = []; let n = 0;
  const lec = r.body.getReader();
  for (;;) { const { done, value } = await lec.read(); if (done) break; parts.push(value); n += value.length; if (total) progres?.(n / total); }
  const buf = new Uint8Array(n); let o = 0; for (const p of parts) { buf.set(p, o); o += p.length; }
  try { await cache?.put(url, new Response(buf)); } catch { /* cache plein */ }
  return buf.buffer;
}
function script(src: string) {
  return new Promise<void>((ok, ko) => { const s = document.createElement('script'); s.src = src; s.onload = () => ok(); s.onerror = () => ko(new Error('script ' + src)); document.head.appendChild(s); });
}

/** Lance le chargement de la voix (à appeler après un clic : démarrage du service). */
export async function chargerPiper(onChange: () => void = () => {}) {
  surChange = onChange;
  if (PIPER.etat === 'charge' || PIPER.etat === 'pret') return;
  PIPER.etat = 'charge'; PIPER.pct = 0; surChange();
  try {
    ort = await import('onnxruntime-web/wasm');
    ort.env.wasm.wasmPaths = BASE;
    ort.env.wasm.numThreads = 1;
    if (!window.createPiperPhonemize) await script(BASE + 'piper_phonemize.js');
    cfg = JSON.parse(new TextDecoder().decode(await telecharger(MODELE + '.json')));
    const m = await telecharger(MODELE, (p) => { const x = Math.floor(p * 100); if (x !== PIPER.pct) { PIPER.pct = x; surChange(); } });
    session = await ort.InferenceSession.create(m);
    PIPER.etat = 'pret'; PIPER.pct = 100;
  } catch (e) {
    console.warn('Voix Piper indisponible', e);
    PIPER.etat = 'erreur'; PIPER.err = String(e);
  }
  surChange();
}

/** Texte → identifiants de phonèmes (espeak-ng compilé en WebAssembly, chargé une seule fois). */
let phon: Promise<Phonemiseur> | null = null, sortie: ((d: string) => void) | null = null, erreur: ((m: string) => void) | null = null;
let file: Promise<unknown> = Promise.resolve();
function phonemes(texte: string): Promise<number[]> {
  phon = phon || window.createPiperPhonemize!({
    print: (d: string) => sortie?.(d), printErr: (m: string) => erreur?.(m),
    locateFile: (u: string) => BASE + (u.endsWith('.wasm') ? 'piper_phonemize.wasm' : u.endsWith('.data') ? 'piper_phonemize.data' : u),
  });
  // Une phrase à la fois (le phonémiseur écrit son résultat sur sa sortie standard)
  const r = file.then(() => phon!).then((mod) => new Promise<number[]>((ok, ko) => {
    sortie = (d) => { sortie = null; ok(JSON.parse(d).phoneme_ids); };
    erreur = (m) => { if (/error/i.test(m)) { sortie = null; ko(new Error(m)); } };
    mod.callMain(['-l', cfg.espeak.voice, '--input', JSON.stringify([{ text: texte }]), '--espeak_data', '/espeak-ng-data']);
  }));
  file = r.catch(() => {});
  return r;
}

export interface Reglage { locuteur: number; vitesse: number; variation?: number }
/** Synthèse : renvoie l'audio brut (mono) et sa fréquence d'échantillonnage. */
export async function synthese(texte: string, r: Reglage): Promise<{ pcm: Float32Array; sr: number }> {
  const ids = await phonemes(texte.trim());
  const inf = cfg.inference;
  // vitesse > 1 : parle plus vite (length_scale plus petit) ; variation : intonation plus irrégulière (stress)
  const ls = Math.min(1.5, Math.max(0.6, inf.length_scale / r.vitesse));
  const feeds: Record<string, ORT.Tensor> = {
    input: new ort.Tensor('int64', BigInt64Array.from(ids.map(BigInt)), [1, ids.length]),
    input_lengths: new ort.Tensor('int64', BigInt64Array.from([BigInt(ids.length)]), [1]),
    scales: new ort.Tensor('float32', Float32Array.from([inf.noise_scale * (r.variation ?? 1), ls, inf.noise_w * (r.variation ?? 1)]), [3]),
  };
  if (cfg.num_speakers > 1) feeds.sid = new ort.Tensor('int64', BigInt64Array.from([BigInt(r.locuteur % cfg.num_speakers)]), [1]);
  const out = await session.run(feeds);
  return { pcm: out.output.data as Float32Array, sr: cfg.audio.sample_rate };
}

let ac: AudioContext | null = null, enCours: AudioBufferSourceNode | null = null, jeton = 0;
/** Coupe la phrase en cours (et celles en préparation). */
export function taire() { jeton++; try { enCours?.stop(); } catch { /* déjà fini */ } enCours = null; }
/** Dit une phrase ; renvoie false si la voix n'est pas prête (le jeu utilise alors la voix du navigateur). */
export function direPiper(texte: string, r: Reglage, volume = 1): boolean {
  if (PIPER.etat !== 'pret') return false;
  taire();
  const j = jeton;
  synthese(texte, r).then(({ pcm, sr }) => {
    if (j !== jeton) return;
    ac = ac || new AudioContext();
    const b = ac.createBuffer(1, pcm.length, sr); b.copyToChannel(pcm as Float32Array<ArrayBuffer>, 0);
    const s = ac.createBufferSource(), g = ac.createGain(); g.gain.value = volume;
    s.buffer = b; s.connect(g).connect(ac.destination); s.start(); enCours = s;
  }).catch((e) => console.warn('Piper', e));
  return true;
}
