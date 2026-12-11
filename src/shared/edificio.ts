// Gli edifici "pronti": un modulo semplice (piani, larghezza, ascensore,
// scale, tetto) che produce
//   - un blocco da posare sulla mappa, disegnato come si vede dall'alto:
//     tetto, muro di facciata con finestre e porta. Pochi tile, come le case
//     dei giochi Game Boy: si appoggia dove serve e si arreda la stanza,
//   - una scena per ogni piano: una stanza vuota pronta, con porta, scale e
//     ascensore, circondata dal vuoto,
//   - la scena del tetto, se la vuoi.
//
// Tutto qui dentro e' calcolo puro: nessun file, nessuna finestra. Cosi' si
// puo' provare riga per riga con i test.

import { LATO_TILE, creaScena, type OggettoScena, type Scena, type Tileset } from './doc'
import { KIT_BASE, type CategoriaKit } from './kit-base'
import { t } from './i18n'
import { tilesetDelleCategorie } from './kit-tileset'

export type StileEdificio = 'palazzo' | 'casa' | 'negozio'

export interface ModelloEdificio {
  /** Nome dell'edificio, usato per la cartella e per i nomi delle scene. */
  nome: string
  stile: StileEdificio
  /** Piani fuori terra, 1..6. */
  piani: number
  /** Larghezza del blocco, in tile (4..10). */
  larghezza: number
  ascensore: boolean
  scale: boolean
  /** Tetto praticabile: crea anche la scena del tetto. */
  rooftop: boolean
}

/** Come si chiama ogni stile e cosa usa del kit. */
export interface StileInfo {
  id: StileEdificio
  nome: string
  descrizione: string
}

export const STILI: StileInfo[] = [
  {
    id: 'palazzo',
    nome: 'Palazzo moderno',
    descrizione: 'Tetto piano con parapetto, facciata a pannelli, vetrate e porta a vetri.'
  },
  {
    id: 'casa',
    nome: 'Casa di campagna',
    descrizione: 'Tetto di tegole, muri a graticcio, persiane e porta di legno.'
  },
  {
    id: 'negozio',
    nome: 'Negozio',
    descrizione: 'Cornicione, tenda da sole, insegna, vetrina grande e porta del negozio.'
  }
]

/** Un pezzo del kit: [categoria, nome del tile]. */
type Pezzo = readonly [string, string]

/** Quali tile del kit compongono l'edificio, per ogni stile. */
interface PezziStile {
  /** La copertura vista dall'alto (tegole o tetto piano). */
  tetto: Pezzo
  /** Il bordo inferiore della copertura: gronda o parapetto. */
  gronda: Pezzo
  /** Un camino sul tetto, per le case. */
  comignolo?: Pezzo
  facciata: Pezzo
  finestra: Pezzo
  porta: Pezzo
  /** Un dettaglio sopra la porta, se lo stile ne ha uno. */
  extra?: Pezzo
  /** Il pavimento della stanza interna. */
  pavimento: Pezzo
}

const PEZZI: Record<StileEdificio, PezziStile> = {
  palazzo: {
    tetto: ['palazzi', 'Tetto di ghiaia'],
    gronda: ['palazzi', 'Parapetto chiaro'],
    facciata: ['muri', 'Intonaco chiaro'],
    finestra: ['palazzi', 'Vetrata'],
    porta: ['palazzi', 'Porta a vetri'],
    pavimento: ['interni', 'Piastrella chiara']
  },
  casa: {
    tetto: ['tetti', 'Tegole chiare'],
    gronda: ['tetti', 'Gronda'],
    comignolo: ['tetti', 'Comignolo'],
    facciata: ['villaggio', 'Graticcio chiaro'],
    finestra: ['villaggio', 'Finestra con persiane'],
    porta: ['villaggio', 'Porta di stalla'],
    pavimento: ['interni', 'Pavimento in legno']
  },
  negozio: {
    tetto: ['muri', 'Cornicione'],
    gronda: ['negozi', 'Tenda a righe'],
    facciata: ['muri', 'Intonaco chiaro'],
    finestra: ['negozi', 'Vetrina grande'],
    porta: ['negozi', 'Porta del negozio'],
    extra: ['negozi', 'Insegna chiara'],
    pavimento: ['interni', 'Piastrella a scacchi']
  }
}

/** I pezzi degli interni, uguali per tutti gli stili. */
export const PEZZI_INTERNI = {
  muro: ['interni', 'Muro interno chiaro'],
  porta: ['interni', 'Porta interna'],
  scala: ['interni', 'Scala'],
  ascensore: ['interni', 'Ascensore'],
  vuoto: ['interni', 'Vuoto'],
  tetto: ['palazzi', 'Parapetto chiaro'],
  tettoPavimento: ['palazzi', 'Tetto di ghiaia']
} as const

/** Quante righe di muro ha il blocco: il tetto ne sta sopra. */
const RIGHE_PARETE: Record<StileEdificio, number> = {
  casa: 1,
  negozio: 2,
  palazzo: 2
}

/** Quante righe di copertura stanno prima della gronda. */
const RIGHE_COPERTURA: Record<StileEdificio, number> = {
  casa: 2,
  negozio: 1,
  palazzo: 1
}

/** Tiene i numeri dentro limiti sensati. */
export function normalizzaModello(modello: Partial<ModelloEdificio>): ModelloEdificio {
  const stile: StileEdificio =
    modello.stile === 'casa' || modello.stile === 'negozio' ? modello.stile : 'palazzo'
  const nome = String(modello.nome ?? '').trim() || 'edificio'
  return {
    nome: nome.slice(0, 40),
    stile,
    piani: Math.max(1, Math.min(6, Math.round(Number(modello.piani) || 1))),
    larghezza: Math.max(4, Math.min(10, Math.round(Number(modello.larghezza) || 5))),
    ascensore: Boolean(modello.ascensore),
    scale: Boolean(modello.scale),
    rooftop: Boolean(modello.rooftop)
  }
}

/** Le categorie del kit che servono per questo edificio, senza doppioni. */
export function categorieNecessarie(modello: ModelloEdificio): CategoriaKit[] {
  const pezzi = PEZZI[modello.stile]
  const elenco: Pezzo[] = [
    pezzi.tetto,
    pezzi.gronda,
    pezzi.facciata,
    pezzi.finestra,
    pezzi.porta,
    pezzi.pavimento,
    PEZZI_INTERNI.muro,
    PEZZI_INTERNI.porta,
    PEZZI_INTERNI.scala,
    PEZZI_INTERNI.ascensore,
    PEZZI_INTERNI.vuoto,
    PEZZI_INTERNI.tetto,
    PEZZI_INTERNI.tettoPavimento
  ]
  if (pezzi.extra) elenco.push(pezzi.extra)
  if (pezzi.comignolo) elenco.push(pezzi.comignolo)

  const categorie: CategoriaKit[] = []
  for (const [id] of elenco) {
    if (categorie.some((c) => c.id === id)) continue
    const trovata = KIT_BASE.find((c) => c.id === id)
    if (trovata) categorie.push(trovata)
  }
  return categorie
}

/** Quanto ingombra il blocco sulla mappa: serve al riepilogo. */
export function misuraBlocco(modello: ModelloEdificio): { colonne: number; righe: number } {
  return {
    colonne: modello.larghezza,
    righe: RIGHE_COPERTURA[modello.stile] + 1 + RIGHE_PARETE[modello.stile]
  }
}

/** Il blocco da posare sulla mappa: pochi tile, disegnati come dall'alto. */
export interface BloccoEdificio {
  w: number
  h: number
  /** Un indice di tile per voce, riga per riga; -1 vuol dire "niente". */
  dati: number[]
  /** Dove sta la porta dentro il blocco, in tile. */
  porta: { x: number; y: number }
}

export interface PianoGenerato {
  nome: string
  /** 'piano' una stanza dell'edificio, 'tetto' il terrazzo. */
  tipo: 'piano' | 'tetto'
  piano: number
  scena: Scena
  oggetti: OggettoScena[]
}

export interface EdificioGenerato {
  modello: ModelloEdificio
  categorie: CategoriaKit[]
  tileset: Tileset
  indice: (categoriaId: string, nomeTile: string) => number
  /** Il pezzo da appoggiare sulla mappa, con la porta già segnata. */
  blocco: BloccoEdificio
  /** Una stanza pronta per ogni piano, più il tetto se richiesto. */
  piani: PianoGenerato[]
}

/**
 * Costruisce l'edificio completo: il blocco da posare e tutte le scene interne.
 * I numeri dentro il blocco sono posizioni nel tileset restituito insieme.
 */
export function generaEdificio(modelloParziale: Partial<ModelloEdificio>): EdificioGenerato {
  const modello = normalizzaModello(modelloParziale)
  const categorie = categorieNecessarie(modello)
  const { tileset, indice } = tilesetDelleCategorie(categorie)

  const blocco = generaBlocco(modello, indice)

  // Le scene interne, un piano per volta, più il tetto.
  const piani: PianoGenerato[] = []
  for (let numero = 0; numero < modello.piani; numero++) {
    piani.push(generaPiano(modello, numero, indice))
  }
  if (modello.rooftop) piani.push(generaTetto(modello, indice))

  return { modello, categorie, tileset, indice, blocco, piani }
}

/**
 * Il blocco visto dall'alto: una fila di tetto (con i suoi angoli), la gronda
 * e sotto il muro di facciata con le finestre e la porta.
 */
export function generaBlocco(
  modello: ModelloEdificio,
  indice: (categoriaId: string, nomeTile: string) => number
): BloccoEdificio {
  const pezzi = PEZZI[modello.stile]
  const w = modello.larghezza
  const righeParete = RIGHE_PARETE[modello.stile]
  const righeCopertura = RIGHE_COPERTURA[modello.stile]
  const h = righeCopertura + 1 + righeParete
  const dati = new Array<number>(w * h).fill(-1)

  const numero = (pezzo: Pezzo): number => indice(pezzo[0], pezzo[1])
  const tTetto = numero(pezzi.tetto)
  const tGronda = numero(pezzi.gronda)
  const tFacciata = numero(pezzi.facciata)
  const tFinestra = numero(pezzi.finestra)
  const tPorta = numero(pezzi.porta)
  const tExtra = pezzi.extra ? numero(pezzi.extra) : -1
  const tComignolo = pezzi.comignolo ? numero(pezzi.comignolo) : -1

  const scrivi = (x: number, y: number, valore: number): void => {
    if (x < 0 || y < 0 || x >= w || y >= h) return
    dati[y * w + x] = valore
  }

  // La copertura: una o due file di tegole, con il camino se c'è.
  for (let y = 0; y < righeCopertura; y++) {
    for (let x = 0; x < w; x++) scrivi(x, y, tTetto)
  }
  if (tComignolo >= 0 && w >= 4) scrivi(w - 2, 0, tComignolo)

  // La gronda, cioè il bordo del tetto verso chi guarda.
  for (let x = 0; x < w; x++) scrivi(x, righeCopertura, tGronda)

  // Il muro di facciata: finestre sulle colonne dispari, porta in basso al centro.
  for (let y = righeCopertura + 1; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const finestra = x % 2 === 1 && x >= 1 && x <= w - 2
      scrivi(x, y, finestra ? tFinestra : tFacciata)
    }
  }

  const portaX = Math.floor((w - 1) / 2)
  scrivi(portaX, h - 1, tPorta)

  // L'insegna, sopra la porta (solo per gli stili che ce l'hanno).
  if (tExtra >= 0 && h >= 4) scrivi(portaX, h - 2, tExtra)

  return { w, h, dati, porta: { x: portaX, y: h - 1 } }
}

/** Il nome da mostrare per un piano: "Piano terra", "Piano 1", ... */
export function nomePiano(numero: number): string {
  return numero === 0 ? t('Piano terra') : t('Piano {n}', { n: numero })
}

function idOggetto(base: string): string {
  return `${base}-${Math.random().toString(36).slice(2, 8)}`
}

/** Una stanza interna: quadrata, appoggiata in basso e circondata dal vuoto. */
function misureStanza(modello: ModelloEdificio): { colonne: number; righe: number } {
  return {
    colonne: Math.min(20, Math.max(6, modello.larghezza + 2)),
    righe: 5
  }
}

/**
 * Una scena interna: muri attorno, pavimento, porta d'ingresso, scale e
 * ascensore se richiesti. Il resto della scena resta vuoto, così la stanza
 * occupa solo le caselle che servono.
 */
export function generaPiano(
  modello: ModelloEdificio,
  numero: number,
  indice: (categoriaId: string, nomeTile: string) => number
): PianoGenerato {
  const { colonne: larghezzaStanza, righe: altezzaStanza } = misureStanza(modello)
  const scena = creaScena(20, 18)
  const scenaColonne = scena.colonne
  const scenaRighe = scena.righe
  const x0 = Math.floor((scenaColonne - larghezzaStanza) / 2)
  const y0 = scenaRighe - altezzaStanza

  const vuoto = indice(PEZZI_INTERNI.vuoto[0], PEZZI_INTERNI.vuoto[1])
  const muro = indice(PEZZI_INTERNI.muro[0], PEZZI_INTERNI.muro[1])
  const pezzi = PEZZI[modello.stile]
  const pavimento = indice(pezzi.pavimento[0], pezzi.pavimento[1])
  const porta = indice(PEZZI_INTERNI.porta[0], PEZZI_INTERNI.porta[1])
  const scala = indice(PEZZI_INTERNI.scala[0], PEZZI_INTERNI.scala[1])
  const ascensore = indice(PEZZI_INTERNI.ascensore[0], PEZZI_INTERNI.ascensore[1])

  const scrivi = (x: number, y: number, valore: number): boolean => {
    if (x < 0 || y < 0 || x >= scenaColonne || y >= scenaRighe) return false
    scena.tile[y * scenaColonne + x] = valore
    return true
  }

  // Fuori dalla stanza non c'è niente: solo il colore più scuro.
  scena.tile.fill(vuoto)

  for (let y = 0; y < altezzaStanza; y++) {
    for (let x = 0; x < larghezzaStanza; x++) {
      const bordo =
        x === 0 || y === 0 || x === larghezzaStanza - 1 || y === altezzaStanza - 1
      scrivi(x0 + x, y0 + y, bordo ? muro : pavimento)
    }
  }

  const oggetti: OggettoScena[] = []
  const aggiungiUscita = (nome: string, colonna: number, riga: number): void => {
    oggetti.push({
      id: idOggetto(`piano-${numero}-${nome}`),
      tipo: 'uscita',
      nome,
      x: colonna * LATO_TILE,
      y: riga * LATO_TILE,
      w: LATO_TILE,
      h: LATO_TILE
    })
  }

  // La porta verso l'esterno, in basso al centro della stanza.
  const centro = x0 + Math.floor(larghezzaStanza / 2)
  scrivi(centro, y0 + altezzaStanza - 1, porta)
  aggiungiUscita(numero === 0 ? 'Esci in strada' : 'Scendi al piano di sotto', centro, y0 + altezzaStanza - 1)

  // Le scale, a sinistra, e l'ascensore, a destra: dentro la stanza, sul
  // pavimento in mezzo.
  const rigaArredi = y0 + 2
  if (modello.scale) {
    scrivi(x0 + 1, rigaArredi, scala)
    aggiungiUscita('Scale (salita)', x0 + 1, rigaArredi)
    if (larghezzaStanza >= 8) {
      scrivi(x0 + 2, rigaArredi, scala)
      aggiungiUscita('Scale (discesa)', x0 + 2, rigaArredi)
    }
  }

  if (modello.ascensore) {
    const x = x0 + larghezzaStanza - 2
    scrivi(x, rigaArredi, ascensore)
    aggiungiUscita('Ascensore', x, rigaArredi)
  }

  return {
    nome: nomePiano(numero),
    tipo: 'piano',
    piano: numero,
    scena,
    oggetti
  }
}

/** Il terrazzo sul tetto: parapetto attorno, pavimento di ghiaia, porta giù. */
export function generaTetto(
  modello: ModelloEdificio,
  indice: (categoriaId: string, nomeTile: string) => number
): PianoGenerato {
  const { colonne: larghezzaStanza, righe: altezzaStanza } = misureStanza(modello)
  const scena = creaScena(20, 18)
  const scenaColonne = scena.colonne
  const scenaRighe = scena.righe
  const x0 = Math.floor((scenaColonne - larghezzaStanza) / 2)
  const y0 = scenaRighe - altezzaStanza

  const vuoto = indice(PEZZI_INTERNI.vuoto[0], PEZZI_INTERNI.vuoto[1])
  const parapetto = indice(PEZZI_INTERNI.tetto[0], PEZZI_INTERNI.tetto[1])
  const ghiaia = indice(PEZZI_INTERNI.tettoPavimento[0], PEZZI_INTERNI.tettoPavimento[1])
  const porta = indice(PEZZI_INTERNI.porta[0], PEZZI_INTERNI.porta[1])

  scena.tile.fill(vuoto)
  for (let y = 0; y < altezzaStanza; y++) {
    for (let x = 0; x < larghezzaStanza; x++) {
      const bordo = x === 0 || y === 0 || x === larghezzaStanza - 1 || y === altezzaStanza - 1
      const cx = x0 + x
      const cy = y0 + y
      if (cx < scenaColonne && cy < scenaRighe) {
        scena.tile[cy * scenaColonne + cx] = bordo ? parapetto : ghiaia
      }
    }
  }

  const centro = x0 + Math.floor(larghezzaStanza / 2)
  scena.tile[(y0 + altezzaStanza - 1) * scenaColonne + centro] = porta

  return {
    nome: 'Tetto',
    tipo: 'tetto',
    piano: -1,
    scena,
    oggetti: [
      {
        id: idOggetto(`tetto-${modello.nome}`),
        tipo: 'uscita',
        nome: 'Scendi dal tetto',
        x: centro * LATO_TILE,
        y: (y0 + altezzaStanza - 1) * LATO_TILE,
        w: LATO_TILE,
        h: LATO_TILE
      }
    ]
  }
}

/** Riepilogo in una riga, da mostrare nel pannello. */
export function descriviModello(modello: ModelloEdificio): string {
  const stile = t(STILI.find((s) => s.id === modello.stile)?.nome ?? modello.stile)
  const extra: string[] = []
  if (modello.ascensore) extra.push(t('ascensore'))
  if (modello.scale) extra.push(t('scale'))
  if (modello.rooftop) extra.push(t('tetto praticabile'))
  const base =
    modello.piani === 1
      ? t('{stile} · 1 piano · {l} tile di larghezza', { stile, l: modello.larghezza })
      : t('{stile} · {n} piani · {l} tile di larghezza', {
          stile,
          n: modello.piani,
          l: modello.larghezza
        })
  return extra.length > 0 ? `${base} · ${extra.join(', ')}` : base
}

/** Il modello con i valori di partenza del modulo. */
export function modelloPredefinito(): ModelloEdificio {
  return normalizzaModello({ nome: 'palazzo-1', stile: 'palazzo', piani: 3, larghezza: 6, scale: true })
}

/** Vero se questo stile ha tutti i pezzi che gli servono nel kit. */
export function stileCompleto(stile: StileEdificio): boolean {
  const pezzi = PEZZI[stile]
  const cercabili: Pezzo[] = [
    pezzi.tetto,
    pezzi.gronda,
    pezzi.facciata,
    pezzi.finestra,
    pezzi.porta,
    pezzi.pavimento
  ]
  if (pezzi.extra) cercabili.push(pezzi.extra)
  if (pezzi.comignolo) cercabili.push(pezzi.comignolo)
  return cercabili.every(([categoriaId, nome]) =>
    KIT_BASE.some((c) => c.id === categoriaId && c.tile.some((t) => t.nome === nome))
  )
}
