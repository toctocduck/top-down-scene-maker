// La finestra "Asset gratuiti": catalogo curato, ricerca nelle due fonti che
// permettono la ricerca automatica, e la libreria personale.
//
// Regola di fondo: si scarica solo dove i termini lo permettono e solo se la
// licenza e' chiara. Dove non e' possibile, l'app apre il browser.

import { t } from '../../shared/i18n'
import {
  LINK_CURATI,
  consigliaTileset,
  costruisciQueryGitHub,
  daContenutiGitHub,
  daRegistroPlugin,
  daRicercaGitHub,
  descriviLicenza,
  filtraLinkCurati,
  type FileGitHub,
  type LinkCurato,
  type VoceGitHub,
  type VocePlugin
} from '../../shared/asset'
import type { VoceLibreria } from '../../shared/api'

export interface OpzioniAsset {
  /** Prende il PNG scelto dalla libreria e lo usa come tileset. */
  onUsaTileset: (pngDataUrl: string, nome: string) => Promise<void>
  onMessaggio: (testo: string) => void
}

type Scheda = 'cerca' | 'libreria'

interface Stato {
  scheda: Scheda
  testo: string
  caricamento: boolean
  avvisi: string[]
  link: LinkCurato[]
  plugin: VocePlugin[]
  github: VoceGitHub[]
  repo: { voce: VoceGitHub; percorso: string; file: FileGitHub[] } | null
  libreria: VoceLibreria[]
  cercato: boolean
}

// ------------------------------ Piccoli aiuti ------------------------------

function crea<K extends keyof HTMLElementTagNameMap>(
  tag: K,
  classe?: string,
  testo?: string
): HTMLElementTagNameMap[K] {
  const nodo = document.createElement(tag)
  if (classe) nodo.className = classe
  if (testo !== undefined) nodo.textContent = testo
  return nodo
}

function bottone(etichetta: string, classe?: string): HTMLButtonElement {
  const b = crea('button', classe ?? undefined, etichetta)
  b.type = 'button'
  return b
}

/** Etichetta colorata che dice subito se la licenza e' utilizzabile. */
function distintivoLicenza(licenza: string): HTMLElement {
  const descrizione = descriviLicenza(licenza)
  const nodo = crea('span', `licenza ${descrizione.libera ? 'libera' : 'bloccata'}`)
  nodo.textContent = descrizione.testo
  return nodo
}

function formattaMisure(voce: VoceLibreria): string {
  if (voce.formato === 'zip') return 'pacchetto di più file'
  if (!voce.larghezza || !voce.altezza) return ''
  return `${voce.larghezza} x ${voce.altezza} px · ${consigliaTileset({
    larghezza: voce.larghezza,
    altezza: voce.altezza
  })}`
}

// ------------------------------ La finestra ------------------------------

export function apriFinestraAsset(opzioni: OpzioniAsset): void {
  const stato: Stato = {
    scheda: 'cerca',
    testo: '',
    caricamento: false,
    avvisi: [],
    link: LINK_CURATI,
    plugin: [],
    github: [],
    repo: null,
    libreria: [],
    cercato: false
  }

  const velo = crea('div', 'velo aperto')
  const scatola = crea('div', 'dialogo largo')

  // --- Intestazione ---
  const testata = crea('div', 'testata')
  testata.appendChild(crea('h2', undefined, t('Asset gratuiti')))
  const chiudi = bottone(t('Chiudi'), 'icona')
  chiudi.addEventListener('click', () => velo.remove())
  testata.appendChild(chiudi)
  scatola.appendChild(testata)

  // --- Schede ---
  const schede = crea('div', 'schede')
  const pulsanteCerca = bottone(t('Cerca'), 'scheda')
  const pulsanteLibreria = bottone(t('La mia libreria'), 'scheda')
  schede.appendChild(pulsanteCerca)
  schede.appendChild(pulsanteLibreria)
  scatola.appendChild(schede)

  // --- Barra di ricerca ---
  const rigaRicerca = crea('div', 'riga-ricerca')
  const campo = crea('input')
  campo.type = 'search'
  campo.placeholder = t('Cerca: tileset, sprite, sfondo, gameboy…')
  const vai = bottone(t('Cerca'), 'primario')
  rigaRicerca.appendChild(campo)
  rigaRicerca.appendChild(vai)
  scatola.appendChild(rigaRicerca)

  const avvisi = crea('div', 'avvisi')
  scatola.appendChild(avvisi)

  const risultati = crea('div', 'risultati')
  scatola.appendChild(risultati)

  const pieDiPagina = crea('p', 'nota piede')
  scatola.appendChild(pieDiPagina)

  velo.appendChild(scatola)
  document.body.appendChild(velo)
  campo.focus()

  // ------------------------------ Disegno ------------------------------

  function disegna(): void {
    pulsanteCerca.classList.toggle('attiva', stato.scheda === 'cerca')
    pulsanteLibreria.classList.toggle('attiva', stato.scheda === 'libreria')
    rigaRicerca.hidden = stato.scheda !== 'cerca'
    avvisi.textContent = t('')
    risultati.textContent = t('')

    if (stato.caricamento) {
      risultati.appendChild(crea('p', 'nota', t('Sto cercando…')))
      return
    }

    for (const avviso of stato.avvisi) {
      avvisi.appendChild(crea('p', 'nota avviso', avviso))
    }

    if (stato.scheda === 'cerca') disegnaRicerca()
    else disegnaLibreria()
  }

  function disegnaRicerca(): void {
    if (stato.repo) {
      disegnaRepo()
      return
    }

    // 1. Link curati
    if (stato.link.length > 0) {
      risultati.appendChild(
        crea(
          'h3',
          'gruppo-risultati',
          'Posti dove cercare (si aprono nel browser: li scarichi tu)'
        )
      )
      for (const link of stato.link) {
        risultati.appendChild(cartaLink(link))
      }
    }

    // 2. Pacchetti ufficiali di GB Studio
    if (stato.plugin.length > 0) {
      risultati.appendChild(crea('h3', 'gruppo-risultati', t('Pacchetti ufficiali di GB Studio')))
      for (const plugin of stato.plugin) {
        risultati.appendChild(cartaPlugin(plugin))
      }
    } else if (stato.cercato) {
      risultati.appendChild(
        crea(
          'p',
          'nota',
          t(
            'Nessun pacchetto di soli asset corrisponde alla ricerca. Non è un errore: nel registro ufficiale i pacchetti di grafica sono pochi.'
          )
        )
      )
    }

    // 3. Repository GitHub
    if (stato.github.length > 0) {
      risultati.appendChild(
        crea('h3', 'gruppo-risultati', t('Repository su GitHub con licenza dichiarata'))
      )
      for (const repo of stato.github) {
        risultati.appendChild(cartaRepo(repo))
      }
    }

    if (stato.cercato && stato.link.length === 0 && stato.plugin.length === 0 && stato.github.length === 0) {
      risultati.appendChild(
        crea('p', 'nota', t('Nessun risultato. Prova con parole più semplici, per esempio "tileset".'))
      )
    }

    pieDiPagina.textContent = t(
      'OpenGameArt, itch.io e Kenney non hanno un’API di ricerca e i loro termini vietano la raccolta automatica: per questo si aprono nel browser. GitHub e il registro di GB Studio hanno un’API ufficiale, quindi la ricerca è qui dentro. Scarica solo ciò che la licenza permette.'
    )
  }

  function cartaLink(link: LinkCurato): HTMLElement {
    const carta = crea('div', 'carta')
    const testi = crea('div', 'testi')
    testi.appendChild(crea('div', 'titolo-carta', link.titolo))
    const sotto = crea('div', 'sotto-carta')
    sotto.appendChild(crea('span', 'sito', link.sito))
    const badge = crea(
      'span',
      `licenza ${link.statoLicenza === 'libera' ? 'libera' : 'variabile'}`
    )
    badge.textContent = link.licenza
    sotto.appendChild(badge)
    testi.appendChild(sotto)
    testi.appendChild(crea('p', 'nota', link.descrizione))

    const azioni = crea('div', 'azioni-carta')
    const apri = bottone(t('Apri nel browser'))
    apri.addEventListener('click', () => {
      void window.scena.sistema.apriCollegamento(link.url)
    })
    azioni.appendChild(apri)
    testi.appendChild(azioni)

    carta.appendChild(testi)
    return carta
  }

  function cartaPlugin(plugin: VocePlugin): HTMLElement {
    const carta = crea('div', 'carta')
    if (plugin.immagine) {
      const img = crea('img', 'anteprima')
      img.src = plugin.immagine
      img.alt = plugin.nome
      img.loading = 'lazy'
      carta.appendChild(img)
    }
    const testi = crea('div', 'testi')
    testi.appendChild(crea('div', 'titolo-carta', plugin.nome))
    const sotto = crea('div', 'sotto-carta')
    sotto.appendChild(crea('span', 'sito', plugin.autore || 'autore sconosciuto'))
    sotto.appendChild(distintivoLicenza(plugin.licenza))
    testi.appendChild(sotto)
    if (plugin.descrizione) testi.appendChild(crea('p', 'nota', plugin.descrizione))

    const azioni = crea('div', 'azioni-carta')
    if (plugin.scheda) {
      const apri = bottone(t('Scheda'))
      apri.addEventListener('click', () => void window.scena.sistema.apriCollegamento(plugin.scheda))
      azioni.appendChild(apri)
    }
    const aggiungi = bottone(t('Aggiungi alla mia libreria'), 'primario')
    aggiungi.disabled = !plugin.libera
    aggiungi.title = plugin.libera
      ? 'Scarica il pacchetto nella libreria, con la licenza scritta accanto'
      : 'La licenza non permette il download automatico'
    aggiungi.addEventListener('click', async () => {
      aggiungi.disabled = true
      aggiungi.textContent = t('Scarico…')
      try {
        await window.scena.asset.libreria.scarica({
          url: plugin.download,
          nome: plugin.nome,
          autore: plugin.autore,
          licenza: plugin.licenza,
          fonte: 'GB Studio Plugin Registry',
          pagina: plugin.scheda
        })
        opzioni.onMessaggio(`"${plugin.nome}" aggiunto alla tua libreria.`)
        stato.scheda = 'libreria'
        await caricaLibreria()
      } catch (errore) {
        stato.avvisi = [errore instanceof Error ? errore.message : String(errore)]
        aggiungi.disabled = false
        aggiungi.textContent = t('Aggiungi alla mia libreria')
        disegna()
      }
    })
    azioni.appendChild(aggiungi)
    testi.appendChild(azioni)

    carta.appendChild(testi)
    return carta
  }

  function cartaRepo(repo: VoceGitHub): HTMLElement {
    const carta = crea('div', 'carta')
    const testi = crea('div', 'testi')
    testi.appendChild(crea('div', 'titolo-carta', repo.nomeCompleto))
    const sotto = crea('div', 'sotto-carta')
    sotto.appendChild(crea('span', 'sito', `${repo.stelle} stelle`))
    sotto.appendChild(distintivoLicenza(repo.licenza))
    testi.appendChild(sotto)
    if (repo.descrizione) testi.appendChild(crea('p', 'nota', repo.descrizione))

    const azioni = crea('div', 'azioni-carta')
    const apri = bottone(t('Apri nel browser'))
    apri.addEventListener('click', () => void window.scena.sistema.apriCollegamento(repo.pagina))
    azioni.appendChild(apri)

    const sfoglia = bottone(t('Sfoglia le immagini'), 'primario')
    sfoglia.disabled = !repo.libera
    sfoglia.title = repo.libera
      ? 'Vedi i PNG del repository e aggiungili alla libreria'
      : 'Senza una licenza dichiarata non scarico nulla: apri il browser e chiedi all’autore'
    sfoglia.addEventListener('click', () => void apriRepo(repo, ''))
    azioni.appendChild(sfoglia)
    testi.appendChild(azioni)

    carta.appendChild(testi)
    return carta
  }

  function disegnaRepo(): void {
    if (!stato.repo) return
    const { voce, percorso, file } = stato.repo

    const barra = crea('div', 'barra-repo')
    const indietro = bottone(t('Torna ai risultati'))
    indietro.addEventListener('click', () => {
      stato.repo = null
      disegna()
    })
    barra.appendChild(indietro)
    barra.appendChild(crea('span', 'percorso-repo', `${voce.nomeCompleto}/${percorso}`))
    risultati.appendChild(barra)

    if (!voce.libera) {
      risultati.appendChild(
        crea(
          'p',
          'nota avviso',
          t(
            'Questo repository non dichiara una licenza: non scarico niente da qui. Apri la pagina nel browser e chiedi all’autore.'
          )
        )
      )
    }

    if (file.length === 0) {
      risultati.appendChild(crea('p', 'nota', t('Qui non ci sono immagini PNG né cartelle.')))
      return
    }

    for (const voce2 of file) {
      const riga = crea('div', 'carta compatta')
      const testi = crea('div', 'testi')
      testi.appendChild(crea('div', 'titolo-carta', voce2.nome))
      if (voce2.tipo === 'cartella') {
        const apri = bottone(t('Apri la cartella'))
        apri.addEventListener('click', () => void apriRepo(voce, voce2.percorso))
        testi.appendChild(apri)
      } else {
        const aggiungi = bottone(t('Aggiungi alla mia libreria'), 'primario')
        aggiungi.disabled = !voce.libera || !voce2.scarica
        aggiungi.addEventListener('click', async () => {
          if (!voce2.scarica) return
          aggiungi.disabled = true
          aggiungi.textContent = t('Scarico…')
          try {
            await window.scena.asset.libreria.scarica({
              url: voce2.scarica,
              nome: voce2.nome.replace(/\.png$/i, ''),
              autore: voce.proprietario,
              licenza: voce.licenza,
              fonte: voce.nomeCompleto,
              pagina: voce.pagina
            })
            opzioni.onMessaggio(`"${voce2.nome}" aggiunto alla tua libreria.`)
            stato.scheda = 'libreria'
            await caricaLibreria()
          } catch (errore) {
            stato.avvisi = [errore instanceof Error ? errore.message : String(errore)]
            aggiungi.disabled = false
            aggiungi.textContent = t('Aggiungi alla mia libreria')
            disegna()
          }
        })
        testi.appendChild(aggiungi)
      }
      riga.appendChild(testi)
      risultati.appendChild(riga)
    }
  }

  function disegnaLibreria(): void {
    const azioni = crea('div', 'azioni-carta')
    const importa = bottone(t('Aggiungi un PNG dalla cartella…'), 'primario')
    importa.addEventListener('click', async () => {
      try {
        const voce = await window.scena.asset.libreria.importa()
        if (voce) {
          opzioni.onMessaggio(`"${voce.nome}" aggiunto alla tua libreria.`)
          await caricaLibreria()
        }
      } catch (errore) {
        stato.avvisi = [errore instanceof Error ? errore.message : String(errore)]
        disegna()
      }
    })
    azioni.appendChild(importa)
    const apriCartella = bottone(t('Apri la cartella sul computer'))
    apriCartella.addEventListener('click', () => void window.scena.asset.libreria.apriCartella())
    azioni.appendChild(apriCartella)
    risultati.appendChild(azioni)

    if (stato.libreria.length === 0) {
      risultati.appendChild(
        crea(
          'p',
          'nota',
          t(
            'La tua libreria è vuota. Cerca qualcosa, oppure aggiungi un PNG che hai già scaricato: finirà qui con autore e licenza scritti accanto.'
          )
        )
      )
    }

    for (const voce of stato.libreria) {
      const carta = crea('div', 'carta')
      if (voce.anteprima) {
        const img = crea('img', 'anteprima grande')
        img.src = voce.anteprima
        img.alt = voce.nome
        carta.appendChild(img)
      }
      const testi = crea('div', 'testi')
      testi.appendChild(crea('div', 'titolo-carta', voce.nome))
      const sotto = crea('div', 'sotto-carta')
      sotto.appendChild(crea('span', 'sito', voce.autore || 'autore non indicato'))
      sotto.appendChild(distintivoLicenza(voce.licenza))
      testi.appendChild(sotto)
      testi.appendChild(crea('p', 'nota', formattaMisure(voce)))

      const rigaAzioni = crea('div', 'azioni-carta')
      if (voce.formato === 'png') {
        const usa = bottone(t('Usa come tileset'), 'primario')
        usa.addEventListener('click', async () => {
          try {
            const dati = await window.scena.asset.libreria.leggi(voce.cartella)
            await opzioni.onUsaTileset(dati, voce.nome)
            velo.remove()
          } catch (errore) {
            stato.avvisi = [errore instanceof Error ? errore.message : String(errore)]
            disegna()
          }
        })
        rigaAzioni.appendChild(usa)
      }
      if (voce.pagina) {
        const pagina = bottone(t('Scheda'))
        pagina.addEventListener('click', () => void window.scena.sistema.apriCollegamento(voce.pagina))
        rigaAzioni.appendChild(pagina)
      }
      const elimina = bottone(t('Togli dalla libreria'))
      elimina.addEventListener('click', async () => {
        await window.scena.asset.libreria.elimina(voce.cartella)
        opzioni.onMessaggio(`"${voce.nome}" tolto dalla libreria.`)
        await caricaLibreria()
      })
      rigaAzioni.appendChild(elimina)
      testi.appendChild(rigaAzioni)

      carta.appendChild(testi)
      risultati.appendChild(carta)
    }

    pieDiPagina.textContent = t(
      'Ogni asset ha accanto un file scheda.json con autore, licenza e provenienza. Tienilo insieme all’immagine: se pubblichi il gioco, ti serve per rispettare la licenza.'
    )
  }

  // ------------------------------ Azioni ------------------------------

  async function cerca(): Promise<void> {
    stato.testo = campo.value
    stato.caricamento = true
    stato.avvisi = []
    stato.repo = null
    disegna()

    stato.link = filtraLinkCurati(stato.testo)

    // 1. Registro ufficiale di GB Studio
    try {
      const risposta = await window.scena.asset.json(
        'https://plugins.gbstudio.dev/repository.json'
      )
      const tutti = daRegistroPlugin(risposta)
      const testo = stato.testo.trim().toLowerCase()
      stato.plugin = tutti
        .filter((p) => p.tipo === 'assetPack')
        .filter(
          (p) =>
            !testo ||
            `${p.nome} ${p.autore} ${p.descrizione}`.toLowerCase().includes(testo)
        )
        .slice(0, 12)
    } catch (errore) {
      stato.plugin = []
      stato.avvisi.push(
        `Registro di GB Studio non raggiungibile: ${
          errore instanceof Error ? errore.message : String(errore)
        }`
      )
    }

    // 2. GitHub
    try {
      const query = encodeURIComponent(costruisciQueryGitHub(stato.testo))
      const risposta = await window.scena.asset.json(
        `https://api.github.com/search/repositories?q=${query}&per_page=12`
      )
      stato.github = daRicercaGitHub(risposta)
    } catch (errore) {
      stato.github = []
      stato.avvisi.push(
        t('GitHub non raggiungibile: {errore}', {
          errore: errore instanceof Error ? errore.message : String(errore)
        })
      )
    }

    stato.caricamento = false
    stato.cercato = true
    disegna()
  }

  async function apriRepo(voce: VoceGitHub, percorso: string): Promise<void> {
    stato.caricamento = true
    stato.avvisi = []
    disegna()
    try {
      const cammino = percorso
        .split('/')
        .filter((p) => p.length > 0)
        .map((p) => encodeURIComponent(p))
        .join('/')
      const risposta = await window.scena.asset.json(
        `https://api.github.com/repos/${voce.nomeCompleto}/contents/${cammino}`
      )
      stato.repo = { voce, percorso, file: daContenutiGitHub(risposta) }
    } catch (errore) {
      stato.repo = null
      stato.avvisi = [errore instanceof Error ? errore.message : String(errore)]
    }
    stato.caricamento = false
    disegna()
  }

  async function caricaLibreria(): Promise<void> {
    try {
      stato.libreria = await window.scena.asset.libreria.elenca()
    } catch (errore) {
      stato.avvisi = [errore instanceof Error ? errore.message : String(errore)]
    }
    disegna()
  }

  pulsanteCerca.addEventListener('click', () => {
    stato.scheda = 'cerca'
    disegna()
  })
  pulsanteLibreria.addEventListener('click', () => {
    stato.scheda = 'libreria'
    void caricaLibreria()
  })
  vai.addEventListener('click', () => void cerca())
  campo.addEventListener('keydown', (evento) => {
    if (evento.key === 'Enter') {
      evento.preventDefault()
      void cerca()
    }
  })

  // Con Esc si chiude, come le altre finestre.
  velo.addEventListener('keydown', (evento) => {
    if (evento.key === 'Escape') velo.remove()
  })

  disegna()
  // All'apertura conviene vedere subito la libreria se ha gia' qualcosa.
  void window.scena.asset.libreria
    .elenca()
    .then((voci) => {
      stato.libreria = voci
      if (voci.length > 0 && !stato.cercato) {
        stato.scheda = 'libreria'
      }
      disegna()
    })
    .catch(() => {
      /* la libreria vuota non e' un problema */
    })
}
