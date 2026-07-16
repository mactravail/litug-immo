-- Litug — Sara : score du lead (0-100), résumé auto, superficie & numéro de rappel.
-- Implémente les exigences de sara/regle_sara.md (SCORE DU LEAD, QUALIFICATION, COLLECTE).
-- À appliquer après 003_sara_agent.sql. Idempotent.

-- =====================================================================
-- 1. Nouvelles colonnes sur `leads`
--    Remplies par l'outil `mark_lead_qualified` du workflow Sara.
--    `score` : barème de regle_sara.md (0-100).
--    `summary` : résumé court généré en fin de conversation.
--    `desired_surface` : superficie souhaitée (m²) — la collecte la demande désormais.
--    `callback_phone` : numéro de rappel si différent du numéro WhatsApp.
-- =====================================================================
alter table leads add column if not exists score           smallint check (score between 0 and 100);
alter table leads add column if not exists summary          text;
alter table leads add column if not exists desired_surface  integer;
alter table leads add column if not exists callback_phone   text;

-- =====================================================================
-- 2. Exposer la SUPERFICIE aux acheteurs (Sara doit pouvoir afficher 📏).
--    `create or replace view` : on ne fait qu'AJOUTER `surface` en fin de
--    liste de colonnes (contrainte Postgres) ; l'ordre/les noms existants
--    sont inchangés, donc le GRANT select de sara_role est préservé.
-- =====================================================================
create or replace view public_lands as
  select
    l.id,
    l.seller_id,
    l.title,
    l.zone,
    l.price_fcfa,
    l.document_type,
    l.description,
    l.sale_status,
    l.photos,
    l.surface
  from lands l
  where l.published = true;   -- les brouillons ne sont JAMAIS exposés

-- =====================================================================
-- 3. Fenêtre minimale sur le NOM commercial du vendeur
--    Pour la phrase d'accueil « Je suis Sara, l'assistante de {seller_name} ».
--    PAS de security_invoker -> la vue s'exécute avec les droits du
--    propriétaire (postgres) et lit `sellers` SANS que sara_role obtienne le
--    moindre droit sur `sellers`. On n'expose QUE id + business_name
--    (jamais phone / email / abonnement / etc.).
-- =====================================================================
create or replace view public_sellers as
  select s.id, s.business_name
  from sellers s;

grant select on public_sellers to sara_role;

-- =====================================================================
-- 4. Écriture des nouvelles colonnes par Sara
--    En 003, sara_role a déjà `grant select, insert, update on leads`
--    (niveau table -> couvre toutes les colonnes, y compris celles ajoutées
--    ci-dessus). Aucun GRANT supplémentaire n'est nécessaire.
-- =====================================================================

-- Vérification rapide (lecture seule) :
--   set role sara_role;
--   select id, business_name from public_sellers limit 1;  -- ✅ OK
--   select surface from public_lands limit 1;              -- ✅ OK
--   select * from sellers limit 1;                          -- ❌ permission denied (attendu)
--   reset role;
