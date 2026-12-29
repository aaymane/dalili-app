-- Alertes des groupes sur demande (29/12/2026) : le mentor apprend qu'on demande à entrer, l'étudiant qu'il est accepté.
-- Un refus ne fait sonner personne : il se lit dans l'app. Fonction à part : `notify_webhook`, qui sert aux alertes
-- existantes (appels, messages, cœurs, commentaires), n'est pas modifiée.

-- 1. Le journal des alertes connaît ces deux événements (les neuf autres ne changent pas).
alter table public.notification_events drop constraint notification_events_event_check;
alter table public.notification_events add constraint notification_events_event_check
  check (event in ('booking_created', 'booking_confirmed', 'booking_declined', 'booking_cancelled', 'mentor_validated',
                   'message_created', 'call_started', 'post_liked', 'comment_created',
                   'group_request_created', 'group_request_accepted'));

-- 2. La base prévient le site : le groupe et l'étudiant concerné, ni nom ni texte. Le site relit tout avant d'alerter.
--    Une erreur ici ne bloque JAMAIS une demande ni une réponse.
create function public.notify_group_request()
returns trigger language plpgsql security definer set search_path = '' as $$
declare
  v_event text;
  v_group uuid;
  v_user uuid;
  v_url text;
  v_secret text;
begin
  if tg_op = 'DELETE' then
    -- Une demande qui disparaît : acceptée si la personne est maintenant membre et que ce n'est pas elle qui agit
    -- (sinon : demande retirée, groupe devenu ouvert, compte supprimé).
    if old.status = 'pending' and auth.uid() is distinct from old.user_id
      and exists (select 1 from public.group_members m where m.group_id = old.group_id and m.user_id = old.user_id) then
      v_event := 'group_request_accepted';
      v_group := old.group_id;
      v_user := old.user_id;
    end if;
  elsif new.status = 'pending' and (tg_op = 'INSERT' or old.status is distinct from new.status) then
    v_event := 'group_request_created';
    v_group := new.group_id;
    v_user := new.user_id;
  end if;
  if v_event is null then
    return null;
  end if;

  begin
    select decrypted_secret into v_url from vault.decrypted_secrets where name = 'notify_webhook_url';
    select decrypted_secret into v_secret from vault.decrypted_secrets where name = 'notify_webhook_secret';
    if v_url is null or v_secret is null then
      return null;
    end if;
    perform net.http_post(
      url := v_url,
      body := jsonb_build_object('event', v_event, 'id', v_group, 'by', v_user),
      headers := jsonb_build_object('Content-Type', 'application/json', 'x-webhook-secret', v_secret),
      timeout_milliseconds := 5000
    );
  exception when others then
    raise warning 'notify_group_request (%, %) : %', v_event, v_group, sqlerrm;
  end;
  return null;
end $$;
revoke all on function public.notify_group_request() from public, anon, authenticated;

create trigger group_requests_notify after insert or update of status or delete on public.group_requests
  for each row execute function public.notify_group_request();
