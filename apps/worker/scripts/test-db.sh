#!/usr/bin/env bash
# Base jetable pour les tests d'intégration du worker : simulacre auth +
# toutes les migrations. Même serveur que supabase/tests/run.sh.
#   PGDIR=/tmp/storybloc-pg apps/worker/scripts/test-db.sh
# puis : TEST_DATABASE_URL=postgres://postgres@/storybloc_worker_test?host=$PGDIR&port=55432
set -euo pipefail
PGDIR=${PGDIR:-/var/lib/postgresql/spike}
PORT=${PGPORT:-55432}
DB=storybloc_worker_test
ROOT=$(cd "$(dirname "$0")/../../.." && pwd)
PG="psql -h $PGDIR -p $PORT -U postgres -v ON_ERROR_STOP=1 -q"
$PG -d postgres -c "drop database if exists $DB;" >/dev/null
$PG -d postgres -c "create database $DB;" >/dev/null
$PG -d $DB -f "$ROOT/supabase/tests/_auth_shim.sql" >/dev/null
for m in "$ROOT"/supabase/migrations/*.sql; do $PG -d $DB -f "$m" >/dev/null; done
echo "postgres://postgres@/$DB?host=$PGDIR&port=$PORT"
