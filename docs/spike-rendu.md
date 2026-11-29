# Spike rendu — verdict de la Porte 1

Mesuré le 29/11/2026. Machine : 4 vCPU, 16 Go, **sans GPU**.
Chrome 158 headless, `gl: 'swangle'` — la configuration exacte de Remotion
Lambda. Les CPU-secondes mesurées ici se transposent donc en coût Lambda.

Scène mesurée : le pire cas du cahier des charges — 24 figurants, écran-rêve
texturé, push-in, orbit, 7 plans en 7,85 s.
Script : `packages/renderer/scripts/bench.mjs`.

## Verdict

**La Porte 1 est franchie, 9 semaines avant la date prévue.** Remotion +
Three.js reste le plan A. Le plan B « workers Docker avec GPU » n'est pas
nécessaire et peut sortir du planning.

| | Objectif du CdC | Mesuré |
| --- | --- | --- |
| Rendu d'une vidéo de 60 s | moins de 5 min | **15 à 50 s** selon la concurrence |
| Coût de rendu | 0,15 à 0,30 € | **0,02 à 0,04 €** |

Le poste « rendu » du §11 est surestimé d'un facteur **5 à 10**. Le coût total
d'une vidéo de 60 s passe d'une fourchette 0,40–0,70 € à environ **0,30 €**,
ce qui change les marges de toutes les offres du §9.

## Mesures brutes

235 images en 1080×1920, concurrency 1.

| Variante | CPU-s / image | Écart |
| --- | --- | --- |
| Témoin : composition **sans 3D** (un simple div) | 0,084 | plancher du pipeline |
| **Référence** : lambert, sans ombres, sans AA, figurants instanciés | 0,407 | — |
| + antialiasing | 0,476 | +17 % |
| + ombres portées | 0,540 | **+33 %** |
| matériau `standard` (PBR) | 0,513 | +26 % |
| figurants en meshes individuels (24 persos, ~264 meshes) | 0,417 | **+2,5 %** |
| matériau `basic` (aucun éclairage) | 0,310 | **−24 %** |

Taille réelle du canvas WebGL, scène identique :

| Canvas | CPU-s / image | dont 3D |
| --- | --- | --- |
| 1080×1920 | 0,463 | 0,379 |
| 720×1280 | 0,284 | 0,200 |
| 540×960 | 0,212 | 0,128 |
| 360×640 | 0,160 | 0,076 |

Modèle de coût qui en découle :

```
CPU-s/image ≈ 0,084  (pipeline Remotion + Chrome, incompressible)
            + 0,035  (mise en place de la scène, indépendante des pixels)
            + 0,345 × (pixels / 2 073 600)
```

## Trois résultats contre-intuitifs

**1. La complexité de la scène est quasi gratuite.** Remplacer 24 figurants
instanciés par 24 vrais personnages — environ 264 meshes au lieu de 2 draw
calls — ne coûte que **2,5 %**. En rastérisation logicielle, le surcoût des
appels de dessin est négligeable devant le travail par pixel. L'instanciation
reste bonne à garder (elle ne coûte rien), mais ce n'est pas un levier :
on peut peupler les décors sans craindre la facture.

**2. Le vrai levier est la surface, pas la géométrie.** Rendre le canvas en
720×1280 puis l'étirer en CSS fait gagner **39 %**. TikTok, Reels et Shorts
servent de toute façon la plupart des lectures en 720p. C'est le meilleur
rapport gain/effort du projet.

**3. Les ombres portées coûtent un tiers du rendu.** Pour un style en aplats
qui n'en a pas besoin. À laisser désactivées, et à ne rouvrir que si la
direction artistique l'exige — ce sera alors un arbitrage chiffré.

## Extrapolation Lambda, vidéo de 60 s (1800 images)

À 1080×1920, 0,48 CPU-s/image → 864 CPU-s de calcul pur.
Chaque Lambda paie en plus environ 5 s de démarrage (Chrome + chargement du
bundle), ce qui pénalise les découpages trop fins.

| Découpage | Temps de rendu | Coût (2 Go) | Vidéos simultanées possibles |
| --- | --- | --- | --- |
| 20 Lambdas × 90 images | ~48 s | ~0,030 € | 50 |
| 50 Lambdas × 36 images | ~22 s | ~0,034 € | 20 |
| 100 Lambdas × 18 images | ~14 s | ~0,042 € | 10 |
| 20 Lambdas, canvas 720p | ~31 s | **~0,019 €** | 50 |

**Recommandation : 20 à 25 Lambdas par vidéo.** Au-delà, on paie surtout des
démarrages à froid pour gagner des secondes dont personne n'a besoin, et on
épuise le plafond de concurrence du compte AWS (1 000 exécutions par défaut).
À 20 Lambdas, 50 vidéos peuvent être rendues en parallèle — largement au-delà
du besoin à 100 clients.

## Ce que le spike ne prouve pas

À lire avant de considérer la Porte 1 comme définitivement close.

- **Les décors sont procéduraux, pas des GLB.** Les vrais décors Draco
  ajouteront du temps de chargement par Lambda (au démarrage, pas par image) et
  un peu d'échantillonnage de texture. L'ordre de grandeur tient, mais les bugs
  d'images noires liés à `delayRender()` / `continueRender()` n'ont donc **pas**
  encore été rencontrés : c'est le prochain risque à purger.
- **Rien n'a tourné sur Remotion Lambda lui-même** (pas d'identifiants AWS dans
  cette session). Les chiffres sont une extrapolation depuis une mesure locale
  faite avec le même backend graphique.
- **Bruit de mesure d'environ 6 %** d'une exécution à l'autre : le temps CPU est
  lu dans `/proc/stat`, donc à l'échelle de la machine entière.
- Le calque d'annotations (cercle, croix, cœurs) et la musique ne sont pas
  implémentés.

## Trouvailles de direction artistique

- **Les décors doivent être meublés en hauteur.** En 9:16, un plan large
  remplit 40 % de l'image avec le haut des murs. Un décor pensé en 16:9 gaspille
  la moitié du cadre vertical. Les 8 décors du §12 doivent être spécifiés avec
  des éléments hauts (affiches, fenêtres, étagères, horloge), sinon chaque plan
  large aura cette bande vide.
- **La cible de caméra doit suivre la pose.** Viser une hauteur fixe décadre
  tous les gros plans dès que le personnage est assis — 42 cm d'écart. Corrigé
  dans `CameraRig.tsx` en dérivant la hauteur de visée de la pose.
- **Les sous-titres ne se groupent pas par paquets de N mots.** Il faut couper
  sur la fin de phrase et sur la longueur affichée, sinon un groupe chevauche
  deux phrases et déborde sur deux lignes. Corrigé dans `Captions.tsx`.
