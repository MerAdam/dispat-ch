// Ambiance du service : heure, météo et gros événements. Ils changent le rythme et le type des appels.
import type { LngLat } from './lieux';

export interface Meteo { id: string; nom: string; rythme: number; boost: Record<string, number> }
export const METEOS: Meteo[] = [
  { id: 'clair', nom: 'Dégagé', rythme: 1, boost: { brous: 1.3, volar: 1.2 } },
  { id: 'pluie', nom: 'Pluie', rythme: 1.15, boost: { inc: 2.2, avp: 2, accm: 2.2, hydro: 1.8, inond: 1.8, chute: 1.3, brous: 0.2 } },
  { id: 'orage', nom: 'Orageux', rythme: 1.35, boost: { arbre: 4, inond: 3.5, alarm: 2.5, asc: 1.8, inc: 1.6, accm: 1.6, brous: 0.2, f_app: 1.3 } },
  { id: 'neige', nom: 'Neige', rythme: 1.2, boost: { chute: 2.5, accm: 2.5, inc: 2, avp: 1.8, arbre: 1.8, plaie: 1.4, brous: 0, intox: 1.4 } },
  { id: 'canicule', nom: 'Canicule', rythme: 1.15, boost: { mal: 2.5, resp: 2, brous: 3.5, f_veh: 1.6, anim: 1.5, conv: 1.4, tap: 1.4 } },
  { id: 'brouillard', nom: 'Brouillard', rythme: 1, boost: { inc: 1.8, accm: 1.8, avp: 1.8, ctr: 2.5 } },
];
/** Rythme des appels et motifs fréquents selon l'heure. */
export function heureBoost(h: number): { rythme: number; boost: Record<string, number> } {
  if (h < 6) return { rythme: 0.6, boost: { tap: 3, ivre: 3, bag: 2.5, camb: 2, f_pou: 2, f_veh: 1.6, intox: 2, viod: 1.6, disp: 0.4, chute: 0.6, volar: 0.6, n144: 0.5 } };
  if (h < 9) return { rythme: 0.9, boost: { accm: 1.8, inc: 1.5, avp: 1.4, tap: 0.2, ivre: 0.4, bag: 0.4 } };
  if (h < 17) return { rythme: 1, boost: { chute: 1.4, disp: 1.4, volar: 1.4, alarm: 1.4, tap: 0.2, ivre: 0.5, bag: 0.5 } };
  if (h < 20) return { rythme: 1.2, boost: { accm: 1.8, inc: 1.5, avp: 1.5, volar: 1.3, f_app: 1.3, tap: 0.4 } };
  return { rythme: 1, boost: { tap: 2.2, ivre: 2, bag: 2, viod: 1.5, f_app: 1.3, intox: 1.5, disp: 0.6 } };
}
export interface Evenement { id: string; nom: string; annonce: string; p: LngLat; rayon: number; rythme: number; duree: number; boost: Record<string, number> }
export const EVENEMENTS: Evenement[] = [
  { id: 'fetes', nom: 'Fêtes de Genève', annonce: 'Feux d\'artifice ce soir sur la rade, des dizaines de milliers de personnes au bord du lac.', p: [6.1505, 46.2075], rayon: 1200, rythme: 2.6, duree: 50,
    boost: { ivre: 5, bag: 5, mal: 4, intox: 4, plaie: 3, volar: 4, disp: 4, f_pou: 3, n117: 2, tap: 2 } },
  { id: 'match', nom: 'Match au Stade de Genève', annonce: 'Fin de match au Stade de Genève, 25 000 supporters sortent en même temps.', p: [6.1183, 46.1775], rayon: 1400, rythme: 2.3, duree: 40,
    boost: { bag: 6, ivre: 5, accm: 3, mal: 3, volar: 3, plaie: 2.5, f_pou: 2, agrt: 3 } },
  { id: 'bouchon', nom: 'Bouchon au tunnel de Vernier', annonce: 'Accident au tunnel de Vernier : bouchon monstre sur l\'autoroute et les routes autour.', p: [6.0995, 46.2125], rayon: 2500, rythme: 2, duree: 45,
    boost: { inc: 4, accm: 5, avp: 3, mal: 3, ctr: 4, f_veh: 2.5, hydro: 2 } },
];
