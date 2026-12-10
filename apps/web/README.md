# apps/web — front-end Storybloc

Next.js 16 (App Router), TypeScript strict, Tailwind v4, composants maison dans
l'esprit shadcn/ui (Radix + tokens), Supabase via `@supabase/ssr`.

## Lancer

```bash
cp apps/web/.env.example apps/web/.env.local
```

```bash
pnpm --filter @storybloc/web dev
```

Sans projet Supabase, l'app est visible en **mode aperçu** (données d'exemple,
bandeau, aucune écriture) :

```bash
STORYBLOC_FIXTURES=1 pnpm --filter @storybloc/web dev
```

`STORYBLOC_FIXTURES_EMPTY=1` en plus affiche les états vides. Le mode aperçu ne
s'active jamais quand `NEXT_PUBLIC_SUPABASE_URL` est renseignée.

## La coquille de l'application

Les écrans connectés partagent une seule coquille, dans `app/(app)/layout.tsx` :
barre latérale fixe de 15 rem sur ordinateur (logo, navigation icône +
libellé, solde et compte en bas), barre d'onglets en bas sur téléphone, et un
contenu centré à 72 rem au plus. Les trois briques communes :

- `components/app/page-header.tsx` — titre, sous-titre et AU PLUS une action.
  L'action reste visible sur téléphone, sauf `hideActionOnMobile` quand la
  barre d'onglets du bas la porte déjà.
- `components/app/empty-state.tsx` — chaque écran a un état vide qui dit quoi
  faire et porte le bouton qui le fait. C'est alors le seul bouton orange de
  l'écran.
- `components/ui/toast.tsx` — accusés de réception (« Enregistré »), qui
  partent seuls. Jamais une confirmation, jamais une erreur bloquante : une
  erreur reste affichée à l'endroit de l'action.

L'entrée « Affiliation » n'apparaît que pour un affilié déjà accepté, et
« Admin » que pour l'administrateur. Il n'y a plus de page publique
`/affiliation` : le recrutement passe par la prospection.

## Les appareils de la landing

Le portable de la VSL est une maquette découpée (`public/mockups/`), les
téléphones du carrousel restent dessinés en CSS — la maquette photo a été
essayée pour eux aussi, le rendu était moins bon. Le fichier du portable est
transparent autour de la coque ET dans la dalle : la vidéo se pose derrière,
et l'image la masque elle-même aux bords. Provenance, méthode de découpe et
mesures (les pourcentages codés dans le composant) :
`public/mockups/README.md`.

Le carrousel (`components/marketing/carousel.tsx`) tourne en rond. La rangée
est rendue trois fois et on vit dans l'exemplaire du milieu ; dès que la carte
active en sort, le défilement se déplace d'une longueur d'exemplaire, d'un
coup et sans animation. La disposition étant identique avant et après, le saut
ne se voit pas. Deux pièges, tous deux corrigés et faciles à réintroduire :

- une action (« carte suivante ») doit se compter depuis la carte réellement
  au centre, lue dans le DOM — jamais depuis l'état React, qui peut avoir un
  exemplaire entier de retard juste après un saut ;
- pendant un saut, les transitions du rail sont coupées (`.rail-fige`), sinon
  toutes les cartes visibles basculent vers leur nouvelle place à l'écran.

Le relief (carte centrale de face, voisines en biais) est obtenu en faisant
pivoter le VRAI cadre, pas en collant une photo de trois quarts : une photo
en perspective ne saurait pas suivre la lecture de la vidéo.

Le son des aperçus : il n'y en a pas. Les huit fichiers de
`public/examples/tiktok/` sont encodés sans piste audio, pour qu'ils restent
légers. Un bouton de son a été ajouté puis retiré pour cette raison — c'était
un bouton mort. Le remettre suppose d'abord de réencoder les aperçus avec
leur piste.

## Vérifier

```bash
pnpm --filter @storybloc/web lint
```

```bash
pnpm --filter @storybloc/web typecheck
```

```bash
pnpm --filter @storybloc/web build
```

Serveur de production local sur :3100, puis captures et parcours :

```bash
cd apps/web && STORYBLOC_FIXTURES=1 tests/serve.sh
```

```bash
cd apps/web && node tests/screens.mjs http://localhost:3100 / /app /app/nouvelle
```

```bash
cd apps/web && node tests/flows.mjs
```

- `tests/screens.mjs` : chaque page à 390 et 1440 px — un seul thème par
  univers, l'app en blanc et la landing en noir ; signale débordements
  horizontaux, erreurs console et réponses ≥ 400. `SEG=1` découpe les pages
  longues en tranches lisibles.
- `tests/flows.mjs` : 27 parcours (onboarding, éditeur au clavier, coût en
  direct, 501 affichés tels quels, contrats d'API).
- `tests/deconnexion.mjs` : non-régression du bug « Se déconnecter ne fait
  rien ». Mode aperçu, au pointeur et au tactile.
- `tests/deconnexion-proxy.mjs` : second volet, avec Supabase configuré —
  effacement du cookie et renvoi de /app vers /connexion.
- `tests/capture-editor.mjs` : régénère les deux captures réelles de
  l'éditeur montrées sur la landing — `public/examples/editeur.jpg`
  (bureau, 16:10), `editeur-mobile.jpg` (téléphone, 9:19,5) et
  `editeur-fond.jpg` (le fond flouté de l'emplacement VSL). Serveur en
  mode aperçu requis.
- `tests/editeur-images.mjs` : vérifie qu'un visiteur ne télécharge qu'une
  de ces deux captures, celle de sa largeur d'écran.
- `tests/connexion.mjs` : les parcours de /connexion à 390 px, tactile —
  mot de passe, inscription, mot de passe oublié jusqu'au nouveau mot de
  passe, code à 6 chiffres, et l'état du bouton Google. Il tourne contre
  `tests/faux-supabase.mjs` (voir l'en-tête de ce fichier : il faudrait un
  projet Supabase de recette pour aller plus loin) :

  ```bash
  NEXT_PUBLIC_SUPABASE_URL=http://127.0.0.1:54321 \
  NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY=sb_publishable_faux pnpm build
  NEXT_PUBLIC_SUPABASE_URL=http://127.0.0.1:54321 \
  NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY=sb_publishable_faux PORT=3100 pnpm start &
  node tests/connexion.mjs                  # projet sans Google

  # /auth/v1/settings est en cache 60 s : vide le cache ET relance le
  # serveur avant la seconde passe, sinon le bouton reste grisé.
  rm -rf .next/cache/fetch-cache
  FAUX_GOOGLE=1 node tests/connexion.mjs    # projet avec Google
  ```

- `tests/affiliation.mjs` : le CRM et l'espace affiliation à 390 px, tactile —
  liste, filtres rapides, ajout d'un créateur (lien refusé, doublon, saisie à
  la main), fiche détaillée, candidature, tableau de bord, commissions, écran
  d'administration, et les cookies de parrainage posés par le proxy. Mode
  aperçu, serveur sur :3100.
- `tests/affiliation-shots.mjs` : les captures de ces écrans à 390 px, dans
  `tests/screens/`.
- `tests/import-abonnements.mjs` : l'import du fichier d'export, de bout en
  bout à 390 px — un `.zip` et un `.json` fabriqués sur place (données
  inventées), un `.txt` refusé avec la marche à suivre, un export sans liste
  d'abonnements, 500 pseudos, la sélection, la création, et la page
  d'installation du bouton. Mode aperçu, serveur sur :3100.
- `tests/bookmarklet.mjs` : le bouton du navigateur sur une **fausse page
  TikTok**, servie sous l'origine `https://www.tiktok.com` par interception
  réseau (c'est la seule façon de vérifier pour de bon la règle d'origine du
  `postMessage`, des deux côtés). La page porte un fil de vidéos autour de la
  fenêtre d'abonnements : le test exige que seuls les abonnements soient pris,
  qu'aucune requête ne soit émise vers TikTok, et qu'un message venu d'une
  autre origine soit ignoré.
- `npm test` (dans `apps/web`) : les tests unitaires des modules purs —
  lecture d'un lien TikTok, extraction email/Instagram/liens de la bio,
  chaîne de fournisseurs, lecture de la réponse du modèle de score,
  normalisation des pseudos, lecture d'une archive ZIP et d'un export TikTok.
  Ils tournent avec `--conditions=react-server`, sans quoi
  `import 'server-only'` refuse de se charger hors de Next.

## Importer mes abonnements TikTok

Deux entrées dans `/admin/prospection`, un seul chemin de création.

**Le fichier d'export** (premier remplissage). TikTok : Profil → ☰ →
Paramètres et confidentialité → Compte → Télécharger tes données → Toutes les
données, **format JSON**. L'écran accepte le `.zip` tel quel ou le `.json`
seul, lit la liste « Following » (pseudo + date d'abonnement), et tolère les
variations de noms de clés entre versions de l'export.

**Le bouton du navigateur** (ajouts du quotidien) : `/admin/prospection/bouton`
explique l'installation. Il lit le DOM **de la fenêtre d'abonnements
seulement**, n'envoie aucune requête à TikTok, ne fait pas défiler la page, ne
contient aucun jeton, et passe la liste par `postMessage` à un onglet du site.
Son code est produit depuis l'origine du site et vit dans
`lib/crm/bookmarklet.ts`, en clair.

### Pourquoi le fichier est lu dans le navigateur

Le cahier des charges demandait un traitement côté serveur. Un export TikTok
complet pèse couramment plusieurs dizaines de Mo, pour une limite de ~4,5 Mo
par requête sur Vercel : l'envoyer échouerait avant d'arriver. L'archive est
donc ouverte dans l'onglet (`lib/crm/zip.ts`, `lib/crm/tiktok-export.ts`), et
seuls les pseudos retenus partent au serveur. Le fichier n'est jamais déposé
ni conservé, et **aucune décision n'est prise dans le navigateur** : ce qui
existe déjà est lu en base, et la création passe par
`upsert_prospects_from_handles()`. Les deux normaliseurs — TypeScript et SQL —
sont tenus identiques par `supabase/tests/10_normalisation_jumelle.sh`, qui
rejoue les 29 entrées de référence de `lib/crm/handles.cases.ts` des deux
côtés.

## Variables d'environnement de la génération

Deux clés, deux métiers, et il faut les deux : OpenAI écrit le script, Claude
le relit et le met en scène. Elles sont lues **côté serveur uniquement** et
n'atteignent jamais le navigateur.

| Variable | Rôle | Sans elle |
| --- | --- | --- |
| `OPENAI_API_KEY` | écriture de l'intrigue et du script | l'écran de création affiche « Bientôt disponible » |
| `OPENAI_SCRIPT_MODEL` | modèle d'écriture | `gpt-6.2-sol` |
| `OPENAI_SCRIPT_QUALITY_MODEL` | modèle de l'option « qualité max » (Pro) | `gpt-6.2-astra` |
| `ANTHROPIC_API_KEY` | mise en scène et modération | idem |

Tant qu'il en manque une, `/api/projects/{id}/storyboard` et la régénération
d'une scène répondent **503 « Bientôt disponible »** sans rien mettre en file :
le projet reste en brouillon, et rien n'échoue devant une barre de
progression. Ce n'est pas une barrière de sécurité — le worker vérifie de son
côté, puisque c'est lui qui appelle — c'est un aller simple vers un échec
qu'on évite.

## Variables d'environnement du CRM

Aucune n'est obligatoire : sans elles, la fiche se remplit à la main et le
score n'est pas calculé. Rien n'est jamais inventé pour compenser.

| Variable | Rôle | Sans elle |
| --- | --- | --- |
| `TIKTOK_PROVIDER` | `auto` (défaut), `apify`, `oembed`, `pagePublique`, ou `manuel` pour couper toute récupération automatique | `auto` |
| `APIFY_TOKEN` | jeton Apify, fournisseur payant de secours | Apify n'est pas interrogé |
| `APIFY_TIKTOK_ACTOR` | l'acteur Apify à appeler | valeur par défaut du module |
| `TIKTOK_USER_AGENT` | identité annoncée aux serveurs de TikTok | `StoryblocCRM/1.0 (+https://storybloc.fr)` |
| `ANTHROPIC_API_KEY` | score de pertinence par Claude | pas de score, l'interface le dit |
| `STORYBLOC_CRM_MODEL` | modèle utilisé pour le score | `claude-sonnet-5-5` |

Sources de données TikTok, par ordre d'essai et avec leurs limites :

1. **oEmbed** (`tiktok.com/oembed`) — officiel, public, sans clé, mais ne
   répond que pour une URL de **vidéo** et ne donne que le pseudo et le nom
   affiché. Pas d'abonnés, pas de bio.
2. **Page publique du profil** — TikTok y dépose lui-même un bloc JSON
   (`__UNIVERSAL_DATA_FOR_REHYDRATION__`) destiné à son interface. On le lit
   tel quel, avec une identité annoncée, sans cookie, sans déguisement en
   navigateur et sans contournement de protection. C'est la source qui donne
   abonnés, vidéos, likes, bio et liens. Elle peut cesser de répondre du jour
   au lendemain : c'est une page, pas un contrat.
3. **Apify** — fournisseur payant, contractuel, activé par `APIFY_TOKEN`.
4. **Saisie manuelle** — toujours possible, jamais bloquée.

Deux API officielles ont été écartées : la **Display API** demande le
consentement du créateur lui-même (inutilisable pour de la prospection), et la
**Research API** est réservée à la recherche académique. Les URL d'avatar
servies par TikTok sont **signées et expirent** : l'interface retombe sur les
initiales, par construction.

## Organisation

| Dossier | Contenu |
| --- | --- |
| `app/(marketing)` | landing, pages légales (squelettes) |
| `app/(auth)` | connexion, onboarding (date de naissance) |
| `app/(app)` | application protégée et `/admin` |
| `app/api` | routes à contrat Zod (`lib/api/contracts.ts`) |
| `proxy.ts` | ex-`middleware.ts` (renommé dans Next 16) : session + protection |
| `lib/pricing.ts` | offres et crédits du §9, source unique |
| `lib/data/*` | lecture Supabase (RLS) + données du mode aperçu |
| `lib/demo-data.ts` | données d'exemple de la landing |
| `messages/fr.ts` | tous les textes de l'interface |

## Routes du pipeline

Le web ne parle jamais au worker directement : il appelle une fonction SQL
`security definer` AU NOM de l'utilisateur (migration 4), qui vérifie que le
projet lui appartient et met une tâche dans `pipeline_tasks`. Le worker
(`apps/worker`, `pnpm --filter @storybloc/worker start`) la prend, la traite et
écrit le résultat ; l'écran suit `/status` jusqu'à la fin de la tâche.

| Route | Fonction SQL | Tâche du worker |
| --- | --- | --- |
| `POST /api/projects/[id]/storyboard` | `request_storyboard` | modération, script, mise en scène, voix, timeline |
| `POST /api/projects/[id]/scenes/[sceneId]/regenerate` | `request_scene_regeneration` (compteur 5 max, atomique) | nouvelle mise en scène de la seule ligne |
| `POST /api/projects/[id]/voice` | `request_voice` | narration du dernier script, plans recalés |
| `POST /api/projects/[id]/render` | `request_render` (job + réservation + file, tout ou rien) | MP4, SRT, vignette ; remboursement si échec |

Codes renvoyés : 402 solde insuffisant, 403 qualité max hors Pro, 404 projet
introuvable ou pas à toi, 409 état incompatible, 429 plafond de régénérations,
503 en mode aperçu.

Encore en 501 : `POST /api/stripe/checkout` et `/portal` (clés Stripe, appels
et webhook à écrire — ce n'est pas un travail de worker).

## Donner l'accès admin

Le rôle vit dans `app_metadata`, que seul le rôle service peut écrire :
un utilisateur ne peut pas se promouvoir lui-même en modifiant son profil.
`/admin` renvoie un 404 — et non un 403 — à qui n'est pas admin : la page ne
doit même pas révéler son existence.

```bash
pnpm grant-admin <email>
```

Depuis la racine du dépôt. Prérequis :

- `NEXT_PUBLIC_SUPABASE_URL` et `SUPABASE_SECRET_KEY` dans l'environnement —
  la clé **secrète**, jamais la publiable ;
- le compte doit déjà exister : il est créé à la première connexion sur le
  site, pas par ce script, qui le dit clairement sinon ;
- l'adresse doit être confirmée.

L'adresse se passe en argument et n'est écrite **dans aucun fichier du
dépôt** : celui-ci est public, et une adresse versionnée y reste dans
l'historique git même après suppression.

Le script est idempotent : relancé sur un compte déjà admin, il ne change rien
et le dit. Le rôle étant lu dans le JWT, il faut **se déconnecter et se
reconnecter** pour qu'il prenne effet.
