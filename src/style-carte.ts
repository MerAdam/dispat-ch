// Style de carte propre à dispatCH : tuiles vectorielles OpenFreeMap (données OpenStreetMap, schéma OpenMapTiles),
// dessinées avec nos couleurs. Trois variantes au choix dans les Réglages, bâtiments en relief en option.
import type { StyleSpecification, LayerSpecification, ExpressionSpecification } from 'maplibre-gl';

export type Variante = 'nuit' | 'console' | 'jour' | 'satellite';
export const VARIANTES: [Variante, string, string][] = [
  ['nuit', 'Nuit', 'Bleu nuit, grands axes ambrés : lisible et reposant.'],
  ['console', 'Console', "Presque noir, routes fines bleu acier : comme un écran de centrale."],
  ['jour', 'Jour', 'Clair et chaud, pour jouer en journée.'],
  ['satellite', 'Satellite', 'Photo aérienne swisstopo (France voisine : IGN), avec les noms de rues.'],
];
interface Palette {
  fond: string; eau: string; eauLigne: string; eauTexte: string; parc: string; foret: string; zone: string; piste: string;
  /** batiPlat = teinte que prend le toit des bâtiments en relief (mesurée sur les captures) : pas de saut de couleur. */
  bati: string; batiPlat: string; batiMur: string; batiHaut: string; route: string; rue: string; secondaire: string; principale: string; autoroute: string;
  bord: string; rail: string; texte: string; texteHalo: string; texteRue: string; localite: string; numero: string; frontiere: string;
}
const P: Record<Exclude<Variante, 'satellite'>, Palette> = {
  nuit: {
    fond: '#121a21', eau: '#0d2636', eauLigne: '#123247', eauTexte: '#5f8aa6', parc: '#14231b', foret: '#132019', zone: '#151e26', piste: '#1b242c',
    bati: '#1b242c', batiPlat: '#323f4b', batiMur: '#1e2932', batiHaut: '#2a3641', route: '#222d36', rue: '#2b3742', secondaire: '#3a4855', principale: '#56636f', autoroute: '#b08440',
    bord: '#0c1217', rail: '#33404b', texte: '#a9b8c4', texteHalo: '#0b1116', texteRue: '#8796a3', localite: '#d6e0e8', numero: '#6c7c89', frontiere: '#55626e',
  },
  console: {
    fond: '#07090c', eau: '#08161f', eauLigne: '#0c2230', eauTexte: '#4c7790', parc: '#0a120e', foret: '#0a110d', zone: '#0a0e12', piste: '#10161b',
    bati: '#0f151a', batiPlat: '#222b33', batiMur: '#121a20', batiHaut: '#1b252e', route: '#141c23', rue: '#1a2630', secondaire: '#24425a', principale: '#2f6585', autoroute: '#4aa3d4',
    bord: '#040608', rail: '#1f2a33', texte: '#7f98a8', texteHalo: '#05070a', texteRue: '#5f7888', localite: '#c4d6e2', numero: '#4f6676', frontiere: '#3d4c58',
  },
  jour: {
    fond: '#ebe6dc', eau: '#a7c8dc', eauLigne: '#8fb6cf', eauTexte: '#4e7c99', parc: '#d3e0c4', foret: '#c3d6b2', zone: '#e4ded2', piste: '#d9d3c7',
    bati: '#dbd4c7', batiPlat: '#e1dacd', batiMur: '#cbc2b1', batiHaut: '#e3ddd1', route: '#ffffff', rue: '#ffffff', secondaire: '#fdf3d6', principale: '#fbe3a3', autoroute: '#f1b86a',
    bord: '#c9c0b0', rail: '#b3aa9a', texte: '#4b4f53', texteHalo: '#f6f3ec', texteRue: '#5d6165', localite: '#2c3135', numero: '#8a8578', frontiere: '#9a8f7e',
  },
};
const F_R = ['Noto Sans Regular'], F_B = ['Noto Sans Bold'];
const z = (...pts: number[]): ExpressionSpecification => ['interpolate', ['exponential', 1.5], ['zoom'], ...pts];
const cls = (...c: string[]): ExpressionSpecification => ['match', ['get', 'class'], c, true, false];

export function styleCarte(v: Variante, relief: boolean): StyleSpecification {
  if (v === 'satellite') return styleSatellite();
  const c = P[v];
  const routes: [string, string[], string, number[]][] = [
    ['service', ['service', 'track'], c.route, [14, 0.5, 18, 6]],
    ['rue', ['minor'], c.rue, [12, 0.5, 14, 2, 18, 14]],
    ['tertiaire', ['tertiary'], c.secondaire, [10, 0.6, 14, 3, 18, 18]],
    ['secondaire', ['secondary'], c.secondaire, [9, 0.8, 14, 4, 18, 22]],
    ['principale', ['primary', 'trunk'], c.principale, [8, 1, 14, 5, 18, 26]],
    ['autoroute', ['motorway'], c.autoroute, [7, 1.2, 14, 6, 18, 30]],
  ];
  const layers: LayerSpecification[] = [
    { id: 'fond', type: 'background', paint: { 'background-color': c.fond } },
    { id: 'zones', type: 'fill', source: 'omt', 'source-layer': 'landuse', filter: cls('residential', 'commercial', 'industrial', 'retail'), paint: { 'fill-color': c.zone } },
    { id: 'forets', type: 'fill', source: 'omt', 'source-layer': 'landcover', filter: cls('wood', 'forest'), paint: { 'fill-color': c.foret } },
    { id: 'parcs', type: 'fill', source: 'omt', 'source-layer': 'park', paint: { 'fill-color': c.parc } },
    { id: 'verts', type: 'fill', source: 'omt', 'source-layer': 'landcover', filter: cls('grass'), paint: { 'fill-color': c.parc, 'fill-opacity': 0.7 } },
    { id: 'eau', type: 'fill', source: 'omt', 'source-layer': 'water', paint: { 'fill-color': c.eau } },
    { id: 'rivieres', type: 'line', source: 'omt', 'source-layer': 'waterway', paint: { 'line-color': c.eauLigne, 'line-width': z(10, 0.5, 16, 3) } },
    { id: 'pistes', type: 'fill', source: 'omt', 'source-layer': 'aeroway', filter: ['==', ['geometry-type'], 'Polygon'], paint: { 'fill-color': c.piste } },
    // Bâtiments à plat au loin (et toujours si le relief est coupé)
    { id: 'bati', type: 'fill', source: 'omt', 'source-layer': 'building', minzoom: 13, paint: { 'fill-color': c.batiPlat, 'fill-outline-color': c.batiMur } },
    { id: 'rail', type: 'line', source: 'omt', 'source-layer': 'transportation', filter: cls('rail', 'transit'), paint: { 'line-color': c.rail, 'line-width': z(10, 0.6, 18, 3), 'line-dasharray': [3, 2] } },
    // Bordure sombre sous les routes pour qu'elles se détachent
    ...routes.filter(([id]) => id !== 'service').map(([id, k, , w]): LayerSpecification => ({
      id: id + '-bord', type: 'line', source: 'omt', 'source-layer': 'transportation', filter: ['all', ['match', ['get', 'class'], k, true, false], ['!=', ['get', 'brunnel'], 'tunnel']],
      layout: { 'line-cap': 'round', 'line-join': 'round' }, minzoom: 12,
      paint: { 'line-color': c.bord, 'line-width': z(...w.map((x, i) => (i % 2 ? x + 1.5 : x))) },
    })),
    ...routes.map(([id, k, col, w]): LayerSpecification => ({
      id, type: 'line', source: 'omt', 'source-layer': 'transportation', filter: ['match', ['get', 'class'], k, true, false],
      layout: { 'line-cap': 'round', 'line-join': 'round' },
      paint: { 'line-color': col, 'line-width': z(...w), 'line-opacity': ['case', ['==', ['get', 'brunnel'], 'tunnel'], 0.45, 1] },
    })),
    { id: 'frontiere', type: 'line', source: 'omt', 'source-layer': 'boundary', filter: ['<=', ['get', 'admin_level'], 2], paint: { 'line-color': c.frontiere, 'line-width': 1.2, 'line-dasharray': [4, 3] } },
  ];
  if (relief) layers.push({
    // Bâtiments en relief : vus de dessus, leurs façades bougent quand on déplace la carte
    id: 'bati-relief', type: 'fill-extrusion', source: 'omt', 'source-layer': 'building', minzoom: 14.5,
    paint: {
      // Même teinte que les bâtiments à plat : le relief apparaît en fondu, sans changement de couleur
      'fill-extrusion-color': c.bati,
      // Hauteurs exagérées (×2,5) : vue de dessus, sans ça les façades se voient à peine
      'fill-extrusion-height': ['interpolate', ['linear'], ['zoom'], 14.5, 0, 16, ['*', 2.5, ['coalesce', ['get', 'render_height'], 8]]],
      'fill-extrusion-base': ['*', 2.5, ['coalesce', ['get', 'render_min_height'], 0]],
      'fill-extrusion-opacity': ['interpolate', ['linear'], ['zoom'], 14.5, 0, 15.3, 1],
    },
  });
  const halo = { 'text-color': c.texte, 'text-halo-color': c.texteHalo, 'text-halo-width': 1.4 };
  layers.push(
    { id: 'noms-rues', type: 'symbol', source: 'omt', 'source-layer': 'transportation_name', minzoom: 14,
      filter: ['match', ['get', 'class'], ['minor', 'tertiary', 'secondary', 'primary', 'trunk'], true, false],
      layout: { 'symbol-placement': 'line', 'text-field': ['get', 'name'], 'text-font': F_R, 'text-size': z(14, 10, 18, 14), 'text-max-angle': 30 },
      paint: { ...halo, 'text-color': c.texteRue } },
    { id: 'numeros', type: 'symbol', source: 'omt', 'source-layer': 'housenumber', minzoom: 17,
      layout: { 'text-field': ['get', 'housenumber'], 'text-font': F_R, 'text-size': 10 }, paint: { ...halo, 'text-color': c.numero } },
    { id: 'noms-eau', type: 'symbol', source: 'omt', 'source-layer': 'water_name', filter: ['all', cls('lake', 'river', 'sea', 'ocean'), ['!', ['in', 'Fontaine', ['coalesce', ['get', 'name'], '']]]], layout: { 'text-field': ['get', 'name'], 'text-font': F_R, 'text-size': 12, 'text-letter-spacing': 0.2 }, paint: { ...halo, 'text-color': c.eauTexte } },
    { id: 'quartiers', type: 'symbol', source: 'omt', 'source-layer': 'place', minzoom: 12.5, filter: cls('suburb', 'neighbourhood', 'quarter', 'hamlet'),
      layout: { 'text-field': ['get', 'name'], 'text-font': F_R, 'text-size': 11, 'text-transform': 'uppercase', 'text-letter-spacing': 0.12 }, paint: { ...halo, 'text-color': c.texteRue } },
    { id: 'localites', type: 'symbol', source: 'omt', 'source-layer': 'place', filter: cls('city', 'town', 'village'),
      layout: { 'text-field': ['get', 'name'], 'text-font': F_B, 'text-size': ['match', ['get', 'class'], 'city', 16, 'town', 13, 12] },
      paint: { ...halo, 'text-color': c.localite } },
  );
  return {
    version: 8,
    light: { anchor: 'viewport', color: '#ffffff', intensity: v === 'jour' ? 0.45 : 0.6, position: [1.2, 200, 35] },
    glyphs: 'https://tiles.openfreemap.org/fonts/{fontstack}/{range}.pbf',
    sources: { omt: { type: 'vector', url: 'https://tiles.openfreemap.org/planet', attribution: '© OpenFreeMap © OpenMapTiles © contributeurs OpenStreetMap' } },
    layers,
  };
}

/** Photo aérienne : swissimage (swisstopo, données ouvertes) par-dessus l'orthophoto IGN (France voisine, licence ouverte),
 *  avec les routes en filigrane et les noms. Les bâtiments restent invisibles (ils servent à repérer celui d'un appel). */
function styleSatellite(): StyleSpecification {
  const halo = { 'text-color': '#ffffff', 'text-halo-color': '#000000cc', 'text-halo-width': 1.6 };
  return {
    version: 8,
    glyphs: 'https://tiles.openfreemap.org/fonts/{fontstack}/{range}.pbf',
    sources: {
      ign: { type: 'raster', tileSize: 256, maxzoom: 19, attribution: '© IGN',
        tiles: ['https://data.geopf.fr/wmts?SERVICE=WMTS&REQUEST=GetTile&VERSION=1.0.0&LAYER=ORTHOIMAGERY.ORTHOPHOTOS&STYLE=normal&TILEMATRIXSET=PM&FORMAT=image/jpeg&TILEMATRIX={z}&TILEROW={y}&TILECOL={x}'] },
      swiss: { type: 'raster', tileSize: 256, maxzoom: 20, attribution: '© swisstopo', bounds: [5.9, 45.8, 10.5, 47.85],
        tiles: ['https://wmts.geo.admin.ch/1.0.0/ch.swisstopo.swissimage/default/current/3857/{z}/{x}/{y}.jpeg'] },
      omt: { type: 'vector', url: 'https://tiles.openfreemap.org/planet', attribution: '© OpenFreeMap © OpenMapTiles © contributeurs OpenStreetMap' },
    },
    layers: [
      { id: 'fond', type: 'background', paint: { 'background-color': '#1a1f1c' } },
      { id: 'ign', type: 'raster', source: 'ign', paint: { 'raster-saturation': -0.25, 'raster-brightness-max': 0.85 } },
      { id: 'swiss', type: 'raster', source: 'swiss', paint: { 'raster-saturation': -0.25, 'raster-brightness-max': 0.85 } },
      { id: 'bati', type: 'fill', source: 'omt', 'source-layer': 'building', minzoom: 13, paint: { 'fill-color': '#000000', 'fill-opacity': 0.01 } },
      { id: 'grands-axes', type: 'line', source: 'omt', 'source-layer': 'transportation', maxzoom: 13, filter: ['match', ['get', 'class'], ['motorway', 'trunk', 'primary'], true, false],
        paint: { 'line-color': '#f2c230', 'line-opacity': 0.55, 'line-width': z(8, 1, 13, 2) } },
      { id: 'noms-rues', type: 'symbol', source: 'omt', 'source-layer': 'transportation_name', minzoom: 14,
        filter: ['match', ['get', 'class'], ['minor', 'tertiary', 'secondary', 'primary', 'trunk'], true, false],
        layout: { 'symbol-placement': 'line', 'text-field': ['get', 'name'], 'text-font': F_R, 'text-size': z(14, 10, 18, 14), 'text-max-angle': 30 }, paint: halo },
      { id: 'numeros', type: 'symbol', source: 'omt', 'source-layer': 'housenumber', minzoom: 17,
        layout: { 'text-field': ['get', 'housenumber'], 'text-font': F_R, 'text-size': 10 }, paint: halo },
      { id: 'localites', type: 'symbol', source: 'omt', 'source-layer': 'place', filter: cls('city', 'town', 'village', 'suburb'),
        layout: { 'text-field': ['get', 'name'], 'text-font': F_B, 'text-size': ['match', ['get', 'class'], 'city', 16, 'town', 13, 12] }, paint: halo },
    ],
  };
}
