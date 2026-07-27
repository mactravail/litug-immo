-- ============================================================================
-- 014 — user_roles.status : le cycle de vie d'un accès (CLAUDE.md §5)
--
-- Le §5 décrit `user_roles.status ∈ active|suspended|revoked` comme source de
-- vérité des accès, mais la migration 004 n'a jamais créé la colonne : tout le
-- monde était « actif » par construction, et rien ne permettait de mettre un
-- compte en stand by. On rattrape ça ici.
--
-- Deux verrous, volontairement distincts :
--   1. `user_roles.status`   → l'état métier, lu par l'admin et par la RLS.
--   2. `auth.users.banned_until` → le blocage réel côté GoTrue (refus de login
--      et de refresh). C'est LUI qui ferme la porte ; le status ne fait que la
--      décrire. Le provider écrit toujours les deux (lib/admin/supabase-provider).
--
-- Suspendre n'efface RIEN : les fiches de prospection, virements et heures du
-- compte restent intacts et visibles (§5 : révoquer = suppression douce, jamais
-- de hard delete).
-- ============================================================================

do $$ begin
  create type user_role_status as enum ('active', 'suspended', 'revoked');
exception when duplicate_object then null; end $$;

alter table user_roles
  add column if not exists status user_role_status not null default 'active';

create index if not exists user_roles_status_idx on user_roles (status);

-- Rattrapage : tout compte déjà banni côté GoTrue doit se lire « suspended »
-- côté métier (sans référence en dur à un id — le ban fait foi).
update user_roles ur
set status = 'suspended'
from auth.users u
where u.id = ur.user_id
  and u.banned_until is not null
  and u.banned_until > now()
  and ur.status = 'active';

-- ============================================================================
-- has_role() : un rôle suspendu ne donne plus AUCUN droit.
--
-- Le routage n'est qu'un confort, la RLS est le vrai verrou (§5) : sans ce
-- filtre, un compte suspendu qui conserverait un JWT valide garderait ses
-- droits en base jusqu'à l'expiration du token.
-- ============================================================================
create or replace function public.has_role(check_role team_role)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1 from user_roles ur
    where ur.user_id = auth.uid()
      and ur.role = check_role
      and ur.status = 'active'
  );
$$;

-- Le claim JWT ne doit pas porter un rôle suspendu non plus (migration 004 §2).
create or replace function public.custom_access_token_hook(event jsonb)
returns jsonb
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  claims      jsonb;
  user_role   text;
begin
  -- Priorité au rôle admin ; sinon premier rôle ACTIF trouvé.
  select role::text into user_role
  from user_roles
  where user_id = (event->>'user_id')::uuid
    and status = 'active'
  order by (role = 'admin') desc
  limit 1;

  claims := event->'claims';

  if user_role is not null then
    claims := jsonb_set(claims, '{app_metadata,user_role}', to_jsonb(user_role));
  else
    claims := claims #- '{app_metadata,user_role}';
  end if;

  return jsonb_set(event, '{claims}', claims);
end;
$$;
