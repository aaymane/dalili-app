-- Signaler et bloquer dans la communauté (01/12/2026). Exigé par Apple (règle 1.2) pour toute app où les gens publient :
-- signaler un contenu, bloquer son auteur. On réutilise ce que le mentorat a déjà :
-- 1. Les signalements vont dans `mentorat_reports`, que les fondateurs lisent déjà dans l'admin du site
--    (Signalements mentorat). Pour une publication ou un commentaire, on garde aussi une copie du texte :
--    l'auteur peut l'effacer après coup, l'équipe doit quand même pouvoir juger.
-- 2. Les blocages vont dans `mentorat_blocks` : un blocage vaut partout (mentorat et communauté), dans les deux sens.
--    Il se défait dans Profil › Personnes bloquées (my_blocks, unblock_user : inchangés).
-- 3. Les règles de lecture des publications et des commentaires écartent les auteurs bloqués ; commenter ou aimer
--    une publication devient impossible entre deux personnes bloquées (ces règles relisent la publication).

-- ───────────── 1. Signalements de contenus ─────────────
alter table public.mentorat_reports
  add column post_id uuid references public.posts (id) on delete set null,
  add column comment_id uuid references public.comments (id) on delete set null,
  add column content_excerpt text check (char_length(content_excerpt) <= 4000);
comment on column public.mentorat_reports.post_id is 'Publication signalée (ou celle du commentaire signalé), effacée si l''auteur la supprime.';
comment on column public.mentorat_reports.comment_id is 'Commentaire signalé, effacé si l''auteur le supprime.';
comment on column public.mentorat_reports.content_excerpt is 'Copie du texte signalé au moment du signalement, gardée même si l''auteur l''efface.';

-- Un motif de plus, propre aux contenus : choquant, haineux ou sexuel.
alter table public.mentorat_reports drop constraint mentorat_reports_reason_check;
alter table public.mentorat_reports add constraint mentorat_reports_reason_check
  check (reason in ('harcelement', 'argent', 'donnees', 'faux_profil', 'contenu', 'autre'));

create index mentorat_reports_post on public.mentorat_reports (post_id) where post_id is not null;
create index mentorat_reports_comment on public.mentorat_reports (comment_id) where comment_id is not null;

-- Signaler une publication (p_post_id) ou un commentaire (p_comment_id) que tu peux lire (membre du groupe).
-- La base retrouve elle-même l'auteur et le texte. Renvoie 'sent', ou 'already' si ton signalement précédent sur
-- cette personne est encore ouvert. Même limite que le mentorat : 10 signalements par jour.
create function public.report_content(p_reason text, p_comment text default null, p_post_id uuid default null, p_comment_id uuid default null)
returns text language plpgsql security definer set search_path = '' as $$
declare
  me uuid := auth.uid();
  v_author uuid;
  v_group uuid;
  v_body text;
  v_post uuid := p_post_id;
  v_comment text := nullif(trim(p_comment), '');
  n int;
begin
  if me is null then
    raise exception 'Connexion requise.' using errcode = 'insufficient_privilege';
  end if;
  if (select count(*) from public.mentorat_reports r where r.reporter_id = me and r.created_at > now() - interval '1 day') >= 10 then
    raise exception 'Tu as déjà envoyé beaucoup de signalements aujourd''hui. Écris-nous si c''est urgent.' using errcode = 'check_violation';
  end if;

  if p_comment_id is not null then
    select c.author_id, c.body, c.post_id, p.group_id into v_author, v_body, v_post, v_group
    from public.comments c join public.posts p on p.id = c.post_id
    where c.id = p_comment_id;
  elsif p_post_id is not null then
    select p.author_id, p.body, p.group_id into v_author, v_body, v_group from public.posts p where p.id = p_post_id;
  else
    raise exception 'Dis-nous ce que tu signales.' using errcode = 'check_violation';
  end if;
  if v_group is null or not public.is_member(v_group) then
    raise exception 'Non autorisé.' using errcode = 'insufficient_privilege';
  end if;
  if v_author = me then
    raise exception 'Tu ne peux pas te signaler toi-même.' using errcode = 'check_violation';
  end if;

  insert into public.mentorat_reports (reporter_id, reporter_role, reported_id, post_id, comment_id, content_excerpt, reason, comment)
  values (
    me,
    case when exists (select 1 from public.mentors m where m.user_id = me) then 'mentor' else 'student' end,
    v_author,
    v_post,
    p_comment_id,
    left(v_body, 4000),
    p_reason,
    v_comment
  )
  on conflict (reporter_id, coalesce(reported_id, mentor_id)) where status = 'open' do nothing;
  get diagnostics n = row_count;
  return case when n = 1 then 'sent' else 'already' end;
end $$;
revoke all on function public.report_content(text, text, uuid, uuid) from public, anon;
grant execute on function public.report_content(text, text, uuid, uuid) to authenticated;

-- ───────────── 2. Bloquer l'auteur ─────────────
-- Depuis une publication ou un commentaire que tu peux lire. Comme pour le mentorat : la personne n'est pas
-- prévenue, et les demandes d'appel en cours entre vous deux sont annulées (le garde note qui annule).
create function public.block_author(p_post_id uuid default null, p_comment_id uuid default null)
returns void language plpgsql security definer set search_path = '' as $$
declare
  me uuid := auth.uid();
  v_author uuid;
  v_group uuid;
begin
  if me is null then
    raise exception 'Connexion requise.' using errcode = 'insufficient_privilege';
  end if;

  if p_comment_id is not null then
    select c.author_id, p.group_id into v_author, v_group
    from public.comments c join public.posts p on p.id = c.post_id
    where c.id = p_comment_id;
  elsif p_post_id is not null then
    select p.author_id, p.group_id into v_author, v_group from public.posts p where p.id = p_post_id;
  else
    raise exception 'Dis-nous qui tu bloques.' using errcode = 'check_violation';
  end if;
  if v_group is null or not public.is_member(v_group) then
    raise exception 'Non autorisé.' using errcode = 'insufficient_privilege';
  end if;
  if v_author is null then
    raise exception 'Cette personne ne peut pas être bloquée : signale-la plutôt à l''équipe.' using errcode = 'check_violation';
  end if;
  if v_author = me then
    raise exception 'Tu ne peux pas te bloquer toi-même.' using errcode = 'check_violation';
  end if;

  insert into public.mentorat_blocks (blocker_id, blocked_id) values (me, v_author) on conflict do nothing;

  update public.bookings b set status = 'cancelled'
  where b.status in ('pending', 'confirmed')
    and exists (
      select 1 from public.mentors m
      where m.id = b.mentor_id
        and ((b.student_id = me and m.user_id = v_author) or (b.student_id = v_author and m.user_id = me))
    );
end $$;
revoke all on function public.block_author(uuid, uuid) from public, anon;
grant execute on function public.block_author(uuid, uuid) to authenticated;

-- ───────────── 3. Ce qu'un blocage cache ─────────────
-- Publications : celles d'une personne bloquée (ou qui t'a bloqué) disparaissent du fil, des deux côtés.
-- Les commentaires et les cœurs relisent la publication : sur une publication cachée, on ne peut plus ni commenter
-- ni aimer, et ses commentaires disparaissent aussi.
drop policy "posts : lisibles par les membres" on public.posts;
create policy "posts : lisibles par les membres, sauf blocage" on public.posts for select to authenticated
  using (public.is_member(group_id) and not public.blocked_with(author_id));

-- Commentaires : ceux d'une personne bloquée disparaissent, même sous la publication de quelqu'un d'autre.
drop policy "commentaires : lisibles par les membres" on public.comments;
create policy "commentaires : lisibles par les membres, sauf blocage" on public.comments for select to authenticated
  using (not public.blocked_with(author_id) and exists (select 1 from public.posts p where p.id = post_id and public.is_member(p.group_id)));
