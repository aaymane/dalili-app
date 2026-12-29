-- Groupes « sur demande » (29/12/2026). Constat : un groupe `private` ne l'était pas. Tout compte pouvait s'ajouter
-- lui-même à `group_members`, puis lire les publications, et la liste des membres se lisait sans être membre.
-- Désormais, dans un groupe `private` : l'étudiant demande, le mentor qui a créé le groupe accepte ou refuse.
-- Le groupe reste visible (nom, ville, description, nombre de membres) : il faut bien pouvoir le trouver.
-- Les membres actuels gardent leur place. Les groupes `public` ne changent pas.

-- ───────────── 1. Les demandes ─────────────
create table public.group_requests (
  id uuid primary key default gen_random_uuid(),
  group_id uuid not null references public.groups (id) on delete cascade,
  user_id uuid not null references auth.users (id) on delete cascade,
  status text not null default 'pending' check (status in ('pending', 'refused')),
  created_at timestamptz not null default now(),
  answered_at timestamptz,
  unique (group_id, user_id)
);
comment on table public.group_requests is 'Demandes pour entrer dans un groupe sur demande. Une demande acceptée devient une ligne de group_members et disparaît d''ici.';
create index group_requests_user_idx on public.group_requests (user_id, created_at);
alter table public.group_requests enable row level security;
-- L'étudiant lit les siennes et retire celle qui attend. Tout le reste passe par les fonctions ci-dessous.
revoke all on public.group_requests from anon, authenticated;
grant select, delete on public.group_requests to authenticated;
create policy "demandes : chacun lit les siennes" on public.group_requests for select to authenticated
  using (user_id = (select auth.uid()));
create policy "demandes : chacun retire la sienne tant qu'elle attend" on public.group_requests for delete to authenticated
  using (user_id = (select auth.uid()) and status = 'pending');

-- ───────────── 2. Entrer et voir les membres ─────────────
-- S'ajouter soi-même : seulement dans un groupe public, ou dans le groupe que l'on a créé.
drop policy "membres : rejoindre" on public.group_members;
create policy "membres : rejoindre un groupe ouvert, ou le sien" on public.group_members for insert to authenticated
  with check (
    user_id = (select auth.uid())
    and exists (select 1 from public.groups g where g.id = group_id and (g.privacy = 'public' or g.created_by = (select auth.uid())))
  );

-- La liste des membres d'un groupe sur demande : pour ses membres et son créateur.
drop policy "membres : visibles par les connectés" on public.group_members;
create policy "membres : visibles, sauf groupe sur demande" on public.group_members for select to authenticated
  using (
    user_id = (select auth.uid())
    or public.is_member(group_id)
    or exists (select 1 from public.groups g where g.id = group_id and (g.privacy = 'public' or g.created_by = (select auth.uid())))
  );

-- Celui qui crée un groupe en fait partie tout de suite : avant, il devait rejoindre son propre groupe.
create function public.group_creator_joins()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if new.created_by is not null then
    insert into public.group_members (group_id, user_id) values (new.id, new.created_by) on conflict do nothing;
  end if;
  return null;
end $$;
revoke all on function public.group_creator_joins() from public, anon, authenticated;
create trigger groups_creator_joins after insert on public.groups for each row execute function public.group_creator_joins();

-- Une fois membre (accepté, ou groupe devenu public), la demande n'a plus de raison d'être.
create function public.group_request_done()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  delete from public.group_requests where group_id = new.group_id and user_id = new.user_id;
  return null;
end $$;
revoke all on function public.group_request_done() from public, anon, authenticated;
create trigger group_members_request_done after insert on public.group_members for each row execute function public.group_request_done();

-- ───────────── 3. Demander ─────────────
-- Renvoie 'pending' ou 'refused'. Après un refus, on peut redemander au bout de 30 jours. 20 demandes par jour au plus.
create function public.ask_to_join(p_group uuid)
returns text language plpgsql security definer set search_path = '' as $$
declare
  me uuid := auth.uid();
  v_status text;
begin
  if me is null then
    raise exception 'Connexion requise.' using errcode = 'insufficient_privilege';
  end if;
  if not exists (select 1 from public.groups g where g.id = p_group and g.privacy = 'private' and g.created_by is not null) then
    raise exception 'Ce groupe ne reçoit pas de demande.' using errcode = 'check_violation';
  end if;
  if public.is_member(p_group) then
    raise exception 'Tu fais déjà partie de ce groupe.' using errcode = 'check_violation';
  end if;
  if (select count(*) from public.group_requests r where r.user_id = me and r.created_at > now() - interval '1 day') >= 20 then
    raise exception 'Tu as déjà envoyé beaucoup de demandes aujourd''hui. Réessaie demain.' using errcode = 'check_violation';
  end if;
  insert into public.group_requests (group_id, user_id) values (p_group, me)
  on conflict (group_id, user_id) do update set status = 'pending', created_at = now(), answered_at = null
    where group_requests.status = 'refused' and group_requests.answered_at < now() - interval '30 days';
  select r.status into v_status from public.group_requests r where r.group_id = p_group and r.user_id = me;
  return v_status;
end $$;
revoke all on function public.ask_to_join(uuid) from public, anon;
grant execute on function public.ask_to_join(uuid) to authenticated;

-- ───────────── 4. Répondre ─────────────
-- Les demandes en attente sur les groupes que tu as créés. Le strict nécessaire pour décider, et l'app le dit à
-- l'étudiant avant l'envoi : « Prénom N. », son pays et sa ville d'arrivée. Jamais son identifiant.
-- Une personne bloquée (dans un sens ou dans l'autre) n'apparaît pas, et n'est pas prévenue.
create function public.group_requests_to_answer()
returns table (id uuid, group_id uuid, name text, country text, city text, created_at timestamptz)
language sql stable security definer set search_path = '' as $$
  select r.id, r.group_id,
    nullif(trim(p.first_name), '') || coalesce(' ' || upper(left(nullif(trim(p.last_name), ''), 1)) || '.', ''),
    p.country, p.destination_city, r.created_at
  from public.group_requests r
  join public.groups g on g.id = r.group_id and g.created_by = auth.uid()
  left join public.profiles p on p.id = r.user_id
  where r.status = 'pending' and not public.blocked_with(r.user_id)
  order by r.created_at
  limit 200;
$$;
revoke all on function public.group_requests_to_answer() from public, anon;
grant execute on function public.group_requests_to_answer() to authenticated;

-- Accepter ou refuser : seulement le créateur du groupe. Renvoie false si la demande n'existe plus (retirée, déjà
-- traitée), avec la même réponse pour une demande qui n'est pas à toi.
create function public.answer_group_request(p_request uuid, p_accept boolean)
returns boolean language plpgsql security definer set search_path = '' as $$
declare
  r record;
begin
  if auth.uid() is null or p_accept is null then
    raise exception 'Non autorisé.' using errcode = 'insufficient_privilege';
  end if;
  select q.group_id, q.user_id into r
  from public.group_requests q join public.groups g on g.id = q.group_id
  where q.id = p_request and q.status = 'pending' and g.created_by = auth.uid() and not public.blocked_with(q.user_id)
  for update of q;
  if not found then
    return false;
  end if;
  if p_accept then
    insert into public.group_members (group_id, user_id) values (r.group_id, r.user_id) on conflict do nothing;
  else
    update public.group_requests set status = 'refused', answered_at = now() where id = p_request;
  end if;
  return true;
end $$;
revoke all on function public.answer_group_request(uuid, boolean) from public, anon;
grant execute on function public.answer_group_request(uuid, boolean) to authenticated;
