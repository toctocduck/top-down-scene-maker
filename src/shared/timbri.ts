// I timbri (in gergo "prefab"): pezzi di scena che salvi e riusi con un clic.
// Un timbro e' solo un rettangolo di tile con un nome: niente magie, cosi'
// si puo' controllare e riparare anche a mano nel file JSON.

import { copiaBlocco, type BloccoTile, type Scena } from './doc'
import { t } from './i18n'

/** Il lato massimo, in tile, di un timbro. */
export const LATO_MASSIMO_TIMBRO = 64

/** Oltre questa misura la miniatura e' troppo grande per essere vera. */
const LUNGHEZZA_MASSIMA_ANTEPRIMA = 400_000

export interface Timbro {
  nome: string
  blocco: BloccoTile
  /** Il disegnino del timbro, pronto da mostrare (PNG in formato testo). */
  anteprima?: string
}

/** Crea un timbro da un rettangolo di scena (le coordinate possono essere invertite). */
export function creaTimbro(
  nome: string,
  scena: Scena,
  x0: number,
  y0: number,
  x1: number,
  y1: number,
  anteprima?: string | null
): Timbro {
  const timbro: Timbro = {
    nome: nomePulito(nome),
    blocco: copiaBlocco(scena, x0, y0, x1, y1)
  }
  const disegnino = anteprimaValida(anteprima)
  if (disegnino) timbro.anteprima = disegnino
  return timbro
}

/**
 * Tiene la miniatura solo se e' davvero un PNG in formato testo: un file
 * rovinato non deve rompere l'elenco.
 */
export function anteprimaValida(valore: unknown): string | undefined {
  if (typeof valore !== 'string') return undefined
  if (!valore.startsWith('data:image/png;base64,')) return undefined
  if (valore.length > LUNGHEZZA_MASSIMA_ANTEPRIMA) return undefined
  return valore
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

  const timbro: Timbro = { nome: nomePulito(possibile.nome), blocco: { w, h, dati: tile } }
  const disegnino = anteprimaValida((possibile as { anteprima?: unknown }).anteprima)
  if (disegnino) timbro.anteprima = disegnino
  return timbro
}

/** Quanti tile pieni (non vuoti) ha il timbro. */
export function tilePieniTimbro(t: Timbro): number {
  return t.blocco.dati.filter((v) => v >= 0).length
}

/** Riga da mostrare accanto al nome. */
export function descriviTimbro(timbro: Timbro): string {
  const pieni = tilePieniTimbro(timbro)
  const misure = { w: timbro.blocco.w, h: timbro.blocco.h }
  if (pieni === 1) return t('{w} x {h} tile, 1 pieno', misure)
  return t('{w} x {h} tile, {n} pieni', { ...misure, n: pieni })
}

/** Rilegge l'elenco intero, saltando le voci rovinate. */
export function normalizzaElencoTimbri(dati: unknown): Timbro[] {
  if (!Array.isArray(dati)) return []
  return dati.map(normalizzaTimbro).filter((t): t is Timbro => t !== null)
}
