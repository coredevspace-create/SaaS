# apps/web

Front-end Storybloc. Next.js 16 (App Router), TypeScript, Tailwind 4.

```bash
pnpm --filter @storybloc/web dev
```

## Direction artistique

Reprise du système de tracktout.com, avec des jetons **relevés sur la page
rendue** et non devinés (captures dans `docs/refs/`) :

| Jeton | Valeur | Emploi |
| --- | --- | --- |
| encre | `#161823` | texte et titres |
| accent | `#e0144a` | **toutes** les actions primaires, le logo, les coches |
| filet | `#e5e7eb` | bordure 1px des cartes |
| rayon bouton | `8px` | mesuré — les boutons ne sont pas pleinement arrondis |
| h1 | 96px / 700 / −0,025em | très grand, très serré |

Les six pastels n'ont que **trois** emplois : l'aurore diffuse du héros, les
vignettes carrées à l'intérieur des cartes, et les fonds de pastilles. **Les
cartes restent blanches.** C'est l'erreur qu'on a faite au premier jet, en
lisant le HTML au lieu de regarder la page.

Le geste signature : la seconde moitié du titre en italique avec un dégradé
appliqué au texte (`.ital-grad`).

## Écrans

| Route | Contenu |
| --- | --- |
| `/` | Landing : héros, 3 étapes, galerie, tarifs, FAQ |
| `/login` | Google et lien magique, mention RGPD |
| `/app` | Tableau de bord, grille 9:16, crédits, état vide |
| `/app/new` | Création : coût en crédits recalculé en direct |
| `/app/p/[id]` | Éditeur de storyboard en trois colonnes |
| `/app/characters` | Personnages récurrents, aperçu paramétrable |
| `/app/billing` | Offre, crédits, historique, pack ponctuel |

## Ce qui vient du spike, et pas du cahier des charges

- **Le rendu est annoncé à environ une minute**, pas 5 à 8. Le cahier des
  charges donne une estimation périmée : la mesure dit ~50 s pour 60 s de vidéo.
- **Deux styles de sous-titres**, chacun avec un aperçu fidèle plutôt qu'un
  simple nom — celui des vidéos de référence (un mot, contour fin) et celui du
  §2 (karaoké, mot actif en jaune).
- **Le mode qualité maximale coûte 1,5 crédit par tranche de 30 s**, et le
  calcul affiché en tient compte.

## Données

Tout est encore en fixtures, dans `src/lib/fixtures/`, marquées `// FIXTURE`.
Les types viennent de `@storybloc/shared` : une fixture ne peut donc pas
diverger du vrai modèle sans casser la compilation. Aucun appel à Supabase,
aucune clé secrète : seules les variables `NEXT_PUBLIC_*` ont leur place ici.
