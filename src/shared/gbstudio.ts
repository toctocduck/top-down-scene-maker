// Regole per parlare con un progetto GB Studio senza rompere niente.
// Qui ci sono solo funzioni pure: le prove automatiche le controllano una per una.
//
// Come funziona un progetto GB Studio (verificato sul codice di GB Studio 4.3.3):
//   <cartella>/<nome>.gbsproj      solo metadati: nome, autore, versione
//   <cartella>/assets/backgrounds/ gli sfondi, uno per file PNG
// Non esiste un elenco degli sfondi dentro il .gbsproj: GB Studio guarda la
// cartella. Un PNG nuovo viene preso in automatico quando riapri il progetto.

export interface MetadatiProgetto {
  nome: string
  /** "moderno" = GB Studio 4 e successivi; "classico" = 3.x e precedenti. */
  tipo: 'moderno' | 'classico'
  versione: string
}

/**
 * Trasforma un nome scritto da una persona in un nome di file sicuro.
 * GB Studio ricava il nome interno dello sfondo dal nome del file, quindi
 * conviene usare solo lettere minuscole, numeri, trattino e trattino basso.
 */
export function normalizzaNomeSfondo(nome: string): string {
  return nome
    .trim()
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '') // toglie gli accenti
    .replace(/[^a-z0-9_-]+/g, '-')
    .replace(/-{2,}/g, '-')
    .replace(/^[-_]+/, '')
    .replace(/[-_]+$/, '')
    .slice(0, 40)
}

/** Vero se il nome e' utilizzabile cosi' com'e'. */
export function nomeSfondoValido(nome: string): boolean {
  return normalizzaNomeSfondo(nome).length > 0
}

/**
 * Legge i metadati di un .gbsproj.
 * Non lancia errori: se il file e' strano, restituisce dei valori di ripiego.
 */
export function leggiMetadatiProgetto(testo: string, nomeCartella: string): MetadatiProgetto {
  let dati: Record<string, unknown> = {}
  try {
    const letto: unknown = JSON.parse(testo)
    if (letto && typeof letto === 'object') dati = letto as Record<string, unknown>
  } catch {
    // Un .gbsproj illeggibile non deve fermare l'esportazione: si procede
    // con i valori di ripiego e la cartella assets/.
  }

  const nome = typeof dati.name === 'string' && dati.name.trim() ? dati.name.trim() : nomeCartella
  const tipo = dati._resourceType === 'project' ? 'moderno' : 'classico'
  const versione = typeof dati._version === 'string' ? dati._version : 'sconosciuta'
  return { nome, tipo, versione }
}

/**
 * Le righe da mostrare dopo un'esportazione riuscita.
 * Sono scritte per essere capite da chi non programma.
 */
export function istruzioniDopoEsportazione(
  percorsoPng: string,
  percorsoOggetti: string,
  tipoProgetto: 'moderno' | 'classico'
): string[] {
  const righe = [
    `Sfondo salvato in: ${percorsoPng}`,
    percorsoOggetti ? `Posizioni degli oggetti salvate in: ${percorsoOggetti}` : '',
    tipoProgetto === 'moderno'
      ? 'Ora apri GB Studio e riapri il progetto: lo sfondo comparira\u0300 tra gli sfondi disponibili.'
      : 'Ora apri GB Studio e riapri il progetto: lo sfondo comparira\u0300 tra gli sfondi disponibili.',
    'Se GB Studio era gia\u0300 aperto, chiudilo e riapri il progetto: altrimenti non se ne accorge.'
  ]
  return righe.filter((r) => r.length > 0)
}
