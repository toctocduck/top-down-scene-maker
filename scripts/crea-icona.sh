#!/usr/bin/env bash
# Genera l'icona dell'app (build/icon.png) da esempi/testa-di-vasone/asset.png:
# lo sprite della testa, ingrandito senza sfumature, sui colori del Game Boy.
# Serve ImageMagick: se non c'e', l'icona precedente resta valida.
set -euo pipefail
cd "$(dirname "$0")/.."

if ! command -v convert >/dev/null 2>&1; then
  echo "ImageMagick non trovato: lascio l'icona com'e'."
  exit 0
fi

TESTA="esempi/testa-di-vasone/asset.png"
if [ ! -f "$TESTA" ]; then
  echo "Manca $TESTA: lascio l'icona com'e'."
  exit 0
fi

mkdir -p build

# 512 pixel di lato, fondo scuro, la testa al centro a 26 volte tanto.
convert -size 512x512 xc:'#071821' \
  \( "$TESTA" -filter point -resize 2600% \) \
  -gravity center -composite \
  -fill none -stroke '#306850' -strokewidth 10 \
  -draw 'roundrectangle 5,5 506,506 30,30' \
  -depth 8 \
  build/icon.png

echo "Icona creata: build/icon.png"
