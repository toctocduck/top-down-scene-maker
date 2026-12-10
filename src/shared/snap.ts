// Gli agganci magnetici: quando trascini un oggetto, questo "scatta" su linee
// utili (bordi e centri degli altri oggetti, guide, bordi della scena).
// Qui non si disegna nulla: si calcola solo la posizione migliore.

import { LATO_TILE } from './doc'

export interface Rettangolo {
  x: number
  y: number
  w: number
  h: number
}

export interface LineaAggancio {
  asse: 'verticale' | 'orizzontale'
  posizione: number
}

export interface RisultatoAggancio {
  x: number
  y: number
  /** Le linee magenta da mostrare: una per l'asse che ha fatto scatto. */
  linee: LineaAggancio[]
}

export interface OpzioniAggancio {
  /** Il rettangolo dell'oggetto nella posizione in cui sarebbe senza agganci. */
  rettangolo: Rettangolo
  /** Gli altri oggetti della scena (escluso quello che stai trascinando). */
  altri: Rettangolo[]
  /** Le guide: solo quelle con posizione valida. */
  guide: LineaAggancio[]
  larghezzaScena: number
  altezzaScena: number
  /** Quanto vicino deve arrivare il mouse, in pixel dell'immagine. */
  soglia: number
  magnete: boolean
  griglia: boolean
}

/** Cerca la linea piu' vicina per un asse. Restituisce 0 se non c'e' nulla da fare. */
function migliorScatto(
  ancore: number[],
  candidate: number[],
  soglia: number
): { scatto: number; linea: number } | null {
  let migliore: { scatto: number; linea: number } | null = null
  for (const ancora of ancore) {
    for (const c of candidate) {
      const scatto = c - ancora
      if (Math.abs(scatto) > soglia) continue
      if (!migliore || Math.abs(scatto) < Math.abs(migliore.scatto)) {
        migliore = { scatto, linea: c }
      }
    }
  }
  return migliore
}

/**
 * Calcola la posizione finale dell'oggetto trascinato.
 *
 * Ordine di priorita':
 * 1. se il magnete e' acceso, la linea piu' vicina entro la soglia
 * 2. altrimenti, se la griglia e' accesa, il multiplo di 8 piu' vicino
 * 3. altrimenti niente: si muove libero
 */
export function calcolaAggancio(opzioni: OpzioniAggancio): RisultatoAggancio {
  const { rettangolo, altri, guide, larghezzaScena, altezzaScena, soglia, magnete, griglia } =
    opzioni

  let x = rettangolo.x
  let y = rettangolo.y
  const linee: LineaAggancio[] = []

  if (magnete) {
    // Candidati sull'asse orizzontale: bordi e centri degli altri oggetti,
    // le guide verticali e i due bordi della scena.
    const candidateX: number[] = [0, larghezzaScena]
    const candidateY: number[] = [0, altezzaScena]
    for (const o of altri) {
      candidateX.push(o.x, o.x + o.w / 2, o.x + o.w)
      candidateY.push(o.y, o.y + o.h / 2, o.y + o.h)
    }
    for (const g of guide) {
      if (g.asse === 'verticale') candidateX.push(g.posizione)
      else candidateY.push(g.posizione)
    }

    const sx = migliorScatto(
      [x, x + rettangolo.w / 2, x + rettangolo.w],
      candidateX,
      soglia
    )
    if (sx) {
      x += sx.scatto
      linee.push({ asse: 'verticale', posizione: sx.linea })
    }

    const sy = migliorScatto(
      [y, y + rettangolo.h / 2, y + rettangolo.h],
      candidateY,
      soglia
    )
    if (sy) {
      y += sy.scatto
      linee.push({ asse: 'orizzontale', posizione: sy.linea })
    }
  }

  // La griglia interviene solo dove il magnete non ha gia' agganciato.
  if (griglia) {
    if (!linee.some((l) => l.asse === 'verticale')) {
      x = Math.round(x / LATO_TILE) * LATO_TILE
    }
    if (!linee.some((l) => l.asse === 'orizzontale')) {
      y = Math.round(y / LATO_TILE) * LATO_TILE
    }
  }

  return { x, y, linee }
}
