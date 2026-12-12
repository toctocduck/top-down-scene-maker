// La sessione di lavoro: tiene il disegno, gli oggetti, le guide, il tileset,
// la cronologia per annullare, e si occupa del salvataggio automatico.

import { t } from '../../shared/i18n'
import {
  creaScena,
  ridimensionaScena,
  type Guida,
  type OggettoScena,
  type Scena,
  type Tileset
} from '../../shared/doc'
import { Cronologia, fotografia, type Fotografia } from '../../shared/history'
import { creaTilesetEsempio } from './tileset-esempio'
import { dataUrlDaTileset, tilesetDaPng } from './immagini'

export interface CollegamentoGbStudio {
  /** Percorso del file .gbsproj scelto dall'utente. */
  percorsoProgetto: string | null
  /** Nome dello sfondo dentro assets/backgrounds (senza .png). */
  nomeSfondo: string | null
}

const VERSIONE_FORMATO = 1

/** Il contenuto del file di progetto, cosi' come finisce sul disco. */
interface FileProgetto {
  formato: 'scena-gbc'
  versione: number
  scena: { colonne: number; righe: number; tile: number[] }
  oggetti: OggettoScena[]
  guide: Guida[]
  tileset: { png: string | null; nome: string }
  gbStudio: CollegamentoGbStudio
}

/** Il contenuto di un progetto, pronto per essere scritto su un file. */
export interface ContenutoProgetto {
  scena: Scena
  oggetti: OggettoScena[]
  guide: Guida[]
  tilesetPng: string | null
  nomeTileset: string
  gbStudio: CollegamentoGbStudio
}

/**
 * Trasforma una scena nel testo del file di progetto.
 * Serve sia per salvare, sia per preparare le scene degli edifici pronti.
 */
export function jsonProgetto(contenuto: ContenutoProgetto): string {
  const dati: FileProgetto = {
    formato: 'scena-gbc',
    versione: VERSIONE_FORMATO,
    scena: contenuto.scena,
    oggetti: contenuto.oggetti,
    guide: contenuto.guide,
    tileset: { png: contenuto.tilesetPng, nome: contenuto.nomeTileset },
    gbStudio: contenuto.gbStudio
  }
  return JSON.stringify(dati, null, 1)
}

export class Sessione {
  scena: Scena = creaScena(20, 18)
  oggetti: OggettoScena[] = []
  guide: Guida[] = []
  tileset: Tileset | null = null
  tilesetPng: string | null = null
  nomeTileset = 'Esempio'

  /** Percorso del file .scenagbc, se il progetto e' gia' stato salvato. */
  percorso: string | null = null
  gbStudio: CollegamentoGbStudio = { percorsoProgetto: null, nomeSfondo: null }

  cronologia = new Cronologia()
  /** Vero se ci sono modifiche non ancora salvate sul file di progetto. */
  modificato = false
  ultimoSalvataggio: number | null = null
  erroreSalvataggio: string | null = null

  private ascoltatori = new Set<() => void>()
  private timerAutosalvataggio: number | null = null

  constructor() {
    this.impostaEsempio()
  }

  // ---------------------------- Notifiche all'interfaccia ----------------------------

  /** Registra una funzione da chiamare quando qualcosa cambia. */
  onCambia(ascoltatore: () => void): () => void {
    this.ascoltatori.add(ascoltatore)
    return () => this.ascoltatori.delete(ascoltatore)
  }

  notifica(): void {
    for (const a of this.ascoltatori) a()
  }

  // ---------------------------- Tileset ----------------------------

  private impostaEsempio(): void {
    this.tileset = creaTilesetEsempio()
    this.tilesetPng = null
    this.nomeTileset = 'Esempio'
  }

  /**
   * Sostituisce il tileset. Restituisce quanti tile sono stati ridotti a
   * quattro colori: zero se erano già a norma.
   */
  async impostaTilesetDaPng(pngDataUrl: string, nome: string): Promise<number> {
    const { tileset, ridotti } = await tilesetDaPng(pngDataUrl)
    this.tileset = tileset
    this.tilesetPng = pngDataUrl
    this.nomeTileset = nome
    this.notifica()
    this.pianificaAutosalvataggio()
    return ridotti
  }

  // ---------------------------- Annulla / ripeti ----------------------------

  fotografia(): Fotografia {
    return fotografia({ scena: this.scena, oggetti: this.oggetti, guide: this.guide })
  }

  ripristina(f: Fotografia): void {
    this.scena = f.scena
    this.oggetti = f.oggetti
    this.guide = f.guide
    this.segnalaModifica()
  }

  /** Da chiamare PRIMA di modificare qualcosa (mouse premuto). */
  iniziaModifica(): void {
    this.cronologia.inizia(this.fotografia())
  }

  /** Da chiamare DOPO aver modificato: registra il passo e salva. */
  fineModifica(): void {
    if (this.cronologia.conferma(this.fotografia())) {
      this.segnalaModifica()
    } else {
      this.notifica()
    }
  }

  private segnalaModifica(): void {
    this.modificato = true
    this.pianificaAutosalvataggio()
    this.notifica()
  }

  annulla(): boolean {
    const precedente = this.cronologia.annulla(this.fotografia())
    if (!precedente) return false
    this.scena = precedente.scena
    this.oggetti = precedente.oggetti
    this.guide = precedente.guide
    this.segnalaModifica()
    return true
  }

  ripeti(): boolean {
    const successiva = this.cronologia.ripeti(this.fotografia())
    if (!successiva) return false
    this.scena = successiva.scena
    this.oggetti = successiva.oggetti
    this.guide = successiva.guide
    this.segnalaModifica()
    return true
  }

  // ---------------------------- Dimensioni ----------------------------

  cambiaDimensioni(colonne: number, righe: number): void {
    const c = Math.min(255, Math.max(1, Math.round(colonne)))
    const r = Math.min(255, Math.max(1, Math.round(righe)))
    if (c === this.scena.colonne && r === this.scena.righe) return
    this.iniziaModifica()
    this.scena = ridimensionaScena(this.scena, c, r)
    // Gli oggetti fuori dalla scena non hanno piu' senso: li riportiamo dentro.
    const larghezza = c * 8
    const altezza = r * 8
    this.oggetti = this.oggetti.filter((o) => o.x < larghezza && o.y < altezza)
    for (const o of this.oggetti) {
      o.x = Math.min(o.x, Math.max(0, larghezza - o.w))
      o.y = Math.min(o.y, Math.max(0, altezza - o.h))
    }
    this.fineModifica()
  }

  // ---------------------------- Salvataggio ----------------------------

  /** Il PNG del tileset attuale, anche se importato da un file. */
  get tilesetPerFile(): string | null {
    return this.tilesetPng ?? (this.tileset ? dataUrlDaTileset(this.tileset) : null)
  }

  versoJson(): string {
    return jsonProgetto({
      scena: this.scena,
      oggetti: this.oggetti,
      guide: this.guide,
      tilesetPng: this.tilesetPerFile,
      nomeTileset: this.nomeTileset,
      gbStudio: this.gbStudio
    })
  }

  /** Carica un progetto dal testo del file. Lancia un errore leggibile se illeggibile. */
  async daJson(testo: string): Promise<void> {
    let dati: Partial<FileProgetto>
    try {
      dati = JSON.parse(testo) as Partial<FileProgetto>
    } catch {
      throw new Error(t('Il file non sembra un progetto Top-Down Scene Maker leggibile.'))
    }
    if (dati.formato !== 'scena-gbc') {
      throw new Error(t('Questo file non è un progetto di Top-Down Scene Maker.'))
    }

    const colonne = Math.min(255, Math.max(1, Number(dati.scena?.colonne) || 20))
    const righe = Math.min(255, Math.max(1, Number(dati.scena?.righe) || 18))
    const scena = creaScena(colonne, righe)
    const tileSalvati = Array.isArray(dati.scena?.tile) ? dati.scena.tile : []
    for (let i = 0; i < Math.min(scena.tile.length, tileSalvati.length); i++) {
      const valore = Number(tileSalvati[i])
      scena.tile[i] = Number.isFinite(valore) && valore >= 0 ? Math.round(valore) : -1
    }

    this.scena = scena
    this.oggetti = Array.isArray(dati.oggetti) ? dati.oggetti.map(normalizzaOggetto) : []
    this.guide = Array.isArray(dati.guide) ? dati.guide.map(normalizzaGuida) : []
    this.gbStudio = {
      percorsoProgetto: dati.gbStudio?.percorsoProgetto ?? null,
      nomeSfondo: dati.gbStudio?.nomeSfondo ?? null
    }

    const png = dati.tileset?.png ?? null
    if (png) {
      this.tileset = (await tilesetDaPng(png)).tileset
      this.tilesetPng = png
      this.nomeTileset = dati.tileset?.nome ?? 'Importato'
    } else {
      this.impostaEsempio()
    }

    this.cronologia.svuota()
    this.modificato = false
    this.notifica()
  }

  async salvaSuFile(percorso: string | null): Promise<string | null> {
    const destinazione = await window.scena.progetto.salva(this.versoJson(), percorso)
    if (destinazione) {
      this.percorso = destinazione
      this.modificato = false
      this.ultimoSalvataggio = Date.now()
      this.notifica()
    }
    return destinazione
  }

  private pianificaAutosalvataggio(): void {
    if (this.timerAutosalvataggio !== null) window.clearTimeout(this.timerAutosalvataggio)
    this.timerAutosalvataggio = window.setTimeout(() => {
      this.timerAutosalvataggio = null
      void this.salvaAutomatico()
    }, 700)
  }

  private async salvaAutomatico(): Promise<void> {
    try {
      await window.scena.autosalva.scrivi(this.versoJson())
      this.ultimoSalvataggio = Date.now()
      this.erroreSalvataggio = null
    } catch (errore) {
      this.erroreSalvataggio = errore instanceof Error ? errore.message : String(errore)
    }
    this.notifica()
  }

  /** Salva subito, senza aspettare (usato quando si chiude o si esporta). */
  async salvaSubito(): Promise<void> {
    if (this.timerAutosalvataggio !== null) {
      window.clearTimeout(this.timerAutosalvataggio)
      this.timerAutosalvataggio = null
    }
    await this.salvaAutomatico()
  }
}

function normalizzaOggetto(grezzo: Partial<OggettoScena>, indice: number): OggettoScena {
  const tipo = grezzo.tipo === 'trigger' || grezzo.tipo === 'uscita' ? grezzo.tipo : 'attore'
  return {
    id: grezzo.id || `oggetto-${indice}`,
    tipo,
    nome: grezzo.nome || `Oggetto ${indice + 1}`,
    x: Math.max(0, Math.round(Number(grezzo.x) || 0)),
    y: Math.max(0, Math.round(Number(grezzo.y) || 0)),
    w: Math.max(8, Math.round(Number(grezzo.w) || 16)),
    h: Math.max(8, Math.round(Number(grezzo.h) || 16))
  }
}

function normalizzaGuida(grezzo: Partial<Guida>, indice: number): Guida {
  return {
    id: grezzo.id || `guida-${indice}`,
    asse: grezzo.asse === 'orizzontale' ? 'orizzontale' : 'verticale',
    posizione: Math.round(Number(grezzo.posizione) || 0)
  }
}

/** Contatore per dare un id unico a ogni nuovo oggetto. */
let contatoreOggetti = 0

export function nuovoIdOggetto(): string {
  contatoreOggetti++
  return `oggetto-${Date.now().toString(36)}-${contatoreOggetti}`
}
