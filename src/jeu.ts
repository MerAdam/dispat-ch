// Moteur du jeu : appels, engagements, déplacements, interventions, score.
import { POSTES, TY, MOT, SCEN, NAME, PN, fits, isNul, MINOR, QS, ACCUEIL, IMPATIENCE, RASSURER, REPONSE_OK, REPONSE_DEGEN, ATTENTE_ENGAGE, ATTENTE_FIN, type Poste, type Partenaire, type Scenario } from './data/regles';
import { G, adresseAuHasard, fmtA, type Adresse, type Base, type LngLat } from './data/lieux';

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
  I?: number | null; from?: LngLat; to?: LngLat; tDep?: number; tArr?: number;
}
export interface Ligne { w: 'c' | 'o' | 'i'; t: string }
export interface Appel {
  id: number; p: Poste; tpl: Scenario; addr: Adresse; ring: number; pick?: number; log: Ligne[];
  asked: Set<string>; addrSel: Adresse | null; adrTxt?: string; motTxt?: string; motif: string; sel: Set<string>; selKey: string;
  parts: Set<Partenaire>; pitch: number; rate: number; open: string;
  vague: boolean; engaged?: number; calme: number; nag: number; added: string[];
  tel?: string; infos: string[]; rassure: boolean;
}
export interface Inter {
  id: number; p: Poste; c: Appel; target: LngLat; ch: Adresse; units: string[]; parts: Partenaire[];
  t0: number; pen: { addr?: number; miss?: number; part?: number; nul?: number }; st: 'run' | 'fini'; arr?: boolean; tw?: number; chef?: string;
}
export interface Bilan { l: string; a: string; s: number; why: string[]; p: Poste }
export interface MsgRadio { t: number; m: string; k?: 'ok' | 'warn'; de: string; p: Poste }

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
  reinf: null as null | { I: Inter; sel: Set<string>; parts: Set<Partenaire>; added: string[] },
  /** Fenêtre d'appel réduite pour voir la carte. */
  reduit: false,
  /** Intervention affichée en détail. */
  det: null as number | null,
  /** Véhicule suivi par la carte. */
  suivi: null as string | null,
};

/** Le rendu s'abonne ici pour être prévenu des changements. */
export const ev = {
  appel: (_p: Poste) => {},
  radio: (_p: Poste) => {},
  tout: () => {},
  sonnerie: (_p: Poste) => {},
  voix: (_t: string, _c: Appel) => {},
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

/** Temps d'arrivée estimé en minutes (ligne droite × détour moyen, en attendant le vrai réseau routier). */
export const eta = (u: Unite, to: LngLat) => { const T = TY[u.t]; return T[2] + (km(u.pos, to) * (T[3] ? 1 : 1.4)) / T[1] * 60; };

/* ---------- Appels ---------- */
export function newCall(p: Poste, tpl?: Scenario, addr?: Adresse, vague?: boolean) {
  tpl = tpl || pick1(SCEN[p]);
  addr = addr || adresseAuHasard(tpl.pool);
  if (vague == null) vague = !tpl.xf && !addr.hw && Math.random() < 0.4;
  const L = vague ? `à ${addr.commune}` : fmtA(addr);
  const c: Appel = {
    id: S.seq++, p, tpl, addr, ring: S.now, log: [], asked: new Set(), addrSel: null, motif: '', sel: new Set(), selKey: '',
    parts: new Set(), pitch: rnd(0.85, 1.25), rate: rnd(1, 1.15), open: tpl.o(L),
    vague, calme: 0, nag: 0, added: [], infos: [], rassure: false,
  };
  S.Q[p].push(c);
  ev.sonnerie(p);
  ev.appel(p);
}
function xfer(to: Poste, from: Poste, mid: string, addr: Adresse) {
  const m = MOT[mid];
  newCall(to, {
    m: mid, xf: true, pool: 'u', pa: [],
    a: { quoi: `Les ${NAME[from].toLowerCase()} sont engagés. Il nous faut vos moyens : ${m.l.toLowerCase()}.` },
    o: () => `Ici le ${from}, on vous transfère une demande : ${m.l.toLowerCase()}, ${fmtA(addr)}.`,
  }, addr, false);
}
export function pickCall(id: number) {
  const p = S.poste; if (S.A[p]) return;
  const i = S.Q[p].findIndex((c) => c.id === id); if (i < 0) return;
  const c = S.Q[p].splice(i, 1)[0];
  c.pick = S.now; c.log.push({ w: 'o', t: ACCUEIL[p] }, { w: 'c', t: c.open }); S.A[p] = c; S.reinf = null; S.det = null; S.reduit = false; c.calme = 0;
  ev.voix(c.open, c); ev.tout();
}
/** Questions à proposer maintenant : elles s'enchaînent selon l'appel. */
export function questionsDispo(c: Appel): [string, string][] {
  const extra: [string, string][] = c.engaged && !c.rassure ? [['rassure', RASSURER]] : [];
  return extra.concat(QS[c.p].filter(([q]) => {
    if (c.asked.has(q)) return false;
    if (q === 'ou') return c.vague;
    if (c.tpl.xf) return q === 'quoi';
    if (q === 'quoi') return true;
    return c.asked.has('quoi');
  }));
}
/** L'opérateur a agi : l'appelant se calme. */
export const agir = (c: Appel | null | undefined) => { if (c) { c.calme = 0; } };
export function ask(q: string) {
  const c = S.A[S.poste]; if (!c || c.asked.has(q)) return;
  agir(c); c.nag = 0;
  if (q === 'rassure') {
    c.rassure = true;
    const t = Math.random() < 0.15 ? pick1(REPONSE_DEGEN) : pick1(REPONSE_OK);
    c.log.push({ w: 'o', t: RASSURER }, { w: 'c', t }); ev.voix(t, c); ev.tout(); return;
  }
  c.asked.add(q);
  c.log.push({ w: 'o', t: QS[S.poste].find((x) => x[0] === q)![1] });
  const ans = q === 'ou'
    ? (c.addr.hw ? `Je suis sur l'autoroute, vers la jonction de ${c.addr.rue.replace(/^.*jonction de /, '')}.` : `C'est ${c.addr.rue} ${c.addr.num}, à ${c.addr.commune}.`)
    : q === 'tel' ? `C'est le 07${Math.floor(rnd(6, 10))} ${Math.floor(rnd(100, 999))} ${Math.floor(rnd(10, 99))} ${Math.floor(rnd(10, 99))}.`
    : c.tpl.a[q] || pick1(["Je ne sais pas, venez vite s'il vous plaît !", 'Aucune idée… faites vite !']);
  c.log.push({ w: 'c', t: ans });
  if (q === 'ou') c.vague = false;
  else if (q === 'tel') c.tel = ans.replace(/^C'est le |\.$/g, '');
  else if (c.tpl.a[q]) c.infos.push(c.tpl.a[q]);
  if (!questionsDispo(c).length && !c.engaged) c.log.push({ w: 'i', t: 'Vous avez les informations utiles : choisissez le motif et engagez.' });
  ev.voix(ans, c); ev.tout();
}
/** Temps réel qui passe pendant l'appel (pas le temps du jeu) : l'appelant s'impatiente. */
export function tickAppel(dt: number) {
  const c = S.A[S.poste]; if (!c) return;
  c.calme += dt;
  const L = !c.engaged ? IMPATIENCE : c.rassure ? [ATTENTE_FIN] : ATTENTE_ENGAGE;
  const seuils = !c.engaged ? [15, 30, 50, 75] : c.rassure ? [25] : [12, 30];
  if (c.nag < seuils.length && c.calme >= seuils[c.nag]) {
    const t = L[c.nag];
    c.nag++; c.log.push({ w: 'c', t }); ev.voix(t, c); ev.tout();
  }
}
export function propose(need: Record<string, number>, to: LngLat, p: Poste) {
  const out: Unite[] = [], av = UL.filter((u) => u.po === p && u.st === 'dispo');
  for (const k in need) av.filter((u) => fits(k, u.t) && !out.includes(u)).sort((a, b) => eta(a, to) - eta(b, to)).slice(0, need[k]).forEach((u) => out.push(u));
  return out.map((u) => u.id);
}
export function send(u: Unite, I: Inter) {
  u.st = 'route'; u.I = I.id; u.from = [...u.pos] as LngLat; u.to = I.target;
  u.tDep = S.now + TY[u.t][2] * 60; u.tArr = S.now + eta(u, I.target) * 60;
  if (!I.units.includes(u.id)) I.units.push(u.id);
}
function reroute(u: Unite, to: LngLat) { const t = eta(u, to) - TY[u.t][2]; u.from = [...u.pos] as LngLat; u.to = to; u.tDep = S.now; u.tArr = S.now + t * 60; u.st = 'route'; }
function goHome(u: Unite) { const t = eta(u, u.b.p) - TY[u.t][2]; u.st = 'retour'; u.I = null; u.from = [...u.pos] as LngLat; u.to = u.b.p; u.tDep = S.now; u.tArr = S.now + t * 60; }
export function notify(I: Inter, q: Partenaire) {
  if (I.parts.includes(q)) return;
  I.parts.push(q); radio(I.p, `${PN[q]} avisé.`, undefined, 'CTA');
  const mx = I.c.tpl.x && I.c.tpl.x[q];
  if (mx && q !== 'SIG') xfer(q, I.p, mx, I.c.addr);
}
export function engage() {
  const p = S.poste, c = S.A[p]; if (!c || !c.sel.size || !c.addrSel) return;
  const a = c.addrSel;
  const I: Inter = { id: c.id, p, c, target: a.p, ch: a, units: [], parts: [], t0: S.now, pen: {}, st: 'run' };
  S.inters.push(I);
  [...c.sel].forEach((id) => send(U[id], I));
  radio(p, `Départ engagé « ${MOT[c.motif].l} » : ${[...c.sel].join(', ')}. ${fmtA(a)}.`, undefined, 'CTA');
  [...c.parts].forEach((q) => notify(I, q));
  c.engaged = I.id; c.calme = 0; c.nag = 0;
  ev.tout();
}
/** Raccrocher : si rien n'a été engagé, l'appel est clôturé sans suite. */
export function raccrocher() {
  const c = S.A[S.poste]; if (!c) return;
  if (!c.engaged) { closeNo(); return; }
  S.A[S.poste] = null; ev.silence(); ev.tout();
}
export function renfort() {
  const R = S.reinf; if (!R) return;
  const I = R.I;
  [...R.sel].forEach((id) => send(U[id], I));
  if (R.sel.size) radio(S.poste, `Renfort engagé : ${[...R.sel].join(', ')}.`, undefined, 'CTA');
  [...R.parts].forEach((q) => notify(I, q));
  S.reinf = null; ev.tout();
}
const pickPen = (c: Appel, s: number, why: string[]) => {
  const pd = c.pick! - c.ring;
  if (pd > 30) { const x = Math.min(15, Math.floor((pd - 30) / 5)); why.push(`décroché après ${dur(pd)} (−${x})`); return s - x; }
  return s;
};
export function closeNo() {
  const p = S.poste, c = S.A[p]; if (!c) return;
  const why: string[] = [];
  let s = pickPen(c, 100, why);
  if (!isNul(c.tpl.m)) { s = 0; why.push('appel urgent clôturé sans engagement'); } else why.push('appel non fondé bien identifié');
  S.score += s; S.done.push({ l: MOT[c.tpl.m].l, a: fmtA(c.addr), s, why, p });
  radio(p, `Appel clôturé sans suite (${s} pts).`, s ? 'ok' : 'warn', 'CTA');
  S.A[p] = null; ev.silence(); ev.tout();
}
export function missing(need: Record<string, number>, us: Unite[]) {
  const r = { ...need };
  for (const u of us) { const k = Object.keys(r).find((k) => r[k] > 0 && fits(k, u.t)); if (k) r[k]--; }
  return Object.entries(r).filter(([, n]) => n > 0);
}
function upInter(I: Inter) {
  if (I.st !== 'run') return;
  const us = I.units.map((id) => U[id]).filter((u) => u.I === I.id);
  const on = us.filter((u) => u.st === 'place');
  if (!on.length) return;
  if (km(I.target, I.c.addr.p) > 0.05) {
    I.pen.addr = 1;
    radio(I.p, `Personne à cette adresse. L'appelant se trouve ${fmtA(I.c.addr)}, on s'y rend.`, 'warn', on[0].id);
    I.target = I.c.addr.p; I.ch = I.c.addr; us.forEach((u) => reroute(u, I.target)); return;
  }
  const m = MOT[I.c.tpl.m];
  if (!I.arr) {
    const chef = on[0].id; I.chef = chef;
    I.arr = true; radio(I.p, `Sur place, ${fmtA(I.ch)}.`, undefined, chef);
    if (isNul(m.id)) { I.pen.nul = 1; radio(I.p, 'Rien à signaler sur place, appel non fondé. On rentre.', 'warn', chef); close(I); return; }
    const mi = missing(m.need, us);
    if (mi.length) { I.pen.miss = mi.reduce((s, [, n]) => s + n, 0); radio(I.p, `Demande de renfort : ${mi.map(([k, n]) => n + ' × ' + TY[k][0]).join(', ')}.`, 'warn', chef); }
    const pm = (I.c.tpl.pa || []).filter((q) => !I.parts.includes(q));
    if (pm.length) { I.pen.part = pm.length; radio(I.p, `Demandons ${pm.map((q) => PN[q]).join(', ')} sur place. Faites-le via « Renforcer ».`, 'warn', chef); }
  }
  if (!I.tw) { if (!missing(m.need, on).length) { I.tw = S.now; radio(I.p, 'Moyens au complet, intervention en cours.', undefined, I.chef || on[0].id); } }
  else if (S.now - I.tw >= m.d * 60) close(I);
}
function scoreOf(I: Inter) {
  const c = I.c, m = MOT[c.tpl.m]; const why: string[] = [];
  let s = pickPen(c, 100, why);
  const ed = I.t0 - c.pick!;
  if (ed > 120) { const x = Math.min(30, Math.floor((ed - 120) / 10)); s -= x; why.push(`engagement après ${dur(ed)} (−${x})`); }
  if (c.motif !== c.tpl.m) { s -= 25; why.push(`motif choisi « ${MOT[c.motif].l} » au lieu de « ${m.l} » (−25)`); }
  if (I.pen.addr) { s -= 30; why.push('mauvaise adresse (−30)'); }
  if (I.pen.miss) { s -= 15 * I.pen.miss; why.push(`${I.pen.miss} moyen(s) manquant(s) à l'arrivée (−${15 * I.pen.miss})`); }
  if (I.pen.part) { s -= 15 * I.pen.part; why.push(`partenaire non avisé (−${15 * I.pen.part})`); }
  if (I.pen.nul) { s -= 50; why.push('moyens engagés pour un appel non fondé (−50)'); }
  const need = Object.values(m.need).reduce((a, b) => a + b, 0), ex = I.units.length - need;
  if (ex > 0 && !I.pen.nul) { const x = Math.min(20, ex * 5); s -= x; why.push(`${ex} moyen(s) en trop (−${x})`); }
  if (MINOR.includes(m.id) && I.units.some((id) => U[id].t === 'VOL')) { s += 10; why.push('volontaires engagés, les pros restent libres (+10)'); }
  if (!why.length) why.push('traitement parfait');
  return { s: Math.max(0, s), why };
}
function close(I: Inter) {
  I.st = 'fini';
  I.units.forEach((id) => { const u = U[id]; if (u.I === I.id) goHome(u); });
  const r = scoreOf(I); S.score += r.s;
  S.done.push({ l: MOT[I.c.tpl.m].l, a: fmtA(I.c.addr), s: r.s, why: r.why, p: I.p });
  radio(I.p, `Fin d'intervention « ${MOT[I.c.tpl.m].l} », on rentre. (${r.s} pts)`, 'ok', I.chef || I.units[0] || 'CTA');
}
export function radio(p: Poste, m: string, k?: 'ok' | 'warn', de = 'CTA') {
  S.radio[p].unshift({ t: S.now, m, k, de, p });
  S.radio[p].length = Math.min(S.radio[p].length, 60);
  ev.radio(p);
}

/* ---------- Boucle de simulation ---------- */
export function step() {
  for (const p of POSTES) {
    if (!S.multi && p !== S.poste) continue;
    if (S.now >= S.next[p]) { if (S.Q[p].length < 3) newCall(p); S.next[p] = S.now + rnd(150, 320) * (p === S.poste ? 1 : 1.8); }
  }
  for (const u of UL) {
    if (u.st !== 'route' && u.st !== 'retour') continue;
    if (S.now >= u.tArr!) { u.pos = [...u.to!] as LngLat; u.st = u.st === 'retour' ? 'dispo' : 'place'; }
    else if (S.now > u.tDep!) {
      const f = (S.now - u.tDep!) / (u.tArr! - u.tDep!);
      u.pos = [u.from![0] + (u.to![0] - u.from![0]) * f, u.from![1] + (u.to![1] - u.from![1]) * f];
    }
  }
  S.inters.forEach(upInter);
}

export function demarrer(multi: boolean) {
  S.multi = multi; S.run = true;
  S.next = { '118': S.now + 20, '144': S.now + (multi ? 120 : 20), '117': S.now + (multi ? 200 : 20) };
  radio('118', 'Prise de service. Bonne garde !', 'ok', 'CTA');
  ev.tout();
}
export function changerPoste(p: Poste) {
  S.poste = p; S.reinf = null;
  if (S.next[p] < S.now + 20) S.next[p] = S.now + 40;
  ev.tout();
}
export { G };
