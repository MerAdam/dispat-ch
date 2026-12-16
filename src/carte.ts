// Carte réelle de Genève : MapLibre + tuiles OpenFreeMap (données OpenStreetMap).
import * as maplibregl from 'maplibre-gl';
import 'maplibre-gl/dist/maplibre-gl.css';
import workerUrl from 'maplibre-gl/dist/maplibre-gl-worker.mjs?url';
import { S, UL, BASES, type Unite } from './jeu';
import { TY } from './data/regles';
import type { LngLat } from './data/lieux';
import { styleCarte } from './style-carte';
import { REG_CARTE } from './reglages';

let map: maplibregl.Map;
const CANTON: [LngLat, LngLat] = [[5.95, 46.125], [6.31, 46.37]];

/** Crée l'élément d'un marqueur. On stylise un enfant, car MapLibre gère les classes du parent. */
const el = (cls: string, html: string, title?: string) => {
  const w = document.createElement('div');
  const d = document.createElement('div');
  d.className = cls; d.innerHTML = html;
  if (title) d.title = title;
  w.appendChild(d);
  return w;
};
const inner = (m: maplibregl.Marker) => m.getElement().firstElementChild as HTMLElement;

const unitMk = new Map<string, { m: maplibregl.Marker; e: HTMLElement; c: string; o: string }>();
const baseMk: { m: maplibregl.Marker; e: HTMLElement; po: string }[] = [];
const interMk = new Map<number, maplibregl.Marker>();
let pin: maplibregl.Marker | null = null;

export function creerCarte(conteneur: HTMLElement) {
  maplibregl.setWorkerUrl(new URL(workerUrl, location.href).href);
  map = new maplibregl.Map({
    container: conteneur,
    style: styleCarte(REG_CARTE.variante, REG_CARTE.relief),
    bounds: CANTON,
    fitBoundsOptions: { padding: 20 },
    maxBounds: [[5.6, 45.95], [6.7, 46.55]],
    attributionControl: { compact: false },
    dragRotate: false,
    pitchWithRotate: false,
  });
  map.touchZoomRotate.disableRotation();
  (window as unknown as { __map: maplibregl.Map }).__map = map;
  map.addControl(new maplibregl.NavigationControl({ showCompass: false }), 'top-right');
  const zoomCls = () => conteneur.classList.toggle('proche', map.getZoom() >= 12.5);
  map.on('zoom', zoomCls); zoomCls();
  map.on('idle', () => majBatiAppel());
  // Après chaque changement de style (réglages), on redessine la limite du canton
  map.on('style.load', limiteCanton);
  // Si le joueur déplace la carte, on arrête de suivre le véhicule
  map.on('dragstart', () => { if (S.suivi) { S.suivi = null; surArretSuivi(); } });

  for (const b of BASES) {
    const m = new maplibregl.Marker({ element: el(`base p${b.po}`, b.lettre, b.name) }).setLngLat(b.p).addTo(map);
    baseMk.push({ m, e: inner(m), po: b.po });
  }
  for (const u of UL) marqueUnite(u);
}
function marqueUnite(u: (typeof UL)[number]) {
  const m = new maplibregl.Marker({ element: el(`u p${u.po}`, u.id, `${u.id}, ${TY[u.t][0]}, ${u.b.name}`) }).setLngLat(u.pos).addTo(map);
  const k = { m, e: inner(m), c: '', o: '' };
  unitMk.set(u.id, k);
  return k;
}

/** Limite du canton, en pointillés. */
function limiteCanton() {
  if (map.getSource('canton')) return;
  map.addSource('canton', { type: 'geojson', data: import.meta.env.BASE_URL + 'data/canton.json' });
  // Limite du canton : tracé rouge bien visible, avec un liseré sombre pour ressortir sur tous les fonds
  map.addLayer({ id: 'canton-halo', type: 'line', source: 'canton', paint: { 'line-color': '#000000', 'line-opacity': 0.55, 'line-width': ['interpolate', ['linear'], ['zoom'], 9, 5, 14, 8] } });
  map.addLayer({ id: 'canton', type: 'line', source: 'canton', paint: { 'line-color': '#e5392e', 'line-width': ['interpolate', ['linear'], ['zoom'], 9, 2.5, 14, 4], 'line-opacity': 0.95 } });
  // Bâtiment concerné par un appel ou une intervention : en rouge (à plat, puis en relief)
  map.addSource('bati-appel', { type: 'geojson', data: { type: 'FeatureCollection', features: [] } });
  const avant = map.getLayer('bati-relief') ? 'bati-relief' : undefined;
  map.addLayer({ id: 'bati-appel-plat', type: 'fill', source: 'bati-appel', paint: { 'fill-color': '#e5392e', 'fill-opacity': 0.75 } }, avant);
  if (avant) map.addLayer({ id: 'bati-appel', type: 'fill-extrusion', source: 'bati-appel', minzoom: 14.5, paint: {
    'fill-extrusion-color': '#e5392e',
    'fill-extrusion-height': ['interpolate', ['linear'], ['zoom'], 14.5, 0, 16, ['+', 0.6, ['*', 2.5, ['coalesce', ['get', 'render_height'], 8]]]],
    'fill-extrusion-base': ['*', 2.5, ['coalesce', ['get', 'render_min_height'], 0]],
    'fill-extrusion-opacity': ['interpolate', ['linear'], ['zoom'], 14.5, 0, 15.3, 1],
  } }, 'canton-halo');
  batiCle = '';
}

/** Applique le fond de carte choisi dans les réglages. */
export function majStyleCarte() { if (map) map.setStyle(styleCarte(REG_CARTE.variante, REG_CARTE.relief)); }

export function centrerSur(p: LngLat) { map.flyTo({ center: p, zoom: Math.max(map.getZoom(), 14), speed: 1.6 }); }
export function vueCanton(gauche = 20) { map.resize(); map.fitBounds(CANTON, { padding: { top: 30, bottom: 30, right: 30, left: gauche } }); }

let surArretSuivi = () => {};
export const onArretSuivi = (f: () => void) => { surArretSuivi = f; };
export function suivre(id: string) {
  const u = UL.find((u) => u.id === id); if (!u) return;
  S.suivi = id; map.flyTo({ center: u.pos, zoom: Math.max(map.getZoom(), 14.5), speed: 1.6 });
}

const offs = (u: Unite) => `${((u.k % 3) - 1) * 40},${22 + Math.floor(u.k / 3) * 18}`;

/** Appelé à chaque image : déplace les véhicules. */
export function dessinerUnites() {
  if (S.suivi && !map.isMoving()) { const u = UL.find((u) => u.id === S.suivi); if (u) map.setCenter(u.pos); }
  for (const u of UL) {
    // Les moyens achetés en cours de partie reçoivent leur marqueur ici
    const k = unitMk.get(u.id) || marqueUnite(u);
    k.m.setLngLat(u.pos);
    const o = u.st === 'dispo' ? offs(u) : '0,0';
    if (o !== k.o) { k.m.setOffset(o.split(',').map(Number) as [number, number]); k.o = o; }
    const c = `u p${u.po} s-${u.st}${u.po === S.poste ? '' : ' dim'}`;
    if (c !== k.c) { k.e.className = c; k.c = c; }
  }
}

/** Motifs qui se passent dans la rue (pas dans un bâtiment) : on ne colore pas de bâtiment. */
const RUE = new Set(['f_veh', 'f_pou', 'inc', 'hydro', 'brous', 'arbre', 'avp', 'heli', 'accm', 'ctr', 'excv', 'fuite', 'gib', 'volar', 'bag', 'agrt', 'const', 'susp', 'stup', 'disp']);
type Feat = { type: 'Feature'; geometry: maplibregl.GeoJSONFeature['geometry']; properties: Record<string, unknown> };
const batiTrouves = new Map<string, Feat | null>();
let batiCle = '';
/** Cherche le bâtiment sous chaque point d'appel (dans les tuiles affichées) et le colore en rouge. */
function majBatiAppel() {
  if (!map || !map.getSource('bati-appel') || !map.getLayer('bati')) return;
  const pts: LngLat[] = [];
  for (const I of S.inters) if (I.st === 'run' && I.p === S.poste && I.c.motif && !RUE.has(I.c.motif)) pts.push(I.target);
  const c = S.A[S.poste];
  if (c?.addrSel && c.motif && !RUE.has(c.motif)) pts.push(c.addrSel.p);
  const feats: Feat[] = [];
  for (const p of pts) {
    const k = p.join(',');
    if (!batiTrouves.get(k) && map.getZoom() >= 13 && map.getBounds().contains(p)) {
      // Le point d'adresse est souvent sur la façade ou juste à côté : on prend le bâtiment le plus proche (12 px autour)
      const q = map.project(p);
      const L = map.queryRenderedFeatures([[q.x - 12, q.y - 12], [q.x + 12, q.y + 12]], { layers: ['bati'] });
      const f = L.find((f) => map.queryRenderedFeatures(q, { layers: ['bati'] }).some((g) => g.id != null ? g.id === f.id : JSON.stringify(g.geometry) === JSON.stringify(f.geometry))) || L[0];
      if (f) batiTrouves.set(k, { type: 'Feature', geometry: f.geometry, properties: f.properties });
    }
    const f = batiTrouves.get(k); if (f) feats.push(f);
  }
  const cle = feats.map((f) => JSON.stringify(f.geometry).length + ':' + JSON.stringify(f.properties)).join('|');
  if (cle === batiCle) return;
  batiCle = cle;
  (map.getSource('bati-appel') as maplibregl.GeoJSONSource).setData({ type: 'FeatureCollection', features: feats } as Parameters<maplibregl.GeoJSONSource['setData']>[0]);
}

/** Interventions en cours et adresse en cours de saisie. */
export function dessinerMarques() {
  const vus = new Set<number>();
  for (const I of S.inters) {
    if (I.st !== 'run') continue;
    vus.add(I.id);
    let m = interMk.get(I.id);
    if (!m) { m = new maplibregl.Marker({ element: el('im', '<i class="pulse"></i><b></b>') }).setLngLat(I.target).addTo(map); interMk.set(I.id, m); }
    m.setLngLat(I.target);
    inner(m).className = `im p${I.p}${I.p === S.poste ? '' : ' dim'}`;
  }
  for (const [id, m] of interMk) if (!vus.has(id)) { m.remove(); interMk.delete(id); }
  const c = S.A[S.poste];
  if (c && c.addrSel) {
    if (!pin) pin = new maplibregl.Marker({ element: el('pin', '') }).setLngLat(c.addrSel.p).addTo(map);
    pin.setLngLat(c.addrSel.p);
  } else if (pin) { pin.remove(); pin = null; }
  for (const b of baseMk) b.e.classList.toggle('dim', b.po !== S.poste);
  majBatiAppel();
}
