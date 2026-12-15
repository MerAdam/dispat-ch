// Vérifie la page d'écoute : chaque famille de voix se charge et parle.
const { chromium } = require('playwright');
(async () => {
  const b = await chromium.launch(); const p = await b.newPage();
  p.on('pageerror', (e) => console.log('ERREUR page', e.message));
  await p.goto('http://localhost:4173/voix.html');
  await p.waitForSelector('#mls button');
  for (const sel of ['[data-m=siwis]', '[data-m=tom]', '[data-m=upmc][data-l="1"]', '[data-m=gilles]', '#mls button']) {
    const t = Date.now();
    await p.click(sel);
    await p.waitForFunction(() => document.querySelector('#etat').textContent === '' || /Erreur/.test(document.querySelector('#etat').textContent), null, { timeout: 240000 });
    console.log(sel, '→', (await p.textContent('#etat')) || 'OK', `${((Date.now() - t) / 1000).toFixed(1)} s`);
  }
  await b.close();
})();
