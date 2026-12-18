// Menu de démarrage (accueil du jeu), « Briefing de nuit » choisi par Pablo le 18.12 : la caméra survole Genève,
// l'ordre de service à gauche, le poste en très grand à droite. Les boutons gardent leurs attributs
// (data-poste, data-diff, data-ch, data-perm, data-tiroir, #start, #mheure…) : leur branchement est dans ui.ts.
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

/** Tiroir ouvert dans le menu (moyens, compte, aide) : gardé quand le menu se redessine. */
export const ETAT_MENU = { tiroir: '' };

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

/* =====================================================================
   Version 3 : « Briefing de nuit »
   Plein écran façon jeu : la carte bouge doucement, le numéro du poste en très grand, une fiche de service.
   ===================================================================== */
export function menuDemarrage(c: CtxMenu) {
  const t = ETAT_MENU.tiroir;
  const tiroirs: [string, string, string][] = [['moyens', 'Moyens', I.moyens], ...(c.compte ? [['compte', 'Compte', I.compte] as [string, string, string]] : []), ['aide', 'Aide', I.aide]];
  const contenu = t === 'moyens' ? `<h3>Moyens permanents</h3><p class="m3info">Achetés avec ta banque (${c.banque} pts), ils rejoignent la flotte du ${c.p} à chaque service.</p><div class="m3perm">${permListe(c, 'm3item')}</div>`
    : t === 'compte' ? `<h3>Compte</h3>${c.compte}` : t === 'aide' ? `<h3>Comment jouer</h3>${c.aide}${c.credits}` : '';
  return `<div class="m3${t ? ' tir' : ''}" style="--pc:${c.coul[c.p]}">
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
    ${fiche3(c)}
    ${t ? `<aside class="m3tiroir" role="dialog" aria-label="${esc(tiroirs.find(([id]) => id === t)?.[1] || '')}"><button class="m3x" data-tiroir="" aria-label="Fermer">${I.fermer}</button>${contenu}</aside>` : ''}
  </div>`;
}


const go3 = '<button class="m3go" id="start"><span>Prendre le service</span><i></i></button><p class="m3cle">Flèches ← → pour changer de poste · Entrée pour commencer</p>';
/** Ordre de service (version 3) : un bouton par choix. Pablo a gardé cette présentation (18.12). */
function fiche3(c: CtxMenu) {
  return `  <div class="m3fiche">
      <div class="m3ft"><span>Ordre de service</span><b>${c.p}</b></div>
      <div class="m3l"><span>Prise de service</span>${c.selHeure}</div>
      <div class="m3l m3col"><span>Météo</span><div class="m3chips">${meteoBtns(c, 'm3chip')}</div></div>
      <div class="m3l m3col"><span>Gros événement</span><div class="m3chips">${evtBtns(c, 'm3chip')}</div></div>
      <div class="m3l m3col"><span>Difficulté</span><div class="m3seg" role="group" aria-label="Difficulté">${diffBtns(c, '')}</div></div>
      ${go3}
    </div>`;
}

