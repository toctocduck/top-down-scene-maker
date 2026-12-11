# Esempi

Sprite 16 x 16 disegnati a mano con l'editor di asset di Top-Down Scene Maker
(modalità **Asset**), pixel per pixel, con i soli quattro colori ufficiali del
Game Boy Color e con lo sfondo trasparente: si possono appoggiare sopra
qualsiasi pavimento o prato, senza il classico quadrato chiaro attorno.

- Autore: toctocduck
- Licenza: MIT, la stessa del resto del progetto. Si possono usare, modificare
  e ridistribuire liberamente, anche in un gioco commerciale.
- Fonte: disegnati con questo programma, quindi sono anche un esempio di cosa
  si riesce a fare con l'editor di asset.

## Cosa c'è

| Cartella | Contenuto |
| --- | --- |
| `zombino/` | quattro sprite in quattro direzioni: `zombino-front`, `zombino-back`, `zombino-left`, `zombino-right` |
| `testa-di-vasone/` | uno sprite singolo, `testa-di-vasone` |

Ogni cartella di sprite contiene `asset.png` e `scheda.json`, cioè la forma che
usa la libreria dell'app. Le anteprime ingrandite sono in `anteprima.png`,
dentro `zombino/` (i quattro zombino insieme) e dentro `testa-di-vasone/`.

## Come usarli

1. Apri l'app e vai nella modalità **Asset**: sotto il pulsante **Salva nella
   libreria** leggi il percorso della tua libreria. Di solito è
   `~/.config/Top-Down Scene Maker/libreria`.
2. Copia dentro quella cartella le cartelle degli sprite che vuoi, per esempio
   `zombino-front` e `testa-di-vasone`, ognuna con il suo `asset.png` e il suo
   `scheda.json`. Sono già nella forma giusta: nessun file da rinominare.
3. Torna sull'app: gli sprite compaiono nella libreria, con autore e licenza
   scritti sotto.

Se preferisci non copiare niente, il percorso alternativo è ridisegnarli: apri
la modalità Asset, scegli 16 x 16 e usa **Sfondo trasparente** per bucare il
fondo, come è stato fatto per questi.

## English

16x16 sprites drawn by hand with this app's asset editor, Game Boy Color palette
only, transparent background.

| Folder | Content |
| --- | --- |
| `zombino/` | four sprites in four directions: `zombino-front`, `zombino-back`, `zombino-left`, `zombino-right` |
| `testa-di-vasone/` | a single sprite, `testa-di-vasone` |

- Author: toctocduck
- License: MIT, same as the rest of the project. Use them freely, even in a
  commercial game.

Each sprite folder contains `asset.png` and `scheda.json`, the shape the app
library expects. To use them, copy the folders you want into the library folder
printed under the **Save to my library** button
(`~/.config/Top-Down Scene Maker/libreria` on Linux); nothing needs renaming.
