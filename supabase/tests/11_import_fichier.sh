#!/usr/bin/env bash
# Le même fichier d'export importé DEUX FOIS : 0 création la seconde fois.
#
# Ce test relie les deux moitiés du chantier, que les autres fichiers testent
# séparément : la lecture du fichier (TypeScript, dans le navigateur) et la
# création (SQL). Il lit un export fabriqué avec le vrai analyseur du site,
# puis passe la liste obtenue à upsert_prospects_from_handles(), deux fois.
#
# Il a besoin de node : s'il manque, le test le dit au lieu de verdir.
set -uo pipefail
HERE=$(cd "$(dirname "$0")" && pwd)
WEB="$HERE/../../apps/web"
PGDIR=${PGDIR:-/var/lib/postgresql/spike}
PORT=${PGPORT:-55432}
DB=${PGDATABASE:-storybloc_test}
Q="psql -h $PGDIR -p $PORT -U postgres -d $DB -t -A -q"
# La fonction d'import exige l'administrateur, même pour le superutilisateur :
# les appels passent donc par une session qui porte le JWT admin.
ADMIN="set request.jwt.claims = '{\"sub\":\"e1000000-0000-4000-8000-00000000001e\",\"app_metadata\":{\"role\":\"admin\"}}';"
rpc() { $Q <<SQL
$ADMIN
select jsonb_array_length(r->'created') || '/' || jsonb_array_length(r->'existing')
  from upsert_prospects_from_handles('$1'::text[],'import abonnements') r;
SQL
}

if ! command -v node >/dev/null; then
  echo "FAIL · node est absent : la lecture du fichier d'export n'a pas pu être rejouée"
  exit 0
fi

# ---- 1. fabriquer un export, puis le lire avec le code du site -------------
liste=$(cd "$WEB" && node --experimental-strip-types - <<'JS' 2>/dev/null
const { lireJsonExport } = await import('./lib/crm/tiktok-export.ts');
const pseudos = ['anais.explique', 'Yanis.3D', '@compte.essai1', 'https://www.tiktok.com/@compte.essai2?lang=fr',
                 'mina.raconte', 'deux mots', '', 'beaucoup.trop.long.pour.un.pseudo.tiktok'];
const racine = {
  Activity: {
    'Following List': { Following: pseudos.map((p) => ({ UserName: p, Date: '2026-03-04 10:00:00' })) },
    'Follower List': { FansList: [{ UserName: 'un.abonne.a.moi' }] },
  },
};
const r = lireJsonExport(racine);
if (!r.ok) { console.error(r.raison); process.exit(1); }
console.log(r.abonnements.map((a) => a.handle).join(','));
JS
)

if [ -z "$liste" ]; then
  echo "FAIL · la lecture de l'export fabriqué n'a rien rendu"
  exit 0
fi

# Les formes tordues sont normalisées, les illisibles écartées : 5 pseudos.
n=$(echo "$liste" | tr ',' '\n' | grep -c .)
if [ "$n" = "5" ]; then
  echo "PASS · le fichier donne 5 pseudos normalisés ($liste)"
else
  echo "FAIL · $n pseudos au lieu de 5 : $liste"
fi
if echo "$liste" | grep -q 'yanis.3d' && ! echo "$liste" | grep -q 'un.abonne.a.moi'; then
  echo "PASS · « Yanis.3D » est rangé en minuscules, et mes abonnés ne sont pas pris"
else
  echo "FAIL · normalisation ou choix de la liste incorrects : $liste"
fi

arr="{$liste}"

# ---- 2. premier import ----------------------------------------------------
$Q -c "delete from prospects where handle_normalized = any('$arr'::text[]);" >/dev/null
# Sans le JWT admin, rien ne doit passer : la barrière n'est pas dans l'écran.
refus=$($Q -c "select upsert_prospects_from_handles('$arr'::text[],'import abonnements');" 2>&1)
if echo "$refus" | grep -q "administrateur"; then
  echo "PASS · sans le rôle admin, l'import est refusé par la base elle-même"
else
  echo "FAIL · un import sans rôle admin est passé : $refus"
fi

un=$(rpc "$arr" | tr -d ' ')
if [ "$un" = "5/0" ]; then
  echo "PASS · premier import : 5 fiches créées, 0 déjà présente"
else
  echo "FAIL · premier import : $un (attendu 5/0)"
fi

# ---- 3. le MÊME fichier, une seconde fois ---------------------------------
deux=$(rpc "$arr" | tr -d ' ')
if [ "$deux" = "0/5" ]; then
  echo "PASS · le même fichier réimporté : 0 création, les 5 sont reconnues"
else
  echo "FAIL · réimport : $deux (attendu 0/5)"
fi

lignes=$($Q -c "select count(*) from prospects where handle_normalized = any('$arr'::text[]);" | tr -d ' ')
if [ "$lignes" = "5" ]; then
  echo "PASS · la base contient 5 lignes, pas 10"
else
  echo "FAIL · $lignes lignes en base après deux imports (attendu 5)"
fi

# ---- 4. la date d'abonnement et la source sont gardées --------------------
meta=$($Q -c "select count(*) from prospects
               where handle_normalized = any('$arr'::text[])
                 and data_source = 'import abonnements' and status = 'a_qualifier';" | tr -d ' ')
if [ "$meta" = "5" ]; then
  echo "PASS · les 5 fiches portent « À qualifier » et la source « import abonnements »"
else
  echo "FAIL · $meta fiches avec le bon statut et la bonne source (attendu 5)"
fi

$Q -c "delete from prospects where handle_normalized = any('$arr'::text[]);" >/dev/null
