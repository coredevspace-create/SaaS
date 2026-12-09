#!/usr/bin/env bash
# Diagnostic d'abord, mesure ensuite. Si le GPU n'est pas visible ici, inutile
# de lancer le banc : il refusera de toute façon.
set -u
echo "— GPU vu par le conteneur —"
nvidia-smi --query-gpu=name,driver_version,memory.total --format=csv,noheader 2>&1 || echo "nvidia-smi indisponible"
echo "— Vulkan —"
vulkaninfo --summary 2>&1 | sed -n '1,14p' || echo "vulkaninfo indisponible"
echo "— /dev/dri —"
ls -l /dev/dri 2>&1 || echo "aucun /dev/dri"
echo
exec node /app/packages/renderer/scripts/bench-gpu/bench.mjs "$@"
