Extrait d'écoute de la voix par défaut.

Le catalogue des voix vit maintenant en base (table `voices`, administrée
dans /admin/voix) et ses échantillons sont déposés dans le bucket Supabase
`voice-samples`. Ce dossier ne garde qu'un fichier : celui de la voix
installée par la migration `20261208000001_voices.sql`, pour que la sélection
de voix soit écoutable dès le premier déploiement, avant que quoi que ce soit
n'ait été généré depuis l'administration.

`guillaume.mp3` dit la phrase de référence de `PHRASE_ECHANTILLON`
(lib/voices/elevenlabs.ts), synthétisée le 2026-12-08 avec
`eleven_multilingual_v2` — la même phrase que tous les autres échantillons,
pour que la comparaison entre voix soit honnête.

Dès qu'un extrait est régénéré depuis /admin/voix, c'est celui du bucket qui
est servi et ce fichier n'est plus lu.
