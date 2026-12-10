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
