// Gli asset pronti: oggetti e arredi già composti, da posare sulla scena con
// un clic. Un asset è un pezzo di pochi tile: un divano largo tre, un letto
// alto tre, un frigo, una panchina. Sono tutti fatti con i tile del kit, quindi
// non c'è niente da scaricare e la licenza è la stessa del progetto.
//
// Come per gli edifici, il blocco si posa sulla scena e i suoi tile vengono
// aggiunti al tileset senza spostare quelli già in uso.

import { TILE_VUOTO, type BloccoTile, type Tileset } from './doc'
import { KIT_BASE, type CategoriaKit } from './kit-base'
import { tilesetDelleCategorie } from './kit-tileset'

/**
 * Un pezzo di asset: prima la categoria del kit, poi il nome del tile.
 * Esempio: `['mobili', 'Divano centro']`. Se il nome non esiste nel kit,
 * generaAsset si ferma e lo dice, così un refuso si vede subito.
 */
type Pezzo = readonly [string, string]

/** Un ambiente in cui si usano gli asset: casa, cucina, strada... */
export interface AmbienteAsset {
  id: string
  nome: string
}

export const AMBIENTI: AmbienteAsset[] = [
  { id: 'casa', nome: 'Casa' },
  { id: 'cucina', nome: 'Cucina' },
  { id: 'bagno', nome: 'Bagno' },
  { id: 'ufficio', nome: 'Ufficio e negozio' },
  { id: 'strada', nome: 'Strada' },
  { id: 'parco', nome: 'Parco' },
  { id: 'campagna', nome: 'Campagna' },
  { id: 'spiaggia', nome: 'Spiaggia' },
  { id: 'montagna', nome: 'Montagna e neve' },
  { id: 'tetto', nome: 'Tetto' }
]

export interface AssetPronto {
  id: string
  /** Il nome mostrato, scritto in italiano come le altre frasi dell'app. */
  nome: string
  /** A quale ambiente appartiene: uno degli id di AMBIENTI. */
  ambiente: string
  /** Quanti tile per fila. Un divano largo tre ha colonne 3. */
  colonne: number
  /**
   * I pezzi in ordine di lettura: prima fila da sinistra a destra, poi la
   * seconda, e così via. `null` è una casella vuota, per gli oggetti a L.
   */
  pezzi: ReadonlyArray<Pezzo | null>
}

/** Un asset di un solo tile: è la maggior parte del catalogo. */
const uno = (
  ambiente: string,
  id: string,
  nome: string,
  categoria: string,
  tile: string
): AssetPronto => ({ id, nome, ambiente, colonne: 1, pezzi: [[categoria, tile]] })

/** Un asset largo, su una sola fila: due o tre tile affiancati. */
const fila = (
  ambiente: string,
  id: string,
  nome: string,
  pezzi: Array<Pezzo | null>
): AssetPronto => ({ id, nome, ambiente, colonne: pezzi.length, pezzi })

/** Un asset a più file: si dice quante colonne e i pezzi in ordine. */
const blocco = (
  ambiente: string,
  id: string,
  nome: string,
  colonne: number,
  pezzi: Array<Pezzo | null>
): AssetPronto => ({ id, nome, ambiente, colonne, pezzi })

// ------------------- Scorciatoie per ambiente -------------------
// Servono solo a scrivere il catalogo più corto: invece di ripetere
// 'casa' in ogni riga, si chiama casa(...).

const casa = (id: string, nome: string, categoria: string, tile: string): AssetPronto =>
  uno('casa', id, nome, categoria, tile)
const cucina = (id: string, nome: string, categoria: string, tile: string): AssetPronto =>
  uno('cucina', id, nome, categoria, tile)
const bagno = (id: string, nome: string, categoria: string, tile: string): AssetPronto =>
  uno('bagno', id, nome, categoria, tile)
const ufficio = (id: string, nome: string, categoria: string, tile: string): AssetPronto =>
  uno('ufficio', id, nome, categoria, tile)
const strada = (id: string, nome: string, categoria: string, tile: string): AssetPronto =>
  uno('strada', id, nome, categoria, tile)
const parco = (id: string, nome: string, categoria: string, tile: string): AssetPronto =>
  uno('parco', id, nome, categoria, tile)
const campagna = (id: string, nome: string, categoria: string, tile: string): AssetPronto =>
  uno('campagna', id, nome, categoria, tile)
const spiaggia = (id: string, nome: string, categoria: string, tile: string): AssetPronto =>
  uno('spiaggia', id, nome, categoria, tile)
const montagna = (id: string, nome: string, categoria: string, tile: string): AssetPronto =>
  uno('montagna', id, nome, categoria, tile)
const tetto = (id: string, nome: string, categoria: string, tile: string): AssetPronto =>
  uno('tetto', id, nome, categoria, tile)

/** Il catalogo. Un tile solo quando l'oggetto ci sta, più tile se serve. */
export const ASSET_PRONTI: AssetPronto[] = [
  // ------------------------------ Casa ------------------------------
  fila('casa', 'divano', 'Divano', [
    ['mobili', 'Divano sinistra'],
    ['mobili', 'Divano centro'],
    ['mobili', 'Divano destra']
  ]),
  blocco('casa', 'letto', 'Letto', 1, [
    ['mobili', 'Testa del letto'],
    ['mobili', 'Letto'],
    ['mobili', 'Piede del letto']
  ]),
  casa('armadio', 'Armadio', 'mobili', 'Armadio'),
  casa('armadio-chiaro', 'Armadio chiaro', 'mobili', 'Armadio chiaro'),
  casa('scaffale', 'Scaffale', 'mobili', 'Scaffale'),
  casa('camino', 'Camino', 'mobili', 'Camino'),
  casa('tappeto', 'Tappeto', 'mobili', 'Tappeto'),
  casa('tappeto-scuro', 'Tappeto scuro', 'mobili', 'Tappeto scuro'),
  casa('tavolo', 'Tavolo', 'mobili', 'Tavolo'),
  casa('tavolo-scuro', 'Tavolo scuro', 'mobili', 'Tavolo scuro'),
  casa('sedia', 'Sedia', 'mobili', 'Sedia'),
  casa('sedia-chiara', 'Sedia chiara', 'mobili', 'Sedia chiara'),
  casa('quadro', 'Quadro', 'cucina', 'Quadro chiaro'),
  casa('quadro-scuro', 'Quadro scuro', 'cucina', 'Quadro scuro'),
  casa('lampada', 'Lampada', 'cucina', 'Lampada'),
  casa('lampada-terra', 'Lampada da terra', 'cucina', 'Lampada da terra'),
  // Un salotto già composto: divano e tappeto sotto, 3x2.
  blocco('casa', 'angolo-salotto', 'Angolo salotto', 3, [
    ['mobili', 'Divano sinistra'],
    ['mobili', 'Divano centro'],
    ['mobili', 'Divano destra'],
    ['mobili', 'Tappeto'],
    ['mobili', 'Tappeto'],
    ['mobili', 'Tappeto']
  ]),
  // Una camera con il letto e la lampada di fianco, 2x3.
  blocco('casa', 'camera', 'Camera da letto', 2, [
    ['mobili', 'Testa del letto'],
    ['cucina', 'Lampada da terra'],
    ['mobili', 'Letto'],
    null,
    ['mobili', 'Piede del letto'],
    null
  ]),

  // ------------------------------ Cucina ------------------------------
  cucina('frigo', 'Frigo', 'cucina', 'Frigo'),
  cucina('piano-cucina', 'Piano cucina', 'cucina', 'Piano cucina'),
  cucina('piano-cucina-scuro', 'Piano cucina scuro', 'cucina', 'Piano cucina scuro'),
  cucina('lavandino', 'Lavandino', 'cucina', 'Lavandino'),
  cucina('fornello', 'Fornello', 'cucina', 'Fornello'),
  // La parete attrezzata: frigo, piano, lavandino e fornelli in fila.
  fila('cucina', 'angolo-cottura', 'Angolo cottura', [
    ['cucina', 'Frigo'],
    ['cucina', 'Piano cucina'],
    ['cucina', 'Lavandino'],
    ['cucina', 'Fornello']
  ]),

  // ------------------------------ Bagno ------------------------------
  bagno('wc', 'WC', 'cucina', 'WC'),
  bagno('vasca', 'Vasca da bagno', 'cucina', 'Vasca da bagno'),
  bagno('doccia', 'Doccia', 'cucina', 'Doccia'),
  fila('bagno', 'bagno-completo', 'Bagno completo', [
    ['cucina', 'WC'],
    ['cucina', 'Lavandino'],
    ['cucina', 'Doccia']
  ]),

  // ------------------------- Ufficio e negozio -------------------------
  ufficio('scrivania', 'Scrivania', 'mobili', 'Tavolo scuro'),
  ufficio('sedia-ufficio', 'Sedia da ufficio', 'mobili', 'Sedia chiara'),
  ufficio('scaffale-ufficio', 'Scaffale da ufficio', 'mobili', 'Scaffale'),
  ufficio('orologio', 'Orologio da parete', 'negozi', 'Orologio da parete'),
  ufficio('distributore', 'Distributore', 'negozi', 'Distributore'),
  ufficio('insegna', 'Insegna', 'negozi', 'Insegna chiara'),
  ufficio('insegna-verde', 'Insegna verde', 'negozi', 'Insegna verde'),
  ufficio('vetrina', 'Vetrina', 'negozi', 'Vetrina grande'),
  ufficio('porta-negozio', 'Porta del negozio', 'negozi', 'Porta del negozio'),
  // Scrivania e sedia una accanto all'altra: la postazione è pronta.
  fila('ufficio', 'postazione', 'Postazione', [
    ['mobili', 'Tavolo scuro'],
    ['mobili', 'Sedia chiara']
  ]),

  // ------------------------------ Strada ------------------------------
  strada('panchina', 'Panchina', 'citta', 'Panchina'),
  strada('panchina-scura', 'Panchina scura', 'citta', 'Panchina scura'),
  strada('lampione', 'Lampione', 'citta', 'Lampione'),
  strada('lampione-doppio', 'Lampione doppio', 'citta', 'Lampione doppio'),
  strada('semaforo', 'Semaforo', 'citta', 'Semaforo'),
  strada('cartello', 'Cartello', 'citta', 'Cartello'),
  strada('fontana', 'Fontana', 'citta', 'Fontana'),
  strada('cassetta', 'Cassetta delle lettere', 'citta', 'Cassetta delle lettere'),
  strada('idrante', 'Idrante', 'citta', 'Idrante'),
  strada('cestino', 'Cestino', 'citta', 'Cestino'),
  strada('campana-carta', 'Campana carta', 'citta', 'Campana carta'),
  strada('campana-plastica', 'Campana plastica', 'citta', 'Campana plastica'),
  strada('campana-vetro', 'Campana vetro', 'citta', 'Campana vetro'),
  strada('campana-indifferenziata', 'Campana indifferenziata', 'citta', 'Campana indifferenziata'),
  strada('tombino', 'Buca del tombino', 'citta', 'Buca del tombino'),
  strada('pozzanghera', 'Pozzanghera', 'citta', 'Pozzanghera'),
  // Le quattro campane in croce: l'isola ecologica, 2x2.
  blocco('strada', 'isola-ecologica', 'Isola ecologica', 2, [
    ['citta', 'Campana carta'],
    ['citta', 'Campana plastica'],
    ['citta', 'Campana vetro'],
    ['citta', 'Campana indifferenziata']
  ]),

  // ------------------------------- Parco -------------------------------
  parco('albero', 'Albero', 'natura', 'Albero'),
  parco('albero-chiaro', 'Albero chiaro', 'natura', 'Albero chiaro'),
  parco('albero-scuro', 'Albero scuro', 'natura', 'Albero scuro'),
  parco('pino', 'Pino', 'natura', 'Pino'),
  parco('pino-chiaro', 'Pino chiaro', 'natura', 'Pino chiaro'),
  parco('cespuglio', 'Cespuglio', 'natura', 'Cespuglio'),
  parco('cespuglio-chiaro', 'Cespuglio chiaro', 'natura', 'Cespuglio chiaro'),
  parco('fiore-chiaro', 'Fiore chiaro', 'natura', 'Fiore chiaro'),
  parco('fiore-scuro', 'Fiore scuro', 'natura', 'Fiore scuro'),
  parco('fungo', 'Fungo', 'natura', 'Fungo'),
  parco('roccia', 'Roccia', 'natura', 'Roccia'),
  parco('roccia-scura', 'Roccia scura', 'natura', 'Roccia scura'),
  parco('tronco', 'Tronco', 'natura', 'Tronco'),
  parco('ceppo', 'Ceppo', 'natura', 'Ceppo'),
  parco('canne', 'Canne', 'natura', 'Canne'),
  parco('muschio', 'Muschio', 'natura', 'Muschio'),
  fila('parco', 'boschetto', 'Boschetto', [
    ['natura', 'Albero'],
    ['natura', 'Albero scuro'],
    ['natura', 'Cespuglio']
  ]),
  fila('parco', 'stagno', 'Stagno', [
    ['acqua', 'Pozza'],
    ['natura', 'Canne']
  ]),

  // ------------------------------ Campagna ------------------------------
  campagna('pozzo', 'Pozzo', 'villaggio', 'Pozzo'),
  campagna('staccionata', 'Staccionata', 'villaggio', 'Staccionata'),
  campagna('palo-staccionata', 'Palo della staccionata', 'villaggio', 'Palo della staccionata'),
  campagna('balla-fieno', 'Balla di fieno', 'villaggio', 'Balla di fieno'),
  campagna('botte', 'Botte', 'villaggio', 'Botte'),
  campagna('ruota-carro', 'Ruota del carro', 'villaggio', 'Ruota del carro'),
  campagna('campanile', 'Campanile', 'villaggio', 'Campanile'),
  campagna('muro-sassi', 'Muro di sassi', 'villaggio', 'Muro di sassi'),
  campagna('porta-stalla', 'Porta di stalla', 'villaggio', 'Porta di stalla'),
  campagna('finestra-persiane', 'Finestra con persiane', 'villaggio', 'Finestra con persiane'),
  campagna('finestra-rustica', 'Finestra rustica', 'villaggio', 'Finestra rustica'),
  campagna('graticcio-chiaro', 'Graticcio chiaro', 'villaggio', 'Graticcio chiaro'),
  campagna('graticcio-scuro', 'Graticcio scuro', 'villaggio', 'Graticcio scuro'),
  campagna('paglia-chiara', 'Paglia chiara', 'villaggio', 'Paglia chiara'),
  campagna('paglia-scura', 'Paglia scura', 'villaggio', 'Paglia scura'),
  campagna('trave-orizzontale', 'Trave orizzontale', 'villaggio', 'Trave orizzontale'),
  campagna('trave-verticale', 'Trave verticale', 'villaggio', 'Trave verticale'),
  fila('campagna', 'recinto', 'Recinto', [
    ['villaggio', 'Staccionata'],
    ['villaggio', 'Palo della staccionata'],
    ['villaggio', 'Staccionata']
  ]),

  // ------------------------------ Spiaggia ------------------------------
  spiaggia('ombrellone', 'Ombrellone', 'spiaggia', 'Ombrellone'),
  spiaggia('sdraio', 'Sdraio', 'spiaggia', 'Sdraio'),
  spiaggia('palma', 'Palma', 'spiaggia', 'Palma'),
  spiaggia('palma-chiara', 'Palma chiara', 'spiaggia', 'Palma chiara'),
  spiaggia('pontile', 'Pontile', 'spiaggia', 'Pontile'),
  spiaggia('palo-pontile', 'Palo del pontile', 'spiaggia', 'Palo del pontile'),
  spiaggia('barca', 'Barca', 'spiaggia', 'Barca'),
  spiaggia('salvagente', 'Salvagente', 'spiaggia', 'Salvagente'),
  spiaggia('castello-sabbia', 'Castello di sabbia', 'spiaggia', 'Castello di sabbia'),
  spiaggia('conchiglie', 'Sabbia con conchiglie', 'spiaggia', 'Sabbia con conchiglie'),
  spiaggia('ciottoli-spiaggia', 'Ciottoli di spiaggia', 'spiaggia', 'Ciottoli di spiaggia'),
  spiaggia('onda', 'Onda', 'spiaggia', 'Onda'),
  spiaggia('onda-scura', 'Onda scura', 'spiaggia', 'Onda scura'),
  fila('spiaggia', 'posto-spiaggia', 'Posto spiaggia', [
    ['spiaggia', 'Ombrellone'],
    ['spiaggia', 'Sdraio']
  ]),

  // -------------------------- Montagna e neve --------------------------
  montagna('roccia-montagna', 'Roccia di montagna', 'montagna', 'Roccia di montagna'),
  montagna('roccia-scura-montagna', 'Roccia scura di montagna', 'montagna', 'Roccia scura'),
  montagna('roccia-chiara-montagna', 'Roccia chiara di montagna', 'montagna', 'Roccia chiara'),
  montagna('neve-compatta', 'Neve compatta', 'montagna', 'Neve compatta'),
  montagna('ghiaione', 'Ghiaione', 'montagna', 'Ghiaione'),
  montagna('crepaccio', 'Crepaccio', 'montagna', 'Crepaccio'),
  montagna('muschio-roccia', 'Muschio di roccia', 'montagna', 'Muschio di roccia'),
  montagna('igloo', 'Igloo', 'neve', 'Igloo'),
  montagna('pupazzo-neve', 'Pupazzo di neve', 'neve', 'Pupazzo di neve'),
  montagna('slitta', 'Slitta', 'neve', 'Slitta'),
  montagna('pino-innevato', 'Pino innevato', 'neve', 'Pino innevato'),
  montagna('ghiacciolo', 'Ghiacciolo', 'neve', 'Ghiacciolo'),
  montagna('roccia-innevata', 'Roccia innevata', 'neve', 'Roccia innevata'),
  montagna('ghiaccio', 'Ghiaccio', 'neve', 'Ghiaccio'),
  montagna('ghiaccio-crepato', 'Ghiaccio crepato', 'neve', 'Ghiaccio crepato'),

  // ------------------------------- Tetto -------------------------------
  tetto('antenna', 'Antenna', 'palazzi', 'Antenna'),
  tetto('condizionatore', 'Condizionatore', 'palazzi', 'Condizionatore'),
  tetto('abbaino', 'Abbaino', 'tetti', 'Abbaino'),
  tetto('comignolo', 'Comignolo', 'tetti', 'Comignolo'),
  tetto('griglia-aerazione', 'Griglia di aerazione', 'palazzi', 'Griglia di aerazione'),
  tetto('parapetto-chiaro', 'Parapetto chiaro', 'palazzi', 'Parapetto chiaro'),
  tetto('parapetto-scuro', 'Parapetto scuro', 'palazzi', 'Parapetto scuro'),
  tetto('balcone', 'Balcone', 'palazzi', 'Balcone'),
  tetto('balcone-scuro', 'Balcone scuro', 'palazzi', 'Balcone scuro'),
  tetto('gradini', 'Gradini', 'palazzi', 'Gradini'),
  tetto('porta-vetri', 'Porta a vetri', 'palazzi', 'Porta a vetri'),
  tetto('insegna-luminosa', 'Insegna luminosa', 'palazzi', 'Insegna luminosa'),
  tetto('pilastro', 'Pilastro', 'palazzi', 'Pilastro'),
  tetto('tetto-ghiaia', 'Tetto di ghiaia', 'palazzi', 'Tetto di ghiaia')
]

/** Quanto è largo e alto un asset, in tile. */
export function misuraAsset(asset: AssetPronto): { colonne: number; righe: number } {
  const colonne = Math.max(1, asset.colonne)
  const righe = Math.max(1, Math.ceil(asset.pezzi.length / colonne))
  return { colonne, righe }
}

/** Le categorie del kit che servono per disegnare questo asset. */
export function categorieAsset(asset: AssetPronto): CategoriaKit[] {
  const categorie: CategoriaKit[] = []
  for (const pezzo of asset.pezzi) {
    if (!pezzo) continue
    const id = pezzo[0]
    if (categorie.some((c) => c.id === id)) continue
    const trovata = KIT_BASE.find((c) => c.id === id)
    if (trovata) categorie.push(trovata)
  }
  return categorie
}

export interface AssetGenerato {
  asset: AssetPronto
  categorie: CategoriaKit[]
  tileset: Tileset
  blocco: BloccoTile
}

/**
 * Prepara l'asset: costruisce il tileset con i pezzi che servono e il blocco
 * di tile, pronto da posare sulla scena.
 */
export function generaAsset(asset: AssetPronto): AssetGenerato {
  const categorie = categorieAsset(asset)
  const { tileset, indice } = tilesetDelleCategorie(categorie)
  const { colonne, righe } = misuraAsset(asset)
  const dati = new Array<number>(colonne * righe).fill(TILE_VUOTO)

  asset.pezzi.forEach((pezzo, posizione) => {
    if (!pezzo) return
    dati[posizione] = indice(pezzo[0], pezzo[1])
  })

  return { asset, categorie, tileset, blocco: { w: colonne, h: righe, dati } }
}

/** Gli asset di un ambiente, nell'ordine del catalogo. */
export function assetDellAmbiente(ambiente: string): AssetPronto[] {
  return ASSET_PRONTI.filter((a) => a.ambiente === ambiente)
}
