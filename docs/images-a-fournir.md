# Les images à produire — personnages et décors

**Mis à jour le 10 décembre 2026.** Deux bibliothèques, deux formats, un seul
document : les personnages d'abord (§1 à §8), les décors ensuite (§9).

Ce document dit exactement quoi produire pour remplir la bibliothèque fixe de
personnages : combien d'images, à quelles dimensions, dans quel format, avec
quel cadrage, sous quel nom de fichier, et avec quel prompt. Suis-le à la
lettre et les douze images formeront une collection ; improvise sur un seul
point — le fond, le cadrage, le style — et cette image jurera avec les onze
autres à chaque fois qu'elle apparaîtra.

---

## 1. En une ligne

**Douze portraits en pied, 900 × 1200 (3:4), WebP, fond gris clair uni, un
seul personnage par image, debout de face.**

---

## 2. Les contraintes techniques

Ce que l'application vérifie au dépôt, et refuse sinon :

| Point | Valeur | Pourquoi |
| --- | --- | --- |
| Rapport | **3:4 portrait** (0,75), écart toléré 0,04 | Toutes les vignettes ont la même forme. Un 896 × 1152 (7:9) passe ; un carré est refusé. |
| Largeur minimale | **600 px** | La vignette monte à 280 px sur grand écran, soit 560 px en densité 2. |
| Taille conseillée | **900 × 1200** | Net partout, y compris sur un téléphone récent, sans peser. |
| Format | **WebP**, sinon PNG ou JPEG | WebP pèse deux à trois fois moins à qualité égale. L'application lit le format dans les octets, pas dans l'extension. |
| Poids maximum | **2 Mo** | Un WebP de 900 × 1200 bien exporté pèse autour de 100 Ko. Au-delà de 2 Mo, l'image n'est pas optimisée. |

Si une image est refusée, le message dit précisément pourquoi (« Celle-ci fait
1024 × 1024 ») : il n'y a rien à deviner.

---

## 3. Le nom des fichiers

Un fichier par personnage, nommé d'après l'**identifiant** de sa fiche :

```
ado-fille-01.webp
ado-garcon-01.webp
prof-femme-01.webp
```

Les douze fiches existent **déjà en base** avec ces identifiants : la
migration `20261209000004_catalogue_depart.sql` les a créées, vides, en
attente de leur image. Tu n'as donc rien à créer dans l'administration — tu
ouvres `/admin/catalogue/personnages`, tu déposes l'image en face de la bonne
fiche, tu ajustes les réglages du moteur, tu publies.

---

## 4. La liste des douze

| Identifiant | Nom par défaut | Genre | Âge | À quoi il sert dans les histoires |
| --- | --- | --- | --- | --- |
| `ado-fille-01` | Léa | Fille | Ado | L'héroïne par défaut. Celle que la plupart des créateurs renommeront « Moi ». |
| `ado-garcon-01` | Noah | Garçon | Ado | Le héros par défaut, même rôle. |
| `ado-fille-02` | Inès | Fille | Ado | La copine, la rivale, la deuxième voix. |
| `ado-garcon-02` | Mathis | Garçon | Ado | Le copain, le frère, celui qui lance le pari. |
| `enfant-fille-01` | Jade | Fille | Enfant | La petite sœur, l'élève de primaire. |
| `enfant-garcon-01` | Sacha | Garçon | Enfant | Le petit frère, le petit du quartier. |
| `prof-femme-01` | Mme Roux | Femme | Adulte | La prof. Un tiers des histoires d'école en ont une. |
| `prof-homme-01` | M. Bernard | Homme | Adulte | Le prof, le surveillant, le directeur. |
| `mere-01` | Maman | Femme | Adulte | Le parent. Présent dès que l'histoire sort de l'école. |
| `pere-01` | Papa | Homme | Adulte | Idem. |
| `senior-femme-01` | Mamie | Femme | Senior | La grand-mère, la voisine. |
| `senior-homme-01` | Papi | Homme | Senior | Le grand-père, le vieux monsieur du parc. |

**Pourquoi ces douze-là et pas vingt.** Les idées d'histoires du site
(`apps/web/lib/marketing.ts`) se passent presque toutes à l'école, à la maison
ou entre amis. Ces douze couvrent les rôles qui reviennent. Douze, c'est aussi
une grille qui tient sur un écran sans faire défiler, et une série qu'on peut
produire en une séance. On en ajoutera quand une histoire manquera vraiment de
quelqu'un — pas avant.

**Varie les apparences, pas les rôles.** Les deux ados filles ne doivent pas
avoir la même couleur de peau, ni la même coiffure, ni la même tenue. Une
bibliothèque de douze personnes qui se ressemblent toutes est une bibliothèque
de un.

---

## 5. Le prompt de style

C'est le cœur du document. Le texte ci-dessous est **exactement** celui que porte
le code (`apps/web/lib/characters/style.ts`). Il n'est plus envoyé à une API :
c'est toi qui le colles dans **ChatGPT** (génération d'images). En l'employant, tes images appartiennent
toutes au même monde, et — surtout — au même monde que le rendu 3D des
vidéos.

Il est en anglais : les modèles d'image suivent nettement mieux des consignes
de cadrage en anglais. Ce texte n'est jamais montré à un utilisateur.

### Le socle, à recopier tel quel, pour chaque image

```text
Character reference sheet for a 3D animated short.
Single character, front view, full body from head to feet, standing upright in a relaxed neutral pose, arms down at the sides, looking straight at the viewer.
Plain flat light grey background (#f2f2f4), no scenery, no props, no floor line, no shadow cast on the background.
Soft even studio lighting from the front, no harsh shadows, no rim light.
The whole body fits inside the frame with a small margin above the head and below the feet. Nothing is cropped.

The character to draw:
"""
<LA DESCRIPTION DU PERSONNAGE, EN FRANÇAIS OU EN ANGLAIS>
"""

Style: friendly stylised 3D cartoon render, smooth matte surfaces, simple rounded block-like shapes, slightly oversized head, simplified hands, flat saturated colours, clean silhouette, no texture detail, no fabric weave, no skin pores.
Looks like a modern 3D animated short for a young audience.
No text, no letters, no logo, no watermark, no signature, no frame, no border, no collage, no multiple views, no turnaround, no colour swatches.
Not photorealistic, not anime, not pixel art, not a line drawing.
```

Dans ChatGPT (ou tout autre générateur), demande un **rapport 3:4**.

### Les douze descriptions à glisser dans le trou

Une seule ligne change d'une image à l'autre. Les voici :

| Identifiant | Description à coller |
| --- | --- |
| `ado-fille-01` | a teenage girl, light skin, dark brown hair in a ponytail, blue hoodie, jeans |
| `ado-garcon-01` | a teenage boy, tan skin, short black hair, red t-shirt, dark jeans |
| `ado-fille-02` | a teenage girl, dark brown skin, short curly black hair, round glasses, green jumper |
| `ado-garcon-02` | a teenage boy, very light skin, curly light brown hair, orange sweatshirt |
| `enfant-fille-01` | a young girl around eight years old, light skin, brown bob haircut, pink t-shirt |
| `enfant-garcon-01` | a young boy around eight years old, tan skin, very short dark hair, light blue t-shirt |
| `prof-femme-01` | an adult woman teacher in her forties, light skin, dark bob haircut, glasses, dark green blazer |
| `prof-homme-01` | an adult man teacher in his fifties, dark brown skin, very short black hair, glasses, navy shirt |
| `mere-01` | an adult woman in her late thirties, very light skin, auburn hair tied back, dark red top |
| `pere-01` | an adult man in his forties, light skin, short brown hair, dark blue shirt |
| `senior-femme-01` | an elderly woman, very light skin, short grey bob, glasses, purple cardigan |
| `senior-homme-01` | an elderly man, light skin, short grey hair, glasses, brown jumper |

Ces descriptions correspondent aux **réglages du moteur** déjà enregistrés sur
chaque fiche. Si tu changes une description — une autre couleur de pull, par
exemple —, corrige le réglage correspondant dans l'administration : l'écran
affiche l'illustration et l'aperçu du moteur côte à côte, précisément pour que
l'écart se voie.

---

## 6. Après la génération : trois gestes

1. **Recadre en 3:4 et exporte en 900 × 1200 WebP.** Un 896 × 1152 est
   accepté tel quel (l'écart ne se voit pas) ; un 1024 × 1024 est refusé.
2. **Vérifie le fond.** Il doit être un gris clair uni, sans ombre portée,
   sans ligne de sol. Un fond légèrement dégradé se remarque tout de suite
   quand douze vignettes sont côte à côte.
3. **Vérifie que rien n'est coupé.** Les pieds dans le cadre, un peu d'air
   au-dessus de la tête.

---

## 7. Ce que l'image fait, et ce qu'elle ne fait pas

L'illustration sert à **choisir** son personnage et à le **retrouver**. Elle
n'entre pas dans la vidéo.

Dans la vidéo, le personnage est dessiné en 3D par le moteur, à partir des six
réglages de sa fiche : teinte de peau, coiffure (parmi cinq), couleur de
cheveux, couleur du haut, lunettes. C'est pour cela que l'écran
d'administration montre l'image et l'aperçu du moteur côte à côte : **ton
travail de réglage consiste à rapprocher les deux**. Une illustration
magnifique dont les réglages ne correspondent pas donne un créateur déçu à la
première vidéo.

Faire entrer ces images dans le rendu lui-même — en plaquer une sur un
panneau à l'écran plutôt que de dessiner le personnage en 3D — reste une
question ouverte. Elle coûterait un plan fixe là où le moteur sait animer, et
n'a donc jamais été tranchée en sa faveur.

---

## 8. Et si tu ne fournis rien tout de suite

Rien ne casse. Les douze fiches restent en brouillon, l'écran « Personnages »
des créateurs affiche « Les personnages arrivent bientôt », et le bouton de
création est désactivé. La base refuse d'ailleurs de publier une fiche sans
image (`character_catalog_actif_a_une_image`) : il n'y a aucun moyen de
mettre en ligne un catalogue de cadres vides, même par erreur.

Dès que tu publies **une** fiche, l'écran bascule et les créateurs peuvent
choisir. Tu peux donc commencer par trois ou quatre et compléter ensuite.

---

# Partie II — les décors

## 9. En une ligne

**Un rendu par lieu, 1080 × 1920 (9:16), WebP, le lieu VIDE, sans aucun
personnage.**

### 9.1 Pourquoi 9:16, et pourquoi vide

Le cadre d'un décor, c'est le cadre de la vidéo. Montrer le lieu recadré en
portrait 3:4, comme les personnages, donnerait une idée fausse de ce qu'on
voit à l'écran : on choisirait une salle de classe cadrée serrée pour
découvrir au rendu une salle vue large.

Et sans personnage, parce que la vignette doit dire « voici le lieu », pas
« voici une scène ». Un personnage dans l'image laisse croire qu'il fera
partie de la vidéo, alors que les personnages viennent de l'autre
bibliothèque et sont dessinés en 3D par le moteur.

### 9.2 Les contraintes techniques

Ce que l'application vérifie au dépôt, et refuse sinon :

| Point | Valeur | Pourquoi |
| --- | --- | --- |
| Rapport | **9:16 vertical** (0,5625), écart toléré 0,02 | C'est le cadre de la vidéo. La tolérance est plus serrée que pour les personnages : un décor légèrement hors cadre se voit, puisqu'il remplit l'écran. |
| Largeur minimale | **608 px** | La vignette monte à 304 px, soit 608 px en densité 2. |
| Taille conseillée | **1080 × 1920** | La définition exacte du rendu. |
| Format | **WebP**, sinon PNG ou JPEG | Comme pour les personnages : le format est lu dans les octets, pas dans l'extension. |
| Poids maximum | **2 Mo** | Un WebP de 1080 × 1920 bien exporté reste sous 200 Ko. |

### 9.3 Le nom des fichiers

Un fichier par fiche, nommé d'après son **identifiant** :

```
salle-de-classe.webp
chambre-nuit.webp
couloir.webp
rue.webp
```

Les quatre fiches existent **déjà en base**, vides et non publiées : la
migration `20261210000003_catalogue_decors.sql` les a créées. Tu ouvres
`/admin/catalogue/decors`, tu déposes le rendu en face de la bonne fiche, tu
publies.

### 9.4 La liste des quatre

| Identifiant | Nom montré | Décor du moteur | Catégorie | Dessiné aujourd'hui ? |
| --- | --- | --- | --- | --- |
| `salle-de-classe` | Salle de classe | `classroom_day` | École | **Oui** |
| `chambre-nuit` | Chambre de nuit | `bedroom_night` | Maison | Non |
| `couloir` | Couloir | `corridor` | École | Non |
| `rue` | Rue | `street_day` | Extérieur | Non |

La dernière colonne est la plus importante. **Seule la salle de classe est
dessinée par le moteur aujourd'hui.** Les trois autres fiches existent pour
que le jour où la scène 3D arrive, il n'y ait qu'un rendu à déposer — mais
tant que le moteur ne les dessine pas, les publier ne les rendra visibles
nulle part : l'écran de création ne propose que l'intersection « fiche
publiée » ∩ « décor dessiné ».

Autrement dit : **commence par `salle-de-classe`.** Les trois autres peuvent
attendre la scène 3D correspondante.

### 9.5 Comment produire le rendu

Le plus fidèle, et le plus simple : **demander au moteur lui-même**. C'est
littéralement l'image que verra l'utilisateur.

```bash
node packages/renderer/scripts/decor.mjs classroom_day out/salle-de-classe.png
```

Le script monte une timeline d'un seul plan, casting vide, caméra large sur
la pièce, et en rend l'image en 1080 × 1920. Aucun personnage, aucun
figurant, aucun sous-titre : il n'y a rien à nettoyer ensuite.

Puis repasse l'image en WebP avant de la déposer :

```bash
cwebp -q 82 out/salle-de-classe.png -o salle-de-classe.webp
```

Un rendu produit à la main convient aussi, à condition de respecter le
cadrage vertical et de ne faire figurer **aucun** personnage — mais il ne
montrera pas exactement la même chose que la vidéo.

### 9.6 Et si tu ne fournis rien tout de suite

Rien ne casse, exactement comme pour les personnages. Les quatre fiches
restent en brouillon, et l'écran de création propose alors la seule option
« Laisse l'IA choisir le décor ». La base refuse de publier une fiche sans
image (`set_catalog_actif_a_une_image`).
