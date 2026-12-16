// Sons du jeu, entièrement fabriqués dans le navigateur (Web Audio) : aucun fichier, aucune licence à gérer.
// Plusieurs propositions par catégorie ; la page sons.html permet de les écouter et de choisir.
let ac: AudioContext | null = null;
const ctx = () => (ac = ac || new AudioContext());
/** Réglages du joueur : volume général des sons et catégories coupées. */
export const REG_SONS = { vol: 1, off: {} as Record<string, boolean> };
let maitre: GainNode | null = null;
/** Sortie commune de tous les sons, réglée au volume choisi. */
function dest() { const a = ctx(); if (!maitre) { maitre = a.createGain(); maitre.connect(a.destination); } maitre.gain.value = REG_SONS.vol; return maitre; }

/** Une note simple : fréquence, début, durée, volume, forme d'onde, glissement de fréquence. */
function note(f: number, t: number, d: number, v = 0.15, type: OscillatorType = 'sine', f2?: number) {
  const a = ctx(), o = a.createOscillator(), g = a.createGain(), t0 = a.currentTime + t;
  o.type = type; o.frequency.setValueAtTime(f, t0); if (f2) o.frequency.linearRampToValueAtTime(f2, t0 + d);
  g.gain.setValueAtTime(0.0001, t0); g.gain.exponentialRampToValueAtTime(v, t0 + 0.01);
  g.gain.setValueAtTime(v, t0 + Math.max(0.01, d - 0.03)); g.gain.exponentialRampToValueAtTime(0.0001, t0 + d);
  o.connect(g).connect(dest()); o.start(t0); o.stop(t0 + d + 0.02);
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
  s.buffer = b; s.connect(bp).connect(g).connect(dest()); s.start(t0);
}
/** Bruit de talkie : souffle coupé net (pas de fondu), bande téléphonique 400–3000 Hz, saturé.
 *  trem = tremblement d'amplitude (Hz), crack = craquements par seconde. */
function talkie(t: number, d: number, v = 0.12, o: { trem?: number; crack?: number; dur?: number; lp?: number } = {}) {
  const a = ctx(), n = Math.floor(a.sampleRate * d), b = a.createBuffer(1, n, a.sampleRate), x = b.getChannelData(0);
  let c = 0;
  for (let i = 0; i < n; i++) {
    if (o.crack && Math.random() < o.crack / a.sampleRate) c = 2 + Math.random() * 2;
    c *= 0.995;
    const tr = o.trem ? 0.65 + 0.35 * Math.sin((2 * Math.PI * o.trem * i) / a.sampleRate) : 1;
    x[i] = Math.tanh((Math.random() * 2 - 1) * (1 + c) * (o.dur ?? 2.5)) * tr;
  }
  const s = a.createBufferSource(), hp = a.createBiquadFilter(), lp = a.createBiquadFilter(), g = a.createGain(), t0 = a.currentTime + t;
  hp.type = 'highpass'; hp.frequency.value = 400; lp.type = 'lowpass'; lp.frequency.value = o.lp ?? 3000;
  g.gain.setValueAtTime(0, t0); g.gain.linearRampToValueAtTime(v, t0 + 0.004);
  g.gain.setValueAtTime(v, t0 + d - 0.006); g.gain.linearRampToValueAtTime(0, t0 + d);
  s.buffer = b; s.connect(hp).connect(lp).connect(g).connect(dest()); s.start(t0);
}
/** Déclic de l'alternat (petit « toc » sec). */
function declic(t: number, v = 0.25) {
  const a = ctx(), n = Math.floor(a.sampleRate * 0.012), b = a.createBuffer(1, n, a.sampleRate), x = b.getChannelData(0);
  for (let i = 0; i < n; i++) x[i] = (i < n / 3 ? 1 : -0.6) * (1 - i / n) + (Math.random() - 0.5) * 0.3;
  const s = a.createBufferSource(), g = a.createGain(); g.gain.value = v; s.buffer = b; s.connect(g).connect(dest()); s.start(a.currentTime + t);
}
/** Note de type cloche (marimba) : attaque franche, décroissance douce. */
function cloche(f: number, t: number, v = 0.2) {
  const a = ctx(), t0 = a.currentTime + t;
  for (const [k, vv] of [[1, 1], [4, 0.25], [10, 0.08]] as const) {
    const o = a.createOscillator(), g = a.createGain();
    o.frequency.value = f * k; g.gain.setValueAtTime(v * vv, t0); g.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.9 / k ** 0.3);
    o.connect(g).connect(dest()); o.start(t0); o.stop(t0 + 1);
  }
}

export interface Son { id: string; nom: string; desc: string; jouer: () => void }
export const SONS: Record<string, { titre: string; aide: string; liste: Son[] }> = {
  appel: { titre: "Appel d'urgence qui arrive", aide: "Joue en boucle tant que personne ne décroche.", liste: [
    { id: 'bip', nom: 'Double bip', desc: 'Le son actuel, sec et électronique.', jouer: () => [0, 0.28].forEach((t) => note(880, t, 0.2, 0.06, 'square')) },
    { id: 'tel', nom: 'Téléphone de bureau', desc: 'Sonnerie classique à deux tons, vibrante.', jouer: () => { for (let i = 0; i < 20; i++) duo(1000, 1250, i * 0.05, 0.035, 0.05); for (let i = 0; i < 20; i++) duo(1000, 1250, 1.2 + i * 0.05, 0.035, 0.05); } },
    { id: 'centrale', nom: 'Alarme de centrale', desc: 'Trois notes montantes, impossible à rater.', jouer: () => [0, 0.18, 0.36, 0.7, 0.88, 1.06].forEach((t, i) => note([660, 880, 1100][i % 3], t, 0.15, 0.09, 'triangle')) },
    { id: 'carillon', nom: 'Carillon', desc: 'Plus doux, pour les longues sessions.', jouer: () => [[523, 0], [659, 0.15], [784, 0.3], [1047, 0.45]].forEach(([f, t]) => cloche(f, t)) },
    { id: 'centrale2', nom: 'Centrale grave', desc: 'Comme C, mais plus grave et plus rond.', jouer: () => [0, 0.2, 0.4, 0.8, 1, 1.2].forEach((t, i) => note([440, 587, 740][i % 3], t, 0.17, 0.11, 'triangle')) },
    { id: 'centrale3', nom: 'Centrale rapide', desc: 'Comme C, en plus nerveux : trois séries rapides.', jouer: () => [0, 0.5, 1].forEach((b) => [0, 0.1, 0.2].forEach((t, i) => note([660, 880, 1100][i], b + t, 0.09, 0.09, 'triangle'))) },
    { id: 'centrale4', nom: 'Centrale descendante', desc: 'Les trois notes de C, mais vers le bas.', jouer: () => [0, 0.18, 0.36, 0.7, 0.88, 1.06].forEach((t, i) => note([1100, 880, 660][i % 3], t, 0.15, 0.09, 'triangle')) },
    { id: 'centrale5', nom: 'Centrale + note tenue', desc: 'Trois notes montantes puis une note longue.', jouer: () => { [0, 0.15, 0.3].forEach((t, i) => note([660, 880, 1100][i], t, 0.13, 0.09, 'triangle')); note(1320, 0.45, 0.5, 0.08, 'triangle'); } },
    { id: 'centrale6', nom: 'Centrale carrée', desc: 'Même mélodie que C, son plus électronique.', jouer: () => [0, 0.18, 0.36, 0.7, 0.88, 1.06].forEach((t, i) => note([660, 880, 1100][i % 3], t, 0.15, 0.05, 'square')) },
    { id: 'pulse', nom: 'Alerte pulsée', desc: 'Six bips rapides sur la même note.', jouer: () => [0, 0.12, 0.24, 0.36, 0.48, 0.6].forEach((t) => note(820, t, 0.08, 0.07, 'square')) },
    { id: 'ip', nom: 'Téléphone IP', desc: 'Trille moderne de standard téléphonique.', jouer: () => { for (let i = 0; i < 8; i++) note(i % 2 ? 1600 : 1400, i * 0.07, 0.065, 0.07, 'sine'); for (let i = 0; i < 8; i++) note(i % 2 ? 1600 : 1400, 0.9 + i * 0.07, 0.065, 0.07, 'sine'); } },
    { id: 'arpege', nom: 'Arpège quatre notes', desc: 'Quatre notes montantes, plus mélodieux que C.', jouer: () => [0, 0.12, 0.24, 0.36, 0.75, 0.87, 0.99, 1.11].forEach((t, i) => note([523, 659, 784, 1047][i % 4], t, 0.11, 0.09, 'triangle')) },
  ] },
  partenaire: { titre: "Quand j'appelle un partenaire", aide: "La tonalité qu'on entend en attendant qu'il décroche.", liste: [
    { id: 'suisse', nom: 'Tonalité suisse', desc: 'Une longue note, puis un silence (comme un vrai téléphone en Suisse).', jouer: () => { note(425, 0, 1, 0.12); note(425, 2.2, 1, 0.12); } },
    { id: 'double', nom: 'Double sonnerie', desc: 'Deux notes courtes rapprochées, plus rythmé.', jouer: () => [0, 0.6, 2, 2.6].forEach((t) => note(425, t, 0.4, 0.12)) },
    { id: 'numerique', nom: 'Ligne numérique', desc: 'Petits bips aigus réguliers, style ligne interne.', jouer: () => [0, 0.25, 1.4, 1.65].forEach((t) => note(950, t, 0.12, 0.08, 'triangle')) },
    { id: 'france', nom: 'Tonalité française', desc: 'Note longue à 440 Hz, plus longue que la suisse.', jouer: () => { note(440, 0, 1.5, 0.12); note(440, 3, 1.5, 0.12); } },
    { id: 'grain', nom: 'Ligne qui grésille', desc: 'Tonalité suisse avec un léger souffle de ligne.', jouer: () => { souffle(0, 3.4, 0.015, 1200); note(425, 0, 1, 0.1); note(425, 2.2, 1, 0.1); } },
    { id: 'douce', nom: 'Tonalité douce', desc: 'Deux notes rondes et basses, discrètes.', jouer: () => [0, 1.6].forEach((t) => { note(392, t, 0.5, 0.1); note(494, t + 0.5, 0.5, 0.1); }) },
    { id: 'interne', nom: 'Ligne interne', desc: 'Double bip moyen, comme un interphone.', jouer: () => [0, 0.2, 1.5, 1.7].forEach((t) => note(700, t, 0.14, 0.09, 'triangle')) },
  ] },
  radio: { titre: 'Bips radio', aide: 'Quand une équipe parle à la radio.', liste: [
    { id: 'roger', nom: 'Bip de fin', desc: 'Un bip court et net en fin de message.', jouer: () => note(1200, 0, 0.09, 0.08, 'sine') },
    { id: 'souffle', nom: 'Souffle + bip', desc: "Le petit « chhh » de la radio, puis un bip.", jouer: () => { souffle(0, 0.25, 0.06); note(1000, 0.26, 0.08, 0.07); } },
    { id: 'alternat', nom: 'Double bip montant', desc: "Deux bips qui montent, comme une radio qui donne la parole.", jouer: () => { note(900, 0, 0.07, 0.07, 'square'); note(1350, 0.09, 0.08, 0.07, 'square'); } },
    { id: 'clic', nom: 'Clic radio', desc: 'Juste le déclic et un souffle très court, discret.', jouer: () => { note(2400, 0, 0.012, 0.15, 'square'); souffle(0.01, 0.12, 0.05, 3500); } },
    { id: 'alternat2', nom: 'Double bip montant doux', desc: 'Comme C, en son plus rond (moins électronique).', jouer: () => { note(900, 0, 0.08, 0.09, 'triangle'); note(1350, 0.1, 0.09, 0.09, 'triangle'); } },
    { id: 'alternat3', nom: 'Double bip descendant', desc: 'Les deux bips de C, mais vers le bas.', jouer: () => { note(1350, 0, 0.07, 0.07, 'square'); note(900, 0.09, 0.08, 0.07, 'square'); } },
    { id: 'alternat4', nom: 'Triple bip montant', desc: 'Une note de plus que C.', jouer: () => [900, 1200, 1500].forEach((f, i) => note(f, i * 0.08, 0.065, 0.065, 'square')) },
    { id: 'alternat5', nom: 'Double bip + souffle', desc: 'C suivi du petit « chhh » de la radio.', jouer: () => { note(900, 0, 0.07, 0.07, 'square'); note(1350, 0.09, 0.08, 0.07, 'square'); souffle(0.2, 0.2, 0.05); } },
    { id: 'alternat6', nom: 'Double bip rapproché', desc: 'Comme C mais plus court et plus sec.', jouer: () => { note(1000, 0, 0.04, 0.08, 'square'); note(1500, 0.05, 0.05, 0.08, 'square'); } },
    { id: 'chirp', nom: 'Glissé montant', desc: 'Un petit « tuip » qui monte.', jouer: () => note(800, 0, 0.12, 0.08, 'sine', 1700) },
    { id: 'quindar', nom: 'Bip long aigu', desc: 'Un bip unique, plus long et pur.', jouer: () => note(2000, 0, 0.22, 0.05, 'sine') },
    { id: 'grave', nom: 'Double bip grave', desc: 'Deux bips graves, plus discrets.', jouer: () => { note(600, 0, 0.07, 0.09, 'triangle'); note(600, 0.11, 0.07, 0.09, 'triangle'); } },
  ] },
  urgent: { titre: 'Message radio urgent', aide: 'Pour les demandes de renfort, de rappel et les blessés (messages en rouge).', liste: [
    { id: 'triple', nom: 'Triple bip aigu', desc: 'Trois bips rapides et aigus.', jouer: () => [0, 0.13, 0.26].forEach((t) => note(1500, t, 0.08, 0.08, 'square')) },
    { id: 'deuxtons', nom: 'Alerte deux tons', desc: 'Aigu, grave, aigu, grave : comme une petite sirène.', jouer: () => [0, 0.18, 0.36, 0.54].forEach((t, i) => note(i % 2 ? 700 : 1050, t, 0.16, 0.08, 'triangle')) },
    { id: 'long', nom: 'Bip long + souffle', desc: "Un long bip d'alerte suivi du souffle radio.", jouer: () => { note(1100, 0, 0.6, 0.08, 'square'); souffle(0.62, 0.3, 0.06); } },
    { id: 'triple2', nom: 'Triple bip doux', desc: 'Comme A, en son plus rond.', jouer: () => [0, 0.13, 0.26].forEach((t) => note(1500, t, 0.09, 0.1, 'triangle')) },
    { id: 'triple3', nom: 'Triple bip montant', desc: 'Trois bips rapides qui montent.', jouer: () => [1200, 1500, 1800].forEach((f, i) => note(f, i * 0.13, 0.08, 0.08, 'square')) },
    { id: 'triple4', nom: 'Deux fois trois bips', desc: 'A répété deux fois, plus insistant.', jouer: () => [0, 0.13, 0.26, 0.6, 0.73, 0.86].forEach((t) => note(1500, t, 0.08, 0.08, 'square')) },
    { id: 'triple5', nom: 'Bip-bip-biiip', desc: 'Deux bips courts et un long.', jouer: () => { note(1500, 0, 0.08, 0.08, 'square'); note(1500, 0.13, 0.08, 0.08, 'square'); note(1500, 0.26, 0.35, 0.08, 'square'); } },
    { id: 'triple6', nom: 'Triple bip plus grave', desc: 'Comme A, un peu moins perçant.', jouer: () => [0, 0.14, 0.28].forEach((t) => note(1100, t, 0.09, 0.08, 'square')) },
    { id: 'trille', nom: 'Trille d\'alerte', desc: 'Deux notes aiguës qui alternent très vite.', jouer: () => { for (let i = 0; i < 10; i++) note(i % 2 ? 1800 : 1500, i * 0.05, 0.045, 0.07, 'square'); } },
    { id: 'montee', nom: 'Alerte qui monte', desc: 'Deux glissés montants, façon alarme.', jouer: () => [0, 0.35].forEach((t) => note(900, t, 0.3, 0.07, 'sawtooth', 1800)) },
  ] },
  cta: { titre: 'Quand la centrale parle à la radio', aide: "Imitations de talkie : déclic de l'alternat, souffle coupé net, « kssht » de fin d'émission.", liste: [
    { id: 'squelch', nom: 'Fin d’émission', desc: "Le « kssht » qu'on entend quand l'autre lâche le bouton.", jouer: () => talkie(0, 0.17, 0.12) },
    { id: 'kssh2', nom: 'Début et fin d’émission', desc: "Déclic + souffle à l'appui, puis « kssht » au relâchement.", jouer: () => { declic(0); talkie(0.005, 0.07, 0.1); talkie(0.75, 0.18, 0.12); } },
    { id: 'analogique', nom: 'Talkie analogique', desc: 'Déclic, souffle de fond pendant la transmission, quelques craquements, puis le « kssht ».', jouer: () => { declic(0); talkie(0.01, 0.75, 0.03, { crack: 8, dur: 1.2 }); talkie(0.76, 0.2, 0.12); } },
    { id: 'permis', nom: 'Bips d’autorisation', desc: "Les trois petits bips qu'un talkie pro fait quand on appuie, puis le « kssht ».", jouer: () => { declic(0); [0.03, 0.1, 0.17].forEach((t) => note(910, t, 0.05, 0.06, 'square')); talkie(0.8, 0.17, 0.11); } },
    { id: 'roger', nom: 'Bip de fin + kssht', desc: "Un bip « roger » à la fin, suivi du souffle de relâchement.", jouer: () => { note(1050, 0, 0.12, 0.06, 'square'); talkie(0.13, 0.18, 0.12); } },
    { id: 'lointain', nom: 'Émetteur lointain', desc: 'Souffle plus présent qui ondule, comme une équipe loin du relais.', jouer: () => { declic(0, 0.15); talkie(0.01, 0.6, 0.05, { trem: 7, crack: 15, dur: 1.5, lp: 2400 }); talkie(0.62, 0.22, 0.12, { lp: 2400 }); } },
    { id: 'court', nom: 'Kssht très court', desc: 'Juste une coupure sèche, discrète.', jouer: () => talkie(0, 0.09, 0.1) },
    { id: 'polycom', nom: 'Radio numérique (Polycom)', desc: "Sans souffle : deux petites notes numériques à l'ouverture, comme la radio des services suisses.", jouer: () => { note(1200, 0, 0.04, 0.06, 'square'); note(1600, 0.05, 0.05, 0.06, 'square'); note(800, 0.75, 0.06, 0.05, 'square'); } },
  ] },
};
/** Sons choisis par Pablo (15.12) : appel C « Alarme de centrale », partenaire D « Tonalité française »,
 *  radio E « Double bip montant doux », urgent F « Deux fois trois bips ». */
export const CHOIX_SONS: Record<string, string> = { appel: 'centrale', partenaire: 'france', radio: 'alternat2', urgent: 'triple4', cta: 'kssh2' };
/** Tonalité d'attente quand on appelle un partenaire (440 Hz, 1,5 s puis 3,5 s de silence), jusqu'à ce qu'il décroche. */
let tonalite: { o: OscillatorNode; g: GainNode } | null = null;
export function tonaliteAttente(on: boolean) {
  if (on && REG_SONS.off.partenaire) return;
  if (!on) { if (tonalite) { try { tonalite.g.gain.cancelScheduledValues(0); tonalite.g.gain.value = 0; tonalite.o.stop(); } catch { /* déjà arrêtée */ } tonalite = null; } return; }
  if (tonalite) return;
  const a = ctx(), o = a.createOscillator(), g = a.createGain(), t0 = a.currentTime + 0.05;
  o.frequency.value = 440; g.gain.value = 0;
  for (let k = 0; k < 8; k++) { const t = t0 + k * 5; g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(0.1, t + 0.02); g.gain.setValueAtTime(0.1, t + 1.48); g.gain.linearRampToValueAtTime(0, t + 1.5); }
  o.connect(g).connect(dest()); o.start(t0); o.stop(t0 + 40);
  tonalite = { o, g };
}
export function jouerSon(cat: string, id: string, quandMeme = false) { if (REG_SONS.off[cat] && !quandMeme) return; SONS[cat]?.liste.find((s) => s.id === id)?.jouer(); }
