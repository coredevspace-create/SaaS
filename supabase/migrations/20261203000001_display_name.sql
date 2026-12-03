-- Le nom affiché ne doit plus être déduit de l'adresse email.
--
-- handle_new_user() remplissait display_name avec split_part(email,'@',1).
-- Deux conséquences : le tableau de bord affichait « Salut core.dev.space »,
-- et un morceau de l'adresse se retrouvait recopié dans une table lue par
-- l'interface alors que l'adresse a déjà sa place dans auth.users.
--
-- Désormais : le nom vient du fournisseur d'identité quand il en donne un
-- (Google renseigne full_name, parfois seulement name ou given_name), sinon
-- display_name reste NULL et l'interface s'adapte.
--
-- Les lignes DÉJÀ créées ne sont pas modifiées : cette migration ne touche
-- aucune donnée. Côté application, un display_name égal à la partie locale
-- de l'adresse est ignoré à l'affichage (voir lib/data/viewer.ts), ce qui
-- rattrape les comptes existants sans rien écraser.
create or replace function handle_new_user() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  insert into public.profiles (id, display_name)
  values (
    new.id,
    nullif(trim(coalesce(
      new.raw_user_meta_data->>'full_name',
      new.raw_user_meta_data->>'name',
      new.raw_user_meta_data->>'given_name',
      ''
    )), '')
  );
  return new;
end $$;
