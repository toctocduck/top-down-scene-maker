// Il "contratto" tra l'interfaccia e la parte che tocca il disco.
// L'interfaccia non puo' leggere o scrivere file da sola (per sicurezza):
// chiede a queste funzioni, che girano nel processo principale.

export interface ProgettoAperto {
  percorso: string
  contenuto: string
}

export interface ApiMenu {
  /** Chiama `callback` a ogni comando scelto dal menu. Restituisce come smettere. */
  ascolta(callback: (azione: string) => void): () => void
}

/** Un progetto GB Studio trovato sul disco. */
export interface ProgettoGbStudio {
  /** Percorso del file .gbsproj. */
  percorso: string
  /** La cartella che contiene assets/ e il .gbsproj. */
  cartella: string
  nome: string
  tipo: 'moderno' | 'classico'
  versione: string
  /** Nomi degli sfondi gia' presenti (senza .png). */
  sfondiEsistenti: string[]
  /** Vero se la cartella contiene davvero assets/. */
  sembraProgetto: boolean
}

export interface RichiestaEsportaSfondo {
  cartella: string
  nome: string
  png: Uint8Array
  /** Il contenuto del file JSON con le posizioni degli oggetti. */
  oggetti: string
  sovrascrivi: boolean
}

export interface EsitoEsportaSfondo {
  /** Vero se il file esiste gia' e serve un ok esplicito. */
  serveConferma: boolean
  percorsoPng: string
  percorsoOggetti: string
  nomeUsato: string
}

export interface VoceLibreria {
  /** Cartella dell'asset dentro la libreria. */
  cartella: string
  nome: string
  /** Percorso completo del file principale. */
  file: string
  formato: 'png' | 'zip'
  autore: string
  licenza: string
  fonte: string
  pagina: string
  aggiunto: string
  larghezza: number
  altezza: number
  /** Anteprima come data URL, pronta da mostrare. Vuota per i pacchetti zip. */
  anteprima: string
}

export interface RichiestaSalvaDisegno {
  /** Nome con cui l'asset comparira' nella libreria. */
  nome: string
  /** Il PNG gia' pronto, in byte. */
  png: Uint8Array
  larghezza: number
  altezza: number
}

export interface RichiestaScarica {
  url: string
  nome: string
  autore: string
  licenza: string
  fonte: string
  pagina: string
}

export interface ApiAsset {
  /** Legge un indirizzo JSON (solo dai siti consentiti). */
  json(url: string): Promise<unknown>
  libreria: {
    elenca(): Promise<VoceLibreria[]>
    scarica(richiesta: RichiestaScarica): Promise<VoceLibreria>
    importa(): Promise<VoceLibreria | null>
    elimina(cartella: string): Promise<void>
    apriCartella(): Promise<void>
    /** Il PNG della libreria come data URL, per usarlo come tileset. */
    leggi(cartella: string): Promise<string>
    /** Salva un disegno fatto con l'editor degli asset. */
    salvaDisegno(richiesta: RichiestaSalvaDisegno): Promise<VoceLibreria>
  }
}

export interface RichiestaCreaEdificio {
  /** Nome dell'edificio: diventa anche il nome della cartella. */
  nome: string
  /** Riga di riepilogo da mostrare nel pannello. */
  riepilogo: string
  /** Il modello scelto (piani, larghezza, ascensore...). */
  modello: {
    nome: string
    stile: string
    piani: number
    larghezza: number
    ascensore: boolean
    scale: boolean
    rooftop: boolean
  }
  /** Una scena per piano: il nome da mostrare e il progetto gia' pronto. */
  piani: Array<{ nome: string; json: string }>
}

export interface EdificioSalvato {
  cartella: string
  nome: string
  riepilogo: string
  creato: string
  /** Il modello con cui è stato creato: serve per posarlo di nuovo. */
  modello: Record<string, unknown>
  piani: Array<{ nome: string; file: string }>
}

export interface ApiEdifici {
  elenca(): Promise<EdificioSalvato[]>
  crea(richiesta: RichiestaCreaEdificio): Promise<EdificioSalvato>
  /** Legge il progetto di un piano, pronto da aprire nell'editor. */
  apri(cartella: string, file: string): Promise<string>
  elimina(cartella: string): Promise<void>
}

export interface ApiTimbri {
  /** L'elenco salvato (puo' essere vuoto o contenere voci da scartare). */
  leggi(): Promise<unknown>
  salva(timbri: unknown[]): Promise<void>
}

export interface InformazioniSistema {
  versione: string
  electron: string
  chrome: string
  node: string
  piattaforma: string
  architettura: string
  lingua: string
}

export interface ApiScena {
  /** Salvataggio automatico, senza che l'utente scelga niente. */
  autosalva: {
    leggi(): Promise<string | null>
    scrivi(contenuto: string): Promise<void>
  }
  progetto: {
    apri(): Promise<ProgettoAperto | null>
    salva(contenuto: string, percorso: string | null): Promise<string | null>
    salvaConNome(contenuto: string, nomeSuggerito: string): Promise<string | null>
  }
  png: {
    /** Chiede dove salvare e scrive il PNG. Restituisce il percorso o null. */
    esporta(dati: Uint8Array, nomeSuggerito: string): Promise<string | null>
  }
  gbstudio: {
    /**
     * Apre un progetto GB Studio. Senza `percorso` mostra la finestra di scelta;
     * con `percorso` apre direttamente quel file (utile per riaprire l'ultimo).
     */
    apri(percorso?: string): Promise<ProgettoGbStudio | null>
    esportaSfondo(richiesta: RichiestaEsportaSfondo): Promise<EsitoEsportaSfondo>
    /** Mostra il file nella cartella del sistema. */
    mostraFile(percorso: string): Promise<void>
  }
  asset: ApiAsset
  edifici: ApiEdifici
  timbri: ApiTimbri
  sistema: {
    apriCollegamento(url: string): Promise<void>
    /** La lingua del sistema, per esempio "it-IT" oppure "en-US". */
    lingua(): Promise<string>
    /** Versione, motore e architettura: servono alla finestra delle informazioni. */
    informazioni(): Promise<InformazioniSistema>
    piattaforma: string
  }
}

declare global {
  interface Window {
    scena: ApiScena
    menuScena: ApiMenu
  }
}
