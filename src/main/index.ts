// Il processo principale: crea la finestra e fa le operazioni sul disco
// (aprire, salvare, esportare) che l'interfaccia non puo' fare da sola.

import { app, BrowserWindow, dialog, ipcMain, Menu, shell } from 'electron'
import { promises as fs } from 'node:fs'
import { basename, dirname, join } from 'node:path'
import { dimensioniPng, nomeFileSicuro } from '../shared/asset'
import { impostaLingua, linguaDaSistema, t } from '../shared/i18n'
import { leggiMetadatiProgetto, normalizzaNomeSfondo } from '../shared/gbstudio'
import type {
  EdificioSalvato,
  EsitoEsportaSfondo,
  ProgettoGbStudio,
  RichiestaEsportaSfondo,
  RichiestaCreaEdificio,
  RichiestaSalvaDisegno,
  RichiestaScarica,
  VoceLibreria
} from '../shared/api'

const NOME_APP = 'Top-Down Scene Maker'

app.setName(NOME_APP)

let finestraPrincipale: BrowserWindow | null = null

/** Il file di salvataggio automatico: sta nella cartella dell'app, non nel progetto. */
function percorsoAutosalvataggio(): string {
  return join(app.getPath('userData'), 'progetto-automatico.scenagbc')
}

function creaFinestra(): void {
  finestraPrincipale = new BrowserWindow({
    width: 1320,
    height: 860,
    minWidth: 940,
    minHeight: 620,
    backgroundColor: '#071821',
    title: NOME_APP,
    show: false,
    webPreferences: {
      preload: join(__dirname, '../preload/index.js'),
      sandbox: true,
      contextIsolation: true,
      nodeIntegration: false
    }
  })

  // Evita il "lampo bianco" all'avvio: mostra la finestra solo quando e' pronta.
  finestraPrincipale.once('ready-to-show', () => finestraPrincipale?.show())

  // I link esterni (per esempio le fonti di asset) si aprono nel browser,
  // mai dentro l'app.
  finestraPrincipale.webContents.setWindowOpenHandler(({ url }) => {
    void shell.openExternal(url)
    return { action: 'deny' }
  })

  const urlSviluppo = process.env['ELECTRON_RENDERER_URL']
  if (urlSviluppo) {
    void finestraPrincipale.loadURL(urlSviluppo)
  } else {
    void finestraPrincipale.loadFile(join(__dirname, '../renderer/index.html'))
  }
}

/** Manda un comando all'interfaccia (per esempio "annulla"). */
function inviaAzione(azione: string): void {
  finestraPrincipale?.webContents.send('menu:azione', azione)
}

function creaMenu(): void {
  const menu = Menu.buildFromTemplate([
    {
      label: t('File'),
      submenu: [
        {
          label: t('Apri progetto…'),
          accelerator: 'CmdOrCtrl+O',
          click: () => inviaAzione('apri')
        },
        {
          label: t('Salva'),
          accelerator: 'CmdOrCtrl+S',
          click: () => inviaAzione('salva')
        },
        { type: 'separator' },
        {
          label: t('Esporta PNG…'),
          accelerator: 'CmdOrCtrl+E',
          click: () => inviaAzione('esporta-png')
        },
        { type: 'separator' },
        { role: 'quit', label: t('Esci') }
      ]
    },
    {
      label: t('Modifica'),
      submenu: [
        { label: t('Annulla'), accelerator: 'CmdOrCtrl+Z', click: () => inviaAzione('annulla') },
        { label: t('Ripeti'), accelerator: 'CmdOrCtrl+Y', click: () => inviaAzione('ripeti') },
        { type: 'separator' },
        { label: t('Copia selezione'), accelerator: 'CmdOrCtrl+C', click: () => inviaAzione('copia') },
        { label: t('Incolla'), accelerator: 'CmdOrCtrl+V', click: () => inviaAzione('incolla') }
      ]
    },
    {
      label: t('Vista'),
      submenu: [
        { label: t('Adatta alla finestra'), accelerator: 'CmdOrCtrl+0', click: () => inviaAzione('adatta') },
        { type: 'separator' },
        { role: 'reload', label: t('Ricarica') },
        { role: 'toggleDevTools', label: t('Strumenti per sviluppatori') }
      ]
    }
  ])
  Menu.setApplicationMenu(menu)
}

// ---------------------- Comandi che arrivano dall'interfaccia ----------------------

/** Apre una finestra di scelta file, agganciata alla finestra principale se c'e'. */
function dialogoApri(opzioni: Electron.OpenDialogOptions): Promise<Electron.OpenDialogReturnValue> {
  return finestraPrincipale
    ? dialog.showOpenDialog(finestraPrincipale, opzioni)
    : dialog.showOpenDialog(opzioni)
}

/** Apre una finestra di salvataggio, agganciata alla finestra principale se c'e'. */
function dialogoSalva(opzioni: Electron.SaveDialogOptions): Promise<Electron.SaveDialogReturnValue> {
  return finestraPrincipale
    ? dialog.showSaveDialog(finestraPrincipale, opzioni)
    : dialog.showSaveDialog(opzioni)
}

ipcMain.handle('autosalva:leggi', async () => {
  try {
    return await fs.readFile(percorsoAutosalvataggio(), 'utf8')
  } catch {
    return null
  }
})

ipcMain.handle('autosalva:scrivi', async (_evento, contenuto: string) => {
  const percorso = percorsoAutosalvataggio()
  await fs.mkdir(dirname(percorso), { recursive: true })
  // Scrittura "atomica": prima su un file temporaneo, poi rinominato.
  // Se il computer si spegne a meta', il salvataggio vecchio resta valido.
  const temporaneo = `${percorso}.tmp`
  await fs.writeFile(temporaneo, contenuto, 'utf8')
  await fs.rename(temporaneo, percorso)
})

ipcMain.handle('progetto:apri', async () => {
  const risultato = await dialogoApri({
    title: t('Apri un progetto Top-Down Scene Maker'),
    properties: ['openFile'],
    filters: [{ name: t('Progetto Top-Down Scene Maker'), extensions: ['scenagbc', 'json'] }]
  })
  if (risultato.canceled || risultato.filePaths.length === 0) return null
  const percorso = risultato.filePaths[0]
  const contenuto = await fs.readFile(percorso, 'utf8')
  return { percorso, contenuto }
})

async function scriviProgetto(
  contenuto: string,
  percorso: string | null,
  nomeSuggerito: string
): Promise<string | null> {
  let destinazione = percorso
  if (!destinazione) {
    const risultato = await dialogoSalva({
      title: t('Salva il progetto'),
      defaultPath: join(app.getPath('documents'), nomeSuggerito),
      filters: [{ name: t('Progetto Top-Down Scene Maker'), extensions: ['scenagbc'] }]
    })
    if (risultato.canceled || !risultato.filePath) return null
    destinazione = risultato.filePath
  }
  await fs.mkdir(dirname(destinazione), { recursive: true })
  await fs.writeFile(destinazione, contenuto, 'utf8')
  return destinazione
}

ipcMain.handle('progetto:salva', async (_evento, contenuto: string, percorso: string | null) => {
  return scriviProgetto(contenuto, percorso, 'scena.scenagbc')
})

ipcMain.handle(
  'progetto:salvaConNome',
  async (_evento, contenuto: string, nomeSuggerito: string) => {
    return scriviProgetto(contenuto, null, nomeSuggerito)
  }
)

ipcMain.handle('png:esporta', async (_evento, dati: Uint8Array, nomeSuggerito: string) => {
  const risultato = await dialogoSalva({
    title: t('Salva lo sfondo come PNG'),
    defaultPath: join(app.getPath('pictures'), nomeSuggerito),
    filters: [{ name: t('Immagine PNG'), extensions: ['png'] }]
  })
  if (risultato.canceled || !risultato.filePath) return null
  await fs.writeFile(risultato.filePath, Buffer.from(dati))
  return risultato.filePath
})

ipcMain.handle('sistema:lingua', () => app.getLocale())

ipcMain.handle('sistema:informazioni', () => ({
  versione: app.getVersion(),
  electron: process.versions.electron,
  chrome: process.versions.chrome,
  node: process.versions.node,
  piattaforma: process.platform,
  architettura: process.arch,
  lingua: app.getLocale()
}))

ipcMain.handle('sistema:apriCollegamento', async (_evento, url: string) => {
  // Solo indirizzi web: nessun comando di sistema puo' essere lanciato da qui.
  if (!/^https?:\/\//i.test(url)) return
  await shell.openExternal(url)
})

// ------------------------------ GB Studio ------------------------------

/** Vero se il percorso esiste (file o cartella). */
async function esiste(percorso: string): Promise<boolean> {
  try {
    await fs.access(percorso)
    return true
  } catch {
    return false
  }
}

/** Nomi degli sfondi gia' presenti in <progetto>/assets/backgrounds. */
async function sfondiPresenti(cartellaProgetto: string): Promise<string[]> {
  const cartella = join(cartellaProgetto, 'assets', 'backgrounds')
  try {
    const voci = await fs.readdir(cartella)
    return voci
      .filter((v) => v.toLowerCase().endsWith('.png'))
      .map((v) => v.replace(/\.png$/i, ''))
      .sort((a, b) => a.localeCompare(b))
  } catch {
    return []
  }
}

/** Raccoglie le informazioni di un progetto GB Studio a partire dal .gbsproj. */
async function analizzaProgetto(percorso: string): Promise<ProgettoGbStudio> {
  const cartella = dirname(percorso)
  let testo = ''
  try {
    testo = await fs.readFile(percorso, 'utf8')
  } catch {
    throw new Error(t('Non riesco a leggere il file scelto.'))
  }
  const metadati = leggiMetadatiProgetto(testo, basename(cartella))
  return {
    percorso,
    cartella,
    nome: metadati.nome,
    tipo: metadati.tipo,
    versione: metadati.versione,
    sfondiEsistenti: await sfondiPresenti(cartella),
    sembraProgetto: await esiste(join(cartella, 'assets'))
  }
}

ipcMain.handle('gbstudio:apri', async (_evento, percorsoScelto?: string) => {
  let percorso = percorsoScelto ?? null
  if (!percorso) {
    const risultato = await dialogoApri({
      title: t('Scegli il progetto GB Studio'),
      message: t('Seleziona il file .gbsproj che sta dentro la cartella del progetto'),
      properties: ['openFile'],
      filters: [{ name: t('Progetto GB Studio'), extensions: ['gbsproj'] }]
    })
    if (risultato.canceled || risultato.filePaths.length === 0) return null
    percorso = risultato.filePaths[0]
  }
  if (!percorso.toLowerCase().endsWith('.gbsproj')) {
    throw new Error(t('Il file scelto non è un progetto GB Studio: deve finire con .gbsproj.'))
  }
  if (!(await esiste(percorso))) {
    throw new Error(t('Il progetto non esiste più in quel percorso.'))
  }
  return analizzaProgetto(percorso)
})

ipcMain.handle(
  'gbstudio:esportaSfondo',
  async (_evento, richiesta: RichiestaEsportaSfondo): Promise<EsitoEsportaSfondo> => {
    const nome = normalizzaNomeSfondo(richiesta.nome)
    if (!nome) {
      throw new Error(t('Il nome dello sfondo non è utilizzabile: scrivi almeno una lettera.'))
    }

    // Controllo di sicurezza: si scrive solo dentro una vera cartella di
    // progetto GB Studio, cioe' dove c'e' almeno un file .gbsproj.
    const cartellaProgetto = richiesta.cartella
    const voci = await fs.readdir(cartellaProgetto)
    const haProgetto = voci.some((v) => v.toLowerCase().endsWith('.gbsproj'))
    if (!haProgetto) {
      throw new Error(
        t('In questa cartella non c’è nessun file .gbsproj: per sicurezza non ci scrivo.')
      )
    }

    const cartellaSfondi = join(cartellaProgetto, 'assets', 'backgrounds')
    await fs.mkdir(cartellaSfondi, { recursive: true })

    const percorsoPng = join(cartellaSfondi, `${nome}.png`)
    const percorsoOggetti = join(cartellaSfondi, `${nome}.scena-gbc.json`)

    if ((await esiste(percorsoPng)) && !richiesta.sovrascrivi) {
      return { serveConferma: true, percorsoPng, percorsoOggetti, nomeUsato: nome }
    }

    // Scrittura sicura: prima un file temporaneo, poi lo si rinomina.
    // Se qualcosa va storto a meta', lo sfondo vecchio resta intatto.
    const temporaneo = `${percorsoPng}.tmp`
    await fs.writeFile(temporaneo, Buffer.from(richiesta.png))
    await fs.rename(temporaneo, percorsoPng)

    if (richiesta.oggetti) {
      await fs.writeFile(percorsoOggetti, richiesta.oggetti, 'utf8')
    }

    return { serveConferma: false, percorsoPng, percorsoOggetti, nomeUsato: nome }
  }
)

ipcMain.handle('gbstudio:mostraFile', async (_evento, percorso: string) => {
  if (typeof percorso !== 'string' || percorso.length === 0) return
  shell.showItemInFolder(percorso)
})

// ------------------------------ Ricerca asset ------------------------------

/** Solo questi siti: nessun altro indirizzo puo' essere contattato dall'app. */
const SITI_CONSENTITI = new Set([
  'plugins.gbstudio.dev',
  'api.github.com',
  'raw.githubusercontent.com',
  'github.com',
  'codeload.github.com'
])

/** Come si presenta l'app ai servizi che contatta. */
const NOME_PER_IL_WEB = 'ScenaGBC/0.1 (editor di sfondi per GB Studio)'

/** Il massimo che accettiamo di scaricare per un singolo asset. */
const DIMENSIONE_MASSIMA = 25 * 1024 * 1024

function messaggioErroreRete(stato: number): string {
  if (stato === 403 || stato === 429) {
    return (
      'Il servizio ha bloccato temporaneamente le richieste (ne sono arrivate troppe). ' +
      'Aspetta qualche minuto e riprova, oppure usa il pulsante che apre il browser.'
    )
  }
  if (stato === 404) {
    return 'Contenuto non trovato: forse è stato spostato o rinominato.'
  }
  if (stato >= 500) {
    return 'Il servizio non risponde in questo momento. Riprova più tardi.'
  }
  return `Risposta inattesa dal servizio (codice ${stato}).`
}

/** Contatta un indirizzo della lista bianca e restituisce la risposta grezza. */
async function scaricaDaWeb(url: string, tipo: 'json' | 'binario'): Promise<Response> {
  let indirizzo: URL
  try {
    indirizzo = new URL(url)
  } catch {
    throw new Error('Indirizzo non valido.')
  }
  if (indirizzo.protocol !== 'https:') {
    throw new Error('Si possono contattare solo indirizzi https.')
  }
  if (!SITI_CONSENTITI.has(indirizzo.hostname)) {
    throw new Error(`Non posso contattare ${indirizzo.hostname}.`)
  }

  let risposta: Response
  try {
    risposta = await fetch(indirizzo, {
      headers: {
        'User-Agent': NOME_PER_IL_WEB,
        Accept: tipo === 'json' ? 'application/vnd.github+json, application/json' : '*/*'
      },
      redirect: 'follow'
    })
  } catch {
    throw new Error(
      'Non riesco a collegarmi a internet. Controlla la connessione e riprova.'
    )
  }

  // Anche dopo un reindirizzamento il sito deve restare tra quelli consentiti.
  if (risposta.url) {
    const finale = new URL(risposta.url)
    if (!SITI_CONSENTITI.has(finale.hostname)) {
      throw new Error('Il servizio ha rimandato a un sito non consentito.')
    }
  }
  if (!risposta.ok) throw new Error(messaggioErroreRete(risposta.status))
  return risposta
}

ipcMain.handle('asset:json', async (_evento, url: string) => {
  const risposta = await scaricaDaWeb(url, 'json')
  return risposta.json()
})

/** Dove teniamo gli asset scaricati: dentro la cartella dati dell'app. */
function cartellaLibreria(): string {
  return join(app.getPath('userData'), 'libreria')
}

/** Controlla che un percorso stia davvero dentro la libreria. */
function dentroLibreria(percorso: string): boolean {
  const base = cartellaLibreria() + '/'
  return percorso.startsWith(base) && !percorso.includes('/..')
}

interface SchedaSalvata {
  nome: string
  file: string
  formato: 'png' | 'zip'
  autore: string
  licenza: string
  fonte: string
  pagina: string
  aggiunto: string
  larghezza: number
  altezza: number
}

async function leggiVoce(cartella: string): Promise<VoceLibreria | null> {
  try {
    const scheda = JSON.parse(await fs.readFile(join(cartella, 'scheda.json'), 'utf8')) as SchedaSalvata
    const file = join(cartella, scheda.file)
    const dati = await fs.readFile(file)
    const anteprima =
      scheda.formato === 'png' && dati.length < 2 * 1024 * 1024
        ? `data:image/png;base64,${dati.toString('base64')}`
        : ''
    return {
      cartella,
      nome: scheda.nome,
      file,
      formato: scheda.formato,
      autore: scheda.autore,
      licenza: scheda.licenza,
      fonte: scheda.fonte,
      pagina: scheda.pagina,
      aggiunto: scheda.aggiunto,
      larghezza: scheda.larghezza,
      altezza: scheda.altezza,
      anteprima
    }
  } catch {
    return null
  }
}

ipcMain.handle('libreria:elenca', async () => {
  const base = cartellaLibreria()
  await fs.mkdir(base, { recursive: true })
  const voci = await fs.readdir(base, { withFileTypes: true })
  const risultato: VoceLibreria[] = []
  for (const voce of voci) {
    if (!voce.isDirectory()) continue
    const letta = await leggiVoce(join(base, voce.name))
    if (letta) risultato.push(letta)
  }
  return risultato.sort((a, b) => b.aggiunto.localeCompare(a.aggiunto))
})

ipcMain.handle('libreria:scarica', async (_evento, richiesta: RichiestaScarica) => {
  const risposta = await scaricaDaWeb(richiesta.url, 'binario')
  const contenuto = Buffer.from(await risposta.arrayBuffer())
  if (contenuto.length > DIMENSIONE_MASSIMA) {
    throw new Error('Il file è troppo grande (oltre 25 MB): scaricalo dal browser.')
  }

  const misure = dimensioniPng(contenuto)
  const eZip = contenuto.length > 4 && contenuto[0] === 0x50 && contenuto[1] === 0x4b
  if (!misure && !eZip) {
    throw new Error(
      'Il file scaricato non è un’immagine PNG nè un pacchetto: non so cosa farne.'
    )
  }

  const nomeCartella = nomeFileSicuro(richiesta.nome) || 'asset'
  const cartella = join(cartellaLibreria(), nomeCartella)
  await fs.mkdir(cartella, { recursive: true })

  const formato: 'png' | 'zip' = misure ? 'png' : 'zip'
  const nomeFile = formato === 'png' ? 'asset.png' : 'pacchetto.zip'
  await fs.writeFile(join(cartella, nomeFile), contenuto)

  const scheda: SchedaSalvata = {
    nome: richiesta.nome,
    file: nomeFile,
    formato,
    autore: richiesta.autore,
    licenza: richiesta.licenza,
    fonte: richiesta.fonte,
    pagina: richiesta.pagina,
    aggiunto: new Date().toISOString(),
    larghezza: misure?.larghezza ?? 0,
    altezza: misure?.altezza ?? 0
  }
  await fs.writeFile(join(cartella, 'scheda.json'), JSON.stringify(scheda, null, 2), 'utf8')

  const letta = await leggiVoce(cartella)
  if (!letta) throw new Error('Ho salvato il file ma non riesco a rileggerlo.')
  return letta
})

ipcMain.handle('libreria:importa', async () => {
  const risultato = await dialogoApri({
    title: t('Aggiungi un PNG alla tua libreria'),
    properties: ['openFile'],
    filters: [{ name: t('Immagine PNG'), extensions: ['png'] }]
  })
  if (risultato.canceled || risultato.filePaths.length === 0) return null

  const origine = risultato.filePaths[0]
  const contenuto = await fs.readFile(origine)
  const misure = dimensioniPng(contenuto)
  if (!misure) throw new Error('Il file scelto non è un PNG valido.')

  const nome = basename(origine).replace(/\.png$/i, '')
  const cartella = join(cartellaLibreria(), nomeFileSicuro(nome))
  await fs.mkdir(cartella, { recursive: true })
  await fs.writeFile(join(cartella, 'asset.png'), contenuto)

  const scheda: SchedaSalvata = {
    nome,
    file: 'asset.png',
    formato: 'png',
    autore: 'aggiunto da te',
    licenza: 'da verificare',
    fonte: origine,
    pagina: '',
    aggiunto: new Date().toISOString(),
    larghezza: misure.larghezza,
    altezza: misure.altezza
  }
  await fs.writeFile(join(cartella, 'scheda.json'), JSON.stringify(scheda, null, 2), 'utf8')

  const letta = await leggiVoce(cartella)
  if (!letta) throw new Error('Ho copiato il file ma non riesco a rileggerlo.')
  return letta
})

// Salvataggio di un disegno fatto con l'editor degli asset: il PNG finisce
// nella libreria con la sua scheda, esattamente come gli asset scaricati.
ipcMain.handle('libreria:salvaDisegno', async (_evento, richiesta: RichiestaSalvaDisegno) => {
  const nome = (richiesta.nome ?? '').trim() || 'mio-asset'
  const contenuto = Buffer.from(richiesta.png)
  const misure = dimensioniPng(contenuto)
  if (!misure) throw new Error('Il disegno non è diventato un PNG valido: riprova.')

  const cartella = join(cartellaLibreria(), nomeFileSicuro(nome))
  await fs.mkdir(cartella, { recursive: true })
  await fs.writeFile(join(cartella, 'asset.png'), contenuto)

  const scheda: SchedaSalvata = {
    nome,
    file: 'asset.png',
    formato: 'png',
    autore: 'disegnato da te',
    licenza: 'tua: usalo come vuoi',
    fonte: 'Editor di asset di Top-Down Scene Maker',
    pagina: '',
    aggiunto: new Date().toISOString(),
    larghezza: misure.larghezza,
    altezza: misure.altezza
  }
  await fs.writeFile(join(cartella, 'scheda.json'), JSON.stringify(scheda, null, 2), 'utf8')

  const letta = await leggiVoce(cartella)
  if (!letta) throw new Error('Ho salvato il disegno ma non riesco a rileggerlo.')
  return letta
})

ipcMain.handle('libreria:leggi', async (_evento, cartella: string) => {
  if (!dentroLibreria(cartella)) throw new Error('Percorso non consentito.')
  const contenuto = await fs.readFile(join(cartella, 'asset.png'))
  return `data:image/png;base64,${contenuto.toString('base64')}`
})

ipcMain.handle('libreria:elimina', async (_evento, cartella: string) => {
  if (!dentroLibreria(cartella)) throw new Error('Percorso non consentito.')
  await fs.rm(cartella, { recursive: true, force: true })
})

// -------------------------------- Timbri --------------------------------
// Un solo file JSON nella cartella dati: l'elenco dei timbri (prefab) salvati.

function fileTimbri(): string {
  return join(app.getPath('userData'), 'timbri.json')
}

ipcMain.handle('timbri:leggi', async (): Promise<unknown> => {
  try {
    return JSON.parse(await fs.readFile(fileTimbri(), 'utf8'))
  } catch {
    return []
  }
})

ipcMain.handle('timbri:salva', async (_evento, timbri: unknown) => {
  if (!Array.isArray(timbri)) throw new Error('Elenco dei timbri non valido.')
  await fs.writeFile(fileTimbri(), JSON.stringify(timbri, null, 1), 'utf8')
})

// -------------------------------- Edifici pronti --------------------------------
// Ogni edificio e' una cartella con la sua scheda e una scena per piano.
// Sono progetti Top-Down Scene Maker normali: si aprono, si modificano e si esportano
// in GB Studio come qualsiasi altra scena.

function cartellaEdifici(): string {
  return join(app.getPath('userData'), 'edifici')
}

/** Controlla che un percorso stia davvero dentro la cartella degli edifici. */
function dentroEdifici(percorso: string): boolean {
  const base = cartellaEdifici() + '/'
  return percorso.startsWith(base) && !percorso.includes('/..')
}

interface SchedaEdificio {
  nome: string
  riepilogo: string
  creato: string
  modello: Record<string, unknown>
  piani: Array<{ nome: string; file: string }>
}

ipcMain.handle('edifici:elenca', async (): Promise<EdificioSalvato[]> => {
  const base = cartellaEdifici()
  await fs.mkdir(base, { recursive: true })
  const voci = await fs.readdir(base, { withFileTypes: true })
  const risultato: EdificioSalvato[] = []
  for (const voce of voci) {
    if (!voce.isDirectory()) continue
    try {
      const scheda = JSON.parse(
        await fs.readFile(join(base, voce.name, 'edificio.json'), 'utf8')
      ) as SchedaEdificio
      risultato.push({
        cartella: join(base, voce.name),
        nome: scheda.nome,
        riepilogo: scheda.riepilogo,
        creato: scheda.creato,
        modello: scheda.modello,
        piani: scheda.piani
      })
    } catch {
      // Cartella che non e' un edificio: la saltiamo senza disturbare.
    }
  }
  return risultato.sort((a, b) => b.creato.localeCompare(a.creato))
})

ipcMain.handle('edifici:crea', async (_evento, richiesta: RichiestaCreaEdificio) => {
  const nome = (richiesta.nome ?? '').trim() || 'edificio'
  const cartella = join(cartellaEdifici(), nomeFileSicuro(nome) || 'edificio')
  await fs.mkdir(cartella, { recursive: true })

  const piani: Array<{ nome: string; file: string }> = []
  for (let i = 0; i < richiesta.piani.length; i++) {
    const piano = richiesta.piani[i]
    const file = `piano-${i}.scenagbc`
    await fs.writeFile(join(cartella, file), piano.json, 'utf8')
    piani.push({ nome: piano.nome, file })
  }

  const scheda: SchedaEdificio = {
    nome,
    riepilogo: richiesta.riepilogo,
    creato: new Date().toISOString(),
    modello: richiesta.modello as unknown as Record<string, unknown>,
    piani
  }
  await fs.writeFile(join(cartella, 'edificio.json'), JSON.stringify(scheda, null, 2), 'utf8')

  return { cartella, nome, riepilogo: scheda.riepilogo, creato: scheda.creato, piani }
})

ipcMain.handle('edifici:apri', async (_evento, cartella: string, file: string) => {
  if (!dentroEdifici(cartella)) throw new Error('Percorso non consentito.')
  return fs.readFile(join(cartella, file), 'utf8')
})

ipcMain.handle('edifici:elimina', async (_evento, cartella: string) => {
  if (!dentroEdifici(cartella)) throw new Error('Percorso non consentito.')
  await fs.rm(cartella, { recursive: true, force: true })
})

ipcMain.handle('libreria:apriCartella', async () => {
  const base = cartellaLibreria()
  await fs.mkdir(base, { recursive: true })
  await shell.openPath(base)
})

// -------------------------------- Avvio --------------------------------

app.whenReady().then(() => {
  // La lingua del sistema decide tutto il resto: italiano, altrimenti inglese.
  impostaLingua(linguaDaSistema(app.getLocale()))
  creaMenu()
  creaFinestra()
  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) creaFinestra()
  })
})

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') app.quit()
})
