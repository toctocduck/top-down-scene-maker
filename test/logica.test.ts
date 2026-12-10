// Prove automatiche della logica: nessuna finestra, solo calcoli.
// Si lanciano con "npm test".

import { describe, expect, it } from 'vitest'
import {
  componiPixels,
  contaTileUnici,
  copiaBlocco,
  creaScena,
  esportaOggetti,
  incollaBlocco,
  leggiTile,
  lineaTile,
  ridimensionaScena,
  riempiArea,
  scriviTile,
  svuotaBlocco,
  type Tileset
} from '../src/shared/doc'
import {
  istruzioniDopoEsportazione,
  leggiMetadatiProgetto,
  nomeSfondoValido,
  normalizzaNomeSfondo
} from '../src/shared/gbstudio'
import { Cronologia, fotografia } from '../src/shared/history'
import { RGB_GB, indiceColorePiuVicino, quantizzaPixels } from '../src/shared/palette'
import { calcolaAggancio } from '../src/shared/snap'
import { validaSfondo } from '../src/shared/validate'

// ------------------------------ Colori ------------------------------

describe('palette Game Boy', () => {
  it('riconosce il colore piu\u0300 vicino', () => {
    expect(indiceColorePiuVicino(7, 24, 33)).toBe(0)
    expect(indiceColorePiuVicino(224, 248, 207)).toBe(3)
    // Un grigio scuro deve finire sul colore scuro, non sul chiaro.
    expect(indiceColorePiuVicino(20, 20, 20)).toBe(0)
    // Un grigio chiaro finisce sul chiaro.
    expect(indiceColorePiuVicino(220, 220, 220)).toBe(3)
  })

  it('riduce un\u2019immagine arbitraria ai soli quattro colori', () => {
    const dati = new Uint8ClampedArray([
      255, 0, 0, 255, // rosso -> il piu' simile
      0, 0, 0, 0, // trasparente -> diventa chiarissimo
      134, 192, 108, 255 // gia' giusto
    ])
    const cambiati = quantizzaPixels(dati)
    expect(cambiati).toBe(2)
    const ammessi = RGB_GB.map((c) => c.join(','))
    for (let i = 0; i < dati.length; i += 4) {
      expect(ammessi).toContain([dati[i], dati[i + 1], dati[i + 2]].join(','))
      expect(dati[i + 3]).toBe(255)
    }
  })
})

// ------------------------------ Scena ------------------------------

describe('la scena di tile', () => {
  it('nasce vuota con la misura richiesta', () => {
    const scena = creaScena(20, 18)
    expect(scena.tile).toHaveLength(360)
    expect(scena.tile.every((t) => t === -1)).toBe(true)
  })

  it('non scrive fuori dai bordi', () => {
    const scena = creaScena(4, 4)
    expect(scriviTile(scena, -1, 0, 5)).toBe(false)
    expect(scriviTile(scena, 4, 0, 5)).toBe(false)
    expect(leggiTile(scena, 99, 99)).toBe(-1)
    expect(scriviTile(scena, 0, 0, 5)).toBe(true)
  })

  it('si ridimensiona senza perdere il disegno', () => {
    const scena = creaScena(4, 4)
    scriviTile(scena, 1, 1, 7)
    scriviTile(scena, 3, 3, 9)
    const piuGrande = ridimensionaScena(scena, 8, 8)
    expect(leggiTile(piuGrande, 1, 1)).toBe(7)
    expect(leggiTile(piuGrande, 3, 3)).toBe(9)
    expect(piuGrande.tile).toHaveLength(64)

    const piuPiccola = ridimensionaScena(scena, 2, 2)
    expect(leggiTile(piuPiccola, 1, 1)).toBe(7)
    expect(piuPiccola.tile).toHaveLength(4)
  })

  it('disegna linee continue anche saltando di casella', () => {
    const scena = creaScena(20, 20)
    lineaTile(scena, 0, 0, 10, 0, 4)
    for (let x = 0; x <= 10; x++) expect(leggiTile(scena, x, 0)).toBe(4)
    expect(leggiTile(scena, 11, 0)).toBe(-1)
  })

  it('riempie solo l\u2019area collegata', () => {
    const scena = creaScena(5, 5)
    // Un muro verticale divide la scena in due.
    for (let y = 0; y < 5; y++) scriviTile(scena, 2, y, 1)
    const cambiati = riempiArea(scena, 0, 0, 3)
    expect(cambiati).toBe(10) // le 10 caselle a sinistra del muro
    expect(leggiTile(scena, 2, 2)).toBe(1) // il muro resta
    expect(leggiTile(scena, 4, 4)).toBe(-1) // l'altra meta' non e' toccata
  })

  it('copia e incolla un blocco di tile', () => {
    const scena = creaScena(8, 8)
    scriviTile(scena, 0, 0, 1)
    scriviTile(scena, 1, 0, 2)
    scriviTile(scena, 0, 1, 3)
    scriviTile(scena, 1, 1, 4)

    const blocco = copiaBlocco(scena, 0, 0, 1, 1)
    expect(blocco.w).toBe(2)
    expect(blocco.dati).toEqual([1, 2, 3, 4])

    incollaBlocco(scena, blocco, 4, 4)
    expect(leggiTile(scena, 4, 4)).toBe(1)
    expect(leggiTile(scena, 5, 4)).toBe(2)
    expect(leggiTile(scena, 4, 5)).toBe(3)
    expect(leggiTile(scena, 5, 5)).toBe(4)

    svuotaBlocco(scena, 0, 0, 1, 1)
    expect(leggiTile(scena, 0, 0)).toBe(-1)
    expect(leggiTile(scena, 4, 4)).toBe(1) // l'altra copia resta
  })

  it('conta i tile diversi', () => {
    const scena = creaScena(4, 4)
    expect(contaTileUnici(scena)).toBe(0)
    scriviTile(scena, 0, 0, 2)
    scriviTile(scena, 1, 0, 2)
    scriviTile(scena, 2, 0, 5)
    expect(contaTileUnici(scena)).toBe(2)
  })
})

// ------------------------------ Immagine finale ------------------------------

function tilesetDiProva(): Tileset {
  // Due tile: il primo tutto scuro, il secondo tutto chiaro.
  const dati = new Uint8ClampedArray(16 * 8 * 4)
  for (let i = 0; i < 8 * 8; i++) {
    dati[i * 4] = RGB_GB[0][0]
    dati[i * 4 + 1] = RGB_GB[0][1]
    dati[i * 4 + 2] = RGB_GB[0][2]
    dati[i * 4 + 3] = 255
  }
  for (let i = 64; i < 128; i++) {
    dati[i * 4] = RGB_GB[3][0]
    dati[i * 4 + 1] = RGB_GB[3][1]
    dati[i * 4 + 2] = RGB_GB[3][2]
    dati[i * 4 + 3] = 255
  }
  return { larghezza: 16, altezza: 8, dati }
}

describe('composizione dell\u2019immagine', () => {
  it('ha la misura in pixel della scena', () => {
    const scena = creaScena(20, 18)
    const pixels = componiPixels(scena, tilesetDiProva())
    expect(pixels.length).toBe(160 * 144 * 4)
  })

  it('dove non disegni mette il colore piu\u0300 chiaro', () => {
    const scena = creaScena(1, 1)
    const pixels = componiPixels(scena, tilesetDiProva())
    expect([pixels[0], pixels[1], pixels[2]]).toEqual(RGB_GB[3])
  })

  it('copia i pixel del tile scelto nella posizione giusta', () => {
    const scena = creaScena(2, 1)
    scriviTile(scena, 1, 0, 0) // tile scuro nella seconda casella
    const pixels = componiPixels(scena, tilesetDiProva())
    // Prima casella (x=0): chiaro. Seconda (x=8): scuro.
    const primoPx = 0
    const secondoPx = 8 * 4
    expect(pixels[primoPx]).toBe(RGB_GB[3][0])
    expect(pixels[secondoPx]).toBe(RGB_GB[0][0])
  })

  it('non esce dai bordi anche se un tile non esiste nel tileset', () => {
    const scena = creaScena(1, 1)
    scriviTile(scena, 0, 0, 99)
    const pixels = componiPixels(scena, tilesetDiProva())
    expect(pixels.length).toBe(64 * 4)
  })
})

describe('esportazione degli oggetti in tile', () => {
  it('converte i pixel in coordinate tile', () => {
    const scena = creaScena(20, 18)
    const dati = esportaOggetti(scena, [
      { id: 'a', tipo: 'attore', nome: 'Eroe', x: 32, y: 16, w: 16, h: 16 }
    ])
    expect(dati.scena.colonne).toBe(20)
    expect(dati.oggetti[0]).toEqual({
      nome: 'Eroe',
      tipo: 'attore',
      x: 4,
      y: 2,
      larghezza: 2,
      altezza: 2
    })
  })
})

// ------------------------------ Agganci magnetici ------------------------------

describe('agganci magnetici', () => {
  const base = {
    altri: [{ x: 80, y: 40, w: 16, h: 16 }],
    guide: [],
    larghezzaScena: 160,
    altezzaScena: 144,
    soglia: 7,
    magnete: true,
    griglia: false
  }

  /** Vero se una delle ancore del rettangolo tocca esattamente una linea. */
  const allineato = (
    r: { x: number; y: number; w: number; h: number },
    linee: Array<{ asse: 'verticale' | 'orizzontale'; posizione: number }>
  ): boolean =>
    linee.every((l) =>
      l.asse === 'verticale'
        ? [r.x, r.x + r.w / 2, r.x + r.w].includes(l.posizione)
        : [r.y, r.y + r.h / 2, r.y + r.h].includes(l.posizione)
    )

  it('aggancia al bordo della scena quando ci passi vicino', () => {
    const esito = calcolaAggancio({ ...base, rettangolo: { x: 3, y: 60, w: 16, h: 16 } })
    expect(esito.x).toBe(0)
    expect(esito.linee).toContainEqual({ asse: 'verticale', posizione: 0 })
  })

  it('quando aggancia, una delle ancore tocca davvero la linea', () => {
    for (const x of [70, 74, 78, 84, 88, 92]) {
      const esito = calcolaAggancio({ ...base, rettangolo: { x, y: 90, w: 16, h: 16 } })
      expect(allineato({ x: esito.x, y: esito.y, w: 16, h: 16 }, esito.linee)).toBe(true)
    }
  })

  it('aggancia il centro a una guida verticale', () => {
    const esito = calcolaAggancio({
      ...base,
      altri: [],
      rettangolo: { x: 40, y: 100, w: 16, h: 16 },
      guide: [{ asse: 'verticale', posizione: 50 }]
    })
    // Il centro e' a 48: si sposta di 2 per arrivare a 50.
    expect(esito.x).toBe(42)
    expect(esito.x + 8).toBe(50)
    expect(esito.linee).toContainEqual({ asse: 'verticale', posizione: 50 })
  })

  it('senza magnete non aggancia, ma la griglia arrotonda a 8', () => {
    const esito = calcolaAggancio({
      ...base,
      magnete: false,
      griglia: true,
      rettangolo: { x: 74, y: 90, w: 16, h: 16 }
    })
    expect(esito.x).toBe(72)
    expect(esito.y).toBe(88)
    expect(esito.linee).toHaveLength(0)
  })

  it('senza magnete e senza griglia si muove libero', () => {
    const esito = calcolaAggancio({
      ...base,
      magnete: false,
      griglia: false,
      rettangolo: { x: 74, y: 90, w: 16, h: 16 }
    })
    expect(esito.x).toBe(74)
    expect(esito.y).toBe(90)
  })

  it('non aggancia se la distanza supera la soglia', () => {
    const esito = calcolaAggancio({
      ...base,
      altri: [],
      guide: [],
      magnete: true,
      griglia: false,
      rettangolo: { x: 40, y: 90, w: 16, h: 16 }
    })
    expect(esito.x).toBe(40)
    expect(esito.linee).toHaveLength(0)
  })

  it('il magnete ha la precedenza sulla griglia sullo stesso asse', () => {
    const esito = calcolaAggancio({
      ...base,
      altri: [],
      guide: [{ asse: 'verticale', posizione: 45 }],
      griglia: true,
      rettangolo: { x: 44, y: 60, w: 16, h: 16 }
    })
    // 44 e' gia' multiplo di 8, ma la guida a 45 vince: l'oggetto si sposta di 1.
    expect(esito.linee).toContainEqual({ asse: 'verticale', posizione: 45 })
    expect(allineato({ x: esito.x, y: esito.y, w: 16, h: 16 }, esito.linee)).toBe(true)
  })
})

// ------------------------------ Controlli GB Studio ------------------------------

describe('controlli prima di esportare', () => {
  it('accetta la misura minima di una schermata Game Boy', () => {
    const esito = validaSfondo({ larghezza: 160, altezza: 144, tileUnici: 4 })
    expect(esito.valido).toBe(true)
    expect(esito.errori).toHaveLength(0)
  })

  it('rifiuta una scena troppo piccola e spiega cosa fare', () => {
    const esito = validaSfondo({ larghezza: 152, altezza: 144 })
    expect(esito.valido).toBe(false)
    expect(esito.errori[0]).toContain('troppo piccola')
    expect(esito.errori[0]).toContain('160 px')
  })

  it('rifiuta le misure non multiple di 8', () => {
    const esito = validaSfondo({ larghezza: 162, altezza: 144 })
    expect(esito.valido).toBe(false)
    expect(esito.errori.some((e) => e.includes('multiple di 8'))).toBe(true)
  })

  it('rifiuta un lato oltre 2040 pixel', () => {
    const esito = validaSfondo({ larghezza: 2048, altezza: 144 })
    expect(esito.valido).toBe(false)
    expect(esito.errori.some((e) => e.includes('troppo lungo'))).toBe(true)
  })

  it('rifiuta un\u2019area oltre 1.048.320 pixel', () => {
    // 2040 x 800 = 1.632.000: i lati vanno bene, l'area no.
    const esito = validaSfondo({ larghezza: 2040, altezza: 800 })
    expect(esito.valido).toBe(false)
    expect(esito.errori.some((e) => e.includes('superficie'))).toBe(true)
  })

  it('accetta una scena grande ma entro i limiti', () => {
    // 2040 x 512 = 1.044.480 pixel: sotto il massimo, lati e multipli a posto.
    const esito = validaSfondo({ larghezza: 2040, altezza: 512 })
    expect(esito.valido).toBe(true)
  })

  it('segnala i colori non ammessi', () => {
    const esito = validaSfondo({ larghezza: 160, altezza: 144, pixelFuoriPalette: 12 })
    expect(esito.valido).toBe(false)
    expect(esito.errori[0]).toContain('12 pixel')
  })

  it('avvisa se ci sono troppi tile diversi, senza bloccare', () => {
    const esito = validaSfondo({ larghezza: 1600, altezza: 144, tileUnici: 250 })
    expect(esito.valido).toBe(true)
    expect(esito.avvisi[0]).toContain('250 tile diversi')
  })
})

// ------------------------------ Annulla e ripeti ------------------------------

describe('cronologia', () => {
  const stato = (valore: number): ReturnType<typeof fotografia> => ({
    scena: { colonne: 4, righe: 4, tile: new Array(16).fill(valore) },
    oggetti: [],
    guide: []
  })

  it('annulla e ripete piu\u0300 passi', () => {
    const cronologia = new Cronologia()
    cronologia.inizia(stato(1))
    cronologia.conferma(stato(2))
    cronologia.inizia(stato(2))
    cronologia.conferma(stato(3))
    expect(cronologia.passi).toBe(2)

    const indietro = cronologia.annulla(stato(3))
    expect(indietro?.scena.tile[0]).toBe(2)
    const ancoraIndietro = cronologia.annulla(stato(2))
    expect(ancoraIndietro?.scena.tile[0]).toBe(1)
    expect(cronologia.puoAnnullare).toBe(false)
  })

  it('non registra un passo se non e\u0300 cambiato nulla', () => {
    const cronologia = new Cronologia()
    cronologia.inizia(stato(1))
    cronologia.conferma(stato(1))
    expect(cronologia.passi).toBe(0)
  })

  it('svuota i passi futuri quando modifichi di nuovo', () => {
    const cronologia = new Cronologia()
    cronologia.inizia(stato(1))
    cronologia.conferma(stato(2))
    cronologia.annulla(stato(2))
    expect(cronologia.puoRipetere).toBe(true)
    cronologia.inizia(stato(2))
    cronologia.conferma(stato(5))
    expect(cronologia.puoRipetere).toBe(false)
  })

  it('regge molti passi (annulla illimitato nella pratica)', () => {
    const cronologia = new Cronologia()
    for (let i = 0; i < 500; i++) {
      cronologia.inizia(stato(i))
      cronologia.conferma(stato(i + 1))
    }
    expect(cronologia.passi).toBe(500)
  })
})

// ------------------------------ GB Studio ------------------------------

describe('nomi per gli sfondi di GB Studio', () => {
  it('mette tutto in minuscolo e sostituisce gli spazi', () => {
    expect(normalizzaNomeSfondo('Foresta Oscura')).toBe('foresta-oscura')
  })

  it('toglie accenti e caratteri strani', () => {
    expect(normalizzaNomeSfondo('Citta\u0300 Perduta!')).toBe('citta-perduta')
    expect(normalizzaNomeSfondo('  ...ciao??  ')).toBe('ciao')
  })

  it('non lascia trattini in eccesso o ai bordi', () => {
    expect(normalizzaNomeSfondo('-a---b-')).toBe('a-b')
  })

  it('accetta solo lettere, numeri, trattino e trattino basso', () => {
    expect(normalizzaNomeSfondo('livello_1-bis')).toBe('livello_1-bis')
    expect(normalizzaNomeSfondo('nome con / e \\ dentro')).toBe('nome-con-e-dentro')
  })

  it('limita la lunghezza', () => {
    expect(normalizzaNomeSfondo('a'.repeat(100)).length).toBe(40)
  })

  it('riconosce un nome vuoto come non valido', () => {
    expect(normalizzaNomeSfondo('')).toBe('')
    expect(normalizzaNomeSfondo('!!!')).toBe('')
    expect(nomeSfondoValido('!!!')).toBe(false)
    expect(nomeSfondoValido('prato')).toBe(true)
  })
})

describe('lettura del file .gbsproj', () => {
  it('riconosce un progetto GB Studio 4', () => {
    const testo = JSON.stringify({
      _resourceType: 'project',
      name: 'Il mio gioco',
      author: 'Io',
      _version: '4.2.0',
      _release: '10'
    })
    expect(leggiMetadatiProgetto(testo, 'cartella')).toEqual({
      nome: 'Il mio gioco',
      tipo: 'moderno',
      versione: '4.2.0'
    })
  })

  it('riconosce un progetto vecchio (senza _resourceType)', () => {
    const testo = JSON.stringify({ name: 'Vecchio', version: '3.2.0' })
    expect(leggiMetadatiProgetto(testo, 'cartella')).toEqual({
      nome: 'Vecchio',
      tipo: 'classico',
      versione: 'sconosciuta'
    })
  })

  it('non si rompe se il file e\u0300 rovinato', () => {
    expect(leggiMetadatiProgetto('non sono json', 'prova')).toEqual({
      nome: 'prova',
      tipo: 'classico',
      versione: 'sconosciuta'
    })
  })
})

describe('istruzioni dopo l\u2019esportazione', () => {
  it('dice il percorso e ricorda di riaprire GB Studio', () => {
    const righe = istruzioniDopoEsportazione(
      '/progetto/assets/backgrounds/prato.png',
      '/progetto/assets/backgrounds/prato.scena-gbc.json',
      'moderno'
    )
    expect(righe.join(' ')).toContain('prato.png')
    expect(righe.join(' ')).toContain('prato.scena-gbc.json')
    expect(righe.join(' ')).toContain('riapri il progetto')
  })
})
