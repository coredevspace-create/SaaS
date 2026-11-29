# Spike voix — ElevenLabs contre OpenAI + Whisper

Mesuré le 29/11/2026, sur une narration française réelle de 3 phrases
(134 caractères, 22 mots), voix « Guillaume, Storytelling Naturel ».
Script : `packages/renderer/scripts/voice.mjs`.

## Ce que propose le cahier des charges (§6, étape 3)

1. `gpt-4o-mini-tts` produit l'audio.
2. `whisper-1` **re-transcrit cet audio** en `verbose_json`, granularité `word`.
3. On **réaligne** la transcription sur le texte d'origine pour récupérer
   l'orthographe exacte.

Trois appels, deux modèles, et une étape de réalignement à écrire et à maintenir.

## Ce qui a été mesuré

| Modèle | Latence | Durée audio | Mots horodatés | Multiplicateur de coût |
| --- | --- | --- | --- | --- |
| `eleven_multilingual_v2` | 1 389 ms | 7,85 s | 22 | 1,0 |
| `eleven_flash_v2_5` | 616 ms | 9,57 s | 22 | 0,5 |

Un seul appel `/v1/text-to-speech/{voice}/with-timestamps` renvoie l'audio **et**
les bornes de chaque caractère :

```
    0 →   580 ms  Lundi,
  906 →  1207 ms  Mathis
 1347 →  1486 ms  dit
 1533 →  1672 ms  qu'il
 1985 →  2403 ms  cheval.
```

## Pourquoi ça supprime une classe entière de bugs

La réponse porte deux alignements :

- `alignment` → les caractères **du texte source**, apostrophes et ponctuation
  comprises (`qu'il`, `cheval.`) ;
- `normalized_alignment` → le texte normalisé pour la prononciation, où
  « 2027 » devient « deux mille vingt-sept ».

On lit le premier. L'orthographe affichée dans les sous-titres est donc exacte
**par construction** : il n'y a rien à réaligner, et le critère d'acceptation
« sous-titres décalés de moins de 100 ms » devient une propriété du format de
réponse plutôt qu'un pari sur la qualité d'une transcription.

La conversion caractères → mots tient en 20 lignes sans aucun modèle
(`charsToWords` dans `voice.mjs`).

## Risque de dépendance, comparé

Côté OpenAI, `whisper-1` est le **seul** modèle qui renvoie des timestamps mot à
mot, et c'est le plus ancien du catalogue. S'il disparaît, il n'y a pas de
remplaçant maison : il faut auto-héberger WhisperX. Mettre les noms de modèles
en variables d'environnement, comme le prévoit le §6, ne protège pas d'une
dépréciation sans successeur.

## Coût extrapolé à 60 s

7,85 s pour 134 caractères → environ **1 025 caractères pour 60 s**.

| Option | Caractères facturés | Palier Scale (0,000165 $/car.) | Palier Business (0,00012 $/car.) |
| --- | --- | --- | --- |
| `eleven_multilingual_v2` | 1 025 | 0,169 $ (~0,16 €) | 0,123 $ (~0,11 €) |
| `eleven_flash_v2_5` | 512 | 0,085 $ (~0,08 €) | 0,061 $ (~0,06 €) |
| OpenAI TTS + `whisper-1` (estimation CdC) | — | ~0,03 € | ~0,03 € |

`flash_v2_5` coûte donc environ **2 à 3 fois** l'option OpenAI, contre 4 à 5 fois
pour `multilingual_v2` — et supprime un appel, un modèle et le code de
réalignement. Sur un budget de 0,50 € par vidéo, l'écart est de l'ordre de
0,04 € : c'est le prix d'une classe de bugs en moins.

## Piège trouvé

L'écart maximal de timing entre `multilingual_v2` et `flash_v2_5` sur la même
phrase est de **1 671 ms**, et la durée totale passe de 7,85 s à 9,57 s.

Changer de modèle de voix **invalide toutes les timelines déjà calculées**. Il
faut donc :

- stocker le `voice_model` sur la table `scripts` (il n'y figure pas aujourd'hui) ;
- ne jamais changer le modèle par défaut sans re-rendre, ou accepter que les
  « variantes » d'une ancienne vidéo soient désynchronisées ;
- tester les deux à l'oreille sur 5 scripts FR avant de figer le défaut : ce
  choix se paie ensuite en re-rendus.
