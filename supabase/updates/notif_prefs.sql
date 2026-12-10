-- Préférences de notifications (par membre). Par défaut TOUT est activé.
-- Ajout uniquement : l'ancienne version de l'app continue de fonctionner.
-- Catégories : requests (demandes des enfants, pour les adultes), decisions (réponses aux demandes de l'enfant,
-- points ajoutés), pots (cagnottes), planning (une tâche est ajoutée au planning).

create table if not exists public.notif_prefs (
  member_id uuid primary key references public.members(id) on delete cascade,
  prefs jsonb not null default '{}'::jsonb,
  updated_at timestamptz not null default now()
);
alter table public.notif_prefs enable row level security;
-- Pas de règle d'accès directe : tout passe par les fonctions ci-dessous.

create or replace function public.notif_category(p_tag text) returns text
language sql immutable as $$
  select case
    when p_tag like 'req-%' or p_tag like 'rwd-%' then 'requests'
    when p_tag like 'dec-%' or p_tag like 'pts-%' or p_tag like 'rdec-%' then 'decisions'
    when p_tag like 'pot%' then 'pots'
    when p_tag like 'ev-%' then 'planning'
    else 'other' end
$$;

create or replace function public.get_notif_prefs() returns jsonb
language sql stable security definer set search_path = public as $$
  select coalesce((select prefs from public.notif_prefs where member_id = public.my_member_id()), '{}'::jsonb)
$$;

create or replace function public.set_notif_pref(p_key text, p_on boolean) returns void
language plpgsql security definer set search_path = public as $$
declare me uuid := public.my_member_id();
begin
  if me is null then raise exception 'Rejoins d''abord une famille.'; end if;
  if p_key not in ('requests','decisions','pots','planning') then raise exception 'Réglage inconnu.'; end if;
  insert into public.notif_prefs(member_id, prefs) values (me, jsonb_build_object(p_key, coalesce(p_on, true)))
  on conflict (member_id) do update
    set prefs = public.notif_prefs.prefs || jsonb_build_object(p_key, coalesce(p_on, true)), updated_at = now();
end $$;

-- Retire de la liste les personnes qui ont désactivé cette catégorie. En cas d'erreur : on n'enlève personne.
create or replace function public.notif_filter(p_ids uuid[], p_tag text) returns uuid[]
language plpgsql stable security definer set search_path = public as $$
declare v_cat text := public.notif_category(p_tag);
begin
  return coalesce((select array_agg(x) from unnest(p_ids) x
    where not exists (select 1 from public.notif_prefs np where np.member_id = x and np.prefs ->> v_cat = 'false')), '{}'::uuid[]);
exception when others then
  return p_ids;
end $$;

-- push_send filtre maintenant les destinataires selon leurs préférences (début de la fonction) :
--   p_member_ids := public.notif_filter(p_member_ids, p_tag);
