// Réglages du joueur (son, voix), gardés dans le navigateur.
import { SONS, CHOIX_SONS, REG_SONS, jouerSon } from './sons';
import { REG_VOIX } from './son';
import { VARIANTES, type Variante } from './style-carte';

const CLE = 'dispatch.reglages';
interface Reglages { sons: number; voix: number; off: Record<string, boolean>; choix: Record<string, string>; carte: Variante; relief: boolean; vue3d: boolean }
const R: Reglages = { sons: 80, voix: 100, off: {}, choix: {}, carte: 'nuit', relief: true, vue3d: false, ...JSON.parse(localStorage.getItem(CLE) || '{}') };
const sauver = () => localStorage.setItem(CLE, JSON.stringify(R));
/** Noms courts des catégories, dans l'ordre affiché. */
const CATS: [string, string][] = [['appel', 'Appel entrant'], ['partenaire', 'Appel à un partenaire (tonalité)'], ['radio', 'Message radio d\'une équipe'], ['urgent', 'Message radio urgent'], ['cta', 'Message radio de la centrale']];

/** Fond de carte choisi (lu par la carte au démarrage). */
export const REG_CARTE = { variante: R.carte, relief: R.relief, vue3d: R.vue3d };
let surCarte = () => {};
export const onCarte = (f: () => void) => { surCarte = f; };
export function reglagesCarteHTML() {
  return `<div class="rvar">${VARIANTES.map(([id, nom, desc]) => `<label class="${R.carte === id ? 'on' : ''}"><input type="radio" name="rcarte" value="${id}" ${R.carte === id ? 'checked' : ''}><img src="${import.meta.env.BASE_URL}cartes/${id}.jpg" alt="" width="150" height="100"><b>${nom}</b><small>${desc}</small></label>`).join('')}</div>
  <label class="rchk"><input type="checkbox" id="rrelief" ${R.relief ? 'checked' : ''}>Bâtiments en relief (vus de près)</label>
  <label class="rchk"><input type="checkbox" id="r3d" ${R.vue3d ? 'checked' : ''}>Vue 3D : carte inclinée, clic droit et glisser pour tourner</label>`;
}
/** Change le fond de carte depuis la barre d'outils (même effet que dans les Réglages). */
export function choisirCarte(v: Variante) { R.carte = v; appliquerReglages(); sauver(); surCarte(); }
export function choisirRelief(b: boolean) { R.relief = b; appliquerReglages(); sauver(); surCarte(); }
let sur3D = () => {};
export const on3D = (f: () => void) => { sur3D = f; };
/** Vue 3D : la carte s'incline ; les bâtiments en relief vont avec. */
export function choisir3D(b: boolean) {
  R.vue3d = b; const reliefAvant = R.relief; if (b) R.relief = true;
  appliquerReglages(); sauver(); if (R.relief !== reliefAvant) surCarte(); sur3D();
}
export function appliquerReglages() {
  REG_CARTE.variante = R.carte; REG_CARTE.relief = R.relief; REG_CARTE.vue3d = R.vue3d;
  REG_SONS.vol = R.sons / 100; REG_SONS.off = R.off;
  for (const [c, id] of Object.entries(R.choix)) if (SONS[c]?.liste.some((s) => s.id === id)) CHOIX_SONS[c] = id;
  REG_VOIX.vol = R.voix / 100;
}
const esc = (t: string) => t.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]!);
/** Contenu de la partie « Sons » de la fenêtre des réglages. */
export function reglagesSonsHTML() {
  return `<label class="rg"><span>Volume des sons</span><input type="range" id="rvs" min="0" max="100" value="${R.sons}"><b>${R.sons} %</b></label>
  <div class="rcats">${CATS.map(([c, nom]) => `<div class="rcat"><label class="rchk"><input type="checkbox" data-rc="${c}" ${R.off[c] ? '' : 'checked'}>${esc(nom)}</label>
    <select data-rs="${c}" ${R.off[c] ? 'disabled' : ''}>${SONS[c].liste.map((s) => `<option value="${s.id}" ${CHOIX_SONS[c] === s.id ? 'selected' : ''}>${esc(s.nom)}</option>`).join('')}</select>
    <button class="mini" data-re="${c}" title="Écouter">▶</button></div>`).join('')}</div>`;
}
export function reglagesVoixHTML() {
  return `<label class="rg"><span>Volume des voix</span><input type="range" id="rvv" min="0" max="100" value="${R.voix}"><b>${R.voix} %</b></label>`;
}
/** Branche les contrôles de la fenêtre (délégation sur la boîte). */
export function brancherReglages(boite: HTMLElement) {
  boite.addEventListener('input', (e) => {
    const t = e.target as HTMLInputElement;
    if (t.id === 'rvs' || t.id === 'rvv') {
      if (t.id === 'rvs') R.sons = +t.value; else R.voix = +t.value;
      (t.nextElementSibling as HTMLElement).textContent = t.value + ' %';
      appliquerReglages(); sauver();
    }
  });
  boite.addEventListener('change', (e) => {
    const t = e.target as HTMLInputElement & HTMLSelectElement;
    if (t.dataset.rc) { R.off[t.dataset.rc] = !t.checked; (boite.querySelector(`[data-rs="${t.dataset.rc}"]`) as HTMLSelectElement).disabled = !t.checked; }
    if (t.dataset.rs) { R.choix[t.dataset.rs] = t.value; jouerSon(t.dataset.rs, t.value, true); }
    if (t.id === 'rvs') jouerSon('radio', CHOIX_SONS.radio, true);
    if (t.id === 'r3d') { choisir3D(t.checked); const r = boite.querySelector<HTMLInputElement>('#rrelief'); if (r) r.checked = R.relief; return; }
    if (t.name === 'rcarte' || t.id === 'rrelief') {
      if (t.name === 'rcarte') { R.carte = t.value as Variante; boite.querySelectorAll('.rvar label').forEach((l) => l.classList.toggle('on', l.contains(t))); }
      else R.relief = t.checked;
      appliquerReglages(); sauver(); surCarte(); return;
    }
    appliquerReglages(); sauver();
  });
  boite.addEventListener('click', (e) => {
    const b = (e.target as HTMLElement).closest<HTMLElement>('[data-re]');
    if (b) jouerSon(b.dataset.re!, CHOIX_SONS[b.dataset.re!], true);
  });
}
