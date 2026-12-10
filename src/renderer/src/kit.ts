// Il kit base dentro l'editor: prende una categoria di tile disegnati in
// codice (src/shared/kit-base.ts) e ne fa un tileset da mostrare nel pannello.
// La costruzione vera sta in src/shared/kit-tileset.ts, perche' serve anche
// agli edifici pronti (che mescolano piu' categorie insieme).

import type { CategoriaKit } from '../../shared/kit-base'
import { t } from '../../shared/i18n'

export { tilesetDaCategoria } from '../../shared/kit-tileset'

/** Il nome da mostrare quando si sceglie una categoria del kit. */
export function nomeTilesetKit(categoria: CategoriaKit): string {
  return t('Kit base: {categoria}', { categoria: t(categoria.nome) })
}
