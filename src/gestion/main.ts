// Page de gestion du contenu : postes et moyens, motifs, appels. Réservée à Pablo pour la publication (droits dans Supabase).
import './gestion.css';
import { chargerLieux } from '../data/lieux';
import { construireBases } from '../data/bases';
import { contenuOrigine } from '../contenu';
import { $, E, LIGNE, STOCK, V, annuler, initEtat, peutAnnuler, surChange, type Section } from './etat';
import { moyens, ouvrirBase } from './moyens';
import { motifs, ouvrirMotif } from './motifs';
import { appels, essayer, nouvelAppel, ouvrirAppel } from './appels';
import { clicPublier, fermer, formPublier, importer, lireLigne, ouvrirPublier, resume } from './publier';

const SECTIONS: Record<typeof V.section, Section> = { moyens, motifs, appels };
function barre() {
  document.body.className = `p${V.p} s-${V.section}`;
  document.querySelectorAll<HTMLElement>('#nav [data-v]').forEach((b) => b.setAttribute('aria-current', String(b.dataset.v === V.section)));
  document.querySelectorAll<HTMLElement>('#postes [data-v]').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.v === V.p)));
  const r = resume();
  $('#etat').textContent = STOCK.plein ? 'Brouillon non enregistré : le navigateur manque de place' : r.n ? `Brouillon : ${r.t}` : LIGNE.id == null ? 'Serveur injoignable' : 'À jour avec le jeu';
  $('#etat').className = STOCK.plein ? 'ko' : r.n ? 'mod' : '';
  $<HTMLButtonElement>('#annuler').disabled = !peutAnnuler();
}
function rendre() { barre(); $('#gmap').hidden = V.section !== 'moyens'; $('#detail').hidden = V.section === 'moyens'; SECTIONS[V.section].rendre(); }
function aller(s: string) { if (s in SECTIONS) V.section = s as typeof V.section; if (location.hash.slice(1) !== V.section) history.replaceState(null, '', '#' + V.section); $('#detail').scrollTop = 0; $('#gauche').scrollTop = 0; rendre(); }
function ouvrir(g: string, id: string, p?: string) {
  if (p) V.p = p as typeof V.p;
  if (g === 'appels') ouvrirAppel(id); else if (g === 'motifs') ouvrirMotif(id); else ouvrirBase(id);
  aller(g === 'bases' ? 'moyens' : g);
}
// La page est dans un sous-dossier : les données du jeu sont un niveau au-dessus
async function demarrer() {
  try { await chargerLieux('../'); } catch { $('#load').textContent = 'Impossible de charger les données. Recharge la page.'; return; }
  initEtat(contenuOrigine(construireBases()));
  await lireLigne();
  $('#load').remove();
  surChange(barre);
  document.addEventListener('rendu', rendre);
  document.addEventListener('poste', () => { localStorage.setItem('dispatch.gestion.poste', V.p); barre(); });
  document.addEventListener('click', (ev) => {
    const b = (ev.target as HTMLElement).closest<HTMLElement>('[data-a]'); if (!b) { if ((ev.target as HTMLElement).id === 'pub') fermer(); return; }
    const a = b.dataset.a!, v = b.dataset.v || '';
    if (a === 'section') return aller(v);
    if (a === 'service') { V.p = v as typeof V.p; localStorage.setItem('dispatch.gestion.poste', v); $('#detail').scrollTop = 0; return rendre(); }
    if (a === 'annuler') { annuler(); return rendre(); }
    if (a === 'essayer') return essayer();
    if (a === 'publier') return void ouvrirPublier();
    if (a === 'voir') { fermer(); const X = b.dataset; return ouvrir(X.g!, v, X.p || posteDe(X.g!, v)); }
    if (a === 'nouvelappel') { nouvelAppel(v); return aller('appels'); }
    if (b.closest('#pub')) return void clicPublier(a, b.dataset);
    SECTIONS[V.section].clic(a, b.dataset, b);
  });
  const champ = (fini: boolean) => (ev: Event) => { const t = ev.target as HTMLInputElement; if (t.id === 'pimport') { if (fini && t.files?.[0]) void importer(t.files[0]); return; } // Une seule fois par saisie : la frappe pour les textes, le changement pour les listes et les cases
    // (réafficher quand on quitte un texte ferait perdre le clic qui suit)
    const choix = t.tagName === 'SELECT' || t.type === 'checkbox';
    if (choix === fini && !t.closest('#pub')) SECTIONS[V.section].champ?.(t, fini); };
  document.addEventListener('input', champ(false)); document.addEventListener('change', champ(true));
  document.addEventListener('submit', (ev) => { ev.preventDefault(); void formPublier(ev.target as HTMLFormElement, (ev as SubmitEvent).submitter?.getAttribute('name') === 'creer'); });
  document.addEventListener('keydown', (ev) => { if (ev.key === 'Escape') fermer(); });
  addEventListener('hashchange', () => aller(location.hash.slice(1)));
  aller(location.hash.slice(1) || 'appels');
}
const posteDe = (g: string, id: string) => (g === 'appels' ? E().appels[id]?.p : g === 'motifs' ? E().motifs[id]?.p : E().bases[id]?.po);
demarrer();
