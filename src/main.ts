import './style.css';
import { chargerLieux } from './data/lieux';
import { chargerReseau } from './routage';
import { construireBases } from './data/bases';
import { chargerContenu, appliquer, ESSAI } from './contenu';
import * as jeu from './jeu';
import { S, step, installerBases, tickAppel, tickLigne } from './jeu';
import { creerCarte, dessinerUnites } from './carte';
import { initCompte } from './compte';
import * as piper from './piper';
import { brancherMusique, tickMusique, etatMusique } from './musique';
import { brancherBarre } from './barre';
import { brancherUI, renderAll, hud, showIntro, tickVitesse } from './ui';

async function demarrer() {
  const contenu = chargerContenu();
  try {
    await Promise.all([chargerLieux(import.meta.env.BASE_URL), chargerReseau(import.meta.env.BASE_URL)]);
  } catch (e) {
    document.querySelector('#load')!.textContent = 'Impossible de charger les données. Rechargez la page.';
    throw e;
  }
  // Contenu modifié dans la page de gestion (postes, moyens, motifs, appels)
  installerBases(appliquer(await contenu, construireBases(), ESSAI.appel));
  if (ESSAI.on) document.body.insertAdjacentHTML('beforeend', `<a id="essai" href="gestion/">${ESSAI.appel ? 'Essai d\'un seul appel de ton brouillon' : 'Essai de ton brouillon'} · Retour à la gestion</a>`);
  // Accès de test depuis la console du navigateur
  (window as unknown as { __jeu: typeof jeu }).__jeu = jeu;
  (window as unknown as { __piper: typeof piper }).__piper = piper;
  (window as unknown as { __musique: typeof etatMusique }).__musique = etatMusique;
  creerCarte(document.querySelector('#map') as HTMLElement);
  brancherUI();
  brancherMusique();
  brancherBarre();
  renderAll();
  showIntro();
  // Comptes joueurs : on réaffiche le menu quand la connexion change
  initCompte(() => { if (document.body.classList.contains('enmenu')) showIntro(); });

  const mapw = document.querySelector('#mapw')!, ov = document.querySelector('#ov')!;
  let last = performance.now(), acc = 1;
  const loop = (t: number) => {
    const dt = Math.min(0.25, (t - last) / 1000); last = t;
    tickVitesse();
    if (S.run && !S.pause) { S.now += dt * S.sp; S.real += dt; step(); tickAppel(dt); tickLigne(); }
    // Radio musicale : volume réduit tant qu'un appel (urgence ou partenaire) est en ligne
    tickMusique(dt, S.run && (Object.values(S.A).some(Boolean) || !!S.ligne));
    dessinerUnites();
    mapw.classList.toggle('enpause', S.run && S.pause && !document.body.classList.contains('enmenu') && !ov.classList.contains('on'));
    acc += dt; if (acc > 0.3) { acc = 0; hud(); }
    requestAnimationFrame(loop);
  };
  requestAnimationFrame(loop);
}
demarrer();
