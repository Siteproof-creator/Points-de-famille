-- Pénalités : raisons types pour retirer des points (ajout seulement, rien n'est modifié ni supprimé).
create table if not exists public.penalties (
  id uuid primary key default gen_random_uuid(),
  family_id uuid not null references public.families(id) on delete cascade,
  label text not null check (char_length(btrim(label)) between 1 and 60),
  points int not null check (points between 1 and 1000),
  created_at timestamptz not null default now()
);
create index if not exists penalties_family_id_idx on public.penalties (family_id);
alter table public.penalties enable row level security;
drop policy if exists penalties_select on public.penalties;
drop policy if exists penalties_insert on public.penalties;
drop policy if exists penalties_update on public.penalties;
drop policy if exists penalties_delete on public.penalties;
create policy penalties_select on public.penalties for select to authenticated using (family_id = public.my_family_id());
create policy penalties_insert on public.penalties for insert to authenticated
  with check (family_id = public.my_family_id() and public.i_am_adult());
create policy penalties_update on public.penalties for update to authenticated
  using (family_id = public.my_family_id() and public.i_am_adult())
  with check (family_id = public.my_family_id() and public.i_am_adult());
create policy penalties_delete on public.penalties for delete to authenticated
  using (family_id = public.my_family_id() and public.i_am_adult());
do $$ begin
  alter publication supabase_realtime add table public.penalties;
exception when duplicate_object then null; end $$;
