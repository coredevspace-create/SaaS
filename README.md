# Storybloc

Monorepo pnpm : moteur de rendu (spike semaine 0), **pipeline IA**
(`apps/worker`, voir `docs/pipeline-ia.md`), **schéma Supabase** testé
(`supabase/`) et **front-end** complet (`apps/web`, voir `apps/web/README.md`).
Stripe et le branchement worker ↔ file de jobs restent à écrire.

## Ce que le spike prouve

| Question | Où c'est répondu |
| --- | --- |
| Three.js dans Remotion rend-il une scène « blocs » en 1080×1920 sans GPU ? | `packages/renderer`, oui — `docs/spike-rendu.md` |
| Combien coûte une vidéo de 60 s en rendu ? | `scripts/bench.mjs`, extrapolation Lambda en fin de sortie |
| Peut-on se passer de GLB pour les personnages ? | `src/scene/Character.tsx` + `rig.ts` — oui, 100 % procédural |
| Peut-on se passer de la re-transcription Whisper pour les sous-titres ? | `scripts/voice.mjs` — oui, timings natifs ElevenLabs |
| Claude peut-il référencer un asset inexistant ? | `packages/shared/src/schema.ts` — non, catalogue fermé + Zod |

## Structure

```
apps/
  web/         Next.js : landing, auth, application, admin
  worker/      pipeline IA : script et mise en scène (Claude), voix (ElevenLabs),
               timeline ; CLI `generate`
packages/
  shared/      catalogue d'assets fermé, schémas Zod du script et du plan de
               tournage, calcul de timeline, PRNG semé
  renderer/    compositions Remotion + scène React Three Fiber
    scripts/
      render.mjs  rend un run du pipeline en MP4 (voix muxée)
      voice.mjs   spike voix (remplacé par apps/worker/src/voice.ts)
      bench.mjs   banc de mesure du rendu, configuration identique à Lambda
  assets/      import des packs 3D sous licence → GLB Draco + catalogue JSON
    scripts/import.mjs
```

## Importer un pack d'assets

```bash
node packages/assets/scripts/import.mjs <dossier-de-glb> --pack polygon_school --atlas <texture-atlas.png>
```

Le script compresse chaque modèle en Draco, l'écrit dans
`packages/renderer/public/models/<pack>/` et produit
`packages/assets/catalog/<pack>.json` (dimensions réelles, triangles, poids,
alertes d'unité). Il prend des `.glb`/`.gltf` : la conversion FBX → glTF des
packs Synty n'est pas encore outillée.

## Lancer

```bash
pnpm install
```

```bash
NODE_USE_ENV_PROXY=1 node packages/renderer/scripts/voice.mjs
```

```bash
node packages/renderer/scripts/bench.mjs
```

Le bench accepte un nom de variante en argument pour n'en rejouer qu'une :

```bash
node packages/renderer/scripts/bench.mjs baseline
```

## Décisions techniques prises dans le spike

1. **Le personnage est du code, pas un asset.** `rig.ts` décrit 12 poses comme
   des rotations d'articulations et `Character.tsx` construit le corps en boîtes.
   Conséquence : « 1 personnage de base personnalisable » devient gratuit et
   infini, la table `characters` ne stocke que 6 champs scalaires, et il n'y a
   aucun GLB à charger côté rendu — donc pas de `delayRender()` sur le
   personnage, donc pas d'images noires.
2. **Les 8 expressions sont dessinées** (`face.ts`), pas modélisées : un plan
   texturé sur la face du cube-tête.
3. **Les figurants sont instanciés** (`Extras.tsx`). Le JSON d'exemple du cahier
   des charges demande 24 extras ; pris littéralement c'est ~264 draw calls par
   image. En `InstancedMesh` c'est 2, quel que soit le nombre. Le bench chiffre
   l'écart (variante `extras naifs`).
4. **Tout aléa est semé par le `shot_id`** (`rng.ts`). Avec `Math.random()`, deux
   Lambdas qui rendent deux morceaux de la même vidéo placent les figurants
   différemment, et ça se voit aux jointures.
5. **La caméra est fonction de la progression du plan**, jamais d'une horloge
   (`CameraRig.tsx`). Même raison.
6. **Les sous-titres sont du HTML au-dessus du canvas**, pas de la 3D.

## Ce qui reste faux / à faire

- Les décors sont procéduraux. En production ce seront des GLB Draco, avec
  `delayRender()` / `continueRender()` — c'est là que se logent les bugs
  d'images noires, et le spike ne les a donc pas encore rencontrés.
- Aucune annotation animée (cercle, croix, cœurs) n'est implémentée : le champ
  existe dans le schéma, le calque pas encore.
- Rien n'a été testé sur Remotion Lambda lui-même : les chiffres sont une
  extrapolation depuis une mesure locale faite dans la même configuration
  (`gl: 'swangle'`, sans GPU).
