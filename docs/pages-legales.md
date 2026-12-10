# Pages légales — état, et ce qu'il reste à faire

Note interne. Rien de ce fichier n'est affiché sur le site.

## La relecture juridique reste à faire

**Les quatre pages légales n'ont pas été relues par un juriste.** Elles ont
été rédigées à partir du fonctionnement réel du service et des textes
applicables en France, mais personne de qualifié ne les a validées.

Cette phrase était écrite en bas de chaque page, visible du public :

> Il doit être relu par un juriste avant l'ouverture commerciale.

Elle a été retirée de l'affichage le 10/12/2026, et déplacée ici. Pourquoi :
elle s'adressait à l'équipe, pas au lecteur. Sur des conditions générales de
vente — un contrat qu'on oppose au client — annoncer soi-même que le texte
n'est pas sûr affaiblit la page sans protéger personne. Le besoin de
relecture, lui, n'a pas disparu : il est simplement suivi là où il se pilote,
c'est-à-dire ici.

**Retirer la phrase n'a rien validé.** Tant que cette section est là, la
relecture est due.

## Les quatre pages

| Page | Fichier | Contenu |
| --- | --- | --- |
| Mentions légales | `apps/web/app/(marketing)/(legal)/mentions-legales/page.tsx` | éditeur, hébergeur, directeur de publication, médiateur |
| Conditions d'utilisation | `.../cgu/page.tsx` | compte, usages interdits, modération, responsabilité |
| Conditions de vente | `.../cgv/page.tsx` | offres, crédits, rétractation, échecs de rendu, litiges |
| Confidentialité | `.../confidentialite/page.tsx` | RGPD, sous-traitants, durées de conservation, droits |

Les informations personnelles de l'éditeur (nom, adresse, SIRET, TVA,
médiateur) vivent dans un seul fichier, `apps/web/lib/legal.ts`. Celles qui
manquent encore s'affichent en orange sur la page, par le composant
`EnCours` : rien n'est inventé pour combler un trou, et un bandeau en haut de
page compte combien il en reste.

## À faire avant l'ouverture commerciale

1. Compléter `apps/web/lib/legal.ts` : SIRET, adresse du siège, régime de
   TVA, immatriculation, médiateur de la consommation, région du projet
   Supabase. Tant qu'un champ est vide, la page le dit elle-même.
2. Faire relire les quatre pages par un juriste, en lui donnant en même temps
   la liste des sous-traitants de `lib/legal.ts` et les durées de
   conservation de `lib/retention/regle.ts` — ce sont les deux endroits où le
   texte affirme des choses vérifiables.
3. Vérifier que l'adhésion à un dispositif de médiation de la consommation
   est bien souscrite : c'est une obligation pour un service vendu à des
   particuliers, et la page de CGV la cite déjà comme « en cours ».
4. Supprimer la première section de ce fichier une fois la relecture faite,
   en notant qui a relu et quand.
