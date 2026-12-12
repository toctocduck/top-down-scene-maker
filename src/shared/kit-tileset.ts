// Un tileset costruito mettendo insieme piu' categorie del kit.
// Serve quando una scena usa tile che vengono da pacchi diversi: per esempio
// un edificio (facciata, vetrine) e i suoi interni (pavimenti, ascensore).

import { LATO_TILE, type Tileset } from './doc'
import type { CategoriaKit } from './kit-base'
import { rgbTavolozza, trovaTavolozza, type Tavolozza } from './tavolozze'

/** Quanti tile per riga: 8 stanno comodi nel pannello di sinistra. */
export const TILE_PER_RIGA = 8

interface TilePiatto {
  categoriaId: string
  nome: string
  pixel: readonly number[]
  /** I quattro colori con cui si disegna questo tile. */
  tavolozza: Tavolozza
}

/**
 * Prende una o piu' categorie e ne fa un unico tileset, in fila.
 * Restituisce anche una funzione per sapere in che posizione e' finito un tile:
 * `indice('interni', 'Ascensore')` da' il numero da scrivere nella scena.
 */
export function tilesetDelleCategorie(categorie: CategoriaKit[]): {
  tileset: Tileset
  indice: (categoriaId: string, nomeTile: string) => number
  tile: TilePiatto[]
} {
  const tile: TilePiatto[] = []
  for (const categoria of categorie) {
    for (const singolo of categoria.tile) {
      // Il tile può avere una tavolozza sua; se no vale quella della categoria.
      tile.push({
        categoriaId: categoria.id,
        nome: singolo.nome,
        pixel: singolo.pixel,
        tavolozza: trovaTavolozza(singolo.tavolozza ?? categoria.tavolozza)
      })
    }
  }
  if (tile.length === 0) throw new Error('Nessun tile da mettere nel tileset')

  const perRiga = Math.min(TILE_PER_RIGA, tile.length)
  const righe = Math.ceil(tile.length / perRiga)
  const larghezza = perRiga * LATO_TILE
  const altezza = righe * LATO_TILE
  const dati = new Uint8ClampedArray(larghezza * altezza * 4)

  // Un tileset non ha trasparenza: gli spazi vuoti prendono il colore piu'
  // chiaro della prima tavolozza.
  const [sr, sg, sb] = rgbTavolozza(tile[0].tavolozza)[3]
  for (let i = 0; i < dati.length; i += 4) {
    dati[i] = sr
    dati[i + 1] = sg
    dati[i + 2] = sb
    dati[i + 3] = 255
  }

  tile.forEach((singolo, numero) => {
    const baseX = (numero % perRiga) * LATO_TILE
    const baseY = Math.floor(numero / perRiga) * LATO_TILE
    for (let y = 0; y < LATO_TILE; y++) {
      for (let x = 0; x < LATO_TILE; x++) {
        const colore = rgbTavolozza(singolo.tavolozza)[singolo.pixel[y * LATO_TILE + x]]
        const dove = ((baseY + y) * larghezza + baseX + x) * 4
        dati[dove] = colore[0]
        dati[dove + 1] = colore[1]
        dati[dove + 2] = colore[2]
        dati[dove + 3] = 255
      }
    }
  })

  const indice = (categoriaId: string, nomeTile: string): number => {
    const trovato = tile.findIndex((t) => t.categoriaId === categoriaId && t.nome === nomeTile)
    if (trovato < 0) throw new Error(`Tile mancante nel kit: ${categoriaId} / ${nomeTile}`)
    return trovato
  }

  return { tileset: { larghezza, altezza, dati }, indice, tile }
}

/** Una sola categoria, come prima: serve al menu "Kit" del pannello. */
export function tilesetDaCategoria(categoria: CategoriaKit): Tileset {
  return tilesetDelleCategorie([categoria]).tileset
}
