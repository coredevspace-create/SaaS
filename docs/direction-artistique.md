# Analyse des vidéos de référence (@tikcast_fr)

5 vidéos fournies par Yacine, analysées le 29/11/2026.
Toutes en 576×1024 à 30 i/s, de 90 à 109 s — soit exactement le format décrit
au §2 du cahier des charges. 576×1024 est le ré-encodage TikTok ; la source est
vraisemblablement en 1080×1920.

## Constat principal : c'est Roblox

Pas « un style qui rappelle Roblox ». Ce sont des **avatars Roblox littéraux**
(tête-bloc, torse trapèze, membres en blocs, cette silhouette précise), les
**matériaux standards de Roblox** (brique, planches, pavés, plastique lisse) et
le **moteur d'éclairage de Roblox**. Les vidéos sont enregistrées dans Roblox
Studio.

Cela a deux conséquences que le cahier des charges ne traite pas.

### 1. Le §10 est en contradiction avec la promesse produit

Le §10 impose un design original et l'absence de toute référence à Roblox. Mais
ce que les clients viennent chercher, c'est précisément ce look. Livrer des
personnages originaux, c'est rater la promesse ; livrer ce look, c'est copier
l'habillage de l'avatar Roblox.

**Décision prise** : assets 3D sous licence commerciale (type Synty POLYGON)
pour les décors, et un personnage aux proportions délibérément distinctes de
l'avatar Roblox. On vise 80 à 90 % de la qualité de référence sans en reprendre
la signature visuelle.

### 2. Le budget d'assets du §12 est sous-évalué d'un ordre de grandeur

Les décors observés sont des constructions détaillées : rue haussmannienne de
nuit avec fenêtres émissives et halos de lampadaires, mairie avec horloge,
drapeaux et panneau LED, porche de pierre avec guirlandes. Des centaines
d'éléments texturés chacun. « 4 décors en 2 semaines » au sprint 2 n'est pas
tenable à cette fidélité en partant de zéro — d'où le choix des packs sous
licence.

## Relevé détaillé

| Élément | Ce qui a été observé |
| --- | --- |
| Moteur | Roblox Studio, éclairage « Future » (ombres réelles, occlusion ambiante, bloom sur les sources) |
| Personnages | Avatars Roblox, visages texturés simples (deux yeux ovales, une bouche), pas de contour noir |
| Décors | Constructions détaillées, texturées, très peuplées en props |
| Ambiances | Jour ensoleillé et nuit ; les scènes de nuit portent l'essentiel de l'effet (fenêtres émissives, étoiles, brume) |
| Contraste | Fort chaud/froid, couleurs saturées |
| **Cadence** | **1 plan toutes les 1,7 à 1,9 s** (mesuré par détection de changement de plan sur 60 s) |
| Sous-titres | **Un seul mot** à la fois, blanc, sans-serif arrondi gras, **contour noir fin + ombre portée**, à ~57 % de hauteur |
| Cartouches | Badges blancs arrondis à texte sombre pour les repères temporels (« IL Y A 3 ANS ») |
| Texte d'effet | Gros « −10 € » rouges façon dégâts de jeu, « Z z z » de sommeil, interjections (« HUSS ! ») |

## Ce que ça change dans le code

- **Les sous-titres du §2 ne correspondent pas à la référence.** Le cahier des
  charges décrit 2-3 mots avec mot actif en jaune et gros contour ; la référence
  montre un mot, blanc, contour fin. Les deux presets sont implémentés
  (`Captions.tsx`, `reference` et `karaoke`) — à départager sur la rétention
  mesurée, pas sur l'intuition.
- **Le texte flottant façon jeu vidéo manquait complètement au cahier des
  charges.** C'est pourtant aussi identifiable que les sous-titres. Ajouté au
  schéma du plan de tournage (champ `fx`) et implémenté dans `Fx.tsx`. Coût de
  rendu nul : c'est du HTML par-dessus le canvas.
- **La cadence mesurée (1,7-1,9 s) valide le §2** et donc le calcul de timeline
  déjà en place.

## Le coût de rendu n'est pas la contrainte

La passe de qualité (biseaux, ombres portées, ombre de contact, éclairage
3 points, décor meublé, props glTF) fait passer le rendu de 0,48 à
**1,18 CPU-s par image**, soit environ **0,075 € pour une vidéo de 60 s** —
toujours deux à quatre fois moins que les 0,15-0,30 € budgétés au §11.

Autrement dit : **on peut se payer cette fidélité visuelle.** Ce qui coûte, ce
sont les assets et le temps de construction des décors, pas le calcul.

## Vérifié au passage : les images noires

`<ThreeCanvas>` enveloppe ses enfants dans un `<Suspense>` dont le fallback
appelle `delayRender()` et le libère au démontage. Un chargement par Suspense —
ce que fait `useLoader` — est donc **déjà ponté** avec le mécanisme d'attente de
Remotion. Vérifié en chargeant un glTF réel : luminance moyenne de 61 à 168 sur
les 6 plans contrôlés, aucune image noire.

Cela corrige un avertissement trop alarmiste de l'analyse initiale. La réserve
subsiste **hors du canvas** : polices du calque de sous-titres, images HTML et
audio doivent encore appeler `delayRender()` / `continueRender()` explicitement.
