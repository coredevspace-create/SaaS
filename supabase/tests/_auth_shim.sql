-- Simulacre minimal du schéma `auth` de Supabase, pour pouvoir rejouer les
-- migrations sur un Postgres nu (CI, poste de dev). Supabase fournit ces
-- objets en vrai ; ce fichier n'est JAMAIS appliqué en production.
create schema if not exists auth;
create table auth.users (
  id uuid primary key default gen_random_uuid(),
  email text unique,
  raw_user_meta_data jsonb default '{}'::jsonb,
  -- Le rôle administrateur vit ici en vrai (scripts/grant-admin.ts l'y écrit
  -- avec la clé service). `is_admin_user()` le lit : sans cette colonne, la
  -- migration 20261210000004 ne pourrait pas être rejouée sur un Postgres nu.
  raw_app_meta_data jsonb default '{}'::jsonb
);
create or replace function auth.uid() returns uuid
language sql stable as $$ select nullif(current_setting('request.jwt.claim.sub', true), '')::uuid $$;
do $$ begin
  create role anon;          exception when duplicate_object then null; end $$;
do $$ begin
  create role authenticated; exception when duplicate_object then null; end $$;
do $$ begin
  create role service_role;  exception when duplicate_object then null; end $$;
