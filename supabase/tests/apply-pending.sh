#!/usr/bin/env bash
# Vérifie que supabase/apply-pending.sql rattrape N'IMPORTE QUEL état
# intermédiaire, et qu'une seconde exécution ne change plus rien.
#
# LA RÉFÉRENCE. Une base neuve où l'on rejoue les 16 migrations dans l'ordre,
# puis `pg_dump --schema-only`. C'est la définition du « schéma courant ».
#
# POUR CHAQUE ÉTAT DE DÉPART. On applique les N premières migrations, puis
# apply-pending.sql, puis on compare le dump à la référence : si une seule
# contrainte, un seul droit, un seul ordre de colonne diffère, le diff le
# montre. On relance ensuite apply-pending.sql et on compare le dump à
# lui-même : c'est l'idempotence, mesurée et pas supposée.
#
# C'est aussi le garde-fou contre la dérive : le jour où une migration est
# ajoutée sans être reportée dans apply-pending.sql, la comparaison tombe.
set -uo pipefail

PGDIR=${PGDIR:-/var/lib/postgresql/spike}
PORT=${PGPORT:-55432}
HERE=$(cd "$(dirname "$0")" && pwd)
MIG="$HERE/../migrations"
PENDING="$HERE/../apply-pending.sql"
TMP=$(mktemp -d)
trap 'rm -rf "$TMP"' EXIT

PSQL="psql -h $PGDIR -p $PORT -U postgres -v ON_ERROR_STOP=1 -q"
# pg_dump >= 17 insère des jetons \restrict / \unrestrict tirés au sort à
# chaque exécution : ils ne décrivent pas le schéma, on les retire avant de
# comparer.
dumper() {
  pg_dump -h "$PGDIR" -p "$PORT" -U postgres --schema-only --no-owner -d "$1" \
    | grep -vE '^[\]*(un)?restrict '
}

# Toutes les migrations, dans l'ordre du nom de fichier. Le compte n'est pas
# écrit en dur : ajouter un fichier suffit à l'inclure ici et dans l'état
# « tout déjà appliqué ».
mapfile -t MIGRATIONS < <(ls "$MIG"/*.sql | sort)
N=${#MIGRATIONS[@]}

# Le rang de la migration de DONNÉES (l'échelle ×100), cherché par son nom et
# non écrit en dur : le cas « échelle » doit partir d'une base où elle n'a PAS
# encore tourné, et un `N - 1` se décalait à chaque migration ajoutée ensuite
# — le test est alors passé au vert pour la mauvaise raison (constaté en
# ajoutant le catalogue de décors).
RANG_X100=0
for i in "${!MIGRATIONS[@]}"; do
  case "${MIGRATIONS[$i]}" in *credits_x100.sql) RANG_X100=$((i + 1));; esac
done
if [ "$RANG_X100" -eq 0 ]; then
  echo "✗ migration credits_x100 introuvable : le cas « échelle » ne teste plus rien"; exit 1
fi

neuve() {  # neuve <db>
  $PSQL -d postgres -c "drop database if exists $1;" >/dev/null
  $PSQL -d postgres -c "create database $1;"         >/dev/null
  $PSQL -d "$1" -c "create extension if not exists pgcrypto;" >/dev/null
  $PSQL -d "$1" -f "$HERE/_auth_shim.sql" >/dev/null 2>&1
}

# jouer <db> <rangs…> — les rangs sont des numéros de migration (1 = la plus
# ancienne). Pas forcément contigus : un déploiement fait à la main dans
# l'éditeur SQL ne pose aucun fichier dans l'ordre, et c'est justement l'état
# qu'il faut savoir rattraper.
jouer() {
  local db=$1; shift
  for rang in "$@"; do
    local m=${MIGRATIONS[$((rang - 1))]}
    if ! $PSQL -d "$db" -f "$m" >/dev/null 2>"$TMP/err"; then
      echo "   ✗ migration $(basename "$m") a échoué :"; sed 's/^/     /' "$TMP/err"; return 1
    fi
  done
}

# ---------- la référence ----------
echo "▸ référence : $N migrations sur une base neuve"
neuve ref_schema
jouer ref_schema $(seq 1 "$N") || exit 1
dumper ref_schema > "$TMP/reference.sql" || exit 1
echo "  dump de référence : $(grep -c '' "$TMP/reference.sql") lignes"

echo
total=0; failed=0

cas=0
verifier() {  # verifier <libellé> <rangs déjà appliqués…>
  local libelle=$1; shift
  cas=$((cas + 1))
  local db=etat_$cas
  echo "── $libelle"
  neuve "$db"
  if ! jouer "$db" "$@"; then failed=1; return; fi

  # 1. le rattrapage passe
  if ! $PSQL -d "$db" -f "$PENDING" >/dev/null 2>"$TMP/err"; then
    echo "   FAIL apply-pending.sql a échoué :"; sed 's/^/     /' "$TMP/err"
    total=$((total + 1)); failed=1; return
  fi
  echo "   PASS apply-pending.sql s'applique"
  total=$((total + 1))

  # Les avertissements attendus (doublons de prospects) ne sont pas des erreurs ;
  # tout autre message sur stderr en est un.
  if grep -qiE 'ERROR|FATAL' "$TMP/err"; then
    echo "   FAIL erreurs pendant le rattrapage :"; grep -iE 'ERROR|FATAL' "$TMP/err" | head -3 | sed 's/^/     /'
    total=$((total + 1)); failed=1
  fi

  # 2. le schéma obtenu EST le schéma courant
  dumper "$db" > "$TMP/apres1.sql"
  total=$((total + 1))
  if diff -u "$TMP/reference.sql" "$TMP/apres1.sql" > "$TMP/diff1" 2>&1; then
    echo "   PASS schéma identique à la référence"
  else
    echo "   FAIL schéma différent de la référence ($(grep -c '^[+-][^+-]' "$TMP/diff1") lignes) :"
    grep '^[+-][^+-]' "$TMP/diff1" | head -20 | sed 's/^/     /'
    failed=1
  fi

  # 3. une deuxième exécution ne change rien
  if ! $PSQL -d "$db" -f "$PENDING" >/dev/null 2>"$TMP/err2"; then
    echo "   FAIL deuxième exécution en échec :"; sed 's/^/     /' "$TMP/err2"
    total=$((total + 1)); failed=1; return
  fi
  dumper "$db" > "$TMP/apres2.sql"
  total=$((total + 1))
  if diff -u "$TMP/apres1.sql" "$TMP/apres2.sql" > "$TMP/diff2" 2>&1; then
    echo "   PASS deuxième exécution : aucun changement"
  else
    echo "   FAIL la deuxième exécution a modifié le schéma :"
    grep '^[+-][^+-]' "$TMP/diff2" | head -20 | sed 's/^/     /'
    failed=1
  fi

  # 4. les données de référence sont là, en un seul exemplaire
  local lignes
  lignes=$($PSQL -d "$db" -tAc "select
      (select count(*) from affiliate_settings) || '/' ||
      (select count(*) from voices) || '/' ||
      (select count(*) from character_catalog)")
  total=$((total + 1))
  if [ "$lignes" = "1/1/12" ]; then
    echo "   PASS données de référence : 1 réglage, 1 voix, 12 personnages"
  else
    echo "   FAIL données de référence attendues 1/1/12, obtenu $lignes"
    failed=1
  fi
  $PSQL -d postgres -c "drop database if exists $db;" >/dev/null
}

verifier "base vide (schéma auth seul)"
verifier "schéma initial seul (20261130000001)"                             1
verifier "tout sauf les migrations des 7 derniers jours (≤ 20261201000005)" 1 2 3 4 5
verifier "état probable de la production : affiliation/CRM oui, voices non" 1 2 3 4 5 6 7
verifier "état en dents de scie : 1, 2, 4, 7, 9 posées, les autres non"     1 2 4 7 9
verifier "catalogue sans ses personnages de départ"                        $(seq 1 12)
verifier "tout sauf les deux dernières (admin illimité et échelle ×100)"    $(seq 1 $((N - 2)))
verifier "tout sauf la dernière migration (échelle ×100 manquante)"        $(seq 1 $((N - 1)))
verifier "tout déjà appliqué (les $N)"                                      $(seq 1 "$N")

# ---------- l'échelle ×100 sur des DONNÉES déjà écrites ----------
# Tout ce qui précède compare des schémas. La migration credits_x100 est la seule qui
# réécrit des données : il faut donc la vérifier sur des lignes posées AVANT
# elle, et vérifier surtout qu'une seconde exécution ne multiplie pas encore.
echelle() {
  local db=etat_echelle
  echo "── échelle ×100 : un solde écrit avant la migration"
  neuve "$db"
  # Tout ce qui PRÉCÈDE l'échelle ×100 : les crédits sont encore à l'ancienne.
  if ! jouer "$db" $(seq 1 $((RANG_X100 - 1))); then failed=1; return; fi

  $PSQL -d "$db" >/dev/null <<'EOF'
insert into auth.users (id,email) values ('e9000000-0000-0000-0000-0000000000e9','avant@storybloc.test');
insert into credit_ledger (user_id,delta,reason) values ('e9000000-0000-0000-0000-0000000000e9',20,'subscription');
insert into credit_ledger (user_id,delta,reason) values ('e9000000-0000-0000-0000-0000000000e9',-2,'adjustment');
insert into projects (id,user_id,idea,duration_s,tone,voice) values
 ('e9100000-0000-0000-0000-000000000001','e9000000-0000-0000-0000-0000000000e9','idee',60,'drole','g');
insert into render_jobs (id,project_id,credits_charged) values
 ('e9200000-0000-0000-0000-000000000001','e9100000-0000-0000-0000-000000000001',2);
EOF

  local avant
  avant=$($PSQL -d "$db" -tAc "select credit_balance('e9000000-0000-0000-0000-0000000000e9')")
  total=$((total + 1))
  if [ "$avant" = "18" ]; then
    echo "   PASS solde avant rattrapage : 18"
  else
    echo "   FAIL solde avant rattrapage attendu 18, obtenu $avant"; failed=1
  fi

  $PSQL -d "$db" -f "$PENDING" >/dev/null 2>&1
  local apres
  apres=$($PSQL -d "$db" -tAc "select credit_balance('e9000000-0000-0000-0000-0000000000e9') || '/' ||
            (select credits_charged from render_jobs where id='e9200000-0000-0000-0000-000000000001') || '/' ||
            credits_for_project('e9100000-0000-0000-0000-000000000001')")
  total=$((total + 1))
  if [ "$apres" = "1800/200/200" ]; then
    echo "   PASS après rattrapage : solde 1800, job 200, 60 s = 200 crédits"
  else
    echo "   FAIL après rattrapage attendu 1800/200/200, obtenu $apres"; failed=1
  fi

  # Le point qui compte : rejouer ne doit PAS refaire ×100 (sinon ×10 000).
  $PSQL -d "$db" -f "$PENDING" >/dev/null 2>&1
  $PSQL -d "$db" -f "$PENDING" >/dev/null 2>&1
  local encore
  encore=$($PSQL -d "$db" -tAc "select credit_balance('e9000000-0000-0000-0000-0000000000e9')")
  total=$((total + 1))
  if [ "$encore" = "1800" ]; then
    echo "   PASS deux exécutions de plus : le solde reste 1800"
  else
    echo "   FAIL le solde a bougé après rattrapages répétés : $encore"; failed=1
  fi

  $PSQL -d postgres -c "drop database if exists $db;" >/dev/null
}
echelle

$PSQL -d postgres -c "drop database if exists ref_schema;" >/dev/null

echo
if [ "$failed" -eq 0 ] && [ "$total" -gt 0 ]; then
  echo "✓ $total assertions, toutes vertes"
else
  echo "✗ échec ($total assertions)"; exit 1
fi
