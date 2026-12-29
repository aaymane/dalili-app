-- Tests de sécurité, rejoués après chaque migration (scripts/test-migrations.sh).
-- Chaque échec lève une exception : psql s'arrête (ON_ERROR_STOP) et le script échoue.

create schema tests;
grant usage on schema tests to anon, authenticated, service_role;

create function tests.must_fail(label text, q text) returns void language plpgsql as $$
begin
  execute q;
  raise exception 'ÉCHEC — aurait dû être refusé : %', label;
exception
  when raise_exception then raise;
  when others then raise notice 'ok  refusé : % (%)', label, sqlerrm;
end $$;

create function tests.must_count(label text, q text, expected bigint) returns void language plpgsql as $$
declare n bigint;
begin
  execute format('select count(*) from (%s) t', q) into n;
  if n <> expected then raise exception 'ÉCHEC — % : % ligne(s), % attendue(s)', label, n, expected; end if;
  raise notice 'ok  % (% ligne(s))', label, n;
end $$;
grant execute on all functions in schema tests to anon, authenticated, service_role;

-- Quatre comptes : A (Aymen) et B, plus C et D pour les fiches mentor.
insert into auth.users (id, email, email_confirmed_at) values
  ('00000000-0000-0000-0000-00000000000a', 'a@test.local', now()),
  ('00000000-0000-0000-0000-00000000000b', 'b@test.local', now()),
  ('00000000-0000-0000-0000-00000000000c', 'c@test.local', now()),
  ('00000000-0000-0000-0000-00000000000d', 'd@test.local', now());
insert into public.groups (id, name, city) values ('00000000-0000-0000-0000-0000000000c1', 'Groupe test', 'Paris')
  on conflict do nothing;

-- ───────────── anon (clé publique, sans compte) ─────────────
begin;
set local role anon;
select tests.must_count('anon ne lit pas la waitlist', 'select * from public.waitlist', 0);
select tests.must_count('anon : waitlist_stats vide', 'select * from public.waitlist_stats where total > 0', 0);
select tests.must_fail('anon insère dans la waitlist', $q$insert into public.waitlist (email) values ('pirate@x.fr')$q$);
select tests.must_fail('anon vide la waitlist (TRUNCATE)', 'truncate public.waitlist');
select tests.must_count('anon ne lit pas le journal', 'select * from public.assistant_queries', 0);
select tests.must_count('anon ne lit pas les extraits', 'select * from public.content_chunks', 0);
select tests.must_fail('anon lit les quotas', 'select * from public.assistant_usage');
select tests.must_fail('anon lit les retours', 'select * from public.assistant_feedback');
select tests.must_fail('anon consomme un quota', $q$select public.assistant_consume('00000000-0000-0000-0000-00000000000a', 30)$q$);
select tests.must_fail('anon lit les profils', 'select * from public.profiles');
select tests.must_fail('anon lit les mentors', 'select * from public.mentors');
select tests.must_fail('anon lit les posts', 'select * from public.posts_with_author');
select tests.must_fail('anon appelle display_name', $q$select public.display_name('00000000-0000-0000-0000-00000000000a')$q$);
select tests.must_fail('anon appelle is_member', $q$select public.is_member('00000000-0000-0000-0000-0000000000c1')$q$);
select tests.must_fail('anon appelle handle_new_user', 'select public.handle_new_user()');
select tests.must_fail('anon appelle bump_count', 'select public.bump_count()');
rollback;

-- ───────────── fonctions privées : droits d'exécution ─────────────
select tests.must_count('anon n''exécute aucune des 4 fonctions',
  $q$select 1 from unnest(array['public.display_name(uuid)', 'public.is_member(uuid)', 'public.handle_new_user()', 'public.bump_count()']) f
     where has_function_privilege('anon', f, 'execute')$q$, 0);
select tests.must_count('connecté : handle_new_user et bump_count non exécutables',
  $q$select 1 from unnest(array['public.handle_new_user()', 'public.bump_count()']) f
     where has_function_privilege('authenticated', f, 'execute')$q$, 0);

-- ───────────── compte A connecté ─────────────
begin;
set local role authenticated;
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-00000000000a","email":"a@test.local","role":"authenticated"}';
select tests.must_count('A ne lit pas la waitlist', 'select * from public.waitlist', 0);
select tests.must_fail('A insère dans la waitlist', $q$insert into public.waitlist (email) values ('b@test.local')$q$);
select tests.must_fail('A vide la waitlist (TRUNCATE)', 'truncate public.waitlist');
select tests.must_count('A ne lit pas le journal', 'select * from public.assistant_queries', 0);
select tests.must_fail('A lit les quotas', 'select * from public.assistant_usage');
select tests.must_fail('A s''offre du quota', $q$select public.assistant_consume('00000000-0000-0000-0000-00000000000a', 9999)$q$);
select tests.must_fail('A écrit un retour', $q$insert into public.assistant_feedback (query_id, reason) select id, 'faux' from public.assistant_queries limit 1$q$);
select tests.must_count('A voit son profil (créé à l''inscription)', 'select * from public.profiles', 1);
select tests.must_count('A ne voit pas le profil de B', $q$select * from public.profiles where id = '00000000-0000-0000-0000-00000000000b'$q$, 0);
select tests.must_fail('A coche une étape pour B', $q$insert into public.step_progress (user_id, step_id) values ('00000000-0000-0000-0000-00000000000b', 'visa')$q$);
select tests.must_fail('A se donne une note de mentor', $q$insert into public.mentors (user_id, first_name, last_name, city, rating) values (auth.uid(), 'A', 'A', 'Paris', 5)$q$);
select tests.must_fail('A s''affiche tout seul comme mentor', $q$insert into public.mentors (user_id, first_name, last_name, city, is_active) values (auth.uid(), 'A', 'A', 'Paris', true)$q$);
select tests.must_fail('A envoie une fiche sans avoir accepté la charte', $q$insert into public.mentors (user_id, first_name, last_name, city) values (auth.uid(), 'A', 'A', 'Paris')$q$);
select tests.must_fail('A, 17 ans, accepte la charte', $q$select public.accept_mentor_charter(extract(year from now())::int - 17, public.mentor_charter_version())$q$);
select tests.must_fail('A accepte une ancienne charte', $q$select public.accept_mentor_charter(1999, '2020-01-01')$q$);
select tests.must_fail('A écrit sa ligne de confiance à la main', $q$insert into public.mentor_trust (user_id, birth_year, charter_version) values (auth.uid(), 1999, public.mentor_charter_version())$q$);
select public.accept_mentor_charter(1999, public.mentor_charter_version());
select tests.must_count('A voit sa charte acceptée', 'select * from public.mentor_trust where birth_year = 1999 and verified_at is null', 1);
select tests.must_fail('A se déclare vérifié', $q$update public.mentor_trust set verified_at = now(), verified_proof = 'linkedin', verified_by = 'Moi' where user_id = auth.uid()$q$);
select tests.must_fail('A change son année de naissance à la main', 'update public.mentor_trust set birth_year = 1990 where user_id = auth.uid()');
select public.accept_mentor_charter(1985, public.mentor_charter_version());
select tests.must_count('réaccepter la charte ne change pas l''année notée', 'select * from public.mentor_trust where birth_year = 1999', 1);
-- Candidature mentor (30/10) : pas de fiche tant que A n'est pas en France avec ses deux documents.
select tests.must_fail('A, pas encore en France, envoie une fiche', $q$insert into public.mentors (user_id, first_name, last_name, city) values (auth.uid(), 'A', 'A', 'Paris')$q$);
update public.profiles set situation = 'in_france' where id = auth.uid();
select tests.must_fail('A, en France, envoie une fiche sans documents', $q$insert into public.mentors (user_id, first_name, last_name, city) values (auth.uid(), 'A', 'A', 'Paris')$q$);
insert into storage.objects (bucket_id, name) values ('mentor-documents', '00000000-0000-0000-0000-00000000000a/sejour1.jpg');
insert into public.mentor_documents (kind, path) values ('titre_sejour', '00000000-0000-0000-0000-00000000000a/sejour1.jpg');
select tests.must_fail('A envoie une fiche avec un seul document', $q$insert into public.mentors (user_id, first_name, last_name, city) values (auth.uid(), 'A', 'A', 'Paris')$q$);
select tests.must_fail('A note un document dans le dossier de B',
  $q$insert into public.mentor_documents (kind, path) values ('certificat_scolarite', '00000000-0000-0000-0000-00000000000b/scol001.jpg')$q$);
select tests.must_fail('A dépose un document dans le dossier de B',
  $q$insert into storage.objects (bucket_id, name) values ('mentor-documents', '00000000-0000-0000-0000-00000000000b/faux01.jpg')$q$);
select tests.must_fail('A se marque refusé·e ou non refusé·e à la main', 'update public.mentor_trust set rejected_at = null where user_id = auth.uid()');
insert into storage.objects (bucket_id, name) values ('mentor-documents', '00000000-0000-0000-0000-00000000000a/scol001.jpg');
insert into public.mentor_documents (kind, path) values ('certificat_scolarite', '00000000-0000-0000-0000-00000000000a/scol001.jpg');
insert into public.mentors (user_id, first_name, last_name, city) values (auth.uid(), 'A', 'A', 'Paris');
select tests.must_count('A voit sa fiche mentor en attente', 'select * from public.mentors where not is_active', 1);
select tests.must_fail('A gonfle le nombre de membres', 'update public.groups set members_count = 9999');
select tests.must_fail('A publie dans un groupe sans en être membre', $q$insert into public.posts (group_id, body) select id, 'spam' from public.groups where id = '00000000-0000-0000-0000-0000000000c1'$q$);
insert into public.group_members (group_id) select id from public.groups where id = '00000000-0000-0000-0000-0000000000c1';
select tests.must_count('le compteur suit l''adhésion', $q$select * from public.groups where id = '00000000-0000-0000-0000-0000000000c1' and members_count = 1$q$, 1);
insert into public.posts (group_id, body) select id, 'Salut !' from public.groups where id = '00000000-0000-0000-0000-0000000000c1';
select tests.must_count('A lit le fil de son groupe', 'select * from public.posts_with_author', 1);
rollback;

-- ───────────── compte B : ne voit pas la fiche mentor en attente de A ─────────────
begin;
set local role authenticated;
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-00000000000a","role":"authenticated"}';
select public.accept_mentor_charter(1999, public.mentor_charter_version());
update public.profiles set situation = 'in_france' where id = auth.uid();
insert into storage.objects (bucket_id, name) values ('mentor-documents', '00000000-0000-0000-0000-00000000000a/sejour1.jpg'), ('mentor-documents', '00000000-0000-0000-0000-00000000000a/scol001.jpg');
insert into public.mentor_documents (kind, path) values ('titre_sejour', '00000000-0000-0000-0000-00000000000a/sejour1.jpg'), ('certificat_scolarite', '00000000-0000-0000-0000-00000000000a/scol001.jpg');
insert into public.mentors (user_id, first_name, last_name, city) values (auth.uid(), 'A', 'A', 'Paris');
select tests.must_count('A voit ses deux documents', $q$select 1 from public.mentor_documents union all select 1 from storage.objects where bucket_id = 'mentor-documents'$q$, 4);
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-00000000000b","role":"authenticated"}';
select tests.must_count('B ne voit pas un mentor non validé', 'select * from public.mentors', 0);
select tests.must_count('B ne voit ni l''âge ni la vérification de A', 'select * from public.mentor_trust', 0);
select tests.must_count('B ne voit pas les documents de A', $q$select 1 from public.mentor_documents union all select 1 from storage.objects where bucket_id = 'mentor-documents'$q$, 0);
delete from storage.objects where bucket_id = 'mentor-documents';
delete from public.mentor_documents;
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-00000000000a","role":"authenticated"}';
select tests.must_count('B n''a pu retirer aucun document de A', 'select * from public.mentor_documents', 2);
reset role;
update public.mentor_trust set rejected_at = now(), rejected_reason = 'Document illisible' where user_id = '00000000-0000-0000-0000-00000000000a';
set local role authenticated;
select tests.must_count('A lit le motif du refus', $q$select * from public.mentor_trust where rejected_reason = 'Document illisible'$q$, 1);
select public.accept_mentor_charter(1999, public.mentor_charter_version());
select tests.must_count('recandidater efface le refus', 'select * from public.mentor_trust where rejected_at is null and rejected_reason is null', 1);
delete from public.mentor_documents where kind = 'titre_sejour';
select tests.must_count('A retire un de ses documents', 'select * from public.mentor_documents', 1);
reset role;
set local role anon;
select tests.must_fail('anon lit les documents', 'select * from public.mentor_documents');
select tests.must_count('le bucket des documents est privé', $q$select 1 from storage.buckets where id = 'mentor-documents' and not public$q$, 1);
reset role;
select tests.must_count('le bucket accepte la photo et le PDF', $q$select 1 from storage.buckets where id = 'mentor-documents' and allowed_mime_types = array['image/jpeg', 'application/pdf']$q$, 1);
set local role authenticated;
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-00000000000a","role":"authenticated"}';
insert into public.mentor_documents (kind, path) values ('titre_sejour', '00000000-0000-0000-0000-00000000000a/sejour-2.pdf');
select tests.must_count('A envoie son visa en PDF', $q$select * from public.mentor_documents where path like '%.pdf'$q$, 1);
select tests.must_fail('A envoie un fichier qui n''est ni photo ni PDF', $q$insert into public.mentor_documents (kind, path) values ('titre_sejour', '00000000-0000-0000-0000-00000000000a/virus01.exe')$q$);
rollback;

-- ───────────── mentors vérifiés : pas de mise en ligne sans preuve vue ─────────────
begin;
set local role anon;
select tests.must_fail('anon accepte la charte', $q$select public.accept_mentor_charter(1999, '2026-10-24')$q$);
select tests.must_fail('anon lit les vérifications', 'select * from public.mentor_trust');
rollback;
begin;
insert into public.mentors (id, user_id, first_name, last_name, city) values
  ('00000000-0000-0000-0000-0000000000e3', '00000000-0000-0000-0000-00000000000d', 'Nadia', 'Daoud', 'Lille');
insert into public.mentor_trust (user_id, birth_year, charter_version) values ('00000000-0000-0000-0000-00000000000d', 1998, public.mentor_charter_version());
set local role service_role;
select tests.must_fail('le serveur valide une fiche non vérifiée', $q$update public.mentors set is_active = true where id = '00000000-0000-0000-0000-0000000000e3'$q$);
select tests.must_fail('vérification sans preuve ni nom', $q$update public.mentor_trust set verified_at = now() where user_id = '00000000-0000-0000-0000-00000000000d'$q$);
select tests.must_fail('preuve inconnue', $q$update public.mentor_trust set verified_at = now(), verified_proof = 'passeport', verified_by = 'Aymane' where user_id = '00000000-0000-0000-0000-00000000000d'$q$);
update public.mentor_trust set verified_at = now(), verified_proof = 'carte_etudiante', verified_by = 'Aymane' where user_id = '00000000-0000-0000-0000-00000000000d';
update public.mentors set is_active = true where id = '00000000-0000-0000-0000-0000000000e3';
select tests.must_count('vérifiée, la fiche est validée', $q$select * from public.mentors where id = '00000000-0000-0000-0000-0000000000e3' and is_active$q$, 1);
update public.mentors set is_active = false where id = '00000000-0000-0000-0000-0000000000e3';
update public.mentor_trust set verified_at = null, verified_proof = null, verified_by = null;
update public.mentors set city = 'Lyon' where id = '00000000-0000-0000-0000-0000000000e3';
select tests.must_count('une fiche suspendue se modifie sans vérification', $q$select * from public.mentors where id = '00000000-0000-0000-0000-0000000000e3' and city = 'Lyon' and not is_active$q$, 1);
reset role;
rollback;

-- ───────────── photos de profil (bucket avatars) ─────────────
select tests.must_count('le bucket avatars est privé', $q$select 1 from storage.buckets where id = 'avatars' and not public$q$, 1);
begin;
set local role authenticated;
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-00000000000a","role":"authenticated"}';
insert into storage.objects (bucket_id, name) values ('avatars', '00000000-0000-0000-0000-00000000000a/m1abc2.jpg');
select tests.must_fail('A dépose une photo dans le dossier de B',
  $q$insert into storage.objects (bucket_id, name) values ('avatars', '00000000-0000-0000-0000-00000000000b/pirate.jpg')$q$);
select tests.must_fail('A dépose une photo à la racine du bucket', $q$insert into storage.objects (bucket_id, name) values ('avatars', 'pirate.jpg')$q$);
update public.profiles set avatar_url = '00000000-0000-0000-0000-00000000000a/m1abc2.jpg' where id = auth.uid();
select tests.must_fail('A met un lien externe comme photo',
  $q$update public.profiles set avatar_url = 'https://pirate.example/pixel.jpg' where id = auth.uid()$q$);
select tests.must_fail('A pointe sa photo vers le dossier de B',
  $q$update public.profiles set avatar_url = '00000000-0000-0000-0000-00000000000b/m1abc2.jpg' where id = auth.uid()$q$);
select tests.must_count('A voit sa photo', $q$select * from storage.objects where bucket_id = 'avatars'$q$, 1);
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-00000000000b","role":"authenticated"}';
select tests.must_count('B ne voit pas la photo de A', $q$select * from storage.objects where bucket_id = 'avatars'$q$, 0);
delete from storage.objects where bucket_id = 'avatars';
update storage.objects set name = '00000000-0000-0000-0000-00000000000b/vol.jpg' where bucket_id = 'avatars';
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-00000000000a","role":"authenticated"}';
select tests.must_count('B n''a ni supprimé ni renommé la photo de A',
  $q$select * from storage.objects where name = '00000000-0000-0000-0000-00000000000a/m1abc2.jpg'$q$, 1);
set local role anon;
set local request.jwt.claims = '{}';
select tests.must_count('anon ne voit aucune photo', $q$select * from storage.objects where bucket_id = 'avatars'$q$, 0);
select tests.must_fail('anon dépose une photo', $q$insert into storage.objects (bucket_id, name) values ('avatars', 'anon/x.jpg')$q$);
rollback;

-- ───────────── display_name : « Prénom N. », seulement si groupe commun ou mentor validé ─────────────
begin;
update public.profiles set first_name = 'Aymen', last_name = 'Amri' where id = '00000000-0000-0000-0000-00000000000a';
update public.profiles set first_name = 'Salma', last_name = 'Benali' where id = '00000000-0000-0000-0000-00000000000b';
update public.profiles set first_name = 'Yassine', last_name = 'Kadiri' where id = '00000000-0000-0000-0000-00000000000c';
update public.profiles set first_name = 'Nadia', last_name = 'Daoud' where id = '00000000-0000-0000-0000-00000000000d';
insert into public.mentors (user_id, first_name, last_name, city, is_active) values
  ('00000000-0000-0000-0000-00000000000c', 'Yassine', 'Kadiri', 'Lyon', true),
  ('00000000-0000-0000-0000-00000000000d', 'Nadia', 'Daoud', 'Lille', false);
set local role authenticated;
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-00000000000a","role":"authenticated"}';
select tests.must_count('hors groupe : le nom de B est masqué (null)', $q$select 1 where public.display_name('00000000-0000-0000-0000-00000000000b') is null$q$, 1);
select tests.must_count('mentor validé : « Yassine K. »', $q$select 1 where public.display_name('00000000-0000-0000-0000-00000000000c') = 'Yassine K.'$q$, 1);
select tests.must_count('mentor en attente : null', $q$select 1 where public.display_name('00000000-0000-0000-0000-00000000000d') is null$q$, 1);
reset role;
insert into public.group_members (group_id, user_id) values
  ('00000000-0000-0000-0000-0000000000c1', '00000000-0000-0000-0000-00000000000a'),
  ('00000000-0000-0000-0000-0000000000c1', '00000000-0000-0000-0000-00000000000b');
set local role authenticated;
select tests.must_count('même groupe : « Salma B. », jamais le nom complet', $q$select 1 where public.display_name('00000000-0000-0000-0000-00000000000b') = 'Salma B.'$q$, 1);
insert into public.posts (group_id, body) values ('00000000-0000-0000-0000-0000000000c1', 'Salut !');
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-00000000000b","role":"authenticated"}';
insert into public.comments (post_id, body) select id, 'Bienvenue !' from public.posts;
select tests.must_count('le fil affiche « Aymen A. » et le commentaire de « Salma B. »',
  $q$select 1 from public.posts_with_author where author_name = 'Aymen A.' and comments -> 0 ->> 'author' = 'Salma B.'$q$, 1);
reset role;
delete from public.group_members where user_id = '00000000-0000-0000-0000-00000000000b';
set local role authenticated;
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-00000000000a","role":"authenticated"}';
select tests.must_count('B a quitté le groupe : son commentaire reste signé « Membre DALILI »',
  $q$select 1 from public.posts_with_author where comments -> 0 ->> 'author' = 'Membre DALILI'$q$, 1);
rollback;

-- ───────────── commentaires : membres du groupe, auteur et heure fixés par la base, chacun supprime le sien ─────────────
begin;
update public.profiles set first_name = 'Aymen', last_name = 'Amri' where id = '00000000-0000-0000-0000-00000000000a';
update public.profiles set first_name = 'Salma', last_name = 'Bennani' where id = '00000000-0000-0000-0000-00000000000b';
insert into public.group_members (group_id, user_id) values
  ('00000000-0000-0000-0000-0000000000c1', '00000000-0000-0000-0000-00000000000a'),
  ('00000000-0000-0000-0000-0000000000c1', '00000000-0000-0000-0000-00000000000b');
insert into public.posts (id, group_id, author_id, body) values
  ('00000000-0000-0000-0000-0000000000a1', '00000000-0000-0000-0000-0000000000c1', '00000000-0000-0000-0000-00000000000a', 'Qui a fait sa CAF ?');
set local role anon;
select tests.must_fail('anon lit les commentaires', 'select * from public.comments_with_author');
reset role;

set local role authenticated;
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-00000000000b","role":"authenticated"}';
insert into public.comments (post_id, body) values ('00000000-0000-0000-0000-0000000000a1', '  Moi, je t''explique !  ');
select tests.must_count('B commente : nom affichable, texte nettoyé, c''est le sien',
  $q$select * from public.comments_with_author where author_name = 'Salma B.' and body = 'Moi, je t''explique !' and is_mine and not is_post_author$q$, 1);
select tests.must_fail('B commente au nom de A',
  $q$insert into public.comments (post_id, body, author_id) values ('00000000-0000-0000-0000-0000000000a1', 'Faux', '00000000-0000-0000-0000-00000000000a')$q$);
select tests.must_fail('B antidate un commentaire',
  $q$insert into public.comments (post_id, body, created_at) values ('00000000-0000-0000-0000-0000000000a1', 'Hier', now() - interval '1 day')$q$);
select tests.must_fail('B commente avec des espaces seulement', $q$insert into public.comments (post_id, body) values ('00000000-0000-0000-0000-0000000000a1', '   ')$q$);
select tests.must_fail('B déplace son commentaire ou change son auteur (seul le texte se modifie)',
  $q$update public.comments set author_id = '00000000-0000-0000-0000-00000000000a'$q$);

set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-00000000000a","role":"authenticated"}';
insert into public.comments (post_id, body) values ('00000000-0000-0000-0000-0000000000a1', 'Merci Salma !');
select tests.must_count('A voit les deux, le sien marqué « auteur du post »',
  $q$select * from public.comments_with_author where (author_name = 'Aymen A.' and is_post_author and is_mine) or (author_name = 'Salma B.' and not is_mine)$q$, 2);
delete from public.comments where body = 'Moi, je t''explique !';
select tests.must_count('A ne peut pas supprimer le commentaire de B', $q$select * from public.comments_with_author where author_name = 'Salma B.'$q$, 1);
delete from public.comments where body = 'Merci Salma !';
select tests.must_count('A supprime le sien', $q$select * from public.comments_with_author where author_name = 'Aymen A.'$q$, 0);
insert into public.comments (post_id, body) select '00000000-0000-0000-0000-0000000000a1', 'c' || g from generate_series(1, 10) g;
select tests.must_fail('A, 10 commentaires en une minute : le 11e attend', $q$insert into public.comments (post_id, body) values ('00000000-0000-0000-0000-0000000000a1', 'Encore')$q$);

set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-00000000000c","role":"authenticated"}';
select tests.must_count('C, hors du groupe, ne voit aucun commentaire', 'select * from public.comments_with_author', 0);
select tests.must_fail('C commente sans être membre', $q$insert into public.comments (post_id, body) values ('00000000-0000-0000-0000-0000000000a1', 'Coucou')$q$);
reset role;
rollback;

-- ───────────── écoles partenaires : fiches publiées seulement, intérêts privés, gardés par DALILI ─────────────
begin;
-- L'identifiant de l'école, comme si on l'avait deviné.
create temp table school_ids on commit drop as select id from public.partner_schools where slug = 'digital-campus-nantes';
grant select on school_ids to authenticated;
set local role anon;
select tests.must_fail('anon lit les écoles', 'select * from public.partner_schools');
select tests.must_fail('anon lit les intérêts', 'select * from public.school_leads');
reset role;
set local role authenticated;
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-00000000000a","role":"authenticated"}';
select tests.must_count('Digital Campus Nantes n''est pas encore publiée : invisible', 'select * from public.partner_schools', 0);
select tests.must_fail('A se manifeste pour une école non publiée',
  $q$insert into public.school_leads (school_id) select id from school_ids$q$);
select tests.must_fail('A publie l''école lui-même', 'update public.partner_schools set is_published = true');
reset role;
update public.partner_schools set is_published = true where slug = 'digital-campus-nantes';
set local role authenticated;
select tests.must_count('publiée : A voit la fiche et ses 6 formations',
  $q$select * from public.partner_schools where slug = 'digital-campus-nantes' and jsonb_array_length(programs) = 6$q$, 1);
insert into public.school_leads (school_id, program, message)
  values ((select id from public.partner_schools where slug = 'digital-campus-nantes'), ' Bachelor UI & Web design ', '   ');
select tests.must_count('A se manifeste : formation nettoyée, mot vide = aucun mot',
  $q$select id from public.school_leads where program = 'Bachelor UI & Web design' and message is null$q$, 1);
select tests.must_fail('A se manifeste deux fois pour la même école',
  $q$insert into public.school_leads (school_id) select id from school_ids$q$);
select tests.must_fail('A se manifeste au nom de B',
  $q$insert into public.school_leads (school_id, student_id) select id, '00000000-0000-0000-0000-00000000000b' from school_ids$q$);
select tests.must_fail('A se marque « recontacté » lui-même', $q$update public.school_leads set status = 'contacted'$q$);
select tests.must_fail('A lit le suivi de l''équipe', 'select status, handled_by from public.school_leads');
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-00000000000b","role":"authenticated"}';
select tests.must_count('B ne voit pas l''intérêt de A', 'select id from public.school_leads', 0);
delete from public.school_leads;
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-00000000000a","role":"authenticated"}';
select tests.must_count('B n''a pas pu retirer la demande de A', 'select id from public.school_leads', 1);
delete from public.school_leads;
select tests.must_count('A retire sa demande', 'select id from public.school_leads', 0);
reset role;
set local role service_role;
select tests.must_count('le serveur du site voit l''école, même non publiée', $q$select * from public.partner_schools where slug = 'digital-campus-nantes'$q$, 1);
reset role;
rollback;

-- ───────────── mentorat : une réservation est une demande que le mentor accepte ou décline ─────────────
begin;
update public.profiles set first_name = 'Aymen', last_name = 'Amri', origin_city = 'Casablanca', country = 'MA' where id = '00000000-0000-0000-0000-00000000000a';
insert into public.mentors (id, user_id, first_name, last_name, city, is_active) values
  ('00000000-0000-0000-0000-0000000000e1', '00000000-0000-0000-0000-00000000000c', 'Yassine', 'Kadiri', 'Lyon', true),
  ('00000000-0000-0000-0000-0000000000e2', '00000000-0000-0000-0000-00000000000d', 'Nadia', 'Daoud', 'Lille', false);
set local role authenticated;
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-00000000000a","role":"authenticated"}';
insert into public.bookings (id, student_id, mentor_id, starts_at, topic)
  values ('00000000-0000-0000-0000-0000000000f1', auth.uid(), '00000000-0000-0000-0000-0000000000e1', now() + interval '2 days', 'Visa');
select tests.must_count('une demande naît « en attente »', $q$select * from public.bookings where status = 'pending'$q$, 1);
select tests.must_fail('A se confirme lui-même un rendez-vous',
  $q$insert into public.bookings (student_id, mentor_id, starts_at, status) values (auth.uid(), '00000000-0000-0000-0000-0000000000e1', now() + interval '3 days', 'confirmed')$q$);
select tests.must_fail('A demande un moment déjà passé',
  $q$insert into public.bookings (student_id, mentor_id, starts_at) values (auth.uid(), '00000000-0000-0000-0000-0000000000e1', now() - interval '1 hour')$q$);
select tests.must_fail('A demande à un mentor non validé',
  $q$insert into public.bookings (student_id, mentor_id, starts_at) values (auth.uid(), '00000000-0000-0000-0000-0000000000e2', now() + interval '2 days')$q$);
select tests.must_fail('A accepte sa propre demande', $q$update public.bookings set status = 'confirmed' where id = '00000000-0000-0000-0000-0000000000f1'$q$);
select tests.must_fail('A change la date de sa demande', $q$update public.bookings set starts_at = now() + interval '5 days' where id = '00000000-0000-0000-0000-0000000000f1'$q$);
select tests.must_fail('A appelle le garde à la main', 'select public.bookings_guard()');

set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-00000000000b","role":"authenticated"}';
select tests.must_count('B ne voit aucune demande', 'select * from public.mentor_requests()', 0);
update public.bookings set status = 'cancelled' where id = '00000000-0000-0000-0000-0000000000f1';

set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-00000000000c","role":"authenticated"}';
select tests.must_count('B n''a rien pu annuler', $q$select * from public.mentor_requests() where status = 'pending'$q$, 1);
select tests.must_count('le mentor voit « Aymen A. », de Casablanca, et rien d''autre',
  $q$select * from public.mentor_requests() where student_name = 'Aymen A.' and student_city = 'Casablanca' and student_country = 'MA'$q$, 1);
select tests.must_fail('le mentor change le sujet', $q$update public.bookings set topic = 'Autre' where id = '00000000-0000-0000-0000-0000000000f1'$q$);
select tests.must_fail('le mentor marque fait un appel pas encore accepté', $q$update public.bookings set status = 'done' where id = '00000000-0000-0000-0000-0000000000f1'$q$);
update public.bookings set status = 'confirmed' where id = '00000000-0000-0000-0000-0000000000f1';
select tests.must_count('le mentor accepte', $q$select * from public.mentor_requests() where status = 'confirmed'$q$, 1);
update public.mentors set available_this_week = false where user_id = auth.uid();

set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-00000000000a","role":"authenticated"}';
select tests.must_fail('A demande à un mentor en pause',
  $q$insert into public.bookings (student_id, mentor_id, starts_at) values (auth.uid(), '00000000-0000-0000-0000-0000000000e1', now() + interval '4 days')$q$);
update public.bookings set status = 'cancelled' where id = '00000000-0000-0000-0000-0000000000f1';
select tests.must_count('A annule son rendez-vous', $q$select * from public.bookings where status = 'cancelled'$q$, 1);
select tests.must_fail('A rouvre un rendez-vous annulé', $q$update public.bookings set status = 'pending' where id = '00000000-0000-0000-0000-0000000000f1'$q$);
reset role;
set local role anon;
select tests.must_fail('anon lit les demandes', 'select * from public.mentor_requests()');
rollback;

-- ───────────── synchronisation : à la connexion, chacun ne relit que son parcours et ses rendez-vous ─────────────
begin;
insert into public.mentors (id, user_id, first_name, last_name, city, is_active) values
  ('00000000-0000-0000-0000-0000000000e1', '00000000-0000-0000-0000-00000000000c', 'Yassine', 'Kadiri', 'Lyon', true);
set local role authenticated;
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-00000000000a","role":"authenticated"}';
insert into public.step_progress (user_id, step_id, done) values (auth.uid(), 'visa', true);
insert into public.custom_steps (user_id, title, due_date) values (auth.uid(), 'Banque', '2026-11-10');
insert into public.bookings (student_id, mentor_id, starts_at) values (auth.uid(), '00000000-0000-0000-0000-0000000000e1', now() + interval '2 days');
select tests.must_count('A relit ses étapes, ses tâches et ses rendez-vous',
  $q$select 1 from public.step_progress union all select 1 from public.custom_steps union all select 1 from public.bookings$q$, 3);
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-00000000000b","role":"authenticated"}';
select tests.must_count('B ne relit rien du parcours de A', $q$select 1 from public.step_progress union all select 1 from public.custom_steps$q$, 0);
select tests.must_count('B ne voit pas les rendez-vous de A', 'select * from public.bookings', 0);
select tests.must_fail('B écrase l''étape de A', $q$insert into public.step_progress (user_id, step_id, done) values ('00000000-0000-0000-0000-00000000000a', 'visa', false)$q$);
update public.custom_steps set done = true;
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-00000000000a","role":"authenticated"}';
select tests.must_count('B n''a pas pu cocher la tâche de A', 'select * from public.custom_steps where not done', 1);
reset role;
select tests.must_count('la liste « Mes rendez-vous » a son index', $q$select 1 from pg_indexes where indexname = 'bookings_student_idx'$q$, 1);
rollback;

-- ───────────── créneaux et avis : l'étudiant demande sur un créneau libre, note son appel passé ─────────────
begin;
update public.profiles set first_name = 'Aymen' where id = '00000000-0000-0000-0000-00000000000a';
insert into public.mentors (id, user_id, first_name, last_name, city, is_active) values
  ('00000000-0000-0000-0000-0000000000e1', '00000000-0000-0000-0000-00000000000c', 'Yassine', 'Kadiri', 'Lyon', true);
-- Un appel passé et accepté, d'avant les créneaux (la base l'écrit, comme après une vraie demande).
insert into public.bookings (id, student_id, mentor_id, starts_at, topic, status)
  values ('00000000-0000-0000-0000-0000000000f7', '00000000-0000-0000-0000-00000000000a', '00000000-0000-0000-0000-0000000000e1', now() - interval '2 hours', 'CAF', 'confirmed');
create temp table creneau as
  select ((date_trunc('day', now() at time zone 'Europe/Paris') + interval '3 days 18 hours') at time zone 'Europe/Paris') as t;
grant select on creneau to authenticated;
set local role authenticated;
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-00000000000c","role":"authenticated"}';
insert into public.mentor_slots (mentor_id, weekday, start_time)
  select '00000000-0000-0000-0000-0000000000e1', extract(dow from t at time zone 'Europe/Paris')::int, '18:00' from creneau;
select tests.must_fail('61e créneau', $q$insert into public.mentor_slots (mentor_id, weekday, start_time)
  select '00000000-0000-0000-0000-0000000000e1', d, make_time(h, 0, 0) from generate_series(0, 6) d, generate_series(7, 22) h$q$);
select tests.must_fail('créneau à une heure impossible', $q$insert into public.mentor_slots (mentor_id, weekday, start_time) values ('00000000-0000-0000-0000-0000000000e1', 1, '18:07')$q$);
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-00000000000b","role":"authenticated"}';
select tests.must_fail('B ajoute un créneau au mentor', $q$insert into public.mentor_slots (mentor_id, weekday, start_time) values ('00000000-0000-0000-0000-0000000000e1', 2, '10:00')$q$);
delete from public.mentor_slots;
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-00000000000a","role":"authenticated"}';
select tests.must_count('B n''a retiré aucun créneau, A les voit', 'select * from public.mentor_slots', 1);
select tests.must_fail('A demande hors des créneaux',
  $q$insert into public.bookings (student_id, mentor_id, starts_at) select auth.uid(), '00000000-0000-0000-0000-0000000000e1', t + interval '1 hour' from creneau$q$);
insert into public.bookings (student_id, mentor_id, starts_at, topic) select auth.uid(), '00000000-0000-0000-0000-0000000000e1', t, 'Visa' from creneau;
select tests.must_count('A demande sur un créneau', 'select * from public.bookings where status = ''pending''', 1);
select tests.must_fail('A note un appel pas encore passé',
  $q$insert into public.mentor_reviews (booking_id, mentor_id, rating) select id, mentor_id, 5 from public.bookings where status = 'pending'$q$);
insert into public.mentor_reviews (booking_id, mentor_id, rating, comment) values ('00000000-0000-0000-0000-0000000000f7', '00000000-0000-0000-0000-0000000000e1', 4, 'Très clair sur la CAF');
select tests.must_fail('A note deux fois le même appel',
  $q$insert into public.mentor_reviews (booking_id, mentor_id, rating) values ('00000000-0000-0000-0000-0000000000f7', '00000000-0000-0000-0000-0000000000e1', 1)$q$);
select tests.must_fail('A se met à jour la note du mentor', 'update public.mentors set rating = 5');
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-00000000000b","role":"authenticated"}';
select tests.must_fail('B demande le même créneau que A',
  $q$insert into public.bookings (student_id, mentor_id, starts_at) select auth.uid(), '00000000-0000-0000-0000-0000000000e1', t from creneau$q$);
select tests.must_count('B voit que l''heure est prise, sans savoir par qui', 'select * from public.mentor_busy_times(''00000000-0000-0000-0000-0000000000e1'')', 1);
select tests.must_count('B ne lit pas l''avis de A', 'select * from public.mentor_reviews', 0);
select tests.must_fail('B note l''appel de A',
  $q$insert into public.mentor_reviews (booking_id, mentor_id, rating) values ('00000000-0000-0000-0000-0000000000f7', '00000000-0000-0000-0000-0000000000e1', 1)$q$);
select tests.must_count('la fiche publique montre la note et l''avis, avec le prénom seulement',
  $q$select 1 from public.mentors where rating = 4.0 and reviews @> '[{"author": "Aymen", "text": "Très clair sur la CAF", "rating": 4}]'::jsonb and reviews::text not like '%00000000-0000-0000-0000-00000000000a%'$q$, 1);
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-00000000000c","role":"authenticated"}';
select tests.must_count('le mentor lit l''avis reçu', 'select * from public.mentor_reviews', 1);
reset role;
set local role anon;
select tests.must_fail('anon lit les heures prises', $q$select * from public.mentor_busy_times('00000000-0000-0000-0000-0000000000e1')$q$);
select tests.must_fail('anon lit les créneaux', 'select * from public.mentor_slots');
rollback;

-- ───────────── communauté : seuls les mentors validés créent groupes et événements ─────────────
begin;
insert into public.mentors (id, user_id, first_name, last_name, city, is_active) values
  ('00000000-0000-0000-0000-0000000000e1', '00000000-0000-0000-0000-00000000000c', 'Yassine', 'Kadiri', 'Lyon', true),
  ('00000000-0000-0000-0000-0000000000e2', '00000000-0000-0000-0000-00000000000d', 'Nadia', 'Daoud', 'Lille', false);
set local role authenticated;
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-00000000000a","role":"authenticated"}';
select tests.must_fail('un étudiant crée un groupe', $q$insert into public.groups (name, city, created_by) values ('Groupe A', 'Lyon', auth.uid())$q$);
select tests.must_fail('un étudiant crée un événement',
  $q$insert into public.events (title, city, place, starts_at, created_by) values ('Soirée', 'Lyon', 'Bar', now() + interval '3 days', auth.uid())$q$);
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-00000000000d","role":"authenticated"}';
select tests.must_fail('un mentor pas encore validé crée un groupe', $q$insert into public.groups (name, city, created_by) values ('Groupe D', 'Lille', auth.uid())$q$);
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-00000000000c","role":"authenticated"}';
select tests.must_fail('un mentor crée un groupe au nom d''un autre', $q$insert into public.groups (name, city, created_by) values ('Faux', 'Lyon', '00000000-0000-0000-0000-00000000000a')$q$);
insert into public.groups (name, city, created_by) values ('Étudiants marocains à Lyon', 'Lyon', auth.uid());
insert into public.events (title, city, place, starts_at, created_by) values ('Café d''accueil', 'Lyon', 'Bellecour', now() + interval '3 days', auth.uid());
select tests.must_count('le mentor validé crée son groupe et son événement',
  $q$select 1 from public.groups where created_by = auth.uid() union all select 1 from public.events where created_by = auth.uid()$q$, 2);
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-00000000000a","role":"authenticated"}';
insert into public.group_members (group_id) select id from public.groups where created_by = '00000000-0000-0000-0000-00000000000c';
select tests.must_count('un étudiant rejoint le groupe du mentor', 'select * from public.group_members where user_id = auth.uid()', 1);
rollback;

-- ───────────── le mentor lance l'appel : seul le serveur note que le salon est ouvert ─────────────
begin;
insert into public.mentors (id, user_id, first_name, last_name, city, is_active) values
  ('00000000-0000-0000-0000-0000000000e1', '00000000-0000-0000-0000-00000000000c', 'Yassine', 'Kadiri', 'Lyon', true);
set local role authenticated;
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-00000000000a","role":"authenticated"}';
insert into public.bookings (id, student_id, mentor_id, starts_at, call_started_at)
  values ('00000000-0000-0000-0000-0000000000f8', auth.uid(), '00000000-0000-0000-0000-0000000000e1', now() + interval '2 days', now());
select tests.must_count('une demande naît toujours sans salon ouvert', 'select * from public.bookings where call_started_at is null', 1);
select tests.must_fail('l''étudiant ouvre le salon lui-même', 'update public.bookings set call_started_at = now()');
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-00000000000c","role":"authenticated"}';
select tests.must_fail('le mentor écrit l''heure à la main (c''est le serveur)', 'update public.bookings set call_started_at = now()');
reset role;
update public.bookings set call_started_at = now() where id = '00000000-0000-0000-0000-0000000000f8';
insert into public.notification_events (subject_id, event) values ('00000000-0000-0000-0000-0000000000f8', 'call_started');
select tests.must_count('le serveur note le salon ouvert et l''alerte, une seule fois',
  $q$select 1 from public.bookings where call_started_at is not null union all select 1 from public.notification_events where event = 'call_started'$q$, 2);
select tests.must_fail('une deuxième alerte pour le même appel', $q$insert into public.notification_events (subject_id, event) values ('00000000-0000-0000-0000-0000000000f8', 'call_started')$q$);
rollback;

-- ───────────── une demande à la fois : l'étudiant redemande quand la précédente est passée, refusée ou annulée ─────────────
begin;
insert into public.mentors (id, user_id, first_name, last_name, city, is_active) values
  ('00000000-0000-0000-0000-0000000000e1', '00000000-0000-0000-0000-00000000000c', 'Yassine', 'Kadiri', 'Lyon', true),
  ('00000000-0000-0000-0000-0000000000e2', '00000000-0000-0000-0000-00000000000d', 'Nadia', 'Daoud', 'Lille', true);
-- Un appel accepté, passé depuis 3 heures : il ne bloque plus rien.
insert into public.bookings (student_id, mentor_id, starts_at, status) values ('00000000-0000-0000-0000-00000000000a', '00000000-0000-0000-0000-0000000000e2', now() - interval '3 hours', 'confirmed');
set local role authenticated;
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-00000000000a","role":"authenticated"}';
insert into public.bookings (id, student_id, mentor_id, starts_at) values ('00000000-0000-0000-0000-0000000000f9', auth.uid(), '00000000-0000-0000-0000-0000000000e1', now() + interval '2 days');
select tests.must_count('un appel passé ne bloque pas une nouvelle demande', $q$select * from public.bookings where status = 'pending'$q$, 1);
select tests.must_fail('deuxième demande chez un autre mentor pendant la première',
  $q$insert into public.bookings (student_id, mentor_id, starts_at) values (auth.uid(), '00000000-0000-0000-0000-0000000000e2', now() + interval '3 days')$q$);
select tests.must_fail('deuxième demande chez le même mentor',
  $q$insert into public.bookings (student_id, mentor_id, starts_at) values (auth.uid(), '00000000-0000-0000-0000-0000000000e1', now() + interval '4 days')$q$);
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-00000000000c","role":"authenticated"}';
update public.bookings set status = 'confirmed' where id = '00000000-0000-0000-0000-0000000000f9';
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-00000000000a","role":"authenticated"}';
select tests.must_fail('appel accepté à venir : toujours une seule demande',
  $q$insert into public.bookings (student_id, mentor_id, starts_at) values (auth.uid(), '00000000-0000-0000-0000-0000000000e2', now() + interval '3 days')$q$);
update public.bookings set status = 'cancelled' where id = '00000000-0000-0000-0000-0000000000f9';
insert into public.bookings (student_id, mentor_id, starts_at) values (auth.uid(), '00000000-0000-0000-0000-0000000000e2', now() + interval '3 days');
select tests.must_count('annulée : l''étudiant redemande tout de suite, chez un autre mentor', $q$select * from public.bookings where status = 'pending'$q$, 1);
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-00000000000d","role":"authenticated"}';
update public.bookings set status = 'cancelled' where status = 'pending';
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-00000000000a","role":"authenticated"}';
insert into public.bookings (student_id, mentor_id, starts_at) values (auth.uid(), '00000000-0000-0000-0000-0000000000e1', now() + interval '5 days');
select tests.must_count('refusée par le mentor : l''étudiant redemande', $q$select * from public.bookings where status = 'pending'$q$, 1);
rollback;

-- ───────────── fin d'appel : le salon ferme 45 minutes après l'heure, ou quand le mentor termine ─────────────
begin;
insert into public.mentors (id, user_id, first_name, last_name, city, is_active) values
  ('00000000-0000-0000-0000-0000000000e1', '00000000-0000-0000-0000-00000000000c', 'Yassine', 'Kadiri', 'Lyon', true),
  ('00000000-0000-0000-0000-0000000000e2', '00000000-0000-0000-0000-00000000000d', 'Nadia', 'Daoud', 'Lille', true);
-- Un appel accepté commencé il y a 20 minutes : le salon est encore ouvert, il bloque.
insert into public.bookings (id, student_id, mentor_id, starts_at, status) values ('00000000-0000-0000-0000-0000000000fa', '00000000-0000-0000-0000-00000000000a', '00000000-0000-0000-0000-0000000000e2', now() - interval '20 minutes', 'confirmed');
set local role authenticated;
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-00000000000a","role":"authenticated"}';
select tests.must_fail('appel en cours (20 min) : pas de nouvelle demande',
  $q$insert into public.bookings (student_id, mentor_id, starts_at) values (auth.uid(), '00000000-0000-0000-0000-0000000000e1', now() + interval '2 days')$q$);
reset role;
set local request.jwt.claims = '{}';
-- Le mentor termine l'appel (le site passe le rendez-vous en « done ») : l'étudiant redemande tout de suite.
update public.bookings set status = 'done' where id = '00000000-0000-0000-0000-0000000000fa';
set local role authenticated;
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-00000000000a","role":"authenticated"}';
insert into public.bookings (id, student_id, mentor_id, starts_at) values ('00000000-0000-0000-0000-0000000000fb', auth.uid(), '00000000-0000-0000-0000-0000000000e1', now() + interval '2 days');
select tests.must_count('appel terminé par le mentor : nouvelle demande possible', $q$select * from public.bookings where id = '00000000-0000-0000-0000-0000000000fb'$q$, 1);
reset role;
set local request.jwt.claims = '{}';
delete from public.bookings where id = '00000000-0000-0000-0000-0000000000fb';
-- Sans fin explicite : passé 45 minutes après l'heure, le salon est fermé et l'étudiant redemande.
update public.bookings set status = 'confirmed', starts_at = now() - interval '50 minutes' where id = '00000000-0000-0000-0000-0000000000fa';
set local role authenticated;
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-00000000000a","role":"authenticated"}';
insert into public.bookings (student_id, mentor_id, starts_at) values (auth.uid(), '00000000-0000-0000-0000-0000000000e1', now() + interval '3 days');
select tests.must_count('salon fermé (50 min après) : nouvelle demande possible', $q$select * from public.bookings where status = 'pending'$q$, 1);
rollback;

-- ───────────── partenaires : seul le serveur du site lit et écrit les demandes ─────────────
begin;
set local role anon;
select tests.must_fail('un visiteur écrit une demande sans passer par le site',
  $q$insert into public.partner_leads (organization, kind, contact_name, email, message) values ('Banque X', 'banque', 'Sara', 'sara@banque.fr', 'Nous aimerions échanger.')$q$);
select tests.must_fail('un visiteur lit les demandes', 'select * from public.partner_leads');
reset role;
set local role authenticated;
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-00000000000a","role":"authenticated"}';
select tests.must_fail('un compte de l''app lit les demandes', 'select * from public.partner_leads');
reset role;
set local role service_role;
insert into public.partner_leads (organization, kind, contact_name, email, message) values ('Banque X', 'banque', 'Sara', 'sara@banque.fr', 'Nous aimerions échanger.');
select tests.must_count('le serveur du site écrit et lit les demandes', $q$select * from public.partner_leads where status = 'nouveau'$q$, 1);
select tests.must_fail('une demande avec un email invalide',
  $q$insert into public.partner_leads (organization, kind, contact_name, email, message) values ('Banque X', 'banque', 'Sara', 'pas-un-email', 'Nous aimerions échanger.')$q$);
select tests.must_fail('un type d''organisation inconnu',
  $q$insert into public.partner_leads (organization, kind, contact_name, email, message) values ('X', 'casino', 'Sara', 'sara@x.fr', 'Nous aimerions échanger.')$q$);
rollback;

-- ───────────── signaler : seuls les fondateurs lisent, la base retrouve qui est signalé ─────────────
begin;
insert into public.mentors (id, user_id, first_name, last_name, city, is_active) values
  ('00000000-0000-0000-0000-0000000000e1', '00000000-0000-0000-0000-00000000000c', 'Yassine', 'Kadiri', 'Lyon', true),
  ('00000000-0000-0000-0000-0000000000e2', '00000000-0000-0000-0000-00000000000d', 'Nadia', 'Daoud', 'Lille', false);
insert into public.bookings (id, student_id, mentor_id, starts_at, status) values
  ('00000000-0000-0000-0000-0000000000f1', '00000000-0000-0000-0000-00000000000a', '00000000-0000-0000-0000-0000000000e1', now() + interval '2 days', 'pending');
set local role anon;
select tests.must_fail('anon signale', $q$select public.report_user('autre', null, '00000000-0000-0000-0000-0000000000e1')$q$);
select tests.must_fail('anon lit les signalements', 'select * from public.mentorat_reports');
reset role;

set local role authenticated;
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-00000000000a","role":"authenticated"}';
select tests.must_count('A signale le mentor depuis sa fiche',
  $q$select * from public.report_user('argent', '  Il m''a demandé 50 €  ', '00000000-0000-0000-0000-0000000000e1') r(v) where v = 'sent'$q$, 1);
select tests.must_count('A le resignale : déjà ouvert, rien de neuf',
  $q$select * from public.report_user('harcelement', null, '00000000-0000-0000-0000-0000000000e1') r(v) where v = 'already'$q$, 1);
select tests.must_count('… et par la demande, c''est la même personne : déjà ouvert',
  $q$select * from public.report_user('autre', null, null, '00000000-0000-0000-0000-0000000000f1') r(v) where v = 'already'$q$, 1);
select tests.must_fail('A relit les signalements', 'select * from public.mentorat_reports');
select tests.must_fail('A écrit un signalement à la main',
  $q$insert into public.mentorat_reports (reporter_id, reporter_role, reported_id, reason) values (auth.uid(), 'student', '00000000-0000-0000-0000-00000000000c', 'autre')$q$);
select tests.must_fail('A signale une fiche non validée, sans demande entre eux', $q$select public.report_user('autre', null, '00000000-0000-0000-0000-0000000000e2')$q$);
select tests.must_fail('A signale sans dire qui', $q$select public.report_user('autre')$q$);
select tests.must_fail('A choisit un motif inconnu', $q$select public.report_user('spam', null, '00000000-0000-0000-0000-0000000000e1')$q$);
select tests.must_fail('A écrit plus de 500 caractères', $q$select public.report_user('autre', repeat('x', 501), '00000000-0000-0000-0000-0000000000e1')$q$);

set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-00000000000b","role":"authenticated"}';
select tests.must_fail('B signale par une demande qui n''est pas la sienne', $q$select public.report_user('autre', null, null, '00000000-0000-0000-0000-0000000000f1')$q$);

set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-00000000000c","role":"authenticated"}';
select tests.must_count('le mentor signale l''étudiant de sa demande',
  $q$select * from public.report_user('donnees', 'Veut mon numéro perso', null, '00000000-0000-0000-0000-0000000000f1') r(v) where v = 'sent'$q$, 1);
select tests.must_fail('le mentor se signale lui-même', $q$select public.report_user('autre', null, '00000000-0000-0000-0000-0000000000e1')$q$);
reset role;

select tests.must_count('la base a retrouvé les bonnes personnes, et nettoyé le mot',
  $q$select * from public.mentorat_reports where
     (reporter_role = 'student' and reporter_id = '00000000-0000-0000-0000-00000000000a' and reported_id = '00000000-0000-0000-0000-00000000000c' and reason = 'argent' and comment = 'Il m''a demandé 50 €')
     or (reporter_role = 'mentor' and reporter_id = '00000000-0000-0000-0000-00000000000c' and reported_id = '00000000-0000-0000-0000-00000000000a' and booking_id = '00000000-0000-0000-0000-0000000000f1')$q$, 2);

insert into public.mentorat_reports (reporter_id, reporter_role, reported_id, reason, status, handled_at, handled_by)
  select '00000000-0000-0000-0000-00000000000b', 'student', '00000000-0000-0000-0000-00000000000d', 'autre', 'dismissed', now(), 'Test'
  from generate_series(1, 10);
set local role authenticated;
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-00000000000b","role":"authenticated"}';
select tests.must_fail('B, 10 signalements aujourd''hui : le 11e attend demain', $q$select public.report_user('autre', null, '00000000-0000-0000-0000-0000000000e1')$q$);
reset role;

set local role service_role;
select tests.must_count('le serveur du site lit les signalements ouverts', $q$select * from public.mentorat_reports where status = 'open'$q$, 2);
select tests.must_fail('le serveur classe un signalement sans dire qui', $q$update public.mentorat_reports set status = 'handled', handled_at = now() where status = 'open'$q$);
update public.mentorat_reports set status = 'handled', handled_at = now(), handled_by = 'Aymane' where reporter_role = 'student' and status = 'open';
reset role;

set local role authenticated;
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-00000000000a","role":"authenticated"}';
select tests.must_count('traité, A peut signaler à nouveau la même personne',
  $q$select * from public.report_user('harcelement', null, '00000000-0000-0000-0000-0000000000e1') r(v) where v = 'sent'$q$, 1);
reset role;

delete from auth.users where id = '00000000-0000-0000-0000-00000000000c';
select tests.must_count('le mentor supprime son compte : les signalements restent',
  $q$select * from public.mentorat_reports where reporter_role = 'mentor' and reporter_id is null
     union all select * from public.mentorat_reports where reporter_role = 'student' and reporter_id = '00000000-0000-0000-0000-00000000000a' and reported_id is null$q$, 3);
rollback;

-- ───────────── bloquer : dans les deux sens, les demandes en cours annulées, personne ne lit les blocages ─────────────
begin;
update public.profiles set first_name = 'Aymen', last_name = 'Amri' where id = '00000000-0000-0000-0000-00000000000a';
insert into public.mentors (id, user_id, first_name, last_name, city, is_active) values
  ('00000000-0000-0000-0000-0000000000e1', '00000000-0000-0000-0000-00000000000c', 'Yassine', 'Kadiri', 'Lyon', true),
  ('00000000-0000-0000-0000-0000000000e2', '00000000-0000-0000-0000-00000000000d', 'Nadia', 'Daoud', 'Lille', true);
insert into public.bookings (id, student_id, mentor_id, starts_at, status) values
  ('00000000-0000-0000-0000-0000000000f1', '00000000-0000-0000-0000-00000000000a', '00000000-0000-0000-0000-0000000000e1', now() + interval '2 days', 'confirmed'),
  ('00000000-0000-0000-0000-0000000000f2', '00000000-0000-0000-0000-00000000000a', '00000000-0000-0000-0000-0000000000e1', now() + interval '3 days', 'pending'),
  ('00000000-0000-0000-0000-0000000000f3', '00000000-0000-0000-0000-00000000000b', '00000000-0000-0000-0000-0000000000e1', now() + interval '2 days 1 hour', 'pending'),
  ('00000000-0000-0000-0000-0000000000f4', '00000000-0000-0000-0000-00000000000a', '00000000-0000-0000-0000-0000000000e2', now() + interval '2 days', 'pending');
set local role anon;
select tests.must_fail('anon bloque', $q$select public.block_user('00000000-0000-0000-0000-0000000000e1')$q$);
select tests.must_fail('anon lit les blocages', 'select * from public.mentorat_blocks');
select tests.must_fail('anon sonde un blocage', $q$select public.blocked_with('00000000-0000-0000-0000-00000000000c')$q$);
reset role;

set local role authenticated;
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-00000000000b","role":"authenticated"}';
select tests.must_fail('B bloque par une demande qui n''est pas la sienne', $q$select public.block_user(null, '00000000-0000-0000-0000-0000000000f1')$q$);

-- Le mentor C bloque l'étudiant A depuis une demande reçue.
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-00000000000c","role":"authenticated"}';
select tests.must_fail('le mentor se bloque lui-même', $q$select public.block_user('00000000-0000-0000-0000-0000000000e1')$q$);
select public.block_user(null, '00000000-0000-0000-0000-0000000000f2');
select public.block_user(null, '00000000-0000-0000-0000-0000000000f2');
select tests.must_count('bloquer deux fois ne crée qu''un blocage', 'select * from public.my_blocks()', 1);
select tests.must_count('le mentor retrouve « Aymen A. » dans ses blocages', $q$select * from public.my_blocks() where name = 'Aymen A.' and not is_mentor$q$, 1);
select tests.must_count('le mentor ne voit plus les demandes de A', $q$select * from public.mentor_requests() where id in ('00000000-0000-0000-0000-0000000000f1', '00000000-0000-0000-0000-0000000000f2')$q$, 0);
select tests.must_count('… mais toujours celle de B', $q$select * from public.mentor_requests() where id = '00000000-0000-0000-0000-0000000000f3' and status = 'pending'$q$, 1);
select tests.must_fail('le mentor lit les blocages à la main', 'select * from public.mentorat_blocks');
select tests.must_fail('le mentor écrit un blocage à la main',
  $q$insert into public.mentorat_blocks (blocker_id, blocked_id) values (auth.uid(), '00000000-0000-0000-0000-00000000000b')$q$);
select tests.must_count('blocked_with ne sonde qu''autour de soi : rien entre A et D', $q$select 1 where public.blocked_with('00000000-0000-0000-0000-00000000000d')$q$, 0);

set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-00000000000a","role":"authenticated"}';
select tests.must_count('les demandes en cours entre A et le mentor sont annulées, par le mentor',
  $q$select * from public.bookings where id in ('00000000-0000-0000-0000-0000000000f1', '00000000-0000-0000-0000-0000000000f2') and status = 'cancelled' and cancelled_by = 'mentor'$q$, 2);
select tests.must_count('… pas celle de A avec un autre mentor', $q$select * from public.bookings where id = '00000000-0000-0000-0000-0000000000f4' and status = 'pending'$q$, 1);
select tests.must_count('A ne voit plus la fiche du mentor qui l''a bloqué', $q$select * from public.mentors where id = '00000000-0000-0000-0000-0000000000e1'$q$, 0);
select tests.must_count('… mais toujours les autres mentors', $q$select * from public.mentors where id = '00000000-0000-0000-0000-0000000000e2'$q$, 1);
select tests.must_fail('A redemande un appel au mentor qui l''a bloqué',
  $q$insert into public.bookings (student_id, mentor_id, starts_at) values (auth.uid(), '00000000-0000-0000-0000-0000000000e1', now() + interval '4 days')$q$);
select tests.must_count('A ne voit pas le blocage dont il est l''objet', 'select * from public.my_blocks()', 0);
reset role;
select public.unblock_user(k.id) from public.mentorat_blocks k where k.blocker_id = '00000000-0000-0000-0000-00000000000c';
select tests.must_count('A ne peut pas lever le blocage posé par le mentor', $q$select * from public.mentorat_blocks where blocker_id = '00000000-0000-0000-0000-00000000000c'$q$, 1);

-- L'étudiant A bloque la mentor D depuis sa fiche.
set local role authenticated;
select public.block_user('00000000-0000-0000-0000-0000000000e2');
select tests.must_count('A bloque une mentor : elle disparaît de sa liste', $q$select * from public.mentors where id = '00000000-0000-0000-0000-0000000000e2'$q$, 0);
select tests.must_count('… sa demande en attente est annulée, par l''étudiant',
  $q$select * from public.bookings where id = '00000000-0000-0000-0000-0000000000f4' and status = 'cancelled' and cancelled_by = 'student'$q$, 1);
select tests.must_count('A retrouve « Nadia D. », mentor, dans ses blocages', $q$select * from public.my_blocks() where name = 'Nadia D.' and is_mentor$q$, 1);
reset role;

select tests.must_count('deux blocages enregistrés', $q$select * from public.mentorat_blocks$q$, 2);
set local role authenticated;
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-00000000000b","role":"authenticated"}';
select tests.must_count('B voit toujours les deux mentors', $q$select * from public.mentors where id in ('00000000-0000-0000-0000-0000000000e1', '00000000-0000-0000-0000-0000000000e2')$q$, 2);

-- Débloquer.
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-00000000000a","role":"authenticated"}';
select public.unblock_user(b.id) from public.my_blocks() b;
select tests.must_count('A débloque la mentor : elle revient', $q$select * from public.mentors where id = '00000000-0000-0000-0000-0000000000e2'$q$, 1);
select tests.must_count('… et la demande annulée ne revient pas', $q$select * from public.bookings where id = '00000000-0000-0000-0000-0000000000f4' and status = 'cancelled'$q$, 1);
select tests.must_count('le blocage du mentor C, lui, tient toujours', $q$select * from public.mentors where id = '00000000-0000-0000-0000-0000000000e1'$q$, 0);
reset role;
rollback;

-- ───────────── messagerie : ouverte quand le mentor accepte, lue seulement par les deux participants ─────────────
begin;
update public.profiles set first_name = 'Aymen', last_name = 'Amri' where id = '00000000-0000-0000-0000-00000000000a';
insert into public.mentors (id, user_id, first_name, last_name, city, is_active) values
  ('00000000-0000-0000-0000-0000000000e1', '00000000-0000-0000-0000-00000000000c', 'Yassine', 'Kadiri', 'Lyon', true);
insert into public.mentor_trust (user_id, birth_year, charter_version, verified_at, verified_proof, verified_by)
  values ('00000000-0000-0000-0000-00000000000c', 1998, public.mentor_charter_version(), now(), 'linkedin', 'Aymane');
insert into public.bookings (id, student_id, mentor_id, starts_at, status) values
  ('00000000-0000-0000-0000-0000000000f1', '00000000-0000-0000-0000-00000000000a', '00000000-0000-0000-0000-0000000000e1', now() + interval '2 days', 'pending');
set local role anon;
select tests.must_fail('anon lit les messages', 'select * from public.messages');
select tests.must_fail('anon liste des conversations', 'select * from public.my_conversations()');
reset role;

set local role authenticated;
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-00000000000a","role":"authenticated"}';
select tests.must_count('demande en attente : pas encore de conversation', 'select * from public.my_conversations()', 0);
select tests.must_fail('A crée une conversation à la main',
  $q$insert into public.conversations (student_id, mentor_id) values (auth.uid(), '00000000-0000-0000-0000-0000000000e1')$q$);

set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-00000000000c","role":"authenticated"}';
update public.bookings set status = 'confirmed' where id = '00000000-0000-0000-0000-0000000000f1';

set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-00000000000a","role":"authenticated"}';
select tests.must_count('le mentor accepte : la conversation s''ouvre, avec son nom',
  $q$select * from public.my_conversations() where as_role = 'student' and other_name = 'Yassine Kadiri' and can_write and unread = 0$q$, 1);
select tests.must_count('A la retrouve depuis la demande', $q$select 1 where public.conversation_for_booking('00000000-0000-0000-0000-0000000000f1') is not null$q$, 1);
insert into public.messages (conversation_id, body) select id, '  Salut Yassine !  ' from public.my_conversations();
select tests.must_count('A écrit : son nom et l''heure viennent de la base, le texte est nettoyé',
  $q$select * from public.messages where sender_id = auth.uid() and body = 'Salut Yassine !'$q$, 1);
select tests.must_fail('A écrit au nom du mentor',
  $q$insert into public.messages (conversation_id, body, sender_id) select id, 'Faux', '00000000-0000-0000-0000-00000000000c' from public.my_conversations()$q$);
select tests.must_fail('A antidate un message',
  $q$insert into public.messages (conversation_id, body, created_at) select id, 'Hier', now() - interval '1 day' from public.my_conversations()$q$);
select tests.must_fail('A envoie un message vide', $q$insert into public.messages (conversation_id, body) select id, '   ' from public.my_conversations()$q$);
select tests.must_fail('A envoie plus de 2000 caractères', $q$insert into public.messages (conversation_id, body) select id, repeat('x', 2001) from public.my_conversations()$q$);
select tests.must_fail('A change l''auteur ou l''heure de son message (seul le texte se modifie)',
  $q$update public.messages set created_at = now() - interval '1 day'$q$);
select tests.must_fail('A lit les conversations à la main', 'select * from public.conversations');
select tests.must_fail('A marque lu à la place du mentor', 'update public.conversations set mentor_read_at = now()');

reset role;
-- L'identifiant de la conversation, comme si B l'avait deviné.
create temp table conv_ids on commit drop as select id from public.conversations;
grant select on conv_ids to authenticated;
set local role authenticated;
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-00000000000b","role":"authenticated"}';
select tests.must_count('B ne voit aucune conversation', 'select * from public.my_conversations()', 0);
select tests.must_count('B ne lit aucun message', 'select * from public.messages', 0);
select tests.must_count('B ne retrouve pas la conversation depuis la demande', $q$select 1 where public.conversation_for_booking('00000000-0000-0000-0000-0000000000f1') is not null$q$, 0);
select tests.must_fail('B écrit dans la conversation de A', $q$insert into public.messages (conversation_id, body) select id, 'Coucou' from conv_ids$q$);
select public.mark_conversation_read(id) from conv_ids;

set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-00000000000c","role":"authenticated"}';
select tests.must_count('le mentor voit « Aymen A. » et 1 message non lu (B n''a rien pu marquer lu)',
  $q$select * from public.my_conversations() where as_role = 'mentor' and other_name = 'Aymen A.' and unread = 1 and last_body = 'Salut Yassine !' and not last_from_me$q$, 1);
select public.mark_conversation_read(id) from public.my_conversations();
select tests.must_count('le mentor a lu : plus de non lu', 'select * from public.my_conversations() where unread = 0', 1);
insert into public.messages (conversation_id, body) select id, 'Salut Aymen, dis-moi tout.' from public.my_conversations();

set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-00000000000a","role":"authenticated"}';
select tests.must_count('A voit la réponse, non lue', $q$select * from public.my_conversations() where unread = 1 and last_body = 'Salut Aymen, dis-moi tout.'$q$, 1);
insert into public.messages (conversation_id, body) select c.id, 'm' || g from public.my_conversations() c, generate_series(1, 29) g;
select tests.must_fail('A, 30 messages en une minute : le 31e attend', $q$insert into public.messages (conversation_id, body) select id, 'Encore' from public.my_conversations()$q$);
reset role;

-- Mentor suspendu : la conversation reste lisible, plus personne n'y écrit.
delete from public.messages where body ~ '^m[0-9]+$';
update public.mentors set is_active = false where id = '00000000-0000-0000-0000-0000000000e1';
set local role authenticated;
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-00000000000a","role":"authenticated"}';
select tests.must_count('mentor suspendu : A relit la conversation', 'select * from public.messages', 2);
select tests.must_fail('mentor suspendu : A ne peut plus écrire', $q$insert into public.messages (conversation_id, body) select id, 'Tu es là ?' from public.my_conversations()$q$);
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-00000000000c","role":"authenticated"}';
select tests.must_fail('mentor suspendu : il ne peut plus écrire', $q$insert into public.messages (conversation_id, body) select id, 'Je reviens' from public.my_conversations()$q$);
reset role;

-- Blocage : la conversation disparaît pour les deux.
update public.mentors set is_active = true where id = '00000000-0000-0000-0000-0000000000e1';
set local role authenticated;
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-00000000000a","role":"authenticated"}';
select public.block_user('00000000-0000-0000-0000-0000000000e1');
select tests.must_count('A bloque le mentor : plus de conversation', 'select * from public.my_conversations()', 0);
select tests.must_count('… ni de messages', 'select * from public.messages', 0);
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-00000000000c","role":"authenticated"}';
select tests.must_count('… pour le mentor non plus', 'select * from public.messages', 0);
select tests.must_fail('le mentor bloqué n''écrit plus', $q$insert into public.messages (conversation_id, body) select id, 'Pourquoi ?' from conv_ids$q$);
select tests.must_count('le canal temps réel lui est fermé', $q$select 1 from conv_ids where public.is_conversation_topic('conv:' || id)$q$, 0);
select tests.must_count('la conversation ne se retrouve plus depuis la demande', $q$select 1 where public.conversation_for_booking('00000000-0000-0000-0000-0000000000f1') is not null$q$, 0);
reset role;
rollback;

-- ───────────── notifications : les téléphones et le journal des alertes ─────────────
begin;
set local role authenticated;
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-00000000000a","role":"authenticated"}';
select public.register_push_token('ExponentPushToken[telephone-1]', 'ios');
select tests.must_count('A voit le jeton de son téléphone', 'select * from public.push_tokens', 1);
select tests.must_fail('A écrit un jeton à la main pour B',
  $q$insert into public.push_tokens (token, user_id, platform) values ('ExponentPushToken[x]', '00000000-0000-0000-0000-00000000000b', 'ios')$q$);
select tests.must_fail('A enregistre un jeton qui n''est pas un jeton Expo', $q$select public.register_push_token('https://pirate.example', 'ios')$q$);
select tests.must_fail('A lit le journal des alertes', 'select * from public.notification_events');
select tests.must_fail('A écrit dans le journal des alertes',
  $q$insert into public.notification_events (subject_id, event) values (gen_random_uuid(), 'booking_created')$q$);

set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-00000000000b","role":"authenticated"}';
select tests.must_count('B ne voit pas le jeton de A', 'select * from public.push_tokens', 0);
delete from public.push_tokens where token = 'ExponentPushToken[telephone-1]';
select public.register_push_token('ExponentPushToken[telephone-1]', 'ios');
select tests.must_count('B se connecte sur le même téléphone : le jeton passe à B', 'select * from public.push_tokens', 1);

set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-00000000000a","role":"authenticated"}';
select tests.must_count('A ne reçoit plus rien sur ce téléphone', 'select * from public.push_tokens', 0);
reset role;
set local role anon;
select tests.must_fail('anon enregistre un jeton', $q$select public.register_push_token('ExponentPushToken[y]', 'ios')$q$);
select tests.must_fail('anon lit les jetons', 'select * from public.push_tokens');
reset role;
set local role service_role;
insert into public.notification_events (subject_id, event) values ('00000000-0000-0000-0000-0000000000f9', 'booking_created');
select tests.must_fail('le serveur n''envoie pas deux fois la même alerte',
  $q$insert into public.notification_events (subject_id, event) values ('00000000-0000-0000-0000-0000000000f9', 'booking_created')$q$);
rollback;

-- ───────────── webhook : la base prévient le site, « annulée par qui » ─────────────
-- Faux coffre et faux pg_net : les appels sont enregistrés au lieu d'être envoyés.
create schema if not exists vault;
create table vault.decrypted_secrets (name text primary key, decrypted_secret text);
create schema if not exists net;
create table tests.webhook_calls (url text, body jsonb, headers jsonb);
create function net.http_post(url text, body jsonb, headers jsonb, timeout_milliseconds int) returns bigint
  language sql as $$ insert into tests.webhook_calls values (url, body, headers) returning 1 $$;
grant select on tests.webhook_calls to authenticated;

begin;
insert into vault.decrypted_secrets values ('notify_webhook_url', 'https://site.test/api/hooks/notify'), ('notify_webhook_secret', 'secret-test');
insert into public.mentors (id, user_id, first_name, last_name, city, is_active) values
  ('00000000-0000-0000-0000-0000000000e1', '00000000-0000-0000-0000-00000000000c', 'Yassine', 'Kadiri', 'Lyon', true),
  ('00000000-0000-0000-0000-0000000000e2', '00000000-0000-0000-0000-00000000000d', 'Nadia', 'Daoud', 'Lille', false);
set local role authenticated;
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-00000000000a","role":"authenticated"}';
insert into public.bookings (id, student_id, mentor_id, starts_at, topic) values
  ('00000000-0000-0000-0000-0000000000f1', auth.uid(), '00000000-0000-0000-0000-0000000000e1', now() + interval '2 days', 'Visa');
-- Une demande à la fois par étudiant (30/10) : la seconde est écrite par la base, le webhook part pareil.
reset role;
set local request.jwt.claims = '{}';
insert into public.bookings (id, student_id, mentor_id, starts_at, topic) values
  ('00000000-0000-0000-0000-0000000000f2', '00000000-0000-0000-0000-00000000000a', '00000000-0000-0000-0000-0000000000e1', now() + interval '3 days', 'CAF');
set local role authenticated;
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-00000000000a","role":"authenticated"}';
select tests.must_count('nouvelle demande : la base prévient le site, avec le secret',
  $q$select * from tests.webhook_calls where body ->> 'event' = 'booking_created' and headers ->> 'x-webhook-secret' = 'secret-test' and url = 'https://site.test/api/hooks/notify'$q$, 2);
select tests.must_count('le webhook n''envoie ni nom, ni sujet, ni date : seulement l''événement et l''identifiant',
  $q$select * from tests.webhook_calls where (select count(*) from jsonb_object_keys(body)) <> 2$q$, 0);
select tests.must_fail('A écrit « annulée par le mentor » à la main', $q$update public.bookings set cancelled_by = 'mentor' where id = '00000000-0000-0000-0000-0000000000f1'$q$);
select tests.must_fail('A appelle le webhook à la main', 'select public.notify_webhook()');
update public.bookings set status = 'cancelled' where id = '00000000-0000-0000-0000-0000000000f2';
select tests.must_count('A annule : « annulée par l''étudiant »', $q$select * from public.bookings where id = '00000000-0000-0000-0000-0000000000f2' and cancelled_by = 'student'$q$, 1);
select tests.must_count('… et le site est prévenu d''une annulation', $q$select * from tests.webhook_calls where body ->> 'event' = 'booking_cancelled'$q$, 1);

set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-00000000000c","role":"authenticated"}';
update public.bookings set status = 'cancelled' where id = '00000000-0000-0000-0000-0000000000f1';
select tests.must_count('le mentor décline : « annulée par le mentor » et réponse envoyée',
  $q$select * from tests.webhook_calls where body ->> 'event' = 'booking_answered' and body ->> 'id' = '00000000-0000-0000-0000-0000000000f1'$q$, 1);
update public.bookings set topic = topic where id = '00000000-0000-0000-0000-0000000000f1';
select tests.must_count('une mise à jour sans changement de statut ne prévient personne', $q$select * from tests.webhook_calls$q$, 4);

reset role;
insert into public.mentor_trust (user_id, birth_year, charter_version, verified_at, verified_proof, verified_by)
  values ('00000000-0000-0000-0000-00000000000d', 1998, public.mentor_charter_version(), now(), 'linkedin', 'Aymane');
update public.mentors set is_active = true where id = '00000000-0000-0000-0000-0000000000e2';
select tests.must_count('fiche validée : le site est prévenu', $q$select * from tests.webhook_calls where body ->> 'event' = 'mentor_validated'$q$, 1);
update public.mentors set city = 'Lille' where id = '00000000-0000-0000-0000-0000000000e2';
select tests.must_count('une fiche déjà validée qu''on modifie ne prévient plus', $q$select * from tests.webhook_calls where body ->> 'event' = 'mentor_validated'$q$, 1);

-- Sans secret (copie locale, base de test) : rien ne part, et la réservation passe quand même.
delete from vault.decrypted_secrets;
delete from tests.webhook_calls;
set local role authenticated;
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-00000000000a","role":"authenticated"}';
insert into public.bookings (student_id, mentor_id, starts_at) values (auth.uid(), '00000000-0000-0000-0000-0000000000e1', now() + interval '5 days');
select tests.must_count('sans secret, la demande est enregistrée et rien ne part', $q$select * from tests.webhook_calls$q$, 0);
reset role;
rollback;

-- Le webhook en panne (pg_net absent) ne bloque jamais une réservation.
begin;
drop function net.http_post(text, jsonb, jsonb, int);
insert into vault.decrypted_secrets values ('notify_webhook_url', 'https://site.test/api/hooks/notify'), ('notify_webhook_secret', 'secret-test');
insert into public.mentors (id, user_id, first_name, last_name, city, is_active) values
  ('00000000-0000-0000-0000-0000000000e1', '00000000-0000-0000-0000-00000000000c', 'Yassine', 'Kadiri', 'Lyon', true);
set local role authenticated;
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-00000000000a","role":"authenticated"}';
insert into public.bookings (student_id, mentor_id, starts_at) values (auth.uid(), '00000000-0000-0000-0000-0000000000e1', now() + interval '2 days');
select tests.must_count('webhook en panne : la demande est quand même enregistrée', 'select * from public.bookings', 1);
reset role;
rollback;

-- Un message prévient le site (le site décide ensuite s'il alerte : une fois par série non lue).
begin;
insert into vault.decrypted_secrets values ('notify_webhook_url', 'https://site.test/api/hooks/notify'), ('notify_webhook_secret', 'secret-test');
insert into public.mentors (id, user_id, first_name, last_name, city, is_active) values
  ('00000000-0000-0000-0000-0000000000e1', '00000000-0000-0000-0000-00000000000c', 'Yassine', 'Kadiri', 'Lyon', true);
insert into public.bookings (id, student_id, mentor_id, starts_at, status) values
  ('00000000-0000-0000-0000-0000000000f1', '00000000-0000-0000-0000-00000000000a', '00000000-0000-0000-0000-0000000000e1', now() + interval '2 days', 'pending');
set local role authenticated;
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-00000000000c","role":"authenticated"}';
update public.bookings set status = 'confirmed' where id = '00000000-0000-0000-0000-0000000000f1';
select tests.must_count('le canal temps réel est ouvert aux deux participants',
  $q$select 1 from (select ('conv:' || id) t from public.my_conversations()) x where public.is_conversation_topic(x.t)$q$, 1);
select tests.must_count('un canal mal formé est refusé, sans erreur', $q$select 1 where public.is_conversation_topic('conv:pas-un-uuid')$q$, 0);
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-00000000000a","role":"authenticated"}';
insert into public.messages (conversation_id, body) select id, 'Merci !' from public.my_conversations();
select tests.must_count('nouveau message : la base prévient le site, sans le texte',
  $q$select * from tests.webhook_calls where body ->> 'event' = 'message_created' and not (body ? 'body')$q$, 1);
reset role;
rollback;

-- ───────────── couvertures : seul le créateur du groupe ou de l'événement dépose la photo ─────────────
select tests.must_count('les buckets photos et pièces jointes sont privés',
  $q$select 1 from storage.buckets where id in ('covers', 'post-photos', 'message-files') and not public$q$, 3);
begin;
insert into public.groups (id, name, city, created_by) values
  ('00000000-0000-0000-0000-0000000000c2', 'Groupe de C', 'Lyon', '00000000-0000-0000-0000-00000000000c');
insert into public.events (id, title, city, place, starts_at, created_by) values
  ('00000000-0000-0000-0000-0000000000d2', 'Soirée de C', 'Lyon', 'Bellecour', now() + interval '3 days', '00000000-0000-0000-0000-00000000000c');
set local role authenticated;
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-00000000000c","role":"authenticated"}';
insert into storage.objects (bucket_id, name) values
  ('covers', 'groups/00000000-0000-0000-0000-0000000000c2/m1abc2.jpg'),
  ('covers', 'events/00000000-0000-0000-0000-0000000000d2/m1abc3.jpg');
update public.groups set cover_path = 'groups/00000000-0000-0000-0000-0000000000c2/m1abc2.jpg' where id = '00000000-0000-0000-0000-0000000000c2';
update public.events set cover_path = 'events/00000000-0000-0000-0000-0000000000d2/m1abc3.jpg' where id = '00000000-0000-0000-0000-0000000000d2';
select tests.must_count('le créateur pose la photo de son groupe et de son événement',
  $q$select 1 from public.groups where cover_path is not null union all select 1 from public.events where cover_path is not null$q$, 2);
select tests.must_fail('le créateur met un lien externe en couverture',
  $q$update public.groups set cover_path = 'https://pirate.example/pixel.jpg' where id = '00000000-0000-0000-0000-0000000000c2'$q$);
select tests.must_fail('le créateur pointe sa couverture vers un autre groupe',
  $q$update public.groups set cover_path = 'groups/00000000-0000-0000-0000-0000000000c1/m1abc2.jpg' where id = '00000000-0000-0000-0000-0000000000c2'$q$);
select tests.must_fail('C dépose une couverture dans le dossier d''un groupe qui n''est pas le sien',
  $q$insert into storage.objects (bucket_id, name) values ('covers', 'groups/00000000-0000-0000-0000-0000000000c1/pirate.jpg')$q$);
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-00000000000a","role":"authenticated"}';
select tests.must_fail('un étudiant dépose une couverture sur le groupe du mentor',
  $q$insert into storage.objects (bucket_id, name) values ('covers', 'groups/00000000-0000-0000-0000-0000000000c2/pirate.jpg')$q$);
select tests.must_fail('… ou à la racine du bucket', $q$insert into storage.objects (bucket_id, name) values ('covers', 'pirate.jpg')$q$);
update public.groups set cover_path = null where id = '00000000-0000-0000-0000-0000000000c2';
delete from storage.objects where bucket_id = 'covers';
select tests.must_count('l''étudiant voit les couvertures, sans pouvoir les retirer ni les changer',
  $q$select 1 from storage.objects where bucket_id = 'covers' union all select 1 from public.groups where cover_path is not null$q$, 3);
set local role anon;
set local request.jwt.claims = '{}';
select tests.must_count('anon ne voit aucune couverture', $q$select * from storage.objects where bucket_id = 'covers'$q$, 0);
rollback;

-- ───────────── photos des publications : membres du groupe, chacun dans son dossier ─────────────
begin;
set local role authenticated;
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-00000000000a","role":"authenticated"}';
select tests.must_fail('A dépose une photo dans un groupe dont il n''est pas membre',
  $q$insert into storage.objects (bucket_id, name) values ('post-photos', '00000000-0000-0000-0000-0000000000c1/00000000-0000-0000-0000-00000000000a/m1abc2.jpg')$q$);
insert into public.group_members (group_id) values ('00000000-0000-0000-0000-0000000000c1');
insert into storage.objects (bucket_id, name) values ('post-photos', '00000000-0000-0000-0000-0000000000c1/00000000-0000-0000-0000-00000000000a/m1abc2.jpg');
select tests.must_fail('A dépose une photo dans le dossier de B',
  $q$insert into storage.objects (bucket_id, name) values ('post-photos', '00000000-0000-0000-0000-0000000000c1/00000000-0000-0000-0000-00000000000b/m1abc2.jpg')$q$);
insert into public.posts (group_id, image_path) values ('00000000-0000-0000-0000-0000000000c1', '00000000-0000-0000-0000-0000000000c1/00000000-0000-0000-0000-00000000000a/m1abc2.jpg');
select tests.must_count('A publie une photo sans texte, le fil la montre',
  $q$select * from public.posts_with_author where image_path like '%/m1abc2.jpg' and body = ''$q$, 1);
select tests.must_fail('A publie la photo de quelqu''un d''autre',
  $q$insert into public.posts (group_id, image_path) values ('00000000-0000-0000-0000-0000000000c1', '00000000-0000-0000-0000-0000000000c1/00000000-0000-0000-0000-00000000000b/m1abc2.jpg')$q$);
select tests.must_fail('A publie un lien externe comme photo',
  $q$insert into public.posts (group_id, image_path) values ('00000000-0000-0000-0000-0000000000c1', 'https://pirate.example/pixel.jpg')$q$);
select tests.must_fail('A publie une publication vide', $q$insert into public.posts (group_id, body) values ('00000000-0000-0000-0000-0000000000c1', '   ')$q$);
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-00000000000b","role":"authenticated"}';
select tests.must_count('B, pas membre, ne voit pas la photo', $q$select * from storage.objects where bucket_id = 'post-photos'$q$, 0);
delete from storage.objects where bucket_id = 'post-photos';
insert into public.group_members (group_id) values ('00000000-0000-0000-0000-0000000000c1');
select tests.must_count('B rejoint le groupe : il voit la photo (et n''a rien pu supprimer)', $q$select * from storage.objects where bucket_id = 'post-photos'$q$, 1);
rollback;

-- ───────────── pièces jointes : seulement les deux participants, jamais après un blocage ─────────────
begin;
insert into public.mentors (id, user_id, first_name, last_name, city, is_active) values
  ('00000000-0000-0000-0000-0000000000e1', '00000000-0000-0000-0000-00000000000c', 'Yassine', 'Kadiri', 'Lyon', true);
insert into public.mentor_trust (user_id, birth_year, charter_version, verified_at, verified_proof, verified_by)
  values ('00000000-0000-0000-0000-00000000000c', 1998, public.mentor_charter_version(), now(), 'linkedin', 'Aymane');
insert into public.bookings (id, student_id, mentor_id, starts_at, status) values
  ('00000000-0000-0000-0000-0000000000f1', '00000000-0000-0000-0000-00000000000a', '00000000-0000-0000-0000-0000000000e1', now() + interval '2 days', 'confirmed');
insert into public.conversations (student_id, mentor_id) values ('00000000-0000-0000-0000-00000000000a', '00000000-0000-0000-0000-0000000000e1') on conflict do nothing;
create temp table conv on commit drop as select id from public.conversations;
grant select on conv to authenticated;
set local role authenticated;
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-00000000000a","role":"authenticated"}';
insert into storage.objects (bucket_id, name) select 'message-files', id || '/m1abc2.jpg' from conv;
insert into public.messages (conversation_id, attachment_path, attachment_name, attachment_type, attachment_size)
  select id, id || '/m1abc2.jpg', 'passeport.jpg', 'image/jpeg', 240000 from conv;
select tests.must_count('A envoie une photo sans texte au mentor : la liste montre « 📎 passeport.jpg »',
  $q$select * from public.my_conversations() where last_body = '📎 passeport.jpg'$q$, 1);
select tests.must_fail('A annonce une pièce jointe sans fichier',
  $q$insert into public.messages (conversation_id, attachment_name, attachment_type, attachment_size) select id, 'x.pdf', 'application/pdf', 10 from conv$q$);
select tests.must_fail('A pointe vers le dossier d''une autre conversation',
  $q$insert into public.messages (conversation_id, attachment_path, attachment_name, attachment_type, attachment_size) select id, '00000000-0000-0000-0000-000000000099/m1abc2.jpg', 'x.jpg', 'image/jpeg', 10 from conv$q$);
select tests.must_fail('A déguise un PDF en photo',
  $q$insert into public.messages (conversation_id, attachment_path, attachment_name, attachment_type, attachment_size) select id, id || '/m1abc2.jpg', 'x.pdf', 'application/pdf', 10 from conv$q$);
select tests.must_fail('A annonce un fichier de plus de 10 Mo',
  $q$insert into public.messages (conversation_id, attachment_path, attachment_name, attachment_type, attachment_size) select id, id || '/m1abc2.jpg', 'x.jpg', 'image/jpeg', 20000000 from conv$q$);
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-00000000000c","role":"authenticated"}';
select tests.must_count('le mentor ouvre la pièce jointe', $q$select * from storage.objects where bucket_id = 'message-files'$q$, 1);
delete from storage.objects where bucket_id = 'message-files';
select tests.must_count('… sans pouvoir supprimer celle de l''étudiant', $q$select * from storage.objects where bucket_id = 'message-files'$q$, 1);
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-00000000000b","role":"authenticated"}';
select tests.must_count('B ne voit pas la pièce jointe', $q$select * from storage.objects where bucket_id = 'message-files'$q$, 0);
select tests.must_fail('B dépose un fichier dans la conversation de A', $q$insert into storage.objects (bucket_id, name) select 'message-files', id || '/pirate.jpg' from conv$q$);
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-00000000000a","role":"authenticated"}';
select public.block_user('00000000-0000-0000-0000-0000000000e1');
select tests.must_count('A bloque le mentor : plus personne n''ouvre le fichier', $q$select * from storage.objects where bucket_id = 'message-files'$q$, 0);
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-00000000000c","role":"authenticated"}';
select tests.must_count('… le mentor non plus', $q$select * from storage.objects where bucket_id = 'message-files'$q$, 0);
reset role;
-- Après 30 jours, le site retire le fichier : le message reste, avec le nom.
set local role service_role;
update public.messages set attachment_path = null where attachment_path is not null;
select tests.must_count('30 jours : le fichier part, le message et son nom restent',
  $q$select * from public.messages where attachment_name = 'passeport.jpg' and attachment_path is null$q$, 1);
rollback;

-- ───────────── Coffre « Mes documents » (08/11) ─────────────
begin;
select tests.must_count('le bucket du coffre est privé', $q$select 1 from storage.buckets where id = 'vault' and not public$q$, 1);
set local role authenticated;
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-00000000000a","role":"authenticated"}';
insert into storage.objects (bucket_id, name, metadata) values
  ('vault', '00000000-0000-0000-0000-00000000000a/passp1.jpg', '{"size": 120000, "mimetype": "image/jpeg"}');
select tests.must_fail('A dépose dans le dossier de B',
  $q$insert into storage.objects (bucket_id, name) values ('vault', '00000000-0000-0000-0000-00000000000b/pirate.jpg')$q$);
select tests.must_fail('A dépose à la racine du coffre', $q$insert into storage.objects (bucket_id, name) values ('vault', 'pirate.jpg')$q$);
select tests.must_fail('A dépose un fichier qui n''est ni JPEG ni PDF',
  $q$insert into storage.objects (bucket_id, name) values ('vault', '00000000-0000-0000-0000-00000000000a/virus1.exe')$q$);
select tests.must_fail('A dépose dans un sous-dossier',
  $q$insert into storage.objects (bucket_id, name) values ('vault', '00000000-0000-0000-0000-00000000000a/x/passp2.jpg')$q$);
insert into public.vault_documents (category, kind, title, file_path, file_type, file_size)
  values ('identity', 'passport', 'Passeport', '00000000-0000-0000-0000-00000000000a/passp1.jpg', 'image/jpeg', 1);
select tests.must_count('A range son passeport, la taille vient du stockage',
  $q$select * from public.vault_documents where file_size = 120000 and user_id = '00000000-0000-0000-0000-00000000000a'$q$, 1);
select tests.must_fail('A range un document sans fichier déposé',
  $q$insert into public.vault_documents (category, title, file_path, file_type, file_size) values ('identity', 'Faux', '00000000-0000-0000-0000-00000000000a/absent1.jpg', 'image/jpeg', 10)$q$);
select tests.must_fail('A range deux fois le même fichier',
  $q$insert into public.vault_documents (category, title, file_path, file_type, file_size) values ('identity', 'Copie', '00000000-0000-0000-0000-00000000000a/passp1.jpg', 'image/jpeg', 10)$q$);
select tests.must_fail('A choisit une rubrique inconnue',
  $q$insert into public.vault_documents (category, title, file_path, file_type, file_size) values ('secret', 'X', '00000000-0000-0000-0000-00000000000a/passp1.jpg', 'image/jpeg', 10)$q$);
select tests.must_fail('A donne un titre vide',
  $q$insert into public.vault_documents (category, title, file_path, file_type, file_size) values ('other', '   ', '00000000-0000-0000-0000-00000000000a/passp1.jpg', 'image/jpeg', 10)$q$);
select tests.must_fail('A écrit lui-même le propriétaire',
  $q$insert into public.vault_documents (user_id, category, title, file_path, file_type, file_size) values ('00000000-0000-0000-0000-00000000000b', 'other', 'X', '00000000-0000-0000-0000-00000000000b/passp1.jpg', 'image/jpeg', 10)$q$);
insert into storage.objects (bucket_id, name, metadata) values
  ('vault', '00000000-0000-0000-0000-00000000000a/fauxpdf.pdf', '{"size": 900, "mimetype": "image/jpeg"}');
select tests.must_fail('A déclare un PDF qui est une photo',
  $q$insert into public.vault_documents (category, title, file_path, file_type, file_size) values ('other', 'X', '00000000-0000-0000-0000-00000000000a/fauxpdf.pdf', 'application/pdf', 900)$q$);
update public.vault_documents set title = 'Passeport marocain', category = 'identity', kind = null;
select tests.must_count('A renomme son document', $q$select * from public.vault_documents where title = 'Passeport marocain'$q$, 1);
update public.vault_documents set expires_on = '2027-03-12';
select tests.must_count('A note la date d''expiration de son document', $q$select * from public.vault_documents where expires_on = '2027-03-12'$q$, 1);
select tests.must_fail('A note une date d''expiration absurde', $q$update public.vault_documents set expires_on = '1900-01-01'$q$);
select tests.must_fail('A remplace le fichier d''un document',
  $q$update public.vault_documents set file_path = '00000000-0000-0000-0000-00000000000a/fauxpdf.pdf'$q$);
select tests.must_fail('A change la taille enregistrée', $q$update public.vault_documents set file_size = 1$q$);
select tests.must_fail('A donne son document à B', $q$update public.vault_documents set user_id = '00000000-0000-0000-0000-00000000000b'$q$);
update storage.objects set metadata = '{"size": 1}' where bucket_id = 'vault';
select tests.must_count('A ne remplace pas un fichier déposé (aucune règle de mise à jour)',
  $q$select * from storage.objects where bucket_id = 'vault' and (metadata ->> 'size')::int > 1$q$, 2);

set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-00000000000b","role":"authenticated"}';
select tests.must_count('B ne voit pas les documents de A', $q$select * from public.vault_documents$q$, 0);
select tests.must_count('B ne voit pas les fichiers de A', $q$select * from storage.objects where bucket_id = 'vault'$q$, 0);
select tests.must_fail('B range le fichier de A dans son coffre',
  $q$insert into public.vault_documents (category, title, file_path, file_type, file_size) values ('identity', 'Volé', '00000000-0000-0000-0000-00000000000a/passp1.jpg', 'image/jpeg', 10)$q$);
update public.vault_documents set title = 'Volé';
update public.vault_documents set expires_on = '2030-01-01';
delete from public.vault_documents;
delete from storage.objects where bucket_id = 'vault';
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-00000000000a","role":"authenticated"}';
select tests.must_count('… A garde son document intact', $q$select * from public.vault_documents where title = 'Passeport marocain' and expires_on = '2027-03-12'$q$, 1);
select tests.must_count('… et ses deux fichiers', $q$select * from storage.objects where bucket_id = 'vault'$q$, 2);
reset role;

set local role anon;
select tests.must_fail('anon lit le coffre', 'select * from public.vault_documents');
select tests.must_fail('anon note une date d''expiration', $q$update public.vault_documents set expires_on = '2030-01-01'$q$);
select tests.must_count('anon ne voit aucun fichier du coffre', $q$select * from storage.objects where bucket_id = 'vault'$q$, 0);
select tests.must_fail('anon dépose dans le coffre',
  $q$insert into storage.objects (bucket_id, name) values ('vault', '00000000-0000-0000-0000-00000000000a/anon01.jpg')$q$);
reset role;

-- Limite : 200 documents par compte, et 220 fichiers déposés au plus.
set local role authenticated;
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-00000000000a","role":"authenticated"}';
insert into storage.objects (bucket_id, name, metadata)
  select 'vault', '00000000-0000-0000-0000-00000000000a/q' || lpad(g::text, 6, '0') || '.pdf', '{"size": 1000, "mimetype": "application/pdf"}'
  from generate_series(1, 200) g;
insert into public.vault_documents (category, title, file_path, file_type, file_size)
  select 'other', 'Doc ' || g, '00000000-0000-0000-0000-00000000000a/q' || lpad(g::text, 6, '0') || '.pdf', 'application/pdf', 1
  from generate_series(1, 199) g;
select tests.must_count('A a 200 documents', $q$select * from public.vault_documents$q$, 200);
select tests.must_fail('201e document refusé : coffre plein',
  $q$insert into public.vault_documents (category, title, file_path, file_type, file_size) values ('other', 'Un de trop', '00000000-0000-0000-0000-00000000000a/q000200.pdf', 'application/pdf', 1)$q$);
insert into storage.objects (bucket_id, name, metadata)
  select 'vault', '00000000-0000-0000-0000-00000000000a/r' || lpad(g::text, 6, '0') || '.pdf', '{"size": 1000, "mimetype": "application/pdf"}'
  from generate_series(1, 18) g;
select tests.must_fail('221e fichier refusé : plus de place dans le dossier',
  $q$insert into storage.objects (bucket_id, name) values ('vault', '00000000-0000-0000-0000-00000000000a/deborde.pdf')$q$);
rollback;

-- Limite : 250 Mo par compte.
begin;
set local role authenticated;
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-00000000000b","role":"authenticated"}';
insert into storage.objects (bucket_id, name, metadata)
  select 'vault', '00000000-0000-0000-0000-00000000000b/lourd' || lpad(g::text, 2, '0') || '.pdf', '{"size": 20971520, "mimetype": "application/pdf"}'
  from generate_series(1, 13) g;
insert into public.vault_documents (category, title, file_path, file_type, file_size)
  select 'studies', 'Lourd ' || g, '00000000-0000-0000-0000-00000000000b/lourd' || lpad(g::text, 2, '0') || '.pdf', 'application/pdf', 1
  from generate_series(1, 12) g;
select tests.must_count('B range 12 fichiers de 20 Mo', $q$select * from public.vault_documents$q$, 12);
select tests.must_fail('13e fichier de 20 Mo refusé : plus de 250 Mo',
  $q$insert into public.vault_documents (category, title, file_path, file_type, file_size) values ('studies', 'Lourd 13', '00000000-0000-0000-0000-00000000000b/lourd13.pdf', 'application/pdf', 1)$q$);
reset role;
-- Le compte supprimé emporte ses documents (les fichiers, eux, sont retirés par le site).
delete from auth.users where id = '00000000-0000-0000-0000-00000000000b';
select tests.must_count('compte supprimé : plus aucun document', $q$select * from public.vault_documents$q$, 0);
rollback;

-- ───────────── cœurs, alertes de la communauté, un téléphone par compte (09/11) ─────────────
begin;
insert into vault.decrypted_secrets values ('notify_webhook_url', 'https://site.test/api/hooks/notify'), ('notify_webhook_secret', 'secret-test');
insert into public.group_members (group_id, user_id) values
  ('00000000-0000-0000-0000-0000000000c1', '00000000-0000-0000-0000-00000000000a'),
  ('00000000-0000-0000-0000-0000000000c1', '00000000-0000-0000-0000-00000000000b');
insert into public.posts (id, group_id, author_id, body) values
  ('00000000-0000-0000-0000-0000000000a1', '00000000-0000-0000-0000-0000000000c1', '00000000-0000-0000-0000-00000000000a', 'Qui a fait sa CAF ?');
set local role authenticated;
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-00000000000b","role":"authenticated"}';
insert into public.post_likes (post_id, user_id) values ('00000000-0000-0000-0000-0000000000a1', auth.uid());
select tests.must_count('B aime la publication de A : le compteur du fil le montre',
  $q$select * from public.posts_with_author where id = '00000000-0000-0000-0000-0000000000a1' and likes_count = 1$q$, 1);
select tests.must_count('… et la base prévient le site : la publication et qui aime, rien d''autre',
  $q$select * from tests.webhook_calls where body ->> 'event' = 'post_liked' and body ->> 'id' = '00000000-0000-0000-0000-0000000000a1'
     and body ->> 'by' = '00000000-0000-0000-0000-00000000000b' and (select count(*) from jsonb_object_keys(body)) = 3$q$, 1);
insert into public.post_likes (post_id, user_id) values ('00000000-0000-0000-0000-0000000000a1', auth.uid()) on conflict do nothing;
select tests.must_count('un double tap ne compte qu''une fois et ne prévient pas deux fois', $q$select * from tests.webhook_calls where body ->> 'event' = 'post_liked'$q$, 1);
select tests.must_fail('B aime au nom de A',
  $q$insert into public.post_likes (post_id, user_id) values ('00000000-0000-0000-0000-0000000000a1', '00000000-0000-0000-0000-00000000000a')$q$);
delete from public.post_likes where post_id = '00000000-0000-0000-0000-0000000000a1' and user_id = auth.uid();
select tests.must_count('B retire son cœur', $q$select * from public.posts_with_author where id = '00000000-0000-0000-0000-0000000000a1' and likes_count = 0$q$, 1);
insert into public.post_likes (post_id, user_id) values ('00000000-0000-0000-0000-0000000000a1', auth.uid());
insert into public.comments (post_id, body) values ('00000000-0000-0000-0000-0000000000a1', 'Moi, je t''explique !');
select tests.must_count('B commente : le site est prévenu, sans le texte',
  $q$select * from tests.webhook_calls where body ->> 'event' = 'comment_created' and (select count(*) from jsonb_object_keys(body)) = 2$q$, 1);

set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-00000000000a","role":"authenticated"}';
select tests.must_count('A, membre, voit le cœur de B', 'select * from public.post_likes', 1);
delete from public.post_likes where user_id = '00000000-0000-0000-0000-00000000000b';
select tests.must_count('A ne peut pas retirer le cœur de B', 'select * from public.post_likes', 1);

set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-00000000000c","role":"authenticated"}';
select tests.must_count('C, hors du groupe, ne voit pas qui aime', 'select * from public.post_likes', 0);
select tests.must_fail('C, hors du groupe, aime la publication',
  $q$insert into public.post_likes (post_id, user_id) values ('00000000-0000-0000-0000-0000000000a1', auth.uid())$q$);

-- Un téléphone par compte : le dernier où l'app est ouverte (Expo Go et l'ancienne installation sont oubliés).
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-00000000000a","role":"authenticated"}';
select public.register_push_token('ExponentPushToken[expo-go]', 'ios');
select public.register_push_token('ExponentPushToken[vraie-app]', 'ios');
select tests.must_count('A ouvre la vraie app : seul ce jeton reste', $q$select * from public.push_tokens where token = 'ExponentPushToken[vraie-app]'$q$, 1);
select tests.must_count('… le jeton d''Expo Go est oublié', 'select * from public.push_tokens', 1);
select tests.must_fail('A enregistre un jeton invalide', $q$select public.register_push_token('https://pirate.example', 'ios')$q$);
select tests.must_count('… et garde son jeton', 'select * from public.push_tokens', 1);
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-00000000000b","role":"authenticated"}';
select public.register_push_token('ExponentPushToken[telephone-b]', 'ios');
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-00000000000a","role":"authenticated"}';
select tests.must_count('le téléphone de B ne retire pas celui de A', 'select * from public.push_tokens', 1);
reset role;
rollback;

-- ───────────── photos visibles (09/11) : on voit la photo de ceux dont on voit le nom ─────────────
-- A et B : même groupe. C : mentor validé. D : étudiant qui a demandé un appel à C. Aucun lien entre A et D.
begin;
update public.profiles set first_name = 'Aymen', avatar_url = '00000000-0000-0000-0000-00000000000a/photoa1.jpg' where id = '00000000-0000-0000-0000-00000000000a';
update public.profiles set first_name = 'Salma', avatar_url = '00000000-0000-0000-0000-00000000000b/photob1.jpg' where id = '00000000-0000-0000-0000-00000000000b';
update public.profiles set first_name = 'Yassine', avatar_url = '00000000-0000-0000-0000-00000000000c/photoc1.jpg' where id = '00000000-0000-0000-0000-00000000000c';
update public.profiles set first_name = 'Nadia', avatar_url = '00000000-0000-0000-0000-00000000000d/photod1.jpg' where id = '00000000-0000-0000-0000-00000000000d';
insert into storage.objects (bucket_id, name) values
  ('avatars', '00000000-0000-0000-0000-00000000000a/photoa1.jpg'),
  ('avatars', '00000000-0000-0000-0000-00000000000b/photob1.jpg'),
  ('avatars', '00000000-0000-0000-0000-00000000000b/ancienne1.jpg'),
  ('avatars', '00000000-0000-0000-0000-00000000000c/photoc1.jpg'),
  ('avatars', '00000000-0000-0000-0000-00000000000d/photod1.jpg'),
  ('avatars', 'pas-un-dossier-de-compte/x.jpg');
insert into public.group_members (group_id, user_id) values
  ('00000000-0000-0000-0000-0000000000c1', '00000000-0000-0000-0000-00000000000a'),
  ('00000000-0000-0000-0000-0000000000c1', '00000000-0000-0000-0000-00000000000b');
insert into public.posts (id, group_id, author_id, body) values
  ('00000000-0000-0000-0000-0000000000a1', '00000000-0000-0000-0000-0000000000c1', '00000000-0000-0000-0000-00000000000a', 'Qui a fait sa CAF ?');
insert into public.comments (post_id, author_id, body) values
  ('00000000-0000-0000-0000-0000000000a1', '00000000-0000-0000-0000-00000000000b', 'Moi !');
insert into public.mentors (id, user_id, first_name, last_name, city, is_active) values
  ('00000000-0000-0000-0000-0000000000e1', '00000000-0000-0000-0000-00000000000c', 'Yassine', 'Kadiri', 'Lyon', true);
set local request.jwt.claims = '{}';
insert into public.bookings (id, student_id, mentor_id, starts_at, topic) values
  ('00000000-0000-0000-0000-0000000000f1', '00000000-0000-0000-0000-00000000000d', '00000000-0000-0000-0000-0000000000e1', now() + interval '2 days', 'Visa');

set local role authenticated;
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-00000000000a","role":"authenticated"}';
select tests.must_count('A voit sa photo, celle de B (même groupe) et celle de C (mentor validé)',
  $q$select * from storage.objects where bucket_id = 'avatars' and name in ('00000000-0000-0000-0000-00000000000a/photoa1.jpg', '00000000-0000-0000-0000-00000000000b/photob1.jpg', '00000000-0000-0000-0000-00000000000c/photoc1.jpg')$q$, 3);
select tests.must_count('… mais ni l''ancienne photo de B, ni D (aucun lien), ni un fichier hors dossier', $q$select * from storage.objects where bucket_id = 'avatars'$q$, 3);
select tests.must_count('avatars_of : B et C, pas D', $q$select * from public.avatars_of(array['00000000-0000-0000-0000-00000000000b', '00000000-0000-0000-0000-00000000000c', '00000000-0000-0000-0000-00000000000d']::uuid[])$q$, 2);
select tests.must_fail('A appelle la règle interne', $q$select public.can_see_person('00000000-0000-0000-0000-00000000000d')$q$);
update public.profiles set avatar_url = null where id = '00000000-0000-0000-0000-00000000000b';
select tests.must_count('A ne peut pas retirer la photo de B', $q$select * from public.avatars_of(array['00000000-0000-0000-0000-00000000000b']::uuid[])$q$, 1);
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-00000000000b","role":"authenticated"}';
select tests.must_count('le fil : la photo de l''auteur et celle de qui commente',
  $q$select 1 from public.posts_with_author where author_avatar = '00000000-0000-0000-0000-00000000000a/photoa1.jpg' and comments -> 0 ->> 'avatar' = '00000000-0000-0000-0000-00000000000b/photob1.jpg'$q$, 1);
select tests.must_count('les commentaires : la photo de qui commente',
  $q$select 1 from public.comments_with_author where author_avatar = '00000000-0000-0000-0000-00000000000b/photob1.jpg'$q$, 1);

set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-00000000000c","role":"authenticated"}';
select tests.must_count('le mentor voit la photo de l''étudiante qui lui a demandé un appel',
  $q$select * from public.mentor_requests() where student_avatar = '00000000-0000-0000-0000-00000000000d/photod1.jpg'$q$, 1);
select tests.must_count('… pas celles d''étudiants sans lien avec lui', $q$select * from storage.objects where bucket_id = 'avatars'$q$, 2);
update public.bookings set status = 'confirmed' where id = '00000000-0000-0000-0000-0000000000f1';
select tests.must_count('conversation : le mentor voit la photo de l''étudiante',
  $q$select * from public.my_conversations() where other_avatar = '00000000-0000-0000-0000-00000000000d/photod1.jpg'$q$, 1);
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-00000000000d","role":"authenticated"}';
select tests.must_count('… et l''étudiante celle de son mentor',
  $q$select * from public.my_conversations() where other_avatar = '00000000-0000-0000-0000-00000000000c/photoc1.jpg'$q$, 1);

reset role;
insert into public.mentorat_blocks (blocker_id, blocked_id) values ('00000000-0000-0000-0000-00000000000c', '00000000-0000-0000-0000-00000000000d');
set local role authenticated;
select tests.must_count('après un blocage, plus de photo dans un sens…',
  $q$select * from storage.objects where bucket_id = 'avatars' and name like '00000000-0000-0000-0000-00000000000c/%'$q$, 0);
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-00000000000c","role":"authenticated"}';
select tests.must_count('… ni dans l''autre', $q$select * from public.avatars_of(array['00000000-0000-0000-0000-00000000000d']::uuid[])$q$, 0);
reset role;
set local role anon;
set local request.jwt.claims = '{}';
select tests.must_count('anon ne voit toujours aucune photo', $q$select * from storage.objects where bucket_id = 'avatars'$q$, 0);
select tests.must_fail('anon appelle avatar_of', $q$select public.avatar_of('00000000-0000-0000-0000-00000000000c')$q$);
reset role;
rollback;

-- ───────────── avis avec photo (09/11) : l'auteur d'un avis publié montre son visage sur la fiche ─────────────
-- C : mentor validé. D a laissé un avis avec texte, B une note sans texte. A n'a aucun lien avec eux.
begin;
update public.profiles set first_name = 'Nadia', avatar_url = '00000000-0000-0000-0000-00000000000d/photod1.jpg' where id = '00000000-0000-0000-0000-00000000000d';
update public.profiles set first_name = 'Salma', avatar_url = '00000000-0000-0000-0000-00000000000b/photob1.jpg' where id = '00000000-0000-0000-0000-00000000000b';
insert into storage.objects (bucket_id, name) values
  ('avatars', '00000000-0000-0000-0000-00000000000d/photod1.jpg'),
  ('avatars', '00000000-0000-0000-0000-00000000000b/photob1.jpg');
insert into public.mentors (id, user_id, first_name, last_name, city, is_active) values
  ('00000000-0000-0000-0000-0000000000e1', '00000000-0000-0000-0000-00000000000c', 'Yassine', 'Kadiri', 'Lyon', true);
insert into public.bookings (id, student_id, mentor_id, starts_at, topic, status) values
  ('00000000-0000-0000-0000-0000000000f7', '00000000-0000-0000-0000-00000000000d', '00000000-0000-0000-0000-0000000000e1', now() - interval '2 hours', 'CAF', 'confirmed'),
  ('00000000-0000-0000-0000-0000000000f8', '00000000-0000-0000-0000-00000000000b', '00000000-0000-0000-0000-0000000000e1', now() - interval '3 hours', 'Visa', 'confirmed');
set local role authenticated;
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-00000000000d","role":"authenticated"}';
insert into public.mentor_reviews (booking_id, mentor_id, rating, comment) values ('00000000-0000-0000-0000-0000000000f7', '00000000-0000-0000-0000-0000000000e1', 5, 'Merci pour la CAF !');
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-00000000000b","role":"authenticated"}';
insert into public.mentor_reviews (booking_id, mentor_id, rating) values ('00000000-0000-0000-0000-0000000000f8', '00000000-0000-0000-0000-0000000000e1', 4);

set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-00000000000a","role":"authenticated"}';
select tests.must_count('la fiche garde l''identifiant de l''avis, jamais celui de l''étudiante',
  $q$select 1 from public.mentors where reviews -> 0 ->> 'author' = 'Nadia' and reviews -> 0 ? 'id' and reviews::text not like '%00000000-0000-0000-0000-00000000000d%'$q$, 1);
select tests.must_count('A, sans lien avec Nadia, voit la photo de son avis',
  $q$select * from public.review_avatars((select array_agg((x ->> 'id')::uuid) from public.mentors, jsonb_array_elements(reviews) x))
     where avatar_path = '00000000-0000-0000-0000-00000000000d/photod1.jpg'$q$, 1);
select tests.must_count('… et le fichier lui-même', $q$select * from storage.objects where name = '00000000-0000-0000-0000-00000000000d/photod1.jpg'$q$, 1);
select tests.must_count('une note sans texte reste anonyme : la photo de Salma reste privée',
  $q$select * from storage.objects where name = '00000000-0000-0000-0000-00000000000b/photob1.jpg'$q$, 0);
select tests.must_fail('A appelle la fabrique de la fiche', $q$select public.mentor_reviews_card('00000000-0000-0000-0000-0000000000e1')$q$);
reset role;
insert into public.mentorat_blocks (blocker_id, blocked_id) values ('00000000-0000-0000-0000-00000000000d', '00000000-0000-0000-0000-00000000000a');
set local role authenticated;
select tests.must_count('après un blocage, plus de photo d''avis',
  $q$select * from public.review_avatars((select array_agg((x ->> 'id')::uuid) from public.mentors, jsonb_array_elements(reviews) x))$q$, 0);
reset role;
set local role anon;
set local request.jwt.claims = '{}';
select tests.must_fail('anon appelle review_avatars', $q$select * from public.review_avatars(array[]::uuid[])$q$);
reset role;
rollback;

-- ───────────── modifier, supprimer (09/11) : seul l'auteur, et la base le vérifie ─────────────
begin;
insert into public.group_members (group_id, user_id) values
  ('00000000-0000-0000-0000-0000000000c1', '00000000-0000-0000-0000-00000000000a'),
  ('00000000-0000-0000-0000-0000000000c1', '00000000-0000-0000-0000-00000000000b');
insert into public.posts (id, group_id, author_id, body) values
  ('00000000-0000-0000-0000-0000000000a1', '00000000-0000-0000-0000-0000000000c1', '00000000-0000-0000-0000-00000000000a', 'Qui a fait sa CAF ?');
insert into public.comments (id, post_id, author_id, body) values
  ('00000000-0000-0000-0000-0000000000b1', '00000000-0000-0000-0000-0000000000a1', '00000000-0000-0000-0000-00000000000b', 'Moi !');
insert into public.mentors (id, user_id, first_name, last_name, city, is_active) values
  ('00000000-0000-0000-0000-0000000000e1', '00000000-0000-0000-0000-00000000000c', 'Yassine', 'Kadiri', 'Lyon', true);
insert into public.bookings (id, student_id, mentor_id, starts_at, topic) values
  ('00000000-0000-0000-0000-0000000000f1', '00000000-0000-0000-0000-00000000000a', '00000000-0000-0000-0000-0000000000e1', now() + interval '2 days', 'Visa');
set local role authenticated;
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-00000000000c","role":"authenticated"}';
update public.bookings set status = 'confirmed' where id = '00000000-0000-0000-0000-0000000000f1';
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-00000000000a","role":"authenticated"}';
insert into public.messages (conversation_id, body) select id, 'Salut Yasine !' from public.my_conversations();
reset role;
-- Un message de A envoyé il y a 20 minutes, et un du mentor.
insert into public.messages (conversation_id, sender_id, body, created_at)
  select id, '00000000-0000-0000-0000-00000000000a', 'Message d''avant', now() - interval '20 minutes' from public.conversations;
insert into public.messages (conversation_id, sender_id, body)
  select id, '00000000-0000-0000-0000-00000000000c', 'Bonjour Aymen' from public.conversations;
set local role authenticated;

-- Publications
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-00000000000a","role":"authenticated"}';
update public.posts set body = '  Qui a déjà fait sa CAF ?  ' where id = '00000000-0000-0000-0000-0000000000a1';
select tests.must_count('A modifie sa publication : texte nettoyé, « modifié », « à toi »',
  $q$select * from public.posts_with_author where body = 'Qui a déjà fait sa CAF ?' and edited_at is not null and is_mine$q$, 1);
select tests.must_fail('A déplace sa publication dans un autre groupe (seul le texte se modifie)',
  $q$update public.posts set group_id = gen_random_uuid() where id = '00000000-0000-0000-0000-0000000000a1'$q$);
select tests.must_fail('A vide sa publication (sans photo, il faut un texte)',
  $q$update public.posts set body = '   ' where id = '00000000-0000-0000-0000-0000000000a1'$q$);
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-00000000000b","role":"authenticated"}';
update public.posts set body = 'Piraté' where id = '00000000-0000-0000-0000-0000000000a1';
delete from public.posts where id = '00000000-0000-0000-0000-0000000000a1';
select tests.must_count('B, membre, ne modifie ni ne supprime la publication de A (et la voit sans « à toi »)',
  $q$select * from public.posts_with_author where body = 'Qui a déjà fait sa CAF ?' and not is_mine$q$, 1);

-- Commentaires
update public.comments set body = 'Moi, la semaine dernière !' where id = '00000000-0000-0000-0000-0000000000b1';
select tests.must_count('B modifie son commentaire : « modifié »',
  $q$select * from public.comments_with_author where body = 'Moi, la semaine dernière !' and edited_at is not null and is_mine$q$, 1);
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-00000000000a","role":"authenticated"}';
update public.comments set body = 'Piraté' where id = '00000000-0000-0000-0000-0000000000b1';
select tests.must_count('A, auteur de la publication, ne modifie pas le commentaire de B',
  $q$select * from public.comments_with_author where body = 'Moi, la semaine dernière !'$q$, 1);

-- Messages
update public.messages set body = 'Salut Yassine !' where body = 'Salut Yasine !';
select tests.must_count('A corrige son message dans les 15 minutes : « modifié »',
  $q$select * from public.messages where body = 'Salut Yassine !' and edited_at is not null$q$, 1);
select tests.must_fail('A modifie un message envoyé il y a 20 minutes',
  $q$update public.messages set body = 'Trop tard' where body = 'Message d''avant'$q$);
update public.messages set body = 'Piraté' where body = 'Bonjour Aymen';
select tests.must_count('A ne modifie pas le message du mentor', $q$select * from public.messages where body = 'Bonjour Aymen' and edited_at is null$q$, 1);
delete from public.messages where body = 'Bonjour Aymen';
select tests.must_count('A ne supprime pas le message du mentor', $q$select * from public.messages where body = 'Bonjour Aymen'$q$, 1);
delete from public.messages where body = 'Message d''avant';
select tests.must_count('A supprime son message, pour les deux, à tout moment', $q$select * from public.messages where body = 'Message d''avant'$q$, 0);
select tests.must_fail('A lit l''historique des messages', 'select * from public.message_history');
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-00000000000c","role":"authenticated"}';
select tests.must_count('le mentor ne voit plus le message supprimé', $q$select * from public.messages where body = 'Message d''avant'$q$, 0);
reset role;
select tests.must_count('l''équipe garde l''ancienne version et le message supprimé (30 jours)',
  $q$select * from public.message_history where (action = 'edited' and body = 'Salut Yasine !') or (action = 'deleted' and body = 'Message d''avant')$q$, 2);
set local role anon;
set local request.jwt.claims = '{}';
select tests.must_fail('anon lit l''historique des messages', 'select * from public.message_history');
reset role;
-- Après un blocage, la conversation est fermée : plus de modification.
insert into public.mentorat_blocks (blocker_id, blocked_id) values ('00000000-0000-0000-0000-00000000000c', '00000000-0000-0000-0000-00000000000a');
set local role authenticated;
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-00000000000a","role":"authenticated"}';
update public.messages set body = 'Encore' where body = 'Salut Yassine !';
reset role;
select tests.must_count('bloqué : A ne modifie plus rien', $q$select * from public.messages where body = 'Salut Yassine !'$q$, 1);
-- Le compte effacé emporte son historique, et sa suppression ne crée rien.
delete from auth.users where id = '00000000-0000-0000-0000-00000000000a';
select tests.must_count('compte effacé : plus aucune version gardée', 'select * from public.message_history', 0);
rollback;

-- ───────────── communauté : signaler un contenu, bloquer son auteur (règle 1.2 d'Apple) ─────────────
begin;
update public.profiles set first_name = 'Aymen', last_name = 'Amri' where id = '00000000-0000-0000-0000-00000000000a';
update public.profiles set first_name = 'Salma', last_name = 'Bennani' where id = '00000000-0000-0000-0000-00000000000b';
insert into public.group_members (group_id, user_id) values
  ('00000000-0000-0000-0000-0000000000c1', '00000000-0000-0000-0000-00000000000a'),
  ('00000000-0000-0000-0000-0000000000c1', '00000000-0000-0000-0000-00000000000b');
insert into public.posts (id, group_id, author_id, body) values
  ('00000000-0000-0000-0000-0000000000e1', '00000000-0000-0000-0000-0000000000c1', '00000000-0000-0000-0000-00000000000a', 'Message choquant'),
  ('00000000-0000-0000-0000-0000000000e2', '00000000-0000-0000-0000-0000000000c1', '00000000-0000-0000-0000-00000000000b', 'Qui vient samedi ?');
insert into public.comments (id, post_id, author_id, body) values
  ('00000000-0000-0000-0000-0000000000f1', '00000000-0000-0000-0000-0000000000e2', '00000000-0000-0000-0000-00000000000a', 'Commentaire choquant');

set local role anon;
select tests.must_fail('anon signale une publication', $q$select public.report_content('contenu', null, '00000000-0000-0000-0000-0000000000e1')$q$);
select tests.must_fail('anon bloque un auteur', $q$select public.block_author('00000000-0000-0000-0000-0000000000e1')$q$);
reset role;

set local role authenticated;
-- C n'est pas membre du groupe : il ne peut ni signaler ni bloquer ce qu'il ne voit pas.
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-00000000000c","role":"authenticated"}';
select tests.must_fail('C, hors du groupe, signale une publication', $q$select public.report_content('contenu', null, '00000000-0000-0000-0000-0000000000e1')$q$);
select tests.must_fail('C, hors du groupe, bloque son auteur', $q$select public.block_author('00000000-0000-0000-0000-0000000000e1')$q$);

set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-00000000000b","role":"authenticated"}';
select tests.must_count('B signale la publication de A', $q$select 1 where public.report_content('contenu', '  Insultant  ', '00000000-0000-0000-0000-0000000000e1') = 'sent'$q$, 1);
select tests.must_count('… puis un commentaire de A : déjà entre les mains de l''équipe',
  $q$select 1 where public.report_content('harcelement', null, null, '00000000-0000-0000-0000-0000000000f1') = 'already'$q$, 1);
select tests.must_fail('B signale sa propre publication', $q$select public.report_content('autre', 'test', '00000000-0000-0000-0000-0000000000e2')$q$);
select tests.must_fail('B invente un motif', $q$select public.report_content('pirate', null, '00000000-0000-0000-0000-0000000000e1')$q$);
select tests.must_fail('B lit les signalements', 'select * from public.mentorat_reports');
reset role;
select tests.must_count('le signalement garde la publication, l''auteur, le motif, le mot et une copie du texte',
  $q$select * from public.mentorat_reports where post_id = '00000000-0000-0000-0000-0000000000e1' and reported_id = '00000000-0000-0000-0000-00000000000a'
     and reporter_role = 'student' and reason = 'contenu' and comment = 'Insultant' and content_excerpt = 'Message choquant'$q$, 1);

set local role authenticated;
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-00000000000b","role":"authenticated"}';
select tests.must_count('avant : B voit les deux publications', 'select * from public.posts_with_author', 2);
select tests.must_fail('B se bloque lui-même', $q$select public.block_author('00000000-0000-0000-0000-0000000000e2')$q$);
select public.block_author(null, '00000000-0000-0000-0000-0000000000f1');
select tests.must_count('B ne voit plus la publication de A', 'select * from public.posts_with_author', 1);
select tests.must_count('… ni le commentaire de A sous sa propre publication', 'select * from public.comments_with_author', 0);
select tests.must_count('… ni dans le fil', $q$select * from public.posts_with_author where json_array_length(comments) > 0$q$, 0);
select tests.must_fail('B commente la publication de A', $q$insert into public.comments (post_id, body) values ('00000000-0000-0000-0000-0000000000e1', 'Toujours là ?')$q$);
select tests.must_fail('B aime la publication de A', $q$insert into public.post_likes (post_id, user_id) values ('00000000-0000-0000-0000-0000000000e1', '00000000-0000-0000-0000-00000000000b')$q$);
select tests.must_count('B retrouve A dans ses personnes bloquées', $q$select * from public.my_blocks() where name = 'Aymen A.'$q$, 1);

-- Dans les deux sens : A ne voit plus B non plus.
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-00000000000a","role":"authenticated"}';
select tests.must_count('A ne voit plus la publication de B', $q$select * from public.posts_with_author where author_name = 'Salma B.'$q$, 0);
select tests.must_fail('A commente la publication de B', $q$insert into public.comments (post_id, body) values ('00000000-0000-0000-0000-0000000000e2', 'Coucou')$q$);
select tests.must_count('A ne voit pas qui l''a bloqué', 'select * from public.my_blocks()', 0);

-- B débloque : tout revient.
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-00000000000b","role":"authenticated"}';
select public.unblock_user(id) from public.my_blocks();
select tests.must_count('débloqué : B revoit les deux publications', 'select * from public.posts_with_author', 2);
select tests.must_count('… et le commentaire de A', 'select * from public.comments_with_author', 1);
reset role;

-- A efface sa publication : le signalement reste, avec la copie du texte.
delete from public.posts where id = '00000000-0000-0000-0000-0000000000e1';
select tests.must_count('publication effacée : le signalement garde la copie du texte',
  $q$select * from public.mentorat_reports where post_id is null and content_excerpt = 'Message choquant'$q$, 1);
rollback;

-- ───────────── groupes sur demande : l'étudiant demande, le mentor du groupe répond ─────────────
begin;
insert into public.mentors (id, user_id, first_name, last_name, city, is_active) values
  ('00000000-0000-0000-0000-0000000000e1', '00000000-0000-0000-0000-00000000000c', 'Yassine', 'Kadiri', 'Lyon', true) on conflict do nothing;
insert into public.groups (id, name, city, privacy, created_by) values
  ('00000000-0000-0000-0000-0000000000d1', 'Sur demande', 'Lyon', 'private', '00000000-0000-0000-0000-00000000000c'),
  ('00000000-0000-0000-0000-0000000000d2', 'Ouvert', 'Lyon', 'public', '00000000-0000-0000-0000-00000000000c');
update public.profiles set first_name = 'Aymen', last_name = 'Alaoui', country = 'MA', destination_city = 'Lyon' where id = '00000000-0000-0000-0000-00000000000a';
set local role authenticated;
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-00000000000c","role":"authenticated"}';
select tests.must_count('le créateur est membre de ses deux groupes', 'select * from public.group_members where user_id = auth.uid()', 2);
insert into public.posts (group_id, body) values ('00000000-0000-0000-0000-0000000000d1', 'Entre nous');

set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-00000000000a","role":"authenticated"}';
select tests.must_count('A voit que le groupe existe', $q$select * from public.groups where id = '00000000-0000-0000-0000-0000000000d1'$q$, 1);
select tests.must_count('A ne voit pas ses membres', $q$select * from public.group_members where group_id = '00000000-0000-0000-0000-0000000000d1'$q$, 0);
select tests.must_count('A voit les membres du groupe ouvert', $q$select * from public.group_members where group_id = '00000000-0000-0000-0000-0000000000d2'$q$, 1);
select tests.must_fail('A s''ajoute seul au groupe sur demande', $q$insert into public.group_members (group_id) values ('00000000-0000-0000-0000-0000000000d1')$q$);
select tests.must_fail('A s''ajoute seul, comme le fait l''app', $q$insert into public.group_members (group_id, user_id) values ('00000000-0000-0000-0000-0000000000d1', auth.uid()) on conflict do nothing$q$);
select tests.must_fail('A écrit une demande à la main', $q$insert into public.group_requests (group_id, user_id) values ('00000000-0000-0000-0000-0000000000d1', auth.uid())$q$);
select tests.must_fail('A demande à entrer dans un groupe ouvert', $q$select public.ask_to_join('00000000-0000-0000-0000-0000000000d2')$q$);
select tests.must_count('A demande', $q$select 1 where public.ask_to_join('00000000-0000-0000-0000-0000000000d1') = 'pending'$q$, 1);
select tests.must_count('A redemande : toujours une seule demande', $q$select 1 where public.ask_to_join('00000000-0000-0000-0000-0000000000d1') = 'pending'$q$, 1);
select tests.must_count('A lit sa demande', 'select * from public.group_requests', 1);
select tests.must_fail('A change le statut de sa demande', $q$update public.group_requests set status = 'refused'$q$);
select tests.must_count('A ne peut pas accepter sa propre demande', $q$select 1 where public.answer_group_request((select id from public.group_requests), true)$q$, 0);
select tests.must_count('A, en attente, ne lit rien du groupe', 'select * from public.posts_with_author', 0);
select tests.must_count('A n''a aucune demande à traiter', 'select * from public.group_requests_to_answer()', 0);

set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-00000000000b","role":"authenticated"}';
select tests.must_count('B ne voit pas la demande de A', 'select * from public.group_requests', 0);

set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-00000000000c","role":"authenticated"}';
select tests.must_count('le mentor lit « Prénom N. », le pays et la ville, rien de plus',
  $q$select * from public.group_requests_to_answer() where name = 'Aymen A.' and country = 'MA' and city = 'Lyon'$q$, 1);
select tests.must_count('le mentor ne lit pas la table des demandes', 'select * from public.group_requests', 0);
select tests.must_count('le mentor accepte', $q$select 1 where public.answer_group_request((select id from public.group_requests_to_answer()), true)$q$, 1);
select tests.must_count('plus de demande en attente', 'select * from public.group_requests_to_answer()', 0);
select tests.must_count('le groupe compte deux membres', $q$select * from public.groups where id = '00000000-0000-0000-0000-0000000000d1' and members_count = 2$q$, 1);

set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-00000000000a","role":"authenticated"}';
select tests.must_count('A, accepté, lit le groupe', 'select * from public.posts_with_author', 1);
select tests.must_count('… et voit ses membres', $q$select * from public.group_members where group_id = '00000000-0000-0000-0000-0000000000d1'$q$, 2);
delete from public.group_members where group_id = '00000000-0000-0000-0000-0000000000d1' and user_id = auth.uid();
select tests.must_fail('A est parti : il ne revient pas sans demander', $q$insert into public.group_members (group_id) values ('00000000-0000-0000-0000-0000000000d1')$q$);
select public.ask_to_join('00000000-0000-0000-0000-0000000000d1');
delete from public.group_requests;
select tests.must_count('A retire sa demande', 'select * from public.group_requests', 0);
select public.ask_to_join('00000000-0000-0000-0000-0000000000d1');

set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-00000000000c","role":"authenticated"}';
select public.answer_group_request((select id from public.group_requests_to_answer()), false);
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-00000000000a","role":"authenticated"}';
select tests.must_count('refusé : redemander tout de suite ne change rien', $q$select 1 where public.ask_to_join('00000000-0000-0000-0000-0000000000d1') = 'refused'$q$, 1);
delete from public.group_requests;
select tests.must_count('… et A n''efface pas le refus', $q$select * from public.group_requests where status = 'refused'$q$, 1);
reset role;
update public.group_requests set answered_at = now() - interval '31 days';
set local role authenticated;
select tests.must_count('30 jours plus tard, A peut redemander', $q$select 1 where public.ask_to_join('00000000-0000-0000-0000-0000000000d1') = 'pending'$q$, 1);
reset role;
insert into public.mentorat_blocks (blocker_id, blocked_id) values ('00000000-0000-0000-0000-00000000000c', '00000000-0000-0000-0000-00000000000a');
set local role authenticated;
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-00000000000c","role":"authenticated"}';
select tests.must_count('une personne bloquée n''apparaît pas dans les demandes', 'select * from public.group_requests_to_answer()', 0);
set local role anon;
select tests.must_fail('anon demande', $q$select public.ask_to_join('00000000-0000-0000-0000-0000000000d1')$q$);
select tests.must_fail('anon lit les demandes', 'select * from public.group_requests');
rollback;

-- ───────────── carnet du mentor ─────────────
begin;
insert into public.mentors (id, user_id, first_name, last_name, city, is_active) values
  ('00000000-0000-0000-0000-0000000000f1', '00000000-0000-0000-0000-00000000000b', 'Salma', 'B', 'Lyon', true) on conflict do nothing;
set local role authenticated;
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-00000000000b","role":"authenticated"}';
insert into public.mentor_notebook (data) values ('{"notes":{"k":"privé"}}');
select tests.must_count('B, mentor, relit son carnet', $q$select * from public.mentor_notebook where data->'notes'->>'k' = 'privé'$q$, 1);
select tests.must_fail('un carnet trop lourd est refusé', $q$update public.mentor_notebook set data = jsonb_build_object('x', repeat('a', 200001))$q$);
select tests.must_fail('B écrit le carnet de A', $q$insert into public.mentor_notebook (user_id, data) values ('00000000-0000-0000-0000-00000000000a', '{}')$q$);
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-00000000000a","role":"authenticated"}';
select tests.must_count('A ne lit pas le carnet de B', 'select * from public.mentor_notebook', 0);
rollback;

-- ───────────── alertes des groupes sur demande ─────────────
begin;
insert into vault.decrypted_secrets values ('notify_webhook_url', 'https://site.test/api/hooks/notify'), ('notify_webhook_secret', 'secret-test')
  on conflict (name) do update set decrypted_secret = excluded.decrypted_secret;
delete from tests.webhook_calls;
insert into public.groups (id, name, city, privacy, created_by) values
  ('00000000-0000-0000-0000-0000000000d1', 'Sur demande', 'Lyon', 'private', '00000000-0000-0000-0000-00000000000c');
select tests.must_count('le créateur qui entre dans son groupe ne prévient personne', 'select * from tests.webhook_calls', 0);
set local role authenticated;
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-00000000000a","role":"authenticated"}';
select public.ask_to_join('00000000-0000-0000-0000-0000000000d1');
select public.ask_to_join('00000000-0000-0000-0000-0000000000d1');
select tests.must_count('A demande : une seule alerte, le groupe et A, rien d''autre',
  $q$select * from tests.webhook_calls where body = '{"event":"group_request_created","id":"00000000-0000-0000-0000-0000000000d1","by":"00000000-0000-0000-0000-00000000000a"}' and headers ->> 'x-webhook-secret' = 'secret-test'$q$, 1);
delete from public.group_requests;
select tests.must_count('A retire sa demande : personne n''est prévenu', 'select * from tests.webhook_calls', 1);
select public.ask_to_join('00000000-0000-0000-0000-0000000000d1');
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-00000000000c","role":"authenticated"}';
select public.answer_group_request((select id from public.group_requests_to_answer()), true);
select tests.must_count('le mentor accepte : A est prévenu',
  $q$select * from tests.webhook_calls where body = '{"event":"group_request_accepted","id":"00000000-0000-0000-0000-0000000000d1","by":"00000000-0000-0000-0000-00000000000a"}'$q$, 1);
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-00000000000b","role":"authenticated"}';
select public.ask_to_join('00000000-0000-0000-0000-0000000000d1');
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-00000000000c","role":"authenticated"}';
select public.answer_group_request((select id from public.group_requests_to_answer()), false);
select tests.must_count('un refus ne fait sonner personne (3 demandes et 1 accord en tout)', 'select * from tests.webhook_calls', 4);
select tests.must_fail('appeler le signal à la main', 'select public.notify_group_request()');
rollback;

-- Le signal en panne ne bloque ni la demande ni la réponse.
begin;
insert into vault.decrypted_secrets values ('notify_webhook_url', 'x'), ('notify_webhook_secret', 'x') on conflict do nothing;
drop function net.http_post(text, jsonb, jsonb, int);
insert into public.groups (id, name, city, privacy, created_by) values
  ('00000000-0000-0000-0000-0000000000d1', 'Sur demande', 'Lyon', 'private', '00000000-0000-0000-0000-00000000000c');
set local role authenticated;
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-00000000000a","role":"authenticated"}';
select public.ask_to_join('00000000-0000-0000-0000-0000000000d1');
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-00000000000c","role":"authenticated"}';
select tests.must_count('signal en panne : le mentor accepte quand même', $q$select 1 where public.answer_group_request((select id from public.group_requests_to_answer()), true)$q$, 1);
rollback;

-- ───────────── serveur du site (clé service) ─────────────
begin;
set local role service_role;
select tests.must_count('quota : 1re question acceptée', $q$select * from public.assistant_consume('00000000-0000-0000-0000-00000000000a', 2) where allowed$q$, 1);
select tests.must_count('quota : 2e question acceptée', $q$select * from public.assistant_consume('00000000-0000-0000-0000-00000000000a', 2) where allowed$q$, 1);
select tests.must_count('quota : 3e question refusée', $q$select * from public.assistant_consume('00000000-0000-0000-0000-00000000000a', 2) where not allowed and used = 2$q$, 1);
select tests.must_count('quota : B a son propre compteur', $q$select * from public.assistant_consume('00000000-0000-0000-0000-00000000000b', 2) where allowed$q$, 1);
select public.assistant_record_usage('00000000-0000-0000-0000-00000000000a', 1200, 300, 0.0027);
select tests.must_count('coûts enregistrés', $q$select * from public.assistant_usage where input_tokens = 1200 and cost_usd = 0.0027$q$, 1);
select tests.must_count('le site lit toujours la waitlist', 'select * from public.waitlist', 1);
insert into public.assistant_feedback (query_id, reason) select id, 'faux' from public.assistant_queries limit 1;
rollback;

\o
\echo 'Tous les tests de sécurité passent ✓'
