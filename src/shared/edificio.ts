// Gli edifici "pronti": un modulo semplice (piani, larghezza, ascensore,
// scale, tetto) che produce da solo
//   - la facciata da mettere nella scena,
//   - una scena per ogni piano, con muri, pavimento, porte e uscite,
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
  /** Larghezza della facciata, in tile (4..10). */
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
    descrizione: 'Cemento, vetrate, porta a vetri e tetto piano con parapetto.'
  },
  {
    id: 'casa',
    nome: 'Casa di campagna',
    descrizione: 'Muri a graticcio, persiane, porta di legno e tetto di paglia.'
  },
  {
    id: 'negozio',
    nome: 'Negozio',
    descrizione: 'Intonaco, vetrina grande, porta del negozio e cornice in alto.'
  }
]

/** Quali tile del kit compongono la facciata, per ogni stile. */
interface PezziStile {
  tetto: [string, string]
  facciata: [string, string]
  finestra: [string, string]
  porta: [string, string]
  dettaglio: [string, string]
}

const PEZZI: Record<StileEdificio, PezziStile> = {
  palazzo: {
    tetto: ['palazzi', 'Tetto di ghiaia'],
    facciata: ['palazzi', 'Pannelli chiari'],
    finestra: ['palazzi', 'Vetrata'],
    porta: ['palazzi', 'Porta a vetri'],
    dettaglio: ['palazzi', 'Parapetto chiaro']
  },
  casa: {
    tetto: ['villaggio', 'Paglia chiara'],
    facciata: ['villaggio', 'Graticcio chiaro'],
    finestra: ['villaggio', 'Finestra con persiane'],
    porta: ['villaggio', 'Porta di stalla'],
    dettaglio: ['villaggio', 'Staccionata']
  },
  negozio: {
    tetto: ['muri', 'Cornicione'],
    facciata: ['muri', 'Intonaco chiaro'],
    finestra: ['negozi', 'Vetrina grande'],
    porta: ['negozi', 'Porta del negozio'],
    dettaglio: ['muri', 'Cornicione']
  }
}

/** I pezzi degli interni, uguali per tutti gli stili. */
export const PEZZI_INTERNI = {
  pavimento: ['interni', 'Pavimento in legno'],
  muro: ['interni', 'Muro interno chiaro'],
  porta: ['interni', 'Porta interna'],
  scala: ['interni', 'Scala'],
  ascensore: ['interni', 'Ascensore'],
  tetto: ['palazzi', 'Parapetto chiaro'],
  tettoPavimento: ['palazzi', 'Tetto di ghiaia']
} as const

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
  const ids = [
    pezzi.tetto[0],
    pezzi.facciata[0],
    pezzi.finestra[0],
    pezzi.porta[0],
    pezzi.dettaglio[0],
    PEZZI_INTERNI.pavimento[0],
    PEZZI_INTERNI.muro[0],
    PEZZI_INTERNI.porta[0],
    PEZZI_INTERNI.scala[0],
    PEZZI_INTERNI.ascensore[0],
    PEZZI_INTERNI.tetto[0],
    PEZZI_INTERNI.tettoPavimento[0]
  ]
  const categorie: CategoriaKit[] = []
  for (const id of ids) {
    if (categorie.some((c) => c.id === id)) continue
    const trovata = KIT_BASE.find((c) => c.id === id)
    if (trovata) categorie.push(trovata)
  }
  return categorie
}

/** Quanti tile avra' la facciata: serve per disporla nella scena. */
export function misuraEsterno(modello: ModelloEdificio): { colonne: number; righe: number } {
  return {
    colonne: modello.larghezza,
    righe: modello.piani + 2 + (modello.rooftop ? 1 : 0)
  }
}

export interface PianoGenerato {
  nome: string
  /** 'esterno' e' la facciata, 'piano' un piano dell'edificio, 'tetto' il terrazzo. */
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
  colonne: number
  righe: number
  tile: number[]
  /** Le uscite da mettere nella scena esterna (la porta d'ingresso). */
  uscite: OggettoScena[]
  /** Una scena per ogni piano, piu' il tetto se richiesto. */
  piani: PianoGenerato[]
}

/**
 * Costruisce l'edificio completo: facciata + tutte le scene interne.
 * I numeri dentro `tile` sono posizioni nel tileset restituito insieme.
 */
export function generaEdificio(modelloParziale: Partial<ModelloEdificio>): EdificioGenerato {
  const modello = normalizzaModello(modelloParziale)
  const pezzi = PEZZI[modello.stile]
  const categorie = categorieNecessarie(modello)
  const { tileset, indice } = tilesetDelleCategorie(categorie)

  const { colonne, righe } = misuraEsterno(modello)
  const tile = new Array<number>(colonne * righe).fill(-1)
  const scrivi = (x: number, y: number, numero: number): void => {
    if (x < 0 || y < 0 || x >= colonne || y >= righe) return
    tile[y * colonne + x] = numero
  }

  const tTetto = indice(pezzi.tetto[0], pezzi.tetto[1])
  const tFacciata = indice(pezzi.facciata[0], pezzi.facciata[1])
  const tFinestra = indice(pezzi.finestra[0], pezzi.finestra[1])
  const tPorta = indice(pezzi.porta[0], pezzi.porta[1])
  const tDettaglio = indice(pezzi.dettaglio[0], pezzi.dettaglio[1])

  let riga = 0

  // Il parapetto, se il tetto e' praticabile.
  if (modello.rooftop) {
    for (let x = 0; x < colonne; x++) scrivi(x, riga, tDettaglio)
    riga++
  }

  // Il tetto.
  for (let x = 0; x < colonne; x++) scrivi(x, riga, tTetto)
  riga++

  // I piani: finestre sulle colonne dispari, muro sulle pari.
  const ultimaRiga = righe - 1
  for (let y = riga; y <= ultimaRiga; y++) {
    for (let x = 0; x < colonne; x++) {
      if (y === ultimaRiga && Math.abs(x - (colonne - 1) / 2) < 1) {
        scrivi(x, y, tPorta)
        continue
      }
      scrivi(x, y, x % 2 === 1 ? tFinestra : tFacciata)
    }
  }

  // La porta dev'essere al centro: se la larghezza e' pari, spostiamo di uno.
  const centro = Math.floor((colonne - 1) / 2)
  if (modello.larghezza % 2 === 0) {
    scrivi(centro, ultimaRiga, tFacciata)
    scrivi(centro + 1, ultimaRiga, tPorta)
  }

  const uscite: OggettoScena[] = [
    {
      id: `edificio-${modello.nome}-ingresso`,
      tipo: 'uscita',
      nome: `Entra in ${modello.nome}`,
      x: (modello.larghezza % 2 === 0 ? centro + 1 : centro) * LATO_TILE,
      y: ultimaRiga * LATO_TILE,
      w: LATO_TILE,
      h: LATO_TILE
    }
  ]

  // Le scene interne, un piano per volta.
  const piani: PianoGenerato[] = []
  for (let numero = 0; numero < modello.piani; numero++) {
    piani.push(generaPiano(modello, numero, indice))
  }
  if (modello.rooftop) piani.push(generaTetto(modello, indice))

  return {
    modello,
    categorie,
    tileset,
    indice,
    colonne,
    righe,
    tile,
    uscite,
    piani
  }
}

/** Il nome da mostrare per un piano: "Piano terra", "Piano 1", ... */
export function nomePiano(numero: number): string {
  return numero === 0 ? t('Piano terra') : t('Piano {n}', { n: numero })
}

function idOggetto(base: string): string {
  return `${base}-${Math.random().toString(36).slice(2, 8)}`
}

/**
 * Una scena interna: muri attorno, pavimento, porta d'ingresso, scale e
 * ascensore se richiesti. Le misure crescono con la larghezza dell'edificio.
 */
export function generaPiano(
  modello: ModelloEdificio,
  numero: number,
  indice: (categoriaId: string, nomeTile: string) => number
): PianoGenerato {
  // Almeno una schermata Game Boy intera (160x144 pixel): cosi' la scena si
  // puo' esportare in GB Studio senza sorprese.
  const colonne = Math.max(20, modello.larghezza * 2 + 2)
  const righe = 18
  const scena = creaScena(colonne, righe)

  const muro = indice(PEZZI_INTERNI.muro[0], PEZZI_INTERNI.muro[1])
  const pavimento = indice(PEZZI_INTERNI.pavimento[0], PEZZI_INTERNI.pavimento[1])
  const porta = indice(PEZZI_INTERNI.porta[0], PEZZI_INTERNI.porta[1])
  const scala = indice(PEZZI_INTERNI.scala[0], PEZZI_INTERNI.scala[1])
  const ascensore = indice(PEZZI_INTERNI.ascensore[0], PEZZI_INTERNI.ascensore[1])

  for (let y = 0; y < righe; y++) {
    for (let x = 0; x < colonne; x++) {
      const bordo = x === 0 || y === 0 || x === colonne - 1 || y === righe - 1
      scena.tile[y * colonne + x] = bordo ? muro : pavimento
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

  // La porta verso l'esterno, in basso al centro.
  const centro = Math.floor(colonne / 2)
  scena.tile[(righe - 1) * colonne + centro] = porta
  aggiungiUscita(numero === 0 ? 'Esci in strada' : 'Scendi al piano di sotto', centro, righe - 1)

  // Le scale, a sinistra.
  if (modello.scale) {
    scena.tile[(righe - 3) * colonne + 1] = scala
    aggiungiUscita('Scale (salita)', 1, righe - 3)
    scena.tile[(righe - 3) * colonne + 2] = scala
    aggiungiUscita('Scale (discesa)', 2, righe - 3)
  }

  // L'ascensore, a destra.
  if (modello.ascensore) {
    const x = colonne - 2
    scena.tile[(righe - 3) * colonne + x] = ascensore
    aggiungiUscita('Ascensore', x, righe - 3)
  }

  return {
    nome: nomePiano(numero),
    tipo: 'piano',
    piano: numero,
    scena,
    oggetti
  }
}

/** Il terrazzo sul tetto: parapetto attorno, pavimento di ghiaia, porta giu'. */
export function generaTetto(
  modello: ModelloEdificio,
  indice: (categoriaId: string, nomeTile: string) => number
): PianoGenerato {
  const colonne = Math.max(20, modello.larghezza * 2 + 2)
  const righe = 18
  const scena = creaScena(colonne, righe)

  const parapetto = indice(PEZZI_INTERNI.tetto[0], PEZZI_INTERNI.tetto[1])
  const ghiaia = indice(PEZZI_INTERNI.tettoPavimento[0], PEZZI_INTERNI.tettoPavimento[1])
  const porta = indice(PEZZI_INTERNI.porta[0], PEZZI_INTERNI.porta[1])

  for (let y = 0; y < righe; y++) {
    for (let x = 0; x < colonne; x++) {
      const bordo = x === 0 || y === 0 || x === colonne - 1 || y === righe - 1
      scena.tile[y * colonne + x] = bordo ? parapetto : ghiaia
    }
  }

  const centro = Math.floor(colonne / 2)
  scena.tile[(righe - 1) * colonne + centro] = porta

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
        y: (righe - 1) * LATO_TILE,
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
  const cercabili: Array<[string, string]> = [
    pezzi.tetto,
    pezzi.facciata,
    pezzi.finestra,
    pezzi.porta,
    pezzi.dettaglio
  ]
  return cercabili.every(([categoriaId, nome]) =>
    KIT_BASE.some((c) => c.id === categoriaId && c.tile.some((t) => t.nome === nome))
  )
}
