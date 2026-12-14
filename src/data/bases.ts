// Bases des moyens d'intervention, placées sur les vraies casernes et postes
// trouvés dans OpenStreetMap. La dotation en véhicules est simplifiée et fictive.
import type { Poste } from './regles';
import { G, type Base, type Station } from './lieux';

type Regle = [nomOSM: string | RegExp, kind: Station['kind'], po: Poste, ts: string[], nom?: string, lettre?: string];

const REGLES: Regle[] = [
  // 118 : casernes professionnelles
  ['Caserne du Vieux-Billard', 'feu', '118', ['TP', 'TP', 'ECH', 'PR', 'DES', 'CH'], 'Caserne du Vieux-Billard', 'F'],
  ['Caserne des Asters', 'feu', '118', ['TP', 'ECH', 'PR'], 'Caserne des Asters', 'F'],
  ['Caserne de Frontenex', 'feu', '118', ['TP', 'ECH', 'PR', 'DES'], 'Caserne de Frontenex', 'F'],
  ["Centre Régional d'Intervention CRI 201", 'feu', '118', ['TP', 'PR'], 'Centre régional de Bernex', 'F'],
  // 118 : compagnies de volontaires
  [/^Caserne 51 de Vernier/, 'feu', '118', ['VOL', 'VOL'], 'Volontaires Vernier'],
  [/^Service du feu de Meyrin/, 'feu', '118', ['VOL', 'VOL'], 'Volontaires Meyrin'],
  [/Lancy/, 'feu', '118', ['VOL'], 'Volontaires Lancy'],
  [/^Hangar CP 38/, 'feu', '118', ['VOL'], 'Volontaires Onex'],
  [/Plan-les-Ouates/, 'feu', '118', ['VOL'], 'Volontaires Plan-les-Ouates'],
  [/^Sapeurs-Pompiers de Versoix/, 'feu', '118', ['VOL'], 'Volontaires Versoix'],
  [/Chêne-Bougeries/, 'feu', '118', ['VOL'], 'Volontaires Chêne-Bougeries'],
  [/^Caserne de Thônex/, 'feu', '118', ['VOL'], 'Volontaires Thônex'],
  [/^Caserne de Cologny/, 'feu', '118', ['VOL'], 'Volontaires Cologny'],
  [/^Caserne de Choulex/, 'feu', '118', ['VOL'], 'Volontaires Choulex'],
  [/Satigny/, 'feu', '118', ['VOL'], 'Volontaires Satigny'],
  [/Chancy/, 'feu', '118', ['VOL'], 'Volontaires Chancy'],
  [/Avusy/, 'feu', '118', ['VOL'], 'Volontaires Avusy'],
  [/Collex-Bossy/, 'feu', '118', ['VOL'], 'Volontaires Collex-Bossy'],
  [/Céligny/, 'feu', '118', ['VOL'], 'Volontaires Céligny'],
  [/^Service du Feu$/, 'feu', '118', ['VOL'], 'Volontaires Veyrier'],
  [/^Voirie et Service du Feu/, 'feu', '118', ['VOL'], 'Volontaires Troinex'],
  [/CP 1 D 20/, 'feu', '118', ['VOL'], 'Volontaires Ville de Genève, Pâquis'],
  [/CP 2 D 30/, 'feu', '118', ['VOL'], 'Volontaires Ville de Genève, Plainpalais'],
  [/CP 1 D 40/, 'feu', '118', ['VOL'], 'Volontaires Ville de Genève, Servette'],
  // 144 : sanitaire
  ['Hôpitaux universitaires de Genève', 'hopital', '144', ['SMUR', 'SMUR', 'HELI', 'AMB'], 'Hôpital cantonal, urgences', 'S'],
  [/^Genève Team Ambulance/, 'amb', '144', ['AMB', 'AMB'], 'Base ambulances Pâquis', 'S'],
  [/^TCS/, 'amb', '144', ['AMB'], 'Base ambulances Sécheron', 'S'],
  [/^SAG Secours/, 'feu', '144', ['AMB', 'AMB'], 'Base ambulances Carouge', 'S'],
  ['Hôpital de la Tour', 'hopital', '144', ['AMB'], 'Base ambulances Meyrin', 'S'],
  ['Hôpital des Trois-Chêne', 'hopital', '144', ['AMB'], 'Base ambulances Thônex', 'S'],
  ['Hôpital de Bellerive (HUG)', 'hopital', '144', ['AMB'], 'Base ambulances Bellerive', 'S'],
  // 117 : police
  ['Nouvel Hôtel de Police', 'police', '117', ['PAT', 'PAT', 'BRI', 'CHIEN'], 'Hôtel de police', 'P'],
  ['Police des Pâquis', 'police', '117', ['PAT', 'MOTO'], 'Poste des Pâquis', 'P'],
  ['Poste de Police de Rive', 'police', '117', ['PAT'], 'Poste de Rive', 'P'],
  ['Poste de police de la Servette', 'police', '117', ['PAT'], 'Poste de la Servette', 'P'],
  ['Poste de police de Plainpalais', 'police', '117', ['PAT'], 'Poste de Plainpalais', 'P'],
  ['Poste de Blandonnet', 'police', '117', ['PAT'], 'Poste de Blandonnet', 'P'],
  ['Poste de police de Chêne', 'police', '117', ['PAT'], 'Poste de Chêne', 'P'],
  ['Poste de Police de Versoix', 'police', '117', ['PAT'], 'Poste de Versoix', 'P'],
  ['Poste de police', 'police', '117', ['PAT'], 'Poste de Lancy', 'P'],
  ['Brigade de Sécurité Routière', 'police', '117', ['MOTO'], 'Sécurité routière', 'P'],
];

/** Compagnies de volontaires sans nom dans OSM : on les nomme d'après leur commune. */
const SANS_NOM_FEU = ['Le Grand-Saconnex', 'Chêne-Bourg', 'Bellevue', 'Gy', 'Collonge-Bellerive'];

export function construireBases(): Base[] {
  const out: Base[] = [];
  const pris = new Set<string>();
  REGLES.forEach(([n, kind, po, ts, nom, lettre], i) => {
    const s = G.stations.find((s) => !pris.has(s.osm) && s.kind === kind && (typeof n === 'string' ? s.name === n : n.test(s.name)));
    if (!s) { console.warn('Base introuvable dans les données OSM :', n); return; }
    pris.add(s.osm);
    out.push({ id: 'b' + i, name: nom || s.name, po, p: [s.lon, s.lat], ts, lettre: lettre || (po === '118' ? 'V' : po === '144' ? 'S' : 'P') });
  });
  for (const c of SANS_NOM_FEU) {
    const s = G.stations.find((s) => !pris.has(s.osm) && s.kind === 'feu' && !s.name && s.commune === c);
    if (!s) continue;
    pris.add(s.osm);
    out.push({ id: 'v' + out.length, name: 'Volontaires ' + c, po: '118', p: [s.lon, s.lat], ts: ['VOL'], lettre: 'V' });
  }
  return out;
}
