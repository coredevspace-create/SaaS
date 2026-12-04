#!/usr/bin/env bash
# Deux imports du même compte, lancés en même temps.
#
# C'est le cas que l'interface ne peut pas couvrir : entre « je regarde si le
# compte existe » et « je l'insère », l'autre import a le temps de l'insérer.
# Si upsert_prospects_from_handles faisait un SELECT puis un INSERT, on
# obtiendrait deux fiches. En « on conflict do nothing », PostgreSQL tranche :
# l'un crée, l'autre reçoit « existing ».
#
# Ce fichier a besoin de DEUX sessions simultanées, il ne peut donc pas vivre
# dans un .sql.
set -uo pipefail
PGDIR=${PGDIR:-/var/lib/postgresql/spike}
PORT=${PGPORT:-55432}
DB=${PGDATABASE:-storybloc_test}
Q="psql -h $PGDIR -p $PORT -U postgres -d $DB -t -A -q"
ADMIN=d1000000-0000-4000-8000-0000000000d1

$Q >/dev/null <<EOF
delete from prospects where handle_normalized in ('course.unique','course.a','course.b');
delete from auth.users where email='course@storybloc.test';
insert into auth.users (id,email) values ('$ADMIN','course@storybloc.test');
EOF

# La même liste, deux fois. La première session garde sa transaction OUVERTE
# une seconde et demie : la seconde entre en collision pour de bon, au lieu de
# passer après coup sans rien prouver.
entete="set role authenticated;
set request.jwt.claim.sub = '$ADMIN';
set request.jwt.claims = '{\"sub\":\"$ADMIN\",\"app_metadata\":{\"role\":\"admin\"}}';"

( $Q >/dev/null 2>&1 <<EOF
begin;
$entete
select upsert_prospects_from_handles(array['course.unique','course.a']);
select pg_sleep(1.5);
commit;
EOF
) &
pid=$!
sleep 0.5
debut=$(date +%s%N)
b=$( $Q 2>&1 <<EOF | tail -1
$entete
select upsert_prospects_from_handles(array['course.unique','course.b'])::text;
EOF
)
attente=$(( ($(date +%s%N) - debut) / 1000000 ))
wait $pid

if [ "$attente" -ge 500 ]; then
  echo "PASS · le second import a bien attendu le premier (${attente} ms) : c'est une vraie collision"
else
  echo "FAIL · le second import n'a pas attendu (${attente} ms) : la course n'a pas eu lieu"
fi

# Les deux sorties ne reviennent pas du même shell : on relit la base, qui est
# de toute façon le seul juge.
n=$($Q -c "select count(*) from prospects where handle_normalized='course.unique';" | tr -d ' ')
if [ "$n" = "1" ]; then
  echo "PASS · deux imports simultanés du même compte : une seule fiche"
else
  echo "FAIL · $n fiche(s) pour course.unique (attendu 1)"
fi

tous=$($Q -c "select count(*) from prospects where handle_normalized in ('course.unique','course.a','course.b');" | tr -d ' ')
if [ "$tous" = "3" ]; then
  echo "PASS · les comptes propres à chaque import sont bien créés tous les deux"
else
  echo "FAIL · $tous fiche(s) au total (attendu 3)"
fi

# Et le second appel ne doit pas avoir échoué : il doit avoir RÉUSSI en
# rendant « existing ». Rejoué maintenant, il ne crée toujours rien.
rejeu=$($Q <<EOF | tail -1
set role authenticated;
set request.jwt.claim.sub = '$ADMIN';
set request.jwt.claims = '{"sub":"$ADMIN","app_metadata":{"role":"admin"}}';
select jsonb_array_length(upsert_prospects_from_handles(array['course.unique'])->'existing');
EOF
)
if [ "$(echo "$rejeu" | tr -d ' ')" = "1" ]; then
  echo "PASS · l'import perdant reçoit « déjà présent », pas une erreur"
else
  echo "FAIL · rejeu = $rejeu (attendu 1 dans existing)"
fi

$Q >/dev/null <<EOF
delete from prospects where handle_normalized in ('course.unique','course.a','course.b');
delete from auth.users where email='course@storybloc.test';
EOF
