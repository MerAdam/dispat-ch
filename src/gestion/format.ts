// Format texte des appels : Pablo colle un ou plusieurs appels, ou copie un appel existant.
import { POSTES, QS, QV, NAME, type Lieu, type Partenaire, type Pool, type Poste } from '../data/regles';
import { EVENEMENTS } from '../data/ambiance';
import type { AppelEd, Effectif, Nb } from '../contenu';

export const POOLS: [Pool, string][] = [['u', 'en ville'], ['r', 'à la campagne'], ['hw', "sur l'autoroute"], ['*', 'partout']];
export const LIEUX: [Lieu, string][] = [['eau', "près de l'eau"], ['bar', "près d'un bar"], ['magasin', "près d'un magasin"], ['arret', "près d'un arrêt TPG"], ['parking', "près d'un parking"], ['axe', 'sur un grand axe']];
export const TONS = ['calme', 'stressé', 'paniqué'];
export const QUI: [AppelEd['qui'], string][] = [['temoin', 'témoin ou proche'], ['moi', 'victime elle-même'], ['tpg', 'conducteur TPG']];
export const SERVICES: Record<Partenaire, string> = { '118': '118', '144': '144', '117': '117', SIG: 'SIG', TPG: 'TPG', FAUNE: 'garde-faune', PRESSE: 'porte-parole' };
export const libelleQ = (p: Poste, q: string) => QS[p].find((x) => x[0] === q)?.[1] || q;

export const appelVide = (p: Poste, m = ''): AppelEd => ({ nom: '', p, m, prec: '', pool: 'u', lieu: '', stress: null, qui: 'temoin', o: [''], d: '', a: {}, qp: {}, notes: {}, pa: [], plus: {}, w: 1, canular: false, evt: '', vers: '' });

const plat = (s: string) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[’`]/g, "'").replace(/\s+/g, ' ').trim();

/* ---------- Écrire ---------- */
export function versTexte(e: AppelEd, E: Effectif): string {
  const L: string[] = [], M = E.motifs[e.m];
  const rep = (t: string) => t + (e.notes[t] ? ` | ${e.notes[t]}` : '');
  if (e.nom) L.push(`Nom : ${e.nom}`);
  L.push(`Service : ${e.p}`, `Motif : ${M?.l || e.m}`);
  if (e.prec) L.push(`Précision : ${e.prec}`);
  L.push(`Lieu : ${[POOLS.find((x) => x[0] === e.pool)![1], LIEUX.find((x) => x[0] === e.lieu)?.[1]].filter(Boolean).join(', ')}`);
  if (e.stress != null) L.push(`Ton : ${TONS[e.stress]}`);
  L.push(`Qui appelle : ${QUI.find((x) => x[0] === e.qui)![1]}`);
  if (e.o.length > 1) L.push('Première phrase :', ...e.o.map((t, i) => `  ${i + 1}. ${t}`)); else L.push(`Première phrase : ${e.o[0] || ''}`);
  L.push('Réponses :');
  const ordre = [...QS[e.p].map(([q]) => q), ...Object.keys(e.qp).filter((q) => /^x\d/.test(q))].filter((q) => e.a[q]?.length);
  for (const q of ordre) {
    const propre = /^x\d/.test(q);
    L.push(`- ${propre ? e.qp[q] : libelleQ(e.p, q)}`);
    if (!propre && e.qp[q]) L.push(`  Formulation : ${e.qp[q]}`);
    e.a[q].forEach((t, i) => L.push(`  ${i + 1}. ${rep(t)}`));
  }
  if (e.pa.length) L.push(`Autres services à prévenir : ${e.pa.map((q) => SERVICES[q]).join(', ')}`);
  if (e.d) L.push(`Deuxième appelant : ${e.d}`);
  if (Object.keys(e.plus).length) L.push(`Moyens en plus : ${Object.entries(e.plus).map(([t, n]) => `${n} ${t}`).join(', ')}`);
  if (e.canular) L.push('Canular : oui');
  if (e.vers) L.push(`À transférer au : ${e.vers}`);
  if (e.evt) L.push(`Événement : ${EVENEMENTS.find((x) => x.id === e.evt)?.nom || e.evt}`);
  if (e.w !== 1) L.push(`Fréquence : ${String(e.w).replace('.', ',')}`);
  return L.join('\n');
}

/* ---------- Lire ---------- */
export interface Lu { e: AppelEd; /** Motif écrit mais introuvable. */ motifInconnu: string; erreurs: string[]; avis: string[] }
type Cle = 'nom' | 'service' | 'motif' | 'prec' | 'lieu' | 'ton' | 'qui' | 'phrase' | 'reponses' | 'services' | 'second' | 'plus' | 'canular' | 'vers' | 'evt' | 'freq' | 'part';
const CLES: [Cle, RegExp][] = [
  ['nom', /^nom( de l'appel)?$/], ['service', /^service$/], ['motif', /^motif$/], ['prec', /^(precision|sous-type)s?$/], ['lieu', /^lieu$/], ['ton', /^ton$/], ['qui', /^(qui appelle|appelant)$/],
  ['phrase', /^premieres? phrases?$/], ['reponses', /^(questions et )?reponses?$/], ['services', /^(autres )?services? a prevenir$|^autres services$/], ['second', /^(deuxieme|second) appelant$/],
  ['plus', /^moyens? en plus$/], ['canular', /^canular$/], ['vers', /^a transferer( au| a)?$|^transferer( au| a)?$/], ['evt', /^evenement$/], ['freq', /^frequence$/], ['part', /^particularites?$/],
];
/** « Clé : valeur », en ignorant ce qui est entre parenthèses dans la clé. */
function cle(l: string): [Cle, string] | null {
  const m = /^\s*(?:[-*•]\s*)?\**([^:?]{3,60}?)\**\s*:\s*\**\s*(.*)$/.exec(l); if (!m) return null;
  const k = plat(m[1].replace(/\([^)]*\)/g, '')), c = CLES.find(([, r]) => r.test(k));
  return c ? [c[0], m[2].trim()] : null;
}
const poste = (t: string): Poste | '' => POSTES.find((p) => t.includes(p)) || (/pompier|feu/.test(plat(t)) ? '118' : /sanitaire|ambulance|medical/.test(plat(t)) ? '144' : /police/.test(plat(t)) ? '117' : '');
/** À quelle question du jeu correspond cette ligne ? */
function question(p: Poste, t: string): string {
  const k = plat(t).replace(/\([^)]*\)/g, ''), std = QS[p].map(([q]) => q);
  for (const q of std) if ([libelleQ(p, q), ...(QV[q] || [])].some((x) => plat(x) === k)) return q;
  const R: [string, RegExp][] = [
    ['tel', /numero de rappel|votre numero|quel numero/], ['ou', /quelle adresse|ou etes-vous|adresse exacte/], ['quoi', /que se passe|qu'est-ce qui (se|s'est) passe|^quoi\b/],
    ['vict', /blesse|bloque|coince/], ['det', /que voyez-vous|decri\S* (moi )?ce que vous voyez|ce que vous voyez/], ['cons', /conscien|respire/], ['age', /\bage\b/], ['arme', /\barmes?\b|armee?s?\b/], ['desc', /decri|signalement|ressembl|description/],
  ];
  return R.find(([q, r]) => std.includes(q) && r.test(k))?.[0] || '';
}
/** Coupe le texte en appels : une ligne « Service : », un nouveau motif ou « --- » commence un nouvel appel. */
function blocs(t: string): string[][] {
  const out: string[][] = []; let b: string[] = [], vus = new Set<Cle>();
  const fin = () => { if (b.some((l) => l.trim())) out.push(b); b = []; vus = new Set(); };
  for (const l of t.replace(/\r/g, '').replace(/\u00a0|\u202f/g, ' ').split('\n')) {
    if (/^\s*(```.*|)\s*$/.test(l)) continue;
    if (/^\s*[-=_*]{3,}\s*$/.test(l)) { fin(); continue; }
    const c = cle(l);
    if (c && (((c[0] === 'service' || c[0] === 'nom') && [...vus].some((k) => k !== 'nom')) || (c[0] === 'motif' && vus.has('motif')))) fin();
    if (c) vus.add(c[0]);
    b.push(l);
  }
  fin();
  return out;
}
export function lireTexte(t: string, E: Effectif, defaut: Poste): Lu[] { return blocs(t).map((b) => lireBloc(b, E, defaut)); }

function lireBloc(lignes: string[], E: Effectif, defaut: Poste): Lu {
  const erreurs: string[] = [], avis: string[] = [], champs: Partial<Record<Cle, string>> = {}, perdues: string[] = [];
  const phrases: string[] = [], qr: { t: string; form: string; rep: string[]; num?: boolean }[] = [];
  let ou: Cle | '' = '';
  for (const l of lignes) {
    const c = cle(l);
    if (c) { ou = c[0]; if (ou === 'phrase') { if (c[1]) phrases.push(c[1]); } else if (ou !== 'reponses') champs[ou] = c[1]; continue; }
    const num = /^\s*(?:[-*•]\s*)?\d+\s*[.)]\s*(.*)$/.exec(l), puce = /^\s*[-*•–]\s*(.*)$/.exec(l), s = l.trim();
    if (ou === 'phrase') { const v = (num?.[1] ?? puce?.[1] ?? s).trim(); if (v) { if (num || puce || !phrases.length) phrases.push(v); else phrases[phrases.length - 1] += ' ' + v; } continue; }
    if (ou === 'reponses') {
      const q = qr[qr.length - 1], f = /^\s*formulation\s*:\s*(.*)$/i.exec(l);
      if (f) { if (q) q.form = f[1].trim(); continue; }
      if (num) { if (!num[1].trim()) continue; if (q) { q.rep.push(num[1].trim()); q.num = true; } else perdues.push(s); continue; }
      const v = (puce?.[1] ?? s).trim();
      if (/^\(/.test(v)) { qr.push({ t: '', form: '', rep: [] }); continue; } // « (questions du service…) » laissé du modèle
      // Une puce après des réponses numérotées est une nouvelle question, même sans point d'interrogation
      if ((/\?\s*:?$/.test(v) && (puce || !q || q.rep.length)) || (puce && v && (!q || q.num))) qr.push({ t: v.replace(/\s*:$/, ''), form: '', rep: [] });
      else if (q && puce) q.rep.push(v);
      else if (q?.rep.length) q.rep[q.rep.length - 1] += ' ' + v;
      else perdues.push(s);
      continue;
    }
    if (ou && champs[ou] !== undefined) { champs[ou] = (champs[ou] + ' ' + s).trim(); continue; }
    perdues.push(s);
  }

  // Service et motif
  const tm = (champs.motif || '').trim(), ps = poste(champs.service || '');
  const cherche = (p: Poste | '') => {
    const L = Object.entries(E.motifs).filter(([, m]) => !p || m.p === p), k = plat(tm); if (!k) return undefined;
    const partiel = L.filter(([, m]) => plat(m.l).includes(k));
    return L.find(([id, m]) => plat(m.l) === k || id === tm) || (partiel.length === 1 ? partiel[0] : undefined);
  };
  const trouve = cherche(ps), p: Poste = ps || trouve?.[1].p || defaut;
  const e = appelVide(p, trouve?.[0] || ''); e.o = phrases; e.nom = champs.nom || '';
  if (!ps) (trouve ? avis : erreurs).push(trouve ? `Service pas indiqué : ${p} d'après le motif.` : 'Le service (118, 144 ou 117) manque.');
  if (!tm) erreurs.push('Le motif manque.');
  const M = E.motifs[e.m];

  const pr = (champs.prec || '').trim();
  if (pr) { const x = M?.prec.find((v) => plat(v) === plat(pr)); e.prec = x || pr; if (M && !x) avis.push(`La précision « ${pr} » n'existe pas pour ce motif : elle sera ajoutée.`); }
  else if (M?.prec.length) avis.push('Ce motif a des précisions, mais aucune n\'est indiquée.');

  const li = plat(champs.lieu || '');
  if (li) {
    e.pool = /autoroute/.test(li) ? 'hw' : /campagne|champ|village/.test(li) ? 'r' : /partout/.test(li) ? '*' : 'u';
    e.lieu = /\beau\b|riviere|lac|rhone|arve/.test(li) ? 'eau' : /\bbar\b|restaurant/.test(li) ? 'bar' : /magasin|commerce/.test(li) ? 'magasin' : /arret/.test(li) ? 'arret' : /parking/.test(li) ? 'parking' : /\baxe\b|grande route/.test(li) ? 'axe' : '';
    if (e.pool === 'u' && !e.lieu && !/ville|urbain/.test(li)) avis.push(`Lieu « ${champs.lieu} » pas reconnu : ce sera en ville.`);
  }
  const ton = plat(champs.ton || '');
  // Le modèle laissé tel quel (« calme, stressé ou paniqué ») ne choisit rien
  if (ton && !/,| ou /.test(ton)) { e.stress = /paniqu/.test(ton) ? 2 : /stress|inquiet/.test(ton) ? 1 : /calme/.test(ton) ? 0 : null; if (e.stress == null) avis.push(`Ton « ${champs.ton} » pas reconnu : selon le motif.`); }
  const qui = plat(champs.qui || '');
  if (qui && !/,.*,/.test(qui)) e.qui = /tpg|chauffeur de bus|conduct\S* (du|de) (bus|tram)/.test(qui) ? 'tpg' : /elle-meme|lui-meme|^(la )?victime$/.test(qui) ? 'moi' : 'temoin';

  // Réponses
  for (const { t: tq, form, rep } of qr) {
    if (!rep.length) continue;
    let q = tq ? question(p, tq) : '';
    if (q === 'ou' || q === 'tel') { avis.push(`« ${tq} » : le jeu répond tout seul à cette question.`); continue; }
    if (!q || e.a[q]) { let n = 1; while (e.a['x' + n]) n++; q = 'x' + n; e.qp[q] = tq || 'Autre question ?'; if (tq) avis.push(`« ${tq} » devient une question propre à cet appel.`); else erreurs.push('Des réponses n\'ont pas de question.'); }
    else if (form) e.qp[q] = form;
    e.a[q] = rep.map((r) => { const i = r.indexOf('|'); if (i < 0) return r; const v = r.slice(0, i).trim(), n = r.slice(i + 1).trim(); if (n) e.notes[v] = n; return v; }).filter(Boolean);
  }

  // Le reste
  const s = plat(champs.services || '');
  if (s && !/^(aucun|non|-)/.test(s)) {
    const R: [Partenaire, RegExp][] = [['118', /118|pompier/], ['144', /144|sanitaire|ambulance/], ['117', /117|police/], ['SIG', /\bsig\b/], ['TPG', /\btpg\b/], ['FAUNE', /faune/], ['PRESSE', /porte-parole|presse/]];
    e.pa = R.filter(([q, r]) => q !== p && r.test(s)).sort((x, y) => s.search(x[1]) - s.search(y[1])).map(([q]) => q);
    if (!e.pa.length) avis.push(`Services « ${champs.services} » pas reconnus.`);
  }
  const vide = (v?: string) => !v || /^(aucun|non|-)\.?$/.test(plat(v));
  if (!vide(champs.second)) e.d = champs.second!;
  const moyens = (v: string): Nb => { const r: Nb = {}; for (const m of v.matchAll(/(\d+)\s*[x×]?\s*([^,;]+)/g)) { const k = plat(m[2]), T = Object.entries(E.types).find(([id, x]) => id.toLowerCase() === k || plat(x.l) === k); if (T) r[T[0]] = +m[1]; else avis.push(`Moyen « ${m[2].trim()} » inconnu.`); } return r; };
  if (!vide(champs.plus)) e.plus = moyens(champs.plus!);
  const part = plat(champs.part || '');
  if (/^oui|^vrai/.test(plat(champs.canular || '')) || /\bcanular/.test(part)) e.canular = true;
  const v = champs.vers ? poste(champs.vers) : /transfer/.test(part) ? poste(part) : '';
  if (v && v !== p) e.vers = v;
  const ev = plat((champs.evt || '') + ' ' + part);
  if (ev.trim()) e.evt = EVENEMENTS.find((x) => ev.includes(plat(x.nom)))?.id || (/\bfetes?\b/.test(ev) ? 'fetes' : /match/.test(ev) ? 'match' : /bouchon/.test(ev) ? 'bouchon' : '');
  if (champs.evt && !vide(champs.evt) && !e.evt) avis.push(`Événement « ${champs.evt} » pas reconnu.`);
  const fr = plat(champs.freq || ''), fn = parseFloat(fr.replace(',', '.'));
  if (fr) e.w = isFinite(fn) && fn > 0 ? Math.min(5, Math.max(0.05, fn)) : /rare/.test(fr) ? 0.3 : /souvent|frequent/.test(fr) ? 2 : 1;
  else if (/\brare/.test(part)) e.w = 0.3;
  if (part && !e.canular && !e.vers && !e.evt && e.w === 1) avis.push(`Particularité pas comprise : « ${champs.part} ».`);

  for (const x of perdues) avis.push(`Ligne pas comprise : « ${x.slice(0, 80)} ».`);
  const bal = (x: string) => x.replace(/\[\s*adresse\s*\]/gi, '[adresse]').replace(/\[\s*arr[eê]t\s*\]/gi, '[arrêt]').replace(/\[\s*ligne\s*\]/gi, '[ligne]').replace(/\[\s*v[eé]hicule\s*\]/gi, '[véhicule]').replace(/\[\s*cours d['’]eau\s*\]/gi, "[cours d'eau]");
  e.o = e.o.map(bal); e.d = bal(e.d);
  return { e, motifInconnu: trouve ? '' : tm, erreurs, avis };
}

/** Ce qui empêche un appel de marcher (erreurs) ou qui mérite un coup d'œil (avis). */
export function controler(e: AppelEd, E: Effectif): { erreurs: string[]; avis: string[] } {
  const erreurs: string[] = [], avis: string[] = [], M = E.motifs[e.m], o = e.o.filter((x) => x.trim());
  if (!M || M.p !== e.p) erreurs.push('Choisis un motif.');
  if (!o.length) erreurs.push('Écris au moins une première phrase.');
  if (!e.a.quoi?.some((x) => x.trim())) erreurs.push('Il faut au moins une réponse à « Que se passe-t-il ? ».');
  for (const q in e.qp) if (/^x\d/.test(q) && !e.qp[q].trim()) erreurs.push('Une question ajoutée n\'a pas de texte.');
  const nul = M && !Object.keys(M.need).length;
  if (o.some((x) => !x.includes('[adresse]') && !x.includes('[arrêt]')) && !(nul && !e.vers)) avis.push('Il manque [adresse] dans une première phrase : l\'appelant ne dira pas où il est.');
  if (e.d && !e.d.includes('[adresse]')) avis.push('Il manque [adresse] dans la phrase du deuxième appelant.');
  if (M) {
    for (const q of M.q) if (!e.a[q]?.length && !(q === 'vict' && e.p === '117')) avis.push(`Pas de réponse à « ${libelleQ(e.p, q)} » : l'appelant dira qu'il ne sait pas.`);
    for (const q in e.a) if (!/^x\d/.test(q) && e.a[q].length && !M.q.includes(q)) avis.push(`« ${libelleQ(e.p, q)} » n'est pas posée pour ce motif : tes réponses ne serviront pas (à activer dans le motif).`);
    if (M.prec.length && !e.prec) avis.push('Aucune précision choisie.');
    if (e.prec && !M.prec.includes(e.prec)) avis.push(`La précision « ${e.prec} » n'existe pas dans le motif.`);
  }
  if (e.vers && M && !nul) avis.push(`Un appel à transférer va d'habitude avec le motif « Pas d'engagement » (${NAME[e.p]}).`);
  return { erreurs, avis };
}
export const EXEMPLE = `Nom : Voisine âgée derrière la porte
Service : 118
Motif : Ouverture de porte / Personne en détresse
Précision :
Lieu : en ville
Ton : stressé
Qui appelle : témoin ou proche
Première phrase :
  1. Ma voisine ne répond plus depuis hier et ses volets sont fermés, [adresse].
  2. Je m'inquiète pour ma voisine, [adresse], elle n'ouvre plus à personne.
Réponses :
- Que se passe-t-il ?
  1. Elle vit seule et je l'entends appeler derrière la porte. | Vit seule, appelle à l'aide
  2. Elle devait venir manger et elle n'ouvre pas.
- Y a-t-il des blessés ou des personnes bloquées ?
  1. Elle a 82 ans, je crois qu'elle est tombée. | 82 ans, chute probable
- Décrivez-moi ce que vous voyez.
  1. La porte est fermée à clé, la lumière est allumée.
- Est-ce que quelqu'un a un double des clés ?
  1. Sa fille, mais elle habite à Lausanne.
Autres services à prévenir : 144
Deuxième appelant : J'entends une dame crier dans l'immeuble, [adresse].`;
export const MODELE = `Nom : 
Service : 
Motif : 
Précision : 
Lieu : 
Ton : 
Qui appelle : 
Première phrase : 
Réponses :
- Que se passe-t-il ?
  1. 
  2. 
- 
  1. 
  2. 
Autres services à prévenir : 
Deuxième appelant : 
Moyens en plus : 
Canular : 
À transférer au : 
Événement : 
Fréquence : `;
