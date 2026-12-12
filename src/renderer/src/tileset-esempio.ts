// Il tileset di esempio, disponibile subito senza importare nulla.
// Ogni tile e' un disegno di 8 righe da 8 caratteri:
//   0 = colore piu' scuro, 1 = scuro, 2 = chiaro, 3 = piu' chiaro
// Puoi modificare questi disegni per farti un tileset tutto tuo.

import { LATO_TILE, type Tileset } from '../../shared/doc'
import { rgbTavolozza, trovaTavolozza } from '../../shared/tavolozze'

interface Disegno {
  nome: string
  righe: string
  /**
   * La tavolozza del tile. Ogni tile ha la sua: così il prato è verde, il
   * cielo azzurro e l'acqua blu, come su Game Boy Color. I numeri dentro il
   * disegno (0-3) sono le posizioni nella tavolozza, dal più scuro al più chiaro.
   */
  tavolozza: string
}

const DISEGNI: Disegno[] = [
  {
    nome: 'Cielo',
    tavolozza: 'vetro',
    righe: `
33333333
33333333
33333333
33333333
33333333
33333333
33333333
33333333`
  },
  {
    nome: 'Erba',
    tavolozza: 'prato',
    righe: `
22222222
22222222
21222222
22222122
22222222
22222212
21222222
22222222`
  },
  {
    nome: 'Terra',
    tavolozza: 'campagna',
    righe: `
11111111
11111111
11101111
11111111
11111101
11111111
10111111
11111111`
  },
  {
    nome: 'Mattoni',
    tavolozza: 'tegole',
    righe: `
11111111
22222222
22222222
22222222
11111111
22222222
22222222
22222222`
  },
  {
    nome: 'Acqua',
    tavolozza: 'mare',
    righe: `
11111111
21122112
11111111
11111111
11221122
11111111
11111111
11111111`
  },
  {
    nome: 'Albero',
    tavolozza: 'bosco',
    righe: `
22222222
22111122
21111112
21111112
22111122
22211222
22211222
22211222`
  },
  {
    nome: 'Muro',
    tavolozza: 'pietra',
    righe: `
11111111
22222122
22222122
11111111
21222222
21222222
11111111
22222122`
  },
  {
    nome: 'Fiore',
    tavolozza: 'insegne',
    righe: `
22222222
22223222
22233322
22223222
22222222
22222222
22222222
22222222`
  },
  {
    nome: 'Sabbia',
    tavolozza: 'sabbia',
    righe: `
33333333
33333333
33233333
33333333
33333332
33333333
33332333
33333333`
  },
  {
    nome: 'Scala',
    tavolozza: 'legno',
    righe: `
22222222
21111112
22222222
21111112
22222222
21111112
22222222
21111112`
  },
  {
    nome: 'Cespuglio',
    tavolozza: 'bosco',
    righe: `
22222222
22111122
21111112
21111112
21111112
22111122
22222222
22222222`
  },
  {
    nome: 'Tetto',
    tavolozza: 'tegole',
    righe: `
11111111
12121212
11111111
11111111
21212121
11111111
11111111
11111111`
  },
  {
    nome: 'Roccia',
    tavolozza: 'roccia',
    righe: `
22222222
22110022
21100012
21000012
21100112
22111122
22222222
22222222`
  },
  {
    nome: 'Strada',
    tavolozza: 'asfalto',
    righe: `
11111111
11111111
11111111
11111111
11111111
11111111
11111111
11111111`
  },
  {
    nome: 'Nuvole',
    tavolozza: 'neve',
    righe: `
33333333
33333333
32232233
32222223
33222233
33333333
33333333
33333333`
  },
  {
    nome: 'Bordo',
    tavolozza: 'pietra',
    righe: `
00000000
00000000
00000000
00000000
00000000
00000000
00000000
00000000`
  }
]

/** Quanti tile servono al tileset di esempio (8 in orizzontale, 2 righe). */
const COLONNE_ESEMPIO = 8

/**
 * Costruisce il tileset di esempio in memoria, gia' con i quattro colori
 * ufficiali. Non serve nessun file esterno.
 */
export function creaTilesetEsempio(): Tileset {
  const righeTotali = Math.ceil(DISEGNI.length / COLONNE_ESEMPIO)
  const larghezza = COLONNE_ESEMPIO * LATO_TILE
  const altezza = righeTotali * LATO_TILE
  const dati = new Uint8ClampedArray(larghezza * altezza * 4)

  // Partenza: il colore più chiaro della tavolozza del primo tile (il cielo).
  const riempitivo = rgbTavolozza(trovaTavolozza(DISEGNI[0].tavolozza))[3]
  for (let i = 0; i < dati.length; i += 4) {
    dati[i] = riempitivo[0]
    dati[i + 1] = riempitivo[1]
    dati[i + 2] = riempitivo[2]
    dati[i + 3] = 255
  }

  DISEGNI.forEach((disegno, indice) => {
    const cellaX = (indice % COLONNE_ESEMPIO) * LATO_TILE
    const cellaY = Math.floor(indice / COLONNE_ESEMPIO) * LATO_TILE
    const colori = rgbTavolozza(trovaTavolozza(disegno.tavolozza))
    const righe = disegno.righe
      .split('\n')
      .map((r) => r.trim())
      .filter((r) => r.length > 0)

    for (let y = 0; y < LATO_TILE; y++) {
      const riga = righe[y] ?? '33333333'
      for (let x = 0; x < LATO_TILE; x++) {
        const carattere = riga[x] ?? '3'
        const colore = colori[Number.parseInt(carattere, 10)] ?? colori[3]
        const posizione = ((cellaY + y) * larghezza + (cellaX + x)) * 4
        dati[posizione] = colore[0]
        dati[posizione + 1] = colore[1]
        dati[posizione + 2] = colore[2]
        dati[posizione + 3] = 255
      }
    }
  })

  return { larghezza, altezza, dati }
}

/** Nomi dei tile di esempio, per mostrarli nel pannello. */
export const NOMI_TILE_ESEMPIO = DISEGNI.map((d) => d.nome)
