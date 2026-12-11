// Il "modello" della scena: la griglia di tile.
// Nessun riferimento a finestre o disegno: qui ci sono solo dati e calcoli,
// cosi' possiamo verificarli con i test automatici.

/** Un tile della scena: -1 significa "vuoto" (verra' esportato come colore chiaro). */
export const TILE_VUOTO = -1

/** Lato di un tile in pixel. Su Game Boy e' sempre 8. */
export const LATO_TILE = 8

/** Larghezza di una schermata Game Boy in pixel. */
export const LARGHEZZA_SCHERMO = 160

/** Altezza di una schermata Game Boy in pixel. */
export const ALTEZZA_SCHERMO = 144

export type TipoOggetto = 'attore' | 'trigger' | 'uscita'

export interface OggettoScena {
  id: string
  tipo: TipoOggetto
  nome: string
  /** Posizione e dimensione in pixel dell'immagine. */
  x: number
  y: number
  w: number
  h: number
}

export interface Guida {
  id: string
  asse: 'verticale' | 'orizzontale'
  /** Posizione in pixel: la x per una guida verticale, la y per una orizzontale. */
  posizione: number
}

export interface Scena {
  colonne: number
  righe: number
  /** Una voce per tile, riga per riga: indice del tile nel tileset, oppure -1. */
  tile: number[]
}

/** Il tileset e' un'immagine di tile 8x8 affiancati; qui ne teniamo i pixel. */
export interface Tileset {
  larghezza: number
  altezza: number
  dati: Uint8ClampedArray
}

/** Quanti tile contiene il tileset, in orizzontale. */
export function colonneTileset(ts: Tileset): number {
  return Math.floor(ts.larghezza / LATO_TILE)
}

/** Quanti tile contiene il tileset, in totale. */
export function totaleTileTileset(ts: Tileset): number {
  return colonneTileset(ts) * Math.floor(ts.altezza / LATO_TILE)
}

/** Crea una scena vuota. */
export function creaScena(colonne: number, righe: number): Scena {
  return { colonne, righe, tile: new Array(colonne * righe).fill(TILE_VUOTO) }
}

/** Vero se le coordinate sono dentro la scena. */
export function dentroScena(scena: Scena, cx: number, cy: number): boolean {
  return cx >= 0 && cy >= 0 && cx < scena.colonne && cy < scena.righe
}

/** Legge il tile in una certa colonna/riga. Fuori scena restituisce -1. */
export function leggiTile(scena: Scena, cx: number, cy: number): number {
  if (!dentroScena(scena, cx, cy)) return TILE_VUOTO
  return scena.tile[cy * scena.colonne + cx]
}

/** Scrive un tile. Restituisce true se qualcosa e' cambiato davvero. */
export function scriviTile(scena: Scena, cx: number, cy: number, valore: number): boolean {
  if (!dentroScena(scena, cx, cy)) return false
  const i = cy * scena.colonne + cx
  if (scena.tile[i] === valore) return false
  scena.tile[i] = valore
  return true
}

/**
 * Cambia la dimensione della scena senza perdere il disegno:
 * quello che c'era resta in alto a sinistra.
 */
export function ridimensionaScena(scena: Scena, nuoveColonne: number, nuoveRighe: number): Scena {
  const nuova = creaScena(nuoveColonne, nuoveRighe)
  const colonneDaCopiare = Math.min(nuoveColonne, scena.colonne)
  const righeDaCopiare = Math.min(nuoveRighe, scena.righe)
  for (let y = 0; y < righeDaCopiare; y++) {
    for (let x = 0; x < colonneDaCopiare; x++) {
      nuova.tile[y * nuoveColonne + x] = scena.tile[y * scena.colonne + x]
    }
  }
  return nuova
}

/**
 * Disegna una linea di tile tra due punti (serve al trascinamento del pennello:
 * senza questo, muovendo il mouse in fretta resterebbero dei buchi).
 * Restituisce quanti tile sono cambiati.
 */
export function lineaTile(
  scena: Scena,
  daX: number,
  daY: number,
  aX: number,
  aY: number,
  valore: number
): number {
  let cambiati = 0
  const passi = Math.max(Math.abs(aX - daX), Math.abs(aY - daY)) || 1
  for (let i = 0; i <= passi; i++) {
    const x = Math.round(daX + ((aX - daX) * i) / passi)
    const y = Math.round(daY + ((aY - daY) * i) / passi)
    if (scriviTile(scena, x, y, valore)) cambiati++
  }
  return cambiati
}

/**
 * Riempimento ("secchio"): colora tutta l'area collegata che ha lo stesso tile
 * del punto su cui hai cliccato. Restituisce quanti tile sono cambiati.
 */
export function riempiArea(scena: Scena, partenzaX: number, partenzaY: number, valore: number): number {
  if (!dentroScena(scena, partenzaX, partenzaY)) return 0
  const bersaglio = leggiTile(scena, partenzaX, partenzaY)
  if (bersaglio === valore) return 0
  let cambiati = 0
  const inAttesa: number[] = [partenzaX, partenzaY]
  const visti = new Set<number>()
  while (inAttesa.length > 0) {
    const y = inAttesa.pop() as number
    const x = inAttesa.pop() as number
    if (!dentroScena(scena, x, y)) continue
    const chiave = y * scena.colonne + x
    if (visti.has(chiave)) continue
    visti.add(chiave)
    if (scena.tile[chiave] !== bersaglio) continue
    scena.tile[chiave] = valore
    cambiati++
    inAttesa.push(x + 1, y, x - 1, y, x, y + 1, x, y - 1)
  }
  return cambiati
}

/** Copia una porzione rettangolare di tile (per copia/incolla). */
export interface BloccoTile {
  w: number
  h: number
  dati: number[]
}

export function copiaBlocco(
  scena: Scena,
  x0: number,
  y0: number,
  x1: number,
  y1: number
): BloccoTile {
  const sx = Math.min(x0, x1)
  const sy = Math.min(y0, y1)
  const dx = Math.max(x0, x1)
  const dy = Math.max(y0, y1)
  const w = dx - sx + 1
  const h = dy - sy + 1
  const dati = new Array(w * h).fill(TILE_VUOTO)
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      dati[y * w + x] = leggiTile(scena, sx + x, sy + y)
    }
  }
  return { w, h, dati }
}

/** Incolla un blocco di tile con l'angolo in alto a sinistra in (x0, y0). */
export function incollaBlocco(scena: Scena, blocco: BloccoTile, x0: number, y0: number): number {
  let cambiati = 0
  for (let y = 0; y < blocco.h; y++) {
    for (let x = 0; x < blocco.w; x++) {
      if (scriviTile(scena, x0 + x, y0 + y, blocco.dati[y * blocco.w + x])) cambiati++
    }
  }
  return cambiati
}

/** Cancella tutti i tile di un rettangolo (li rende vuoti). */
export function svuotaBlocco(
  scena: Scena,
  x0: number,
  y0: number,
  x1: number,
  y1: number
): number {
  let cambiati = 0
  for (let y = Math.min(y0, y1); y <= Math.max(y0, y1); y++) {
    for (let x = Math.min(x0, x1); x <= Math.max(x0, x1); x++) {
      if (scriviTile(scena, x, y, TILE_VUOTO)) cambiati++
    }
  }
  return cambiati
}

/**
 * Quanti tile diversi compaiono nella scena. GB Studio ne accetta al massimo
 * 192 (o 384 in modalita' "solo colore"): e' un limite di memoria del Game Boy.
 */
export function contaTileUnici(scena: Scena): number {
  const visti = new Set<number>()
  for (const t of scena.tile) {
    if (t >= 0) visti.add(t)
  }
  return visti.size
}

/**
 * Compone l'immagine finale in pixel RGBA pronta da salvare come PNG.
 * Fuori dalla sceneggiatura non esiste: ogni pixel ha un colore, il piu' chiaro
 * dove non hai disegnato nulla.
 */
export function componiPixels(scena: Scena, ts: Tileset | null): Uint8ClampedArray {
  const larghezza = scena.colonne * LATO_TILE
  const altezza = scena.righe * LATO_TILE
  const uscita = new Uint8ClampedArray(larghezza * altezza * 4)

  // Partenza: tutto del colore piu' chiaro (#e0f8cf).
  for (let i = 0; i < uscita.length; i += 4) {
    uscita[i] = 224
    uscita[i + 1] = 248
    uscita[i + 2] = 207
    uscita[i + 3] = 255
  }
  if (!ts) return uscita

  const colonneTs = colonneTileset(ts)
  if (colonneTs === 0) return uscita

  for (let cy = 0; cy < scena.righe; cy++) {
    for (let cx = 0; cx < scena.colonne; cx++) {
      const indice = scena.tile[cy * scena.colonne + cx]
      if (indice < 0) continue
      const tsX = (indice % colonneTs) * LATO_TILE
      const tsY = Math.floor(indice / colonneTs) * LATO_TILE
      if (tsY + LATO_TILE > ts.altezza) continue
      const destX = cx * LATO_TILE
      const destY = cy * LATO_TILE
      for (let y = 0; y < LATO_TILE; y++) {
        for (let x = 0; x < LATO_TILE; x++) {
          const src = ((tsY + y) * ts.larghezza + (tsX + x)) * 4
          const dst = ((destY + y) * larghezza + (destX + x)) * 4
          uscita[dst] = ts.dati[src]
          uscita[dst + 1] = ts.dati[src + 1]
          uscita[dst + 2] = ts.dati[src + 2]
          uscita[dst + 3] = 255
        }
      }
    }
  }
  return uscita
}

/** Il file JSON che accompagna il PNG: dove stanno gli oggetti, in tile. */
/**
 * Unisce due tileset in uno: prima tutti i tile del primo, nello stesso ordine,
 * poi quelli del secondo che non ci sono gia'. Gli indici del primo tileset non
 * cambiano, quindi una scena continua a puntare ai suoi tile.
 *
 * La mappa dice, per ogni tile del secondo tileset, che indice ha in quello
 * unito: serve a posare un blocco (per esempio un edificio) senza toccare il
 * disegno che c'e' gia'.
 */
export function unisciTileset(
  base: Tileset,
  aggiunta: Tileset
): { tileset: Tileset; mappa: number[] } {
  const colonneBase = Math.max(1, colonneTileset(base))
  const totaleBase = totaleTileTileset(base)
  const totaleAggiunta = totaleTileTileset(aggiunta)

  // I tile come byte, per confrontarli e ricopiarli.
  const tileDi = (ts: Tileset, indice: number): Uint8ClampedArray => {
    const colonne = Math.max(1, colonneTileset(ts))
    const x0 = (indice % colonne) * LATO_TILE
    const y0 = Math.floor(indice / colonne) * LATO_TILE
    const byte = new Uint8ClampedArray(LATO_TILE * LATO_TILE * 4)
    for (let y = 0; y < LATO_TILE; y++) {
      for (let x = 0; x < LATO_TILE; x++) {
        const da = ((y0 + y) * ts.larghezza + (x0 + x)) * 4
        const a = (y * LATO_TILE + x) * 4
        byte[a] = ts.dati[da] ?? 0
        byte[a + 1] = ts.dati[da + 1] ?? 0
        byte[a + 2] = ts.dati[da + 2] ?? 0
        byte[a + 3] = ts.dati[da + 3] ?? 255
      }
    }
    return byte
  }

  const uguali = (a: Uint8ClampedArray, b: Uint8ClampedArray): boolean => {
    for (let i = 0; i < a.length; i++) if (a[i] !== b[i]) return false
    return true
  }

  const tile: Uint8ClampedArray[] = []
  for (let i = 0; i < totaleBase; i++) tile.push(tileDi(base, i))

  const mappa: number[] = []
  for (let i = 0; i < totaleAggiunta; i++) {
    const byte = tileDi(aggiunta, i)
    const trovato = tile.findIndex((esistente) => uguali(esistente, byte))
    if (trovato >= 0) {
      mappa.push(trovato)
      continue
    }
    mappa.push(tile.length)
    tile.push(byte)
  }

  // Il nuovo tileset: stessa larghezza, altezza che cresce quanto basta.
  const righe = Math.max(1, Math.ceil(tile.length / colonneBase))
  const larghezza = colonneBase * LATO_TILE
  const altezza = righe * LATO_TILE
  const dati = new Uint8ClampedArray(larghezza * altezza * 4)
  // Le caselle che avanzano restano del colore piu' chiaro, come uno sfondo.
  for (let i = 0; i < dati.length; i += 4) {
    dati[i] = 224
    dati[i + 1] = 248
    dati[i + 2] = 207
    dati[i + 3] = 255
  }
  tile.forEach((byte, indice) => {
    const x0 = (indice % colonneBase) * LATO_TILE
    const y0 = Math.floor(indice / colonneBase) * LATO_TILE
    for (let y = 0; y < LATO_TILE; y++) {
      for (let x = 0; x < LATO_TILE; x++) {
        const a = (y * LATO_TILE + x) * 4
        const da = ((y0 + y) * larghezza + (x0 + x)) * 4
        dati[da] = byte[a]
        dati[da + 1] = byte[a + 1]
        dati[da + 2] = byte[a + 2]
        dati[da + 3] = byte[a + 3]
      }
    }
  })

  return { tileset: { larghezza, altezza, dati }, mappa }
}

export interface EsportazioneOggetti {
  scena: { colonne: number; righe: number; larghezzaPx: number; altezzaPx: number }
  oggetti: Array<{
    nome: string
    tipo: TipoOggetto
    x: number
    y: number
    larghezza: number
    altezza: number
  }>
}

export function esportaOggetti(scena: Scena, oggetti: OggettoScena[]): EsportazioneOggetti {
  return {
    scena: {
      colonne: scena.colonne,
      righe: scena.righe,
      larghezzaPx: scena.colonne * LATO_TILE,
      altezzaPx: scena.righe * LATO_TILE
    },
    oggetti: oggetti.map((o) => ({
      nome: o.nome,
      tipo: o.tipo,
      x: Math.round(o.x / LATO_TILE),
      y: Math.round(o.y / LATO_TILE),
      larghezza: Math.max(1, Math.round(o.w / LATO_TILE)),
      altezza: Math.max(1, Math.round(o.h / LATO_TILE))
    }))
  }
}
