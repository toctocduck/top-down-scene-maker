// I timbri (in gergo "prefab"): pezzi di scena che salvi e riusi con un clic.
// Un timbro e' solo un rettangolo di tile con un nome: niente magie, cosi'
// si puo' controllare e riparare anche a mano nel file JSON.

import { copiaBlocco, type BloccoTile, type Scena } from './doc'

/** Il lato massimo, in tile, di un timbro. */
export const LATO_MASSIMO_TIMBRO = 64

export interface Timbro {
  nome: string
  blocco: BloccoTile
}

/** Crea un timbro da un rettangolo di scena (le coordinate possono essere invertite). */
export function creaTimbro(
  nome: string,
  scena: Scena,
  x0: number,
  y0: number,
  x1: number,
  y1: number
): Timbro {
  return {
    nome: nomePulito(nome),
    blocco: copiaBlocco(scena, x0, y0, x1, y1)
  }
}

/** Tiene il nome corto e senza spazi strani. */
function nomePulito(nome: unknown): string {
  const testo = String(nome ?? '')
    .replace(/\s+/g, ' ')
    .trim()
  return testo.slice(0, 40) || 'timbro'
}

/**
 * Rilegge un timbro salvato scartando quello che non torna.
 * Restituisce null se il file non e' un timbro: meglio perderne uno che
 * rompere l'elenco intero.
 */
export function normalizzaTimbro(dati: unknown): Timbro | null {
  if (!dati || typeof dati !== 'object') return null
  const possibile = dati as { nome?: unknown; blocco?: unknown }
  if (!possibile.blocco || typeof possibile.blocco !== 'object') return null

  const blocco = possibile.blocco as { w?: unknown; h?: unknown; dati?: unknown }
  const w = Math.round(Number(blocco.w))
  const h = Math.round(Number(blocco.h))
  if (!Number.isFinite(w) || !Number.isFinite(h)) return null
  if (w < 1 || h < 1 || w > LATO_MASSIMO_TIMBRO || h > LATO_MASSIMO_TIMBRO) return null

  const salvati = Array.isArray(blocco.dati) ? blocco.dati : []
  const tile = new Array<number>(w * h).fill(-1)
  for (let i = 0; i < Math.min(tile.length, salvati.length); i++) {
    const valore = Math.round(Number(salvati[i]))
    tile[i] = Number.isFinite(valore) && valore >= 0 ? valore : -1
  }

  return { nome: nomePulito(possibile.nome), blocco: { w, h, dati: tile } }
}

/** Quanti tile pieni (non vuoti) ha il timbro. */
export function tilePieniTimbro(t: Timbro): number {
  return t.blocco.dati.filter((v) => v >= 0).length
}

/** Riga da mostrare accanto al nome. */
export function descriviTimbro(t: Timbro): string {
  return `${t.blocco.w} x ${t.blocco.h} tile, ${tilePieniTimbro(t)} pieni`
}

/** Rilegge l'elenco intero, saltando le voci rovinate. */
export function normalizzaElencoTimbri(dati: unknown): Timbro[] {
  if (!Array.isArray(dati)) return []
  return dati.map(normalizzaTimbro).filter((t): t is Timbro => t !== null)
}
