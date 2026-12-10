#!/usr/bin/env bash
# Genera l'icona dell'app (build/icon.png) con i quattro colori Game Boy.
# Serve ImageMagick: se non c'e', l'icona precedente resta valida.
set -euo pipefail
cd "$(dirname "$0")/.."

if ! command -v convert >/dev/null 2>&1; then
  echo "ImageMagick non trovato: lascio l'icona com'e'."
  exit 0
fi

mkdir -p build

convert -size 512x512 xc:'#071821' \
  -fill '#e0f8cf' -draw 'rectangle 56,88 456,424' \
  -fill '#86c06c' -draw 'rectangle 56,296 456,424' \
  -fill '#306850' -draw 'rectangle 56,296 456,312' \
  -fill '#306850' -draw 'polygon 168,296 216,232 264,296' \
  -fill '#306850' -draw 'rectangle 200,296 232,360' \
  -fill '#e0f8cf' -draw 'rectangle 328,152 376,200' \
  -fill '#86c06c' -draw 'point 90,110' -draw 'point 110,110' -draw 'point 130,110' \
  -filter point -resize 512x512 \
  build/icon.png

echo "Icona creata: build/icon.png"
