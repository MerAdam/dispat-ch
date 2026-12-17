// Radio musicale : un petit lecteur de radios en direct, dont le volume baisse pendant les appels.
// Les flux sont lus directement depuis les radios (rien n'est hébergé par le jeu).

export interface Station { id: string; nom: string; desc: string; url: string }

/** Radios proposées par défaut (flux HTTPS vérifiés le 17.12.2026). */
export const STATIONS: Station[] = [
  { id: 'couleur3', nom: 'Couleur 3', desc: 'RTS, pop et électro', url: 'https://stream.srg-ssr.ch/m/couleur3/mp3_128' },
  { id: 'optionmusique', nom: 'Option Musique', desc: 'RTS, chanson française', url: 'https://stream.srg-ssr.ch/m/option-musique/mp3_128' },
  { id: 'radiolac', nom: 'Radio Lac', desc: 'Genève et Arc lémanique', url: 'https://radiolac.ice.infomaniak.ch/radiolac-high.mp3' },
  { id: 'onefm', nom: 'One FM', desc: 'Genève, hits', url: 'https://onefm.ice.infomaniak.ch/onefm-high.mp3' },
  { id: 'rougefm', nom: 'Rouge FM', desc: 'Suisse romande, hits', url: 'https://rougefm.ice.infomaniak.ch/rougefm-high.mp3' },
  { id: 'swisspop', nom: 'Radio Swiss Pop', desc: 'Pop, sans pub', url: 'https://stream.srg-ssr.ch/m/rsp/mp3_128' },
  { id: 'swissjazz', nom: 'Radio Swiss Jazz', desc: 'Jazz, sans pub', url: 'https://stream.srg-ssr.ch/m/rsj/mp3_128' },
  { id: 'swissclassic', nom: 'Radio Swiss Classic', desc: 'Classique, sans pub', url: 'https://stream.srg-ssr.ch/m/rsc_fr/mp3_128' },
];

const CLE = 'dispatch.musique';
interface Reglage { station: string; vol: number; baisse: number; auto: boolean; ouvert: boolean }
const R: Reglage = { station: STATIONS[0].id, vol: 50, baisse: 20, auto: true, ouvert: false, ...JSON.parse(localStorage.getItem(CLE) || '{}') };
if (!STATIONS.some((s) => s.id === R.station)) R.station = STATIONS[0].id;
const sauver = () => localStorage.setItem(CLE, JSON.stringify(R));

let audio: HTMLAudioElement | null = null;
let joue = false;
let etat: 'arret' | 'charge' | 'direct' | 'erreur' = 'arret';
/** Facteur de volume actuel (1 = normal, R.baisse/100 pendant un appel), qui glisse en douceur. */
let facteur = 1;
let enAppel = false;
let w: HTMLElement, bouton: HTMLElement;

const station = () => STATIONS.find((s) => s.id === R.station)!;
const esc = (t: string) => t.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]!);

function appliquerVolume() { if (audio) audio.volume = Math.max(0, Math.min(1, (R.vol / 100) * facteur)); }

function lancer() {
  if (!audio) {
    audio = new Audio();
    audio.preload = 'none';
    audio.addEventListener('playing', () => { etat = 'direct'; statut(); });
    audio.addEventListener('waiting', () => { if (joue) { etat = 'charge'; statut(); } });
    audio.addEventListener('error', () => { if (joue) { etat = 'erreur'; joue = false; statut(); } });
  }
  // Un flux en direct se relance depuis le début pour ne pas rejouer un vieux morceau en mémoire
  audio.src = station().url;
  joue = true; etat = 'charge'; appliquerVolume(); statut();
  audio.play().catch((e: Error) => { if (joue && e.name !== 'AbortError') { etat = 'erreur'; joue = false; statut(); } });
}
function arreter() {
  joue = false; etat = 'arret';
  if (audio) { audio.pause(); audio.removeAttribute('src'); audio.load(); }
  statut();
}

/** À appeler à chaque image : baisse le volume en douceur pendant un appel, le remonte ensuite. */
export function tickMusique(dt: number, appel: boolean) {
  if (appel !== enAppel) { enAppel = appel; statut(); }
  const cible = enAppel && R.auto ? R.baisse / 100 : 1;
  if (facteur === cible) return;
  // Environ 0,8 s pour passer du volume normal au volume réduit
  const pas = dt * 1.25;
  facteur = facteur < cible ? Math.min(cible, facteur + pas) : Math.max(cible, facteur - pas);
  appliquerVolume();
}

function statut() {
  if (!w) return;
  const s = w.querySelector('#muse') as HTMLElement;
  s.className = 'muse ' + etat;
  s.textContent = etat === 'erreur' ? 'Cette radio ne répond pas. Essaie une autre station.'
    : etat === 'charge' ? 'Connexion à la radio…'
    : etat === 'direct' ? (enAppel && R.auto ? 'En direct, baissée (appel)' : 'En direct')
    : 'Arrêtée';
  const jb = w.querySelector('#mujoue') as HTMLElement;
  jb.textContent = joue ? '■ Arrêter' : '▶ Écouter';
  jb.classList.toggle('on', joue);
  bouton.classList.toggle('on', joue);
  bouton.title = joue ? `Musique : ${station().nom}` : 'Radio musicale';
}

function afficher() {
  w.classList.toggle('on', R.ouvert);
  bouton.setAttribute('aria-expanded', String(R.ouvert));
}

/** Construit le widget et le bouton de la barre du haut. */
export function brancherMusique() {
  bouton = document.querySelector('#musb')!;
  w = document.createElement('div');
  w.id = 'musw'; w.setAttribute('role', 'region'); w.setAttribute('aria-label', 'Radio musicale');
  w.innerHTML = `<header><b>Radio musicale</b><button class="mini" id="mux" title="Fermer le lecteur (la musique continue)">Fermer</button></header>
    <select id="musta" aria-label="Station">${STATIONS.map((s) => `<option value="${s.id}" ${s.id === R.station ? 'selected' : ''}>${esc(s.nom)}, ${esc(s.desc)}</option>`).join('')}</select>
    <div class="murow"><button id="mujoue">▶ Écouter</button><span id="muse" class="muse"></span></div>
    <label class="murg"><span>Volume</span><input type="range" id="muvol" min="0" max="100" value="${R.vol}"><b>${R.vol} %</b></label>
    <label class="muchk"><input type="checkbox" id="muauto" ${R.auto ? 'checked' : ''}>Baisser pendant les appels</label>
    <label class="murg"><span>En appel</span><input type="range" id="mubas" min="0" max="80" step="5" value="${R.baisse}" ${R.auto ? '' : 'disabled'}><b>${R.baisse} %</b></label>`;
  document.body.appendChild(w);

  bouton.onclick = () => { R.ouvert = !R.ouvert; sauver(); afficher(); };
  w.querySelector<HTMLElement>('#mux')!.onclick = () => { R.ouvert = false; sauver(); afficher(); bouton.focus(); };
  w.querySelector<HTMLElement>('#mujoue')!.onclick = () => (joue ? arreter() : lancer());
  w.addEventListener('change', (e) => {
    const t = e.target as HTMLInputElement & HTMLSelectElement;
    if (t.id === 'musta') { R.station = t.value; sauver(); lancer(); }
    if (t.id === 'muauto') { R.auto = t.checked; (w.querySelector('#mubas') as HTMLInputElement).disabled = !t.checked; sauver(); statut(); }
  });
  w.addEventListener('input', (e) => {
    const t = e.target as HTMLInputElement;
    if (t.id === 'muvol' || t.id === 'mubas') {
      if (t.id === 'muvol') R.vol = +t.value; else R.baisse = +t.value;
      (t.nextElementSibling as HTMLElement).textContent = t.value + ' %';
      // Le facteur suit tout de suite le nouveau réglage s'il est déjà au volume réduit
      if (t.id === 'mubas' && enAppel && R.auto) facteur = R.baisse / 100;
      appliquerVolume(); sauver();
    }
  });
  afficher(); statut();
}

/** Accès de test (console du navigateur). */
export const etatMusique = () => ({ joue, etat, facteur, enAppel, volume: audio?.volume ?? null, station: R.station });
