// Vérifie le moteur Piper du navigateur contre Piper officiel (Python) : mêmes phonèmes ? même son sans bruit ?
const { chromium } = require('playwright');
const fs = require('fs');
const PHRASES = ['Bonjour, il y a un accident devant chez moi, venez vite.', "C'est au septante-deux, route de Chêne, à Genève.", 'Allô, vite !'];
(async () => {
  const ref = JSON.parse(fs.readFileSync('ref.json', 'utf8'));
  const b = await chromium.launch(); const p = await b.newPage();
  await p.goto('http://localhost:4173/');
  await p.waitForFunction(() => window.__piper, null, { timeout: 60000 });
  await p.evaluate(() => window.__piper.chargerPiper());
  const res = await p.evaluate(async (P) => {
    const out = [];
    for (const t of P) out.push(await window.__piper.phonemes(t));
    const { pcm } = await window.__piper.synthese(P[1], { locuteur: 3, vitesse: 1, variation: 0 });
    return { ids: out, pcm: Array.from(pcm.slice(0, 40000)) };
  }, PHRASES);
  PHRASES.forEach((t, i) => {
    const a = JSON.stringify(res.ids[i]), r = JSON.stringify(ref.ids[i]);
    console.log(a === r ? 'IDENTIQUE' : 'DIFFÉRENT', '«', t, '»');
    if (a !== r) { console.log('  navigateur :', a.slice(0, 300)); console.log('  python     :', r.slice(0, 300)); }
  });
  const x = res.pcm, y = ref.pcm, n = Math.min(x.length, y.length);
  let c = 0, ex = 0, ey = 0; for (let i = 0; i < n; i++) { c += x[i] * y[i]; ex += x[i] * x[i]; ey += y[i] * y[i]; }
  let best=0,bl=0; for (let l=-2000;l<=2000;l+=1){let c2=0,e1=0,e2=0; for(let i=Math.max(0,-l);i<Math.min(n,n-l);i+=4){c2+=x[i]*y[i+l];e1+=x[i]*x[i];e2+=y[i+l]*y[i+l];} const r=c2/Math.sqrt(e1*e2+1e-9); if(Math.abs(r)>Math.abs(best)){best=r;bl=l;}} console.log('Meilleure corrélation décalée', best.toFixed(3), 'décalage', bl, 'énergies', ex.toFixed(1), ey.toFixed(1));
  console.log('Corrélation audio navigateur / python (sans bruit) :', (c / Math.sqrt(ex * ey)).toFixed(3), 'longueurs', x.length, y.length);
  await b.close();
})();
