# Pipeline IA — étapes 1 à 5

Code : `apps/worker` (appels) et `packages/shared` (schémas et règles pures).
Mis en place le 30/11/2026.

## Ce qui tourne

```
idée ──1──▶ script ──2──▶ plan de tournage ──3──▶ voix + mots horodatés ──5──▶ timeline ──6──▶ MP4
     OpenAI          Claude (Sonnet)            ElevenLabs                  buildTimeline     Remotion
```

**Qui fait quoi, depuis le 10/12/2026.** OpenAI écrit — l'intrigue, le script
et leurs régénérations. Claude fait la vidéo — la mise en scène — et la
modération, en entrée (l'idée) comme en sortie (le script écrit, relu avant
d'être enregistré). ElevenLabs fait la voix. Un seul fournisseur par métier :
quand une sortie est mauvaise, on sait qui interroger. Et le script est relu
par un modèle qui ne l'a pas écrit, ce qui n'est pas un détail — un modèle
juge mal sa propre sortie.

| Étape | Testé comment | État |
| --- | --- | --- |
| 1. Script (OpenAI) | 8 tests contre une fausse API (validation, relance, refus, troncature, schéma strict) | **jamais appelé en vrai** : pas de clé OpenAI dans l'environnement |
| 2. Mise en scène (Claude) | idem | **jamais appelé en vrai**, même raison |
| 3. Voix | appel réel ElevenLabs sur le script de test | ✅ |
| 5. Timeline | sur la vraie voix | ✅ |
| 6. Rendu avec audio | MP4 complet du script de test : 25 s, 750 images, piste AAC audible de bout en bout | ✅ 295 s de rendu local sur 4 vCPU |

Le script et le plan de tournage de test sont écrits à la main
(`apps/worker/src/fixtures.ts`). Ils prouvent que la chaîne tient de bout en
bout, **pas** qu'OpenAI écrit de bonnes histoires : ça, il faudra le juger sur
de vraies sorties.

## Décisions

**Deux schémas pour la mise en scène.** Claude remplit `stagingWireSchema`
(sortie structurée : JSON toujours bien formé, énumérations respectées). Le
moteur lit `shotSpecSchema`, qui porte les règles croisées que JSON Schema ne
sait pas exprimer : ancre existante dans ce décor, pose assise seulement sur
un siège, tableau seulement là où il y en a un. `assembleStaging` passe de l'un
à l'autre et transforme chaque écart en une phrase.

**Claude ne recopie jamais le texte d'une ligne.** Chaque plan référence sa
ligne par son index ; le serveur remet le texte. `buildTimeline` groupe les
plans par égalité stricte du texte : une virgule oubliée par Claude aurait
détaché le plan de sa voix.

**Relance dans la même conversation.** Une sortie invalide est renvoyée au
modèle avec la liste des problèmes ; il voit sa réponse et ne corrige que ce
qui est signalé. Deux relances au plus (§6), puis échec. Un refus de modération
n'est jamais relancé. Les deux clients se comportent pareil ici, exprès : le
jour où une étape change de fournisseur, le comportement visible ne doit pas
changer avec elle.

**Le schéma envoyé à OpenAI est relâché, la validation ne l'est pas.** Le mode
`strict` des sorties structurées ne prend qu'un sous-ensemble de JSON Schema :
`minLength`, `pattern`, `minItems` et compagnie sont refusés, et un schéma qui
les porte est rejeté avant même la génération. `schemaStrict` les retire — et
les recopie en toutes lettres dans la `description`, que le modèle lit. La
vérification reste faite par Zod à la réception, côté worker : c'est elle qui
fait foi et qui déclenche la relance. Le schéma sert à obtenir du JSON bien
formé du premier coup, pas à valider.

**Un décor non rendu n'est pas proposé à Claude.** Le catalogue listait 4 décors
mais le moteur n'en dessine qu'un : un plan `street_day` aurait passé la
validation et rendu… une classe. `SET_INFO.rendered` ferme ce trou ; seuls les
décors rendus entrent dans le prompt et dans l'énumération.

**Prompts système constants, mis en cache.** Le catalogue est dans le prompt
système, identique pour tous les projets ; tout ce qui dépend du projet est
dans le message utilisateur. Un test vérifie qu'aucun texte du projet ne fuit
dans le prompt système.

**Repli serveur activé** (`fallbacks: "default"`) sur Sonnet 5.5 et Opus 5.5 : un
refus d'un classifieur trop prudent est rejoué automatiquement sur le modèle de
repli recommandé.

**Modèles en variables d'environnement** : `STORYBLOC_SCRIPT_MODEL`,
`STORYBLOC_STAGING_MODEL`, `STORYBLOC_QUALITY_MODEL`, `STORYBLOC_VOICE_MODEL`,
`STORYBLOC_VOICE_ID`, plus l'effort de chaque étape.

## Trouvaille : le débit de la voix

Le §6 dimensionne les scripts à 2,5 mots/s. Mesuré avec la voix retenue :

| Mesure | Mots | Durée | Débit |
| --- | --- | --- | --- |
| Spike voix | 22 | 7,85 s | 2,8 mots/s |
| Script de test | 77 | 24,4 s | 3,2 mots/s |

À 2,5 mots/s, une vidéo « 60 s » serait sortie autour de 48 s, hors du
critère d'acceptation (60 s ± 5 s). Le débit est passé à **3,0 mots/s** et la
tolérance sur le nombre de mots resserrée à ± 8 %. Deux mesures seulement : à
recalibrer sur les premiers rendus réels. Le CLI signale toute vidéo hors du
± 5 s.

## Lancer

```bash
pnpm --filter @storybloc/worker test
```

```bash
OPENAI_API_KEY=… ANTHROPIC_API_KEY=… NODE_USE_ENV_PROXY=1 pnpm --filter @storybloc/worker generate --idea "…" --duration 60 --tone drole
```

```bash
node packages/renderer/scripts/render.mjs apps/worker/out/<run>
```

Sans clé OpenAI ni Anthropic, on peut rejouer la chaîne à partir de l'étape 3 avec le jeu
de test :

```bash
cd apps/worker && node --experimental-strip-types src/dump-fixtures.ts out/fixture-src
```

```bash
cd apps/worker && NODE_USE_ENV_PROXY=1 node --experimental-strip-types src/cli.ts --script out/fixture-src/script.json --staging out/fixture-src/staging.json --recurring out/fixture-src/recurring.json --duration 30 --out out/fixture-run
```

## Le worker en service (1er décembre 2026)

Le web met des tâches dans `pipeline_tasks` par des fonctions SQL appelées au
nom de l'utilisateur ; le worker les prend avec `FOR UPDATE SKIP LOCKED`
(`claim_task`), les traite (`src/tasks.ts`) et écrit l'issue (`complete_task`,
`fail_task`). Une erreur passagère (réseau, 429, 5xx) remet la tâche en file
une fois ; un échec définitif d'un rendu rembourse les crédits dans la même
transaction. Les messages d'erreur stockés sont ceux que lit l'utilisateur.

```bash
DATABASE_URL=… SUPABASE_URL=… SUPABASE_SECRET_KEY=… OPENAI_API_KEY=… ANTHROPIC_API_KEY=… pnpm --filter @storybloc/worker start
```

Vérifié sur Postgres 16 avec les migrations du dépôt :

- `supabase/tests/04_pipeline.sql` : 21 assertions (appartenance, double clic,
  plafond, rendu tout ou rien, deux workers, remboursement) ;
- `src/pipeline.db.test.ts` : 7 tests du worker sur la vraie base ;
- `scripts/e2e-local.ts` : bout en bout avec la VRAIE voix ElevenLabs et le
  VRAI rendu Remotion (les modèles remplacés par le jeu de test) : storyboard en 3 s,
  rendu de 30,5 s en 317 s sur 4 vCPU, MP4 1080×1920 avec audio, SRT, vignette.

Le rendu tourne dans le worker (plan B du §7). Remotion Lambda reste à
brancher : il faut un compte AWS.

## Reste à faire

- Premier appel réel à OpenAI, puis jugement des scripts sur une dizaine
  d'idées types (le §13 en demande 50).
- Illustrations SVG de l'écran-rêve (étape 4) : le moteur dessine encore un
  placeholder.
- Aperçus image par plan (`shots.preview_url`) : pas encore générés.
- Filigrane de l'offre Essai : le moteur ne le dessine pas (le 720p est fait).
