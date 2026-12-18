// Barre d'outils du haut : de petits widgets (radio musicale, fond de carte) que le joueur
// choisit, range et règle dans les Réglages. Gardée dans le navigateur.
import { basculerPanneau, fermerPanneau, infoMusique, jouerArreter, stationVoisine, surMusique } from './musique';
import { REG_CARTE, choisirCarte, choisirRelief, choisir3D } from './reglages';
import { VARIANTES, type Variante } from './style-carte';

type IdWidget = 'musique' | 'carte';
interface Config { widgets: { id: IdWidget; on: boolean }[]; musique: 'icone' | 'mini'; miniOuvert: boolean }
const NOMS: Record<IdWidget, string> = { musique: 'Radio musicale', carte: 'Fond de carte' };
const CLE = 'dispatch.barre';
const DEFAUT: Config = { widgets: [{ id: 'musique', on: true }, { id: 'carte', on: true }], musique: 'icone', miniOuvert: true };
const C: Config = { ...DEFAUT, ...JSON.parse(localStorage.getItem(CLE) || '{}') };
// Un widget ajouté dans une version future apparaît à la fin de la liste
for (const w of DEFAUT.widgets) if (!C.widgets.some((x) => x.id === w.id)) C.widgets.push({ ...w });
C.widgets = C.widgets.filter((w) => w.id in NOMS);
const sauver = () => localStorage.setItem(CLE, JSON.stringify(C));
const esc = (t: string) => t.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]!);

/* ---------- Icônes dessinées (24×24, trait arrondi) ---------- */
const ico = (corps: string, t = 20) => `<svg viewBox="0 0 24 24" width="${t}" height="${t}" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${corps}</svg>`;
const plein = (d: string, t = 16) => `<svg viewBox="0 0 24 24" width="${t}" height="${t}" aria-hidden="true"><path d="${d}" fill="currentColor"/></svg>`;
export const ICO = {
  radio: ico('<path d="M6.5 8 17 3.5"/><rect x="3" y="8" width="18" height="12.5" rx="2.5"/><circle cx="8.5" cy="14.25" r="2.75"/><path d="M14.5 12h3.5M14.5 16.5h3.5"/>'),
  carte: ico('<path d="M9 4 3.5 6.2v13.6L9 17.6l6 2.4 5.5-2.2V4.2L15 6.4 9 4z"/><path d="M9 4v13.6M15 6.4V20"/>'),
  chevron: ico('<path d="m6 9 6 6 6-6"/>', 16),
  haut: ico('<path d="m6 15 6-6 6 6"/>', 16),
  bas: ico('<path d="m6 9 6 6 6-6"/>', 16),
  lecture: plein('M7 4.6v14.8a1 1 0 0 0 1.5.86l12.3-7.4a1 1 0 0 0 0-1.72L8.5 3.74A1 1 0 0 0 7 4.6z'),
  pause: plein('M6 4h4v16H6zM14 4h4v16h-4z'),
  avant: plein('M17 5h2.5v14H17zM4.5 5.9v12.2a.9.9 0 0 0 1.4.75l9-6.1a.9.9 0 0 0 0-1.5l-9-6.1a.9.9 0 0 0-1.4.75z'),
  arriere: plein('M4.5 5H7v14H4.5zM19.5 5.9v12.2a.9.9 0 0 1-1.4.75l-9-6.1a.9.9 0 0 1 0-1.5l9-6.1a.9.9 0 0 1 1.4.75z'),
};
const COMBINE = 'M22 16.9v3a2 2 0 0 1-2.2 2 19.8 19.8 0 0 1-8.6-3.1 19.5 19.5 0 0 1-6-6A19.8 19.8 0 0 1 2.1 4.2 2 2 0 0 1 4.1 2h3a2 2 0 0 1 2 1.7c.1 1 .4 1.9.7 2.8a2 2 0 0 1-.4 2.1L8.1 9.9a16 16 0 0 0 6 6l1.3-1.3a2 2 0 0 1 2.1-.4c.9.3 1.8.6 2.8.7a2 2 0 0 1 1.7 2z';
/** Combiné téléphonique ; barré d'un rond quand les appels sont stoppés. */
export const icoAppels = (stoppe: boolean) => stoppe
  ? ico(`<path d="${COMBINE}" transform="translate(4.2 4.2) scale(.65)" stroke="#fff" vector-effect="non-scaling-stroke"/><circle cx="12" cy="12" r="10.4" stroke="#d8342c" stroke-width="2.4"/><path d="M19.4 4.6 4.6 19.4" stroke="#d8342c" stroke-width="2.4"/>`, 28)
  : ico(`<path d="${COMBINE}"/>`);

/* ---------- Rendu ---------- */
let barre: HTMLElement, cartew: HTMLElement;

function widgetMusique() {
  const m = infoMusique();
  const icone = `<button class="bw bwico${m.joue ? ' on' : ''}" data-bw="radio" title="${m.joue ? 'Musique : ' + esc(m.station) : 'Radio musicale'}" aria-label="Radio musicale">${ICO.radio}</button>`;
  if (C.musique === 'icone') return `<div class="bwg" data-w="musique">${icone}</div>`;
  const ouvert = C.miniOuvert;
  return `<div class="bwg bwmini${ouvert ? ' ouvert' : ''}" data-w="musique">${icone.replace('aria-label="Radio musicale"', `aria-label="Radio musicale" aria-expanded="${ouvert}"`).replace(/title="[^"]*"/, `title="${ouvert ? 'Replier le lecteur' : 'Déplier le lecteur'}"`)}
    <button class="bw bwchev" data-bw="panneau" title="Réglages de la radio (stations, volume…)" aria-label="Réglages de la radio">${ICO.chevron}</button>
    ${ouvert ? `<div class="mubloc"><div class="mutxt"><b data-mu="station"></b><small data-mu="titre"></small></div>
      <button class="bw bwpt" data-bw="prec" title="Station précédente" aria-label="Station précédente">${ICO.arriere}</button>
      <button class="bw bwpt" data-bw="joue" data-mu="joue"></button>
      <button class="bw bwpt" data-bw="suiv" title="Station suivante" aria-label="Station suivante">${ICO.avant}</button></div>` : ''}
  </div>`;
}
/** Met à jour le mini lecteur sans tout redessiner (garde le focus clavier). */
function majMusique() {
  if (!barre) return;
  const m = infoMusique(), g = barre.querySelector('[data-w="musique"]');
  if (!g) return;
  const r = g.querySelector('[data-bw="radio"]') as HTMLElement;
  r.classList.toggle('on', m.joue);
  if (C.musique === 'icone') r.title = m.joue ? 'Musique : ' + m.station : 'Radio musicale';
  const st = g.querySelector('[data-mu="station"]'); if (!st) return;
  st.textContent = m.station;
  const ti = g.querySelector('[data-mu="titre"]') as HTMLElement;
  ti.textContent = m.titre || (m.etat === 'charge' ? 'Connexion…' : m.etat === 'erreur' ? 'Radio injoignable' : m.joue ? 'En direct' : 'Arrêtée');
  ti.title = m.titre; ti.classList.toggle('erreur', m.etat === 'erreur');
  const jb = g.querySelector('[data-mu="joue"]') as HTMLElement & { _j?: boolean };
  if (jb._j !== m.joue) { jb._j = m.joue; jb.innerHTML = m.joue ? ICO.pause : ICO.lecture; jb.title = m.joue ? 'Arrêter' : 'Écouter'; jb.setAttribute('aria-label', jb.title); }
}
function widgetCarte() {
  return `<div class="bwg" data-w="carte"><button class="bw bwico" data-bw="carte" title="Fond de carte" aria-label="Fond de carte" aria-expanded="${cartew?.classList.contains('on') ?? false}">${ICO.carte}</button></div>`;
}
export function renderBarre() {
  if (!barre) return;
  const actifs = C.widgets.filter((w) => w.on);
  barre.innerHTML = actifs.map((w) => (w.id === 'musique' ? widgetMusique() : widgetCarte())).join('');
  barre.hidden = !actifs.length;
  majMusique();
  if (!actifs.some((w) => w.id === 'carte')) fermerCartes();
  if (!actifs.some((w) => w.id === 'musique')) fermerPanneau();
}

/* ---------- Choix du fond de carte (s'ouvre sous le bouton) ---------- */
function remplirCartes() {
  cartew.innerHTML = `<div class="cvar">${VARIANTES.map(([id, nom, desc]) => `<button class="${REG_CARTE.variante === id ? 'on' : ''}" data-cv="${id}" aria-pressed="${REG_CARTE.variante === id}" title="${esc(desc)}"><img src="${import.meta.env.BASE_URL}cartes/${id}.jpg" alt="" width="150" height="100"><b>${nom}</b></button>`).join('')}</div>
    <label class="rchk"><input type="checkbox" id="crelief" ${REG_CARTE.relief ? 'checked' : ''}>Bâtiments en relief (vus de près)</label>
    <label class="rchk"><input type="checkbox" id="c3d" ${REG_CARTE.vue3d ? 'checked' : ''}>Vue 3D (clic droit et glisser pour tourner)</label>`;
}
function fermerCartes() { cartew?.classList.remove('on'); barre?.querySelector('[data-bw="carte"]')?.setAttribute('aria-expanded', 'false'); }
function basculerCartes(b: HTMLElement) {
  if (cartew.classList.contains('on')) { fermerCartes(); return; }
  remplirCartes(); cartew.classList.add('on'); b.setAttribute('aria-expanded', 'true');
  const r = b.getBoundingClientRect();
  cartew.style.top = Math.round(r.bottom + 8) + 'px';
  cartew.style.left = Math.round(Math.max(8, Math.min(r.left, innerWidth - cartew.offsetWidth - 8))) + 'px';
}

export function brancherBarre() {
  barre = document.querySelector('#barre')!;
  cartew = document.createElement('div');
  cartew.id = 'cartew'; cartew.setAttribute('role', 'dialog'); cartew.setAttribute('aria-label', 'Fond de carte');
  document.body.appendChild(cartew);
  barre.addEventListener('click', (e) => {
    const b = (e.target as HTMLElement).closest<HTMLElement>('[data-bw]'); if (!b) return;
    const a = b.dataset.bw;
    if (a === 'radio') {
      if (C.musique === 'mini') { C.miniOuvert = !C.miniOuvert; sauver(); renderBarre(); barre.querySelector<HTMLElement>('[data-bw="radio"]')?.focus(); }
      else { fermerCartes(); basculerPanneau(b); }
    }
    if (a === 'panneau') { fermerCartes(); basculerPanneau(b); }
    if (a === 'joue') jouerArreter();
    if (a === 'prec') stationVoisine(-1);
    if (a === 'suiv') stationVoisine(1);
    if (a === 'carte') { fermerPanneau(); basculerCartes(b); }
  });
  cartew.addEventListener('click', (e) => {
    const b = (e.target as HTMLElement).closest<HTMLElement>('[data-cv]'); if (!b) return;
    choisirCarte(b.dataset.cv as Variante); remplirCartes();
  });
  cartew.addEventListener('change', (e) => { const t = e.target as HTMLInputElement; if (t.id === 'crelief') choisirRelief(t.checked); if (t.id === 'c3d') { choisir3D(t.checked); remplirCartes(); } });
  // Un clic ailleurs ou Échap referme le choix de carte
  document.addEventListener('pointerdown', (e) => {
    const t = e.target as HTMLElement;
    if (cartew.classList.contains('on') && !cartew.contains(t) && !t.closest('[data-bw="carte"]')) fermerCartes();
  });
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape') fermerCartes(); });
  addEventListener('resize', fermerCartes);
  surMusique(majMusique);
  renderBarre();
}

/* ---------- Partie « Barre d'outils » des Réglages ---------- */
export function reglagesBarreHTML() {
  return `<p class="rinfo">Les widgets s'affichent en haut à gauche, dans cet ordre.</p><div class="rbw">${C.widgets.map((w, i) => `<div class="rbwl">
    <label class="rchk"><input type="checkbox" data-bon="${w.id}" ${w.on ? 'checked' : ''}>${w.id === 'musique' ? ICO.radio : ICO.carte}${NOMS[w.id]}</label>
    ${w.id === 'musique' ? `<select data-bmode aria-label="Forme du widget radio" ${w.on ? '' : 'disabled'}><option value="icone" ${C.musique === 'icone' ? 'selected' : ''}>Icône (ouvre le panneau)</option><option value="mini" ${C.musique === 'mini' ? 'selected' : ''}>Mini lecteur dans la barre</option></select>` : '<span></span>'}
    <button class="mini" data-bmv="${i}" data-d="-1" title="Monter" aria-label="Monter ${NOMS[w.id]}" ${i === 0 ? 'disabled' : ''}>${ICO.haut}</button>
    <button class="mini" data-bmv="${i}" data-d="1" title="Descendre" aria-label="Descendre ${NOMS[w.id]}" ${i === C.widgets.length - 1 ? 'disabled' : ''}>${ICO.bas}</button>
  </div>`).join('')}</div>`;
}
export function brancherReglagesBarre(el: HTMLElement) {
  const refaire = () => { sauver(); renderBarre(); el.innerHTML = reglagesBarreHTML(); };
  el.addEventListener('change', (e) => {
    const t = e.target as HTMLInputElement & HTMLSelectElement;
    if (t.dataset.bon) { const w = C.widgets.find((w) => w.id === t.dataset.bon)!; w.on = t.checked; refaire(); }
    if (t.dataset.bmode !== undefined) { C.musique = t.value as Config['musique']; fermerPanneau(); refaire(); }
  });
  el.addEventListener('click', (e) => {
    const b = (e.target as HTMLElement).closest<HTMLElement>('[data-bmv]'); if (!b) return;
    const i = +b.dataset.bmv!, j = i + +b.dataset.d!;
    if (j < 0 || j >= C.widgets.length) return;
    [C.widgets[i], C.widgets[j]] = [C.widgets[j], C.widgets[i]];
    refaire();
    el.querySelector<HTMLElement>(`[data-bmv="${j}"][data-d="${b.dataset.d}"]:not(:disabled), [data-bmv="${j}"]`)?.focus();
  });
}
