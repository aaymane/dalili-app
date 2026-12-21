-- Le carnet du mentor (22/12/2026) : ses notes privées sur les étudiants qu'il accompagne, ses choses à faire et ses
-- réponses prêtes. Une ligne par mentor. Lui seul la lit : ni l'étudiant, ni un autre mentor. Effacée avec le compte.

create table public.mentor_notebook (
  user_id uuid primary key default auth.uid() references auth.users (id) on delete cascade,
  data jsonb not null default '{}'::jsonb,
  updated_at timestamptz not null default now(),
  constraint mentor_notebook_object check (jsonb_typeof(data) = 'object'),
  constraint mentor_notebook_size check (octet_length(data::text) <= 200000)
);
alter table public.mentor_notebook enable row level security;
revoke all on public.mentor_notebook from anon, authenticated;
grant select, delete on public.mentor_notebook to authenticated;
grant insert (user_id, data, updated_at), update (data, updated_at) on public.mentor_notebook to authenticated;

create policy "carnet : le mentor lit le sien" on public.mentor_notebook for select to authenticated
  using (user_id = (select auth.uid()));
create policy "carnet : le mentor crée le sien" on public.mentor_notebook for insert to authenticated
  with check (user_id = (select auth.uid()) and exists (select 1 from public.mentors m where m.user_id = (select auth.uid())));
create policy "carnet : le mentor modifie le sien" on public.mentor_notebook for update to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
create policy "carnet : le mentor efface le sien" on public.mentor_notebook for delete to authenticated
  using (user_id = (select auth.uid()));

-- Quelle demande vient du même étudiant ? Une clé stable et opaque par couple mentor-étudiant : deux « Amine D. » ne
-- partagent jamais la même page de notes, et l'identifiant du compte de l'étudiant n'est jamais donné.
create function public.mentor_student_keys()
returns table (booking_id uuid, student_key text) language sql stable security definer set search_path = '' as $$
  select b.id, md5(m.id::text || ':' || b.student_id::text)
  from public.bookings b join public.mentors m on m.id = b.mentor_id
  where m.user_id = auth.uid();
$$;
revoke all on function public.mentor_student_keys() from public, anon;
grant execute on function public.mentor_student_keys() to authenticated;
