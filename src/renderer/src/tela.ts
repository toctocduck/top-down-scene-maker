// La tela: dove vedi e disegni la scena.
// Si occupa di tre cose: trasformare i numeri in pixel, capire cosa stai
// facendo con il mouse, e ridisegnare tutto.

import type { Timbro } from '../../shared/timbri'
import {
  LATO_TILE,
  LARGHEZZA_SCHERMO,
  ALTEZZA_SCHERMO,
  colonneTileset,
  copiaBlocco,
  incollaBlocco,
  leggiTile,
  lineaTile,
  riempiArea,
  svuotaBlocco,
  type BloccoTile,
  type OggettoScena,
  type TipoOggetto,
  type Tileset
} from '../../shared/doc'
import { calcolaAggancio, type LineaAggancio } from '../../shared/snap'
import { canvasDaTileset } from './immagini'
import { nuovoIdOggetto, type Sessione } from './sessione'

export type Strumento = 'pennello' | 'gomma' | 'riempi' | 'selezione' | 'oggetti'

/** Spessore della striscia dei righelli, in pixel dello schermo. */
export const MARGINE_RIGHELLO = 20

/** Quanto vicino al bordo devi arrivare per agganciare, in pixel dello schermo. */
const SOGLIA_AGGANCIO = 7

/** Area di tile selezionata (in coordinate tile). */
export interface Selezione {
  x0: number
  y0: number
  x1: number
  y1: number
}

interface Punto {
  x: number
  y: number
}

type Trascinamento =
  | { tipo: 'pan'; partenza: Punto; vistaIniziale: Punto }
  | { tipo: 'pennello'; ultimo: Punto | null }
  | { tipo: 'selezione'; partenza: Punto }
  | { tipo: 'sposta-selezione'; scostamento: Punto }
  | { tipo: 'guida'; id: string }
  | { tipo: 'oggetto'; id: string; presa: Punto }
  | { tipo: 'ridimensiona'; id: string; inizio: Punto; misuraIniziale: { w: number; h: number } }

export interface OpzioniTela {
  sessione: Sessione
  /** Messaggi per la barra in basso. */
  onMessaggio: (testo: string) => void
  /** Chiamata quando cambia qualcosa che i pannelli devono mostrare. */
  onCambia: () => void
  /** Posizione del mouse sulla scena, gia' scritta per la barra in basso. */
  onPosizione: (testo: string) => void
}

/** Colori dell'interfaccia sovrapposta (non finiscono mai nell'esportazione). */
const COLORI = {
  fondo: '#14161a',
  carta: '#eef0f2',
  ombra: 'rgba(0, 0, 0, 0.45)',
  griglia: 'rgba(20, 22, 26, 0.16)',
  pagina: 'rgba(20, 22, 26, 0.5)',
  selezione: '#ffd166',
  selezioneRiempi: 'rgba(255, 209, 102, 0.16)',
  righello: '#171a1e',
  righelloBordo: '#333941',
  righelloTesto: '#a7aeb5',
  righelloTacca: '#4d555e',
  guida: '#2ee6d6',
  aggancio: '#ff2bd6'
}

/** Un colore per tipo di oggetto: si riconoscono a colpo d'occhio. */
const COLORI_OGGETTO: Record<TipoOggetto, string> = {
  attore: '#ff6b6b',
  trigger: '#f2c14e',
  uscita: '#9d8cff'
}

const NOMI_TIPO: Record<TipoOggetto, string> = {
  attore: 'Attore',
  trigger: 'Trigger',
  uscita: 'Uscita'
}

export class Tela {
  private readonly tela: HTMLCanvasElement
  private readonly contenitore: HTMLElement
  private readonly ctx: CanvasRenderingContext2D
  private readonly sessione: Sessione
  private readonly opzioni: OpzioniTela

  private larghezza = 0
  private altezza = 0
  private densita = 1

  /** Dove si trova la scena sullo schermo e quanto e' ingrandita. */
  vista = { x: 60, y: 60, zoom: 4 }

  strumento: Strumento = 'pennello'
  /**
   * I tile scelti nel pannello: uno solo, oppure piu' d'uno con Shift+clic.
   * Con più tile scelti il pennello misto ne prende uno a caso, cosi' erba,
   * ghiaia e mattoni non vengono tutti identici.
   */
  tileScelti: number[] = [0]
  /** Pennello misto: acceso di serie, si spegne con un clic. */
  pennelloMisto = true
  /** Vero mentre stai cancellando col tasto destro. */
  private gommaTemporanea = false

  /**
   * Il tile principale della selezione. Assegnarlo azzera la scelta multipla:
   * cosi' il contagocce e gli altri comandi restano semplici.
   */
  get tileSelezionato(): number {
    return this.tileScelti[0] ?? 0
  }

  set tileSelezionato(valore: number) {
    this.tileScelti = [valore]
  }

  /** Sceglie un tile; con `aggiungi` lo somma agli altri (Shift+clic). */
  scegliTile(indice: number, aggiungi: boolean): void {
    if (!aggiungi) {
      this.tileScelti = [indice]
      return
    }
    const posizione = this.tileScelti.indexOf(indice)
    if (posizione >= 0) {
      if (this.tileScelti.length > 1) this.tileScelti.splice(posizione, 1)
    } else {
      this.tileScelti.push(indice)
    }
  }
  magnete = true
  griglia = true

  selezione: Selezione | null = null
  oggettoSelezionatoId: string | null = null

  /** Misure per il prossimo oggetto che crei (le imposta il pannello). */
  tipoNuovoOggetto: TipoOggetto = 'attore'
  larghezzaNuovoOggetto = 2
  altezzaNuovoOggetto = 2

  /** Le linee magenta da mostrare quando scatta un aggancio. */
  lineeAggancio: LineaAggancio[] = []

  /**
   * Finche' e' vera la tela ignora il mouse: serve nei primi istanti, mentre
   * l'app recupera il lavoro salvato. Senza questo, i primi clic finirebbero
   * su una scena vuota e verrebbero poi sovrascritti.
   */
  bloccata = true

  private appunti: BloccoTile | null = null
  /** Anteprima di incolla che segue il mouse, in coordinate tile. */
  private incolla: { blocco: BloccoTile; x: number; y: number } | null = null
  /** Avviso da dare quando un blocco viene posato (serve agli edifici). */
  private alPosare: ((x: number, y: number) => void) | null = null

  private trascinamento: Trascinamento | null = null
  private spazioPremuto = false
  private richiestaDisegno = 0

  /** Copia del tileset pronta da disegnare (ricostruita solo se cambia). */
  private atlante: HTMLCanvasElement | null = null
  private tilesetDellAtlante: Tileset | null = null

  constructor(opzioni: OpzioniTela) {
    this.opzioni = opzioni
    this.sessione = opzioni.sessione
    const tela = document.getElementById('tela')
    if (!(tela instanceof HTMLCanvasElement)) throw new Error('Canvas #tela non trovato')
    this.tela = tela
    const ctx = tela.getContext('2d')
    if (!ctx) throw new Error('Canvas non disegnabile')
    this.ctx = ctx
    this.contenitore = document.getElementById('area-disegno') as HTMLElement

    this.collegaEventi()
    this.aggiornaDimensioni()
    this.adattaAllaFinestra()
  }

  // ------------------------------ Vista ------------------------------

  private sx(wx: number): number {
    return this.vista.x + wx * this.vista.zoom
  }

  private sy(wy: number): number {
    return this.vista.y + wy * this.vista.zoom
  }

  private aMondoX(px: number): number {
    return (px - this.vista.x) / this.vista.zoom
  }

  private aMondoY(py: number): number {
    return (py - this.vista.y) / this.vista.zoom
  }

  /** Ingrandisce o riduce mantenendo fermo il punto sotto il mouse. */
  cambiaZoom(fattore: number, centro?: Punto): void {
    const c = centro ?? { x: this.larghezza / 2, y: this.altezza / 2 }
    const mondo = { x: this.aMondoX(c.x), y: this.aMondoY(c.y) }
    const nuovo = Math.min(32, Math.max(0.25, this.vista.zoom * fattore))
    if (Math.abs(nuovo - this.vista.zoom) < 0.0001) return
    this.vista.zoom = nuovo
    this.vista.x = c.x - mondo.x * nuovo
    this.vista.y = c.y - mondo.y * nuovo
    this.disegna()
    this.opzioni.onCambia()
  }

  /** Fa entrare tutta la scena nella finestra, centrata e con lo zoom giusto. */
  adattaAllaFinestra(): void {
    // Rileggiamo le misure: il pannello puo' essere cambiato un attimo fa.
    this.aggiornaDimensioni()
    const larghezzaScena = this.sessione.scena.colonne * LATO_TILE
    const altezzaScena = this.sessione.scena.righe * LATO_TILE
    const disponibileX = Math.max(80, this.larghezza - MARGINE_RIGHELLO - 48)
    const disponibileY = Math.max(80, this.altezza - MARGINE_RIGHELLO - 48)
    const z = Math.min(disponibileX / larghezzaScena, disponibileY / altezzaScena)
    // Zoom "tondo" quando possibile: i pixel restano nitidi.
    const zoomTondo = z >= 1 ? Math.max(1, Math.floor(z * 4) / 4) : Math.max(0.25, z)
    this.vista.zoom = zoomTondo
    this.vista.x = MARGINE_RIGHELLO + (disponibileX - larghezzaScena * zoomTondo) / 2 + 12
    this.vista.y = MARGINE_RIGHELLO + (disponibileY - altezzaScena * zoomTondo) / 2 + 12
    this.disegna()
    this.opzioni.onCambia()
  }

  get percentualeZoom(): number {
    return Math.round(this.vista.zoom * 100)
  }

  get oggettoSelezionato(): OggettoScena | null {
    if (!this.oggettoSelezionatoId) return null
    return this.sessione.oggetti.find((o) => o.id === this.oggettoSelezionatoId) ?? null
  }

  // ------------------------------ Dimensioni ------------------------------

  private aggiornaDimensioni(): void {
    const rect = this.contenitore.getBoundingClientRect()
    this.larghezza = Math.max(1, Math.floor(rect.width))
    this.altezza = Math.max(1, Math.floor(rect.height))
    this.densita = window.devicePixelRatio || 1
    const larghezzaPixel = Math.round(this.larghezza * this.densita)
    const altezzaPixel = Math.round(this.altezza * this.densita)
    if (this.tela.width !== larghezzaPixel || this.tela.height !== altezzaPixel) {
      this.tela.width = larghezzaPixel
      this.tela.height = altezzaPixel
    }
  }

  /** Ridisegna al prossimo giro di schermo (evita disegni inutili a raffica). */
  richiediDisegno(): void {
    if (this.richiestaDisegno) return
    this.richiestaDisegno = requestAnimationFrame(() => {
      this.richiestaDisegno = 0
      this.disegna()
    })
  }

  // ------------------------------ Disegno ------------------------------

  disegna(): void {
    this.aggiornaDimensioni()
    const { ctx } = this
    ctx.setTransform(this.densita, 0, 0, this.densita, 0, 0)
    ctx.imageSmoothingEnabled = false

    ctx.fillStyle = COLORI.fondo
    ctx.fillRect(0, 0, this.larghezza, this.altezza)

    ctx.save()
    ctx.beginPath()
    ctx.rect(
      MARGINE_RIGHELLO,
      MARGINE_RIGHELLO,
      this.larghezza - MARGINE_RIGHELLO,
      this.altezza - MARGINE_RIGHELLO
    )
    ctx.clip()

    this.disegnaScena()
    this.disegnaGrigliaEPagine()
    this.disegnaGuide()
    this.disegnaOggetti()
    this.disegnaSelezione()
    this.disegnaAnteprimaIncolla()
    this.disegnaLineeAggancio()

    ctx.restore()
    this.disegnaRighelli()
  }

  /** I bordi dei tile in pixel dello schermo, arrotondati per non avere fessure. */
  private bordiX(): number[] {
    const bordi: number[] = []
    for (let i = 0; i <= this.sessione.scena.colonne; i++) {
      bordi.push(Math.round(this.sx(i * LATO_TILE)))
    }
    return bordi
  }

  private bordiY(): number[] {
    const bordi: number[] = []
    for (let i = 0; i <= this.sessione.scena.righe; i++) {
      bordi.push(Math.round(this.sy(i * LATO_TILE)))
    }
    return bordi
  }

  private disegnaScena(): void {
    const { ctx } = this
    const scena = this.sessione.scena
    const bx = this.bordiX()
    const by = this.bordiY()

    // Foglio della scena con una leggera ombra, per staccarlo dal fondo.
    ctx.fillStyle = COLORI.ombra
    ctx.fillRect(bx[0] + 4, by[0] + 4, bx[bx.length - 1] - bx[0], by[by.length - 1] - by[0])
    ctx.fillStyle = COLORI.carta
    ctx.fillRect(bx[0], by[0], bx[bx.length - 1] - bx[0], by[by.length - 1] - by[0])

    const atlante = this.aggiornaAtlante()
    if (!atlante) return
    const tileset = this.sessione.tileset
    if (!tileset) return
    const colonne = colonneTileset(tileset)
    if (colonne === 0) return

    // Disegniamo solo i tile visibili: anche con scene enormi resta veloce.
    const inizioX = Math.max(0, Math.floor(this.aMondoX(MARGINE_RIGHELLO) / LATO_TILE))
    const fineX = Math.min(scena.colonne - 1, Math.ceil(this.aMondoX(this.larghezza) / LATO_TILE))
    const inizioY = Math.max(0, Math.floor(this.aMondoY(MARGINE_RIGHELLO) / LATO_TILE))
    const fineY = Math.min(scena.righe - 1, Math.ceil(this.aMondoY(this.altezza) / LATO_TILE))

    for (let cy = inizioY; cy <= fineY; cy++) {
      for (let cx = inizioX; cx <= fineX; cx++) {
        const indice = scena.tile[cy * scena.colonne + cx]
        if (indice < 0) continue
        const tsX = (indice % colonne) * LATO_TILE
        const tsY = Math.floor(indice / colonne) * LATO_TILE
        if (tsY + LATO_TILE > tileset.altezza) continue
        ctx.drawImage(
          atlante,
          tsX,
          tsY,
          LATO_TILE,
          LATO_TILE,
          bx[cx],
          by[cy],
          bx[cx + 1] - bx[cx],
          by[cy + 1] - by[cy]
        )
      }
    }
  }

  private aggiornaAtlante(): HTMLCanvasElement | null {
    const ts = this.sessione.tileset
    if (!ts) return null
    if (this.atlante && this.tilesetDellAtlante === ts) return this.atlante
    this.atlante = canvasDaTileset(ts)
    this.tilesetDellAtlante = ts
    return this.atlante
  }

  private disegnaGrigliaEPagine(): void {
    const { ctx } = this
    const scena = this.sessione.scena
    const bx = this.bordiX()
    const by = this.bordiY()
    const x0 = bx[0]
    const y0 = by[0]
    const larghezza = bx[bx.length - 1] - x0
    const altezza = by[by.length - 1] - y0

    // Griglia dei tile: si vede solo quando i tile sono abbastanza grandi,
    // altrimenti l'immagine diventa un mosso di linee.
    if (this.vista.zoom >= 2.5) {
      ctx.strokeStyle = COLORI.griglia
      ctx.lineWidth = 1
      ctx.beginPath()
      for (let i = 1; i < scena.colonne; i++) {
        const x = bx[i] + 0.5
        ctx.moveTo(x, y0)
        ctx.lineTo(x, y0 + altezza)
      }
      for (let i = 1; i < scena.righe; i++) {
        const y = by[i] + 0.5
        ctx.moveTo(x0, y)
        ctx.lineTo(x0 + larghezza, y)
      }
      ctx.stroke()
    }

    // Tratteggio delle schermate: una linea ogni 160 x 144 pixel.
    ctx.save()
    ctx.strokeStyle = COLORI.pagina
    ctx.lineWidth = 1
    ctx.setLineDash([5, 4])
    ctx.beginPath()
    for (let x = LARGHEZZA_SCHERMO; x < scena.colonne * LATO_TILE; x += LARGHEZZA_SCHERMO) {
      const px = Math.round(this.sx(x)) + 0.5
      ctx.moveTo(px, y0)
      ctx.lineTo(px, y0 + altezza)
    }
    for (let y = ALTEZZA_SCHERMO; y < scena.righe * LATO_TILE; y += ALTEZZA_SCHERMO) {
      const py = Math.round(this.sy(y)) + 0.5
      ctx.moveTo(x0, py)
      ctx.lineTo(x0 + larghezza, py)
    }
    ctx.stroke()
    ctx.restore()

    // Bordo esterno della scena.
    ctx.strokeStyle = 'rgba(7, 24, 33, 0.75)'
    ctx.lineWidth = 1
    ctx.strokeRect(x0, y0, larghezza, altezza)
  }

  private disegnaGuide(): void {
    const { ctx } = this
    ctx.save()
    ctx.strokeStyle = COLORI.guida
    ctx.lineWidth = 1
    ctx.beginPath()
    for (const g of this.sessione.guide) {
      if (g.asse === 'verticale') {
        const x = Math.round(this.sx(g.posizione)) + 0.5
        ctx.moveTo(x, MARGINE_RIGHELLO)
        ctx.lineTo(x, this.altezza)
      } else {
        const y = Math.round(this.sy(g.posizione)) + 0.5
        ctx.moveTo(MARGINE_RIGHELLO, y)
        ctx.lineTo(this.larghezza, y)
      }
    }
    ctx.stroke()
    ctx.restore()
  }

  private disegnaLineeAggancio(): void {
    if (this.lineeAggancio.length === 0) return
    const { ctx } = this
    ctx.save()
    ctx.strokeStyle = COLORI.aggancio
    ctx.lineWidth = 1.5
    ctx.setLineDash([6, 4])
    ctx.beginPath()
    for (const l of this.lineeAggancio) {
      if (l.asse === 'verticale') {
        const x = Math.round(this.sx(l.posizione)) + 0.5
        ctx.moveTo(x, MARGINE_RIGHELLO)
        ctx.lineTo(x, this.altezza)
      } else {
        const y = Math.round(this.sy(l.posizione)) + 0.5
        ctx.moveTo(MARGINE_RIGHELLO, y)
        ctx.lineTo(this.larghezza, y)
      }
    }
    ctx.stroke()
    ctx.restore()
  }

  private rettangoloSchermo(o: OggettoScena): { x: number; y: number; w: number; h: number } {
    return {
      x: Math.round(this.sx(o.x)),
      y: Math.round(this.sy(o.y)),
      w: Math.round(o.w * this.vista.zoom),
      h: Math.round(o.h * this.vista.zoom)
    }
  }

  private disegnaOggetti(): void {
    const { ctx } = this
    for (const o of this.sessione.oggetti) {
      const r = this.rettangoloSchermo(o)
      const scelto = o.id === this.oggettoSelezionatoId
      const colore = COLORI_OGGETTO[o.tipo]

      ctx.fillStyle = `${colore}30`
      ctx.fillRect(r.x, r.y, r.w, r.h)
      ctx.strokeStyle = colore
      ctx.lineWidth = scelto ? 2.5 : 1.5
      ctx.strokeRect(r.x + 0.75, r.y + 0.75, r.w - 1.5, r.h - 1.5)

      // Nome dell'oggetto, leggibile anche su sfondi chiari.
      if (this.vista.zoom >= 1.5 && r.w > 26) {
        const testo = o.nome.length > 22 ? `${o.nome.slice(0, 21)}…` : o.nome
        ctx.font = '600 10px system-ui, sans-serif'
        const misura = ctx.measureText(testo).width
        ctx.fillStyle = 'rgba(6, 20, 28, 0.82)'
        ctx.fillRect(r.x + 1, r.y + 1, Math.min(r.w - 2, misura + 8), 14)
        ctx.fillStyle = colore
        ctx.textBaseline = 'middle'
        ctx.fillText(testo, r.x + 5, r.y + 8)
      }

      // Maniglia per ridimensionare, solo sull'oggetto scelto.
      if (scelto) {
        ctx.fillStyle = '#e0f8cf'
        ctx.strokeStyle = colore
        ctx.lineWidth = 1.5
        ctx.fillRect(r.x + r.w - 7, r.y + r.h - 7, 8, 8)
        ctx.strokeRect(r.x + r.w - 7, r.y + r.h - 7, 8, 8)
      }
    }
  }

  private rettangoloSelezione(): Selezione | null {
    if (!this.selezione) return null
    const { x0, y0, x1, y1 } = this.selezione
    return {
      x0: Math.min(x0, x1),
      y0: Math.min(y0, y1),
      x1: Math.max(x0, x1),
      y1: Math.max(y0, y1)
    }
  }

  private disegnaSelezione(): void {
    const s = this.rettangoloSelezione()
    if (!s) return
    const { ctx } = this
    const x = this.sx(s.x0 * LATO_TILE)
    const y = this.sy(s.y0 * LATO_TILE)
    const w = (s.x1 - s.x0 + 1) * LATO_TILE * this.vista.zoom
    const h = (s.y1 - s.y0 + 1) * LATO_TILE * this.vista.zoom

    ctx.fillStyle = COLORI.selezioneRiempi
    ctx.fillRect(x, y, w, h)
    ctx.save()
    ctx.strokeStyle = COLORI.selezione
    ctx.lineWidth = 1.5
    ctx.setLineDash([4, 3])
    ctx.strokeRect(Math.round(x) + 0.5, Math.round(y) + 0.5, Math.round(w), Math.round(h))
    ctx.restore()
  }

  private disegnaAnteprimaIncolla(): void {
    if (!this.incolla) return
    const { ctx } = this
    const atlante = this.aggiornaAtlante()
    const tileset = this.sessione.tileset
    if (!atlante || !tileset) return
    const colonne = colonneTileset(tileset)
    if (colonne === 0) return
    const { blocco, x: ox, y: oy } = this.incolla

    ctx.save()
    ctx.globalAlpha = 0.75
    for (let y = 0; y < blocco.h; y++) {
      for (let x = 0; x < blocco.w; x++) {
        const indice = blocco.dati[y * blocco.w + x]
        if (indice < 0) continue
        const destX = Math.round(this.sx((ox + x) * LATO_TILE))
        const destY = Math.round(this.sy((oy + y) * LATO_TILE))
        const lato = Math.max(1, Math.round(LATO_TILE * this.vista.zoom))
        ctx.drawImage(
          atlante,
          (indice % colonne) * LATO_TILE,
          Math.floor(indice / colonne) * LATO_TILE,
          LATO_TILE,
          LATO_TILE,
          destX,
          destY,
          lato,
          lato
        )
      }
    }
    ctx.restore()

    ctx.strokeStyle = COLORI.selezione
    ctx.lineWidth = 1.5
    ctx.setLineDash([4, 3])
    ctx.strokeRect(
      Math.round(this.sx(ox * LATO_TILE)) + 0.5,
      Math.round(this.sy(oy * LATO_TILE)) + 0.5,
      Math.round(blocco.w * LATO_TILE * this.vista.zoom),
      Math.round(blocco.h * LATO_TILE * this.vista.zoom)
    )
    ctx.setLineDash([])
  }

  private disegnaRighelli(): void {
    const { ctx } = this
    const M = MARGINE_RIGHELLO

    ctx.fillStyle = COLORI.righello
    ctx.fillRect(0, 0, this.larghezza, M)
    ctx.fillRect(0, 0, M, this.altezza)

    // Ogni quanto mettere un numero: dipende dallo zoom.
    const passoTile = LATO_TILE * this.vista.zoom
    const salto = passoTile >= 28 ? 1 : passoTile * 2 >= 28 ? 2 : passoTile * 5 >= 28 ? 5 : 10

    ctx.fillStyle = COLORI.righelloTesto
    ctx.font = '9px ui-monospace, monospace'
    ctx.textBaseline = 'top'
    ctx.textAlign = 'left'

    const scena = this.sessione.scena
    ctx.strokeStyle = COLORI.righelloTacca
    ctx.lineWidth = 1
    ctx.beginPath()
    for (let t = 0; t <= scena.colonne; t += salto) {
      const x = Math.round(this.sx(t * LATO_TILE)) + 0.5
      if (x < M || x > this.larghezza) continue
      ctx.moveTo(x, M - 4)
      ctx.lineTo(x, M)
      if (x + 14 < this.larghezza) ctx.fillText(String(t), x + 3, 3)
    }
    for (let t = 0; t <= scena.righe; t += salto) {
      const y = Math.round(this.sy(t * LATO_TILE)) + 0.5
      if (y < M || y > this.altezza) continue
      ctx.moveTo(M - 4, y)
      ctx.lineTo(M, y)
      if (y + 10 < this.altezza) ctx.fillText(String(t), 2, y + 1)
    }
    ctx.stroke()

    // Angolo in alto a sinistra, con l'unita' di misura.
    ctx.fillStyle = COLORI.righello
    ctx.fillRect(0, 0, M, M)
    ctx.strokeStyle = COLORI.righelloBordo
    ctx.strokeRect(0.5, 0.5, this.larghezza - 1, M - 0.5)
    ctx.strokeRect(0.5, 0.5, M - 0.5, this.altezza - 1)
  }

  // ------------------------------ Eventi ------------------------------

  private puntoDaEvento(evento: PointerEvent | WheelEvent): Punto {
    const rect = this.tela.getBoundingClientRect()
    return { x: evento.clientX - rect.left, y: evento.clientY - rect.top }
  }

  private collegaEventi(): void {
    this.tela.addEventListener('pointerdown', (e) => this.pointerDown(e))
    this.tela.addEventListener('pointermove', (e) => this.pointerMove(e))
    this.tela.addEventListener('pointerup', (e) => this.pointerUp(e))
    this.tela.addEventListener('pointercancel', (e) => this.pointerUp(e))
    this.tela.addEventListener('pointerleave', () => {
      this.opzioni.onPosizione('—')
    })
    this.tela.addEventListener('wheel', (e) => this.ruota(e), { passive: false })
    this.tela.addEventListener('contextmenu', (e) => e.preventDefault())
    window.addEventListener('resize', () => this.richiediDisegno())
    if (typeof ResizeObserver !== 'undefined') {
      new ResizeObserver(() => this.richiediDisegno()).observe(this.contenitore)
    }
  }

  /** Da chiamare quando premi Spazio: cambia il cursore e abilita il trascinamento. */
  impostaSpazio(premuto: boolean): void {
    this.spazioPremuto = premuto
    this.tela.style.cursor = premuto ? 'grab' : ''
  }

  /** Il tile da usare adesso: quello scelto, oppure uno a caso fra quelli scelti. */
  private tileDaUsare(): number {
    const scelti = this.tileScelti.length > 0 ? this.tileScelti : [this.tileSelezionato]
    if (!this.pennelloMisto || scelti.length === 1) return scelti[0]
    return scelti[Math.floor(Math.random() * scelti.length)]
  }

  /** Cosa scrivere nella casella: il tile scelto oppure -1 per cancellare. */
  private valorePennello(): number {
    if (this.strumento === 'gomma' || this.gommaTemporanea) return -1
    return this.tileDaUsare()
  }

  private tileDaPunto(p: Punto): Punto {
    return {
      x: Math.floor(this.aMondoX(p.x) / LATO_TILE),
      y: Math.floor(this.aMondoY(p.y) / LATO_TILE)
    }
  }

  private neIRighello(p: Punto): boolean {
    return p.x < MARGINE_RIGHELLO || p.y < MARGINE_RIGHELLO
  }

  private pointerDown(evento: PointerEvent): void {
    if (this.bloccata) return
    const p = this.puntoDaEvento(evento)
    this.tela.setPointerCapture(evento.pointerId)

    // Spazio + trascina (o tasto centrale) = sposta la vista.
    if (this.spazioPremuto || evento.button === 1) {
      this.trascinamento = {
        tipo: 'pan',
        partenza: p,
        vistaIniziale: { x: this.vista.x, y: this.vista.y }
      }
      this.tela.style.cursor = 'grabbing'
      return
    }
    // Tasto destro: cancelli al volo, senza cambiare strumento.
    if (evento.button === 2) this.gommaTemporanea = true
    if (evento.button !== 0 && evento.button !== 2) return

    // Sopra il righello: crei una guida nuova.
    const sopraRighello = p.y < MARGINE_RIGHELLO
    const sinistraRighello = p.x < MARGINE_RIGHELLO
    if (sopraRighello || sinistraRighello) {
      // L'angolo in alto a sinistra non fa nulla.
      if (sopraRighello && sinistraRighello) return
      this.creaGuida(sinistraRighello && !sopraRighello ? 'verticale' : 'orizzontale', p)
      return
    }

    // Una guida si prende e si sposta con qualunque strumento.
    const guida = this.guidaSottoIlMouse(p)
    if (guida) {
      this.sessione.iniziaModifica()
      this.trascinamento = { tipo: 'guida', id: guida.id }
      this.tela.style.cursor = guida.asse === 'verticale' ? 'col-resize' : 'row-resize'
      return
    }

    // Se c'e' un'anteprima di incolla, il primo clic la posa.
    if (this.incolla) {
      this.posaIncolla()
      return
    }

    if (this.strumento === 'oggetti') {
      this.inizioOggetto(p)
      return
    }

    // Con Alt premuto prendi il tile che hai sotto il mouse (contagocce).
    if (evento.altKey && this.strumento !== 'selezione') {
      const t = this.tileDaPunto(p)
      const indice = leggiTile(this.sessione.scena, t.x, t.y)
      if (indice >= 0) {
        this.tileSelezionato = indice
        this.opzioni.onMessaggio(`Tile ${indice} preso dalla scena.`)
        this.opzioni.onCambia()
      }
      return
    }

    if (this.strumento === 'selezione') {
      this.inizioSelezione(p)
      return
    }

    const t = this.tileDaPunto(p)
    this.sessione.iniziaModifica()

    if (this.strumento === 'riempi') {
      const cambiati = riempiArea(this.sessione.scena, t.x, t.y, this.valorePennello())
      this.opzioni.onMessaggio(
        cambiati > 0 ? `Riempite ${cambiati} caselle.` : 'Area già piena.'
      )
      this.sessione.fineModifica()
      this.richiediDisegno()
      return
    }

    const valore = this.valorePennello()
    lineaTile(this.sessione.scena, t.x, t.y, t.x, t.y, valore)
    this.trascinamento = { tipo: 'pennello', ultimo: t }
    this.richiediDisegno()
  }

  private pointerMove(evento: PointerEvent): void {
    if (this.bloccata) return
    const p = this.puntoDaEvento(evento)
    this.opzioni.onPosizione(this.descriviPosizione(p))

    if (this.incolla) {
      const t = this.tileDaPunto(p)
      this.incolla.x = t.x
      this.incolla.y = t.y
      this.limitaIncolla()
      this.richiediDisegno()
    }

    const trascinamento = this.trascinamento
    if (!trascinamento) {
      this.aggiornaCursore(p)
      return
    }

    if (trascinamento.tipo === 'pan') {
      this.vista.x = trascinamento.vistaIniziale.x + (p.x - trascinamento.partenza.x)
      this.vista.y = trascinamento.vistaIniziale.y + (p.y - trascinamento.partenza.y)
      this.richiediDisegno()
      return
    }

    if (trascinamento.tipo === 'pennello') {
      const t = this.tileDaPunto(p)
      const ultimo = trascinamento.ultimo
      if (ultimo && ultimo.x === t.x && ultimo.y === t.y) return
      const valore = this.valorePennello()
      if (ultimo) lineaTile(this.sessione.scena, ultimo.x, ultimo.y, t.x, t.y, valore)
      else lineaTile(this.sessione.scena, t.x, t.y, t.x, t.y, valore)
      trascinamento.ultimo = t
      this.richiediDisegno()
      return
    }

    if (trascinamento.tipo === 'selezione') {
      const t = this.tileDaPunto(p)
      this.selezione = {
        x0: trascinamento.partenza.x,
        y0: trascinamento.partenza.y,
        x1: t.x,
        y1: t.y
      }
      this.richiediDisegno()
      return
    }

    if (trascinamento.tipo === 'sposta-selezione' && this.incolla) {
      const t = this.tileDaPunto(p)
      this.incolla.x = t.x - trascinamento.scostamento.x
      this.incolla.y = t.y - trascinamento.scostamento.y
      this.richiediDisegno()
      return
    }

    if (trascinamento.tipo === 'guida') {
      const guida = this.sessione.guide.find((g) => g.id === trascinamento.id)
      if (!guida) return
      const grezzo = guida.asse === 'verticale' ? this.aMondoX(p.x) : this.aMondoY(p.y)
      guida.posizione = this.griglia ? Math.round(grezzo / LATO_TILE) * LATO_TILE : Math.round(grezzo)
      this.richiediDisegno()
      return
    }

    if (trascinamento.tipo === 'oggetto') {
      const oggetto = this.sessione.oggetti.find((o) => o.id === trascinamento.id)
      if (!oggetto) return
      const mondo = { x: this.aMondoX(p.x), y: this.aMondoY(p.y) }
      const posizione = this.posizioneAgganciata(
        oggetto,
        mondo.x - trascinamento.presa.x,
        mondo.y - trascinamento.presa.y
      )
      oggetto.x = posizione.x
      oggetto.y = posizione.y
      this.lineeAggancio = posizione.linee
      this.richiediDisegno()
      this.opzioni.onCambia()
      return
    }

    if (trascinamento.tipo === 'ridimensiona') {
      const oggetto = this.sessione.oggetti.find((o) => o.id === trascinamento.id)
      if (!oggetto) return
      const mondo = { x: this.aMondoX(p.x), y: this.aMondoY(p.y) }
      let w = trascinamento.misuraIniziale.w + (mondo.x - trascinamento.inizio.x)
      let h = trascinamento.misuraIniziale.h + (mondo.y - trascinamento.inizio.y)
      if (this.griglia) {
        w = Math.round(w / LATO_TILE) * LATO_TILE
        h = Math.round(h / LATO_TILE) * LATO_TILE
      }
      oggetto.w = Math.max(LATO_TILE, Math.round(w))
      oggetto.h = Math.max(LATO_TILE, Math.round(h))
      this.richiediDisegno()
      this.opzioni.onCambia()
    }
  }

  private pointerUp(evento: PointerEvent): void {
    this.gommaTemporanea = false
    const trascinamento = this.trascinamento
    this.trascinamento = null
    this.tela.style.cursor = this.spazioPremuto ? 'grab' : ''
    if (!trascinamento) return

    if (trascinamento.tipo === 'pan') return

    if (trascinamento.tipo === 'pennello') {
      this.sessione.fineModifica()
      return
    }

    if (trascinamento.tipo === 'selezione') {
      const s = this.rettangoloSelezione()
      if (!s) return
      const larga = s.x1 - s.x0 + 1
      const alta = s.y1 - s.y0 + 1
      this.selezione = { x0: s.x0, y0: s.y0, x1: s.x1, y1: s.y1 }
      this.opzioni.onMessaggio(
        `Selezionati ${larga} x ${alta} tile. Ctrl+C per copiare, Ctrl+V per incollare, Canc per svuotare.`
      )
      this.richiediDisegno()
      this.opzioni.onCambia()
      return
    }

    if (trascinamento.tipo === 'sposta-selezione') {
      this.posaIncolla()
      return
    }

    if (trascinamento.tipo === 'guida') {
      const p = this.puntoDaEvento(evento)
      const guida = this.sessione.guide.find((g) => g.id === trascinamento.id)
      // Riportare la guida sul righello la elimina, come in Photoshop.
      if (guida && this.neIRighello(p)) {
        this.sessione.guide = this.sessione.guide.filter((g) => g.id !== guida.id)
        this.opzioni.onMessaggio('Guida eliminata.')
      }
      this.sessione.fineModifica()
      this.richiediDisegno()
      this.opzioni.onCambia()
      return
    }

    if (trascinamento.tipo === 'oggetto' || trascinamento.tipo === 'ridimensiona') {
      this.lineeAggancio = []
      this.sessione.fineModifica()
      this.richiediDisegno()
      this.opzioni.onCambia()
    }
  }

  private ruota(evento: WheelEvent): void {
    evento.preventDefault()
    if (this.bloccata) return
    const p = this.puntoDaEvento(evento)
    const fattore = evento.deltaY < 0 ? 1.15 : 1 / 1.15
    this.cambiaZoom(fattore, p)
  }

  private aggiornaCursore(p: Punto): void {
    if (this.spazioPremuto) {
      this.tela.style.cursor = 'grab'
      return
    }
    const guida = this.guidaSottoIlMouse(p)
    if (guida) {
      this.tela.style.cursor = guida.asse === 'verticale' ? 'col-resize' : 'row-resize'
      return
    }
    if (this.neIRighello(p)) {
      this.tela.style.cursor = 'copy'
      return
    }
    if (this.strumento === 'oggetti') {
      const o = this.oggettoSottoIlMouse(p)
      this.tela.style.cursor = o ? 'move' : 'crosshair'
      return
    }
    this.tela.style.cursor = ''
  }

  // ------------------------------ Guide ------------------------------

  /** La guida piu' vicina al mouse, entro pochi pixel. */
  private guidaSottoIlMouse(p: Punto): { id: string; asse: 'verticale' | 'orizzontale' } | null {
    if (this.neIRighello(p)) return null
    let migliore: { id: string; asse: 'verticale' | 'orizzontale' } | null = null
    let distanzaMigliore = 5
    for (const g of this.sessione.guide) {
      // Conta solo la distanza sull'asse della guida.
      const posizioneSchermo = g.asse === 'verticale' ? this.sx(g.posizione) : this.sy(g.posizione)
      const distanza =
        g.asse === 'verticale'
          ? Math.abs(p.x - posizioneSchermo)
          : Math.abs(p.y - posizioneSchermo)
      if (distanza <= distanzaMigliore) {
        distanzaMigliore = distanza
        migliore = { id: g.id, asse: g.asse }
      }
    }
    return migliore
  }

  private creaGuida(asse: 'verticale' | 'orizzontale', p: Punto): void {
    this.sessione.iniziaModifica()
    const grezzo = asse === 'verticale' ? this.aMondoX(p.x) : this.aMondoY(p.y)
    const posizione = this.griglia
      ? Math.round(grezzo / LATO_TILE) * LATO_TILE
      : Math.round(grezzo)
    const nuova = {
      id: `guida-${Date.now().toString(36)}-${this.sessione.guide.length}`,
      asse,
      posizione
    }
    this.sessione.guide = [...this.sessione.guide, nuova]
    this.trascinamento = { tipo: 'guida', id: nuova.id }
    this.sessione.fineModifica()
    this.opzioni.onMessaggio(
      asse === 'verticale'
        ? `Guida verticale a ${posizione} px. Trascinala sul righello per toglierla.`
        : `Guida orizzontale a ${posizione} px. Trascinala sul righello per toglierla.`
    )
    this.richiediDisegno()
    this.opzioni.onCambia()
  }

  /** Toglie tutte le guide (una sola operazione da annullare). */
  cancellaGuide(): void {
    if (this.sessione.guide.length === 0) return
    this.sessione.iniziaModifica()
    this.sessione.guide = []
    this.sessione.fineModifica()
    this.opzioni.onMessaggio('Guide eliminate.')
    this.richiediDisegno()
    this.opzioni.onCambia()
  }

  // ------------------------------ Oggetti ------------------------------

  private oggettoSottoIlMouse(p: Punto): OggettoScena | null {
    // Dall'ultimo al primo: quello disegnato sopra vince.
    for (let i = this.sessione.oggetti.length - 1; i >= 0; i--) {
      const o = this.sessione.oggetti[i]
      const r = this.rettangoloSchermo(o)
      if (p.x >= r.x && p.x <= r.x + r.w && p.y >= r.y && p.y <= r.y + r.h) return o
    }
    return null
  }

  private sullaManiglia(o: OggettoScena, p: Punto): boolean {
    if (o.id !== this.oggettoSelezionatoId) return false
    const r = this.rettangoloSchermo(o)
    return Math.abs(p.x - (r.x + r.w)) <= 9 && Math.abs(p.y - (r.y + r.h)) <= 9
  }

  private nomePerNuovoOggetto(tipo: TipoOggetto): string {
    const usati = this.sessione.oggetti.filter((o) => o.tipo === tipo).length
    return `${NOMI_TIPO[tipo]} ${usati + 1}`
  }

  private inizioOggetto(p: Punto): void {
    const mondo = { x: this.aMondoX(p.x), y: this.aMondoY(p.y) }
    const esistente = this.oggettoSottoIlMouse(p)

    if (esistente) {
      this.oggettoSelezionatoId = esistente.id
      this.sessione.iniziaModifica()
      if (this.sullaManiglia(esistente, p)) {
        this.trascinamento = {
          tipo: 'ridimensiona',
          id: esistente.id,
          inizio: mondo,
          misuraIniziale: { w: esistente.w, h: esistente.h }
        }
      } else {
        this.trascinamento = {
          tipo: 'oggetto',
          id: esistente.id,
          presa: { x: mondo.x - esistente.x, y: mondo.y - esistente.y }
        }
      }
      this.opzioni.onCambia()
      this.richiediDisegno()
      return
    }

    // Nuovo oggetto, centrato sul puntatore.
    const tipo = this.tipoNuovoOggetto
    const larghezza = Math.max(1, this.larghezzaNuovoOggetto) * LATO_TILE
    const altezza = Math.max(1, this.altezzaNuovoOggetto) * LATO_TILE
    const nuovo: OggettoScena = {
      id: nuovoIdOggetto(),
      tipo,
      nome: this.nomePerNuovoOggetto(tipo),
      x: mondo.x - larghezza / 2,
      y: mondo.y - altezza / 2,
      w: larghezza,
      h: altezza
    }
    this.sessione.iniziaModifica()
    const posizione = this.posizioneAgganciata(nuovo, nuovo.x, nuovo.y)
    nuovo.x = posizione.x
    nuovo.y = posizione.y
    this.sessione.oggetti = [...this.sessione.oggetti, nuovo]
    this.oggettoSelezionatoId = nuovo.id
    this.trascinamento = {
      tipo: 'oggetto',
      id: nuovo.id,
      presa: { x: nuovo.w / 2, y: nuovo.h / 2 }
    }
    this.lineeAggancio = posizione.linee
    this.opzioni.onMessaggio(`${nuovo.nome} aggiunto. Trascinalo per spostarlo, Canc per toglierlo.`)
    this.opzioni.onCambia()
    this.richiediDisegno()
  }

  /** Calcola dove finisce un oggetto trascinato, con agganci e limiti della scena. */
  private posizioneAgganciata(
    oggetto: OggettoScena,
    propostaX: number,
    propostaY: number
  ): { x: number; y: number; linee: LineaAggancio[] } {
    const larghezzaScena = this.sessione.scena.colonne * LATO_TILE
    const altezzaScena = this.sessione.scena.righe * LATO_TILE

    const esito = calcolaAggancio({
      rettangolo: { x: propostaX, y: propostaY, w: oggetto.w, h: oggetto.h },
      altri: this.sessione.oggetti
        .filter((o) => o.id !== oggetto.id)
        .map((o) => ({ x: o.x, y: o.y, w: o.w, h: o.h })),
      guide: this.sessione.guide.map((g) => ({ asse: g.asse, posizione: g.posizione })),
      larghezzaScena,
      altezzaScena,
      soglia: SOGLIA_AGGANCIO / this.vista.zoom,
      magnete: this.magnete,
      griglia: this.griglia
    })

    return {
      x: Math.min(Math.max(0, Math.round(esito.x)), Math.max(0, larghezzaScena - oggetto.w)),
      y: Math.min(Math.max(0, Math.round(esito.y)), Math.max(0, altezzaScena - oggetto.h)),
      linee: esito.linee
    }
  }

  /** Elimina l'oggetto scelto. Restituisce true se c'era qualcosa da eliminare. */
  eliminaOggettoSelezionato(): boolean {
    const o = this.oggettoSelezionato
    if (!o) return false
    this.sessione.iniziaModifica()
    this.sessione.oggetti = this.sessione.oggetti.filter((x) => x.id !== o.id)
    this.oggettoSelezionatoId = null
    this.sessione.fineModifica()
    this.opzioni.onMessaggio(`${o.nome} eliminato. Ctrl+Z per tornare indietro.`)
    this.richiediDisegno()
    this.opzioni.onCambia()
    return true
  }

  /** Aggiorna un campo dell'oggetto scelto (usato dal pannello a destra). */
  aggiornaOggetto(modifiche: Partial<OggettoScena>): void {
    const o = this.oggettoSelezionato
    if (!o) return
    this.sessione.iniziaModifica()
    Object.assign(o, modifiche)
    this.sessione.oggetti = [...this.sessione.oggetti]
    this.sessione.fineModifica()
    this.richiediDisegno()
    this.opzioni.onCambia()
  }

  selezionaOggetto(id: string | null): void {
    this.oggettoSelezionatoId = id
    this.richiediDisegno()
    this.opzioni.onCambia()
  }

  // ------------------------------ Selezione, copia, incolla ------------------------------

  private inizioSelezione(p: Punto): void {
    const t = this.tileDaPunto(p)
    const s = this.rettangoloSelezione()
    if (s && t.x >= s.x0 && t.x <= s.x1 && t.y >= s.y0 && t.y <= s.y1) {
      // Hai preso la selezione: la sposti insieme al suo contenuto.
      this.sessione.iniziaModifica()
      const blocco = copiaBlocco(this.sessione.scena, s.x0, s.y0, s.x1, s.y1)
      svuotaBlocco(this.sessione.scena, s.x0, s.y0, s.x1, s.y1)
      this.incolla = { blocco, x: s.x0, y: s.y0 }
      this.trascinamento = {
        tipo: 'sposta-selezione',
        scostamento: { x: t.x - s.x0, y: t.y - s.y0 }
      }
      this.richiediDisegno()
      return
    }
    this.selezione = { x0: t.x, y0: t.y, x1: t.x, y1: t.y }
    this.trascinamento = { tipo: 'selezione', partenza: t }
    this.richiediDisegno()
  }

  /** La selezione attuale come blocco di tile (null se non c'e' selezione). */
  bloccoSelezionato(): BloccoTile | null {
    const s = this.rettangoloSelezione()
    if (!s) return null
    return copiaBlocco(this.sessione.scena, s.x0, s.y0, s.x1, s.y1)
  }

  /**
   * Prepara un blocco di tile da posare col clic successivo. Serve agli
   * edifici pronti: `alPosare` avvisa dove e' stato appoggiato, cosi' chi
   * chiama puo' aggiungere l'uscita della porta.
   */
  impostaBlocco(blocco: BloccoTile, alPosare?: (x: number, y: number) => void): boolean {
    this.appunti = { w: blocco.w, h: blocco.h, dati: blocco.dati.slice() }
    this.alPosare = alPosare ?? null
    const pronto = this.incollaDaAppunti()
    if (!pronto) this.alPosare = null
    return pronto
  }

  /** Prende un timbro salvato e lo prepara da posare col primo clic. */
  impostaTimbro(timbro: Timbro): boolean {
    this.appunti = {
      w: timbro.blocco.w,
      h: timbro.blocco.h,
      dati: timbro.blocco.dati.slice()
    }
    return this.incollaDaAppunti()
  }

  /** Copia l'area selezionata negli appunti interni. */
  copia(): boolean {
    const s = this.rettangoloSelezione()
    if (!s) {
      this.opzioni.onMessaggio('Prima seleziona un’area con lo strumento Selezione.')
      return false
    }
    this.appunti = copiaBlocco(this.sessione.scena, s.x0, s.y0, s.x1, s.y1)
    this.opzioni.onMessaggio(
      `Copiati ${this.appunti.w} x ${this.appunti.h} tile. Premi Ctrl+V per incollarli.`
    )
    return true
  }

  /** Prepara l'anteprima di incolla che segue il mouse. */
  incollaDaAppunti(): boolean {
    if (!this.appunti) {
      this.opzioni.onMessaggio('Non c’è nulla da incollare: prima copia con Ctrl+C.')
      return false
    }
    const s = this.rettangoloSelezione()
    this.incolla = {
      blocco: this.appunti,
      x: s ? s.x0 : 0,
      y: s ? s.y0 : 0
    }
    this.limitaIncolla()
    this.strumento = 'selezione'
    this.opzioni.onMessaggio(
      'Muovi il mouse e clicca per posare quello che hai copiato. Esc annulla.'
    )
    this.opzioni.onCambia()
    this.richiediDisegno()
    return true
  }

  /**
   * Tiene l'anteprima di incolla dentro la scena: cliccando vicino al bordo
   * il pezzo si sposta quanto basta invece di finire fuori e sparire.
   */
  private limitaIncolla(): void {
    if (!this.incolla) return
    const maxX = Math.max(0, this.sessione.scena.colonne - this.incolla.blocco.w)
    const maxY = Math.max(0, this.sessione.scena.righe - this.incolla.blocco.h)
    this.incolla.x = Math.min(Math.max(0, this.incolla.x), maxX)
    this.incolla.y = Math.min(Math.max(0, this.incolla.y), maxY)
  }

  private posaIncolla(): void {
    if (!this.incolla) return
    this.limitaIncolla()
    const { blocco, x, y } = this.incolla
    this.sessione.iniziaModifica()
    incollaBlocco(this.sessione.scena, blocco, x, y)
    this.selezione = { x0: x, y0: y, x1: x + blocco.w - 1, y1: y + blocco.h - 1 }
    this.incolla = null
    // L'oggetto che accompagna il blocco entra nella stessa fotografia per
    // l'annulla: chi chiama lo aggiunge qui, prima della fine della modifica.
    const avviso = this.alPosare
    this.alPosare = null
    if (avviso) avviso(x, y)
    this.sessione.fineModifica()
    this.richiediDisegno()
  }

  annullaIncolla(): boolean {
    if (!this.incolla) return false
    this.incolla = null
    this.alPosare = null
    this.selezione = null
    this.richiediDisegno()
    this.opzioni.onMessaggio('Incolla annullato.')
    return true
  }

  /** Cancella i tile dell'area selezionata. */
  svuotaSelezione(): boolean {
    const s = this.rettangoloSelezione()
    if (!s) return false
    this.sessione.iniziaModifica()
    svuotaBlocco(this.sessione.scena, s.x0, s.y0, s.x1, s.y1)
    this.sessione.fineModifica()
    this.richiediDisegno()
    return true
  }

  deseleziona(): void {
    this.selezione = null
    this.oggettoSelezionatoId = null
    this.richiediDisegno()
    this.opzioni.onCambia()
  }

  /** Scrive "x 34 y 12 px - tile 4, 1" per la barra in basso. */
  private descriviPosizione(p: Punto): string {
    const x = Math.round(this.aMondoX(p.x))
    const y = Math.round(this.aMondoY(p.y))
    const tx = Math.floor(x / LATO_TILE)
    const ty = Math.floor(y / LATO_TILE)
    const dentro =
      x >= 0 &&
      y >= 0 &&
      x < this.sessione.scena.colonne * LATO_TILE &&
      y < this.sessione.scena.righe * LATO_TILE
    return dentro ? `x ${x} y ${y} px - tile ${tx}, ${ty}` : `x ${x} y ${y} px`
  }
}
