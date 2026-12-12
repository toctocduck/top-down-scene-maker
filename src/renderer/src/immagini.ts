// Conversioni tra immagini e pixel. Sono le uniche funzioni che parlano con
// il browser (canvas, PNG) invece che con i soli numeri.

import { colonneTileset, LATO_TILE, type BloccoTile, type Tileset } from '../../shared/doc'
import { riduciTilesetAQuattroColori } from '../../shared/tavolozze'

/** Trasforma i pixel in un canvas pronto da disegnare a schermo. */
export function canvasDaTileset(ts: Tileset): HTMLCanvasElement {
  const canvas = document.createElement('canvas')
  canvas.width = ts.larghezza
  canvas.height = ts.altezza
  const ctx = canvas.getContext('2d')
  if (!ctx) throw new Error('Canvas non disponibile')
  const immagine = new ImageData(
    new Uint8ClampedArray(ts.dati),
    ts.larghezza,
    ts.altezza
  )
  ctx.putImageData(immagine, 0, 0)
  return canvas
}

/**
 * Trasforma un canvas in un Tileset (usato dopo aver disegnato il PNG).
 * Uno sfondo non ha trasparenza: i buchi diventano bianco. Ogni tile che usa
 * più di quattro colori viene ridotto, come chiede GB Studio.
 */
export function tilesetDaCanvas(canvas: HTMLCanvasElement): { tileset: Tileset; ridotti: number } {
  const ctx = canvas.getContext('2d', { willReadFrequently: true })
  if (!ctx) throw new Error('Canvas non disponibile')
  const dati = ctx.getImageData(0, 0, canvas.width, canvas.height)
  for (let i = 0; i < dati.data.length; i += 4) {
    if (dati.data[i + 3] < 128) {
      dati.data[i] = 240
      dati.data[i + 1] = 240
      dati.data[i + 2] = 240
    }
    dati.data[i + 3] = 255
  }
  const tileset: Tileset = { larghezza: canvas.width, altezza: canvas.height, dati: dati.data }
  const ridotti = riduciTilesetAQuattroColori(tileset)
  return { tileset, ridotti }
}

/** Carica un PNG (data URL o percorso) e lo porta alle regole di GB Studio. */
export function tilesetDaPng(sorgente: string): Promise<{ tileset: Tileset; ridotti: number }> {
  return new Promise((risolvi, rifiuta) => {
    const immagine = new Image()
    immagine.onload = () => {
      try {
        const canvas = document.createElement('canvas')
        canvas.width = immagine.naturalWidth
        canvas.height = immagine.naturalHeight
        const ctx = canvas.getContext('2d', { willReadFrequently: true })
        if (!ctx) throw new Error('Canvas non disponibile')
        ctx.drawImage(immagine, 0, 0)
        risolvi(tilesetDaCanvas(canvas))
      } catch (errore) {
        rifiuta(errore)
      }
    }
    immagine.onerror = () => rifiuta(new Error('Immagine non leggibile'))
    immagine.src = sorgente
  })
}

/**
 * Il disegnino di un pezzo di scena (il timbro), pronto da mostrare in una
 * scheda: un PNG in miniatura, un pixel del tileset per ogni pixel.
 * Restituisce null se il tileset non basta a disegnarlo.
 */
export function anteprimaDaBlocco(ts: Tileset | null, blocco: BloccoTile): string | null {
  if (!ts || blocco.w < 1 || blocco.h < 1) return null
  const colonne = colonneTileset(ts)
  if (colonne === 0) return null

  const canvas = document.createElement('canvas')
  canvas.width = blocco.w * LATO_TILE
  canvas.height = blocco.h * LATO_TILE
  const ctx = canvas.getContext('2d')
  if (!ctx) return null
  ctx.imageSmoothingEnabled = false

  const atlante = canvasDaTileset(ts)
  for (let y = 0; y < blocco.h; y++) {
    for (let x = 0; x < blocco.w; x++) {
      const indice = blocco.dati[y * blocco.w + x]
      if (indice < 0) continue
      const tsX = (indice % colonne) * LATO_TILE
      const tsY = Math.floor(indice / colonne) * LATO_TILE
      // Un tile che non esiste nel tileset attuale resta un buco trasparente.
      if (tsX + LATO_TILE > ts.larghezza || tsY + LATO_TILE > ts.altezza) continue
      ctx.drawImage(
        atlante,
        tsX,
        tsY,
        LATO_TILE,
        LATO_TILE,
        x * LATO_TILE,
        y * LATO_TILE,
        LATO_TILE,
        LATO_TILE
      )
    }
  }
  return canvas.toDataURL('image/png')
}

/** Il tileset in formato PNG "data URL", per poterlo salvare dentro il progetto. */
export function dataUrlDaTileset(ts: Tileset): string {
  return canvasDaTileset(ts).toDataURL('image/png')
}

/** Converte i pixel RGBA in un file PNG (i byte che finiscono sul disco). */
export async function pngDaPixels(
  pixels: Uint8ClampedArray,
  larghezza: number,
  altezza: number
): Promise<Uint8Array> {
  const canvas = document.createElement('canvas')
  canvas.width = larghezza
  canvas.height = altezza
  const ctx = canvas.getContext('2d')
  if (!ctx) throw new Error('Canvas non disponibile')
  ctx.putImageData(new ImageData(new Uint8ClampedArray(pixels), larghezza, altezza), 0, 0)
  const blob = await new Promise<Blob | null>((risolvi) => canvas.toBlob(risolvi, 'image/png'))
  if (!blob) throw new Error('Non sono riuscito a creare il PNG')
  return new Uint8Array(await blob.arrayBuffer())
}

/** Legge un file scelto dall'utente come data URL. */
export function leggiFileComeDataUrl(file: File): Promise<string> {
  return new Promise((risolvi, rifiuta) => {
    const lettore = new FileReader()
    lettore.onload = () => risolvi(String(lettore.result))
    lettore.onerror = () => rifiuta(new Error('File non leggibile'))
    lettore.readAsDataURL(file)
  })
}
