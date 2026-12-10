// Annulla e ripeti. Ogni modifica salva una "fotografia" della scena: tornare
// indietro significa rimettere una fotografia vecchia.
// Le fotografie dei tile sono compresse in memoria, quindi in pratica non hai
// limiti pratici di passi.

import type { Guida, OggettoScena, Scena } from './doc'

export interface Fotografia {
  scena: Scena
  oggetti: OggettoScena[]
  guide: Guida[]
}

function copiaScena(scena: Scena): Scena {
  // Int16Array: 2 byte per tile invece di 8, e copia istantanea.
  return {
    colonne: scena.colonne,
    righe: scena.righe,
    tile: Array.from(Int16Array.from(scena.tile))
  }
}

export function fotografia(origine: Fotografia): Fotografia {
  return {
    scena: copiaScena(origine.scena),
    oggetti: origine.oggetti.map((o) => ({ ...o })),
    guide: origine.guide.map((g) => ({ ...g }))
  }
}

/** Vero se due fotografie sono identiche (serve a non salvare passi inutili). */
export function fotografieUguali(a: Fotografia, b: Fotografia): boolean {
  if (a.scena.colonne !== b.scena.colonne || a.scena.righe !== b.scena.righe) return false
  if (a.scena.tile.length !== b.scena.tile.length) return false
  for (let i = 0; i < a.scena.tile.length; i++) {
    if (a.scena.tile[i] !== b.scena.tile[i]) return false
  }
  if (a.oggetti.length !== b.oggetti.length) return false
  for (let i = 0; i < a.oggetti.length; i++) {
    const x = a.oggetti[i]
    const y = b.oggetti[i]
    if (x.id !== y.id || x.x !== y.x || x.y !== y.y || x.w !== y.w || x.h !== y.h) return false
    if (x.nome !== y.nome || x.tipo !== y.tipo) return false
  }
  if (a.guide.length !== b.guide.length) return false
  for (let i = 0; i < a.guide.length; i++) {
    const x = a.guide[i]
    const y = b.guide[i]
    if (x.id !== y.id || x.asse !== y.asse || x.posizione !== y.posizione) return false
  }
  return true
}

function dimensioneFotografia(f: Fotografia): number {
  return f.scena.tile.length * 4 + 200
}

/** Quanti passi restano al massimo: oltre questo si scartano i piu' vecchi. */
const LIMITE_PASSI_MEMORIA = 200 * 1024 * 1024

export class Cronologia {
  private indietro: Fotografia[] = []
  private avanti: Fotografia[] = []
  private inCorso: Fotografia | null = null
  private memoria = 0

  /**
   * Segna l'inizio di una modifica. Va chiamata quando premi il mouse e prima
   * di cambiare qualsiasi cosa: e' la fotografia "com'era prima".
   */
  inizia(stato: Fotografia): void {
    if (!this.inCorso) this.inCorso = fotografia(stato)
  }

  /**
   * Chiude la modifica iniziata. Salva il passo solo se qualcosa e' cambiato
   * davvero. Restituisce true se la cronologia e' cresciuta.
   */
  conferma(stato: Fotografia): boolean {
    const prima = this.inCorso
    this.inCorso = null
    if (!prima) return false
    if (fotografieUguali(prima, stato)) return false
    this.indietro.push(prima)
    this.memoria += dimensioneFotografia(prima)
    this.avanti.length = 0
    this.pota()
    return true
  }

  /** Annulla l'ultima modifica e restituisce la fotografia da ripristinare. */
  annulla(corrente: Fotografia): Fotografia | null {
    const precedente = this.indietro.pop()
    if (!precedente) return null
    this.memoria -= dimensioneFotografia(precedente)
    this.avanti.push(fotografia(corrente))
    this.inCorso = null
    return precedente
  }

  /** Rifai la modifica annullata. */
  ripeti(corrente: Fotografia): Fotografia | null {
    const successiva = this.avanti.pop()
    if (!successiva) return null
    this.indietro.push(fotografia(corrente))
    this.memoria += dimensioneFotografia(corrente)
    this.inCorso = null
    return successiva
  }

  get puoAnnullare(): boolean {
    return this.indietro.length > 0
  }

  get puoRipetere(): boolean {
    return this.avanti.length > 0
  }

  get passi(): number {
    return this.indietro.length
  }

  svuota(): void {
    this.indietro.length = 0
    this.avanti.length = 0
    this.inCorso = null
    this.memoria = 0
  }

  /**
   * Toglie i passi piu' vecchi solo se la memoria supera il tetto.
   * Per una scena normale non succede mai: e' solo una rete di sicurezza.
   */
  private pota(): void {
    while (this.memoria > LIMITE_PASSI_MEMORIA && this.indietro.length > 1) {
      const vecchia = this.indietro.shift()
      if (vecchia) this.memoria -= dimensioneFotografia(vecchia)
    }
  }
}
