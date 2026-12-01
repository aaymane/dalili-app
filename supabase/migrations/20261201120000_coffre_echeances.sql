-- Coffre : la date d'expiration d'un papier (01/12/2026). L'étudiant note quand son titre de séjour, son visa ou
-- son passeport expire ; l'app le rappelle 3 mois, 1 mois et 1 semaine avant (notifications locales, planifiées
-- sur le téléphone : rien ne part du serveur).
-- Règles :
-- 1. Une colonne facultative, une simple date (pas d'heure ni de fuseau) dans des bornes raisonnables.
-- 2. Le propriétaire seul la note ou l'efface, avec les règles existantes du coffre (lecture et mise à jour
--    « je lis / je renomme mes documents ») : on ajoute seulement le droit de mise à jour sur cette colonne.
-- 3. Compatible avec les versions de l'app déjà installées : elles ne lisent pas cette colonne.

alter table public.vault_documents
  add column expires_on date
  constraint vault_documents_expiration check (expires_on is null or expires_on between date '2000-01-01' and date '2100-12-31');

comment on column public.vault_documents.expires_on is 'Date d''expiration du papier (titre de séjour, visa, passeport…), notée par l''étudiant pour ses rappels.';

grant update (expires_on) on public.vault_documents to authenticated;
