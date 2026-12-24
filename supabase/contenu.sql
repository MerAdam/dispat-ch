-- dispatCH : contenu du jeu publié depuis la page de gestion (/gestion/).
-- À coller une fois dans Supabase > SQL Editor, puis « Run ». Peut être relancé sans erreur.
--
-- 1. Crée d'abord ton compte dans le jeu (ou sur la page de gestion).
-- 2. Remplace TON-EMAIL tout en bas par l'e-mail de ce compte.
-- N'enregistre pas ton e-mail dans ce fichier : le dépôt est public.

-- Chaque publication ajoute une ligne : le jeu lit la dernière, les anciennes servent d'historique.
create table if not exists public.contenus (
  id bigint generated always as identity primary key,
  donnees jsonb not null check (jsonb_typeof(donnees) = 'object' and octet_length(donnees::text) < 3000000),
  note text not null default '' check (length(note) <= 300),
  cree timestamptz not null default now()
);
-- Comptes autorisés à publier. Cette table n'est ouverte à personne par l'API.
create table if not exists public.gestionnaires (
  id uuid primary key references auth.users (id) on delete cascade
);
alter table public.contenus enable row level security;
alter table public.gestionnaires enable row level security;
revoke all on table public.contenus, public.gestionnaires from anon, authenticated;

create or replace function public.est_gestionnaire() returns boolean
  language sql stable security definer set search_path = ''
  as $$ select exists (select 1 from public.gestionnaires where id = (select auth.uid())) $$;
revoke all on function public.est_gestionnaire() from public, anon;
grant execute on function public.est_gestionnaire() to authenticated;

-- Tout le monde lit le contenu (le jeu marche sans compte) ; seuls les gestionnaires en publient.
-- Personne ne peut modifier ni effacer une version déjà publiée.
grant usage on schema public to anon, authenticated;
grant select on table public.contenus to anon, authenticated;
grant insert (donnees, note) on table public.contenus to authenticated;
drop policy if exists "lire le contenu" on public.contenus;
drop policy if exists "publier le contenu" on public.contenus;
create policy "lire le contenu" on public.contenus for select to anon, authenticated using (true);
create policy "publier le contenu" on public.contenus for insert to authenticated with check ((select public.est_gestionnaire()));

-- Ton compte devient gestionnaire
do $$
declare
  courriel text := 'TON-EMAIL';
begin
  insert into public.gestionnaires (id) select id from auth.users where lower(email) = lower(trim(courriel)) on conflict do nothing;
  if not exists (select 1 from public.gestionnaires g join auth.users u on u.id = g.id where lower(u.email) = lower(trim(courriel))) then
    raise exception 'Aucun compte dispatCH avec l''e-mail « % ». Crée d''abord ton compte, puis relance.', courriel;
  end if;
end $$;
