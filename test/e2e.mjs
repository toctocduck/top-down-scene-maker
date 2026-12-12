// Collaudo automatico dell'interfaccia vera.
// Avvia l'app, la comanda come farebbe una persona (clic, tasti, rotellina),
// controlla i risultati e salva degli screenshot in /tmp/scena-gbc-prove.
//
// Uso:  node test/e2e.mjs
// Non tocca i tuoi progetti: usa una cartella dati temporanea.

import { execFileSync, spawn } from 'node:child_process'
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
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
      [RADICE, `--remote-debugging-port=${PORTA}`, `--user-data-dir=${datiUtente}`, '--lang=it-IT'],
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
    if (!pagine) throw new Error('L’app non si è avviata')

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
  async posizione(selettore, frazioneX = 0.5, frazioneY = 0.5, portaInVista = false) {
    // L'impaginazione puo' assestarsi per un istante: si legge due volte e si
    // usa la misura quando non cambia piu'.
    let precedente = null
    for (let tentativo = 0; tentativo < 4; tentativo++) {
      const misura = await this.valuta(`
        const el = document.querySelector(${JSON.stringify(selettore)});
        if (!el) throw new Error('Elemento non trovato: ' + ${JSON.stringify(selettore)});
        // I pannelli si allungano: se il bottone e' finito sotto il bordo, si
        // porta in vista prima di misurarlo, altrimenti il clic andrebbe a vuoto.
        // Solo se richiesto: spostare la tela sotto il mouse falserebbe i drag.
        if (${portaInVista}) el.scrollIntoView({ block: 'nearest', inline: 'nearest' });
        const r = el.getBoundingClientRect();
        return { x: r.left + r.width * ${frazioneX}, y: r.top + r.height * ${frazioneY},
                 w: r.width, h: r.height };
      `)
      if (
        precedente &&
        Math.abs(misura.x - precedente.x) < 0.5 &&
        Math.abs(misura.y - precedente.y) < 0.5
      ) {
        return misura
      }
      precedente = misura
      await attendi(60)
    }
    return precedente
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
    const p = await this.posizione(selettore, 0.5, 0.5, true)
    // Controlla che in quel punto ci sia davvero l'elemento voluto: se un
    // pannello copre il pulsante, il clic andrebbe a vuoto e il test mentirebbe.
    const sopra = await this.valuta(`
      const el = document.elementFromPoint(${p.x}, ${p.y});
      return el ? (el.id || el.tagName) : null;
    `)
    const atteso = selettore.replace(/^#/, '')
    if (sopra !== atteso && !sopra?.startsWith(atteso)) {
      console.log(`ATTENZIONE: su ${selettore} c'e' invece "${sopra}"`)
    }
    await this.clic(p.x, p.y)
    return p
  }

  /** Il contenuto della finestra di avviso aperta, se c'e'. */
  async dialogoAperto() {
    return this.valuta(`
      const v = document.querySelector('.velo.aperto .dialogo');
      if (!v) return null;
      return {
        titolo: v.querySelector('h2')?.textContent ?? '',
        righe: [...v.querySelectorAll('p')].map((p) => p.textContent),
        bottoni: [...v.querySelectorAll('.azioni button')].map((b) => b.textContent.trim())
      };
    `)
  }

  /** Clic sul primo elemento che contiene questo testo. */
  async clicPerTesto(selettore, testo) {
    const p = await this.valuta(`
      const b = [...document.querySelectorAll(${JSON.stringify(selettore)})]
        .find((x) => x.textContent.trim().toLowerCase().includes(${JSON.stringify(testo.toLowerCase())}));
      if (!b) return null;
      const r = b.getBoundingClientRect();
      return { x: r.left + r.width / 2, y: r.top + r.height / 2 };
    `)
    if (!p) throw new Error(`Non trovo un elemento con il testo "${testo}"`)
    await this.clic(p.x, p.y)
    await attendi(300)
  }

  /** Clic sul bottone della finestra di avviso che contiene questo testo. */
  async clicDialogo(testo) {
    const p = await this.valuta(`
      const b = [...document.querySelectorAll('.velo.aperto .azioni button')]
        .find((x) => x.textContent.trim().toLowerCase().includes(${JSON.stringify(testo.toLowerCase())}));
      if (!b) return null;
      const r = b.getBoundingClientRect();
      return { x: r.left + r.width / 2, y: r.top + r.height / 2 };
    `)
    if (!p) throw new Error(`Bottone di avviso non trovato: ${testo}`)
    await this.clic(p.x, p.y)
    await attendi(250)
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

// Un finto progetto GB Studio, con la struttura vera verificata sul codice
// sorgente di GB Studio 4: .gbsproj nella radice e assets/backgrounds/ accanto.
const CARTELLA_GB = '/tmp/scena-gbc-progetto-prova'
function preparaProgettoGbStudio() {
  rmSync(CARTELLA_GB, { recursive: true, force: true })
  mkdirSync(join(CARTELLA_GB, 'assets', 'backgrounds'), { recursive: true })
  writeFileSync(
    join(CARTELLA_GB, 'Prova.gbsproj'),
    JSON.stringify(
      {
        _resourceType: 'project',
        name: 'Gioco di prova',
        author: 'Prove automatiche',
        notes: '',
        _version: '4.2.0',
        _release: '10'
      },
      null,
      2
    )
  )
  // Uno sfondo gia' esistente, per provare il caso "esiste gia'".
  writeFileSync(join(CARTELLA_GB, 'assets', 'backgrounds', 'prato.png'), Buffer.from('finto'))
}

// Una libreria gia' pronta, scritta dove l'app la cerca. Serve per provare
// "Usa come tileset" senza dipendere dalla rete. Il primo tile ha cinque
// colori: deve essere ridotto a quattro durante l'importazione.
function preparaLibreria() {
  const cartella = join(datiUtente, 'libreria', 'prato-di-prova')
  mkdirSync(cartella, { recursive: true })
  execFileSync('convert', [
    '-size',
    '32x16',
    'xc:#0000ff',
    '-fill',
    '#ff0000',
    '-draw',
    'rectangle 0,0 7,7',
    '-fill',
    '#00ff00',
    '-draw',
    'rectangle 0,0 3,3',
    '-fill',
    '#ffff00',
    '-draw',
    'rectangle 4,0 7,3',
    '-fill',
    '#ff00ff',
    '-draw',
    'rectangle 0,4 3,7',
    '-fill',
    '#00ffff',
    '-draw',
    'rectangle 6,7 7,7',
    join(cartella, 'asset.png')
  ])
  writeFileSync(
    join(cartella, 'scheda.json'),
    JSON.stringify(
      {
        nome: 'prato-di-prova',
        file: 'asset.png',
        formato: 'png',
        autore: 'Prove automatiche',
        licenza: 'CC0-1.0',
        fonte: 'cartella di prova',
        pagina: '',
        aggiunto: '2026-01-01T00:00:00.000Z',
        larghezza: 32,
        altezza: 16
      },
      null,
      2
    )
  )
}

async function main() {
  preparaProgettoGbStudio()
  preparaLibreria()
  console.log('Avvio dell’app…')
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
    verifica('La finestra si apre e la scena predefinita è 20x18 tile', info.colonne === 20 && info.righe === 18, JSON.stringify(info))
    verifica('Il tileset di esempio è caricato', info.tileset === '64x16', info.tileset)
    verifica('La scena di benvenuto ha del disegno', info.tilePieni > 300, `${info.tilePieni} tile`)
    verifica('Nessun errore JavaScript all’avvio', app.errori.length === 0, app.errori[0] ?? '')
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
    verifica('Ripeti rifà la modifica', dopoRipeti === -1, `tile=${dopoRipeti}`)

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
    verifica('Il tasto Spazio attiva la modalità sposta vista', spazioAttivo === true)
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
    verifica('Ctrl+C e Ctrl+V preparano l’incolla', inIncolla === true)
    await app.clic(punto2(8, 10).x, punto2(8, 10).y)
    const incollato = await app.valuta(`
      const s = window.__scenaGbc.sessione;
      let pieni = 0;
      for (let y = 10; y <= 12; y++) for (let x = 8; x <= 11; x++)
        if (s.scena.tile[y * s.scena.colonne + x] >= 0) pieni++;
      return pieni;
    `)
    verifica('L’incolla posa i tile copiati', incollato > 6, `${incollato} tile incollati`)

    // ---------- 9. Guide trascinabili dai righelli ----------
    await app.clicSu('#adatta')
    const areaG = await app.posizione('#tela')
    const vistaG = await app.valuta(
      'const t = window.__scenaGbc.tela; return { x: t.vista.x, y: t.vista.y, zoom: t.vista.zoom };'
    )
    const baseG = { x: areaG.x - areaG.w / 2, y: areaG.y - areaG.h / 2 }
    const suSchermo = (mx, my) => ({
      x: baseG.x + vistaG.x + mx * vistaG.zoom,
      y: baseG.y + vistaG.y + my * vistaG.zoom
    })

    // Dal righello in alto verso il centro della scena.
    await app.trascina({ x: baseG.x + 140, y: baseG.y + 10 }, suSchermo(80, 64))
    const guideDopo = await app.valuta(
      'return window.__scenaGbc.sessione.guide.map(g => ({ asse: g.asse, pos: g.posizione }));'
    )
    verifica(
      'Trascinando dal righello nasce una guida orizzontale',
      guideDopo.length === 1 && guideDopo[0].asse === 'orizzontale',
      JSON.stringify(guideDopo)
    )
    verifica(
      'La guida si ferma su un multiplo di 8',
      guideDopo[0] && guideDopo[0].pos % 8 === 0,
      `pos=${guideDopo[0]?.pos}`
    )
    await app.screenshot('fase2-01-guida')

    // Riportandola sul righello deve sparire.
    const doveGuida = suSchermo(80, guideDopo[0].pos)
    await app.trascina(doveGuida, { x: baseG.x + 140, y: baseG.y + 8 })
    const guideSparite = await app.valuta('return window.__scenaGbc.sessione.guide.length;')
    verifica('Riportando la guida sul righello si elimina', guideSparite === 0, `${guideSparite} guide`)

    // Guida verticale, che ci serve per provare il magnete.
    await app.trascina({ x: baseG.x + 8, y: baseG.y + 140 }, suSchermo(96, 60))
    const guidaVerticale = await app.valuta(
      `return window.__scenaGbc.sessione.guide.filter(g => g.asse === 'verticale').map(g => g.posizione);`
    )
    verifica(
      'La guida verticale si crea dal righello di sinistra',
      guidaVerticale.length === 1 && guidaVerticale[0] === 96,
      JSON.stringify(guidaVerticale)
    )

    // ---------- 10. Oggetti e aggancio magnetico ----------
    await app.clicSu('[data-strumento="oggetti"]')
    await app.clic(suSchermo(40, 40).x, suSchermo(40, 40).y)
    const primoOggetto = await app.valuta(`
      const o = window.__scenaGbc.sessione.oggetti[0];
      return o ? { tipo: o.tipo, x: o.x, y: o.y, w: o.w, h: o.h, nome: o.nome,
                   scelto: window.__scenaGbc.tela.oggettoSelezionatoId === o.id } : null;
    `)
    verifica(
      'Cliccando con lo strumento Oggetti nasce un attore',
      primoOggetto && primoOggetto.tipo === 'attore' && primoOggetto.w === 16,
      JSON.stringify(primoOggetto)
    )
    verifica('Il nuovo oggetto risulta scelto', primoOggetto?.scelto === true)

    // Per essere sicuri che agganci il MAGNETE (e non la griglia), spostiamo la
    // guida in un punto che NON e' multiplo di 8 e spegniamo la griglia.
    await app.clicSu('#griglia')
    await app.valuta(`
      const s = window.__scenaGbc.sessione;
      s.guide.find(g => g.asse === 'verticale').posizione = 100;
      window.__scenaGbc.tela.richiediDisegno();
      return 1;
    `)
    await attendi(120)

    // La tela può essersi spostata (un messaggio più lungo cambia l'altezza del
    // riquadro): si rimisura adesso invece di usare i numeri di prima.
    const areaOra = await app.posizione('#tela')
    const vistaOra = await app.valuta(
      'const t = window.__scenaGbc.tela; return { x: t.vista.x, y: t.vista.y, zoom: t.vista.zoom };'
    )
    const baseOra = { x: areaOra.x - areaOra.w / 2, y: areaOra.y - areaOra.h / 2 }
    const suSchermoOra = (mx, my) => ({
      x: baseOra.x + vistaOra.x + mx * vistaOra.zoom,
      y: baseOra.y + vistaOra.y + my * vistaOra.zoom
    })
    const centro = suSchermoOra(
      primoOggetto.x + primoOggetto.w / 2,
      primoOggetto.y + primoOggetto.h / 2
    )
    const scarto = 100 - primoOggetto.x - 1 // un pixel prima del bordo sinistro della guida
    await app.mouse('mousePressed', centro.x, centro.y)
    const destinazione = { x: centro.x + scarto * vistaOra.zoom, y: centro.y }
    for (let i = 1; i <= 8; i++) {
      await app.mouse('mouseMoved', centro.x + ((destinazione.x - centro.x) * i) / 8, centro.y, {
        buttons: 1
      })
      await attendi(20)
    }
    await attendi(120)

    const linee = await app.valuta('return window.__scenaGbc.tela.lineeAggancio;')
    verifica(
      'Mentre trascini vicino alla guida compare la linea di aggancio',
      Array.isArray(linee) && linee.some((l) => l.asse === 'verticale' && l.posizione === 100),
      JSON.stringify(linee)
    )

    // La linea deve essere DAVVERO magenta sullo schermo, non solo calcolata.
    const pixelMagenta = await app.valuta(`
      const c = document.getElementById('tela');
      const g = c.getContext('2d');
      const d = g.getImageData(0, 0, c.width, c.height).data;
      let quanti = 0;
      for (let i = 0; i < d.length; i += 4) {
        if (d[i] > 200 && d[i + 1] < 90 && d[i + 2] > 180) quanti++;
      }
      return quanti;
    `)
    verifica(
      'La linea di aggancio si vede magenta sullo schermo',
      pixelMagenta > 100,
      `${pixelMagenta} pixel magenta`
    )
    await app.screenshot('fase2-03-aggancio')

    await app.mouse('mouseReleased', destinazione.x, destinazione.y, { buttons: 0 })
    await attendi(150)

    const dopoAggancio = await app.valuta(`
      const o = window.__scenaGbc.sessione.oggetti[0];
      return { x: o.x, y: o.y };
    `)
    verifica(
      'Lasciando il mouse l’oggetto resta agganciato alla guida',
      [84, 92, 100].includes(dopoAggancio.x),
      `x=${dopoAggancio.x}`
    )
    await app.clicSu('#griglia')

    // Il magnete si spegne con un clic e la linea non compare piu'.
    await app.clicSu('#magnete')
    const magneteSpento = await app.valuta(`
      return { magnete: window.__scenaGbc.tela.magnete,
               attivo: document.getElementById('magnete').classList.contains('attivo') };
    `)
    verifica(
      'Il magnete si spegne con un clic',
      magneteSpento.magnete === false && magneteSpento.attivo === false,
      JSON.stringify(magneteSpento)
    )
    await app.clicSu('#magnete')

    // Cancella l'oggetto scelto.
    await app.tasto('Delete', { code: 'Delete', vk: 46 })
    const dopoCanc = await app.valuta('return window.__scenaGbc.sessione.oggetti.length;')
    verifica('Canc elimina l’oggetto scelto', dopoCanc === 0, `${dopoCanc} oggetti`)

    await app.screenshot('fase2-02-oggetti')

    // ---------- 11. Dimensioni della scena ----------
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

    // ---------- 12. Salvataggio automatico ----------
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

    // ---------- 12b. Il pannello delle tavolozze ----------
    const pannelloTavolozze = await app.valuta(`
      const s = window.__scenaGbc.sessione;
      const analisi = window.__scenaGbc.analizzaColori(s.scena, s.tileset);
      const gruppi = [...document.querySelectorAll('#campioni-colori .tavolozza-scena')];
      return {
        attese: analisi.tavolozze.length,
        gruppi: gruppi.length,
        perGruppo: gruppi.map((g) => g.querySelectorAll('.colore-tavolozza').length),
        colori: analisi.colori,
        info: document.getElementById('tavolozze-info').textContent
      };
    `)
    verifica(
      'Il pannello mostra una tavolozza per ogni gruppo di colori della scena',
      pannelloTavolozze.gruppi === pannelloTavolozze.attese && pannelloTavolozze.gruppi >= 1,
      `${pannelloTavolozze.gruppi} gruppi, attesi ${pannelloTavolozze.attese}`
    )
    verifica(
      'Ogni tavolozza del pannello mostra al massimo quattro colori',
      pannelloTavolozze.perGruppo.every((n) => n > 0 && n <= 4),
      JSON.stringify(pannelloTavolozze.perGruppo)
    )
    verifica(
      'Il riepilogo dice quante tavolozze e quanti colori sono in uso',
      /Tavolozze in uso: \d+/.test(pannelloTavolozze.info) && /\d+ colori/.test(pannelloTavolozze.info),
      pannelloTavolozze.info
    )

    // ---------- 13. PNG esportato con le regole di colore di GB Studio ----------
    const preparato = await app.valuta(`
      const p = await window.__scenaGbc.preparaPng();
      return { larghezza: p.larghezza, altezza: p.altezza, byte: p.byte.length,
               tavolozze: p.tavolozze, colori: p.colori,
               tileUnici: p.tileUnici, errori: p.esito.errori, valido: p.esito.valido };
    `)
    verifica(
      'Il PNG esportato rispetta le regole di colore di GB Studio',
      preparato.valido === true && preparato.tavolozze >= 1 && preparato.tavolozze <= 8,
      `${preparato.tavolozze} tavolozze, ${preparato.colori} colori` +
        (preparato.errori.length > 0 ? `: ${preparato.errori[0]}` : '')
    )
    verifica(
      'Il PNG ha la misura giusta (24x20 tile = 192x160 px)',
      preparato.larghezza === 192 && preparato.altezza === 160,
      `${preparato.larghezza}x${preparato.altezza}`
    )
    verifica('Il PNG generato contiene dei byte', preparato.byte > 100, `${preparato.byte} byte`)
    verifica('I controlli GB Studio lo accettano', preparato.valido === true, JSON.stringify(preparato))

    await app.screenshot('fase1-02-dopo-disegno')

    // ---------- 14. Collegamento a un progetto GB Studio ----------
    await app.valuta(`await window.__scenaGbc.collegaGbStudio(${JSON.stringify(join(CARTELLA_GB, 'Prova.gbsproj'))}); return 1`)
    await attendi(400)
    const statoGb = await app.valuta(`
      const p = window.__scenaGbc.progettoGb();
      return p ? { nome: p.nome, tipo: p.tipo, versione: p.versione, cartella: p.cartella,
                   esistenti: p.sfondiEsistenti, sembraProgetto: p.sembraProgetto } : null;
    `)
    verifica(
      'Il progetto GB Studio viene letto (nome, versione, sfondi presenti)',
      statoGb &&
        statoGb.nome === 'Gioco di prova' &&
        statoGb.tipo === 'moderno' &&
        statoGb.esistenti.includes('prato'),
      JSON.stringify(statoGb)
    )
    verifica('La cartella è riconosciuta come progetto GB Studio', statoGb?.sembraProgetto === true)

    // ---------- 15. Esportazione dentro assets/backgrounds ----------
    // Mettiamo un attore nella scena: cosi' il JSON deve contenerlo davvero.
    await app.clicSu('#adatta')
    const areaE = await app.posizione('#tela')
    const vistaE = await app.valuta(
      'const t = window.__scenaGbc.tela; return { x: t.vista.x, y: t.vista.y, zoom: t.vista.zoom };'
    )
    const baseE = { x: areaE.x - areaE.w / 2, y: areaE.y - areaE.h / 2 }
    await app.clicSu('[data-strumento="oggetti"]')
    await app.clic(baseE.x + vistaE.x + 56 * vistaE.zoom, baseE.y + vistaE.y + 48 * vistaE.zoom)
    const oggettoMesso = await app.valuta(`
      const o = window.__scenaGbc.sessione.oggetti[0];
      return o ? { x: o.x, y: o.y, w: o.w, h: o.h } : null;
    `)
    verifica('Prima di esportare c’è un attore nella scena', oggettoMesso !== null)

    await app.valuta(`
      document.getElementById('gb-nome').value = 'Selva Nera';
      return 1;
    `)
    await app.valuta('void window.__scenaGbc.esportaInGbStudio(); return 1;')
    await attendi(1500)
    const avvisoExport = await app.dialogoAperto()
    verifica(
      'A esportazione finita appare il riepilogo con le istruzioni',
      avvisoExport && avvisoExport.titolo === 'Sfondo esportato',
      JSON.stringify(avvisoExport?.titolo)
    )
    verifica(
      'Le istruzioni dicono di riaprire GB Studio',
      (avvisoExport?.righe.join(' ') ?? '').includes('riapri il progetto')
    )
    if (avvisoExport) await app.clicDialogo('chiudi')
    await app.screenshot('fase3-01-esportato')

    const percorsoPng = join(CARTELLA_GB, 'assets', 'backgrounds', 'selva-nera.png')
    const percorsoOggetti = join(CARTELLA_GB, 'assets', 'backgrounds', 'selva-nera.scena-gbc.json')
    verifica(
      'Il PNG è stato scritto in assets/backgrounds',
      existsSync(percorsoPng),
      percorsoPng
    )
    verifica(
      'Il JSON con gli oggetti è accanto al PNG',
      existsSync(percorsoOggetti),
      percorsoOggetti
    )

    if (existsSync(percorsoPng)) {
      const misura = execFileSync('identify', ['-format', '%wx%h', percorsoPng]).toString().trim()
      const colori = Number(
        execFileSync('identify', ['-format', '%k', percorsoPng]).toString().trim()
      )
      verifica('Il PNG ha la misura giusta', misura === '192x160', misura)
      // Fino a otto tavolozze da quattro colori: trentadue in tutto.
      verifica(
        'Il PNG è a colori ma resta dentro le otto tavolozze di GB Studio',
        colori >= 3 && colori <= 32,
        `${colori} colori`
      )
    }

    if (existsSync(percorsoOggetti)) {
      const dati = JSON.parse(readFileSync(percorsoOggetti, 'utf8'))
      verifica(
        'Il JSON dichiara il formato e la scena',
        dati.formato === 'scena-gbc-oggetti' && dati.scena.colonne === 24,
        `${dati.formato} ${dati.scena?.colonne}x${dati.scena?.righe}`
      )
      verifica(
        'Il JSON contiene l’attore con le coordinate in tile',
        Array.isArray(dati.oggetti) &&
          dati.oggetti.length === 1 &&
          dati.oggetti[0].tipo === 'attore' &&
          dati.oggetti[0].larghezza === 2 &&
          dati.oggetti[0].x === Math.round(oggettoMesso.x / 8),
        JSON.stringify(dati.oggetti)
      )
    }

    // ---------- 16. Un secondo export non sovrascrive senza permesso ----------
    await app.valuta('void window.__scenaGbc.esportaInGbStudio(); return 1;')
    await attendi(1200)
    const avvisoDoppio = await app.dialogoAperto()
    verifica(
      'Se lo sfondo esiste già l’app chiede prima di sostituirlo',
      avvisoDoppio && avvisoDoppio.titolo === 'Sfondo già esistente',
      JSON.stringify(avvisoDoppio?.titolo)
    )
    if (avvisoDoppio) await app.clicDialogo('lascia')
    const ancoraUguale = existsSync(percorsoPng)
    verifica('Scegliendo "Lascia com’è" il file resta', ancoraUguale)

    // ---------- 17. I controlli bloccano una scena non valida ----------
    await app.valuta(`
      const c = document.getElementById('colonne');
      c.value = '10'; c.dispatchEvent(new Event('change'));
      const r = document.getElementById('righe');
      r.value = '10'; r.dispatchEvent(new Event('change'));
      return 1;
    `)
    await attendi(300)
    await app.valuta('void window.__scenaGbc.esportaInGbStudio(); return 1;')
    await attendi(900)
    const avvisoErrore = await app.dialogoAperto()
    verifica(
      'Una scena troppo piccola non viene esportata',
      avvisoErrore && avvisoErrore.titolo === 'Non posso ancora esportare',
      JSON.stringify(avvisoErrore?.titolo)
    )
    verifica(
      'Il motivo è spiegato in italiano semplice',
      (avvisoErrore?.righe.join(' ') ?? '').includes('troppo piccola')
    )
    if (avvisoErrore) await app.clicDialogo('capito')

    // ---------- 18. Finestra degli asset gratuiti ----------
    await app.clicSu('#apri-asset')
    await attendi(600)
    // Se la libreria ha gia' qualcosa la finestra si apre li': passo a "Cerca".
    await app.clicPerTesto('.velo.aperto button.scheda', 'cerca')
    await attendi(300)
    const finestra = await app.valuta(`
      const v = document.querySelector('.velo.aperto .dialogo.largo');
      if (!v) return null;
      return {
        titolo: v.querySelector('h2')?.textContent ?? '',
        schede: [...v.querySelectorAll('button.scheda')].map((b) => b.textContent.trim()),
        carte: v.querySelectorAll('.carta').length,
        licenze: v.querySelectorAll('.licenza').length,
        licenzeLibere: v.querySelectorAll('.licenza.libera').length
      };
    `)
    verifica(
      'La finestra degli asset si apre con le due schede',
      finestra && finestra.titolo === 'Asset gratuiti' && finestra.schede.length === 2,
      JSON.stringify(finestra?.schede)
    )
    verifica(
      'Il catalogo curato mostra i link con la licenza in chiaro',
      finestra && finestra.carte >= 6 && finestra.licenze >= 6,
      `${finestra?.carte} carte, ${finestra?.licenze} licenze`
    )
    await app.screenshot('fase4-01-catalogo')

    // ---------- 19. Ricerca live (rete) ----------
    await app.valuta(`
      const campo = document.querySelector('.velo.aperto input[type=search]');
      campo.value = 'tileset';
      return 1;
    `)
    await app.clicPerTesto('.velo.aperto .riga-ricerca button', 'cerca')
    await attendi(6000)
    const dopoRicerca = await app.valuta(`
      const v = document.querySelector('.velo.aperto .dialogo.largo');
      if (!v) return null;
      return {
        carte: v.querySelectorAll('.carta').length,
        gruppi: [...v.querySelectorAll('.gruppo-risultati')].map((g) => g.textContent.trim()),
        avvisi: [...v.querySelectorAll('.avviso')].map((a) => a.textContent.trim()),
        immagini: v.querySelectorAll('.carta img').length
      };
    `)
    verifica(
      'Dopo la ricerca i link curati restano al loro posto',
      dopoRicerca && dopoRicerca.carte >= 6,
      `${dopoRicerca?.carte} carte`
    )
    console.log(
      `     (rete: ${dopoRicerca?.gruppi.length ?? 0} gruppi di risultati, ` +
        `${dopoRicerca?.immagini ?? 0} anteprime, ${dopoRicerca?.avvisi.length ?? 0} avvisi)`
    )
    for (const avviso of dopoRicerca?.avvisi ?? []) console.log(`     avviso: ${avviso}`)
    // Scorro fino in fondo per vedere anche i risultati di GitHub.
    await app.valuta(`
      const r = document.querySelector('.velo.aperto .risultati');
      if (r) r.scrollTop = r.scrollHeight;
      return 1;
    `)
    await attendi(200)
    await app.screenshot('fase4-02-ricerca')

    // ---------- 20. La libreria e "Usa come tileset" ----------
    await app.clicPerTesto('.velo.aperto button.scheda', 'la mia libreria')
    await attendi(500)
    const libreria = await app.valuta(`
      const v = document.querySelector('.velo.aperto .dialogo.largo');
      return {
        carte: v.querySelectorAll('.carta').length,
        nomi: [...v.querySelectorAll('.titolo-carta')].map((t) => t.textContent.trim()),
        libere: v.querySelectorAll('.licenza.libera').length,
        anteprime: v.querySelectorAll('.anteprima').length
      };
    `)
    verifica(
      'La libreria mostra l’asset preparato, con anteprima e licenza verde',
      libreria.carte >= 1 && libreria.nomi.includes('prato-di-prova') && libreria.libere >= 1 &&
        libreria.anteprime >= 1,
      JSON.stringify(libreria)
    )

    await app.clicPerTesto('.velo.aperto .azioni-carta button', 'usa come tileset')
    await attendi(700)
    const dopoUso = await app.valuta(`
      const s = window.__scenaGbc.sessione;
      if (!s.tileset) return null;
      const L = s.tileset.larghezza;
      const dati = s.tileset.dati;
      const perTile = [];
      for (let ty = 0; ty + 8 <= s.tileset.altezza; ty += 8) {
        for (let tx = 0; tx + 8 <= L; tx += 8) {
          const visti = new Set();
          for (let py = 0; py < 8; py++) {
            for (let px = 0; px < 8; px++) {
              const i = ((ty + py) * L + (tx + px)) * 4;
              visti.add([dati[i], dati[i + 1], dati[i + 2]].join(','));
            }
          }
          perTile.push(visti.size);
        }
      }
      // I colori non Game Boy rimasti: l'import non deve forzare i quattro verdi.
      const colori = new Set();
      for (let i = 0; i < dati.length; i += 4) {
        colori.add([dati[i], dati[i + 1], dati[i + 2]].join(','));
      }
      const verdi = ['7,24,33', '48,104,80', '134,192,108', '224,248,207'];
      const fuoriVerdi = [...colori].filter((c) => !verdi.includes(c)).length;
      return {
        nome: s.nomeTileset,
        larghezza: L,
        altezza: s.tileset.altezza,
        massimoColori: Math.max(...perTile),
        primo: perTile[0],
        altri: perTile.slice(1),
        fuoriVerdi,
        messaggio: window.__scenaGbc.ultimoMessaggio(),
        finestraAperta: document.querySelector('.velo.aperto') !== null
      };
    `)
    verifica(
      'Usa come tileset carica il PNG della libreria',
      dopoUso && dopoUso.larghezza === 32 && dopoUso.altezza === 16,
      JSON.stringify({ l: dopoUso?.larghezza, a: dopoUso?.altezza })
    )
    verifica(
      'Il tile con cinque colori viene ridotto a quattro',
      dopoUso && dopoUso.primo === 4 && dopoUso.massimoColori <= 4,
      `tile 0: ${dopoUso?.primo} colori, massimo ${dopoUso?.massimoColori}`
    )
    verifica(
      'Gli altri tile tengono i loro colori',
      dopoUso && dopoUso.altri.length === 7 && dopoUso.altri.every((n) => n === 1),
      JSON.stringify(dopoUso?.altri)
    )
    verifica(
      'L’import non forza i quattro verdi Game Boy',
      dopoUso && dopoUso.fuoriVerdi >= 3,
      `${dopoUso?.fuoriVerdi} colori propri`
    )
    verifica(
      'Il messaggio dice quanti tile sono stati ridotti',
      dopoUso && dopoUso.messaggio.includes('1 tile con più di quattro colori'),
      dopoUso?.messaggio
    )
    verifica('La finestra si chiude dopo la scelta', dopoUso?.finestraAperta === false)


    // ---------- 9. Il kit base di tile ----------
    // Prima di aggiungere un kit: che tileset c'è e com'è disegnata la scena.
    const primaDelKit = await app.valuta(`
      const s = window.__scenaGbc.sessione;
      return {
        scena: s.scena.tile.slice(),
        nome: s.nomeTileset,
        lati: s.tileset ? [s.tileset.larghezza, s.tileset.altezza] : null,
        scelto: window.__scenaGbc.tela.tileSelezionato
      };
    `)

    await app.valuta(`
      const selettore = document.getElementById('kit-categoria');
      selettore.value = 'tetti';
      selettore.dispatchEvent(new Event('change'));
    `)
    await attendi(900)
    const kitBase = await app.valuta(`
      const s = window.__scenaGbc.sessione;
      const tela = window.__scenaGbc.tela;
      // Regole GB Studio: ogni tile al massimo quattro colori.
      const L = s.tileset.larghezza;
      let peggiore = 0;
      for (let ty = 0; ty + 8 <= s.tileset.altezza; ty += 8) {
        for (let tx = 0; tx + 8 <= L; tx += 8) {
          const visti = new Set();
          for (let py = 0; py < 8; py++) {
            for (let px = 0; px < 8; px++) {
              const i = ((ty + py) * L + (tx + px)) * 4;
              visti.add([s.tileset.dati[i], s.tileset.dati[i+1], s.tileset.dati[i+2]].join(','));
            }
          }
          peggiore = Math.max(peggiore, visti.size);
        }
      }
      return {
        nome: s.nomeTileset,
        lati: [s.tileset.larghezza, s.tileset.altezza],
        fuori: peggiore,
        scena: s.scena.tile.slice(),
        scelti: tela.tileScelti.slice(),
        opzioni: document.querySelectorAll('#kit-categoria option').length,
        menu: document.getElementById('kit-categoria').value,
        messaggio: window.__scenaGbc.ultimoMessaggio()
      };
    `)

    const uguali = (a, b) => a.length === b.length && a.every((v, i) => v === b[i])
    const righeTileset = (lati) => (lati ? Math.floor(lati[1] / 8) : 0)

    verifica(
      'Il kit aggiunge i suoi tile al pannello',
      righeTileset(kitBase.lati) > righeTileset(primaDelKit.lati),
      `${JSON.stringify(primaDelKit.lati)} -> ${JSON.stringify(kitBase.lati)}`
    )
    verifica(
      'Aggiungere un kit non tocca il disegno della scena',
      uguali(primaDelKit.scena, kitBase.scena),
      'la scena è cambiata'
    )
    verifica(
      'Il tileset tiene il nome che aveva',
      kitBase.nome === primaDelKit.nome,
      `${primaDelKit.nome} -> ${kitBase.nome}`
    )
    verifica(
      'Il messaggio dice quanti tile sono arrivati',
      kitBase.messaggio.includes('Aggiunti') && kitBase.messaggio.includes('non cambia'),
      kitBase.messaggio
    )
    verifica(
      'Dopo l’aggiunta è scelto un tile solo, pronto da usare',
      kitBase.scelti.length === 1 && kitBase.scelti[0] >= 0,
      JSON.stringify(kitBase.scelti)
    )
    verifica('Il menu torna vuoto per il kit successivo', kitBase.menu === '', kitBase.menu)
    verifica(
      'I tile arrivano nella stessa griglia di quelli già presenti',
      kitBase.lati[0] === primaDelKit.lati[0],
      `${primaDelKit.lati[0]} -> ${kitBase.lati[0]} px di larghezza`
    )
    verifica(
      'Nessun tile del kit supera i quattro colori',
      kitBase.fuori <= 4,
      `il tile più ricco ne usa ${kitBase.fuori}`
    )
    verifica(
      'Il menu del kit elenca tutte le categorie',
      kitBase.opzioni === 17,
      `${kitBase.opzioni} voci`
    )

    // Un secondo kit si somma al primo, di nuovo senza toccare il disegno.
    await app.valuta(`
      const selettore = document.getElementById('kit-categoria');
      selettore.value = 'terreno';
      selettore.dispatchEvent(new Event('change'));
    `)
    await attendi(900)
    const dueKit = await app.valuta(`
      const s = window.__scenaGbc.sessione;
      return {
        lati: [s.tileset.larghezza, s.tileset.altezza],
        scena: s.scena.tile.slice(),
        messaggio: window.__scenaGbc.ultimoMessaggio()
      };
    `)
    verifica(
      'Un secondo kit si aggiunge sotto il primo',
      righeTileset(dueKit.lati) > righeTileset(kitBase.lati),
      `${JSON.stringify(kitBase.lati)} -> ${JSON.stringify(dueKit.lati)}`
    )
    verifica(
      'Anche il secondo kit lascia il disegno com’è',
      uguali(primaDelKit.scena, dueKit.scena),
      'la scena è cambiata'
    )

    // Lo stesso kit una seconda volta non porta niente di nuovo.
    await app.valuta(`
      const selettore = document.getElementById('kit-categoria');
      selettore.value = 'terreno';
      selettore.dispatchEvent(new Event('change'));
    `)
    await attendi(900)
    const kitRipetuto = await app.valuta(`
      const s = window.__scenaGbc.sessione;
      return { lati: [s.tileset.larghezza, s.tileset.altezza], messaggio: window.__scenaGbc.ultimoMessaggio() };
    `)
    verifica(
      'Lo stesso kit non viene aggiunto due volte',
      uguali(kitRipetuto.lati, dueKit.lati) && kitRipetuto.messaggio.includes('già nel pannello'),
      kitRipetuto.messaggio
    )

    const catalogo = await app.valuta(`
      const categorie = window.__scenaGbc.kit();
      return {
        categorie: categorie.length,
        tile: categorie.reduce((somma, c) => somma + c.tile, 0),
        nomi: categorie.map((c) => c.id)
      };
    `)
    verifica('Il kit ha sedici categorie', catalogo.categorie === 16, `${catalogo.categorie}`)
    verifica('Il kit ha 233 tile pronti', catalogo.tile === 233, `${catalogo.tile} tile`)
    verifica(
      'Ci sono i pacchi nuovi (palazzi, villaggio, grotta, spiaggia, neve)',
      ['palazzi', 'villaggio', 'grotta', 'spiaggia', 'neve'].every((id) => catalogo.nomi.includes(id)),
      catalogo.nomi.join(', ')
    )
    await app.screenshot('fase5-01-kit')

    // ---------- 9b. Importare un tileset chiede prima ----------
    // Un PNG piccolo, quattro colori, due righe di tile.
    const importaPng = () =>
      app.valuta(`
        const tela = document.createElement('canvas');
        tela.width = 32;
        tela.height = 16;
        const ctx = tela.getContext('2d');
        ctx.fillStyle = '#86c06c';
        ctx.fillRect(0, 0, 32, 16);
        ctx.fillStyle = '#071821';
        ctx.fillRect(0, 0, 8, 8);
        ctx.fillStyle = '#e0f8cf';
        ctx.fillRect(8, 0, 8, 8);
        ctx.fillStyle = '#306850';
        ctx.fillRect(16, 0, 8, 8);
        const blob = await new Promise((ok) => tela.toBlob(ok, 'image/png'));
        const file = new File([blob], 'prova-import.png', { type: 'image/png' });
        const trasferimento = new DataTransfer();
        trasferimento.items.add(file);
        const input = document.getElementById('file-tileset');
        input.files = trasferimento.files;
        input.dispatchEvent(new Event('change'));
        return true;
      `)

    const primaDellImport = await app.valuta(`
      const s = window.__scenaGbc.sessione;
      return { nome: s.nomeTileset, lati: [s.tileset.larghezza, s.tileset.altezza] };
    `)
    await importaPng()
    await attendi(700)
    const avvisoImport = await app.dialogoAperto()
    verifica(
      'Importare un tileset su una scena disegnata chiede conferma',
      avvisoImport?.titolo === 'Sostituire il pannello dei tile?',
      avvisoImport?.titolo ?? 'nessun avviso'
    )
    verifica(
      'L’avviso ha Annulla e Sostituisci',
      (avvisoImport?.bottoni ?? []).join('|') === 'Annulla|Sostituisci',
      (avvisoImport?.bottoni ?? []).join('|')
    )
    await app.clicDialogo('Annulla')
    await attendi(400)
    const dopoImportAnnullato = await app.valuta(`
      const s = window.__scenaGbc.sessione;
      return {
        nome: s.nomeTileset,
        lati: [s.tileset.larghezza, s.tileset.altezza],
        messaggio: window.__scenaGbc.ultimoMessaggio()
      };
    `)
    verifica(
      'Annulla lascia il pannello com’era',
      dopoImportAnnullato.nome === primaDellImport.nome && uguali(dopoImportAnnullato.lati, primaDellImport.lati),
      `${dopoImportAnnullato.nome} ${JSON.stringify(dopoImportAnnullato.lati)}`
    )
    verifica(
      'Il messaggio dice che l’import è stato annullato',
      dopoImportAnnullato.messaggio.includes('Import annullato'),
      dopoImportAnnullato.messaggio
    )

    // Col consenso, invece, il pannello viene sostituito davvero.
    await importaPng()
    await attendi(700)
    await app.clicDialogo('Sostituisci')
    await attendi(900)
    const dopoSostituzione = await app.valuta(`
      const s = window.__scenaGbc.sessione;
      return { nome: s.nomeTileset, lati: [s.tileset.larghezza, s.tileset.altezza] };
    `)
    verifica(
      'Con Sostituisci il pannello diventa il PNG importato',
      dopoSostituzione.nome === 'prova-import' &&
        uguali(dopoSostituzione.lati, [32, 16]),
      `${dopoSostituzione.nome} ${JSON.stringify(dopoSostituzione.lati)}`
    )

    // ---------- 10. La modalita' asset ----------
    const bottoneAsset = await app.posizione('#modo-asset')
    await app.clic(bottoneAsset.x, bottoneAsset.y)
    await attendi(500)
    const vistaAsset = await app.valuta(`
      return {
        scenaNascosta: document.getElementById('corpo-scena').hidden,
        assetVisibile: !document.getElementById('corpo-asset').hidden,
        campioni: document.querySelectorAll('#asset-palette .campione-colore').length,
        modo: window.__scenaGbc.modo(),
        info: document.getElementById('asset-info').textContent
      };
    `)
    verifica('Il pulsante Asset mostra l’editor dei pixel', vistaAsset.assetVisibile && vistaAsset.scenaNascosta, JSON.stringify(vistaAsset))
    verifica(
      'Ci sono i quattro colori e il trasparente nella tavolozza',
      vistaAsset.campioni === 5,
      `${vistaAsset.campioni} campioni`
    )
    verifica('Il riepilogo del disegno è scritto in chiaro', vistaAsset.info.includes('16 x 16'), vistaAsset.info)
    verifica('Il riepilogo dice quanti pixel sono trasparenti', vistaAsset.info.includes('trasparenti'), vistaAsset.info)
    await app.screenshot('fase5-02-modalita-asset')

    const campione = await app.posizione('#asset-palette .campione-colore:nth-child(1)')
    await app.clic(campione.x, campione.y)
    const centroAsset = await app.posizione('#tela-asset')
    // Un tratto orizzontale, come farebbe una persona tenendo premuto il mouse.
    await app.trascina(
      { x: centroAsset.x - 100, y: centroAsset.y },
      { x: centroAsset.x + 100, y: centroAsset.y }
    )
    const disegnoAsset = await app.valuta(`
      const e = window.__scenaGbc.editorAsset();
      return {
        colore: e.colore,
        neri: e.disegno.pixel.filter((v) => v === 0).length,
        pixel: e.disegno.pixel.length
      };
    `)
    verifica('Il clic sulla tavolozza sceglie il colore', disegnoAsset.colore === 0, `colore ${disegnoAsset.colore}`)
    verifica('Il pennello disegna sulla tela degli asset', disegnoAsset.neri >= 4, `${disegnoAsset.neri} pixel scuri`)

    const cambioTavolozza = await app.valuta(`
      const menu = document.getElementById('asset-tavolozza');
      const prima = window.__scenaGbc.editorAsset().tavolozza.id;
      menu.value = 'fuoco';
      menu.dispatchEvent(new Event('change'));
      const e = window.__scenaGbc.editorAsset();
      const campioni = [...document.querySelectorAll('#asset-palette .campione-colore')];
      const risultato = {
        prima,
        dopo: e.tavolozza.id,
        colori: [...e.tavolozza.colori],
        opzioni: menu.querySelectorAll('option').length,
        campioni: campioni.slice(0, 4).map((b) => b.style.background),
        messaggio: window.__scenaGbc.ultimoMessaggio()
      };
      // Si torna alla tavolozza di partenza, per non sporcare le prove dopo.
      menu.value = 'gb';
      menu.dispatchEvent(new Event('change'));
      return risultato;
    `)
    verifica(
      'Il menu offre tutte le tavolozze, in italiano',
      cambioTavolozza.opzioni >= 20 && cambioTavolozza.messaggio.includes('Tavolozza'),
      `${cambioTavolozza.opzioni} voci: ${cambioTavolozza.messaggio}`
    )
    verifica(
      'Scegliendo una tavolozza l’editor cambia i suoi quattro colori',
      cambioTavolozza.prima === 'gb' && cambioTavolozza.dopo === 'fuoco' &&
        cambioTavolozza.colori.join(',') === '#200800,#681808,#c83808,#f8b848',
      `${cambioTavolozza.prima} -> ${cambioTavolozza.dopo}: ${cambioTavolozza.colori.join(' ')}`
    )
    verifica(
      'I campioni sotto la tela si ricolorano subito',
      cambioTavolozza.campioni.length === 4 && cambioTavolozza.campioni[2].includes('200, 56, 8'),
      JSON.stringify(cambioTavolozza.campioni)
    )

    const bottoneAnnullaAsset = await app.posizione('#asset-annulla')
    await app.clic(bottoneAnnullaAsset.x, bottoneAnnullaAsset.y)
    const dopoAnnullaAsset = await app.valuta(`
      return window.__scenaGbc.editorAsset().disegno.pixel.filter((v) => v === 0).length;
    `)
    verifica('Annulla toglie il tratto appena fatto', dopoAnnullaAsset === 0, `${dopoAnnullaAsset} pixel scuri`)

    // ---------- 10b. Il trasparente, per gli sprite ----------
    const campioneBuco = await app.posizione('#asset-palette .campione-colore.trasparente')
    await app.clic(campioneBuco.x, campioneBuco.y)
    const coloreBuco = await app.valuta(`return window.__scenaGbc.editorAsset().colore;`)
    verifica('Il quinto campione è il trasparente', coloreBuco === 4, `colore ${coloreBuco}`)

    // La tela degli asset nasce trasparente: il buco è il punto di partenza.
    const telaNuovaAsset = await app.valuta(`
      const e = window.__scenaGbc.editorAsset();
      return { buchi: e.contaTrasparenti(), pixel: e.disegno.pixel.length };
    `)
    verifica(
      'Una tela nuova per gli asset nasce trasparente',
      telaNuovaAsset.buchi === telaNuovaAsset.pixel,
      `${telaNuovaAsset.buchi} buchi su ${telaNuovaAsset.pixel}`
    )

    // Col secchio riempio tutto di scuro, poi disegno una figura chiara.
    const campioneScuro = await app.posizione('#asset-palette .campione-colore:nth-child(1)')
    await app.clic(campioneScuro.x, campioneScuro.y)
    await app.clicSu('[data-strumento-asset="riempi"]')
    await app.clic(centroAsset.x, centroAsset.y)
    await attendi(200)
    const campioneChiaro = await app.posizione('#asset-palette .campione-colore:nth-child(4)')
    await app.clic(campioneChiaro.x, campioneChiaro.y)
    await app.clicSu('[data-strumento-asset="pennello"]')
    await app.trascina(
      { x: centroAsset.x - 60, y: centroAsset.y },
      { x: centroAsset.x + 60, y: centroAsset.y }
    )
    const primaDelBuco = await app.valuta(`
      const e = window.__scenaGbc.editorAsset();
      return { buchi: e.contaTrasparenti(), figura: e.disegno.pixel.filter((v) => v === 3).length };
    `)
    verifica('Dopo aver riempito, lo sfondo è pieno', primaDelBuco.buchi === 0, `${primaDelBuco.buchi} buchi`)
    verifica(
      'La figura chiara c’è',
      primaDelBuco.figura > 0,
      `${primaDelBuco.figura} pixel chiari`
    )

    await app.clicSu('#asset-sfondo-trasparente')
    await attendi(300)
    const dopoIlBuco = await app.valuta(`
      const e = window.__scenaGbc.editorAsset();
      return {
        buchi: e.contaTrasparenti(),
        figura: e.disegno.pixel.filter((v) => v === 3).length,
        messaggio: window.__scenaGbc.ultimoMessaggio()
      };
    `)
    verifica(
      'Il pulsante buca lo sfondo e lascia la figura',
      dopoIlBuco.buchi > 50 && dopoIlBuco.figura === primaDelBuco.figura,
      `${dopoIlBuco.buchi} buchi, ${dopoIlBuco.figura} pixel della figura`
    )
    verifica(
      'Il messaggio spiega quanti pixel sono diventati trasparenti',
      dopoIlBuco.messaggio.includes(`${dopoIlBuco.buchi}`),
      dopoIlBuco.messaggio
    )
    await app.screenshot('fase5-04-sfondo-trasparente')

    const bottoneSalva = await app.posizione('#asset-salva')
    await app.clic(bottoneSalva.x, bottoneSalva.y)
    await attendi(800)
    const salvatoAsset = await app.valuta(`
      return {
        esito: document.getElementById('asset-messaggio').textContent,
        messaggio: window.__scenaGbc.ultimoMessaggio()
      };
    `)
    verifica(
      'Il disegno si salva nella libreria',
      salvatoAsset.esito.includes('Salvato in'),
      salvatoAsset.esito || salvatoAsset.messaggio
    )
    const percorsoAsset = (salvatoAsset.esito.split('Salvato in:')[1] || '').trim()
    let alfaMinima = 'non letto'
    try {
      alfaMinima = execFileSync('convert', [percorsoAsset, '-format', '%[fx:minima.a]', 'info:'])
        .toString()
        .trim()
    } catch (errore) {
      alfaMinima = `errore: ${errore.message}`
    }
    verifica('Nel PNG salvato i buchi sono trasparenti davvero', alfaMinima === '0', `alfa minima ${alfaMinima}`)

    await app.valuta(`
      document.getElementById('asset-colonne').value = '8';
      document.getElementById('asset-righe').value = '8';
    `)
    const bottoneRidimensiona = await app.posizione('#asset-ridimensiona')
    await app.clic(bottoneRidimensiona.x, bottoneRidimensiona.y)
    const bottoneUsa = await app.posizione('#asset-usa')
    await app.clic(bottoneUsa.x, bottoneUsa.y)
    await attendi(700)
    const dopoUsoAsset = await app.valuta(`
      const s = window.__scenaGbc.sessione;
      return {
        nome: s.nomeTileset,
        larghezza: s.tileset.larghezza,
        altezza: s.tileset.altezza,
        modo: window.__scenaGbc.modo()
      };
    `)
    verifica(
      'Il disegno diventa il tileset della scena',
      dopoUsoAsset.nome === 'Il mio asset' && dopoUsoAsset.larghezza === 8 && dopoUsoAsset.altezza === 8,
      `${dopoUsoAsset.nome} ${dopoUsoAsset.larghezza}x${dopoUsoAsset.altezza}`
    )
    verifica('Dopo l’uso si torna alla scena', dopoUsoAsset.modo === 'scena', dopoUsoAsset.modo)
    const buchiDopoUso = await app.valuta(`
      return {
        buchi: window.__scenaGbc.editorAsset().contaTrasparenti(),
        messaggio: window.__scenaGbc.ultimoMessaggio()
      };
    `)
    verifica(
      'Per uno sfondo i buchi vengono riempiti e spiegati',
      buchiDopoUso.buchi === 0 && buchiDopoUso.messaggio.includes('trasparenti'),
      buchiDopoUso.messaggio
    )
    await app.screenshot('fase5-03-asset-usato')


    // ---------- 11. Gli edifici pronti ----------
    const tilesetPrima = await app.valuta(`return window.__scenaGbc.sessione.nomeTileset;`)
    await app.clicSu('#crea-edificio')
    await attendi(300)
    const moduloAperto = await app.valuta(`
      return {
        aperto: document.getElementById('velo-edificio').classList.contains('aperto'),
        stili: document.querySelectorAll('#ed-stile option').length,
        riepilogo: document.getElementById('ed-riepilogo').textContent
      };
    `)
    verifica('Il modulo degli edifici si apre', moduloAperto.aperto, 'velo non aperto')
    verifica('Ci sono i tre stili di edificio', moduloAperto.stili === 3, `${moduloAperto.stili} stili`)
    verifica(
      'Il riepilogo del modulo si aggiorna',
      moduloAperto.riepilogo.includes('piani') && moduloAperto.riepilogo.includes('stanze'),
      moduloAperto.riepilogo
    )

    await app.valuta(`
      document.getElementById('ed-nome').value = 'prova-edificio';
      document.getElementById('ed-stile').value = 'casa';
      document.getElementById('ed-piani').value = '2';
      document.getElementById('ed-larghezza').value = '5';
      document.getElementById('ed-ascensore').checked = true;
      document.getElementById('ed-rooftop').checked = true;
      for (const id of ['ed-nome', 'ed-stile', 'ed-piani', 'ed-larghezza', 'ed-ascensore', 'ed-rooftop']) {
        document.getElementById(id).dispatchEvent(new Event('change'));
      }
    `)
    await app.clicSu('#ed-crea')
    await attendi(1500)

    const dopoEdificio = await app.valuta(`
      const s = window.__scenaGbc.sessione;
      return {
        tileset: s.nomeTileset,
        ingresso: s.oggetti.some((o) => o.nome === 'Entra in prova-edificio'),
        tessere: s.scena.tile.filter((t) => t >= 0).length,
        messaggio: window.__scenaGbc.ultimoMessaggio(),
        moduloChiuso: !document.getElementById('velo-edificio').classList.contains('aperto'),
        schede: document.querySelectorAll('#elenco-edifici .scheda-edificio').length,
        bottoni: document.querySelectorAll('#elenco-edifici .scheda-edificio .azioni button').length
      };
    `)
    verifica(
      'Creare un edificio non tocca il tileset della scena',
      dopoEdificio.tileset === tilesetPrima,
      `${tilesetPrima} -> ${dopoEdificio.tileset}`
    )
    verifica(
      'Il blocco aspetta un clic per essere posato',
      dopoEdificio.messaggio.includes('Clicca sulla mappa'),
      dopoEdificio.messaggio
    )
    verifica(
      'Prima di posarlo non c’è ancora l’uscita della porta',
      dopoEdificio.ingresso === false,
      'uscita già presente'
    )
    verifica('Il modulo si chiude dopo la creazione', dopoEdificio.moduloChiuso === true)
    verifica('Il pannello mostra l’edificio creato', dopoEdificio.schede === 1, `${dopoEdificio.schede} schede`)
    verifica(
      'Ci sono Posiziona, due piani e tetto',
      dopoEdificio.bottoni === 4,
      `${dopoEdificio.bottoni} pulsanti`
    )

    const cartellaEdificio = join(datiUtente, 'edifici', 'prova-edificio')
    verifica(
      'Sul disco ci sono la scheda e le stanze',
      existsSync(join(cartellaEdificio, 'edificio.json')) &&
        existsSync(join(cartellaEdificio, 'piano-0.scenagbc')) &&
        existsSync(join(cartellaEdificio, 'piano-2.scenagbc')) &&
        !existsSync(join(cartellaEdificio, 'piano-3.scenagbc')),
      cartellaEdificio
    )
    const schedaEdificio = JSON.parse(readFileSync(join(cartellaEdificio, 'edificio.json'), 'utf8'))
    verifica(
      'La scheda ricorda il modello scelto',
      schedaEdificio.modello.piani === 2 &&
        schedaEdificio.modello.ascensore === true &&
        schedaEdificio.modello.larghezza === 5,
      JSON.stringify(schedaEdificio.modello)
    )
    verifica('La scheda elenca tre scene', schedaEdificio.piani.length === 3, `${schedaEdificio.piani.length}`)
    await app.screenshot('fase6-01-edificio-creato')

    // Il blocco si posa col clic, come un timbro: sulla mappa, non a parte.
    const telaEdificio = await app.posizione('#tela')
    await app.valuta(`window.__primaEdificio = window.__scenaGbc.sessione.scena.tile.slice(); return true;`)
    await app.mouse('mouseMoved', telaEdificio.x, telaEdificio.y)
    const posizioneIncolla = await app.valuta(`
      const i = window.__scenaGbc.tela.incolla;
      return i ? { x: i.x, y: i.y, w: i.blocco.w, h: i.blocco.h } : null;
    `)
    await app.clic(telaEdificio.x, telaEdificio.y)
    await attendi(600)
    const posato = await app.valuta(`
      const s = window.__scenaGbc.sessione;
      const uscita = s.oggetti.find((o) => o.nome === 'Entra in prova-edificio');
      return {
        ingresso: Boolean(uscita),
        tipo: uscita ? uscita.tipo : '',
        tessere: s.scena.tile.filter((t) => t >= 0).length
      };
    `)
    verifica('Posando il blocco nasce l’uscita della porta', posato.ingresso === true, 'uscita mancante')
    verifica(
      'L’uscita della porta è un oggetto di tipo uscita',
      posato.tipo === 'uscita',
      posato.tipo
    )
    const cambiati = await app.valuta(`
      const s = window.__scenaGbc.sessione;
      const prima = window.__primaEdificio;
      let cambiati = 0;
      for (let i = 0; i < prima.length; i++) if (prima[i] !== s.scena.tile[i]) cambiati++;
      return cambiati;
    `)
    verifica(
      'Sulla mappa compaiono i tile dell’edificio',
      cambiati > 0,
      `${cambiati} tile cambiati, incolla in ${JSON.stringify(posizioneIncolla)}`
    )
    await app.screenshot('fase6-02-edificio-posato')

    // Apriamo il piano 1 e controlliamo che sia una stanza piccola.
    await app.clicSu('#elenco-edifici .scheda-edificio .azioni button:nth-child(3)')
    await attendi(900)
    const interno = await app.valuta(`
      const s = window.__scenaGbc.sessione;
      const analisi = window.__scenaGbc.analizzaColori(s.scena, s.tileset);
      const conta = new Map();
      for (const t of s.scena.tile) conta.set(t, (conta.get(t) ?? 0) + 1);
      const piuUsato = Math.max(...conta.values());
      return {
        colonne: s.scena.colonne,
        righe: s.scena.righe,
        oggetti: s.oggetti.map((o) => o.nome),
        piuUsato,
        totale: s.scena.tile.length,
        fuori: analisi.tileTroppiColori,
        tavolozze: analisi.tavolozze.length
      };
    `)
    verifica(
      'Il piano è una scena di 20 x 18 tile (una schermata Game Boy)',
      interno.colonne === 20 && interno.righe === 18,
      `${interno.colonne}x${interno.righe}`
    )
    verifica(
      'La stanza è piccola: il resto della scena è vuoto',
      interno.piuUsato / interno.totale > 0.6,
      `${interno.piuUsato} tile su ${interno.totale}`
    )
    verifica(
      'Nella stanza ci sono le uscite di scale e ascensore',
      interno.oggetti.some((n) => n.includes('Scale')) && interno.oggetti.includes('Ascensore'),
      interno.oggetti.join(', ')
    )
    verifica(
      'La scena interna rispetta le tavolozze di GB Studio',
      interno.fuori === 0 && interno.tavolozze >= 1 && interno.tavolozze <= 8,
      `${interno.fuori} tile troppo ricchi, ${interno.tavolozze} tavolozze`
    )
    await app.screenshot('fase6-03-interno')

    // E il tetto, se richiesto.
    await app.clicSu('#elenco-edifici .scheda-edificio .azioni button:nth-child(4)')
    await attendi(900)
    const tetto = await app.valuta(`
      const s = window.__scenaGbc.sessione;
      return { oggetti: s.oggetti.map((o) => o.nome), nome: s.nomeTileset };
    `)
    verifica(
      'Il tetto è una scena a parte con la sua uscita',
      tetto.oggetti.includes('Scendi dal tetto'),
      tetto.oggetti.join(', ')
    )
    await app.screenshot('fase6-04-tetto')

    // "Posiziona" riprende il blocco: si può mettere un'altra copia.
    await app.clicSu('#elenco-edifici .scheda-edificio .azioni button:nth-child(1)')
    await attendi(400)
    const telaDopo = await app.posizione('#tela')
    const portePrima = await app.valuta(`
      return window.__scenaGbc.sessione.oggetti.filter((o) => o.nome === 'Entra in prova-edificio').length;
    `)
    await app.mouse('mouseMoved', telaDopo.x - 40, telaDopo.y - 40)
    await app.clic(telaDopo.x - 40, telaDopo.y - 40)
    await attendi(500)
    const porteDopo = await app.valuta(`
      return window.__scenaGbc.sessione.oggetti.filter((o) => o.nome === 'Entra in prova-edificio').length;
    `)
    verifica(
      'Posiziona rimette il blocco in mano e si può posare di nuovo',
      porteDopo === portePrima + 1,
      `${portePrima} -> ${porteDopo} porte nella scena`
    )

    // ---------- 11b. Gli asset pronti ----------
    const catalogoAsset = await app.valuta(`
      const select = document.getElementById('asset-ambiente');
      return {
        ambienti: select ? select.options.length : 0,
        schede: document.querySelectorAll('#elenco-asset-pronti .scheda-asset').length,
        immagini: document.querySelectorAll('#elenco-asset-pronti .scheda-asset img').length,
        titolo: document.querySelector('#elenco-asset-pronti .scheda-asset .nome')?.textContent ?? ''
      };
    `)
    verifica('Il catalogo offre dieci ambienti', catalogoAsset.ambienti === 10, `${catalogoAsset.ambienti} ambienti`)
    verifica('Il catalogo mostra le schede degli asset', catalogoAsset.schede > 10, `${catalogoAsset.schede} schede`)
    verifica(
      'Ogni scheda ha la sua anteprima',
      catalogoAsset.immagini === catalogoAsset.schede,
      `${catalogoAsset.immagini} anteprime`
    )
    await app.screenshot('fase7-01-catalogo-asset')

    // Cambiando ambiente cambiano gli asset mostrati.
    await app.valuta(`
      const select = document.getElementById('asset-ambiente');
      select.value = 'strada';
      select.dispatchEvent(new Event('change'));
      return true;
    `)
    await attendi(300)
    const strada = await app.valuta(`
      return {
        schede: document.querySelectorAll('#elenco-asset-pronti .scheda-asset').length,
        panchina: Boolean(document.querySelector('[data-asset="panchina"]')),
        campane: document.querySelectorAll('[data-asset^="campana"]').length
      };
    `)
    verifica(
      'L’ambiente strada porta panchine e campane',
      strada.panchina && strada.campane === 4,
      `${strada.schede} schede, ${strada.campane} campane`
    )

    // Un clic su una scheda attacca il pezzo al mouse.
    await app.clicSu('[data-asset="panchina"]')
    await attendi(400)
    const manciata = await app.valuta(`
      const i = window.__scenaGbc.tela.incolla;
      return {
        incolla: i ? { w: i.blocco.w, h: i.blocco.h } : null,
        messaggio: window.__scenaGbc.ultimoMessaggio()
      };
    `)
    verifica(
      'La panchina si attacca al mouse',
      manciata.incolla && manciata.incolla.w === 1 && manciata.incolla.h === 1,
      JSON.stringify(manciata.incolla)
    )
    verifica(
      'Il messaggio dice che è pronta da posare',
      manciata.messaggio.includes('attaccato al mouse'),
      manciata.messaggio
    )

    // E il clic sulla mappa la posa davvero.
    const telaPrimaAsset = await app.valuta(`
      return window.__scenaGbc.sessione.scena.tile.slice();
    `)
    const telaAsset = await app.posizione('#tela')
    await app.mouse('mouseMoved', telaAsset.x, telaAsset.y)
    // Dove finirà: la posizione dell'anteprima che segue il mouse.
    const incollaPrima = await app.valuta(`
      const i = window.__scenaGbc.tela.incolla;
      return i ? { x: i.x, y: i.y } : null;
    `)
    await app.clic(telaAsset.x, telaAsset.y)
    await attendi(500)
    const dopoAsset = await app.valuta(`
      const s = window.__scenaGbc.sessione;
      return {
        messaggio: window.__scenaGbc.ultimoMessaggio(),
        tile: s.scena.tile.slice(),
        colonne: s.scena.colonne,
        incolla: window.__scenaGbc.tela.incolla
      };
    `)
    const dove = incollaPrima ? incollaPrima.y * dopoAsset.colonne + incollaPrima.x : -1
    verifica(
      'Il clic posa l’asset sulla mappa',
      dove >= 0 && dopoAsset.tile[dove] >= 0 && dopoAsset.tile[dove] !== telaPrimaAsset[dove],
      `indice ${dove >= 0 ? dopoAsset.tile[dove] : 'fuori scena'} in ${JSON.stringify(incollaPrima)}`
    )
    verifica(
      'Il messaggio conferma la posa',
      dopoAsset.messaggio.includes('posato'),
      dopoAsset.messaggio
    )
    verifica(
      'Dopo la posa il pezzo non resta attaccato al mouse',
      dopoAsset.incolla === null,
      JSON.stringify(dopoAsset.incolla)
    )
    await app.screenshot('fase7-02-asset-posato')

    // Un asset largo tre occupa tre caselle.
    await app.valuta(`
      const select = document.getElementById('asset-ambiente');
      select.value = 'casa';
      select.dispatchEvent(new Event('change'));
      return true;
    `)
    await attendi(250)
    await app.clicSu('[data-asset="divano"]')
    await attendi(400)
    const divano = await app.valuta(`
      const i = window.__scenaGbc.tela.incolla;
      return i ? { w: i.blocco.w, h: i.blocco.h, dati: i.blocco.dati.slice() } : null;
    `)
    verifica(
      'Il divano è largo tre tile',
      divano && divano.w === 3 && divano.h === 1,
      JSON.stringify(divano)
    )
    verifica(
      'I tre pezzi del divano sono tre tile diversi',
      divano && new Set(divano.dati).size === 3,
      JSON.stringify(divano ? divano.dati : null)
    )
    await app.tasto('Escape', { code: 'Escape' })
    await attendi(200)

    // ---------- 12. Disegnare in fretta: pennello misto, tasto destro, tasti ----------
    await app.clicSu('[data-strumento="pennello"]')
    const tileUno = await app.posizione('#tileset', 0.0625, 0.083, true)
    await app.clic(tileUno.x, tileUno.y)
    const tileDue = await app.posizione('#tileset', 0.1875, 0.083, true)
    await app.mouse('mousePressed', tileDue.x, tileDue.y, { modifiers: 8 })
    await app.mouse('mouseReleased', tileDue.x, tileDue.y, { modifiers: 8, buttons: 0 })
    await attendi(200)
    const sceltaMultipla = await app.valuta(`
      return { scelti: window.__scenaGbc.tela.tileScelti.slice(), misto: window.__scenaGbc.tela.pennelloMisto };
    `)
    verifica(
      'Shift + clic sceglie pì tile insieme',
      sceltaMultipla.scelti.length === 2,
      JSON.stringify(sceltaMultipla.scelti)
    )
    verifica('Il pennello misto è acceso', sceltaMultipla.misto === true)

    const centroScena = await app.posizione('#tela')
    const strisciaDa = { x: centroScena.x - 60, y: centroScena.y }
    const strisciaA = { x: centroScena.x + 60, y: centroScena.y }

    // Tasto destro: si cancella al volo, senza cambiare strumento.
    const primaDellaGomma = await app.valuta(`
      return window.__scenaGbc.sessione.scena.tile.slice();
    `)
    await app.clic(centroScena.x, centroScena.y, { button: 'right', buttons: 2 })
    const dopoLaGomma = await app.valuta(`
      return window.__scenaGbc.sessione.scena.tile.slice();
    `)
    const cancellate = dopoLaGomma.filter(
      (valore, indice) => valore === -1 && primaDellaGomma[indice] !== -1
    )
    verifica('Il tasto destro cancella al volo', cancellate.length >= 1, `${cancellate.length} caselle`)

    // E col pennello misto si ridisegna sopra, alternando i due tile scelti.
    await app.trascina(strisciaDa, strisciaA)
    const dopoIlPennello = await app.valuta(`
      return window.__scenaGbc.sessione.scena.tile.slice();
    `)
    const dipinte = dopoIlPennello.filter((valore, indice) => valore !== dopoLaGomma[indice])
    verifica(
      'Il pennello misto disegna solo i tile scelti',
      dipinte.length > 0 && dipinte.every((v) => v === 0 || v === 1),
      `${dipinte.length} caselle: ${[...new Set(dipinte)].join(', ')}`
    )

    await app.clic(centroScena.x, centroScena.y)
    await app.tasto('1', { code: 'Digit1', text: '1' })
    await attendi(120)
    const sceltaTasto = await app.valuta(`
      return window.__scenaGbc.tela.tileScelti.slice();
    `)
    verifica(
      'Il tasto 1 sceglie il primo tile',
      sceltaTasto.length === 1 && sceltaTasto[0] === 0,
      JSON.stringify(sceltaTasto)
    )
    await app.tasto(']', { code: 'BracketRight' })
    await attendi(120)
    const sceltaGiro = await app.valuta(`
      return window.__scenaGbc.tela.tileScelti.slice();
    `)
    verifica('La parentesi quadra gira la lista dei tile', sceltaGiro[0] === 1, JSON.stringify(sceltaGiro))

    await app.screenshot('fase7-01-pennello-misto')

    // --- 13. Timbri: salvo un pezzo di scena e lo riuso ---
    await app.clicSu('[data-strumento="selezione"]')
    await attendi(150)
    const centroTimbro = await app.posizione('#tela')
    await app.trascina(
      { x: centroTimbro.x - 80, y: centroTimbro.y - 80 },
      { x: centroTimbro.x + 80, y: centroTimbro.y + 80 }
    )
    await attendi(150)
    const selezioneTimbro = await app.valuta('return window.__scenaGbc.tela.selezione;')
    verifica(
      'La selezione per il timbro è pronta',
      !!selezioneTimbro && selezioneTimbro.x1 - selezioneTimbro.x0 >= 1,
      JSON.stringify(selezioneTimbro)
    )

    const salvaAbilitato = await app.valuta(
      `return !document.getElementById('timbro-salva').disabled;`
    )
    verifica('Il pulsante Salva timbro si accende con una selezione', salvaAbilitato === true)

    await app.valuta(
      `document.getElementById('timbro-nome').value = 'albero'; return true;`
    )
    await app.clicSu('#timbro-salva')
    await attendi(400)

    const dopoSalvataggio = await app.valuta(`
      return {
        nomi: window.__scenaGbc.timbri().map((t) => t.nome),
        schede: document.querySelectorAll('#elenco-timbri .scheda-timbro').length
      };
    `)
    verifica(
      'Il timbro compare nell’elenco',
      dopoSalvataggio.nomi.length === 1 && dopoSalvataggio.nomi[0] === 'albero',
      JSON.stringify(dopoSalvataggio.nomi)
    )
    verifica('La scheda del timbro è disegnata', dopoSalvataggio.schede === 1)

    const miniatura = await app.valuta(`
      const img = document.querySelector('#elenco-timbri .scheda-timbro img.miniatura');
      return img
        ? { larghezza: img.naturalWidth, altezza: img.naturalHeight, inizio: img.src.slice(0, 22) }
        : null;
    `)
    const misuraTimbro = await app.valuta(`
      const t = window.__scenaGbc.timbri()[0];
      return { w: t.blocco.w, h: t.blocco.h };
    `)
    verifica(
      'La scheda mostra il disegnino del timbro',
      !!miniatura &&
        miniatura.larghezza === misuraTimbro.w * 8 &&
        miniatura.altezza === misuraTimbro.h * 8,
      `${JSON.stringify(miniatura)} per una selezione di ${misuraTimbro.w}x${misuraTimbro.h}`
    )
    verifica(
      'Il disegnino è un PNG pronto da mostrare',
      miniatura?.inizio === 'data:image/png;base64,',
      miniatura?.inizio ?? 'niente'
    )

    const fileTimbri = join(datiUtente, 'timbri.json')
    const suDisco = existsSync(fileTimbri) ? JSON.parse(readFileSync(fileTimbri, 'utf8')) : []
    verifica(
      'Il timbro è scritto sul disco',
      Array.isArray(suDisco) && suDisco.length === 1 && suDisco[0].nome === 'albero',
      JSON.stringify(suDisco.length)
    )
    verifica(
      'Sul disco c’è anche il disegnino',
      typeof suDisco[0]?.anteprima === 'string' && suDisco[0].anteprima.startsWith('data:image/png'),
      typeof suDisco[0]?.anteprima
    )

    // Svuoto la zona selezionata, poi riposo il timbro con un clic.
    await app.tasto('Delete', { code: 'Delete', vk: 46 })
    await attendi(200)
    const dopoSvuotamento = await app.valuta(`
      return window.__scenaGbc.sessione.scena.tile.slice();
    `)
    const vuote = dopoSvuotamento.filter((v) => v === -1).length
    verifica('Il tasto Canc svuota la zona selezionata', vuote >= 1, `${vuote} caselle vuote`)

    await app.clicSu('#elenco-timbri .scheda-timbro .usa')
    await attendi(200)
    const prontoIncolla = await app.valuta(`
      return { strumento: window.__scenaGbc.tela.strumento, incolla: !!window.__scenaGbc.tela.incolla };
    `)
    verifica(
      'Il timbro si prepara per essere posato',
      prontoIncolla.incolla === true,
      JSON.stringify(prontoIncolla)
    )

    await app.clic(centroTimbro.x + 160, centroTimbro.y + 40)
    await attendi(250)
    const dopoIncolla = await app.valuta(`
      return window.__scenaGbc.sessione.scena.tile.slice();
    `)
    const riempite = dopoIncolla.filter((v) => v !== -1).length
    verifica(
      'Il timbro si posa sulla scena',
      riempite > dopoIncolla.length - vuote,
      `${riempite} caselle piene`
    )

    await app.screenshot('fase7-02-timbro')

    await app.clicSu('#elenco-timbri .scheda-timbro .togli')
    await attendi(400)
    const dopoElimina = await app.valuta(`
      return {
        quanti: window.__scenaGbc.timbri().length,
        schede: document.querySelectorAll('#elenco-timbri .scheda-timbro').length
      };
    `)
    const fileDopo = JSON.parse(readFileSync(fileTimbri, 'utf8'))
    verifica(
      'Il timbro si elimina con un clic',
      dopoElimina.quanti === 0 && dopoElimina.schede === 0 && fileDopo.length === 0,
      JSON.stringify(dopoElimina)
    )

    // --- 14. Il "?" delle informazioni e la lingua ---
    await app.clicSu('#informazioni')
    await attendi(400)
    const informazioni = await app.valuta(`
      return {
        aperto: document.getElementById('velo-informazioni').classList.contains('aperto'),
        versione: document.getElementById('info-versione').textContent,
        sistema: document.getElementById('info-sistema').textContent,
        titolo: document.querySelector('#velo-informazioni h2').textContent
      };
    `)
    verifica('Il "?" apre la finestra delle informazioni', informazioni.aperto === true)
    verifica(
      'La finestra dice la versione e l\u2019architettura',
      /^Versione \d+\.\d+\.\d+ · Linux /.test(informazioni.versione),
      informazioni.versione
    )
    verifica(
      'La finestra mostra il motore e la lingua',
      informazioni.sistema.includes('Electron') && informazioni.sistema.includes('it'),
      informazioni.sistema
    )
    await app.screenshot('fase8-01-informazioni')

    await app.tasto('Escape', { code: 'Escape', vk: 27 })
    await attendi(300)
    const dopoEsc = await app.valuta(`
      return document.getElementById('velo-informazioni').classList.contains('aperto');
    `)
    verifica('Esc chiude la finestra delle informazioni', dopoEsc === false)

    // Passiamo all'inglese: devono cambiare etichette, menu e messaggi.
    const inItaliano = await app.valuta(`
      return {
        strumento: document.querySelector('[data-strumento="pennello"]').textContent.trim(),
        pannello: document.querySelector('.pannello.destra .sezione-titolo').textContent.trim(),
        kit: document.querySelector('#kit-categoria option').textContent.trim(),
        lingua: window.__scenaGbc.lingua()
      };
    `)
    verifica('All\u2019avvio la lingua e\u0300 l\u2019italiano', inItaliano.lingua === 'it', inItaliano.lingua)

    await app.valuta("window.__scenaGbc.cambiaLingua('en'); return true;")
    await attendi(500)
    const inInglese = await app.valuta(`
      return {
        strumento: document.querySelector('[data-strumento="pennello"]').textContent.trim(),
        pannello: document.querySelector('.pannello.destra .sezione-titolo').textContent.trim(),
        kit: document.querySelector('#kit-categoria option').textContent.trim(),
        titoloFinestra: document.querySelector('#timbro-nome').getAttribute('title'),
        asset: document.querySelectorAll('#elenco-asset-pronti .scheda-asset .nome')[0]?.textContent ?? '',
        ambiente: document.querySelector('#asset-ambiente option')?.textContent ?? '',
        lingua: window.__scenaGbc.lingua()
      };
    `)
    verifica('In inglese il pulsante diventa Brush', inInglese.strumento === 'Brush', inInglese.strumento)
    verifica(
      'In inglese il pannello diventa Your scene',
      inInglese.pannello === 'Your scene',
      inInglese.pannello
    )
    verifica(
      'In inglese il menu dei kit si traduce',
      inInglese.kit === 'Add a kit...',
      inInglese.kit
    )
    verifica(
      'In inglese anche i suggerimenti si traducono',
      inInglese.titoloFinestra === 'Stamp name',
      String(inInglese.titoloFinestra)
    )
    verifica(
      'In inglese si traducono anche gli asset pronti',
      inInglese.ambiente === 'Home' && inInglese.asset === 'Sofa',
      `${inInglese.ambiente} / ${inInglese.asset}`
    )
    await app.screenshot('fase8-02-inglese')

    await app.valuta("window.__scenaGbc.cambiaLingua('it'); return true;")
    await attendi(500)
    const tornatoItaliano = await app.valuta(`
      return {
        strumento: document.querySelector('[data-strumento="pennello"]').textContent.trim(),
        lingua: window.__scenaGbc.lingua()
      };
    `)
    verifica(
      'Si torna all\u2019italiano senza perdere niente',
      tornatoItaliano.strumento === 'Pennello' && tornatoItaliano.lingua === 'it',
      tornatoItaliano.strumento
    )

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
