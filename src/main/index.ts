// Il processo principale: crea la finestra e fa le operazioni sul disco
// (aprire, salvare, esportare) che l'interfaccia non puo' fare da sola.

import { app, BrowserWindow, dialog, ipcMain, Menu, shell } from 'electron'
import { promises as fs } from 'node:fs'
import { basename, dirname, join } from 'node:path'
import { leggiMetadatiProgetto, normalizzaNomeSfondo } from '../shared/gbstudio'
import type {
  EsitoEsportaSfondo,
  ProgettoGbStudio,
  RichiestaEsportaSfondo
} from '../shared/api'

const NOME_APP = 'Scena GBC'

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
      label: 'File',
      submenu: [
        {
          label: 'Apri progetto…',
          accelerator: 'CmdOrCtrl+O',
          click: () => inviaAzione('apri')
        },
        {
          label: 'Salva',
          accelerator: 'CmdOrCtrl+S',
          click: () => inviaAzione('salva')
        },
        { type: 'separator' },
        {
          label: 'Esporta PNG…',
          accelerator: 'CmdOrCtrl+E',
          click: () => inviaAzione('esporta-png')
        },
        { type: 'separator' },
        { role: 'quit', label: 'Esci' }
      ]
    },
    {
      label: 'Modifica',
      submenu: [
        { label: 'Annulla', accelerator: 'CmdOrCtrl+Z', click: () => inviaAzione('annulla') },
        { label: 'Ripeti', accelerator: 'CmdOrCtrl+Y', click: () => inviaAzione('ripeti') },
        { type: 'separator' },
        { label: 'Copia selezione', accelerator: 'CmdOrCtrl+C', click: () => inviaAzione('copia') },
        { label: 'Incolla', accelerator: 'CmdOrCtrl+V', click: () => inviaAzione('incolla') }
      ]
    },
    {
      label: 'Vista',
      submenu: [
        { label: 'Adatta alla finestra', accelerator: 'CmdOrCtrl+0', click: () => inviaAzione('adatta') },
        { type: 'separator' },
        { role: 'reload', label: 'Ricarica' },
        { role: 'toggleDevTools', label: 'Strumenti per sviluppatori' }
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
    title: 'Apri un progetto Scena GBC',
    properties: ['openFile'],
    filters: [{ name: 'Progetto Scena GBC', extensions: ['scenagbc', 'json'] }]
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
      title: 'Salva il progetto',
      defaultPath: join(app.getPath('documents'), nomeSuggerito),
      filters: [{ name: 'Progetto Scena GBC', extensions: ['scenagbc'] }]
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
    title: 'Salva lo sfondo come PNG',
    defaultPath: join(app.getPath('pictures'), nomeSuggerito),
    filters: [{ name: 'Immagine PNG', extensions: ['png'] }]
  })
  if (risultato.canceled || !risultato.filePath) return null
  await fs.writeFile(risultato.filePath, Buffer.from(dati))
  return risultato.filePath
})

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
    throw new Error('Non riesco a leggere il file scelto.')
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
      title: 'Scegli il progetto GB Studio',
      message: 'Seleziona il file .gbsproj che sta dentro la cartella del progetto',
      properties: ['openFile'],
      filters: [{ name: 'Progetto GB Studio', extensions: ['gbsproj'] }]
    })
    if (risultato.canceled || risultato.filePaths.length === 0) return null
    percorso = risultato.filePaths[0]
  }
  if (!percorso.toLowerCase().endsWith('.gbsproj')) {
    throw new Error('Il file scelto non e\u0300 un progetto GB Studio: deve finire con .gbsproj.')
  }
  if (!(await esiste(percorso))) {
    throw new Error('Il progetto non esiste piu\u0300 in quel percorso.')
  }
  return analizzaProgetto(percorso)
})

ipcMain.handle(
  'gbstudio:esportaSfondo',
  async (_evento, richiesta: RichiestaEsportaSfondo): Promise<EsitoEsportaSfondo> => {
    const nome = normalizzaNomeSfondo(richiesta.nome)
    if (!nome) {
      throw new Error('Il nome dello sfondo non e\u0300 utilizzabile: scrivi almeno una lettera.')
    }

    // Controllo di sicurezza: si scrive solo dentro una vera cartella di
    // progetto GB Studio, cioe' dove c'e' almeno un file .gbsproj.
    const cartellaProgetto = richiesta.cartella
    const voci = await fs.readdir(cartellaProgetto)
    const haProgetto = voci.some((v) => v.toLowerCase().endsWith('.gbsproj'))
    if (!haProgetto) {
      throw new Error(
        'In questa cartella non c\u2019e\u0300 nessun file .gbsproj: per sicurezza non ci scrivo.'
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

// -------------------------------- Avvio --------------------------------

app.whenReady().then(() => {
  creaMenu()
  creaFinestra()
  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) creaFinestra()
  })
})

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') app.quit()
})
