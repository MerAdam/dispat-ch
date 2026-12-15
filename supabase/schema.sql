-- dispatCH : table des progressions (à coller dans Supabase > SQL Editor, puis « Run »)
create table if not exists public.profils (
  id uuid primary key references auth.users (id) on delete cascade,
  banque integer not null default 0,
  moyens jsonb not null default '{}'::jsonb,
  maj timestamptz not null default now()
);
alter table public.profils enable row level security;
-- Chaque joueur ne voit et ne modifie que sa propre ligne
create policy "lire sa progression" on public.profils for select to authenticated using ((select auth.uid()) = id);
create policy "créer sa progression" on public.profils for insert to authenticated with check ((select auth.uid()) = id);
create policy "modifier sa progression" on public.profils for update to authenticated using ((select auth.uid()) = id) with check ((select auth.uid()) = id);
