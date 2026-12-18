// Données géographiques réelles de Genève (OpenStreetMap), chargées au démarrage.
import type { Poste, Pool, Lieu, LieuX } from './regles';

export type LngLat = [number, number];

export interface Adresse {
  i: number;
  rue: string;
  num: string;
  commune: string;
  p: LngLat;
  rural: boolean;
  /** Lieu spécial (autoroute) sans numéro. */
  hw?: boolean;
  /** Ce qu'il y a autour (bits, voir le script de données). */
  f: number;
  /** Cours d'eau le plus proche. */
  eau?: string;
}
const BIT: Record<Lieu, number> = { eau: 1, bar: 2, magasin: 4, arret: 8, parking: 16, axe: 32 };
export const fmtA = (a: Adresse) => (a.num ? `${a.rue} ${a.num}, ${a.commune}` : `${a.rue}, ${a.commune}`);

export interface Station {
  osm: string;
  kind: 'feu' | 'amb' | 'police' | 'hopital';
  name: string;
  operator: string;
  street: string;
  lon: number;
  lat: number;
  commune: string | null;
}

export interface Base {
  id: string;
  name: string;
  po: Poste;
  p: LngLat;
  ts: string[];
  /** Lettre affichée sur la carte. */
  lettre: string;
}

/** Communes à dominante rurale (feux de champs, accès difficiles). */
const RURALES = new Set([
  'Aire-la-Ville', 'Anières', 'Avully', 'Avusy', 'Bardonnex', 'Cartigny', 'Céligny', 'Chancy', 'Choulex',
  'Collex-Bossy', 'Corsier', 'Dardagny', 'Genthod', 'Gy', 'Hermance', 'Jussy', 'Laconnex', 'Meinier',
  'Perly-Certoux', 'Presinge', 'Puplinge', 'Russin', 'Satigny', 'Soral', 'Troinex', 'Vandœuvres', 'Bellevue',
]);

export const norm = (s: string) => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[-'’]/g, ' ');

export interface Rue { i: number; nom: string; commune: string; key: string; adr: Adresse[] }

export const G = {
  adresses: [] as Adresse[],
  rues: [] as Rue[],
  stations: [] as Station[],
  hw: [] as Adresse[],
  arrets: [] as { nom: string; tram: boolean; addr: Adresse }[],
  source: '',
};

export async function chargerLieux(base: string) {
  const [a, s] = await Promise.all([
    fetch(base + 'data/adresses.json').then((r) => r.json()),
    fetch(base + 'data/stations.json').then((r) => r.json()),
  ]);
  const communes: string[] = (a.communes as string[]).map((c) => c.replace(/ \(GE\)$/, ''));
  G.rues = (a.streets as [string, number][]).map(([nom, c], i) => ({ i, nom, commune: communes[c], key: norm(nom + ' ' + communes[c]), adr: [] }));
  const eaux: string[] = a.eaux || [];
  G.adresses = (a.addr as [number, string, number, number, number?, number?][]).map(([si, num, lo, la, f, e], i) => {
    const r = G.rues[si];
    const ad: Adresse = { i, rue: r.nom, num, commune: r.commune, p: [lo / 1e5, la / 1e5], rural: RURALES.has(r.commune), f: f || 0, eau: e != null ? eaux[e] : undefined };
    r.adr.push(ad);
    return ad;
  });
  const numVal = (n: string) => parseInt(n, 10) || 0;
  G.rues.forEach((r) => r.adr.sort((x, y) => numVal(x.num) - numVal(y.num) || x.num.localeCompare(y.num)));
  G.stations = s.stations;
  // Lieux d'autoroute : une jonction = une adresse spéciale
  const seen = new Set<string>();
  for (const j of s.jonctions || []) {
    if (seen.has(j.name)) continue;
    seen.add(j.name);
    const ad: Adresse = { i: G.adresses.length, rue: `Autoroute, jonction de ${j.name.replace(/^(Echangeur|Jonction) d[eu] /i, '')}`, num: '', commune: j.commune || 'Genève', p: [j.lon, j.lat], rural: false, hw: true, f: 32 };
    G.adresses.push(ad);
    G.hw.push(ad);
    const r: Rue = { i: G.rues.length, nom: ad.rue, commune: ad.commune, key: norm(ad.rue + ' ' + ad.commune), adr: [ad] };
    G.rues.push(r);
  }
  // Arrêts TPG nommés : pas cherchables comme adresse ; on garde l'adresse réelle la plus proche
  // (l'appelant donne le nom de l'arrêt, le régulateur doit demander l'adresse exacte)
  for (const ar of s.arrets || []) {
    const ad = adressePlusProche([ar.lon, ar.lat]);
    if (ad) G.arrets.push({ nom: ar.name, tram: !!ar.tram, addr: ad });
  }
  G.source = a.meta?.date || '';
}

/** Tire une adresse au hasard pour un appel, cohérente avec le scénario (pondérée par la densité). */
export function adresseAuHasard(pool: Pool, lieu?: Lieu): Adresse {
  if (pool === 'hw' && G.hw.length) return G.hw[Math.floor(Math.random() * G.hw.length)];
  const bit = lieu ? BIT[lieu] : 0;
  for (const exige of [true, false]) {
    for (let k = 0; k < 3000; k++) {
      const a = G.adresses[Math.floor(Math.random() * G.adresses.length)];
      if (a.hw) continue;
      if (pool === 'r' && !a.rural) continue;
      if (pool === 'u' && a.rural && lieu !== 'eau') continue;
      if (exige && bit && !(a.f & bit)) continue;
      return a;
    }
  }
  return G.adresses[0];
}
export const lieuX = (a: Adresse): LieuX => ({ eau: a.eau ? (/^(le|la|les|l')/i.test(a.eau) ? a.eau.replace(/^Le /, 'le ').replace(/^La /, 'la ').replace(/^L'/, "l'") : a.eau) : undefined });

/** Un arrêt TPG pour un appel de chauffeur (à défaut, une adresse près d'un arrêt). */
export function arretAuHasard(tram = false): { nom: string; tram: boolean; addr: Adresse } {
  const L = tram ? G.arrets.filter((a) => a.tram) : G.arrets;
  if (L.length) return L[Math.floor(Math.random() * L.length)];
  if (G.arrets.length) return G.arrets[Math.floor(Math.random() * G.arrets.length)];
  const a = adresseAuHasard('u', 'arret');
  return { nom: a.rue, tram: false, addr: a };
}
/** L'adresse numérotée la plus proche d'un point (à moins de 250 m). */
function adressePlusProche(p: LngLat): Adresse | null {
  const cos = Math.cos((p[1] * Math.PI) / 180);
  let best: Adresse | null = null, bd = 250;
  for (const a of G.adresses) {
    if (a.hw || !a.num) continue;
    const dx = Math.abs(a.p[0] - p[0]) * cos * 111200; if (dx > bd) continue;
    const d = Math.hypot(dx, (a.p[1] - p[1]) * 111200);
    if (d < bd) { bd = d; best = a; }
  }
  return best;
}
/** L'arrêt TPG le plus proche d'un point (à moins de `m` mètres), pour un appelant qui se repère à l'arrêt. */
export function arretProche(p: LngLat, m = 200): string | null {
  const cos = Math.cos((p[1] * Math.PI) / 180);
  let best: string | null = null, bd = m;
  for (const a of G.arrets) { const d = Math.hypot((a.addr.p[0] - p[0]) * cos, a.addr.p[1] - p[1]) * 111200; if (d < bd) { bd = d; best = a.nom; } }
  return best;
}
/** Une autre adresse à moins de `m` mètres (pour un deuxième appelant). */
export function adresseProche(p: LngLat, m: number, sauf?: Adresse, min = 60): Adresse | null {
  const cos = Math.cos((p[1] * Math.PI) / 180);
  const L = G.adresses.filter((a) => { if (a.hw || a === sauf || !a.num) return false; const d = Math.hypot((a.p[0] - p[0]) * cos, a.p[1] - p[1]) * 111200; return d < m && d > min; });
  return L.length ? L[Math.floor(Math.random() * L.length)] : null;
}

/**
 * Recherche d'adresse façon centrale : « lausanne 45 », « rue de lausanne 45 genève »…
 * Sans numéro, propose des rues ; avec numéro, propose des adresses.
 */
/** Abréviations courantes des noms de rues. */
const ABR: Record<string, string> = {
  bd: 'boulevard', bld: 'boulevard', boul: 'boulevard', rte: 'route', rt: 'route', av: 'avenue', ave: 'avenue', ch: 'chemin', chem: 'chemin',
  pl: 'place', r: 'rue', q: 'quai', imp: 'impasse', prom: 'promenade', sq: 'square', st: 'saint', ste: 'sainte', pt: 'pont', all: 'allee', crt: 'carrefour', esp: 'esplanade',
};
let VOCAB: string[] | null = null;
/** Distance d'édition (fautes de frappe : lettre en trop, en moins, changée ou inversée). */
function dist(a: string, b: string) {
  const m = a.length, n = b.length, d: number[][] = Array.from({ length: m + 1 }, (_, i) => [i, ...Array(n).fill(0)]);
  for (let j = 1; j <= n; j++) d[0][j] = j;
  for (let i = 1; i <= m; i++) for (let j = 1; j <= n; j++) {
    d[i][j] = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
    if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) d[i][j] = Math.min(d[i][j], d[i - 2][j - 2] + 1);
  }
  return d[m][n];
}
/** Mot de rue le plus proche d'un mot mal tapé (ou de son début, si on est en train de taper). */
function corriger(m: string): string {
  if (m.length < 4 || G.rues.some((r) => r.key.includes(m))) return m;
  if (!VOCAB) VOCAB = [...new Set(G.rues.flatMap((r) => r.key.split(' ')).filter((w) => w.length >= 3))];
  const max = m.length <= 5 ? 1 : 2;
  let best = m, bd = max + 1;
  for (const w of VOCAB) {
    if (Math.abs(w.length - m.length) > max && w.length < m.length) continue;
    const d = Math.min(dist(m, w), w.length > m.length ? dist(m, w.slice(0, m.length)) + 0.5 : 99);
    if (d < bd) { bd = d; best = w.length > m.length && d !== dist(m, w) ? w.slice(0, m.length) : w; }
  }
  return best;
}
export function chercher(txt: string): { rues: Rue[]; adresses: Adresse[] } {
  const v = norm(txt.trim());
  if (v.length < 2) return { rues: [], adresses: [] };
  const toks = v.split(/[\s,.]+/).filter(Boolean).map((t) => ABR[t] || t);
  const num = toks.find((t) => /^\d+[a-z]?$/.test(t));
  const mots = toks.filter((t) => t !== num).map(corriger);
  if (!mots.length) return { rues: [], adresses: [] };
  const rues = G.rues.filter((r) => mots.every((m) => r.key.includes(m)));
  // Les rues qui commencent par le texte tapé d'abord
  const debut = mots.join(' ');
  rues.sort((a, b) => +!a.key.includes(debut) - +!b.key.includes(debut) || a.nom.length - b.nom.length);
  if (!num) return { rues: rues.slice(0, 8), adresses: [] };
  const adresses: Adresse[] = [];
  for (const r of rues) {
    for (const a of r.adr) if (norm(a.num) === num) adresses.push(a);
    if (adresses.length >= 8) break;
  }
  if (!adresses.length) for (const r of rues) {
    for (const a of r.adr) if (norm(a.num).startsWith(num)) adresses.push(a);
    if (adresses.length >= 8) break;
  }
  return { rues: adresses.length ? [] : rues.slice(0, 5), adresses: adresses.slice(0, 8) };
}
