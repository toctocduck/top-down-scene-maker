// La lingua dell'interfaccia: italiano o inglese.
//
// Come funziona (semplice apposta):
// - il testo italiano resta scritto dove serve, nel codice e nell'HTML;
// - qui c'e' la tabella delle traduzioni inglesi, in testi-en.ts;
// - t() prende la frase italiana e, se la lingua e' inglese, restituisce quella
//   tradotta. Se la traduzione manca, resta l'italiano: si vede subito cosa
//   sistemare e l'app non si rompe mai per una scritta.
//
// Le parti variabili si scrivono con le graffe: t('Piano {n}', { n: 3 }).

export type Lingua = 'it' | 'en'

import { INGLESE } from './testi-en'

/**
 * Sceglie la lingua dal codice di sistema.
 * Italiano se il codice comincia con "it", inglese in tutti gli altri casi
 * (anche quando il codice manca).
 */
export function linguaDaSistema(codice: string | null | undefined): Lingua {
  const pulito = String(codice ?? '')
    .trim()
    .toLowerCase()
  return pulito.startsWith('it') ? 'it' : 'en'
}

let linguaCorrente: Lingua = 'it'

export function impostaLingua(nuova: Lingua): void {
  linguaCorrente = nuova === 'it' ? 'it' : 'en'
}

export function linguaAttuale(): Lingua {
  return linguaCorrente
}

/** Sostituisce i segnaposto {nome} con i valori passati. */
function riempi(testo: string, valori: Record<string, string | number> | undefined): string {
  if (!valori) return testo
  return testo.replace(/\{(\w+)\}/g, (intero, nome: string) => {
    const valore = valori[nome]
    return valore === undefined ? intero : String(valore)
  })
}

/**
 * Traduce una frase. In italiano restituisce la frase com'e' (con i valori
 * inseriti), in inglese la cerca nella tabella.
 */
export function t(
  frase: string,
  valori?: Record<string, string | number>,
  contesto?: string
): string {
  if (linguaCorrente === 'it') return riempi(frase, valori)
  // La stessa parola italiana puo' voler dire due cose: "Annulla" e' "Undo"
  // nella barra e "Cancel" in una finestra. Il contesto sceglie la traduzione.
  const conContesto = contesto ? INGLESE[`${frase} #${contesto}`] : undefined
  return riempi(conContesto ?? INGLESE[frase] ?? frase, valori)
}

/** Quante frasi sono tradotte: serve alla finestra delle informazioni e ai test. */
export function quanteTraduzioni(): number {
  return Object.keys(INGLESE).length
}
