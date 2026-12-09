# Banc de rendu GPU — piste B du §7.
#
# Base CUDA « runtime » plutôt que « base » : elle apporte déjà les
# bibliothèques dont le chargeur Vulkan a besoin. Le pilote NVIDIA lui-même
# n'est PAS dans l'image : il est injecté par nvidia-container-toolkit au
# lancement (--gpus all). C'est pour ça que l'image reste portable d'un loueur
# à l'autre.
FROM nvidia/cuda:12.6.2-runtime-ubuntu24.04

ENV DEBIAN_FRONTEND=noninteractive \
    NVIDIA_VISIBLE_DEVICES=all \
    # GRAPHICS et COMPUTE : sans « graphics », pas d'EGL ni de Vulkan, et
    # Chrome retombe sur SwiftShader sans rien dire.
    NVIDIA_DRIVER_CAPABILITIES=compute,graphics,utility \
    NODE_VERSION=22

RUN apt-get update && apt-get install -y --no-install-recommends \
      ca-certificates curl gnupg xz-utils git python3 python3-numpy python3-pil ffmpeg \
      # Chargeur Vulkan + EGL : le chemin GPU de Chrome passe par eux.
      libvulkan1 mesa-vulkan-drivers vulkan-tools libegl1 libgles2 libgl1 \
      libglib2.0-0 libnss3 libatk1.0-0 libatk-bridge2.0-0 libcups2 libdrm2 \
      libxkbcommon0 libxcomposite1 libxdamage1 libxfixes3 libxrandr2 libgbm1 \
      libpango-1.0-0 libcairo2 libasound2t64 libxshmfence1 fonts-liberation \
    && rm -rf /var/lib/apt/lists/*

# Node 22
RUN curl -fsSL https://nodejs.org/dist/v22.14.0/node-v22.14.0-linux-x64.tar.xz \
      -o /tmp/node.tar.xz \
 && tar -xJf /tmp/node.tar.xz -C /usr/local --strip-components=1 \
 && rm /tmp/node.tar.xz \
 && corepack enable

WORKDIR /app
COPY . /app

# Dépendances + le Chrome que Remotion pilotera. On laisse Remotion poser son
# Chrome Headless Shell : il correspond exactement à la version attendue.
RUN pnpm install --frozen-lockfile=false \
 && node -e "require('@remotion/renderer').ensureBrowser()" || true

# Le pilote est vérifié à CHAQUE passage par la sonde WebGL du banc ;
# ceci n'est qu'un diagnostic lisible dans les logs du conteneur.
ENTRYPOINT ["/app/packages/renderer/scripts/bench-gpu/entrypoint.sh"]
