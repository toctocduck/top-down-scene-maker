// La ricerca di asset gratuiti: catalogo curato, lettura delle risposte delle
// due fonti che permettono la ricerca automatica, e regole sulle licenze.
//
// Nota importante, verificata leggendo i termini dei siti:
//   - GB Studio Plugin Registry e GitHub hanno API ufficiali: si possono usare.
//   - OpenGameArt, itch.io e Kenney NON hanno un'API di ricerca e i loro termini
//     vietano la raccolta automatica. Per loro l'app mostra dei link pronti che
//     si aprono nel browser: nessun contenuto viene scaricato senza che tu lo
//     abbia chiesto.

export type CategoriaAsset = 'tileset' | 'sprite' | 'sfondo' | 'palette' | 'font' | 'vario'

// ------------------------------ Catalogo curato ------------------------------

export interface LinkCurato {
  titolo: string
  descrizione: string
  licenza: string
  /** "libera" = la licenza del sito lo permette; "varia" = dipende dal singolo asset. */
  statoLicenza: 'libera' | 'varia'
  sito: string
  url: string
  categoria: CategoriaAsset
}

/**
 * Indirizzi verificati uno per uno (rispondono 200). Sono ricerche gia\u0300
 * impostate sul tema Game Boy: si aprono nel browser e scegli tu cosa scaricare.
 */
export const LINK_CURATI: LinkCurato[] = [
  {
    titolo: 'OpenGameArt — ricerca "gameboy"',
    descrizione:
      'Il catalogo libero piu\u0300 grande: tileset, sprite e sfondi a tema Game Boy. Filtra tu per licenza.',
    licenza: 'CC0, CC-BY, GPL: dipende dall\u2019asset, controlla la scheda',
      statoLicenza: 'varia',
    sito: 'OpenGameArt',
    url: 'https://opengameart.org/art-search?keys=gameboy',
    categoria: 'vario'
  },
  {
    titolo: 'OpenGameArt — solo arte 2D',
    descrizione: 'La stessa ricerca, gia\u0300 filtrata sulla grafica 2D (niente musica).',
    licenza: 'CC0, CC-BY, GPL: dipende dall\u2019asset',
      statoLicenza: 'varia',
    sito: 'OpenGameArt',
    url: 'https://opengameart.org/art-search-advanced?keys=game+boy&field_art_type_tid%5B%5D=9',
    categoria: 'vario'
  },
  {
    titolo: 'itch.io — asset gratis tag gameboy',
    descrizione: 'Pacchetti gratuiti di pixel art per Game Boy e Game Boy Color.',
    licenza: 'Dipende dall\u2019autore: la licenza e\u0300 scritta nella pagina dell\u2019asset',
      statoLicenza: 'varia',
    sito: 'itch.io',
    url: 'https://itch.io/game-assets/free/tag-gameboy',
    categoria: 'vario'
  },
  {
    titolo: 'itch.io — solo asset CC0',
    descrizione: 'Filtrato sulle licenze CC0: uso libero anche commerciale, senza attribuzione.',
    licenza: 'CC0 (dominio pubblico)',
      statoLicenza: 'libera',
    sito: 'itch.io',
    url: 'https://itch.io/game-assets/assets-cc0/tag-gameboy',
    categoria: 'vario'
  },
  {
    titolo: 'Kenney — 1-Bit Pack',
    descrizione:
      'Migliaia di pezzi in bianco e nero: si adattano benissimo ai quattro colori del Game Boy.',
    licenza: 'CC0 (dominio pubblico, nessuna attribuzione richiesta)',
      statoLicenza: 'libera',
    sito: 'Kenney',
    url: 'https://kenney.nl/assets/1-bit-pack',
    categoria: 'tileset'
  },
  {
    titolo: 'Kenney — Tiny Dungeon',
    descrizione: 'Mura, porte, personaggi e oggetti in stile 16x16: ottimo per i tile da 8x8.',
    licenza: 'CC0 (dominio pubblico, nessuna attribuzione richiesta)',
      statoLicenza: 'libera',
    sito: 'Kenney',
    url: 'https://kenney.nl/assets/tiny-dungeon',
    categoria: 'tileset'
  },
  {
    titolo: 'GB Studio Community Assets',
    descrizione:
      'Raccolta della comunita\u0300 di GB Studio: tileset, sprite, sfondi, font e UI gia\u0300 nei formati giusti.',
    licenza: 'MIT (nessuna attribuzione richiesta, uso commerciale permesso)',
      statoLicenza: 'libera',
    sito: 'GitHub',
    url: 'https://github.com/DeerTears/GB-Studio-Community-Assets',
    categoria: 'vario'
  },
  {
    titolo: 'Lospec — palettes',
    descrizione:
      'Migliaia di palette a 4 colori: utile per scegliere i toni giusti prima di disegnare.',
    licenza: 'Le palette sono condivise dagli autori: controlla la scheda',
      statoLicenza: 'varia',
    sito: 'Lospec',
    url: 'https://lospec.com/palette-list',
    categoria: 'palette'
  }
]

/** Cerca nel catalogo curato. Confronto semplice, senza maiuscole ne\u0301 accenti. */
export function filtraLinkCurati(testo: string): LinkCurato[] {
  const pulito = testo
    .trim()
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
  if (!pulito) return LINK_CURATI
  return LINK_CURATI.filter((l) =>
    `${l.titolo} ${l.descrizione} ${l.sito} ${l.licenza}`
      .toLowerCase()
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .includes(pulito)
  )
}

// ------------------------------ Licenze ------------------------------

const LICENZE_LIBERE = [
  'mit',
  'isc',
  'apache-2.0',
  'bsd-2-clause',
  'bsd-3-clause',
  'gpl-3.0',
  'gpl-2.0',
  'lgpl-3.0',
  'mpl-2.0',
  'ofl-1.1',
  'cc0-1.0',
  'cc-by-4.0',
  'cc-by-3.0',
  'cc-by-sa-4.0',
  'unlicense'
]

/**
 * Vero se la licenza permette di usare e ridistribuire l'asset.
 * In caso di dubbio restituisce false: meglio bloccare che combinare guai.
 */
export function licenzaLibera(licenza: string): boolean {
  const l = licenza.trim().toLowerCase()
  if (!l) return false
  if (l.includes('exclusive') || l.includes('esclusiva') || l.includes('propriet')) return false
  if (l.includes('noncommercial') || l.includes('non-commercial')) return false
  if (l.includes('sconosciut') || l.includes('unknown') || l.includes('noassertion')) return false
  return LICENZE_LIBERE.includes(l) || l.startsWith('cc0') || l.startsWith('cc-by') || l.startsWith('ofl')
}

/** La licenza scritta in modo comprensibile, con il semaforo. */
export function descriviLicenza(licenza: string): { testo: string; libera: boolean } {
  const libera = licenzaLibera(licenza)
  const nome = licenza.trim() || 'non dichiarata'
  if (!libera) {
    if (nome.toLowerCase().includes('exclusive')) {
      return { testo: `${nome} — non e\u0300 libera: non scaricare`, libera }
    }
    if (nome === 'non dichiarata' || nome.toLowerCase().includes('unknown')) {
      return { testo: 'licenza non dichiarata — chiedi all\u2019autore', libera }
    }
    return { testo: `${nome} — da verificare prima di usarla`, libera }
  }
  if (nome.toLowerCase().startsWith('cc0') || nome.toLowerCase() === 'unlicense') {
    return { testo: `${nome} — libera, nessuna attribuzione richiesta`, libera }
  }
  if (nome.toLowerCase().startsWith('cc-by')) {
    return { testo: `${nome} — libera, devi citare l\u2019autore`, libera }
  }
  return { testo: `${nome} — libera`, libera }
}

// ------------------------------ GB Studio Plugin Registry ------------------------------

export interface VocePlugin {
  id: string
  nome: string
  autore: string
  descrizione: string
  licenza: string
  versione: string
  tipo: string
  immagine: string | null
  /** La pagina da aprire nel browser per saperne di piu\u0300. */
  scheda: string
  /** L'indirizzo del pacchetto da scaricare. */
  download: string
  libera: boolean
}

const BASE_PLUGIN = 'https://plugins.gbstudio.dev'

function codificaPercorso(percorso: string): string {
  return percorso
    .split('/')
    .map((pezzo) => encodeURIComponent(pezzo))
    .join('/')
}

/** Trasforma la risposta di plugins.gbstudio.dev/repository.json in un elenco leggibile. */
export function daRegistroPlugin(risposta: unknown): VocePlugin[] {
  const contenitore = risposta as { plugins?: unknown } | null
  const elenco = contenitore?.plugins
  if (!Array.isArray(elenco)) return []

  return elenco
    .filter((voce): voce is Record<string, unknown> => Boolean(voce) && typeof voce === 'object')
    .filter((voce) => typeof voce.id === 'string' && voce.id.length > 0)
    .map((voce) => {
      const id = String(voce.id)
      const idCodificato = codificaPercorso(id)
      const immagini = Array.isArray(voce.images)
        ? voce.images.filter((i): i is string => typeof i === 'string')
        : []
      const licenza = typeof voce.license === 'string' ? voce.license : ''
      return {
        id,
        nome: typeof voce.name === 'string' ? voce.name : id,
        autore: typeof voce.author === 'string' ? voce.author : '',
        descrizione: typeof voce.description === 'string' ? voce.description : '',
        licenza,
        versione: typeof voce.version === 'string' ? voce.version : '',
        tipo: typeof voce.type === 'string' ? voce.type : '',
        immagine: immagini.length > 0 ? `${BASE_PLUGIN}/${idCodificato}/${immagini[0]}` : null,
        scheda: typeof voce.url === 'string' ? voce.url : `${BASE_PLUGIN}/${idCodificato}/plugin.zip`,
        download: `${BASE_PLUGIN}/${idCodificato}/plugin.zip`,
        libera: licenzaLibera(licenza)
      }
    })
}

/** Quanti pacchetti di soli asset ci sono: nell'interfaccia serve per essere onesti. */
export function contaAssetPack(voci: VocePlugin[]): number {
  return voci.filter((v) => v.tipo === 'assetPack').length
}

// ------------------------------ GitHub ------------------------------

export interface VoceGitHub {
  proprietario: string
  nome: string
  nomeCompleto: string
  descrizione: string
  licenza: string
  stelle: number
  ramo: string
  pagina: string
  libera: boolean
}

/** Aggiunge "gameboy" alla ricerca se non c'e' gia\u0300: i risultati sono molto piu\u0300 centrati. */
export function costruisciQueryGitHub(testo: string): string {
  const pulito = testo.trim()
  const minuscolo = pulito.toLowerCase()
  const haGia = /game ?boy|\bgbc?\b/.test(minuscolo)
  if (!pulito) return 'gameboy pixel art tileset'
  return haGia ? pulito : `${pulito} gameboy`
}

export function daRicercaGitHub(risposta: unknown): VoceGitHub[] {
  const contenitore = risposta as { items?: unknown } | null
  const elenco = contenitore?.items
  if (!Array.isArray(elenco)) return []

  return elenco
    .filter((voce): voce is Record<string, unknown> => Boolean(voce) && typeof voce === 'object')
    .filter((voce) => typeof voce.full_name === 'string' && voce.full_name.includes('/'))
    .map((voce) => {
      const nomeCompleto = String(voce.full_name)
      const [proprietario, nome] = nomeCompleto.split('/')
      const licenzaOggetto = voce.license as { spdx_id?: unknown } | null
      const spdx = licenzaOggetto && typeof licenzaOggetto.spdx_id === 'string'
        ? licenzaOggetto.spdx_id
        : ''
      const licenza = spdx === 'NOASSERTION' ? '' : spdx
      return {
        proprietario,
        nome,
        nomeCompleto,
        descrizione: typeof voce.description === 'string' ? voce.description : '',
        licenza,
        stelle: typeof voce.stargazers_count === 'number' ? voce.stargazers_count : 0,
        ramo: typeof voce.default_branch === 'string' ? voce.default_branch : 'main',
        pagina: typeof voce.html_url === 'string' ? voce.html_url : `https://github.com/${nomeCompleto}`,
        libera: licenzaLibera(licenza)
      }
    })
    // Prima i repository con una licenza utilizzabile, poi i piu' popolari:
    // cosi' in cima c'e' subito qualcosa che puoi davvero scaricare.
    .sort((a, b) => {
      if (a.libera !== b.libera) return a.libera ? -1 : 1
      if (a.stelle !== b.stelle) return b.stelle - a.stelle
      return a.nomeCompleto.localeCompare(b.nomeCompleto)
    })
}

export interface FileGitHub {
  nome: string
  percorso: string
  /** Indirizzo diretto del contenuto (solo per le immagini). */
  scarica: string | null
  dimensione: number
  tipo: 'file' | 'cartella'
}

/** Elenca solo cartelle e immagini PNG di una cartella di un repository. */
export function daContenutiGitHub(risposta: unknown): FileGitHub[] {
  if (!Array.isArray(risposta)) return []
  return risposta
    .filter((voce): voce is Record<string, unknown> => Boolean(voce) && typeof voce === 'object')
    .filter((voce) => typeof voce.name === 'string' && typeof voce.path === 'string')
    .filter((voce) => {
      if (voce.type === 'dir') return true
      const nome = String(voce.name).toLowerCase()
      return voce.type === 'file' && nome.endsWith('.png')
    })
    .map((voce) => ({
      nome: String(voce.name),
      percorso: String(voce.path),
      scarica: typeof voce.download_url === 'string' ? voce.download_url : null,
      dimensione: typeof voce.size === 'number' ? voce.size : 0,
      tipo: (voce.type === 'dir' ? 'cartella' : 'file') as 'cartella' | 'file'
    }))
    .sort((a, b) => (a.tipo === b.tipo ? a.nome.localeCompare(b.nome) : a.tipo === 'cartella' ? -1 : 1))
}

// ------------------------------ File ------------------------------

/** Un nome di file o cartella sempre sicuro. */
export function nomeFileSicuro(nome: string): string {
  return nome
    .trim()
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9._-]+/g, '-')
    .replace(/-{2,}/g, '-')
    .replace(/^[-._]+/, '')
    .replace(/[-._]+$/, '')
    .slice(0, 60)
}

/**
 * Legge larghezza e altezza da un PNG senza decodificarlo.
 * I byte 16-23 dell'intestazione contengono le due misure.
 */
export function dimensioniPng(dati: Uint8Array): { larghezza: number; altezza: number } | null {
  if (dati.length < 24) return null
  const firma = [137, 80, 78, 71, 13, 10, 26, 10]
  for (let i = 0; i < firma.length; i++) {
    if (dati[i] !== firma[i]) return null
  }
  const leggi = (posizione: number): number =>
    ((dati[posizione] << 24) |
      (dati[posizione + 1] << 16) |
      (dati[posizione + 2] << 8) |
      dati[posizione + 3]) >>>
    0
  const larghezza = leggi(16)
  const altezza = leggi(20)
  if (larghezza === 0 || altezza === 0) return null
  return { larghezza, altezza }
}

/** Come si chiama un tileset in base alla sua misura, per aiutare l'utente. */
export function consigliaTileset(dimensioni: { larghezza: number; altezza: number }): string {
  const { larghezza, altezza } = dimensioni
  if (larghezza % 8 !== 0 || altezza % 8 !== 0) {
    return 'Attenzione: le misure non sono multiple di 8, i tile risulteranno sfasati.'
  }
  const quanti = (larghezza / 8) * (altezza / 8)
  return `Contiene ${quanti} tile da 8x8 pixel.`
}
