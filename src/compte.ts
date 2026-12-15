// Comptes joueurs : connexion par e-mail + mot de passe (Supabase), la banque et les moyens suivent le joueur.
// Sans configuration (config.ts vide), rien n'est chargé et le jeu reste en sauvegarde locale.
import type { SupabaseClient } from '@supabase/supabase-js';
import { SUPABASE_URL, SUPABASE_CLE, FOURNISSEURS } from './config';
export { FOURNISSEURS };
import { SAVE, surSauver, remplacer, valeur, type Sauvegarde } from './sauvegarde';

export const COMPTE = { actif: !!(SUPABASE_URL && SUPABASE_CLE), email: '' as string, id: '', pret: false, msg: '' };
let sb: SupabaseClient | null = null;
let changement: () => void = () => {};
const LIE = 'dispatch.lie';

/** Démarre le module (chargé seulement si les clés sont renseignées). */
export async function initCompte(onChange: () => void) {
  changement = onChange;
  if (!COMPTE.actif) return;
  const { createClient } = await import('@supabase/supabase-js');
  sb = createClient(SUPABASE_URL, SUPABASE_CLE);
  const { data } = await sb.auth.getSession();
  if (data.session) await ouvrir(data.session.user.id, data.session.user.email || '');
  COMPTE.pret = true; changement();
  let attente: ReturnType<typeof setTimeout> | undefined;
  surSauver.f = () => { if (!COMPTE.id) return; clearTimeout(attente); attente = setTimeout(envoyer, 800); };
}
/** Charge la progression du compte ; à la première liaison de ce navigateur, garde la meilleure des deux. */
async function ouvrir(id: string, email: string) {
  COMPTE.id = id; COMPTE.email = email;
  const { data, error } = await sb!.from('profils').select('banque, moyens').eq('id', id).maybeSingle();
  if (error) { console.warn('Supabase', error); COMPTE.msg = /PGRST205|42P01|does not exist|schema cache/.test(error.code + error.message) ? "La table des sauvegardes n'existe pas encore : lance le SQL dans Supabase (SQL Editor)." : `Impossible de lire ta sauvegarde en ligne (${error.code || ''} ${error.message}).`; return; }
  const local: Sauvegarde = JSON.parse(JSON.stringify(SAVE));
  const lie = localStorage.getItem(LIE) === id;
  if (data && (lie || valeur(data as Sauvegarde) >= valeur(local))) remplacer(data as Sauvegarde);
  else await envoyer();
  localStorage.setItem(LIE, id);
}
async function envoyer() {
  if (!sb || !COMPTE.id) return;
  const { error } = await sb.from('profils').upsert({ id: COMPTE.id, banque: SAVE.banque, moyens: SAVE.moyens, maj: new Date().toISOString() });
  if (error) { console.warn('Supabase', error); COMPTE.msg = `Sauvegarde en ligne impossible (${error.code || ''} ${error.message}).`; changement(); }
}
const FR: [RegExp, string][] = [
  [/invalid login/i, 'E-mail ou mot de passe incorrect.'], [/already registered|already exists/i, 'Un compte existe déjà avec cet e-mail : connecte-toi.'],
  [/at least 6|password should be/i, 'Le mot de passe doit faire au moins 6 caractères.'], [/invalid.*email|email.*invalid/i, "Cette adresse e-mail n'est pas valide."],
  [/not confirmed/i, "Confirme d'abord ton e-mail (regarde ta boîte de réception)."], [/rate limit|too many/i, 'Trop de tentatives, réessaie dans quelques minutes.'],
];
const fr = (m: string) => FR.find(([r]) => r.test(m))?.[1] || 'Erreur : ' + m;
export async function connecter(email: string, mdp: string, creer: boolean) {
  if (!sb) return;
  COMPTE.msg = '';
  const r = creer ? await sb.auth.signUp({ email, password: mdp }) : await sb.auth.signInWithPassword({ email, password: mdp });
  if (r.error) { COMPTE.msg = fr(r.error.message); changement(); return; }
  if (!r.data.session) { COMPTE.msg = 'Compte créé. Confirme ton e-mail puis connecte-toi.'; changement(); return; }
  await ouvrir(r.data.session.user.id, r.data.session.user.email || email);
  COMPTE.msg = creer ? 'Compte créé, ta progression est sauvegardée en ligne.' : '';
  changement();
}
/** Connexion par Google, Discord ou Apple : on part sur leur page puis on revient ici, déjà connecté. */
export async function connecterAvec(f: (typeof FOURNISSEURS)[number]) {
  if (!sb) return;
  const { error } = await sb.auth.signInWithOAuth({ provider: f, options: { redirectTo: location.origin + location.pathname } });
  if (error) { COMPTE.msg = fr(error.message); changement(); }
}
export async function deconnecter() {
  if (!sb) return;
  await envoyer();
  await sb.auth.signOut();
  COMPTE.id = ''; COMPTE.email = ''; COMPTE.msg = '';
  localStorage.removeItem(LIE);
  remplacer({});
  changement();
}
