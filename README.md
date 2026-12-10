# Scena GBC

Un editor visuale per disegnare gli **sfondi a tile** dei giochi Game Boy Color
fatti con [GB Studio](https://www.gbstudio.dev). GB Studio non ha un modo
integrato per disegnare gli sfondi: questa app copre quel vuoto.

L'interfaccia è tutta in italiano e parla di tile, non di codice.

---

## Avviare l'app

Nel terminale, dentro questa cartella:

```bash
./avvia.sh
```

La prima volta installa da solo quello che serve (qualche minuto). Dopo, si apre
in due secondi.

Se preferisci i comandi npm:

```bash
npm install     # solo la prima volta
npm start       # compila e avvia
npm run dev     # come sopra, ma con ricarica automatica mentre modifichi il codice
```

## Creare l'installer per Linux

```bash
./crea-installer.sh
```

Alla fine, nella cartella `dist/`, trovi due file:

| File | A cosa serve |
| --- | --- |
| `scena-gbc_0.1.0_amd64.deb` | da installare con doppio clic (o `sudo apt install ./scena-gbc_0.1.0_amd64.deb`) |
| `Scena GBC-0.1.0.AppImage` | funziona senza installare: rendi eseguibile il file e aprilo |

---

## Cosa sa fare

### Disegnare

- **Griglia di tile 8×8.** La scena predefinita è 20×18 tile (160×144 pixel,
  cioè una schermata Game Boy). Le misure si cambiano dal pannello a destra.
- **Linee tratteggiate** ogni 160×144 pixel: mostrano dove finisce una schermata
  e comincia la successiva.
- **Pennello, gomma, riempimento** e **selezione rettangolare** con copia
  (Ctrl+C) e incolla (Ctrl+V). Con Alt premuto prendi il tile che hai sotto il
  mouse, senza cambiare strumento.
- **Righelli in tile** ai bordi dello schermo.

### Guide e oggetti

- **Guide trascinabili**: trascina dal righello in alto (guida orizzontale) o da
  quello a sinistra (guida verticale). Si spostano con il mouse e si eliminano
  riportandole sul righello, come in Photoshop. Il pulsante "Togli tutte le
  guide" le rimuove in un colpo, e Ctrl+Z torna indietro.
- **Livello oggetti**: con lo strumento Oggetti (tasto O) scegli tipo (attore,
  trigger, uscita) e misura in tile, poi clicchi sulla scena. Si trascinano per
  spostarli e si ridimensionano dalla maniglia in basso a destra.
- **Agganci magnetici**: mentre trascini, l'oggetto scatta sui bordi e sui centri
  degli altri oggetti, sulle guide, sui bordi della scena e sulla griglia di 8
  pixel. Quando scatta compare una **linea magenta**.
- **Magnete** (M) e **Griglia 8px** (G) si accendono e si spengono con un clic.

### Muoversi

- **Rotellina**: zoom (ingrandisce dove punta il mouse).
- **Spazio + trascina**: sposta la vista.
- **Ctrl+0** oppure il pulsante **Adatta**: fa entrare tutta la scena.

### Non perdere il lavoro

- **Ctrl+Z / Ctrl+Y**: annulla e ripeti, senza un limite pratico di passi.
- **Salvataggio automatico**: ogni modifica viene scritta da sola sul disco
  circa mezzo secondo dopo.
- **Apri / Salva**: per tenere più progetti separati.

### Esportare in GB Studio

1. Nel riquadro **GB Studio** a destra premi **Collega progetto GB Studio**.
2. Scegli il file `.gbsproj` che sta dentro la cartella del tuo gioco.
   Da quel momento l'app ricorda il collegamento anche dopo essere stata chiusa.
3. Scrivi il nome dello sfondo (solo lettere, numeri e trattini) e premi
   **Esporta nello sfondo**.

L'app controlla prima le regole di GB Studio e, se qualcosa non va, spiega in
italiano cosa correggere: dimensioni multiple di 8, minimo 160×144 pixel, nessun
lato oltre 2040 pixel, superficie fino a 1.048.320 pixel, solo i quattro colori
ufficiali. Se lo sfondo esiste già, chiede prima di sostituirlo.

Il risultato finisce qui:

```
<cartella del gioco>/
├── <nome>.gbsproj                  (il file che hai scelto)
└── assets/backgrounds/
    ├── <nome>.png                  lo sfondo, pronto per GB Studio
    └── <nome>.scena-gbc.json       dove sono attori, trigger e uscite
```

**Poi riapri il progetto in GB Studio**: gli sfondi non sono elencati dentro il
`.gbsproj`, GB Studio guarda la cartella `assets/backgrounds/`. Se GB Studio era
già aperto, chiudilo e riapri il progetto, altrimenti non si accorge del file
nuovo.

Il file `.scena-gbc.json` non dà fastidio a GB Studio (legge solo i `.png`) e
contiene le posizioni degli oggetti in coordinate tile, così puoi ricontrollarle
o usarle in uno script:

```json
{
  "formato": "scena-gbc-oggetti",
  "oggetti": [
    { "nome": "Attore 1", "tipo": "attore", "x": 7, "y": 6, "larghezza": 2, "altezza": 2 }
  ]
}
```

### I quattro colori Game Boy

Uno sfondo per Game Boy Color può usare **solo** questi colori:

| Colore | Codice |
| --- | --- |
| più scuro | `#071821` |
| scuro | `#306850` |
| chiaro | `#86c06c` |
| più chiaro | `#e0f8cf` |

L'app li applica da sola: quando importi un tileset, ogni pixel viene riportato
al colore ufficiale più simile. Non puoi esportare qualcosa fuori norma.

---

## Come aggiungere funzioni

Il codice è diviso in tre parti, ognuna con i suoi commenti in italiano.

```
src/
├── shared/            ← calcoli puri, nessuna finestra: li coprono i test
│   ├── palette.ts        i 4 colori Game Boy e la riduzione automatica
│   ├── doc.ts            la scena di tile: leggere, scrivere, copiare, unire
│   ├── snap.ts           gli agganci magnetici
│   ├── validate.ts       i controlli da fare prima di esportare
│   ├── history.ts        annulla e ripeti
│   └── api.ts            cosa l'interfaccia può chiedere al disco
├── main/              ← la parte che tocca il disco (finestre, file, dialoghi)
│   └── index.ts
├── preload/           ← il ponte di sicurezza tra interfaccia e disco
│   └── index.ts
└── renderer/          ← quello che vedi
    ├── index.html        la struttura della pagina
    └── src/
        ├── avvio.ts      collega i pulsanti alle funzioni
        ├── tela.ts       il disegno, il mouse, le guide, gli oggetti
        ├── sessione.ts   il progetto aperto, con salvataggio automatico
        ├── immagini.ts   conversioni PNG ↔ pixel
        ├── tileset-esempio.ts  i 16 tile pronti all'uso
        └── stile.css     l'aspetto
```

### Dove mettere le mani per le cose più comuni

| Voglio… | File |
| --- | --- |
| cambiare i colori o aggiungerne uno | `src/shared/palette.ts` |
| cambiare i tile di esempio | `src/renderer/src/tileset-esempio.ts` |
| cambiare quanto "tira" il magnete | `SOGLIA_AGGANCIO` in `src/renderer/src/tela.ts` |
| cambiare le regole di GB Studio | `src/shared/validate.ts` |
| cambiare l'aspetto | `src/renderer/src/stile.css` |

### Le tre modifiche più comuni

**Aggiungere un colore o cambiare la palette**
Tocca `src/shared/palette.ts`, in cima. I quattro colori sono in un elenco solo.

**Aggiungere tile al tileset di esempio**
Apri `src/renderer/src/tileset-esempio.ts`: ogni tile è un disegno di 8 righe da
8 caratteri, dove `0` è il colore più scuro e `3` il più chiaro. Copia un blocco,
cambia i numeri, salva.

**Aggiungere un pulsante**
In `src/renderer/index.html` aggiungi il pulsante con un `id`. Poi in
`src/renderer/src/avvio.ts` scrivi `elemento('id').addEventListener('click', ...)`
e chiama la funzione che ti serve. Le funzioni pronte sono in `src/shared/`.

Dopo ogni modifica:

```bash
npm run typecheck   # controlla che il codice non abbia errori
npm test            # prove sui calcoli
npm run test:e2e    # prove sull'app vera, con screenshot in /tmp/scena-gbc-prove
```

---

## Come è stato verificato

- **43 prove sui calcoli** (`npm test`): colori, scena, copia e incolla,
  agganci, regole di GB Studio, annulla e ripeti, nomi dei file.
- **52 prove sull'app vera** (`npm run test:e2e`): avvia l'applicazione e la
  comanda come farebbe una persona — clic, trascinamenti, rotellina, tasti — poi
  controlla il risultato leggendo lo stato interno, i file scritti sul disco e i
  pixel dello schermo (per esempio che la linea di aggancio sia davvero magenta).
- L'esportazione è provata su un progetto GB Studio finto con la struttura vera:
  il PNG finisce in `assets/backgrounds/`, ha la misura giusta e non più di
  quattro colori (verificato con ImageMagick), e il JSON contiene l'attore nelle
  coordinate attese.

## Requisiti

- Linux (testato su Debian 13 con Cinnamon)
- Node.js 20 o superiore (l'app include già Electron, non serve installarlo)

---

## Note

- I dati di lavoro stanno in `~/.config/Scena GBC/`.
- Le prove automatiche usano una cartella temporanea: non toccano i tuoi progetti.
- `package.json` e `electron-builder.yml` contengono un nome e un indirizzo
  fittizi (`tommaso@example.com`, `https://scenagbc.example`): servono solo a
  compilare il pacchetto `.deb`. Sostituiscili con i tuoi se pubblichi l'app.

## Licenza

MIT.
