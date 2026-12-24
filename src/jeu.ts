// Moteur du jeu : appels, engagements, déplacements, interventions, score.
import { ACK, SUR_PLACE, PROGRES, BILAN, AMBIANCE, HOPITAUX, POSTES_POLICE } from './data/radio';
import { POSTES, TY, MOT, SCEN, PN, fits, isNul, MINOR, QS, ACCUEIL, IMPATIENCE, REPONSE_OK, REPONSE_DEGEN, ATTENTE_ENGAGE, ATTENTE_FIN, QV, QTU, QVO, QMOI, QM, QCACHE, REQ, INFO_DEM, CALMES, CALME_OK, CALME_KO, PANIQUE, RAPPEL_CONF, PREC, FERME_ROUTE, RIRES, INDICES_CANULAR, QGENRE, genreTiers, CALMER_V, PRESSE_V, PRESSE_OK, RASSURER_V, RASSURER_OUI, QUOI_FAIRE, QUOI_FAIRE_RE, CONSIGNE_OK, CONSIGNES, CONSIGNES_DEF, CONSIGNES_FAUSSES, CONSIGNE_KO, CONSIGNES_MOI, CONSIGNES_MOI_DEF, CONSIGNES_PREC, CONSIGNES_MOI_PREC, CONSIGNES_FAUSSES_MOI, ROUTE_FERMEE, ROUTE_OUVERTE, ROUTE_FERMEE_RE, VICT117, VICT_DEF, type Poste, type Partenaire, type Scenario, type LieuX } from './data/regles';
import { G, adresseAuHasard, adresseProche, lieuX, fmtA, arretAuHasard, arretProche, type Adresse, type Base, type LngLat } from './data/lieux';
import { SAVE, sauver } from './sauvegarde';
import { METEOS, EVENEMENTS, DIFFICULTES, meteoAuHasard, heureBoost, type Meteo, type Evenement } from './data/ambiance';
import { tempsRoute, trajet, surTrajet, type Trajet } from './routage';
import { DEMANDES_PART, BESOIN_PART, LIGNE, CENTRALE, VERS, VERS_DIT } from './data/regles';

export const rnd = (a: number, b: number) => a + Math.random() * (b - a);
export const pick1 = <T,>(a: T[]) => a[Math.floor(Math.random() * a.length)];
const COS = Math.cos((46.2 * Math.PI) / 180);
export const km = (a: LngLat, b: LngLat) => Math.hypot((a[0] - b[0]) * COS, a[1] - b[1]) * 111.2;
const pad = (n: number) => String(Math.floor(n)).padStart(2, '0');
export const clock = (t: number) => { t = Math.floor(t) % 86400; return pad(t / 3600) + ':' + pad((t % 3600) / 60) + ':' + pad(t % 60); };
export const dur = (s: number) => { s = Math.max(0, Math.round(s)); return s < 60 ? s + ' s' : Math.floor(s / 60) + ' min ' + pad(s % 60); };
export const mins = (s: number) => Math.max(1, Math.ceil(s / 60)) + ' min';

export type Etat = 'dispo' | 'route' | 'place' | 'retour';
export interface Unite {
  id: string; t: string; b: Base; po: Poste; k: number; pos: LngLat; st: Etat;
  I?: number | null; /** Intervention où aller dès la fin de la mission en cours. */ apres?: number; achete?: boolean; from?: LngLat; to?: LngLat; tDep?: number; tArr?: number; traj?: Trajet;
}
export interface Ligne { w: 'c' | 'o' | 'i'; t: string }
export interface Appel {
  id: number; p: Poste; tpl: Scenario; addr: Adresse; ring: number; pick?: number; log: Ligne[];
  asked: Set<string>; addrSel: Adresse | null; adrTxt?: string; motTxt?: string; motif: string; sel: Set<string>; selKey: string;
  /** Canular dévoilé : l'appelant a raccroché en riant. */ revele?: boolean; indiceDonne?: boolean; /** Genre de la victime, dès que l'appelant l'a donné. */ tiers?: 'h' | 'f' | 'p';
  parts: Set<Partenaire>; /** Moyens indisponibles réservés : ils partiront dès qu'ils seront libres. */ att: Set<string>; pitch: number; rate: number; open: string;
  vague: boolean; engaged?: number; calme: number; nag: number; added: string[];
  tel?: string; infos: string[]; rassure: boolean;
  /** Route fermée ou circulation maintenue (accidents, arbre…), dit par l'appelant. */ route?: 'fermee' | 'ouverte';
  /** L'appelant a demandé quoi faire en attendant ; consignes déjà données. */ quoi?: boolean; consignes?: string[]; donnees?: string[]; bonne?: string; mauvaises?: number;
  /** Phrase d'opérateur tirée pour l'état courant de la conversation (calmer, rassurer). */ phr?: { k: number; calmer: string; rassure: string; presse: boolean };
  /** Service auquel le joueur a transféré l'appel. */ transfert?: Poste;
  /** Intervention réelle à laquelle cet appel se rapporte (doublon ou rappel). */
  lien?: number; rappel?: boolean;
  /** Intervention à laquelle le joueur a rattaché l'appel. */
  attache?: number;
  voix: number;
  /** Voix grave (h) ou aiguë (f) quand le texte le laisse deviner (« mon mari »…). */
  genre?: 'h' | 'f';
  /** Réponses déjà tirées (pour que l'appelant reste cohérent). */
  rep: Record<string, string>;
  /** Panique : 0 calme, 1 stressé, 2 paniqué. */
  stress: number;
  /** Appel de la régulation TPG (partenaire professionnel : calme, tutoiement). */
  pro?: boolean;
  /** Précision du motif choisie par l'opérateur. */
  prec?: string;
  /** Détails du lieu (arrêt, ligne TPG…). */
  X: LieuX;
  /** Formulation des questions, tirée au hasard pour cet appel. */
  ql: Record<string, string>;
  /** L'opérateur a demandé l'indice du motif (−5). */
  indice?: boolean;
}
export interface Inter {
  id: number; p: Poste; c: Appel; target: LngLat; ch: Adresse; units: string[]; parts: Partenaire[];
  t0: number; pen: { addr?: number; miss?: number; part?: number; nul?: number; rappel?: number; ligne?: number; conf?: number; annul?: number; info?: number; infoKo?: number; annulee?: number; /** Motif changé alors que des moyens avaient déjà quitté leur base. */ motif?: number }; /** Motifs choisis avant le motif actuel (changés après l'engagement). */ motifs?: string[]; infoA?: number; rappele?: boolean; confA?: number; pa: Partenaire[]; /** Le 144 n'était pas requis à l'engagement (aucun blessé signalé) : l'équipe sur place pourra le demander. */ pa144?: boolean; st: 'run' | 'fini'; arr?: boolean; tw?: number; chef?: string; extra?: Record<string, number>; rappelA?: number; /** Intervention annulée par l'opérateur, avec sa raison. */ annulR?: 'canular' | 'autre'; /** Canular sur place : levée automatique du dispositif. */ canA?: number; /** Durée du travail sur place (s), propre à cet appel. */ dw?: number; /** Point de situation déjà donné. */ prog?: boolean; /** Mauvaises infos données aux partenaires (détail pour le bilan). */ errLigne?: string[]; /** Conversations avec les partenaires et rappels de l'appelant. */ lignes?: { q: string; log: Ligne[] }[];
}
/** Demande d'un chef d'intervention (fenêtre « Renforts »). */
export interface Demande { id: number; I: Inter; type: 'moyens' | 'part' | 'info'; info?: string; q?: Partenaire; texte: string; t: number }
/** Appel sortant vers un partenaire : il pose des questions, on répond. */
export interface Ligne2 { I: Inter; q: Partenaire; /** Rappel de l'appelant pour lui poser cette question. */ appelant?: string; etape: number; log: Ligne[]; opts: string[]; err: number; /** Texte tapé par l'opérateur (adresse, besoin, ligne, véhicule). */ txt?: string; txt2?: string; /** Heure réelle (ms) où le partenaire décroche. */ dec: number; fini?: boolean; /** Ligne et véhicule donnés par l'opérateur. */ dl?: string; dv?: string }
/** Ligne de correction du bilan : ce qui était attendu, ce qui a été fait. */
export interface Corr { k: string; att: string; fait: string; ok: boolean }
/** Détail complet d'un appel pour le bilan : conversation, appels aux partenaires, corrections. */
export interface Detail { log: Ligne[]; lignes: { q: string; log: Ligne[] }[]; corr: Corr[] }
export interface Bilan { l: string; a: string; s: number; why: string[]; p: Poste; d?: Detail }
export interface MsgRadio { t: number; m: string; k?: 'ok' | 'warn' | 'urgent'; de: string; p: Poste }

export const U: Record<string, Unite> = {};
export const UL: Unite[] = [];
export let BASES: Base[] = [];

export const S = {
  now: 8 * 3600, real: 0, sp: 5, poste: '118' as Poste, run: false, pause: false, voice: true, multi: false, score: 0, seq: 1,
  done: [] as Bilan[],
  Q: { '118': [], '144': [], '117': [] } as Record<Poste, Appel[]>,
  A: { '118': null, '144': null, '117': null } as Record<Poste, Appel | null>,
  inters: [] as Inter[],
  radio: { '118': [], '144': [], '117': [] } as Record<Poste, MsgRadio[]>,
  next: { '118': 0, '144': 0, '117': 0 } as Record<Poste, number>,
  demandes: [] as Demande[],
  /** Appel sortant vers un partenaire (CECAL 117, CASU 144…). */
  ligne: null as null | Ligne2,
  /** Partenaires à appeler ensuite (cases « Aviser » cochées). */
  aAppeler: [] as { I: Inter; q: Partenaire; appelant?: string }[],
  reinf: null as null | { I: Inter; sel: Set<string>; parts: Set<Partenaire>; added: string[] },
  /** Fenêtre d'appel réduite pour voir la carte. */
  reduit: false,
  /** Intervention affichée en détail. */
  det: null as number | null,
  /** Véhicule suivi par la carte. */
  suivi: null as string | null,
  meteo: METEOS[0] as Meteo,
  /** Température de base et vent du service. */
  temp: 15, vent: 10,
  /** Multiplicateur du nombre d'appels (difficulté). */
  diff: 1,
  /** Prochain message d'ambiance à la radio. */
  ambA: 0,
  ambDernier: '',
  stopAppels: false,
  /** Gros événement en cours, et réglage choisi dans le menu. */
  evt: null as null | (Evenement & { fin: number }),
  evtMode: 'alea' as string,
  evtA: 0,
};

/** Le rendu s'abonne ici pour être prévenu des changements. */
export const ev = {
  appel: (_p: Poste) => {},
  radio: (_p: Poste) => {},
  tout: () => {},
  sonnerie: (_p: Poste) => {},
  voix: (_t: string, _c: Appel) => {},
  voixLigne: (_t: string, _q: Partenaire) => {},
  silence: () => {},
};

export function installerBases(bases: Base[]) {
  BASES = bases;
  const cnt: Record<string, number> = {};
  for (const b of bases) b.ts.forEach((t, k) => {
    cnt[t] = (cnt[t] || 0) + 1;
    const u: Unite = { id: t + cnt[t], t, b, po: b.po, k, pos: [...b.p] as LngLat, st: 'dispo' };
    U[u.id] = u; UL.push(u);
  });
}

/** Temps de trajet en minutes : par la route si le réseau est chargé, sinon à vol d'oiseau. */
function trajetMin(u: Unite, to: LngLat) {
  const T = TY[u.t];
  if (!T[3]) { const s = tempsRoute(u.pos, to); if (s != null) return s / 60; }
  return (km(u.pos, to) * (T[3] ? 1 : 1.4)) / T[1] * 60;
}
/** Temps d'arrivée estimé en minutes (départ compris). */
export const eta = (u: Unite, to: LngLat) => TY[u.t][2] + trajetMin(u, to);
function partir(u: Unite, to: LngLat, delai: number) {
  u.from = [...u.pos] as LngLat; u.to = to; u.tDep = S.now + delai * 60; u.tArr = u.tDep + trajetMin(u, to) * 60;
  u.traj = TY[u.t][3] ? undefined : trajet(u.pos, to);
}

/* ---------- Appels ---------- */
export function newCall(p: Poste, tpl?: Scenario, addr?: Adresse, vague?: boolean, extra?: Partial<Appel>) {
  tpl = tpl || tirerScenario(p);
  // Pendant un gros événement, beaucoup d'appels viennent de là-bas
  const E = S.evt;
  if (!addr && E && !tpl.tpg && tpl.pool !== 'hw' && (tpl.evt === E.id || (E.boost[tpl.m] && Math.random() < 0.8))) addr = adresseProche(E.p, E.rayon, undefined, 0) || undefined;
  let X: LieuX;
  if (tpl.tpg && !addr) {
    const ar = arretAuHasard(/tram/i.test(tpl.o('', { ligne: '', vehicule: '', arret: '' })));
    addr = ar.addr;
    X = { ...lieuX(addr), ...xTPG(ar.nom, ar.tram) };
    vague = true;
  } else {
    addr = addr || adresseAuHasard(tpl.pool, tpl.lieu);
    // Accident avec un bus ou un tram signalé par un témoin : il faudra lui demander la ligne et le numéro du véhicule
    const tiers = !tpl.tpg && tpl.prec === 'Bus ou tram impliqué';
    X = { ...lieuX(addr), ...(tpl.tpg ? xTPG(addr.rue, false) : tiers ? xTPG('', /tram/i.test(tpl.o('', { ligne: '', vehicule: '', arret: '' }))) : {}) };
  }
  if (vague == null) vague = !tpl.xf && !addr.hw && Math.random() < 0.4;
  // Certains appelants ne donnent que l'arrêt TPG le plus proche : il faudra demander l'adresse exacte
  const arr = vague && !tpl.tpg && !addr.hw && !addr.rural && Math.random() < 0.35 ? arretProche(addr.p) : null;
  const L = arr ? `vers l'arrêt ${arr}, à ${addr.commune}` : vague ? `à ${addr.commune}` : fmtA(addr);
  let open = tpl.o(L, X);
  // Un tram ne roule pas sur une ligne de bus : on corrige la ligne si l'appelant parle de tram
  if (tpl.tpg && /tram/i.test(open) !== TRAMS.includes(X.ligne!)) { Object.assign(X, xTPG(X.arret!, /tram/i.test(open))); open = tpl.o(L, X); }
  // Panique seulement quand la situation le justifie (pas pour une voiture mal garée)
  // La régulation TPG est un partenaire professionnel : calme et factuelle
  const regul = /^Régulation/.test(open);
  const stress = regul ? 0 : extra?.stress ?? tpl.stress ?? (CALMES.includes(tpl.m) ? 0 : Math.random() < 0.15 ? 1 : 0);
  // Petite entrée en matière variable, pour que deux appels ne commencent pas pareil
  if (!tpl.tpg && !extra?.rappel && !/^[(]|^Ici |^Bonjour|^Bonsoir|^Oui|^Allô/.test(open))
    open = pick1(stress >= 2 ? ['', '', 'Allô ?! ', 'Allô, vite ! '] : stress ? ['', 'Allô ? ', 'Allô, oui… '] : ['', '', 'Oui, bonjour. ', 'Bonjour. ', 'Allô, bonjour. ', 'Bonsoir. ']) + open;
  // Accidents et obstacles : l'appelant dit tout de suite si la route est fermée ou si ça passe encore
  let route: 'fermee' | 'ouverte' | undefined;
  const routeInfo: string[] = [];
  if (FERME_ROUTE.includes(tpl.m) && !tpl.tpg && !addr.hw) {
    if (ROUTE_FERMEE_RE.test(open)) route = 'fermee';
    else if (/trottoir/i.test(open)) { route = 'ouverte'; routeInfo.push(pick1(ROUTE_OUVERTE)); open += ' ' + routeInfo[0]; }
    else {
      route = Math.random() < ({ inc: 0.6, avp: 0.35, arbre: 0.6, hydro: 0.25, f_veh: 0.3, accm: 0.12 } as Record<string, number>)[tpl.m] ? 'fermee' : 'ouverte';
      const t = pick1(route === 'fermee' ? ROUTE_FERMEE : ROUTE_OUVERTE);
      open += ' ' + t; routeInfo.push(t);
    }
  }
  const ql: Record<string, string> = {};
  // Entre partenaires (TPG, 144, 118, 117) on se tutoie
  for (const [q] of QS[p]) ql[q] = tpl.qp?.[q] || pick1((regul && QTU[q]) || (tpl.tpg && QVO[q]) || QM[tpl.m]?.[q] || (tpl.moi && QMOI[q]) || QV[q] || [QS[p].find((x) => x[0] === q)![1]]);
  for (const q of questionsPropres(tpl)) ql[q] = tpl.qp![q];
  if (!tpl.tpg && tpl.prec === 'Bus ou tram impliqué') { const tr = /tram/i.test(open); ql.vehtpg = pick1(tr ? ['Vous voyez la ligne et le numéro du tram ?', "C'est quel tram ? Vous voyez la ligne et le numéro sur l'avant ?"] : ['Vous voyez la ligne et le numéro du bus ?', "C'est quel bus ? Vous voyez la ligne et le numéro du véhicule ?"]); }
  // Phrases pour calmer et rassurer : tirées pendant la conversation (voir phrases)
  const c: Appel = {
    id: S.seq++, p, tpl, addr, ring: S.now, log: [], asked: new Set(), addrSel: null, motif: '', sel: new Set(), selKey: '', att: new Set(),
    parts: new Set(), pitch: rnd(0.8, 1.3) + stress * 0.12, rate: rnd(0.95, 1.15) + stress * 0.12, open,
    vague, calme: 0, nag: 0, added: [], infos: routeInfo, rassure: false, route, voix: Math.random(), rep: {}, stress, X, ql, pro: regul, genre: /mon mari|mon compagnon|mon copain|je suis enceinte/i.test(open) ? 'f' : /ma femme|ma compagne|ma copine/i.test(open) ? 'h' : undefined, ...extra,
  };
  accorder(c, c.open);
  S.Q[p].push(c);
  ev.sonnerie(p);
  ev.appel(p);
}
/** Questions ajoutées à cet appel seulement (x1, x2…). */
const questionsPropres = (t: Scenario) => Object.keys(t.qp || {}).filter((q) => /^x\d+$/.test(q));
/** Choisit un scénario en tenant compte de l'heure, de la météo et de l'événement en cours. */
function tirerScenario(p: Poste): Scenario {
  const h = heureBoost(Math.floor((S.now % 86400) / 3600)).boost, m = S.meteo.boost, e = S.evt?.boost || {};
  const ev = S.evt?.id;
  // Les appels propres à un événement n'arrivent que pendant celui-ci, et souvent
  const L = SCEN[p], w = L.map((s) => (s.evt ? (s.evt === ev ? 5 : 0) : 1) * (s.w ?? 1) * (h[s.m] ?? 1) * (m[s.m] ?? 1) * (e[s.m] ?? 1));
  let r = Math.random() * w.reduce((a, b) => a + b, 0);
  for (let i = 0; i < L.length; i++) { r -= w[i]; if (r <= 0) return L[i]; }
  return L[L.length - 1];
}
/** Lignes TPG réelles (trams et bus urbains). */
const TRAMS = ['12', '14', '15', '17', '18'];
const BUS = ['1', '2', '3', '5', '6', '7', '8', '9', '10', '11', '19', '21', '22', '23', '25', '28', '32', '33', '34', '35', '36', '41', '42', '43', '44', '45', '46', '47', '51', '53', '54', '57', 'A', 'B', 'D', 'E', 'G', 'K', 'L'];
function xTPG(arret: string, tram: boolean): LieuX {
  return tram
    ? { ligne: pick1(TRAMS), vehicule: String(Math.floor(rnd(801, 899))), arret }
    : { ligne: pick1(BUS), vehicule: String(Math.floor(rnd(101, 499))), arret };
}
/** Un deuxième témoin appelle pour une intervention déjà en cours (à rattacher). */
function doublon(p: Poste): boolean {
  const L = S.inters.filter((I) => I.p === p && I.st === 'run' && !I.c.lien && I.c.tpl.d && S.now - I.t0 < 15 * 60);
  if (!L.length) return false;
  const I = pick1(L), ad = adresseProche(I.c.addr.p, 300, I.c.addr);
  if (!ad) return false;
  const tpl: Scenario = { ...I.c.tpl, o: (L2) => I.c.tpl.d!(L2) };
  newCall(p, tpl, ad, false, { lien: I.id });
  return true;
}
/** L'appelant rappelle parce que personne n'arrive. */
function rappel(I: Inter) {
  I.rappele = true; I.pen.rappel = 1;
  const m = MOT[I.c.tpl.m].l.toLowerCase();
  const tpl: Scenario = {
    ...I.c.tpl, d: undefined,
    o: (L) => `C'est encore moi ! J'ai appelé tout à l'heure pour ${m}, ${L}. Toujours personne, qu'est-ce qui se passe ?`,
    a: { ...I.c.tpl.a, quoi: "C'est toujours pareil, et ça empire ! Ils arrivent quand ?" },
  };
  newCall(I.p, tpl, I.c.addr, false, { lien: I.id, rappel: true, pitch: I.c.pitch, rate: I.c.rate, voix: I.c.voix, genre: I.c.genre, stress: Math.min(2, I.c.stress + 1), X: I.c.X });
}
/** On a raccroché sans dire à l'appelant que les secours arrivaient : il rappelle pour savoir. */
function rappelConf(I: Inter) {
  I.confA = -1;
  const m = MOT[I.c.tpl.m].l.toLowerCase();
  const f = pick1(RAPPEL_CONF);
  const tpl: Scenario = { ...I.c.tpl, d: undefined, o: (L) => f(m, L), a: { ...I.c.tpl.a, quoi: "Je veux juste savoir si quelqu'un vient, on ne m'a rien dit !" } };
  newCall(I.p, tpl, I.c.addr, false, { lien: I.id, rappel: true, pitch: I.c.pitch, rate: I.c.rate, voix: I.c.voix, stress: I.c.stress, X: I.c.X });
}
export function pickCall(id: number) {
  const p = S.poste; if (S.A[p]) return;
  const i = S.Q[p].findIndex((c) => c.id === id); if (i < 0) return;
  const c = S.Q[p].splice(i, 1)[0];
  c.pick = S.now; c.log.push({ w: 'o', t: ACCUEIL[p] }, { w: 'c', t: c.open }); S.A[p] = c; S.reinf = null; S.det = null; S.reduit = false; c.calme = 0;
  ev.voix(c.open, c); ev.tout();
}
/** Questions à proposer maintenant : elles s'enchaînent selon l'appel. */
/** Dès que l'appelant dit « il » ou « elle » (ou « mon père », « une dame »…), les questions suivantes s'accordent. */
function accorder(c: Appel, t: string) {
  if (c.tiers || c.tpl.moi || c.tpl.tpg || c.p !== '144') return;
  const g = genreTiers(t); if (!g) return;
  c.tiers = g;
  for (const q of ['cons', 'age']) if (!c.asked.has(q) && !QM[c.tpl.m]?.[q] && !c.tpl.qp?.[q] && c.ql[q]) c.ql[q] = pick1(QGENRE[q][g]);
}
/** 0 facile, 1 normal, 2 difficile. */
const niveau = () => (S.diff < 1 ? 0 : S.diff > 1 ? 2 : 1);
/** L'auteur du canular éclate de rire et raccroche. */
function devoiler(c: Appel, avant = '') {
  const t = pick1(RIRES);
  c.revele = true;
  c.log.push({ w: 'c', t }, { w: 'i', t: c.engaged ? "L'appelant a raccroché en riant : c'est un canular. Annule l'intervention (raison « Canular »)." : "L'appelant a raccroché en riant : c'est un canular. Clos l'appel (raison « Canular »)." });
  ev.voix((avant ? avant + ' ' : '') + t, c);
}
const dernierAppelant = (c: Appel) => { for (let i = c.log.length - 1; i >= 0; i--) if (c.log[i].w === 'c') return c.log[i].t; return c.open; };
const PRESSE_RE = /vite|dépêch|faites quelque chose|qu'est-ce que vous (faites|attendez)|envoyez quelqu'un|je raccroche|pas le temps/i;
/** Phrases de l'opérateur pour calmer et rassurer : retirées à chaque nouvelle réplique, selon ce que vient de dire l'appelant. */
function phrases(c: Appel) {
  if (c.phr && c.phr.k === c.log.length) return c.phr;
  const der = dernierAppelant(c), presse = !c.engaged && PRESSE_RE.test(der) && c.log.length > 0;
  const autre = (L: string[], avant?: string) => pick1(L.length > 1 ? L.filter((x) => x !== avant) : L);
  const av = c.phr;
  let calmer: string, rassure: string;
  if (c.pro) {
    calmer = presse ? autre(["Je m'en occupe, mais j'ai besoin de tes réponses.", "Deux secondes, il me faut encore deux infos et c'est parti."], av?.calmer) : autre(['Ok, on reste calme. Tu es en sécurité, là ?', "Respire, je suis là. Tu restes dans ta cabine, d'accord ?"], av?.calmer);
    rassure = autre(["C'est noté, on t'envoie du monde.", 'Ok, une équipe part, elle arrive vers toi.', 'Bien reçu, on engage. Je te tiens au courant.'], av?.rassure);
  } else if (c.tpl.tpg) {
    calmer = presse ? autre(["Je m'en occupe, mais répondez-moi d'abord, s'il vous plaît.", "J'ai besoin de vos réponses pour vous envoyer les bonnes personnes."], av?.calmer) : autre(['On reste calme. Vous êtes en sécurité dans votre cabine ?', 'Restez dans votre cabine, fermez la porte. Je suis là.', "Gardez les portes fermées, on s'occupe de vous."], av?.calmer);
    rassure = autre(["C'est noté, on vous envoie du monde.", 'Une équipe part, elle arrive vers vous.', 'Bien reçu, on engage. Restez en sécurité.'], av?.rassure);
  } else {
    calmer = autre(presse ? PRESSE_V : CALMER_V, av?.calmer);
    rassure = /envoyez quelqu'un|ils viennent|quelqu'un vient|c'est parti/i.test(der) ? autre(RASSURER_OUI, av?.rassure) : autre(RASSURER_V[c.p], av?.rassure);
  }
  return (c.phr = { k: c.log.length, calmer, rassure, presse });
}
/** Consignes à proposer quand l'appelant demande quoi faire. */
function consignes(c: Appel) {
  if (!c.consignes) {
    // Une seule bonne consigne, entre deux mauvaises faciles à reconnaître
    // L'appelant est lui-même la victime : on lui parle directement (« ne bougez pas »), pas d'un tiers
    const moi = !!c.tpl.moi && c.p !== '117';
    // Le sous-type compte : un chat dans un arbre n'appelle pas les mêmes consignes qu'un chien tombé à l'eau
    const kp = c.tpl.m + ':' + (c.tpl.prec || '');
    c.bonne = pick1(moi ? CONSIGNES_MOI_PREC[kp] || CONSIGNES_MOI[c.tpl.m] || CONSIGNES_MOI_DEF : CONSIGNES_PREC[kp] || CONSIGNES[c.tpl.m] || CONSIGNES_DEF);
    c.consignes = shuffle([c.bonne, ...shuffle([...(moi && c.p === '144' ? CONSIGNES_FAUSSES_MOI : CONSIGNES_FAUSSES[c.p])]).slice(0, 2)]);
  }
  if (c.donnees?.includes(c.bonne!)) return [];
  return c.consignes.filter((x) => !c.donnees?.includes(x));
}
/** Bon moment pour raccrocher : départ annoncé (et consigne donnée si l'appelant en demandait une), ou canular dévoilé. */
export const propice = (c: Appel) => !!c.revele || (!!c.engaged && (c.rassure || c.attache != null) && (!c.quoi || !!c.donnees?.includes(c.bonne!)));
/** Accident impliquant un bus ou un tram, signalé par quelqu'un d'autre que le conducteur. */
export const tpgTiers = (c: Appel) => !c.tpl.tpg && c.tpl.prec === 'Bus ou tram impliqué' && !!c.X.vehicule;
export function questionsDispo(c: Appel): [string, string][] {
  if (c.revele) return [];
  const ph = phrases(c);
  const extra: [string, string][] = c.stress > 0 || (ph.presse && c.nag > 0) ? [['calmer', ph.calmer]] : [];
  if (c.engaged && !c.rassure) extra.push(['rassure', ph.rassure]);
  if (c.engaged && c.quoi) consignes(c).forEach((t, i) => extra.push(['ins:' + i, t]));
  // Témoin d'un accident avec un bus ou un tram : ligne et numéro du véhicule, pour prévenir les TPG
  if (tpgTiers(c) && !c.asked.has('vehtpg') && c.asked.has('quoi')) extra.push(['vehtpg', c.ql.vehtpg]);
  const propres = c.asked.has('quoi') ? questionsPropres(c.tpl).filter((q) => !c.asked.has(q)).map((q): [string, string] => [q, c.ql[q]]) : [];
  return extra.concat(QS[c.p].map(([q]): [string, string] => [q, c.ql[q]]).filter(([q]) => {
    if (c.asked.has(q) || QCACHE[c.tpl.m]?.includes(q)) return false;
    if (c.p === '117' && q === 'vict' && !VICT117.includes(c.tpl.m)) return false;
    if (q === 'ou') return c.vague;
    if (c.tpl.xf) return q === 'quoi';
    if (q === 'quoi') return true;
    return c.asked.has('quoi');
  }), propres);
}
/** L'opérateur a agi : l'appelant se calme. */
export const agir = (c: Appel | null | undefined) => { if (c) { c.calme = 0; } };
export function ask(q: string) {
  const c = S.A[S.poste]; if (!c || c.asked.has(q) || c.revele) return;
  agir(c); c.nag = 0;
  if (q.startsWith('ins:')) {
    const L = consignes(c), ins = L[+q.slice(4)]; if (!ins) return;
    (c.donnees ||= []).push(ins);
    const bon = ins === c.bonne;
    if (!bon) c.mauvaises = (c.mauvaises || 0) + 1;
    const t = pick1(bon ? CONSIGNE_OK : CONSIGNE_KO);
    if (!bon) { c.log.push({ w: 'o', t: ins }, { w: 'c', t }, { w: 'i', t: 'Mauvaise consigne (−5).' }); ev.voix(t, c); ev.tout(); return; }
    c.log.push({ w: 'o', t: ins }, { w: 'c', t }); ev.voix(t, c); ev.tout(); return;
  }
  if (q === 'calmer') {
    const ph = phrases(c);
    if (!c.stress) { const t = pick1(PRESSE_OK); c.log.push({ w: 'o', t: ph.calmer }, { w: 'c', t }); ev.voix(t, c); ev.tout(); return; }
    const ok = Math.random() < (c.stress >= 2 ? 0.6 : 0.85);
    const t = ok ? pick1(CALME_OK) : pick1(CALME_KO);
    if (ok) { c.stress--; c.rate = Math.max(0.95, c.rate - 0.12); c.pitch = Math.max(0.8, c.pitch - 0.12); }
    c.log.push({ w: 'o', t: ph.calmer }, { w: 'c', t }); ev.voix(t, c); ev.tout(); return;
  }
  if (q === 'rassure') {
    c.rassure = true;
    const t = c.tpl.tpg ? pick1(['Ok, bien reçu, merci.', 'Merci, je reste sur place.', 'Parfait, je préviens les passagers.', 'Ok, je les attends.']) : !CALMES.includes(c.tpl.m) && Math.random() < (c.stress ? 0.3 : 0.1) ? pick1(REPONSE_DEGEN) : pick1(REPONSE_OK);
    c.log.push({ w: 'o', t: phrases(c).rassure }, { w: 'c', t });
    if (c.tpl.canular && !c.revele && Math.random() < [1, 0.6, 0.25][niveau()]) { devoiler(c, t); ev.tout(); return; }
    // Parfois l'appelant demande quoi faire en attendant : des consignes s'affichent
    let dit = t;
    if (QUOI_FAIRE_RE.test(t)) c.quoi = true;
    else if (!c.pro && !c.tpl.tpg && Math.random() < (CALMES.includes(c.tpl.m) ? 0.15 : c.p === '144' ? 0.55 : 0.35)) {
      const q2 = pick1(QUOI_FAIRE); c.log.push({ w: 'c', t: q2 }); c.quoi = true; dit = t + ' ' + q2;
    }
    ev.voix(dit, c); ev.tout(); return;
  }
  const qt = c.ql[q];
  // Trop paniqué pour répondre : il faut d'abord le calmer
  if (c.stress >= 2 && Math.random() < 0.65 || c.stress === 1 && q !== 'ou' && Math.random() < 0.25) {
    const t = pick1(PANIQUE); if (QUOI_FAIRE_RE.test(t) && !c.pro && !c.tpl.tpg) c.quoi = true;
    c.log.push({ w: 'o', t: qt }, { w: 'c', t }); ev.voix(t, c); ev.tout(); return;
  }
  c.asked.add(q);
  c.log.push({ w: 'o', t: qt });
  const ans = q === 'ou' && c.tpl.tpg && c.X.arret
    ? `L'arrêt ${c.X.arret}, à ${c.addr.commune}.${c.addr.num ? ` C'est à la hauteur du ${c.addr.rue} ${c.addr.num}.` : ''}`
    : q === 'ou'
    ? (c.addr.hw ? `Je suis sur l'autoroute, vers la jonction de ${c.addr.rue.replace(/^.*jonction de /, '')}.` : `C'est ${c.addr.rue} ${c.addr.num}, à ${c.addr.commune}.`)
    : q === 'vehtpg' ? (Math.random() < 0.85
      ? pick1([`Oui, c'est le ${TRAMS.includes(c.X.ligne!) ? 'tram' : 'bus'} ${c.X.ligne}, il y a le numéro ${c.X.vehicule} écrit dessus.`, `C'est la ligne ${c.X.ligne}… et le numéro du véhicule, attendez… ${c.X.vehicule}.`, `Le ${c.X.ligne}, numéro ${c.X.vehicule}.`])
      : `Euh… c'est le ${c.X.ligne}, le numéro… attendez, je m'approche… ${c.X.vehicule}.`)
    : q === 'tel' && c.pro ? "C'est le 022 802 002, la régulation."
    : q === 'tel' && c.tpl.canular && niveau() < 2 ? pick1(['Euh… mon numéro ? Pourquoi vous voulez mon numéro ?', "Euh… je ne le connais pas par cœur. (petit rire)"])
    : q === 'tel' ? `C'est le 07${Math.floor(rnd(6, 10))} ${Math.floor(rnd(100, 999))} ${Math.floor(rnd(10, 99))} ${Math.floor(rnd(10, 99))}.`
    : reponse(c, q) || pick1(["Je ne sais pas, venez vite s'il vous plaît !", 'Aucune idée… faites vite !', "Je n'en sais rien, moi !", 'Euh… je ne vois pas d\'ici.']);
  c.log.push({ w: 'c', t: ans });
  accorder(c, ans);
  if (q === 'ou') c.vague = false;
  else if (q === 'tel') { const n = ans.match(/0[\d ]+\d/); if (n) c.tel = n[0]; }
  else if (reponse(c, q)) c.infos.push(reponse(c, q)!);
  // Canular : un indice de temps en temps, puis l'appelant craque (jamais pendant l'appel en difficile, sauf parfois à la fin)
  if (c.tpl.canular && !c.revele) {
    const n = [...c.asked].filter((x) => x !== 'ou' && x !== 'tel').length, nv = niveau();
    if (nv < 2 && n >= 1 && !c.indiceDonne && Math.random() < (nv ? 0.4 : 1)) { c.indiceDonne = true; c.log.push({ w: 'c', t: pick1(INDICES_CANULAR) }); }
    if ((nv === 0 && n >= 2) || (nv === 1 && n >= 3 && Math.random() < 0.6)) { devoiler(c, ans); ev.tout(); return; }
  }
  if (!questionsDispo(c).length && !c.engaged) c.log.push({ w: 'i', t: 'Vous avez les informations utiles : choisissez le motif et engagez.' });
  ev.voix(ans, c); ev.tout();
}
/** Réponse de l'appelant à une question (tirée une fois au hasard parmi les variantes). */
function reponse(c: Appel, q: string): string | undefined {
  if (c.rep[q] != null) return c.rep[q];
  const a = c.tpl.a[q] ?? (q === 'vict' ? VICT_DEF[c.tpl.m] : undefined); if (a == null) return undefined;
  return (c.rep[q] = Array.isArray(a) ? pick1(a) : a);
}
/** Temps réel qui passe pendant l'appel (pas le temps du jeu) : l'appelant s'impatiente. */
export function tickAppel(dt: number) {
  const c = S.A[S.poste]; if (!c || c.revele) return;
  c.calme += dt;
  const L = c.pro
    ? (!c.engaged ? ['Allô, tu es toujours là ?', "Tu m'entends ? J'attends ta réponse.", "Bon, tu nous envoies quelqu'un ?", "Je reste en ligne, dis-moi quand c'est engagé."] : c.rassure ? ['Ok, je peux raccrocher ?'] : ["Tu engages quelqu'un ou pas ?", "Allô ? C'est parti de ton côté ?"])
    : c.tpl.tpg ? (!c.engaged ? ['Allô, vous êtes toujours là ?', "Vous m'entendez ? J'ai des passagers, il faut faire vite.", "Vous nous envoyez quelqu'un ?", 'Je reste en ligne, dites-moi quand c\'est engagé.'] : c.rassure ? ['Bon, je peux raccrocher ?'] : ["Vous engagez quelqu'un ou pas ?", 'Allô ? C\'est parti de votre côté ?'])
    : !c.engaged ? (c.stress ? PANIQUE.slice(0, 4) : IMPATIENCE) : c.rassure ? [ATTENTE_FIN] : ATTENTE_ENGAGE;
  const k = c.stress >= 2 ? 0.45 : c.stress ? 0.7 : 1;
  const seuils = (!c.engaged ? [15, 30, 50, 75] : c.rassure ? [25] : [12, 30]).map((x) => x * k);
  if (c.nag < seuils.length && c.calme >= seuils[c.nag]) {
    const t = L[c.nag];
    c.nag++; c.log.push({ w: 'c', t }); ev.voix(t, c); ev.tout();
  }
}
/** Engageable tout de suite : en caserne ou en train d'y rentrer. */
export const libre = (u: Unite) => (u.st === 'dispo' || u.st === 'retour') && u.apres == null;
export function propose(need: Record<string, number>, to: LngLat, p: Poste) {
  const out: Unite[] = [], av = UL.filter((u) => u.po === p && libre(u));
  // La police municipale d'abord ; une patrouille cantonale seulement si elle est bien plus près
  const cle = (k: string, u: Unite) => eta(u, to) + (k === 'PM' && u.t !== 'PM' ? 4 : 0);
  for (const k in need) av.filter((u) => fits(k, u.t) && !out.includes(u)).sort((a, b) => cle(k, a) - cle(k, b)).slice(0, need[k]).forEach((u) => out.push(u));
  return out.map((u) => u.id);
}
export function send(u: Unite, I: Inter) {
  // Un véhicule qui rentre de mission part directement, sans délai de départ
  partir(u, I.target, u.st === 'retour' ? 0 : TY[u.t][2]);
  u.st = 'route'; u.I = I.id;
  if (!I.units.includes(u.id)) I.units.push(u.id);
}
function reroute(u: Unite, to: LngLat) { partir(u, to, 0); u.st = 'route'; }
function goHome(u: Unite) { partir(u, u.b.p, 0); u.st = 'retour'; u.I = null; }
export function notify(I: Inter, q: Partenaire) {
  if (I.parts.includes(q)) return;
  I.parts.push(q); radio(I.p, `${PN[q]} avisé.`, undefined, 'CTA');
  S.demandes = S.demandes.filter((d) => !(d.I === I && d.type === 'part' && d.q === q));
}
export function engage() {
  const p = S.poste, c = S.A[p]; if (!c || !(c.sel.size || c.att.size) || !c.addrSel) return;
  const a = c.addrSel;
  const I: Inter = { id: c.id, p, c, target: a.p, ch: a, units: [], parts: [], t0: S.now, pen: {}, st: 'run', pa: partenairesRequis(c) };
  // Moyens supplémentaires que l'appel justifiait (réclamés en renfort s'ils manquent)
  if (c.tpl.plus && c.motif === c.tpl.m) I.extra = { ...c.tpl.plus };
  if (c.tpl.canular) I.pa = [];
  // Durée sur place : celle du motif, ajustée selon l'appel (gravité, blessés, appelant paniqué), entre 3 et 40 min
  const m0 = MOT[c.tpl.m].d;
  if (m0) I.dw = Math.round(Math.min(40, Math.max(3, m0 * rnd(0.65, 1.35) * (blesseSignale(c) ? 1.25 : 1) * (c.tpl.stress === 2 ? 1.2 : 1) * (CALMES.includes(c.tpl.m) ? 0.8 : 1) * (c.tpl.plus ? 1.2 : 1))) * 60);
  I.pa144 = !!c.tpl.pa?.includes('144') && c.p !== '144' && !I.pa.includes('144');
  S.inters.push(I);
  [...c.sel].forEach((id) => send(U[id], I));
  [...c.att].forEach((id) => (libre(U[id]) ? send(U[id], I) : mettreEnAttente(id, I)));
  radio(p, `Départ engagé « ${MOT[c.motif].l} » : ${[...c.sel].join(', ')}. ${fmtA(a)}.`, undefined, 'CTA');
  if (c.sel.size && Math.random() < 0.6) radio(p, pick1(ACK[p]), undefined, pick1([...c.sel]));
  [...c.parts].forEach((q) => aviser(I, q));
  c.engaged = I.id; c.calme = 0; c.nag = 0;
  if (REQ[c.tpl.m] && c.motif === c.tpl.m && c.tpl.a[REQ[c.tpl.m]] && !c.tpl.canular) I.infoA = S.now + rnd(60, 150);
  ev.tout();
}
/* ---------- Changer le motif après l'engagement ---------- */
/** Points perdus si on change le motif alors que des moyens ont déjà quitté leur base. */
export const PEN_MOTIF = 10;
/** Un moyen engagé a-t-il déjà quitté sa base (ou y est-il revenu) ? */
export const moyensPartis = (I: Inter) => I.units.some((id) => { const u = U[id]; return !u || u.I !== I.id || u.st !== 'route' || (u.tDep ?? 0) <= S.now; });
export function changerMotif(I: Inter, m: string) {
  const c = I.c; if (I.st !== 'run' || !MOT[m] || c.motif === m) return;
  const avant = c.motif;
  (I.motifs ||= []).push(avant);
  c.motif = m; c.prec = undefined;
  if (moyensPartis(I)) I.pen.motif = 1;
  radio(I.p, `Motif modifié : « ${MOT[m].l} » au lieu de « ${MOT[avant].l} ». ${fmtA(I.ch)}.`, undefined, 'CTA');
  ev.tout();
}
/** Écart entre le départ-type du motif choisi et les moyens engagés : types manquants, moyens libres à ajouter, moyens en trop. */
export function ecartEngagement(I: Inter) {
  const need: Record<string, number> = { ...MOT[I.c.motif].need }, reste = couverts(I);
  // D'abord les moyens du type exact, puis ceux qui peuvent le remplacer
  for (const exact of [true, false]) for (const k in need) {
    for (let i = 0; i < reste.length && need[k] > 0;) {
      if (exact ? reste[i].t === k : fits(k, reste[i].t)) { reste.splice(i, 1); need[k]--; } else i++;
    }
  }
  const manque = Object.entries(need).filter(([, n]) => n > 0);
  return { manque, ajout: propose(Object.fromEntries(manque), I.target, I.p), retour: reste.map((u) => u.id) };
}
/** Adapter l'engagement au nouveau motif : on envoie ce qui manque, on fait rentrer ce qui est en trop. */
export function adapterEngagement(I: Inter) {
  if (I.st !== 'run') return;
  const { ajout, retour } = ecartEngagement(I);
  for (const id of retour) {
    const u = U[id];
    if (u.apres === I.id) u.apres = undefined;
    else if (u.I === I.id) { goHome(u); I.units = I.units.filter((x) => x !== id); }
  }
  ajout.forEach((id) => send(U[id], I));
  const t = [ajout.length ? `en plus : ${ajout.join(', ')}` : '', retour.length ? `rentrent : ${retour.join(', ')}` : ''].filter(Boolean).join(' ; ');
  if (t) radio(I.p, `Engagement adapté « ${MOT[I.c.motif].l} » : ${t}.`, undefined, 'CTA');
  if (!missing(besoin(I), couverts(I)).length) S.demandes = S.demandes.filter((d) => d.I !== I || d.type !== 'moyens');
  ev.tout();
}
/** Une phrase parle-t-elle d'un blessé (et pas « pas de blessé ») ? */
const BLESSE = /bless|saign|par terre|frapp|inconscien|touss|coinc|ne bouge plus|a respiré|il a mal|brûlé la|au visage|se battent/i;
const parleBlesse = (t: string) => t.split(/[.!?…]+/).some((x) => BLESSE.test(x) && !/(pas|aucun|ni|personne n'est)\b[^,]*bless|\bnon\b/i.test(x));
/** L'appelant a-t-il signalé un blessé (dans son appel ou ses réponses) ? */
const blesseSignale = (c: Appel) => [c.open, ...c.infos].some(parleBlesse);
/** Partenaires à prévenir : ceux du scénario, plus les TPG si la route est fermée près d'un arrêt. */
function partenairesRequis(c: Appel): Partenaire[] {
  const pa = (c.tpl.pa || []).filter((q) => q !== c.p && (q !== '144' || blesseSignale(c)));
  if (FERME_ROUTE.includes(c.tpl.m) && c.route === 'fermee' && (c.addr.f & 8) && !c.tpl.tpg && !pa.includes('TPG')) pa.push('TPG');
  // Incident dans un bus ou un tram signalé par le chauffeur : la régulation TPG doit savoir que le véhicule est immobilisé
  if (c.tpl.tpg && !/^Régulation TPG/.test(c.open) && !pa.includes('TPG')) pa.push('TPG');
  // Personne disparue : les TPG passent un avis de recherche à leurs conducteurs
  if (c.tpl.m === 'disp' && !pa.includes('TPG')) pa.push('TPG');
  return pa;
}
/** Raccrocher : si rien n'a été engagé, l'appel est clôturé sans suite. */
export function raccrocher() {
  const c = S.A[S.poste]; if (!c) return;
  if (!c.engaged) { closeNo(); return; }
  if (c.attache == null && !c.rassure) {
    const I = S.inters.find((I) => I.id === c.engaged);
    if (I) { I.pen.conf = 1; if (Math.random() < 0.6) I.confA = S.now + rnd(60, 150); }
  }
  if (c.attache != null) {
    const ok = c.lien === c.attache, why: string[] = [];
    let s = pickPen(c, ok ? 100 : 0, why);
    if (c.indice) { s -= 5; why.push('indice de motif utilisé (−5)'); } if (c.mauvaises) { s -= 5 * c.mauvaises; why.push(`mauvaise consigne donnée à l'appelant (−${5 * c.mauvaises})`); }
    why.push(ok ? (c.rappel ? 'rappel rattaché à son intervention' : 'doublon bien rattaché') : 'appel rattaché à la mauvaise intervention');
    s = Math.max(0, s);
    S.score += s; S.done.push({ l: (c.rappel ? 'Rappel : ' : 'Doublon : ') + MOT[c.tpl.m].l, a: fmtA(c.addr), s, why, p: c.p, d: detailAppel(c) });
  }
  S.A[S.poste] = null; ev.silence(); ev.tout();
}
/** Rattacher l'appel en cours à une intervention existante. */
export function rattacher(id: number) {
  const c = S.A[S.poste], I = S.inters.find((I) => I.id === id); if (!c || !I) return;
  c.engaged = I.id; c.attache = I.id; c.calme = 0; c.nag = 0;
  c.log.push({ w: 'i', t: `Appel rattaché à l'intervention « ${MOT[I.c.motif].l} », ${fmtA(I.ch)}.` });
  ev.tout();
}
/** Interventions en cours à moins de 600 m d'un point (pour proposer le rattachement). */
export function intersProches(p: LngLat, po: Poste) {
  return S.inters.filter((I) => I.p === po && I.st === 'run' && km(I.target, p) < 0.6).map((I) => ({ I, d: Math.round(km(I.target, p) * 1000) }));
}

/* ---------- Demandes des chefs d'intervention et lignes partenaires ---------- */
let seqD = 1;
function demande(I: Inter, type: Demande['type'], texte: string, q?: Partenaire, info?: string) {
  if (S.demandes.some((d) => d.I === I && d.type === type && d.q === q)) return;
  S.demandes.push({ id: seqD++, I, type, q, info, texte, t: S.now });
}
/** Aviser un partenaire = l'appeler : la ligne s'ouvre tout de suite, ou après celle en cours. */
export function aviser(I: Inter, q: Partenaire) {
  if (I.parts.includes(q) || (S.ligne && S.ligne.I === I && S.ligne.q === q) || S.aAppeler.some((x) => x.I === I && x.q === q)) return;
  // Le porte-parole n'est pas un service d'urgence : on le prévient d'un clic, sans appel
  if (q === 'PRESSE') { notify(I, q); radio(I.p, 'Porte-parole informé, il gère les journalistes.', 'ok', 'CTA'); ev.tout(); return; }
  S.aAppeler.push({ I, q });
  if (!S.ligne) ligneSuivante();
  ev.tout();
}
function ligneSuivante() {
  const x = S.aAppeler.shift(); if (!x) return;
  S.ligne = { I: x.I, q: x.q, appelant: x.appelant, etape: 0, log: [], opts: [], err: 0, dec: performance.now() + rnd(1500, 3500) };
}
/** Rappeler l'appelant pour lui demander l'information que les équipes réclament. */
export function rappelerAppelant(d: Demande) {
  const I = d.I; if (!I.c.tel || !d.info) return;
  if ((S.ligne && S.ligne.appelant && S.ligne.I === I) || S.aAppeler.some((x) => x.I === I && x.appelant)) return;
  S.aAppeler.push({ I, q: I.p, appelant: d.info });
  if (!S.ligne) ligneSuivante();
  ev.tout();
}
/** Pas de numéro pour rappeler : on annule la mission, et le score tombe à zéro. */
export function annulerMission(I: Inter) {
  if (I.st !== 'run') return;
  I.pen.annulee = 1;
  S.demandes = S.demandes.filter((d) => d.I !== I);
  radio(I.p, `Mission « ${MOT[I.c.motif].l} » annulée faute d'informations.`, 'warn', 'CTA');
  close(I); ev.tout();
}
/** Annuler une intervention en cours : tous les moyens rentrent. */
export function annulerInter(I: Inter, raison: 'canular' | 'autre') {
  if (I.st !== 'run') return;
  I.annulR = raison;
  S.demandes = S.demandes.filter((d) => d.I !== I);
  S.aAppeler = S.aAppeler.filter((x) => x.I !== I);
  radio(I.p, `Intervention « ${MOT[I.c.motif].l} » annulée (${raison === 'canular' ? 'canular' : 'autre raison'}), tous les moyens rentrent.`, 'warn', 'CTA');
  close(I); ev.tout();
}
export function appelerPartenaire(d: Demande) { aviser(d.I, d.q!); }
// Quand le partenaire décroche, sa présentation et sa question sont lues d'une traite (sinon la 2e coupe la 1re)
let tampon: string[] | null = null;
const ditPart = (L: Ligne2, t: string) => { L.log.push({ w: 'c', t }); if (tampon) { tampon.push(t); return; } if (L.appelant) ev.voix(t, L.I.c); else ev.voixLigne(t, L.q); };
/** Appelé à chaque image : le partenaire décroche après quelques sonneries. */
export function tickLigne() {
  const L = S.ligne; if (!L || L.log.length || performance.now() < L.dec) return;
  if (L.appelant) {
    const c = L.I.c, q = L.appelant;
    ditPart(L, c.pro ? pick1(['Oui, je t\'écoute.', 'Oui, salut, dis-moi.']) : pick1(['Allô ?', 'Oui, allô ?', "Allô ? C'est les secours ? Ils arrivent ?", 'Oui ? Vous avez des nouvelles ?']));
    const autres = Object.keys(c.ql).filter((k) => k !== q && k !== 'calmer' && k !== 'rassure' && k !== 'ou' && k !== 'tel' && !QCACHE[c.tpl.m]?.includes(k));
    L.opts = shuffle([c.ql[q], ...shuffle(autres).slice(0, 2).map((k) => c.ql[k])]);
    ev.tout(); return;
  }
  tampon = [];
  ditPart(L, L.q === '117' || L.q === '118' || L.q === '144' ? ACCUEIL[L.q] : `${LIGNE[L.q]}, j'écoute.`);
  questionPartenaire();
  const dit = tampon.join(' '); tampon = null;
  ev.voixLigne(dit, L.q);
  ev.tout();
}
function bonneAdresse(L: Ligne2) { return fmtA(L.I.ch); }
/** Ce que le partenaire doit savoir pour cette intervention. */
export function besoinPart(I: Inter, q: Partenaire) {
  if (q === 'TPG' && I.c.tpl.m === 'disp') return 'Avis de recherche à diffuser aux conducteurs';
  if (q === 'TPG') return I.c.tpl.tpg || tpgTiers(I.c) ? 'Véhicule immobilisé, ligne interrompue' : 'Route fermée, dévier les lignes';
  return BESOIN_PART[I.c.tpl.m]?.[q] || DEMANDES_PART[q][0];
}
function bonBesoin(L: Ligne2) { return besoinPart(L.I, L.q); }
/** Les TPG veulent savoir quel véhicule est bloqué. */
const avecVehicule = (L: Ligne2) => L.q === 'TPG' && (!!L.I.c.tpl.tpg || tpgTiers(L.I.c)) && !!L.I.c.X.vehicule;
const bonVehicule = (L: Ligne2) => `Ligne ${L.I.c.X.ligne}, véhicule ${L.I.c.X.vehicule}`;
const etapes = (L: Ligne2) => (avecVehicule(L) ? 3 : 2);
function questionPartenaire() {
  // L'opérateur doit retaper lui-même les données (adresse, besoin, véhicule) : plus de choix proposés
  const L = S.ligne!;
  L.opts = []; L.txt = ''; L.txt2 = '';
  if (L.etape === 0) ditPart(L, pick1(["C'est pour quelle adresse ?", 'Oui, quelle adresse ?', "C'est où ?"]));
  else if (L.etape === 1) {
    // Le besoin se choisit dans une liste ; seules les données (adresse, ligne, véhicule) se tapent
    ditPart(L, pick1(["D'accord. Et tu as besoin de nous pour quoi ?", 'Noté. Il te faut quoi de notre part ?', "Ok, et c'est pour quoi exactement ?"]));
    const b = bonBesoin(L);
    L.opts = shuffle([b, ...shuffle(DEMANDES_PART[L.q].filter((x) => x !== b)).slice(0, 2)]);
  }
  else if (L.etape === 2 && avecVehicule(L)) ditPart(L, pick1(['Quelle ligne et quel numéro de véhicule ?', "C'est quel véhicule ? J'ai besoin de la ligne et du numéro.", 'Tu as le numéro du véhicule ?']));
}
/** Étape en cours de la ligne partenaire : ce que l'opérateur doit taper. */
export const etapeLigne = (L: Ligne2): 'adresse' | 'besoin' | 'vehicule' | null =>
  L.appelant || L.fini || !L.log.length ? null : L.etape === 0 ? 'adresse' : L.etape === 1 ? null : L.etape === 2 && avecVehicule(L) ? 'vehicule' : null;
export function repondrePartenaire(rep: string) {
  const L = S.ligne; if (!L) return;
  L.log.push({ w: 'o', t: rep });
  if (L.appelant) {
    const I = L.I, c = I.c, q = L.appelant;
    if (rep !== c.ql[q]) {
      L.opts = L.opts.filter((o) => o !== rep);
      ditPart(L, c.pro ? pick1(["Je te l'ai déjà dit, non ?", 'Ça, je ne peux pas te dire.']) : pick1(["Euh… je vous l'ai déjà dit, non ?", "Mais pourquoi vous me demandez ça ? C'est quoi le problème ?", 'Je… je ne sais pas, ça change quoi ?']));
      ev.tout(); return;
    }
    const ans = reponse(c, q) || "Je ne sais pas, je n'ai pas bien vu.";
    ditPart(L, ans);
    c.asked.add(q); c.infos.push(ans); I.pen.info = (I.pen.info || 0) + 1;
    S.demandes = S.demandes.filter((d) => !(d.I === I && d.type === 'info'));
    radio(I.p, `Information transmise : ${ans}`, 'ok', 'CTA');
    L.opts = []; L.fini = true; ev.tout(); return;
  }
  const bon = L.etape === 0 ? bonneAdresse(L) : L.etape === 1 ? bonBesoin(L) : bonVehicule(L);
  // Le partenaire ne peut pas savoir si on se trompe : il note ce qu'on lui dit, l'erreur se paie au bilan
  const norm = (x: string) => x.toLowerCase().replace(/\s+/g, ' ').trim();
  if (norm(rep) !== norm(bon)) {
    L.err++; L.I.pen.ligne = (L.I.pen.ligne || 0) + 1;
    (L.I.errLigne ||= []).push(`${PN[L.q] || LIGNE[L.q] || L.q}, ${L.etape === 0 ? 'adresse' : L.etape === 1 ? 'besoin' : 'véhicule'} : « ${rep} » au lieu de « ${bon} »`);
  }
  if (L.etape === 2) { const m = /Ligne (.*), véhicule (.*)/.exec(rep); if (m) { L.dl = m[1]; L.dv = m[2]; } }
  L.txt = ''; L.txt2 = '';
  L.etape++;
  if (L.etape >= etapes(L)) {
    ditPart(L, L.q === 'TPG' ? (avecVehicule(L)
      ? pick1([`Compris, je bloque la ligne ${L.dl ?? L.I.c.X.ligne} et j'envoie ${pick1(['une voiture d\'intervention', 'une voiture radio'])} sur place pour le véhicule ${L.dv ?? L.I.c.X.vehicule}.`, `D'accord, on met en place des bus de remplacement sur la ${L.dl ?? L.I.c.X.ligne}. Tiens-nous au courant quand le véhicule peut repartir.`])
      : L.I.c.tpl.m === 'disp' ? pick1(["Ok, je passe l'avis de recherche à tous les conducteurs du secteur. On te rappelle si un conducteur signale quelque chose.", "C'est noté, on fait l'annonce sur le réseau. Je te tiens au courant."])
      : pick1(["Bien reçu, on dévie les lignes du secteur. Préviens-nous à la réouverture.", "Ok, je fais passer l'info aux conducteurs, on contourne. Merci."])) : pick1(["C'est noté, on s'en occupe. Merci !", "Bien reçu, on envoie quelqu'un.", "D'accord, c'est pris en compte. Bonne fin d'intervention.", 'Ok, on gère de notre côté. Merci pour l\'info.'])
      // La police dit tout de suite si elle ferme la route : on sait s'il faut prévenir les TPG
      + (L.q === '117' && L.I.c.route ? ' ' + (L.I.c.route === 'fermee' ? pick1(['On va fermer la route le temps de l\'intervention.', 'On ferme la route, ça bloque tout.']) : pick1(['On sécurise juste, on laisse passer la circulation.', 'On ne ferme pas, on balise et ça passe sur une voie.'])) : ''));
    L.opts = []; L.fini = true;
    notify(L.I, L.q);
  } else questionPartenaire();
  ev.tout();
}
export function finLigne() { const L = S.ligne; if (L && L.log.length) (L.I.lignes ||= []).push({ q: L.appelant ? "Rappel de l'appelant" : (L.q === '117' || L.q === '118' || L.q === '144' ? PN[L.q] : LIGNE[L.q] || L.q), log: L.log.slice() }); S.ligne = null; ev.silence(); ligneSuivante(); ev.tout(); }

/** Services requis pas encore avisés (ni en ligne, ni en attente d'appel). */
export const aPrevenir = (I: Inter) => I.pa.filter((q) => !I.parts.includes(q) && !(S.ligne && S.ligne.I === I && S.ligne.q === q) && !S.aAppeler.some((x) => x.I === I && x.q === q));

/* ---------- Annuler, mettre en attente, acheter des moyens ---------- */
/** Moyens qui comptent pour une intervention : engagés, plus ceux réservés pour après leur mission. */
export const couverts = (I: Inter) => UL.filter((u) => u.I === I.id || u.apres === I.id);
/** Annuler un moyen en route : il rentre, et ça coûte des points. */
export function annulerMoyen(id: string) {
  const u = U[id];
  if (u.apres != null) { u.apres = undefined; ev.tout(); return; }
  const I = S.inters.find((I) => I.id === u.I); if (!I || u.st !== 'route') return;
  goHome(u); I.units = I.units.filter((x) => x !== id);
  I.pen.annul = (I.pen.annul || 0) + 1;
  radio(I.p, `${id}, ordre annulé, on rentre.`, 'warn', id);
  ev.tout();
}
/** Durée du travail sur place, en secondes. */
export const dureeInter = (I: Inter) => I.dw ?? MOT[I.c.tpl.m].d * 60;
/** Dans combien de secondes un moyen sera libre (estimation). */
export function libreDans(u: Unite): number {
  if (u.st === 'dispo' || u.st === 'retour') return 0;
  const J = S.inters.find((I) => I.id === u.I); if (!J) return 0;
  const d = dureeInter(J);
  if (J.tw) return Math.max(30, d - (S.now - J.tw));
  return Math.max(0, (u.tArr || S.now) - S.now) + d + 120;
}
/** Réserver un moyen occupé : il part sur cette intervention dès qu'il a fini. */
export function mettreEnAttente(id: string, I: Inter) {
  const u = U[id]; if (u.apres != null || u.I === I.id) return;
  u.apres = I.id;
  radio(I.p, `${id} engagé sur « ${MOT[I.c.motif].l} » dès la fin de sa mission en cours.`, undefined, 'CTA');
  if (!missing(besoin(I), couverts(I)).length) S.demandes = S.demandes.filter((d) => d.I !== I || d.type !== 'moyens');
  ev.tout();
}
/** Moyens supplémentaires qu'on peut acheter avec les points de la partie. */
export const ACHATS: Record<Poste, [string, number][]> = {
  '118': [['VOL', 80], ['TP', 150], ['ECH', 200], ['DES', 200]],
  '144': [['AMB', 150], ['SMUR', 250]],
  '117': [['PM', 70], ['MOTO', 80], ['PAT', 100], ['CHIEN', 150], ['BRI', 200]],
};
/** Ajoute un moyen à la caserne qui a déjà ce type (sinon la première du poste). */
function ajouterMoyen(t: string, p: Poste): Unite {
  const b = BASES.find((b) => b.po === p && b.ts.includes(t)) || BASES.find((b) => b.po === p)!;
  let n = 1; while (U[t + n]) n++;
  const k = UL.filter((u) => u.b === b).length;
  const u: Unite = { id: t + n, t, b, po: p, k, pos: [...b.p] as LngLat, st: 'dispo', achete: true };
  U[u.id] = u; UL.push(u);
  return u;
}
export function acheter(t: string) {
  const p = S.poste, x = ACHATS[p].find(([k]) => k === t); if (!x || S.score < x[1]) return;
  const u = ajouterMoyen(t, p), b = u.b;
  S.score -= x[1];
  S.done.push({ l: `Achat : ${TY[t][0]}`, a: b.name, s: -x[1], why: ['moyen supplémentaire'], p });
  radio(p, `Nouveau moyen en service : ${u.id} (${TY[t][0]}), ${b.name}.`, 'ok', 'CTA');
  ev.tout();
}
function shuffle<T>(a: T[]) { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; }
export function renfort() {
  const R = S.reinf; if (!R) return;
  const I = R.I;
  [...R.sel].forEach((id) => send(U[id], I));
  if (R.sel.size) radio(S.poste, `Renfort engagé : ${[...R.sel].join(', ')}.`, undefined, 'CTA');
  [...R.parts].forEach((q) => aviser(I, q));
  if (!missing(besoin(I), couverts(I)).length) S.demandes = S.demandes.filter((d) => d.I !== I || d.type !== 'moyens');
  S.reinf = null; ev.tout();
}
const pickPen = (c: Appel, s: number, why: string[]) => {
  const pd = c.pick! - c.ring;
  if (pd > 30) { const x = Math.min(15, Math.floor((pd - 30) / 5)); why.push(`décroché après ${dur(pd)} (−${x})`); return s - x; }
  return s;
};
export function closeNo(raison: 'canular' | 'autre' = 'autre') {
  const p = S.poste, c = S.A[p]; if (!c) return;
  const why: string[] = [];
  let s = pickPen(c, 100, why);
  if (c.tpl.canular) { s = raison === 'canular' ? 150 : 100; why.length = 0; why.push(raison === 'canular' ? 'canular démasqué avant tout engagement (150)' : 'canular clos sans engagement, mais pas signalé comme canular (100)'); }
  else if (c.tpl.vers) { s = 30; why.length = 0; why.push(`appel à transférer ${VERS[c.tpl.vers]}, clos sans suite au lieu d'être transféré (30)`); }
  else if (!isNul(c.tpl.m)) { s = 0; why.push('appel urgent clôturé sans engagement (−100)'); } else why.push('appel non fondé bien identifié');
  if (c.indice) { s = Math.max(0, s - 5); why.push('indice de motif utilisé (−5)'); }
  S.score += s; S.done.push({ l: c.tpl.vers ? `Appel à transférer (${PN[c.tpl.vers]})` : MOT[c.tpl.m].l, a: fmtA(c.addr), s, why, p, d: detailAppel(c) });
  radio(p, `Appel clôturé sans suite${raison === 'canular' ? ', canular' : ''} (${s} pts).`, s ? 'ok' : 'warn', 'CTA');
  S.A[p] = null; ev.silence(); ev.tout();
}
/** Transférer l'appel à un autre service : il est clos ici, sans créer d'appel au poste cible (postes indépendants). */
export function transferer(q: Poste) {
  const p = S.poste, c = S.A[p]; if (!c || c.engaged || q === p) return;
  const why: string[] = [];
  let s: number;
  if (c.tpl.canular) { s = 50; why.push(`canular transféré ${VERS[q]} au lieu d'être démasqué (50)`); }
  else if (c.tpl.vers === q) { s = pickPen(c, 100, why); why.push(`appel bien transféré ${VERS[q]}`); }
  else if (c.tpl.vers) { s = 30; why.push(`transféré ${VERS[q]} au lieu du ${c.tpl.vers}, mauvais service (30)`); }
  else if (isNul(c.tpl.m)) { s = 30; why.push(`appel non fondé transféré ${VERS[q]} pour rien, mauvais service (30)`); }
  else { s = 0; why.push(`appel urgent transféré ${VERS[q]} au lieu d'engager des moyens, mauvais service (−100)`); }
  if (c.indice) { s = Math.max(0, s - 5); why.push('indice de motif utilisé (−5)'); }
  c.transfert = q;
  c.log.push({ w: 'o', t: `Ne quittez pas, je vous passe ${VERS_DIT[q]}.` }, { w: 'i', t: `Appel transféré ${VERS[q]}.` });
  S.score += s; S.done.push({ l: c.tpl.vers ? `Appel à transférer (${PN[c.tpl.vers]})` : MOT[c.tpl.m].l, a: fmtA(c.addr), s, why, p, d: detailAppel(c) });
  radio(p, `Appel transféré au ${CENTRALE[q]} (${s} pts).`, s >= 100 ? 'ok' : 'warn', 'CTA');
  S.A[p] = null; ev.silence(); ev.tout();
}
export function missing(need: Record<string, number>, us: Unite[]) {
  const r = { ...need };
  for (const u of us) { const k = Object.keys(r).find((k) => r[k] > 0 && fits(k, u.t)); if (k) r[k]--; }
  return Object.entries(r).filter(([, n]) => n > 0);
}
export const besoin = (I: Inter) => { const n = { ...MOT[I.c.tpl.m].need }; for (const k in I.extra || {}) n[k] = (n[k] || 0) + I.extra![k]; return n; };
function upInter(I: Inter) {
  if (I.st !== 'run') return;
  // Personne sur place depuis trop longtemps : l'appelant rappelle
  if (!I.arr && !I.rappele && !I.c.lien && !isNul(I.c.tpl.m) && !I.c.tpl.canular) {
    I.rappelA = I.rappelA || I.t0 + rnd(6, 9) * 60;
    if (S.now > I.rappelA) {
      const prem = Math.min(...I.units.map((id) => U[id]).filter((u) => u.I === I.id).map((u) => u.tArr || Infinity));
      if (prem - S.now > 90) rappel(I); else I.rappele = true;
    }
  }
  // Les équipes réclament l'information indispensable qu'on n'a pas demandée
  if (I.infoA && S.now > I.infoA) {
    I.infoA = undefined;
    const q = REQ[I.c.tpl.m];
    if (!I.c.asked.has(q)) { radio(I.p, `Merci de rappeler l'appelant. ${INFO_DEM[q]}`, 'urgent', I.units[0] || 'CTA'); demande(I, 'info', INFO_DEM[q], undefined, q); }
  }
  S.demandes = S.demandes.filter((d) => !(d.I === I && d.type === 'info' && I.c.asked.has(d.info!)));
  if (I.confA && I.confA > 0 && S.now > I.confA) { if (!I.arr) rappelConf(I); else I.confA = -1; }
  const us = I.units.map((id) => U[id]).filter((u) => u.I === I.id);
  const on = us.filter((u) => u.st === 'place');
  if (!on.length) return;
  if (km(I.target, I.c.addr.p) > 0.05) {
    I.pen.addr = 1;
    radio(I.p, `Personne à cette adresse. L'appelant se trouve ${fmtA(I.c.addr)}, on s'y rend.`, 'warn', on[0].id);
    I.target = I.c.addr.p; I.ch = I.c.addr; us.forEach((u) => reroute(u, I.target)); return;
  }
  // Canular : rien sur place, les équipes attendent qu'on lève le dispositif
  if (I.c.tpl.canular) {
    if (!I.arr) {
      I.arr = true; I.chef = on[0].id; I.canA = S.now + 10 * 60;
      radio(I.p, pick1(["Sur place : rien à signaler, personne n'a appelé et aucun sinistre. Ça ressemble à un canular.", "Sur place, on ne trouve rien. Les voisins ne sont au courant de rien, probablement un canular."]), 'warn', I.chef);
    } else if (S.now > I.canA!) { radio(I.p, 'Toujours rien, on lève le dispositif et on rentre.', 'warn', I.chef); close(I); }
    return;
  }
  const m = MOT[I.c.tpl.m];
  if (!I.arr) {
    const chef = on[0].id; I.chef = chef;
    I.arr = true; radio(I.p, `${pick1(SUR_PLACE[I.p])}, ${fmtA(I.ch)}.`, undefined, chef);
    if (isNul(m.id)) { I.pen.nul = 1; radio(I.p, 'Rien à signaler sur place, appel non fondé. On rentre.', 'warn', chef); close(I); return; }
    const mi = missing(besoin(I), us);
    if (mi.length) {
      I.pen.miss = mi.reduce((s, [, n]) => s + n, 0);
      const t = `Demande de renfort : ${mi.map(([k, n]) => n + ' × ' + TY[k][0]).join(', ')}.`;
      radio(I.p, t, 'urgent', chef); demande(I, 'moyens', t);
    }
    // Aucun blessé signalé au téléphone, mais l'équipe sur place peut en trouver un
    if (I.pa144 && !I.parts.includes('144')) {
      const reel = [reponse(I.c, 'vict'), reponse(I.c, 'quoi')].some((t) => t && parleBlesse(t));
      if (reel || Math.random() < 0.35) { I.pa.push('144'); radio(I.p, pick1(['On a un blessé sur place, faites venir le 144.', 'Une personne blessée ici, il nous faut une ambulance.']), 'urgent', chef); }
    }
    if (I.c.route) radio(I.p, I.c.route === 'fermee' ? pick1(['On ferme la route le temps de l\'intervention.', 'Route fermée dans les deux sens pour le moment.']) : pick1(['On sécurise les lieux, la circulation est maintenue.', 'Balisage en place, la circulation passe sur une voie.']), undefined, chef);
    for (const q of I.pa.filter((q) => !I.parts.includes(q))) {
      const t = `Prévenir ${PN[q]} (${besoinPart(I, q).toLowerCase()}).`;
      radio(I.p, `Demandons ${PN[q]} sur place.`, 'warn', chef); demande(I, 'part', t, q);
    }
    // Grosse intervention : du monde, des journalistes… il faut prévenir le porte-parole
    const gros = Object.values(besoin(I)).reduce((a, b) => a + b, 0) >= 4 || ['gaz', 'arme', 'avp', 'inc', 'f_app'].includes(m.id);
    if (gros && !I.pa.includes('PRESSE') && Math.random() < 0.3) {
      I.pa.push('PRESSE');
      radio(I.p, 'Beaucoup de curieux et des journalistes sur place, prévenez le porte-parole.', 'warn', chef);
      demande(I, 'part', "Prévenir le porte-parole (intervention d'envergure, journalistes sur place).", 'PRESSE');
    }
    // Parfois le feu est plus important que prévu
    if (/^f_|brous/.test(m.id) && Math.random() < 0.2) {
      I.extra = { ...I.extra, TP: (I.extra?.TP || 0) + 1 };
      const t = 'Feu plus important que prévu, demandons 1 × Tonne-pompe.';
      radio(I.p, t, 'urgent', chef); demande(I, 'moyens', t);
    }
  }
  // Les demandes de moyens disparaissent quand les moyens sont engagés
  S.demandes = S.demandes.filter((d) => d.I !== I || d.type !== 'moyens' || missing(besoin(I), couverts(I)).length > 0);
  if (!I.tw) { if (!missing(besoin(I), on).length) { I.tw = S.now; radio(I.p, 'Moyens au complet, intervention en cours.', undefined, I.chef || on[0].id); } }
  else if (!I.prog && S.now - I.tw >= dureeInter(I) / 2 && PROGRES[m.id]) { I.prog = true; radio(I.p, pick1(PROGRES[m.id]), undefined, pick1(on).id); }
  else if (S.now - I.tw >= dureeInter(I)) close(I);
}
const nomM = (m: string, p?: string) => (MOT[m]?.l || m) + (p ? ` : ${p}` : '');
const listeN = (r: Record<string, number>) => Object.entries(r).filter(([, n]) => n > 0).map(([k, n]) => `${n} × ${TY[k]?.[0] || k}`).join(', ') || 'aucun';
/** Ce qui était attendu face à ce qui a été fait, pour le détail d'un appel au bilan. */
export function detailAppel(c: Appel, I?: Inter): Detail {
  const corr: Corr[] = [];
  const motifOk = c.motif === c.tpl.m && (!c.tpl.prec || !PREC[c.motif] || c.prec === c.tpl.prec);
  if (c.tpl.canular) corr.push({ k: 'Nature', att: 'Canular', fait: I ? (I.annulR === 'canular' ? 'Moyens engagés puis annulés (canular)' : I.annulR ? 'Moyens engagés puis annulés' : 'Moyens engagés') : 'Clos sans engager', ok: !I || I.annulR === 'canular' });
  else if (!c.tpl.vers) corr.push({ k: 'Motif', att: nomM(c.tpl.m, PREC[c.tpl.m] ? c.tpl.prec : undefined), fait: c.motif ? nomM(c.motif, c.prec || undefined) + (I?.motifs?.length ? ` (modifié en cours de route, d'abord ${I.motifs.map((x) => `« ${MOT[x]?.l || x} »`).join(' puis ')})` : '') : (I ? '—' : c.transfert ? 'Transféré' : 'Clos sans engager'), ok: c.motif ? motifOk : isNul(c.tpl.m) && !c.transfert });
  if (I) {
    corr.push({ k: 'Adresse', att: fmtA(c.addr), fait: fmtA(I.ch), ok: !I.pen.addr });
    if (!c.tpl.canular && !isNul(c.tpl.m)) {
      const need = besoin(I), envoy: Record<string, number> = {};
      for (const id of I.units) { const t = U[id]?.t; if (t) envoy[t] = (envoy[t] || 0) + 1; }
      corr.push({ k: 'Moyens', att: listeN(need), fait: I.units.map((id) => `${id} (${TY[U[id].t]?.[0] || U[id].t})`).join(', ') || 'aucun', ok: !I.pen.miss && I.units.length <= Object.values(need).reduce((a, b) => a + b, 0) });
      if (I.pa.length || I.parts.length) corr.push({ k: 'Partenaires', att: I.pa.map((q) => PN[q] || q).join(', ') || 'aucun', fait: I.parts.map((q) => PN[q] || q).join(', ') || 'aucun', ok: I.pa.every((q) => I.parts.includes(q)) });
    }
    for (const e of I.errLigne || []) { const m = /^(.*?) : « (.*) » au lieu de « (.*) »$/.exec(e); if (m) corr.push({ k: m[1], att: m[3], fait: m[2], ok: false }); }
  }
  if (c.tpl.vers || c.transfert) corr.push({ k: 'Transfert', att: c.tpl.vers ? PN[c.tpl.vers] : 'aucun', fait: c.transfert ? PN[c.transfert] : I ? 'aucun, moyens engagés' : 'aucun, clos sans suite', ok: c.tpl.vers === c.transfert });
  if (c.quoi && c.bonne) {
    const mauv = (c.donnees || []).filter((x) => x !== c.bonne);
    corr.push({ k: 'Consigne', att: c.bonne, fait: [...mauv, ...(c.donnees?.includes(c.bonne) ? [c.bonne] : [])].join(' / ') || 'aucune', ok: !mauv.length && !!c.donnees?.includes(c.bonne) });
  }
  return { log: c.log.slice(), lignes: I?.lignes?.slice() || [], corr };
}
function scoreOf(I: Inter) {
  const c = I.c, m = MOT[c.tpl.m]; const why: string[] = [];
  if (c.tpl.canular) {
    if (I.annulR === 'canular') return { s: 100, why: ['canular reconnu, intervention annulée (100)'] };
    if (I.annulR) return { s: 60, why: ['intervention annulée, mais pas signalée comme canular (60)'] };
    return { s: 15, why: ["canular : l'intervention n'a jamais été annulée (15)"] };
  }
  if (I.annulR && isNul(c.tpl.m)) return { s: 50, why: ['appel non fondé, moyens rappelés avant d\'arriver (50)'] };
  if (I.annulR) return { s: 0, why: [`vraie intervention annulée${I.annulR === 'canular' ? ' en la prenant pour un canular' : ''} (0)`] };
  let s = pickPen(c, 100, why);
  const ed = I.t0 - c.pick!;
  if (ed > 120) { const x = Math.min(30, Math.floor((ed - 120) / 10)); s -= x; why.push(`engagement après ${dur(ed)} (−${x})`); }
  if (c.motif !== c.tpl.m) { s -= 25; why.push(`motif choisi « ${MOT[c.motif].l} » au lieu de « ${m.l} » (−25)`); }
  if (I.pen.addr) { s -= 30; why.push('mauvaise adresse (−30)'); }
  if (I.pen.miss) { s -= 15 * I.pen.miss; why.push(`${I.pen.miss} moyen(s) manquant(s) à l'arrivée (−${15 * I.pen.miss})`); }
  const nonAvises = I.pa.filter((q) => !I.parts.includes(q)).length;
  if (c.tpl.prec && PREC[c.motif] && c.motif === c.tpl.m) {
    if (!c.prec) { s -= 5; why.push('précision du motif non renseignée (−5)'); }
    else if (c.prec !== c.tpl.prec) { s -= 10; why.push(`précision « ${c.prec} » au lieu de « ${c.tpl.prec} » (−10)`); }
  }
  if (I.pen.motif) { s -= PEN_MOTIF; why.push(`motif changé après le départ des moyens (−${PEN_MOTIF})`); }
  if (I.pen.annul) { s -= 5 * I.pen.annul; why.push(`${I.pen.annul} moyen(s) annulé(s) en route (−${5 * I.pen.annul})`); }
  if (I.pen.info) { s -= 5; why.push("il a fallu rappeler l'appelant pour une info indispensable (−5)"); }
  if (I.pen.infoKo) { s -= 15; why.push('info réclamée par les équipes jamais transmise (−15)'); }
  if (I.pen.annulee) { s = 0; why.push("mission annulée faute d'informations (0 pt)"); }
  if (c.indice) { s -= 5; why.push('indice de motif utilisé (−5)'); } if (c.mauvaises) { s -= 5 * c.mauvaises; why.push(`mauvaise consigne donnée à l'appelant (−${5 * c.mauvaises})`); }
  if (I.pen.conf) { s -= 10; why.push("secours non confirmés à l'appelant (−10)"); }
  if (nonAvises) { s -= 15 * nonAvises; why.push(`partenaire non avisé (−${15 * nonAvises})`); }
  if (I.pen.ligne) { s -= 10 * I.pen.ligne; why.push(`mauvaise info donnée au partenaire (−${10 * I.pen.ligne})`); }
  if (I.pen.rappel) { s -= 10; why.push("l'appelant a dû rappeler (−10)"); }
  if (c.lien != null) { s -= 30; why.push('doublon : il fallait rattacher à l\'intervention existante (−30)'); }
  if (I.pen.nul) { s -= 50; why.push('moyens engagés pour un appel non fondé (−50)'); }
  const need = Object.values(besoin(I)).reduce((a, b) => a + b, 0), ex = I.units.length - need;
  if (ex > 0 && !I.pen.nul) { const x = Math.min(20, ex * 5); s -= x; why.push(`${ex} moyen(s) en trop (−${x})`); }
  if (MINOR.includes(m.id) && I.units.some((id) => U[id].t === 'VOL')) { s += 10; why.push('volontaires engagés, les pros restent libres (+10)'); }
  if (I.parts.includes('PRESSE')) { s += 10; why.push('porte-parole prévenu (+10)'); }
  if (!why.length) why.push('traitement parfait');
  return { s: Math.max(0, s), why };
}
function close(I: Inter) {
  I.st = 'fini';
  if (S.demandes.some((d) => d.I === I && d.type === 'info')) I.pen.infoKo = 1;
  S.demandes = S.demandes.filter((d) => d.I !== I);
  I.units.forEach((id) => {
    const u = U[id]; if (u.I !== I.id) return;
    const J = u.apres != null ? S.inters.find((J) => J.id === u.apres && J.st === 'run') : null;
    u.apres = undefined;
    if (J) { send(u, J); radio(J.p, `${u.id} quitte « ${MOT[I.c.motif].l} » et part sur « ${MOT[J.c.motif].l} ».`, undefined, u.id); }
    else goHome(u);
  });
  UL.forEach((u) => { if (u.apres === I.id) u.apres = undefined; });
  const r = scoreOf(I); S.score += r.s;
  S.done.push({ l: MOT[I.c.tpl.m].l, a: fmtA(I.c.addr), s: r.s, why: r.why, p: I.p, d: detailAppel(I.c, I) });
  // Bilan de l'équipe quand l'intervention a vraiment eu lieu
  const bl = !I.c.tpl.canular && !I.annulR && !I.pen.nul && !I.pen.annulee && I.tw && BILAN[I.c.tpl.m];
  const bilan = bl ? pick1(bl).replace('{hop}', pick1(HOPITAUX)).replace('{poste}', pick1(POSTES_POLICE)) + ' ' : '';
  radio(I.p, `${bilan}Fin d'intervention « ${MOT[I.c.tpl.m].l} », on rentre. (${r.s} pts)`, 'ok', I.chef || I.units[0] || 'CTA');
}
export function radio(p: Poste, m: string, k?: 'ok' | 'warn' | 'urgent', de = 'CTA') {
  S.radio[p].unshift({ t: S.now, m, k, de, p });
  S.radio[p].length = Math.min(S.radio[p].length, 60);
  ev.radio(p);
}

/* ---------- Boucle de simulation ---------- */
export function step() {
  for (const p of POSTES) {
    if (!S.multi && p !== S.poste) continue;
    if (S.now >= S.next[p]) {
      // « Stopper les appels » : le service continue, mais plus aucun nouvel appel n'arrive
      if (!S.stopAppels && S.Q[p].length < (S.evt ? 6 : 3) && !(Math.random() < 0.25 && doublon(p))) newCall(p);
      // Gros événement : vague d'appels, encore plus forte pendant le premier quart d'heure
      const vague = S.evt ? S.evt.rythme * (S.now - (S.evt.fin - S.evt.duree * 60) < 15 * 60 ? 1.6 : 1.2) : 1;
      const rythme = heureBoost(Math.floor((S.now % 86400) / 3600)).rythme * S.meteo.rythme * vague * S.diff;
      S.next[p] = S.now + rnd(150, 320) / rythme;
    }
  }
  // Bavardage des équipes disponibles, de temps en temps
  if (!S.ambA) S.ambA = S.now + rnd(120, 300);
  else if (S.now > S.ambA) {
    S.ambA = S.now + rnd(360, 900);
    const dispo = UL.filter((u) => u.po === S.poste && u.st === 'dispo' && (S.poste !== '117' || /^(PAT|PM|MOTO)$/.test(u.t)));
    const L = AMBIANCE[S.poste].filter((t) => t !== S.ambDernier);
    if (dispo.length) { S.ambDernier = pick1(L); radio(S.poste, S.ambDernier, undefined, pick1(dispo).id); }
  }
  // Gros événement : il démarre une fois dans le service, dure un moment, puis se termine
  if (S.evt && S.now > S.evt.fin) { radio(S.poste, `Fin de l'événement « ${S.evt.nom} », retour au calme.`, 'ok', 'CTA'); S.evt = null; ev.tout(); }
  else if (!S.evt && S.evtA && S.now > S.evtA) {
    S.evtA = 0;
    const E = S.evtMode === 'alea' ? pick1(EVENEMENTS) : EVENEMENTS.find((e) => e.id === S.evtMode);
    if (E) { S.evt = { ...E, fin: S.now + E.duree * 60 }; for (const q of POSTES) S.next[q] = Math.min(S.next[q], S.now + 20); radio(S.poste, `À toutes les unités : début de l'événement « ${E.nom} ». ${E.annonce} Attendez-vous à une vague d'appels.`, 'urgent', 'CTA'); ev.tout(); }
  }
  for (const u of UL) {
    if (u.st !== 'route' && u.st !== 'retour') continue;
    if (S.now >= u.tArr!) { u.pos = [...u.to!] as LngLat; u.st = u.st === 'retour' ? 'dispo' : 'place'; }
    else if (S.now > u.tDep!) {
      const f = (S.now - u.tDep!) / (u.tArr! - u.tDep!);
      u.pos = u.traj ? surTrajet(u.traj, f) : [u.from![0] + (u.to![0] - u.from![0]) * f, u.from![1] + (u.to![1] - u.from![1]) * f];
    }
  }
  S.inters.forEach(upInter);
}

/** Prise de service sur un poste, avec les moyens achetés pour de bon. */
export function demarrer(p: Poste, o: { heure: number; meteo: string; evt: string; diff?: string }) {
  S.poste = p; S.multi = false; S.run = true;
  S.now = o.heure * 3600; S.meteo = o.meteo === 'alea' ? meteoAuHasard() : METEOS.find((m) => m.id === o.meteo) || METEOS[0];
  S.temp = rnd(S.meteo.t[0], S.meteo.t[1]); S.vent = Math.round(rnd(S.meteo.v[0], S.meteo.v[1]));
  S.diff = DIFFICULTES.find((d) => d.id === o.diff)?.rythme ?? 1;
  S.evtMode = o.evt; S.evtA = o.evt === 'aucun' ? 0 : S.now + rnd(12, 35) * 60;
  if (o.evt === 'alea' && Math.random() < 0.35) S.evtA = 0;
  for (const [t, n] of Object.entries(SAVE.moyens[p])) for (let i = 0; i < n; i++) ajouterMoyen(t, p);
  S.next = { '118': 1e12, '144': 1e12, '117': 1e12 }; S.next[p] = S.now + 20;
  radio(p, 'Prise de service. Bonne garde !', 'ok', 'CTA');
  ev.tout();
}
/** Indice : le motif attendu, contre 5 points. */
export function demanderIndice() {
  const c = S.A[S.poste]; if (!c || c.indice) return;
  c.indice = true;
  c.log.push({ w: 'i', t: c.tpl.vers ? `Indice : ce n'est pas pour nous, transférez l'appel ${VERS[c.tpl.vers]}. (−5)` : isNul(c.tpl.m) ? "Indice : rien ne justifie d'engager des moyens, clôturez sans suite. (−5)" : `Indice : le motif est « ${MOT[c.tpl.m].l} ». (−5)` });
  ev.tout();
}
/** Points du service versés à la banque (une seule fois, même si on reprend après le bilan). */
let verse = 0;
export function encaisser() {
  const d = S.score - verse; if (!d) return 0;
  SAVE.banque = Math.max(0, SAVE.banque + d); verse = S.score; sauver();
  return d;
}
export function changerPoste(p: Poste) {
  S.poste = p; S.reinf = null;
  if (S.next[p] < S.now + 20) S.next[p] = S.now + 40;
  ev.tout();
}
export { G };
