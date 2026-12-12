// Prove automatiche della logica: nessuna finestra, solo calcoli.
// Si lanciano con "npm test".

import { existsSync, readdirSync, readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import {
  contaColori,
  contorno,
  copiaDisegno,
  creaDisegno,
  disegnoDaTesto,
  inverti,
  leggiPixel,
  mettiPixel,
  pixelRgba,
  ridimensionaDisegno,
  riempi,
  ritaglia,
  specchia,
  testoDaDisegno,
  TRASPARENTE,
  VALORI_PIXEL
} from '../src/shared/pixel'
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
  totaleTileTileset,
  unisciTileset,
  type Tileset
} from '../src/shared/doc'
import {
  AMBIENTI,
  ASSET_PRONTI,
  assetDellAmbiente,
  categorieAsset,
  generaAsset,
  misuraAsset
} from '../src/shared/asset-pronti'
import {
  LINK_CURATI,
  consigliaTileset,
  costruisciQueryGitHub,
  contaAssetPack,
  daContenutiGitHub,
  daRegistroPlugin,
  daRicercaGitHub,
  descriviLicenza,
  dimensioniPng,
  filtraLinkCurati,
  nomeFileSicuro
} from '../src/shared/asset'
import {
  istruzioniDopoEsportazione,
  leggiMetadatiProgetto,
  nomeSfondoValido,
  normalizzaNomeSfondo
} from '../src/shared/gbstudio'
import { Cronologia, fotografia } from '../src/shared/history'
import {
  descriviModello,
  generaEdificio,
  misuraBlocco,
  normalizzaModello
} from '../src/shared/edificio'
import { tilesetDelleCategorie } from '../src/shared/kit-tileset'
import {
  impostaLingua,
  linguaAttuale,
  linguaDaSistema,
  quanteTraduzioni,
  t
} from '../src/shared/i18n'
import { INGLESE } from '../src/shared/testi-en'
import {
  creaTimbro,
  descriviTimbro,
  normalizzaElencoTimbri,
  normalizzaTimbro,
  tilePieniTimbro
} from '../src/shared/timbri'
import {
  KIT_BASE,
  eccezioniTavolozze,
  trovaCategoria,
  type CategoriaKit
} from '../src/shared/kit-base'
import {
  TAVOLOZZA_BASE,
  TAVOLOZZE,
  analizzaColoriScena,
  coloriDelTile,
  hexDaRgb,
  raggruppaInTavolozze,
  rgbDaHex,
  riduciTilesetAQuattroColori,
  trovaTavolozza
} from '../src/shared/tavolozze'
import { RGB_GB, indiceColorePiuVicino, quantizzaPixels } from '../src/shared/palette'
import { calcolaAggancio } from '../src/shared/snap'
import { validaSfondo } from '../src/shared/validate'

// ------------------------------ Colori ------------------------------

describe('gli asset pronti', () => {
  it('sono tanti e divisi per ambiente', () => {
    expect(ASSET_PRONTI.length).toBeGreaterThan(100)
    for (const ambiente of AMBIENTI) {
      expect(assetDellAmbiente(ambiente.id).length).toBeGreaterThan(0)
    }
  })

  it('hanno id e nomi tutti diversi', () => {
    const id = ASSET_PRONTI.map((a) => a.id)
    const nomi = ASSET_PRONTI.map((a) => a.nome)
    expect(new Set(id).size).toBe(id.length)
    expect(new Set(nomi).size).toBe(nomi.length)
  })

  it('ogni pezzo esiste davvero nel kit', () => {
    // Se un nome è sbagliato, generaAsset si ferma: qui lo scopriamo prima.
    for (const asset of ASSET_PRONTI) {
      expect(() => generaAsset(asset), asset.nome).not.toThrow()
    }
  })

  it('misura i pezzi larghi e quelli alti', () => {
    const divano = ASSET_PRONTI.find((a) => a.id === 'divano')
    const letto = ASSET_PRONTI.find((a) => a.id === 'letto')
    const camera = ASSET_PRONTI.find((a) => a.id === 'camera')
    expect(divano && misuraAsset(divano)).toEqual({ colonne: 3, righe: 1 })
    expect(letto && misuraAsset(letto)).toEqual({ colonne: 1, righe: 3 })
    expect(camera && misuraAsset(camera)).toEqual({ colonne: 2, righe: 3 })
  })

  it('lascia vuote le caselle che non servono', () => {
    const camera = ASSET_PRONTI.find((a) => a.id === 'camera')
    expect(camera).toBeDefined()
    if (!camera) return
    const { blocco } = generaAsset(camera)
    expect(blocco.dati).toHaveLength(6)
    // La seconda colonna, sotto la lampada, resta un buco.
    expect(blocco.dati[3]).toBe(-1)
    expect(blocco.dati[5]).toBe(-1)
    expect(blocco.dati[0]).toBeGreaterThanOrEqual(0)
  })

  it('porta nel blocco solo i tile che gli servono', () => {
    const frigo = ASSET_PRONTI.find((a) => a.id === 'frigo')
    expect(frigo).toBeDefined()
    if (!frigo) return
    const generato = generaAsset(frigo)
    expect(generato.blocco.w).toBe(1)
    expect(generato.blocco.h).toBe(1)
    // Il tile del frigo sta dentro il tileset dell'asset.
    expect(generato.blocco.dati[0]).toBeGreaterThanOrEqual(0)
    expect(generato.blocco.dati[0]).toBeLessThan(totaleTileTileset(generato.tileset))
    expect(generato.categorie.map((c) => c.id)).toEqual(['cucina'])
  })

  it('mette insieme tile di categorie diverse', () => {
    const stagno = ASSET_PRONTI.find((a) => a.id === 'stagno')
    expect(stagno).toBeDefined()
    if (!stagno) return
    expect(categorieAsset(stagno).map((c) => c.id)).toEqual(['acqua', 'natura'])
    const { blocco } = generaAsset(stagno)
    expect(blocco.w).toBe(2)
    expect(blocco.h).toBe(1)
  })
})

describe('palette Game Boy', () => {
  it('riconosce il colore più vicino', () => {
    expect(indiceColorePiuVicino(7, 24, 33)).toBe(0)
    expect(indiceColorePiuVicino(224, 248, 207)).toBe(3)
    // Un grigio scuro deve finire sul colore scuro, non sul chiaro.
    expect(indiceColorePiuVicino(20, 20, 20)).toBe(0)
    // Un grigio chiaro finisce sul chiaro.
    expect(indiceColorePiuVicino(220, 220, 220)).toBe(3)
  })

  it('riduce un’immagine arbitraria ai soli quattro colori', () => {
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

describe('tavolozze di colori', () => {
  it('ogni tavolozza ha quattro colori esadecimali validi', () => {
    for (const tavolozza of TAVOLOZZE) {
      expect(tavolozza.colori).toHaveLength(4)
      for (const colore of tavolozza.colori) {
        expect(colore).toMatch(/^#[0-9a-f]{6}$/)
      }
      // Quattro colori diversi, altrimenti la scala non serve a niente.
      expect(new Set(tavolozza.colori).size).toBe(4)
      // Il nome deve esistere anche in inglese.
      expect(INGLESE[tavolozza.nome]).toBeTruthy()
    }
    // Nessun identificativo ripetuto.
    expect(new Set(TAVOLOZZE.map((t) => t.id)).size).toBe(TAVOLOZZE.length)
  })

  it('la tavolozza di base è quella di GB Studio', () => {
    expect(TAVOLOZZA_BASE.id).toBe('gb')
    expect(TAVOLOZZA_BASE.colori).toEqual(['#071821', '#306850', '#86c06c', '#e0f8cf'])
    // Un identificativo che non esiste ricade sulla base, senza rompere niente.
    expect(trovaTavolozza('inventata').id).toBe('gb')
  })

  it('un colore fa avanti e indietro senza perdere pezzi', () => {
    expect(rgbDaHex('#306850')).toEqual([48, 104, 80])
    expect(hexDaRgb(48, 104, 80)).toBe('#306850')
    // I valori fuori scala vengono riportati dentro.
    expect(hexDaRgb(-10, 300, 12.4)).toBe('#00ff0c')
  })

  it('le eccezioni del kit puntano a categorie, tile e tavolozze che esistono', () => {
    const elenco = eccezioniTavolozze()
    expect(elenco.length).toBeGreaterThan(10)
    const ids = new Set(TAVOLOZZE.map((t) => t.id))
    for (const voce of elenco) {
      const categoria = trovaCategoria(voce.categoria)
      expect(categoria, `categoria mancante: ${voce.categoria}`).toBeTruthy()
      expect(categoria?.tile.some((t) => t.nome === voce.tile), `tile mancante: ${voce.tile}`).toBe(true)
      expect(ids.has(voce.tavolozza), `tavolozza mancante: ${voce.tavolozza}`).toBe(true)
    }
  })

  it('ogni categoria del kit ha una tavolozza vera', () => {
    const ids = new Set(TAVOLOZZE.map((t) => t.id))
    for (const categoria of KIT_BASE) {
      expect(ids.has(categoria.tavolozza), `categoria senza tavolozza: ${categoria.id}`).toBe(true)
      for (const singolo of categoria.tile) {
        if (!singolo.tavolozza) continue
        expect(ids.has(singolo.tavolozza), `tile senza tavolozza: ${singolo.nome}`).toBe(true)
      }
    }
  })

  it('i tile si raggruppano in tavolozze da quattro colori', () => {
    const gruppi = raggruppaInTavolozze([
      ['#000000', '#111111'],
      ['#222222', '#333333'],
      ['#444444', '#555555'],
      ['#000000', '#666666']
    ])
    expect(gruppi.length).toBeGreaterThanOrEqual(2)
    for (const gruppo of gruppi) expect(gruppo.length).toBeLessThanOrEqual(4)
    // I colori presenti in ingresso ci sono tutti anche in uscita.
    const uscita = new Set(gruppi.flat())
    expect(uscita.size).toBe(7)
  })

  it('una scena con una sola categoria usa una tavolozza sola', () => {
    const categoria: CategoriaKit = {
      id: 'prova',
      nome: 'Prova',
      descrizione: '',
      tavolozza: 'bosco',
      tile: [
        { nome: 'Scuro', pixel: new Array(64).fill(1) },
        { nome: 'Chiaro', pixel: new Array(64).fill(3) }
      ]
    }
    const { tileset } = tilesetDelleCategorie([categoria])
    const scena = { colonne: 4, righe: 1, tile: [0, 1, 0, 1] }
    const analisi = analizzaColoriScena(scena, tileset)
    expect(analisi.tileTroppiColori).toBe(0)
    expect(analisi.tavolozze).toHaveLength(1)
    expect(analisi.tavolozze[0].colori).toHaveLength(2)
    expect(analisi.tavolozze[0].tile).toBe(4)
    expect(analisi.colori).toBe(2)
  })

  it('tre categorie di colori diversi portano tre tavolozze', () => {
    const scelte = [trovaCategoria('natura')!, trovaCategoria('acqua')!, trovaCategoria('tetti')!]
    const { tileset, indice } = tilesetDelleCategorie(scelte)
    const scena = {
      colonne: 3,
      righe: 1,
      tile: [
        indice(scelte[0].id, scelte[0].tile[0].nome),
        indice(scelte[1].id, scelte[1].tile[0].nome),
        indice(scelte[2].id, scelte[2].tile[0].nome)
      ]
    }
    const analisi = analizzaColoriScena(scena, tileset)
    expect(analisi.tileTroppiColori).toBe(0)
    expect(analisi.tavolozze).toHaveLength(3)
  })

  it('una scena vuota non ha tavolozze', () => {
    const vuota = analizzaColoriScena({ colonne: 2, righe: 2, tile: [-1, -1, -1, -1] }, null)
    expect(vuota).toEqual({ tavolozze: [], tileTroppiColori: 0, colori: 0 })
  })

  it('un tile con cinque colori viene ridotto a quattro', () => {
    // Un tile 8x8: quattro quadranti di 4x4 più un pixel di un quinto colore.
    const larghezza = 8
    const dati = new Uint8ClampedArray(larghezza * 8 * 4)
    for (let y = 0; y < 8; y++) {
      for (let x = 0; x < 8; x++) {
        const i = (y * larghezza + x) * 4
        const colore: [number, number, number] =
          x < 4 && y < 4
            ? [255, 0, 0]
            : x >= 4 && y < 4
              ? [0, 255, 0]
              : x < 4
                ? [0, 0, 255]
                : [255, 255, 0]
        dati[i] = colore[0]
        dati[i + 1] = colore[1]
        dati[i + 2] = colore[2]
        dati[i + 3] = 255
      }
    }
    // Il quinto colore, su un solo pixel: deve sparire.
    const quinto = (7 * larghezza + 7) * 4
    dati[quinto] = 0
    dati[quinto + 1] = 0
    dati[quinto + 2] = 0

    const tileset = { larghezza, altezza: 8, dati }
    expect(coloriDelTile(tileset, 0, 1)).toHaveLength(5)
    const ridotti = riduciTilesetAQuattroColori(tileset)
    expect(ridotti).toBe(1)
    const rimasti = coloriDelTile(tileset, 0, 1)
    expect(rimasti).toHaveLength(4)
    // I quattro colori pieni restano dove erano.
    expect(rimasti).toContain('#ff0000')
    expect(rimasti).toContain('#00ff00')
    expect(rimasti).toContain('#0000ff')
    expect(rimasti).toContain('#ffff00')
    // E il tile non ha più cinque colori, quindi la scena è a norma.
    const analisi = analizzaColoriScena({ colonne: 1, righe: 1, tile: [0] }, tileset)
    expect(analisi.tileTroppiColori).toBe(0)
  })

  it('un tile che sta già in quattro colori non viene toccato', () => {
    const dati = new Uint8ClampedArray(8 * 8 * 4)
    for (let i = 0; i < dati.length; i += 4) {
      dati[i] = 7
      dati[i + 1] = 24
      dati[i + 2] = 33
      dati[i + 3] = 255
    }
    const tileset = { larghezza: 8, altezza: 8, dati }
    const prima = Array.from(dati)
    expect(riduciTilesetAQuattroColori(tileset)).toBe(0)
    expect(Array.from(dati)).toEqual(prima)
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

  it('riempie solo l’area collegata', () => {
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

describe('composizione dell’immagine', () => {
  it('ha la misura in pixel della scena', () => {
    const scena = creaScena(20, 18)
    const pixels = componiPixels(scena, tilesetDiProva())
    expect(pixels.length).toBe(160 * 144 * 4)
  })

  it('dove non disegni mette il colore più chiaro', () => {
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

  it('rifiuta un’area oltre 1.048.320 pixel', () => {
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

  it('segnala un tile con più di quattro colori', () => {
    const esito = validaSfondo({ larghezza: 160, altezza: 144, tileTroppiColori: 3 })
    expect(esito.valido).toBe(false)
    expect(esito.errori[0]).toContain('3 tile')
  })

  it('segnala una scena con più di otto tavolozze', () => {
    const esito = validaSfondo({ larghezza: 160, altezza: 144, tavolozze: 9 })
    expect(esito.valido).toBe(false)
    expect(esito.errori[0]).toContain('9 tavolozze')
  })

  it('accetta una scena con otto tavolozze', () => {
    const esito = validaSfondo({ larghezza: 160, altezza: 144, tavolozze: 8 })
    expect(esito.valido).toBe(true)
  })

  it('avvisa se il progetto è monocromatico, senza bloccare', () => {
    const esito = validaSfondo({ larghezza: 160, altezza: 144, modalitaColore: 'monocromatico' })
    expect(esito.valido).toBe(true)
    expect(esito.avvisi[0]).toContain('monocromatica')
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

  it('annulla e ripete più passi', () => {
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

  it('non registra un passo se non è cambiato nulla', () => {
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
    expect(normalizzaNomeSfondo('Città Perduta!')).toBe('citta-perduta')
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

  it('non si rompe se il file è rovinato', () => {
    expect(leggiMetadatiProgetto('non sono json', 'prova')).toEqual({
      nome: 'prova',
      tipo: 'classico',
      versione: 'sconosciuta'
    })
  })
})

describe('istruzioni dopo l’esportazione', () => {
  it('dice il percorso e ricorda di riaprire GB Studio', () => {
    const righe = istruzioniDopoEsportazione(
      '/progetto/assets/backgrounds/prato.png',
      '/progetto/assets/backgrounds/prato.scena-gbc.json'
    )
    expect(righe.join(' ')).toContain('prato.png')
    expect(righe.join(' ')).toContain('prato.scena-gbc.json')
    expect(righe.join(' ')).toContain('riapri il progetto')
  })
})

// ------------------------------ Ricerca asset ------------------------------

describe('lettura del registro di GB Studio', () => {
  const risposta = {
    name: 'GB Studio Plugins',
    plugins: [
      {
        id: 'Tomo/Dotton_Font_jaJP',
        name: 'Dotton Font',
        author: 'Tomo',
        description: 'Font giapponese',
        version: '1.0.0',
        type: 'assetPack',
        license: 'Exclusive License',
        url: 'https://example.org/font',
        images: ['screenshots/font_bitmap.png']
      },
      {
        id: 'Nekobungi/Amaitorte Japanese',
        name: 'Amaitorte',
        author: 'Nekobungi',
        type: 'assetPack',
        license: 'OFL-1.1',
        images: []
      },
      {
        id: 'pau-tomas/Smooth Fade',
        type: 'enginePlugin',
        license: 'MIT'
      }
    ]
  }

  it('legge nome, autore, licenza e tipo', () => {
    const voci = daRegistroPlugin(risposta)
    expect(voci).toHaveLength(3)
    expect(voci[0].nome).toBe('Dotton Font')
    expect(voci[0].autore).toBe('Tomo')
    expect(voci[0].tipo).toBe('assetPack')
    expect(contaAssetPack(voci)).toBe(2)
  })

  it('riconosce le licenze non libere', () => {
    const voci = daRegistroPlugin(risposta)
    expect(voci[0].libera).toBe(false) // Exclusive License
    expect(voci[1].libera).toBe(true) // OFL-1.1
  })

  it('costruisce l’indirizzo dell’anteprima codificando gli spazi', () => {
    const voci = daRegistroPlugin(risposta)
    expect(voci[0].immagine).toBe(
      'https://plugins.gbstudio.dev/Tomo/Dotton_Font_jaJP/screenshots/font_bitmap.png'
    )
    expect(voci[1].immagine).toBeNull()
  })

  it('codifica gli spazi nel percorso del pacchetto', () => {
    const voci = daRegistroPlugin(risposta)
    expect(voci[1].download).toBe(
      'https://plugins.gbstudio.dev/Nekobungi/Amaitorte%20Japanese/plugin.zip'
    )
  })

  it('non si rompe con risposte strane', () => {
    expect(daRegistroPlugin(null)).toEqual([])
    expect(daRegistroPlugin({ plugins: 'boh' })).toEqual([])
    expect(daRegistroPlugin([1, 2, 3])).toEqual([])
  })
})

describe('ricerca su GitHub', () => {
  const risposta = {
    items: [
      {
        full_name: 'DeerTears/GB-Studio-Community-Assets',
        description: 'Asset per GB Studio',
        license: { spdx_id: 'MIT' },
        stargazers_count: 120,
        default_branch: 'master',
        html_url: 'https://github.com/DeerTears/GB-Studio-Community-Assets'
      },
      {
        full_name: 'tizio/senza-licenza',
        description: '',
        license: null,
        stargazers_count: 3
      },
      {
        full_name: 'altro/repo',
        license: { spdx_id: 'NOASSERTION' },
        stargazers_count: 1
      }
    ]
  }

  it('legge i repository con licenza', () => {
    const voci = daRicercaGitHub(risposta)
    expect(voci).toHaveLength(3)
    expect(voci[0].nomeCompleto).toBe('DeerTears/GB-Studio-Community-Assets')
    expect(voci[0].proprietario).toBe('DeerTears')
    expect(voci[0].licenza).toBe('MIT')
    expect(voci[0].libera).toBe(true)
    expect(voci[0].stelle).toBe(120)
  })

  it('mette davanti i repository con licenza utilizzabile', () => {
    const voci = daRicercaGitHub({
      items: [
        { full_name: 'a/senza', license: null, stargazers_count: 900 },
        { full_name: 'b/con-licenza', license: { spdx_id: 'MIT' }, stargazers_count: 2 },
        { full_name: 'c/popolare', license: { spdx_id: 'CC0-1.0' }, stargazers_count: 50 }
      ]
    })
    expect(voci.map((v) => v.nomeCompleto)).toEqual(['c/popolare', 'b/con-licenza', 'a/senza'])
  })

  it('tratta la licenza assente come non libera', () => {
    const voci = daRicercaGitHub(risposta)
    expect(voci[1].libera).toBe(false)
    expect(voci[2].licenza).toBe('')
    expect(voci[2].libera).toBe(false)
  })

  it('costruisce una ricerca centrata sul Game Boy', () => {
    expect(costruisciQueryGitHub('tileset')).toBe('tileset gameboy')
    expect(costruisciQueryGitHub('gameboy tileset')).toBe('gameboy tileset')
    expect(costruisciQueryGitHub('GBC sprite')).toBe('GBC sprite')
    expect(costruisciQueryGitHub('')).toBe('gameboy pixel art tileset')
  })
})

describe('file di un repository GitHub', () => {
  it('tiene solo cartelle e PNG', () => {
    const voci = daContenutiGitHub([
      { name: 'Tilesets', path: 'Tilesets', type: 'dir' },
      { name: 'prato.png', path: 'Tilesets/prato.png', type: 'file', download_url: 'https://raw/x', size: 100 },
      { name: 'leggimi.md', path: 'Tilesets/leggimi.md', type: 'file', size: 10 },
      { name: 'albero.PNG', path: 'Tilesets/albero.PNG', type: 'file', download_url: 'https://raw/y', size: 50 }
    ])
    expect(voci.map((v) => v.nome)).toEqual(['Tilesets', 'albero.PNG', 'prato.png'])
    expect(voci[0].tipo).toBe('cartella')
    expect(voci[1].scarica).toBe('https://raw/y')
  })

  it('non si rompe con risposte strane', () => {
    expect(daContenutiGitHub(null)).toEqual([])
    expect(daContenutiGitHub({})).toEqual([])
  })
})

describe('licenze spiegate in italiano', () => {
  it('dice quando è libera e senza attribuzione', () => {
    expect(descriviLicenza('CC0-1.0').libera).toBe(true)
    expect(descriviLicenza('CC0-1.0').testo).toContain('nessuna attribuzione')
  })

  it('dice quando serve citare l’autore', () => {
    const d = descriviLicenza('CC-BY-4.0')
    expect(d.libera).toBe(true)
    expect(d.testo).toContain('citare')
  })

  it('blocca le licenze esclusive', () => {
    const d = descriviLicenza('Exclusive License')
    expect(d.libera).toBe(false)
    expect(d.testo).toContain('non è libera')
  })

  it('tratta la licenza assente come da verificare', () => {
    expect(descriviLicenza('').libera).toBe(false)
    expect(descriviLicenza('').testo).toContain('chiedi all’autore')
  })
})

describe('catalogo curato', () => {
  it('ha almeno sei fonti con indirizzo https', () => {
    expect(LINK_CURATI.length).toBeGreaterThanOrEqual(6)
    for (const link of LINK_CURATI) {
      expect(link.url.startsWith('https://')).toBe(true)
      expect(link.licenza.length).toBeGreaterThan(0)
      expect(['libera', 'varia']).toContain(link.statoLicenza)
    }
  })

  it('si filtra per parola', () => {
    expect(filtraLinkCurati('kenney').length).toBe(2)
    expect(filtraLinkCurati('itch').length).toBe(2)
    expect(filtraLinkCurati('xyz-inventato')).toEqual([])
    expect(filtraLinkCurati('').length).toBe(LINK_CURATI.length)
  })
})

describe('file e PNG', () => {
  it('legge le misure da un’intestazione PNG', () => {
    const png = new Uint8Array(24)
    png.set([137, 80, 78, 71, 13, 10, 26, 10], 0)
    png[8] = 0
    png[9] = 0
    png[10] = 0
    png[11] = 13
    png[12] = 73
    png[13] = 72
    png[14] = 68
    png[15] = 82
    png[16] = 0
    png[17] = 0
    png[18] = 0
    png[19] = 128
    png[20] = 0
    png[21] = 0
    png[22] = 0
    png[23] = 64
    expect(dimensioniPng(png)).toEqual({ larghezza: 128, altezza: 64 })
  })

  it('rifiuta i file che non sono PNG', () => {
    expect(dimensioniPng(new Uint8Array([1, 2, 3]))).toBeNull()
    expect(dimensioniPng(new Uint8Array(30))).toBeNull()
  })

  it('consiglia come usare un tileset', () => {
    expect(consigliaTileset({ larghezza: 64, altezza: 16 })).toContain('16 tile')
    expect(consigliaTileset({ larghezza: 60, altezza: 16 })).toContain('non sono multiple di 8')
  })

  it('genera nomi di cartella sicuri', () => {
    expect(nomeFileSicuro('Selva Nera / 2')).toBe('selva-nera-2')
    expect(nomeFileSicuro('')).toBe('')
    expect(nomeFileSicuro('...')).toBe('')
  })
})

// ---------------------------------------------------------------------------
// L'editor degli asset: le regole del disegno a pixel.
// ---------------------------------------------------------------------------

describe('disegno di un asset', () => {
  it('nasce tutto del colore di fondo scelto', () => {
    const d = creaDisegno(8, 8, 2)
    expect(d.colonne).toBe(8)
    expect(d.righe).toBe(8)
    expect(d.pixel).toHaveLength(64)
    expect(d.pixel.every((v) => v === 2)).toBe(true)
  })

  it('non lascia uscire dal foglio', () => {
    const d = creaDisegno(8, 8, 3)
    expect(mettiPixel(d, -1, 2, 0)).toBe(false)
    expect(mettiPixel(d, 8, 2, 0)).toBe(false)
    expect(mettiPixel(d, 2, 8, 0)).toBe(false)
    expect(mettiPixel(d, 2, 2, 0)).toBe(true)
    expect(leggiPixel(d, 2, 2)).toBe(0)
    expect(leggiPixel(d, 99, 99)).toBe(-1)
  })

  it('il secchio riempie solo la zona collegata', () => {
    const d = creaDisegno(8, 8, 3)
    // Un muro verticale divide il foglio in due meta'.
    for (let y = 0; y < 8; y++) mettiPixel(d, 4, y, 0)
    const cambiati = riempi(d, 0, 0, 1)
    expect(cambiati).toBe(4 * 8)
    expect(leggiPixel(d, 0, 0)).toBe(1)
    expect(leggiPixel(d, 7, 7)).toBe(3)
    expect(leggiPixel(d, 4, 4)).toBe(0)
  })

  it('lo specchio riflette senza perdere pixel', () => {
    const d = creaDisegno(8, 2, 3)
    mettiPixel(d, 0, 0, 0)
    mettiPixel(d, 1, 1, 1)
    const prima = contaColori(d)
    specchia(d, 'orizzontale')
    expect(leggiPixel(d, 7, 0)).toBe(0)
    expect(leggiPixel(d, 6, 1)).toBe(1)
    expect(contaColori(d)).toEqual(prima)
  })

  it('invertire i colori due volte torna al punto di partenza', () => {
    const d = creaDisegno(4, 4, 3)
    mettiPixel(d, 1, 1, 0)
    const prima = testoDaDisegno(d)
    inverti(d)
    expect(testoDaDisegno(d)).not.toEqual(prima)
    inverti(d)
    expect(testoDaDisegno(d)).toEqual(prima)
  })

  it('il contorno gira attorno alla figura e lascia lo sfondo lontano', () => {
    const d = creaDisegno(8, 8, 3)
    mettiPixel(d, 3, 3, 1)
    const quanti = contorno(d, 0, 3)
    expect(quanti).toBe(4)
    expect(leggiPixel(d, 2, 3)).toBe(0)
    expect(leggiPixel(d, 4, 3)).toBe(0)
    expect(leggiPixel(d, 3, 2)).toBe(0)
    expect(leggiPixel(d, 3, 4)).toBe(0)
    expect(leggiPixel(d, 3, 3)).toBe(1)
    expect(leggiPixel(d, 0, 0)).toBe(3)
  })

  it('cambiare dimensioni non perde quello che c’è', () => {
    const d = creaDisegno(4, 4, 3)
    mettiPixel(d, 1, 1, 0)
    const grande = ridimensionaDisegno(d, 8, 8, 2)
    expect(grande.colonne).toBe(8)
    expect(leggiPixel(grande, 1, 1)).toBe(0)
    expect(leggiPixel(grande, 7, 7)).toBe(2)
    const piccolo = ridimensionaDisegno(d, 2, 2, 3)
    expect(leggiPixel(piccolo, 1, 1)).toBe(0)
  })

  it('ritaglia prende solo la porzione chiesta', () => {
    const d = creaDisegno(8, 8, 3)
    mettiPixel(d, 5, 6, 0)
    const tile = ritaglia(d, 4, 4, 4, 4)
    expect(tile.colonne).toBe(4)
    expect(leggiPixel(tile, 1, 2)).toBe(0)
    expect(leggiPixel(tile, 0, 0)).toBe(3)
  })

  it('testo e disegno si convertono a vicenda', () => {
    const righe = ['.o+#', '####']
    const d = disegnoDaTesto(righe)
    expect(d.colonne).toBe(4)
    expect(d.righe).toBe(2)
    expect(testoDaDisegno(d)).toEqual(righe)
  })

  it('i pixel diventano RGBA coi quattro colori ufficiali', () => {
    const d = creaDisegno(2, 1, 3)
    mettiPixel(d, 0, 0, 0)
    const dati = pixelRgba(d, RGB_GB)
    expect(dati).toHaveLength(8)
    expect([dati[0], dati[1], dati[2], dati[3]]).toEqual([7, 24, 33, 255])
    expect([dati[4], dati[5], dati[6], dati[7]]).toEqual([224, 248, 207, 255])
  })

  it('una copia non cambia il disegno originale', () => {
    const d = creaDisegno(4, 4, 3)
    const copia = copiaDisegno(d)
    mettiPixel(copia, 0, 0, 0)
    expect(leggiPixel(d, 0, 0)).toBe(3)
  })
})

// ---------------------------------------------------------------------------
// Il trasparente: serve per gli sprite, che devono avere il vuoto attorno.
// ---------------------------------------------------------------------------

describe('pixel trasparenti', () => {
  it('un foglio può nascere tutto trasparente', () => {
    const d = creaDisegno(4, 4, TRASPARENTE)
    expect(d.pixel).toHaveLength(16)
    expect(d.pixel.every((v) => v === TRASPARENTE)).toBe(true)
    expect(contaColori(d)).toHaveLength(VALORI_PIXEL)
    expect(contaColori(d)[TRASPARENTE]).toBe(16)
  })

  it('lo specchio non buca né chiude i buchi', () => {
    const d = creaDisegno(4, 2, TRASPARENTE)
    mettiPixel(d, 0, 0, 1)
    specchia(d, 'orizzontale')
    expect(leggiPixel(d, 3, 0)).toBe(1)
    expect(leggiPixel(d, 0, 0)).toBe(TRASPARENTE)
    expect(contaColori(d)[TRASPARENTE]).toBe(7)
  })

  it('invertire i colori lascia i buchi dov’erano', () => {
    const d = creaDisegno(2, 1, TRASPARENTE)
    mettiPixel(d, 0, 0, 0)
    inverti(d)
    expect(leggiPixel(d, 0, 0)).toBe(3)
    expect(leggiPixel(d, 1, 0)).toBe(TRASPARENTE)
  })

  it('il contorno gira attorno alla figura senza disegnare sui buchi lontani', () => {
    // Sfondo dichiarato chiarissimo, ma attorno alla figura c'e' il vuoto:
    // il contorno deve comparire, e i buchi lontani devono restare buchi.
    const d = creaDisegno(8, 8, 3)
    for (let y = 2; y <= 5; y++) for (let x = 2; x <= 5; x++) mettiPixel(d, x, y, 1)
    for (let y = 0; y < 8; y++) {
      mettiPixel(d, 0, y, TRASPARENTE)
      mettiPixel(d, 7, y, TRASPARENTE)
    }
    // 16 pixel: il giro attorno al quadrato, senza gli angoli (toccati solo di lato).
    const quanti = contorno(d, 0, 3)
    expect(quanti).toBe(16)
    expect(leggiPixel(d, 1, 2)).toBe(0)
    expect(leggiPixel(d, 0, 0)).toBe(TRASPARENTE)
  })

  it('nel PNG il buco ha trasparenza zero', () => {
    const d = creaDisegno(2, 1, TRASPARENTE)
    mettiPixel(d, 1, 0, 3)
    const dati = pixelRgba(d, RGB_GB)
    expect(dati[3]).toBe(0)
    expect([dati[4], dati[5], dati[6], dati[7]]).toEqual([224, 248, 207, 255])
  })
})

// ---------------------------------------------------------------------------
// Gli sprite di esempio nel repository: la libreria li deve poter aprire.
// ---------------------------------------------------------------------------

describe('esempi di sprite nel repository', () => {
  const radice = new URL('../esempi/', import.meta.url)

  // Una cartella con dentro scheda.json e' una voce di libreria.
  function trova(cartella: URL, trovate: URL[]): URL[] {
    for (const voce of readdirSync(cartella, { withFileTypes: true })) {
      if (!voce.isDirectory()) continue
      const piena = new URL(`${voce.name}/`, cartella)
      if (existsSync(new URL('scheda.json', piena))) trovate.push(piena)
      trova(piena, trovate)
    }
    return trovate
  }

  const cartelle = trova(radice, [])

  it('ci sono gli sprite di esempio', () => {
    expect(cartelle.length).toBeGreaterThanOrEqual(5)
  })

  for (const cartella of cartelle) {
    const nome = cartella.pathname.replace(/\/$/, '').split('/').pop() ?? ''

    it(`la scheda di ${nome} e' completa e punta al PNG giusto`, () => {
      const scheda = JSON.parse(readFileSync(new URL('scheda.json', cartella), 'utf8')) as Record<
        string,
        unknown
      >
      for (const campo of [
        'nome',
        'file',
        'formato',
        'autore',
        'licenza',
        'fonte',
        'pagina',
        'aggiunto',
        'larghezza',
        'altezza'
      ]) {
        expect(scheda, `campo ${campo}`).toHaveProperty(campo)
      }
      expect(scheda.nome).toBe(nome)
      expect(scheda.formato).toBe('png')
      // Il file indicato deve esistere: se il nome cambia, la libreria salta la voce.
      const png = readFileSync(new URL(String(scheda.file), cartella))
      expect(dimensioniPng(new Uint8Array(png))).toEqual({
        larghezza: scheda.larghezza,
        altezza: scheda.altezza
      })
    })
  }
})

// ---------------------------------------------------------------------------
// Gli edifici pronti: facciata + una scena per ogni piano.
// ---------------------------------------------------------------------------

describe('edifici pronti', () => {
  const modelloBase = normalizzaModello({
    nome: 'prova',
    stile: 'palazzo',
    piani: 3,
    larghezza: 6,
    scale: true,
    ascensore: true,
    rooftop: true
  })

  const tileA = (scene: ReturnType<typeof creaScena>, x: number, y: number): number =>
    scene.tile[y * scene.colonne + x]

  it('tiene i numeri dentro limiti sensati', () => {
    const m = normalizzaModello({ piani: 99, larghezza: 1, stile: 'palazzo' })
    expect(m.piani).toBe(6)
    expect(m.larghezza).toBe(4)
    expect(m.nome).toBe('edificio')
    const sbagliato = normalizzaModello({ stile: 'castello' as never })
    expect(sbagliato.stile).toBe('palazzo')
  })

  it('il blocco da posare è piccolo: larghezza scelta e tre o quattro righe', () => {
    const casa = generaEdificio({ ...modelloBase, stile: 'casa', larghezza: 5 })
    expect(casa.blocco.w).toBe(5)
    expect(casa.blocco.h).toBe(4)
    const palazzo = generaEdificio(modelloBase)
    expect(palazzo.blocco.h).toBe(4)
    expect(palazzo.blocco.dati).toHaveLength(6 * 4)
    expect(palazzo.blocco.dati.every((n) => n >= 0)).toBe(true)
    expect(misuraBlocco(modelloBase)).toEqual({ colonne: 6, righe: 4 })
  })

  it('il blocco ha il tetto sopra, la gronda sotto e la porta in fondo al centro', () => {
    const casa = generaEdificio({ ...modelloBase, stile: 'casa', larghezza: 5 })
    const w = casa.blocco.w
    const h = casa.blocco.h
    const tetto = casa.indice('tetti', 'Tegole chiare')
    const gronda = casa.indice('tetti', 'Gronda')
    const porta = casa.indice('villaggio', 'Porta di stalla')
    expect(casa.blocco.dati[0 * w + 2]).toBe(tetto)
    expect(casa.blocco.dati[2 * w + 2]).toBe(gronda)
    expect(casa.blocco.dati[(h - 1) * w + casa.blocco.porta.x]).toBe(porta)
    expect(casa.blocco.porta).toEqual({ x: 2, y: 3 })
  })

  it('crea una stanza per piano e, se richiesto, quella del tetto', () => {
    const edificio = generaEdificio(modelloBase)
    expect(edificio.piani).toHaveLength(4)
    expect(edificio.piani.map((p) => p.nome)).toEqual(['Piano terra', 'Piano 1', 'Piano 2', 'Tetto'])
    const senzaTetto = generaEdificio({ ...modelloBase, rooftop: false })
    expect(senzaTetto.piani).toHaveLength(3)
  })

  it('la stanza è piccola e il resto della scena resta vuoto', () => {
    const edificio = generaEdificio(modelloBase)
    const piano = edificio.piani[0]
    const muro = edificio.indice('interni', 'Muro interno chiaro')
    const pavimento = edificio.indice('interni', 'Piastrella chiara')
    const vuoto = edificio.indice('interni', 'Vuoto')

    expect(piano.scena.colonne).toBe(20)
    expect(piano.scena.righe).toBe(18)
    // Stanza di 8 x 5 appoggiata in basso, larga come l'edificio piu' un tile.
    expect(tileA(piano.scena, 0, 0)).toBe(vuoto)
    expect(tileA(piano.scena, 6, 13)).toBe(muro)
    expect(tileA(piano.scena, 13, 13)).toBe(muro)
    expect(tileA(piano.scena, 7, 14)).toBe(pavimento)
    expect(tileA(piano.scena, 6, 17)).toBe(muro)
    expect(tileA(piano.scena, 5, 17)).toBe(vuoto)
    // La stanza occupa 40 tile: il resto e' vuoto.
    const pieni = piano.scena.tile.filter((n) => n !== vuoto).length
    expect(pieni).toBe(8 * 5)
  })

  it('la porta della stanza è in basso al centro', () => {
    const edificio = generaEdificio(modelloBase)
    const piano = edificio.piani[0]
    const porta = edificio.indice('interni', 'Porta interna')
    expect(tileA(piano.scena, 10, 17)).toBe(porta)
    expect(piano.oggetti[0].nome).toBe('Esci in strada')
    expect(piano.oggetti[0].x).toBe(10 * 8)
  })

  it('mette scale e ascensore solo se li hai chiesti', () => {
    const conTutto = generaEdificio(modelloBase)
    const scala = conTutto.indice('interni', 'Scala')
    const ascensore = conTutto.indice('interni', 'Ascensore')
    const piano = conTutto.piani[0]
    expect(tileA(piano.scena, 7, 15)).toBe(scala)
    expect(tileA(piano.scena, 12, 15)).toBe(ascensore)
    expect(piano.oggetti.map((o) => o.nome)).toContain('Ascensore')

    const senza = generaEdificio({ ...modelloBase, scale: false, ascensore: false })
    const semplice = senza.piani[0]
    expect(semplice.scena.tile.includes(scala)).toBe(false)
    expect(semplice.scena.tile.includes(ascensore)).toBe(false)
    expect(semplice.oggetti).toHaveLength(1)
  })

  it('il tetto praticabile ha il parapetto attorno alla terrazza', () => {
    const edificio = generaEdificio(modelloBase)
    const tetto = edificio.piani[3]
    const parapetto = edificio.indice('palazzi', 'Parapetto chiaro')
    const vuoto = edificio.indice('interni', 'Vuoto')
    expect(tileA(tetto.scena, 6, 13)).toBe(parapetto)
    expect(tileA(tetto.scena, 0, 0)).toBe(vuoto)
    expect(tetto.oggetti[0].nome).toBe('Scendi dal tetto')
  })

  it('il riepilogo dice stile, piani e optional', () => {
    const testo = descriviModello(modelloBase)
    expect(testo).toContain('Palazzo moderno')
    expect(testo).toContain('3 piani')
    expect(testo).toContain('ascensore')
    expect(testo).toContain('tetto praticabile')
  })

  it('il tileset mette in fila le categorie usate', () => {
    const interni = trovaCategoria('interni')
    const palazzi = trovaCategoria('palazzi')
    expect(interni && palazzi).toBeTruthy()
    const costruito = tilesetDelleCategorie([interni!, palazzi!])
    expect(costruito.tileset.larghezza).toBe(64)
    expect(costruito.indice('interni', 'Vuoto')).toBe(interni!.tile.length - 1)
    expect(costruito.indice('palazzi', 'Tetto di ghiaia')).toBe(
      interni!.tile.length + palazzi!.tile.findIndex((t) => t.nome === 'Tetto di ghiaia')
    )
    expect(() => costruito.indice('interni', 'Non esiste')).toThrow()
  })
})

// ---------------------------------------------------------------------------
// Unire due tileset: serve a posare un edificio senza perdere il disegno.
// ---------------------------------------------------------------------------

describe('unione di due tileset', () => {
  // Un tileset di prova: un tile pieno per ogni colore indicato.
  function tilesetDaColori(colori: number[]): Tileset {
    const larghezza = colori.length * 8
    const dati = new Uint8ClampedArray(larghezza * 8 * 4)
    colori.forEach((colore, indice) => {
      const [r, g, b] = RGB_GB[colore]
      for (let y = 0; y < 8; y++) {
        for (let x = 0; x < 8; x++) {
          const i = (y * larghezza + indice * 8 + x) * 4
          dati[i] = r
          dati[i + 1] = g
          dati[i + 2] = b
          dati[i + 3] = 255
        }
      }
    })
    return { larghezza, altezza: 8, dati }
  }

  it('tiene i tile di partenza al loro posto e aggiunge i nuovi in fondo', () => {
    const base = tilesetDaColori([3, 0])
    const aggiunta = tilesetDaColori([1])
    const { tileset, mappa } = unisciTileset(base, aggiunta)
    expect(totaleTileTileset(base)).toBe(2)
    // Il tileset è un rettangolo: l'ultima casella resta vuota e fa da riempitivo.
    expect(totaleTileTileset(tileset)).toBe(4)
    expect(mappa).toEqual([2])
    // Il tile nuovo sta in fondo: seconda riga, prima colonna.
    const inizioNuovo = (8 * tileset.larghezza + 0) * 4
    expect([
      tileset.dati[inizioNuovo],
      tileset.dati[inizioNuovo + 1],
      tileset.dati[inizioNuovo + 2]
    ]).toEqual([48, 104, 80])
    // I primi due tile non si sono mossi.
    expect([tileset.dati[0], tileset.dati[1], tileset.dati[2]]).toEqual([224, 248, 207])
    expect([tileset.dati[8 * 4], tileset.dati[8 * 4 + 1], tileset.dati[8 * 4 + 2]]).toEqual([
      7, 24, 33
    ])
  })

  it('riconosce i tile che ci sono già e li riusa', () => {
    const base = tilesetDaColori([3, 0])
    const { tileset, mappa } = unisciTileset(base, tilesetDaColori([0, 3]))
    expect(totaleTileTileset(tileset)).toBe(2)
    expect(mappa).toEqual([1, 0])
  })

  it('un edificio aggiunge solo i tile che mancano', () => {
    const interni = trovaCategoria('interni')!
    const base = tilesetDelleCategorie([interni])
    const edificio = generaEdificio({ stile: 'casa', larghezza: 5, piani: 2 })
    const { tileset, mappa } = unisciTileset(base.tileset, edificio.tileset)

    // Una voce della mappa per ogni tile dell'edificio, tutte valide.
    expect(mappa).toHaveLength(totaleTileTileset(edificio.tileset))
    for (const indice of mappa) expect(indice).toBeGreaterThanOrEqual(0)

    // I primi tile sono ancora quelli di partenza e non si sono spostati.
    const primi = tilesetDelleCategorie([interni]).tileset
    expect(tileset.dati.slice(0, primi.dati.length)).toEqual(primi.dati)

    // Chi c'era già non viene duplicato: ogni tile dell'edificio punta a un
    // indice che esiste, e l'unione non è più grande della somma.
    const totaleBase = totaleTileTileset(base.tileset)
    expect(totaleTileTileset(tileset)).toBeLessThanOrEqual(
      totaleBase + totaleTileTileset(edificio.tileset) + 8
    )
    // Il vuoto dell'edificio è lo stesso tile che c'è già nella categoria.
    const vuoto = edificio.indice('interni', 'Vuoto')
    expect(mappa[vuoto]).toBe(base.indice('interni', 'Vuoto'))
  })
})

// ---------------------------------------------------------------------------
// I timbri (prefab): pezzi di scena da riusare.
// ---------------------------------------------------------------------------

describe('timbri', () => {
  it('ritaglia un rettangolo di scena', () => {
    const scena = creaScena(10, 10)
    scriviTile(scena, 2, 3, 5)
    scriviTile(scena, 3, 3, 7)
    const timbro = creaTimbro('pezzo', scena, 2, 3, 3, 3)
    expect(timbro.nome).toBe('pezzo')
    expect(timbro.blocco.w).toBe(2)
    expect(timbro.blocco.h).toBe(1)
    expect(timbro.blocco.dati).toEqual([5, 7])
    expect(tilePieniTimbro(timbro)).toBe(2)
  })

  it('accetta anche un rettangolo disegnato al contrario', () => {
    const scena = creaScena(10, 10)
    scriviTile(scena, 4, 4, 2)
    const timbro = creaTimbro('inverso', scena, 5, 5, 4, 4)
    expect(timbro.blocco.w).toBe(2)
    expect(timbro.blocco.h).toBe(2)
    expect(timbro.blocco.dati[0]).toBe(2)
  })

  it('tiene i nomi corti e senza spazi doppi', () => {
    const scena = creaScena(4, 4)
    const timbro = creaTimbro('   casa    grande   ', scena, 0, 0, 1, 1)
    expect(timbro.nome).toBe('casa grande')
    const senzaNome = creaTimbro('   ', scena, 0, 0, 1, 1)
    expect(senzaNome.nome).toBe('timbro')
  })

  it('scarta i timbri rotti ma tiene quelli buoni', () => {
    const elenco = normalizzaElencoTimbri([
      { nome: 'buono', blocco: { w: 2, h: 1, dati: [1, -1] } },
      { nome: 'senza blocco' },
      { nome: 'misura strana', blocco: { w: 0, h: 3, dati: [] } },
      'non e un timbro',
      { nome: 'con buchi', blocco: { w: 2, h: 2, dati: [1] } }
    ])
    expect(elenco.map((t) => t.nome)).toEqual(['buono', 'con buchi'])
    expect(elenco[1].blocco.dati).toEqual([1, -1, -1, -1])
    expect(descriviTimbro(elenco[0])).toBe('2 x 1 tile, 1 pieno')
  })

  it('si ricorda la miniatura, ma solo se è una vera immagine', () => {
    const scena = creaScena(4, 4)
    const disegnino = 'data:image/png;base64,AAAA'
    const conMiniatura = creaTimbro('con', scena, 0, 0, 1, 1, disegnino)
    expect(conMiniatura.anteprima).toBe(disegnino)

    const senzaMiniatura = creaTimbro('senza', scena, 0, 0, 1, 1, 'https://esempio.it/x.png')
    expect(senzaMiniatura.anteprima).toBeUndefined()

    const riletta = normalizzaTimbro({
      nome: 'riletta',
      blocco: { w: 1, h: 1, dati: [0] },
      anteprima: 'data:image/png;base64,BBBB'
    })
    expect(riletta?.anteprima).toBe('data:image/png;base64,BBBB')

    const rotta = normalizzaTimbro({
      nome: 'rotta',
      blocco: { w: 1, h: 1, dati: [0] },
      anteprima: 'ciao'
    })
    expect(rotta?.anteprima).toBeUndefined()
    expect(rotta?.nome).toBe('rotta')
  })
})


// ---------------------------------------------------------------------------
// La lingua dell'interfaccia: italiano o inglese, scelta dal sistema.
// ---------------------------------------------------------------------------

describe('lingua', () => {
  it('italiano se il sistema parla italiano, inglese in tutti gli altri casi', () => {
    expect(linguaDaSistema('it-IT')).toBe('it')
    expect(linguaDaSistema('it')).toBe('it')
    expect(linguaDaSistema('IT_it')).toBe('it')
    expect(linguaDaSistema('en-US')).toBe('en')
    expect(linguaDaSistema('de-DE')).toBe('en')
    expect(linguaDaSistema('fr')).toBe('en')
    expect(linguaDaSistema('')).toBe('en')
    expect(linguaDaSistema(null)).toBe('en')
    expect(linguaDaSistema(undefined)).toBe('en')
  })

  it('traduce e riempie i segnaposto, e torna indietro', () => {
    impostaLingua('it')
    expect(linguaAttuale()).toBe('it')
    expect(t('Cerca')).toBe('Cerca')

    impostaLingua('en')
    expect(linguaAttuale()).toBe('en')
    expect(t('Cerca')).toBe('Search')
    expect(t('{nome}: {totale} tile. Scelto il numero {n}.', { nome: 'X', totale: 8, n: 2 })).toBe(
      'X: 8 tiles. Number 2 picked.'
    )

    // Una frase senza traduzione resta in italiano invece di sparire.
    expect(t('Frase mai tradotta')).toBe('Frase mai tradotta')

    // La stessa parola in due contesti diversi.
    expect(t('Annulla')).toBe('Undo')
    expect(t('Annulla', undefined, 'finestra')).toBe('Cancel')

    impostaLingua('it')
    expect(t('Cerca')).toBe('Cerca')
  })

  it('la tabella inglese è completa e coerente', () => {
    const chiavi = Object.keys(INGLESE)
    expect(quanteTraduzioni()).toBe(chiavi.length)
    expect(chiavi.length).toBeGreaterThan(250)

    for (const chiave of chiavi) {
      const valore = INGLESE[chiave]
      expect(valore.trim().length).toBeGreaterThan(0)
      // Gli stessi segnaposto di qua e di la'.
      const segnapostoChiave = [...chiave.matchAll(/\{(\w+)\}/g)].map((m) => m[1]).sort()
      const segnapostoValore = [...valore.matchAll(/\{(\w+)\}/g)].map((m) => m[1]).sort()
      expect(segnapostoValore).toEqual(segnapostoChiave)
    }
  })

  it('nessuna chiave doppia nella tabella', () => {
    const testo = readFileSync(new URL('../src/shared/testi-en.ts', import.meta.url), 'utf8')
    const chiavi = [...testo.matchAll(/^  (?:'((?:[^'\\]|\\.)*)'|([A-Za-z_][\w]*))\s*:/gm)].map(
      (m) => m[1] ?? m[2]
    )
    expect(chiavi.length).toBe(new Set(chiavi).size)
  })
})
