// Traduce le scritte fisse della pagina (index.html).
//
// Nel file HTML gli elementi da tradurre hanno l'attributo data-i18n, oppure
// data-i18n-title per il suggerimento del mouse e data-i18n-aria per gli
// screen reader. Qui prendiamo il testo italiano che c'e' scritto, lo
// ricordiamo e lo sostituiamo con la versione della lingua scelta.
// Cosi' l'HTML resta leggibile e non ci sono due copie delle stesse frasi.

import { linguaAttuale, t } from '../../shared/i18n'

interface Originali {
  testo?: string
  titolo?: string
  aria?: string
  valore?: string
}

const ricordati = new WeakMap<Element, Originali>()

function ricorda(el: Element): Originali {
  const gia = ricordati.get(el)
  if (gia) return gia
  const freschi: Originali = {}
  ricordati.set(el, freschi)
  return freschi
}

/** Spazio singolo, senza a capo e rientri presi dall'HTML. */
function pulisci(testo: string | null): string {
  return (testo ?? '').replace(/\s+/g, ' ').trim()
}

/**
 * Traduce tutto quello che c'e' dentro `radice` (di solito la pagina intera).
 * Si puo' chiamare quante volte si vuole: la seconda volta riparte
 * dall'italiano ricordato, quindi il cambio di lingua e' reversibile.
 */
export function traduciPagina(radice: ParentNode = document): void {
  for (const el of radice.querySelectorAll('[data-i18n]')) {
    const memo = ricorda(el)
    if (memo.testo === undefined) memo.testo = pulisci(el.textContent)
    if (memo.testo) el.textContent = t(memo.testo)
  }

  for (const el of radice.querySelectorAll('[data-i18n-title]')) {
    const memo = ricorda(el)
    if (memo.titolo === undefined) memo.titolo = pulisci(el.getAttribute('title'))
    if (memo.titolo) el.setAttribute('title', t(memo.titolo))
  }

  for (const el of radice.querySelectorAll('[data-i18n-aria]')) {
    const memo = ricorda(el)
    if (memo.aria === undefined) memo.aria = pulisci(el.getAttribute('aria-label'))
    if (memo.aria) el.setAttribute('aria-label', t(memo.aria))
  }

  // I campi di testo hanno un valore di partenza: "timbro", "mio-asset"...
  for (const el of radice.querySelectorAll<HTMLInputElement>('[data-i18n-value]')) {
    const memo = ricorda(el)
    if (memo.valore === undefined) memo.valore = el.value
    // Si traduce solo se nessuno ci ha scritto dentro.
    if (el.value === memo.valore) el.value = t(memo.valore)
  }

  document.documentElement.lang = linguaAttuale()
}
