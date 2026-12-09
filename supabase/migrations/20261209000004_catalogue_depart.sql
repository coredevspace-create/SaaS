-- Les douze personnages de départ.
--
-- POURQUOI EN MIGRATION, ET PAS À LA MAIN DANS L'ADMINISTRATION. Parce que
-- saisir douze fois un nom, un genre, une tranche d'âge et cinq réglages dans
-- un formulaire est un travail de copie, pas une décision. Les décisions —
-- quelle image, et les réglages qui lui correspondent vraiment — restent dans
-- l'administration, écran par écran, une fois l'illustration déposée.
--
-- TOUTES INACTIVES, ET SANS IMAGE. C'est l'état vrai : aucune illustration
-- n'existe encore (docs/images-a-fournir.md dit exactement quoi produire).
-- La contrainte `character_catalog_actif_a_une_image` interdit d'ailleurs de
-- les activer avant. L'écran des personnages affiche donc « les personnages
-- arrivent bientôt », ce qui est la vérité, et pas une liste de cadres vides.
--
-- LES RÉGLAGES CI-DESSOUS SONT UN POINT DE DÉPART, PAS UN VERDICT. Ils
-- donnent un personnage cohérent avec son libellé (une mamie a les cheveux
-- gris), mais la teinte exacte de peau ou de vêtement doit être relue en
-- face de l'image réelle, dans /admin/catalogue/personnages, qui affiche
-- l'aperçu du moteur à côté de l'illustration pour ça.
--
-- `on conflict (slug) do nothing` : rejouable, et surtout, n'écrase jamais
-- un réglage déjà corrigé à la main.

insert into character_catalog (slug, name, gender, age_bracket, style, position) values
  ('ado-fille-01',    'Léa',        'fille',  'ado',    '{"skin":"#e8b89b","hair":"ponytail","hairColor":"#3a2a22","outfitColor":"#3f7fe8","glasses":false}', 1),
  ('ado-garcon-01',   'Noah',       'garcon', 'ado',    '{"skin":"#c98f63","hair":"short","hairColor":"#1f1a17","outfitColor":"#e8573f","glasses":false}',    2),
  ('ado-fille-02',    'Inès',       'fille',  'ado',    '{"skin":"#8d5a3b","hair":"curly","hairColor":"#241a14","outfitColor":"#2fae6d","glasses":true}',     3),
  ('ado-garcon-02',   'Mathis',     'garcon', 'ado',    '{"skin":"#f0c39b","hair":"curly","hairColor":"#6b4423","outfitColor":"#f2a63b","glasses":false}',    4),
  ('enfant-fille-01', 'Jade',       'fille',  'enfant', '{"skin":"#e8b89b","hair":"bob","hairColor":"#8a5a2b","outfitColor":"#d95ba0","glasses":false}',      5),
  ('enfant-garcon-01','Sacha',      'garcon', 'enfant', '{"skin":"#c98f63","hair":"buzz","hairColor":"#2b2b33","outfitColor":"#4fc3d9","glasses":false}',     6),
  ('prof-femme-01',   'Mme Roux',   'femme',  'adulte', '{"skin":"#e8b89b","hair":"bob","hairColor":"#2b2b33","outfitColor":"#2f6f5e","glasses":true}',       7),
  ('prof-homme-01',   'M. Bernard', 'homme',  'adulte', '{"skin":"#8d5a3b","hair":"buzz","hairColor":"#1a1a1a","outfitColor":"#36506e","glasses":true}',      8),
  ('mere-01',         'Maman',      'femme',  'adulte', '{"skin":"#f0c39b","hair":"ponytail","hairColor":"#7a4a28","outfitColor":"#b4523f","glasses":false}', 9),
  ('pere-01',         'Papa',       'homme',  'adulte', '{"skin":"#e8b89b","hair":"short","hairColor":"#4a3326","outfitColor":"#2f3f52","glasses":false}',   10),
  ('senior-femme-01', 'Mamie',      'femme',  'senior', '{"skin":"#f0c39b","hair":"bob","hairColor":"#c9c4bd","outfitColor":"#8a6ea8","glasses":true}',      11),
  ('senior-homme-01', 'Papi',       'homme',  'senior', '{"skin":"#e8b89b","hair":"short","hairColor":"#b9b4ad","outfitColor":"#6b6256","glasses":true}',    12)
on conflict (slug) do nothing;
