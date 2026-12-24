// État de la page de gestion : le contenu d'origine, le brouillon de Pablo et ce que donne l'ensemble.
import { contenuVide, effectif, estSuppr, nettoyer, CLE_BROUILLON, type Contenu, type Effectif } from '../contenu';
import type { Poste } from '../data/regles';

export type Genre = 'types' | 'bases' | 'motifs' | 'appels';
type Val<G extends Genre> = Effectif[G][string];
export let O: Effectif;
/** `base` = numéro de la version publiée dont part le brouillon (0 = contenu d'origine). */
export const D = { donnees: contenuVide(), base: 0 };
export const V = {
  section: 'moyens' as 'moyens' | 'motifs' | 'appels', p: (localStorage.getItem('dispatch.gestion.poste') as Poste) || ('118' as Poste),
};
/** Dernière version en ligne : null = pas encore lue ou serveur injoignable. */
export const LIGNE = { id: null as number | null, donnees: contenuVide() as Contenu };

/** Texte comparable d'une valeur (l'ordre des clés ne compte pas). */
export const canon = (x: unknown): string => JSON.stringify(x, (_k, v) => (v && typeof v === 'object' && !Array.isArray(v) ? Object.fromEntries(Object.entries(v).sort(([a], [b]) => (a < b ? -1 : 1))) : v));
export const copie = <T,>(x: T): T => JSON.parse(JSON.stringify(x));

let eff: Effectif | null = null;
export const E = (): Effectif => (eff ||= effectif(O, D.donnees));
const abonnes: (() => void)[] = [];
export const surChange = (f: () => void) => abonnes.push(f);

export function initEtat(o: Effectif) {
  O = o;
  try { const b = JSON.parse(localStorage.getItem(CLE_BROUILLON) || 'null'); if (b?.donnees) { D.donnees = nettoyer(b.donnees); D.base = +b.base || 0; } } catch { /* brouillon illisible */ }
}
export const contenuDe = contenuVide;
export const brouillonExiste = () => !!localStorage.getItem(CLE_BROUILLON);
export const STOCK = { plein: false };
function enregistrer() {
  eff = null;
  try { localStorage.setItem(CLE_BROUILLON, JSON.stringify(D)); STOCK.plein = false; } catch { STOCK.plein = true; }
  abonnes.forEach((f) => f());
}
/* Annuler : une étape par modification (la frappe dans un même champ compte pour une seule). */
const pile: string[] = []; let dernier = '', quand = 0;
function etape(cle: string) {
  if (cle !== dernier || Date.now() - quand > 1500) { pile.push(JSON.stringify(D)); if (pile.length > 60) pile.shift(); }
  dernier = cle; quand = Date.now();
}
export const peutAnnuler = () => pile.length > 0;
export function annuler() { const x = pile.pop(); if (!x) return; Object.assign(D, JSON.parse(x)); dernier = ''; enregistrer(); }

export function mettre<G extends Genre>(g: G, id: string, v: Val<G>, champ = '') {
  etape(g + id + (champ || Math.random()));
  const T = D.donnees[g] as Record<string, unknown>, orig = O[g][id];
  if (orig && canon(orig) === canon(v)) delete T[id]; else T[id] = v;
  enregistrer();
}
export function supprimer(g: Genre, id: string) {
  etape('suppr' + id);
  const T = D.donnees[g] as Record<string, unknown>;
  if (O[g][id]) T[id] = { del: true }; else delete T[id];
  enregistrer();
}
/** Remet la version d'origine (annule modification ou suppression). */
export function retablir(g: Genre, id: string) { etape('retab' + id); delete (D.donnees[g] as Record<string, unknown>)[id]; enregistrer(); }
export function remplacerTout(c: unknown, base: number) { etape('tout'); D.donnees = nettoyer(c); D.base = base; enregistrer(); }
/** Après une publication : le brouillon est la version en ligne. */
export function publieComme(c: Contenu, id: number) { D.donnees = c; D.base = id; LIGNE.id = id; LIGNE.donnees = copie(c); enregistrer(); }

export type Statut = '' | 'modifié' | 'nouveau' | 'supprimé';
export function statut(g: Genre, id: string): Statut { const x = (D.donnees[g] as Record<string, unknown>)[id]; return !x ? '' : estSuppr(x) ? 'supprimé' : O[g][id] ? 'modifié' : 'nouveau'; }
/** Nombre de différences avec la version en ligne. */
export function differences(): Record<Genre, number> {
  const n = (g: Genre) => { const a = D.donnees[g] as Record<string, unknown>, b = LIGNE.donnees[g] as Record<string, unknown>; return [...new Set([...Object.keys(a), ...Object.keys(b)])].filter((k) => canon(a[k]) !== canon(b[k])).length; };
  return { types: n('types'), bases: n('bases'), motifs: n('motifs'), appels: n('appels') };
}
export const nouvelId = () => 'n' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);

/* ---------- Petits outils d'affichage ---------- */
export const esc = (s: unknown) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!);
export const $ = <T extends HTMLElement = HTMLElement>(s: string) => document.querySelector<T>(s)!;
export const plat = (s: string) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
export const badge = (s: Statut) => (s ? `<span class="bdg ${s === 'supprimé' ? 'sup' : s === 'nouveau' ? 'neuf' : 'mod'}">${s}</span>` : '');
/** Compteur − n + ; `a` = action, `v` = valeur transmise. */
export const compteur = (a: string, v: string, n: number, nom: string) => `<span class="cpt${n ? ' on' : ''}"><button data-a="${a}" data-v="${esc(v)}" data-n="-1" aria-label="Un de moins : ${esc(nom)}" ${n ? '' : 'disabled'}>−</button><b>${n}</b><button data-a="${a}" data-v="${esc(v)}" data-n="1" aria-label="Un de plus : ${esc(nom)}">+</button></span>`;
export const ajuster = (r: Record<string, number>, k: string, d: number, max = 30) => { const n = Math.min(max, Math.max(0, (r[k] || 0) + d)); if (n) r[k] = n; else delete r[k]; };
export const options = (L: [string, string][], v: string) => L.map(([k, t]) => `<option value="${esc(k)}" ${k === v ? 'selected' : ''}>${esc(t)}</option>`).join('');
/** Écrit une valeur dans un objet à partir d'un chemin « a.quoi.1 ». */
export function ecrire(o: object, chemin: string, v: unknown) { const k = chemin.split('.'); let x = o as Record<string, unknown>; while (k.length > 1) x = x[k.shift()!] as Record<string, unknown>; x[k[0]] = v; }
/** Valeur d'un champ de formulaire (nombre, case ou texte). */
export const valeurChamp = (t: HTMLInputElement) => (t.type === 'checkbox' ? t.checked : t.type === 'number' ? (isFinite(t.valueAsNumber) ? Math.max(+t.min || 0, Math.min(+t.max || 1e6, t.valueAsNumber)) : +t.min || 0) : t.value.replace(/[<>]/g, ''));
let minuteur = 0;
export function dire(t: string) { const e = $('#toast'); e.textContent = t; e.className = 'on'; clearTimeout(minuteur); minuteur = window.setTimeout(() => (e.className = ''), 3500); }
export async function copier(t: string, ok = 'Copié.') { try { await navigator.clipboard.writeText(t); dire(ok); } catch { dire('Copie impossible : sélectionne le texte et copie-le à la main.'); } }
/** Section affichée : ce que main.ts attend de chacune. */
export interface Section { rendre: () => void; clic: (a: string, d: DOMStringMap, b: HTMLElement) => void; champ?: (t: HTMLInputElement, fini: boolean) => void }
