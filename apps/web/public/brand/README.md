# La marque

Un seul endroit, deux fichiers. Le composant `<Logo>` / `<LogoMark>`
(`components/logo.tsx`) et le favicon lisent ce dossier : **déposer les
fichiers suffit**, il n'y a aucun code à changer et aucune autre copie à
mettre à jour.

| Fichier à déposer | Ce qu'il remplace |
| --- | --- |
| `logo.svg` | le logo complet (symbole + mot « Storybloc ») : en-tête de la landing, page de connexion, emails |
| `logo-mark.svg` | le symbole seul : barre latérale de l'app, favicon, icône d'application |

Tant qu'ils ne sont pas là, c'est le logo dessiné dans `components/logo.tsx`
qui s'affiche (et `logo-mark-defaut.svg` qui sert de favicon). La présence des
fichiers est constatée **au moment du build** (voir `next.config.ts`) : après
dépôt, il faut donc relancer un build, c'est-à-dire pousser.

Format attendu : du SVG, fond transparent, **lisible sur noir (la landing)
comme sur blanc (l'app)** — le même fichier sert des deux côtés.

Un point technique qui a son importance : un SVG chargé en image est un
document isolé. `currentColor` et les variables CSS de la page ne l'atteignent
pas. Le mot « Storybloc » du `logo.svg` doit donc être tracé dans une couleur
écrite en dur, qui tienne sur les deux fonds — un gris moyen, ou l'orange de
la marque. S'il est tracé en noir, il disparaîtra sur la landing.
