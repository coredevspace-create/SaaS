#!/usr/bin/env bash
# La normalisation TypeScript et la normalisation SQL doivent répondre la même
# chose, sur toutes les entrées de référence.
#
# L'enjeu n'est pas théorique : l'écran d'import annonce « 37 nouveaux » à
# partir du compte TypeScript, puis la base crée à partir du compte SQL. Un
# seul cas qui diverge, et l'écran ment.
#
# La liste des cas vit dans apps/web/lib/crm/handles.cases.ts — une seule
# liste, lue par les deux côtés.
set -uo pipefail
PGDIR=${PGDIR:-/var/lib/postgresql/spike}
PORT=${PGPORT:-55432}
DB=${PGDATABASE:-storybloc_test}
WEB=$(cd "$(dirname "$0")/../../apps/web" && pwd)
TSV=$(mktemp)
trap 'rm -f "$TSV"' EXIT

if ! command -v node >/dev/null 2>&1; then
  echo "FAIL · node introuvable : impossible de comparer les deux normalisations"
  exit 0
fi

# Côté TypeScript : « entrée <TAB> résultat », une ligne par cas.
(cd "$WEB" && node --conditions=react-server --experimental-strip-types --input-type=module -e '
import { CAS_NORMALISATION } from "./lib/crm/handles.cases.ts";
import { normaliserHandle } from "./lib/crm/handles.ts";
for (const c of CAS_NORMALISATION) process.stdout.write(c + "\t" + (normaliserHandle(c) ?? "<NULL>") + "\n");
') > "$TSV" 2>/tmp/ts-norm.err

if [ ! -s "$TSV" ]; then
  echo "FAIL · la normalisation TypeScript n'a rien produit :"
  sed 's/^/     /' /tmp/ts-norm.err | head -5
  exit 0
fi

# Côté SQL : la même liste, en une seule requête, et on ne garde que les écarts.
psql -h "$PGDIR" -p "$PORT" -U postgres -d "$DB" -t -A -q <<EOF
create temporary table cas_normalisation (entree text, attendu text);
\copy cas_normalisation from '$TSV' with (format text, null 'ø')
select 'FAIL · « ' || entree || ' » : TypeScript dit « ' || attendu
       || ' », PostgreSQL dit « ' || coalesce(normalize_tiktok_handle(entree), '<NULL>') || ' »'
  from cas_normalisation
 where coalesce(normalize_tiktok_handle(entree), '<NULL>') is distinct from attendu;
select case when count(*) = 0 then 'FAIL · aucune entrée lue, le test n''a rien vérifié'
            else 'PASS · les ' || count(*) || ' entrées de référence donnent le même résultat en TypeScript et en SQL' end
  from cas_normalisation
 where coalesce(normalize_tiktok_handle(entree), '<NULL>') is not distinct from attendu
   and (select count(*) from cas_normalisation
         where coalesce(normalize_tiktok_handle(entree), '<NULL>') is distinct from attendu) = 0;
EOF
