#!/usr/bin/env bash
# Rejoue migrations + tests sur une base JETABLE et recréée à chaque fois.
#
# Deux règles apprises à la dure sur ce harnais :
#   1. la base doit être neuve, sinon des données résiduelles font échouer les
#      insertions de fixtures et tout le fichier part en cascade d'erreurs ;
#   2. zéro assertion n'est PAS un succès. Un runner qui verdit parce que son
#      grep n'a rien trouvé est pire que pas de test du tout.
set -uo pipefail

PGDIR=${PGDIR:-/var/lib/postgresql/spike}
PORT=${PGPORT:-55432}
DB=${PGDATABASE:-storybloc_test}
HERE=$(cd "$(dirname "$0")" && pwd)
MIG="$HERE/../migrations"
PG="psql -h $PGDIR -p $PORT -U postgres -v ON_ERROR_STOP=1 -q"

echo "▸ base neuve : $DB"
$PG -d postgres -c "drop database if exists $DB;" >/dev/null
$PG -d postgres -c "create database $DB;"        >/dev/null
$PG -d "$DB" -c "create extension if not exists pgcrypto;" >/dev/null
$PG -d "$DB" -f "$HERE/_auth_shim.sql" >/dev/null || { echo "✗ shim auth"; exit 1; }

for m in "$MIG"/*.sql; do
  if ! $PG -d "$DB" -f "$m" >/dev/null 2>"$HERE/.err"; then
    echo "✗ migration $(basename "$m")"; cat "$HERE/.err"; exit 1
  fi
done
echo "▸ migrations appliquées"

total=0; failed=0
for f in $(ls "$HERE"/[0-9]*.sql "$HERE"/[0-9]*.sh 2>/dev/null | sort); do
  echo "── $(basename "$f")"
  case "$f" in
    *.sh) raw=$(PGDIR="$PGDIR" PGPORT="$PORT" PGDATABASE="$DB" bash "$f" 2>&1) ;;
    *)    raw=$(psql -h "$PGDIR" -p "$PORT" -U postgres -d "$DB" -f "$f" 2>&1) ;;
  esac
  # Deux formats cohabitent : les assertions maison (PASS/FAIL) et la sortie
  # TAP de pgTAP (« ok 1 - … » / « not ok 1 - … »).
  asserts=$(echo "$raw" | grep -E '^(PASS|FAIL|ok [0-9]+|not ok [0-9]+)' || true)
  n=$(echo "$asserts" | grep -c . || true)

  if [ "$n" -eq 0 ]; then
    echo "   ✗ AUCUNE ASSERTION — le fichier n'a rien exécuté :"
    echo "$raw" | grep -E 'ERROR|FATAL' | head -4 | sed 's/^/     /'
    failed=1; continue
  fi
  echo "$asserts" | sed 's/^/   /'
  total=$((total + n))
  echo "$asserts" | grep -qE '^(FAIL|not ok)' && failed=1
  # Une erreur SQL inattendue ne doit pas passer sous le radar même si les
  # assertions restantes sont vertes.
  # Les refus ATTENDUS (contraintes, RLS, droits) ne sont pas des anomalies :
  # les tester est justement le travail. Tout le reste doit faire échouer.
  attendu='crédits insuffisants|credit_ledger est en ajout|new row violates|permission denied|violates check constraint|violates unique constraint|accès refusé|réservé à l.administrateur'
  if echo "$raw" | grep -qE 'ERROR:' && ! echo "$raw" | grep -qE "ERROR:.*($attendu)"; then
    echo "   ⚠ erreur SQL inattendue :"
    echo "$raw" | grep 'ERROR:' | grep -vE "$attendu|ajout seul|violates row-level" | head -3 | sed 's/^/     /'
    failed=1
  fi
done

echo
if [ "$failed" -eq 0 ] && [ "$total" -gt 0 ]; then
  echo "✓ $total assertions, toutes vertes"
else
  echo "✗ échec ($total assertions)"; exit 1
fi
