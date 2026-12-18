// Interface : postes, appels entrants, fenêtre d'appel, interventions, radio, écrans.
import { POSTES, MOTL, MOT, PARTS, PN, TY, PREC, isNul, fits, type Poste, type Partenaire } from './data/regles';
import { fmtA, chercher, norm, G, type LngLat } from './data/lieux';
import {
  S, U, UL, eta, dur, mins, clock, pickCall, ask, propose, engage, closeNo, transferer, annulerInter, dureeInter, renfort, raccrocher, demarrer,
  encaisser, demanderIndice, questionsDispo, propice, agir, missing, besoin, aviser, aPrevenir, couverts, libre, libreDans, annulerMoyen, mettreEnAttente, acheter, ACHATS, ev, rattacher, intersProches, changerMotif, ecartEngagement, adapterEngagement, moyensPartis, PEN_MOTIF, appelerPartenaire, rappelerAppelant, annulerMission, repondrePartenaire, finLigne, etapeLigne, tpgTiers, type Ligne2, type Inter, type Bilan, type Ligne, type Appel, type Demande,
} from './jeu';
import { LIGNE, DEMANDES_PART, CENTRALE, VERS } from './data/regles';
import { promenade, appliquer3D, centrerSur, dessinerMarques, vueCanton, suivre, onArretSuivi, majStyleCarte, onClicInter } from './carte';
import { dire, initSon, couperVoix } from './son';
import { PIPER, chargerPiper } from './piper';
import { noter } from './data/notes';
import { jouerSon, CHOIX_SONS, tonaliteAttente } from './sons';
import { actionDe, annulerSaisie, brancherReglagesRaccourcis, nomTouche, reglagesRaccourcisHTML } from './raccourcis';
import { icoAppels, reglagesBarreHTML, brancherReglagesBarre, ICO } from './barre';
import { basculerPanneau, fermerPanneau, infoMusique, surMusique } from './musique';
import { MENUS, VERSION_MENU, ETAT_MENU, type CtxMenu } from './menus';
import { appliquerReglages, brancherReglages, reglagesSonsHTML, reglagesVoixHTML, reglagesCarteHTML, onCarte } from './reglages';
import { ICONES } from './icones';
import { SAVE, PERMANENTS, acheterPermanent } from './sauvegarde';
import { COMPTE, connecter, connecterAvec, deconnecter, FOURNISSEURS } from './compte';
import { METEOS, EVENEMENTS, DIFFICULTES } from './data/ambiance';

const $ = <T extends HTMLElement = HTMLElement>(s: string) => document.querySelector(s) as T;
const esc = (s: unknown) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!);
const memo = (e: HTMLElement & { _h?: string }, h: string) => { if (e._h !== h) { e.innerHTML = h; e._h = h; } };
/** Textes qui changent souvent (minuteurs) : mis à jour sans reconstruire les boutons, pour ne pas perdre de clics. */
let DYN: Record<string, string> = {};
const dyn = (k: string, v: string) => { DYN[k] = v; return `<span data-dyn="${k}">${v}</span>`; };
const fillDyn = (e: HTMLElement) => e.querySelectorAll<HTMLElement>('[data-dyn]').forEach((x) => { const v = DYN[x.dataset.dyn!]; if (v != null && x.textContent !== v) x.textContent = v; });
const memoDyn = (e: HTMLElement & { _h?: string }, h: string) => { memo(e, h.replace(/(<span data-dyn="[^"]+">)[^<]*(<\/span>)/g, '$1$2')); fillDyn(e); };
const mmss = (min: number) => { const s = Math.max(0, Math.round(min * 60)); return `${Math.floor(s / 60)} min ${String(s % 60).padStart(2, '0')}`; };
const departType = (need: Record<string, number>) => Object.entries(need).map(([k, n]) => `${n} ${k}`).join(' + ');

/* ---------- Barre du haut ---------- */
// Le poste se choisit dans le menu de démarrage ; il n'est plus affiché en haut (la couleur du bandeau suffit).
export function renderTabs() { if ($('#stopap').classList.contains('on') !== S.stopAppels || !$('#stopap').firstChild) boutonAppels(); }
/** Bouton Stopper les appels : combiné seul, ou barré et surligné en jaune quand les appels sont stoppés. */
function boutonAppels() {
  const b = $('#stopap'), st = S.stopAppels;
  b.innerHTML = icoAppels(st); b.classList.toggle('on', st); b.setAttribute('aria-pressed', String(st));
  b.title = st ? 'Appels stoppés : clique pour les reprendre' : "Stopper les appels : le service continue, mais plus aucun nouvel appel n'arrive";
  b.setAttribute('aria-label', st ? 'Reprendre les appels' : 'Stopper les appels');
}
const ICO_PAUSE = '<svg viewBox="0 0 16 16" width="14" height="14" aria-hidden="true"><rect x="3" y="2" width="3.6" height="12" rx="1" fill="currentColor"/><rect x="9.4" y="2" width="3.6" height="12" rx="1" fill="currentColor"/></svg>';
const ICO_LECTURE = '<svg viewBox="0 0 16 16" width="14" height="14" aria-hidden="true"><path d="M4 2.2v11.6a.8.8 0 0 0 1.2.7l9.3-5.8a.8.8 0 0 0 0-1.4L5.2 1.5A.8.8 0 0 0 4 2.2z" fill="currentColor"/></svg>';
function renderVitesse() {
  memo($('#vit'), `<button data-pp class="pp${S.pause ? ' on' : ''}" title="${S.pause ? 'Reprendre' : 'Pause'}${nomTouche('pause') ? ` (touche ${nomTouche('pause')})` : ''}" aria-label="${S.pause ? 'Reprendre' : 'Pause'}">${S.pause ? ICO_LECTURE : ICO_PAUSE}</button>`
    + [1, 5, 20].map((v) => `<button data-sp="${v}" class="${S.sp === v && !S.pause ? 'on' : ''}" title="${nomTouche(('x' + v) as 'x1') ? 'Touche ' + nomTouche(('x' + v) as 'x1') : 'Vitesse ×' + v}">×${v}</button>`).join(''));
}
export function mettrePause(on: boolean) { S.pause = on; renderVitesse(); }

/* ---------- Colonne de gauche : appels entrants et interventions ---------- */
function renderQueue() {
  const p = S.poste, busy = !!S.A[p];
  memoDyn($('#queue'), S.Q[p].length
    ? S.Q[p].map((c) => `<button class="ring" data-pick="${c.id}" ${busy ? 'disabled' : ''}><span>${c.tpl.tpg ? 'Ligne TPG' : 'Appel ' + p}</span><b>${dyn('q' + c.id, dur(S.now - c.ring))}</b><em>${busy ? 'En attente' : 'Décrocher'}</em></button>`).join('')
    : `<p class="mute">Aucun appel en attente.</p>`);
}
function status(I: Inter) {
  const us = I.units.map((id) => U[id]).filter((u) => u.I === I.id);
  if (I.tw) return `Intervention en cours, fin dans ${mins(dureeInter(I) - (S.now - I.tw))}`;
  if (us.some((u) => u.st === 'place')) return 'Sur place, en attente de renforts';
  const r = us.filter((u) => u.st === 'route'); if (!r.length) return 'Aucun moyen engagé';
  return `En route, premier sur place dans ${mins(Math.min(...r.map((u) => u.tArr!)) - S.now)}`;
}
function renderInters() {
  // Les plus récentes en haut
  const L = S.inters.filter((I) => I.p === S.poste && I.st === 'run').reverse();
  memoDyn($('#inters'), L.length
    ? L.map((I) => { const pv = S.A[S.poste] === I.c ? [] : aPrevenir(I); return `<div class="it${pv.length ? ' avis' : ''}" data-go="${I.id}"><b>${esc(MOT[I.c.motif].l)}</b><span>${esc(fmtA(I.ch))}</span><div class="chips">${I.units.map((id) => U[id]).map((u) => `<em class="s-${u.I === I.id ? u.st : 'retour'}" data-u-go="${u.id}">${u.id}</em>`).join('')}</div><small>${dyn('i' + I.id, status(I))}</small><button data-rf="${I.id}">Renforcer</button>${pv.length ? `<div class="pv"><span>Prévenir :</span>${pv.map((q) => `<button data-pv="${q}" data-pvi="${I.id}">☎ ${esc(PN[q])}</button>`).join('')}</div>` : ''}</div>`; }).join('')
    : '<p class="mute">Aucune intervention en cours.</p>');
}

/* ---------- Moyens du poste (à droite) ---------- */
const ETAT: Record<string, string> = { dispo: 'Disponible', route: 'En route', place: 'Sur place', retour: 'Retour' };
let legOn = localStorage.getItem('dispatch.legende') !== '0';
function renderRes() {
  const p = S.poste;
  const bases = new Map<string, typeof UL>();
  for (const u of UL) if (u.po === p) { const k = u.b.name; if (!bases.has(k)) bases.set(k, []); bases.get(k)!.push(u); }
  const n = UL.filter((u) => u.po === p && u.st === 'dispo').length, tot = UL.filter((u) => u.po === p).length;
  const shop = achatOuvert
    ? `<div class="shop"><b>Acheter un moyen</b><small>Payé avec les points de la partie (${S.score} pts).</small>${ACHATS[p].map(([t, c]) => `<button data-buy="${t}" ${S.score < c ? 'disabled' : ''}><span>${esc(TY[t][0])}</span><em>${c} pts</em></button>`).join('')}<button class="mini" id="shopx">Fermer</button></div>`
    : `<button class="mini shopb" id="shop">＋ Acheter des moyens</button>`;
  memo($('#res'), `<div class="dispol"><p class="mute">${n} disponible${n > 1 ? 's' : ''} sur ${tot}</p><button class="mini legb" id="legb" aria-expanded="${legOn}">${legOn ? 'Masquer la légende' : 'Légende'}</button></div>${legOn ? `<div class="leg"><span><i style="background:var(--ok)"></i>Disponible</span><span><i style="background:var(--wa)"></i>En route</span><span><i style="border:1.5px solid var(--ok)"></i>En intervention</span><span><i style="border:1.5px solid var(--wa)"></i>Retour (engageable)</span></div>` : ''}${shop}` + [...bases].map(([nom, us]) => `<div class="rb"><b>${esc(nom)}</b><div>${us.map((u) => `<em class="ru s-${u.st}${S.suivi === u.id ? ' suivi' : ''}" data-u-go="${u.id}" title="${u.id}, ${TY[u.t][0]} : ${ETAT[u.st]}">${u.id}</em>`).join('')}</div></div>`).join(''));
}
let achatOuvert = false;
function renderSuivi() {
  const e = $('#suivi');
  e.innerHTML = S.suivi ? `Suivi de <b>${S.suivi}</b> <button class="mini" id="stopsuivi">Arrêter</button>` : '';
  e.className = S.suivi ? 'on' : '';
}

/* ---------- Radio (en bas) ---------- */
function renderRadio() {
  const L = S.radio[S.poste];
  $('#radio').innerHTML = L.length
    ? L.map((r) => `<p class="${r.k || ''}"><time>${clock(r.t).slice(0, 5)}</time><b class="qui ${r.de === 'CTA' ? 'cta' : 'p' + r.p}" ${r.de !== 'CTA' ? `data-u-go="${r.de}"` : ''}>${esc(r.de === 'CTA' ? CENTRALE[r.p as Poste] : r.de)}</b><span>${esc(r.m)}</span></p>`).join('')
    : '<p class="mute">Silence radio.</p>';
}

/* ---------- Fenêtre d'appel ---------- */
function ligneMoyen(id: string, to: LngLat, retirer: boolean) {
  const u = U[id];
  return `<div class="mv"><span class="tag p${u.po}">${u.t}</span><span>${u.id} <small>${esc(u.b.name)}${u.t === 'VOL' ? ', volontaires' : ''}</small></span><i>${mmss(eta(u, to))}</i>${retirer ? `<button class="x" data-rm="${id}" title="Retirer">×</button>` : ''}</div>`;
}
function ajoutMoyen(sel: Set<string>, to: LngLat, p: Poste) {
  const L = UL.filter((u) => u.po === p && libre(u) && !sel.has(u.id)).sort((a, b) => eta(a, to) - eta(b, to));
  return `<select id="add"><option value="">+ Ajouter un moyen au départ…</option>${L.map((u) => `<option value="${u.id}">${u.id}, ${TY[u.t][0]}, ${esc(u.b.name)} (${mmss(eta(u, to))})</option>`).join('')}</select>`;
}
const partsHTML = (p: Poste, on: (q: Partenaire) => string) => `<div class="parts"><span>Aviser :</span>${PARTS[p].map((q) => `<label><input type="checkbox" data-part="${q}" ${on(q)}> ${PN[q]}</label>`).join('')}</div>`;

/** Motifs qui correspondent au texte tapé. Devant : le nom exact, puis les noms qui commencent par le texte, puis ceux dont un mot commence par le texte. */
function motifsTrouves(p: Poste, txt: string) {
  const q = norm(txt).replace(/\s+/g, ' ').trim();
  if (q.length < 2) return null;
  const toks = q.split(' ');
  const rang = (m: { l: string }) => { const l = norm(m.l).replace(/\s+/g, ' ').trim(); return l === q ? 3 : l.startsWith(q) ? 2 : (' ' + l).includes(' ' + q) ? 1 : 0; };
  return MOTL[p].filter((m) => { const k = norm(m.l + ' ' + m.kw); return toks.every((t) => k.includes(t)); }).sort((a, b) => rang(b) - rang(a));
}
const sugMotifs = (p: Poste, txt: string, attr: string) => {
  const L = motifsTrouves(p, txt);
  if (!L) return '';
  return L.length ? `<div class="msug">${L.slice(0, 8).map((m) => `<button ${attr}="${m.id}">${esc(m.l)}</button>`).join('')}</div>` : '<p class="mute">Aucun motif ne correspond.</p>';
};
function motifHTML(c: Appel) {
  const p = c.p, sug = sugMotifs(p, c.motTxt || '', 'data-mot');
  if (c.motif) return `<button class="motif-on" data-mot="">${esc(MOT[c.motif].l)}<small>changer</small></button>`;
  return `<input type="text" id="mtxt" autocomplete="off" spellcheck="false" placeholder="Tapez un mot : feu, gaz, malaise…" value="${esc(c.motTxt || '')}">
    ${sug}
    <select id="mot"><option value="">…ou choisir dans la liste</option>${MOTL[p].map((m) => `<option value="${m.id}" ${c.motif === m.id ? 'selected' : ''}>${esc(m.l)}</option>`).join('')}</select>`;
}

const infosHTML = (c: Appel) => `${(c.tpl.tpg || (tpgTiers(c) && c.asked.has('vehtpg'))) && c.X.vehicule ? `<dt>TPG</dt><dd>Ligne ${esc(c.X.ligne)}, véhicule ${esc(c.X.vehicule)}${c.X.arret ? `, arrêt ${esc(c.X.arret)}` : ''}</dd>` : ''}${c.tel ? `<dt>Rappel</dt><dd>${esc(c.tel)}</dd>` : ''}${c.infos.length ? `<dt>Précisions</dt><dd><ul class="pr">${c.infos.map((t) => `<li>${esc(noter(t))}</li>`).join('')}</ul></dd>` : ''}`;
/** Changement de motif après l'engagement : intervention concernée, fenêtre où on l'édite, texte tapé. */
let motEdit: { I: number; ou: 'appel' | 'det'; txt: string } | null = null;
function motifDD(I: Inter, ou: 'appel' | 'det', modifiable: boolean) {
  const c = I.c;
  if (modifiable && I.st === 'run' && motEdit && motEdit.I === I.id && motEdit.ou === ou) {
    const avert = moyensPartis(I) && !I.pen.motif ? `<p class="warnbox">Des moyens ont déjà quitté leur base : changer le motif coûte ${PEN_MOTIF} points.</p>` : '';
    return `<dd><div class="medit"><input type="text" id="metxt" autocomplete="off" spellcheck="false" placeholder="Nouveau motif : tapez un mot…" value="${esc(motEdit.txt)}">
      ${sugMotifs(I.p, motEdit.txt, 'data-mote')}
      <select id="mote"><option value="">…ou choisir dans la liste</option>${MOTL[I.p].filter((m) => m.id !== c.motif).map((m) => `<option value="${m.id}">${esc(m.l)}</option>`).join('')}</select>
      ${avert}<button class="mini" id="metx">Garder « ${esc(MOT[c.motif].l)} »</button></div></dd>`;
  }
  const btn = modifiable && I.st === 'run' ? ` <button class="mini" data-medit="${I.id}" data-ou="${ou}">Modifier</button>` : '';
  // Après un changement de motif, on peut aussi choisir la nouvelle précision
  const prec = modifiable && I.st === 'run' && I.motifs?.length && PREC[c.motif]
    ? `<div class="prec"><span>Précision</span>${PREC[c.motif].map((x) => `<button class="${c.prec === x ? 'on' : ''}" data-preci="${I.id}" data-v="${esc(x)}">${esc(x)}</button>`).join('')}</div>` : '';
  return `<dd>${esc(MOT[c.motif].l)}${c.prec ? ', ' + esc(c.prec) : ''}${btn}${prec}</dd>`;
}
/** Après un changement de motif : ce qu'il faudrait ajouter ou faire rentrer, et le bouton pour le faire. */
function adaptHTML(I: Inter) {
  if (I.st !== 'run' || !I.motifs?.length) return '';
  const { manque, ajout, retour } = ecartEngagement(I);
  if (!manque.length && !retour.length) return '';
  const nb = manque.reduce((a, [, n]) => a + n, 0);
  return `<div class="adapt"><p><b>Les moyens ne correspondent plus au motif.</b> Départ-type : ${departType(MOT[I.c.motif].need) || 'aucun moyen'}.</p>
    ${ajout.length ? `<p>À envoyer en plus : ${ajout.join(', ')}</p>` : ''}${ajout.length < nb ? `<p class="mute">Pas assez de moyens libres : utilise « Renforcer » pour réserver le suivant.</p>` : ''}
    ${retour.length ? `<p>À faire rentrer : ${retour.join(', ')}</p>` : ''}
    ${ajout.length || retour.length ? `<button class="go" data-adapt="${I.id}">Adapter l'engagement</button>` : ''}</div>`;
}
let aideOuverte = false;
/** Aide de la fiche : indice de motif contre 5 points. */
function aideHTML(c: Appel) {
  return `<div class="aide">${c.indice ? `<p class="info">Indice : ${c.tpl.vers ? `transférer ${VERS[c.tpl.vers]}` : isNul(c.tpl.m) ? 'clôturer sans suite' : `« ${esc(MOT[c.tpl.m].l)} »`}</p>` : `<button class="mini" id="indice">Indice sur le motif (−5 pts)</button>`}</div>`;
}
/** Annuler une intervention : on choisit d'abord la raison. */
let annulOuvert: number | null = null;
function annulHTML(I: Inter) {
  return `<div class="annulI">${annulOuvert === I.id
    ? `<span>Raison de l'annulation :</span><button class="annul" data-ican="${I.id}" data-r="canular">Canular</button><button class="annul" data-ican="${I.id}" data-r="autre">Autre</button><button class="mini" data-icanx>Retour</button>`
    : `<button class="annul" data-icano="${I.id}">Annuler l'intervention</button>`}</div>`;
}
function ficheHTML(c: Appel) {
  const p = c.p;
  if (c.engaged) {
    const I = S.inters.find((I) => I.id === c.engaged)!;
    return `<h3>Fiche</h3><dl><dt>Adresse</dt><dd class="ok">✓ ${esc(fmtA(I.ch))}</dd><dt>Motif</dt>${motifDD(I, 'appel', c.attache == null)}${infosHTML(c)}<dt>Départ</dt><dd>${I.units.join(', ')}</dd></dl>${c.attache == null ? adaptHTML(I) : ''}
      ${c.revele ? '<p class="warnbox">L\'appelant a raccroché en riant.</p>' : `<p class="info">${c.attache != null ? 'Appel rattaché.' : 'Départ engagé.'}${c.rassure ? '' : ' Dites à l\'appelant que les secours arrivent.'} Vous pouvez encore poser des questions, puis raccrocher.</p>`}
      <div class="finfiche"><button class="raccl${propice(c) ? ' propice' : ''}" id="racc2">Raccrocher</button>${I.st === 'run' && c.attache == null ? annulHTML(I) : ''}</div>`;
  }
  const adr = c.addrSel
    ? `<dd class="ok">✓ ${esc(fmtA(c.addrSel))} <button class="mini" id="adrmod">Modifier</button></dd>`
    : `<dd><input type="text" id="adr" autocomplete="off" spellcheck="false" placeholder="Rue et numéro, par ex. « lausanne 45 »" value="${esc(c.adrTxt || '')}"><ul id="sug"></ul></dd>`;
  let dep = '';
  if (c.addrSel && c.motif && !isNul(c.motif)) {
    const to = c.addrSel.p, key = c.addrSel.i + '|' + c.motif;
    if (c.selKey !== key) { c.sel = new Set(propose(MOT[c.motif].need, to, p)); c.selKey = key; }
    dep = `<p class="dt">Départ-type : ${departType(MOT[c.motif].need)}</p>
      <div class="mvs">${[...c.sel].map((id) => ligneMoyen(id, to, true)).join('') || '<p class="mute">Aucun moyen sélectionné.</p>'}</div>
      ${attenteHTML(p, null, missing(MOT[c.motif].need, [...c.sel, ...c.att].map((id) => U[id])), c.sel, c.att)}
      ${ajoutMoyen(c.sel, to, p)}
      ${partsHTML(p, (q) => (c.parts.has(q) ? 'checked' : ''))}
      <button class="go" id="eng" ${c.sel.size || c.att.size ? '' : 'disabled'}>Engager le départ</button>`;
  } else if (c.motif && isNul(c.motif)) dep = `<p class="info">Aucun moyen à engager pour ce motif.</p>`;
  else dep = `<p class="mute">Adresse et motif renseignés, le départ-type s'affiche ici.</p>`;
  const pres = c.addrSel ? intersProches(c.addrSel.p, p) : [];
  const ratt = pres.length ? `<div class="ratt"><b>Intervention${pres.length > 1 ? 's' : ''} en cours tout près</b>${pres.map(({ I, d }) => `<div><span>${esc(MOT[I.c.motif].l)}, ${esc(fmtA(I.ch))} <small>à ${d} m</small></span><button class="mini" data-ratt="${I.id}">Rattacher</button></div>`).join('')}<small>Même événement ? Rattachez l'appel au lieu d'engager un nouveau départ.</small></div>` : '';
  const prec = c.motif && PREC[c.motif]
    ? `<div class="prec"><span>Précision</span>${PREC[c.motif].map((x) => `<button class="${c.prec === x ? 'on' : ''}" data-prec="${esc(x)}">${esc(x)}</button>`).join('')}</div>` : '';
  return `<h3 class="fh">Fiche <button class="mini aideb${aideOuverte ? ' on' : ''}" id="aide" aria-expanded="${aideOuverte}">? Aide</button></h3>${aideOuverte ? aideHTML(c) : ''}${c.rappel ? '<p class="warnbox">Rappel : l\'appelant dit avoir déjà appelé.</p>' : ''}<dl><dt>Adresse</dt>${adr}${infosHTML(c)}</dl>${ratt}<h3>Motif</h3>${motifHTML(c)}${prec}${dep}
    <div class="clore"><span>Clore sans engager :</span><button class="sans" id="nulc">Canular</button><button class="sans" id="nul" title="Faux appel, erreur, renseignement…">Autre</button><small>Autre : faux appel, erreur, renseignement…</small></div>
    <div class="clore trf"><span>Pas pour nous ? Transférer à :</span>${POSTES.filter((q) => q !== p).map((q) => `<button class="sans" data-trf="${q}">${esc(PN[q])}</button>`).join('')}</div>`;
}

/** Types réclamés sans aucun moyen libre : le prochain qui se libère, à réserver. */
function attenteHTML(p: Poste, interId: number | null, manque: [string, number][], sel: Set<string>, att?: Set<string>) {
  const libres = UL.filter((u) => u.po === p && libre(u) && !sel.has(u.id));
  const deja = att ? [...att].map((id) => `<div class="attbox ok"><b>${id} en attente</b><span>Il partira sur cette intervention dès la fin de sa mission en cours (dans ${dyn('lib' + id, mins(libreDans(U[id])))} environ).</span><button class="mini" data-attx="${id}">Retirer</button></div>`).join('') : '';
  return deja + manque.filter(([k]) => !libres.some((u) => fits(k, u.t))).map(([k]) => {
    const L = UL.filter((u) => u.po === p && fits(k, u.t) && !libre(u) && u.apres == null && u.I !== interId && !att?.has(u.id)).sort((a, b) => libreDans(a) - libreDans(b));
    const u = L[0];
    return `<div class="attbox"><b>Aucun ${esc(TY[k][0].toLowerCase())} disponible.</b>${u ? `<span>Prochain libre : ${u.id} (${esc(u.b.name)}) dans ${dyn('lib' + u.id, mins(libreDans(u)))} environ.</span><button class="mini" data-att="${u.id}">Le mettre en attente pour cette inter</button>` : '<span>Aucun moyen de ce type au poste.</span>'}</div>`;
  }).join('');
}
function renfortHTML() {
  const R = S.reinf!, I = R.I, p = I.p;
  const manque = missing(besoin(I), [...couverts(I), ...[...R.sel].map((id) => U[id])]);
  const demande = missing(besoin(I), couverts(I));
  const recoIds = new Set(propose(Object.fromEntries(manque), I.target, p).filter((id) => !R.sel.has(id)));
  const reco = (u: { id: string }) => recoIds.has(u.id);
  const L = UL.filter((u) => u.po === p && libre(u) && !R.sel.has(u.id))
    .sort((a, b) => +reco(b) - +reco(a) || eta(a, I.target) - eta(b, I.target)).slice(0, 14);
  return `<header class="wh"><b>Renfort</b><span>${esc(MOT[I.c.motif].l)}, ${esc(fmtA(I.ch))}</span><button class="mini" id="rfx">Fermer</button></header>
  <div class="wb one"><div class="fiche">
    ${demande.length ? `<p class="recobox">Demandé sur place : ${demande.map(([k, n]) => `${n} × ${esc(TY[k][0])}`).join(', ')}</p>` : '<p class="mute">Aucun moyen demandé par le chef d\'intervention.</p>'}
    <h3>À envoyer</h3>
    <div class="mvs">${[...R.sel].map((id) => ligneMoyen(id, I.target, true)).join('') || '<p class="mute">Cliquez sur un moyen ci-dessous pour l\'ajouter.</p>'}</div>
    ${attenteHTML(p, I.id, manque, R.sel)}
    <h3>Disponibles</h3>
    <div class="mvs">${L.map((u) => `<div class="mv add${reco(u) ? ' reco' : ''}" data-addu="${u.id}" title="Ajouter"><span class="tag p${u.po}">${u.t}</span><span>${u.id} <small>${esc(u.b.name)}${reco(u) ? ', recommandé' : ''}</small></span><i>${mmss(eta(u, I.target))}</i><b class="plus">+</b></div>`).join('') || '<p class="mute">Plus aucun moyen disponible.</p>'}</div>
    ${partsHTML(p, (q) => (I.parts.includes(q) ? 'checked disabled' : R.parts.has(q) ? 'checked' : ''))}
    <button class="go" id="rfgo" ${R.sel.size || R.parts.size ? '' : 'disabled'}>Envoyer le renfort</button>
  </div></div>`;
}

function ligneHTML() {
  const L = S.ligne!, sonne = !L.log.length;
  return `<header class="wh"><b>☎ ${L.appelant ? "Rappel de l'appelant" : esc(LIGNE[L.q])}</b><span class="${sonne ? 'sonne' : 'com'}">${sonne ? 'Ça sonne…' : L.fini ? 'Terminé, vous pouvez raccrocher' : 'En communication'}${S.aAppeler.length ? ` · ${S.aAppeler.length} autre${S.aAppeler.length > 1 ? 's' : ''} à appeler` : ''}</span></header>
  <div class="lb"><p class="mute">Pour : ${esc(MOT[L.I.c.motif].l)}, ${esc(L.I.ch.commune)}</p><div class="chat" id="lchat">${L.log.map((l) => `<p class="${l.w}">${esc(l.t)}</p>`).join('')}</div>
  ${saisieLigne(L)}
  <div class="qs">${L.opts.map((o) => `<button data-rep="${esc(o)}">${esc(o)}</button>`).join('')}</div>
  <button class="racc" id="lfin">Raccrocher</button></div>`;
}
/** Le partenaire attend qu'on lui dicte les données : on les retape (avec suggestions comme dans la fiche). */
function saisieLigne(L: Ligne2) {
  const et = etapeLigne(L); if (!et) return '';
  const t = L.txt || '';
  if (et === 'vehicule') return `<div class="lsaisie lveh"><label>Ligne<input id="lln" inputmode="numeric" autocomplete="off" value="${esc(t)}"></label><label>Véhicule<input id="lveh" inputmode="numeric" autocomplete="off" value="${esc(L.txt2 || '')}"></label><button id="ldon" ${t.trim() && (L.txt2 || '').trim() ? '' : 'disabled'}>Donner</button></div>`;
  let sug = '';
  if (et === 'adresse') {
    const r = chercher(t);
    sug = r.adresses.length ? r.adresses.slice(0, 6).map((a) => `<li data-lrep="${esc(fmtA(a))}">${esc(fmtA(a))}</li>`).join('')
      // Lieu sans numéro (jonction d'autoroute, lieu-dit…) : l'adresse se choisit telle quelle
      : r.rues.slice(0, 5).map((u) => u.adr.length && !u.adr[0].num ? `<li data-lrep="${esc(fmtA(u.adr[0]))}">${esc(fmtA(u.adr[0]))}</li>` : `<li data-lrue="${esc(u.nom)}">${esc(u.nom)} <small>${esc(u.commune)}, ajoute le numéro</small></li>`).join('');
  } else {
    const toks = norm(t).split(/[\s,.]+/).filter(Boolean);
    sug = toks.length && norm(t).trim().length >= 2 ? DEMANDES_PART[L.q].filter((o) => { const w = norm(o).split(/[\s,.]+/); return toks.every((k) => w.some((x) => x.startsWith(k))); })
      .map((o) => `<li data-lrep="${esc(o)}">${esc(o)}</li>`).join('') : '';
  }
  return `<div class="lsaisie"><label for="ltxt">${et === 'adresse' ? "Dicte l'adresse" : 'Dis ce dont tu as besoin'}</label><input id="ltxt" autocomplete="off" placeholder="${et === 'adresse' ? 'ex. rte de chêne 10' : 'ex. blessé, coupure gaz, dévier…'}" value="${esc(t)}">${sug ? `<ul class="lsug">${sug}</ul>` : ''}</div>`;
}
function renderLigne() {
  const e = $('#ligne');
  tonaliteAttente(!!S.ligne && !S.ligne.log.length);
  if (!S.ligne) { e.className = ''; memo(e, ''); return; }
  e.className = 'on';
  const act = document.activeElement as HTMLInputElement | null, id = act && e.contains(act) ? act.id : '', pos = act?.selectionStart;
  const avant = (e as HTMLElement & { _h?: string })._h;
  memo(e, ligneHTML());
  if ((e as HTMLElement & { _h?: string })._h !== avant) {
    const f = (id && e.querySelector<HTMLInputElement>('#' + id)) || null;
    if (f) { f.focus(); if (pos != null) f.setSelectionRange(pos, pos); }
    else if (!act || act === document.body || e.contains(act) || !act.matches('input,textarea,select')) e.querySelector<HTMLInputElement>('#ltxt,#lln')?.focus();
  }
  const ch = $('#lchat'); if (ch) ch.scrollTop = ch.scrollHeight;
}
const PREV: Record<string, string> = { '117': 'Prévenir la police', '144': 'Prévenir le 144', '118': 'Prévenir les pompiers', SIG: 'Prévenir les SIG', TPG: 'Prévenir les TPG', PRESSE: 'Prévenir le porte-parole', FAUNE: 'Prévenir le garde-faune' };
export function renderDemandes() {
  const L = S.demandes.filter((d) => d.I.p === S.poste);
  const e = $('#dem');
  e.className = L.length ? 'on' : '';
  memoDyn(e, L.length ? `<header><b>Renforts</b><span>${L.length} en attente</span></header>` + L.map((d) => `<div class="dm"><p>${esc(d.texte)}</p><small>${esc(MOT[d.I.c.motif].l)} · ${esc(d.I.ch.commune)} · ${dyn('d' + d.id, dur(S.now - d.t))}</small>
    <div>${d.type === 'part' ? `<button data-dpart="${d.id}">☎ ${PREV[d.q!]}</button>` : d.type === 'info' ? infoBoutons(d) : `<button data-rf="${d.I.id}">Engager des moyens</button>`}<button data-go="${d.I.id}">Voir l'inter</button></div></div>`).join('') : '');
}
/** Info réclamée par les équipes : la demander en ligne, rappeler l'appelant, ou annuler la mission. */
function infoBoutons(d: Demande) {
  const c = d.I.c;
  if (S.A[S.poste] === c) return '<span class="mute">Pose la question à l\'appelant, il est encore en ligne.</span>';
  return (c.tel ? `<button data-drap="${d.id}">☎ Rappeler l'appelant (${esc(c.tel)})</button>` : '<span class="mute">Pas de numéro de rappel.</span>')
    + `<button data-dann="${d.I.id}" class="annul">Annuler la mission (0 pt)</button>`;
}

function etatMoyen(u: (typeof UL)[number], I: Inter) {
  if (u.I !== I.id) return u.st === 'dispo' ? 'Rentré' : 'Retour';
  if (u.st === 'route') return `En route, ${mmss((u.tArr! - S.now) / 60)}`;
  return ETAT[u.st];
}
function detailHTML(I: Inter) {
  const c = I.c;
  return `<header class="wh"><b>Intervention</b><span>${esc(MOT[c.motif].l)}</span><button class="mini" id="detx">Fermer</button></header>
    <div class="wb one"><div class="fiche"><h3>Fiche d'appel</h3><dl><dt>Adresse</dt><dd class="ok">${esc(fmtA(I.ch))}</dd><dt>Motif</dt>${motifDD(I, 'det', true)}${infosHTML(c)}
      <dt>Avisés</dt><dd>${I.parts.map((q) => PN[q]).join(', ') || '—'}</dd><dt>État</dt><dd>${dyn('st' + I.id, I.st === 'run' ? status(I) : 'Terminée')}</dd></dl>${adaptHTML(I)}
      <h3>Moyens engagés</h3><div class="mvs">${I.units.map((id) => { const u = U[id]; return `<div class="mv det"><span class="tag p${u.po}">${u.t}</span><span>${u.id} <small>${esc(u.b.name)}</small></span><i>${dyn('m' + u.id, etatMoyen(u, I))}</i><button class="mini" data-suivre="${u.id}">${S.suivi === u.id ? 'Suivi' : 'Suivre'}</button>${u.I === I.id && u.st === 'route' ? `<button class="mini annul" data-annul="${u.id}" title="Annuler (−5 pts)">Annuler</button>` : ''}</div>`; }).join('')}
      ${UL.filter((u) => u.apres === I.id).map((u) => `<div class="mv det"><span class="tag p${u.po}">${u.t}</span><span>${u.id} <small>en attente, fin de mission en cours</small></span><i>${dyn('lib' + u.id, '~' + mins(libreDans(u)))}</i><button class="mini annul" data-annul="${u.id}">Retirer</button></div>`).join('')}</div>
      ${I.st === 'run' ? `<div class="finfiche"><button class="go" data-rf="${I.id}">Renforcer</button>${annulHTML(I)}</div>` : ''}</div></div>`;
}

/** Fenêtre du détail d'intervention ou du renfort (à côté de l'appel, pas à sa place). */
function renderDet() {
  const w = $('#detw') as HTMLElement & { _det?: number; _h?: string };
  const I = S.det != null ? S.inters.find((I) => I.id === S.det) : null;
  w.className = S.reinf || I ? 'on' : '';
  $('#mapw').classList.toggle('avecdet', !!(S.reinf || I));
  if (S.reinf) { w._det = undefined; const st = w.querySelector('.fiche')?.scrollTop ?? 0; w._h = ''; w.innerHTML = renfortHTML(); const f = w.querySelector('.fiche'); if (f) f.scrollTop = st; return; }
  if (!I) { w._det = undefined; w._h = ''; w.innerHTML = ''; return; }
  // Garder la position de défilement quand la fiche se met à jour
  const neuf = w._det !== I.id, st = w.querySelector('.fiche')?.scrollTop ?? 0;
  const fo = document.activeElement as HTMLInputElement | null, fid = fo && w.contains(fo) ? fo.id : '', pos = fid ? fo!.selectionStart : null;
  memoDyn(w, detailHTML(I)); w._det = I.id;
  if (fid && document.activeElement !== fo) { const e = document.getElementById(fid) as HTMLInputElement | null; if (e) { e.focus(); if (pos != null && e.setSelectionRange) e.setSelectionRange(pos, pos); } }
  const fi2 = w.querySelector('.fiche'); if (fi2) fi2.scrollTop = neuf ? 0 : st;
}
export function renderWin() {
  const w = $('#win'), c = S.A[S.poste];
  renderDet(); renderLigne();
  w.className = c ? 'on' + (S.reduit ? ' reduit' : '') : '';
  (w as HTMLElement & { _h?: string })._h = '';
  if (!c) { w.innerHTML = ''; return; }
  const qs = questionsDispo(c);
  const focus = document.activeElement as HTMLInputElement | null;
  const fid = focus && w.contains(focus) ? focus.id : '', pos = fid ? focus!.selectionStart : null;
  w.innerHTML = `<header class="wh"><b>Appel ${c.p}</b><span id="ctime">${dur(S.now - c.pick!)}</span>
    <button class="mini" id="red">${S.reduit ? 'Agrandir' : 'Réduire'}</button><button class="racc${propice(c) ? ' propice' : ''}" id="racc">Raccrocher</button></header>
    <div class="wb"><div class="conv"><div class="chat" id="chat">${c.log.map((l) => `<p class="${l.w}">${esc(l.t)}</p>`).join('')}</div>
    <div class="qs">${qs.map(([id, l]) => `<button data-ask="${id}" class="${id === 'rassure' ? 'hl' : id === 'calmer' ? 'hl calm' : id.startsWith('ins:') ? 'ins' : ''}">${id.startsWith('ins:') ? '<small>Consigne</small>' : ''}${esc(l)}</button>`).join('')}</div></div>
    <div class="fiche">${ficheHTML(c)}</div></div>`;
  const ch = $('#chat'); if (ch) ch.scrollTop = ch.scrollHeight;
  if (fid) { const e = document.getElementById(fid) as HTMLInputElement | null; if (e) { e.focus(); if (pos != null && e.setSelectionRange) e.setSelectionRange(pos, pos); } }
  if (fid === 'adr' && c.adrTxt) suggestions(c.adrTxt);
}

export function renderAll() {
  document.body.className = 'p' + S.poste;
  renderTabs(); renderVitesse(); renderQueue(); renderInters(); renderRadio(); renderWin(); renderRes(); renderSuivi(); renderDemandes(); dessinerMarques();
}
export function hud() {
  $('#clk').textContent = clock(S.now); $('#sc').textContent = S.score + ' pts';
  // En haut : seulement l'événement en cours ; la météo est au milieu (symbole, température, vent)
  const am = S.evt ? S.evt.nom : '', ae = $('#amb');
  if (ae.textContent !== am) { ae.textContent = am; ae.className = S.evt ? 'evt' : ''; }
  const h = (S.now % 86400) / 3600, nuit = h < 6.5 || h >= 20;
  const temp = Math.round(S.temp + 3 * Math.cos(((h - 15) / 24) * 2 * Math.PI) - 1);
  const ico = S.meteo.id === 'clair' && nuit ? 'nuit' : S.meteo.id, me = $('#meteo') as HTMLElement & { _m?: string };
  const cle = `${ico}|${temp}|${S.vent}`;
  if (me._m !== cle) {
    me._m = cle; me.title = S.meteo.nom;
    me.innerHTML = `<span class="mi">${ICONES[ico]}</span><span class="mi">${ICONES.thermo}<b>${temp} °C</b></span><span class="mi">${ICONES.vent}<b>${S.vent} km/h</b></span>`;
  }
  const ct = $('#ctime'), c = S.A[S.poste]; if (ct && c) ct.textContent = dur(S.now - c.pick!);
  renderTabs(); renderQueue(); renderInters(); renderRes(); renderDemandes(); dessinerMarques();
  if (S.det != null && !S.reinf) renderDet();
}

/* ---------- Saisie d'adresse ---------- */
function suggestions(txt: string) {
  const r = chercher(txt), ul = $('#sug'); if (!ul) return;
  ul.innerHTML = r.adresses.map((a) => `<li data-a="${a.i}">${esc(fmtA(a))}</li>`).join('')
    + r.rues.map((s) => `<li data-rue="${s.i}">${esc(s.nom)}, ${esc(s.commune)}${s.adr[0]?.num ? '<small>choisir le numéro</small>' : ''}</li>`).join('')
    || (txt.trim().length >= 2 ? '<li class="mute">Aucune adresse trouvée</li>' : '');
}
function choisirAdresse(c: Appel, i: number) {
  c.addrSel = G.adresses[i]; agir(c); renderWin(); dessinerMarques(); centrerSur(c.addrSel.p);
}

export function brancherUI() {
  ev.appel = (p) => { renderTabs(); if (p === S.poste) renderQueue(); };
  ev.radio = (p) => {
    if (p !== S.poste) return;
    renderRadio();
    // Son selon le message : alerte pour l'urgent, bip radio quand une équipe parle
    const m = S.radio[p][0];
    if (m && S.run) { if (m.k === 'urgent') jouerSon('urgent', CHOIX_SONS.urgent); else if (m.de !== 'CTA') jouerSon('radio', CHOIX_SONS.radio); else if (CHOIX_SONS.cta) jouerSon('cta', CHOIX_SONS.cta); }
  };
  ev.tout = renderAll;
  ev.sonnerie = () => jouerSon('appel', CHOIX_SONS.appel);
  // Vitesse et intonation suivent l'état de l'appelant : un paniqué parle vite et de façon heurtée
  ev.voix = (t, c) => { if (S.voice) dire(t, c.pitch, c.rate, c.voix, { genre: c.genre, variation: 1 + 0.2 * c.stress }); };
  ev.silence = couperVoix;
  ev.voixLigne = (t, q) => { if (S.voice) dire(t, 1, 1.05, { '117': 0.15, '144': 0.35, '118': 0.55, SIG: 0.75, TPG: 0.9, PRESSE: 0.45, FAUNE: 0.65 }[q]); };
  $('#res').addEventListener('click', (e) => {
    const t = e.target as HTMLElement;
    const b = t.closest<HTMLElement>('[data-buy]'); if (b) { acheter(b.dataset.buy!); return; }
    const id = t.closest('button')?.id;
    if (id === 'shop' || id === 'shopx') { achatOuvert = id === 'shop'; renderRes(); }
    if (id === 'legb') { legOn = !legOn; localStorage.setItem('dispatch.legende', legOn ? '1' : '0'); renderRes(); }
  });

  $('#vit').addEventListener('click', (e) => {
    const t = e.target as HTMLElement;
    if (t.closest('[data-pp]')) { mettrePause(!S.pause); return; }
    // Choisir une vitesse relance le jeu s'il était en pause
    const b = t.closest<HTMLElement>('[data-sp]'); if (b) { S.sp = +b.dataset.sp!; mettrePause(false); }
  });
  $('#queue').addEventListener('click', (e) => { const pk = (e.target as HTMLElement).closest<HTMLElement>('[data-pick]'); if (pk) pickCall(+pk.dataset.pick!); });
  document.body.addEventListener('click', (e) => {
    const t = e.target as HTMLElement;
    const g = t.closest<HTMLElement>('[data-u-go], [data-suivre]');
    const id = g && (g.dataset.uGo || g.dataset.suivre);
    if (id && U[id]) { suivre(id); renderRes(); renderSuivi(); if (S.det != null) renderWin(); e.stopPropagation(); return; }
    if (t.closest('#stopsuivi')) { S.suivi = null; renderRes(); renderSuivi(); if (S.det != null) renderWin(); }
  }, true);
  onArretSuivi(() => { renderRes(); renderSuivi(); if (S.det != null) renderWin(); });
  rendreRadioAjustable();

  const w = $('#win');
  const clic = (e: MouseEvent) => {
    const t = e.target as HTMLElement, c = S.A[S.poste];
    const q = t.closest<HTMLElement>('[data-ask]'); if (q) { ask(q.dataset.ask!); return; }
    const li = t.closest<HTMLElement>('[data-a]'); if (li && c) { choisirAdresse(c, +li.dataset.a!); return; }
    const ru = t.closest<HTMLElement>('[data-rue]');
    if (ru && c) {
      const r = G.rues[+ru.dataset.rue!];
      if (r.adr.length === 1 || !r.adr[0].num) { choisirAdresse(c, r.adr[0].i); return; }
      const inp = $<HTMLInputElement>('#adr'); inp.value = c.adrTxt = `${r.nom} `; inp.focus();
      $('#sug').innerHTML = `<li class="nums">${r.adr.slice(0, 60).map((a) => `<a data-a="${a.i}">${esc(a.num)}</a>`).join('')}${r.adr.length > 60 ? ' …' : ''}<small>${esc(r.nom)}, ${esc(r.commune)} : choisissez le numéro ou tapez-le</small></li>`;
      return;
    }
    const mo = t.closest<HTMLElement>('[data-mot]');
    if (mo && c) { c.motif = mo.dataset.mot!; c.motTxt = ''; c.prec = undefined; agir(c); renderWin(); if (!c.motif) $('#mtxt')?.focus(); return; }
    const me = t.closest<HTMLElement>('[data-medit]');
    if (me) { motEdit = { I: +me.dataset.medit!, ou: me.dataset.ou as 'appel' | 'det', txt: '' }; renderWin(); $(motEdit.ou === 'det' ? '#detw' : '#win').querySelector<HTMLInputElement>('#metxt')?.focus(); return; }
    const mt = t.closest<HTMLElement>('[data-mote]');
    if (mt && motEdit) { const I = S.inters.find((I) => I.id === motEdit!.I); motEdit = null; if (I) changerMotif(I, mt.dataset.mote!); renderWin(); return; }
    if (t.closest('#metx')) { motEdit = null; renderWin(); return; }
    const pi = t.closest<HTMLElement>('[data-preci]');
    if (pi) { const I = S.inters.find((I) => I.id === +pi.dataset.preci!); if (I) I.c.prec = I.c.prec === pi.dataset.v ? undefined : pi.dataset.v; renderWin(); return; }
    const ad = t.closest<HTMLElement>('[data-adapt]');
    if (ad) { const I = S.inters.find((I) => I.id === +ad.dataset.adapt!); if (I) adapterEngagement(I); renderWin(); return; }
    const bid = t.closest('button')?.id || '';
    const rp = t.closest<HTMLElement>('[data-rep],[data-lrep]'); if (rp) { repondrePartenaire(rp.dataset.rep ?? rp.dataset.lrep!); return; }
    const lr = t.closest<HTMLElement>('[data-lrue]'); if (lr && S.ligne) { S.ligne.txt = lr.dataset.lrue + ' '; renderLigne(); const i = $<HTMLInputElement>('#ltxt'); i.focus(); i.setSelectionRange(i.value.length, i.value.length); return; }
    if (bid === 'ldon' && S.ligne) { repondrePartenaire(`Ligne ${(S.ligne.txt || '').trim()}, véhicule ${(S.ligne.txt2 || '').trim()}`); return; }
    if (bid === 'lfin') { finLigne(); return; }
    const ra = t.closest<HTMLElement>('[data-ratt]'); if (ra) { rattacher(+ra.dataset.ratt!); return; }
    const rm = t.closest<HTMLElement>('[data-rm]');
    if (rm) { if (rm.closest('#detw') && S.reinf) S.reinf.sel.delete(rm.dataset.rm!); else c?.sel.delete(rm.dataset.rm!); renderWin(); return; }
    if (bid === 'adrmod' && c) { c.adrTxt = c.addrSel ? `${c.addrSel.rue} ${c.addrSel.num}`.trim() : ''; c.addrSel = null; renderWin(); dessinerMarques(); $('#adr')?.focus(); return; }
    if (bid === 'aide') { aideOuverte = !aideOuverte; renderWin(); return; }
    if (bid === 'indice') { demanderIndice(); return; }
    if (bid === 'eng') engage();
    if (bid === 'nul') closeNo();
    if (bid === 'nulc') closeNo('canular');
    const trf = t.closest<HTMLElement>('[data-trf]'); if (trf) { transferer(trf.dataset.trf as Poste); return; }
    const ico = t.closest<HTMLElement>('[data-icano]'); if (ico) { annulOuvert = +ico.dataset.icano!; renderWin(); renderDet(); return; }
    if (t.closest('[data-icanx]')) { annulOuvert = null; renderWin(); renderDet(); return; }
    const ica = t.closest<HTMLElement>('[data-ican]');
    if (ica) { const I = S.inters.find((I) => I.id === +ica.dataset.ican!); annulOuvert = null; if (I) annulerInter(I, ica.dataset.r as 'canular' | 'autre'); renderWin(); renderDet(); return; }
    if (bid === 'racc' || bid === 'racc2') raccrocher();
    if (bid === 'red') { S.reduit = !S.reduit; renderWin(); }
    if (bid === 'rfx') { S.reinf = null; renderAll(); }
    if (bid === 'detx') { S.det = null; renderAll(); }
    const rfw = t.closest<HTMLElement>('[data-rf]'); if (rfw) { ouvrirRenfort(+rfw.dataset.rf!); return; }
    if (bid === 'rfgo') renfort();
    const an = t.closest<HTMLElement>('[data-annul]'); if (an) { annulerMoyen(an.dataset.annul!); return; }
    const at = t.closest<HTMLElement>('[data-att]');
    if (at && at.closest('#detw') && S.reinf) { mettreEnAttente(at.dataset.att!, S.reinf.I); renderDet(); return; }
    // Départ initial : le moyen indisponible est réservé, il partira dès qu'il sera libre
    if (at && c && !c.engaged) { c.att.add(at.dataset.att!); renderWin(); return; }
    const ax = t.closest<HTMLElement>('[data-attx]'); if (ax && c) { c.att.delete(ax.dataset.attx!); renderWin(); return; }
    const au = t.closest<HTMLElement>('[data-addu]'); if (au && S.reinf) { S.reinf.sel.add(au.dataset.addu!); renderDet(); return; }
    const pr = t.closest<HTMLElement>('[data-prec]'); if (pr && c) { c.prec = c.prec === pr.dataset.prec ? undefined : pr.dataset.prec; agir(c); renderWin(); }
  };
  const change = (e: Event) => {
    const t = e.target as HTMLInputElement | HTMLSelectElement, c = S.A[S.poste];
    const enRenfort = !!t.closest('#detw') && !!S.reinf;
    if (t.id === 'add' && t.value) { (enRenfort ? S.reinf!.sel : c!.sel).add(t.value); agir(c); renderWin(); return; }
    if (t instanceof HTMLInputElement && t.dataset.part) { const set = enRenfort ? S.reinf!.parts : c!.parts; const q = t.dataset.part as Partenaire; if (t.checked) set.add(q); else set.delete(q); agir(c); if (enRenfort) renderWin(); }
    if (t.id === 'mote' && t.value && motEdit) { const I = S.inters.find((I) => I.id === motEdit!.I); motEdit = null; if (I) changerMotif(I, t.value); renderWin(); return; }
    if (t.id === 'mot' && c) { c.motif = t.value; c.motTxt = ''; c.prec = undefined; agir(c); renderWin(); }
  };
  for (const el of [w, $('#detw'), $('#ligne')]) { el.addEventListener('click', clic); el.addEventListener('change', change); rendreDeplacable(el); }
  // Nouveau motif tapé après l'engagement (fenêtre d'appel ou détail de l'intervention)
  for (const el of [w, $('#detw')]) {
    el.addEventListener('input', (e) => { const t = e.target as HTMLInputElement; if (t.id === 'metxt' && motEdit) { motEdit.txt = t.value; renderWin(); } });
    el.addEventListener('keydown', (e) => { if (e.key === 'Enter' && (e.target as HTMLElement).id === 'metxt') (el.querySelector('.medit .msug button') as HTMLElement | null)?.click(); });
  }
  $('#ligne').addEventListener('input', (e) => {
    const t = e.target as HTMLInputElement, L = S.ligne; if (!L) return;
    if (t.id === 'ltxt' || t.id === 'lln') L.txt = t.value;
    if (t.id === 'lveh') L.txt2 = t.value;
    renderLigne();
  });
  $('#ligne').addEventListener('keydown', (e) => {
    if (e.key !== 'Enter' || !S.ligne) return;
    const t = e.target as HTMLElement;
    if (t.id === 'ltxt') { const li = $('#ligne').querySelector<HTMLElement>('.lsug li'); if (li) li.click(); }
    if (t.id === 'lln') $<HTMLInputElement>('#lveh').focus();
    if (t.id === 'lveh') $<HTMLButtonElement>('#ldon').click();
  });
  w.addEventListener('input', (e) => {
    const t = e.target as HTMLInputElement, c = S.A[S.poste]; if (!c) return;
    if (t.id === 'adr') { c.adrTxt = t.value; agir(c); suggestions(t.value); }
    if (t.id === 'mtxt') { c.motTxt = t.value; agir(c); renderWin(); }
  });
  w.addEventListener('keydown', (e) => {
    if (e.key !== 'Enter') return;
    const id = (e.target as HTMLElement).id;
    const first = id === 'adr' ? $('#sug li[data-a], #sug li[data-rue], #sug a[data-a]') : id === 'mtxt' ? $('.msug button') : null;
    if (first) (first as HTMLElement).click();
  });
  $('#dem').addEventListener('click', (e) => {
    const t = e.target as HTMLElement;
    const dp = t.closest<HTMLElement>('[data-dpart]');
    if (dp) {
      const d = S.demandes.find((d) => d.id === +dp.dataset.dpart!);
      if (d) appelerPartenaire(d);
      return;
    }
    const ra = t.closest<HTMLElement>('[data-drap]');
    if (ra) { const d = S.demandes.find((d) => d.id === +ra.dataset.drap!); if (d) rappelerAppelant(d); return; }
    const an = t.closest<HTMLElement>('[data-dann]');
    if (an) { const I = S.inters.find((I) => I.id === +an.dataset.dann!); if (I) annulerMission(I); return; }
    const rf = t.closest<HTMLElement>('[data-rf]'); if (rf) { ouvrirRenfort(+rf.dataset.rf!); return; }
    const go = t.closest<HTMLElement>('[data-go]'); if (go) { const I = S.inters.find((I) => I.id === +go.dataset.go!); if (I) { S.det = I.id; S.reinf = null; renderAll(); centrerSur(I.target); } }
  });
  $('#inters').addEventListener('click', (e) => {
    const t = e.target as HTMLElement;
    const pv = t.closest<HTMLElement>('[data-pv]');
    if (pv) { const I = S.inters.find((I) => I.id === +pv.dataset.pvi!); if (I) aviser(I, pv.dataset.pv as Partenaire); return; }
    const rf = t.closest<HTMLElement>('[data-rf]');
    if (rf) { ouvrirRenfort(+rf.dataset.rf!); return; }
    const go = t.closest<HTMLElement>('[data-go]');
    if (go) { const I = S.inters.find((I) => I.id === +go.dataset.go!); if (I) { S.det = I.id; S.reinf = null; S.suivi = null; renderAll(); centrerSur(I.target); } }
  });
  boutonAppels();
  $('#stopap').onclick = () => { S.stopAppels = !S.stopAppels; boutonAppels(); };
  brancherReglagesBarre($('#rbarre'));
  // Raccourcis clavier (modifiables dans les Réglages) : jamais quand on tape dans un champ ni fenêtre des Réglages ouverte
  brancherReglagesRaccourcis($('#rkeys'));
  document.addEventListener('keydown', (e) => {
    const t = e.target as HTMLElement;
    if (!S.run || e.ctrlKey || e.metaKey || e.altKey || e.repeat || t.closest('input,textarea,select,[contenteditable]') || document.body.classList.contains('enmenu') || $('#regl').classList.contains('on')) return;
    const a = actionDe(e); if (!a) return;
    e.preventDefault();
    if (a === 'pause') mettrePause(!S.pause);
    else if (a === 'x1' || a === 'x5' || a === 'x20') { S.sp = { x1: 1, x5: 5, x20: 20 }[a]; mettrePause(false); }
    else if (a === 'decrocher') {
      // L'appel qui sonne depuis le plus longtemps, si on n'est pas déjà en ligne
      const q = [...S.Q[S.poste]].sort((x, y) => x.ring - y.ring)[0];
      const b = q && document.querySelector<HTMLButtonElement>(`#queue [data-pick="${q.id}"]`);
      if (b && !b.disabled) b.click();
    } else if (a === 'raccrocher') {
      // Le bouton Raccrocher visible : ligne d'un partenaire d'abord, sinon l'appel d'urgence
      const b = [...document.querySelectorAll<HTMLButtonElement>('#lfin, #racc2, #racc')].find((x) => x.offsetParent && !x.disabled);
      b?.click();
    }
  });
  // Réglages : fenêtre au centre, le jeu se met en pause tant qu'elle est ouverte
  appliquerReglages();
  const regl = $('#regl'); let pauseAvant = false;
  brancherReglages(regl); onClicInter((id) => { const I = S.inters.find((I) => I.id === id && I.st === 'run' && I.p === S.poste); if (I) { S.det = I.id; S.reinf = null; S.suivi = null; renderAll(); centrerSur(I.target); } });
  onCarte(majStyleCarte);
  const fermerReglages = () => { if (!regl.classList.contains('on')) return; regl.classList.remove('on'); annulerSaisie(); renderVitesse(); if (S.run) mettrePause(pauseAvant); };
  $('#reglb').onclick = () => {
    if (regl.classList.contains('on')) { fermerReglages(); return; }
    $('#rsons').innerHTML = reglagesSonsHTML(); $('#rcarte').innerHTML = reglagesCarteHTML(); $('#rbarre').innerHTML = reglagesBarreHTML(); annulerSaisie(); $('#rkeys').innerHTML = reglagesRaccourcisHTML(); $('#rvoix').innerHTML = reglagesVoixHTML(); boutonVoix();
    pauseAvant = S.pause; if (S.run) mettrePause(true); regl.classList.add('on');
  };
  $('#reglx').onclick = fermerReglages;
  regl.addEventListener('click', (e) => { if (e.target === regl) fermerReglages(); });
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape') fermerReglages(); });
  $('#voice').onclick = () => { S.voice = !S.voice; boutonVoix(); if (!S.voice) couperVoix(); else chargerPiper(boutonVoix); };
  $('#end').onclick = () => { mettrePause(true); showEnd(); };
  $('#canton').onclick = () => vueCanton();
}

function ouvrirRenfort(id: number) {
  const I = S.inters.find((I) => I.id === id); if (!I || I.st !== 'run') return;
  // Les moyens réclamés sont proposés en vert, le joueur choisit
  S.reinf = { I, sel: new Set(), parts: new Set(), added: [] };
  renderWin(); centrerSur(I.target);
}

/** Les fenêtres se déplacent en les tirant par leur titre. */
function rendreDeplacable(el: HTMLElement) {
  el.addEventListener('pointerdown', (e) => {
    const h = (e.target as HTMLElement).closest('.wh');
    if (!h || (e.target as HTMLElement).closest('button')) return;
    e.preventDefault();
    const r = el.getBoundingClientRect(), par = el.offsetParent!.getBoundingClientRect();
    const dx = e.clientX - r.left, dy = e.clientY - r.top;
    const move = (ev: PointerEvent) => {
      el.style.left = Math.max(0, Math.min(par.width - 80, ev.clientX - par.left - dx)) + 'px';
      el.style.top = Math.max(0, Math.min(par.height - 40, ev.clientY - par.top - dy)) + 'px';
      el.style.right = 'auto'; el.style.bottom = 'auto';
    };
    const up = () => { window.removeEventListener('pointermove', move); window.removeEventListener('pointerup', up); };
    window.addEventListener('pointermove', move); window.addEventListener('pointerup', up);
  });
  el.addEventListener('pointerdown', () => { for (const o of document.querySelectorAll<HTMLElement>('#win, #detw')) o.style.zIndex = o === el ? '5' : '3'; });
}

/** Poignée pour changer la hauteur de la radio. */
function rendreRadioAjustable() {
  const main = document.querySelector('main') as HTMLElement, grip = $('#grip');
  const set = (h: number) => { h = Math.max(70, Math.min(window.innerHeight * 0.6, h)); main.style.setProperty('--rh', h + 'px'); return h; };
  const saved = +(localStorage.getItem('dispatch.radio') || 0); if (saved) set(saved);
  grip.addEventListener('pointerdown', (e) => {
    e.preventDefault(); grip.setPointerCapture(e.pointerId);
    const bas = main.getBoundingClientRect().bottom;
    const move = (ev: PointerEvent) => { localStorage.setItem('dispatch.radio', String(set(bas - ev.clientY))); };
    const up = () => { grip.removeEventListener('pointermove', move); grip.removeEventListener('pointerup', up); };
    grip.addEventListener('pointermove', move); grip.addEventListener('pointerup', up);
  });
  grip.addEventListener('dblclick', () => { localStorage.setItem('dispatch.radio', String(set(190))); });
}

/* ---------- Écrans ---------- */
const choix: { heure: number; meteo: string; evt: string; diff: string } = { heure: 8, meteo: 'alea', evt: 'alea', diff: 'normal', ...JSON.parse(localStorage.getItem('dispatch.choix') || '{}') };
let choixPoste: Poste = (localStorage.getItem('dispatch.poste') as Poste) || '118';
const SOUS: Record<Poste, [string, string]> = { '118': ['Pompiers', 'Feu, sauvetage, technique'], '144': ['Ambulances', 'Urgences sanitaires'], '117': ['Police', 'Sécurité, circulation'] };
const COUL: Record<Poste, string> = { '118': '#e5392e', '144': '#f2c230', '117': '#4a8ef5' };
const pts = (n: number) => n.toLocaleString('fr-CH') + ' pts';
/** Heure de début : « Maintenant » (−1, heure réelle de Genève) puis 00:00 à 23:00. */
const heureGeneve = () => { const [h, m] = new Intl.DateTimeFormat('fr-CH', { timeZone: 'Europe/Zurich', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).format(new Date()).split(':').map(Number); return h + m / 60; };
const optionsHeure = () => `<option value="-1" ${choix.heure === -1 ? 'selected' : ''}>Maintenant</option>` + Array.from({ length: 24 }, (_, h) => `<option value="${h}" ${h === choix.heure ? 'selected' : ''}>${String(h).padStart(2, '0')}:00</option>`).join('');
/** Après un nouveau rendu du menu, remet le focus clavier sur le bouton équivalent. */
function refocus(b: HTMLElement) {
  const sel = (['poste', 'diff', 'onglet', 'perm'] as const).map((k) => b.dataset[k] != null ? `[data-${k}="${b.dataset[k]}"]` : '').find(Boolean)
    || (b.dataset.ch ? (b.dataset.dir ? `[data-ch="${b.dataset.ch}"][data-dir="${b.dataset.dir}"]` : `[data-ch="${b.dataset.ch}"][data-v="${b.dataset.v}"]`) : '');
  if (sel) $('#ov').querySelector<HTMLElement>(sel)?.focus();
}
/** Bouton de la radio musicale dans le menu : on peut l'allumer avant de prendre le service. */
function boutonRadio(cls = 'mradio') {
  const m = infoMusique();
  return `<button class="${cls}${m.joue ? ' on' : ''}" data-mradio title="${m.joue ? 'Radio : ' + esc(m.station) : 'Radio musicale'}" aria-label="Radio musicale">${ICO.radio}<span>${m.joue ? esc(m.station) : 'Radio'}</span></button>`;
}
// Le bouton suit l'état de la radio (allumée, station) sans redessiner le menu
surMusique(() => {
  const m = infoMusique();
  document.querySelectorAll<HTMLElement>('#ov [data-mradio]').forEach((b) => {
    b.classList.toggle('on', m.joue); b.title = m.joue ? 'Radio : ' + m.station : 'Radio musicale';
    const s = b.querySelector('span'); if (s) s.textContent = m.joue ? m.station : 'Radio';
  });
});
/** Raccourcis du menu (variantes) : flèches gauche/droite pour le poste, Entrée pour commencer. */
function brancherClavierMenu() {
  document.addEventListener('keydown', (e) => {
    if (!VERSION_MENU || !document.body.classList.contains('enmenu') || e.ctrlKey || e.metaKey || e.altKey) return;
    const t = e.target as HTMLElement;
    if (t.closest('input,textarea,select,[contenteditable],#musw,#regl')) return;
    if (e.key === 'Escape' && ETAT_MENU.tiroir) { ETAT_MENU.tiroir = ''; showIntro(); return; }
    if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') {
      const i = POSTES.indexOf(choixPoste), n = POSTES[(i + (e.key === 'ArrowRight' ? 1 : -1) + POSTES.length) % POSTES.length];
      choixPoste = n; localStorage.setItem('dispatch.poste', n); e.preventDefault(); showIntro();
    }
    if (e.key === 'Enter' && (t === document.body || t.id === 'ov')) { e.preventDefault(); $('#start')?.click(); }
  });
}
/** Morceaux du menu pour les variantes (src/menus.ts). */
function ctxMenu(p: Poste, flotte: number, nbBases: number): CtxMenu {
  const flottes = Object.fromEntries(POSTES.map((q) => [q, q === p ? flotte : UL.filter((u) => u.po === q).length])) as Record<Poste, number>;
  return {
    p, postes: POSTES, coul: COUL, sous: SOUS, centrale: CENTRALE, flottes, nbBases,
    banque: SAVE.banque.toLocaleString('fr-CH'), adresses: G.adresses.length.toLocaleString('fr-CH'), compte: compteHTML(),
    heure: choix.heure, selHeure: `<select id="mheure" aria-label="Début du service">${optionsHeure()}</select>`,
    meteos: METEOS, meteo: choix.meteo, evts: EVENEMENTS, evt: choix.evt, diffs: DIFFICULTES, diff: choix.diff,
    perm: PERMANENTS[p].map(([t, prix, max]) => { const n = SAVE.moyens[p][t] || 0, plein = n >= max; return { t, nom: TY[t][0], n, max, prix: pts(prix), plein, pauvre: !plein && SAVE.banque < prix }; }),
    aide: AIDE, credits: CREDITS, radio: boutonRadio,
  };
}
const AIDE = `<ol><li>Décroche : la fenêtre d'appel s'ouvre. Pose les questions, elles s'enchaînent selon les réponses.</li><li>Tape la rue et le numéro (par exemple « lausanne 45 ») et choisis l'adresse.</li><li>Tape un mot pour trouver le motif : le départ-type s'affiche, ajuste les moyens.</li><li>Engage le départ, dis à l'appelant que les secours arrivent, puis raccroche. Un appelant paniqué doit d'abord être calmé.</li><li>« Fin de service » verse tes points à la banque. Pour changer de poste, reviens à ce menu.</li></ol>`;
const CREDITS = `<p class="mcred">Version de développement. Carte et adresses réelles (OpenStreetMap). Moyens et procédures simplifiés et en partie fictifs, sans lien avec les services officiels.</p><p class="mcred"><a href="motifs/" target="_blank" rel="noopener">Voir tous les motifs et les appels du jeu</a> · <a href="site1.html">Page du projet</a></p>`;
/** Menu de démarrage : panneau flottant sur la carte de Genève (poste, banque, moyens permanents). */
export function showIntro() {
  const ov = $('#ov'), p = choixPoste;
  // Le décor derrière le menu montre déjà le poste choisi, carte en plein écran
  S.poste = p; renderAll();
  const premier = !document.body.classList.contains('enmenu');
  document.body.classList.add('enmenu');
  document.body.classList.toggle('menuv', !!VERSION_MENU);
  if (premier) requestAnimationFrame(() => {
    if (VERSION_MENU === '3') promenade(true);
    else vueCanton(VERSION_MENU === '2' ? 20 : Math.min(VERSION_MENU === '1' ? 620 : 560, window.innerWidth * 0.45));
  });
  if (premier) brancherClavierMenu();
  const flotte = UL.filter((u) => u.po === p).length;
  const nbBases = new Set(UL.filter((u) => u.po === p).map((u) => u.b)).size;
  // Les zones qui défilent gardent leur position quand le menu se redessine
  const DEFILE = '.mpanel, .m1corps, .m2body, .m2pop, .m3fiche, .m3tiroir';
  const defile = [...ov.querySelectorAll<HTMLElement>(DEFILE)].map((e) => [e.className.split(' ')[0], e.scrollTop] as const);
  if (VERSION_MENU) ov.innerHTML = MENUS[VERSION_MENU](ctxMenu(p, flotte, nbBases));
  else ov.innerHTML = `<div class="mpanel" style="--pc:${COUL[p]}">
    <div class="mtete"><img class="logo" src="./logo.svg" alt="dispatCH" width="116" height="40"><span class="mtd">${boutonRadio('mradio')}<span class="mbank"><b>${SAVE.banque.toLocaleString('fr-CH')}</b> pts en banque</span></span></div>
    ${compteHTML()}
    <div class="mpostes" role="group" aria-label="Poste">${POSTES.map((q) => `<button data-poste="${q}" class="${q === p ? 'on' : ''}" style="--c:${COUL[q]}" aria-pressed="${q === p}"><b>${q}</b><span>${SOUS[q][0]}</span></button>`).join('')}</div>
    <div class="mopts">
      <label>Début du service<select id="mheure">${optionsHeure()}</select></label>
      <label>Météo<select id="mmeteo"><option value="alea" ${choix.meteo === 'alea' ? 'selected' : ''}>Aléatoire</option>${METEOS.map((m) => `<option value="${m.id}" ${m.id === choix.meteo ? 'selected' : ''}>${m.nom}</option>`).join('')}</select></label>
      <label>Gros événement<select id="mevt"><option value="alea" ${choix.evt === 'alea' ? 'selected' : ''}>Aléatoire</option><option value="aucun" ${choix.evt === 'aucun' ? 'selected' : ''}>Aucun</option>${EVENEMENTS.map((e) => `<option value="${e.id}" ${e.id === choix.evt ? 'selected' : ''}>${e.nom}</option>`).join('')}</select></label>
    </div>
    <div class="mdiff" role="group" aria-label="Difficulté">${DIFFICULTES.map((d) => `<button data-diff="${d.id}" class="${d.id === choix.diff ? 'on' : ''}" aria-pressed="${d.id === choix.diff}">${d.nom}</button>`).join('')}</div>
    <div class="msous">${SOUS[p][1]} · flotte de ${flotte} moyens</div>
    <div class="mperm"><h3>Moyens permanents</h3>
      ${PERMANENTS[p].map(([t, prix, max]) => {
        const n = SAVE.moyens[p][t] || 0, plein = n >= max, pauvre = !plein && SAVE.banque < prix;
        return `<div class="mitem"><div><b>${esc(TY[t][0])}</b><div class="mdots">${Array.from({ length: max }, (_, k) => `<i class="${k < n ? 'on' : ''}"></i>`).join('')}<small>${n} / ${max} achetés · ${pts(prix)}</small></div></div>
          <button data-perm="${t}" class="${plein || pauvre ? '' : 'ok'}" ${plein || pauvre ? 'disabled' : ''}>${plein ? 'Complet' : pauvre ? 'Pas assez' : 'Acheter'}</button></div>`;
      }).join('')}
    </div>
    <details class="maide"><summary>Comment jouer</summary><ol><li>Décroche : la fenêtre d'appel s'ouvre. Pose les questions, elles s'enchaînent selon les réponses.</li><li>Tape la rue et le numéro (par exemple « lausanne 45 ») et choisis l'adresse.</li><li>Tape un mot pour trouver le motif : le départ-type s'affiche, ajuste les moyens.</li><li>Engage le départ, dis à l'appelant que les secours arrivent, puis raccroche. Un appelant paniqué doit d'abord être calmé.</li><li>« Fin de service » verse tes points à la banque. Pour changer de poste, reviens à ce menu.</li></ol>
      <p>Version de développement. Carte et adresses réelles (OpenStreetMap). Moyens et procédures simplifiés et en partie fictifs, sans lien avec les services officiels.</p><p><a href="motifs/" target="_blank" rel="noopener">Voir tous les motifs et les appels du jeu</a></p></details>
    <button class="mgo" id="start">Prendre le service au ${p}</button>
  </div>
  <div class="mchips"><span>Genève · ${G.adresses.length.toLocaleString('fr-CH')} adresses</span><span>${nbBases} bases · poste ${p}</span></div>`;
  ov.className = 'on menu' + (VERSION_MENU ? ' menu' + VERSION_MENU : '');
  for (const [c, y] of defile) { const e = ov.querySelector<HTMLElement>('.' + c); if (e) e.scrollTop = y; }
  ov.querySelectorAll<HTMLElement>('[data-poste]').forEach((b) => (b.onclick = () => { choixPoste = b.dataset.poste as Poste; localStorage.setItem('dispatch.poste', choixPoste); showIntro(); refocus(b); }));
  ov.querySelectorAll<HTMLElement>('[data-diff]').forEach((b) => (b.onclick = () => { choix.diff = b.dataset.diff!; localStorage.setItem('dispatch.choix', JSON.stringify(choix)); showIntro(); refocus(b); }));
  for (const [id, k] of [['#mheure', 'heure'], ['#mmeteo', 'meteo'], ['#mevt', 'evt']] as const) {
    const sel = document.querySelector<HTMLSelectElement>(id); if (!sel) continue;
    sel.onchange = (e) => { const v = (e.target as HTMLSelectElement).value; (choix as Record<string, string | number>)[k] = k === 'heure' ? +v : v; localStorage.setItem('dispatch.choix', JSON.stringify(choix)); if (VERSION_MENU) showIntro(); };
  }
  // Variantes du menu : choix en boutons (météo, événement), onglets et tiroirs
  ov.querySelectorAll<HTMLElement>('[data-ch]').forEach((b) => (b.onclick = () => { (choix as Record<string, string | number>)[b.dataset.ch!] = b.dataset.ch === 'heure' ? +b.dataset.v! : b.dataset.v!; localStorage.setItem('dispatch.choix', JSON.stringify(choix)); showIntro(); refocus(b); }));
  ov.querySelectorAll<HTMLElement>('[data-onglet]').forEach((b) => (b.onclick = () => { ETAT_MENU.onglet = b.dataset.onglet!; showIntro(); refocus(b); }));
  ov.querySelectorAll<HTMLElement>('[data-tiroir]').forEach((b) => (b.onclick = () => { const avant = ETAT_MENU.tiroir; ETAT_MENU.tiroir = b.dataset.tiroir!; showIntro(); if (ETAT_MENU.tiroir) ov.querySelector<HTMLElement>('.m3tiroir button, .m2pop button')?.focus(); else ov.querySelector<HTMLElement>(`[data-tiroir="${avant}"]`)?.focus(); }));
  ov.querySelectorAll<HTMLElement>('[data-mradio]').forEach((b) => (b.onclick = () => basculerPanneau(b)));
  brancherCompte();
  ov.querySelectorAll<HTMLElement>('[data-perm]').forEach((b) => (b.onclick = () => { if (acheterPermanent(p, b.dataset.perm!)) showIntro(); }));
  $('#start').onclick = () => {
    initSon(); ov.className = ''; document.body.classList.remove('enmenu');
    // La radio continue ; son panneau se refermera, le bouton du menu disparaît
    fermerPanneau(); promenade(false);
    if (S.voice) chargerPiper(boutonVoix);
    // « Maintenant » : le service commence à l'heure réelle de Genève, à la minute près
    demarrer(p, { ...choix, heure: choix.heure === -1 ? heureGeneve() : choix.heure }); requestAnimationFrame(() => { vueCanton(); appliquer3D(); });
    window.addEventListener('pagehide', () => encaisser());
  };
}
/** Bouton Voix : montre le chargement de la voix Piper (la voix du navigateur sert en attendant). */
function boutonVoix() {
  const b = $('#voice');
  b.textContent = !S.voice ? 'Voix : non' : PIPER.etat === 'charge' ? `Voix : ${PIPER.pct} %` : 'Voix : oui';
  b.title = PIPER.etat === 'charge' ? 'Téléchargement des voix réalistes (une seule fois, environ 75 Mo, puis une autre voix en arrière-plan). En attendant, voix du navigateur.' : PIPER.etat === 'erreur' ? 'Voix réaliste indisponible, voix du navigateur.' : '';
}
/** Encadré du compte joueur dans le menu (absent tant que Supabase n'est pas configuré). */
function compteHTML() {
  if (!COMPTE.actif) return '';
  const msg = COMPTE.msg ? `<p class="cmsg">${esc(COMPTE.msg)}</p>` : '';
  if (!COMPTE.pret) return '<div class="mcompte"><span class="mute">Connexion au compte…</span></div>';
  if (COMPTE.id) return `<div class="mcompte"><span>Connecté : <b>${esc(COMPTE.email)}</b><small>Ta progression est sauvegardée en ligne.</small></span><button id="cout">Se déconnecter</button>${msg}</div>`;
  return `<details class="mcompte" ${COMPTE.msg ? 'open' : ''}><summary>Se connecter ou créer un compte <small>pour garder ta banque sur tous tes ordinateurs</small></summary>
    <form id="cform"><input id="cmail" type="email" autocomplete="email" placeholder="E-mail" required><input id="cmdp" type="password" autocomplete="current-password" placeholder="Mot de passe (6 caractères min.)" minlength="6" required>
    <div class="cbtns"><button type="submit" class="ok">Se connecter</button><button type="button" id="cnew">Créer un compte</button></div></form>
    ${FOURNISSEURS.length ? `<div class="cbtns cext">${FOURNISSEURS.map((f) => `<button type="button" data-oauth="${f}">Continuer avec ${{ google: 'Google', discord: 'Discord', apple: 'Apple' }[f]}</button>`).join('')}</div>` : ''}${msg}
    <small>Sans compte, ta progression reste dans ce navigateur. À la première connexion, ta banque actuelle est reprise.</small></details>`;
}
function brancherCompte() {
  const f = document.querySelector<HTMLFormElement>('#cform');
  const go = (creer: boolean) => { const m = $<HTMLInputElement>('#cmail'), d = $<HTMLInputElement>('#cmdp'); if (!f!.reportValidity()) return; f!.querySelectorAll('button').forEach((b) => (b.disabled = true)); connecter(m.value.trim(), d.value, creer); };
  if (f) { f.onsubmit = (e) => { e.preventDefault(); go(false); }; $('#cnew').onclick = () => go(true); }
  document.querySelectorAll<HTMLElement>('[data-oauth]').forEach((b) => (b.onclick = () => connecterAvec(b.dataset.oauth as (typeof FOURNISSEURS)[number])));
  const o = document.querySelector<HTMLElement>('#cout'); if (o) o.onclick = () => { o.setAttribute('disabled', ''); deconnecter(); };
}
/** Familles d'erreurs pour le bilan. */
const ERREURS: [RegExp, string][] = [
  [/au lieu d'être transféré|à transférer/, 'Appels non transférés'], [/mauvais service/, 'Transferts au mauvais service'],
  [/décroché après/, 'Décroché trop tard'], [/engagement après/, 'Engagement trop lent'], [/motif choisi/, 'Mauvais motif'],
  [/précision/, 'Précision du motif'], [/mauvaise adresse/, 'Mauvaise adresse'], [/manquant/, 'Pas assez de moyens au départ'],
  [/en trop/, 'Trop de moyens engagés'], [/partenaire non avisé/, 'Services non avisés'], [/mauvaise info/, 'Mauvaises infos aux partenaires'],
  [/rappeler \(|a dû rappeler|non confirmés/, "Appelant pas tenu au courant"], [/doublon/, 'Doublons non rattachés'], [/urgent clôturé/, 'Appel urgent clos sans suite'],
  [/non fondé/, 'Moyens engagés pour rien'], [/info|rappeler l'appelant|faute d'informations/, 'Questions indispensables oubliées'],
  [/annulé/, 'Moyens annulés en route'], [/indice/, 'Indices utilisés'], [/mauvaise intervention/, 'Mauvais rattachement'],
];
function showEnd() {
  const ov = $('#ov');
  const d = encaisser();
  const appels = S.done.filter((x) => !x.l.startsWith('Achat'));
  const n = appels.length, avg = n ? Math.round(appels.reduce((t, x) => t + x.s, 0) / n) : 0;
  const parfaits = appels.filter((x) => x.s >= 100).length;
  // Erreurs regroupées par type, triées par points perdus
  const cat = new Map<string, { n: number; pts: number }>();
  for (const x of appels) for (const w of x.why) {
    const m = w.match(/\(−(\d+)\)/); if (!m) continue;
    const k = ERREURS.find(([re]) => re.test(w))?.[1] || w.replace(/\s*\(−\d+\)/, '');
    const e = cat.get(k) || { n: 0, pts: 0 }; e.n++; e.pts += +m[1]; cat.set(k, e);
  }
  const top = [...cat].sort((a, b) => b[1].pts - a[1].pts);
  ov.innerHTML = `<div class="card bilan"><h1>Bilan du service</h1>
  <div class="stats"><div><b>${S.score}</b><span>points</span></div><div><b>${n}</b><span>appel${n > 1 ? 's' : ''} traité${n > 1 ? 's' : ''}</span></div><div><b>${avg}</b><span>moyenne / appel</span></div><div><b>${parfaits}</b><span>sans faute</span></div></div>
  ${top.length ? `<h3>Points à travailler</h3><ul class="travail">${top.map(([k, e]) => `<li><span>${esc(k)}</span><em>${e.n}×</em><b>−${e.pts}</b></li>`).join('')}</ul>` : n ? '<p class="info">Aucune erreur, service parfait !</p>' : ''}
  ${n ? `<button class="depl" id="depl" aria-expanded="false"><span>Détail des appels (${n})</span><i>▾</i></button><table class="res" id="resd" hidden>${appels.map((d, i) => `<tr class="${d.s >= 100 ? 'okr' : d.s < 50 ? 'kor' : ''}${d.d ? ' clic' : ''}" data-bd="${i}" title="${d.d ? 'Voir le détail complet' : ''}"><td>${d.p}</td><td><b>${esc(d.l)}</b><br><span class="small">${esc(d.a)}<br>${d.why.map((w) => (/\(−/.test(w) ? `<span class="err">${esc(w)}</span>` : esc(w))).join(' · ')}</span></td><td>${d.s}</td></tr>`).join('')}</table>` : '<p class="mute">Aucun appel terminé pour l’instant.</p>'}
  <p class="banque"><span>Banque</span><b>${SAVE.banque.toLocaleString('fr-CH')} pts</b><small>${d > 0 ? `+${d} pts versés pour ce service.` : d < 0 ? `${d} pts retirés depuis le dernier bilan.` : 'Rien de nouveau à verser.'}</small></p>
  <div class="row"><button class="go" id="back">Reprendre le service</button><button id="menu">Terminer et retour au menu</button></div></div>`;
  ov.className = 'on';
  $('#menu').onclick = () => { encaisser(); location.reload(); };
  $('#back').onclick = () => { ov.className = ''; mettrePause(false); };
  const dp = document.getElementById('depl');
  if (dp) dp.onclick = () => { const t = $('#resd'), o = t.hidden; t.hidden = !o; dp.setAttribute('aria-expanded', String(o)); };
  ov.querySelectorAll<HTMLElement>('tr[data-bd]').forEach((tr) => { tr.onclick = () => { const b = appels[+tr.dataset.bd!]; if (b.d) detailBilan(b); }; });
}
/** Détail complet d'un appel terminé : corrections, conversation, appels aux partenaires. */
function detailBilan(b: Bilan) {
  const d = b.d!; let box = document.getElementById('bdet');
  if (!box) { box = document.createElement('div'); box.id = 'bdet'; document.body.appendChild(box); }
  const conv = (log: Ligne[]) => log.map((l) => `<p class="${l.w}">${l.w === 'i' ? '' : `<b>${l.w === 'o' ? 'Toi' : 'Appelant'}</b> `}${esc(l.t)}</p>`).join('');
  const convP = (log: Ligne[]) => log.map((l) => `<p class="${l.w === 'o' ? 'o' : 'c'}"><b>${l.w === 'o' ? 'Toi' : 'Partenaire'}</b> ${esc(l.t)}</p>`).join('');
  box.innerHTML = `<div class="bdbox"><header><div><b>${esc(b.l)}</b><span>${esc(b.a)}</span></div><em class="${b.s >= 100 ? 'okr' : b.s < 50 ? 'kor' : ''}">${b.s} pts</em><button class="mini" id="bdx">Fermer</button></header>
  <div class="bdcorps"><section><h3>Corrections</h3><table class="corr"><tr><th></th><th>Attendu</th><th>Fait</th></tr>${d.corr.map((x) => `<tr class="${x.ok ? 'ok' : 'ko'}"><td>${x.ok ? '✓' : '✗'} ${esc(x.k)}</td><td>${esc(x.att)}</td><td>${esc(x.fait)}</td></tr>`).join('')}</table>
  <ul class="bdwhy">${b.why.map((w) => `<li class="${/\(−/.test(w) ? 'err' : ''}">${esc(w)}</li>`).join('')}</ul></section>
  <section><h3>Conversation</h3><div class="bdlog">${conv(d.log) || '<p class="mute">Aucune.</p>'}</div>
  ${d.lignes.map((l) => `<h3>${esc(l.q)}</h3><div class="bdlog">${convP(l.log)}</div>`).join('')}</section></div></div>`;
  box.className = 'on';
  const fermer = () => { box!.className = ''; document.removeEventListener('keydown', esc1, true); };
  const esc1 = (e: KeyboardEvent) => { if (e.key === 'Escape') { e.stopPropagation(); fermer(); } };
  document.addEventListener('keydown', esc1, true);
  box.onclick = (e) => { if (e.target === box) fermer(); };
  document.getElementById('bdx')!.onclick = fermer;
}
