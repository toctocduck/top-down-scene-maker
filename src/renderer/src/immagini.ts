// Conversioni tra immagini e pixel. Sono le uniche funzioni che parlano con
// il browser (canvas, PNG) invece che con i soli numeri.

import { quantizzaPixels } from '../../shared/palette'
import type { Tileset } from '../../shared/doc'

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

/** Trasforma un canvas in un Tileset (usato dopo aver disegnato il PNG). */
export function tilesetDaCanvas(canvas: HTMLCanvasElement): Tileset {
  const ctx = canvas.getContext('2d', { willReadFrequently: true })
  if (!ctx) throw new Error('Canvas non disponibile')
  const dati = ctx.getImageData(0, 0, canvas.width, canvas.height)
  quantizzaPixels(dati.data)
  return { larghezza: canvas.width, altezza: canvas.height, dati: dati.data }
}

/** Carica un PNG (data URL o percorso) e lo riporta ai quattro colori Game Boy. */
export function tilesetDaPng(sorgente: string): Promise<Tileset> {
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
