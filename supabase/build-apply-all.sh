#!/usr/bin/env bash
# Regénère supabase/apply-all.sql depuis supabase/migrations/.
# Le fichier produit se colle tel quel dans l'éditeur SQL de Supabase.
set -euo pipefail
cd "$(dirname "$0")"
OUT=apply-all.sql
{
  sed -n '1,/^-- =\{20,\}$/p' "$OUT" | head -n $(( $(grep -n '^-- =\{20,\}$' "$OUT" | sed -n 2p | cut -d: -f1) ))
} > "$OUT.tmp" 2>/dev/null || true
if [ ! -s "$OUT.tmp" ]; then echo "en-tête introuvable dans $OUT" >&2; exit 1; fi
for f in migrations/*.sql; do
  nom=$(basename "$f")
  tirets=$(printf '─%.0s' $(seq 1 $(( 60 - ${#nom} > 0 ? 60 - ${#nom} : 3 ))))
  printf '\n\n-- ─── %s %s\n\n' "$nom" "$tirets" >> "$OUT.tmp"
  cat "$f" >> "$OUT.tmp"
done
mv "$OUT.tmp" "$OUT"
echo "$OUT regénéré ($(grep -c '' "$OUT") lignes, $(ls migrations/*.sql | wc -l) migrations)"
