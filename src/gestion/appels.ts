// Section « Appels » : voir, modifier, dupliquer et créer des appels, par formulaire ou par texte collé.
import { EVENEMENTS } from '../data/ambiance';
import { NOTES } from '../data/notes';
import { PARTS, PN, type Partenaire, type Poste } from '../data/regles';
import { CLE_BROUILLON, questionsStandard, type AppelEd } from '../contenu';
import { appelVide, controler, lireTexte, versTexte, libelleQ, EXEMPLE, LIEUX, MODELE, POOLS, QUI, type Lu } from './format';
import { $, D, E, O, V, ajuster, badge, compteur, copie, copier, dire, ecrire, esc, mettre, nouvelId, options, plat, retablir, statut, supprimer, valeurChamp, type Section } from './etat';
import { typesDe } from './moyens';

let sel = '', vue: 'form' | 'texte' = 'form', creer: '' | 'choix' | 'coller' = '', filtre = '', motif = '', colle = '', texte = '';
/** Motif choisi à la main pour un appel collé dont le motif est inconnu (par position). */
let choisis: Record<number, string> = {};
export const ouvrirAppel = (id: string) => { sel = id; creer = ''; vue = 'form'; motif = ''; filtre = ''; };
/** Nouvel appel pour ce motif (depuis la section Motifs). */
export function nouvelAppel(m = '') {
  const id = nouvelId(), e = appelVide(V.p, m); e.a = { quoi: [''] };
  if (m) e.pa = (Object.keys(E().motifs[m].part) as Partenaire[]).filter((q) => PARTS[V.p].includes(q));
  mettre('appels', id, e); ouvrirAppel(id);
}
const titre = (e: AppelEd) => e.nom || e.o[0] || 'Appel sans texte';

/* ---------- Liste ---------- */
function listeHTML() {
  const M = E().motifs, k = plat(filtre);
  const garde = (e: AppelEd) => e.p === V.p && (!motif || e.m === motif) && (!k || plat([e.nom, ...e.o, e.prec, M[e.m]?.l, ...Object.values(e.a).flat()].join(' ')).includes(k));
  const L = Object.entries(E().appels).filter(([, e]) => garde(e));
  const sup = Object.entries(O.appels).filter(([id, e]) => statut('appels', id) === 'supprimé' && garde(e));
  const groupes = new Map<string, [string, AppelEd][]>();
  for (const m in M) if (M[m].p === V.p) groupes.set(m, []);
  for (const x of L) { if (!groupes.has(x[1].m)) groupes.set(x[1].m, []); groupes.get(x[1].m)!.push(x); }
  return [...groupes].filter(([, G]) => G.length).map(([m, G]) => `<h3>${esc(M[m]?.l || 'Sans motif')} <small>${G.length}</small></h3><ul class="liste">${G.map(([id, e]) => `<li class="gl${id === sel && !creer ? ' ouvert' : ''}"><button class="glt" data-a="appel" data-v="${id}"><span><b class="deux">${esc(titre(e))}</b>${e.prec || e.canular || e.vers || e.evt ? `<small>${[e.prec, e.canular && 'canular', e.vers && `à transférer au ${e.vers}`, e.evt && EVENEMENTS.find((x) => x.id === e.evt)?.nom].filter(Boolean).map(esc).join(' · ')}</small>` : ''}</span>${badge(statut('appels', id))}</button></li>`).join('')}</ul>`).join('')
    + (sup.length ? `<h3>Supprimés <small>${sup.length}</small></h3><ul class="liste">${sup.map(([id, e]) => `<li class="gl sup"><span class="deux">${esc(titre(e))}</span><button data-a="retab" data-v="${id}">Remettre</button></li>`).join('')}</ul>` : '')
    || '<p class="note">Aucun appel ne correspond.</p>';
}
const motifsOpt = (p: Poste, vide: string): [string, string][] => [['', vide], ...Object.entries(E().motifs).filter(([, m]) => m.p === p).map(([id, m]): [string, string] => [id, m.l])];
function gauche() {
  $('#gauche').innerHTML = `<div class="outils"><input type="search" id="afiltre" placeholder="Chercher dans les appels" value="${esc(filtre)}" aria-label="Chercher dans les appels"><button class="pri" data-a="nouveau">+ Nouvel appel</button></div>
    <select id="amotif" aria-label="Filtrer par motif">${options(motifsOpt(V.p, 'Tous les motifs'), motif)}</select><div id="aliste">${listeHTML()}</div>`;
}

/* ---------- Formulaire ---------- */
const BAL: [string, string][] = [['[adresse]', "l'adresse"], ['[arrêt]', "l'arrêt TPG"], ['[ligne]', 'la ligne'], ['[véhicule]', 'le numéro du véhicule'], ["[cours d'eau]", "le cours d'eau"]];
function variantes(chemin: string, L: string[], nom: string, notes?: Record<string, string>) {
  return `<ol class="vars">${L.map((t, i) => `<li><textarea rows="1" data-f="${chemin}.${i}" aria-label="${esc(nom)}, variante ${i + 1}" placeholder="${notes ? 'Ce que répond l\'appelant' : 'Il y a le feu dans ma cuisine, [adresse] !'}">${esc(t)}</textarea>${notes ? `<input data-note="${chemin}.${i}" value="${esc(notes[t] || '')}" placeholder="Note de la fiche (facultatif)" aria-label="Note de la fiche">` : ''}<button class="x" data-a="varx" data-v="${chemin}.${i}" aria-label="Retirer cette variante" title="Retirer">×</button></li>`).join('')}</ol>
    <button class="plus" data-a="var" data-v="${chemin}">+ Ajouter une variante</button>`;
}
function avisHTML(e: AppelEd) {
  const c = controler(e, E());
  return c.erreurs.map((x) => `<p class="err">${esc(x)}</p>`).join('') + (c.avis.length ? `<details ${c.erreurs.length ? '' : statut('appels', sel) ? 'open' : ''}><summary>${c.avis.length} point${c.avis.length > 1 ? 's' : ''} à vérifier</summary>${c.avis.map((x) => `<p>${esc(x)}</p>`).join('')}</details>` : '');
}
const FREQ: [string, string][] = [['0.3', 'Rare'], ['0.7', 'Un peu moins souvent'], ['1', 'Normale'], ['2', 'Fréquent']];
function formHTML(e: AppelEd) {
  const M = E().motifs[e.m], std = questionsStandard(e.p).filter((q) => !M || M.q.includes(q) || e.a[q]?.length), propres = Object.keys(e.qp).filter((q) => /^x\d/.test(q));
  const freq = FREQ.some(([v]) => +v === e.w) ? FREQ : [...FREQ, [String(e.w), `Réglage actuel (×${String(e.w).replace('.', ',')})`] as [string, string]];
  return `<section class="bloc"><h2>L'appel</h2>
    <div class="grille"><label class="large">Nom de l'appel <small>pour t'y retrouver, il n'apparaît pas dans le jeu</small><input data-f="nom" value="${esc(e.nom)}" maxlength="80"></label>
    <label>Motif<select data-f="m">${options(motifsOpt(e.p, 'Choisir un motif…'), e.m)}</select></label>
    <label>Précision<select data-f="prec" ${M?.prec.length || e.prec ? '' : 'disabled'}>${options([['', M?.prec.length ? 'Aucune' : 'Pas de précision pour ce motif'], ...[...new Set([...(M?.prec || []), ...(e.prec ? [e.prec] : [])])].map((x): [string, string] => [x, x])], e.prec)}</select></label>
    <label>Où<select data-f="pool">${options(POOLS, e.pool)}</select></label>
    <label>Près de quoi<select data-f="lieu">${options([['', 'Peu importe'], ...LIEUX], e.lieu)}</select></label>
    <label>Qui appelle<select data-f="qui">${options(QUI, e.qui)}</select></label>
    <label>Ton<select data-f="stress">${options([['', 'Selon le motif'], ['0', 'Calme'], ['1', 'Stressé'], ['2', 'Paniqué']], e.stress == null ? '' : String(e.stress))}</select></label>
    <label>Fréquence<select data-f="w">${options(freq, String(e.w))}</select></label></div></section>
  <section class="bloc"><h2>Première phrase</h2><p class="note">Le jeu en tire une au hasard. Il remplace les mots entre crochets : ${BAL.map(([b, t]) => `<button class="bal" data-a="bal" data-v="${esc(b)}" title="Insérer ${esc(t)}">${esc(b)}</button>`).join(' ')}</p>${variantes('o', e.o, 'Première phrase')}</section>
  <section class="bloc"><h2>Questions et réponses</h2><p class="note">Une réponse est tirée au hasard par question : chacune doit aller avec toutes les autres. L'adresse et le numéro de rappel sont automatiques.</p>
    ${std.map((q) => { const pose = !M || M.q.includes(q); return `<div class="qr"><div class="qt"><b>${esc(libelleQ(e.p, q))}</b>${pose ? '' : '<small>pas posée pour ce motif</small>'}${q in e.qp ? '' : `<button class="lien" data-a="form" data-v="${q}">Changer la formulation</button>`}</div>
      ${q in e.qp ? `<div class="ligne"><input data-f="qp.${q}" value="${esc(e.qp[q])}" placeholder="Ta façon de poser la question" aria-label="Formulation"><button class="x" data-a="formx" data-v="${q}" title="Reprendre la formulation du jeu" aria-label="Reprendre la formulation du jeu">×</button></div>` : ''}
      ${variantes('a.' + q, e.a[q] || [], libelleQ(e.p, q), e.notes)}</div>`; }).join('')}
    ${propres.map((q) => `<div class="qr propre"><div class="ligne"><input data-f="qp.${q}" value="${esc(e.qp[q])}" placeholder="Ta question, par exemple : Quelle est la couleur de la voiture ?" aria-label="Question"><button class="x" data-a="qx" data-v="${q}" title="Retirer cette question" aria-label="Retirer cette question">×</button></div>${variantes('a.' + q, e.a[q] || [], 'Réponse', e.notes)}</div>`).join('')}
    <button data-a="qplus">+ Ajouter une question</button></section>
  <section class="bloc"><h2>Autour de l'appel</h2>
    <label>Phrase d'un deuxième appelant <small>facultatif, quelqu'un d'autre qui voit la même chose</small><textarea rows="1" data-f="d" placeholder="Je vois de la fumée en face de chez moi, [adresse].">${esc(e.d)}</textarea></label>
    <div class="lbl">Services à prévenir</div><div class="puces">${PARTS[e.p].map((q) => `<button data-a="pa" data-v="${q}" class="${e.pa.includes(q) ? 'on' : ''}" aria-pressed="${e.pa.includes(q)}">${esc(PN[q])}</button>`).join('')}</div>
    <div class="lbl">Moyens en plus du départ du motif</div><div class="cpts">${typesDe(e.p).map(([t, x]) => `<div><span>${esc(x.l)}</span>${compteur('plus', t, e.plus[t] || 0, x.l)}</div>`).join('')}</div>
    <div class="grille"><label>Seulement pendant<select data-f="evt">${options([['', 'Toute l\'année'], ...EVENEMENTS.map((x): [string, string] => [x.id, x.nom])], e.evt)}</select></label>
    <label>À transférer<select data-f="vers">${options([['', 'Non, c\'est pour nous'], ...(['118', '144', '117'] as Poste[]).filter((q) => q !== e.p).map((q): [string, string] => [q, `Oui, au ${q}`])], e.vers)}</select></label></div>
    <label class="chk"><input type="checkbox" data-f="canular" ${e.canular ? 'checked' : ''}>C'est un canular (l'appelant finit par rire)</label></section>`;
}
function detail() {
  const e = E().appels[sel], st = statut('appels', sel);
  $('#detail').innerHTML = `<div class="dt"><div class="dth"><h1>${esc(titre(e))}</h1>${badge(st)}</div>
    <div class="bts"><button data-a="essai" data-v="${sel}">Essayer cet appel</button><button data-a="dupli">Dupliquer</button>${st === 'modifié' ? `<button data-a="retab" data-v="${sel}">Rétablir l'original</button>` : ''}<button class="dgr" data-a="suppr">Supprimer</button></div>
    <div class="ong" role="tablist"><button role="tab" data-a="vue" data-v="form" aria-selected="${vue === 'form'}">Formulaire</button><button role="tab" data-a="vue" data-v="texte" aria-selected="${vue === 'texte'}">Texte</button></div></div>
    <div id="avis" class="avis">${avisHTML(e)}</div>
    ${vue === 'form' ? formHTML(e) : `<section class="bloc"><p class="note">Tout l'appel dans le format à coller. Modifie-le ici ou copie-le pour en faire un autre.</p><textarea id="atexte" class="code" spellcheck="false">${esc(texte)}</textarea><div class="bts"><button class="pri" data-a="appliquer">Appliquer le texte</button><button data-a="copiertexte">Copier</button></div><div id="alu"></div></section>`}`;
  grandir();
}
/** Les zones de texte prennent la hauteur de leur contenu. */
function grandir(t?: HTMLElement) { for (const x of t ? [t] : document.querySelectorAll<HTMLElement>('#detail textarea:not(.code)')) { x.style.height = 'auto'; x.style.height = x.scrollHeight + 2 + 'px'; } }

/* ---------- Création ---------- */
const lus = (): Lu[] => lireTexte(colle, E(), V.p).map((r, i) => { const m = choisis[i], M = m && E().motifs[m]; if (M) { r.e.m = m; r.e.p = M.p; r.motifInconnu = ''; } return r; });
const manque = (r: Lu) => [...r.erreurs, ...controler(r.e, E()).erreurs.filter((x) => x !== 'Choisis un motif.')];
function apercuHTML() {
  if (!colle.trim()) return '<p class="note">Ce que je comprends de ton texte s\'affichera ici.</p>';
  const L = lus();
  if (!L.length) return '<p class="err">Je ne trouve aucun appel dans ce texte.</p>';
  const pret = L.filter((r) => r.e.m && !manque(r).length).length;
  return `<div class="bts haut"><button class="pri" data-a="ajouter" ${pret ? '' : 'disabled'}>${pret > 1 ? `Ajouter ces ${pret} appels` : 'Ajouter cet appel'}</button><span class="note">${L.length} appel${L.length > 1 ? 's' : ''} trouvé${L.length > 1 ? 's' : ''}${pret < L.length ? `, ${L.length - pret} à compléter` : ''}</span></div>
  ${L.map((r, i) => { const { e } = r, M = E().motifs[e.m], err = manque(r), avis = [...new Set([...r.avis, ...(M ? controler(e, E()).avis : [])])]; return `<article class="lu"><h3>${esc(titre(e))}</h3>
    <p><b>${e.p}</b> · ${M ? esc(M.l) : `<span class="ko">motif ${r.motifInconnu ? `« ${esc(r.motifInconnu)} » inconnu` : 'manquant'}</span>`}${e.prec ? ` · ${esc(e.prec)}` : ''}</p>
    ${M ? '' : `<div class="ligne"><select data-choix="${i}" aria-label="Choisir un motif">${options(motifsOpt(e.p, 'Choisir un motif existant…'), '')}</select>${r.motifInconnu ? `<button data-a="creermotif" data-v="${i}">Créer ce motif</button>` : ''}</div>`}
    <dl>${e.o.map((t) => `<dt>Appelant</dt><dd>${esc(t)}</dd>`).join('')}${Object.entries(e.a).map(([q, A]) => `<dt>${esc(/^x\d/.test(q) ? e.qp[q] : libelleQ(e.p, q))}</dt><dd>${A.map(esc).join('<br>')}</dd>`).join('')}</dl>
    ${err.map((x) => `<p class="err">${esc(x)}</p>`).join('')}${avis.map((x) => `<p class="av">${esc(x)}</p>`).join('')}</article>`; }).join('')}`;
}
function creation() {
  $('#detail').innerHTML = creer === 'choix'
    ? `<div class="dt"><h1>Nouvel appel au ${V.p}</h1></div><div class="choix"><button data-a="formulaire"><b>Remplir le formulaire</b><span>Champ par champ : motif, première phrase, questions, réponses.</span></button><button data-a="coller"><b>Coller un texte</b><span>Un ou plusieurs appels déjà écrits dans le format du jeu.</span></button></div>`
    : `<div class="dt"><h1>Coller un ou plusieurs appels</h1><div class="bts"><button data-a="modele">Copier le modèle vide</button><button data-a="exemple">Mettre l'exemple</button></div></div>
      <textarea id="acolle" class="code" spellcheck="false" placeholder="Colle ton texte ici">${esc(colle)}</textarea>
      <div id="alu">${apercuHTML()}</div>
      <details class="aide"><summary>Le format à respecter</summary>
        <p>Une information par ligne : « Nom : valeur ». L'ordre et les majuscules ne comptent pas, et une ligne vide ou absente est ignorée. Pour coller plusieurs appels, mets-les à la suite : chaque ligne « Nom : » ou « Service : » en commence un nouveau.</p>
        <pre>${esc(EXEMPLE)}</pre>
        <ul><li><b>Obligatoire :</b> service, motif, première phrase et une réponse à « Que se passe-t-il ? ».</li>
        <li><b>Questions :</b> une ligne qui commence par un tiret, puis les réponses numérotées. Une question que le jeu ne connaît pas est ajoutée à cet appel.</li>
        <li><b>Note de la fiche :</b> après une réponse, un trait vertical puis la version courte. Sans note, le jeu raccourcit la réponse lui-même.</li>
        <li><b>Mots remplacés :</b> ${BAL.map(([b, t]) => `<code>${esc(b)}</code> ${esc(t)}`).join(', ')}.</li>
        <li><b>Lieu :</b> en ville, à la campagne ou sur l'autoroute, puis au choix près de l'eau, d'un bar, d'un magasin, d'un arrêt TPG, d'un parking ou sur un grand axe.</li>
        <li><b>Ton :</b> calme, stressé ou paniqué. <b>Qui appelle :</b> témoin, victime elle-même ou conducteur TPG.</li>
        <li><b>En plus, si besoin :</b> « Moyens en plus : 1 CHIEN », « Canular : oui », « À transférer au : 144 », « Événement : Fêtes de Genève », « Fréquence : rare ».</li></ul></details>`;
}
export function rendre() {
  const L = E().appels;
  if (sel && L[sel]?.p !== V.p) sel = '';
  gauche();
  if (creer) creation();
  else if (sel) detail();
  else $('#detail').innerHTML = `<div class="accueil"><h1>${Object.values(L).filter((e) => e.p === V.p).length} appels au ${V.p}</h1><p>Choisis un appel à gauche pour le lire ou le modifier, ou crées-en un.</p><button class="pri" data-a="nouveau">+ Nouvel appel</button></div>`;
}
/** Ouvre le jeu sur le brouillon ; avec un appel, seul celui-ci arrive. */
export function essayer(id = '') { localStorage.setItem(CLE_BROUILLON, JSON.stringify(D)); localStorage.setItem('dispatch.poste', V.p); window.open(`../jeu.html?essai=1${id ? '&appel=' + id : ''}`, '_blank'); }
let actif: HTMLTextAreaElement | null = null;
document.addEventListener('focusin', (ev) => { const t = ev.target as HTMLTextAreaElement; if (/^(o\.|d$)/.test(t.dataset?.f || '')) actif = t; });

export const appels: Section = {
  rendre,
  clic(a, d) {
    const v = d.v || '', x = sel && E().appels[sel] ? copie(E().appels[sel]) : null, garder = () => mettre('appels', sel, x!);
    const chemin = (c: string) => c.split('.').reduce((o, k) => (o as Record<string, unknown>)?.[k], x as unknown) as string[];
    let focus = '';
    if (a === 'appel') { sel = v; creer = ''; vue = 'form'; $('#detail').scrollTop = 0; }
    else if (a === 'nouveau') { creer = 'choix'; $('#detail').scrollTop = 0; }
    else if (a === 'formulaire') { nouvelAppel(motif && E().motifs[motif]?.p === V.p ? motif : ''); $('#detail').scrollTop = 0; }
    else if (a === 'coller') { creer = 'coller'; focus = '#acolle'; }
    else if (a === 'modele') return void copier(MODELE, 'Modèle copié.');
    else if (a === 'exemple') { colle = EXEMPLE; choisis = {}; }
    else if (a === 'creermotif') {
      const r = lus()[+v], id = nouvelId(), t = { '118': 'TP', '144': 'AMB', '117': 'PAT' }[r.e.p];
      mettre('motifs', id, { p: r.e.p, l: r.motifInconnu, need: { [t]: 1 }, d: 10, kw: '', prec: r.e.prec ? [r.e.prec] : [], q: questionsStandard(r.e.p).filter((q) => r.e.p !== '117' || q !== 'vict' || !!r.e.a.vict), req: '', calme: false, route: false, mineur: false, part: {}, cons: [], consMoi: [] });
      choisis[+v] = id; dire(`Motif créé avec 1 ${t} au départ. À régler dans la section Motifs.`);
    }
    else if (a === 'ajouter') {
      const L = lus().filter((r) => r.e.m && !manque(r).length); let id = '';
      for (const { e } of L) {
        id = nouvelId(); mettre('appels', id, e);
        const M = E().motifs[e.m]; if (e.prec && !M.prec.includes(e.prec)) mettre('motifs', e.m, { ...M, prec: [...M.prec, e.prec] });
      }
      const reste = lus().length - L.length;
      if (reste) { dire(`${L.length} ajouté(s). ${reste} à compléter dans le texte.`); }
      else { colle = ''; dire(L.length > 1 ? `${L.length} appels ajoutés.` : 'Appel ajouté.'); }
      choisis = {}; V.p = E().appels[id].p; ouvrirAppel(id); document.dispatchEvent(new Event('poste'));
    }
    else if (a === 'retab') { retablir('appels', v); }
    else if (!x) return;
    else if (a === 'essai') return essayer(v);
    else if (a === 'vue') { vue = v as typeof vue; texte = versTexte(x, E()); }
    else if (a === 'copiertexte') return void copier($<HTMLTextAreaElement>('#atexte').value);
    else if (a === 'appliquer') {
      const L = lireTexte(texte, E(), x.p), r = L[0], err = !r ? ['Le texte est vide.'] : [...(L.length > 1 ? ['Il y a plusieurs appels dans ce texte : colle-les avec « + Nouvel appel ».'] : []), ...r.erreurs, ...(r.motifInconnu ? [`Motif « ${r.motifInconnu} » inconnu.`] : [])];
      if (err.length) { $('#alu').innerHTML = err.map((t) => `<p class="err">${esc(t)}</p>`).join(''); return; }
      mettre('appels', sel, r.e); vue = 'form'; dire('Texte appliqué.');
      if (r.e.p !== V.p) { V.p = r.e.p; document.dispatchEvent(new Event('poste')); }
    }
    else if (a === 'dupli') { const id = nouvelId(); x.nom = `${titre(x).slice(0, 60)} (copie)`; mettre('appels', id, x); ouvrirAppel(id); dire('Copie créée : modifie-la pour en faire une variante.'); }
    else if (a === 'suppr') { supprimer('appels', sel); sel = O.appels[sel] ? sel : ''; if (!E().appels[sel]) sel = ''; dire('Appel supprimé.'); }
    else if (a === 'var') { const q = v.slice(2); if (v.startsWith('a.') && !x.a[q]) x.a[q] = []; const L = chemin(v); L.push(''); garder(); focus = `[data-f="${v}.${L.length - 1}"]`; }
    else if (a === 'varx') { const i = v.lastIndexOf('.'), c = v.slice(0, i), L = chemin(c); L.splice(+v.slice(i + 1), 1); if (c === 'o' && !L.length) L.push(''); if (c.startsWith('a.') && !L.length && !c.startsWith('a.x')) delete x.a[c.slice(2)]; garder(); }
    else if (a === 'form') { x.qp[v] = ''; garder(); focus = `[data-f="qp.${v}"]`; }
    else if (a === 'formx') { delete x.qp[v]; garder(); }
    else if (a === 'qplus') { let n = 1; while (x.qp['x' + n] != null) n++; x.qp['x' + n] = ''; x.a['x' + n] = ['']; garder(); focus = `[data-f="qp.x${n}"]`; }
    else if (a === 'qx') { delete x.qp[v]; delete x.a[v]; garder(); }
    else if (a === 'pa') { const q = v as Partenaire; x.pa = x.pa.includes(q) ? x.pa.filter((y) => y !== q) : [...x.pa, q]; garder(); }
    else if (a === 'plus') { ajuster(x.plus, v, +d.n!); garder(); }
    else if (a === 'bal') {
      const t = actif?.isConnected ? actif : $<HTMLTextAreaElement>('[data-f^="o."]'); if (!t) return;
      t.setRangeText(v, t.selectionStart, t.selectionEnd, 'end'); t.focus(); t.dispatchEvent(new Event('input', { bubbles: true })); return;
    }
    rendre();
    if (focus) $(focus)?.focus();
  },
  champ(t, fini) {
    if (t.id === 'afiltre') { filtre = t.value; $('#aliste').innerHTML = listeHTML(); return; }
    if (t.id === 'amotif') { motif = t.value; $('#aliste').innerHTML = listeHTML(); return; }
    if (t.id === 'acolle') { colle = t.value; choisis = {}; $('#alu').innerHTML = apercuHTML(); return; }
    if (t.id === 'atexte') { texte = t.value; return; }
    if (t.dataset.choix) { choisis[+t.dataset.choix] = t.value; $('#alu').innerHTML = apercuHTML(); return; }
    const e = E().appels[sel]; if (!e) return;
    const x = copie(e);
    if (t.dataset.note) { const c = t.dataset.note.split('.'), r = x.a[c[1]][+c[2]], n = t.value.replace(/[<>]/g, '').trim(); if (!r) return; if (n) x.notes[r] = n; else delete x.notes[r]; mettre('appels', sel, x, 'note' + t.dataset.note); return; }
    const f = t.dataset.f; if (!f) return;
    let v: unknown = valeurChamp(t);
    if (f === 'stress') v = v === '' ? null : +(v as string); else if (f === 'w') v = +(v as string);
    // La note suit sa réponse quand on corrige le texte
    const c = f.split('.');
    if (c[0] === 'a') { const av = x.a[c[1]][+c[2]], n = x.notes[av]; if (n && av !== v) { if (!Object.values(x.a).flat().some((y, i, L) => y === av && L.indexOf(y) !== i)) delete x.notes[av]; if (v) x.notes[v as string] = n; } else if (!n && NOTES[v as string]) x.notes[v as string] = NOTES[v as string]; }
    ecrire(x, f, v);
    if (f === 'm') { if (!E().motifs[x.m]?.prec.includes(x.prec)) x.prec = ''; }
    mettre('appels', sel, x, f);
    if (t.tagName === 'TEXTAREA') grandir(t);
    if (fini && t.tagName === 'SELECT') { rendre(); return; }
    $('#avis').innerHTML = avisHTML(E().appels[sel]); $('#aliste').innerHTML = listeHTML();
    if (f === 'nom' || f === 'o.0') $('#detail h1').textContent = titre(E().appels[sel]);
  },
};
