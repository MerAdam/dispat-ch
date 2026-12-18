// Sonnerie (Web Audio) et voix des appelants (synthèse vocale du navigateur).
import type { Poste } from './data/regles';
import { lireALaSuisse } from './nombres';
import { direPiper, taire, locuteur, type Reglage } from './piper';

let ac: AudioContext | null = null;
/** Volume des voix (réglages). */
export const REG_VOIX = { vol: 1 };
let voices: SpeechSynthesisVoice[] = [];
const lv = () => { try { voices = speechSynthesis.getVoices().filter((v) => /^fr/i.test(v.lang)); } catch { /* pas de voix */ } };
try { lv(); speechSynthesis.onvoiceschanged = lv; } catch { /* pas de synthèse */ }

export function initSon() { try { ac = new AudioContext(); } catch { /* pas de son */ } }
export function couperVoix() { taire(); try { speechSynthesis.cancel(); } catch { /* rien */ } }
/** Lit une phrase avec la voix attribuée à l'appelant (choix stable entre 0 et 1). */
export function dire(t: string, pitch: number, rate: number, choix = 0, piper?: { genre?: 'h' | 'f'; variation?: number }) {
  const texte = lireALaSuisse(t.replace(/^\(.*?\)\s*/, ''));
  // Voix Piper quand elle est chargée : un locuteur par appelant, vitesse selon son état
  const r: Reglage = { ...locuteur(choix, piper?.genre), vitesse: rate, variation: piper?.variation };
  if (direPiper(texte, r, REG_VOIX.vol)) { try { speechSynthesis.cancel(); } catch { /* rien */ } return; }
  try {
    speechSynthesis.cancel();
    const u = new SpeechSynthesisUtterance(lireALaSuisse(t.replace(/^\(.*?\)\s*/, '')));
    u.lang = 'fr-CH';
    // Les voix suisses d'abord quand il y en a, sinon toutes les voix françaises
    const ch = voices.filter((v) => v.lang === 'fr-CH');
    const pool = ch.length && choix < 0.5 ? ch : voices;
    const v = pool[Math.floor(choix * 997) % Math.max(1, pool.length)];
    if (v) u.voice = v;
    u.pitch = pitch; u.rate = rate; u.volume = REG_VOIX.vol;
    speechSynthesis.speak(u);
  } catch { /* rien */ }
}
export function bip(p: Poste) {
  if (!ac) return;
  try {
    const t = ac.currentTime;
    [0, 0.28].forEach((d) => {
      const o = ac!.createOscillator(), g = ac!.createGain();
      o.type = 'square'; o.frequency.value = p === '144' ? 988 : p === '117' ? 784 : 880;
      g.gain.setValueAtTime(0.0001, t + d);
      g.gain.exponentialRampToValueAtTime(0.05, t + d + 0.02);
      g.gain.exponentialRampToValueAtTime(0.0001, t + d + 0.2);
      o.connect(g).connect(ac!.destination); o.start(t + d); o.stop(t + d + 0.22);
    });
  } catch { /* rien */ }
}
