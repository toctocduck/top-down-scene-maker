#!/usr/bin/env bash
# AVVIA SCENA GBC
# Doppio clic su questo file (o "./avvia.sh" nel terminale): fa tutto da solo.
set -euo pipefail
cd "$(dirname "$0")"

if [ ! -d node_modules ]; then
  echo "Prima volta: installo quello che serve (qualche minuto)…"
  npm install --no-audit --no-fund
fi

echo "Preparo l'app…"
npm run build --silent

echo "Apro Scena GBC."
exec npm start --silent
