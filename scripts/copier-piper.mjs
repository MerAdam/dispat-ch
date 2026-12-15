// Copie les fichiers de la voix Piper (moteur ONNX + phonémiseur espeak) dans public/piper/,
// pour qu'ils soient servis par GitHub Pages avec le jeu (aucun CDN externe).
import { mkdirSync, copyFileSync } from 'node:fs';
const out = 'public/piper/';
mkdirSync(out, { recursive: true });
for (const f of ['piper_phonemize.js', 'piper_phonemize.wasm', 'piper_phonemize.data']) copyFileSync(`node_modules/@diffusionstudio/piper-wasm/build/${f}`, out + f);
for (const f of ['ort-wasm-simd-threaded.wasm', 'ort-wasm-simd-threaded.mjs']) copyFileSync(`node_modules/onnxruntime-web/dist/${f}`, out + f);
console.log('Fichiers Piper copiés dans', out);
