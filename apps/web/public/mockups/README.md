# Maquettes d'appareils

Deux fichiers, posés par-dessus la vidéo qu'ils encadrent :

| fichier          | taille  | poids | utilisé par                     |
| ---------------- | ------- | ----- | ------------------------------- |
| `telephone.webp` | 352×721 | 6 ko  | `components/ui/phone-frame.tsx` |
| `portable.webp`  | 626×422 | 26 ko | `components/ui/laptop-frame.tsx` |

## Pourquoi une image et plus du CSS

Les deux cadres étaient dessinés en CSS. Ils ont été remplacés par les
maquettes fournies par le propriétaire du projet, qui a choisi ces
appareils-là.

Chaque fichier est transparent **à deux endroits** : autour de la coque, et
dans la dalle. C'est ce double trou qui fait tout le travail — la vidéo est
posée *derrière* l'image, et l'image la masque elle-même aux bords, îlot de
caméra compris. Aucun calque supplémentaire, aucun rayon à faire tomber au
pixel près sur celui de la lunette.

## Comment ils ont été produits

Les sources fournies sont des aperçus : le damier gris de la transparence y
est **peint dans l'image**, il n'y a pas de couche alpha. Pour le portable,
c'est un fond rose uni et une dalle remplie d'un dégradé.

Le détourage a donc été refait, par remplissage depuis les bords :

- le damier (ou le rose) joignable depuis le bord de l'image → transparent ;
- ce qui reste clair **sans** être joignable est enfermé par la lunette :
  c'est la dalle → transparent aussi ;
- le reste est la coque → opaque.

Le bord de la coque est anticrénelé : son alpha suit la rampe de gris plutôt
qu'un seuil net, sinon la silhouette est en escalier.

Les scripts sont jetables et ne sont pas versionnés ; la méthode ci-dessus
suffit à les refaire. Ce qui compte et qui doit rester juste, ce sont les
mesures.

## Les mesures — à refaire si un fichier change

Les pourcentages codés dans les deux composants ne sont pas réglés à l'œil :
ils viennent de la position exacte de la dalle dans chaque fichier.

**`telephone.webp`** — dalle à `16;14`, `319×694` dans `352×721` :
`left 4.545 % · top 1.942 % · largeur 90.625 % · hauteur 96.255 %`,
rayon intérieur 38 px soit `11.91 % / 5.48 %`.
L'îlot de la caméra descend jusqu'à 5,33 % de la hauteur de dalle : toute
surcouche posée en haut de l'écran doit commencer plus bas.

**`portable.webp`** — dalle à `78;19`, `467×293` dans `626×422` :
`left 12.460 % · top 4.502 % · largeur 74.601 % · hauteur 69.431 %`.
La dalle est très légèrement trapézoïdale (466 px en haut, 457 en bas) ; la
vidéo est posée dans un rectangle et l'image rogne le débord — moins de 1 %
d'écart, invisible.

**Taille d'affichage.** Le portable fait 626 px de large : au-delà, le clavier
devient mou. `max-w-[39rem]` est donc sa taille naturelle, et c'est la valeur
par défaut du composant.

## Licence — à vérifier

Les deux maquettes viennent de banques d'images (les noms de fichiers
d'origine portent une référence de stock). Elles sont en production sur une
page publique : s'assurer que la licence le permet, et ajouter l'attribution
si elle est exigée. Ce point n'a pas pu être vérifié depuis le dépôt.
