#!/usr/bin/env bash
# La fusion des doublons déjà en base (supabase/fusion-doublons.sql).
#
# Le cas que ce fichier rejoue est celui qui bloque la migration : deux fiches
# pour le même compte, créées AVANT l'index unique. On retire donc l'index, on
# fabrique le doublon, puis on fusionne et on vérifie que rien n'est perdu.
set -uo pipefail
HERE=$(cd "$(dirname "$0")" && pwd)
PGDIR=${PGDIR:-/var/lib/postgresql/spike}
PORT=${PGPORT:-55432}
DB=${PGDATABASE:-storybloc_test}
Q="psql -h $PGDIR -p $PORT -U postgres -d $DB -t -A -q"
A=1f000000-0000-4000-8000-0000000000a1   # la vieille fiche, avec l'historique
B=1f000000-0000-4000-8000-0000000000b2   # le doublon récent, mieux renseigné
U=1f000000-0000-4000-8000-0000000000c3

$Q >/dev/null <<EOF
drop index if exists prospects_handle_normalized_uniq;
delete from prospects where handle_normalized in ('fusion.essai','seule.essai');
delete from auth.users where id = '$U';
insert into auth.users (id,email) values ('$U','fusion@storybloc.test');

insert into prospects (id,tiktok_handle,status,notes,followed_at,created_at,fit_score)
values ('$A','fusion.essai','contacte','Premier échange en janvier.','2026-01-05',now() - interval '30 days',null);
insert into prospect_events (prospect_id,kind,to_status,channel,body,created_by)
values ('$A','contact','contacte','tiktok','Message envoyé.','$U');

-- Le doublon : même compte écrit en URL, donc jamais vu par l'ancien index.
insert into prospects (id,tiktok_handle,status,email,followers,notes,followed_at,created_at,fit_score)
values ('$B','fusion.essai','interesse','mina@exemple.test',120000,'Répond sur Instagram.','2026-02-02',now(),81);

-- Un compte sans doublon, pour vérifier qu'il n'est pas touché.
insert into prospects (tiktok_handle,status) values ('seule.essai','nouveau');
EOF

vu=$($Q -c "select fiches from prospect_duplicates where handle_normalized='fusion.essai';" | tr -d ' ')
if [ "$vu" = "2" ]; then
  echo "PASS · la vue prospect_duplicates montre le doublon avant fusion"
else
  echo "FAIL · le doublon n'est pas visible dans la vue (fiches=$vu)"
fi

sortie=$(psql -h "$PGDIR" -p "$PORT" -U postgres -d "$DB" -q -f "$HERE/../fusion-doublons.sql" 2>&1)
if echo "$sortie" | grep -q 'plus aucun doublon actif'; then
  echo "PASS · la fusion s'exécute et ne laisse aucun doublon actif"
else
  echo "FAIL · la fusion n'a pas abouti : $(echo "$sortie" | tr '\n' ' ' | tail -c 300)"
fi

# Une seule fiche reste pour ce compte : la place dans l'index est libérée.
lignes=$($Q -c "select count(*) from prospects where handle_normalized='fusion.essai';" | tr -d ' ')
if [ "$lignes" = "1" ]; then
  echo "PASS · une seule fiche reste pour ce compte"
else
  echo "FAIL · $lignes ligne(s) pour ce compte (attendu 1)"
fi

# La fiche gardée est la plus ancienne, enrichie de ce que l'autre savait.
garde=$($Q -c "select coalesce(email,'-') || '|' || coalesce(followers::text,'-') || '|' || coalesce(fit_score::text,'-')
               || '|' || status || '|' || to_char(followed_at,'YYYY-MM-DD') || '|' || archived
               from prospects where id='$A';")
if [ "$garde" = "mina@exemple.test|120000|81|interesse|2026-01-05|false" ]; then
  echo "PASS · la fiche gardée reçoit e-mail, abonnés, score et le statut le plus avancé"
else
  echo "FAIL · fiche gardée : $garde"
fi

if $Q -c "select notes from prospects where id='$A';" | grep -q 'Premier échange' && \
   $Q -c "select notes from prospects where id='$A';" | grep -q 'Répond sur Instagram'; then
  echo "PASS · les notes des deux fiches sont conservées"
else
  echo "FAIL · des notes ont été perdues : $($Q -c "select notes from prospects where id='$A';" | tr '\n' ' ')"
fi

ev=$($Q -c "select count(*) from prospect_events where prospect_id='$A';" | tr -d ' ')
if [ "$ev" = "2" ]; then
  echo "PASS · l'historique garde l'échange d'origine et ajoute la trace de fusion"
else
  echo "FAIL · $ev événement(s) sur la fiche gardée (attendu 2)"
fi

trace=$($Q -c "select body from prospect_events where prospect_id='$A' and kind='note';" | tr '\n' ' ')
if echo "$trace" | grep -q "@fusion.essai" && echo "$trace" | grep -q "mina@exemple.test" && echo "$trace" | grep -q "$B"; then
  echo "PASS · la fiche absorbée est recopiée en entier dans l'historique"
else
  echo "FAIL · la trace de fusion est incomplète : $(echo "$trace" | tail -c 200)"
fi

seule=$($Q -c "select status || '|' || archived from prospects where handle_normalized='seule.essai';")
if [ "$seule" = "nouveau|false" ]; then
  echo "PASS · un compte sans doublon n'est pas touché"
else
  echo "FAIL · un compte sans doublon a été modifié : $seule"
fi

# Rejouer la fusion ne doit rien casser, et l'index se crée enfin.
psql -h "$PGDIR" -p "$PORT" -U postgres -d "$DB" -q -f "$HERE/../fusion-doublons.sql" >/dev/null 2>&1
idx=$($Q -c "drop index if exists prospects_handle_normalized_uniq;
             create unique index prospects_handle_normalized_uniq on prospects (handle_normalized);" 2>&1)
if ! echo "$idx" | grep -q 'ERROR'; then
  echo "PASS · l'index unique se crée après la fusion, rejeu de la fusion compris"
else
  echo "FAIL · l'index unique est encore refusé après fusion : $(echo "$idx" | tr '\n' ' ')"
fi

$Q >/dev/null <<EOF
delete from prospect_events where prospect_id in ('$A','$B');
delete from prospects where handle_normalized in ('fusion.essai','seule.essai');
delete from auth.users where id='$U';
EOF
