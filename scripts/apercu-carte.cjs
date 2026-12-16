// Captures des fonds de carte (variantes du style dispatCH), pour comparer sans ouvrir le jeu.
const { chromium } = require('playwright');
const fs = require('fs');
const VUES = [['avant', [6.1432, 46.1983], 14.4], ['apres', [6.1432, 46.1983], 15.8], ['ville', [6.1432, 46.1983], 16.3], ['quartier', [6.1395, 46.2005], 14.6], ['canton', [6.14, 46.22], 11]];
(async () => {
  fs.mkdirSync('public/apercu', { recursive: true });
  const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  for (const v of ['nuit', 'console', 'jour', 'satellite']) {
    const p = await b.newPage({ viewport: { width: 1100, height: 700 } });
    p.on('pageerror', (e) => console.log('ERR', e.message)); p.on('console', (m) => { if (m.type() === 'error' || m.type() === 'warning') console.log('CONSOLE', m.text().slice(0, 200)); });
    await p.addInitScript((v) => localStorage.setItem('dispatch.reglages', JSON.stringify({ carte: v, relief: true })), v);
    await p.goto('http://localhost:4173/');
    await p.waitForFunction(() => window.__map && window.__map.isStyleLoaded(), null, { timeout: 60000 });
    await p.click('[data-poste="118"]'); await p.click('#start');
    for (const [nom, c, zm] of VUES) {
      await p.evaluate(([c, zm]) => window.__map.jumpTo({ center: c, zoom: zm }), [c, zm]);
      await p.evaluate(() => new Promise((r) => { window.__map.once('idle', r); setTimeout(r, 20000); }));
      await p.waitForTimeout(800);
      await p.locator('#map').screenshot({ path: `public/apercu/${v}-${nom}.png` });
      console.log('ok', v, nom);
    }
    if (v === 'nuit' || v === 'satellite') {
      // Appel dans un bâtiment : le bâtiment doit passer en rouge
      const pt = await p.evaluate(() => { const J = window.__jeu, S = J.S; S.stopAppels = true; let c;
        for (let k = 0; k < 500; k++) { S.Q['118'].length = 0; J.newCall('118'); c = S.Q['118'][0]; if (c.tpl.m === 'f_app' && !c.addr.hw) break; }
        J.pickCall(c.id); c.addrSel = c.addr; c.motif = 'f_app'; S.reduit = true; J.ev.tout(); return c.addr.p; });
      for (const [nom, zm] of [['appel-plat', 14.2], ['appel-relief', 16.6]]) {
        await p.evaluate(([c, zm]) => window.__map.jumpTo({ center: c, zoom: zm }), [pt, zm]);
        await p.evaluate(() => new Promise((r) => { window.__map.once('idle', r); setTimeout(r, 20000); }));
        await p.waitForTimeout(1500);
        await p.evaluate(() => window.__jeu.ev.tout());
        await p.waitForTimeout(800);
        await p.locator('#map').screenshot({ path: `public/apercu/${v}-${nom}.png` });
        console.log('ok', v, nom, await p.evaluate((pt) => { const m = window.__map, q = m.project(pt);
          return JSON.stringify({ sous: m.queryRenderedFeatures(q, { layers: ['bati'] }).length, autour: m.queryRenderedFeatures([[q.x - 12, q.y - 12], [q.x + 12, q.y + 12]], { layers: ['bati'] }).length,
            src: !!m.getSource('bati-appel'), plat: !!m.getLayer('bati-appel-plat'), relief: !!m.getLayer('bati-appel'), data: JSON.stringify(m.getSource('bati-appel') && m.getSource('bati-appel').serialize().data).slice(0, 200), motif: window.__jeu.S.A['118'] && window.__jeu.S.A['118'].motif, poste: window.__jeu.S.poste }); }, pt));
      }
    }
    await p.close();
  }
  await b.close();
})();
