// L'avvio: collega i pulsanti dell'interfaccia alla tela e alla sessione.
// Questo file e' il "cablaggio": qui non ci sono ne' disegni ne' calcoli.

import {
  LATO_TILE,
  componiPixels,
  contaTileUnici,
  esportaOggetti,
  totaleTileTileset,
  unisciTileset,
  type BloccoTile,
  type TipoOggetto,
  type Tileset
} from '../../shared/doc'
import type { ProgettoGbStudio } from '../../shared/api'
import { istruzioniDopoEsportazione, normalizzaNomeSfondo } from '../../shared/gbstudio'
import {
  STILI,
  descriviModello,
  generaEdificio,
  misuraBlocco,
  normalizzaModello,
  type EdificioGenerato,
  type ModelloEdificio,
  type StileEdificio
} from '../../shared/edificio'
import { AMBIENTI, assetDellAmbiente, generaAsset, type AssetPronto } from '../../shared/asset-pronti'
import { KIT_BASE, trovaCategoria } from '../../shared/kit-base'
import { impostaLingua, linguaAttuale, linguaDaSistema, t } from '../../shared/i18n'
import { traduciPagina } from './pagina'
import {
  descriviTimbro,
  normalizzaElencoTimbri,
  normalizzaTimbro,
  type Timbro
} from '../../shared/timbri'
import {
  analizzaColoriScena,
  hexDaRgb,
  rgbTavolozza,
  TAVOLOZZA_BASE,
  TAVOLOZZE,
  trovaTavolozza
} from '../../shared/tavolozze'
import { validaSfondo } from '../../shared/validate'
import { apriFinestraAsset } from './asset'
import { EditorDisegno, type StrumentoDisegno } from './disegno'
import {
  anteprimaDaBlocco,
  dataUrlDaTileset,
  leggiFileComeDataUrl,
  pngDaPixels
} from './immagini'
import { nomeTilesetKit, tilesetDaCategoria } from './kit'
import { Sessione, jsonProgetto } from './sessione'
import { Tela, type Strumento } from './tela'
import { TRASPARENTE } from '../../shared/pixel'

// ------------------------------ Aiuti per la pagina ------------------------------

function elemento<T extends HTMLElement>(id: string): T {
  const trovato = document.getElementById(id)
  if (!trovato) throw new Error(`Elemento #${id} non trovato nella pagina`)
  return trovato as T
}

const sessione = new Sessione()

// In quale delle due modalita' siamo: la scena oppure il disegno degli asset.
let modo: 'scena' | 'asset' = 'scena'

let messaggioCorrente = ''
function messaggio(testo: string): void {
  messaggioCorrente = testo
  elemento('messaggio').textContent = testo
}

// La tela avvisa l'interfaccia mentre viene costruita, ma in quel momento i
// riferimenti non sono ancora pronti: questa bandierina evita l'ingorgo.
let telaPronta = false

const tela = new Tela({
  sessione,
  onMessaggio: messaggio,
  onCambia: () => {
    if (telaPronta) aggiornaInterfaccia()
  },
  onPosizione: (testo) => {
    elemento('coordinate').textContent = testo
  }
})

telaPronta = true

// ------------------------------ Finestra di avviso ------------------------------

interface AzioneDialogo {
  etichetta: string
  valore: string
  primario?: boolean
}

/**
 * Mostra una finestra con un titolo e un elenco di righe.
 * Restituisce il valore dell'azione scelta (o null se si chiude).
 */
function mostraDialogo(
  titolo: string,
  righe: string[],
  azioni: AzioneDialogo[] = [{ etichetta: t('Ho capito'), valore: 'ok', primario: true }]
): Promise<string | null> {
  return new Promise((risolvi) => {
    const velo = document.createElement('div')
    velo.className = 'velo aperto'
    const scatola = document.createElement('div')
    scatola.className = 'dialogo'

    const h = document.createElement('h2')
    h.textContent = titolo
    scatola.appendChild(h)

    for (const riga of righe) {
      const p = document.createElement('p')
      p.textContent = riga
      scatola.appendChild(p)
    }

    const contenitoreAzioni = document.createElement('div')
    contenitoreAzioni.className = 'azioni'
    for (const azione of azioni) {
      const bottone = document.createElement('button')
      bottone.textContent = azione.etichetta
      if (azione.primario) bottone.className = 'primario'
      bottone.addEventListener('click', () => {
        velo.remove()
        risolvi(azione.valore)
      })
      contenitoreAzioni.appendChild(bottone)
    }
    scatola.appendChild(contenitoreAzioni)
    velo.appendChild(scatola)
    document.body.appendChild(velo)
    scatola.querySelector('button')?.focus()
  })
}

// ------------------------------ Tileset ------------------------------

const telaTileset = elemento<HTMLCanvasElement>('tileset')
let scalaTileset = 3
let ultimoTilesetMostrato: Tileset | null = null
let ultimaScelta = ''

/** Quanti tile ha in tutto il tileset caricato. */
function totaleTileDisponibili(): number {
  const ts = sessione.tileset
  if (!ts) return 0
  return Math.floor(ts.larghezza / LATO_TILE) * Math.floor(ts.altezza / LATO_TILE)
}

/**
 * Sceglie un tile nel pannello. Con `aggiungi` (Shift+clic) si somma agli
 * altri: il pennello misto li alterna mentre disegni.
 */
function scegliTile(indice: number, aggiungi: boolean): void {
  tela.scegliTile(indice, aggiungi)
  disegnaPannelloTileset()
}

function disegnaPannelloTileset(): void {
  const ts: Tileset | null = sessione.tileset
  // Ridisegnare il pannello a ogni movimento del mouse sarebbe uno spreco:
  // si rifa' solo quando cambia il tileset o il tile scelto.
  const firmaScelta = tela.tileScelti.join(',')
  if (ts === ultimoTilesetMostrato && firmaScelta === ultimaScelta) return
  ultimoTilesetMostrato = ts
  ultimaScelta = firmaScelta
  const ctx = telaTileset.getContext('2d')
  if (!ts || !ctx) return

  // Scegliamo l'ingrandimento migliore per stare nel pannello, misurando
  // lo spazio vero a disposizione invece di indovinarlo.
  const scatola = telaTileset.parentElement
  const larghezzaDisponibile = Math.max(120, (scatola?.clientWidth ?? 200) - 8)
  scalaTileset = Math.max(2, Math.min(8, Math.floor(larghezzaDisponibile / ts.larghezza) || 2))

  telaTileset.width = ts.larghezza * scalaTileset
  telaTileset.height = ts.altezza * scalaTileset
  telaTileset.style.width = `${telaTileset.width}px`
  telaTileset.style.height = `${telaTileset.height}px`

  const temporaneo = document.createElement('canvas')
  temporaneo.width = ts.larghezza
  temporaneo.height = ts.altezza
  const ctxTemp = temporaneo.getContext('2d')
  if (!ctxTemp) return
  ctxTemp.putImageData(new ImageData(new Uint8ClampedArray(ts.dati), ts.larghezza, ts.altezza), 0, 0)

  ctx.imageSmoothingEnabled = false
  ctx.clearRect(0, 0, telaTileset.width, telaTileset.height)
  ctx.drawImage(temporaneo, 0, 0, telaTileset.width, telaTileset.height)

  // Evidenzia i tile scelti: uno solo, o piu' d'uno per il pennello misto.
  const colonne = Math.floor(ts.larghezza / LATO_TILE)
  const lato = LATO_TILE * scalaTileset
  for (const indice of tela.tileScelti) {
    const cx = (indice % colonne) * lato
    const cy = Math.floor(indice / colonne) * lato
    ctx.strokeStyle = indice === tela.tileSelezionato ? '#ffd166' : '#e0f8cf'
    ctx.lineWidth = 2
    ctx.strokeRect(cx + 1, cy + 1, lato - 2, lato - 2)
  }

  const totale = colonne * Math.floor(ts.altezza / LATO_TILE)
  elemento('tileset-info').textContent =
    tela.tileScelti.length > 1
      ? t('{nome}: {totale} tile. {scelti} scelti: il pennello li alterna.', {
          nome: t(sessione.nomeTileset),
          totale,
          scelti: tela.tileScelti.length
        })
      : t('{nome}: {totale} tile. Scelto il numero {n}.', {
          nome: t(sessione.nomeTileset),
          totale,
          n: tela.tileSelezionato
        })
}

telaTileset.addEventListener('click', (evento) => {
  const ts = sessione.tileset
  if (!ts) return
  const rect = telaTileset.getBoundingClientRect()
  const colonne = Math.floor(ts.larghezza / LATO_TILE)
  const x = Math.floor((evento.clientX - rect.left) / scalaTileset / LATO_TILE)
  const y = Math.floor((evento.clientY - rect.top) / scalaTileset / LATO_TILE)
  if (x < 0 || y < 0 || x >= colonne) return
  const indice = y * colonne + x
  const totale = colonne * Math.floor(ts.altezza / LATO_TILE)
  if (indice >= totale) return
  scegliTile(indice, evento.shiftKey)
})

const inputFileTileset = elemento<HTMLInputElement>('file-tileset')
elemento('importa-tileset').addEventListener('click', () => inputFileTileset.click())
inputFileTileset.addEventListener('change', async () => {
  const file = inputFileTileset.files?.[0]
  inputFileTileset.value = ''
  if (!file) return
  try {
    const dataUrl = await leggiFileComeDataUrl(file)

    // Se la scena è già disegnata, il nuovo pannello cambia l'aspetto dei tile
    // che ci sono: meglio chiedere prima di sostituirlo.
    const disegnata = sessione.scena.tile.some((valore) => valore >= 0)
    if (disegnata) {
      const risposta = await mostraDialogo(
        t('Sostituire il pannello dei tile?'),
        [
          t(
            'Il PNG diventa il nuovo pannello e il disegno resta dov’è, ma i tile prendono l’aspetto dei nuovi: la scena può cambiare.'
          ),
          t(
            'Se vuoi tenere il pannello attuale e aggiungere solo qualche tile, usa il menu “Aggiungi un kit...”.'
          )
        ],
        [
          { etichetta: t('Annulla', undefined, 'finestra'), valore: 'no' },
          { etichetta: t('Sostituisci'), valore: 'si', primario: true }
        ]
      )
      if (risposta !== 'si') {
        messaggio(t('Import annullato: il pannello dei tile è quello di prima.'))
        return
      }
    }

    const ridotti = await sessione.impostaTilesetDaPng(
      dataUrl,
      file.name.replace(/\.png$/i, '')
    )
    tela.tileScelti = [0]
    tela.tileSelezionato = 0
    disegnaPannelloTileset()
    tela.richiediDisegno()
    messaggio(
      t('Tileset "{file}" caricato. Se le immagini escono sfasate, controlla che ogni tile sia 8x8 pixel.',
        { file: file.name }
      ) +
        (ridotti > 0
          ? ' ' +
            t('{n} tile con più di quattro colori: ho tenuto i quattro più usati.', {
              n: ridotti
            })
          : '')
    )
  } catch (errore) {
    await mostraDialogo(t('Tileset non caricato'), [
      t('Il file scelto non è un’immagine PNG leggibile.'),
      errore instanceof Error ? errore.message : String(errore)
    ])
  }
})

// ------------------------------ Pennello misto ------------------------------

const bottoneMisto = elemento('pennello-misto')
bottoneMisto.addEventListener('click', () => {
  tela.pennelloMisto = !tela.pennelloMisto
  bottoneMisto.classList.toggle('attivo', tela.pennelloMisto)
  messaggio(
    tela.pennelloMisto
      ? t('Pennello misto acceso: con più tile scelti ne alterna uno a caso.')
      : t('Pennello misto spento: usi sempre il primo tile scelto.')
  )
})

// ------------------------------ Kit base ------------------------------

const selettoreKit = elemento<HTMLSelectElement>('kit-categoria')
/** Riempie il menu dei kit. Si rifa' quando cambia la lingua. */
function riempiMenuKit(): void {
  const scelto = selettoreKit.value
  selettoreKit.textContent = ''
  const vuota = document.createElement('option')
  vuota.value = ''
  vuota.textContent = t('Aggiungi un kit...')
  selettoreKit.appendChild(vuota)
  for (const categoria of KIT_BASE) {
    const opzione = document.createElement('option')
    opzione.value = categoria.id
    opzione.textContent = t('{categoria} ({n} tile)', {
      categoria: t(categoria.nome),
      n: categoria.tile.length
    })
    selettoreKit.appendChild(opzione)
  }
  selettoreKit.value = scelto
}

selettoreKit.addEventListener('change', async () => {
  const categoria = trovaCategoria(selettoreKit.value)
  if (!categoria) return
  // Il menu torna sulla voce vuota, pronta per un altro kit.
  selettoreKit.value = ''
  try {
    const nuovi = tilesetDaCategoria(categoria)
    const base = sessione.tileset
    // I tile del kit si aggiungono in coda a quelli già nel pannello: gli
    // indici esistenti non cambiano, quindi il disegno sulla scena resta
    // identico. La funzione scarta i tile che ci sono già.
    const unito = base
      ? unisciTileset(base, nuovi)
      : {
          tileset: nuovi,
          mappa: Array.from({ length: totaleTileTileset(nuovi) }, (_, i) => i)
        }
    const totalePrima = base ? totaleTileTileset(base) : 0
    const arrivati = new Set(unito.mappa.filter((indice) => indice >= totalePrima))

    if (!base || unito.tileset.dati.length !== base.dati.length) {
      await sessione.impostaTilesetDaPng(
        dataUrlDaTileset(unito.tileset),
        sessione.nomeTileset || nomeTilesetKit(categoria)
      )
    }

    // Si comincia dal primo tile del kit appena aggiunto.
    const primo = unito.mappa[0] ?? 0
    tela.tileScelti = [primo]
    tela.tileSelezionato = primo
    disegnaPannelloTileset()
    tela.richiediDisegno()
    const kit = t(categoria.nome)
    messaggio(
      arrivati.size > 0
        ? t('Aggiunti {n} tile del kit "{kit}". Il disegno non cambia: è già scelto il primo tile del kit.', {
            n: arrivati.size,
            kit
          })
        : t('Il kit "{kit}" è già nel pannello: non ho aggiunto niente, il disegno resta com’è.', {
            kit
          })
    )
  } catch (errore) {
    await mostraDialogo(t('Kit non aggiunto'), [
      t('Non sono riuscito a preparare i tile del kit.'),
      errore instanceof Error ? errore.message : String(errore)
    ])
  }
})

// ------------------------------ Strumenti ------------------------------

const bottoniStrumento = Array.from(
  document.querySelectorAll<HTMLButtonElement>('[data-strumento]')
)

function impostaStrumento(nuovo: Strumento): void {
  tela.strumento = nuovo
  for (const b of bottoniStrumento) {
    b.classList.toggle('attivo', b.dataset.strumento === nuovo)
  }
  aggiornaInterfaccia()
}

for (const bottone of bottoniStrumento) {
  bottone.addEventListener('click', () => impostaStrumento(bottone.dataset.strumento as Strumento))
}

// ------------------------------ Nuovi oggetti ------------------------------

const selectTipo = elemento<HTMLSelectElement>('oggetto-tipo')
const inputLarghezza = elemento<HTMLInputElement>('oggetto-larghezza')
const inputAltezza = elemento<HTMLInputElement>('oggetto-altezza')

function sincronizzaNuovoOggetto(): void {
  tela.tipoNuovoOggetto = selectTipo.value as TipoOggetto
  tela.larghezzaNuovoOggetto = Math.max(1, Number.parseInt(inputLarghezza.value, 10) || 2)
  tela.altezzaNuovoOggetto = Math.max(1, Number.parseInt(inputAltezza.value, 10) || 2)
}

selectTipo.addEventListener('change', sincronizzaNuovoOggetto)
inputLarghezza.addEventListener('change', sincronizzaNuovoOggetto)
inputAltezza.addEventListener('change', sincronizzaNuovoOggetto)
sincronizzaNuovoOggetto()

// ------------------------------ Oggetto scelto ------------------------------

const propNome = elemento<HTMLInputElement>('prop-nome')
const propTipo = elemento<HTMLSelectElement>('prop-tipo')
const propX = elemento<HTMLInputElement>('prop-x')
const propY = elemento<HTMLInputElement>('prop-y')
const propW = elemento<HTMLInputElement>('prop-w')
const propH = elemento<HTMLInputElement>('prop-h')

const numero = (valore: string, minimo: number): number =>
  Math.max(minimo, Math.round(Number.parseInt(valore, 10) || minimo))

propNome.addEventListener('change', () => tela.aggiornaOggetto({ nome: propNome.value.trim() || 'Oggetto' }))
propTipo.addEventListener('change', () =>
  tela.aggiornaOggetto({ tipo: propTipo.value as TipoOggetto })
)
propX.addEventListener('change', () => tela.aggiornaOggetto({ x: numero(propX.value, 0) * LATO_TILE }))
propY.addEventListener('change', () => tela.aggiornaOggetto({ y: numero(propY.value, 0) * LATO_TILE }))
propW.addEventListener('change', () =>
  tela.aggiornaOggetto({ w: Math.max(1, numero(propW.value, 1)) * LATO_TILE })
)
propH.addEventListener('change', () =>
  tela.aggiornaOggetto({ h: Math.max(1, numero(propH.value, 1)) * LATO_TILE })
)
elemento('elimina-oggetto').addEventListener('click', () => tela.eliminaOggettoSelezionato())

// ------------------------------ Guide ------------------------------

elemento('cancella-guide').addEventListener('click', () => tela.cancellaGuide())

// ------------------------------ Asset gratuiti ------------------------------

elemento('apri-asset').addEventListener('click', () => apriAsset())

function apriAsset(): void {
  apriFinestraAsset({
    onMessaggio: messaggio,
    onUsaTileset: async (pngDataUrl: string, nome: string) => {
      const ridotti = await sessione.impostaTilesetDaPng(pngDataUrl, nome)
      tela.tileSelezionato = 0
      disegnaPannelloTileset()
      tela.richiediDisegno()
      messaggio(
        t('Tileset "{nome}" caricato dalla tua libreria. Se i tile escono sfasati, controlla che ognuno sia 8x8 pixel.',
          { nome }
        ) +
          (ridotti > 0
            ? ' ' +
              t('{n} tile con più di quattro colori: ho tenuto i quattro più usati.', {
                n: ridotti
              })
            : '')
      )
      aggiornaInterfaccia()
    }
  })
}

elemento('magnete').addEventListener('click', () => {
  tela.magnete = !tela.magnete
  aggiornaInterfaccia()
})

elemento('griglia').addEventListener('click', () => {
  tela.griglia = !tela.griglia
  aggiornaInterfaccia()
})

// ------------------------------ Zoom ------------------------------

elemento('zoom-piu').addEventListener('click', () => tela.cambiaZoom(1.25))
elemento('zoom-meno').addEventListener('click', () => tela.cambiaZoom(1 / 1.25))
elemento('adatta').addEventListener('click', () => tela.adattaAllaFinestra())

// ------------------------------ Dimensioni ------------------------------

const inputColonne = elemento<HTMLInputElement>('colonne')
const inputRighe = elemento<HTMLInputElement>('righe')

function applicaDimensioni(): void {
  const colonne = Number.parseInt(inputColonne.value, 10)
  const righe = Number.parseInt(inputRighe.value, 10)
  if (!Number.isFinite(colonne) || !Number.isFinite(righe)) return
  sessione.cambiaDimensioni(colonne, righe)
  tela.richiediDisegno()
}

inputColonne.addEventListener('change', applicaDimensioni)
inputRighe.addEventListener('change', applicaDimensioni)

// ------------------------------ Annulla / ripeti ------------------------------

elemento('annulla').addEventListener('click', () => {
  if (sessione.annulla()) {
    tela.richiediDisegno()
    messaggio(t('Modifica annullata.'))
  }
})

elemento('ripeti').addEventListener('click', () => {
  if (sessione.ripeti()) {
    tela.richiediDisegno()
    messaggio(t('Modifica ripetuta.'))
  }
})

// ------------------------------ Progetto: apri / salva ------------------------------

async function apriProgetto(): Promise<void> {
  const aperto = await window.scena.progetto.apri()
  if (!aperto) return
  try {
    await sessione.daJson(aperto.contenuto)
    sessione.percorso = aperto.percorso
    tela.adattaAllaFinestra()
    disegnaPannelloTileset()
    messaggio(t('Progetto aperto: {percorso}', { percorso: aperto.percorso }))
    aggiornaInterfaccia()
  } catch (errore) {
    await mostraDialogo(t('Progetto non aperto'), [
      errore instanceof Error ? errore.message : String(errore)
    ])
  }
}

async function salvaProgetto(): Promise<void> {
  const percorso = await sessione.salvaSuFile(sessione.percorso)
  if (percorso) messaggio(t('Progetto salvato in {percorso}', { percorso }))
  aggiornaInterfaccia()
}

elemento('apri').addEventListener('click', () => void apriProgetto())
elemento('salva').addEventListener('click', () => void salvaProgetto())

// ------------------------------ Esporta PNG ------------------------------

elemento('esporta-png').addEventListener('click', () => void esportaPng())

/**
 * Prepara i pixel dello sfondo e controlla che rispettino le regole di GB Studio.
 * Separata dall'esportazione vera per poterla provare senza aprire finestre.
 */
async function preparaPng(): Promise<{
  byte: Uint8Array
  larghezza: number
  altezza: number
  tavolozze: number
  colori: number
  tileUnici: number
  esito: ReturnType<typeof validaSfondo>
}> {
  const scena = sessione.scena
  const larghezza = scena.colonne * LATO_TILE
  const altezza = scena.righe * LATO_TILE
  const pixels = componiPixels(scena, sessione.tileset)

  // I colori veri della scena: le tavolozze in uso, quante sono e se qualche
  // tile sfora i quattro colori.
  const analisi = analizzaColoriScena(scena, sessione.tileset)
  const tileUnici = contaTileUnici(scena)
  return {
    byte: await pngDaPixels(pixels, larghezza, altezza),
    larghezza,
    altezza,
    tavolozze: analisi.tavolozze.length,
    colori: analisi.colori,
    tileUnici,
    esito: validaSfondo({
      larghezza,
      altezza,
      tileUnici,
      tileTroppiColori: analisi.tileTroppiColori,
      tavolozze: analisi.tavolozze.length
    })
  }
}

async function esportaPng(): Promise<void> {
  const preparato = await preparaPng()

  if (!preparato.esito.valido) {
    await mostraDialogo(t('Non posso ancora esportare'), [
      `La scena misura ${preparato.larghezza} x ${preparato.altezza} pixel. ` +
        t('GB Studio ha alcune regole precise.'),
      ...preparato.esito.errori
    ])
    return
  }

  if (preparato.esito.avvisi.length > 0) {
    const scelta = await mostraDialogo(t('Attenzione, ma si può fare'), preparato.esito.avvisi, [
      { etichetta: t('Annulla', undefined, 'finestra'), valore: 'annulla' },
      { etichetta: t('Esporta lo stesso'), valore: 'ok', primario: true }
    ])
    if (scelta !== 'ok') return
  }

  try {
    const percorso = await window.scena.png.esporta(preparato.byte, 'sfondo.png')
    if (percorso) {
      messaggio(t('Sfondo esportato: {percorso}', { percorso }))
      await mostraDialogo(t('Sfondo esportato'), [
        `Salvato in: ${percorso}`,
        `Misura: ${preparato.larghezza} x ${preparato.altezza} pixel, ${preparato.tileUnici} tile diversi.`,
        t('Per usarlo in GB Studio: copia il PNG nella cartella assets/backgrounds del tuo progetto.')
      ])
    }
  } catch (errore) {
    await mostraDialogo(t('Esportazione non riuscita'), [
      errore instanceof Error ? errore.message : String(errore)
    ])
  }
}

// ------------------------------ Copia / incolla / cancella ------------------------------

function copia(): void {
  tela.copia()
}

function incolla(): void {
  tela.incollaDaAppunti()
  impostaStrumento('selezione')
}

function cancella(): void {
  if (tela.strumento === 'oggetti' && tela.eliminaOggettoSelezionato()) return
  if (tela.svuotaSelezione()) {
    messaggio(t('Area svuotata. Ctrl+Z per tornare indietro.'))
  }
}

// ------------------------------ Tastiera ------------------------------

window.addEventListener('keydown', (evento) => {
  const bersaglio = evento.target as HTMLElement | null
  const inCampoDiTesto =
    bersaglio instanceof HTMLInputElement ||
    bersaglio instanceof HTMLSelectElement ||
    bersaglio instanceof HTMLTextAreaElement

  if (evento.code === 'Space' && !inCampoDiTesto) {
    evento.preventDefault()
    if (modo === 'asset') editorAsset().impostaSpazio(true)
    else tela.impostaSpazio(true)
    return
  }

  if (inCampoDiTesto) return

  const ctrl = evento.ctrlKey || evento.metaKey
  const tasto = evento.key.toLowerCase()

  // Tasti rapidi per i tile: 1-9 prendono i primi nove, [ e ] girano la lista.
  const totale = totaleTileDisponibili()
  if (!ctrl && /^[1-9]$/.test(tasto) && totale > 0) {
    const indice = Number(tasto) - 1
    if (indice < totale) {
      evento.preventDefault()
      scegliTile(indice, evento.shiftKey)
      return
    }
  }
  if (!ctrl && (tasto === '[' || tasto === ']') && totale > 0) {
    evento.preventDefault()
    const passo = tasto === ']' ? 1 : -1
    scegliTile((tela.tileSelezionato + passo + totale) % totale, false)
    return
  }

  if (ctrl && (tasto === '1' || tasto === '2')) {
    evento.preventDefault()
    impostaModo(tasto === '1' ? 'scena' : 'asset')
    return
  }

  // Nella modalita' asset annulla e ripeti riguardano il disegno, non la scena.
  if (modo === 'asset' && ctrl && (tasto === 'z' || tasto === 'y')) {
    evento.preventDefault()
    if (tasto === 'z' && !evento.shiftKey) editorAsset().annulla()
    else editorAsset().ripeti()
    return
  }

  if (ctrl && tasto === 'z') {
    evento.preventDefault()
    if (evento.shiftKey) {
      if (sessione.ripeti()) tela.richiediDisegno()
    } else if (sessione.annulla()) {
      tela.richiediDisegno()
    }
    return
  }
  if (ctrl && tasto === 'y') {
    evento.preventDefault()
    if (sessione.ripeti()) tela.richiediDisegno()
    return
  }
  if (ctrl && tasto === 'c') {
    evento.preventDefault()
    copia()
    return
  }
  if (ctrl && tasto === 'v') {
    evento.preventDefault()
    incolla()
    return
  }
  if (ctrl && tasto === 's') {
    evento.preventDefault()
    void salvaProgetto()
    return
  }
  if (ctrl && tasto === 'o') {
    evento.preventDefault()
    void apriProgetto()
    return
  }
  if (ctrl && tasto === '0') {
    evento.preventDefault()
    tela.adattaAllaFinestra()
    return
  }
  if (ctrl && (tasto === '+' || tasto === '=')) {
    evento.preventDefault()
    tela.cambiaZoom(1.25)
    return
  }
  if (ctrl && tasto === '-') {
    evento.preventDefault()
    tela.cambiaZoom(1 / 1.25)
    return
  }

  if (tasto === 'f1') {
    evento.preventDefault()
    void apriInformazioni()
    return
  }

  switch (tasto) {
    case 'p':
      impostaStrumento('pennello')
      return
    case 'e':
      impostaStrumento('gomma')
      return
    case 'f':
      impostaStrumento('riempi')
      return
    case 's':
      impostaStrumento('selezione')
      return
    case 'o':
      impostaStrumento('oggetti')
      return
    case 'm':
      tela.magnete = !tela.magnete
      aggiornaInterfaccia()
      return
    case 'g':
      tela.griglia = !tela.griglia
      aggiornaInterfaccia()
      return
    case 'delete':
    case 'backspace':
      evento.preventDefault()
      cancella()
      return
    case 'escape':
      if (elemento('velo-informazioni').classList.contains('aperto')) {
        chiudiInformazioni()
        return
      }
      if (!tela.annullaIncolla()) {
        tela.deseleziona()
        messaggio(t('Selezione annullata.'))
      }
      aggiornaInterfaccia()
      return
    default:
      return
  }
})

window.addEventListener('keyup', (evento) => {
  if (evento.code !== 'Space') return
  tela.impostaSpazio(false)
  if (modo === 'asset') editorAsset().impostaSpazio(false)
})

// ------------------------------ Comandi dal menu ------------------------------

window.menuScena.ascolta((azione) => {
  switch (azione) {
    case 'annulla':
      if (sessione.annulla()) tela.richiediDisegno()
      break
    case 'ripeti':
      if (sessione.ripeti()) tela.richiediDisegno()
      break
    case 'apri':
      void apriProgetto()
      break
    case 'salva':
      void salvaProgetto()
      break
    case 'esporta-png':
      void esportaPng()
      break
    case 'copia':
      copia()
      break
    case 'incolla':
      incolla()
      break
    case 'adatta':
      tela.adattaAllaFinestra()
      break
    default:
      break
  }
})

// ------------------------------ Aggiornamento interfaccia ------------------------------

const campioni = elemento('campioni-colori')
const infoTavolozze = elemento('tavolozze-info')
let firmaTavolozze = ''

/**
 * Disegna le tavolozze che la scena sta usando davvero: un gruppetto di
 * quadratini per ogni tavolozza, con il conteggio e il limite di GB Studio.
 */
function disegnaTavolozzeScena(): void {
  const analisi = analizzaColoriScena(sessione.scena, sessione.tileset)
  const firma = analisi.tavolozze.map((tavolozza) => tavolozza.colori.join(',')).join('|')
  if (firma === firmaTavolozze) return
  firmaTavolozze = firma

  campioni.innerHTML = ''
  for (const tavolozza of analisi.tavolozze) {
    const gruppo = document.createElement('div')
    gruppo.className = 'tavolozza-scena'
    gruppo.title = tavolozza.colori.join('  ')
    for (const colore of tavolozza.colori) {
      const quadrato = document.createElement('span')
      quadrato.className = 'colore-tavolozza'
      quadrato.style.background = colore
      gruppo.appendChild(quadrato)
    }
    campioni.appendChild(gruppo)
  }

  const usate = analisi.tavolozze.length
  infoTavolozze.textContent =
    usate === 0
      ? t('Scena vuota: appena disegni, qui compaiono le tavolozze in uso.')
      : usate > 8
        ? t('Tavolozze in uso: {n}, troppe. GB Studio ne accetta al massimo 8 per scena: togli le categorie che non usi dal pannello dei tile.', {
            n: usate
          })
        : t('Tavolozze in uso: {n} su 8, {colori} colori in tutto.', { n: usate, colori: analisi.colori })
}

let ultimoAggiornamento = 0

/**
 * Rifa' il pannello adesso, senza aspettare il turno: serve dopo aver aperto
 * un progetto, quando i numeri a schermo sono tutti da rinnovare.
 */
function aggiornaInterfacciaSubito(): void {
  ultimoAggiornamento = 0
  aggiornaInterfaccia()
}

function aggiornaInterfaccia(): void {
  // Evita di rifare tutto cento volte al secondo mentre trascini.
  const adesso = performance.now()
  if (adesso - ultimoAggiornamento < 16) return
  ultimoAggiornamento = adesso

  disegnaTavolozzeScena()
  elemento('annulla').toggleAttribute('disabled', !sessione.cronologia.puoAnnullare)
  elemento('ripeti').toggleAttribute('disabled', !sessione.cronologia.puoRipetere)
  elemento('magnete').classList.toggle('attivo', tela.magnete)
  elemento('griglia').classList.toggle('attivo', tela.griglia)
  elemento('pennello-misto').classList.toggle('attivo', tela.pennelloMisto)
  elemento('timbro-salva').toggleAttribute('disabled', !tela.bloccoSelezionato())
  elemento('zoom-valore').textContent = `${tela.percentualeZoom}%`

  if (document.activeElement !== inputColonne) inputColonne.value = String(sessione.scena.colonne)
  if (document.activeElement !== inputRighe) inputRighe.value = String(sessione.scena.righe)

  const larghezza = sessione.scena.colonne * LATO_TILE
  const altezza = sessione.scena.righe * LATO_TILE
  const unici = contaTileUnici(sessione.scena)
  const schermate = Math.ceil(larghezza / 160) * Math.ceil(altezza / 144)

  const misure = {
    colonne: sessione.scena.colonne,
    righe: sessione.scena.righe,
    larghezza,
    altezza,
    unici
  }
  elemento('riepilogo-scena').textContent =
    schermate === 1
      ? t(
          '{colonne} x {righe} tile = {larghezza} x {altezza} pixel. {unici} tile diversi. Occupa {n} schermata Game Boy.',
          { ...misure, n: schermate }
        )
      : t(
          '{colonne} x {righe} tile = {larghezza} x {altezza} pixel. {unici} tile diversi. Occupa {n} schermate Game Boy.',
          { ...misure, n: schermate }
        )

  elemento('salvataggio').textContent = sessione.ultimoSalvataggio
    ? t('Salvato alle {ora}', {
        ora: new Date(sessione.ultimoSalvataggio).toLocaleTimeString(
          linguaAttuale() === 'it' ? 'it-IT' : 'en-GB',
          { hour: '2-digit', minute: '2-digit' }
        )
      })
    : t('Non ancora salvato')

  if (sessione.erroreSalvataggio) {
    elemento('salvataggio').textContent = t('Errore di salvataggio: {errore}', {
      errore: sessione.erroreSalvataggio
    })
  }

  aggiornaSezioneOggetti()
  aggiornaElencoOggetti()
  aggiornaGuide()
  aggiornaSezioneGb()
  aggiornaInterfacciaAsset()
  disegnaPannelloTileset()
}


// ------------------------------ Modalita' asset ------------------------------

const telaAsset = elemento<HTMLCanvasElement>('tela-asset')
let editor: EditorDisegno | null = null
const campioniAsset = elemento('asset-palette')
const bottoniColore: HTMLButtonElement[] = []

/** L'editor dei pixel si prepara la prima volta che serve. */
function editorAsset(): EditorDisegno {
  if (!editor) {
    editor = new EditorDisegno(
      { onMessaggio: messaggio, onCambia: () => aggiornaInterfacciaAsset() },
      telaAsset
    )
    disegnaPaletteAsset()
  }
  return editor
}

const menuTavolozze = elemento<HTMLSelectElement>('asset-tavolozza')

/** Riempie il menu delle tavolozze, nella lingua scelta. */
function riempiMenuTavolozze(): void {
  const scelta = menuTavolozze.value
  menuTavolozze.textContent = ''
  for (const tavolozza of TAVOLOZZE) {
    const opzione = document.createElement('option')
    opzione.value = tavolozza.id
    opzione.textContent = t(tavolozza.nome)
    menuTavolozze.appendChild(opzione)
  }
  menuTavolozze.value = scelta || (editor ? editor.tavolozza.id : TAVOLOZZA_BASE.id)
}

menuTavolozze.addEventListener('change', () => {
  editorAsset().impostaTavolozza(trovaTavolozza(menuTavolozze.value))
  disegnaPaletteAsset()
  aggiornaInterfacciaAsset()
  messaggio(
    t('Tavolozza "{nome}" scelta: i quattro colori sono qui sotto.', {
      nome: t(editorAsset().tavolozza.nome)
    })
  )
})

/** I quattro campioni di colore della tavolozza scelta, piu' il trasparente. */
function disegnaPaletteAsset(): void {
  if (!editor) return
  campioniAsset.innerHTML = ''
  bottoniColore.length = 0
  rgbTavolozza(editor.tavolozza).forEach((rgb, indice) => {
    const colore = hexDaRgb(rgb[0], rgb[1], rgb[2])
    const bottone = document.createElement('button')
    bottone.className = 'campione-colore'
    bottone.style.background = colore
    bottone.title = t('Colore {n}: {codice}', { n: indice + 1, codice: colore })
    bottone.addEventListener('click', () => editorAsset().impostaColore(indice))
    campioniAsset.appendChild(bottone)
    bottoniColore.push(bottone)
  })

  // Il quinto campione e' il buco: serve agli sprite, che su Game Boy hanno
  // lo sfondo trasparente.
  const trasparente = document.createElement('button')
  trasparente.className = 'campione-colore trasparente'
  trasparente.title = t('Trasparente: qui non c’è colore')
  trasparente.addEventListener('click', () => editorAsset().impostaColore(TRASPARENTE))
  campioniAsset.appendChild(trasparente)
  bottoniColore.push(trasparente)
}

/** Rinfresca i numeri e i pulsanti della modalita' asset. */
function aggiornaInterfacciaAsset(): void {
  if (!editor) return
  elemento('asset-info').textContent = editor.riepilogo
  elemento('asset-annulla').toggleAttribute('disabled', !editor.puoAnnullare)
  elemento('asset-ripeti').toggleAttribute('disabled', !editor.puoRipetere)
  bottoniColore.forEach((bottone, indice) => {
    bottone.classList.toggle('scelto', indice === editor?.colore)
  })
}

function impostaModo(nuovo: 'scena' | 'asset'): void {
  modo = nuovo
  elemento('corpo-scena').hidden = nuovo !== 'scena'
  elemento('corpo-asset').hidden = nuovo !== 'asset'
  elemento('modo-scena').classList.toggle('attivo', nuovo === 'scena')
  elemento('modo-asset').classList.toggle('attivo', nuovo === 'asset')
  // I comandi della scena spariscono quando si disegna un asset.
  document.body.classList.toggle('modo-asset', nuovo === 'asset')
  if (nuovo === 'asset') {
    editorAsset().adatta()
    messaggio(
      t('Modalità asset: disegna i pixel, poi salva nella libreria o usa il disegno come tileset.')
    )
  } else {
    tela.richiediDisegno()
    messaggio(t('Modalità scena: qui componi lo sfondo con i tile.'))
  }
}

elemento('modo-scena').addEventListener('click', () => impostaModo('scena'))
elemento('modo-asset').addEventListener('click', () => impostaModo('asset'))

// Le dimensioni del disegno.
elemento('asset-ridimensiona').addEventListener('click', () => {
  const colonne = numero(elemento<HTMLInputElement>('asset-colonne').value, 1)
  const righe = numero(elemento<HTMLInputElement>('asset-righe').value, 1)
  editorAsset().cambiaDimensioni(colonne, righe)
})

// Gli strumenti del disegno.
const bottoniStrumentoAsset = Array.from(
  document.querySelectorAll<HTMLButtonElement>('[data-strumento-asset]')
)

function impostaStrumentoAsset(nuovo: StrumentoDisegno): void {
  editorAsset().impostaStrumento(nuovo)
  for (const bottone of bottoniStrumentoAsset) {
    bottone.classList.toggle('attivo', bottone.dataset.strumentoAsset === nuovo)
  }
}

for (const bottone of bottoniStrumentoAsset) {
  bottone.addEventListener('click', () => {
    impostaStrumentoAsset((bottone.dataset.strumentoAsset ?? 'pennello') as StrumentoDisegno)
  })
}

// Le azioni sul disegno.
elemento('asset-specchia').addEventListener('click', () => editorAsset().specchiaDisegno())
elemento('asset-inverti').addEventListener('click', () => editorAsset().invertiColori())
elemento('asset-contorno').addEventListener('click', () => editorAsset().aggiungiContorno())
elemento('asset-svuota').addEventListener('click', () => editorAsset().svuota(3))
elemento('asset-annulla').addEventListener('click', () => editorAsset().annulla())
elemento('asset-ripeti').addEventListener('click', () => editorAsset().ripeti())

function nomeAsset(): string {
  return elemento<HTMLInputElement>('asset-nome').value.trim() || 'mio-asset'
}

elemento('asset-salva').addEventListener('click', async () => {
  const e = editorAsset()
  try {
    const png = await e.png()
    const voce = await window.scena.asset.libreria.salvaDisegno({
      nome: nomeAsset(),
      png,
      larghezza: e.disegno.colonne,
      altezza: e.disegno.righe
    })
    messaggio(t('Asset "{nome}" salvato nella tua libreria.', { nome: voce.nome }))
    elemento('asset-messaggio').textContent = `Salvato in: ${voce.file}`
  } catch (errore) {
    await mostraDialogo(t('Non sono riuscito a salvare l’asset'), [
      t('Il disegno è ancora qui: puoi riprovare.'),
      errore instanceof Error ? errore.message : String(errore)
    ])
  }
})

elemento('asset-usa').addEventListener('click', async () => {
  const e = editorAsset()
  if (!e.adattoComeTileset) {
    await mostraDialogo(t('Misure non adatte a un tileset'), [
      `Il disegno misura ${e.disegno.colonne} x ${e.disegno.righe} pixel.`,
      t('Per usarlo come tileset servono misure multiple di 8, per esempio 32 x 16 oppure 64 x 64.'),
      t('Cambia le dimensioni qui a sinistra e riprova.')
    ])
    return
  }
  // Uno sfondo non puo' avere buchi: prima di usarlo come tileset li chiudo.
  const buchi = e.contaTrasparenti()
  if (buchi > 0) e.chiudiTrasparenti()
  try {
    await sessione.impostaTilesetDaPng(await e.dataUrl(), 'Il mio asset')
    tela.tileScelti = [0]
    tela.tileSelezionato = 0
    disegnaPannelloTileset()
    tela.richiediDisegno()
    impostaModo('scena')
    messaggio(
      buchi > 0
        ? t(
            'Il tuo disegno è ora il tileset della scena. Aveva {n} pixel trasparenti: per uno sfondo li ho riempiti con il colore più chiaro.',
            { n: buchi }
          )
        : t('Il tuo disegno è ora il tileset della scena: scegli un tile e disegna.')
    )
  } catch (errore) {
    await mostraDialogo(t('Disegno non usabile come tileset'), [
      errore instanceof Error ? errore.message : String(errore)
    ])
  }
})

elemento('asset-sfondo-trasparente').addEventListener('click', () => {
  const e = editorAsset()
  const quanti = e.sfondoTrasparente()
  if (quanti === 0) {
    messaggio(t('Lo sfondo è già trasparente, non c’è niente da bucare.'))
    return
  }
  messaggio(
    t(
      'Sfondo reso trasparente su {n} pixel: la figura resta, il resto diventa un buco.',
      { n: quanti }
    )
  )
})

elemento('asset-esporta').addEventListener('click', async () => {
  const e = editorAsset()
  try {
    const percorso = await window.scena.png.esporta(await e.png(), `${nomeAsset()}.png`)
    if (percorso) messaggio(t('PNG salvato in {percorso}', { percorso }))
  } catch (errore) {
    await mostraDialogo(t('Non sono riuscito a esportare il PNG'), [
      errore instanceof Error ? errore.message : String(errore)
    ])
  }
})

elemento('asset-tipo').addEventListener('change', () => {
  const tipo = elemento<HTMLSelectElement>('asset-tipo').value
  const suggerimenti: Record<string, string> = {
    sprite: t('Per uno sprite: 16 x 16 è la misura più comune, 8 x 8 per gli oggetti piccoli.'),
    tileset: t('Per un tileset: 64 x 64 (8 x 8 tile) oppure 128 x 64. Le misure devono essere multiple di 8.'),
    sfondo: t('Per uno sfondo: 160 x 144 è una schermata Game Boy. Puoi farlo più largo.')
  }
  elemento('asset-messaggio').textContent = suggerimenti[tipo] ?? ''
})



// ------------------------------ Timbri (prefab) ------------------------------

const elencoTimbri = elemento('elenco-timbri')
const inputNomeTimbro = elemento<HTMLInputElement>('timbro-nome')
const bottoneSalvaTimbro = elemento<HTMLButtonElement>('timbro-salva')
let timbri: Timbro[] = []

/** Rifa' l'elenco dei timbri sullo schermo. */
function disegnaTimbri(): void {
  elencoTimbri.innerHTML = ''

  if (timbri.length === 0) {
    const nota = document.createElement('p')
    nota.className = 'nota'
    nota.textContent = t('Nessun timbro salvato: seleziona un pezzo di scena e salvalo qui.')
    elencoTimbri.appendChild(nota)
    return
  }

  timbri.forEach((timbro, indice) => {
    const scheda = document.createElement('div')
    scheda.className = 'scheda-timbro'

    const usa = document.createElement('button')
    usa.className = 'usa'

    // La miniatura: quella salvata col timbro, oppure ridisegnata adesso se
    // il timbro e' vecchio e non ce l'ha.
    const miniatura = document.createElement('img')
    miniatura.className = 'miniatura'
    miniatura.alt = ''
    const disegnino = timbro.anteprima ?? anteprimaDaBlocco(sessione.tileset, timbro.blocco)
    if (disegnino) {
      miniatura.src = disegnino
    } else {
      miniatura.classList.add('vuota')
      miniatura.title = t('Miniatura non disponibile con questo tileset')
    }

    const testi = document.createElement('div')
    testi.className = 'testi'
    const titolo = document.createElement('strong')
    titolo.textContent = timbro.nome
    const misura = document.createElement('span')
    misura.textContent = descriviTimbro(timbro)
    const invito = document.createElement('span')
    invito.className = 'invito'
    invito.textContent = t('Clicca per usarlo')
    testi.append(titolo, misura, invito)

    usa.append(miniatura, testi)
    usa.title = `Prendi il timbro "${timbro.nome}" e posalo sulla scena`
    usa.addEventListener('click', () => usaTimbro(timbro))

    const togli = document.createElement('button')
    togli.className = 'togli'
    togli.textContent = '×'
    togli.title = t('Elimina questo timbro')
    togli.addEventListener('click', () => void eliminaTimbro(indice))

    scheda.append(usa, togli)
    elencoTimbri.appendChild(scheda)
  })
}

async function caricaTimbri(): Promise<void> {
  timbri = normalizzaElencoTimbri(await window.scena.timbri.leggi())
  disegnaTimbri()
}

/** Prende un timbro e lo mette in mano al mouse, pronto da posare. */
function usaTimbro(timbro: Timbro): void {
  if (tela.impostaTimbro(timbro)) {
    messaggio(
      t('Timbro "{nome}" pronto: clicca sulla scena per posarlo. Esc annulla.', {
        nome: timbro.nome
      })
    )
  }
}

async function eliminaTimbro(indice: number): Promise<void> {
  timbri = timbri.filter((_, posizione) => posizione !== indice)
  await window.scena.timbri.salva(timbri)
  disegnaTimbri()
  messaggio(t('Timbro eliminato dall’elenco.'))
}

/** Salva la selezione attuale come timbro riutilizzabile. */
async function salvaTimbroDallaSelezione(): Promise<void> {
  const blocco = tela.bloccoSelezionato()
  if (!blocco) {
    messaggio(t('Prima seleziona un pezzo di scena con lo strumento Selezione.'))
    return
  }
  // La miniatura si scatta adesso: cosi' la scheda mostra il disegno anche
  // se piu' tardi cambi tileset.
  const anteprima = anteprimaDaBlocco(sessione.tileset, blocco)
  const timbro = normalizzaTimbro({ nome: inputNomeTimbro.value, blocco, anteprima })
  if (!timbro) {
    await mostraDialogo(t('Timbro non salvato'), [
      t('La selezione non ha una forma valida.'),
      t('Riprova a trascinare un rettangolo sulla scena.')
    ])
    return
  }

  // Un timbro con lo stesso nome viene sostituito: niente doppioni.
  timbri = [timbro, ...timbri.filter((t) => t.nome !== timbro.nome)]
  await window.scena.timbri.salva(timbri)
  disegnaTimbri()
  messaggio(
    t('Timbro "{nome}" salvato ({misura}). Cliccalo per riusarlo.', {
      nome: timbro.nome,
      misura: descriviTimbro(timbro)
    })
  )
}

bottoneSalvaTimbro.addEventListener('click', () => void salvaTimbroDallaSelezione())

// ------------------------------ Edifici pronti ------------------------------

const selettoreStile = elemento<HTMLSelectElement>('ed-stile')
/** Riempie il menu degli stili di edificio. */
function riempiMenuStile(): void {
  const scelto = selettoreStile.value
  selettoreStile.textContent = ''
  for (const stile of STILI) {
    const opzione = document.createElement('option')
    opzione.value = stile.id
    opzione.textContent = t(stile.nome)
    selettoreStile.appendChild(opzione)
  }
  selettoreStile.value = scelto
}

function modelloDalModulo(): ModelloEdificio {
  return normalizzaModello({
    nome: elemento<HTMLInputElement>('ed-nome').value,
    stile: selettoreStile.value as StileEdificio,
    piani: numero(elemento<HTMLInputElement>('ed-piani').value, 1),
    larghezza: numero(elemento<HTMLInputElement>('ed-larghezza').value, 4),
    ascensore: elemento<HTMLInputElement>('ed-ascensore').checked,
    scale: elemento<HTMLInputElement>('ed-scale').checked,
    rooftop: elemento<HTMLInputElement>('ed-rooftop').checked
  })
}

function aggiornaRiepilogoEdificio(): void {
  const modello = modelloDalModulo()
  const misura = misuraBlocco(modello)
  const scene = modello.piani + (modello.rooftop ? 1 : 0)
  elemento('ed-riepilogo').textContent = t(
    '{modello}. Blocco di {colonne} x {righe} tile, {scene} stanze pronte.',
    {
      modello: descriviModello(modello),
      colonne: misura.colonne,
      righe: misura.righe,
      scene
    }
  )
}

for (const id of ['ed-nome', 'ed-piani', 'ed-larghezza', 'ed-scale', 'ed-ascensore', 'ed-rooftop']) {
  elemento(id).addEventListener('input', aggiornaRiepilogoEdificio)
  elemento(id).addEventListener('change', aggiornaRiepilogoEdificio)
}
selettoreStile.addEventListener('change', aggiornaRiepilogoEdificio)

function apriModuloEdificio(): void {
  elemento('velo-edificio').classList.add('aperto')
  aggiornaRiepilogoEdificio()
  elemento<HTMLInputElement>('ed-nome').focus()
}

function chiudiModuloEdificio(): void {
  elemento('velo-edificio').classList.remove('aperto')
}

elemento('crea-edificio').addEventListener('click', apriModuloEdificio)
elemento('ed-annulla').addEventListener('click', chiudiModuloEdificio)

/**
 * Aggiunge i tile dell'edificio al tileset della scena, senza spostare quelli
 * che ci sono già, e mette il blocco in mano al mouse: il clic successivo lo
 * posa e aggiunge l'uscita della porta.
 */
/**
 * Mette i tile nuovi nel tileset della scena senza spostare quelli che ci sono
 * già e restituisce il blocco con gli indici aggiornati, pronto da posare.
 * La usano sia gli edifici sia gli asset pronti.
 */
async function bloccoDaPosare(
  tilesetNuovo: Tileset,
  blocco: BloccoTile,
  nomeSeNuovo: string
): Promise<BloccoTile> {
  const base = sessione.tileset
  const unito = base
    ? unisciTileset(base, tilesetNuovo)
    : {
        tileset: tilesetNuovo,
        mappa: Array.from({ length: totaleTileTileset(tilesetNuovo) }, (_, i) => i)
      }
  if (!base || unito.tileset.dati.length !== base.dati.length) {
    await sessione.impostaTilesetDaPng(dataUrlDaTileset(unito.tileset), sessione.nomeTileset || nomeSeNuovo)
  }

  return {
    w: blocco.w,
    h: blocco.h,
    dati: blocco.dati.map((numero) => (numero < 0 ? -1 : unito.mappa[numero] ?? -1))
  }
}

async function preparaPosamento(generato: EdificioGenerato): Promise<void> {
  const blocco = await bloccoDaPosare(
    generato.tileset,
    generato.blocco,
    t('Edificio: {nome}', { nome: generato.modello.nome })
  )
  const { nome } = generato.modello
  const porta = generato.blocco.porta

  tela.impostaBlocco(blocco, (x, y) => {
    sessione.oggetti.push({
      id: `edificio-${nome}-porta-${sessione.oggetti.length}`,
      tipo: 'uscita',
      nome: t('Entra in {nome}', { nome }),
      x: (x + porta.x) * LATO_TILE,
      y: (y + porta.y) * LATO_TILE,
      w: LATO_TILE,
      h: LATO_TILE
    })
    messaggio(
      t('Edificio "{nome}" posato: la porta è pronta. Le stanze sono nel pannello Edifici.', {
        nome
      })
    )
  })
}

async function creaEdificio(): Promise<void> {
  const modello = modelloDalModulo()
  const generato = generaEdificio(modello)
  const png = dataUrlDaTileset(generato.tileset)
  chiudiModuloEdificio()
  try {
    // Le stanze: vuote, con porta, scale e ascensore, ognuna col suo tileset.
    const scene = generato.piani.map((piano) => ({
      nome: piano.nome,
      json: jsonProgetto({
        scena: piano.scena,
        oggetti: piano.oggetti,
        guide: [],
        tilesetPng: png,
        nomeTileset: `Edificio: ${modello.nome}`,
        gbStudio: { percorsoProgetto: sessione.gbStudio.percorsoProgetto, nomeSfondo: null }
      })
    }))

    await window.scena.edifici.crea({
      nome: modello.nome,
      riepilogo: descriviModello(modello),
      modello,
      piani: scene
    })

    await aggiornaElencoEdifici()
    await preparaPosamento(generato)
    messaggio(
      t(
        'Edificio "{nome}" creato. Clicca sulla mappa per posarlo: le {n} stanze sono nel pannello Edifici.',
        { nome: modello.nome, n: generato.piani.length }
      )
    )
  } catch (errore) {
    await mostraDialogo(t('Non sono riuscito a creare l’edificio'), [
      t('La scena e i tuoi disegni sono ancora qui.'),
      errore instanceof Error ? errore.message : String(errore)
    ])
  }
}

/** Prepare un edificio già creato per posarlo di nuovo sulla mappa. */
async function posizionaEdificio(modello: Record<string, unknown>): Promise<void> {
  const generato = generaEdificio(modello as Partial<ModelloEdificio>)
  await preparaPosamento(generato)
  messaggio(
    t('Edificio "{nome}" pronto: clicca sulla mappa per posarlo.', { nome: generato.modello.nome })
  )
}

elemento('ed-crea').addEventListener('click', () => void creaEdificio())

const elencoEdifici = elemento('elenco-edifici')
let firmaEdifici = ''

/** Apre una delle scene dell'edificio (l'esterno o un piano). */
async function apriScenaEdificio(cartella: string, file: string, nome: string): Promise<void> {
  try {
    await sessione.salvaSubito()
    const testo = await window.scena.edifici.apri(cartella, file)
    await sessione.daJson(testo)
    disegnaPannelloTileset()
    tela.adattaAllaFinestra()
    aggiornaInterfacciaSubito()
    messaggio(
      t('Aperta la scena "{nome}". L’elenco Edifici resta qui per tornare indietro.', {
        nome
      })
    )
  } catch (errore) {
    await mostraDialogo(t('Scena non aperta'), [
      t('Il file della scena non è leggibile.'),
      errore instanceof Error ? errore.message : String(errore)
    ])
  }
}

async function aggiornaElencoEdifici(): Promise<void> {
  const edifici = await window.scena.edifici.elenca()
  const firma = edifici.map((e) => `${e.cartella}:${e.piani.length}`).join('|')
  if (firma === firmaEdifici) return
  firmaEdifici = firma
  elencoEdifici.innerHTML = ''

  if (edifici.length === 0) {
    const nota = document.createElement('p')
    nota.className = 'nota'
    nota.textContent = t('Nessun edificio creato finora.')
    elencoEdifici.appendChild(nota)
    return
  }

  for (const edificio of edifici) {
    const scheda = document.createElement('div')
    scheda.className = 'scheda-edificio'

    const titolo = document.createElement('strong')
    titolo.textContent = edificio.nome
    const dettaglio = document.createElement('span')
    dettaglio.className = 'nota'
    dettaglio.textContent = edificio.riepilogo

    const azioni = document.createElement('div')
    azioni.className = 'azioni'

    // Il blocco si può posare quante volte serve: la stanza resta una sola.
    const posiziona = document.createElement('button')
    posiziona.textContent = t('Posiziona')
    posiziona.title = t('Prendi l’edificio e posalo sulla mappa')
    posiziona.addEventListener('click', () => void posizionaEdificio(edificio.modello))
    azioni.appendChild(posiziona)

    for (const piano of edificio.piani) {
      const bottone = document.createElement('button')
      bottone.textContent = piano.nome
      bottone.title = `Apri la scena: ${piano.nome}`
      bottone.addEventListener('click', () => {
        void apriScenaEdificio(edificio.cartella, piano.file, piano.nome)
      })
      azioni.appendChild(bottone)
    }

    scheda.append(titolo, dettaglio, azioni)
    elencoEdifici.appendChild(scheda)
  }
}

// ------------------------------ Asset pronti ------------------------------

const elencoAssetPronti = elemento('elenco-asset-pronti')
const menuAmbienti = elemento<HTMLSelectElement>('asset-ambiente')

/** Riempie l'elenco degli ambienti (casa, strada, parco...) e le schede. */
function aggiornaAssetPronti(): void {
  const scelto = menuAmbienti.value
  menuAmbienti.innerHTML = ''
  for (const ambiente of AMBIENTI) {
    const opzione = document.createElement('option')
    opzione.value = ambiente.id
    opzione.textContent = t(ambiente.nome)
    menuAmbienti.appendChild(opzione)
  }
  if (scelto) menuAmbienti.value = scelto
  disegnaAssetPronti()
}

/** Le schede dell'ambiente scelto: anteprima, nome e misura in tile. */
function disegnaAssetPronti(): void {
  const ambiente = menuAmbienti.value || AMBIENTI[0].id
  elencoAssetPronti.innerHTML = ''
  for (const asset of assetDellAmbiente(ambiente)) {
    // L'anteprima si costruisce con il tileset dell'asset: è esattamente
    // quello che finirà sulla scena.
    const generato = generaAsset(asset)
    const scheda = document.createElement('button')
    scheda.type = 'button'
    scheda.className = 'scheda-asset'
    scheda.title = t('Posiziona "{nome}" sulla scena', { nome: t(asset.nome) })
    // Il nome tecnico serve alle prove automatiche per trovare la scheda.
    scheda.dataset.asset = asset.id

    const anteprima = anteprimaDaBlocco(generato.tileset, generato.blocco)
    if (anteprima) {
      const img = document.createElement('img')
      img.src = anteprima
      img.alt = ''
      scheda.appendChild(img)
    }

    const nome = document.createElement('span')
    nome.className = 'nome'
    nome.textContent = t(asset.nome)

    const misura = document.createElement('span')
    misura.className = 'misura'
    misura.textContent = `${generato.blocco.w}x${generato.blocco.h}`

    scheda.append(nome, misura)
    scheda.addEventListener('click', () => void posaAsset(asset))
    elencoAssetPronti.appendChild(scheda)
  }
}

/** Prende un asset del catalogo e lo attacca al mouse, pronto da posare. */
async function posaAsset(asset: AssetPronto): Promise<void> {
  const nome = t(asset.nome)
  try {
    const generato = generaAsset(asset)
    const blocco = await bloccoDaPosare(generato.tileset, generato.blocco, t('Asset: {nome}', { nome }))
    impostaModo('scena')
    tela.impostaBlocco(blocco, () => {
      messaggio(t('"{nome}" posato. Per un altro, clicca di nuovo la sua scheda.', { nome }))
    })
    messaggio(t('"{nome}" è attaccato al mouse: un clic lo posa dove vuoi.', { nome }))
  } catch (errore) {
    await mostraDialogo(t('Non sono riuscito a posare l’asset'), [
      t('La scena e i tuoi disegni sono ancora qui.'),
      errore instanceof Error ? errore.message : String(errore)
    ])
  }
}

menuAmbienti.addEventListener('change', () => disegnaAssetPronti())

// ------------------------------ Pannello degli oggetti ------------------------------

const elencoOggetti = elemento('elenco-oggetti')
let firmaElenco = ''

function etichettaTipo(tipo: TipoOggetto): string {
  return t(tipo === 'attore' ? 'Attore' : tipo === 'trigger' ? 'Trigger' : 'Uscita')
}

function coloreTipo(tipo: TipoOggetto): string {
  return tipo === 'attore' ? '#ff6b6b' : tipo === 'trigger' ? '#f2c14e' : '#9d8cff'
}

function aggiornaSezioneOggetti(): void {
  const attivo = tela.strumento === 'oggetti'
  elemento('sezione-oggetti').hidden = !attivo
  elemento('sezione-elenco').hidden = !attivo

  const oggetto = tela.oggettoSelezionato
  elemento('sezione-proprieta').hidden = !attivo || !oggetto
  if (!oggetto) return

  const attivo2 = document.activeElement
  if (attivo2 !== propNome) propNome.value = oggetto.nome
  if (attivo2 !== propTipo) propTipo.value = oggetto.tipo
  if (attivo2 !== propX) propX.value = String(Math.round(oggetto.x / LATO_TILE))
  if (attivo2 !== propY) propY.value = String(Math.round(oggetto.y / LATO_TILE))
  if (attivo2 !== propW) propW.value = String(Math.max(1, Math.round(oggetto.w / LATO_TILE)))
  if (attivo2 !== propH) propH.value = String(Math.max(1, Math.round(oggetto.h / LATO_TILE)))
}

function aggiornaElencoOggetti(): void {
  const firma = sessione.oggetti
    .map((o) => `${o.id}:${o.nome}:${o.tipo}:${o.id === tela.oggettoSelezionatoId}`)
    .join('|')
  if (firma === firmaElenco) return
  firmaElenco = firma
  elencoOggetti.textContent = ''

  if (sessione.oggetti.length === 0) {
    const vuoto = document.createElement('p')
    vuoto.className = 'nota'
    vuoto.textContent = t('Ancora nessun oggetto: scegli il tipo e clicca sulla scena.')
    elencoOggetti.appendChild(vuoto)
    return
  }

  for (const o of sessione.oggetti) {
    const voce = document.createElement('button')
    voce.className = 'voce-oggetto'
    voce.classList.toggle('scelto', o.id === tela.oggettoSelezionatoId)
    voce.type = 'button'

    const pallino = document.createElement('span')
    pallino.className = 'pallino-tipo'
    pallino.style.background = coloreTipo(o.tipo)
    voce.appendChild(pallino)

    const testo = document.createElement('span')
    testo.textContent = t('{nome} ({tipo})', { nome: o.nome, tipo: etichettaTipo(o.tipo) })
    voce.appendChild(testo)

    voce.addEventListener('click', () => tela.selezionaOggetto(o.id))
    elencoOggetti.appendChild(voce)
  }
}

function aggiornaGuide(): void {
  const quante = sessione.guide.length
  elemento('conteggio-guide').textContent =
    quante === 0
      ? t('Nessuna guida.')
      : quante === 1
        ? t('1 guida sulla scena.')
        : t('{n} guide sulla scena.', { n: quante })
  elemento<HTMLButtonElement>('cancella-guide').disabled = quante === 0
}

// ------------------------------ GB Studio ------------------------------

let progettoGb: ProgettoGbStudio | null = null

const inputNomeSfondo = elemento<HTMLInputElement>('gb-nome')

/** Mostra o nasconde il riquadro GB Studio secondo lo stato. */
function aggiornaSezioneGb(): void {
  const collegato = progettoGb !== null
  elemento('gb-collegato').hidden = !collegato
  elemento('gb-istruzioni').hidden = collegato
  if (!progettoGb) return

  elemento('gb-info').textContent = t('{nome}. GB Studio {versione}. Cartella: {cartella}', {
    nome: progettoGb.nome,
    versione: progettoGb.versione,
    cartella: progettoGb.cartella
  })

  const elenco = elemento<HTMLDataListElement>('gb-elenco-sfondi')
  elenco.textContent = ''
  for (const nome of progettoGb.sfondiEsistenti) {
    const voce = document.createElement('option')
    voce.value = nome
    elenco.appendChild(voce)
  }
}

/**
 * Collega un progetto GB Studio. Se riceve un percorso non apre la finestra
 * di scelta: serve a riaprire da solo l'ultimo progetto usato.
 */
async function collegaGbStudio(percorso?: string): Promise<void> {
  try {
    const progetto = await window.scena.gbstudio.apri(percorso)
    if (!progetto) return
    progettoGb = progetto

    if (!progetto.sembraProgetto) {
      await mostraDialogo(t('Cartella non riconosciuta'), [
        `In "${progetto.cartella}" non c'è la cartella assets/.`,
        t('Se il progetto è appena nato, aprilo almeno una volta con GB Studio e riprova.'),
        t('Puoi comunque esportare il PNG con il pulsante "Esporta PNG".')
      ])
    }

    if (!inputNomeSfondo.value) {
      inputNomeSfondo.value = sessione.gbStudio.nomeSfondo ?? 'scena'
    }
    sessione.gbStudio = {
      percorsoProgetto: progetto.percorso,
      nomeSfondo: inputNomeSfondo.value
    }
    await sessione.salvaSubito()
    aggiornaSezioneGb()
    aggiornaInterfaccia()
    messaggio(t('Progetto GB Studio collegato: {nome}', { nome: progetto.nome }))
  } catch (errore) {
    await mostraDialogo(t('Progetto non collegato'), [
      errore instanceof Error ? errore.message : String(errore)
    ])
  }
}

function scollegaGbStudio(): void {
  progettoGb = null
  sessione.gbStudio = { percorsoProgetto: null, nomeSfondo: null }
  aggiornaSezioneGb()
  aggiornaInterfaccia()
  messaggio(t('Progetto GB Studio scollegato.'))
  void sessione.salvaSubito()
}

elemento('gb-collega').addEventListener('click', () => void collegaGbStudio())
elemento('gb-scollega').addEventListener('click', () => scollegaGbStudio())
elemento('gb-esporta').addEventListener('click', () => void esportaInGbStudio())

/** Il file JSON con le posizioni degli oggetti, in coordinate tile. */
function costruisciJsonOggetti(nomeSfondo: string): string {
  const scena = sessione.scena
  return JSON.stringify(
    {
      formato: 'scena-gbc-oggetti',
      versione: 1,
      sfondo: {
        nome: nomeSfondo,
        colonne: scena.colonne,
        righe: scena.righe,
        larghezzaPx: scena.colonne * LATO_TILE,
        altezzaPx: scena.righe * LATO_TILE
      },
      ...esportaOggetti(scena, sessione.oggetti)
    },
    null,
    2
  )
}

async function esportaInGbStudio(): Promise<void> {
  if (!progettoGb) {
    await mostraDialogo(t('Prima collega il progetto'), [
      t('Apri il riquadro GB Studio qui a destra e scegli il file .gbsproj del tuo gioco.'),
      t('In alternativa puoi usare "Esporta PNG" e copiare il file a mano.')
    ])
    return
  }

  const nome = normalizzaNomeSfondo(inputNomeSfondo.value)
  if (!nome) {
    await mostraDialogo(t('Nome mancante'), [
      t('Scrivi un nome per lo sfondo, per esempio "foresta" o "citta-1".'),
      t('Servono solo lettere, numeri e trattini.')
    ])
    return
  }
  inputNomeSfondo.value = nome

  const preparato = await preparaPng()

  if (!preparato.esito.valido) {
    await mostraDialogo(t('Non posso ancora esportare'), [
      `La scena misura ${preparato.larghezza} x ${preparato.altezza} pixel, ` +
        `e GB Studio non la accetterebbe per questi motivi:`,
      ...preparato.esito.errori,
      t('Sistemato il problema, premi di nuovo "Esporta nello sfondo".')
    ])
    return
  }

  if (preparato.esito.avvisi.length > 0) {
    const scelta = await mostraDialogo(
      t('Attenzione, ma si può fare'),
      preparato.esito.avvisi,
      [
        { etichetta: t('Annulla', undefined, 'finestra'), valore: 'annulla' },
        { etichetta: t('Esporta lo stesso'), valore: 'ok', primario: true }
      ]
    )
    if (scelta !== 'ok') return
  }

  const oggetti = costruisciJsonOggetti(nome)

  try {
    let esito = await window.scena.gbstudio.esportaSfondo({
      cartella: progettoGb.cartella,
      nome,
      png: preparato.byte,
      oggetti,
      sovrascrivi: false
    })

    if (esito.serveConferma) {
      const scelta = await mostraDialogo(
        t('Sfondo già esistente'),
        [`Nel progetto c'è già uno sfondo chiamato "${nome}".`, 'Vuoi sostituirlo?'],
        [
          { etichetta: t('Lascia com’è', undefined, 'finestra'), valore: 'annulla' },
          { etichetta: t('Sostituisci'), valore: 'ok', primario: true }
        ]
      )
      if (scelta !== 'ok') return
      esito = await window.scena.gbstudio.esportaSfondo({
        cartella: progettoGb.cartella,
        nome,
        png: preparato.byte,
        oggetti,
        sovrascrivi: true
      })
    }

    sessione.gbStudio = { percorsoProgetto: progettoGb.percorso, nomeSfondo: esito.nomeUsato }
    await sessione.salvaSubito()

    // Il progetto ora ha uno sfondo in piu': rileggo la cartella.
    const aggiornato = await window.scena.gbstudio.apri(progettoGb.percorso)
    if (aggiornato) progettoGb = aggiornato
    aggiornaSezioneGb()

    messaggio(t('Sfondo "{nome}" esportato nel progetto GB Studio.', { nome: esito.nomeUsato }))
    const scelta = await mostraDialogo(
      t('Sfondo esportato'),
      istruzioniDopoEsportazione(esito.percorsoPng, esito.percorsoOggetti),
      [
        { etichetta: t('Chiudi', undefined, 'finestra'), valore: 'chiudi' },
        { etichetta: t('Mostra la cartella'), valore: 'cartella', primario: true }
      ]
    )
    if (scelta === 'cartella') {
      await window.scena.gbstudio.mostraFile(esito.percorsoPng)
    }
  } catch (errore) {
    await mostraDialogo(t('Esportazione non riuscita'), [
      errore instanceof Error ? errore.message : String(errore)
    ])
  }
}

// ------------------------------ Avvio ------------------------------

function scenaDiBenvenuto(): void {
  const scena = sessione.scena
  const { colonne, righe } = scena
  const metti = (x: number, y: number, tile: number): void => {
    if (x >= 0 && y >= 0 && x < colonne && y < righe) scena.tile[y * colonne + x] = tile
  }
  const terraInizio = Math.max(0, righe - 9)
  for (let y = 0; y < righe; y++) {
    for (let x = 0; x < colonne; x++) {
      metti(x, y, y < terraInizio ? 0 : 1)
    }
  }
  // Qualche albero e cespuglio per far capire subito come si disegna.
  for (const [x, y] of [
    [3, terraInizio],
    [12, terraInizio],
    [16, terraInizio - 1]
  ]) {
    metti(x, y - 1, 5)
    metti(x, y, 5)
  }
  for (const [x, y] of [
    [6, terraInizio + 2],
    [9, terraInizio + 4],
    [15, terraInizio + 3]
  ]) {
    metti(x, y, 10)
  }
  metti(8, terraInizio, 7)
  metti(7, terraInizio + 1, 7)
  sessione.notifica()
}

async function avvio(): Promise<void> {
  // La lingua del sistema decide le scritte: italiano, altrimenti inglese.
  try {
    impostaLingua(linguaDaSistema(await window.scena.sistema.lingua()))
  } catch {
    impostaLingua(linguaDaSistema(navigator.language))
  }
  applicaLingua()

  messaggio(t('Un attimo, recupero il tuo lavoro…'))
  impostaStrumento('pennello')
  aggiornaInterfaccia()

  const salvato = await window.scena.autosalva.leggi()
  if (salvato) {
    try {
      await sessione.daJson(salvato)
      disegnaPannelloTileset()
      tela.adattaAllaFinestra()
      messaggio(t('Ripreso da dove avevi lasciato. Il salvataggio automatico è attivo.'))
    } catch {
      scenaDiBenvenuto()
      messaggio(t('Il salvataggio precedente non era leggibile: ho preparato una scena di esempio.'))
    }
  } else {
    scenaDiBenvenuto()
    messaggio(
      t('Benvenuto. Disegna con il pennello, scegli i tile a sinistra. Il lavoro si salva da solo.')
    )
  }

  // Se il progetto era gia' collegato a GB Studio, lo riapro in silenzio.
  if (sessione.gbStudio.percorsoProgetto) {
    inputNomeSfondo.value = sessione.gbStudio.nomeSfondo ?? ''
    await collegaGbStudio(sessione.gbStudio.percorsoProgetto)
  }

  // Da qui in poi il mouse e' attivo: il lavoro e' stato recuperato.
  tela.bloccata = false
  tela.richiediDisegno()
  // Subito, senza il freno dei sedici millesimi: il pannello delle tavolozze
  // deve essere già pieno alla prima schermata.
  aggiornaInterfacciaSubito()

  // Il progetto si salva anche quando chiudi o cambi finestra.
  window.addEventListener('beforeunload', () => {
    void sessione.salvaSubito()
  })
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'hidden') void sessione.salvaSubito()
  })

  sessione.onCambia(() => aggiornaInterfaccia())

  // I timbri e gli edifici gia' creati, per poterli riusare.
  await caricaTimbri()
  await aggiornaElencoEdifici()

  // Il catalogo degli asset pronti, ambiente per ambiente.
  aggiornaAssetPronti()
}

// ------------------------------ Lingua e informazioni ------------------------------

/**
 * Rimette tutte le scritte nella lingua scelta. Si usa all'avvio, quando si
 * cambia lingua e nelle prove automatiche.
 */
function applicaLingua(): void {
  traduciPagina()
  riempiMenuKit()
  riempiMenuTavolozze()
  riempiMenuStile()
  disegnaPannelloTileset()
  firmaElenco = ''
  aggiornaInterfacciaSubito()
  disegnaTimbri()
  aggiornaSezioneOggetti()
  aggiornaElencoOggetti()
  aggiornaGuide()
  aggiornaSezioneGb()
  aggiornaAssetPronti()
  void aggiornaElencoEdifici()
}

async function apriInformazioni(): Promise<void> {
  const velo = elemento('velo-informazioni')
  velo.classList.add('aperto')
  try {
    const info = await window.scena.sistema.informazioni()
    const nomiSistemi: Record<string, string> = { linux: 'Linux', darwin: 'macOS', win32: 'Windows' }
    elemento('info-versione').textContent = t('Versione {versione} · {sistema} {architettura}', {
      versione: info.versione,
      sistema: nomiSistemi[info.piattaforma] ?? info.piattaforma,
      architettura: info.architettura
    })
    elemento('info-sistema').textContent = t(
      'Electron {electron} · Chromium {chrome} · Node {node} · lingua del sistema: {lingua}',
      {
        electron: info.electron,
        chrome: info.chrome,
        node: info.node,
        lingua: info.lingua
      }
    )
  } catch {
    elemento('info-versione').textContent = t('Versione non disponibile')
    elemento('info-sistema').textContent = ''
  }
  elemento('info-chiudi').focus()
}

function chiudiInformazioni(): void {
  elemento('velo-informazioni').classList.remove('aperto')
}

elemento('informazioni').addEventListener('click', () => void apriInformazioni())
elemento('info-chiudi').addEventListener('click', chiudiInformazioni)

// Un clic fuori dal riquadro chiude, come nelle altre finestre.
elemento('velo-informazioni').addEventListener('click', (evento) => {
  if (evento.target === elemento('velo-informazioni')) chiudiInformazioni()
})

elemento('info-progetto').addEventListener('click', () => {
  void window.scena.sistema.apriCollegamento('https://github.com/toctocduck/top-down-scene-maker')
})

elemento('info-problemi').addEventListener('click', () => {
  void window.scena.sistema.apriCollegamento(
    'https://github.com/toctocduck/top-down-scene-maker/issues'
  )
})

void avvio()

// Rende ispezionabile lo stato per i test automatici dell'interfaccia.
// Non ha alcun effetto sull'uso normale dell'app.
Object.assign(window as unknown as Record<string, unknown>, {
  __scenaGbc: {
    sessione,
    tela,
    messaggio,
    ultimoMessaggio: () => messaggioCorrente,
    preparaPng,
    analizzaColori: analizzaColoriScena,
    apriAsset,
    kit: () => KIT_BASE.map((c) => ({ id: c.id, nome: c.nome, tile: c.tile.length })),
    creaEdificio,
    aggiornaElencoEdifici,
    aggiornaAssetPronti,
    posaAsset,
    timbri: () => timbri,
    lingua: () => linguaAttuale(),
    cambiaLingua: (nuova: 'it' | 'en') => {
      impostaLingua(nuova)
      applicaLingua()
    },
    salvaTimbroDallaSelezione,
    impostaModo,
    scegliTile,
    editorAsset: () => editorAsset(),
    modo: () => modo,
    collegaGbStudio,
    esportaInGbStudio,
    progettoGb: () => progettoGb
  }
})
