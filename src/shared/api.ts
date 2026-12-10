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
  sistema: {
    apriCollegamento(url: string): Promise<void>
    piattaforma: string
  }
}

declare global {
  interface Window {
    scena: ApiScena
    menuScena: ApiMenu
  }
}
