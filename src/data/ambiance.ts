// Ambiance du service : heure, météo et gros événements. Ils changent le rythme et le type des appels.
import type { LngLat } from './lieux';

export interface Meteo { id: string; nom: string; rythme: number; boost: Record<string, number>; /** Température (min, max) en °C, vent (min, max) en km/h, symbole. */ t: [number, number]; v: [number, number]; ico: string; poids: number }
export const METEOS: Meteo[] = [
  { id: 'clair', nom: 'Dégagé', rythme: 1, boost: { brous: 1.3, volar: 1.2 }, t: [8, 26], v: [0, 20], ico: '☀️', poids: 4 },
  { id: 'pluie', nom: 'Pluie', rythme: 1.15, boost: { inc: 2.2, avp: 2, accm: 2.2, hydro: 1.8, inond: 1.8, chute: 1.3, brous: 0.2 }, t: [6, 16], v: [10, 35], ico: '🌧️', poids: 3 },
  { id: 'orage', nom: 'Orageux', rythme: 1.35, boost: { arbre: 4, inond: 3.5, alarm: 2.5, asc: 1.8, inc: 1.6, accm: 1.6, brous: 0.2, f_app: 1.3 }, t: [18, 28], v: [40, 85], ico: '⛈️', poids: 1 },
  { id: 'neige', nom: 'Neige', rythme: 1.2, boost: { chute: 2.5, accm: 2.5, inc: 2, avp: 1.8, arbre: 1.8, plaie: 1.4, brous: 0, intox: 1.4 }, t: [-5, 2], v: [5, 25], ico: '🌨️', poids: 1 },
  { id: 'canicule', nom: 'Canicule', rythme: 1.15, boost: { mal: 2.5, resp: 2, brous: 3.5, f_veh: 1.6, anim: 1.5, conv: 1.4, tap: 1.4 }, t: [31, 37], v: [0, 12], ico: '🥵', poids: 1 },
  { id: 'brouillard', nom: 'Brouillard', rythme: 1, boost: { inc: 1.8, accm: 1.8, avp: 1.8, ctr: 1.5, excv: 0.5 }, t: [0, 9], v: [0, 6], ico: '🌫️', poids: 1 },
];
/** Météo tirée au hasard (le beau temps et la pluie plus souvent). */
export function meteoAuHasard(): Meteo {
  let r = Math.random() * METEOS.reduce((a, m) => a + m.poids, 0);
  for (const m of METEOS) { r -= m.poids; if (r <= 0) return m; }
  return METEOS[0];
}
/** Niveaux de difficulté : multiplicateur du nombre d'appels. */
export const DIFFICULTES: { id: string; nom: string; rythme: number }[] = [
  { id: 'facile', nom: 'Facile', rythme: 0.65 }, { id: 'normal', nom: 'Normal', rythme: 1 }, { id: 'difficile', nom: 'Difficile', rythme: 1.5 },
];
/** Rythme des appels et motifs fréquents selon l'heure. */
export function heureBoost(h: number): { rythme: number; boost: Record<string, number> } {
  if (h < 6) return { rythme: 0.6, boost: { tap: 3, ivre: 3, bag: 2.5, camb: 2, vand: 2, stup: 1.5, excv: 1.5, escr: 0.2, etal: 0.1, f_pou: 2, f_veh: 1.6, intox: 2, viod: 1.6, disp: 0.4, chute: 0.6, volar: 0.6, n144: 0.5 } };
  if (h < 9) return { rythme: 0.9, boost: { accm: 1.8, inc: 1.5, avp: 1.4, tap: 0.2, ivre: 0.4, bag: 0.4 } };
  if (h < 17) return { rythme: 1, boost: { chute: 1.4, disp: 1.4, volar: 1.4, alarm: 1.4, etal: 1.6, escr: 1.6, tap: 0.2, ivre: 0.5, bag: 0.5 } };
  if (h < 20) return { rythme: 1.2, boost: { accm: 1.8, inc: 1.5, avp: 1.5, volar: 1.3, etal: 1.4, fuite: 1.4, f_app: 1.3, tap: 0.4 } };
  return { rythme: 1, boost: { tap: 2.2, ivre: 2, bag: 2, viod: 1.5, f_app: 1.3, intox: 1.5, vand: 1.5, stup: 1.4, etal: 0.6, escr: 0.4, disp: 0.6 } };
}
export interface Evenement { id: string; nom: string; annonce: string; p: LngLat; rayon: number; rythme: number; duree: number; boost: Record<string, number> }
export const EVENEMENTS: Evenement[] = [
  { id: 'fetes', nom: 'Fêtes de Genève', annonce: 'Feux d\'artifice ce soir sur la rade, des dizaines de milliers de personnes au bord du lac.', p: [6.1505, 46.2075], rayon: 1200, rythme: 2.6, duree: 50,
    boost: { ivre: 5, bag: 5, mal: 4, intox: 4, plaie: 3, volar: 4, disp: 4, f_pou: 3, n117: 2, tap: 2, stup: 2, vand: 2 } },
  { id: 'match', nom: 'Match au Stade de Genève', annonce: 'Fin de match au Stade de Genève, 25 000 supporters sortent en même temps.', p: [6.1183, 46.1775], rayon: 1400, rythme: 2.3, duree: 40,
    boost: { bag: 6, ivre: 5, accm: 3, mal: 3, volar: 3, plaie: 2.5, f_pou: 2, agrt: 3, vand: 4 } },
  { id: 'bouchon', nom: 'Bouchon au tunnel de Vernier', annonce: 'Accident au tunnel de Vernier : bouchon monstre sur l\'autoroute et les routes autour.', p: [6.0995, 46.2125], rayon: 2500, rythme: 2, duree: 45,
    boost: { inc: 4, accm: 5, avp: 3, mal: 3, ctr: 1.5, excv: 2, fuite: 2, f_veh: 2.5, hydro: 2 } },
];
