// Page d'écoute : compare les voix françaises de Piper pour choisir celles du jeu.
import { chargerModele, synthese, MODELES } from './piper';

const $ = (s: string) => document.querySelector(s) as HTMLElement;
const SOLO: [string, number, string, string][] = [
  ['siwis', 0, 'Siwis', 'femme · enregistrée en Suisse romande'],
  ['tom', 0, 'Tom', 'homme'],
  ['upmc', 0, 'UPMC Jessica', 'femme'],
  ['upmc', 1, 'UPMC Pierre', 'homme'],
  ['gilles', 0, 'Gilles', 'homme · qualité basse'],
];
let ac: AudioContext | null = null, src: AudioBufferSourceNode | null = null;
async function jouer(b: HTMLElement, modele: string, locuteur: number) {
  document.querySelectorAll('button.joue').forEach((x) => x.classList.remove('joue'));
  b.classList.add('joue');
  const etat = $('#etat');
  try {
    etat.textContent = `Chargement de « ${modele} »…`;
    await chargerModele(modele, (p) => (etat.textContent = `Téléchargement de « ${modele} » : ${Math.round(p * 100)} % (${MODELES[modele].mo} Mo)`));
    etat.textContent = 'Synthèse…';
    const vitesse = +(document.querySelector('input[name=v]:checked') as HTMLInputElement).value;
    const { pcm, sr } = await synthese(($('#txt') as HTMLTextAreaElement).value, { modele, locuteur, vitesse });
    ac = ac || new AudioContext();
    try { src?.stop(); } catch { /* fini */ }
    const buf = ac.createBuffer(1, pcm.length, sr); buf.copyToChannel(pcm as Float32Array<ArrayBuffer>, 0);
    src = ac.createBufferSource(); src.buffer = buf; src.connect(ac.destination); src.start();
    etat.textContent = '';
  } catch (e) { etat.textContent = 'Erreur : ' + e; }
}
$('#solo').innerHTML = SOLO.map(([m, l, n, d]) => `<button data-m="${m}" data-l="${l}">${n}<small>${d}</small></button>`).join('');
fetch('data/voix-mls.json').then((r) => r.json()).then((j: { hz: Record<string, number> }) => {
  const L = Object.entries(j.hz).filter(([, h]) => h > 0).sort((a, b) => a[1] - b[1]);
  $('#mls').innerHTML = L.map(([i, h]) => `<button data-m="mls" data-l="${i}">Voix ${i}<small>${h < 150 ? 'grave' : h > 178 ? 'aiguë' : 'entre deux'} · ${h} Hz</small></button>`).join('');
});
document.addEventListener('click', (e) => {
  const b = (e.target as HTMLElement).closest<HTMLElement>('button[data-m]');
  if (b) jouer(b, b.dataset.m!, +b.dataset.l!);
});
