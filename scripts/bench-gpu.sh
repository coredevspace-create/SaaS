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
# DEUX FAÇONS DE LANCER
#
#   Machine virtuelle avec GPU (Scaleway, OVH, EC2…) : le script construit une
#   image Docker et la lance avec --gpus all. C'est le chemin par défaut.
#
#   Hôte déjà conteneurisé (Pod RunPod, Vast.ai, Kubernetes…) : Docker n'y est
#   généralement pas disponible, et l'imbriquer n'a pas d'intérêt puisque le
#   conteneur voit déjà le GPU. Le script le DÉTECTE et bascule tout seul en
#   exécution directe, en installant ce qui manque.
#
# Options utiles :
#   SKIP_FULL=1     ne fait que le premier tour (plus rapide)
#   MODES=angle,egl limite les modes testés
#   NO_DOCKER=1     force l'exécution directe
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

# ---- le GPU est-il seulement visible ? ----
# Inutile de construire une image de 3 Go pour découvrir ensuite qu'il n'y a
# pas de GPU : le banc refuserait de mesurer de toute façon.
if command -v nvidia-smi >/dev/null 2>&1; then
  echo "▸ GPU : $(nvidia-smi --query-gpu=name,driver_version --format=csv,noheader | head -1)"
else
  echo "✗ nvidia-smi introuvable : aucun pilote NVIDIA sur cette machine."
  echo "  Le banc refuserait de publier un chiffre (il détecterait SwiftShader)."
  echo "  Prends une image qui fournit déjà le pilote, ou installe-le avant."
  exit 1
fi
echo

# ---- sommes-nous déjà dans un conteneur ? ----
in_container() {
  [ -f /.dockerenv ] && return 0
  [ -f /run/.containerenv ] && return 0
  grep -qE '(docker|containerd|kubepods|lxc)' /proc/1/cgroup 2>/dev/null && return 0
  return 1
}

if [ "${NO_DOCKER:-0}" != "1" ] && in_container && ! command -v docker >/dev/null 2>&1; then
  echo "▸ hôte déjà conteneurisé et sans Docker (Pod RunPod ou équivalent)."
  echo "  Bascule en exécution directe : le conteneur voit déjà le GPU,"
  echo "  l'imbriquer n'apporterait rien."
  echo
  NO_DOCKER=1
fi

if [ "${NO_DOCKER:-0}" = "1" ]; then
  echo "▸ exécution directe"

  command -v node >/dev/null || { echo "✗ node introuvable. Installe Node 22 et relance."; exit 1; }
  NODE_MAJ=$(node -p 'process.versions.node.split(".")[0]')
  [ "$NODE_MAJ" -ge 20 ] || { echo "✗ Node $NODE_MAJ trop ancien, il faut 20 ou plus."; exit 1; }

  if ! command -v pnpm >/dev/null 2>&1; then
    echo "  pnpm absent, activation via corepack…"
    corepack enable >/dev/null 2>&1 || { echo "✗ impossible d'activer pnpm. npm i -g pnpm puis relance."; exit 1; }
  fi

  # Sur une machine fraîchement clonée, rien n'est installé : on le fait, au
  # lieu d'échouer sur un module manquant au milieu du premier rendu.
  if [ ! -d "$ROOT/node_modules" ] || [ ! -d "$ROOT/packages/renderer/node_modules" ]; then
    echo "  installation des dépendances (quelques minutes la première fois)…"
    (cd "$ROOT" && pnpm install --frozen-lockfile=false) || { echo "✗ pnpm install a échoué."; exit 1; }
  fi

  # Remotion a besoin de son Chrome ; sans lui, chaque passage échoue.
  echo "  vérification du navigateur de rendu…"
  (cd "$ROOT" && node -e "require('@remotion/renderer').ensureBrowser()" ) \
    || echo "  ⚠ ensureBrowser a échoué ; définis REMOTION_BROWSER_EXECUTABLE si tu as déjà un Chrome."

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
