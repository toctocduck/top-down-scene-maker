// I quattro colori ufficiali di GB Studio.
// Un'immagine per Game Boy Color puo' usare SOLO questi quattro colori.
// Se ne compare un quinto, GB Studio lo sostituisce con il piu' simile:
// meglio impedirlo subito, cosi' quello che vedi e' quello che otterrai.
export const COLORI_GB = ['#071821', '#306850', '#86c06c', '#e0f8cf'] as const

// Gli stessi colori in forma RGB, comoda per i calcoli.
export const RGB_GB: ReadonlyArray<readonly [number, number, number]> = [
  [7, 24, 33],
  [48, 104, 80],
  [134, 192, 108],
  [224, 248, 207]
]

/** Nomi leggibili dei quattro colori, usati nell'interfaccia. */
export const NOMI_COLORI = ['piu\u0300 scuro', 'scuro', 'chiaro', 'piu\u0300 chiaro'] as const

/**
 * Dato un colore qualsiasi, restituisce quale dei quattro colori Game Boy
 * gli assomiglia di piu' (0 = il piu' scuro, 3 = il piu' chiaro).
 */
export function indiceColorePiuVicino(r: number, g: number, b: number): number {
  let migliore = 0
  let distanzaMigliore = Number.POSITIVE_INFINITY
  for (let i = 0; i < RGB_GB.length; i++) {
    const [cr, cg, cb] = RGB_GB[i]
    // Distanza percettiva semplificata: l'occhio e' piu' sensibile al verde.
    const dr = r - cr
    const dg = g - cg
    const db = b - cb
    const distanza = dr * dr * 0.3 + dg * dg * 0.59 + db * db * 0.11
    if (distanza < distanzaMigliore) {
      distanzaMigliore = distanza
      migliore = i
    }
  }
  return migliore
}

/** Vero se il pixel usa esattamente uno dei quattro colori ufficiali. */
export function eColoreUfficiale(r: number, g: number, b: number): boolean {
  return RGB_GB.some(([cr, cg, cb]) => cr === r && cg === g && cb === b)
}

/**
 * Trasforma un'immagine qualsiasi nei soli quattro colori ufficiali.
 * Va chiamata una volta sola, quando importi un tileset: da quel momento
 * tutto cio' che disegni e' gia' a norma.
 *
 * Restituisce quanti pixel sono stati cambiati (0 = era gia' a posto).
 */
export function quantizzaPixels(dati: Uint8ClampedArray): number {
  let cambiati = 0
  for (let i = 0; i < dati.length; i += 4) {
    const a = dati[i + 3]
    // Un pixel trasparente diventa il colore piu' chiaro: gli sfondi GB non
    // hanno trasparenza, ogni punto deve avere un colore.
    if (a < 128) {
      dati[i] = RGB_GB[3][0]
      dati[i + 1] = RGB_GB[3][1]
      dati[i + 2] = RGB_GB[3][2]
      dati[i + 3] = 255
      cambiati++
      continue
    }
    const r = dati[i]
    const g = dati[i + 1]
    const b = dati[i + 2]
    if (!eColoreUfficiale(r, g, b)) {
      const [nr, ng, nb] = RGB_GB[indiceColorePiuVicino(r, g, b)]
      dati[i] = nr
      dati[i + 1] = ng
      dati[i + 2] = nb
      cambiati++
    }
    dati[i + 3] = 255
  }
  return cambiati
}

/** Converte "#071821" in [7, 24, 33]. */
export function hexToRgb(hex: string): [number, number, number] {
  const n = Number.parseInt(hex.replace('#', ''), 16)
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255]
}
