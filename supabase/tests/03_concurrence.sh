#!/usr/bin/env bash
# Deux rendus lancés en même temps avec de quoi n'en payer qu'un.
#
# Ce test a besoin de DEUX sessions simultanées : il ne peut pas vivre dans un
# fichier .sql. C'est pourtant le seul qui exerce le verrou de reserve_credits,
# et sans ce verrou le solde part en négatif (vérifié : -200).
set -uo pipefail
PGDIR=${PGDIR:-/var/lib/postgresql/spike}
PORT=${PGPORT:-55432}
DB=${PGDATABASE:-storybloc_test}
Q="psql -h $PGDIR -p $PORT -U postgres -d $DB -t -A -q"
U=66666666-6666-6666-6666-666666666666

$Q >/dev/null <<EOF
delete from auth.users where email='race@storybloc.test';
insert into auth.users (id,email) values ('$U','race@storybloc.test');
insert into credit_ledger (user_id,delta,reason) values ('$U',200,'subscription');
insert into projects (id,user_id,idea,duration_s,tone,voice) values
 ('cafe0000-0000-0000-0000-000000000001','$U','a',60,'drole','g'),
 ('cafe0000-0000-0000-0000-000000000002','$U','b',60,'drole','g');
insert into render_jobs (id,project_id) values
 ('beef0000-0000-0000-0000-000000000001','cafe0000-0000-0000-0000-000000000001'),
 ('beef0000-0000-0000-0000-000000000002','cafe0000-0000-0000-0000-000000000002');
EOF

( $Q -c "begin; select reserve_credits('cafe0000-0000-0000-0000-000000000001','beef0000-0000-0000-0000-000000000001'); select pg_sleep(2); commit;" >/dev/null 2>&1 ) &
sleep 0.6
b=$( $Q -c "select reserve_credits('cafe0000-0000-0000-0000-000000000002','beef0000-0000-0000-0000-000000000002');" 2>&1 )
wait

bal=$($Q -c "select credit_balance('$U');" | tr -d ' ')

if echo "$b" | grep -q 'insuffisants'; then
  echo "PASS · le second rendu concurrent est refusé"
else
  echo "FAIL · le second rendu concurrent a été accepté : $b"
fi
if [ "$bal" = "0" ]; then
  echo "PASS · le solde finit à 0, jamais négatif"
else
  echo "FAIL · solde final $bal (attendu 0)"
fi
$Q -c "delete from auth.users where email='race@storybloc.test';" >/dev/null
