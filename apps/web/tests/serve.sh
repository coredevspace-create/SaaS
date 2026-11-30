#!/usr/bin/env bash
# (Re)lance le serveur de production sur :3100 pour les captures.
cd "$(dirname "$0")/.."
fuser -k 3100/tcp >/dev/null 2>&1
for i in $(seq 1 20); do fuser 3100/tcp >/dev/null 2>&1 || break; sleep 0.3; done
PORT=3100 nohup pnpm start > /tmp/storybloc-next.log 2>&1 &
for i in $(seq 1 60); do curl -s -o /dev/null http://localhost:3100/ -m 2 && exit 0; sleep 0.5; done
echo "serveur injoignable"; tail -20 /tmp/storybloc-next.log; exit 1
