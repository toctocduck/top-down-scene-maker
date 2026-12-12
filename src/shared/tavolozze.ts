// Le tavolozze dei colori.
//
// Un tile da 8x8 pixel può usare al massimo quattro colori. Su Game Boy Color
// non c'è un solo insieme di colori: ogni tile pesca da una tavolozza, e una
// scena può averne fino a otto diverse. Così un prato può essere verde, un
// tetto rosso e il mare blu nello stesso sfondo.
//
// Questo file tiene le tavolozze pronte (una per categoria del kit, più alcune
// per disegnare sprite e tile) e i calcoli che servono a controllare se una
// scena sta dentro le regole di GB Studio.

/** Quattro colori, dal più scuro al più chiaro. */
export interface Tavolozza {
  id: string
  nome: string
  colori: readonly [string, string, string, string]
}

export const TAVOLOZZE: readonly Tavolozza[] = [
  // --------------------------- Kit: esterni ---------------------------
  { id: 'prato', nome: 'Prato', colori: ['#102010', '#285028', '#609838', '#a8d070'] },
  { id: 'mare', nome: 'Mare', colori: ['#081828', '#205070', '#3898b8', '#a0e0e8'] },
  { id: 'pietra', nome: 'Pietra', colori: ['#201810', '#584838', '#988060', '#e0d0b0'] },
  { id: 'tegole', nome: 'Tegole', colori: ['#281008', '#682818', '#b84830', '#e89868'] },
  { id: 'bosco', nome: 'Bosco', colori: ['#081808', '#204820', '#488838', '#90c868'] },
  { id: 'roccia', nome: 'Roccia', colori: ['#181820', '#484850', '#808090', '#c8c8d8'] },
  { id: 'vetro', nome: 'Vetro', colori: ['#081820', '#204860', '#4888a8', '#a8d8e8'] },
  { id: 'campagna', nome: 'Campagna', colori: ['#201808', '#584028', '#a07840', '#e0c078'] },
  { id: 'grotta', nome: 'Grotta', colori: ['#100818', '#382848', '#685080', '#b8a8d0'] },
  { id: 'sabbia', nome: 'Sabbia', colori: ['#281808', '#785828', '#c8a058', '#f0e0b0'] },
  { id: 'neve', nome: 'Neve', colori: ['#182030', '#486880', '#98c0d8', '#f0f8f8'] },
  { id: 'asfalto', nome: 'Asfalto', colori: ['#101418', '#384048', '#707880', '#c0c8d0'] },
  { id: 'insegne', nome: 'Insegne', colori: ['#200818', '#782040', '#c84860', '#f0b0c0'] },

  // --------------------------- Kit: interni ---------------------------
  { id: 'legno', nome: 'Legno', colori: ['#181008', '#483020', '#886038', '#d8b080'] },
  { id: 'mobili', nome: 'Mobili', colori: ['#100808', '#382018', '#684828', '#b88858'] },
  { id: 'ceramica', nome: 'Ceramica', colori: ['#101820', '#385058', '#7898a8', '#e8f0f0'] },

  // --------------------- Da usare per sprite e tile ---------------------
  // La prima è quella predefinita di GB Studio: quattro verdi.
  { id: 'gb', nome: 'GB Studio (verde)', colori: ['#071821', '#306850', '#86c06c', '#e0f8cf'] },
  { id: 'dmg', nome: 'Game Boy grigio', colori: ['#101410', '#485448', '#98a090', '#e8f0e0'] },
  { id: 'notte', nome: 'Notte', colori: ['#080818', '#202850', '#4858a0', '#a8b8f0'] },
  { id: 'tramonto', nome: 'Tramonto', colori: ['#281020', '#682840', '#c05058', '#f0b068'] },
  { id: 'fuoco', nome: 'Fuoco', colori: ['#200800', '#681808', '#c83808', '#f8b848'] }
]

/** La tavolozza predefinita: i quattro verdi di GB Studio. */
export const TAVOLOZZA_BASE: Tavolozza = TAVOLOZZE.find((t) => t.id === 'gb') as Tavolozza

export function trovaTavolozza(id: string): Tavolozza {
  return TAVOLOZZE.find((t) => t.id === id) ?? TAVOLOZZA_BASE
}

/** I quattro colori di una tavolozza in RGB, pronti per disegnare. */
export function rgbTavolozza(t: Tavolozza): ReadonlyArray<readonly [number, number, number]> {
  return t.colori.map(rgbDaHex)
}

/** "#306850" diventa [48, 104, 80]. */
export function rgbDaHex(hex: string): [number, number, number] {
  const n = Number.parseInt(hex.replace('#', ''), 16)
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255]
}

/** [48, 104, 80] diventa "#306850". */
export function hexDaRgb(r: number, g: number, b: number): string {
  const dentro = (v: number): string => Math.max(0, Math.min(255, Math.round(v))).toString(16).padStart(2, '0')
  return `#${dentro(r)}${dentro(g)}${dentro(b)}`
}

// ---------------------- Controlli sulle scene ----------------------

/** Quanti colori diversi contiene un tile del tileset. */
export function coloriDelTile(tileset: { larghezza: number; altezza: number; dati: Uint8ClampedArray }, indice: number, colonne: number): string[] {
  const x0 = (indice % colonne) * 8
  const y0 = Math.floor(indice / colonne) * 8
  const visti = new Set<string>()
  for (let y = 0; y < 8; y++) {
    for (let x = 0; x < 8; x++) {
      const i = ((y0 + y) * tileset.larghezza + (x0 + x)) * 4
      visti.add(hexDaRgb(tileset.dati[i], tileset.dati[i + 1], tileset.dati[i + 2]))
    }
  }
  return [...visti].sort()
}

export interface TavolozzaInUso {
  /** I colori della tavolozza, dal più scuro al più chiaro. */
  colori: string[]
  /** Quanti tile della scena la usano. */
  tile: number
}

export interface AnalisiColori {
  /** Le tavolozze che servono davvero alla scena, dalla più usata. */
  tavolozze: TavolozzaInUso[]
  /** Quanti tile usati nella scena hanno più di quattro colori (dovrebbe essere 0). */
  tileTroppiColori: number
  /** Quanti colori diversi compaiono in tutto. */
  colori: number
}

/**
 * Raggruppa gli insiemi di colori dei tile in tavolozze da quattro.
 * GB Studio fa lo stesso quando gli dai un'immagine a colori: raggruppa i tile
 * che stanno negli stessi quattro colori.
 */
export function raggruppaInTavolozze(insiemi: string[][]): string[][] {
  const ordinati = [...insiemi].sort((a, b) => b.length - a.length)
  const gruppi: string[][] = []
  for (const insieme of ordinati) {
    let messo = false
    for (const gruppo of gruppi) {
      const uniti = new Set([...gruppo, ...insieme])
      if (uniti.size <= 4) {
        gruppo.push(...insieme.filter((c) => !gruppo.includes(c)))
        messo = true
        break
      }
    }
    if (!messo) gruppi.push([...insieme])
  }
  // Colori dal più scuro al più chiaro, così si leggono come una scala.
  for (const gruppo of gruppi) {
    gruppo.sort((a, b) => luminosita(a) - luminosita(b))
  }
  return gruppi
}

function luminosita(hex: string): number {
  const [r, g, b] = rgbDaHex(hex)
  return r * 0.3 + g * 0.59 + b * 0.11
}

/** Analizza i colori di una scena: tavolozze, tile fuori regola, colori in tutto. */
export function analizzaColoriScena(
  scena: { colonne: number; righe: number; tile: number[] },
  tileset: { larghezza: number; altezza: number; dati: Uint8ClampedArray } | null
): AnalisiColori {
  if (!tileset) return { tavolozze: [], tileTroppiColori: 0, colori: 0 }
  const colonne = Math.max(1, Math.floor(tileset.larghezza / 8))
  const perIndice = new Map<number, string[]>()
  const uso = new Map<number, number>()
  let tileTroppiColori = 0

  for (const indice of scena.tile) {
    if (indice < 0) continue
    if (Math.floor(indice / colonne) * 8 + 8 > tileset.altezza) continue
    uso.set(indice, (uso.get(indice) ?? 0) + 1)
    if (!perIndice.has(indice)) {
      const colori = coloriDelTile(tileset, indice, colonne)
      perIndice.set(indice, colori)
      if (colori.length > 4) tileTroppiColori++
    }
  }

  // Quante volte compare ogni insieme di colori, per raggruppare i tile che
  // usano gli stessi colori.
  const insiemi: Array<{ colori: string[]; tile: number }> = []
  for (const [indice, quanti] of uso) {
    const colori = perIndice.get(indice) ?? []
    const trovato = insiemi.find((i) => i.colori.join(',') === colori.join(','))
    if (trovato) trovato.tile += quanti
    else insiemi.push({ colori, tile: quanti })
  }

  const gruppi = raggruppaInTavolozze(insiemi.map((i) => i.colori))
  const tavolozze: TavolozzaInUso[] = gruppi.map((colori) => {
    const tile = insiemi
      .filter((i) => i.colori.every((c) => colori.includes(c)))
      .reduce((somma, i) => somma + i.tile, 0)
    return { colori, tile }
  })
  tavolozze.sort((a, b) => b.tile - a.tile)

  const tutti = new Set<string>()
  for (const i of insiemi) for (const c of i.colori) tutti.add(c)

  return { tavolozze, tileTroppiColori, colori: tutti.size }
}

/**
 * Riduce ogni tile a quattro colori al massimo, come chiede GB Studio.
 * Serve ai tileset importati: se un tile ha più di quattro colori, tiene i
 * quattro più usati e avvicina gli altri al più simile. Restituisce quanti
 * tile ha dovuto cambiare.
 */
export function riduciTilesetAQuattroColori(tileset: {
  larghezza: number
  altezza: number
  dati: Uint8ClampedArray
}): number {
  const colonne = Math.max(1, Math.floor(tileset.larghezza / 8))
  const righe = Math.floor(tileset.altezza / 8)
  let cambiati = 0

  for (let indice = 0; indice < colonne * righe; indice++) {
    const x0 = (indice % colonne) * 8
    const y0 = Math.floor(indice / colonne) * 8
    const conteggi = new Map<string, number>()
    for (let y = 0; y < 8; y++) {
      for (let x = 0; x < 8; x++) {
        const i = ((y0 + y) * tileset.larghezza + (x0 + x)) * 4
        const chiave = hexDaRgb(tileset.dati[i], tileset.dati[i + 1], tileset.dati[i + 2])
        conteggi.set(chiave, (conteggi.get(chiave) ?? 0) + 1)
      }
    }
    if (conteggi.size <= 4) continue

    const tenuti = [...conteggi.entries()]
      .sort((a, b) => b[1] - a[1])
      .slice(0, 4)
      .map(([colore]) => colore)
    const tenutiRgb = tenuti.map(rgbDaHex)

    for (let y = 0; y < 8; y++) {
      for (let x = 0; x < 8; x++) {
        const i = ((y0 + y) * tileset.larghezza + (x0 + x)) * 4
        const r = tileset.dati[i]
        const g = tileset.dati[i + 1]
        const b = tileset.dati[i + 2]
        const chiave = hexDaRgb(r, g, b)
        if (tenuti.includes(chiave)) continue
        let migliore = tenutiRgb[0]
        let distanza = Number.POSITIVE_INFINITY
        for (const colore of tenutiRgb) {
          const d =
            (r - colore[0]) * (r - colore[0]) * 0.3 +
            (g - colore[1]) * (g - colore[1]) * 0.59 +
            (b - colore[2]) * (b - colore[2]) * 0.11
          if (d < distanza) {
            distanza = d
            migliore = colore
          }
        }
        tileset.dati[i] = migliore[0]
        tileset.dati[i + 1] = migliore[1]
        tileset.dati[i + 2] = migliore[2]
      }
    }
    cambiati++
  }

  return cambiati
}
