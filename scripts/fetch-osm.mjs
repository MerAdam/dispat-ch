// Télécharge les données OpenStreetMap du canton de Genève (via Overpass)
// et les compacte dans public/data/. Lancé par GitHub Actions, pas dans le navigateur.
// Données © contributeurs OpenStreetMap, licence ODbL.
import { writeFileSync, mkdirSync } from 'node:fs';

const OVERPASS = [
  'https://overpass-api.de/api/interpreter',
  'https://overpass.kumi.systems/api/interpreter',
];
const AREA = 'area["ISO3166-2"="CH-GE"]["admin_level"="4"]->.ge;';

async function q(body) {
  let last;
  for (let attempt = 0; attempt < 6; attempt++) {
    const url = OVERPASS[attempt % OVERPASS.length];
    try {
      const r = await fetch(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/x-www-form-urlencoded', 'User-Agent': 'dispatch-game-data-script' },
        body: 'data=' + encodeURIComponent(`[out:json][timeout:300];${AREA}${body}`),
      });
      if (!r.ok) throw new Error(url + ' HTTP ' + r.status);
      return (await r.json()).elements;
    } catch (e) {
      last = e;
      console.warn('retry', attempt, e.message);
      await new Promise((s) => setTimeout(s, 15000 * (attempt + 1)));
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

// 4. Jonctions d'autoroute (lieux d'appels sur l'autoroute)
const jn = await q('node["highway"="motorway_junction"]["name"](area.ge);out;');
const jonctions = jn.map((e) => ({ name: e.tags.name, ref: e.tags.ref || '', lon: r5(e.lon), lat: r5(e.lat), commune: communeOf(e.lon, e.lat) }));
console.log('jonctions', jonctions.length);

// 5. Limite du canton (lignes simplifiées, pour l'afficher sur la carte)
const ct = await q('rel["ISO3166-2"="CH-GE"]["admin_level"="4"];out geom;');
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

mkdirSync('public/data', { recursive: true });
writeFileSync('public/data/canton.json', JSON.stringify({ type: 'Feature', properties: { source: '© contributeurs OpenStreetMap (ODbL)' }, geometry: { type: 'MultiLineString', coordinates: lignes } }));
const meta = { source: '© contributeurs OpenStreetMap (ODbL)', date: new Date().toISOString().slice(0, 10) };
writeFileSync('public/data/stations.json', JSON.stringify({ meta, stations, jonctions }, null, 1));
writeFileSync('public/data/adresses.json', JSON.stringify({ meta, communes: comList, streets: strList, addr }));
