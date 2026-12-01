# Banc de rendu distribué — Remotion Lambda contre GPU loué

État au 1er décembre 2026.

> **Ce document ne contient aucune mesure des pistes A et B.** L'outillage est
> écrit et vérifié ; les bancs n'ont pas pu tourner dans cette session : Lambda
> attend des identifiants AWS, le GPU attend une machine louée. Chaque ligne
> est marquée **mesuré**, **extrapolé** ou **à mesurer**, avec la commande qui
> l'a produite.

## 1. Référence commune

| Grandeur | Valeur | Statut | Commande |
| --- | --- | --- | --- |
| Extrait | 235 images (7,83 s), qualité complète : ombres, décor meublé, props glTF | **mesuré** | `packages/renderer/scripts/bench.mjs v2` |
| Coût CPU | 1,18 CPU-s par image | **mesuré** | idem |
| Temps mur local | 0,43 s par image sur 4 vCPU | **mesuré** | idem |
| 60 s en local | ~13 min (1800 × 0,43 s) | **extrapolé** depuis la ligne ci-dessus | — |
| Objectif porte 1 (§12) | moins de 8 min de bout en bout | cible | — |
| Budget rendu (§11) | 0,15 à 0,30 € par vidéo de 60 s | cible | — |

Le local est donc **hors cible d'un facteur 1,6 à 2,6** sur le temps. C'est ce
que les deux pistes doivent corriger.

## 2. Piste B — GPU loué

### Ce qui est prêt

| Fichier | Rôle |
| --- | --- |
| `scripts/bench-gpu.sh` | Lancement en une commande |
| `packages/renderer/scripts/bench-gpu/Dockerfile` | Image CUDA + Vulkan + Node 22 + Chrome |
| `packages/renderer/scripts/bench-gpu/bench.mjs` | Mesure, garde-fou, JSON |
| `packages/renderer/src/scene/GlProbe.tsx` | Lit le pilote WebGL **dans le contexte qui dessine** |
| `packages/renderer/scripts/compare-frames.py` | Fidélité SSIM + écart de pixels |

```bash
git clone https://github.com/coredevspace-create/SaaS && cd SaaS
git checkout claude/optimistic-feynman-o87g28
./scripts/bench-gpu.sh
```

Deux chemins, choisis automatiquement :

- **Machine virtuelle avec GPU** (Scaleway, OVH, EC2…) : le script construit
  l'image Docker et la lance avec `--gpus all`.
- **Hôte déjà conteneurisé** (Pod RunPod, Vast.ai, Kubernetes…) : Docker n'y est
  généralement pas disponible, et l'imbriquer n'apporterait rien puisque le
  conteneur voit déjà le GPU. Le script le détecte et bascule seul en exécution
  directe, en installant Node, pnpm et le navigateur de rendu si besoin.

Dans les deux cas, il **s'arrête avant toute construction** si `nvidia-smi` est
absent : inutile de bâtir une image de 3 Go pour découvrir ensuite que le banc
refusera de mesurer.

### Le garde-fou, et pourquoi il ne pouvait pas être naïf — **vérifié**

Chrome retombe silencieusement sur SwiftShader quand le GPU n'est pas
utilisable. Le rendu aboutit, les images sont justes, et on publie un chiffre
CPU en croyant mesurer du GPU.

Exécuté sur cette machine, qui n'a pas de GPU :

```
REJETÉ — rendu LOGICIEL détecté
  (ANGLE (Google, Vulkan 1.3.0 (SwiftShader Device (Subzero)), SwiftShader driver))
code de sortie : 1
wallMs: null · msPerFrame: null · wallMsInexploitable: 4744
```

La chaîne contient **« ANGLE » et « Vulkan 1.3.0 »**. Un contrôle qui aurait
cherché des marqueurs *GPU* aurait validé ce passage. Il faut chercher les
marqueurs *logiciels* — `swiftshader`, `llvmpipe`, `softpipe`,
`software rasterizer` — ce que fait le banc.

Trois motifs d'invalidation, tous traités : erreur de rendu, sonde absente
(on ne sait pas sur quoi ça a tourné), rendu logiciel. Dans les trois cas
`wallMs` vaut `null` et le chrono passe sous `wallMsInexploitable`, pour qu'on
ne puisse pas le lire comme une mesure.

### Outil de fidélité — **vérifié**

ImageMagick 6 ne propose pas SSIM (`unrecognized metric type 'SSIM'`), il est
donc implémenté en numpy. Contrôlé sur deux cas connus :

```
fichier contre lui-même   SSIM 1,00000 · 0 % de pixels différents  → fidèle (sortie 0)
copie dégradée (crf 44)   SSIM 0,97653 · 75 % de pixels différents → ÉCART  (sortie 2)
```

Les deux métriques sont rapportées, parce qu'elles ne voient pas la même
chose : sur une image très plate, un décalage de luminosité donne SSIM 0,997
alors que 64 % des pixels diffèrent.

### Configuration minimale à louer

| Poste | Minimum | Pourquoi |
| --- | --- | --- |
| GPU | NVIDIA, 8 Go VRAM (T4, A4000, RTX 3080 ou mieux) | La scène est légère ; c'est le débit de rastérisation qui compte, pas la VRAM |
| Pilote | 535 ou plus récent, avec Vulkan | En dessous, `mesa-vulkan-drivers` ne suffit pas et Chrome bascule en logiciel |
| vCPU | 8 | L'encodage H.264 et l'assemblage restent CPU |
| RAM | 16 Go | Chrome multiplie les onglets à concurrence > 1 |
| Disque | 40 Go | Image CUDA (~3 Go) + bundle + sorties |
| Runtime | `nvidia-container-toolkit` installé et configuré pour Docker | Sans lui, `--gpus all` ne donne rien |

**Le prix horaire est à relever toi-même** au moment de louer : il varie trop
selon le loueur, la région et la disponibilité pour qu'un chiffre écrit ici ait
une valeur. Relève-le et donne-le-moi avec le JSON, je calculerai le coût par
vidéo.

### Résultats — **à mesurer**

| Mode `gl` | Concurrence | ms/image (235 img) | 60 s froid | 60 s chaud | SSIM vs local | Échecs |
| --- | --- | --- | --- | --- | --- | --- |
| angle | 1 / 2 / 4 | — | — | — | — | — |
| egl | 1 / 2 / 4 | — | — | — | — | — |
| vulkan | 1 / 2 / 4 | — | — | — | — | — |

La conclusion du banc local — « la concurrence n'apporte rien » — **ne vaut que
pour SwiftShader**, qui sature déjà tous les cœurs. Avec un vrai GPU, la
rastérisation quitte le CPU et la concurrence peut redevenir utile. C'est
précisément ce que les trois niveaux testent.

## 3. Piste A — Remotion Lambda

### Ce qui est prêt

- `docs/lambda/iam-user-policy.json` et `docs/lambda/iam-role-policy.json`,
  **générés par `@remotion/lambda@4.0.547`**, la version exacte du projet —
  pas recopiés de mémoire ni d'une documentation.
- `packages/renderer/scripts/bench-lambda/bench.mjs`, qui déploie, fait varier
  mémoire et `framesPerLambda`, mesure à froid et à chaud, et s'arrête à
  10 € de dépense cumulée.

> **Ce script n'a jamais été exécuté.** Sa syntaxe est vérifiée, ses appels ne
> le sont pas. Premier lancement avec `--dry-run`, puis **un seul** rendu avant
> toute série.

### Ce qu'il me faut de ta part

1. **Un utilisateur IAM** nommé par exemple `storybloc-lambda-bench`, **sans
   accès console**, avec une politique en ligne reprenant
   `docs/lambda/iam-user-policy.json` **mot pour mot**. Elle contient 9
   déclarations et 32 actions, toutes restreintes à des ressources
   `remotion-*` ou `remotionlambda-*`, sauf quatre listages qui exigent `*`.
2. **Un rôle IAM** nommé exactement **`remotion-lambda-role`** (le nom est
   imposé : la politique utilisateur n'autorise `iam:PassRole` que sur lui),
   avec `docs/lambda/iam-role-policy.json` et Lambda comme entité de confiance.
3. **Les deux variables**, que tu ajoutes toi-même à l'environnement — ne les
   colle pas dans la conversation :
   - `REMOTION_AWS_ACCESS_KEY_ID`
   - `REMOTION_AWS_SECRET_ACCESS_KEY`
4. **La région** : `eu-central-1` ou `eu-west-3`. Le script refuse toute région
   hors UE, le §10 imposant un hébergement européen.
5. **Le quota de concurrence Lambda du compte.** Console AWS → Service Quotas →
   AWS Lambda → « Concurrent executions ». Les comptes récents sont souvent
   plafonnés à **10**, parfois 50, au lieu de 1 000. À 10, un rendu ne peut pas
   dépasser 10 Lambdas : tout le gain de la piste A disparaît, et le banc
   mesurerait une architecture qui n'est pas celle qu'on vise. **Donne-moi la
   valeur avant que je lance quoi que ce soit** — si elle est basse, c'est à toi
   de demander la hausse, et l'instruction mettra quelques jours.

### Résultats — **à mesurer**

| Mémoire | framesPerLambda | Lambdas | 8 s froid | 8 s chaud | 60 s froid | 60 s chaud | Coût 60 s | SSIM |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| 2048 Mo | 20 / 45 / 90 | — | — | — | — | — | — | — |
| 3008 Mo | 20 / 45 / 90 | — | — | — | — | — | — | — |

Le coût sera relevé deux fois : `estimatePrice` de Remotion pendant le banc,
puis **recoupé avec la facture AWS du lendemain**. Les deux chiffres figureront
côte à côte ; si l'écart dépasse 20 %, c'est l'estimation qu'il faudra cesser
d'utiliser dans `estimate.ts`.

## 4. Coût par vidéo — **à mesurer**

| Option | Coût 60 s | Budget §11 | Verdict |
| --- | --- | --- | --- |
| Local (référence) | — | 0,15 à 0,30 € | hors cible sur le temps |
| Lambda | — | | — |
| GPU loué | — | | — |

Pour le GPU, le coût par vidéo se déduit du prix horaire que tu relèveras et du
débit mesuré — mais **seulement si la machine est saturée**. Une machine louée
à l'heure et inutilisée coûte autant qu'une machine qui rend : à faible volume,
Lambda part avec un avantage structurel que le banc ne montrera pas.

## 5. Recommandation — **impossible à ce stade**

Je ne la donnerai pas avant d'avoir les deux JSON. Ce que je peux déjà dire :

- **La décision ne se joue pas que sur la vitesse.** Les deux options peuvent
  passer sous 8 min. Ce qui tranchera, c'est le coût à ton volume réel et le
  comportement aux pics — 30 créateurs qui lancent un rendu à 18 h.
- **Lambda est sans opération mais plafonné par le quota.** GPU loué est moins
  cher à pleine charge mais vous laisse une machine à exploiter.
- **Ce que la recommandation changera dans le code** : uniquement la valeur de
  `RENDER_MODE` et de `RENDER_CONCURRENCY`, plus les deux constantes
  `CPU_S_PER_FRAME` et `LAMBDA_BOOT_S` de `apps/web/lib/estimate.ts`. La
  structure est déjà en place et n'a pas à bouger. Je ne les modifie pas tant
  que les mesures n'existent pas.

## 6. Ce qui restera non mesuré même après les deux bancs

- **Le comportement en charge.** Les deux bancs rendent une vidéo à la fois.
  Rien ne dit ce qui se passe à 20 rendus simultanés — c'est pourtant là que le
  quota Lambda et la saturation d'une machine louée décident.
- **Le taux d'échec sur la durée.** Trois passages ne mesurent pas une
  fiabilité ; le critère du §13 est « plus de 95 % de rendus réussis », qui
  demande des dizaines de rendus sur plusieurs jours.
- **Les vidéos longues.** Le banc s'arrête à 60 s ; 120 s est proposé dans
  l'interface et n'est testé nulle part.
- **Le coût réel du stockage et de la bande passante**, hors du périmètre ici.

## 7. Licence Remotion — questions à faire trancher, sans réponse de ma part

Je ne tranche pas ces points : ils engagent juridiquement et je n'ai pas lu la
licence en vigueur à la date du lancement.

1. **Le seuil d'effectif.** La licence Remotion est gratuite en dessous d'une
   certaine taille d'entreprise et payante au-delà. Quel est le seuil
   aujourd'hui, et une micro-entreprise d'une personne est-elle bien en dessous ?
2. **Rendre pour des tiers.** Un SaaS qui rend des vidéos *pour ses clients*
   est-il un usage couvert, ou faut-il une licence « company » dès le premier
   client payant, indépendamment de l'effectif ?
3. **Le statut des clients.** Les utilisateurs du SaaS comptent-ils dans
   l'effectif au sens de la licence, ou seulement les salariés ?
4. **Remotion Lambda en particulier.** Le module Lambda a-t-il des conditions
   propres, distinctes du cœur de Remotion ?
5. **Le changement de licence.** Que se passe-t-il si la licence change après le
   lancement : la version utilisée reste-t-elle sous ses conditions d'origine ?
6. **L'alternative.** Si la licence commerciale est requise, quel est son prix,
   et à partir de quel chiffre d'affaires devient-elle plus coûteuse que
   réécrire le rendu sans Remotion ?

Email prêt à envoyer : **`docs/licence-remotion-email.md`**. À envoyer dès
maintenant, en parallèle du banc — si la réponse change le coût, elle peut
renverser le choix entre les deux pistes.
