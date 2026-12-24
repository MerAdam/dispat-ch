// Lancé par GitHub Actions : charge la voix Piper dans un vrai navigateur, fait parler les 125 locuteurs
// et mesure la hauteur de voix (pour séparer voix graves et aiguës) et la vitesse de synthèse.
const { chromium } = require('playwright');
const fs = require('fs');
(async () => {
  const b = await chromium.launch();
  const p = await b.newPage();
  p.on('console', (m) => { if (/Piper|erreur|error/i.test(m.text())) console.log('navigateur :', m.text()); });
  await p.goto('http://localhost:4173/jeu.html');
  await p.waitForFunction(() => window.__piper, null, { timeout: 60000 });
  const t0 = Date.now();
  await p.evaluate(() => window.__piper.chargerPiper());
  const etat = await p.evaluate(() => window.__piper.PIPER);
  console.log('Chargement :', etat, `${((Date.now() - t0) / 1000).toFixed(1)} s`);
  if (etat.etat !== 'pret') process.exit(1);
  const res = await p.evaluate(async () => {
    const f0 = (x, sr) => {
      const N = Math.round(sr * 0.04), H = Math.round(sr * 0.01), lo = Math.floor(sr / 400), hi = Math.ceil(sr / 70);
      let mx = 0; for (const v of x) mx = Math.max(mx, Math.abs(v));
      const out = [];
      for (let s = 0; s + N + hi < x.length; s += H) {
        let e = 0; for (let i = 0; i < N; i++) e += x[s + i] * x[s + i];
        if (Math.sqrt(e / N) < 0.1 * mx) continue;
        let best = 0, bl = 0;
        for (let l = lo; l <= hi; l++) { let c = 0, e2 = 0; for (let i = 0; i < N; i++) { c += x[s + i] * x[s + i + l]; e2 += x[s + i + l] * x[s + i + l]; } const r = c / Math.sqrt(e * e2 + 1e-9); if (r > best) { best = r; bl = l; } }
        if (best > 0.6) out.push(sr / bl);
      }
      out.sort((a, b) => a - b); return out.length ? out[Math.floor(out.length / 2)] : 0;
    };
    const L = [];
    for (let i = 0; i < 125; i++) {
      const t = performance.now();
      const { pcm, sr } = await window.__piper.synthese('Bonjour, il y a un accident devant chez moi, venez vite s\'il vous plaît.', { locuteur: i, vitesse: 1 });
      L.push({ i, hz: Math.round(f0(pcm, sr)), duree: +(pcm.length / sr).toFixed(2), calcul: Math.round(performance.now() - t) });
    }
    return L;
  });
  const premier = await p.evaluate(async () => {
    const t = performance.now();
    await window.__piper.synthese('Allô, vite !', { locuteur: 3, vitesse: 1.3, variation: 1.4 });
    return Math.round(performance.now() - t);
  });
  console.log('Première phrase courte prête en', premier, 'ms');
  const graves = res.filter((r) => r.hz && r.hz < 165).map((r) => r.i), aigues = res.filter((r) => r.hz >= 165).map((r) => r.i);
  console.table(res);
  console.log('Temps de calcul moyen :', Math.round(res.reduce((a, r) => a + r.calcul, 0) / res.length), 'ms par phrase');
  fs.writeFileSync('public/data/voix-mls.json', JSON.stringify({ seuil: 165, graves, aigues, hz: Object.fromEntries(res.map((r) => [r.i, r.hz])) }));
  console.log(`${graves.length} voix graves, ${aigues.length} voix aiguës`);
  await b.close();
})();
