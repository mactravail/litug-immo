-- ============================================================================
-- 016 — Employés de terrain : stand by immédiat + travail ineffaçable (§5)
--
-- Deux trous fermés ici, tous deux côté Volet B (les policies « worker » de la
-- 005 / team_field_ops ne testent que `auth.uid()`) :
--
-- 1. STAND BY IMMÉDIAT. Un employé mis en stand by depuis /admin gardait tous
--    ses droits (pointage, comptes rendus, justificatifs, incidents) tant que
--    son access token n'avait pas expiré (~1 h) : un JWT est validé par
--    signature, pas en relisant la session en base, et le ban GoTrue ne bloque
--    que le login et le refresh. Même trou que la 015 avait fermé côté
--    prospection. On ajoute `is_active_staff()` à chaque policy « worker » :
--    la RLS redevient le vrai verrou, le blocage prend effet à la seconde.
--
-- 2. TRAVAIL INEFFAÇABLE. Les policies étaient en `for all` — donc DELETE
--    compris : un employé pouvait supprimer ses propres heures, comptes rendus
--    et justificatifs (par colère, ou juste avant d'être bloqué). On les
--    éclate en select / insert / update : il saisit et corrige son travail,
--    il ne l'efface plus jamais. Seul l'admin garde tous les droits.
--
-- Aucune donnée existante n'est touchée : suspendre ferme la porte, ça
-- n'efface rien (§5 — révoquer = suppression douce, jamais de hard delete).
-- ============================================================================

-- Garde générique : le compte a-t-il AU MOINS un rôle d'équipe actif ?
-- (has_role() exige un rôle précis ; ici l'employé peut être procurement,
-- site_agent, inspector ou controller — seul l'état de l'accès nous intéresse.)
create or replace function public.is_active_staff()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1 from user_roles ur
    where ur.user_id = auth.uid()
      and ur.status = 'active'
  );
$$;

-- ── tasks ───────────────────────────────────────────────────────────────────
-- Lecture de ses propres tâches.
drop policy if exists "worker reads own tasks" on tasks;
create policy "worker reads own tasks" on tasks
  for select
  using (assigned_to = auth.uid() and public.is_active_staff());

-- Faire avancer le statut de sa tâche (démarrer / rendre compte).
drop policy if exists "worker advances own task status" on tasks;
create policy "worker advances own task status" on tasks
  for update
  using (assigned_to = auth.uid() and public.is_active_staff())
  with check (
    assigned_to = auth.uid()
    and public.is_active_staff()
    and status = any (array['in_progress'::task_status, 'reported'::task_status])
  );

-- ── cash_advances ───────────────────────────────────────────────────────────
-- Lecture de ses propres avances (l'admin seul en crée et les réconcilie).
drop policy if exists "worker reads own advances" on cash_advances;
create policy "worker reads own advances" on cash_advances
  for select
  using (worker_id = auth.uid() and public.is_active_staff());

-- ── advance_receipts ────────────────────────────────────────────────────────
-- Justificatifs de ses propres avances : il en dépose et les corrige, il n'en
-- supprime aucun (une pièce justificative qui disparaît, c'est la fraude, §8.4).
drop policy if exists "worker writes own receipts" on advance_receipts;

create policy "worker reads own receipts" on advance_receipts
  for select
  using (
    public.is_active_staff()
    and exists (select 1 from cash_advances ca where ca.id = cash_advance_id and ca.worker_id = auth.uid())
  );

create policy "worker adds own receipts" on advance_receipts
  for insert
  with check (
    public.is_active_staff()
    and exists (select 1 from cash_advances ca where ca.id = cash_advance_id and ca.worker_id = auth.uid())
  );

create policy "worker fixes own receipts" on advance_receipts
  for update
  using (
    public.is_active_staff()
    and exists (select 1 from cash_advances ca where ca.id = cash_advance_id and ca.worker_id = auth.uid())
  )
  with check (
    public.is_active_staff()
    and exists (select 1 from cash_advances ca where ca.id = cash_advance_id and ca.worker_id = auth.uid())
  );

-- ── work_sessions ───────────────────────────────────────────────────────────
-- Pointage : il ouvre et ferme ses journées, il n'efface pas ses heures.
drop policy if exists "worker manages own sessions" on work_sessions;

create policy "worker reads own sessions" on work_sessions
  for select
  using (worker_id = auth.uid() and public.is_active_staff());

create policy "worker opens own sessions" on work_sessions
  for insert
  with check (worker_id = auth.uid() and public.is_active_staff());

create policy "worker closes own sessions" on work_sessions
  for update
  using      (worker_id = auth.uid() and public.is_active_staff())
  with check (worker_id = auth.uid() and public.is_active_staff());

-- ── field_reports ───────────────────────────────────────────────────────────
-- Comptes rendus de terrain : il rédige et corrige, il ne supprime pas.
drop policy if exists "worker manages own reports" on field_reports;

create policy "worker reads own reports" on field_reports
  for select
  using (worker_id = auth.uid() and public.is_active_staff());

create policy "worker writes own reports" on field_reports
  for insert
  with check (worker_id = auth.uid() and public.is_active_staff());

create policy "worker fixes own reports" on field_reports
  for update
  using      (worker_id = auth.uid() and public.is_active_staff())
  with check (worker_id = auth.uid() and public.is_active_staff());

-- ── incidents ───────────────────────────────────────────────────────────────
-- Signaler un problème / relire les siens (déjà insert + select : pas de delete).
drop policy if exists "worker raises incidents" on incidents;
create policy "worker raises incidents" on incidents
  for insert
  with check (raised_by = auth.uid() and public.is_active_staff());

drop policy if exists "worker reads own incidents" on incidents;
create policy "worker reads own incidents" on incidents
  for select
  using (raised_by = auth.uid() and public.is_active_staff());
