# Top-Down Scene Maker

**Italiano** · [English](README.en.md)

Editor di mappe a tile per Game Boy Color, pensato per chi lavora con GB Studio.

GB Studio non ha un editor di sfondi: la scena si disegna sopra un PNG da 160x144
pixel che usa quattro colori soltanto. Questo programma serve a disegnare quel PNG,
a tenere in ordine attori, trigger e uscite, e a salvarlo direttamente nella cartella
`assets/backgrounds` del progetto GB Studio.

Oltre al disegno ci sono tre cose che di solito tocca fare a mano:

- un kit di 232 tile già pronti (strade, tetti, negozi, mare, bosco, montagna, grotte,
  spiaggia, neve, interni, mobili, cucina), tutti nei quattro colori ufficiali;
- un generatore di edifici: scegli piani, ascensore, scale e tetto e ti ritrovi la
  facciata più una scena per ogni piano, già collegate tra loro;
- i timbri, cioè pezzi di scena salvati con un nome e riposati con un clic.

L'interfaccia è in italiano e in inglese: all'avvio l'app guarda la lingua del
sistema, parla italiano se il sistema è in italiano e inglese in tutti gli altri casi.
Gira su Linux.

Versione attuale: 0.3.0. La versione in inglese di questo file è [README.en.md](README.en.md).

## Indice

- [Installare](#installare)
- [Compilare da sorgente](#compilare-da-sorgente)
- [Primo giro](#primo-giro)
- [Lingua](#lingua)
- [Le funzioni, una per una](#le-funzioni-una-per-una)
  - [Disegno](#disegno)
  - [Kit di tile](#kit-di-tile)
  - [Modalità Asset](#modalità-asset)
  - [Edifici pronti](#edifici-pronti)
  - [Timbri](#timbri)
  - [Ricerca di asset gratuiti](#ricerca-di-asset-gratuiti)
  - [Esportare in GB Studio](#esportare-in-gb-studio)
  - [I quattro colori](#i-quattro-colori)
- [Esempi inclusi](#esempi-inclusi)
- [Scorciatoie](#scorciatoie)
- [Dove finiscono i dati](#dove-finiscono-i-dati)
- [Com'è fatto il codice](#comè-fatto-il-codice)
- [Prove automatiche](#prove-automatiche)
- [Cosa è provato e cosa no](#cosa-è-provato-e-cosa-no)
- [Come è stato scritto (assistenza AI)](#come-è-stato-scritto-assistenza-ai)
- [Licenza](#licenza)

## Installare

I pacchetti pronti stanno nella pagina delle release:
<https://github.com/toctocduck/top-down-scene-maker/releases>

I pacchetti sono per **Linux a 64 bit (x86_64 / amd64)**. Non ci sono versioni per
altre architetture (ARM, 32 bit) né per macOS o Windows.

| File | A cosa serve |
| --- | --- |
| `Top-Down-Scene-Maker-0.3.0-x86_64.AppImage` | non si installa: rendilo eseguibile (`chmod +x`) e aprilo |
| `scena-gbc_0.3.0_amd64.deb` | `sudo apt install ./scena-gbc_0.3.0_amd64.deb` |

Il pacchetto `.deb` si chiama `scena-gbc` perché è il nome tecnico del progetto, quello
che decide anche la cartella dei dati. Nel menu delle applicazioni compare comunque
come Top-Down Scene Maker.

I due file non stanno nel repository: sono troppo grossi per git. Vengono allegati
alla release, come si fa di solito con i binari compilati.

## Compilare da sorgente

Serve Node.js 20 o superiore (qui è stato usato Node 22). Electron arriva con le
dipendenze, non va installato a parte.

```bash
npm ci
npm start          # compila e apre l'app
npm run dev        # come sopra, ma ricompila mentre modifichi il codice
```

Se preferisci un solo comando che fa tutto, c'è lo script:

```bash
./avvia.sh
```

Per costruire i pacchetti `.deb` e AppImage:

```bash
./crea-installer.sh
# oppure
npm run dist
```

Il risultato finisce in `dist/`. Sono gli stessi due file che si allegano alla release.

L'icona dell'app (`build/icon.png`) non è nel repository perché è un'immagine generata:
la ricrea `npm run icone`, che usa ImageMagick. Se ImageMagick non c'è, il pacchetto si
costruisce lo stesso e prende l'icona di default di Electron. La ricetta dell'icona sta
in `scripts/crea-icona.sh`, sono una decina di righe di `convert`.

## Primo giro

1. Apri l'app. La scena di partenza è 20x18 tile, cioè una schermata Game Boy.
2. Nel pannello a sinistra, sotto Tileset, apri il menu **Kit** e scegli una categoria
   (per esempio Terreno). I tile compaiono nel riquadro e si usano col pennello.
3. Disegna. La rotellina ingrandisce, Spazio più trascinamento sposta la vista,
   Ctrl+Z torna indietro.
4. Nel pannello GB Studio premi **Collega progetto GB Studio** e scegli il file
   `.gbsproj` del tuo gioco.
5. Scrivi il nome dello sfondo e premi **Esporta nello sfondo**.
6. Riapri il progetto in GB Studio: gli sfondi vengono letti dalla cartella
   `assets/backgrounds`, quindi se GB Studio era già aperto va chiuso e riaperto.

## Lingua

L'app parla italiano e inglese, e sceglie da sola: se la lingua del sistema è
italiana usa l'italiano, in tutti gli altri casi usa l'inglese. La scelta si fa
all'avvio e vale per tutta l'interfaccia: pulsanti, pannelli, messaggi, finestre di
errore e menu.

Il riquadro **?** in alto a destra (oppure F1) apre la finestra delle informazioni:
versione, sistema, motore, lingua del sistema, licenza e i link al progetto.

Le traduzioni stanno in `src/shared/testi-en.ts`: ogni voce è la frase italiana usata
come chiave, con accanto quella inglese. Se una traduzione manca resta l'italiano,
quindi non si vedono mai scritte vuote. Per aggiungerne una basta scrivere la frase
italiana e quella inglese; una prova automatica controlla che i segnaposto `{nome}`
siano gli stessi nelle due versioni.

## Le funzioni, una per una

### Disegno

La griglia è fatta di tile da 8x8 pixel. Le misure della scena si cambiano dal riquadro
in alto: colonne e righe in tile, con il numero di pixel calcolato accanto. Le linee
tratteggiate ogni 160x144 pixel segnano dove finisce una schermata e comincia la
successiva, utile quando la mappa è più grande dello schermo del Game Boy.

Gli strumenti sono pennello, gomma, riempi area, selezione rettangolare e oggetti.
Con la selezione si copia e si incolla (Ctrl+C e Ctrl+V) e con Canc si svuota la zona
scelta. Il tasto destro del mouse cancella al volo senza cambiare strumento, Alt più clic
prende il tile che hai sotto il puntatore.

Con Shift più clic sul pannello dei tile se ne scelgono due o più: il pennello **Misto**
li alterna mentre trascini, così l'erba non viene tutta identica. Il pulsante Misto
accende e spegne l'effetto.

I righelli in alto e a sinistra misurano in tile. Da lì si tirano fuori le guide, come
in Photoshop: si trascinano per spostarle e si eliminano riportandole sul righello. Il
pulsante Togli tutte le guide le rimuove in un colpo.

Il livello oggetti serve a mettere attori, trigger e uscite: si sceglie il tipo, la
misura in tile, e si clicca sulla scena. Gli oggetti si trascinano e si ridimensionano
dalla manina in basso a destra. Mentre trascini, l'oggetto scatta sui bordi e sui centri
degli altri oggetti, sulle guide, sui bordi della scena e sulla griglia da 8 pixel, e
compare una linea magenta nel punto in cui ha agganciato. Magnete e Griglia 8px si
accendono con un clic o con i tasti M e G.

L'annulla e il ripeti (Ctrl+Z, Ctrl+Y) non hanno un limite pratico di passi. Il
salvataggio è automatico: mezzo secondo dopo l'ultima modifica il progetto è già sul
disco. Apri e Salva servono solo se vuoi tenere più progetti separati.

### Kit di tile

Sono 232 tile divisi in sedici categorie. Si caricano dal menu Kit nel pannello Tileset.

| Categoria | Cosa contiene |
| --- | --- |
| Terreno | erba, prato fiorito, terra, sentiero, sabbia, ghiaia, asfalto, marciapiede, neve, fango |
| Acqua | mare in quattro varianti, mare profondo, rive, schiuma, scogli, pozze |
| Muri e facciate | intonaco, mattoni, pietra, finestre (anche con tendina), porte, vetrine, saracinesche, cornicione, zoccolo |
| Tetti e comignoli | quattro tipi di tegole, colmo, gronda, angoli, ardesia, comignolo, abbaino |
| Bosco e piante | alberi, pini, cespugli, fiori, rocce, tronchi, ceppi, funghi, canne, muschio |
| Montagna | rocce chiare e scure, neve, ghiaione, crepaccio |
| Città | quattro campane della raccolta differenziata, cestino, panchine, lampioni, semaforo, cartello, fontana, cassetta delle lettere, idrante, pozzanghere, tombino |
| Negozi | insegne, tende da sole a righe, porte e vetrine, distributore, orologio |
| Interni | pavimenti in legno, piastrelle (anche a scacchi), muri interni, carta da parati, porta interna, scala |
| Mobili | letto completo, tavoli, sedie, armadi, divano in tre pezzi, tappeti, scaffale, camino |
| Cucina e bagno | piano cucina, frigo, lavandino, fornello, WC, vasca, doccia, lampade, quadri |
| Palazzi moderni | facciate a pannelli, vetrate, muri di vetro, balconi, finestre a nastro, parapetti, antenne, condizionatori, insegne luminose, porte a vetri, gradini, griglie, pilastri |
| Villaggio | muri a graticcio, tetti di paglia, travi, porte di stalla, persiane, pozzi, staccionate, botti, ruote, campanili, muri di sassi |
| Grotta | rocce, pavimenti, stalattiti e stalagmiti, cristalli, funghi luminosi, acqua sotterranea, teschi, torce, porte e scale di pietra, pilastri |
| Spiaggia e tropici | sabbia in tre tipi, onde, rive, ombrelloni, sdraio, palme, pontili, barche, salvagenti, castelli di sabbia |
| Neve e ghiaccio | manto nevoso, impronte, ghiaccio (anche crepato), pini e rocce innevate, pupazzi di neve, ghiaccioli, igloo, slitte |

I tile sono disegnati dentro l'app, in `src/shared/kit-base.ts`: niente da scaricare e
nessun dubbio sulla licenza, sono coperti dalla MIT come il resto. Ogni tile è una fila
di otto numeri da 0 a 3, quindi si possono correggere a mano o ridisegnare nella
modalità Asset.

### Modalità Asset

In alto, accanto al marchio, ci sono due pulsanti: **Scena** e **Asset**. In modalità
Asset l'app diventa un piccolo editor di pixel per disegnare sprite, oggetti, tile e
sfondi piccoli:

- i quattro colori Game Boy con pennello, gomma, secchia e contagocce, più il
  **trasparente** (il quinto campione, quello a scacchiera) per lasciare i buchi;
- misure da 1 a 128 pixel per lato, con **Applica dimensioni** che non butta via il
  disegno già fatto;
- **Specchio**, **Inverti**, **Contorno** (aggiunge il bordo scuro intorno alla figura),
  **Svuota**, **Annulla** e **Ripeti**;
- **Sfondo trasparente** buca il fondo senza toccare il disegno: resta la figura, il resto
  diventa un buco. È quello che serve agli sprite, che sul Game Boy hanno il contorno
  trasparente;
- linee ogni 8 pixel, che sono i confini dei tile del Game Boy;
- **Salva nella libreria** mette il disegno nella tua libreria con la sua scheda;
- **Usa come tileset** lo carica subito come tileset della scena (servono misure
  multiple di 8);
- **Esporta PNG** salva il file dove vuoi.

I buchi finiscono davvero nel PNG (le prove lo controllano sul file salvato). Se poi usi
il disegno come tileset di scena, l'app riempie i buchi col colore più chiaro e te lo
dice: uno sfondo non può avere trasparenza.

### Edifici pronti

Nel pannello **Edifici pronti** c'è il pulsante **Crea un edificio**. Il modulo chiede
nome, stile (palazzo moderno, casa di campagna, negozio), numero di piani (da 1 a 6),
larghezza della facciata in tile (da 4 a 10) e tre caselle: scale, ascensore, tetto
praticabile. Il riepilogo si aggiorna mentre scegli.

Alla conferma l'app prepara il tileset con i pezzi giusti, disegna la facciata nella
scena appoggiata in basso al centro, mette l'uscita "Entra in ..." sulla porta e crea
una scena per ogni piano con muri, pavimento, porta d'ingresso, le scale (salita e
discesa), l'ascensore se l'hai chiesto, più il tetto con il parapetto.

Nel pannello compaiono poi i pulsanti **Esterno (facciata)**, **Piano terra**, **Piano 1**
e così via fino al **Tetto**: un clic apre quella scena nell'editor con il suo tileset,
e da lì la esporti in GB Studio come qualsiasi altra. L'esterno resta salvato, quindi
si torna indietro con un clic.

Le cartelle degli edifici stanno nella cartella dati dell'app (`edifici/<nome>/`) e
sono progetti normali, uno per scena.

### Timbri

Un timbro è un pezzo di scena che vuoi riusare: una casa, un albero, un tratto di muro,
una staccionata.

1. Prendi lo strumento **Selezione** e trascina un rettangolo sulla scena.
2. Scrivi un nome nel campo e premi **Salva la selezione come timbro**.
3. La scheda compare nell'elenco col disegnino e la misura, per esempio `3 x 2 tile, 4 pieni`.
4. **Usa** attacca il timbro al mouse: clicchi dove lo vuoi e si posa.
5. **Togli** lo cancella dall'elenco.

Un nome già usato sostituisce il timbro vecchio, così l'elenco non si riempie di
doppioni. Il disegnino è una fotografia scattata al salvataggio, quindi la scheda mostra
il pezzo giusto anche se poi cambi tileset.

### Ricerca di asset gratuiti

Nel pannello a sinistra c'è **Cerca asset gratuiti**. La finestra ha due schede.

**Cerca** mette insieme tre gruppi di risultati: i posti dove cercare (OpenGameArt,
itch.io, Kenney, GB Studio Community Assets, Lospec) che si aprono nel browser già
impostati sulla ricerca Game Boy; i pacchetti ufficiali di GB Studio presi dal registro
ufficiale con anteprima, autore e licenza; i repository su GitHub cercati con l'API
ufficiale, con la licenza in chiaro e la possibilità di sfogliare le immagini.

**La mia libreria** elenca quello che hai aggiunto. Ogni asset ha la sua cartella con
un `scheda.json` accanto che dice autore, licenza, provenienza e data. Da lì un PNG
diventa il tileset della scena con un clic, e puoi anche importare un PNG scaricato da
te.

Non tutti i siti si possono cercare da dentro un programma. Questo è quello che ho
verificato leggendo i termini:

| Fonte | Ricerca dentro l'app | Download automatico |
| --- | --- | --- |
| GitHub (API ufficiale) | sì | sì, ma solo se il repository dichiara una licenza |
| Registro ufficiale di GB Studio | sì | sì, ma solo per le licenze libere |
| OpenGameArt | no, non ha API e lo scraping può far bloccare l'IP | no, si apre il browser |
| itch.io | no, i termini vietano la raccolta automatica | no, si apre il browser |
| Kenney | no, nessuna API e `robots.txt` vieta le cartelle di download | no, si apre il browser |

Per questo l'app non scarica mai niente da quei tre siti: mostra un pulsante che li apre
nel browser. Kenney resta la fonte più comoda da usare a mano, perché è tutta CC0.

Le richieste di rete partono solo quando premi Cerca, e solo verso
`plugins.gbstudio.dev`, `api.github.com` e `raw.githubusercontent.com`. GitHub senza
account concede 60 richieste all'ora: finite quelle, l'app lo dice in italiano invece di
tirare fuori un errore di rete.

### Esportare in GB Studio

1. Nel riquadro GB Studio premi **Collega progetto GB Studio** e scegli il file
   `.gbsproj` dentro la cartella del gioco. Il collegamento resta memorizzato anche
   dopo aver chiuso l'app.
2. Scrivi il nome dello sfondo (lettere, numeri e trattini) e premi **Esporta nello sfondo**.

Prima di scrivere, l'app controlla le regole di GB Studio e se qualcosa non va spiega in
italiano cosa sistemare:

| Controllo | Limite |
| --- | --- |
| Misure | multiple di 8 pixel |
| Dimensione minima | 160x144 pixel, una schermata |
| Lato massimo | 2040 pixel |
| Superficie massima | 1.048.320 pixel |
| Colori | solo i quattro ufficiali |
| Tile diversi | 192 in modalità monocromatica, 384 a colori |

Se lo sfondo esiste già, chiede prima di sostituirlo. Il risultato è questo:

```
<cartella del gioco>/
├── <nome>.gbsproj
└── assets/backgrounds/
    ├── <nome>.png                 lo sfondo per GB Studio
    └── <nome>.scena-gbc.json      attori, trigger e uscite in coordinate tile
```

Il JSON non dà fastidio a GB Studio, che legge solo i PNG, e serve a ricontrollare le
posizioni o a riusarle in uno script:

```json
{
  "formato": "scena-gbc-oggetti",
  "oggetti": [
    { "nome": "Attore 1", "tipo": "attore", "x": 7, "y": 6, "larghezza": 2, "altezza": 2 }
  ]
}
```

### I quattro colori

| Colore | Codice |
| --- | --- |
| più scuro | `#071821` |
| scuro | `#306850` |
| chiaro | `#86c06c` |
| più chiaro | `#e0f8cf` |

Ogni volta che entra un'immagine, tileset importato o asset scaricato, i pixel vengono
riportati al colore ufficiale più vicino. Non si può esportare qualcosa fuori norma.

Gli sfondi per GB Studio escono sempre a quattro colori pieni, senza trasparenza. La
trasparenza serve agli **sprite**: i PNG salvati dall'editor di asset possono avere i
pixel vuoti, e quelli restano vuoti anche nel file.

## Esempi inclusi

In `esempi/zombino/` ci sono quattro sprite 16 x 16 (davanti, dietro, sinistra,
destra), disegnati a mano con la modalità Asset e con lo sfondo trasparente. Sono di
toctocduck, licenza MIT come il resto del progetto: puoi copiarli, modificarli,
metterli in un gioco commerciale.

Per averli nella libreria dell'app copia le quattro cartelle dentro
`~/.config/Top-Down Scene Maker/libreria/`: ognuna ha già il PNG e la sua scheda con
autore e licenza. `esempi/zombino/anteprima.png` li mostra ingranditi e
`esempi/zombino/LEGGIMI.md` spiega tutto.

## Scorciatoie

| Tasto | Cosa fa |
| --- | --- |
| P, E, F, S, O | pennello, gomma, riempi, selezione, oggetti |
| M, G | magnete, griglia da 8 pixel |
| 1 - 9 | sceglie il tile numero N (con Shift lo aggiunge) |
| `[` e `]` | gira la lista dei tile |
| Alt + clic | prende il tile sotto il mouse |
| tasto destro | cancella |
| Ctrl+Z, Ctrl+Y | annulla, ripeti |
| Ctrl+C, Ctrl+V | copia, incolla |
| Ctrl+0 | adatta la scena alla finestra |
| Ctrl++ e Ctrl+- | zoom avanti e indietro |
| Spazio + trascina | sposta la vista |
| rotellina | zoom sul puntatore |
| Canc | svuota la selezione o cancella l'oggetto scelto |
| Esc | annulla l'incolla o la selezione |
| Ctrl+S, Ctrl+O | salva, apri |

## Dove finiscono i dati

Tutto in `~/.config/Top-Down Scene Maker/`:

```
~/.config/Top-Down Scene Maker/
├── progetto.json      il lavoro in corso, salvato da solo
├── timbri.json        i timbri
├── libreria/          gli asset aggiunti, uno per cartella con la sua scheda
└── edifici/           gli edifici pronti, uno per cartella
```

Per fare un backup basta copiare quella cartella. Per ripartire da zero si cancella, ma
prima salva quello che ti serve.

Le prove automatiche usano una cartella temporanea: non toccano niente di tuo.

## Com'è fatto il codice

Electron con TypeScript. Tre pezzi, ognuno con i suoi commenti in italiano:

```
src/
├── shared/      calcoli puri, senza finestre: li coprono i test
├── main/        la parte che tocca il disco: finestre, file, dialoghi di sistema
├── preload/     il ponte di sicurezza tra interfaccia e disco
└── renderer/    quello che vedi: index.html, src/*.ts, stile.css
```

I file che si toccano più spesso:

| Cosa vuoi cambiare | File |
| --- | --- |
| i colori della tavolozza | `src/shared/palette.ts` |
| i tile del kit | `src/shared/kit-base.ts` |
| le regole del disegno a pixel | `src/shared/pixel.ts` |
| l'editor degli asset | `src/renderer/src/disegno.ts` |
| gli edifici pronti | `src/shared/edificio.ts` |
| i timbri | `src/shared/timbri.ts` |
| i tile di esempio | `src/renderer/src/tileset-esempio.ts` |
| la forza del magnete | `SOGLIA_AGGANCIO` in `src/renderer/src/tela.ts` |
| i controlli prima dell'esportazione | `src/shared/validate.ts` |
| i link della ricerca asset | `LINK_CURATI` in `src/shared/asset.ts` |
| le traduzioni inglesi | `src/shared/testi-en.ts` |
| l'aspetto | `src/renderer/src/stile.css` |

Tre modifiche tipiche:

**Aggiungere un tile al kit.** Apri `src/shared/kit-base.ts`, copia un blocco esistente e
cambia i numeri: ogni tile è fatto di otto righe da otto cifre, dove 0 è il colore più
scuro e 3 il più chiaro.

**Aggiungere un pulsante.** In `src/renderer/index.html` aggiungi il pulsante con un `id`,
poi in `src/renderer/src/avvio.ts` scrivi
`elemento('id').addEventListener('click', ...)` e chiama la funzione che ti serve.

**Aggiungere una traduzione.** In `src/shared/testi-en.ts` scrivi la frase italiana come
chiave e quella inglese come valore. Gli elementi di `index.html` marcati con
`data-i18n`, `data-i18n-title`, `data-i18n-aria` o `data-i18n-value` la prendono da soli.

**Cambiare l'aspetto.** Tutto in `src/renderer/src/stile.css`, in cima ci sono le
variabili dei colori.

Dopo ogni modifica:

```bash
npm run typecheck
npm test
npm run test:e2e
```

## Prove automatiche

Il progetto ha due giri di prove, e li ho tenuti verdi prima di ogni commit.

`npm test` fa 98 prove sui calcoli, senza aprire finestre: colori e riduzione alla
tavolozza, scena, copia e incolla, agganci magnetici, regole di GB Studio, annulla e
ripeti, nomi dei file, licenze, lettura delle risposte di GitHub e del registro di GB
Studio, regole del disegno a pixel (secchia, specchio, contorno, ridimensionamento,
ritaglio), trasparenza (buchi, specchio, contorno, PNG con alfa zero), timbri e lingua (scelta dal sistema, segnaposto, tabella delle traduzioni).

`npm run test:e2e` fa 126 prove sull'app vera: la apre con il ponte di debug di Electron
e la comanda come farebbe una persona. Clic, trascinamenti, rotellina, tasti; poi
controlla lo stato interno, i file scritti sul disco e in qualche caso i pixel dello
schermo (per esempio che la linea di aggancio sia davvero magenta). Gli screenshot
finiscono in `/tmp/scena-gbc-prove`. Serve un display: su una macchina senza schermo va
lanciato con `DISPLAY=:0` o dentro xvfb.

Cosa coprono, in pratica: disegno e strumenti, kit, modalità asset con salvataggio nella
libreria, edifici con i file su disco e il passaggio da un piano all'altro, timbri con
miniatura, esportazione su un progetto GB Studio finto con la struttura vera (PNG
controllato con ImageMagick, JSON con le posizioni), il trasparente con il PNG a buchi controllato
sul disco, download di un asset da GitHub con la sua scheda di licenza, e il rifiuto degli indirizzi fuori dall'elenco permesso.

## Cosa è provato e cosa no

Provato, con le prove automatiche e a mano:

- tutti i giri di prove qui sopra, su Debian 13 con Cinnamon e X11;
- la costruzione dei pacchetti `.deb` e AppImage con `npm run dist`;
- l'apertura dell'app compilata e il salvataggio automatico;
- la lingua: le prove sull'app vera partono in italiano, passano all'inglese e tornano
  indietro, controllando pulsanti, pannelli, menu dei kit e suggerimenti; l'avvio in
  inglese è stato provato a mano con `--lang=en-US`;
- la finestra delle informazioni: si apre col "?", dice versione e architettura, e si
  chiude con Esc;
- il trasparente: le prove contano i buchi nel disegno e controllano che il PNG salvato
  abbia l'alfa minima a zero; gli sprite di esempio li ho anche guardati ingranditi.

Non provato, o provato solo in parte, da sapere prima di fidarsi:

- **GB Studio vero.** L'esportazione è provata su una cartella che imita un progetto GB
  Studio (`.gbsproj` compreso), non su un progetto creato da GB Studio e mai compilato in
  una ROM. La prima cosa da fare è aprire l'app su un progetto tuo, esportare uno sfondo
  e vedere se GB Studio lo mostra e se il gioco compila.
- **Wayland.** Solo X11. Spazio più trascinamento e il trascinamento delle guide
  potrebbero comportarsi in modo diverso.
- **Scene molto grandi.** I limiti (2040 px per lato, 1.048.320 px di superficie) sono
  controllati dai test, ma non ho disegnato a mano una mappa da un milione di pixel per
  vedere come si comporta lo zoom.
- **Sprite con trasparenza dentro GB Studio.** Il PNG ha l'alfa giusto, verificato sul
  file; non ho importato uno sprite in un progetto GB Studio vero per vedere come lo
  mostra.
- **Resa sul Game Boy.** I quattro colori sono verificati pixel per pixel nei file
  esportati; come si vedono su una console vera o su un emulatore non l'ho guardato.
- **Il pacchetto `.deb`** è stato costruito e ispezionato, non installato su un sistema
  pulito. L'AppImage invece è stata aperta.
- **Il registro dei pacchetti di GB Studio** viene letto e mostrato; non ho scaricato
  tutti i pacchetti, solo qualcuno.
- **Tastiere non italiane.** Le scorciatoie seguono il tasto che premi, non la posizione
  sulla tastiera fisica, quindi con layout diversi dovrebbero funzionare, ma non li ho
  provati.
- **macOS e Windows.** Il progetto è configurato solo per Linux.
- **Traduzioni inglesi.** Sono complete e le prove controllano che i segnaposto
  combacino, ma non c'è un revisore di madrelingua: qualche frase può suonare rigida.
- **Altre architetture.** Solo x86_64: su ARM (Raspberry, portatili ARM) i pacchetti
  non sono stati costruiti né provati.

## Come è stato scritto (assistenza AI)

Questo programma è stato scritto in coppia con un agente AI, e lo scrivo qui perché mi
sembra più onesto che tacerlo.

- L'agente è **Mistral Vibe**, il programma da terminale di Mistral AI: legge il
  progetto, scrive il codice, lancia le prove e costruisce i pacchetti.
- Il modello configurato in Vibe durante lo sviluppo è `deepseek-v4-1-flash-1017` (si
  legge in `~/.vibe/config.toml`, voce `active_model`). Vibe permette di cambiare
  modello, quindi sessioni diverse possono aver girato su modelli diversi.
- Le decisioni restano di una persona: cosa deve fare il programma, come deve
  apparire, cosa è prioritario, cosa si pubblica. Il codice e le prove sono scritti
  dall'agente su richiesta, con l'umano che prova l'app a ogni fase e dice cosa non va.
- Le prove automatiche le scrive lo stesso agente che scrive il codice: servono a non
  rompere quello che funzionava, non sono una verifica indipendente.
- L'app non manda niente a un modello AI mentre la usi: funziona in locale. Le uniche
  connessioni sono quelle della ricerca di asset, verso i siti che scegli.
- La traduzione inglese è completa e controllata dalle prove, ma non ha un revisore
  madrelingua.

## Licenza

MIT, vedi `LICENSE`. Copyright (c) 2026 toctocduck.

Il programma è fornito così com'è, senza garanzie di nessun tipo. Non c'è un supporto
promesso: se trovi un bug apri una issue e, se posso e mi va, lo sistemo. Chi vuole può
fare un fork e portarlo avanti per conto suo, la licenza lo permette.
