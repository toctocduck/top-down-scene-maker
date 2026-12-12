// Genera un'immagine di anteprima del kit base, per controllare a occhio che
// i tile siano leggibili. Si lancia con:  node scripts/anteprima-kit.mjs
//
// Scrive un file PPM (formato semplicissimo) e poi lo converte in PNG con
// ImageMagick, se disponibile.

import { writeFileSync, mkdirSync } from 'node:fs'
import { execFileSync } from 'node:child_process'
import { join } from 'node:path'
import { KIT_BASE } from '../src/shared/kit-base.ts'
import { rgbDaHex, rgbTavolozza, trovaTavolozza } from '../src/shared/tavolozze.ts'

const SFONDO = [26, 42, 48]

/** I quattro colori con cui si disegna un tile: la sua tavolozza o quella della categoria. */
function coloriDelTile(categoria, tile) {
  return rgbTavolozza(trovaTavolozza(tile.tavolozza ?? categoria.tavolozza))
}

const CARTELLA = '/tmp/scena-gbc-kit'
mkdirSync(CARTELLA, { recursive: true })

/** Disegna una categoria: tile da 8x8 affiancati, con un pixel di stacco. */
function categoriaInPpm(categoria, scala = 2, colonne = 8) {
  const righe = Math.ceil(categoria.tile.length / colonne)
  const lato = 8 * scala
  const stacco = 2
  const larghezza = colonne * (lato + stacco) + stacco
  const altezza = righe * (lato + stacco) + stacco

  const pixel = Buffer.alloc(larghezza * altezza * 3)
  for (let i = 0; i < larghezza * altezza; i++) {
    pixel[i * 3] = SFONDO[0]
    pixel[i * 3 + 1] = SFONDO[1]
    pixel[i * 3 + 2] = SFONDO[2]
  }

  categoria.tile.forEach((tile, indice) => {
    const cx = indice % colonne
    const cy = Math.floor(indice / colonne)
    for (let y = 0; y < lato; y++) {
      for (let x = 0; x < lato; x++) {
        const sx = Math.floor(x / scala)
        const sy = Math.floor(y / scala)
        const colore = coloriDelTile(categoria, tile)[tile.pixel[sy * 8 + sx]]
        const px = stacco + cx * (lato + stacco) + x
        const py = stacco + cy * (lato + stacco) + y
        const posizione = (py * larghezza + px) * 3
        pixel[posizione] = colore[0]
        pixel[posizione + 1] = colore[1]
        pixel[posizione + 2] = colore[2]
      }
    }
  })

  return { larghezza, altezza, pixel }
}

function scriviPpm(percorso, { larghezza, altezza, pixel }) {
  const intestazione = Buffer.from(`P6\n${larghezza} ${altezza}\n255\n`, 'ascii')
  writeFileSync(percorso, Buffer.concat([intestazione, pixel]))
}

let totale = 0
for (const categoria of KIT_BASE) {
  const ppm = join(CARTELLA, `categoria-${categoria.id}.ppm`)
  scriviPpm(ppm, categoriaInPpm(categoria, 11, 4))
  try {
    execFileSync('convert', [ppm, join(CARTELLA, `categoria-${categoria.id}.png`)])
  } catch {
    // ImageMagick non c'e': resta il PPM
  }
  totale += categoria.tile.length
  console.log(`${categoria.nome.padEnd(30)} ${String(categoria.tile.length).padStart(3)} tile`)
}
console.log(`Totale: ${totale} tile in ${KIT_BASE.length} categorie`)
console.log(`Anteprime in ${CARTELLA}`)
