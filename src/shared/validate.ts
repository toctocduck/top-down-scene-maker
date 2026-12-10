// I controlli da fare PRIMA di esportare uno sfondo in GB Studio.
// Ogni errore e' scritto in italiano semplice e dice cosa fare per risolverlo.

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
  tileUniciSoloColore: 384
} as const

export interface DatiSfondo {
  larghezza: number
  altezza: number
  /** Quanti tile 8x8 diversi compaiono nell'immagine. */
  tileUnici?: number
  /** Quantita' di pixel che non usano uno dei 4 colori ufficiali. */
  pixelFuoriPalette?: number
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
  const { larghezza, altezza, tileUnici, pixelFuoriPalette, modalitaColore } = dati

  // --- Dimensioni minime ---
  if (larghezza < LIMITI.larghezzaMinima || altezza < LIMITI.altezzaMinima) {
    errori.push(
      `La scena e' troppo piccola: ${px(larghezza)} x ${px(altezza)}. ` +
        `Il minimo accettato da GB Studio e' ${px(LIMITI.larghezzaMinima)} x ${px(
          LIMITI.altezzaMinima
        )}, cioe' una schermata Game Boy. ` +
        `Aumenta le colonne a ${LIMITI.larghezzaMinima / 8} e le righe a ${
          LIMITI.altezzaMinima / 8
        } (lo fai dal riquadro "Scena" in alto).`
    )
  }

  // --- Multipli di 8 ---
  if (larghezza % 8 !== 0 || altezza % 8 !== 0) {
    errori.push(
      `Le misure devono essere multiple di 8 pixel, perche' lo sfondo e' fatto di ` +
        `tile quadrati da 8. Adesso sono ${px(larghezza)} x ${px(altezza)}. ` +
        `Arrotonda il numero di colonne o di righe.`
    )
  }

  // --- Lato massimo ---
  if (larghezza > LIMITI.latoMassimo || altezza > LIMITI.latoMassimo) {
    errori.push(
      `Un lato e' troppo lungo: ${px(larghezza)} x ${px(altezza)}. ` +
        `Il massimo per lato e' ${px(LIMITI.latoMassimo)}.`
    )
  }

  // --- Area massima ---
  const area = larghezza * altezza
  if (area > LIMITI.areaMassima) {
    errori.push(
      `La superficie totale e' troppo grande: ${area.toLocaleString('it-IT')} pixel, ` +
        `mentre il massimo e' ${LIMITI.areaMassima.toLocaleString('it-IT')}. ` +
        `Riduci la scena: con ${LIMITI.latoMassimo} px di larghezza puoi arrivare al ` +
        `massimo a ${Math.floor(LIMITI.areaMassima / LIMITI.latoMassimo)} px di altezza.`
    )
  }

  // --- Colori ---
  if (pixelFuoriPalette && pixelFuoriPalette > 0) {
    errori.push(
      `Ci sono ${pixelFuoriPalette.toLocaleString('it-IT')} pixel con un colore non ` +
        `ammesso. Uno sfondo Game Boy Color puo' usare solo i 4 colori ufficiali. ` +
        `Reimporta il tileset: l'app lo riporta da sola ai 4 colori.`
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
        `Nella scena ci sono ${tileUnici} tile diversi, ma GB Studio ne accetta al massimo ` +
          `${limite} (e' un limite di memoria del Game Boy). ` +
          `Riprova a usare lo stesso tile per superfici uguali, per esempio i muri.`
      )
    }
  }

  return { errori, avvisi, valido: errori.length === 0 }
}
