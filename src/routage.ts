// Itinéraires sur le vrai réseau routier (OpenStreetMap), calculés dans le navigateur.
// Un seul calcul (Dijkstra) depuis le lieu d'intervention donne le temps de trajet
// de tous les véhicules ; on le garde en cache.
import type { LngLat } from './data/lieux';

/** Vitesse des véhicules d'urgence par classe de route, en m/s. */
const VITESSE = [100, 70, 60, 55, 50, 40, 20, 15].map((k) => k / 3.6);
/** Vitesse hors des grands axes (entre l'adresse et l'axe le plus proche), m/s. */
const HORS = 30 / 3.6;
const COS = Math.cos((46.2 * Math.PI) / 180);
const m = (a: LngLat, b: LngLat) => Math.hypot((a[0] - b[0]) * COS, a[1] - b[1]) * 111200;

let V: Float64Array | null = null; // lon, lat
let off: Int32Array, nb: Int32Array, ed: Int32Array, w: Float64Array; // CSR : voisins, tronçon, poids (s)
let E: { a: number; b: number; pts: number[] }[] = [];
const grille = new Map<string, number[]>();
const CELL = 0.004;

export const reseauPret = () => V !== null;

export async function chargerReseau(base: string) {
  try {
    const r = await fetch(base + 'data/routes.json');
    if (!r.ok) return;
    const d = await r.json();
    const n = d.v.length / 2;
    V = new Float64Array(d.v.length);
    for (let i = 0; i < d.v.length; i++) V[i] = d.v[i] / 1e5;
    const deg = new Int32Array(n + 1);
    for (const [a, b] of d.e) { deg[a]++; deg[b]++; }
    off = new Int32Array(n + 1);
    for (let i = 0; i < n; i++) off[i + 1] = off[i] + deg[i];
    const pos = off.slice(0, n);
    nb = new Int32Array(off[n]); ed = new Int32Array(off[n]); w = new Float64Array(off[n]);
    E = d.e.map(([a, b, len, cls, pts]: [number, number, number, number, number[]], i: number) => {
      const t = len / VITESSE[cls];
      nb[pos[a]] = b; ed[pos[a]] = i; w[pos[a]++] = t;
      nb[pos[b]] = a; ed[pos[b]] = i; w[pos[b]++] = t;
      return { a, b, pts: pts.map((v) => v / 1e5) };
    });
    for (let i = 0; i < n; i++) {
      const k = Math.floor(V[2 * i] / CELL) + ':' + Math.floor(V[2 * i + 1] / CELL);
      if (!grille.has(k)) grille.set(k, []);
      grille.get(k)!.push(i);
    }
  } catch (e) {
    console.warn('Réseau routier indisponible, trajets à vol d\'oiseau', e);
    V = null;
  }
}

const coord = (i: number): LngLat => [V![2 * i], V![2 * i + 1]];

function plusProche(p: LngLat): number {
  const cx = Math.floor(p[0] / CELL), cy = Math.floor(p[1] / CELL);
  let best = -1, bd = Infinity;
  for (let r = 1; r <= 4 && best < 0; r++) {
    for (let dx = -r; dx <= r; dx++) for (let dy = -r; dy <= r; dy++) {
      for (const i of grille.get(cx + dx + ':' + (cy + dy)) || []) { const d = m(p, coord(i)); if (d < bd) { bd = d; best = i; } }
    }
  }
  return best;
}

/** Arbre des plus courts chemins vers une cible. */
interface Arbre { cible: number; t: Float64Array; prev: Int32Array; prevE: Int32Array }
const cache = new Map<string, Arbre>();
function arbre(to: LngLat): Arbre {
  const key = to[0].toFixed(5) + ',' + to[1].toFixed(5);
  const c = cache.get(key); if (c) return c;
  const n = V!.length / 2, cible = plusProche(to);
  const t = new Float64Array(n).fill(Infinity), prev = new Int32Array(n).fill(-1), prevE = new Int32Array(n).fill(-1);
  // Tas binaire
  const hv = new Int32Array(off[n] + 1), hk = new Float64Array(off[n] + 1); let hn = 0;
  const push = (v: number, k: number) => { let i = hn++; while (i > 0) { const p = (i - 1) >> 1; if (hk[p] <= k) break; hv[i] = hv[p]; hk[i] = hk[p]; i = p; } hv[i] = v; hk[i] = k; };
  const pop = () => { const v = hv[0]; const lv = hv[--hn], lk = hk[hn]; let i = 0; for (;;) { let c = 2 * i + 1; if (c >= hn) break; if (c + 1 < hn && hk[c + 1] < hk[c]) c++; if (hk[c] >= lk) break; hv[i] = hv[c]; hk[i] = hk[c]; i = c; } hv[i] = lv; hk[i] = lk; return v; };
  t[cible] = 0; push(cible, 0);
  while (hn) {
    const k0 = hk[0], v = pop();
    if (k0 > t[v]) continue;
    for (let j = off[v]; j < off[v + 1]; j++) {
      const u = nb[j], nt = k0 + w[j];
      if (nt < t[u]) { t[u] = nt; prev[u] = v; prevE[u] = ed[j]; push(u, nt); }
    }
  }
  const a = { cible, t, prev, prevE };
  if (cache.size > 40) cache.delete(cache.keys().next().value!);
  cache.set(key, a);
  return a;
}

/** Temps de trajet en secondes par la route, ou null si le réseau n'est pas chargé. */
export function tempsRoute(from: LngLat, to: LngLat): number | null {
  if (!V) return null;
  const A = arbre(to), s = plusProche(from);
  if (s < 0 || !isFinite(A.t[s])) return null;
  return A.t[s] + (m(from, coord(s)) + m(to, coord(A.cible))) / HORS;
}

export interface Trajet { pts: LngLat[]; cum: number[]; total: number }

/** Itinéraire détaillé (pour animer le véhicule le long des rues). */
export function trajet(from: LngLat, to: LngLat): Trajet {
  const pts: LngLat[] = [from];
  if (V) {
    const A = arbre(to);
    let v = plusProche(from);
    if (v >= 0 && isFinite(A.t[v])) {
      pts.push(coord(v));
      while (v !== A.cible && A.prev[v] >= 0) {
        const e = E[A.prevE[v]], nx = A.prev[v];
        const inter: LngLat[] = [];
        for (let k = 0; k < e.pts.length; k += 2) inter.push([e.pts[k], e.pts[k + 1]]);
        if (e.a !== v) inter.reverse();
        pts.push(...inter, coord(nx));
        v = nx;
      }
    }
  }
  pts.push(to);
  const cum = [0];
  for (let i = 1; i < pts.length; i++) cum.push(cum[i - 1] + m(pts[i - 1], pts[i]));
  return { pts, cum, total: cum[cum.length - 1] || 1 };
}

/** Position après avoir parcouru la fraction f du trajet. */
export function surTrajet(T: Trajet, f: number): LngLat {
  const d = Math.max(0, Math.min(1, f)) * T.total;
  let lo = 0, hi = T.cum.length - 1;
  while (lo < hi - 1) { const mid = (lo + hi) >> 1; if (T.cum[mid] <= d) lo = mid; else hi = mid; }
  const seg = T.cum[hi] - T.cum[lo] || 1, k = (d - T.cum[lo]) / seg;
  const a = T.pts[lo], b = T.pts[hi];
  return [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k];
}
