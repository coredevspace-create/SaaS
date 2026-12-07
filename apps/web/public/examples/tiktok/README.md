Aperçus des vidéos d'exemple de la landing.

    <id>.jpg    affiche, prise à 2 s (la 1re image est souvent un fondu au noir)
    <id>.mp4    boucle d'aperçu de 8 s, prise à 3 s, sans audio, 540 px de large

L'`<id>` reprend celui de l'entrée dans `lib/marketing.ts`.

Ce sont des APERÇUS, pas les vidéos complètes : quand le lien est connu, la
version entière s'ouvre sur TikTok via le bouton sous le téléphone. Huit
vidéos complètes feraient plus de 100 Mo sur une page d'accueil, pour un cadre
de 248 px de large.

Cinq d'entre elles (`oeuf-avion`, `facture-supermarche`, `bienvenue-mon-fils`,
`diaporama-classe`, `planete-sans-interet`) ont été fournies SANS leur lien
TikTok : leur carte n'affiche ni pastille TikTok, ni compte, ni vues, ni
bouton. Dès que les liens seront donnés, remplir `handle`, `url`, `views` et
`viewsCheckedOn` dans `lib/marketing.ts` — et remplacer le titre provisoire par
la vraie légende.

Regénérer après un changement de source :

    ffmpeg -ss 3 -t 8 -i source.mp4 -vf scale=540:-2 -c:v libx264 -crf 31 \
           -preset slow -pix_fmt yuv420p -an -movflags +faststart <id>.mp4
    ffmpeg -ss 2 -i source.mp4 -frames:v 1 -vf scale=540:-2 -q:v 4 <id>.jpg
