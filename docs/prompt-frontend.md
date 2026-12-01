# Prompt pour Claude Code — front-end Storybloc

> Copie tout ce qui suit la ligne de séparation dans une nouvelle session Claude Code,
> à la racine du dépôt.

---

Tu construis le front-end de **Storybloc**, un SaaS qui transforme une idée
d'histoire en vidéo verticale 3D animée, narrée et sous-titrée, prête à poster
sur TikTok, Reels et Shorts. Cible : les créateurs « faceless » francophones qui
postent une à trois vidéos par jour.

## Ce qui existe déjà dans le dépôt — lis-le avant d'écrire

Monorepo pnpm + workspaces. **Ne casse rien de ce qui suit, ne le réécris pas.**

- `packages/shared/` — catalogue d'assets fermé, schémas Zod du « plan de
  tournage », calcul de timeline. **Réutilise ces types, n'en redéfinis aucun.**
- `packages/renderer/` — compositions Remotion + scène React Three Fiber.
- `supabase/migrations/` — schéma complet, RLS, fonctions de crédits.
  **C'est la source de vérité du modèle de données.** Lis-le avant de typer
  quoi que ce soit côté client.
- `supabase/tests/` — 16 tests. `./supabase/tests/run.sh` doit rester vert.
- `docs/` — analyses du spike. Lis `direction-artistique.md` et
  `spike-rendu.md` : ils contiennent des chiffres mesurés que l'interface doit
  refléter (temps de rendu réel, styles de sous-titres).
- `.env.example` — les variables. **Aucune clé secrète côté client.** Seules
  `NEXT_PUBLIC_*` atteignent le navigateur.

## Ta mission

Créer `apps/web` : une application **Next.js (App Router) + TypeScript +
Tailwind + shadcn/ui**, avec la landing page publique et l'application connectée.

**Périmètre : l'interface seulement.** Pas de worker, pas d'appel aux API d'IA,
pas d'intégration Stripe réelle. Les données viennent de Supabase quand le
schéma existe, et de *fixtures* typées sinon. Chaque fixture est isolée dans
`apps/web/src/lib/fixtures/` avec un commentaire `// FIXTURE —` pour qu'on
puisse les retirer d'un coup.

## Direction artistique

L'esthétique visée est celle de **tracktout.com**. Ce qui suit a été extrait de
leur HTML — les couleurs sont exactes, le reste est à ton jugement.

**Reprends le système, jamais le contenu.** Pas une phrase, pas un nom de plan,
pas un élément de marque. Les textes sont à écrire pour Storybloc.

### Palette

Encre dominante, presque noire, sur fond clair. Six pastels, chacun en paire
base + teinte claire : c'est un **système de cartes, une couleur par carte**.

```
encre        #161823   texte, fonds de section sombres, boutons pleins
papier       #ffffff   fond par défaut
sable        #f2efe6   fond alternatif de section

rose         #ffc9d5   /  teinte #ffe4ea
magenta      #f6cce0   /  teinte #fbe7f1
pêche        #ffd5c2   /  teinte #ffede4
menthe       #cbe6da   /  teinte #e7f3ee
cyan         #bff3f1   /  teinte #e3fbfa
lin          #e3dcc8   /  teinte #f2efe6
```

Règles : **le texte reste `encre` sur tous les pastels** — ne cherche pas de
contraste par la couleur du texte, il vient du fond. Jamais deux pastels
adjacents de la même famille. Les pastels servent les cartes et les
illustrations, pas les grandes aplats de fond.

Déclare-les en variables CSS sur `:root`, et redéfinis-les pour le mode sombre
sous `@media (prefers-color-scheme: dark)` **et** `:root[data-theme="dark"]`.

### Typographie et mise en page

- Sans-serif géométrique très grasse pour les titres (800-900), serrée
  (`letter-spacing: -0.02em`), en très grandes tailles sur desktop.
- Corps de texte en poids normal, hauteur de ligne généreuse.
- Coins très arrondis (`border-radius` 16 à 28px sur les cartes, pleinement
  arrondi sur les boutons et les badges).
- Ombres douces et diffuses, jamais dures.
- Beaucoup de blanc. Sections hautes, respiration verticale large.
- **Tutoiement partout**, ton direct et concret. « Ton idée devient une vidéo »,
  pas « Vos idées deviennent des vidéos ».

### Mouvement

Discret et rapide. Apparitions à la montée au scroll, ressort léger sur les
boutons, transitions sous 200 ms. **Rien qui bouge en permanence** à part les
aperçus vidéo. Respecte `prefers-reduced-motion`.

## Écrans à livrer

### Public

**Landing** `/`
Hero avec la promesse et un **mockup de téléphone qui joue une vidéo d'exemple
en boucle** (9:16, `muted`, `playsInline`, `loop`, avec une affiche de
chargement). Démonstration en trois étapes. Galerie d'exemples. Tarifs. FAQ en
accordéon. Pied de page avec les mentions légales.

**Connexion** `/login` — Google et lien magique, mention RGPD.

### Connecté

**Tableau de bord** `/app`
Liste des vidéos en grille de vignettes 9:16 : titre, statut, date. Compteur de
crédits restants bien visible. Bouton « Nouvelle vidéo ». État vide soigné —
c'est le premier écran d'un nouvel inscrit.

**Nouvelle vidéo** `/app/new`
Un seul écran, valeurs par défaut pré-remplies. Champ « idée » (1 à 3 phrases),
durée (30 / 60 / 90 / 120 s), ton, voix avec écoute d'un extrait, décor, style
de sous-titres. **Le coût en crédits s'affiche et se met à jour en direct** :
1 crédit = 30 s, donc une vidéo de 60 s coûte 2 crédits. Le bouton est désactivé,
avec un message clair, si le solde est insuffisant.

**Éditeur de storyboard** `/app/p/[id]`
Trois colonnes sur desktop, empilées sur mobile : liste des scènes à gauche,
aperçu 9:16 au centre, réglages de la scène à droite. Lecteur audio de la voix
off. Boutons « régénérer cette scène » et « régénérer la voix », avec le compteur
des régénérations gratuites restantes (5 par projet). Bouton « Générer la vidéo »
qui indique explicitement que **c'est à ce moment que les crédits sont débités**.

**Rendu en cours** — barre d'avancement avec les étapes nommées (voix, scènes,
assemblage). **Annonce 1 à 2 minutes, pas 5 à 8.** Le spike a mesuré environ
50 secondes pour une vidéo de 60 s ; ne reprends pas l'estimation du cahier des
charges, elle est périmée. Prévois l'abonnement Supabase Realtime, mais garde une
interface qui fonctionne sans.

**Vidéo prête** — lecteur, téléchargement MP4 et SRT, description et hashtags
avec un bouton copier, bouton « faire une variante ».

**Personnages** `/app/characters` — créer et modifier les personnages récurrents
(nom, peau, cheveux, couleur de haut, lunettes) avec un aperçu. Les champs
viennent de `characterStyleSchema` dans `packages/shared`.

**Abonnement** `/app/billing` — offre actuelle, crédits, historique, bouton vers
le portail Stripe (lien mort pour l'instant, c'est attendu).

## Deux détails qui viennent du spike, à ne pas rater

1. **Deux styles de sous-titres, pas un.** `reference` (un seul mot, blanc,
   contour noir fin plus ombre portée, à 57 % de hauteur) et `karaoke` (2-3 mots,
   mot actif en jaune, gros contour). Le sélecteur doit montrer un **aperçu
   visuel fidèle** de chacun, pas juste un nom.
2. **Le mode qualité maximale coûte 1,5 fois plus cher** en crédits. Si tu
   l'exposes, le calcul du coût doit en tenir compte.

## Contraintes techniques

- Next.js App Router. Composants serveur par défaut, `"use client"` seulement
  quand c'est nécessaire.
- Supabase : `@supabase/ssr`, client navigateur avec la clé **publishable**
  uniquement. La clé secrète n'apparaît jamais dans `apps/web`.
- Types de base de données générés depuis `supabase/migrations/`, pas écrits à
  la main.
- Mobile d'abord. Ces utilisateurs sont sur téléphone. Aucun défilement
  horizontal, gouttière de 16px.
- Accessibilité : navigation au clavier, focus visible, contrastes AA, libellés
  de formulaire réels.
- Lighthouse performance au-dessus de 85 sur mobile (critère du §13).

## Ce que tu ne fais pas

- Pas de worker, pas d'appel Anthropic ou ElevenLabs, pas de rendu.
- Pas de Stripe réel : les boutons mènent à des pages de remplacement.
- **Le mot « Roblox » n'apparaît nulle part** — ni dans le code, ni dans les
  textes, ni dans les métadonnées. Raison juridique, c'est non négociable.
- Pas de migration Supabase. Si le schéma te manque quelque chose, dis-le au
  lieu de l'ajouter.

## Comment travailler

Commence par lire `supabase/migrations/`, `packages/shared/src/schema.ts` et
`docs/direction-artistique.md`. Puis **propose-moi l'arborescence et le système
de design — tokens, composants de base — et attends ma validation avant de
construire les écrans.** Je préfère corriger une direction qu'un site entier.

Travaille sur la branche courante. Commits petits et lisibles.

**Pour chaque écran livré, prends une capture et montre-la-moi.** Un écran que
tu n'as pas regardé n'est pas fini : sur ce projet, tous les vrais défauts ont
été trouvés à l'image, pas dans le code.
