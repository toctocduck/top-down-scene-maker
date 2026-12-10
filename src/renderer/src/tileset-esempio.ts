// Il tileset di esempio, disponibile subito senza importare nulla.
// Ogni tile e' un disegno di 8 righe da 8 caratteri:
//   0 = colore piu' scuro, 1 = scuro, 2 = chiaro, 3 = piu' chiaro
// Puoi modificare questi disegni per farti un tileset tutto tuo.

import { RGB_GB } from '../../shared/palette'
import { LATO_TILE, type Tileset } from '../../shared/doc'

interface Disegno {
  nome: string
  righe: string
}

const DISEGNI: Disegno[] = [
  {
    nome: 'Cielo',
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

  // Partenza: tutto chiarissimo (lo sfondo naturale di un prato).
  for (let i = 0; i < dati.length; i += 4) {
    dati[i] = RGB_GB[3][0]
    dati[i + 1] = RGB_GB[3][1]
    dati[i + 2] = RGB_GB[3][2]
    dati[i + 3] = 255
  }

  DISEGNI.forEach((disegno, indice) => {
    const cellaX = (indice % COLONNE_ESEMPIO) * LATO_TILE
    const cellaY = Math.floor(indice / COLONNE_ESEMPIO) * LATO_TILE
    const righe = disegno.righe
      .split('\n')
      .map((r) => r.trim())
      .filter((r) => r.length > 0)

    for (let y = 0; y < LATO_TILE; y++) {
      const riga = righe[y] ?? '33333333'
      for (let x = 0; x < LATO_TILE; x++) {
        const carattere = riga[x] ?? '3'
        const colore = RGB_GB[Number.parseInt(carattere, 10)] ?? RGB_GB[3]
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
