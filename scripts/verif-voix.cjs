// Vérifie la page d'écoute et les voix du jeu (chargement, attribution, synthèse).
const { chromium } = require('playwright');
(async () => {
  const b = await chromium.launch(); const p = await b.newPage();
  p.on('pageerror', (e) => console.log('ERREUR page', e.message));
  p.on('console', (m) => { if (/Voix|Piper/.test(m.text())) console.log('console', m.text().slice(0, 200)); });
  await p.goto('http://localhost:4173/voix.html');
  await p.waitForSelector('#mls button');
  for (const sel of ['[data-m=siwis]', '[data-m=upmc][data-l="1"]', '#mls button']) {
    await p.click(sel);
    await p.waitForFunction(() => document.querySelector('#etat').textContent === '' || /Erreur/.test(document.querySelector('#etat').textContent), null, { timeout: 240000 });
    console.log(sel, '→', (await p.textContent('#etat')) || 'OK');
  }
  await p.goto('http://localhost:4173/');
  await p.waitForFunction(() => window.__piper, null, { timeout: 60000 });
  await p.evaluate(() => window.__piper.chargerPiper());
  await p.waitForTimeout(40000);
  console.log(await p.evaluate(async () => {
    const P = window.__piper, out = [];
    for (const c of [0.05, 0.12, 0.33, 0.51, 0.66, 0.9, 0.97]) { const v = P.locuteur(c); const t = performance.now(); const r = await P.synthese('Allô ? Il y a le feu chez moi, venez vite !', { ...v, vitesse: 1.2 }); out.push(`${c} → ${v.modele} ${v.locuteur} : ${(r.pcm.length / r.sr).toFixed(1)} s audio, ${Math.round(performance.now() - t)} ms`); }
    return out.join('\n');
  }));
  await b.close();
})();

