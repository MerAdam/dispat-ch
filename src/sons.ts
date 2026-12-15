// Sons du jeu, entièrement fabriqués dans le navigateur (Web Audio) : aucun fichier, aucune licence à gérer.
// Plusieurs propositions par catégorie ; la page sons.html permet de les écouter et de choisir.
let ac: AudioContext | null = null;
const ctx = () => (ac = ac || new AudioContext());

/** Une note simple : fréquence, début, durée, volume, forme d'onde, glissement de fréquence. */
function note(f: number, t: number, d: number, v = 0.15, type: OscillatorType = 'sine', f2?: number) {
  const a = ctx(), o = a.createOscillator(), g = a.createGain(), t0 = a.currentTime + t;
  o.type = type; o.frequency.setValueAtTime(f, t0); if (f2) o.frequency.linearRampToValueAtTime(f2, t0 + d);
  g.gain.setValueAtTime(0.0001, t0); g.gain.exponentialRampToValueAtTime(v, t0 + 0.01);
  g.gain.setValueAtTime(v, t0 + Math.max(0.01, d - 0.03)); g.gain.exponentialRampToValueAtTime(0.0001, t0 + d);
  o.connect(g).connect(a.destination); o.start(t0); o.stop(t0 + d + 0.02);
}
/** Deux fréquences en même temps (tonalités de téléphone). */
const duo = (f1: number, f2: number, t: number, d: number, v = 0.08) => { note(f1, t, d, v); note(f2, t, d, v); };
/** Souffle radio (bruit filtré), comme quand on lâche l'alternat. */
function souffle(t: number, d: number, v = 0.08, f = 2500) {
  const a = ctx(), n = Math.floor(a.sampleRate * d), b = a.createBuffer(1, n, a.sampleRate), x = b.getChannelData(0);
  for (let i = 0; i < n; i++) x[i] = Math.random() * 2 - 1;
  const s = a.createBufferSource(), bp = a.createBiquadFilter(), g = a.createGain(), t0 = a.currentTime + t;
  bp.type = 'bandpass'; bp.frequency.value = f; bp.Q.value = 0.8;
  g.gain.setValueAtTime(v, t0); g.gain.exponentialRampToValueAtTime(0.0001, t0 + d);
  s.buffer = b; s.connect(bp).connect(g).connect(a.destination); s.start(t0);
}
/** Note de type cloche (marimba) : attaque franche, décroissance douce. */
function cloche(f: number, t: number, v = 0.2) {
  const a = ctx(), t0 = a.currentTime + t;
  for (const [k, vv] of [[1, 1], [4, 0.25], [10, 0.08]] as const) {
    const o = a.createOscillator(), g = a.createGain();
    o.frequency.value = f * k; g.gain.setValueAtTime(v * vv, t0); g.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.9 / k ** 0.3);
    o.connect(g).connect(a.destination); o.start(t0); o.stop(t0 + 1);
  }
}

export interface Son { id: string; nom: string; desc: string; jouer: () => void }
export const SONS: Record<string, { titre: string; aide: string; liste: Son[] }> = {
  appel: { titre: "Appel d'urgence qui arrive", aide: "Joue en boucle tant que personne ne décroche.", liste: [
    { id: 'bip', nom: 'Double bip', desc: 'Le son actuel, sec et électronique.', jouer: () => [0, 0.28].forEach((t) => note(880, t, 0.2, 0.06, 'square')) },
    { id: 'tel', nom: 'Téléphone de bureau', desc: 'Sonnerie classique à deux tons, vibrante.', jouer: () => { for (let i = 0; i < 20; i++) duo(1000, 1250, i * 0.05, 0.035, 0.05); for (let i = 0; i < 20; i++) duo(1000, 1250, 1.2 + i * 0.05, 0.035, 0.05); } },
    { id: 'centrale', nom: 'Alarme de centrale', desc: 'Trois notes montantes, impossible à rater.', jouer: () => [0, 0.18, 0.36, 0.7, 0.88, 1.06].forEach((t, i) => note([660, 880, 1100][i % 3], t, 0.15, 0.09, 'triangle')) },
    { id: 'carillon', nom: 'Carillon', desc: 'Plus doux, pour les longues sessions.', jouer: () => [[523, 0], [659, 0.15], [784, 0.3], [1047, 0.45]].forEach(([f, t]) => cloche(f, t)) },
  ] },
  partenaire: { titre: "Quand j'appelle un partenaire", aide: "La tonalité qu'on entend en attendant qu'il décroche.", liste: [
    { id: 'suisse', nom: 'Tonalité suisse', desc: 'Une longue note, puis un silence (comme un vrai téléphone en Suisse).', jouer: () => { note(425, 0, 1, 0.12); note(425, 2.2, 1, 0.12); } },
    { id: 'double', nom: 'Double sonnerie', desc: 'Deux notes courtes rapprochées, plus rythmé.', jouer: () => [0, 0.6, 2, 2.6].forEach((t) => note(425, t, 0.4, 0.12)) },
    { id: 'numerique', nom: 'Ligne numérique', desc: 'Petits bips aigus réguliers, style ligne interne.', jouer: () => [0, 0.25, 1.4, 1.65].forEach((t) => note(950, t, 0.12, 0.08, 'triangle')) },
  ] },
  radio: { titre: 'Bips radio', aide: 'Quand une équipe parle à la radio.', liste: [
    { id: 'roger', nom: 'Bip de fin', desc: 'Un bip court et net en fin de message.', jouer: () => note(1200, 0, 0.09, 0.08, 'sine') },
    { id: 'souffle', nom: 'Souffle + bip', desc: "Le petit « chhh » de la radio, puis un bip.", jouer: () => { souffle(0, 0.25, 0.06); note(1000, 0.26, 0.08, 0.07); } },
    { id: 'alternat', nom: 'Double bip montant', desc: "Deux bips qui montent, comme une radio qui donne la parole.", jouer: () => { note(900, 0, 0.07, 0.07, 'square'); note(1350, 0.09, 0.08, 0.07, 'square'); } },
    { id: 'clic', nom: 'Clic radio', desc: 'Juste le déclic et un souffle très court, discret.', jouer: () => { note(2400, 0, 0.012, 0.15, 'square'); souffle(0.01, 0.12, 0.05, 3500); } },
  ] },
  urgent: { titre: 'Message radio urgent', aide: 'Pour les demandes de renfort, de rappel et les blessés (messages en rouge).', liste: [
    { id: 'triple', nom: 'Triple bip aigu', desc: 'Trois bips rapides et aigus.', jouer: () => [0, 0.13, 0.26].forEach((t) => note(1500, t, 0.08, 0.08, 'square')) },
    { id: 'deuxtons', nom: 'Alerte deux tons', desc: 'Aigu, grave, aigu, grave : comme une petite sirène.', jouer: () => [0, 0.18, 0.36, 0.54].forEach((t, i) => note(i % 2 ? 700 : 1050, t, 0.16, 0.08, 'triangle')) },
    { id: 'long', nom: 'Bip long + souffle', desc: "Un long bip d'alerte suivi du souffle radio.", jouer: () => { note(1100, 0, 0.6, 0.08, 'square'); souffle(0.62, 0.3, 0.06); } },
  ] },
};
export function jouerSon(cat: string, id: string) { SONS[cat]?.liste.find((s) => s.id === id)?.jouer(); }
