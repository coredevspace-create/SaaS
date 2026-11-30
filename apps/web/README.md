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

- `tests/screens.mjs` : chaque page à 375 et 1440 px, clair et sombre ; signale
  débordements horizontaux, erreurs console et réponses ≥ 400. `SEG=1` découpe
  les pages longues en tranches lisibles.
- `tests/flows.mjs` : 27 parcours (onboarding, éditeur au clavier, coût en
  direct, 501 affichés tels quels, contrats d'API).
- `tests/capture-editor.mjs` : régénère `public/examples/editeur.png`, la
  capture réelle de l'éditeur montrée sur la landing.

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

## Routes encore en 501

| Route | Ce qu'il faut côté backend |
| --- | --- |
| `POST /api/projects/[id]/storyboard` | file pgmq + consommateur worker (`writeScript`, `stageScript`) qui écrit `scripts`/`shots` et passe le projet en `storyboard` |
| `POST /api/projects/[id]/scenes/[sceneId]/regenerate` | `stageScript` sur une ligne + colonne de compteur (`projects.regenerations`) |
| `POST /api/projects/[id]/voice` | `apps/worker/src/voice.ts` + bucket `audio` + colonne pour l'URL de la narration |
| `POST /api/projects/[id]/render` | rôle service : insert `render_jobs`, `reserve_credits`, message vers le worker de rendu |
| `POST /api/stripe/checkout`, `/portal` | clés Stripe, appel Checkout/Portal, webhook `/api/stripe/webhook` |

`GET /api/projects/[id]/status` et `/downloads` (URLs signées) sont réels.
