-- dispatCH : table des progressions (à coller dans Supabase > SQL Editor, puis « Run »).
-- Peut être relancé sans erreur.
create table if not exists public.profils (
  id uuid primary key references auth.users (id) on delete cascade,
  banque integer not null default 0,
  moyens jsonb not null default '{}'::jsonb,
  maj timestamptz not null default now()
);
alter table public.profils enable row level security;

-- Depuis 2026, Supabase n'ouvre plus les nouvelles tables à l'API : on autorise les joueurs connectés
grant usage on schema public to authenticated;
grant select, insert, update on table public.profils to authenticated;

-- Chaque joueur ne voit et ne modifie que sa propre ligne
drop policy if exists "lire sa progression" on public.profils;
drop policy if exists "créer sa progression" on public.profils;
drop policy if exists "modifier sa progression" on public.profils;
create policy "lire sa progression" on public.profils for select to authenticated using ((select auth.uid()) = id);
create policy "créer sa progression" on public.profils for insert to authenticated with check ((select auth.uid()) = id);
create policy "modifier sa progression" on public.profils for update to authenticated using ((select auth.uid()) = id) with check ((select auth.uid()) = id);
