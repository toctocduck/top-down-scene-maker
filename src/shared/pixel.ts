// Il disegno di un singolo asset: una griglia di pixel, ognuno con uno dei
// quattro colori Game Boy (0 = il piu' scuro, 3 = il piu' chiaro).
//
// Qui non c'e' niente che tocchi lo schermo o i file: sono solo numeri.
// Cosi' le regole (riempi, specchio, contorno...) si possono provare da sole.

/** Quanti colori si possono usare in un disegno. */
export const COLORI_DISPONIBILI = 4

/**
 * Il valore che significa "qui non c'e' niente".
 * Gli sprite per GB Studio hanno bisogno di uno sfondo trasparente: il Game Boy
 * mostra il colore 0 come trasparente, ma l'immagine deve avere davvero i buchi.
 */
export const TRASPARENTE = COLORI_DISPONIBILI

/** Quanti valori puo' avere un pixel: i 4 colori piu' il trasparente. */
export const VALORI_PIXEL = COLORI_DISPONIBILI + 1

/** Il lato massimo, in pixel, di un asset disegnato a mano. */
export const LATO_MASSIMO = 128

export interface Disegno {
  colonne: number
  righe: number
  /** Un indice di colore (0..3) per ogni pixel, riga per riga. */
  pixel: number[]
}

/** Tiene un numero dentro i limiti ammessi. */
function limita(valore: number, minimo: number, massimo: number): number {
  if (!Number.isFinite(valore)) return minimo
  return Math.max(minimo, Math.min(massimo, Math.round(valore)))
}

/** Crea un disegno tutto di un colore solo. */
export function creaDisegno(colonne: number, righe: number, fondo = 3): Disegno {
  const larghezza = limita(colonne, 1, LATO_MASSIMO)
  const altezza = limita(righe, 1, LATO_MASSIMO)
  const colore = limita(fondo, 0, TRASPARENTE)
  return { colonne: larghezza, righe: altezza, pixel: new Array(larghezza * altezza).fill(colore) }
}

/** Una copia indipendente: serve per annullare senza rovinare il disegno. */
export function copiaDisegno(d: Disegno): Disegno {
  return { colonne: d.colonne, righe: d.righe, pixel: d.pixel.slice() }
}

/** Vero se il punto e' dentro il disegno. */
export function dentroDisegno(d: Disegno, x: number, y: number): boolean {
  return x >= 0 && y >= 0 && x < d.colonne && y < d.righe
}

/** Il colore di un pixel, oppure -1 se il punto e' fuori. */
export function leggiPixel(d: Disegno, x: number, y: number): number {
  if (!dentroDisegno(d, x, y)) return -1
  return d.pixel[y * d.colonne + x]
}

/** Colora un pixel. Restituisce vero se qualcosa e' cambiato davvero. */
export function mettiPixel(d: Disegno, x: number, y: number, colore: number): boolean {
  if (!dentroDisegno(d, x, y)) return false
  const nuovo = limita(colore, 0, TRASPARENTE)
  const indice = y * d.colonne + x
  if (d.pixel[indice] === nuovo) return false
  d.pixel[indice] = nuovo
  return true
}

/**
 * Riempie di colore la zona collegata che ha lo stesso colore del punto
 * cliccato (il classico "secchio"). Restituisce quanti pixel ha cambiato.
 */
export function riempi(d: Disegno, x: number, y: number, colore: number): number {
  if (!dentroDisegno(d, x, y)) return 0
  const nuovo = limita(colore, 0, TRASPARENTE)
  const partenza = d.pixel[y * d.colonne + x]
  if (partenza === nuovo) return 0

  let cambiati = 0
  const pila: number[] = [y * d.colonne + x]
  while (pila.length > 0) {
    const indice = pila.pop() as number
    if (d.pixel[indice] !== partenza) continue
    d.pixel[indice] = nuovo
    cambiati++
    const px = indice % d.colonne
    const py = Math.floor(indice / d.colonne)
    if (px > 0) pila.push(indice - 1)
    if (px < d.colonne - 1) pila.push(indice + 1)
    if (py > 0) pila.push(indice - d.colonne)
    if (py < d.righe - 1) pila.push(indice + d.colonne)
  }
  return cambiati
}

/** Rimette il disegno allo specchio, come davanti a una fotografia. */
export function specchia(d: Disegno, asse: 'orizzontale' | 'verticale' = 'orizzontale'): void {
  for (let y = 0; y < d.righe; y++) {
    for (let x = 0; x < d.colonne; x++) {
      let sx: number
      let sy: number
      if (asse === 'orizzontale') {
        sx = d.colonne - 1 - x
        sy = y
      } else {
        sx = x
        sy = d.righe - 1 - y
      }
      // Si scambiano solo le coppie, altrimenti il secondo passaggio annulla il primo.
      if (sy * d.colonne + sx > y * d.colonne + x) {
        const indice = y * d.colonne + x
        const altro = sy * d.colonne + sx
        const salvo = d.pixel[indice]
        d.pixel[indice] = d.pixel[altro]
        d.pixel[altro] = salvo
      }
    }
  }
}

/** Scambia i colori fra loro: il nero diventa bianco, il chiaro diventa scuro. */
export function inverti(d: Disegno): void {
  const mappa = [3, 2, 1, 0, TRASPARENTE]
  for (let i = 0; i < d.pixel.length; i++) d.pixel[i] = mappa[d.pixel[i]] ?? d.pixel[i]
}

/**
 * Disegna un contorno attorno alla figura, lasciando stare lo sfondo.
 * "Sfondo" e' il colore indicato: si contornano i pixel che NON lo sono.
 */
export function contorno(d: Disegno, colore: number, sfondo: number): number {
  const nuovo = limita(colore, 0, COLORI_DISPONIBILI - 1)
  const da = limita(sfondo, 0, TRASPARENTE)
  if (nuovo === da) return 0
  // Sfondo e' sia il colore scelto sia il trasparente: si contorna la figura.
  const eSfondo = (valore: number): boolean => valore === da || valore === TRASPARENTE
  const cambi: number[] = []
  for (let y = 0; y < d.righe; y++) {
    for (let x = 0; x < d.colonne; x++) {
      const qui = leggiPixel(d, x, y)
      if (qui === -1 || !eSfondo(qui)) continue
      const vicino =
        (leggiPixel(d, x - 1, y) !== -1 && !eSfondo(leggiPixel(d, x - 1, y))) ||
        (leggiPixel(d, x + 1, y) !== -1 && !eSfondo(leggiPixel(d, x + 1, y))) ||
        (leggiPixel(d, x, y - 1) !== -1 && !eSfondo(leggiPixel(d, x, y - 1))) ||
        (leggiPixel(d, x, y + 1) !== -1 && !eSfondo(leggiPixel(d, x, y + 1)))
      if (vicino) cambi.push(y * d.colonne + x)
    }
  }
  for (const indice of cambi) d.pixel[indice] = nuovo
  return cambi.length
}

/**
 * Cambia le dimensioni mantenendo il disegno nell'angolo in alto a sinistra.
 * Il resto viene riempito con il colore di fondo indicato.
 */
export function ridimensionaDisegno(d: Disegno, colonne: number, righe: number, fondo = 3): Disegno {
  const nuovo = creaDisegno(colonne, righe, fondo)
  for (let y = 0; y < Math.min(d.righe, nuovo.righe); y++) {
    for (let x = 0; x < Math.min(d.colonne, nuovo.colonne); x++) {
      nuovo.pixel[y * nuovo.colonne + x] = d.pixel[y * d.colonne + x]
    }
  }
  return nuovo
}

/** Taglia una porzione del disegno (usato per ridurre un foglio a un solo tile). */
export function ritaglia(d: Disegno, x: number, y: number, colonne: number, righe: number): Disegno {
  const nuovo = creaDisegno(colonne, righe, 3)
  for (let cy = 0; cy < nuovo.righe; cy++) {
    for (let cx = 0; cx < nuovo.colonne; cx++) {
      nuovo.pixel[cy * nuovo.colonne + cx] = Math.max(0, leggiPixel(d, x + cx, y + cy))
    }
  }
  return nuovo
}

/** Il disegno come elenco di righe di testo: serve per le prove automatiche. */
export function testoDaDisegno(d: Disegno): string[] {
  const segni = ['.', 'o', '+', '#']
  const righe: string[] = []
  for (let y = 0; y < d.righe; y++) {
    let riga = ''
    for (let x = 0; x < d.colonne; x++) riga += segni[d.pixel[y * d.colonne + x]]
    righe.push(riga)
  }
  return righe
}

/** Il contrario di testoDaDisegno: disegna partendo da righe di testo. */
export function disegnoDaTesto(righe: string[]): Disegno {
  const colonne = righe.reduce((massimo, riga) => Math.max(massimo, riga.length), 1)
  const d = creaDisegno(colonne, Math.max(1, righe.length), 0)
  const valori: Record<string, number> = { '.': 0, o: 1, '+': 2, '#': 3, ' ': 0 }
  righe.forEach((riga, y) => {
    for (let x = 0; x < riga.length; x++) {
      const valore = valori[riga[x]]
      d.pixel[y * colonne + x] = valore === undefined ? 0 : valore
    }
  })
  return d
}

/**
 * I pixel del disegno in forma RGBA (rosso, verde, blu, trasparenza),
 * cioe' il formato che serve per creare un PNG o un canvas.
 */
export function pixelRgba(
  d: Disegno,
  colori: ReadonlyArray<readonly [number, number, number]>
): Uint8ClampedArray {
  const dati = new Uint8ClampedArray(d.colonne * d.righe * 4)
  for (let i = 0; i < d.pixel.length; i++) {
    const valore = d.pixel[i]
    if (valore === TRASPARENTE) {
      // Rosso, verde, blu a zero e trasparenza a zero: il buco.
      dati[i * 4 + 3] = 0
      continue
    }
    const [r, g, b] = colori[valore]
    dati[i * 4] = r
    dati[i * 4 + 1] = g
    dati[i * 4 + 2] = b
    dati[i * 4 + 3] = 255
  }
  return dati
}

/** Quanti pixel usa ciascun colore: utile per il riepilogo nell'interfaccia. */
export function contaColori(d: Disegno): number[] {
  const conteggi = new Array<number>(VALORI_PIXEL).fill(0)
  for (const valore of d.pixel) conteggi[valore]++
  return conteggi
}
