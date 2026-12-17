// Radio musicale : un petit lecteur de radios en direct, dont le volume baisse pendant les appels.
// Les flux sont lus directement depuis les radios (rien n'est hébergé par le jeu).

export interface Station { id: string; nom: string; desc: string; url: string }

/** Radios proposées par défaut, choisies par Pablo (flux HTTPS vérifiés le 17.12.2026). */
export const STATIONS: Station[] = [
  { id: 'nrj', nom: 'NRJ', desc: 'hits', url: 'https://streaming.nrjaudio.fm/ou5k6tirv93h' },
  { id: 'onefm', nom: 'One FM', desc: 'Genève, hits', url: 'https://onefm.ice.infomaniak.ch/onefm-high.mp3' },
  { id: 'skyrock', nom: 'Skyrock', desc: 'rap', url: 'https://icecast.skyrock.net/s/natio_mp3_128k' },
  { id: 'lfm', nom: 'LFM', desc: 'Lausanne, hits', url: 'https://lausannefm.ice.infomaniak.ch/lausannefm-high.mp3' },
  { id: 'rougefm', nom: 'Rouge FM', desc: 'Suisse romande, hits', url: 'https://rougefm.ice.infomaniak.ch/rougefm-high.mp3' },
  { id: 'radiolac', nom: 'Radio Lac', desc: 'Genève et Arc lémanique', url: 'https://radiolac.ice.infomaniak.ch/radiolac-high.mp3' },
  { id: 'latinaoficina', nom: 'Latina Oficina', desc: 'webradio Latina', url: 'https://latinawork.ice.infomaniak.ch/latinawork.mp3' },
];

const CLE = 'dispatch.musique';
interface Reglage { station: string; vol: number; baisse: number; auto: boolean; ouvert: boolean; perso: Station[] }
const R: Reglage = { station: STATIONS[0].id, vol: 50, baisse: 20, auto: true, ouvert: false, perso: [], ...JSON.parse(localStorage.getItem(CLE) || '{}') };
/** Toutes les radios : celles par défaut, puis celles ajoutées par le joueur. */
const toutes = () => [...STATIONS, ...R.perso];
if (!toutes().some((s) => s.id === R.station)) R.station = STATIONS[0].id;
const sauver = () => localStorage.setItem(CLE, JSON.stringify(R));

let audio: HTMLAudioElement | null = null;
let joue = false;
let etat: 'arret' | 'charge' | 'direct' | 'erreur' = 'arret';
/** Facteur de volume actuel (1 = normal, R.baisse/100 pendant un appel), qui glisse en douceur. */
let facteur = 1;
let enAppel = false;
let w: HTMLElement, bouton: HTMLElement;

const station = () => toutes().find((s) => s.id === R.station) || STATIONS[0];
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
    <div class="murow"><select id="musta" aria-label="Station"></select><button class="mini" id="musup" title="Retirer cette radio de ta liste" hidden>Retirer</button></div>
    <div class="murow"><button id="mujoue">▶ Écouter</button><span id="muse" class="muse"></span></div>
    <label class="murg"><span>Volume</span><input type="range" id="muvol" min="0" max="100" value="${R.vol}"><b>${R.vol} %</b></label>
    <label class="muchk"><input type="checkbox" id="muauto" ${R.auto ? 'checked' : ''}>Baisser pendant les appels</label>
    <label class="murg"><span>En appel</span><input type="range" id="mubas" min="0" max="80" step="5" value="${R.baisse}" ${R.auto ? '' : 'disabled'}><b>${R.baisse} %</b></label>
    <details class="muaj"><summary>＋ Ajouter une radio</summary>
      <input id="munom" placeholder="Nom de la radio" maxlength="40" autocomplete="off">
      <input id="muurl" placeholder="https://… adresse du flux" autocomplete="off" spellcheck="false">
      <button class="mini" id="muajb">Ajouter et écouter</button><p id="muerr" class="muse erreur"></p>
      <p class="muaide">Il faut l'adresse du <b>flux audio</b>, pas celle du site. Pour la trouver : cherche le nom de la radio sur <a href="https://www.radio-browser.info" target="_blank" rel="noopener">radio-browser.info</a>, clique dessus et copie le lien « Stream URL » ; ou cherche « nom de la radio stream url ». Elle commence par <b>https://</b> et finit souvent par .mp3, .aac ou /stream. Les adresses en http:// ne marchent pas dans le jeu.</p>
    </details>`;
  document.body.appendChild(w);
  remplirListe();

  bouton.onclick = () => { R.ouvert = !R.ouvert; sauver(); afficher(); };
  w.querySelector<HTMLElement>('#mux')!.onclick = () => { R.ouvert = false; sauver(); afficher(); bouton.focus(); };
  w.querySelector<HTMLElement>('#mujoue')!.onclick = () => (joue ? arreter() : lancer());
  w.addEventListener('change', (e) => {
    const t = e.target as HTMLInputElement & HTMLSelectElement;
    if (t.id === 'musta') { R.station = t.value; sauver(); majRetirer(); lancer(); }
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
  w.querySelector<HTMLElement>('#muajb')!.onclick = ajouter;
  w.querySelector<HTMLElement>('#musup')!.onclick = () => {
    R.perso = R.perso.filter((s) => s.id !== R.station); R.station = STATIONS[0].id; sauver();
    remplirListe(); if (joue) lancer();
  };
  afficher(); statut();
}

function remplirListe() {
  const opt = (s: Station) => `<option value="${s.id}" ${s.id === R.station ? 'selected' : ''}>${esc(s.nom)}${s.desc ? ', ' + esc(s.desc) : ''}</option>`;
  (w.querySelector('#musta') as HTMLSelectElement).innerHTML = STATIONS.map(opt).join('')
    + (R.perso.length ? `<optgroup label="Mes radios">${R.perso.map(opt).join('')}</optgroup>` : '');
  majRetirer();
}
function majRetirer() { (w.querySelector('#musup') as HTMLElement).hidden = !R.perso.some((s) => s.id === R.station); }

/** Ajoute un flux tapé par le joueur, puis le lance pour vérifier qu'il marche. */
function ajouter() {
  const nom = (w.querySelector('#munom') as HTMLInputElement).value.trim();
  const url = (w.querySelector('#muurl') as HTMLInputElement).value.trim();
  const err = w.querySelector('#muerr') as HTMLElement;
  let ok = false; try { ok = new URL(url).protocol === 'https:'; } catch { /* adresse invalide */ }
  if (!ok) { err.textContent = /^http:/i.test(url) ? 'Cette adresse commence par http:// : le navigateur la bloque. Cherche une version en https://.' : "Ce n'est pas une adresse valide. Elle doit commencer par https://"; return; }
  err.textContent = '';
  const s: Station = { id: 'perso-' + Date.now(), nom: nom || new URL(url).hostname, desc: '', url };
  R.perso.push(s); R.station = s.id; sauver();
  (w.querySelector('#munom') as HTMLInputElement).value = ''; (w.querySelector('#muurl') as HTMLInputElement).value = '';
  (w.querySelector('.muaj') as HTMLDetailsElement).open = false;
  remplirListe(); lancer();
}

/** Accès de test (console du navigateur). */
export const etatMusique = () => ({ joue, etat, facteur, enAppel, volume: audio?.volume ?? null, station: R.station });
