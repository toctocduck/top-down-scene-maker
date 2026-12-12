// I controlli da fare PRIMA di esportare uno sfondo in GB Studio.
// Ogni errore e' scritto in parole semplici e dice cosa fare per risolverlo.

import { linguaAttuale, t } from './i18n'

/** I numeri si scrivono come si usa nella lingua scelta. */
function numero(valore: number): string {
  return valore.toLocaleString(linguaAttuale() === 'it' ? 'it-IT' : 'en-US')
}

export const LIMITI = {
  /** Una schermata Game Boy: sotto questa misura GB Studio rifiuta lo sfondo. */
  larghezzaMinima: 160,
  altezzaMinima: 144,
  /** Nessun lato puo' superare 2040 pixel. */
  latoMassimo: 2040,
  /** Area massima: 1.048.320 pixel (1024 x 1024 circa). */
  areaMassima: 1048320,
  /** Tile diversi ammessi in una scena, per tipo di gioco. */
  tileUniciMonocromatico: 192,
  tileUniciSoloColore: 384,
  /** Colori ammessi in un singolo tile da 8x8. */
  coloriPerTile: 4,
  /** Tavolozze diverse ammesse nella stessa scena. */
  tavolozzePerScena: 8
} as const

export interface DatiSfondo {
  larghezza: number
  altezza: number
  /** Quanti tile 8x8 diversi compaiono nell'immagine. */
  tileUnici?: number
  /** Quanti tile usano piu' di quattro colori (dovrebbe essere zero). */
  tileTroppiColori?: number
  /** Quante tavolozze diverse servono alla scena. */
  tavolozze?: number
  /** Colori diversi in tutto lo sfondo. */
  colori?: number
  /** Modalita' colore del progetto GB Studio, se la conosciamo. */
  modalitaColore?: 'monocromatico' | 'colore'
}

export interface EsitoValidazione {
  errori: string[]
  avvisi: string[]
  valido: boolean
}

/** Trasforma 160 in "160 px". */
const px = (n: number): string => `${n} px`

export function validaSfondo(dati: DatiSfondo): EsitoValidazione {
  const errori: string[] = []
  const avvisi: string[] = []
  const { larghezza, altezza, tileUnici, tileTroppiColori, tavolozze, modalitaColore } = dati

  // --- Dimensioni minime ---
  if (larghezza < LIMITI.larghezzaMinima || altezza < LIMITI.altezzaMinima) {
    errori.push(
      t(
        'La scena è troppo piccola: {l} x {a}. Il minimo accettato da GB Studio è {minL} x {minA}, cioè una schermata Game Boy. Aumenta le colonne a {colonne} e le righe a {righe} (lo fai dal riquadro "Scena" in alto).',
        {
          l: px(larghezza),
          a: px(altezza),
          minL: px(LIMITI.larghezzaMinima),
          minA: px(LIMITI.altezzaMinima),
          colonne: LIMITI.larghezzaMinima / 8,
          righe: LIMITI.altezzaMinima / 8
        }
      )
    )
  }

  // --- Multipli di 8 ---
  if (larghezza % 8 !== 0 || altezza % 8 !== 0) {
    errori.push(
      t(
        'Le misure devono essere multiple di 8 pixel, perché lo sfondo è fatto di tile quadrati da 8. Adesso sono {l} x {a}. Arrotonda il numero di colonne o di righe.',
        { l: px(larghezza), a: px(altezza) }
      )
    )
  }

  // --- Lato massimo ---
  if (larghezza > LIMITI.latoMassimo || altezza > LIMITI.latoMassimo) {
    errori.push(
      t('Un lato è troppo lungo: {l} x {a}. Il massimo per lato è {max}.', {
        l: px(larghezza),
        a: px(altezza),
        max: px(LIMITI.latoMassimo)
      })
    )
  }

  // --- Area massima ---
  const area = larghezza * altezza
  if (area > LIMITI.areaMassima) {
    errori.push(
      t(
        'La superficie totale è troppo grande: {area} pixel, mentre il massimo è {max}. Riduci la scena: con {lato} px di larghezza puoi arrivare al massimo a {altezza} px di altezza.',
        {
          area: numero(area),
          max: numero(LIMITI.areaMassima),
          lato: LIMITI.latoMassimo,
          altezza: Math.floor(LIMITI.areaMassima / LIMITI.latoMassimo)
        }
      )
    )
  }

  // --- Colori: quattro per tile, otto tavolozze per scena ---
  if (tileTroppiColori && tileTroppiColori > 0) {
    errori.push(
      t(
        'Ci sono {n} tile con più di quattro colori. Sul Game Boy Color ogni mattonella da 8x8 può usarne al massimo quattro: reimporta il tileset (l’app li riduce da sola) oppure ridisegna quel tile nella modalità Asset.',
        { n: numero(tileTroppiColori) }
      )
    )
  }

  if (tavolozze !== undefined && tavolozze > LIMITI.tavolozzePerScena) {
    errori.push(
      t(
        'La scena usa {n} tavolozze di colori, ma GB Studio ne accetta al massimo {max} per scena. Togli dal pannello dei tile le categorie che non usi, oppure lascia fuori qualche oggetto: ogni tavolozza porta quattro colori suoi.',
        { n: numero(tavolozze), max: numero(LIMITI.tavolozzePerScena) }
      )
    )
  }

  // --- Progetto in bianco e nero ---
  if (modalitaColore === 'monocromatico') {
    avvisi.push(
      t(
        'Il progetto GB Studio è impostato in modalità monocromatica: lo sfondo a colori verrà ridotto ai quattro verdi di GB Studio. Se vuoi i colori, nella scena di GB Studio passa alla modalità Colore.'
      )
    )
  }

  // --- Numero di tile diversi (e' un avviso, non un errore: puo' funzionare) ---
  if (tileUnici !== undefined) {
    const limite =
      modalitaColore === 'colore'
        ? LIMITI.tileUniciSoloColore
        : LIMITI.tileUniciMonocromatico
    if (tileUnici > limite) {
      avvisi.push(
        t(
          'Nella scena ci sono {n} tile diversi, ma GB Studio ne accetta al massimo {limite} (è un limite di memoria del Game Boy). Riprova a usare lo stesso tile per superfici uguali, per esempio i muri.',
          { n: numero(tileUnici), limite: numero(limite) }
        )
      )
    }
  }

  return { errori, avvisi, valido: errori.length === 0 }
}
