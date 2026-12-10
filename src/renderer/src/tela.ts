// La tela: dove vedi e disegni la scena.
// Si occupa di tre cose: trasformare i numeri in pixel, capire cosa stai
// facendo con il mouse, e ridisegnare tutto.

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
  type Tileset
} from '../../shared/doc'
import { canvasDaTileset } from './immagini'
import type { Sessione } from './sessione'

export type Strumento = 'pennello' | 'gomma' | 'riempi' | 'selezione'

/** Spessore della striscia dei righelli, in pixel dello schermo. */
export const MARGINE_RIGHELLO = 20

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
  fondo: '#06141c',
  carta: '#e0f8cf',
  ombra: 'rgba(0, 0, 0, 0.45)',
  griglia: 'rgba(7, 24, 33, 0.16)',
  grigliaForte: 'rgba(7, 24, 33, 0.34)',
  pagina: 'rgba(7, 24, 33, 0.55)',
  selezione: '#ffd166',
  selezioneRiempi: 'rgba(255, 209, 102, 0.16)',
  righello: '#0b232b',
  righelloBordo: '#1b3f42',
  righelloTesto: '#8fbf9a',
  righelloTacca: '#2f6b5c'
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
  private vista = { x: 60, y: 60, zoom: 4 }

  strumento: Strumento = 'pennello'
  tileSelezionato = 0
  magnete = true
  griglia = true

  selezione: Selezione | null = null
  private appunti: BloccoTile | null = null
  /** Anteprima di incolla che segue il mouse, in coordinate tile. */
  private incolla: { blocco: BloccoTile; x: number; y: number } | null = null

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

  impostaZoom(valore: number): void {
    this.cambiaZoom(valore / this.vista.zoom)
  }

  /** Fa entrare tutta la scena nella finestra, centrata e con lo zoom giusto. */
  adattaAllaFinestra(): void {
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
    this.disegnaSelezione()
    this.disegnaAnteprimaIncolla()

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
      this.opzioni.onPosizione('\u2014')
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

  private tileDaPunto(p: Punto): Punto {
    return {
      x: Math.floor(this.aMondoX(p.x) / LATO_TILE),
      y: Math.floor(this.aMondoY(p.y) / LATO_TILE)
    }
  }

  private pointerDown(evento: PointerEvent): void {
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
    if (evento.button !== 0) return
    if (p.x < MARGINE_RIGHELLO || p.y < MARGINE_RIGHELLO) return

    // Se c'e' un'anteprima di incolla, il primo clic la posa.
    if (this.incolla) {
      this.posaIncolla()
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
      const cambiati = riempiArea(this.sessione.scena, t.x, t.y, this.tileSelezionato)
      this.opzioni.onMessaggio(cambiati > 0 ? `Riempite ${cambiati} caselle.` : 'Area gia\u0300 piena.')
      this.sessione.fineModifica()
      this.richiediDisegno()
      return
    }

    const valore = this.strumento === 'gomma' ? -1 : this.tileSelezionato
    lineaTile(this.sessione.scena, t.x, t.y, t.x, t.y, valore)
    this.trascinamento = { tipo: 'pennello', ultimo: t }
    this.richiediDisegno()
  }

  private pointerMove(evento: PointerEvent): void {
    const p = this.puntoDaEvento(evento)
    this.opzioni.onPosizione(this.descriviPosizione(p))

    if (this.incolla) {
      const t = this.tileDaPunto(p)
      this.incolla.x = t.x
      this.incolla.y = t.y
      this.richiediDisegno()
    }

    const trascinamento = this.trascinamento
    if (!trascinamento) return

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
      const valore = this.strumento === 'gomma' ? -1 : this.tileSelezionato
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
    }
  }

  private pointerUp(evento: PointerEvent): void {
    const trascinamento = this.trascinamento
    this.trascinamento = null
    if (this.spazioPremuto) this.tela.style.cursor = 'grab'
    else this.tela.style.cursor = ''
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
      // La selezione segue il contenuto spostato.
      if (this.incolla === null && this.selezione) {
        this.opzioni.onCambia()
      }
      return
    }

    void evento
  }

  private ruota(evento: WheelEvent): void {
    evento.preventDefault()
    const p = this.puntoDaEvento(evento)
    const fattore = evento.deltaY < 0 ? 1.15 : 1 / 1.15
    this.cambiaZoom(fattore, p)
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

  /** Copia l'area selezionata negli appunti interni. */
  copia(): boolean {
    const s = this.rettangoloSelezione()
    if (!s) {
      this.opzioni.onMessaggio('Prima seleziona un\u2019area con lo strumento Selezione.')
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
      this.opzioni.onMessaggio('Non c\u2019e\u0300 nulla da incollare: prima copia con Ctrl+C.')
      return false
    }
    const s = this.rettangoloSelezione()
    this.incolla = {
      blocco: this.appunti,
      x: s ? s.x0 : 0,
      y: s ? s.y0 : 0
    }
    this.strumento = 'selezione'
    this.opzioni.onMessaggio('Muovi il mouse e clicca per posare quello che hai copiato. Esc annulla.')
    this.opzioni.onCambia()
    this.richiediDisegno()
    return true
  }

  private posaIncolla(): void {
    if (!this.incolla) return
    const { blocco, x, y } = this.incolla
    this.sessione.iniziaModifica()
    incollaBlocco(this.sessione.scena, blocco, x, y)
    this.selezione = { x0: x, y0: y, x1: x + blocco.w - 1, y1: y + blocco.h - 1 }
    this.incolla = null
    this.sessione.fineModifica()
    this.richiediDisegno()
  }

  annullaIncolla(): boolean {
    if (!this.incolla) return false
    this.incolla = null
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
    this.richiediDisegno()
  }

  /** Scrive "x 34 y 12 px - tile 4, 1" per la barra in basso. */
  private descriviPosizione(p: Punto): string {
    const x = Math.round(this.aMondoX(p.x))
    const y = Math.round(this.aMondoY(p.y))
    const tx = Math.floor(x / LATO_TILE)
    const ty = Math.floor(y / LATO_TILE)
    const dentro =
      x >= 0 && y >= 0 && x < this.sessione.scena.colonne * LATO_TILE && y < this.sessione.scena.righe * LATO_TILE
    return dentro ? `x ${x} y ${y} px - tile ${tx}, ${ty}` : `x ${x} y ${y} px`
  }
}

/** Esportata per i test: la formula di posizionamento dei tile sullo schermo. */
export function posizioneTile(
  cx: number,
  cy: number,
  vista: { x: number; y: number; zoom: number }
): { x: number; y: number } {
  return { x: vista.x + cx * LATO_TILE * vista.zoom, y: vista.y + cy * LATO_TILE * vista.zoom }
}
