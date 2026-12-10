# Top-Down Scene Maker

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
| `Top-Down Scene Maker-0.1.0.AppImage` | funziona senza installare: rendi eseguibile il file e aprilo |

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

### Disegnare in fretta (e senza fatica)

- **Shift + clic** su piu' tile del pannello: il pennello **Misto** li alterna da solo,
  cosi' l'erba non viene tutta identica. Il pulsante Misto accende e spegne l'effetto.
- **Tasto destro**: cancelli al volo, senza cambiare strumento.
- **Alt + clic** sulla scena: prendi il tile che hai sotto il mouse.
- **Tasti 1-9**: scegli il primo tile (o lo sommi, con Shift). **`[`** e **`]`** girano la lista.
- Rotellina per lo zoom, **Spazio + trascina** per spostare la vista, **Ctrl+Z / Ctrl+Y**
  per annullare e ripetere senza limiti.

### Il kit base di tile (232 tile pronti, 16 categorie)

Nel pannello **Tileset** c'è un menu **Kit**: scegli una categoria e i tile
compaiono subito, pronti da usare col pennello. Ci sono:

| Categoria | Cosa contiene |
| --- | --- |
| Terreno | erba, prato fiorito, terra, sentiero, sabbia, ghiaia, asfalto, marciapiede, neve, fango |
| Acqua | mare in quattro varianti, mare profondo, rive, schiuma, scogli, pozze |
| Muri e facciate | intonaco, mattoni, pietra, finestre (anche con tendina), porte, vetrine, saracinesche, cornicione, zoccolo |
| Tetti e comignoli | quattro tipi di tegole, colmo, gronda, angoli, ardesia, comignolo, abbaino |
| Bosco e piante | alberi, pini, cespugli, fiori, rocce, tronchi, ceppi, funghi, canne, muschio |
| Montagna | rocce chiare e scure, neve, ghiaione, crepaccio |
| Città | quattro campane della raccolta differenziata, cestino, panchine, lampioni, semaforo, cartello, fontana, cassetta delle lettere, idrante, pozzanghere, tombino |
| Negozi | insegne, tende da sole a righe, porte e vetrine del negozio, distributore, orologio |
| Interni | pavimenti in legno, piastrelle (anche a scacchi), muri interni, carta da parati, porta interna, scala |
| Mobili | letto completo, tavoli, sedie, armadi, divano in tre pezzi, tappeti, scaffale, camino |
| Cucina e bagno | piano cucina, frigo, lavandino, fornello, WC, vasca, doccia, lampade, quadri |
| Palazzi moderni | facciate a pannelli, vetrate, muri di vetro, balconi, finestre a nastro, parapetti, antenne, condizionatori, insegne luminose, porte a vetri, gradini, griglie, pilastri |
| Villaggio | muri a graticcio, tetti di paglia, travi, porte di stalla, persiane, pozzi, staccionate, botti, ruote, campanili, muri di sassi |
| Grotta | rocce, pavimenti, stalattiti e stalagmiti, cristalli, funghi luminosi, acqua sotterranea, teschi, torce, porte e scale di pietra, pilastri |
| Spiaggia e tropici | sabbia (3 tipi), onde, rive, ombrelloni, sdraio, palme, pontili, barche, salvagenti, castelli di sabbia |
| Neve e ghiaccio | manto nevoso, impronte, ghiaccio (anche crepato), pini e rocce innevate, pupazzi di neve, ghiaccioli, igloo, slitte |

Sono disegnati dentro l'app (file `src/shared/kit-base.ts`), quindi:

- non serve scaricare niente e non ci sono dubbi sulla licenza: sono **tuoi**,
  licenza MIT come il resto dell'app;
- puoi modificarli: apri la categoria, scegli il tile e ridisegnalo con la
  modalità **Asset**, poi "Usa come tileset";
- sono già nei quattro colori ufficiali, quindi quello che vedi è quello che
  GB Studio esporterà.

Per aggiungerne altri basta copiare un blocco esistente dentro `kit-base.ts` e
cambiare i pixel: ogni tile è una fila di otto numeri da 0 a 3.

### Edifici pronti: facciata + interni collegati

Nel pannello **Edifici pronti** (a destra) c'è il pulsante **Crea un edificio**.
Si apre un modulo con:

- **Nome** dell'edificio;
- **Stile**: palazzo moderno, casa di campagna, negozio;
- **Piani** (da 1 a 6) e **larghezza** della facciata in tile (4-10);
- **Scale** sì/no, **Ascensore** sì/no, **Tetto praticabile** sì/no;
- un riepilogo che si aggiorna mentre scegli.

Quando confermi, l'app fa tutto da sola:

1. prepara il **tileset** con i pezzi giusti (facciata, tetti, pavimenti, ascensore...);
2. disegna la **facciata** nella scena, appoggiata in basso al centro, e mette l'uscita
   "Entra in ..." sulla porta;
3. crea **una scena per ogni piano**, con muri attorno, pavimento, porta d'ingresso,
   le **scale** (salita e discesa) e l'**ascensore** se li hai chiesti, piu' il
   **tetto** con il parapetto;
4. salvale nella cartella dell'edificio insieme alla scena esterna.

Nel pannello compaiono i pulsanti **Esterno (facciata)**, **Piano terra**, **Piano 1**...
e **Tetto**: un clic apre quella scena nell'editor, con il suo tileset, e da lì la
esporti in GB Studio come qualsiasi altro sfondo. L'esterno resta sempre salvato,
quindi si torna indietro con un clic.

I file dell'edificio stanno nella cartella dati dell'app (`edifici/<nome>/`): sono
progetti Top-Down Scene Maker normali, uno per scena.

### Timbri: salva un pezzo di scena e riusalo

Nel pannello **Timbri** (a destra) puoi conservare un pezzo di scena — una casa, un
albero, un pezzo di muro, una staccionata — e riposarlo dove vuoi con un clic.

1. prendi lo strumento **Selezione** e trascina un rettangolo sulla scena;
2. scrivi un nome nel campo (**albero**, **muro lungo**, ...) e premi **Salva timbro**;
3. il timbro compare nell'elenco con il suo **disegnino** e la sua misura
   (per esempio `3 x 2 tile, 4 pieni`);
4. per riusarlo, premi **Usa**: il timbro si attacca al mouse, basta cliccare dove lo vuoi;
5. per liberartene, premi **Togli** accanto al suo nome.

I timbri restano da un avvio all'altro: stanno in `timbri.json`, nella cartella dati
dell'app. Un nome gia' usato sostituisce il timbro vecchio, cosi' l'elenco non si
riempie di doppioni. Il disegnino e' una fotografia scattata al momento del salvataggio,
quindi la scheda mostra il pezzo giusto anche se poi cambi tileset. Il pannello si vede solo in modalita' **Scena**: i timbri sono
pezzi di scena, non simboli dell'editor degli asset.

### Disegnare gli asset (modalità Asset)

In alto, accanto al marchio, ci sono due pulsanti: **Scena** e **Asset**.
Passando ad **Asset** l'app diventa un piccolo editor di pixel per disegnare
sprite, oggetti, tile e piccoli sfondi:

- quattro colori soli (quelli Game Boy), pennello, gomma, secchio e contagocce;
- dimensioni libere da 1 a 128 pixel per lato, con **Applica dimensioni** che
  non perde quello che hai già disegnato;
- **Specchio**, **Inverti**, **Contorno** (aggiunge il bordo scuro attorno alla
  figura), **Svuota**, **Annulla** e **Ripeti**;
- linee ogni 8 pixel: sono i confini dei tile del Game Boy;
- **Salva nella libreria**: il disegno finisce nella tua libreria con la sua
  scheda (autore: tu, licenza: tua);
- **Usa come tileset**: il disegno diventa subito il tileset della scena (servono
  misure multiple di 8);
- **Esporta PNG**: salvi il file dove vuoi.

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

### Cercare asset gratuiti

Nel pannello a sinistra c'è **Cerca asset gratuiti**. Si apre una finestra con
due schede.

**Cerca** — tre gruppi di risultati:

1. **Posti dove cercare**: OpenGameArt, itch.io, Kenney, GB Studio Community
   Assets, Lospec. Si aprono nel browser, già impostati sulla ricerca Game Boy.
2. **Pacchetti ufficiali di GB Studio**: presi dal registro ufficiale, con
   anteprima, autore e licenza.
3. **Repository su GitHub**: cercati con l'API ufficiale, con la licenza in
   chiaro. Puoi sfogliare le immagini di un repository e aggiungerle alla
   libreria.

**La mia libreria** — gli asset che hai aggiunto, ciascuno nella sua cartella
con un `scheda.json` accanto che dice autore, licenza, provenienza e data.
Da qui puoi usare un PNG come tileset con un clic, oppure aggiungere un PNG che
hai scaricato tu.

#### Cosa si può fare e cosa no (verificato leggendo i termini dei siti)

| Fonte | Ricerca dentro l'app | Download automatico |
| --- | --- | --- |
| GitHub (API ufficiale) | sì | sì, ma solo se il repository dichiara una licenza |
| Registro ufficiale di GB Studio | sì | sì, ma solo per le licenze libere |
| OpenGameArt | no: non ha API e lo scraping può far bloccare l'IP | no: si apre il browser |
| itch.io | no: i termini vietano la raccolta automatica | no: si apre il browser |
| Kenney | no: nessuna API, e `robots.txt` vieta le cartelle di download | no: si apre il browser |

Per questo l'app non scarica mai niente da quei tre siti: mostra un pulsante che
li apre nel browser. Kenney resta comunque la fonte più comoda da usare a mano,
perché è tutta CC0.

L'app contatta solo `plugins.gbstudio.dev`, `api.github.com` e
`raw.githubusercontent.com`, e solo quando premi **Cerca**: nessun dato viene
inviato e nessun'altra richiesta parte da sola. GitHub, senza un account,
concede 60 richieste all'ora: se le finisci l'app te lo dice in italiano invece
di dare errore.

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
│   ├── gbstudio.ts       nomi sicuri e metadati dei progetti GB Studio
│   ├── asset.ts          catalogo curato, licenze, lettura delle risposte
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
        ├── asset.ts      la finestra "Asset gratuiti"
        ├── immagini.ts   conversioni PNG ↔ pixel
        ├── tileset-esempio.ts  i 16 tile pronti all'uso
        └── stile.css     l'aspetto
```

### Dove mettere le mani per le cose più comuni

| Voglio… | File |
| --- | --- |
| cambiare i colori o aggiungerne uno | `src/shared/palette.ts` |
| cambiare o aggiungere i tile del kit base | `src/shared/kit-base.ts` |
| cambiare le regole del disegno a pixel | `src/shared/pixel.ts` |
| cambiare l'editor degli asset | `src/renderer/src/disegno.ts` |
| cambiare gli edifici pronti (piani, pezzi usati) | `src/shared/edificio.ts` |
| cambiare come si ritaglia e si riusa un timbro | `src/shared/timbri.ts` |
| cambiare i tile di esempio | `src/renderer/src/tileset-esempio.ts` |
| cambiare quanto "tira" il magnete | `SOGLIA_AGGANCIO` in `src/renderer/src/tela.ts` |
| cambiare le regole di GB Studio | `src/shared/validate.ts` |
| aggiungere o togliere un link alle fonti | `LINK_CURATI` in `src/shared/asset.ts` |
| cambiare quali licenze sono accettate | `licenzaLibera` in `src/shared/asset.ts` |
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

- **89 prove sui calcoli** (`npm test`): colori, scena, copia e incolla,
  agganci, regole di GB Studio, annulla e ripeti, nomi dei file, licenze,
  lettura delle risposte di GitHub e del registro di GB Studio, le regole del
  disegno a pixel (secchio, specchio, contorno, ridimensionamento, ritaglio) e i
  timbri (ritaglio della selezione, nomi ripuliti, file rotti scartati).
- **109 prove sull'app vera** (`npm run test:e2e`): avvia l'applicazione e la
  comanda come farebbe una persona — clic, trascinamenti, rotellina, tasti — poi
  controlla il risultato leggendo lo stato interno, i file scritti sul disco e i
  pixel dello schermo (per esempio che la linea di aggancio sia davvero magenta).
- L'esportazione è provata su un progetto GB Studio finto con la struttura vera:
  il PNG finisce in `assets/backgrounds/`, ha la misura giusta e non più di
  quattro colori (verificato con ImageMagick), e il JSON contiene l'attore nelle
  coordinate attese.
- Il download della ricerca asset è stato provato con un file vero preso da
  GitHub: salvato nella libreria con la sua scheda di licenza, poi caricato
  nell'editor come tileset e riportato ai quattro colori.
- La lista dei siti contattabili è chiusa: un indirizzo fuori elenco viene
  rifiutato (provato).
- Il kit base è provato caricando una categoria dal menu e controllando che i
  pixel siano solo i quattro colori ufficiali, che le categorie siano sedici e
  che i tile in tutto siano 232.
- Il pennello misto, il tasto destro e i tasti rapidi sono provati come li userebbe
  una persona: Shift + clic sui tile, tratto sul disegno, cancellazione col tasto destro,
  tasto 1 e parentesi quadra.
- Gli edifici pronti sono provati creando un edificio dal modulo (stile, piani,
  ascensore, tetto), controllando i file scritti sul disco, aprendo un piano e
  tornando alla facciata con un clic.
- La modalità Asset è provata come la userebbe una persona: clic sulla tavolozza,
  tratto col pennello trascinando, annulla, salvataggio nella libreria (con
  controllo del file scritto sul disco) e "Usa come tileset" con ritorno alla
  scena.

## Requisiti

- Linux (testato su Debian 13 con Cinnamon)
- Node.js 20 o superiore (l'app include già Electron, non serve installarlo)

---

## Note

- I dati di lavoro stanno in `~/.config/Top-Down Scene Maker/`: il progetto in
  corso, la libreria degli asset scaricati, gli edifici pronti e i timbri.
- Le prove automatiche usano una cartella temporanea: non toccano i tuoi progetti.
- `package.json` e `electron-builder.yml` contengono un nome e un indirizzo
  fittizi (`tommaso@example.com`, `https://scenagbc.example`): servono solo a
  compilare il pacchetto `.deb`. Sostituiscili con i tuoi se pubblichi l'app.

## Licenza

MIT.
