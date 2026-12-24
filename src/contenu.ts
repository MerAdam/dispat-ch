// Contenu du jeu modifiable sans toucher au code : postes et moyens, motifs, appels.
// Le jeu garde son contenu d'origine (src/data) ; la page de gestion n'enregistre que ce qui change.
// Ordre de chargement : version publiée dans Supabase, sinon dernière version vue par ce navigateur, sinon l'origine.
import {
  POSTES, TY, EQ, MOT, MOTL, PREC, QS, QCACHE, VICT117, REQ, CALMES, FERME_ROUTE, MINOR, BESOIN_PART, DEMANDES_PART,
  CONSIGNES, CONSIGNES_MOI, PN, type Poste, type Partenaire, type Pool, type Lieu, type Scenario, type LieuX,
} from './data/regles';
import { SCEN } from './data/scenarios';
import { NOTES } from './data/notes';
import type { Base, LngLat } from './data/lieux';
import { SUPABASE_URL, SUPABASE_CLE } from './config';

/* ---------- Format ---------- */
export type Nb = Record<string, number>;
export interface TypeEd { l: string; po: Poste; vit: number; delai: number; air: boolean; /** Types qui peuvent le remplacer. */ rempl: string[] }
export interface BaseEd { name: string; po: Poste; p: LngLat; ts: Nb; lettre: string }
export interface MotifEd {
  p: Poste; l: string; need: Nb; d: number; kw: string; prec: string[];
  /** Questions proposées à l'opérateur (en plus de l'adresse et du numéro de rappel). */ q: string[];
  /** Information que les équipes réclament si on ne l'a pas demandée. */ req: string;
  calme: boolean; route: boolean; mineur: boolean;
  /** Ce qu'il faut dire à chaque service prévenu. */ part: Partial<Record<Partenaire, string>>;
  cons: string[]; consMoi: string[];
}
export interface AppelEd {
  /** Nom donné dans la page de gestion (pas affiché dans le jeu). */ nom: string;
  p: Poste; m: string; prec: string; pool: Pool; lieu: Lieu | ''; /** null = selon le motif. */ stress: number | null;
  qui: 'temoin' | 'moi' | 'tpg'; /** Premières phrases possibles (une est tirée au hasard). */ o: string[]; /** Phrase du deuxième appelant. */ d: string;
  /** Réponses par question ; x1, x2… = questions propres à cet appel. */ a: Record<string, string[]>;
  /** Façon de poser la question (obligatoire pour x1, x2…). */ qp: Record<string, string>;
  /** Note de la fiche pour une réponse. */ notes: Record<string, string>;
  pa: Partenaire[]; plus: Nb; w: number; canular: boolean; evt: string; vers: Poste | '';
}
export interface Suppr { del: true }
type Table<T> = Record<string, T | Suppr>;
export interface Contenu { v: 1; types: Table<TypeEd>; bases: Table<BaseEd>; motifs: Table<MotifEd>; appels: Table<AppelEd> }
export const contenuVide = (): Contenu => ({ v: 1, types: {}, bases: {}, motifs: {}, appels: {} });
export const estSuppr = (x: unknown): x is Suppr => !!x && (x as Suppr).del === true;

/* ---------- Contenu d'origine, dans le format de la page de gestion ---------- */
const TYPE_POSTE: Record<string, Poste> = { TP: '118', ECH: '118', PR: '118', DES: '118', CH: '118', VOL: '118', AMB: '144', SMUR: '144', HELI: '144' };
/** Mots à remplacer dans les phrases, et leur valeur dans le jeu. */
export const BALISES = ['[adresse]', "[cours d'eau]", '[arrêt]', '[ligne]', '[véhicule]'];
const X_BALISES: LieuX = { eau: "[cours d'eau]", arret: '[arrêt]', ligne: '[ligne]', vehicule: '[véhicule]' };
const liste = (v: string | string[] | undefined): string[] => (v == null ? [] : Array.isArray(v) ? [...new Set(v)] : [v]);
/** Identifiant stable d'un appel d'origine, tiré de son texte (il ne dépend pas de sa place dans la liste). */
function empreinte(t: string) {
  let a = 0xdeadbeef, b = 0x41c6ce57;
  for (let i = 0; i < t.length; i++) { const c = t.charCodeAt(i); a = Math.imul(a ^ c, 2654435761); b = Math.imul(b ^ c, 1597334677); }
  return ((a >>> 0).toString(36) + (b >>> 0).toString(36));
}
const idAppel = (p: Poste, s: Scenario) => `a${p}_${empreinte(s.m + '|' + s.o('[adresse]', X_BALISES))}`;
export const questionsStandard = (p: Poste) => QS[p].map(([q]) => q).filter((q) => q !== 'ou' && q !== 'tel');

function appelEd(p: Poste, s: Scenario): AppelEd {
  const a: Record<string, string[]> = {}, notes: Record<string, string> = {};
  for (const q in s.a) { a[q] = liste(s.a[q]); for (const t of a[q]) if (NOTES[t]) notes[t] = NOTES[t]; }
  return {
    nom: '', p, m: s.m, prec: s.prec || '', pool: s.pool, lieu: s.lieu || '', stress: s.stress ?? null, qui: s.tpg ? 'tpg' : s.moi ? 'moi' : 'temoin',
    o: [s.o('[adresse]', X_BALISES)], d: s.d ? s.d('[adresse]') : '', a, qp: {}, notes, pa: [...(s.pa || [])], plus: { ...(s.plus || {}) },
    w: s.w ?? 1, canular: !!s.canular, evt: s.evt || '', vers: s.vers || '',
  };
}
export const baseEd = (b: Base): BaseEd => ({ name: b.name, po: b.po, p: [...b.p] as LngLat, ts: b.ts.reduce<Nb>((n, t) => { n[t] = (n[t] || 0) + 1; return n; }, {}), lettre: b.lettre });
export interface Effectif { types: Record<string, TypeEd>; bases: Record<string, BaseEd>; motifs: Record<string, MotifEd>; appels: Record<string, AppelEd> }
/** Le contenu d'origine complet. À appeler avant d'appliquer des modifications. */
export function contenuOrigine(bases: Base[]): Effectif {
  const E: Effectif = { types: {}, bases: {}, motifs: {}, appels: {} };
  for (const t in TY) E.types[t] = { l: TY[t][0], po: TYPE_POSTE[t] || '117', vit: TY[t][1], delai: TY[t][2], air: !!TY[t][3], rempl: (EQ[t] || []).filter((x) => x !== t) };
  for (const b of bases) E.bases[b.id] = baseEd(b);
  for (const p of POSTES) {
    for (const m of MOTL[p]) {
      E.motifs[m.id] = {
        p, l: m.l, need: { ...m.need }, d: m.d, kw: m.kw, prec: [...(PREC[m.id] || [])],
        q: questionsStandard(p).filter((q) => !QCACHE[m.id]?.includes(q) && !(p === '117' && q === 'vict' && !VICT117.includes(m.id))),
        req: REQ[m.id] || '', calme: CALMES.includes(m.id), route: FERME_ROUTE.includes(m.id), mineur: MINOR.includes(m.id),
        part: { ...(BESOIN_PART[m.id] || {}) }, cons: [...(CONSIGNES[m.id] || [])], consMoi: [...(CONSIGNES_MOI[m.id] || [])],
      };
    }
    for (const s of SCEN[p]) E.appels[idAppel(p, s)] = appelEd(p, s);
  }
  return E;
}
/** Origine + modifications = ce que le jeu utilisera. */
export function effectif(O: Effectif, C: Contenu): Effectif {
  const f = <T>(o: Record<string, T>, c: Table<T>) => {
    const r: Record<string, T> = { ...o };
    for (const k in c) { const x = c[k]; if (estSuppr(x)) delete r[k]; else r[k] = x as T; }
    return r;
  };
  return { types: f(O.types, C.types), bases: f(O.bases, C.bases), motifs: f(O.motifs, C.motifs), appels: f(O.appels, C.appels) };
}

/* ---------- Contrôle : une erreur de saisie ne doit jamais bloquer le jeu ---------- */
const obj = (x: unknown): Record<string, unknown> => (x && typeof x === 'object' && !Array.isArray(x) ? (x as Record<string, unknown>) : {});
/** Textes sans chevrons : ils sont affichés dans la page du jeu. */
const txt = (x: unknown, max = 600) => (typeof x === 'string' ? x : '').replace(/[<>]/g, '').trim().slice(0, max);
const nombre = (x: unknown, min: number, max: number, def: number) => (typeof x === 'number' && isFinite(x) ? Math.min(max, Math.max(min, x)) : def);
const textes = (x: unknown) => (Array.isArray(x) ? x.map((t) => txt(t)).filter(Boolean) : []);
const nbs = (x: unknown): Nb => { const r: Nb = {}; for (const [k, n] of Object.entries(obj(x))) { const v = Math.round(nombre(n, 0, 30, 0)); if (/^[A-Z0-9]{1,6}$/.test(k) && v) r[k] = v; } return r; };
const estPoste = (x: unknown): x is Poste => POSTES.includes(x as Poste);
const partenaire = (q: string): q is Partenaire => q in PN;
/** Code d'un type : des lettres seulement, car les véhicules s'appellent TP1, TP2… */
export const TYPE_OK = /^[A-Z]{2,6}$/;
export const CLE_OK = /^[A-Za-z0-9_]{1,40}$/;
const LIEUX: string[] = ['eau', 'bar', 'magasin', 'arret', 'parking', 'axe'];
export function nettoyer(x: unknown): Contenu {
  const C = contenuVide(), S = obj(x);
  const chaque = <T>(src: unknown, dst: Table<T>, f: (o: Record<string, unknown>) => T | null, ok = CLE_OK) => {
    for (const [k, v] of Object.entries(obj(src))) { if (!ok.test(k)) continue; if (estSuppr(v)) dst[k] = { del: true }; else { const r = f(obj(v)); if (r) dst[k] = r; } }
  };
  chaque(S.types, C.types, (o) => (estPoste(o.po) && txt(o.l) ? { l: txt(o.l, 60), po: o.po, vit: nombre(o.vit, 5, 400, 45), delai: nombre(o.delai, 0, 30, 1), air: !!o.air, rempl: textes(o.rempl).filter((t) => /^[A-Z0-9]{1,6}$/.test(t)) } : null), TYPE_OK);
  chaque(S.bases, C.bases, (o) => {
    const p = o.p as number[];
    if (!estPoste(o.po) || !txt(o.name) || !Array.isArray(p) || !(p[0] > 5.5 && p[0] < 6.8 && p[1] > 45.9 && p[1] < 46.6)) return null;
    return { name: txt(o.name, 80), po: o.po, p: [p[0], p[1]] as LngLat, ts: nbs(o.ts), lettre: txt(o.lettre, 2) || 'P' };
  });
  chaque(S.motifs, C.motifs, (o) => {
    if (!estPoste(o.p) || !txt(o.l)) return null;
    const part: MotifEd['part'] = {}; for (const [q, t] of Object.entries(obj(o.part))) if (partenaire(q) && txt(t)) part[q] = txt(t, 120);
    const std = questionsStandard(o.p);
    return { p: o.p, l: txt(o.l, 80), need: nbs(o.need), d: nombre(o.d, 0, 60, 10), kw: txt(o.kw), prec: textes(o.prec), /* « Que se passe-t-il ? » ouvre toutes les autres questions : toujours posée. */ q: std.filter((q) => q === 'quoi' || textes(o.q).includes(q)), req: std.includes(txt(o.req)) ? txt(o.req) : '', calme: !!o.calme, route: !!o.route, mineur: !!o.mineur, part, cons: textes(o.cons), consMoi: textes(o.consMoi) };
  });
  chaque(S.appels, C.appels, (o) => {
    const o1 = textes(o.o); if (!estPoste(o.p) || !o1.length || !CLE_OK.test(txt(o.m))) return null;
    const a: AppelEd['a'] = {}, qp: AppelEd['qp'] = {}, notes: AppelEd['notes'] = {}, std = questionsStandard(o.p);
    for (const [q, t] of Object.entries(obj(o.qp))) if ((std.includes(q) || /^x\d+$/.test(q)) && txt(t)) qp[q] = txt(t, 200);
    for (const [q, t] of Object.entries(obj(o.a))) if ((std.includes(q) || qp[q]) && textes(t).length) a[q] = textes(t);
    for (const [t, n] of Object.entries(obj(o.notes))) if (txt(t) && txt(n)) notes[txt(t)] = txt(n, 160);
    return {
      nom: txt(o.nom, 80), p: o.p, m: txt(o.m), prec: txt(o.prec, 80), pool: (['u', 'r', 'hw', '*'].includes(o.pool as string) ? o.pool : 'u') as Pool, lieu: (LIEUX.includes(o.lieu as string) ? o.lieu : '') as Lieu | '',
      stress: [0, 1, 2].includes(o.stress as number) ? (o.stress as number) : null, qui: o.qui === 'moi' || o.qui === 'tpg' ? o.qui : 'temoin', o: o1, d: txt(o.d), a, qp, notes,
      pa: textes(o.pa).filter(partenaire), plus: nbs(o.plus), w: nombre(o.w, 0.05, 5, 1), canular: !!o.canular, evt: txt(o.evt, 20), vers: estPoste(o.vers) && o.vers !== o.p ? o.vers : '',
    };
  });
  return C;
}

/* ---------- Application au jeu ---------- */
const mettre = (L: string[], x: string, oui: boolean) => { const i = L.indexOf(x); if (oui && i < 0) L.push(x); else if (!oui && i >= 0) L.splice(i, 1); };
const ouVide = <T>(o: Record<string, T>, k: string, v: T, garder: boolean) => { if (garder) o[k] = v; else delete o[k]; };
/** Remplace les [mots] d'une phrase par les données de l'appel. */
export const remplir = (t: string, L: string, X: LieuX = {}) => t
  .replaceAll('[adresse]', L).replaceAll("[cours d'eau]", X.eau || "l'eau").replaceAll('[arrêt]', X.arret || '').replaceAll('[ligne]', X.ligne || '').replaceAll('[véhicule]', X.vehicule || '');
/** Une première phrase = un scénario ; les variantes d'un même appel se partagent sa fréquence. */
export function scenarios(id: string, e: AppelEd): Scenario[] {
  return e.o.map((o) => ({
    id, m: e.m, pool: e.pool, lieu: e.lieu || undefined, o: (L, X) => remplir(o, L, X), d: e.d ? (L) => remplir(e.d, L) : undefined, a: e.a, qp: e.qp,
    pa: e.pa.length ? e.pa : undefined, prec: e.prec || undefined, stress: e.stress ?? undefined, tpg: e.qui === 'tpg' || undefined, moi: e.qui === 'moi' || undefined,
    canular: e.canular || undefined, evt: e.evt || undefined, plus: Object.keys(e.plus).length ? e.plus : undefined, w: e.w / e.o.length, vers: e.vers || undefined,
  }));
}
function appliquerMotif(id: string, m: MotifEd) {
  const std = questionsStandard(m.p);
  MOT[id] = { id, l: m.l, need: Object.fromEntries(Object.entries(m.need).filter(([t]) => TY[t])), d: m.d, p: m.p, kw: m.kw };
  const i = MOTL[m.p].findIndex((x) => x.id === id);
  if (i >= 0) MOTL[m.p][i] = MOT[id];
  else { const nul = MOTL[m.p].findIndex((x) => x.id === 'n' + m.p); MOTL[m.p].splice(nul < 0 ? MOTL[m.p].length : nul, 0, MOT[id]); }
  ouVide(PREC, id, m.prec, m.prec.length > 0);
  QCACHE[id] = std.filter((q) => !m.q.includes(q));
  if (m.p === '117') mettre(VICT117, id, m.q.includes('vict'));
  ouVide(REQ, id, m.req, !!m.req);
  mettre(CALMES, id, m.calme); mettre(FERME_ROUTE, id, m.route); mettre(MINOR, id, m.mineur);
  BESOIN_PART[id] = m.part;
  for (const [q, t] of Object.entries(m.part)) mettre(DEMANDES_PART[q as Partenaire], t!, true);
  ouVide(CONSIGNES, id, m.cons, m.cons.length > 0); ouVide(CONSIGNES_MOI, id, m.consMoi, m.consMoi.length > 0);
}
/** Applique les modifications aux données du jeu, et rend la liste des postes à installer. `essai` = ne jouer que cet appel. */
export function appliquer(brut: unknown, bases: Base[], essai = ''): Base[] {
  const C = nettoyer(brut);
  for (const [t, x] of Object.entries(C.types)) {
    // Un type d'origine ne peut pas disparaître : la boutique et les règles du jeu s'en servent
    if (estSuppr(x)) continue;
    TY[t] = [x.l, x.vit, x.delai, x.air]; EQ[t] = [t, ...x.rempl];
  }
  for (const [id, x] of Object.entries(C.motifs)) {
    if (!estSuppr(x)) { appliquerMotif(id, x); continue; }
    if (!MOT[id] || /^n1/.test(id)) continue;
    MOTL[MOT[id].p] = MOTL[MOT[id].p].filter((m) => m.id !== id); delete MOT[id];
  }
  for (const p of POSTES) {
    const origine = SCEN[p], ids = new Set(origine.map((s) => idAppel(p, s)));
    const L = origine.flatMap((s) => { const id = idAppel(p, s), x = C.appels[id]; return !x ? [{ ...s, id }] : estSuppr(x) || x.p !== p ? [] : scenarios(id, x); });
    for (const [id, x] of Object.entries(C.appels)) if (!estSuppr(x) && x.p === p && !ids.has(id)) L.push(...scenarios(id, x));
    const bons = L.filter((s) => MOT[s.m]?.p === p), un = essai ? bons.filter((s) => s.id === essai) : [];
    if (un.length) SCEN[p] = un.map((s) => ({ ...s, evt: undefined, w: 1 }));
    // Sans aucun appel ordinaire, le service ne pourrait pas tourner : on garde ceux d'origine
    else SCEN[p] = bons.some((s) => !s.evt) ? bons : origine.filter((s) => MOT[s.m]);
  }
  for (const x of Object.values(C.appels)) if (!estSuppr(x)) Object.assign(NOTES, x.notes);

  const versBase = (id: string, b: BaseEd): Base => ({ id, name: b.name, po: b.po, p: b.p, lettre: b.lettre, ts: Object.entries(b.ts).flatMap(([t, n]) => (TY[t] ? Array<string>(n).fill(t) : [])) });
  const connues = new Set(bases.map((b) => b.id));
  const out = bases.flatMap((b) => { const x = C.bases[b.id]; return !x ? [b] : estSuppr(x) ? [] : [versBase(b.id, x)]; });
  for (const [id, x] of Object.entries(C.bases)) if (!estSuppr(x) && !connues.has(id)) out.push(versBase(id, x));
  for (const p of POSTES) if (!out.some((b) => b.po === p && b.ts.length)) out.push(...bases.filter((b) => b.po === p));
  return out;
}

/* ---------- Chargement ---------- */
/** Brouillon de la page de gestion (dans ce navigateur) et dernière version publiée vue. */
export const CLE_BROUILLON = 'dispatch.contenu.brouillon';
const CLE_PUBLIE = 'dispatch.contenu.publie';
export interface Version { id: number; donnees: unknown }
/** Dernière version publiée. null = rien de publié ; une erreur si le serveur ne répond pas. */
export async function lirePublie(ms = 3000): Promise<Version | null> {
  if (!SUPABASE_URL || !SUPABASE_CLE) return null;
  const r = await fetch(`${SUPABASE_URL}/rest/v1/contenus?select=id,donnees&order=id.desc&limit=1`, { headers: { apikey: SUPABASE_CLE }, signal: AbortSignal.timeout(ms) });
  if (!r.ok) throw new Error('contenu ' + r.status);
  return ((await r.json()) as Version[])[0] || null;
}
/** Paramètres d'essai dans l'adresse du jeu : ?essai=1 (brouillon), &appel=… (un seul appel). */
export const ESSAI = (() => { const q = new URLSearchParams(location.search); return { on: q.has('essai'), appel: q.get('appel') || '' }; })();
export async function chargerContenu(): Promise<unknown> {
  const lire = (k: string) => { try { return JSON.parse(localStorage.getItem(k) || 'null'); } catch { return null; } };
  if (ESSAI.on) { const b = lire(CLE_BROUILLON); if (b?.donnees) return b.donnees; }
  try {
    const v = await lirePublie();
    try { if (v) localStorage.setItem(CLE_PUBLIE, JSON.stringify(v)); else localStorage.removeItem(CLE_PUBLIE); } catch { /* navigateur privé */ }
    return v?.donnees ?? null;
  } catch { return lire(CLE_PUBLIE)?.donnees ?? null; }
}
