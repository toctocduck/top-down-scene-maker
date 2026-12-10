// Il ponte: espone all'interfaccia solo le poche funzioni necessarie,
// in modo controllato. L'interfaccia non vede Node, i file o il sistema.

import { contextBridge, ipcRenderer } from 'electron'
import type { ApiMenu, ApiScena } from '../shared/api'

const api: ApiScena = {
  autosalva: {
    leggi: () => ipcRenderer.invoke('autosalva:leggi'),
    scrivi: (contenuto: string) => ipcRenderer.invoke('autosalva:scrivi', contenuto)
  },
  progetto: {
    apri: () => ipcRenderer.invoke('progetto:apri'),
    salva: (contenuto: string, percorso: string | null) =>
      ipcRenderer.invoke('progetto:salva', contenuto, percorso),
    salvaConNome: (contenuto: string, nomeSuggerito: string) =>
      ipcRenderer.invoke('progetto:salvaConNome', contenuto, nomeSuggerito)
  },
  png: {
    esporta: (dati: Uint8Array, nomeSuggerito: string) =>
      ipcRenderer.invoke('png:esporta', dati, nomeSuggerito)
  },
  gbstudio: {
    apri: (percorso?: string) => ipcRenderer.invoke('gbstudio:apri', percorso),
    esportaSfondo: (richiesta) => ipcRenderer.invoke('gbstudio:esportaSfondo', richiesta),
    mostraFile: (percorso: string) => ipcRenderer.invoke('gbstudio:mostraFile', percorso)
  },
  asset: {
    json: (url: string) => ipcRenderer.invoke('asset:json', url),
    libreria: {
      elenca: () => ipcRenderer.invoke('libreria:elenca'),
      scarica: (richiesta) => ipcRenderer.invoke('libreria:scarica', richiesta),
      importa: () => ipcRenderer.invoke('libreria:importa'),
      elimina: (cartella: string) => ipcRenderer.invoke('libreria:elimina', cartella),
      apriCartella: () => ipcRenderer.invoke('libreria:apriCartella'),
      leggi: (cartella: string) => ipcRenderer.invoke('libreria:leggi', cartella),
      salvaDisegno: (richiesta) => ipcRenderer.invoke('libreria:salvaDisegno', richiesta)
    }
  },
  timbri: {
    leggi: () => ipcRenderer.invoke('timbri:leggi'),
    salva: (timbri) => ipcRenderer.invoke('timbri:salva', timbri)
  },
  edifici: {
    elenca: () => ipcRenderer.invoke('edifici:elenca'),
    crea: (richiesta) => ipcRenderer.invoke('edifici:crea', richiesta),
    apri: (cartella: string, file: string) => ipcRenderer.invoke('edifici:apri', cartella, file),
    elimina: (cartella: string) => ipcRenderer.invoke('edifici:elimina', cartella)
  },
  sistema: {
    apriCollegamento: (url: string) => ipcRenderer.invoke('sistema:apriCollegamento', url),
    lingua: () => ipcRenderer.invoke('sistema:lingua'),
    informazioni: () => ipcRenderer.invoke('sistema:informazioni'),
    piattaforma: process.platform
  }
}

contextBridge.exposeInMainWorld('scena', api)

// I comandi del menu (File > Salva, Modifica > Annulla…) arrivano qui
// e vengono inoltrati all'interfaccia.
const apiMenu: ApiMenu = {
  ascolta(callback: (azione: string) => void): () => void {
    const gestore = (_evento: unknown, azione: string): void => callback(azione)
    ipcRenderer.on('menu:azione', gestore)
    return () => {
      ipcRenderer.removeListener('menu:azione', gestore)
    }
  }
}

contextBridge.exposeInMainWorld('menuScena', apiMenu)
