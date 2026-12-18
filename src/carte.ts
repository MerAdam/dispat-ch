// Carte réelle de Genève : MapLibre + tuiles OpenFreeMap (données OpenStreetMap).
import * as maplibregl from 'maplibre-gl';
import 'maplibre-gl/dist/maplibre-gl.css';
import workerUrl from 'maplibre-gl/dist/maplibre-gl-worker.mjs?url';
import { S, UL, BASES, type Unite } from './jeu';
import { TY } from './data/regles';
import type { LngLat } from './data/lieux';
import { styleCarte } from './style-carte';
import { REG_CARTE, on3D } from './reglages';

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
/** La limite est faite de morceaux de lignes : on les recolle en anneaux fermés pour remplir l'intérieur. */
function anneaux(lignes: number[][][]): number[][][] {
  const k = (p: number[]) => p[0].toFixed(6) + ',' + p[1].toFixed(6);
  const reste = lignes.map((l) => l.slice()), out: number[][][] = [];
  while (reste.length) {
    const r = reste.shift()!;
    let change = true;
    while (k(r[0]) !== k(r[r.length - 1]) && change) {
      change = false;
      for (let i = 0; i < reste.length; i++) {
        const l = reste[i], fin = k(r[r.length - 1]);
        if (k(l[0]) === fin) r.push(...l.slice(1));
        else if (k(l[l.length - 1]) === fin) r.push(...l.slice(0, -1).reverse());
        else continue;
        reste.splice(i, 1); change = true; break;
      }
    }
    if (r.length > 3) { if (k(r[0]) !== k(r[r.length - 1])) r.push(r[0]); out.push(r); }
  }
  return out;
}
type Geo = Parameters<maplibregl.GeoJSONSource['setData']>[0];
let zoneCanton: Geo | null = null;
function limiteCanton() {
  if (map.getSource('canton')) return;
  map.addSource('canton', { type: 'geojson', data: import.meta.env.BASE_URL + 'data/canton.json' });
  // Intérieur du canton légèrement teinté de rouge, de moins en moins visible quand on zoome
  map.addSource('canton-zone', { type: 'geojson', data: (zoneCanton || { type: 'FeatureCollection', features: [] }) as Geo });
  map.addLayer({ id: 'canton-zone', type: 'fill', source: 'canton-zone', paint: { 'fill-color': '#e5392e', 'fill-opacity': ['interpolate', ['linear'], ['zoom'], 9, 0.16, 12, 0.08, 14, 0] } });
  if (!zoneCanton) fetch(import.meta.env.BASE_URL + 'data/canton.json').then((r) => r.json()).then((d) => {
    const g = d.geometry || d.features?.[0]?.geometry; if (!g) return;
    const L: number[][][] = g.type === 'MultiLineString' ? g.coordinates : g.type === 'LineString' ? [g.coordinates] : [];
    // Chaque anneau devient un polygone (le canton a des enclaves séparées, comme Céligny)
    zoneCanton = { type: 'FeatureCollection', features: anneaux(L).map((r) => ({ type: 'Feature', properties: {}, geometry: { type: 'Polygon', coordinates: [r] } })) } as Geo;
    (map.getSource('canton-zone') as maplibregl.GeoJSONSource | undefined)?.setData(zoneCanton);
  }).catch(() => {});
  // Limite du canton : tracé rouge bien visible, avec un liseré sombre pour ressortir sur tous les fonds
  map.addLayer({ id: 'canton-halo', type: 'line', source: 'canton', paint: { 'line-color': '#000000', 'line-opacity': 0.55, 'line-width': ['interpolate', ['linear'], ['zoom'], 9, 5, 14, 8] } });
  map.addLayer({ id: 'canton', type: 'line', source: 'canton', paint: { 'line-color': '#e5392e', 'line-width': ['interpolate', ['linear'], ['zoom'], 9, 2.5, 14, 4], 'line-opacity': 0.95 } });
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

let clicInter: ((id: number) => void) | null = null;
/** Le rendu s'abonne ici : clic sur le point rouge d'une intervention. */
export const onClicInter = (f: (id: number) => void) => { clicInter = f; };
/** Interventions en cours et adresse en cours de saisie. */
export function dessinerMarques() {
  const vus = new Set<number>();
  for (const I of S.inters) {
    if (I.st !== 'run') continue;
    vus.add(I.id);
    let m = interMk.get(I.id);
    if (!m) {
      const e = el('im', '<i class="pulse"></i><b></b>'), id = I.id;
      e.addEventListener('click', (ev) => { ev.stopPropagation(); clicInter?.(id); });
      m = new maplibregl.Marker({ element: e }).setLngLat(I.target).addTo(map); interMk.set(I.id, m);
    }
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
}

/* Promenade lente au-dessus de Genève derrière le menu (variante 3) : la caméra glisse d'un lieu à l'autre. */
const LIEUX_PROMENADE: [number, number, number, number][] = [
  // [longitude, latitude, zoom, orientation]
  [6.1557, 46.2073, 14.6, -20], // la rade et le Jet d'eau
  [6.1424, 46.2102, 15.2, 25], // gare Cornavin
  [6.1480, 46.2010, 15.6, 70], // Vieille-Ville
  [6.1405, 46.1980, 15.0, 120], // Plainpalais
  [6.1395, 46.1830, 15.2, 160], // Carouge
  [6.1090, 46.2370, 14.2, 210], // aéroport
  [6.1210, 46.2210, 14.6, 260], // Servette, Charmilles
];
let promene = false, etapePromenade = 0;
function pasPromenade() {
  if (!promene || !map) return;
  const [lng, lat, zoom, bearing] = LIEUX_PROMENADE[etapePromenade++ % LIEUX_PROMENADE.length];
  map.easeTo({ center: [lng, lat], zoom, bearing, pitch: 55, duration: 22000, easing: (t) => t });
  map.once('moveend', () => { if (promene) setTimeout(pasPromenade, 50); });
}
export function promenade(on: boolean) {
  if (!map) return;
  if (!on) { promene = false; map.stop(); map.jumpTo({ bearing: 0, pitch: 0 }); return; }
  if (promene) return;
  promene = true;
  {
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) { promene = false; map.jumpTo({ center: [6.1500, 46.2040], zoom: 13.6, pitch: 45, bearing: -15 }); return; }
    const [lng, lat, zoom, bearing] = LIEUX_PROMENADE[LIEUX_PROMENADE.length - 1];
    map.jumpTo({ center: [lng, lat], zoom: zoom - 0.6, bearing: bearing - 360, pitch: 50 });
    etapePromenade = 0; pasPromenade();
    // Si le joueur prend la carte en main, la promenade s'arrête
    map.once('dragstart', () => { promene = false; });
  }
}

/* Vue 3D (réglage) : carte inclinée et orientable au clic droit ; à plat, le nord reste en haut. */
export function appliquer3D() {
  if (!map || document.body.classList.contains('enmenu')) return;
  if (REG_CARTE.vue3d) { map.dragRotate.enable(); map.touchZoomRotate.enableRotation(); map.easeTo({ pitch: 55, bearing: map.getBearing() || -15, duration: 900 }); }
  else { map.dragRotate.disable(); map.touchZoomRotate.disableRotation(); map.easeTo({ pitch: 0, bearing: 0, duration: 900 }); }
}
on3D(appliquer3D);
