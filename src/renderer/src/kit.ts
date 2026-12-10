// Il kit base dentro l'editor: prende una categoria di tile disegnati in
// codice (src/shared/kit-base.ts) e ne fa un tileset pronto da mostrare nel
// pannello di sinistra, con gli stessi quattro colori Game Boy.

import { LATO_TILE, type Tileset } from '../../shared/doc'
import type { CategoriaKit } from '../../shared/kit-base'
import { RGB_GB } from '../../shared/palette'

/** Quanti tile per riga: 8 stanno comodi nella colonna stretta di sinistra. */
const TILE_PER_RIGA = 8

/**
 * Trasforma una categoria del kit in un tileset.
 * I tile vengono messi in fila, otto per riga, come in un foglio di francobolli.
 */
export function tilesetDaCategoria(categoria: CategoriaKit): Tileset {
  const perRiga = Math.min(TILE_PER_RIGA, Math.max(1, categoria.tile.length))
  const righe = Math.ceil(categoria.tile.length / perRiga)
  const larghezza = perRiga * LATO_TILE
  const altezza = righe * LATO_TILE
  const dati = new Uint8ClampedArray(larghezza * altezza * 4)

  // Un tileset non ha trasparenza: gli spazi vuoti prendono il colore piu' chiaro.
  const [sr, sg, sb] = RGB_GB[3]
  for (let i = 0; i < dati.length; i += 4) {
    dati[i] = sr
    dati[i + 1] = sg
    dati[i + 2] = sb
    dati[i + 3] = 255
  }

  categoria.tile.forEach((tile, indice) => {
    const baseX = (indice % perRiga) * LATO_TILE
    const baseY = Math.floor(indice / perRiga) * LATO_TILE
    for (let y = 0; y < LATO_TILE; y++) {
      for (let x = 0; x < LATO_TILE; x++) {
        const colore = RGB_GB[tile.pixel[y * LATO_TILE + x]]
        const destinazione = ((baseY + y) * larghezza + baseX + x) * 4
        dati[destinazione] = colore[0]
        dati[destinazione + 1] = colore[1]
        dati[destinazione + 2] = colore[2]
        dati[destinazione + 3] = 255
      }
    }
  })

  return { larghezza, altezza, dati }
}

/** Il nome da mostrare quando si sceglie una categoria del kit. */
export function nomeTilesetKit(categoria: CategoriaKit): string {
  return `Kit base: ${categoria.nome}`
}
