# Maquettes d'appareils

Un seul fichier, posé par-dessus la vidéo qu'il encadre :

| fichier         | taille  | poids | utilisé par                      |
| --------------- | ------- | ----- | -------------------------------- |
| `portable.webp` | 646×432 | 38 ko | `components/ui/laptop-frame.tsx` |

Le téléphone du carrousel reste dessiné en CSS (`components/ui/phone-frame.tsx`).
La maquette photo a été essayée pour lui aussi : la source fournie était un
aperçu de 352 px de large une fois détouré, et à côté du cadre CSS — net à
n'importe quelle taille — le rendu était moins bon. Décision du propriétaire
du projet après comparaison à l'image.

## Pourquoi une image et plus du CSS, pour le portable

Le châssis était dessiné en CSS. Il a été remplacé par la maquette fournie par
le propriétaire du projet, qui a choisi cette machine-là.

Le fichier est transparent **à deux endroits** : autour de la coque, et dans
la dalle. C'est ce double trou qui fait tout le travail — la vidéo est posée
*derrière* l'image, et l'image la masque elle-même aux bords. Aucun calque
supplémentaire, aucun rayon à faire tomber au pixel près sur celui de la
lunette.

## Comment il a été produit

La source est un aperçu : fond rose uni, dalle remplie d'un dégradé, pas de
couche alpha.

**La dalle** est trouvée géométriquement : on remplit depuis les bords de
l'image sur les pixels non sombres ; ce qui reste clair sans être atteint est
enfermé par la lunette noire, c'est l'écran.

**Le fond** n'est PAS enlevé au seuil. Un seuil laissait un liseré rose sur
l'arête du capot et une bande violette sous la base — c'est le défaut qui a
fait refaire ce fichier. La bonne méthode est un démêlage de couleur :

- la machine est parfaitement neutre (R = G = B, vérifié sur la coque, la base
  et la lunette) ; le fond est un rose franc où le vert est très en dessous ;
- un pixel de bord vaut `C = a·F + (1−a)·B`, donc `R−G = (1−a)·(Br−Bg)`, d'où
  **`a = 1 − (R−G)/(Br−Bg)`**, moyenné avec la même estimation sur le bleu ;
- le fond `B` est un dégradé doux : on l'estime localement, par la moyenne des
  pixels franchement roses dans une fenêtre qu'on élargit tant qu'elle est
  vide (un ajustement polynomial a été essayé d'abord — le dégradé n'est pas
  polynomial, il laissait des plaques à 15 % d'opacité dans le fond) ;
- la couleur de l'avant-plan se retrouve ensuite par `F = (C − (1−a)·B)/a`.

Mesure de contrôle : après démêlage, l'écart R−G moyen sur la coque est de
0,9 sur 255. Il ne reste pas de rose.

Les scripts sont jetables et ne sont pas versionnés ; la méthode ci-dessus
suffit à les refaire. Ce qui compte et qui doit rester juste, ce sont les
mesures.

## Les mesures — à refaire si le fichier change

Les pourcentages codés dans le composant ne sont pas réglés à l'œil : ils
viennent de la position exacte de la dalle dans le fichier.

**`portable.webp`** — dalle à `96;19`, `467×293` dans `646×432` :
`left 14.861 % · top 4.398 % · largeur 72.291 % · hauteur 67.824 %`.
La dalle est très légèrement trapézoïdale (466 px en haut, 457 en bas) ; la
vidéo est posée dans un rectangle et l'image rogne le débord — moins de 1 %
d'écart, invisible.

**Taille d'affichage.** Le fichier fait 646 px de large : au-delà, le clavier
devient mou. `max-w-[40rem]` est donc sa taille naturelle, et c'est la valeur
par défaut du composant.

## Licence

Vérifiée par le propriétaire du projet le 9 décembre 2026 : **usage commercial
autorisé**, sans attribution exigée. La maquette vient d'une banque d'images
(le nom de fichier d'origine porte une référence de stock) ; le contrôle a été
fait hors du dépôt, là où se trouve la facture ou la licence.
