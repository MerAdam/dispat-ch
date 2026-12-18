// Variantes du menu de démarrage (accueil du jeu), à comparer avant d'en garder une.
// Chaque variante reçoit les mêmes morceaux et garde les mêmes attributs (data-poste, data-diff, data-ch,
// data-perm, #start, #mheure…) : le branchement des boutons reste celui de ui.ts.
import './menus.css';
import type { Poste } from './data/regles';
import { ICONES } from './icones';

export interface Perm { t: string; nom: string; n: number; max: number; prix: string; plein: boolean; pauvre: boolean }
export interface CtxMenu {
  p: Poste;
  postes: Poste[];
  coul: Record<Poste, string>;
  sous: Record<Poste, [string, string]>;
  centrale: Record<Poste, string>;
  flottes: Record<Poste, number>;
  banque: string;
  nbBases: number;
  adresses: string;
  compte: string;
  heure: number;
  selHeure: string;
  meteos: { id: string; nom: string }[];
  meteo: string;
  evts: { id: string; nom: string }[];
  evt: string;
  diffs: { id: string; nom: string }[];
  diff: string;
  perm: Perm[];
  aide: string;
  credits: string;
  radio: (classe?: string) => string;
}

/** Onglet, tiroir ou fenêtre ouverts dans le menu : gardés quand le menu se redessine. */
export const ETAT_MENU = { onglet: 'service', tiroir: '' };

/* ---------- Icônes des postes (dessinées pour le jeu, pas de logos officiels) ---------- */
const svg = (corps: string, t = 28) => `<svg viewBox="0 0 24 24" width="${t}" height="${t}" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${corps}</svg>`;
export const ICO_POSTE: Record<Poste, (t?: number) => string> = {
  '118': (t) => svg('<path d="M12 2.5c.6 3.2 4.8 5.3 4.8 10.6a4.8 4.8 0 0 1-9.6 0c0-2.3 1-3.9 2.3-5 .1 1.9 1 3.1 2.1 3.6-.3-3.2-.4-6.4.4-9.2z"/><path d="M12 21.5a2.3 2.3 0 0 1-2.3-2.3c0-1.5 1.2-2.4 2.3-3.6 1.1 1.2 2.3 2.1 2.3 3.6a2.3 2.3 0 0 1-2.3 2.3z"/>', t),
  '144': (t) => svg('<path d="M9.2 3.5h5.6v5.7h5.7v5.6h-5.7v5.7H9.2v-5.7H3.5V9.2h5.7z"/>', t),
  '117': (t) => svg('<path d="M12 2.6 4.6 5.4v5.9c0 4.8 3.1 8.8 7.4 10.1 4.3-1.3 7.4-5.3 7.4-10.1V5.4z"/><path d="m12 7.6 1.3 2.7 3 .4-2.2 2.1.5 2.9-2.6-1.4-2.6 1.4.5-2.9-2.2-2.1 3-.4z"/>', t),
};
const I = {
  moyens: svg('<path d="M3 16V8.5A1.5 1.5 0 0 1 4.5 7H14l4 4.5h1.5A1.5 1.5 0 0 1 21 13v3"/><circle cx="7" cy="17" r="2"/><circle cx="17" cy="17" r="2"/><path d="M9 17h6M14 7v4.5h4"/>', 20),
  compte: svg('<circle cx="12" cy="8" r="4"/><path d="M4 21a8 8 0 0 1 16 0"/>', 20),
  aide: svg('<circle cx="12" cy="12" r="9.5"/><path d="M9.5 9.2a2.6 2.6 0 0 1 5 .9c0 1.8-2.5 2.3-2.5 3.9"/><path d="M12 17.2v.1"/>', 20),
  service: svg('<circle cx="12" cy="12" r="9.5"/><path d="M12 6.5V12l3.5 2"/>', 20),
  gauche: svg('<path d="m15 5-7 7 7 7"/>', 26),
  droite: svg('<path d="m9 5 7 7-7 7"/>', 26),
  fermer: svg('<path d="M6 6l12 12M18 6 6 18"/>', 20),
  alea: svg('<rect x="3.5" y="3.5" width="17" height="17" rx="3.5"/><circle cx="8.5" cy="8.5" r=".6" fill="currentColor"/><circle cx="15.5" cy="15.5" r=".6" fill="currentColor"/><circle cx="12" cy="12" r=".6" fill="currentColor"/>', 22),
  aucun: svg('<circle cx="12" cy="12" r="8.5"/><path d="M6 18 18 6"/>', 22),
  evt: svg('<path d="M12 3v3M12 18v3M3 12h3M18 12h3M5.6 5.6l2.1 2.1M16.3 16.3l2.1 2.1M5.6 18.4l2.1-2.1M16.3 7.7l2.1-2.1"/><circle cx="12" cy="12" r="3"/>', 22),
};
const esc = (s: unknown) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!);
const voisin = (c: CtxMenu, d: number) => c.postes[(c.postes.indexOf(c.p) + d + c.postes.length) % c.postes.length];

/* ---------- Morceaux partagés ---------- */
const meteoBtns = (c: CtxMenu, cls: string) => [{ id: 'alea', nom: 'Aléatoire' }, ...c.meteos].map((m) =>
  `<button class="${cls}${c.meteo === m.id ? ' on' : ''}" data-ch="meteo" data-v="${m.id}" aria-pressed="${c.meteo === m.id}" title="${esc(m.nom)}">${m.id === 'alea' ? I.alea : ICONES[m.id] || ''}<span>${esc(m.nom)}</span></button>`).join('');
const evtBtns = (c: CtxMenu, cls: string) => [{ id: 'alea', nom: 'Aléatoire' }, { id: 'aucun', nom: 'Aucun' }, ...c.evts].map((e) =>
  `<button class="${cls}${c.evt === e.id ? ' on' : ''}" data-ch="evt" data-v="${e.id}" aria-pressed="${c.evt === e.id}">${e.id === 'alea' ? I.alea : e.id === 'aucun' ? I.aucun : I.evt}<span>${esc(e.nom)}</span></button>`).join('');
const diffBtns = (c: CtxMenu, cls: string) => c.diffs.map((d) => `<button class="${cls}${d.id === c.diff ? ' on' : ''}" data-diff="${d.id}" aria-pressed="${d.id === c.diff}">${esc(d.nom)}</button>`).join('');
const permListe = (c: CtxMenu, cls: string) => c.perm.map((m) => `<div class="${cls}"><div><b>${esc(m.nom)}</b>
    <div class="xdots">${Array.from({ length: m.max }, (_, k) => `<i class="${k < m.n ? 'on' : ''}"></i>`).join('')}<small>${m.n} / ${m.max} · ${m.prix}</small></div></div>
    <button data-perm="${m.t}" class="${m.plein || m.pauvre ? '' : 'ok'}" ${m.plein || m.pauvre ? 'disabled' : ''}>${m.plein ? 'Complet' : m.pauvre ? 'Pas assez' : 'Acheter'}</button></div>`).join('');
const nomMeteo = (c: CtxMenu) => (c.meteo === 'alea' ? 'Météo aléatoire' : c.meteos.find((m) => m.id === c.meteo)?.nom || '');
const nomEvt = (c: CtxMenu) => (c.evt === 'alea' ? 'Événement aléatoire' : c.evt === 'aucun' ? 'Aucun gros événement' : c.evts.find((e) => e.id === c.evt)?.nom || '');
const nomDiff = (c: CtxMenu) => c.diffs.find((d) => d.id === c.diff)?.nom || '';
const hh = (h: number) => String(h).padStart(2, '0') + ':00';

/* =====================================================================
   Version 1 : « Salle de régulation »
   Le panneau choisi par Pablo (D), retravaillé : grandes cartes de poste, onglets, fiche de briefing.
   ===================================================================== */
function menu1(c: CtxMenu) {
  const ong = [['service', 'Service', I.service], ['moyens', 'Moyens', I.moyens], ...(c.compte ? [['compte', 'Compte', I.compte]] : []), ['aide', 'Aide', I.aide]] as [string, string, string][];
  if (!ong.some(([id]) => id === ETAT_MENU.onglet)) ETAT_MENU.onglet = 'service';
  const o = ETAT_MENU.onglet;
  const corps = o === 'service' ? `
      <div class="m1grp"><h3>Début du service</h3>${c.selHeure}</div>
      <div class="m1grp"><h3>Météo</h3><div class="m1chips">${meteoBtns(c, 'm1chip')}</div></div>
      <div class="m1grp"><h3>Gros événement</h3><div class="m1chips">${evtBtns(c, 'm1chip')}</div></div>
      <div class="m1grp"><h3>Difficulté</h3><div class="m1seg" role="group" aria-label="Difficulté">${diffBtns(c, '')}</div></div>`
    : o === 'moyens' ? `<p class="m1info">Les moyens permanents s'ajoutent à ta flotte à chaque service. Ils se paient avec les points de ta banque.</p><div class="m1perm">${permListe(c, 'm1item')}</div>`
    : o === 'compte' ? c.compte
    : `<div class="m1aide">${c.aide}${c.credits}</div>`;
  return `<div class="m1" style="--pc:${c.coul[c.p]}">
  <div class="m1panel">
    <div class="m1tete"><img src="./logo.svg" alt="dispatCH" width="128" height="44"><div class="m1outils">${c.radio('m1radio')}<span class="m1bank" title="Points en banque"><b>${c.banque}</b> pts</span></div></div>
    <div class="m1postes" role="group" aria-label="Poste">${c.postes.map((q) => `<button data-poste="${q}" class="${q === c.p ? 'on' : ''}" style="--c:${c.coul[q]}" aria-pressed="${q === c.p}">
      <span class="m1ico">${ICO_POSTE[q](26)}</span><b>${q}</b><span class="m1nom">${c.sous[q][0]}</span><small>${c.centrale[q]}</small></button>`).join('')}</div>
    <div class="m1tabs" role="tablist">${ong.map(([id, nom, ico]) => `<button role="tab" data-onglet="${id}" class="${id === o ? 'on' : ''}" aria-selected="${id === o}">${ico}<span>${nom}</span></button>`).join('')}</div>
    <div class="m1corps" role="tabpanel">${corps}</div>
    <button class="m1go" id="start"><span>Prendre le service</span><b>${c.p}</b></button>
  </div>
  <div class="m1brief" aria-hidden="true">
    <div class="m1bt"><span>Briefing</span><b>${c.centrale[c.p]}</b></div>
    <dl><dt>Prise de service</dt><dd>${hh(c.heure)}</dd><dt>Météo</dt><dd>${esc(nomMeteo(c))}</dd><dt>Événement</dt><dd>${esc(nomEvt(c))}</dd><dt>Difficulté</dt><dd>${esc(nomDiff(c))}</dd><dt>Flotte</dt><dd>${c.flottes[c.p]} moyens · ${c.nbBases} bases</dd></dl>
    <p>${c.sous[c.p][1]} · Genève, ${c.adresses} adresses</p>
  </div></div>`;
}

/* =====================================================================
   Version 2 : « Trois colonnes »
   Comme un écran de sélection de personnage : un poste par colonne, celui choisi s'ouvre.
   ===================================================================== */
function menu2(c: CtxMenu) {
  const t = ETAT_MENU.tiroir;
  const pop = t === 'compte' && c.compte ? `<div class="m2pop" role="dialog" aria-label="Compte"><button class="m2x" data-tiroir="" aria-label="Fermer">${I.fermer}</button>${c.compte}</div>`
    : t === 'aide' ? `<div class="m2pop m2popl" role="dialog" aria-label="Comment jouer"><button class="m2x" data-tiroir="" aria-label="Fermer">${I.fermer}</button><h3>Comment jouer</h3>${c.aide}${c.credits}</div>` : '';
  const col = (q: Poste) => {
    const on = q === c.p;
    return `<section class="m2col${on ? ' on' : ''}" style="--c:${c.coul[q]}">
      <button class="m2head" data-poste="${q}" aria-pressed="${on}" ${on ? 'tabindex="-1"' : ''}>
        <span class="m2ico">${ICO_POSTE[q](on ? 40 : 34)}</span>
        <b class="m2num">${q}</b><span class="m2nom">${c.sous[q][0]}</span><small>${c.centrale[q]} · ${c.flottes[q]} moyens</small>
        ${on ? '' : `<span class="m2desc">${c.sous[q][1]}</span><span class="m2pick">Choisir ce poste</span>`}
      </button>
      ${on ? `<div class="m2body">
        <div class="m2opts">
          <label>Début du service${c.selHeure}</label>
          <label>Météo<select id="mmeteo"><option value="alea" ${c.meteo === 'alea' ? 'selected' : ''}>Aléatoire</option>${c.meteos.map((m) => `<option value="${m.id}" ${m.id === c.meteo ? 'selected' : ''}>${esc(m.nom)}</option>`).join('')}</select></label>
          <label class="m2large">Gros événement<select id="mevt"><option value="alea" ${c.evt === 'alea' ? 'selected' : ''}>Aléatoire</option><option value="aucun" ${c.evt === 'aucun' ? 'selected' : ''}>Aucun</option>${c.evts.map((e) => `<option value="${e.id}" ${e.id === c.evt ? 'selected' : ''}>${esc(e.nom)}</option>`).join('')}</select></label>
        </div>
        <div class="m2seg" role="group" aria-label="Difficulté">${diffBtns(c, '')}</div>
        <h3>Moyens permanents <small>achetés avec ta banque</small></h3>
        <div class="m2perm">${permListe(c, 'm2item')}</div>
        <button class="m2go" id="start">Prendre le service</button>
      </div>` : ''}
    </section>`;
  };
  return `<div class="m2" style="--pc:${c.coul[c.p]}">
    <header class="m2top"><img src="./logo.svg" alt="dispatCH" width="116" height="40"><span class="m2tag">Centrale d'appels d'urgence · Genève</span>
      <div class="m2outils">${c.radio('m2btn')}${c.compte ? `<button class="m2btn${t === 'compte' ? ' on' : ''}" data-tiroir="${t === 'compte' ? '' : 'compte'}" aria-expanded="${t === 'compte'}">${I.compte}<span>Compte</span></button>` : ''}
      <button class="m2btn${t === 'aide' ? ' on' : ''}" data-tiroir="${t === 'aide' ? '' : 'aide'}" aria-expanded="${t === 'aide'}">${I.aide}<span>Aide</span></button>
      <span class="m2bank"><b>${c.banque}</b> pts en banque</span></div></header>
    ${pop}
    <div class="m2cols">${c.postes.map(col).join('')}</div>
    <footer class="m2pied"><span>Genève · ${c.adresses} adresses</span><span>${c.nbBases} bases · poste ${c.p}</span></footer>
  </div>`;
}

/* =====================================================================
   Version 3 : « Briefing de nuit »
   Plein écran façon jeu : la carte bouge doucement, le numéro du poste en très grand, une fiche de service.
   ===================================================================== */
function menu3(c: CtxMenu) {
  const t = ETAT_MENU.tiroir;
  const tiroirs: [string, string, string][] = [['moyens', 'Moyens', I.moyens], ...(c.compte ? [['compte', 'Compte', I.compte] as [string, string, string]] : []), ['aide', 'Aide', I.aide]];
  const contenu = t === 'moyens' ? `<h3>Moyens permanents</h3><p class="m3info">Achetés avec ta banque (${c.banque} pts), ils rejoignent la flotte du ${c.p} à chaque service.</p><div class="m3perm">${permListe(c, 'm3item')}</div>`
    : t === 'compte' ? `<h3>Compte</h3>${c.compte}` : t === 'aide' ? `<h3>Comment jouer</h3>${c.aide}${c.credits}` : '';
  return `<div class="m3${t ? ' tir' : ''} fiche-${FICHE}" style="--pc:${c.coul[c.p]}">
    <div class="m3voile"></div>
    <header class="m3haut"><img src="./logo.svg" alt="dispatCH" width="128" height="44">
      <nav class="m3nav">${c.radio('m3btn')}${tiroirs.map(([id, nom, ico]) => `<button class="m3btn${t === id ? ' on' : ''}" data-tiroir="${t === id ? '' : id}" aria-expanded="${t === id}">${ico}<span>${nom}</span></button>`).join('')}
      <span class="m3bank"><b>${c.banque}</b> pts</span></nav></header>
    <div class="m3titre">
      <div class="m3choix" role="group" aria-label="Poste">
        <button class="m3fl" data-poste="${voisin(c, -1)}" aria-label="Poste précédent (${voisin(c, -1)})" title="Poste précédent (flèche gauche)">${I.gauche}</button>
        ${c.postes.map((q) => `<button class="m3pt${q === c.p ? ' on' : ''}" data-poste="${q}" style="--c:${c.coul[q]}" aria-pressed="${q === c.p}" title="${c.sous[q][0]}">${q}</button>`).join('')}
        <button class="m3fl" data-poste="${voisin(c, 1)}" aria-label="Poste suivant (${voisin(c, 1)})" title="Poste suivant (flèche droite)">${I.droite}</button>
      </div>
      <p class="m3sur">${ICO_POSTE[c.p](22)}<span>${c.centrale[c.p]}</span></p>
      <h1 class="m3num" aria-label="Poste ${c.p}">${c.p}</h1>
      <h2 class="m3nom">${c.sous[c.p][0]}</h2>
      <p class="m3desc">${c.sous[c.p][1]} · ${c.flottes[c.p]} moyens dans ${c.nbBases} bases · ${c.adresses} adresses</p>
    </div>
    ${(FICHES[FICHE] || ficheA)(c)}
    ${t ? `<aside class="m3tiroir" role="dialog" aria-label="${esc(tiroirs.find(([id]) => id === t)?.[1] || '')}"><button class="m3x" data-tiroir="" aria-label="Fermer">${I.fermer}</button>${contenu}</aside>` : ''}
  </div>`;
}


/* ---------- Ordre de service de la version 3 : trois présentations à comparer (?fiche=a, b, c) ---------- */
const cycle = (l: { id: string }[], cur: string, d: number) => l[(l.findIndex((x) => x.id === cur) + d + l.length) % l.length].id;
const listeMeteo = (c: CtxMenu) => [{ id: 'alea', nom: 'Aléatoire' }, ...c.meteos];
const listeEvt = (c: CtxMenu) => [{ id: 'alea', nom: 'Aléatoire' }, { id: 'aucun', nom: 'Aucun' }, ...c.evts];
const heures = Array.from({ length: 24 }, (_, h) => ({ id: String(h) }));
/** Flèches ‹ › qui font défiler une valeur (heure, météo, événement, difficulté). */
const fleches = (c: CtxMenu, k: 'heure' | 'meteo' | 'evt' | 'diff', nom: string, cls: string) => {
  const l = k === 'heure' ? heures : k === 'meteo' ? listeMeteo(c) : k === 'evt' ? listeEvt(c) : c.diffs;
  const cur = k === 'heure' ? String(c.heure) : k === 'meteo' ? c.meteo : k === 'evt' ? c.evt : c.diff;
  return [`<button class="${cls}" data-ch="${k}" data-dir="-1" data-v="${cycle(l, cur, -1)}" aria-label="${nom} : précédent">${I.gauche}</button>`,
    `<button class="${cls}" data-ch="${k}" data-dir="1" data-v="${cycle(l, cur, 1)}" aria-label="${nom} : suivant">${I.droite}</button>`];
};
const go3 = '<button class="m3go" id="start"><span>Prendre le service</span><i></i></button><p class="m3cle">Flèches ← → pour changer de poste · Entrée pour commencer</p>';

/** A : la fiche de départ, un bouton par choix. */
function ficheA(c: CtxMenu) {
  return `  <div class="m3fiche fa">
      <div class="m3ft"><span>Ordre de service</span><b>${c.p}</b></div>
      <div class="m3l"><span>Prise de service</span>${c.selHeure}</div>
      <div class="m3l m3col"><span>Météo</span><div class="m3chips">${meteoBtns(c, 'm3chip')}</div></div>
      <div class="m3l m3col"><span>Gros événement</span><div class="m3chips">${evtBtns(c, 'm3chip')}</div></div>
      <div class="m3l m3col"><span>Difficulté</span><div class="m3seg" role="group" aria-label="Difficulté">${diffBtns(c, '')}</div></div>
      ${go3}
    </div>`;
}

/** B : un bon imprimé, une ligne par réglage qu'on fait défiler avec ‹ ›, tampon du poste. */
function ficheB(c: CtxMenu) {
  const d = new Date(), num = `${c.p}-${String(d.getDate()).padStart(2, '0')}${String(d.getMonth() + 1).padStart(2, '0')}-${String(c.heure).padStart(2, '0')}`;
  const ligne = (k: 'heure' | 'meteo' | 'evt' | 'diff', nom: string, val: string, ico = '') => {
    const [g, dr] = fleches(c, k, nom, 'fbf');
    return `<div class="fbl"><span class="fbk">${nom}</span><span class="fbpt"></span>${g}<b class="fbv">${ico}${esc(val)}</b>${dr}</div>`;
  };
  return `<div class="m3fiche fb">
    <div class="fbt"><b>Ordre de service</b><span>N° ${num}</span></div>
    <p class="fbcentre">${c.centrale[c.p]} · ${c.sous[c.p][0]}</p>
    ${ligne('heure', 'Prise de service', hh(c.heure))}
    ${ligne('meteo', 'Météo', c.meteo === 'alea' ? 'Aléatoire' : c.meteos.find((m) => m.id === c.meteo)!.nom, c.meteo === 'alea' ? I.alea : ICONES[c.meteo] || '')}
    ${ligne('evt', 'Événement', c.evt === 'alea' ? 'Aléatoire' : c.evt === 'aucun' ? 'Aucun' : c.evts.find((e) => e.id === c.evt)!.nom)}
    ${ligne('diff', 'Difficulté', nomDiff(c))}
    <div class="fbsig"><span>Flotte : ${c.flottes[c.p]} moyens · ${c.nbBases} bases</span><span class="fbtampon">${c.p}</span></div>
    ${go3}
  </div>`;
}

/** C : quatre grandes tuiles visuelles, chacune avec ses flèches. */
function ficheC(c: CtxMenu) {
  const nuit = c.heure < 6 || c.heure >= 21, soir = c.heure >= 18 && !nuit, matin = c.heure >= 6 && c.heure < 9;
  const ciel = nuit ? 'nuit' : soir ? 'soir' : matin ? 'matin' : 'jour';
  const tuile = (k: 'heure' | 'meteo' | 'evt' | 'diff', nom: string, grand: string, petit: string, cls = '') => {
    const [g, dr] = fleches(c, k, nom, 'fcf');
    return `<div class="fct ${cls}"><span class="fck">${nom}</span><div class="fcg">${grand}</div><small>${petit}</small><div class="fcn">${g}${dr}</div></div>`;
  };
  const niv = c.diffs.findIndex((d) => d.id === c.diff);
  const evt = c.evt === 'alea' ? 'Aléatoire' : c.evt === 'aucun' ? 'Aucun' : c.evts.find((e) => e.id === c.evt)!.nom;
  return `<div class="m3fiche fc">
    <div class="m3ft"><span>Ordre de service</span><b>${c.p}</b></div>
    <div class="fcgrille">
      ${tuile('heure', 'Prise de service', `<b class="fch">${hh(c.heure)}</b>`, nuit ? 'Service de nuit' : soir ? 'Soirée' : matin ? 'Heure de pointe' : 'Journée', 'ciel-' + ciel)}
      ${tuile('meteo', 'Météo', c.meteo === 'alea' ? I.alea : ICONES[c.meteo] || '', c.meteo === 'alea' ? 'Aléatoire' : c.meteos.find((m) => m.id === c.meteo)!.nom, 'fcico')}
      ${tuile('evt', 'Gros événement', c.evt === 'aucun' ? I.aucun : c.evt === 'alea' ? I.alea : I.evt, evt, 'fcico')}
      ${tuile('diff', 'Difficulté', `<span class="fcjauge">${c.diffs.map((_, i) => `<i class="${i <= niv ? 'on' : ''}"></i>`).join('')}</span>`, nomDiff(c))}
    </div>
    ${go3}
  </div>`;
}
const FICHES: Record<string, (c: CtxMenu) => string> = { a: ficheA, b: ficheB, c: ficheC };
/** Présentation de l'ordre de service (version 3) : ?fiche=a, b ou c. */
const FICHE = new URLSearchParams(location.search).get('fiche') || 'a';

export const MENUS: Record<string, (c: CtxMenu) => string> = { '1': menu1, '2': menu2, '3': menu3 };
/** Version du menu demandée dans l'adresse (?menu=1, 2 ou 3) ; sinon le menu actuel. */
export const VERSION_MENU = ((v) => (v && v in MENUS ? v : ''))(new URLSearchParams(location.search).get('menu'));
