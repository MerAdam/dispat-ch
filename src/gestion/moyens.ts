// Section « Postes et moyens » : casernes, bases et postes de police sur la carte, et types de véhicules.
import * as maplibregl from 'maplibre-gl';
import 'maplibre-gl/dist/maplibre-gl.css';
import workerUrl from 'maplibre-gl/dist/maplibre-gl-worker.mjs?url';
import { styleCarte } from '../style-carte';
import { G, chercher, fmtA, type LngLat } from '../data/lieux';
import { TYPE_OK, type BaseEd, type Nb } from '../contenu';
import type { Poste } from '../data/regles';
import { $, E, O, V, ajuster, badge, compteur, copie, dire, esc, mettre, nouvelId, plat, retablir, statut, supprimer, valeurChamp, type Section } from './etat';

const NOUVEAU: Record<Poste, [string, string, string]> = { '118': ['Nouvelle caserne', 'F', 'TP'], '144': ['Nouvelle base ambulances', 'S', 'AMB'], '117': ['Nouveau poste de police', 'P', 'PAT'] };
export const typesDe = (p: Poste) => Object.entries(E().types).filter(([, t]) => t.po === p);
const total = (ts: Nb) => Object.entries(ts).reduce((a, [t, n]) => a + (E().types[t] ? n : 0), 0);
export const totaux = (p: Poste) => { const r: Nb = {}; for (const b of Object.values(E().bases)) if (b.po === p) for (const t in b.ts) r[t] = (r[t] || 0) + b.ts[t]; return r; };

let onglet: 'postes' | 'types' = 'postes', sel = '', pose = false, filtre = '', adr = '';
let map: maplibregl.Map | null = null;
const marques = new Map<string, maplibregl.Marker>();

/* ---------- Carte ---------- */
function carte() {
  if (map) return;
  maplibregl.setWorkerUrl(new URL(workerUrl, location.href).href);
  map = new maplibregl.Map({ container: 'gmap', style: styleCarte('nuit', false), bounds: [[5.95, 46.125], [6.31, 46.37]], fitBoundsOptions: { padding: 20 }, maxBounds: [[5.6, 45.95], [6.7, 46.55]], attributionControl: { compact: false }, dragRotate: false, pitchWithRotate: false });
  map.touchZoomRotate.disableRotation();
  map.addControl(new maplibregl.NavigationControl({ showCompass: false }), 'top-right');
  map.on('style.load', () => {
    if (map!.getSource('canton')) return;
    map!.addSource('canton', { type: 'geojson', data: '../data/canton.json' });
    map!.addLayer({ id: 'canton', type: 'line', source: 'canton', paint: { 'line-color': '#e5392e', 'line-width': 2.5, 'line-opacity': 0.8 } });
  });
  map.on('click', (e) => { if (pose) poser([e.lngLat.lng, e.lngLat.lat]); });
}
function marqueurs() {
  if (!map) return;
  const B = E().bases, vus = new Set<string>();
  for (const [id, b] of Object.entries(B)) {
    if (b.po !== V.p) continue;
    vus.add(id);
    let m = marques.get(id);
    if (!m) {
      const w = document.createElement('div'), d = document.createElement('button'); w.appendChild(d);
      d.addEventListener('click', (ev) => { ev.stopPropagation(); if (pose) return; choisir(id, false); });
      m = new maplibregl.Marker({ element: w }).setLngLat(b.p).addTo(map);
      m.on('dragend', () => { const q = m!.getLngLat(), x = copie(E().bases[id]); x.p = arrondi([q.lng, q.lat]); mettre('bases', id, x); rendre(); });
      marques.set(id, m);
    }
    m.setLngLat(b.p).setDraggable(id === sel);
    const d = m.getElement().firstElementChild as HTMLElement;
    d.className = `gm p${b.po}${id === sel ? ' sel' : ''}${total(b.ts) ? '' : ' vide'}`; d.textContent = b.lettre; d.title = `${b.name}, ${total(b.ts)} moyen(s)`;
    m.getElement().style.zIndex = id === sel ? '5' : '';
  }
  for (const [id, m] of marques) if (!vus.has(id)) { m.remove(); marques.delete(id); }
}
const arrondi = (p: LngLat): LngLat => [Math.round(p[0] * 1e5) / 1e5, Math.round(p[1] * 1e5) / 1e5];
function pres(p: LngLat): string {
  let best = '', bd = 0.6;
  for (const a of G.adresses) { if (a.hw) continue; const d = Math.hypot((a.p[0] - p[0]) * 77, (a.p[1] - p[1]) * 111.2); if (d < bd) { bd = d; best = fmtA(a); } }
  return best ? `Près de ${best}` : 'Loin de toute adresse du canton';
}
function choisir(id: string, voler = true) {
  sel = id; onglet = 'postes'; rendre();
  if (id && voler && map) map.flyTo({ center: E().bases[id].p, zoom: Math.max(map.getZoom(), 13.5), speed: 2 });
  $(`[data-base="${id}"]`)?.scrollIntoView({ block: 'nearest' });
}
function poser(p: LngLat) {
  const [name, lettre, t] = NOUVEAU[V.p], id = nouvelId();
  mettre('bases', id, { name, po: V.p, p: arrondi(p), ts: { [t]: 1 }, lettre });
  pose = false; adr = ''; choisir(id);
  const i = $<HTMLInputElement>('[data-f="name"]'); i?.focus(); i?.select();
}

/* ---------- Panneau ---------- */
function ligneBase(id: string, b: BaseEd) {
  const st = statut('bases', id), ouvert = id === sel;
  return `<li class="gl${ouvert ? ' ouvert' : ''}" data-base="${id}"><button class="glt" data-a="base" data-v="${id}" aria-expanded="${ouvert}"><i class="gm p${b.po}">${esc(b.lettre)}</i><span><b>${esc(b.name)}</b><small>${Object.entries(b.ts).filter(([t]) => E().types[t]).map(([t, n]) => `${n} ${t}`).join(', ') || 'aucun moyen'}</small></span>${badge(st)}</button>
  ${ouvert ? `<div class="gle">
    <div class="duo"><label>Nom<input data-f="name" value="${esc(b.name)}" maxlength="80"></label><label class="court">Lettre<input data-f="lettre" value="${esc(b.lettre)}" maxlength="2"></label></div>
    <div class="cpts">${typesDe(b.po).map(([t, x]) => `<div><span>${esc(x.l)} <small>${t}</small></span>${compteur('nb', t, b.ts[t] || 0, x.l)}</div>`).join('')}</div>
    <p class="note">${esc(pres(b.p))}. Glisse le point sur la carte pour déplacer.</p>
    <div class="bts">${st === 'modifié' ? `<button data-a="retab" data-v="${id}">Rétablir l'original</button>` : ''}<button class="dgr" data-a="suppr" data-v="${id}">Supprimer</button></div></div>` : ''}</li>`;
}
function postesHTML() {
  const p = V.p, tt = totaux(p), k = plat(filtre), L = Object.entries(E().bases).filter(([, b]) => b.po === p && plat(b.name).includes(k));
  const sup = Object.entries(O.bases).filter(([id, b]) => b.po === p && statut('bases', id) === 'supprimé');
  const r = pose && adr.trim().length > 1 ? chercher(adr) : null;
  return `<div class="tot">${typesDe(p).map(([t, x]) => `<span title="${esc(x.l)}"><b>${tt[t] || 0}</b> ${t}</span>`).join('')}<span class="s"><b>${Object.values(tt).reduce((a, b) => a + b, 0)}</b> moyens</span></div>
  ${pose ? `<div class="pose"><b>Où placer le poste ?</b><p>Clique sur la carte, ou cherche une adresse.</p><input id="gadr" placeholder="Rue de Carouge 12" value="${esc(adr)}" autocomplete="off">
    <div class="sugg" id="gsugg">${r ? sugg(r) : ''}</div><button data-a="annpose">Annuler</button></div>`
    : `<div class="outils"><input type="search" id="gfiltre" placeholder="Chercher un poste" value="${esc(filtre)}" aria-label="Chercher un poste"><button class="pri" data-a="pose">+ Placer un poste</button></div>`}
  <ul class="liste">${L.map(([id, b]) => ligneBase(id, b)).join('') || '<li class="vide">Aucun poste ne correspond.</li>'}</ul>
  ${sup.length ? `<h3>Supprimés</h3><ul class="liste">${sup.map(([id, b]) => `<li class="gl sup"><span>${esc(b.name)}</span><button data-a="retab" data-v="${id}">Remettre</button></li>`).join('')}</ul>` : ''}`;
}
const sugg = (r: ReturnType<typeof chercher>) => {
  const L = [...r.adresses, ...r.rues.map((x) => x.adr[0]).filter(Boolean)].slice(0, 6);
  return L.map((a) => `<button data-a="adr" data-v="${a.i}">${esc(fmtA(a))}</button>`).join('') || '<p class="note">Aucune adresse trouvée.</p>';
};
function typesHTML() {
  const p = V.p, L = typesDe(p);
  return `<p class="note">Les réglages valent pour tous les véhicules du même type.</p>
  ${L.map(([t, x]) => `<fieldset class="typ" data-type="${t}"><legend>${t} ${badge(statut('types', t))}</legend>
    <label>Nom<input data-f="l" value="${esc(x.l)}" maxlength="60"></label>
    <div class="duo"><label>Vitesse (km/h)<input type="number" data-f="vit" min="5" max="400" value="${x.vit}"></label><label>Départ après (min)<input type="number" data-f="delai" min="0" max="30" value="${x.delai}"></label></div>
    <label class="chk"><input type="checkbox" data-f="air" ${x.air ? 'checked' : ''}>Vole (ne suit pas les routes)</label>
    <div class="lbl">Peut être remplacé par</div><div class="puces">${L.filter(([u]) => u !== t).map(([u, y]) => `<button data-a="rempl" data-t="${t}" data-v="${u}" class="${x.rempl.includes(u) ? 'on' : ''}" aria-pressed="${x.rempl.includes(u)}">${esc(y.l)}</button>`).join('')}</div>
    <div class="bts">${statut('types', t) === 'modifié' ? `<button data-a="tretab" data-v="${t}">Rétablir l'original</button>` : ''}${O.types[t] ? '' : `<button class="dgr" data-a="tsuppr" data-v="${t}">Supprimer</button>`}</div></fieldset>`).join('')}
  <fieldset class="typ"><legend>Nouveau type</legend><div class="duo"><label>Nom<input id="tnom" placeholder="Bateau de sauvetage"></label><label class="court">Code<input id="tcode" placeholder="BAT" maxlength="6"></label></div>
    <p class="note">Le code est affiché sur la carte (BAT1, BAT2…) : 2 à 6 lettres.</p><button class="pri" data-a="tnouv">Ajouter ce type</button></fieldset>`;
}
export function rendre() {
  if (sel && E().bases[sel]?.po !== V.p) sel = '';
  $('#gauche').innerHTML = `<div class="ong" role="tablist"><button role="tab" data-a="ong" data-v="postes" aria-selected="${onglet === 'postes'}">Postes sur la carte</button><button role="tab" data-a="ong" data-v="types" aria-selected="${onglet === 'types'}">Types de moyens</button></div>${onglet === 'postes' ? postesHTML() : typesHTML()}`;
  $('#gmap').classList.toggle('pose', pose);
  carte(); marqueurs();
}
export const moyens: Section = {
  rendre: () => { rendre(); requestAnimationFrame(() => map?.resize()); },
  clic(a, d) {
    const v = d.v || '';
    if (a === 'ong') onglet = v as typeof onglet;
    else if (a === 'base') { if (sel === v) sel = ''; else return choisir(v); }
    else if (a === 'nb') { const x = copie(E().bases[sel]); ajuster(x.ts, v, +d.n!); mettre('bases', sel, x); }
    else if (a === 'retab') retablir('bases', v);
    else if (a === 'suppr') { const n = E().bases[v].name; supprimer('bases', v); sel = ''; dire(`« ${n} » supprimé.`); }
    else if (a === 'pose') { pose = true; sel = ''; rendre(); $('#gadr').focus(); return; }
    else if (a === 'annpose') { pose = false; adr = ''; }
    else if (a === 'adr') return poser(G.adresses[+v].p);
    else if (a === 'rempl') { const x = copie(E().types[d.t!]); x.rempl = x.rempl.includes(v) ? x.rempl.filter((u) => u !== v) : [...x.rempl, v]; mettre('types', d.t!, x); }
    else if (a === 'tretab') retablir('types', v);
    else if (a === 'tsuppr') {
      const ou = [...Object.values(E().bases).filter((b) => b.ts[v]).map((b) => b.name), ...Object.values(E().motifs).filter((m) => m.need[v]).map((m) => m.l), ...Object.values(E().appels).filter((x) => x.plus[v]).map((x) => x.nom || x.o[0])];
      if (ou.length) return dire(`Ce type sert encore : ${ou.slice(0, 3).join(', ')}${ou.length > 3 ? '…' : ''}. Retire-le d'abord.`);
      supprimer('types', v);
    }
    else if (a === 'tnouv') {
      const l = $<HTMLInputElement>('#tnom').value.trim(), c = plat($<HTMLInputElement>('#tcode').value).toUpperCase().trim();
      if (!l) return dire('Donne un nom à ce type.');
      if (!TYPE_OK.test(c) || c === 'CTA') return dire('Le code doit faire 2 à 6 lettres, sans chiffre.');
      if (E().types[c]) return dire(`Le code ${c} existe déjà.`);
      mettre('types', c, { l, po: V.p, vit: 45, delai: 1, air: false, rempl: [] }); dire(`${l} ajouté. Tu peux en mettre dans les postes et les motifs.`);
    }
    rendre();
  },
  champ(t, fini) {
    if (t.id === 'gfiltre') { filtre = t.value; const L = $('#gauche .liste'), k = plat(filtre); L.querySelectorAll<HTMLElement>('[data-base]').forEach((e) => (e.hidden = !plat(E().bases[e.dataset.base!].name).includes(k))); return; }
    if (t.id === 'gadr') { adr = t.value; $('#gsugg').innerHTML = adr.trim().length > 1 ? sugg(chercher(adr)) : ''; return; }
    const f = t.dataset.f; if (!f) return;
    const ty = t.closest<HTMLElement>('[data-type]')?.dataset.type;
    // Un nom vide ferait disparaître le poste : on attend qu'il soit rempli
    const v = valeurChamp(t); if (v === '') return;
    if (ty) mettre('types', ty, { ...E().types[ty], [f]: v }, f);
    else if (sel) { mettre('bases', sel, { ...E().bases[sel], [f]: v }, f); marqueurs(); const b = $('.gl.ouvert .glt b'); if (f === 'name' && b) b.textContent = String(v); }
    if (fini) rendre();
  },
};
/** Ouvre un poste (depuis la liste des points à vérifier). */
export const ouvrirBase = (id: string) => { sel = id; onglet = 'postes'; };
