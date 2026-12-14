// Télécharge les données OpenStreetMap du canton de Genève (via Overpass)
// et les compacte dans public/data/. Lancé par GitHub Actions, pas dans le navigateur.
// Données © contributeurs OpenStreetMap, licence ODbL.
import { writeFileSync, mkdirSync } from 'node:fs';

// Journal enregistré avec les données, pour comprendre un échec sans accès aux logs
const LOG = [];
const journal = (m) => { const l = new Date().toISOString().slice(11, 19) + ' ' + m; LOG.push(l); console.log(l); mkdirSync('public/data', { recursive: true }); writeFileSync('public/data/journal.txt', LOG.join('\n') + '\n'); };

const OVERPASS = [
  'https://overpass-api.de/api/interpreter',
  'https://overpass.private.coffee/api/interpreter',
  'https://maps.mail.ru/osm/tools/overpass/api/interpreter',
  'https://overpass.kumi.systems/api/interpreter',
];
const AREA = 'area["ISO3166-2"="CH-GE"]["admin_level"="4"]->.ge;';

async function q(body) {
  let last;
  for (let attempt = 0; attempt < 12; attempt++) {
    const url = OVERPASS[attempt % OVERPASS.length];
    try {
      const r = await fetch(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/x-www-form-urlencoded', 'User-Agent': 'dispatch-game-data-script' },
        body: 'data=' + encodeURIComponent(`[out:json][timeout:900][maxsize:2000000000];${AREA}${body}`),
      });
      if (!r.ok) throw new Error(url + ' HTTP ' + r.status);
      const d = await r.json();
      if (d.remark && /error|timed out|out of memory/i.test(d.remark)) throw new Error(url + ' ' + d.remark);
      journal(`ok ${url} ${d.elements.length} éléments`);
      return d.elements;
    } catch (e) {
      last = e;
      journal(`échec ${attempt} : ${e.message}`);
      await new Promise((s) => setTimeout(s, 10000 + 5000 * attempt));
    }
  }
  throw last;
}

const pos = (e) => (e.type === 'node' ? [e.lon, e.lat] : e.center ? [e.center.lon, e.center.lat] : null);
const r5 = (v) => Math.round(v * 1e5) / 1e5;

// 1. Communes (polygones, pour savoir dans quelle commune tombe une adresse)
const comRel = await q('rel["boundary"="administrative"]["admin_level"="8"](area.ge);out geom;');
const communes = comRel
  .filter((r) => r.tags && r.tags.name)
  .map((r) => {
    const segs = [];
    let box = [180, 90, -180, -90];
    for (const m of r.members || []) {
      if (m.type !== 'way' || !m.geometry) continue;
      for (let i = 1; i < m.geometry.length; i++) {
        const a = m.geometry[i - 1], b = m.geometry[i];
        segs.push([a.lon, a.lat, b.lon, b.lat]);
        box = [Math.min(box[0], a.lon), Math.min(box[1], a.lat), Math.max(box[2], a.lon), Math.max(box[3], a.lat)];
      }
    }
    return { name: r.tags.name, segs, box };
  });
console.log('communes', communes.length);
function communeOf(lon, lat) {
  for (const c of communes) {
    const [x0, y0, x1, y1] = c.box;
    if (lon < x0 || lon > x1 || lat < y0 || lat > y1) continue;
    let inside = false;
    for (const [ax, ay, bx, by] of c.segs) {
      if ((ay > lat) !== (by > lat) && lon < ((bx - ax) * (lat - ay)) / (by - ay) + ax) inside = !inside;
    }
    if (inside) return c.name;
  }
  return null;
}

// 2. Services d'urgence
const svc = await q(`(
  nwr["amenity"="fire_station"](area.ge);
  nwr["emergency"="ambulance_station"](area.ge);
  nwr["amenity"="police"](area.ge);
  nwr["amenity"="hospital"](area.ge);
);out center tags;`);
const stations = svc
  .map((e) => {
    const p = pos(e);
    if (!p) return null;
    const t = e.tags || {};
    const kind = t.amenity === 'fire_station' ? 'feu' : t.emergency === 'ambulance_station' ? 'amb' : t.amenity === 'police' ? 'police' : 'hopital';
    return {
      osm: e.type[0] + e.id,
      kind,
      name: t.name || t.official_name || t.operator || '',
      operator: t.operator || '',
      street: t['addr:street'] ? `${t['addr:street']} ${t['addr:housenumber'] || ''}`.trim() : '',
      lon: r5(p[0]),
      lat: r5(p[1]),
      commune: communeOf(p[0], p[1]),
      tags: Object.fromEntries(Object.entries(t).filter(([k]) => /^(name|operator|fire_station|police|emergency|healthcare|ref|description)/.test(k))),
    };
  })
  .filter(Boolean)
  .sort((a, b) => a.kind.localeCompare(b.kind) || a.name.localeCompare(b.name));
console.log('stations', stations.length);

// 3. Adresses
const ad = await q('nwr["addr:housenumber"]["addr:street"](area.ge);out center tags qt;');
const comList = [], comIdx = new Map();
const strList = [], strIdx = new Map();
const seen = new Set();
const addr = [];
for (const e of ad) {
  const p = pos(e);
  if (!p) continue;
  const c = communeOf(p[0], p[1]);
  if (!c) continue;
  const street = e.tags['addr:street'], num = e.tags['addr:housenumber'];
  const key = `${street}|${num}|${c}`;
  if (seen.has(key)) continue;
  seen.add(key);
  if (!comIdx.has(c)) { comIdx.set(c, comList.length); comList.push(c); }
  const sk = street + '|' + c;
  if (!strIdx.has(sk)) { strIdx.set(sk, strList.length); strList.push([street, comIdx.get(c)]); }
  addr.push([strIdx.get(sk), num, Math.round(p[0] * 1e5), Math.round(p[1] * 1e5)]);
}
console.log('adresses', addr.length, 'rues', strList.length, 'communes', comList.length);

// 3b. Type de lieu près de chaque adresse (pour que les appels soient plausibles)
// Petite grille spatiale : cellules d'environ 110 m
const CELL = 0.001;
const cellKey = (lon, lat) => Math.floor(lon / CELL) + ':' + Math.floor(lat / CELL);
function grille(points) {
  const g = new Map();
  for (const p of points) { const k = cellKey(p[0], p[1]); if (!g.has(k)) g.set(k, []); g.get(k).push(p); }
  return g;
}
const COSL = Math.cos((46.2 * Math.PI) / 180);
const dist = (a, b) => Math.hypot((a[0] - b[0]) * COSL, a[1] - b[1]) * 111200;
function proche(g, lon, lat, rayon) {
  const r = Math.ceil(rayon / 111 / 1000 / CELL) + 1;
  const cx = Math.floor(lon / CELL), cy = Math.floor(lat / CELL);
  let best = null, bd = rayon;
  for (let dx = -r; dx <= r; dx++) for (let dy = -r; dy <= r; dy++) {
    for (const p of g.get(cx + dx + ':' + (cy + dy)) || []) { const d = dist(p, [lon, lat]); if (d <= bd) { bd = d; best = p; } }
  }
  return best;
}
// Eau : rivières, canaux et rive du lac (points tous les ~30 m)
const eauWays = await q('way["waterway"~"^(river|canal)$"](area.ge);out geom tags;').catch(() => []);
const lac = await q('rel["natural"="water"]["name"~"Léman"];way(r)(area.ge);out geom;').catch(() => []);
const eauNoms = [];
const eauPts = [];
function densifier(geom, nom) {
  let ni = eauNoms.indexOf(nom); if (ni < 0) { ni = eauNoms.length; eauNoms.push(nom); }
  for (let i = 1; i < geom.length; i++) {
    const a = [geom[i - 1].lon, geom[i - 1].lat], b = [geom[i].lon, geom[i].lat];
    const n = Math.max(1, Math.round(dist(a, b) / 30));
    for (let k = 0; k < n; k++) eauPts.push([a[0] + ((b[0] - a[0]) * k) / n, a[1] + ((b[1] - a[1]) * k) / n, ni]);
  }
}
for (const w of eauWays) if (w.geometry && w.tags && w.tags.name) densifier(w.geometry, w.tags.name);
for (const w of lac) if (w.geometry) densifier(w.geometry, 'le lac');
const gEau = grille(eauPts);
console.log('eau', eauPts.length, 'points', eauNoms.length, 'noms');

const pois = await q(`(
  nwr["amenity"~"^(bar|pub|nightclub)$"](area.ge);
  nwr["shop"~"^(supermarket|convenience|bakery|clothes|kiosk|department_store|butcher|chemist|electronics|mall)$"](area.ge);
  node["railway"="tram_stop"](area.ge);
  node["highway"="bus_stop"](area.ge);
  nwr["amenity"="parking"](area.ge);
);out center tags;`).catch(() => []);
const P = { bar: [], shop: [], arret: [], parking: [] };
for (const e of pois) {
  const p = pos(e); if (!p) continue;
  const t = e.tags || {};
  const k = t.amenity === 'parking' ? 'parking' : t.amenity ? 'bar' : t.shop ? 'shop' : 'arret';
  P[k].push([p[0], p[1]]);
}
const gP = Object.fromEntries(Object.entries(P).map(([k, v]) => [k, grille(v)]));
console.log('pois', Object.fromEntries(Object.entries(P).map(([k, v]) => [k, v.length])));
// Grands axes : rues dont le nom indique une route principale
const AXE = /^(Route|Avenue|Boulevard|Quai|Pont|Rampe|Esplanade|Place)\b/;
// Bits : 1 eau, 2 bar, 4 magasin, 8 arrêt de tram ou bus, 16 parking, 32 grand axe
for (const a of addr) {
  const lon = a[2] / 1e5, lat = a[3] / 1e5;
  let f = 0, eau = -1;
  const pe = proche(gEau, lon, lat, 150); if (pe) { f |= 1; eau = pe[2]; }
  if (proche(gP.bar, lon, lat, 35)) f |= 2;
  if (proche(gP.shop, lon, lat, 35)) f |= 4;
  if (proche(gP.arret, lon, lat, 60)) f |= 8;
  if (proche(gP.parking, lon, lat, 60)) f |= 16;
  if (AXE.test(strList[a[0]][0])) f |= 32;
  a.push(f);
  if (eau >= 0) a.push(eau);
}


// 4. Jonctions d'autoroute (lieux d'appels sur l'autoroute)
const jn = await q('node["highway"="motorway_junction"]["name"](area.ge);out;');
const jonctions = jn.map((e) => ({ name: e.tags.name, ref: e.tags.ref || '', lon: r5(e.lon), lat: r5(e.lat), commune: communeOf(e.lon, e.lat) }));
console.log('jonctions', jonctions.length);

// 5. Limite du canton (lignes simplifiées, pour l'afficher sur la carte)
const ct = await q('rel["ISO3166-2"="CH-GE"]["admin_level"="4"];out geom;').catch(() => []);
function simplify(pts, tol) {
  if (pts.length < 3) return pts;
  const [a, b] = [pts[0], pts[pts.length - 1]];
  let idx = -1, dmax = 0;
  for (let i = 1; i < pts.length - 1; i++) {
    const p = pts[i];
    const dx = b[0] - a[0], dy = b[1] - a[1];
    const d = Math.abs(dy * p[0] - dx * p[1] + b[0] * a[1] - b[1] * a[0]) / (Math.hypot(dx, dy) || 1e-12);
    if (d > dmax) { dmax = d; idx = i; }
  }
  if (dmax <= tol) return [a, b];
  return [...simplify(pts.slice(0, idx + 1), tol).slice(0, -1), ...simplify(pts.slice(idx), tol)];
}
const lignes = [];
for (const r of ct) for (const m of r.members || []) {
  if (m.type !== 'way' || !m.geometry || (m.role && m.role !== 'outer')) continue;
  lignes.push(simplify(m.geometry.map((g) => [g.lon, g.lat]), 0.00005).map(([x, y]) => [r5(x), r5(y)]));
}
console.log('limite canton', lignes.length, 'segments', lignes.reduce((s, l) => s + l.length, 0), 'points');

// 6. Réseau routier (graphe pour que les véhicules suivent les rues)
const routes = await q('way["highway"~"^(motorway|motorway_link|trunk|trunk_link|primary|primary_link|secondary|secondary_link|tertiary|tertiary_link|unclassified|residential|living_street)$"]["access"!~"^(private|no)$"](area.ge);out body geom;').catch((e) => { journal('réseau routier abandonné : ' + e.message); return []; });
const CLS = { motorway: 0, motorway_link: 1, trunk: 1, trunk_link: 2, primary: 2, primary_link: 3, secondary: 3, secondary_link: 3, tertiary: 4, tertiary_link: 4, unclassified: 5, residential: 5, living_street: 6, service: 7, pedestrian: 7 };
const usage = new Map();
for (const w of routes) w.nodes.forEach((n, i) => usage.set(n, (usage.get(n) || 0) + (i === 0 || i === w.nodes.length - 1 ? 2 : 1)));
const vIdx = new Map(), vCoord = [];
const vid = (n, g) => { if (!vIdx.has(n)) { vIdx.set(n, vCoord.length); vCoord.push([g.lon, g.lat]); } return vIdx.get(n); };
let edges = [];
for (const w of routes) {
  if (!w.geometry || w.geometry.length !== w.nodes.length) continue;
  const cls = CLS[w.tags.highway] ?? 5;
  let start = 0;
  for (let i = 1; i < w.nodes.length; i++) {
    if (i === w.nodes.length - 1 || usage.get(w.nodes[i]) > 1) {
      const pts = w.geometry.slice(start, i + 1).map((g) => [g.lon, g.lat]);
      let len = 0; for (let k = 1; k < pts.length; k++) len += dist(pts[k - 1], pts[k]);
      const a = vid(w.nodes[start], w.geometry[start]), b = vid(w.nodes[i], w.geometry[i]);
      if (a !== b) edges.push([a, b, Math.max(1, Math.round(len)), cls, simplify(pts, 0.00003).slice(1, -1)]);
      start = i;
    }
  }
}
// Garder la plus grande composante connexe
const adj = vCoord.map(() => []);
edges.forEach(([a, b], i) => { adj[a].push(i); adj[b].push(i); });
const comp = new Int32Array(vCoord.length).fill(-1);
let bestC = -1, bestN = 0;
for (let s0 = 0, c = 0; s0 < vCoord.length; s0++) {
  if (comp[s0] >= 0) continue;
  let n = 0; const st = [s0]; comp[s0] = c;
  while (st.length) { const v = st.pop(); n++; for (const ei of adj[v]) { const e = edges[ei]; const o = e[0] === v ? e[1] : e[0]; if (comp[o] < 0) { comp[o] = c; st.push(o); } } }
  if (n > bestN) { bestN = n; bestC = c; }
  c++;
}
const remap = new Int32Array(vCoord.length).fill(-1); const vOut = [];
vCoord.forEach((p, i) => { if (comp[i] === bestC) { remap[i] = vOut.length / 2; vOut.push(Math.round(p[0] * 1e5), Math.round(p[1] * 1e5)); } });
edges = edges.filter(([a]) => comp[a] === bestC).map(([a, b, l, c, pts]) => [remap[a], remap[b], l, c, pts.flatMap(([x, y]) => [Math.round(x * 1e5), Math.round(y * 1e5)])]);
console.log('réseau', vOut.length / 2, 'sommets', edges.length, 'tronçons');

mkdirSync('public/data', { recursive: true });
if (edges.length) writeFileSync('public/data/routes.json', JSON.stringify({ meta, v: vOut, e: edges }));
journal('terminé');
if (lignes.length) writeFileSync('public/data/canton.json', JSON.stringify({ type: 'Feature', properties: { source: '© contributeurs OpenStreetMap (ODbL)' }, geometry: { type: 'MultiLineString', coordinates: lignes } }));
const meta = { source: '© contributeurs OpenStreetMap (ODbL)', date: new Date().toISOString().slice(0, 10) };
writeFileSync('public/data/stations.json', JSON.stringify({ meta, stations, jonctions }, null, 1));
writeFileSync('public/data/adresses.json', JSON.stringify({ meta, communes: comList, streets: strList, eaux: eauNoms, addr }));
