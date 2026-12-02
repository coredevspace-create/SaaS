Aperçus des vidéos d'exemple de la landing.

    <id>.jpg    affiche, prise à 2 s (la 1re image est souvent un fondu au noir)
    <id>.mp4    boucle d'aperçu de 8 s, prise à 3 s, sans audio, 540 px de large

L'`<id>` reprend celui de l'entrée dans `lib/marketing.ts`.

Ce sont des APERÇUS, pas les vidéos complètes : la version entière s'ouvre sur
TikTok via le bouton sous chaque téléphone. Trois vidéos complètes feraient
18 Mo sur une page d'accueil, pour un cadre de 272 px de large.

Regénérer après un changement de source :

    ffmpeg -ss 3 -t 8 -i source.mp4 -vf scale=540:-2 -c:v libx264 -crf 31 \
           -preset slow -pix_fmt yuv420p -an -movflags +faststart <id>.mp4
    ffmpeg -ss 2 -i source.mp4 -frames:v 1 -vf scale=540:-2 -q:v 4 <id>.jpg
