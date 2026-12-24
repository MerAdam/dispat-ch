// Publication : connexion au compte, vérifications, envoi dans Supabase et historique des versions.
import type { SupabaseClient } from '@supabase/supabase-js';
import { SUPABASE_CLE, SUPABASE_URL } from '../config';
import { nettoyer, lirePublie } from '../contenu';
import { controler } from './format';
import sqlSource from '../../supabase/contenu.sql?raw';
import { $, D, E, LIGNE, copie, copier, differences, dire, esc, publieComme, remplacerTout, statut, brouillonExiste, contenuDe } from './etat';
import { totaux } from './moyens';

let sb: SupabaseClient | null = null, email = '', acces: '' | 'oui' | 'non' | 'absent' | 'erreur' = '', msg = '', envoi = false;
let versions: { id: number; note: string; cree: string }[] = [];
const SQL_URL = `https://supabase.com/dashboard/project/${/\/\/([a-z0-9]+)\./.exec(SUPABASE_URL)?.[1] || '_'}/sql/new`;
const sql = () => sqlSource.replace("'TON-EMAIL'", `'${email.replace(/'/g, "''")}'`);

/** Lit la version en ligne ; sans brouillon, la page part de là. */
export async function lireLigne() {
  try {
    const v = await lirePublie(6000);
    LIGNE.donnees = v ? nettoyer(v.donnees) : contenuDe(); LIGNE.id = v?.id || 0;
    if (v && !brouillonExiste()) publieComme(copie(LIGNE.donnees), v.id);
  } catch { LIGNE.id = null; }
}
async function session() {
  if (!sb) { const { createClient } = await import('@supabase/supabase-js'); sb = createClient(SUPABASE_URL, SUPABASE_CLE); }
  const { data } = await sb.auth.getSession(); email = data.session?.user.email || ''; acces = '';
  if (!email) return;
  const r = await sb.rpc('est_gestionnaire');
  acces = r.error ? (/PGRST202|42883|404/.test(r.error.code || '') || /could not find/i.test(r.error.message) ? 'absent' : 'erreur') : r.data ? 'oui' : 'non';
  if (acces === 'erreur') msg = r.error!.message;
  if (acces === 'oui') { const h = await sb.from('contenus').select('id, note, cree').order('id', { ascending: false }).limit(15); versions = h.data || []; }
}
/** Points à vérifier avant de publier, avec de quoi ouvrir l'élément concerné. */
export function verifier(): { t: string; g?: string; id?: string; grave?: boolean }[] {
  const X = E(), L: ReturnType<typeof verifier> = [];
  for (const [id, e] of Object.entries(X.appels)) {
    const nom = (e.nom || e.o[0] || 'Appel sans texte').slice(0, 60);
    if (!X.motifs[e.m]) { L.push({ t: `« ${nom} » : son motif n'existe plus, il ne sera pas joué.`, g: 'appels', id, grave: true }); continue; }
    if (statut('appels', id)) for (const t of controler(e, X).erreurs) L.push({ t: `« ${nom} » : ${t}`, g: 'appels', id, grave: true });
  }
  const T = { '118': totaux('118'), '144': totaux('144'), '117': totaux('117') };
  for (const [id, m] of Object.entries(X.motifs)) {
    for (const [t, n] of Object.entries(m.need)) {
      const dispo = [t, ...(X.types[t]?.rempl || [])].reduce((a, k) => a + (T[m.p][k] || 0), 0);
      if (dispo < n) L.push({ t: `« ${m.l} » demande ${n} ${t}, mais il n'y en a que ${dispo} dans les postes.`, g: 'motifs', id, grave: true });
    }
    if (statut('motifs', id) && !Object.values(X.appels).some((e) => e.m === id)) L.push({ t: `« ${m.l} » n'a aucun appel : il ne tombera jamais.`, g: 'motifs', id });
  }
  for (const [id, b] of Object.entries(X.bases)) if (statut('bases', id) && !Object.keys(b.ts).length) L.push({ t: `« ${b.name} » n'a aucun moyen : il n'apparaîtra que comme point sur la carte.`, g: 'bases', id });
  return L;
}
const NOMS: Record<string, [string, string]> = { bases: ['poste', 'postes'], types: ['type de moyen', 'types de moyens'], motifs: ['motif', 'motifs'], appels: ['appel', 'appels'] };
export function resume() { const d = differences(), L = Object.entries(d).filter(([, n]) => n).map(([g, n]) => `${n} ${NOMS[g][n > 1 ? 1 : 0]}`); return { n: Object.values(d).reduce((a, b) => a + b, 0), t: L.join(', ') }; }

function corps() {
  const r = resume(), V = verifier(), conflit = LIGNE.id != null && LIGNE.id > 0 && D.base !== LIGNE.id;
  const verifs = V.length ? `<div class="avis"><b>${V.length} point${V.length > 1 ? 's' : ''} à vérifier</b>${V.slice(0, 12).map((x) => `<p class="${x.grave ? 'err' : ''}">${esc(x.t)} ${x.g ? `<button class="lien" data-a="voir" data-g="${x.g}" data-v="${x.id}">Ouvrir</button>` : ''}</p>`).join('')}${V.length > 12 ? `<p>Et ${V.length - 12} autres.</p>` : ''}</div>` : '';
  if (!email) return `<p>Connecte-toi avec ton compte dispatCH. Seul un compte autorisé peut publier.</p><form id="pform"><label>E-mail<input type="email" name="email" autocomplete="email" required></label><label>Mot de passe<input type="password" name="mdp" autocomplete="current-password" minlength="6" required></label>
    <div class="bts"><button class="pri" type="submit">Se connecter</button><button type="submit" name="creer" value="1">Créer ce compte</button></div></form>`;
  if (acces === 'absent' || acces === 'non') return `<p>${acces === 'absent' ? 'Une dernière étape, à faire une seule fois : préparer Supabase pour recevoir le contenu du jeu.' : `Le compte ${esc(email)} n'est pas encore autorisé à publier.`}</p>
    <ol><li><button data-a="sql">Copier le code</button> Il contient déjà ton e-mail.</li><li>Ouvre l'<a href="${SQL_URL}" target="_blank" rel="noopener">éditeur SQL de Supabase</a>, colle, puis clique sur « Run ».</li><li><button data-a="reverif">C'est fait</button></li></ol><p class="note">Ton brouillon reste dans ce navigateur en attendant.</p>`;
  if (acces === 'erreur') return '<p>Supabase ne répond pas comme prévu.</p><button data-a="reverif">Réessayer</button>';
  return `${conflit ? `<p class="err">Une autre version a été publiée depuis que tu as commencé ce brouillon. Publier la remplacera.</p><button data-a="reprendre" data-v="${LIGNE.id}">Abandonner mon brouillon et prendre la version en ligne</button>` : ''}
    <p>${r.n ? `À publier : <b>${r.t}</b>. Les joueurs l'auront au prochain chargement du jeu.` : 'Rien à publier : le jeu a déjà cette version.'}</p>${verifs}
    ${r.n ? `<label>Note <small>facultatif, pour t'y retrouver</small><input id="pnote" maxlength="200" placeholder="Nouveaux appels de Noël"></label><div class="bts"><button class="pri" data-a="envoyer" ${envoi ? 'disabled' : ''}>${envoi ? 'Publication…' : V.some((x) => x.grave) ? 'Publier quand même' : 'Publier'}</button></div>` : ''}
    <h3>Versions publiées</h3><ul class="vers">${versions.map((v, i) => `<li><span>${new Date(v.cree).toLocaleString('fr-CH', { dateStyle: 'medium', timeStyle: 'short' })}${v.note ? ` · ${esc(v.note)}` : ''}</span>${i ? `<button data-a="reprendre" data-v="${v.id}">Reprendre</button>` : '<small>en ligne</small>'}</li>`).join('') || '<li>Aucune pour l\'instant.</li>'}</ul>
    <p class="note">Connecté : ${esc(email)} <button class="lien" data-a="sortir">Se déconnecter</button></p>`;
}
function rendre() {
  $('#pub').innerHTML = `<div class="boite" role="dialog" aria-modal="true" aria-labelledby="ptit"><header><h2 id="ptit">Publier dans le jeu</h2><button data-a="fermer">Fermer</button></header>${msg ? `<p class="err">${esc(msg)}</p>` : ''}${corps()}
    <details class="aide"><summary>Copie de sécurité</summary><p class="note">Un fichier avec toutes tes modifications, à garder ou à remettre plus tard.</p><div class="bts"><button data-a="exporter">Télécharger</button><label class="bouton">Remettre un fichier<input type="file" id="pimport" accept=".json,application/json" hidden></label></div></details></div>`;
}
export async function ouvrirPublier() {
  $('#pub').classList.add('on'); msg = '';
  $('#pub').innerHTML = '<div class="boite"><p>Connexion…</p></div>';
  try { await Promise.all([session(), lireLigne()]); } catch { acces = 'erreur'; msg = 'Impossible de joindre Supabase.'; }
  document.dispatchEvent(new Event('rendu')); rendre(); $<HTMLElement>('#pub input, #pub button')?.focus();
}
export const fermer = () => $('#pub').classList.remove('on');
export async function clicPublier(a: string, d: DOMStringMap): Promise<void> {
  msg = '';
  if (a === 'fermer') return fermer();
  if (a === 'sql') return copier(sql(), 'Code copié : colle-le dans Supabase.');
  if (a === 'reverif') return ouvrirPublier();
  if (a === 'sortir') { await sb!.auth.signOut(); return ouvrirPublier(); }
  if (a === 'reprendre') {
    const r = await sb!.from('contenus').select('id, donnees').eq('id', +d.v!).single();
    if (r.error) { msg = r.error.message; return rendre(); }
    remplacerTout(r.data.donnees, LIGNE.id || 0); fermer(); document.dispatchEvent(new Event('rendu')); return dire('Version reprise dans ton brouillon. Publie-la pour la remettre en ligne.');
  }
  if (a === 'envoyer') {
    const note = $<HTMLInputElement>('#pnote').value.trim(), c = nettoyer(D.donnees);
    envoi = true; rendre();
    const r = await sb!.from('contenus').insert({ donnees: c, note }).select('id').single(); envoi = false;
    if (r.error) { msg = `Publication refusée : ${r.error.message}`; return rendre(); }
    publieComme(c, r.data.id); dire('Publié. Recharge le jeu pour voir le résultat.'); return ouvrirPublier();
  }
  if (a === 'exporter') { const u = URL.createObjectURL(new Blob([JSON.stringify(D.donnees, null, 1)], { type: 'application/json' })), l = document.createElement('a'); l.href = u; l.download = 'dispatch-contenu.json'; l.click(); setTimeout(() => URL.revokeObjectURL(u), 1000); }
}
export async function formPublier(f: HTMLFormElement, creer: boolean) {
  const x = new FormData(f), id = { email: String(x.get('email')).trim(), password: String(x.get('mdp')) };
  const r = creer ? await sb!.auth.signUp(id) : await sb!.auth.signInWithPassword(id);
  if (r.error) { msg = /invalid login/i.test(r.error.message) ? 'E-mail ou mot de passe incorrect.' : /already/i.test(r.error.message) ? 'Ce compte existe déjà : connecte-toi.' : r.error.message; return rendre(); }
  await ouvrirPublier();
}
export async function importer(f: File) {
  try { const c = JSON.parse(await f.text()); if (c?.v !== 1) throw 0; remplacerTout(c, D.base); fermer(); document.dispatchEvent(new Event('rendu')); dire('Fichier remis dans ton brouillon.'); } catch { msg = 'Ce fichier n\'est pas une copie de sécurité de cette page.'; rendre(); }
}
