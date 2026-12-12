// Il kit base: un pacchetto di tile disegnati da zero per questo programma.
// Sono nostri (licenza MIT, come il resto dell'app) quindi puoi usarli senza
// chiedere permesso a nessuno, anche in giochi commerciali.
//
// Ogni tile e' 8x8 pixel e usa quattro indici di colore:
//   0 = piu' scuro (#071821)   1 = scuro (#306850)
//   2 = chiaro (#86c06c)       3 = piu' chiaro (#e0f8cf)
//
// Questo file non importa niente apposta: cosi' si puo' far girare anche con
// "node" per generare l'anteprima, senza compilare l'app.

export type Colore = 0 | 1 | 2 | 3

export interface TileKit {
  nome: string
  /** 64 valori, riga per riga. */
  pixel: Colore[]
  /**
   * La tavolozza da usare per questo tile. Se manca vale quella della
   * categoria: serve ai tile che stanno male nella stessa scala di colori
   * degli altri, per esempio l'asfalto dentro il prato.
   */
  tavolozza?: string
}

export interface CategoriaKit {
  id: string
  nome: string
  descrizione: string
  /** La tavolozza predefinita dei tile della categoria (un id di tavolozze.ts). */
  tavolozza: string
  tile: TileKit[]
}

// ------------------------------ Attrezzi ------------------------------

const LATO = 8

function nuovo(pieno: Colore = 3): Colore[] {
  return new Array<Colore>(LATO * LATO).fill(pieno)
}

function metti(t: Colore[], x: number, y: number, c: Colore): void {
  if (x < 0 || y < 0 || x >= LATO || y >= LATO) return
  t[y * LATO + x] = c
}

function rettangolo(
  t: Colore[],
  x0: number,
  y0: number,
  x1: number,
  y1: number,
  c: Colore
): void {
  for (let y = y0; y <= y1; y++) {
    for (let x = x0; x <= x1; x++) metti(t, x, y, c)
  }
}

function rigaOrizzontale(t: Colore[], y: number, c: Colore, da = 0, a = 7): void {
  for (let x = da; x <= a; x++) metti(t, x, y, c)
}

function rigaVerticale(t: Colore[], x: number, c: Colore, da = 0, a = 7): void {
  for (let y = da; y <= a; y++) metti(t, x, y, c)
}

/** Cornice di un pixel. */
function cornice(t: Colore[], c: Colore): void {
  rigaOrizzontale(t, 0, c)
  rigaOrizzontale(t, 7, c)
  rigaVerticale(t, 0, c)
  rigaVerticale(t, 7, c)
}

/**
 * Numero "a caso" ma sempre uguale: serve per i puntini di erba e sabbia.
 * Stesso seme, stesso disegno: le prove automatiche restano affidabili.
 */
function disturbo(x: number, y: number, seme: number): number {
  let h = (x + 1) * 374761393 + (y + 1) * 668265263 + (seme + 1) * 1274126177
  h = Math.imul(h ^ (h >>> 13), 1274126177)
  return ((h ^ (h >>> 16)) >>> 0) / 4294967295
}

/** Riempie con puntini sparsi. */
function puntina(t: Colore[], c: Colore, densita: number, seme: number): void {
  for (let y = 0; y < LATO; y++) {
    for (let x = 0; x < LATO; x++) {
      if (disturbo(x, y, seme) < densita) metti(t, x, y, c)
    }
  }
}

/**
 * Disegna una forma partendo da otto righe di testo: '#' dentro, '.' fuori.
 * Il contorno viene aggiunto da solo attorno alla forma, cosi' un albero
 * resta leggibile sia sul prato chiaro sia sulla sabbia.
 */
function daMaschera(
  maschera: readonly string[],
  colore: Colore,
  fondo: Colore,
  contorno: Colore | null
): Colore[] {
  const t = nuovo(fondo)
  const dentro = (x: number, y: number): boolean =>
    y >= 0 && y < 8 && x >= 0 && x < 8 && maschera[y] !== undefined && maschera[y][x] === '#'

  for (let y = 0; y < 8; y++) {
    for (let x = 0; x < 8; x++) {
      if (dentro(x, y)) metti(t, x, y, colore)
    }
  }
  if (contorno !== null) {
    for (let y = 0; y < 8; y++) {
      for (let x = 0; x < 8; x++) {
        if (dentro(x, y)) continue
        if (dentro(x - 1, y) || dentro(x + 1, y) || dentro(x, y - 1) || dentro(x, y + 1)) {
          metti(t, x, y, contorno)
        }
      }
    }
  }
  return t
}


function con(nome: string, pixel: Colore[]): TileKit {
  return { nome, pixel }
}

// ------------------------------ Terreno ------------------------------

function terreno(): TileKit[] {
  const e1 = nuovo(2)
  puntina(e1, 1, 0.16, 1)
  const e2 = nuovo(2)
  puntina(e2, 3, 0.12, 2)
  puntina(e2, 1, 0.1, 22)
  const e3 = nuovo(1)
  puntina(e3, 2, 0.2, 3)

  const erbaAlta = nuovo(2)
  for (let x = 0; x < 8; x += 2) {
    rigaVerticale(erbaAlta, x, 1, 2 + (x % 4), 7)
    metti(erbaAlta, x, 1 + (x % 3), 1)
  }

  const conFiore = nuovo(2)
  puntina(conFiore, 1, 0.12, 7)
  metti(conFiore, 4, 3, 3)
  metti(conFiore, 3, 4, 3)
  metti(conFiore, 4, 4, 0)
  metti(conFiore, 5, 4, 3)
  metti(conFiore, 4, 5, 3)

  const terra = nuovo(1)
  puntina(terra, 0, 0.2, 4)
  const terraChiara = nuovo(2)
  puntina(terraChiara, 1, 0.22, 5)

  const sentiero = nuovo(3)
  puntina(sentiero, 2, 0.18, 6)
  puntina(sentiero, 1, 0.06, 26)
  const sentieroScuro = nuovo(1)
  puntina(sentieroScuro, 0, 0.18, 8)

  const sabbia = nuovo(3)
  puntina(sabbia, 2, 0.14, 9)
  const sabbiaBagnata = nuovo(2)
  rigaOrizzontale(sabbiaBagnata, 1, 3)
  rigaOrizzontale(sabbiaBagnata, 2, 1)
  puntina(sabbiaBagnata, 3, 0.1, 10)

  const ghiaia = nuovo(2)
  puntina(ghiaia, 1, 0.24, 11)
  puntina(ghiaia, 3, 0.12, 12)

  const asfalto = nuovo(0)
  puntina(asfalto, 1, 0.18, 13)
  const strada = nuovo(0)
  puntina(strada, 1, 0.12, 14)
  for (let x = 0; x < 8; x += 4) {
    rigaOrizzontale(strada, 3, 3, x, x + 1)
    rigaOrizzontale(strada, 4, 3, x, x + 1)
  }

  const marciapiede = nuovo(2)
  rigaOrizzontale(marciapiede, 0, 1)
  rigaOrizzontale(marciapiede, 7, 1)
  rigaVerticale(marciapiede, 0, 1)
  rigaVerticale(marciapiede, 7, 1)
  puntina(marciapiede, 3, 0.08, 15)

  const neve = nuovo(3)
  puntina(neve, 2, 0.12, 16)
  const fango = nuovo(1)
  puntina(fango, 0, 0.3, 17)
  const erbaSecca = nuovo(2)
  puntina(erbaSecca, 1, 0.18, 18)
  puntina(erbaSecca, 3, 0.12, 19)

  return [
    con('Erba', e1),
    con('Erba con fiorellini', e2),
    con('Erba scura', e3),
    con('Erba alta', erbaAlta),
    con('Prato fiorito', conFiore),
    con('Terra', terra),
    con('Terra chiara', terraChiara),
    con('Sentiero', sentiero),
    con('Sentiero scuro', sentieroScuro),
    con('Sabbia', sabbia),
    con('Sabbia bagnata', sabbiaBagnata),
    con('Ghiaia', ghiaia),
    con('Asfalto', asfalto),
    con('Strada con linea', strada),
    con('Marciapiede', marciapiede),
    con('Neve', neve),
    con('Fango', fango),
    con('Erba secca', erbaSecca)
  ]
}

// ------------------------------ Acqua e costa ------------------------------

function acqua(): TileKit[] {
  const onde = (fase: number, base: Colore, cresta: Colore): Colore[] => {
    const t = nuovo(base)
    for (let y = 0; y < 8; y++) {
      for (let x = 0; x < 8; x++) {
        const onda = Math.sin((x + fase * 2) / 1.6) + Math.sin((y + fase) / 2.2)
        if (onda > 1.1) metti(t, x, y, cresta)
      }
    }
    return t
  }

  const profondo = nuovo(0)
  for (let x = 0; x < 8; x++) metti(profondo, x, 3 + ((x * 3) % 2), 1)

  const rivaNord = nuovo(1)
  rettangolo(rivaNord, 0, 0, 7, 2, 3)
  rettangolo(rivaNord, 0, 3, 7, 3, 2)
  for (let x = 0; x < 8; x++) metti(rivaNord, x, 4 + ((x + 1) % 2), 2)
  const rivaSud = nuovo(1)
  rettangolo(rivaSud, 0, 6, 7, 7, 3)
  rettangolo(rivaSud, 0, 5, 7, 5, 2)
  for (let x = 0; x < 8; x++) metti(rivaSud, x, 4 - (x % 2), 2)
  const rivaEst = nuovo(1)
  rettangolo(rivaEst, 5, 0, 7, 7, 3)
  rettangolo(rivaEst, 4, 0, 4, 7, 2)
  const rivaOvest = nuovo(1)
  rettangolo(rivaOvest, 0, 0, 2, 7, 3)
  rettangolo(rivaOvest, 3, 0, 3, 7, 2)

  const schiuma = nuovo(2)
  for (let x = 0; x < 8; x += 2) metti(schiuma, x, 3, 3)
  const schiumaB = nuovo(1)
  for (let x = 1; x < 8; x += 2) metti(schiumaB, x, 4, 3)

  const scoglio = nuovo(1)
  rettangolo(scoglio, 2, 3, 5, 6, 0)
  rettangolo(scoglio, 1, 4, 6, 6, 0)
  rettangolo(scoglio, 2, 2, 4, 3, 1)
  metti(scoglio, 3, 2, 3)
  const scoglioB = nuovo(1)
  rettangolo(scoglioB, 3, 2, 6, 5, 0)
  rettangolo(scoglioB, 2, 3, 7, 5, 0)
  metti(scoglioB, 4, 1, 3)
  metti(scoglioB, 5, 2, 2)

  const pozza = nuovo(2)
  rettangolo(pozza, 2, 3, 6, 5, 1)
  rettangolo(pozza, 3, 4, 5, 4, 0)
  metti(pozza, 3, 3, 3)

  return [
    con('Mare 1', onde(0, 1, 2)),
    con('Mare 2', onde(1, 1, 2)),
    con('Mare 3', onde(2, 1, 2)),
    con('Mare 4', onde(3, 1, 2)),
    con('Mare profondo', profondo),
    con('Riva nord', rivaNord),
    con('Riva sud', rivaSud),
    con('Riva est', rivaEst),
    con('Riva ovest', rivaOvest),
    con('Schiuma', schiuma),
    con('Schiuma bassa', schiumaB),
    con('Scoglio', scoglio),
    con('Scoglio grande', scoglioB),
    con('Pozza', pozza)
  ]
}

// ------------------------------ Muri e facciate ------------------------------

function muri(): TileKit[] {
  const intonaco = (base: Colore, ombra: Colore): Colore[] => {
    const t = nuovo(base)
    puntina(t, ombra, 0.1, base + 1)
    return t
  }

  // Due file di mattoni sfalsate: le fughe sono nel colore della malta.
  const mattoni = (mattone: Colore, malta: Colore): Colore[] => {
    const t = nuovo(mattone)
    rigaOrizzontale(t, 3, malta)
    rigaOrizzontale(t, 7, malta)
    rigaVerticale(t, 3, malta, 0, 2)
    rigaVerticale(t, 7, malta, 4, 6)
    metti(t, 2, 1, malta)
    return t
  }

  const pietra = (base: Colore, giunto: Colore, luce: Colore): Colore[] => {
    const t = nuovo(base)
    for (let fila = 0; fila < 3; fila++) {
      const y = fila * 3
      rigaOrizzontale(t, y, giunto)
      metti(t, (fila * 3) % 8, y + 1, giunto)
      metti(t, ((fila * 3) % 8) + 1, y + 1, luce)
    }
    return t
  }

  const finestra = (muro: Colore, telaio: Colore, vetro: Colore, tenda?: Colore): Colore[] => {
    const t = nuovo(muro)
    rettangolo(t, 1, 1, 6, 5, telaio)
    rettangolo(t, 2, 2, 5, 4, vetro)
    rigaVerticale(t, 3, telaio, 2, 4)
    if (tenda !== undefined) {
      rettangolo(t, 2, 2, 2, 4, tenda)
      rettangolo(t, 5, 2, 5, 4, tenda)
    }
    rigaOrizzontale(t, 6, muro === 2 ? 1 : 2)
    return t
  }

  const porta = (muro: Colore, anta: Colore, cornice: Colore, maniglia: Colore): Colore[] => {
    const t = nuovo(muro)
    rettangolo(t, 1, 0, 6, 7, cornice)
    rettangolo(t, 2, 1, 5, 7, anta)
    rettangolo(t, 3, 2, 4, 3, cornice)
    rettangolo(t, 3, 5, 4, 5, cornice)
    metti(t, 4, 4, maniglia)
    return t
  }


  const vetrina = (muro: Colore, telaio: Colore, vetro: Colore): Colore[] => {
    const t = nuovo(muro)
    rettangolo(t, 0, 1, 7, 6, telaio)
    rettangolo(t, 1, 2, 6, 5, vetro)
    rettangolo(t, 1, 5, 6, 5, telaio)
    metti(t, 2, 3, 3)
    metti(t, 3, 3, 3)
    return t
  }

  const saracinesca = (): Colore[] => {
    const t = nuovo(1)
    for (let y = 1; y < 7; y += 2) rigaOrizzontale(t, y, 0)
    rigaOrizzontale(t, 7, 0)
    rigaOrizzontale(t, 0, 2)
    return t
  }

  // Fascia decorativa con dentelli: chiude in alto la facciata.
  const cornicione = (): Colore[] => {
    const t = nuovo(3)
    rigaOrizzontale(t, 0, 2)
    rigaOrizzontale(t, 1, 3)
    rigaOrizzontale(t, 2, 1)
    for (let x = 0; x < 8; x += 2) rettangolo(t, x, 3, x, 4, 2)
    rigaOrizzontale(t, 5, 1)
    rettangolo(t, 0, 6, 7, 7, 2)
    return t
  }

  // Zoccolo: la parte bassa del muro, piu' scura e sporca.
  const zoccolo = (): Colore[] => {
    const t = nuovo(2)
    rettangolo(t, 0, 4, 7, 7, 1)
    rigaOrizzontale(t, 4, 0)
    for (let x = 0; x < 8; x += 2) metti(t, x, 6, 2)
    return t
  }

  return [
    con('Intonaco chiaro', intonaco(3, 2)),
    con('Intonaco scuro', intonaco(2, 1)),
    con('Mattoni chiari', mattoni(2, 1)),
    con('Mattoni scuri', mattoni(1, 0)),
    con('Pietra', pietra(2, 1, 3)),
    con('Pietra scura', pietra(1, 0, 2)),
    con('Finestra', finestra(2, 1, 3)),
    con('Finestra buia', finestra(2, 1, 0)),
    con('Finestra con tendina', finestra(2, 1, 3, 2)),
    con('Finestra grande', finestra(2, 0, 3)),
    con('Porta di legno', porta(3, 2, 0, 3)),
    con('Porta scura', porta(2, 1, 0, 3)),
    con('Vetrina', vetrina(2, 1, 3)),
    con('Saracinesca', saracinesca()),
    con('Cornicione', cornicione()),
    con('Zoccolo', zoccolo())
  ]
}


// ------------------------------ Tetti ------------------------------

function tetti(): TileKit[] {
  // Tegole sovrapposte: file orizzontali e giunti verticali sfalsati.
  const tegole = (base: Colore, scuro: Colore, chiaro: Colore): Colore[] => {
    const t = nuovo(base)
    for (let fila = 0; fila < 4; fila++) {
      const y = fila * 2
      rigaOrizzontale(t, y, scuro)
      const scarto = fila % 2 === 0 ? 0 : 2
      for (let x = 0; x < 8; x += 4) {
        const px = (x + scarto) % 8
        metti(t, px, y, scuro)
        if (y + 1 < 8) {
          metti(t, px, y + 1, scuro)
          metti(t, (px + 1) % 8, y + 1, chiaro)
        }
      }
    }
    return t
  }

  // Colmo: la cresta del tetto, una fascia chiara tra due ombre.
  // Tegoloni: tessere larghe 8 e alte 4, per i tetti semplici.
  const tegoloni = (base: Colore, giunto: Colore, chiaro: Colore): Colore[] => {
    const t = nuovo(base)
    rigaOrizzontale(t, 0, giunto)
    rigaOrizzontale(t, 4, giunto)
    rigaOrizzontale(t, 1, chiaro)
    rigaOrizzontale(t, 5, chiaro)
    for (const y of [1, 5]) metti(t, 0, y, giunto)
    return t
  }


  const colmo = (): Colore[] => {
    const t = nuovo(2)
    rigaOrizzontale(t, 0, 0)
    rigaOrizzontale(t, 1, 3)
    rigaOrizzontale(t, 2, 3)
    rigaOrizzontale(t, 3, 2)
    rigaOrizzontale(t, 4, 1)
    for (let x = 0; x < 8; x += 4) {
      metti(t, x, 5, 1)
      metti(t, (x + 2) % 8, 7, 1)
    }
    return t
  }


  // Gronda: sotto il tetto, con la grondaia scura.
  const gronda = (): Colore[] => {
    const t = nuovo(2)
    rigaOrizzontale(t, 0, 0)
    rettangolo(t, 0, 1, 7, 2, 3)
    rigaOrizzontale(t, 3, 1)
    rettangolo(t, 0, 4, 7, 5, 1)
    rigaOrizzontale(t, 6, 0)
    rettangolo(t, 0, 7, 7, 7, 2)
    return t
  }


  // Angolo del tetto: un triangolo di tegole che scende in diagonale.
  const angolo = (verso: 'sinistra' | 'destra'): Colore[] => {
    const t = nuovo(2)
    for (let y = 0; y < 8; y++) {
      for (let x = 0; x < 8; x++) {
        const dentro = verso === 'sinistra' ? x <= y : x >= 7 - y
        if (!dentro) continue
        const bordo = verso === 'sinistra' ? x === 0 || x === y : x === 7 || x === 7 - y
        metti(t, x, y, bordo ? 0 : y % 2 === 0 ? 2 : 1)
      }
    }
    return t
  }


  // Ardesia: lastre rettangolari sfalsate.
  const ardesia = (base: Colore, giunto: Colore): Colore[] => {
    const t = nuovo(base)
    for (let y = 0; y < 8; y += 2) {
      rigaOrizzontale(t, y, giunto)
      for (let x = 0; x < 8; x += 4) metti(t, (x + (y % 4 === 0 ? 0 : 2)) % 8, y + 1, giunto)
    }
    return t
  }


  const comignolo = (): Colore[] => {
    const t = nuovo(3)
    rettangolo(t, 2, 2, 5, 7, 2)
    rigaOrizzontale(t, 4, 1, 2, 5)
    rigaOrizzontale(t, 6, 1, 2, 5)
    rettangolo(t, 1, 1, 6, 1, 1)
    rettangolo(t, 2, 0, 5, 0, 0)
    return t
  }

  // Abbaino: la finestrella che esce dal tetto.
  const abbaino = (): Colore[] => {
    const t = nuovo(3)
    rettangolo(t, 3, 0, 4, 0, 1)
    rettangolo(t, 2, 1, 5, 1, 1)
    rettangolo(t, 1, 2, 6, 2, 1)
    rettangolo(t, 1, 3, 6, 7, 2)
    rettangolo(t, 2, 4, 5, 6, 3)
    rigaVerticale(t, 3, 2, 4, 6)
    return t
  }

  return [
    con('Tegole chiare', tegole(2, 1, 3)),
    con('Tegole scure', tegole(1, 0, 2)),
    con('Tegole fitte', tegole(2, 0, 3)),
    con('Tegoloni', tegoloni(2, 0, 3)),
    con('Colmo', colmo()),
    con('Gronda', gronda()),
    con('Angolo tetto sinistra', angolo('sinistra')),
    con('Angolo tetto destra', angolo('destra')),
    con('Ardesia', ardesia(1, 0)),
    con('Ardesia chiara', ardesia(2, 1)),
    con('Comignolo', comignolo()),
    con('Abbaino', abbaino())
  ]
}


// ------------------------------ Natura ------------------------------

function natura(): TileKit[] {
  // Sagome disegnate riga per riga: '#' e' la forma, '.' lo sfondo.
  const CHIOMA = [
    '..####..',
    '.######.',
    '########',
    '########',
    '.######.',
    '..####..',
    '...##...',
    '...##...'
  ]
  const PINO = [
    '...##...',
    '..####..',
    '.######.',
    '..####..',
    '.######.',
    '########',
    '...##...',
    '...##...'
  ]
  const CESPUGLIO = [
    '........',
    '........',
    '..####..',
    '.######.',
    '########',
    '########',
    '.######.',
    '........'
  ]
  const ROCCIA = [
    '........',
    '........',
    '....##..',
    '..#####.',
    '.#######',
    '########',
    '########',
    '########'
  ]
  const CEPPO = [
    '........',
    '........',
    '........',
    '..####..',
    '.######.',
    '########',
    '########',
    '########'
  ]
  const FUNGO = [
    '........',
    '..####..',
    '.######.',
    '########',
    '########',
    '..####..',
    '...##...',
    '...##...'
  ]
  const FIORE = [
    '........',
    '..####..',
    '.######.',
    '..####..',
    '....#...',
    '..###...',
    '....#...',
    '...##...'
  ]


  const albero = (chioma: Colore, ciuffi: Colore, tronco: Colore): Colore[] => {
    const t = daMaschera(CHIOMA, chioma, 2, 0)
    rettangolo(t, 3, 6, 4, 7, tronco)
    metti(t, 2, 2, ciuffi)
    metti(t, 3, 2, ciuffi)
    metti(t, 5, 3, ciuffi)
    metti(t, 2, 4, ciuffi)
    metti(t, 5, 1, 3)
    return t
  }


  const pino = (chioma: Colore, luce: Colore, tronco: Colore): Colore[] => {
    const t = daMaschera(PINO, chioma, 2, 0)
    rettangolo(t, 3, 6, 4, 7, tronco)
    rigaVerticale(t, 1, luce, 2, 2)
    metti(t, 3, 0, luce)
    return t
  }


  const cespuglio = (chioma: Colore, luce: Colore): Colore[] => {
    const t = daMaschera(CESPUGLIO, chioma, 2, 0)
    metti(t, 2, 3, luce)
    metti(t, 3, 3, luce)
    metti(t, 2, 4, luce)
    return t
  }


  const fiore = (petalo: Colore, centro: Colore): Colore[] => {
    const t = daMaschera(FIORE, petalo, 2, 0)
    rigaVerticale(t, 4, 1, 4, 7)
    metti(t, 4, 2, centro)
    return t
  }


  const roccia = (base: Colore, ombra: Colore): Colore[] => {
    const t = daMaschera(ROCCIA, base, 2, 0)
    rettangolo(t, 1, 5, 3, 6, ombra)
    metti(t, 5, 3, 3)
    return t
  }

  const tronco = (): Colore[] => {
    const t = nuovo(2)
    rettangolo(t, 2, 0, 5, 7, 1)
    rigaVerticale(t, 2, 0, 0, 7)
    rigaVerticale(t, 5, 0, 0, 7)
    rigaVerticale(t, 3, 0, 1, 6)
    for (const y of [2, 5]) metti(t, 4, y, 0)
    return t
  }

  const ceppo = (): Colore[] => {
    const t = daMaschera(CEPPO, 1, 2, 0)
    rettangolo(t, 1, 4, 6, 4, 3)
    rettangolo(t, 3, 6, 4, 7, 0)
    return t
  }

  const fungo = (): Colore[] => {
    const t = daMaschera(FUNGO, 3, 2, 0)
    metti(t, 2, 2, 0)
    metti(t, 4, 3, 0)
    metti(t, 6, 2, 0)
    rigaVerticale(t, 3, 2, 6, 7)
    return t
  }

  const canne = (): Colore[] => {
    const t = nuovo(2)
    for (const [x, alto] of [[1, 1], [3, 0], [5, 2], [7, 1]] as const) {
      rigaVerticale(t, x, 1, alto, 7)
      metti(t, x, alto, 3)
    }
    rigaOrizzontale(t, 7, 1, 0, 7)
    return t
  }

  const muschio = (): Colore[] => {
    const t = nuovo(2)
    rettangolo(t, 1, 2, 3, 3, 1)
    rettangolo(t, 4, 4, 6, 5, 1)
    rettangolo(t, 2, 6, 4, 7, 1)
    metti(t, 2, 2, 3)
    metti(t, 5, 4, 3)
    return t
  }

  return [
    con('Albero', albero(1, 2, 1)),
    con('Albero chiaro', albero(2, 3, 1)),
    con('Albero scuro', albero(0, 1, 1)),
    con('Pino', pino(1, 2, 1)),
    con('Pino chiaro', pino(2, 3, 1)),
    con('Cespuglio', cespuglio(1, 2)),
    con('Cespuglio chiaro', cespuglio(3, 2)),
    con('Fiore chiaro', fiore(3, 0)),
    con('Fiore scuro', fiore(1, 3)),
    con('Roccia', roccia(2, 1)),
    con('Roccia scura', roccia(1, 0)),
    con('Tronco', tronco()),
    con('Ceppo', ceppo()),
    con('Fungo', fungo()),
    con('Canne', canne()),
    con('Muschio', muschio())
  ]
}


// ------------------------------ Montagna ------------------------------

function montagna(): TileKit[] {
  const pietraia = (base: Colore, scuro: Colore, chiaro: Colore, seme: number): Colore[] => {
    const t = nuovo(base)
    for (let y = 0; y < 8; y++) {
      for (let x = 0; x < 8; x++) {
        const v = disturbo(x >> 1, y >> 1, seme)
        if (v > 0.72) metti(t, x, y, scuro)
        else if (v < 0.18) metti(t, x, y, chiaro)
      }
    }
    return t
  }

  const nevePicco = (): Colore[] => {
    const t = nuovo(3)
    for (let y = 0; y < 8; y++) {
      const larghezza = Math.min(8, 2 + y)
      const partenza = Math.floor((8 - larghezza) / 2)
      for (let x = partenza; x < partenza + larghezza; x++) {
        metti(t, x, y, y > 4 ? 2 : 3)
      }
    }
    rigaOrizzontale(t, 7, 1)
    return t
  }

  const crepaccio = (): Colore[] => {
    const t = pietraia(2, 1, 3, 50)
    for (let y = 0; y < 8; y++) metti(t, 3 + (y % 2), y, 0)
    return t
  }

  const ghiaione = (): Colore[] => {
    const t = nuovo(1)
    puntina(t, 2, 0.3, 51)
    puntina(t, 0, 0.15, 52)
    return t
  }

  return [
    con('Roccia di montagna', pietraia(2, 1, 3, 60)),
    con('Roccia scura', pietraia(1, 0, 2, 61)),
    con('Roccia chiara', pietraia(3, 2, 3, 62)),
    con('Neve', nevePicco()),
    con('Neve compatta', (() => {
      const t = nuovo(3)
      puntina(t, 2, 0.14, 63)
      return t
    })()),
    con('Ghiaione', ghiaione()),
    con('Crepaccio', crepaccio()),
    con('Muschio di roccia', (() => {
      const t = pietraia(2, 1, 3, 64)
      puntina(t, 1, 0.2, 65)
      return t
    })())
  ]
}

// ------------------------------ Città ------------------------------

function citta(): TileKit[] {
  // Campana della raccolta differenziata: coperchio largo, corpo con costole,
  // ruote alla base. Il colore cambia in base al tipo di rifiuto.
  const campana = (corpo: Colore, coperchio: Colore, bordo: Colore): Colore[] => {
    const t = nuovo(3)
    rettangolo(t, 1, 7, 2, 7, 0)
    rettangolo(t, 5, 7, 6, 7, 0)
    rettangolo(t, 1, 3, 6, 6, corpo)
    rigaVerticale(t, 2, bordo, 3, 6)
    rigaVerticale(t, 5, bordo, 3, 6)
    rettangolo(t, 0, 2, 7, 2, coperchio)
    rettangolo(t, 1, 1, 6, 1, coperchio)
    rettangolo(t, 3, 0, 4, 0, bordo)
    rettangolo(t, 3, 4, 4, 4, bordo)
    return t
  }


  const cestino = (): Colore[] => {
    const t = nuovo(3)
    rettangolo(t, 1, 2, 6, 7, 1)
    rettangolo(t, 0, 1, 7, 2, 2)
    rigaVerticale(t, 3, 2, 3, 6)
    rigaVerticale(t, 5, 2, 3, 6)
    return t
  }

  const panchina = (chiaro: boolean): Colore[] => {
    const t = nuovo(3)
    const legno: Colore = chiaro ? 2 : 1
    rettangolo(t, 0, 3, 7, 4, legno)
    rigaOrizzontale(t, 1, legno)
    rigaVerticale(t, 1, 0, 5, 7)
    rigaVerticale(t, 6, 0, 5, 7)
    rigaOrizzontale(t, 7, 1)
    return t
  }

  const lampione = (): Colore[] => {
    const t = nuovo(3)
    rettangolo(t, 3, 1, 4, 7, 1)
    rettangolo(t, 2, 0, 5, 1, 3)
    metti(t, 3, 0, 2)
    rettangolo(t, 2, 7, 5, 7, 0)
    return t
  }

  const lampioneDoppio = (): Colore[] => {
    const t = nuovo(3)
    rettangolo(t, 3, 2, 4, 7, 1)
    rettangolo(t, 0, 1, 2, 2, 3)
    rettangolo(t, 5, 1, 7, 2, 3)
    rigaOrizzontale(t, 1, 2, 0, 7)
    return t
  }

  const semaforo = (): Colore[] => {
    const t = nuovo(3)
    rettangolo(t, 3, 3, 4, 7, 1)
    rettangolo(t, 2, 0, 5, 4, 0)
    metti(t, 3, 1, 2)
    metti(t, 4, 1, 2)
    metti(t, 3, 2, 3)
    metti(t, 4, 2, 3)
    return t
  }

  const cartello = (): Colore[] => {
    const t = nuovo(3)
    rettangolo(t, 1, 1, 6, 4, 2)
    rettangolo(t, 2, 2, 5, 3, 3)
    rigaVerticale(t, 3, 1, 5, 7)
    return t
  }

  const fontana = (): Colore[] => {
    const t = nuovo(3)
    rettangolo(t, 1, 4, 6, 7, 2)
    rettangolo(t, 2, 5, 5, 6, 1)
    rigaVerticale(t, 3, 1, 2, 4)
    metti(t, 3, 1, 3)
    metti(t, 4, 2, 3)
    metti(t, 2, 3, 3)
    return t
  }

  const cassetta = (): Colore[] => {
    const t = nuovo(3)
    rettangolo(t, 1, 2, 5, 6, 2)
    rettangolo(t, 2, 3, 4, 4, 0)
    rigaVerticale(t, 3, 1, 7, 7)
    return t
  }

  const idrante = (): Colore[] => {
    const t = nuovo(3)
    rettangolo(t, 3, 2, 4, 7, 1)
    rettangolo(t, 2, 1, 5, 2, 2)
    rettangolo(t, 1, 3, 2, 3, 2)
    rettangolo(t, 5, 3, 6, 3, 2)
    return t
  }

  const pozzanghera = (): Colore[] => {
    const t = nuovo(0)
    puntina(t, 1, 0.2, 70)
    rettangolo(t, 2, 4, 6, 5, 1)
    metti(t, 3, 4, 3)
    return t
  }

  return [
    con('Campana carta', campana(2, 3, 1)),
    con('Campana plastica', campana(3, 2, 1)),
    con('Campana vetro', campana(1, 2, 0)),
    con('Campana indifferenziata', campana(1, 0, 2)),
    con('Cestino', cestino()),
    con('Panchina', panchina(true)),
    con('Panchina scura', panchina(false)),
    con('Lampione', lampione()),
    con('Lampione doppio', lampioneDoppio()),
    con('Semaforo', semaforo()),
    con('Cartello', cartello()),
    con('Fontana', fontana()),
    con('Cassetta delle lettere', cassetta()),
    con('Idrante', idrante()),
    con('Pozzanghera', pozzanghera()),
    con('Buca del tombino', (() => {
      const t = nuovo(1)
      rettangolo(t, 1, 2, 6, 5, 0)
      for (let x = 2; x <= 5; x += 2) rigaVerticale(t, x, 1, 3, 4)
      return t
    })())
  ]
}

// ------------------------------ Negozi ------------------------------

function negozi(): TileKit[] {
  const insegna = (fondo: Colore, testo: Colore, bordo: Colore): Colore[] => {
    const t = nuovo(3)
    rettangolo(t, 0, 1, 7, 5, fondo)
    rettangolo(t, 0, 1, 7, 1, bordo)
    rettangolo(t, 0, 5, 7, 5, bordo)
    // Tre "lettere" stilizzate, leggibili a colpo d'occhio.
    rettangolo(t, 1, 2, 2, 4, testo)
    rettangolo(t, 3, 3, 4, 4, testo)
    rettangolo(t, 4, 2, 5, 2, testo)
    rettangolo(t, 6, 2, 6, 4, testo)
    return t
  }

  const tenda = (a: Colore, b: Colore): Colore[] => {
    const t = nuovo(3)
    for (let y = 0; y < 5; y++) {
      for (let x = 0; x < 8; x++) {
        const striscia = Math.floor(x / 2) % 2 === 0
        metti(t, x, y, striscia ? a : b)
      }
    }
    rigaOrizzontale(t, 5, 1)
    for (let x = 0; x < 8; x += 2) metti(t, x, 5, 2)
    rigaOrizzontale(t, 6, 0)
    rigaOrizzontale(t, 7, 0)
    return t
  }

  const portaNegozio = (legno: Colore, vetro: Colore): Colore[] => {
    const t = nuovo(2)
    rettangolo(t, 0, 0, 7, 7, 1)
    rettangolo(t, 1, 1, 6, 7, legno)
    rettangolo(t, 2, 2, 5, 4, vetro)
    metti(t, 5, 5, 3)
    return t
  }

  const distributore = (): Colore[] => {
    const t = nuovo(3)
    rettangolo(t, 1, 0, 6, 7, 1)
    rettangolo(t, 2, 1, 4, 5, 3)
    rettangolo(t, 5, 1, 5, 5, 2)
    rettangolo(t, 2, 6, 5, 6, 0)
    return t
  }

  const orologio = (): Colore[] => {
    const t = nuovo(2)
    rettangolo(t, 1, 1, 6, 6, 3)
    rettangolo(t, 2, 2, 5, 5, 0)
    rigaVerticale(t, 3, 3, 2, 4)
    rigaOrizzontale(t, 3, 3, 3, 5)
    return t
  }

  return [
    con('Insegna chiara', insegna(2, 0, 1)),
    con('Insegna scura', insegna(1, 3, 0)),
    con('Insegna verde', insegna(1, 2, 3)),
    con('Tenda a righe', tenda(3, 2)),
    con('Tenda scura', tenda(2, 1)),
    con('Tenda rossa', tenda(1, 0)),
    con('Tenda fitta', tenda(3, 1)),
    con('Porta del negozio', portaNegozio(2, 3)),
    con('Porta del negozio scura', portaNegozio(1, 2)),
    con('Vetrina grande', (() => {
      const t = nuovo(1)
      rettangolo(t, 0, 0, 7, 7, 3)
      rettangolo(t, 1, 1, 6, 6, 2)
      metti(t, 2, 2, 3)
      metti(t, 3, 2, 3)
      rigaOrizzontale(t, 4, 1, 1, 6)
      return t
    })()),
    con('Distributore', distributore()),
    con('Orologio da parete', orologio())
  ]
}

// ------------------------------ Interni: strutture ------------------------------

function interniStrutture(): TileKit[] {
  const legno = (chiaro: Colore, scuro: Colore, seme: number): Colore[] => {
    const t = nuovo(chiaro)
    for (let y = 0; y < 8; y++) {
      rigaOrizzontale(t, y, chiaro)
    }
    for (let x = 0; x < 8; x += 4) rigaVerticale(t, x, scuro)
    rigaOrizzontale(t, 0, scuro)
    puntina(t, scuro, 0.05, seme)
    return t
  }

  const piastrella = (a: Colore, b: Colore): Colore[] => {
    const t = nuovo(a)
    rigaOrizzontale(t, 0, b)
    rigaVerticale(t, 0, b)
    if (a === 3) {
      rettangolo(t, 4, 4, 7, 7, a)
    }
    return t
  }

  const muroInterno = (base: Colore, battiscopa: Colore): Colore[] => {
    const t = nuovo(base)
    puntina(t, battiscopa, 0.06, 80)
    rettangolo(t, 0, 6, 7, 7, battiscopa)
    rigaOrizzontale(t, 6, 0)
    return t
  }

  const carta = (base: Colore, disegno: Colore): Colore[] => {
    const t = nuovo(base)
    for (let y = 1; y < 8; y += 3) {
      for (let x = 1; x < 8; x += 3) {
        metti(t, x, y, disegno)
        metti(t, x + 1, y + 1, disegno)
      }
    }
    return t
  }

  const portaInterna = (): Colore[] => {
    const t = nuovo(2)
    rettangolo(t, 1, 0, 6, 7, 1)
    rettangolo(t, 2, 1, 5, 6, 2)
    rettangolo(t, 3, 1, 4, 2, 3)
    metti(t, 5, 4, 3)
    return t
  }

  // Ascensore: due ante con le frecce.
  const ascensore = (): Colore[] => {
    const t = nuovo(2)
    rettangolo(t, 1, 0, 6, 7, 0)
    rettangolo(t, 2, 1, 5, 7, 3)
    rigaVerticale(t, 3, 1, 1, 7)
    rigaVerticale(t, 4, 1, 1, 7)
    metti(t, 3, 2, 0)
    metti(t, 4, 3, 0)
    metti(t, 3, 5, 0)
    metti(t, 4, 5, 0)
    return t
  }

  const scala = (diritta: boolean): Colore[] => {
    const t = nuovo(2)
    for (let y = 0; y < 8; y += 2) {
      rigaOrizzontale(t, y, 1)
      rigaOrizzontale(t, y + 1, 3)
    }
    rigaVerticale(t, diritta ? 0 : 7, 0, 0, 7)
    return t
  }

  return [
    con('Pavimento in legno', legno(2, 1, 81)),
    con('Pavimento in legno scuro', legno(1, 0, 82)),
    con('Pavimento chiaro', legno(3, 2, 83)),
    con('Piastrella chiara', piastrella(3, 2)),
    con('Piastrella scura', piastrella(1, 0)),
    con('Piastrella a scacchi', (() => {
      const t = nuovo(3)
      rettangolo(t, 0, 0, 3, 3, 2)
      rettangolo(t, 4, 4, 7, 7, 2)
      return t
    })()),
    con('Muro interno chiaro', muroInterno(3, 2)),
    con('Muro interno scuro', muroInterno(2, 1)),
    con('Carta da parati chiara', carta(3, 2)),
    con('Carta da parati scura', carta(2, 1)),
    con('Porta interna', portaInterna()),
    con('Scala', scala(true)),
    con('Ascensore', ascensore()),
    // Il vuoto: serve agli edifici pronti per lasciare scoperto quello che sta
    // fuori da una stanza.
    con('Vuoto', nuovo(0))
  ]
}

// ------------------------------ Interni: mobili ------------------------------

function interniMobili(): TileKit[] {
  const letto = (parte: 'testa' | 'corpo' | 'piede', coperta: Colore, lenzuolo: Colore): Colore[] => {
    const t = nuovo(2)
    if (parte === 'testa') {
      rettangolo(t, 0, 1, 7, 7, 1)
      rettangolo(t, 1, 2, 6, 4, lenzuolo)
      rettangolo(t, 1, 5, 6, 7, coperta)
    } else if (parte === 'corpo') {
      rettangolo(t, 0, 0, 7, 7, coperta)
      rigaOrizzontale(t, 0, lenzuolo)
      for (let x = 1; x < 8; x += 3) metti(t, x, 4, 1)
    } else {
      rettangolo(t, 0, 0, 7, 6, coperta)
      rettangolo(t, 0, 7, 7, 7, 0)
    }
    rigaVerticale(t, 0, 0, 0, 7)
    return t
  }

  const tavolo = (piano: Colore, gambe: Colore): Colore[] => {
    const t = nuovo(3)
    rettangolo(t, 0, 2, 7, 5, piano)
    rigaOrizzontale(t, 2, 3)
    rigaVerticale(t, 1, gambe, 6, 7)
    rigaVerticale(t, 6, gambe, 6, 7)
    return t
  }

  const sedia = (legno: Colore): Colore[] => {
    const t = nuovo(3)
    rettangolo(t, 2, 3, 5, 5, legno)
    rettangolo(t, 2, 1, 5, 2, legno)
    rigaVerticale(t, 2, legno, 2, 1)
    rigaVerticale(t, 5, legno, 2, 1)
    rigaVerticale(t, 2, legno, 6, 7)
    rigaVerticale(t, 5, legno, 6, 7)
    return t
  }

  const armadio = (legno: Colore, maniglia: Colore): Colore[] => {
    const t = nuovo(2)
    rettangolo(t, 0, 0, 7, 7, legno)
    rigaVerticale(t, 4, 0, 1, 7)
    rettangolo(t, 1, 1, 3, 6, legno === 1 ? 2 : 1)
    rettangolo(t, 5, 1, 7, 6, legno === 1 ? 2 : 1)
    metti(t, 3, 4, maniglia)
    metti(t, 5, 4, maniglia)
    return t
  }

  const divano = (parte: 'sinistra' | 'centro' | 'destra', stoffa: Colore, ombra: Colore): Colore[] => {
    const t = nuovo(3)
    rettangolo(t, 0, 2, 7, 7, stoffa)
    rettangolo(t, 0, 1, 7, 2, stoffa)
    rigaOrizzontale(t, 1, ombra)
    if (parte === 'sinistra') {
      rigaVerticale(t, 0, ombra, 1, 7)
      rigaVerticale(t, 1, ombra, 3, 6)
    } else if (parte === 'destra') {
      rigaVerticale(t, 7, ombra, 1, 7)
      rigaVerticale(t, 6, ombra, 3, 6)
    } else {
      rigaOrizzontale(t, 4, ombra, 1, 6)
    }
    return t
  }

  const tappeto = (fondo: Colore, bordo: Colore, centro: Colore): Colore[] => {
    const t = nuovo(fondo)
    cornice(t, bordo)
    rettangolo(t, 3, 3, 4, 4, centro)
    return t
  }

  const scaffale = (): Colore[] => {
    const t = nuovo(3)
    rettangolo(t, 0, 0, 1, 7, 1)
    rettangolo(t, 6, 0, 7, 7, 1)
    for (const y of [1, 4, 7]) rigaOrizzontale(t, y, 1)
    rettangolo(t, 2, 2, 3, 3, 2)
    rettangolo(t, 4, 2, 5, 3, 0)
    rettangolo(t, 2, 5, 3, 6, 0)
    rettangolo(t, 4, 5, 5, 6, 2)
    return t
  }

  const camino = (): Colore[] => {
    const t = nuovo(2)
    rettangolo(t, 1, 0, 6, 7, 1)
    rettangolo(t, 2, 4, 5, 6, 0)
    rettangolo(t, 2, 5, 5, 6, 1)
    rettangolo(t, 3, 5, 4, 6, 2)
    rettangolo(t, 3, 1, 4, 2, 3)
    return t
  }

  return [
    con('Testa del letto', letto('testa', 2, 3)),
    con('Letto', letto('corpo', 2, 3)),
    con('Piede del letto', letto('piede', 2, 3)),
    con('Tavolo', tavolo(2, 1)),
    con('Tavolo scuro', tavolo(1, 0)),
    con('Sedia', sedia(1)),
    con('Sedia chiara', sedia(2)),
    con('Armadio', armadio(1, 3)),
    con('Armadio chiaro', armadio(2, 0)),
    con('Divano sinistra', divano('sinistra', 2, 1)),
    con('Divano centro', divano('centro', 2, 1)),
    con('Divano destra', divano('destra', 2, 1)),
    con('Tappeto', tappeto(2, 1, 3)),
    con('Tappeto scuro', tappeto(1, 2, 3)),
    con('Scaffale', scaffale()),
    con('Camino', camino())
  ]
}

// ------------------------------ Interni: cucina e bagno ------------------------------

function cucinaBagno(): TileKit[] {
  const pianoCucina = (ripiano: Colore, ante: Colore): Colore[] => {
    const t = nuovo(2)
    rettangolo(t, 0, 1, 7, 3, ripiano)
    rigaOrizzontale(t, 1, 3)
    rigaOrizzontale(t, 3, 0)
    rettangolo(t, 0, 4, 7, 7, ante)
    rigaVerticale(t, 3, ante === 1 ? 2 : 1, 4, 7)
    metti(t, 2, 5, 3)
    metti(t, 4, 5, 3)
    return t
  }

  const frigo = (): Colore[] => {
    const t = nuovo(3)
    rettangolo(t, 1, 0, 6, 7, 3)
    cornice(t, 1)
    rigaOrizzontale(t, 3, 1)
    rigaVerticale(t, 5, 1, 1, 2)
    rigaVerticale(t, 5, 1, 4, 6)
    return t
  }

  const lavandino = (): Colore[] => {
    const t = nuovo(2)
    rettangolo(t, 0, 3, 7, 5, 3)
    rettangolo(t, 1, 4, 6, 5, 2)
    rigaVerticale(t, 3, 1, 1, 3)
    metti(t, 4, 1, 1)
    rettangolo(t, 0, 6, 7, 7, 1)
    return t
  }

  const fornello = (): Colore[] => {
    const t = nuovo(2)
    rettangolo(t, 0, 2, 7, 6, 1)
    for (const [x, y] of [
      [2, 3],
      [5, 3],
      [2, 5],
      [5, 5]
    ]) {
      metti(t, x, y, 0)
      metti(t, x + 1, y, 0)
    }
    rigaOrizzontale(t, 7, 0)
    return t
  }

  const wc = (): Colore[] => {
    const t = nuovo(3)
    rettangolo(t, 2, 1, 5, 3, 3)
    cornice(t, 2)
    rettangolo(t, 1, 4, 6, 6, 3)
    cornice(t, 1)
    rettangolo(t, 3, 5, 4, 5, 2)
    rettangolo(t, 2, 7, 5, 7, 1)
    return t
  }

  const vasca = (): Colore[] => {
    const t = nuovo(2)
    rettangolo(t, 0, 2, 7, 7, 3)
    cornice(t, 1)
    rettangolo(t, 1, 3, 6, 5, 2)
    rigaOrizzontale(t, 3, 3, 2, 5)
    return t
  }

  const doccia = (): Colore[] => {
    const t = nuovo(3)
    rettangolo(t, 0, 0, 7, 7, 2)
    cornice(t, 1)
    rigaVerticale(t, 1, 1, 1, 7)
    rigaOrizzontale(t, 1, 1, 1, 7)
    metti(t, 3, 2, 1)
    metti(t, 4, 2, 1)
    metti(t, 3, 3, 1)
    metti(t, 4, 3, 1)
    return t
  }

  const lampada = (): Colore[] => {
    const t = nuovo(3)
    rigaVerticale(t, 4, 1, 0, 2)
    rettangolo(t, 2, 3, 5, 5, 2)
    rigaOrizzontale(t, 5, 3, 2, 5)
    metti(t, 3, 4, 3)
    metti(t, 4, 4, 3)
    return t
  }

  const lampadaDaTerra = (): Colore[] => {
    const t = nuovo(3)
    rettangolo(t, 2, 0, 5, 2, 2)
    rigaOrizzontale(t, 2, 3, 2, 5)
    rigaVerticale(t, 3, 1, 3, 6)
    rettangolo(t, 2, 7, 5, 7, 0)
    return t
  }

  const quadro = (fondo: Colore): Colore[] => {
    const t = nuovo(2)
    rettangolo(t, 1, 1, 6, 6, 1)
    rettangolo(t, 2, 2, 5, 5, fondo)
    rettangolo(t, 2, 4, 5, 5, 2)
    metti(t, 3, 3, 3)
    return t
  }

  return [
    con('Piano cucina', pianoCucina(3, 2)),
    con('Piano cucina scuro', pianoCucina(2, 1)),
    con('Frigo', frigo()),
    con('Lavandino', lavandino()),
    con('Fornello', fornello()),
    con('WC', wc()),
    con('Vasca da bagno', vasca()),
    con('Doccia', doccia()),
    con('Lampada', lampada()),
    con('Lampada da terra', lampadaDaTerra()),
    con('Quadro chiaro', quadro(3)),
    con('Quadro scuro', quadro(2))
  ]
}


// ------------------------------ Palazzi moderni ------------------------------

function palazzi(): TileKit[] {
  // Facciata a pannelli di cemento, come i condomini.
  const pannelli = (base: Colore, giunto: Colore): Colore[] => {
    const t = nuovo(base)
    rigaOrizzontale(t, 0, giunto)
    rigaOrizzontale(t, 4, giunto)
    rigaVerticale(t, 3, giunto, 1, 3)
    rigaVerticale(t, 7, giunto, 5, 7)
    return t
  }

  // Vetrata continua: montanti scuri e vetri chiari.
  const vetrata = (telaio: Colore, vetro: Colore, luce: Colore): Colore[] => {
    const t = nuovo(vetro)
    cornice(t, telaio)
    rigaVerticale(t, 3, telaio)
    rigaOrizzontale(t, 3, telaio)
    metti(t, 1, 1, luce)
    metti(t, 1, 2, luce)
    metti(t, 5, 6, luce)
    return t
  }

  // Balcone: ringhiera, soletta e ombra sotto.
  const balcone = (muro: Colore, soletta: Colore, ringhiera: Colore): Colore[] => {
    const t = nuovo(muro)
    rigaOrizzontale(t, 1, ringhiera)
    for (let x = 0; x < 8; x += 2) rigaVerticale(t, x, ringhiera, 1, 4)
    rettangolo(t, 0, 5, 7, 6, soletta)
    rigaOrizzontale(t, 7, 0)
    return t
  }

  // Finestra a nastro: una fascia di vetro lunga tutto il muro.
  const nastro = (muro: Colore, telaio: Colore, vetro: Colore): Colore[] => {
    const t = nuovo(muro)
    rettangolo(t, 0, 2, 7, 5, telaio)
    rettangolo(t, 0, 3, 7, 4, vetro)
    metti(t, 1, 3, 3)
    metti(t, 5, 3, 3)
    return t
  }

  // Tetto piano col parapetto.
  const parapetto = (muro: Colore, copertura: Colore, ombra: Colore): Colore[] => {
    const t = nuovo(muro)
    rettangolo(t, 0, 0, 7, 1, copertura)
    rigaOrizzontale(t, 2, ombra)
    for (let x = 1; x < 8; x += 3) metti(t, x, 3, ombra)
    rigaOrizzontale(t, 7, ombra)
    return t
  }

  const antenna = (): Colore[] => {
    const t = nuovo(3)
    rigaVerticale(t, 4, 1, 0, 7)
    rettangolo(t, 2, 2, 5, 2, 1)
    rettangolo(t, 3, 4, 5, 4, 1)
    metti(t, 4, 0, 0)
    metti(t, 1, 6, 2)
    metti(t, 7, 6, 2)
    return t
  }

  const condizionatore = (): Colore[] => {
    const t = nuovo(2)
    rettangolo(t, 1, 2, 6, 5, 1)
    rettangolo(t, 2, 3, 4, 4, 0)
    metti(t, 3, 3, 2)
    metti(t, 5, 4, 0)
    rigaOrizzontale(t, 6, 0, 1, 6)
    return t
  }

  const insegna = (): Colore[] => {
    const t = nuovo(1)
    rettangolo(t, 0, 2, 7, 5, 0)
    rettangolo(t, 1, 3, 6, 4, 3)
    metti(t, 2, 3, 1)
    metti(t, 5, 3, 1)
    rigaOrizzontale(t, 6, 2)
    return t
  }

  const portaVetri = (): Colore[] => {
    const t = nuovo(2)
    rettangolo(t, 1, 0, 6, 7, 0)
    rettangolo(t, 2, 1, 5, 7, 3)
    rigaVerticale(t, 3, 0, 1, 7)
    rigaOrizzontale(t, 4, 0)
    metti(t, 1, 6, 2)
    metti(t, 6, 6, 2)
    return t
  }

  // Gradini visti di lato.
  const gradini = (): Colore[] => {
    const t = nuovo(2)
    for (let y = 1; y < 8; y += 3) {
      rigaOrizzontale(t, y, 0)
      rigaOrizzontale(t, y + 1, 3)
      rigaOrizzontale(t, y + 2, 1)
    }
    return t
  }

  // Griglia di aerazione.
  const griglia = (): Colore[] => {
    const t = nuovo(2)
    rettangolo(t, 0, 1, 7, 6, 0)
    rigaOrizzontale(t, 2, 1, 1, 6)
    rigaOrizzontale(t, 4, 1, 1, 6)
    rettangolo(t, 1, 5, 6, 5, 1)
    return t
  }

  const pilastro = (): Colore[] => {
    const t = nuovo(2)
    rettangolo(t, 2, 0, 5, 7, 3)
    rigaVerticale(t, 2, 1)
    rigaVerticale(t, 5, 1)
    rettangolo(t, 1, 0, 6, 0, 0)
    rettangolo(t, 1, 7, 6, 7, 0)
    return t
  }

  // Tetto piano ricoperto di ghiaia.
  const tettoGhiaia = (): Colore[] => {
    const t = nuovo(2)
    puntina(t, 1, 0.3, 90)
    puntina(t, 3, 0.15, 91)
    rigaOrizzontale(t, 0, 0)
    rigaOrizzontale(t, 7, 0)
    return t
  }

  const muroVetro = (): Colore[] => {
    const t = nuovo(0)
    rettangolo(t, 1, 1, 3, 3, 2)
    rettangolo(t, 5, 1, 7, 3, 2)
    rettangolo(t, 1, 5, 3, 7, 2)
    rettangolo(t, 5, 5, 7, 7, 2)
    metti(t, 1, 1, 3)
    metti(t, 5, 5, 3)
    return t
  }

  return [
    con('Pannelli chiari', pannelli(2, 1)),
    con('Pannelli scuri', pannelli(1, 0)),
    con('Vetrata', vetrata(0, 1, 3)),
    con('Vetrata chiara', vetrata(1, 3, 2)),
    con('Muro di vetro', muroVetro()),
    con('Balcone', balcone(3, 2, 0)),
    con('Balcone scuro', balcone(2, 1, 0)),
    con('Finestra a nastro', nastro(2, 1, 3)),
    con('Parapetto chiaro', parapetto(3, 2, 1)),
    con('Parapetto scuro', parapetto(2, 1, 0)),
    con('Tetto di ghiaia', tettoGhiaia()),
    con('Antenna', antenna()),
    con('Condizionatore', condizionatore()),
    con('Insegna luminosa', insegna()),
    con('Porta a vetri', portaVetri()),
    con('Gradini', gradini()),
    con('Griglia di aerazione', griglia()),
    con('Pilastro', pilastro())
  ]
}

// ------------------------------ Villaggio ------------------------------

function villaggio(): TileKit[] {
  // Muro a graticcio: intonaco chiaro e travi di legno scure.
  const graticcio = (muro: Colore, trave: Colore): Colore[] => {
    const t = nuovo(muro)
    rigaVerticale(t, 1, trave)
    rigaVerticale(t, 6, trave)
    rigaOrizzontale(t, 3, trave)
    for (let i = 0; i < 3; i++) metti(t, 2 + i, 4 + i, trave)
    puntina(t, muro === 3 ? 2 : muro, 0.06, 21)
    return t
  }

  // Tetto di paglia: fili corti e irregolari.
  const paglia = (base: Colore, scuro: Colore, chiaro: Colore): Colore[] => {
    const t = nuovo(base)
    for (let y = 1; y < 8; y += 2) {
      rigaOrizzontale(t, y, scuro)
      for (let x = y % 4 === 1 ? 0 : 2; x < 8; x += 4) metti(t, x, y + 1, chiaro)
    }
    return t
  }

  // Trave di legno, orizzontale o verticale.
  const trave = (verticale: boolean): Colore[] => {
    const t = nuovo(2)
    if (verticale) {
      rettangolo(t, 3, 0, 4, 7, 1)
      rigaVerticale(t, 3, 0, 0, 7)
      for (let y = 2; y < 8; y += 3) metti(t, 4, y, 0)
    } else {
      rettangolo(t, 0, 3, 7, 4, 1)
      rigaOrizzontale(t, 3, 0)
      for (let x = 2; x < 8; x += 3) metti(t, x, 4, 0)
    }
    return t
  }

  // Porta di stalla: due ante con le croci di rinforzo.
  const portaStalla = (): Colore[] => {
    const t = nuovo(2)
    rettangolo(t, 0, 0, 7, 7, 0)
    rettangolo(t, 1, 1, 6, 7, 1)
    rigaOrizzontale(t, 3, 0, 1, 6)
    rigaOrizzontale(t, 5, 0, 1, 6)
    rigaVerticale(t, 3, 0, 1, 7)
    rigaVerticale(t, 4, 0, 1, 7)
    metti(t, 4, 6, 3)
    return t
  }

  // Finestra con le persiane aperte.
  const persiane = (muro: Colore, legno: Colore, vetro: Colore): Colore[] => {
    const t = nuovo(muro)
    rettangolo(t, 2, 1, 5, 5, 0)
    rettangolo(t, 3, 2, 4, 4, vetro)
    rigaVerticale(t, 1, legno, 1, 5)
    rigaVerticale(t, 6, legno, 1, 5)
    for (const y of [1, 3, 5]) {
      metti(t, 1, y, 0)
      metti(t, 6, y, 0)
    }
    return t
  }

  const pozzo = (): Colore[] => {
    const t = nuovo(2)
    rettangolo(t, 0, 0, 7, 1, 0)
    metti(t, 0, 0, 2)
    metti(t, 7, 0, 2)
    rigaVerticale(t, 1, 0, 2, 4)
    rigaVerticale(t, 6, 0, 2, 4)
    rettangolo(t, 3, 2, 4, 2, 2)
    metti(t, 3, 3, 0)
    metti(t, 4, 3, 0)
    rettangolo(t, 1, 4, 6, 7, 3)
    rigaOrizzontale(t, 4, 0, 1, 6)
    rigaOrizzontale(t, 6, 2, 1, 6)
    metti(t, 2, 5, 2)
    metti(t, 5, 7, 2)
    return t
  }

  const staccionata = (palo: boolean): Colore[] => {
    const t = nuovo(2)
    if (palo) {
      rettangolo(t, 3, 0, 4, 7, 1)
      rigaVerticale(t, 3, 0, 0, 7)
    } else {
      rigaOrizzontale(t, 2, 1)
      rigaOrizzontale(t, 5, 1)
      for (const x of [1, 6]) {
        rigaVerticale(t, x, 1, 0, 7)
        metti(t, x, 0, 0)
      }
    }
    return t
  }

  const fienile = (): Colore[] => {
    const t = nuovo(2)
    rettangolo(t, 1, 3, 6, 7, 1)
    rettangolo(t, 2, 4, 5, 7, 3)
    for (let i = 0; i < 3; i++) rigaOrizzontale(t, 5 + i, 1, 2 + i, 5 - i)
    rigaOrizzontale(t, 3, 0, 1, 6)
    return t
  }

  const botte = (): Colore[] => {
    const t = nuovo(2)
    rettangolo(t, 1, 1, 6, 7, 1)
    for (let x = 2; x < 6; x += 2) rigaVerticale(t, x, 2, 1, 7)
    rigaOrizzontale(t, 1, 0, 1, 6)
    rigaOrizzontale(t, 3, 0, 1, 6)
    rigaOrizzontale(t, 6, 0, 1, 6)
    metti(t, 1, 7, 0)
    metti(t, 6, 7, 0)
    return t
  }

  const ruota = (): Colore[] => {
    const t = nuovo(2)
    const M = [
      '..####..',
      '.##..##.',
      '##....##',
      '#..##..#',
      '#..##..#',
      '##....##',
      '.##..##.',
      '..####..'
    ]
    for (let y = 0; y < 8; y++) {
      for (let x = 0; x < 8; x++) if (M[y][x] === '#') metti(t, x, y, 1)
    }
    rigaOrizzontale(t, 4, 1, 1, 6)
    rigaVerticale(t, 4, 1, 1, 6)
    return t
  }

  // Campanile: arco e campana.
  const campanile = (): Colore[] => {
    const t = nuovo(2)
    rettangolo(t, 1, 0, 6, 7, 1)
    rettangolo(t, 2, 2, 5, 5, 0)
    rettangolo(t, 3, 3, 4, 4, 3)
    metti(t, 3, 5, 2)
    metti(t, 4, 5, 2)
    rigaOrizzontale(t, 1, 0, 1, 6)
    rigaOrizzontale(t, 6, 0, 1, 6)
    return t
  }

  // Muro di sassi di fiume.
  const sassi = (): Colore[] => {
    const t = nuovo(2)
    const pietre: Array<[number, number, number, number]> = [
      [0, 0, 2, 1],
      [4, 0, 7, 1],
      [0, 3, 1, 4],
      [2, 2, 3, 3],
      [5, 3, 7, 4],
      [0, 5, 2, 6],
      [4, 6, 7, 7]
    ]
    for (const [x0, y0, x1, y1] of pietre) rettangolo(t, x0, y0, x1, y1, 1)
    for (const [x, y] of [[0, 0], [4, 0], [2, 2], [5, 3], [0, 5], [4, 6]]) metti(t, x, y, 3)
    return t
  }

  return [
    con('Graticcio chiaro', graticcio(3, 1)),
    con('Graticcio scuro', graticcio(2, 0)),
    con('Paglia chiara', paglia(2, 1, 3)),
    con('Paglia scura', paglia(1, 0, 2)),
    con('Trave orizzontale', trave(false)),
    con('Trave verticale', trave(true)),
    con('Porta di stalla', portaStalla()),
    con('Finestra con persiane', persiane(3, 1, 0)),
    con('Finestra rustica', persiane(2, 1, 3)),
    con('Pozzo', pozzo()),
    con('Staccionata', staccionata(false)),
    con('Palo della staccionata', staccionata(true)),
    con('Balla di fieno', fienile()),
    con('Botte', botte()),
    con('Ruota del carro', ruota()),
    con('Campanile', campanile()),
    con('Muro di sassi', sassi())
  ]
}

// ------------------------------ Grotta ------------------------------

function grotta(): TileKit[] {
  const roccia = (base: Colore, chiaro: Colore, scuro: Colore): Colore[] => {
    const t = nuovo(base)
    puntina(t, chiaro, 0.18, 30)
    puntina(t, scuro, 0.12, 31)
    rigaOrizzontale(t, 0, scuro)
    return t
  }

  const pavimento = (): Colore[] => {
    const t = nuovo(1)
    puntina(t, 0, 0.18, 40)
    for (const punto of [[1, 1], [2, 2], [3, 3], [5, 5], [6, 6]] as const) {
      metti(t, punto[0], punto[1], 0)
    }
    metti(t, 6, 1, 2)
    metti(t, 1, 6, 2)
    return t
  }

  const ciottoli = (): Colore[] => {
    const t = nuovo(1)
    const c: Array<[number, number]> = [
      [1, 1], [4, 2], [0, 4], [5, 4], [2, 6], [6, 6]
    ]
    for (const [x, y] of c) {
      rettangolo(t, x, y, x + 1, y + 1, 2)
      metti(t, x, y, 3)
    }
    return t
  }

  const punta = (verso: 'su' | 'giu', colore: Colore): Colore[] => {
    const t = nuovo(1)
    const M = [
      '########',
      '.######.',
      '.######.',
      '..####..',
      '..####..',
      '...##...',
      '...##...',
      '....#...'
    ]
    for (let y = 0; y < 8; y++) {
      for (let x = 0; x < 8; x++) {
        if (M[y][x] !== '#') continue
        metti(t, x, verso === 'su' ? 7 - y : y, colore)
      }
    }
    return t
  }

  const cristallo = (colore: Colore, luce: Colore): Colore[] => {
    const t = nuovo(1)
    rettangolo(t, 2, 2, 4, 6, colore)
    metti(t, 3, 1, colore)
    metti(t, 2, 7, colore)
    rettangolo(t, 5, 4, 6, 7, colore)
    metti(t, 5, 3, colore)
    rigaVerticale(t, 3, luce, 2, 5)
    metti(t, 2, 2, luce)
    metti(t, 5, 5, luce)
    return t
  }

  const funghiLuce = (): Colore[] => {
    const t = nuovo(1)
    rettangolo(t, 1, 3, 4, 4, 3)
    metti(t, 0, 4, 3)
    metti(t, 5, 4, 3)
    rettangolo(t, 2, 5, 3, 7, 2)
    rettangolo(t, 5, 1, 7, 2, 3)
    rettangolo(t, 6, 3, 6, 4, 2)
    metti(t, 2, 3, 2)
    metti(t, 6, 1, 2)
    return t
  }

  const acquaFonda = (): Colore[] => {
    const t = nuovo(0)
    for (let y = 1; y < 8; y += 3) {
      rigaOrizzontale(t, y, 1, 0, 6)
      metti(t, 3, y, 2)
    }
    return t
  }

  const ossa = (): Colore[] => {
    const t = nuovo(1)
    rettangolo(t, 2, 1, 5, 4, 3)
    rettangolo(t, 3, 5, 4, 5, 3)
    metti(t, 3, 2, 0)
    metti(t, 4, 2, 0)
    metti(t, 3, 4, 0)
    metti(t, 4, 4, 0)
    metti(t, 0, 7, 3)
    metti(t, 1, 6, 3)
    metti(t, 2, 7, 3)
    return t
  }

  const torcia = (): Colore[] => {
    const t = nuovo(0)
    rettangolo(t, 3, 0, 4, 2, 3)
    metti(t, 3, 0, 2)
    metti(t, 4, 1, 2)
    rettangolo(t, 3, 3, 4, 4, 1)
    rigaOrizzontale(t, 5, 2, 2, 5)
    metti(t, 2, 6, 2)
    metti(t, 5, 6, 2)
    return t
  }

  const portaPietra = (): Colore[] => {
    const t = nuovo(1)
    rettangolo(t, 1, 1, 6, 7, 0)
    rettangolo(t, 2, 2, 5, 7, 2)
    rigaOrizzontale(t, 2, 3, 2, 5)
    rigaVerticale(t, 4, 0, 3, 7)
    metti(t, 3, 4, 0)
    metti(t, 5, 4, 0)
    return t
  }

  const scalaPietra = (): Colore[] => {
    const t = nuovo(1)
    for (let i = 0; i < 4; i++) {
      rettangolo(t, 0, 1 + i * 2, 7, 1 + i * 2, 2)
      rettangolo(t, 0, 2 + i * 2, 7, 2 + i * 2, 0)
    }
    return t
  }

  const pilastroRoccia = (): Colore[] => {
    const t = nuovo(0)
    rettangolo(t, 2, 0, 5, 7, 1)
    rigaVerticale(t, 2, 0)
    rigaVerticale(t, 5, 0)
    for (let y = 1; y < 7; y += 2) {
      metti(t, 3, y, 2)
      metti(t, 4, y + 1, 2)
    }
    return t
  }

  const minerali = (): Colore[] => {
    const t = nuovo(1)
    puntina(t, 0, 0.15, 60)
    for (const [x, y] of [[1, 1], [2, 2], [5, 4], [6, 5], [3, 6], [4, 3]]) metti(t, x, y, 2)
    for (const [x, y] of [[1, 2], [5, 5], [3, 7]]) metti(t, x, y, 3)
    return t
  }

  return [
    con('Roccia di caverna', roccia(1, 2, 0)),
    con('Roccia chiara', roccia(2, 3, 1)),
    con('Pavimento di caverna', pavimento()),
    con('Ciottoli', ciottoli()),
    con("Stalattite (dall'alto)", punta('giu', 2)),
    con('Stalattite chiara', punta('giu', 3)),
    con('Stalagmite', punta('su', 2)),
    con('Cristallo', cristallo(2, 3)),
    con('Cristallo luminoso', cristallo(3, 2)),
    con('Funghi luminosi', funghiLuce()),
    con('Acqua sotterranea', acquaFonda()),
    con('Teschio e ossa', ossa()),
    con('Torcia a muro', torcia()),
    con('Porta di pietra', portaPietra()),
    con('Scala di pietra', scalaPietra()),
    con('Pilastro di roccia', pilastroRoccia()),
    con('Minerali', minerali())
  ]
}

// ------------------------------ Spiaggia ------------------------------

function spiaggia(): TileKit[] {
  const sabbia = (base: Colore, scuro: Colore): Colore[] => {
    const t = nuovo(base)
    puntina(t, scuro, 0.08, 50)
    return t
  }

  const conchiglie = (): Colore[] => {
    const t = sabbia(3, 2)
    for (const [x, y] of [[1, 2], [4, 5], [6, 1]]) {
      rettangolo(t, x, y, x + 1, y + 1, 1)
      metti(t, x, y, 2)
    }
    return t
  }

  const onda = (cresta: Colore, schiuma: Colore): Colore[] => {
    const t = nuovo(1)
    for (let x = 0; x < 8; x++) {
      const y = 3 + Math.round(Math.sin((x / 8) * Math.PI * 2) * 1.5)
      metti(t, x, y, cresta)
      metti(t, x, y - 1, schiuma)
      if (x % 3 === 0) metti(t, x, y + 1, cresta)
    }
    return t
  }

  const riva = (): Colore[] => {
    const t = nuovo(3)
    for (let y = 0; y < 3; y++) rigaOrizzontale(t, y, 1)
    rigaOrizzontale(t, 3, 2)
    puntina(t, 2, 0.1, 51)
    return t
  }

  const ombrellone = (): Colore[] => {
    const t = nuovo(3)
    rettangolo(t, 1, 1, 6, 2, 2)
    rettangolo(t, 2, 0, 5, 0, 2)
    metti(t, 3, 0, 1)
    metti(t, 2, 2, 1)
    metti(t, 5, 2, 1)
    rigaVerticale(t, 4, 1, 3, 7)
    rettangolo(t, 3, 7, 5, 7, 2)
    return t
  }

  const sdraio = (): Colore[] => {
    const t = nuovo(3)
    rettangolo(t, 2, 3, 6, 4, 2)
    rigaVerticale(t, 1, 2, 1, 4)
    metti(t, 1, 1, 1)
    rigaVerticale(t, 2, 1, 4, 7)
    rigaVerticale(t, 6, 1, 4, 7)
    rigaOrizzontale(t, 7, 1, 1, 7)
    return t
  }

  const palma = (chioma: Colore, ombra: Colore, tronco: Colore): Colore[] => {
    const t = nuovo(3)
    rettangolo(t, 2, 0, 5, 0, chioma)
    rettangolo(t, 1, 1, 6, 3, chioma)
    rettangolo(t, 0, 2, 7, 2, chioma)
    rettangolo(t, 1, 4, 2, 4, chioma)
    rettangolo(t, 5, 4, 6, 4, chioma)
    metti(t, 4, 3, ombra)
    metti(t, 6, 2, ombra)
    metti(t, 2, 1, 3)
    rettangolo(t, 3, 4, 4, 7, tronco)
    metti(t, 2, 5, tronco)
    return t
  }

  const pontile = (palo: boolean): Colore[] => {
    const t = nuovo(1)
    if (palo) {
      rettangolo(t, 0, 1, 7, 2, 2)
      rigaOrizzontale(t, 1, 3)
      rigaVerticale(t, 1, 1, 2, 7)
      rigaVerticale(t, 6, 1, 2, 7)
      metti(t, 1, 3, 0)
      metti(t, 6, 3, 0)
    } else {
      rettangolo(t, 0, 1, 7, 6, 2)
      for (let y = 1; y < 7; y += 2) rigaOrizzontale(t, y, 0)
      for (let x = 0; x < 8; x += 4) metti(t, x, 2, 0)
      rigaOrizzontale(t, 1, 3)
    }
    return t
  }

  const barca = (): Colore[] => {
    const t = nuovo(1)
    const M = [
      '........',
      '...##...',
      '...##...',
      '..####..',
      '.######.',
      '#######.',
      '######..',
      '........'
    ]
    for (let y = 0; y < 8; y++) {
      for (let x = 0; x < 8; x++) if (M[y][x] === '#') metti(t, x, y, 2)
    }
    rigaOrizzontale(t, 5, 3, 1, 6)
    rigaOrizzontale(t, 6, 0, 2, 5)
    rigaVerticale(t, 3, 3, 3, 4)
    return t
  }

  const salvagente = (): Colore[] => {
    const t = nuovo(1)
    const M = [
      '..####..',
      '.##..##.',
      '##....##',
      '#......#',
      '#......#',
      '##....##',
      '.##..##.',
      '..####..'
    ]
    for (let y = 0; y < 8; y++) {
      for (let x = 0; x < 8; x++) if (M[y][x] === '#') metti(t, x, y, 3)
    }
    metti(t, 3, 3, 0)
    metti(t, 4, 3, 0)
    metti(t, 3, 4, 0)
    metti(t, 4, 4, 0)
    return t
  }

  const castello = (): Colore[] => {
    const t = nuovo(3)
    rettangolo(t, 1, 4, 6, 7, 2)
    rettangolo(t, 0, 2, 2, 7, 2)
    rettangolo(t, 5, 2, 7, 7, 2)
    metti(t, 0, 1, 2)
    metti(t, 2, 1, 2)
    metti(t, 5, 1, 2)
    metti(t, 7, 1, 2)
    rettangolo(t, 3, 6, 4, 7, 1)
    rigaVerticale(t, 6, 1, 4, 7)
    metti(t, 1, 5, 1)
    return t
  }

  return [
    con('Sabbia fine', sabbia(3, 2)),
    con('Sabbia dorata', sabbia(2, 1)),
    con('Sabbia con conchiglie', conchiglie()),
    con('Ciottoli di spiaggia', (() => {
      const t = sabbia(3, 2)
      for (const [x, y] of [[1, 3], [5, 2], [3, 6], [6, 5]]) {
        rettangolo(t, x, y, x + 1, y + 1, 1)
      }
      return t
    })()),
    con('Onda', onda(2, 3)),
    con('Onda scura', onda(1, 2)),
    con('Riva', riva()),
    con('Ombrellone', ombrellone()),
    con('Sdraio', sdraio()),
    con('Palma', palma(1, 0, 2)),
    con('Palma chiara', palma(2, 1, 1)),
    con('Pontile', pontile(false)),
    con('Palo del pontile', pontile(true)),
    con('Barca', barca()),
    con('Salvagente', salvagente()),
    con('Castello di sabbia', castello())
  ]
}

// ------------------------------ Neve ------------------------------

function neve(): TileKit[] {
  const manto = (base: Colore, ombra: Colore): Colore[] => {
    const t = nuovo(base)
    puntina(t, ombra, 0.07, 70)
    return t
  }

  const impronte = (): Colore[] => {
    const t = manto(3, 2)
    for (const [x, y] of [[2, 1], [3, 3], [2, 5], [3, 7]]) {
      rettangolo(t, x, y, x + 1, y, 2)
      metti(t, x, y, 1)
    }
    return t
  }

  const ghiaccio = (crepe: boolean): Colore[] => {
    const t = nuovo(3)
    rettangolo(t, 1, 1, 6, 6, 2)
    if (crepe) {
      for (let i = 0; i < 4; i++) metti(t, 2 + i, 3 + (i % 2), 0)
      metti(t, 5, 2, 0)
      metti(t, 3, 5, 0)
    } else {
      metti(t, 2, 2, 3)
      metti(t, 5, 5, 3)
    }
    return t
  }

  const cumulo = (): Colore[] => {
    const t = nuovo(3)
    rettangolo(t, 0, 5, 7, 7, 2)
    rettangolo(t, 1, 4, 6, 4, 2)
    metti(t, 2, 5, 3)
    metti(t, 4, 6, 3)
    return t
  }

  const pinoNeve = (): Colore[] => {
    const t = nuovo(3)
    const M = [
      '...##...',
      '..####..',
      '.######.',
      '..####..',
      '.######.',
      '########',
      '...##...',
      '...##...'
    ]
    for (let y = 0; y < 8; y++) {
      for (let x = 0; x < 8; x++) if (M[y][x] === '#') metti(t, x, y, 1)
    }
    for (const [x, y] of [[2, 2], [3, 2], [4, 3], [5, 4], [2, 5], [6, 5]]) metti(t, x, y, 3)
    rettangolo(t, 3, 6, 4, 7, 0)
    return t
  }

  const pupazzo = (): Colore[] => {
    const t = nuovo(3)
    rettangolo(t, 3, 0, 4, 0, 0)
    rettangolo(t, 2, 1, 5, 1, 0)
    rettangolo(t, 2, 2, 5, 4, 2)
    rettangolo(t, 1, 5, 6, 7, 2)
    metti(t, 3, 2, 0)
    metti(t, 4, 2, 0)
    metti(t, 3, 6, 0)
    metti(t, 4, 5, 0)
    metti(t, 2, 3, 3)
    metti(t, 5, 7, 3)
    return t
  }

  const ghiacciolo = (): Colore[] => {
    const t = nuovo(3)
    rigaOrizzontale(t, 1, 2)
    rettangolo(t, 1, 2, 2, 4, 2)
    metti(t, 2, 5, 2)
    rettangolo(t, 5, 2, 5, 3, 2)
    metti(t, 5, 4, 2)
    metti(t, 1, 2, 3)
    metti(t, 6, 2, 3)
    return t
  }

  const igloo = (): Colore[] => {
    const t = nuovo(3)
    const M = [
      '........',
      '..####..',
      '.######.',
      '########',
      '########',
      '########',
      '########',
      '########'
    ]
    for (let y = 0; y < 8; y++) {
      for (let x = 0; x < 8; x++) if (M[y][x] === '#') metti(t, x, y, 2)
    }
    for (let y = 2; y < 8; y++) {
      for (let x = 0; x < 8; x++) {
        if (y % 2 === 0) metti(t, x, y, 2)
      }
    }
    rettangolo(t, 3, 5, 4, 7, 0)
    rigaOrizzontale(t, 3, 3, 0, 7)
    return t
  }

  const slitta = (): Colore[] => {
    const t = nuovo(3)
    rettangolo(t, 1, 2, 5, 3, 1)
    rigaOrizzontale(t, 2, 0, 1, 5)
    rigaVerticale(t, 1, 1, 3, 5)
    rigaVerticale(t, 5, 1, 3, 5)
    rigaOrizzontale(t, 6, 0, 0, 6)
    metti(t, 0, 5, 0)
    metti(t, 7, 6, 0)
    return t
  }

  return [
    con('Neve', manto(3, 2)),
    con('Neve con impronte', impronte()),
    con('Neve alta', cumulo()),
    con('Ghiaccio', ghiaccio(false)),
    con('Ghiaccio crepato', ghiaccio(true)),
    con('Pino innevato', pinoNeve()),
    con('Pupazzo di neve', pupazzo()),
    con('Ghiacciolo', ghiacciolo()),
    con('Igloo', igloo()),
    con('Slitta', slitta()),
    con('Roccia innevata', (() => {
      const t = nuovo(3)
      rettangolo(t, 1, 3, 6, 7, 2)
      rettangolo(t, 2, 2, 5, 2, 2)
      rettangolo(t, 1, 2, 6, 3, 3)
      metti(t, 4, 5, 1)
      metti(t, 2, 6, 1)
      return t
    })())
  ]
}

// ------------------------------ Il catalogo ------------------------------


export const KIT_BASE: CategoriaKit[] = [
  {
    id: 'terreno',
    tavolozza: 'prato',
    nome: 'Terreno e strade',
    descrizione: 'Erba, terra, sentieri, sabbia, asfalto: le basi per riempire la scena.',
    tile: terreno()
  },
  {
    id: 'acqua',
    tavolozza: 'mare',
    nome: 'Mare e costa',
    descrizione: 'Onde in quattro pose, rive nei quattro lati, scogli: il mare che si muove.',
    tile: acqua()
  },
  {
    id: 'muri',
    tavolozza: 'pietra',
    nome: 'Muri e facciate',
    descrizione: 'Intonaco, mattoni, pietra, finestre, porte, vetrine: le pareti degli edifici.',
    tile: muri()
  },
  {
    id: 'tetti',
    tavolozza: 'tegole',
    nome: 'Tetti e comignoli',
    descrizione: 'Tegole, colmi, grondaie, angoli, ardesia, comignoli e abbaini.',
    tile: tetti()
  },
  {
    id: 'natura',
    tavolozza: 'bosco',
    nome: 'Bosco e piante',
    descrizione: 'Alberi, pini, cespugli, fiori, rocce, tronchi e funghi.',
    tile: natura()
  },
  {
    id: 'montagna',
    tavolozza: 'roccia',
    nome: 'Montagna',
    descrizione: 'Rocce, neve, ghiaioni e crepacci per i paesaggi in quota.',
    tile: montagna()
  },
  {
    id: 'palazzi',
    tavolozza: 'vetro',
    nome: 'Palazzi e città moderna',
    descrizione: 'Vetrate, balconi, parapetti, antenne, insegne luminose e ingressi a vetri.',
    tile: palazzi()
  },
  {
    id: 'villaggio',
    tavolozza: 'campagna',
    nome: 'Villaggio e case di campagna',
    descrizione: 'Muri a graticcio, tetti di paglia, travi, pozzi, staccionate, botti e campanili.',
    tile: villaggio()
  },
  {
    id: 'grotta',
    tavolozza: 'grotta',
    nome: 'Grotta e sotterraneo',
    descrizione: 'Rocce, stalattiti, cristalli, funghi luminosi, torce, porte di pietra e ragnatele.',
    tile: grotta()
  },
  {
    id: 'spiaggia',
    tavolozza: 'sabbia',
    nome: 'Spiaggia e tropici',
    descrizione: 'Sabbia, onde, rive, ombrelloni, palme, pontili, barche e castelli di sabbia.',
    tile: spiaggia()
  },
  {
    id: 'neve',
    tavolozza: 'neve',
    nome: 'Neve e ghiaccio',
    descrizione: 'Manto nevoso, impronte, ghiaccio, pini innevati, pupazzi, igloo e slitte.',
    tile: neve()
  },
  {
    id: 'citta',
    tavolozza: 'asfalto',
    nome: 'Città e arredo urbano',
    descrizione: 'Campane della raccolta differenziata, panchine, lampioni, semafori, fontane.',
    tile: citta()
  },
  {
    id: 'negozi',
    tavolozza: 'insegne',
    nome: 'Negozi e insegne',
    descrizione: 'Insegne, tende colorate, vetrine, porte a vetri, distributori.',
    tile: negozi()
  },
  {
    id: 'interni',
    tavolozza: 'legno',
    nome: 'Interni: pavimenti e muri',
    descrizione: 'Legno, piastrelle, carta da parati, porte e scale per gli interni.',
    tile: interniStrutture()
  },
  {
    id: 'mobili',
    tavolozza: 'mobili',
    nome: 'Interni: mobili',
    descrizione: 'Letto completo, tavolo, sedie, armadio, divano, tappeti, scaffale, camino.',
    tile: interniMobili()
  },
  {
    id: 'cucina',
    tavolozza: 'ceramica',
    nome: 'Interni: cucina e bagno',
    descrizione: 'Piani cucina, frigo, lavandino, fornello, wc, vasca, doccia, lampade, quadri.',
    tile: cucinaBagno()
  }
]

// ---------------------- Tavolozze dei singoli tile ----------------------
//
// Ogni categoria ha una tavolozza, ma qualche tile sta bene in un'altra: per
// esempio l'asfalto dentro "Terreno e strade", che in verde sarebbe erba.
// Qui si dice, tile per tile, quale tavolozza usare.

const TAVOLOZZE_PARTICOLARI: Record<string, Record<string, string>> = {
  terreno: {
    Asfalto: 'asfalto',
    'Strada con linea': 'asfalto',
    Marciapiede: 'asfalto',
    Neve: 'neve',
    Sabbia: 'sabbia',
    'Sabbia bagnata': 'sabbia',
    Terra: 'campagna',
    'Terra chiara': 'campagna',
    Sentiero: 'campagna',
    'Sentiero scuro': 'campagna',
    Fango: 'campagna',
    'Erba secca': 'campagna'
  },
  acqua: { Scoglio: 'roccia', 'Scoglio grande': 'roccia' },
  muri: {
    'Mattoni chiari': 'tegole',
    'Mattoni scuri': 'tegole',
    Vetrina: 'vetro',
    Saracinesca: 'asfalto'
  },
  tetti: { Ardesia: 'roccia', 'Ardesia chiara': 'roccia' },
  natura: {
    Roccia: 'roccia',
    'Roccia scura': 'roccia',
    'Fiore chiaro': 'insegne',
    'Fiore scuro': 'insegne',
    Fungo: 'tegole'
  },
  montagna: { Neve: 'neve', 'Neve compatta': 'neve', 'Muschio di roccia': 'bosco' },
  palazzi: {
    'Pannelli chiari': 'pietra',
    'Pannelli scuri': 'pietra',
    'Parapetto chiaro': 'pietra',
    'Parapetto scuro': 'pietra',
    Pilastro: 'pietra',
    Gradini: 'pietra',
    'Insegna luminosa': 'insegne'
  },
  villaggio: { 'Muro di sassi': 'roccia', 'Porta di stalla': 'legno' },
  grotta: {
    Cristallo: 'vetro',
    'Cristallo luminoso': 'vetro',
    'Acqua sotterranea': 'mare',
    'Torcia a muro': 'fuoco'
  },
  spiaggia: {
    Onda: 'mare',
    'Onda scura': 'mare',
    Riva: 'mare',
    Salvagente: 'tegole',
    Palma: 'bosco',
    'Palma chiara': 'bosco'
  },
  neve: { Ghiaccio: 'vetro', 'Ghiaccio crepato': 'vetro', 'Pino innevato': 'bosco' },
  citta: {
    'Campana carta': 'mare',
    'Campana plastica': 'sabbia',
    'Campana vetro': 'bosco',
    'Campana indifferenziata': 'roccia',
    Panchina: 'campagna',
    'Panchina scura': 'mobili',
    Fontana: 'pietra',
    'Cassetta delle lettere': 'tegole',
    Idrante: 'tegole',
    Cestino: 'asfalto',
    Semaforo: 'asfalto',
    Cartello: 'asfalto',
    Pozzanghera: 'vetro',
    'Buca del tombino': 'asfalto'
  },
  negozi: {
    'Porta del negozio': 'legno',
    'Porta del negozio scura': 'legno',
    'Vetrina grande': 'vetro',
    Distributore: 'asfalto',
    'Orologio da parete': 'pietra'
  },
  interni: {
    'Piastrella chiara': 'ceramica',
    'Piastrella scura': 'ceramica',
    'Piastrella a scacchi': 'ceramica',
    'Muro interno chiaro': 'pietra',
    'Muro interno scuro': 'pietra',
    Ascensore: 'asfalto'
  },
  cucina: {
    'Piano cucina scuro': 'mobili',
    'Quadro chiaro': 'insegne',
    'Quadro scuro': 'insegne'
  }
}

// Applica le eccezioni: da qui in poi ogni tile sa con che colori si disegna.
for (const categoria of KIT_BASE) {
  const eccezioni = TAVOLOZZE_PARTICOLARI[categoria.id]
  if (!eccezioni) continue
  for (const singolo of categoria.tile) {
    const scelta = eccezioni[singolo.nome]
    if (scelta) singolo.tavolozza = scelta
  }
}

/** Le eccezioni dichiarate, per le prove: ogni nome deve esistere nel kit. */
export function eccezioniTavolozze(): Array<{ categoria: string; tile: string; tavolozza: string }> {
  const elenco: Array<{ categoria: string; tile: string; tavolozza: string }> = []
  for (const [categoria, voci] of Object.entries(TAVOLOZZE_PARTICOLARI)) {
    for (const [tile, tavolozza] of Object.entries(voci)) elenco.push({ categoria, tile, tavolozza })
  }
  return elenco
}

/** Quanti tile in tutto. */
export function totaleTileKit(): number {
  return KIT_BASE.reduce((somma, categoria) => somma + categoria.tile.length, 0)
}

/** Trova una categoria dall'identificativo. */
export function trovaCategoria(id: string): CategoriaKit | undefined {
  return KIT_BASE.find((categoria) => categoria.id === id)
}
