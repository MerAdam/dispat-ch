// Voix Piper dans le navigateur (gratuit, sans compte) : modèle français « mls » à 125 locuteurs.
// Le modèle (~75 Mo) vient de Hugging Face et reste en cache ; le moteur et le phonémiseur sont servis avec le jeu.
// Tant que le modèle n'est pas prêt, le jeu utilise la voix du navigateur.
import type * as ORT from 'onnxruntime-web';

const HF = 'https://huggingface.co/rhasspy/piper-voices/resolve/main/fr/fr_FR/';
/** Voix françaises de Piper (taille approximative du téléchargement). */
export const MODELES: Record<string, { chemin: string; mo: number; locuteurs: number }> = {
  mls: { chemin: 'mls/medium/fr_FR-mls-medium', mo: 77, locuteurs: 125 },
  siwis: { chemin: 'siwis/medium/fr_FR-siwis-medium', mo: 63, locuteurs: 1 },
  tom: { chemin: 'tom/medium/fr_FR-tom-medium', mo: 63, locuteurs: 1 },
  upmc: { chemin: 'upmc/medium/fr_FR-upmc-medium', mo: 77, locuteurs: 2 },
};
const MODELE_JEU = 'upmc';
/** Ordre de chargement dans le jeu : d'abord les voix nettes (homme + femme), puis la variété mls. */
const ORDRE = ['upmc', 'siwis', 'mls'];
const PRETS = new Set<string>();
const CACHE = 'dispatch-voix-v1';
const BASE = new URL('piper/', document.baseURI).href;

interface Config { audio: { sample_rate: number }; espeak: { voice: string }; inference: { noise_scale: number; length_scale: number; noise_w: number }; num_speakers: number }
type Phonemiseur = { callMain: (a: string[]) => void };
declare global { interface Window { createPiperPhonemize?: (o: Record<string, unknown>) => Promise<Phonemiseur> } }

export const PIPER = { etat: 'off' as 'off' | 'charge' | 'pret' | 'erreur', pct: 0, err: '' };
let ort: typeof ORT;
const charges: Record<string, Promise<{ session: ORT.InferenceSession; cfg: Config }>> = {};
let cfgJeu: Config;
/** Charge un modèle (une fois) ; progres reçoit 0–1 pendant le téléchargement. */
export async function chargerModele(nom: string, progres?: (p: number) => void) {
  if (!ort) {
    ort = await import('onnxruntime-web/wasm');
    ort.env.wasm.wasmPaths = BASE;
    ort.env.wasm.numThreads = 1;
  }
  if (!window.createPiperPhonemize) await script(BASE + 'piper_phonemize.js');
  const url = HF + MODELES[nom].chemin + '.onnx';
  charges[nom] = charges[nom] || (async () => {
    const cfg = JSON.parse(new TextDecoder().decode(await telecharger(url + '.json'))) as Config;
    const session = await ort.InferenceSession.create(await telecharger(url, progres));
    return { session, cfg };
  })();
  charges[nom].catch(() => delete charges[nom]);
  return charges[nom];
}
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
    const m = await chargerModele(MODELE_JEU, (p) => { const x = Math.floor(p * 100); if (x !== PIPER.pct) { PIPER.pct = x; surChange(); } });
    cfgJeu = m.cfg; PRETS.add(MODELE_JEU);
    PIPER.etat = 'pret'; PIPER.pct = 100;
    // Les autres voix se chargent ensuite en arrière-plan, sans bloquer
    (async () => { for (const n of ORDRE.slice(1)) { try { await chargerModele(n); PRETS.add(n); } catch (e) { console.warn('Voix', n, e); } } })();
  } catch (e) {
    console.warn('Voix Piper indisponible', e);
    PIPER.etat = 'erreur'; PIPER.err = String(e);
  }
  surChange();
}

/** Texte → identifiants de phonèmes (espeak-ng compilé en WebAssembly, chargé une seule fois). */
let phon: Promise<Phonemiseur> | null = null, sortie: ((d: string) => void) | null = null, erreur: ((m: string) => void) | null = null;
let file: Promise<unknown> = Promise.resolve(), usages = 0;
const nouveauPhon = () => window.createPiperPhonemize!({
  print: (d: string) => sortie?.(d), printErr: (m: string) => erreur?.(m),
  locateFile: (u: string) => BASE + (u.endsWith('.wasm') ? 'piper_phonemize.wasm' : u.endsWith('.data') ? 'piper_phonemize.data' : u),
});
function unePhrase(texte: string): Promise<number[]> {
  // Le phonémiseur s'use (mémoire) : on le recrée régulièrement
  if (!phon || ++usages > 25) { phon = nouveauPhon(); usages = 0; }
  return phon.then((mod) => new Promise<number[]>((ok, ko) => {
    sortie = (d) => { sortie = null; ok(JSON.parse(d).phoneme_ids); };
    erreur = (m) => { if (/error/i.test(m)) { sortie = null; ko(new Error(m)); } };
    try { mod.callMain(['-l', (cfgJeu?.espeak.voice || 'fr'), '--input', JSON.stringify([{ text: texte }]), '--espeak_data', '/espeak-ng-data']); } catch (e) { sortie = null; ko(e); }
  }));
}
export function phonemes(texte: string): Promise<number[]> {
  // Une phrase à la fois ; en cas de plantage, un phonémiseur neuf et on réessaie une fois
  const r = file.then(() => unePhrase(texte).catch(() => { phon = null; return unePhrase(texte); }));
  file = r.catch(() => {});
  return r;
}

/** Locuteurs classés par hauteur de voix (fichier produit par le workflow « Voix Piper »). */
let POOLS: { graves: number[]; aigues: number[] } | null = null;
// On écarte les voix entre deux (150–178 Hz) pour qu'une femme ne parle pas avec une voix d'homme, et inversement
fetch(new URL('data/voix-mls.json', document.baseURI)).then((r) => (r.ok ? r.json() : null)).then((j: { hz: Record<string, number> } | null) => {
  if (!j) return;
  const L = Object.entries(j.hz).filter(([, h]) => h > 0);
  POOLS = { graves: L.filter(([, h]) => h < 150).map(([i]) => +i), aigues: L.filter(([, h]) => h > 178).map(([i]) => +i) };
}).catch(() => {});
/** Voix solo nettes : [modèle, locuteur, voix grave (h) ou aiguë (f)]. */
const SOLO: [string, number, 'h' | 'f'][] = [['upmc', 1, 'h'], ['upmc', 0, 'f'], ['siwis', 0, 'f']];
const attribuees = new Map<number, { modele: string; locuteur: number }>();
/** Voix d'un appelant, stable pendant tout le service : choix (0–1) tiré au hasard, genre si le texte le dit.
 *  Environ un appelant sur trois a une voix solo (très nette), les autres une des voix mls (plus de variété). */
export function locuteur(choix: number, genre?: 'h' | 'f'): { modele: string; locuteur: number } {
  const deja = attribuees.get(choix); if (deja && PRETS.has(deja.modele)) return deja;
  const g = genre || (choix < 0.5 ? 'h' : 'f');
  const k = Math.floor(choix * 9973);
  const solo = SOLO.filter(([m, , x]) => x === g && PRETS.has(m));
  const mls = PRETS.has('mls') && POOLS ? (g === 'h' ? POOLS.graves : POOLS.aigues) : [];
  let v: { modele: string; locuteur: number };
  if (mls.length && (!solo.length || k % 3 !== 0)) v = { modele: 'mls', locuteur: mls[k % mls.length] };
  else if (solo.length) { const [m, l] = solo[k % solo.length]; v = { modele: m, locuteur: l }; }
  else v = { modele: MODELE_JEU, locuteur: g === 'h' ? 1 : 0 };
  attribuees.set(choix, v);
  return v;
}
/** mls déraille sur les interjections courtes (« Allô ? ») : on les adoucit pour cette voix. */
function preparer(texte: string, modele?: string) {
  if (modele !== 'mls') return texte;
  // mls parle bizarrement avec les points d'exclamation : on les remplace par des points
  return texte.replace(/\?\s*!+/g, '?').replace(/!+/g, '.').replace(/\b(allô|allo)\s*[?!]+\s*/gi, 'Allô, ').replace(/^(allô|oui|bonjour|bonsoir)\s*[,.]\s*/i, '');
}
export interface Reglage { locuteur: number; vitesse: number; variation?: number; modele?: string }
let fileSynth: Promise<unknown> = Promise.resolve();
/** Synthèse : renvoie l'audio brut (mono) et sa fréquence d'échantillonnage (une phrase à la fois). */
export function synthese(texte: string, r: Reglage): Promise<{ pcm: Float32Array; sr: number }> {
  const p = fileSynth.then(() => synth1(texte, r));
  fileSynth = p.catch(() => {});
  return p;
}
async function synth1(texte: string, r: Reglage): Promise<{ pcm: Float32Array; sr: number }> {
  const { session, cfg } = await chargerModele(r.modele || MODELE_JEU);
  const ids = await phonemes(preparer(texte, r.modele).trim() || texte.trim());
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
  // Volume normalisé comme Piper officiel (le modèle sort un son très faible)
  const pcm = out.output.data as Float32Array;
  let mx = 0; for (const v of pcm) mx = Math.max(mx, Math.abs(v));
  if (mx > 0) { const k = 0.9 / mx; for (let i = 0; i < pcm.length; i++) pcm[i] *= k; }
  return { pcm, sr: cfg.audio.sample_rate };
}

let ac: AudioContext | null = null, enCours: AudioBufferSourceNode[] = [], jeton = 0;
/** Coupe la phrase en cours (et celles en préparation). */
export function taire() { jeton++; for (const x of enCours) { try { x.stop(); } catch { /* déjà fini */ } } enCours = []; }
/** Dit un texte ; renvoie false si la voix n'est pas prête (le jeu utilise alors la voix du navigateur).
 *  Le texte est découpé en phrases : la première part dès qu'elle est prête, les suivantes s'enchaînent. */
export function direPiper(texte: string, r: Reglage, volume = 1): boolean {
  if (PIPER.etat !== 'pret') return false;
  taire();
  const j = jeton;
  // Phrases d'au moins ~30 caractères : les bouts trop courts (« Allô ? ») sonnent mal seuls
  const brut = texte.match(/[^.!?…]+[.!?…]*/g)?.map((x) => x.trim()).filter((x) => /\p{L}|\d/u.test(x)) || [texte];
  const phrases: string[] = [];
  for (const x of brut) { if (phrases.length && phrases[phrases.length - 1].length < 30) phrases[phrases.length - 1] += ' ' + x; else phrases.push(x); }
  ac = ac || new AudioContext();
  let fin = 0;
  const prets = phrases.map((x) => synthese(x, r));
  (async () => {
    for (const p of prets) {
      const { pcm, sr } = await p; if (j !== jeton) return;
      const b = ac!.createBuffer(1, pcm.length, sr); b.copyToChannel(pcm as Float32Array<ArrayBuffer>, 0);
      const src = ac!.createBufferSource(), g = ac!.createGain(); g.gain.value = volume;
      src.buffer = b; src.connect(g).connect(ac!.destination);
      const t = Math.max(ac!.currentTime + 0.02, fin); src.start(t); fin = t + b.duration + 0.08;
      enCours.push(src);
    }
  })().catch((e) => console.warn('Piper', e));
  return true;
}
