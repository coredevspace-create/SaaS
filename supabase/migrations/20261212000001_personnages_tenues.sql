-- Costumes, accessoires et maquillage des personnages.
--
-- POURQUOI. Jusqu'ici un personnage tenait en cinq valeurs : peau, coiffure,
-- couleur de cheveux, couleur de tenue, lunettes. Tout le monde portait le
-- même t-shirt, et deux personnages placés côte à côte étaient deux fois le
-- même bonhomme repeint. Le moteur sait maintenant dessiner sept tenues
-- (t-shirt, sweat à capuche, uniforme, costume-cravate, robe, tablier, tenue
-- de sport) et cinq accessoires (aucun, casquette, bonnet, sac, lunettes de
-- soleil), plus deux variantes de visage : cils et rouge à lèvres.
--
-- POURQUOI DES COLONNES, ET PAS DU JSON. `characters` décrit l'apparence en
-- colonnes depuis le premier jour, et le moteur de rendu les lit telles
-- quelles. On continue : une colonne par réglage, contrainte en base, donc
-- impossible d'y écrire « hoodie2 ». Le catalogue, lui, garde son `style`
-- jsonb — il est validé à l'écriture par l'administration.
--
-- VALEURS PAR DÉFAUT. Les personnages déjà créés gardent exactement
-- l'apparence qu'ils avaient : t-shirt, aucun accessoire, pas de cils, pas
-- de rouge à lèvres. C'est ce que le moteur dessinait avant cette migration.

alter table characters
  add column if not exists outfit    text    not null default 'tshirt',
  add column if not exists accessory text    not null default 'none',
  add column if not exists lashes    boolean not null default false,
  add column if not exists lipstick  boolean not null default false;

do $$
begin
  if not exists (select 1 from pg_constraint where conname = 'characters_outfit_check') then
    alter table characters add constraint characters_outfit_check
      check (outfit in ('tshirt', 'hoodie', 'uniform', 'suit', 'dress', 'apron', 'sport'));
  end if;
  if not exists (select 1 from pg_constraint where conname = 'characters_accessory_check') then
    alter table characters add constraint characters_accessory_check
      check (accessory in ('none', 'cap', 'beanie', 'bag', 'sunglasses'));
  end if;
end $$;

comment on column characters.outfit is
  'Costume dessiné par le moteur : tshirt, hoodie, uniform, suit, dress, apron, sport.';
comment on column characters.accessory is
  'Accessoire porté : none, cap, beanie, bag, sunglasses. La casquette et le bonnet cachent la coiffure.';
comment on column characters.lashes is 'Cils dessinés sur le visage.';
comment on column characters.lipstick is 'Bouche repassée en rouge à lèvres.';

-- Le catalogue de départ : on habille les douze modèles fournis, UNE SEULE
-- FOIS. La garde `not style ? 'outfit'` fait que rejouer ce script n'écrase
-- jamais une tenue corrigée à la main dans l'administration.
update character_catalog set style = style || '{"outfit":"hoodie","accessory":"bag"}'::jsonb         where slug = 'ado-fille-01'     and not style ? 'outfit';
update character_catalog set style = style || '{"outfit":"sport"}'::jsonb                            where slug = 'ado-garcon-01'    and not style ? 'outfit';
update character_catalog set style = style || '{"outfit":"tshirt","accessory":"bag"}'::jsonb         where slug = 'ado-fille-02'     and not style ? 'outfit';
update character_catalog set style = style || '{"outfit":"hoodie","accessory":"cap"}'::jsonb         where slug = 'ado-garcon-02'    and not style ? 'outfit';
update character_catalog set style = style || '{"outfit":"dress"}'::jsonb                            where slug = 'enfant-fille-01'  and not style ? 'outfit';
update character_catalog set style = style || '{"outfit":"tshirt"}'::jsonb                           where slug = 'enfant-garcon-01' and not style ? 'outfit';
update character_catalog set style = style || '{"outfit":"dress","lashes":true,"lipstick":true}'::jsonb where slug = 'prof-femme-01'  and not style ? 'outfit';
update character_catalog set style = style || '{"outfit":"suit"}'::jsonb                             where slug = 'prof-homme-01'    and not style ? 'outfit';
update character_catalog set style = style || '{"outfit":"apron","lashes":true}'::jsonb              where slug = 'mere-01'          and not style ? 'outfit';
update character_catalog set style = style || '{"outfit":"uniform"}'::jsonb                          where slug = 'pere-01'          and not style ? 'outfit';
update character_catalog set style = style || '{"outfit":"dress","lipstick":true}'::jsonb            where slug = 'senior-femme-01'  and not style ? 'outfit';
update character_catalog set style = style || '{"outfit":"suit","accessory":"beanie"}'::jsonb        where slug = 'senior-homme-01'  and not style ? 'outfit';

-- Les modèles ajoutés à la main après le catalogue de départ : un t-shirt,
-- pour que `style` ait toujours la forme complète que lit l'administration.
update character_catalog set style = style || '{"outfit":"tshirt"}'::jsonb where not style ? 'outfit';
