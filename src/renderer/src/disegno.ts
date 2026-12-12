// La modalita' "Asset": un piccolo editor di pixel per disegnare sprite,
// tile e piccoli sfondi con i soli quattro colori del Game Boy.
//
// Come la tela della scena, questo file si occupa solo di mostrare e di
// raccogliere i gesti del mouse: le regole del disegno stanno in
// src/shared/pixel.ts e si possono provare da sole.

import { t } from '../../shared/i18n'
import { rgbTavolozza, TAVOLOZZA_BASE, type Tavolozza } from '../../shared/tavolozze'
import {
  contorno,
  contaColori,
  TRASPARENTE,
  copiaDisegno,
  creaDisegno,
  dentroDisegno,
  inverti,
  leggiPixel,
  mettiPixel,
  pixelRgba,
  ridimensionaDisegno,
  riempi,
  specchia,
  type Disegno
} from '../../shared/pixel'
import { pngDaPixels } from './immagini'

export type StrumentoDisegno = 'pennello' | 'gomma' | 'riempi' | 'contagocce'

export interface OpzioniEditorDisegno {
  onMessaggio: (testo: string) => void
  onCambia: () => void
}

const COLORI_SFONDO = '#0b1f28'
const COLORI_RIGA = 'rgba(0, 0, 0, 0.25)'
const COLORI_TILE = 'rgba(7, 24, 33, 0.6)'
const COLORI_BORDO = '#86c06c'
/** Quante mosse si possono annullare. */
const MASSIMO_CRONOLOGIA = 200

export class EditorDisegno {
  // Le tele degli asset nascono trasparenti: il vuoto attorno si vede a scacchi.
  disegno: Disegno = creaDisegno(16, 16, TRASPARENTE)
  /** I colori con cui si disegna: si possono cambiare dal pannello. */
  tavolozza: Tavolozza = TAVOLOZZA_BASE
  colore = 1
  strumento: StrumentoDisegno = 'pennello'
  griglia = true

  private zoom = 18
  private panX = 0
  private panY = 0
  private larghezza = 1
  private altezza = 1
  private densita = 1

  private disegnando = false
  private trascinando = false
  private spazioPremuto = false
  private partenzaTrascinamento = { x: 0, y: 0, panX: 0, panY: 0 }
  private passato: Disegno[] = []
  private futuro: Disegno[] = []

  private richiesta = 0
  private readonly tela: HTMLCanvasElement
  private readonly ctx: CanvasRenderingContext2D
  private readonly contenitore: HTMLElement

  constructor(private readonly opzioni: OpzioniEditorDisegno, tela: HTMLCanvasElement) {
    this.tela = tela
    const ctx = tela.getContext('2d')
    if (!ctx) throw new Error(t('Canvas non disegnabile'))
    this.ctx = ctx
    const contenitore = tela.parentElement
    if (!contenitore) throw new Error(t('Area del disegno non trovata'))
    this.contenitore = contenitore
    this.collegaEventi()
    this.adatta()
  }

  // ------------------------------ Stato ------------------------------

  /** Vero se c'e' qualcosa da annullare. */
  get puoAnnullare(): boolean {
    return this.passato.length > 0
  }

  /** Vero se c'e' qualcosa da ripetere. */
  get puoRipetere(): boolean {
    return this.futuro.length > 0
  }

  /** Le percentuali di zoom, per mostrarle nel fondo della finestra. */
  get percentualeZoom(): number {
    return Math.round(this.zoom * 100)
  }

  /** Riepilogo in parole semplici: dimensioni e quanti pixel per colore. */
  get riepilogo(): string {
    const conteggi = contaColori(this.disegno)
    const nomi = [
      t('scurissimo'),
      t('scuro'),
      t('chiaro'),
      t('chiarissimo'),
      t('trasparenti')
    ]
    const parti = conteggi.map((n, i) => `${nomi[i]} ${n}`).join(' · ')
    return t('{colonne} x {righe} pixel · {parti}', {
      colonne: this.disegno.colonne,
      righe: this.disegno.righe,
      parti
    })
  }

  /** Vero se il disegno si puo' usare come tileset (lati multipli di 8). */
  get adattoComeTileset(): boolean {
    return this.disegno.colonne % 8 === 0 && this.disegno.righe % 8 === 0
  }

  // ------------------------------ Messe a punto ------------------------------

  impostaStrumento(strumento: StrumentoDisegno): void {
    this.strumento = strumento
    this.opzioni.onCambia()
  }

  impostaColore(colore: number): void {
    this.colore = Math.max(0, Math.min(TRASPARENTE, colore))
    this.opzioni.onCambia()
  }

  impostaSpazio(premuto: boolean): void {
    this.spazioPremuto = premuto
    this.tela.style.cursor = premuto ? 'grab' : ''
  }

  /** Rimpiazza il disegno (per esempio aprendo un asset della libreria). */
  impostaDisegno(d: Disegno): void {
    this.registraMossa()
    this.disegno = copiaDisegno(d)
    this.adatta()
    this.opzioni.onCambia()
  }

  /** Cambia le dimensioni senza perdere quello che c'e' gia'. */
  cambiaDimensioni(colonne: number, righe: number): void {
    this.registraMossa()
    // La parte che si aggiunge nasce trasparente, come il foglio nuovo.
    this.disegno = ridimensionaDisegno(this.disegno, colonne, righe, TRASPARENTE)
    this.adatta()
    this.opzioni.onCambia()
    this.opzioni.onMessaggio(`Disegno portato a ${this.disegno.colonne} x ${this.disegno.righe} pixel.`)
  }

  // ------------------------------ Azioni ------------------------------

  specchiaDisegno(): void {
    this.registraMossa()
    specchia(this.disegno, 'orizzontale')
    this.richiediDisegno()
    this.opzioni.onCambia()
  }

  invertiColori(): void {
    this.registraMossa()
    inverti(this.disegno)
    this.richiediDisegno()
    this.opzioni.onCambia()
  }

  /**
   * Aggiunge un contorno attorno alla figura. Lo sfondo e' il colore piu'
   * chiaro, che e' quello con cui nascono i disegni nuovi.
   */
  aggiungiContorno(): void {
    this.registraMossa()
    const quanti = contorno(this.disegno, 0, 3)
    this.richiediDisegno()
    this.opzioni.onCambia()
    this.opzioni.onMessaggio(
      quanti > 0
        ? t('Contorno aggiunto su {n} pixel.', { n: quanti })
        : t(
            'Non c’è niente da contornare: il disegno è tutto del colore di sfondo.'
          )
    )
  }

  /** Svuota tutto: di partenza il disegno resta con lo sfondo trasparente. */
  svuota(colore = TRASPARENTE): void {
    this.registraMossa()
    this.disegno = creaDisegno(this.disegno.colonne, this.disegno.righe, colore)
    this.richiediDisegno()
    this.opzioni.onCambia()
  }

  /**
   * Rende trasparente lo sfondo del disegno: parte dai bordi e buca solo la
   * regione collegata, quindi i colori chiari dentro la figura restano.
   * Restituisce quanti pixel ha reso trasparenti.
   */
  sfondoTrasparente(): number {
    const { colonne, righe } = this.disegno
    const partenza = leggiPixel(this.disegno, 0, 0)
    if (partenza === -1 || partenza === TRASPARENTE) return 0

    this.registraMossa()
    const visti = new Set<number>()
    const coda: Array<[number, number]> = []
    const spingi = (x: number, y: number): void => {
      if (x < 0 || y < 0 || x >= colonne || y >= righe) return
      const chiave = y * colonne + x
      if (visti.has(chiave)) return
      if (leggiPixel(this.disegno, x, y) !== partenza) return
      visti.add(chiave)
      coda.push([x, y])
    }
    for (let x = 0; x < colonne; x++) {
      spingi(x, 0)
      spingi(x, righe - 1)
    }
    for (let y = 0; y < righe; y++) {
      spingi(0, y)
      spingi(colonne - 1, y)
    }
    while (coda.length > 0) {
      const [x, y] = coda.pop() as [number, number]
      this.disegno.pixel[y * colonne + x] = TRASPARENTE
      spingi(x - 1, y)
      spingi(x + 1, y)
      spingi(x, y - 1)
      spingi(x, y + 1)
    }

    this.richiediDisegno()
    this.opzioni.onCambia()
    return visti.size
  }

  /** Quanti pixel sono un buco: serve prima di usare il disegno come tileset. */
  contaTrasparenti(): number {
    return this.disegno.pixel.filter((valore) => valore === TRASPARENTE).length
  }

  /** Chiude i buchi con il colore piu' chiaro (uno sfondo non ha trasparenza). */
  chiudiTrasparenti(): void {
    for (let i = 0; i < this.disegno.pixel.length; i++) {
      if (this.disegno.pixel[i] === TRASPARENTE) this.disegno.pixel[i] = 3
    }
    this.richiediDisegno()
    this.opzioni.onCambia()
  }

  annulla(): void {
    const precedente = this.passato.pop()
    if (!precedente) return
    this.futuro.push(copiaDisegno(this.disegno))
    this.disegno = precedente
    this.richiediDisegno()
    this.opzioni.onCambia()
  }

  ripeti(): void {
    const successivo = this.futuro.pop()
    if (!successivo) return
    this.passato.push(copiaDisegno(this.disegno))
    this.disegno = successivo
    this.richiediDisegno()
    this.opzioni.onCambia()
  }

  /** Salva una fotografia del disegno, per poter tornare indietro. */
  private registraMossa(): void {
    this.passato.push(copiaDisegno(this.disegno))
    if (this.passato.length > MASSIMO_CRONOLOGIA) this.passato.shift()
    this.futuro = []
  }

  // ------------------------------ Immagine ------------------------------

  /** Il disegno in forma RGBA, pronta per diventare un PNG. */
  pixelRgba(): Uint8ClampedArray {
    return pixelRgba(this.disegno, rgbTavolozza(this.tavolozza))
  }

  /** Cambia i quattro colori del disegno (quelli già messi si ricolorano). */
  impostaTavolozza(tavolozza: Tavolozza): void {
    this.tavolozza = tavolozza
    this.richiediDisegno()
    this.opzioni.onCambia()
  }

  /** Il file PNG del disegno (i byte da scrivere sul disco). */
  async png(): Promise<Uint8Array> {
    return pngDaPixels(this.pixelRgba(), this.disegno.colonne, this.disegno.righe)
  }

  /** Il disegno come immagine pronta da mostrare dentro una pagina. */
  async dataUrl(): Promise<string> {
    const canvas = document.createElement('canvas')
    canvas.width = this.disegno.colonne
    canvas.height = this.disegno.righe
    const ctx = canvas.getContext('2d')
    if (!ctx) throw new Error(t('Canvas non disponibile'))
    const dati = new Uint8ClampedArray(this.pixelRgba())
    ctx.putImageData(new ImageData(dati, this.disegno.colonne, this.disegno.righe), 0, 0)
    return canvas.toDataURL('image/png')
  }

  /** Trasforma il disegno in un tileset (serve la misura multipla di 8). */
  tileset(): { larghezza: number; altezza: number; dati: Uint8ClampedArray } {
    return {
      larghezza: this.disegno.colonne,
      altezza: this.disegno.righe,
      dati: this.pixelRgba()
    }
  }

  // ------------------------------ Vista ------------------------------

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

  /** Fa entrare tutto il disegno nella finestra, con lo zoom piu' comodo. */
  adatta(): void {
    this.aggiornaDimensioni()
    const disponibileX = Math.max(40, this.larghezza - 64)
    const disponibileY = Math.max(40, this.altezza - 64)
    const z = Math.min(disponibileX / this.disegno.colonne, disponibileY / this.disegno.righe)
    this.zoom = Math.max(1, Math.floor(z))
    this.panX = (this.larghezza - this.disegno.colonne * this.zoom) / 2
    this.panY = (this.altezza - this.disegno.righe * this.zoom) / 2
    this.richiediDisegno()
    this.opzioni.onCambia()
  }

  cambiaZoom(fattore: number, centro?: { x: number; y: number }): void {
    const c = centro ?? { x: this.larghezza / 2, y: this.altezza / 2 }
    const mondoX = (c.x - this.panX) / this.zoom
    const mondoY = (c.y - this.panY) / this.zoom
    const nuovo = Math.min(48, Math.max(1, this.zoom * fattore))
    if (Math.abs(nuovo - this.zoom) < 0.0001) return
    this.zoom = nuovo
    this.panX = c.x - mondoX * nuovo
    this.panY = c.y - mondoY * nuovo
    this.richiediDisegno()
    this.opzioni.onCambia()
  }

  richiediDisegno(): void {
    if (this.richiesta) return
    this.richiesta = requestAnimationFrame(() => {
      this.richiesta = 0
      this.disegna()
    })
  }

  // ------------------------------ Disegno ------------------------------

  disegna(): void {
    this.aggiornaDimensioni()
    const { ctx } = this
    ctx.setTransform(this.densita, 0, 0, this.densita, 0, 0)
    ctx.imageSmoothingEnabled = false

    ctx.fillStyle = COLORI_SFONDO
    ctx.fillRect(0, 0, this.larghezza, this.altezza)

    const { colonne, righe, pixel } = this.disegno
    const lato = this.zoom

    // I pixel del disegno, uno per uno.
    for (let y = 0; y < righe; y++) {
      for (let x = 0; x < colonne; x++) {
        const valore = pixel[y * colonne + x]
        if (valore === TRASPARENTE) {
          // Scacchiera: cosi' si capisce che li' non c'e' colore.
          ctx.fillStyle = (x + y) % 2 === 0 ? '#2a2f35' : '#1f2328'
        } else {
          const colore = rgbTavolozza(this.tavolozza)[valore]
          ctx.fillStyle = `rgb(${colore[0]},${colore[1]},${colore[2]})`
        }
        ctx.fillRect(this.panX + x * lato, this.panY + y * lato, lato, lato)
      }
    }

    // Griglia dei singoli pixel, solo quando si vede abbastanza ingrandita.
    if (this.griglia && this.zoom >= 6) {
      ctx.strokeStyle = COLORI_RIGA
      ctx.lineWidth = 1
      ctx.beginPath()
      for (let x = 0; x <= colonne; x++) {
        const px = Math.round(this.panX + x * lato) + 0.5
        ctx.moveTo(px, this.panY)
        ctx.lineTo(px, this.panY + righe * lato)
      }
      for (let y = 0; y <= righe; y++) {
        const py = Math.round(this.panY + y * lato) + 0.5
        ctx.moveTo(this.panX, py)
        ctx.lineTo(this.panX + colonne * lato, py)
      }
      ctx.stroke()
    }

    // Linee più marcate ogni 8 pixel: e' la griglia dei tile del Game Boy.
    ctx.strokeStyle = COLORI_TILE
    ctx.lineWidth = 1
    ctx.beginPath()
    for (let x = 0; x <= colonne; x += 8) {
      const px = Math.round(this.panX + x * lato) + 0.5
      ctx.moveTo(px, this.panY)
      ctx.lineTo(px, this.panY + righe * lato)
    }
    for (let y = 0; y <= righe; y += 8) {
      const py = Math.round(this.panY + y * lato) + 0.5
      ctx.moveTo(this.panX, py)
      ctx.lineTo(this.panX + colonne * lato, py)
    }
    ctx.stroke()

    // Cornice del disegno.
    ctx.strokeStyle = COLORI_BORDO
    ctx.lineWidth = 1
    ctx.strokeRect(
      Math.round(this.panX) + 0.5,
      Math.round(this.panY) + 0.5,
      colonne * lato - 1,
      righe * lato - 1
    )
  }

  // ------------------------------ Mouse ------------------------------

  private puntoDaEvento(evento: { clientX: number; clientY: number }): { x: number; y: number } {
    const rect = this.tela.getBoundingClientRect()
    return { x: evento.clientX - rect.left, y: evento.clientY - rect.top }
  }

  private pixelDaPunto(p: { x: number; y: number }): { x: number; y: number } {
    return {
      x: Math.floor((p.x - this.panX) / this.zoom),
      y: Math.floor((p.y - this.panY) / this.zoom)
    }
  }

  private collegaEventi(): void {
    this.tela.addEventListener('pointerdown', (e) => this.pointerDown(e))
    this.tela.addEventListener('pointermove', (e) => this.pointerMove(e))
    this.tela.addEventListener('pointerup', (e) => this.pointerUp(e))
    this.tela.addEventListener('pointercancel', (e) => this.pointerUp(e))
    this.tela.addEventListener('wheel', (e) => this.ruota(e), { passive: false })
    this.tela.addEventListener('contextmenu', (e) => e.preventDefault())
    window.addEventListener('resize', () => this.richiediDisegno())
    if (typeof ResizeObserver !== 'undefined') {
      new ResizeObserver(() => this.richiediDisegno()).observe(this.contenitore)
    }
  }

  private pointerDown(evento: PointerEvent): void {
    this.tela.setPointerCapture(evento.pointerId)
    const p = this.puntoDaEvento(evento)

    if (this.spazioPremuto || evento.button === 1) {
      this.trascinando = true
      this.partenzaTrascinamento = { x: p.x, y: p.y, panX: this.panX, panY: this.panY }
      this.tela.style.cursor = 'grabbing'
      return
    }
    if (evento.button !== 0) return

    this.disegnando = true
    this.registraMossa()
    this.applica(p)
  }

  private pointerMove(evento: PointerEvent): void {
    const p = this.puntoDaEvento(evento)
    if (this.trascinando) {
      this.panX = this.partenzaTrascinamento.panX + (p.x - this.partenzaTrascinamento.x)
      this.panY = this.partenzaTrascinamento.panY + (p.y - this.partenzaTrascinamento.y)
      this.richiediDisegno()
      return
    }
    if (!this.disegnando) return
    this.applica(p)
  }

  private pointerUp(evento: PointerEvent): void {
    this.disegnando = false
    this.trascinando = false
    this.tela.style.cursor = this.spazioPremuto ? 'grab' : ''
    if (this.tela.hasPointerCapture(evento.pointerId)) this.tela.releasePointerCapture(evento.pointerId)
    this.opzioni.onCambia()
  }

  /** Esegue lo strumento scelto nel punto indicato. */
  private applica(p: { x: number; y: number }): void {
    const pixel = this.pixelDaPunto(p)
    if (!dentroDisegno(this.disegno, pixel.x, pixel.y)) return

    switch (this.strumento) {
      case 'contagocce': {
        const colore = leggiPixel(this.disegno, pixel.x, pixel.y)
        if (colore >= 0) {
          this.colore = colore
          this.opzioni.onCambia()
          this.opzioni.onMessaggio(`Preso il colore numero ${colore + 1}.`)
        }
        return
      }
      case 'riempi': {
        const quanti = riempi(this.disegno, pixel.x, pixel.y, this.colore)
        if (quanti > 0) this.richiediDisegno()
        return
      }
      case 'gomma': {
        // La gomma buca: sugli asset il buco resta trasparente anche nel PNG.
        if (mettiPixel(this.disegno, pixel.x, pixel.y, TRASPARENTE)) this.richiediDisegno()
        return
      }
      default: {
        if (mettiPixel(this.disegno, pixel.x, pixel.y, this.colore)) this.richiediDisegno()
      }
    }
  }

  private ruota(evento: WheelEvent): void {
    evento.preventDefault()
    const p = this.puntoDaEvento(evento)
    this.cambiaZoom(evento.deltaY < 0 ? 1.15 : 1 / 1.15, p)
  }
}
