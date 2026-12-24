// Raccourcis clavier, modifiables dans les Réglages et gardés dans le navigateur.
// On retient la touche physique (e.code) : le raccourci reste au même endroit quelle que soit la disposition du clavier.

export type Action = 'x1' | 'x5' | 'x20' | 'pause' | 'decrocher' | 'raccrocher';
interface Touche { code: string; nom: string }
const DEFAUT: Record<Action, Touche> = {
  x1: { code: 'Digit1', nom: '1' }, x5: { code: 'Digit2', nom: '2' }, x20: { code: 'Digit3', nom: '3' },
  pause: { code: 'Space', nom: 'Espace' },
  decrocher: { code: 'KeyD', nom: 'D' }, raccrocher: { code: 'KeyR', nom: 'R' },
};
const NOMS: [Action, string][] = [
  ['decrocher', "Décrocher l'appel le plus ancien"], ['raccrocher', 'Raccrocher'], ['pause', 'Pause / reprendre'],
  ['x1', 'Vitesse ×1'], ['x5', 'Vitesse ×5'], ['x20', 'Vitesse ×20'],
];
const CLE = 'dispatch.raccourcis';
const T: Record<Action, Touche | null> = { ...DEFAUT, ...JSON.parse(localStorage.getItem(CLE) || '{}') };
const sauver = () => localStorage.setItem(CLE, JSON.stringify(T));
const esc = (t: string) => t.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]!);

/** Le pavé numérique compte comme la rangée de chiffres (Numpad1 = Digit1). */
const norm = (code: string) => code.replace(/^Numpad(\d)$/, 'Digit$1');
/** Action liée à cette touche, s'il y en a une. */
export function actionDe(e: KeyboardEvent): Action | null {
  const c = norm(e.code);
  for (const a of Object.keys(T) as Action[]) if (T[a] && norm(T[a]!.code) === c) return a;
  return null;
}
/** Nom de la touche d'une action, pour les bulles d'aide (« » si aucune). */
export const nomTouche = (a: Action) => T[a]?.nom || '';

function nomDe(e: KeyboardEvent) {
  if (e.code === 'Space') return 'Espace';
  const m = e.code.match(/^(?:Digit|Numpad)(\d)$/) || e.code.match(/^Key([A-Z])$/);
  if (m) return m[1];
  const f: Record<string, string> = { Enter: 'Entrée', Backspace: 'Retour arrière', Tab: 'Tab', ArrowUp: 'Flèche haut', ArrowDown: 'Flèche bas', ArrowLeft: 'Flèche gauche', ArrowRight: 'Flèche droite', Delete: 'Suppr', Insert: 'Inser', Home: 'Début', End: 'Fin', PageUp: 'Page haut', PageDown: 'Page bas' };
  return f[e.code] || (e.key.length === 1 ? e.key.toUpperCase() : e.key);
}

/* ---------- Partie « Raccourcis clavier » des Réglages ---------- */
let attente: Action | null = null;
export function reglagesRaccourcisHTML() {
  return `<div class="rkey">${NOMS.map(([a, nom]) => `<div class="rkl"><span>${esc(nom)}</span>
    <button class="kbd${attente === a ? ' attend' : ''}" data-ka="${a}" aria-label="Changer la touche : ${esc(nom)}">${attente === a ? 'Appuie sur une touche…' : T[a] ? esc(T[a]!.nom) : 'Aucune'}</button>
    <button class="mini" data-kx="${a}" title="Retirer ce raccourci" ${T[a] ? '' : 'disabled'}>Retirer</button></div>`).join('')}</div>
    <p class="rinfo" id="rkmsg"></p><button class="mini" id="rkdef">Touches par défaut</button>`;
}
export function brancherReglagesRaccourcis(el: HTMLElement) {
  const refaire = (msg = '') => { el.innerHTML = reglagesRaccourcisHTML(); (el.querySelector('#rkmsg') as HTMLElement).textContent = msg; };
  el.addEventListener('click', (e) => {
    const t = e.target as HTMLElement;
    const b = t.closest<HTMLElement>('[data-ka]');
    if (b) { attente = attente === b.dataset.ka ? null : (b.dataset.ka as Action); refaire(); el.querySelector<HTMLElement>(`[data-ka="${b.dataset.ka}"]`)?.focus(); return; }
    const x = t.closest<HTMLElement>('[data-kx]');
    if (x) { T[x.dataset.kx as Action] = null; attente = null; sauver(); refaire(); return; }
    if (t.id === 'rkdef') { Object.assign(T, DEFAUT); attente = null; sauver(); refaire('Touches par défaut remises.'); }
  });
  // En attente d'une touche : on la prend avant tout le reste (Échap annule)
  document.addEventListener('keydown', (e) => {
    if (!attente) return;
    if (['Shift', 'Control', 'Alt', 'Meta', 'AltGraph'].includes(e.key)) return;
    e.preventDefault(); e.stopImmediatePropagation();
    const a = attente; attente = null;
    if (e.key === 'Escape') { refaire(); return; }
    let msg = '';
    const prise = actionDe(e);
    if (prise && prise !== a) { T[prise] = null; msg = `${nomDe(e)} servait déjà à « ${NOMS.find((n) => n[0] === prise)![1]} » : ce raccourci est retiré.`; }
    T[a] = { code: e.code, nom: nomDe(e) }; sauver(); refaire(msg);
    el.querySelector<HTMLElement>(`[data-ka="${a}"]`)?.focus();
  }, true);
}
/** Annule une saisie en cours (fermeture des Réglages). */
export const annulerSaisie = () => { attente = null; };
