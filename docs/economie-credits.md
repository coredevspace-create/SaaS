# Économie des crédits — ce qu'une vidéo coûte, ce qu'elle rapporte

Relevé des prix : **10 décembre 2026**. Chaque chiffre de ce document est soit
**mesuré** (une commande l'a produit), soit **relevé** (une page de prix
publique l'affiche), soit **budgété** (une décision, pas une mesure). Rien
d'autre n'y figure.

La source unique est `packages/shared/src/couts.ts` : les prix, les mesures et
les formules y sont écrits une fois et importés partout — par le worker pour
remplir `api_usage`, par le web pour l'écran « Marge par abonné », et par le
test `apps/web/lib/couts.test.ts` qui vérifie que ce document dit la même
chose que le code.

---

## 1. Ce que la production nous facture

### 1.1 Jetons — relevé le 10/12/2026

Dollars par million de jetons, contexte court, tarif standard (ni lot, ni mode
rapide). Sources : <https://platform.claude.com/docs/en/about-claude/pricing>
et <https://developers.openai.com/api/docs/pricing>.

| Modèle | Métier | Entrée | Sortie | Cache lu |
| --- | --- | --- | --- | --- |
| `gpt-6.2-sol` | écriture (intrigue, script) | 2 $ | 10 $ | 0,10 $ |
| `gpt-6.2-astra` | écriture, si besoin de mieux | 8 $ | 40 $ | 0,40 $ |
| `gpt-6.1-terra` | écriture économique | 1 $ | 5 $ | 0,05 $ |
| `gpt-6-luna` | écriture minuscule | 0,10 $ | 0,50 $ | 0,01 $ |
| `claude-sonnet-5-5` | mise en scène | 2 $ | 10 $ | 0,10 $ |
| `claude-opus-5-5` | mise en scène, qualité max | 4 $ | 20 $ | 0,20 $ |
| `claude-haiku-5-5` | modération (entrée et sortie) | 0,10 $ | 0,50 $ | 0,01 $ |

Les sept prix que le worker utilisait depuis l'étape 2 ont été **revérifiés un
par un sur les pages du 10/12/2026 : tous sont exacts**. Haiku 5.5 a un second
palier au-delà de 100 000 jetons d'invite (0,50 $ / 2,50 $) ; nos invites font
quelques milliers de jetons, on ne l'atteint pas.

### 1.2 Voix — relevé le 10/12/2026

Source : <https://elevenlabs.io/pricing/api>. Le prix au caractère est le même
sur toutes les offres payantes.

| Modèle | Prix pour 1 000 caractères |
| --- | --- |
| `eleven_multilingual_v2` *(celui que nous utilisons)* | 0,08 $ |
| `eleven_v3`, `eleven_v4` | 0,08 $ |
| Turbo / Flash | 0,04 $ |

> **Correction.** Le worker facturait `api_usage` à **0,000165 $ par
> caractère**, soit **2,06 fois le prix publié**. Le chiffre venait d'un
> relevé ancien jamais revérifié. Il est passé à 0,00008 $. Conséquence : tous
> les coûts de voix enregistrés avant le 10/12/2026 sont surévalués d'un
> facteur 2 — ils ne sont pas corrigés rétroactivement, parce qu'une ligne de
> `api_usage` est un journal, pas une opinion.

### 1.3 Rendu — mesuré, puis valorisé au tarif publié

| Grandeur | Valeur | Statut |
| --- | --- | --- |
| Coût processeur | 1,18 CPU-s par image, 1080×1920, qualité complète | **mesuré** — `packages/renderer/scripts/bench.mjs v2`, 235 images |
| Images par seconde | 30 | configuration |
| Fargate Linux/X86 | 0,000011244 $ par vCPU-seconde | **relevé** — <https://aws.amazon.com/fargate/pricing/> |
| Fargate mémoire | 0,000001235 $ par Go-seconde, 2 Go par vCPU | **relevé**, même page |

> **Réserve sur la région.** La page AWS n'affiche en clair que les tarifs
> **US East (N. Virginia)** ; le tableau par région ne se charge pas sans
> JavaScript. Le tarif de Paris (eu-west-3) est historiquement un peu plus
> élevé. Le coût de rendu ci-dessous est donc un **plancher**, à confirmer sur
> la région retenue.

À ces chiffres, une seconde de vidéo rendue coûte **0,000485 $**, soit
**0,0268 € pour 60 secondes**. Fargate Spot annonce « jusqu'à 70 % » de
remise : elle n'est pas prise en compte.

Cet ordre de grandeur recoupe l'extrapolation Lambda indépendante de
`docs/spike-rendu.md` (~0,030 € pour 60 s en 20 Lambdas). **Le budget de
0,15 à 0,30 € par vidéo du cahier des charges était pessimiste d'un facteur 6
à 11.**

### 1.4 Débit de parole — mesuré

134 caractères pour 7,85 s d'audio français réel (`docs/spike-voix.md`,
29/11/2026), soit **17,07 caractères par seconde**. Une vidéo de 60 s narrée
d'un bout à l'autre fait donc ~1 024 caractères. On suppose la narration
continue : c'est une majoration volontaire.

### 1.5 Budget IA — budgété, pas mesuré

**0,10 € par vidéo de 60 s**, doublé en qualité max (Opus coûte exactement
deux fois le prix du jeton de Sonnet au relevé du jour).

Ce n'est pas une mesure : **aucune vidéo n'a encore été produite de bout en
bout par la chaîne réelle**, donc le nombre de jetons d'une intrigue, d'un
script, d'une mise en scène et de deux passes de modération n'est pas connu.
C'est un plafond qu'on se donne. L'écran « Marge par abonné » confronte ce
budget au coût réellement enregistré dans `api_usage`, dès la première vidéo.

---

## 2. Ce qu'une vidéo coûte

Coûts serveur uniquement : pas de frais Stripe, pas d'hébergement, pas de
temps passé. On calcule une **marge brute**, pas un résultat.

| Durée | Crédits | Rendu | Voix | IA (budget) | **Total** |
| --- | --- | --- | --- | --- | --- |
| 30 s | 100 | 0,0134 € | 0,0377 € | 0,0500 € | **0,1011 €** |
| 60 s | 200 | 0,0268 € | 0,0754 € | 0,1000 € | **0,2022 €** |
| 90 s | 300 | 0,0402 € | 0,1131 € | 0,1500 € | **0,3033 €** |
| 120 s | 400 | 0,0536 € | 0,1508 € | 0,2000 € | **0,4044 €** |
| 60 s, qualité max | 300 | 0,0268 € | 0,0754 € | 0,2000 € | **0,3022 €** |

Le coût est **proportionnel à la durée**, les crédits aussi : un crédit achète
donc la même chose quelle que soit la durée choisie. C'est voulu.

---

## 3. La grille de crédits tient-elle ?

Le cas qui décide est le **pire** : un abonné qui consomme **tous** ses
crédits, en vidéos de 60 s. Chiffre d'affaires hors taxes, TVA à 0 % (voir
§ 5).

| Offre | Prix | Crédits | Vidéos de 60 s | Coût | **Marge brute** |
| --- | --- | --- | --- | --- | --- |
| Starter | 17,99 € | 2 000 | 10 | 2,02 € | **88,8 %** |
| Créateur | 34,99 € | 6 000 | 30 | 6,07 € | **82,7 %** |
| Pro | 54,99 € | 10 000 | 50 | 10,11 € | **81,6 %** |

En qualité max — moins de vidéos pour les mêmes crédits, mais une IA deux fois
plus chère — la marge ne bouge presque pas : 89,9 % / 82,7 % / 81,9 %.

**L'objectif de 60 % est tenu partout, avec une marge de manœuvre large.**

### 3.1 Jusqu'où l'IA peut déraper

Le rendu et la voix sont mesurés ; c'est l'IA qui est budgétée. Voici le coût
d'IA par vidéo **au-delà duquel la marge tombe sous 60 %** :

| Offre | Budget IA maximal, par vidéo de 60 s |
| --- | --- |
| Starter | 0,617 € |
| Créateur | 0,364 € |
| **Pro** | **0,338 €** |

Pro est l'offre la plus exposée, parce que c'est elle qui donne le plus de
vidéos par euro. Le budget retenu (0,10 €) laisse donc **un facteur 3,4** avant
que la grille ne cesse de tenir. Une mise en scène qui consommerait 34 000
jetons de sortie Sonnet par vidéo y arriverait — c'est très loin de ce qu'une
vidéo de 60 s demande.

### 3.2 Les 16 000 crédits de l'offre Pro, à rouvrir

`lib/pricing.ts` note que Pro a été ramené de 16 000 à 10 000 crédits parce
qu'au coût haut supposé (0,70 € par vidéo), 80 vidéos auraient coûté 56 € pour
54,99 € encaissés. **Au coût réel, 80 vidéos coûtent 16,18 €, soit 70,6 % de
marge** — l'offre à 16 000 crédits redeviendrait tenable.

Ce document ne change pas le prix. Deux choses manquent avant de le faire :
le tarif de la région réellement utilisée (§ 1.3), et une mesure du coût IA
(§ 1.5). **C'est une décision, pas un calcul.**

---

## 4. Ce qu'on ne compte pas

Volontairement hors marge brute, mais bien réels :

- **Frais Stripe** sur chaque encaissement.
- **Hébergement** du web et du worker, stockage et sortie réseau des vidéos.
- **Comptes administrateurs**, qui ont des crédits illimités : ils consomment
  sans payer. L'écran « Marge par abonné » affiche leur coût **à part**, pour
  qu'il reste visible sans fausser la marge.
- **Commissions d'affiliation**, qui se retranchent du chiffre d'affaires et
  non du coût de production.

---

## 5. TVA — à compléter

Le calcul ci-dessus prend **0 % de TVA** : c'est l'état d'une entreprise en
franchise en base. **Ce n'est pas une donnée vérifiée, c'est l'état de départ
par défaut, à confirmer par le propriétaire.**

Au-delà du seuil de franchise, 17,99 € / 34,99 € / 54,99 € deviennent des prix
TTC et le chiffre d'affaires réel est divisé par 1,20. La marge Pro passerait
alors de 81,6 % à **77,9 %** — toujours au-dessus de l'objectif. La constante
à changer est `TVA_POURCENT` dans `packages/shared/src/couts.ts`, et un seul
endroit suffit.

---

## 6. Où ces chiffres se vérifient en vrai

- **`/admin/marge`** — le coût réel par compte sur 30 jours, lu dans
  `api_usage` par la fonction `subscriber_costs()`, face au prix de l'offre.
  Une marge sous 40 % est signalée.
- **`/admin`** — le coût par vidéo, réparti en quatre métiers : écriture, mise
  en scène, voix, rendu.

Les deux écrans ne contiennent **aucune valeur d'exemple en production** :
sans clé de service, ils affichent qu'ils ne peuvent pas lire, plutôt qu'un
tableau inventé.

---

## 7. Quand refaire ce relevé

Les prix des modèles bougent plusieurs fois par an, toujours à la baisse
jusqu'ici. À refaire :

- à chaque changement de modèle dans `apps/worker/src/config.ts` ;
- dès que la première vidéo réelle a rempli `api_usage` — pour remplacer le
  budget IA par une mesure ;
- quand la région de rendu est arrêtée, pour remplacer le tarif US East par
  celui de la région ;
- sinon, une fois par trimestre.

Mettre à jour `packages/shared/src/couts.ts`, **y compris `RELEVE_LE`**, puis
ce document. Le test `apps/web/lib/couts.test.ts` échoue si les deux divergent.
