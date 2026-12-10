#!/usr/bin/env bash
# CREA L'INSTALLER PER LINUX
# Alla fine trovi i file pronti in dist/
set -euo pipefail
cd "$(dirname "$0")"

if [ ! -d node_modules ]; then
  echo "Prima volta: installo quello che serve (qualche minuto)…"
  npm install --no-audit --no-fund
fi

echo "Genero l'installer…"
npm run dist

echo ""
echo "Fatto. Nella cartella dist/ trovi:"
ls -1 dist/*.deb dist/*.AppImage 2>/dev/null || echo "  (nessun file trovato, controlla i messaggi sopra)"
