// Section « Motifs » : départ-type, précisions, questions, partenaires, consignes et appels liés.
import { DEMANDES_PART, PARTS, PN, type Partenaire, type Poste } from '../data/regles';
import { questionsStandard, type MotifEd } from '../contenu';
import { libelleQ } from './format';
import { $, E, O, V, ajuster, badge, compteur, copie, dire, esc, mettre, nouvelId, options, plat, retablir, statut, supprimer, valeurChamp, type Section } from './etat';
import { totaux, typesDe } from './moyens';

let sel = '', filtre = '';
export const ouvrirMotif = (id: string) => { sel = id; filtre = ''; };
const lies = (id: string) => Object.entries(E().appels).filter(([, e]) => e.m === id);
/** « Pas d'engagement » : le jeu en a besoin, il ne se supprime pas et n'envoie rien. */
const fixe = (id: string) => /^n1(18|44|17)$/.test(id);
const depart = (m: MotifEd) => Object.entries(m.need).map(([t, n]) => `${n} ${t}`).join(', ') || 'aucun moyen';

function listeHTML() {
  const k = plat(filtre), garde = (m: MotifEd) => m.p === V.p && plat([m.l, m.kw, ...m.prec].join(' ')).includes(k);
  const L = Object.entries(E().motifs).filter(([, m]) => garde(m)), sup = Object.entries(O.motifs).filter(([id, m]) => statut('motifs', id) === 'supprimé' && garde(m));
  return `<ul class="liste">${L.map(([id, m]) => { const n = lies(id).length; return `<li class="gl${id === sel ? ' ouvert' : ''}"><button class="glt" data-a="motif" data-v="${id}"><span><b>${esc(m.l)}</b><small>${esc(depart(m))} · ${n} appel${n > 1 ? 's' : ''}</small></span>${badge(statut('motifs', id))}</button></li>`; }).join('') || '<li class="note">Aucun motif ne correspond.</li>'}</ul>
    ${sup.length ? `<h3>Supprimés</h3><ul class="liste">${sup.map(([id, m]) => `<li class="gl sup"><span>${esc(m.l)}</span><button data-a="retab" data-v="${id}">Remettre</button></li>`).join('')}</ul>` : ''}`;
}
function gauche() {
  $('#gauche').innerHTML = `<div class="outils"><input type="search" id="mfiltre" placeholder="Chercher un motif" value="${esc(filtre)}" aria-label="Chercher un motif"><button class="pri" data-a="nouveau">+ Nouveau motif</button></div><div id="mliste">${listeHTML()}</div>`;
}
const lignes = (chemin: string, L: string[], place: string) => `<ol class="vars">${L.map((t, i) => `<li><textarea rows="1" data-f="${chemin}.${i}" placeholder="${esc(place)}" aria-label="Consigne ${i + 1}">${esc(t)}</textarea><button class="x" data-a="lx" data-v="${chemin}.${i}" title="Retirer" aria-label="Retirer">×</button></li>`).join('')}</ol><button class="plus" data-a="lplus" data-v="${chemin}">+ Ajouter une consigne</button>`;
function manqueHTML(m: MotifEd) {
  const T = totaux(m.p);
  return Object.entries(m.need).filter(([t, n]) => [t, ...(E().types[t]?.rempl || [])].reduce((a, k) => a + (T[k] || 0), 0) < n).map(([t]) => `<p class="err">Il n'y a pas assez de ${esc(E().types[t]?.l || t)} dans les postes pour ce départ.</p>`).join('');
}
/** Besoins connus d'un service, y compris ceux écrits pour d'autres motifs. */
const besoins = (q: Partenaire) => [...new Set([...DEMANDES_PART[q], ...Object.values(E().motifs).map((m) => m.part[q]).filter((t): t is string => !!t)])];
function detail() {
  const m = E().motifs[sel], st = statut('motifs', sel), A = lies(sel), std = questionsStandard(m.p), nul = fixe(sel);
  $('#detail').innerHTML = `<div class="dt"><div class="dth"><h1>${esc(m.l)}</h1>${badge(st)}</div>
    <div class="bts">${st === 'modifié' ? `<button data-a="retab" data-v="${sel}">Rétablir l'original</button>` : ''}${nul ? '<span class="note">Motif indispensable au jeu : il ne se supprime pas.</span>' : '<button class="dgr" data-a="suppr">Supprimer</button>'}</div></div>
  <section class="bloc"><h2>Le motif</h2><div class="grille"><label class="large">Nom<input data-f="l" value="${esc(m.l)}" maxlength="80"></label>
    <label class="large">Mots pour le trouver dans la recherche<input data-f="kw" value="${esc(m.kw)}" placeholder="feu fumée cuisine"></label>
    ${nul ? '' : `<label>Durée sur place (minutes)<input type="number" data-f="d" min="3" max="40" value="${m.d}"></label>`}</div>
    <div class="lbl">Précisions proposées à l'opérateur</div><div class="puces">${m.prec.map((x, i) => `<span class="puce">${esc(x)}<button data-a="precx" data-v="${i}" aria-label="Retirer ${esc(x)}">×</button></span>`).join('')}<input id="mprec" placeholder="Ajouter, puis Entrée" aria-label="Ajouter une précision" maxlength="80"></div></section>
  ${nul ? '' : `<section class="bloc"><h2>Départ-type</h2><p class="note">Ce que le jeu propose d'envoyer, et ce qu'il attend au bilan.</p><div class="cpts">${typesDe(m.p).map(([t, x]) => `<div><span>${esc(x.l)} <small>${t}</small></span>${compteur('need', t, m.need[t] || 0, x.l)}</div>`).join('')}</div>${manqueHTML(m)}</section>`}
  <section class="bloc"><h2>Appels liés</h2>${A.length ? `<ul class="liste">${A.map(([id, e]) => `<li class="gl"><button class="glt" data-a="voir" data-g="appels" data-p="${e.p}" data-v="${id}"><span><b class="deux">${esc(e.nom || e.o[0])}</b>${e.prec ? `<small>${esc(e.prec)}</small>` : ''}</span>${badge(statut('appels', id))}</button></li>`).join('')}</ul>` : '<p class="note">Aucun appel : ce motif ne tombera jamais tant que tu n\'en crées pas.</p>'}
    <button data-a="nouvelappel" data-v="${sel}">+ Ajouter un appel</button></section>
  <section class="bloc"><h2>Pendant l'appel</h2><div class="lbl">Questions que l'opérateur peut poser, après « Que se passe-t-il ? »</div><div>${std.filter((q) => q !== 'quoi').map((q) => `<label class="chk"><input type="checkbox" data-q="${q}" ${m.q.includes(q) ? 'checked' : ''}>${esc(libelleQ(m.p, q))}</label>`).join('')}</div>
    <div class="grille"><label>Information indispensable <small>les équipes la réclament si elle manque</small><select data-f="req">${options([['', 'Aucune'], ...std.filter((q) => q !== 'quoi' && q !== 'age').map((q): [string, string] => [q, libelleQ(m.p, q)])], m.req)}</select></label></div>
    <div><label class="chk"><input type="checkbox" data-f="calme" ${m.calme ? 'checked' : ''}>L'appelant reste calme</label><label class="chk"><input type="checkbox" data-f="route" ${m.route ? 'checked' : ''}>Peut fermer la route (TPG à prévenir s'il y a une ligne)</label>${m.p === '118' ? `<label class="chk"><input type="checkbox" data-f="mineur" ${m.mineur ? 'checked' : ''}>Les volontaires suffisent (bonus)</label>` : ''}</div></section>
  ${nul ? '' : `<section class="bloc"><h2>Ce qu'on demande aux autres services</h2><p class="note">La bonne réponse quand on appelle ce service. Le service à prévenir se choisit dans chaque appel. Pour les TPG, le jeu la choisit selon la situation.</p>
    ${PARTS[m.p].filter((q) => q !== 'TPG').map((q) => `<label>${esc(PN[q])}<input data-f="part.${q}" list="dl${q}" value="${esc(m.part[q] || '')}" placeholder="${esc(DEMANDES_PART[q][0])}" maxlength="120"><datalist id="dl${q}">${besoins(q).map((t) => `<option value="${esc(t)}"></option>`).join('')}</datalist></label>`).join('')}</section>
  <section class="bloc"><h2>Consignes à l'appelant</h2><p class="note">Les bonnes consignes. Le jeu en propose une au milieu de deux mauvaises. Certaines précisions, comme « Fracture », ont déjà les leurs, qui passent avant celles-ci.</p>${lignes('cons', m.cons, 'Éloignez-vous du véhicule.')}
    ${m.p === '117' ? '' : `<div class="lbl">Quand l'appelant est lui-même la victime</div>${lignes('consMoi', m.consMoi, 'Asseyez-vous et ne bougez plus.')}`}</section>`}`;
  document.querySelectorAll<HTMLElement>('#detail textarea').forEach(grandir);
}
const grandir = (x: HTMLElement) => { x.style.height = 'auto'; x.style.height = x.scrollHeight + 2 + 'px'; };
export function rendre() {
  if (E().motifs[sel]?.p !== V.p) sel = '';
  gauche();
  if (sel) detail();
  else $('#detail').innerHTML = `<div class="accueil"><h1>${Object.values(E().motifs).filter((m) => m.p === V.p).length} motifs au ${V.p}</h1><p>Choisis un motif à gauche pour régler son départ-type, ses questions et ses appels.</p><button class="pri" data-a="nouveau">+ Nouveau motif</button></div>`;
}
function ajouterPrec() {
  const i = $<HTMLInputElement>('#mprec'), t = i?.value.replace(/[<>]/g, '').trim(); if (!t || !sel) return;
  const x = copie(E().motifs[sel]); if (!x.prec.includes(t)) { x.prec.push(t); mettre('motifs', sel, x); }
  rendre(); $('#mprec').focus();
}
document.addEventListener('keydown', (ev) => { if (ev.key === 'Enter' && (ev.target as HTMLElement).id === 'mprec') { ev.preventDefault(); ajouterPrec(); } });
export function motifVide(p: Poste, l: string): MotifEd {
  return { p, l, need: { [{ '118': 'TP', '144': 'AMB', '117': 'PAT' }[p]]: 1 }, d: 10, kw: '', prec: [], q: questionsStandard(p).filter((q) => p !== '117' || q !== 'vict'), req: '', calme: false, route: false, mineur: false, part: {}, cons: [], consMoi: [] };
}
export const motifs: Section = {
  rendre,
  clic(a, d) {
    const v = d.v || '', x = sel && E().motifs[sel] ? copie(E().motifs[sel]) : null, garder = () => mettre('motifs', sel, x!);
    let focus = '';
    if (a === 'motif') { sel = v; $('#detail').scrollTop = 0; }
    else if (a === 'nouveau') { sel = nouvelId(); filtre = ''; mettre('motifs', sel, motifVide(V.p, 'Nouveau motif')); $('#detail').scrollTop = 0; rendre(); const i = $<HTMLInputElement>('[data-f="l"]'); i.focus(); i.select(); return; }
    else if (a === 'retab') retablir('motifs', v);
    else if (!x) return;
    else if (a === 'suppr') { const n = lies(sel).length; supprimer('motifs', sel); sel = ''; dire(n ? `Motif supprimé. Ses ${n} appel(s) ne seront plus joués.` : 'Motif supprimé.'); }
    else if (a === 'need') { ajuster(x.need, v, +d.n!); if (!Object.keys(x.need).length) return dire('Il faut au moins un moyen. Pour un appel sans départ, utilise le motif « Pas d\'engagement ».'); garder(); }
    else if (a === 'precx') { const t = x.prec[+v], n = lies(sel).filter(([, e]) => e.prec === t).length; if (n) return dire(`« ${t} » sert encore dans ${n} appel(s) : change-les d'abord.`); x.prec.splice(+v, 1); garder(); }
    else if (a === 'lplus') { const L = x[v as 'cons' | 'consMoi']; L.push(''); garder(); focus = `[data-f="${v}.${L.length - 1}"]`; }
    else if (a === 'lx') { const [c, i] = v.split('.'); x[c as 'cons' | 'consMoi'].splice(+i, 1); garder(); }
    rendre();
    if (focus) $(focus)?.focus();
  },
  champ(t) {
    if (t.id === 'mfiltre') { filtre = t.value; $('#mliste').innerHTML = listeHTML(); return; }
    const m = E().motifs[sel]; if (!m) return;
    const x = copie(m), f = t.dataset.f, q = t.dataset.q;
    if (q) { x.q = questionsStandard(x.p).filter((k) => (k === q ? t.checked : x.q.includes(k))); }
    else if (f?.startsWith('part.')) { const k = f.slice(5) as Partenaire, v = String(valeurChamp(t)); if (v.trim()) x.part[k] = v; else delete x.part[k]; }
    else if (f?.includes('.')) { const [c, i] = f.split('.'); x[c as 'cons' | 'consMoi'][+i] = String(valeurChamp(t)); grandir(t); }
    // Sans nom, le motif disparaîtrait du jeu : on garde l'ancien tant que le champ est vide
    else if (f) { const v = valeurChamp(t); if (f === 'l' && !String(v).trim()) return; (x as unknown as Record<string, unknown>)[f] = v; }
    else return;
    mettre('motifs', sel, x, f || q);
    $('#mliste').innerHTML = listeHTML(); if (f === 'l') $('#detail h1').textContent = x.l;
  },
};
