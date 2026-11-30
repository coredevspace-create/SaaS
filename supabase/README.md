# Base de données

Deux migrations, et une suite de tests qui tourne sur un Postgres jetable.

## Lancer les tests

Nécessite un serveur PostgreSQL 16 local. Sur Debian/Ubuntu :

```bash
sudo apt-get install -y postgresql-16
```

```bash
PGDIR=/var/lib/postgresql/spike ./supabase/tests/run.sh
```

Le script recrée la base à chaque exécution, applique un simulacre du schéma
`auth` de Supabase, rejoue les migrations puis les tests. Il échoue si une
assertion est rouge **ou si un fichier ne produit aucune assertion** — un
runner qui verdit parce que son filtre n'a rien trouvé est pire que pas de test.

## Ce que les tests couvrent

Seize assertions, dont les trois qui comptent vraiment :

- **Réserver deux fois le même job ne double pas le débit.** C'est le cas d'un
  worker qui reprend un rendu après un crash. Garanti par un index unique sur
  `(job_id, reason)`.
- **Deux rendus concurrents ne peuvent pas dépenser les mêmes crédits.**
  `reserve_credits` verrouille la ligne `profiles` avant de lire le solde.
  Contre-épreuve faite : la même fonction sans ce verrou fait tomber le solde
  à −2, c'est-à-dire deux vidéos rendues pour le prix d'une.
- **Isolation entre utilisateurs** (critère d'acceptation du §13) : lecture et
  écriture croisées refusées, `stripe_events` totalement inaccessible au
  client, et un utilisateur ne peut pas s'auto-créditer.

## Écarts avec le §8 du cahier des charges

Le §8 décrit neuf tables. Il en manquait deux, et plusieurs colonnes :

| Ajout | Pourquoi |
| --- | --- |
| `stripe_events` | Le §9 promet l'idempotence des webhooks, sans table pour la porter |
| `moderation_logs` | Le §10 promet un journal des refus, sans table non plus |
| `surface` sur `moderation_logs` | Le filtre d'entrée ne suffit pas : l'utilisateur réécrit librement chaque réplique dans l'éditeur après l'avoir passé. Il faut modérer aussi le script **final** |
| `reason` `reserve` / `refund` | Le §9 parle de crédits réservés puis débités, mais le registre n'avait aucune notion de réservation |
| `attempt` sur `render_jobs` | Pour tracer les reprises sans les confondre avec de nouveaux rendus |
| `catalog_version` sur `projects` | Un décor qui évolue ne doit pas changer le rendu d'un projet déjà livré |
| `voice_model` sur `scripts` | Mesuré au spike : 1671 ms d'écart de timing entre deux modèles de voix. La timeline dépend du modèle, il faut savoir lequel |
| `birth_date` sur `profiles` | Majorité numérique à 15 ans en France, 18 ans exigés par Stripe. Sans cette date, ni base légale RGPD ni facturation |
| `GRANT` explicites | La RLS filtre les lignes, elle ne donne pas accès à la table. Supabase accorde ces droits par défaut, donc l'oubli est invisible en production et rend le schéma intestable ailleurs |

## Points à surveiller

- Le solde est la somme des deltas (`credit_balance`). À quelques millions de
  lignes il faudra un instantané périodique ; l'index `(user_id, id desc)` tient
  largement le volume du MVP.
- Le registre est en ajout seul, imposé par un trigger qui refuse `UPDATE` et
  `DELETE`. Les corrections passent par une ligne `adjustment`.
- `reserve_credits` et `refund_credits` sont `security definer` et révoquées
  pour `anon` et `authenticated` : seul le rôle service les appelle.
