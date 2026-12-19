#!/usr/bin/env bash
# Puts the last COMMIT online. Deploys from a clean copy, so private .env files can never be uploaded.
# Run in Git Bash from the project root:  bash scripts/deploy.sh
set -euo pipefail
cd "$(dirname "$0")/.."
[ -z "$(git status --porcelain)" ] || { echo "Commit your changes first."; exit 1; }
tmp=$(mktemp -d); trap 'cd /; rm -rf "$tmp"' EXIT
git archive HEAD | tar -x -C "$tmp"
mkdir "$tmp/.vercel"; cp client/.vercel/project.json "$tmp/.vercel/"
cd "$tmp"
for try in 1 2 3; do
  if npx --yes vercel@latest deploy --prod --yes < /dev/null > "$tmp/.out.log" 2>&1; then echo "Deployed: https://blinkopen.vercel.app"; exit 0; fi
  echo "Try $try failed"; sleep 8
done
tail -15 "$tmp/.out.log"; exit 1
