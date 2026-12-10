// Collaudo automatico dell'interfaccia vera.
// Avvia l'app, la comanda come farebbe una persona (clic, tasti, rotellina),
// controlla i risultati e salva degli screenshot in /tmp/scena-gbc-prove.
//
// Uso:  node test/e2e.mjs
// Non tocca i tuoi progetti: usa una cartella dati temporanea.

import { spawn } from 'node:child_process'
import { mkdtempSync, mkdirSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { setTimeout as attendi } from 'node:timers/promises'

const RADICE = new URL('..', import.meta.url).pathname
const CARTELLA_PROVE = '/tmp/scena-gbc-prove'
const PORTA = 9333

mkdirSync(CARTELLA_PROVE, { recursive: true })
const datiUtente = mkdtempSync(join(tmpdir(), 'scena-gbc-prova-'))

// ------------------------------ Collegamento all'app ------------------------------

class App {
  constructor(processo) {
    this.processo = processo
    this.id = 0
    this.inAttesa = new Map()
    this.errori = []
    this.log = []
  }

  static async avvia() {
    const processo = spawn(
      join(RADICE, 'node_modules/electron/dist/electron'),
      [RADICE, `--remote-debugging-port=${PORTA}`, `--user-data-dir=${datiUtente}`],
      { stdio: ['ignore', 'pipe', 'pipe'], env: { ...process.env } }
    )
    const app = new App(processo)
    processo.stdout.on('data', (d) => app.log.push(String(d)))
    processo.stderr.on('data', (d) => app.log.push(String(d)))

    // Aspetta che il ponte di debug risponda.
    let pagine = null
    for (let tentativo = 0; tentativo < 60; tentativo++) {
      await attendi(500)
      try {
        const risposta = await fetch(`http://127.0.0.1:${PORTA}/json/list`)
        pagine = await risposta.json()
        if (pagine.some((p) => p.type === 'page')) break
      } catch {
        // l'app sta ancora partendo
      }
    }
    if (!pagine) throw new Error('L\u2019app non si e\u0300 avviata')

    const pagina = pagine.find((p) => p.type === 'page')
    await app.collega(pagina.webSocketDebuggerUrl)
    await app.invia('Runtime.enable')
    await app.invia('Page.enable')
    await app.invia('Log.enable')
    await attendi(1200)
    return app
  }

  collega(url) {
    return new Promise((risolvi, rifiuta) => {
      const ws = new WebSocket(url)
      this.ws = ws
      ws.onopen = () => risolvi()
      ws.onerror = (e) => rifiuta(new Error(`WebSocket: ${e.message ?? 'errore'}`))
      ws.onmessage = (messaggio) => {
        const dati = JSON.parse(String(messaggio.data))
        if (dati.id !== undefined && this.inAttesa.has(dati.id)) {
          const { risolvi: r, rifiuta: j } = this.inAttesa.get(dati.id)
          this.inAttesa.delete(dati.id)
          if (dati.error) j(new Error(JSON.stringify(dati.error)))
          else r(dati.result)
          return
        }
        if (dati.method === 'Runtime.exceptionThrown') {
          this.errori.push(dati.params.exceptionDetails?.exception?.description ?? 'eccezione')
        }
        if (dati.method === 'Log.entryAdded' && dati.params.entry.level === 'error') {
          this.errori.push(dati.params.entry.text)
        }
      }
    })
  }

  invia(method, params = {}) {
    const id = ++this.id
    return new Promise((risolvi, rifiuta) => {
      this.inAttesa.set(id, { risolvi, rifiuta })
      this.ws.send(JSON.stringify({ id, method, params }))
      setTimeout(() => {
        if (this.inAttesa.has(id)) {
          this.inAttesa.delete(id)
          rifiuta(new Error(`Nessuna risposta a ${method}`))
        }
      }, 15000)
    })
  }

  /** Esegue codice dentro l'app e restituisce il risultato. */
  async valuta(espressione) {
    const risultato = await this.invia('Runtime.evaluate', {
      expression: `(async () => { ${espressione} })()`,
      awaitPromise: true,
      returnByValue: true
    })
    if (risultato.exceptionDetails) {
      throw new Error(
        `Errore dentro l'app: ${risultato.exceptionDetails.exception?.description ?? 'sconosciuto'}`
      )
    }
    return risultato.result?.value
  }

  /** Posizione sullo schermo del centro di un elemento (o di un punto). */
  async posizione(selettore, frazioneX = 0.5, frazioneY = 0.5) {
    return this.valuta(`
      const el = document.querySelector(${JSON.stringify(selettore)});
      if (!el) throw new Error('Elemento non trovato: ' + ${JSON.stringify(selettore)});
      const r = el.getBoundingClientRect();
      return { x: r.left + r.width * ${frazioneX}, y: r.top + r.height * ${frazioneY},
               w: r.width, h: r.height };
    `)
  }

  async mouse(tipo, x, y, extra = {}) {
    await this.invia('Input.dispatchMouseEvent', {
      type: tipo,
      x,
      y,
      button: extra.button ?? (tipo === 'mouseMoved' ? 'none' : 'left'),
      buttons: extra.buttons ?? (tipo === 'mouseMoved' ? 0 : 1),
      clickCount: extra.clickCount ?? (tipo === 'mouseMoved' ? 0 : 1),
      deltaX: extra.deltaX,
      deltaY: extra.deltaY,
      modifiers: extra.modifiers ?? 0
    })
  }

  /** Clic completo (premi e rilascia) in coordinate schermo. */
  async clic(x, y, extra = {}) {
    await this.mouse('mousePressed', x, y, extra)
    await attendi(30)
    await this.mouse('mouseReleased', x, y, { ...extra, buttons: 0 })
    await attendi(120)
  }

  /** Trascina da un punto all'altro, passando per passi intermedi. */
  async trascina(da, a, passi = 12) {
    await this.mouse('mousePressed', da.x, da.y)
    for (let i = 1; i <= passi; i++) {
      const x = da.x + ((a.x - da.x) * i) / passi
      const y = da.y + ((a.y - da.y) * i) / passi
      await this.mouse('mouseMoved', x, y, { buttons: 1 })
      await attendi(16)
    }
    await this.mouse('mouseReleased', a.x, a.y, { buttons: 0 })
    await attendi(120)
  }

  async tasto(key, extra = {}) {
    const code = extra.code ?? key
    await this.invia('Input.dispatchKeyEvent', {
      type: 'keyDown',
      key,
      code,
      windowsVirtualKeyCode: extra.vk,
      modifiers: extra.modifiers ?? 0,
      text: extra.text
    })
    if (extra.text) {
      await this.invia('Input.dispatchKeyEvent', {
        type: 'char',
        key,
        code,
        text: extra.text,
        modifiers: extra.modifiers ?? 0
      })
    }
    await this.invia('Input.dispatchKeyEvent', {
      type: 'keyUp',
      key,
      code,
      windowsVirtualKeyCode: extra.vk,
      modifiers: extra.modifiers ?? 0
    })
    await attendi(120)
  }

  async rotella(x, y, deltaY) {
    await this.invia('Input.dispatchMouseEvent', {
      type: 'mouseWheel',
      x,
      y,
      deltaX: 0,
      deltaY,
      button: 'none',
      buttons: 0
    })
    await attendi(150)
  }

  /** Clic su un elemento della pagina, per selettore CSS. */
  async clicSu(selettore) {
    const p = await this.posizione(selettore)
    await this.clic(p.x, p.y)
    return p
  }

  async screenshot(nome) {
    const { data } = await this.invia('Page.captureScreenshot', { format: 'png' })
    const percorso = join(CARTELLA_PROVE, `${nome}.png`)
    writeFileSync(percorso, Buffer.from(data, 'base64'))
    return percorso
  }

  async chiudi() {
    try {
      await this.invia('Browser.close')
    } catch {
      // puo' gia' essere chiusa
    }
    await attendi(400)
    this.processo.kill('SIGTERM')
    await attendi(600)
    if (!this.processo.killed) this.processo.kill('SIGKILL')
  }
}

// ------------------------------ Verifiche ------------------------------

const risultati = []
function verifica(nome, condizione, dettaglio = '') {
  const esito = Boolean(condizione)
  risultati.push({ nome, esito, dettaglio })
  const segno = esito ? 'OK  ' : 'FAIL'
  console.log(`${segno} ${nome}${dettaglio ? `  (${dettaglio})` : ''}`)
}

async function main() {
  console.log('Avvio dell\u2019app…')
  const app = await App.avvia()

  try {
    // ---------- 1. L'app si apre e disegna ----------
    const info = await app.valuta(`
      const s = window.__scenaGbc.sessione;
      return {
        colonne: s.scena.colonne,
        righe: s.scena.righe,
        tilePieni: s.scena.tile.filter(t => t >= 0).length,
        tileset: s.tileset ? s.tileset.larghezza + 'x' + s.tileset.altezza : null,
        strumento: window.__scenaGbc.tela.strumento,
        zoom: window.__scenaGbc.tela.percentualeZoom
      };
    `)
    verifica('La finestra si apre e la scena predefinita e\u0300 20x18 tile', info.colonne === 20 && info.righe === 18, JSON.stringify(info))
    verifica('Il tileset di esempio e\u0300 caricato', info.tileset === '64x16', info.tileset)
    verifica('La scena di benvenuto ha del disegno', info.tilePieni > 300, `${info.tilePieni} tile`)
    verifica('Nessun errore JavaScript all\u2019avvio', app.errori.length === 0, app.errori[0] ?? '')
    await app.screenshot('fase1-01-avvio')

    // ---------- 2. Pennello ----------
    const area = await app.posizione('#tela')
    const origine = await app.valuta(`
      const t = window.__scenaGbc.tela;
      return { px: t.vista.x, py: t.vista.y, zoom: t.vista.zoom, mx: ${area.x - area.w / 2}, my: ${area.y - area.h / 2} };
    `)
    // Punto in alto a sinistra della scena, in coordinate schermo.
    const punto = (tx, ty) => ({
      x: origine.mx + origine.px + tx * 8 * origine.zoom + 4 * origine.zoom,
      y: origine.my + origine.py + ty * 8 * origine.zoom + 4 * origine.zoom
    })

    await app.valuta('window.__scenaGbc.tela.tileSelezionato = 3;')
    const p1 = punto(1, 1)
    await app.clic(p1.x, p1.y)
    const dopoPennello = await app.valuta(`
      const s = window.__scenaGbc.sessione;
      return { tile: s.scena.tile[1 * s.scena.colonne + 1], cronologia: s.cronologia.passi };
    `)
    verifica('Il pennello colora il tile cliccato', dopoPennello.tile === 3, `tile=${dopoPennello.tile}`)
    verifica('La modifica entra nella cronologia', dopoPennello.cronologia === 1, `passi=${dopoPennello.cronologia}`)

    // Trascinamento: deve colorare una linea continua senza buchi.
    await app.trascina(punto(2, 1), punto(9, 1))
    const linea = await app.valuta(`
      const s = window.__scenaGbc.sessione;
      let pieni = 0;
      for (let x = 2; x <= 9; x++) if (s.scena.tile[1 * s.scena.colonne + x] >= 0) pieni++;
      return pieni;
    `)
    verifica('Trascinando col pennello la linea non ha buchi', linea === 8, `${linea}/8 tile`)

    const tuttiUguali = await app.valuta(`
      const s = window.__scenaGbc.sessione;
      let giusti = 0;
      for (let x = 2; x <= 9; x++) if (s.scena.tile[1 * s.scena.colonne + x] === 3) giusti++;
      return giusti;
    `)
    verifica('Tutti i tile trascinati sono quello scelto', tuttiUguali === 8, `${tuttiUguali}/8`)

    // ---------- 3. Gomma ----------
    await app.clicSu('[data-strumento="gomma"]')
    await app.clic(p1.x, p1.y)
    const dopoGomma = await app.valuta(`
      const s = window.__scenaGbc.sessione;
      return s.scena.tile[1 * s.scena.colonne + 1];
    `)
    verifica('La gomma svuota il tile', dopoGomma === -1, `tile=${dopoGomma}`)

    // ---------- 4. Annulla e ripeti ----------
    await app.clicSu('#annulla')
    const dopoAnnulla = await app.valuta(`
      const s = window.__scenaGbc.sessione;
      return s.scena.tile[1 * s.scena.colonne + 1];
    `)
    verifica('Annulla riporta indietro la modifica', dopoAnnulla >= 0, `tile=${dopoAnnulla}`)

    await app.clicSu('#ripeti')
    const dopoRipeti = await app.valuta(`
      const s = window.__scenaGbc.sessione;
      return s.scena.tile[1 * s.scena.colonne + 1];
    `)
    verifica('Ripeti rifa\u0300 la modifica', dopoRipeti === -1, `tile=${dopoRipeti}`)

    // ---------- 5. Riempimento ----------
    await app.clicSu('[data-strumento="riempi"]')
    await app.clic(punto(4, 14).x, punto(4, 14).y)
    const dopoRiempi = await app.valuta(`
      const s = window.__scenaGbc.sessione;
      const uguali = s.scena.tile.filter(t => t === s.scena.tile[14 * s.scena.colonne + 4]).length;
      return { valore: s.scena.tile[14 * s.scena.colonne + 4], uguali };
    `)
    verifica('Il riempi area colora una zona intera', dopoRiempi.uguali > 40, `${dopoRiempi.uguali} tile uguali`)

    // ---------- 6. Zoom con la rotellina ----------
    const zoomPrima = await app.valuta('return window.__scenaGbc.tela.percentualeZoom;')
    await app.rotella(punto(5, 5).x, punto(5, 5).y, -120)
    const zoomDopo = await app.valuta('return window.__scenaGbc.tela.percentualeZoom;')
    verifica('La rotellina ingrandisce', zoomDopo > zoomPrima, `${zoomPrima}% -> ${zoomDopo}%`)
    await app.rotella(punto(5, 5).x, punto(5, 5).y, 120)
    const zoomTornato = await app.valuta('return window.__scenaGbc.tela.percentualeZoom;')
    verifica('La rotellina rimpicciolisce', zoomTornato < zoomDopo, `${zoomDopo}% -> ${zoomTornato}%`)

    // ---------- 7. Spazio + trascina (sposta la vista) ----------
    const vistaPrima = await app.valuta(
      'const t = window.__scenaGbc.tela; return { x: t.vista.x, y: t.vista.y };'
    )
    // Spazio deve restare premuto per tutto il trascinamento.
    await app.invia('Input.dispatchKeyEvent', {
      type: 'keyDown',
      key: ' ',
      code: 'Space',
      windowsVirtualKeyCode: 32
    })
    await attendi(120)
    const spazioAttivo = await app.valuta('return window.__scenaGbc.tela.spazioPremuto;')
    verifica('Il tasto Spazio attiva la modalita\u0300 sposta vista', spazioAttivo === true)
    await app.trascina(punto(5, 5), { x: punto(5, 5).x + 70, y: punto(5, 5).y + 40 })
    await app.invia('Input.dispatchKeyEvent', {
      type: 'keyUp',
      key: ' ',
      code: 'Space',
      windowsVirtualKeyCode: 32
    })
    const vistaDopo = await app.valuta(
      'const t = window.__scenaGbc.tela; return { x: t.vista.x, y: t.vista.y };'
    )
    verifica(
      'Spazio + trascina sposta la vista',
      Math.abs(vistaDopo.x - vistaPrima.x) > 50 && Math.abs(vistaDopo.y - vistaPrima.y) > 20,
      `dx=${Math.round(vistaDopo.x - vistaPrima.x)} dy=${Math.round(vistaDopo.y - vistaPrima.y)}`
    )

    // ---------- 8. Selezione, copia, incolla ----------
    await app.clicSu('#adatta')
    const origine2 = await app.posizione('#tela')
    const vista2 = await app.valuta(
      'const t = window.__scenaGbc.tela; return { x: t.vista.x, y: t.vista.y, zoom: t.vista.zoom };'
    )
    const base = { x: origine2.x - origine2.w / 2, y: origine2.y - origine2.h / 2 }
    const punto2 = (tx, ty) => ({
      x: base.x + vista2.x + (tx * 8 + 4) * vista2.zoom,
      y: base.y + vista2.y + (ty * 8 + 4) * vista2.zoom
    })

    await app.clicSu('[data-strumento="selezione"]')
    await app.trascina(punto2(0, 10), punto2(3, 12))
    const selezione = await app.valuta('return window.__scenaGbc.tela.selezione;')
    verifica(
      'La selezione rettangolare funziona',
      selezione && selezione.x0 === 0 && selezione.y0 === 10 && selezione.x1 === 3 && selezione.y1 === 12,
      JSON.stringify(selezione)
    )

    await app.tasto('c', { code: 'KeyC', vk: 67, modifiers: 2 })
    await app.tasto('v', { code: 'KeyV', vk: 86, modifiers: 2 })
    const inIncolla = await app.valuta('return Boolean(window.__scenaGbc.tela.incolla);')
    verifica('Ctrl+C e Ctrl+V preparano l\u2019incolla', inIncolla === true)
    await app.clic(punto2(8, 10).x, punto2(8, 10).y)
    const incollato = await app.valuta(`
      const s = window.__scenaGbc.sessione;
      let pieni = 0;
      for (let y = 10; y <= 12; y++) for (let x = 8; x <= 11; x++)
        if (s.scena.tile[y * s.scena.colonne + x] >= 0) pieni++;
      return pieni;
    `)
    verifica('L\u2019incolla posa i tile copiati', incollato > 6, `${incollato} tile incollati`)

    // ---------- 9. Dimensioni della scena ----------
    await app.valuta(`
      const c = document.getElementById('colonne');
      c.value = '24'; c.dispatchEvent(new Event('change'));
      const r = document.getElementById('righe');
      r.value = '20'; r.dispatchEvent(new Event('change'));
    `)
    await attendi(300)
    const dimensioni = await app.valuta(
      'const s = window.__scenaGbc.sessione; return { c: s.scena.colonne, r: s.scena.righe, n: s.scena.tile.length };'
    )
    verifica(
      'Cambiando le misure la scena si ridimensiona',
      dimensioni.c === 24 && dimensioni.r === 20 && dimensioni.n === 480,
      JSON.stringify(dimensioni)
    )

    // ---------- 10. Salvataggio automatico ----------
    await attendi(1200)
    const salvato = await app.valuta(`
      const testo = await window.scena.autosalva.leggi();
      if (!testo) return null;
      const dati = JSON.parse(testo);
      return { formato: dati.formato, colonne: dati.scena.colonne, tile: dati.scena.tile.length };
    `)
    verifica(
      'Il salvataggio automatico scrive su disco',
      salvato && salvato.formato === 'scena-gbc' && salvato.colonne === 24,
      JSON.stringify(salvato)
    )

    // ---------- 11. PNG esportato con soli 4 colori ----------
    const preparato = await app.valuta(`
      const p = await window.__scenaGbc.preparaPng();
      return { larghezza: p.larghezza, altezza: p.altezza, byte: p.byte.length,
               fuoriPalette: p.fuoriPalette, tileUnici: p.tileUnici, valido: p.esito.valido };
    `)
    verifica(
      'Il PNG esportato usa solo i 4 colori ufficiali',
      preparato.fuoriPalette === 0,
      `${preparato.fuoriPalette} pixel sbagliati`
    )
    verifica(
      'Il PNG ha la misura giusta (24x20 tile = 192x160 px)',
      preparato.larghezza === 192 && preparato.altezza === 160,
      `${preparato.larghezza}x${preparato.altezza}`
    )
    verifica('Il PNG generato contiene dei byte', preparato.byte > 100, `${preparato.byte} byte`)
    verifica('I controlli GB Studio lo accettano', preparato.valido === true, JSON.stringify(preparato))

    await app.screenshot('fase1-02-dopo-disegno')
    verifica('Nessun errore JavaScript durante le prove', app.errori.length === 0, app.errori[0] ?? '')
  } finally {
    await app.chiudi()
  }

  const falliti = risultati.filter((r) => !r.esito)
  console.log('')
  console.log(`${risultati.length - falliti.length}/${risultati.length} verifiche superate`)
  if (falliti.length > 0) {
    console.log('Prove fallite:')
    for (const f of falliti) console.log(` - ${f.nome} ${f.dettaglio}`)
    process.exitCode = 1
  }
  console.log(`Screenshot in ${CARTELLA_PROVE}`)
}

main().catch((errore) => {
  console.error('Collaudo interrotto:', errore)
  process.exitCode = 1
})
