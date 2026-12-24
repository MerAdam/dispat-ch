// Comptes joueurs (Supabase, offre gratuite). Ces deux valeurs sont publiques par conception :
// la clé « publishable » ne donne accès qu'à ce que les règles de sécurité (RLS) autorisent.
// Tant qu'elles sont vides, le jeu marche sans compte (sauvegarde dans le navigateur).
export const SUPABASE_URL = 'https://hypfxkjyigmjhavnbbbk.supabase.co';
export const SUPABASE_CLE = 'sb_publishable_ssqbZBmyPKhG_dM9oVPwuw_drMOYg2U';
/** Connexions externes activées dans Supabase (Authentication > Sign In / Providers), ex. ['google', 'discord']. */
export const FOURNISSEURS: ('google' | 'discord' | 'apple')[] = [];
