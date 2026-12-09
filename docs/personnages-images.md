# Les images Gemini dans les vidéos — options, coûts, délais

**Date : 9 décembre 2026. Décision : à toi.**

Ce document existe parce que la phase 5 a été volontairement arrêtée avant le
moteur de rendu. La bibliothèque de personnages, la génération d'images et le
stockage sont faits et en production. Ce qui n'est **pas** fait, et ne doit pas
l'être sans arbitrage, c'est l'utilisation de ces images **dans les vidéos**.

---

## Le problème, en une page

Le moteur dessine des personnages **procéduraux** : six paramètres (peau,
coiffure parmi cinq, couleur de cheveux, couleur du haut, lunettes) sont
transformés en un corps en blocs articulé, posé dans une scène Three.js et
rendu par Remotion à 30 images par seconde en 1080 × 1920. Le personnage
bouge : il marche, pointe, hausse les épaules, change d'expression, et la
caméra tourne autour de lui.

Une image produite par Gemini est **une image**. Elle ne tourne pas, ne change
pas de pose, et n'a pas de squelette. Les deux objets n'appartiennent pas à la
même famille, et aucune astuce ne transforme l'un en l'autre gratuitement.

Aujourd'hui, la fiche illustrée sert donc à **voir et retrouver** son
personnage. L'écran le dit textuellement — « La fiche sert à voir et retrouver
ton personnage. Dans la vidéo, il est dessiné en 3D à partir des réglages
ci-dessous. » — parce qu'un utilisateur qui découvre un joli dessin suppose
raisonnablement qu'il le retrouvera dans sa vidéo.

Un pont existe déjà, et il est modeste : la **description** sert aux deux. Le
même texte produit l'image ET, via Claude, les six paramètres 3D. Les deux
personnages ne sont pas identiques, mais ils ne sont plus étrangers.

---

## Ce qu'on sait du coût, aujourd'hui

Relevé le 9 décembre 2026 sur la grille tarifaire de Google, palier payant :

| Modèle | Taille | Prix par image |
|---|---|---|
| `gemini-nano-banana-3` (retenu) | 1K | **0,0336 $** (~0,031 €) |
| `gemini-nano-banana-3` | 2K | 0,0504 $ |
| `gemini-nano-banana-3` | 4K | 0,113 $ |
| `gemini-3.1-flash-lite-image` | 1K | 0,0336 $ (0,0168 $ en lot) |
| `gemini-3-pro-image` | 1K / 2K | 0,134 $ |

Trois points qui pèsent sur toutes les options ci-dessous :

- le **palier gratuit n'a pas accès aux modèles d'image** : la clé doit venir
  d'un projet Cloud avec facturation active, ce qui est de toute façon exigé
  par la politique de confidentialité du site ;
- toutes les images portent un **filigrane SynthID** ;
- en pratique une fiche coûte **une génération plus deux ou trois retouches**,
  soit environ **0,10 à 0,13 €** par personnage réellement abouti.

**Ce que je n'ai pas pu mesurer ici** : aucune image n'a pu être produite dans
ce conteneur. La clé injectée par le proxy appartient au palier gratuit et
chaque appel d'image répond `429 — You exceeded your current quota`. Le code
est donc vérifié par des tests avec un faux `fetch` (forme de la requête,
traduction de chaque erreur), pas par une image réelle. **Le premier appel
avec ta clé facturée est la première vraie preuve**, et il faut le faire
avant d'annoncer la fonctionnalité.

---

## Les options

### A — On ne change rien : la fiche reste une référence

L'image sert à l'écran « Personnages » et nulle part ailleurs.

- **Coût supplémentaire** : zéro.
- **Délai** : zéro, c'est l'état actuel.
- **Pour** : rien à construire, rien à casser, aucune promesse à tenir.
- **Contre** : l'utilisateur paie (en crédits, phase 7) une image qui n'entre
  jamais dans son produit. C'est défendable si l'écran le dit — il le dit —
  mais ça reste un ornement.

### B — L'image en carton de présentation

Au début de la vidéo, ou à la première réplique d'un personnage, on affiche
son image une seconde avec son nom, puis on repasse en 3D.

- **Coût supplémentaire** : zéro appel de plus. L'image existe déjà.
- **Délai** : **2 à 3 jours**. Il faut une couche d'affichage dans Remotion,
  un passage de l'URL signée au rendu, et une règle de durée dans la timeline.
- **Pour** : l'image sert vraiment à quelque chose, pour un coût nul. Le
  format « présentation des personnages » est courant sur TikTok.
- **Contre** : touche au moteur (c'est la réserve du cahier des charges). Et
  une seconde de carton sur une vidéo de 30 s, c'est 3 % du temps d'attention
  dépensé sans faire avancer l'histoire. À réserver aux formats longs.

### C — L'image guide le personnage 3D (analyse par un modèle vision)

Au lieu de déduire les six paramètres depuis le **texte**, on les déduit de
l'**image produite** : couleur de peau réellement dessinée, couleur de cheveux
réellement dessinée, couleur du haut.

- **Coût supplémentaire** : un appel vision par image conservée. Sur
  `claude-haiku-5-5`, une image 1K et une réponse courte coûtent nettement
  moins qu'une génération d'image — **je n'ai pas relevé le chiffre exact, il
  fait partie de la collecte de la phase 7**.
- **Délai** : **1 à 2 jours**. Aucune modification du moteur : on écrit les
  mêmes six colonnes qu'aujourd'hui.
- **Pour** : le personnage de la vidéo ressemble davantage à sa fiche, sans
  rien promettre d'impossible. C'est le meilleur rapport effet/risque.
- **Contre** : la ressemblance reste limitée par le catalogue fermé (cinq
  coiffures). Une fiche avec des tresses restera un carré dans la vidéo.

### D — Des sprites : plusieurs images par personnage, animées en 2D

Générer le personnage dans N poses et N expressions, puis l'animer en
découpage devant les décors 3D.

- **Coût supplémentaire** : **N images par personnage**. Un jeu minimal
  (4 poses × 3 expressions = 12 images) coûte **~0,40 €** par personnage, à
  refaire à chaque retouche.
- **Délai** : **3 à 5 semaines**. Il faut une refonte du compositing, un
  système de découpe/alignement, et une discipline de cohérence que les
  modèles d'image ne garantissent pas d'une génération à l'autre.
- **Pour** : rendu proche de la fiche.
- **Contre** : **la cohérence est le point faible**. Deux générations du même
  personnage dans deux poses ne donnent pas exactement le même visage ni les
  mêmes couleurs ; le résultat scintille d'un plan à l'autre. Et on perd la
  caméra 3D, qui est l'identité visuelle du produit.

### E — Image vers 3D : un maillage généré, puis articulé

Passer la fiche à un service de génération de maillage 3D, puis le rigger et
l'animer avec le squelette existant.

- **Coût supplémentaire** : **non relevé**. Les services de ce type sont
  facturés à la génération et je n'ai pas collecté leurs grilles ; ce serait à
  faire avant toute décision.
- **Délai** : **6 à 10 semaines**, et c'est une estimation prudente. Le
  rigging automatique d'un maillage quelconque sur un squelette existant est
  un problème en soi, et les maillages générés sont rarement propres.
- **Pour** : c'est la seule option qui donne vraiment « ton personnage, animé ».
- **Contre** : coût de construction hors de proportion avec la taille actuelle
  du produit, et un risque réel de ne jamais aboutir à quelque chose de
  présentable. **À ne pas lancer avant d'avoir des clients qui le réclament.**

### F — Abandonner le moteur et générer la vidéo par un modèle

- **Coût supplémentaire** : **non relevé**, et facturé à la seconde de vidéo.
- **Délai** : refonte complète.
- **Contre** : incompatible avec à peu près tout ce qui fait le produit — les
  sous-titres calés au mot sur les timings ElevenLabs, les régénérations de
  scène, la facturation en crédits par tranche de 30 s, la reprise après
  échec. Mentionné pour être complet, pas pour être retenu.

---

## Ce que je recommande

**C, puis B si tu veux aller plus loin.**

C coûte un appel court par image, ne touche pas au moteur, et répare le seul
vrai défaut de l'état actuel : l'écart entre ce qu'on montre et ce qu'on livre.
B est un bon second pas, peu cher, mais il touche au rendu et mérite d'être
décidé séparément.

D et E sont de vrais projets, pas des réglages. Ils n'ont de sens qu'avec des
utilisateurs payants qui demandent explicitement « je veux MON personnage dans
la vidéo ». Avant ça, ils consommeraient tout le temps disponible pour un
résultat incertain.

**Rien de tout ceci n'est engagé.** Le moteur de rendu n'a pas été modifié.

---

## Ce qu'il faut de toi avant la suite

1. Une clé `GEMINI_API_KEY` d'un **projet Cloud avec facturation active**, dans
   Vercel. Sans facturation, les modèles d'image sont inaccessibles, et les
   descriptions des utilisateurs servent à entraîner les modèles de Google
   avec relecture humaine possible — ce que la politique de confidentialité
   affirme ne pas se produire.
2. Le choix d'une option ci-dessus, ou « on reste en A pour l'instant ».
3. Pour la phase 7 : savoir si une génération d'image doit coûter des crédits
   à l'utilisateur, et combien. Le plafond actuel (`IMAGES_PAR_JOUR` dans
   `apps/web/lib/pricing.ts`) est une protection de marge provisoire, pas un
   palier commercial.
