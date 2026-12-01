#!/usr/bin/env bash
#
# Banc de rendu GPU — une seule commande, à lancer sur la machine louée.
#
#     ./scripts/bench-gpu.sh
#
# Rend l'extrait de référence (235 images, qualité complète) pour chaque mode
# `gl` compatible GPU et chaque niveau de concurrence, puis les 60 s complètes
# pour les trois meilleures combinaisons. Écrit un JSON à coller dans la
# conversation.
#
# Le banc REFUSE de publier un chiffre si Chrome a rendu en logiciel : il lit
# le pilote WebGL dans le contexte qui dessine et échoue sur « SwiftShader » ou
# « llvmpipe ». Un code de sortie non nul veut donc dire « mesure invalide »,
# pas « panne ».
#
# Options utiles :
#   SKIP_FULL=1     ne fait que le premier tour (plus rapide)
#   MODES=angle,egl limite les modes testés
#   NO_DOCKER=1     exécute directement, sans conteneur (machine déjà équipée)
set -euo pipefail

ROOT=$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)
OUT_DIR="${OUT_DIR:-$ROOT/out/bench-gpu}"
OUT_JSON="$OUT_DIR/resultats.json"
MODES="${MODES:-angle,egl,vulkan}"
CONCURRENCY="${CONCURRENCY:-1,2,4}"
FRAMES="${FRAMES:-235}"
IMAGE="${IMAGE:-storybloc-bench-gpu}"
mkdir -p "$OUT_DIR"

ARGS=(--frames "$FRAMES" --modes "$MODES" --concurrency "$CONCURRENCY" --out /app/out/bench-gpu/resultats.json)
[ "${SKIP_FULL:-0}" = "1" ] || ARGS+=(--full)

echo "▸ modes : $MODES · concurrence : $CONCURRENCY · images : $FRAMES"
echo

if [ "${NO_DOCKER:-0}" = "1" ]; then
  echo "▸ exécution directe (NO_DOCKER=1)"
  ARGS=(--frames "$FRAMES" --modes "$MODES" --concurrency "$CONCURRENCY" --out "$OUT_JSON")
  [ "${SKIP_FULL:-0}" = "1" ] || ARGS+=(--full)
  node "$ROOT/packages/renderer/scripts/bench-gpu/bench.mjs" "${ARGS[@]}" || true
else
  command -v docker >/dev/null || { echo "✗ docker introuvable. Installe-le, ou relance avec NO_DOCKER=1."; exit 1; }
  if ! docker info --format '{{json .Runtimes}}' 2>/dev/null | grep -q nvidia; then
    echo "⚠ le runtime NVIDIA n'apparaît pas dans docker. Sans nvidia-container-toolkit,"
    echo "  le conteneur ne verra pas le GPU et le banc refusera de mesurer."
    echo "  Sur Ubuntu : sudo apt-get install -y nvidia-container-toolkit && sudo nvidia-ctk runtime configure --runtime=docker && sudo systemctl restart docker"
    echo
  fi

  echo "▸ construction de l'image ($IMAGE)…"
  docker build -f "$ROOT/packages/renderer/scripts/bench-gpu/Dockerfile" -t "$IMAGE" "$ROOT"

  echo "▸ lancement du banc…"
  # --gpus all : sans ça, pas de pilote dans le conteneur.
  # Mémoire partagée relevée : Chrome en manque vite et plante en cours de rendu.
  docker run --rm --gpus all --shm-size=2g \
    -v "$OUT_DIR:/app/out/bench-gpu" \
    "$IMAGE" "${ARGS[@]}" || true
fi

echo
if [ -f "$OUT_JSON" ]; then
  echo "────────── à coller dans la conversation ──────────"
  cat "$OUT_JSON"
  echo
  echo "───────────────────────────────────────────────────"
  echo "JSON complet : $OUT_JSON"
  echo "Vidéos rendues : $OUT_DIR/*.mp4 (garde-les pour la comparaison de fidélité)"
else
  echo "✗ aucun résultat produit. Colle la sortie ci-dessus telle quelle."
  exit 1
fi
