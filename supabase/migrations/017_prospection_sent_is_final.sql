-- ============================================================================
-- 017 — Prospection transmise = définitive (§3.7, §8.4)
--
-- La 015 avait fermé la porte aux comptes en stand by, mais les policies de
-- prospection sont restées en `for all` — DELETE et UPDATE compris, sans
-- condition de statut. Conséquence : un prospecteur pouvait, à la seconde où il
-- sentait le licenciement venir, effacer ou réécrire tout son carnet — y compris
-- les fiches DÉJÀ transmises et affichées dans /admin/prospection. Le stand by
-- n'y changeait rien : il faut d'abord décider de couper l'accès, et l'employé
-- part rarement en prévenant.
--
-- Règle posée ici, la même que la 016 pour les employés de terrain :
--
--   brouillon (draft)  → il corrige, il complète, il supprime. Rien n'est encore
--                        arrivé chez le superviseur : c'est son brouillon.
--   transmise (sent)   → verrouillée. Plus aucune modification, plus aucune
--                        suppression. La fiche est un rendu de travail, elle
--                        appartient au dossier, plus à son auteur.
--
-- Deux verrous superposés, volontairement :
--   1. RLS éclatée en select / insert / update / delete — le vrai verrou (§5).
--      L'UPDATE exige `status = 'draft'` côté ancienne ligne : c'est ce qui
--      autorise draft → sent (l'envoi au superviseur) tout en interdisant le
--      retour sent → draft et toute retouche d'une fiche transmise.
--   2. Un trigger BEFORE UPDATE OR DELETE — filet indépendant de la RLS, qui
--      tient même si une policy est un jour réécrite trop large, et qui couvre
--      aussi les écritures en service_role (le back-office bypasse la RLS).
--
-- Porte de secours assumée : le rôle `postgres` (SQL editor, migrations) reste
-- au-dessus du trigger. Une correction reste possible, mais hors application et
-- traçable — jamais depuis un dashboard.
--
-- Les journées de travail (prospector_work_days) suivent la même logique que la
-- 016 : il saisit et corrige ses heures, il ne les efface plus.
--
-- Aucune donnée n'est touchée par cette migration.
-- ============================================================================

-- ── prospect_entries ────────────────────────────────────────────────────────
drop policy if exists "prospector manages own entries" on prospect_entries;

-- Il relit tout son carnet, brouillons comme fiches transmises.
create policy "prospector reads own entries" on prospect_entries
  for select
  using (prospector_id = auth.uid() and public.has_role('prospector'));

-- Une nouvelle fiche naît toujours en brouillon : personne n'insère du « déjà
-- transmis » sans passer par le bouton d'envoi.
create policy "prospector adds own entries" on prospect_entries
  for insert
  with check (
    prospector_id = auth.uid()
    and public.has_role('prospector')
    and status = 'draft'
  );

-- Corriger un brouillon, et le transmettre (draft → sent). L'ancienne ligne doit
-- être un brouillon : une fiche transmise n'est plus modifiable, et nul ne la
-- repasse en brouillon pour contourner le verrou.
create policy "prospector fixes own drafts" on prospect_entries
  for update
  using (
    prospector_id = auth.uid()
    and public.has_role('prospector')
    and status = 'draft'
  )
  with check (
    prospector_id = auth.uid()
    and public.has_role('prospector')
    and status in ('draft', 'sent')
  );

-- Jeter un brouillon : oui. Jeter une fiche transmise : jamais.
create policy "prospector deletes own drafts" on prospect_entries
  for delete
  using (
    prospector_id = auth.uid()
    and public.has_role('prospector')
    and status = 'draft'
  );

-- Filet indépendant de la RLS (cf. verrou n°2 en tête de fichier).
create or replace function public.prospect_entries_sent_is_final()
returns trigger
language plpgsql
set search_path = public
as $$
begin
  -- Accès direct à la base (migrations, SQL editor) : la porte de secours.
  if current_user in ('postgres', 'supabase_admin') then
    return case when tg_op = 'DELETE' then old else new end;
  end if;

  if old.status = 'sent' then
    raise exception
      'Prospection déjà transmise au superviseur : elle ne peut plus être ni modifiée ni supprimée.'
      using errcode = '42501';
  end if;

  return case when tg_op = 'DELETE' then old else new end;
end;
$$;

drop trigger if exists prospect_entries_sent_is_final on prospect_entries;
create trigger prospect_entries_sent_is_final
  before update or delete on prospect_entries
  for each row execute function public.prospect_entries_sent_is_final();

-- ── prospector_work_days ────────────────────────────────────────────────────
-- Pointage : il saisit ses journées et corrige une erreur d'heures (l'écran fait
-- un upsert : une seule ligne par jour), il n'efface plus ses heures.
drop policy if exists "prospector manages own days" on prospector_work_days;

create policy "prospector reads own days" on prospector_work_days
  for select
  using (worker_id = auth.uid() and public.has_role('prospector'));

create policy "prospector logs own days" on prospector_work_days
  for insert
  with check (worker_id = auth.uid() and public.has_role('prospector'));

create policy "prospector fixes own days" on prospector_work_days
  for update
  using      (worker_id = auth.uid() and public.has_role('prospector'))
  with check (worker_id = auth.uid() and public.has_role('prospector'));
