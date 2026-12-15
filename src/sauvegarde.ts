// Ce qui reste d'un service à l'autre : la banque de points et les moyens achetés pour de bon.
import type { Poste } from './data/regles';

export interface Sauvegarde { banque: number; moyens: Record<Poste, Record<string, number>> }
const CLE = 'dispatch.sauvegarde';

function lire(): Sauvegarde {
  const vide: Sauvegarde = { banque: 0, moyens: { '118': {}, '144': {}, '117': {} } };
  try {
    const s = JSON.parse(localStorage.getItem(CLE) || 'null');
    if (s && typeof s.banque === 'number') return { banque: s.banque, moyens: { ...vide.moyens, ...s.moyens } };
  } catch { /* sauvegarde illisible : on repart de zéro */ }
  return vide;
}
export const SAVE = lire();
/** Appelé après chaque sauvegarde locale (le compte en ligne s'y branche). */
export const surSauver: { f?: () => void } = {};
export function sauver() { try { localStorage.setItem(CLE, JSON.stringify(SAVE)); } catch { /* navigateur privé */ } surSauver.f?.(); }
/** Remplace la progression (au chargement d'un compte ou à la déconnexion). */
export function remplacer(s: Partial<Sauvegarde>) {
  SAVE.banque = typeof s.banque === 'number' ? s.banque : 0;
  SAVE.moyens = { '118': {}, '144': {}, '117': {}, ...(s.moyens || {}) };
  try { localStorage.setItem(CLE, JSON.stringify(SAVE)); } catch { /* navigateur privé */ }
}
/** Valeur d'une progression (banque + moyens achetés), pour garder la meilleure lors de la première liaison. */
export function valeur(s: Sauvegarde) {
  let v = s.banque;
  for (const p of Object.keys(PERMANENTS) as Poste[]) for (const [t, prix] of PERMANENTS[p]) v += (s.moyens?.[p]?.[t] || 0) * prix;
  return v;
}

/** Moyens permanents : [type, prix en points de banque, nombre maximum]. */
export const PERMANENTS: Record<Poste, [string, number, number][]> = {
  '118': [['TP', 900, 5], ['ECH', 1200, 2], ['DES', 800, 2], ['VOL', 400, 4], ['CH', 700, 1]],
  '144': [['AMB', 600, 8], ['SMUR', 900, 3], ['HELI', 2500, 1]],
  '117': [['PAT', 500, 10], ['CHIEN', 600, 3], ['MOTO', 400, 4], ['BRI', 1500, 1], ['PM', 350, 6]],
};
export function acheterPermanent(p: Poste, t: string): boolean {
  const x = PERMANENTS[p].find(([k]) => k === t); if (!x) return false;
  const n = SAVE.moyens[p][t] || 0;
  if (SAVE.banque < x[1] || n >= x[2]) return false;
  SAVE.banque -= x[1]; SAVE.moyens[p][t] = n + 1; sauver();
  return true;
}
