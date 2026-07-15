-- ============================================================================
-- 015 — Prospection : un compte en stand by n'écrit plus rien (§5)
--
-- La 014 a mis `has_role()` sous condition `status = 'active'`, mais les
-- policies de prospection (009) ne passent PAS par has_role() : elles testent
-- seulement `prospector_id = auth.uid()`. Résultat : un prospecteur suspendu
-- gardait tous ses droits d'écriture tant que son access token n'avait pas
-- expiré (~1 h), parce qu'un JWT est validé par signature — pas en relisant la
-- session en base. Bannir côté GoTrue bloque le login et le refresh, jamais le
-- token déjà émis.
--
-- On ajoute donc `has_role('prospector')` à chaque policy : la RLS redevient le
-- vrai verrou (§5), et la suspension prend effet à la seconde, sans attendre
-- l'expiration du token.
-- ============================================================================

-- prospect_entries : ses propres fiches, et seulement si l'accès est actif.
drop policy if exists "prospector manages own entries" on prospect_entries;
create policy "prospector manages own entries" on prospect_entries
  for all
  using      (prospector_id = auth.uid() and public.has_role('prospector'))
  with check (prospector_id = auth.uid() and public.has_role('prospector'));

-- prospector_work_days : ses propres journées.
drop policy if exists "prospector manages own days" on prospector_work_days;
create policy "prospector manages own days" on prospector_work_days
  for all
  using      (worker_id = auth.uid() and public.has_role('prospector'))
  with check (worker_id = auth.uid() and public.has_role('prospector'));

-- prospector_transfers : lecture de ses virements.
drop policy if exists "prospector reads own transfers" on prospector_transfers;
create policy "prospector reads own transfers" on prospector_transfers
  for select
  using (prospector_id = auth.uid() and public.has_role('prospector'));

-- prospector_transfers : confirmer/contester un virement en attente.
drop policy if exists "prospector confirms own transfer" on prospector_transfers;
create policy "prospector confirms own transfer" on prospector_transfers
  for update
  using      (prospector_id = auth.uid() and status = 'pending' and public.has_role('prospector'))
  with check (prospector_id = auth.uid() and public.has_role('prospector'));
