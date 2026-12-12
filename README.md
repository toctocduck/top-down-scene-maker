# Top-Down Scene Maker

<img src="docs/logo.png" width="96" align="right" alt="Testa di Vasone, la mascotte del programma">

**Italiano** · [English](README.en.md)

Versione 0.5.0.

Editor di mappe a tile per Game Boy Color, pensato per chi lavora con
[GB Studio](https://gbstudio.dev). GB Studio non ha un editor di sfondi: la scena si
disegna su un PNG da 160x144 pixel, con al massimo quattro colori per ogni mattonella da
8x8 e otto tavolozze per scena. Questo programma serve a disegnare quel PNG, a tenere in
ordine attori, trigger e uscite e a salvarlo nella cartella `assets/backgrounds` del
progetto GB Studio.

Oltre al disegno:

- un kit di 233 tile pronti in sedici categorie (terreno, acqua, muri, tetti, bosco,
  montagna, città, negozi, interni, mobili, cucina, palazzi moderni, villaggio, grotta,
  spiaggia, neve), ognuna con la sua tavolozza di quattro colori: prato verde, mare blu,
  tetti rossi, neve bianca;
- un generatore di edifici: piani, ascensore, scale e tetto, con la facciata e una scena
  per ogni piano, già collegate tra loro;
- un catalogo di 132 asset pronti, cioè oggetti e arredi già composti (divani, letti,
  frigo, panchine, campane della differenziata, palme, insegne, oggetti da tetto) divisi
  in dieci ambienti, da posare sulla scena con un clic;
- i timbri, cioè porzioni di scena salvate con un nome e riutilizzate con un clic;
- un editor di pixel per sprite, oggetti e tile, con sfondo trasparente;
- una ricerca di asset gratuiti con autore e licenza in evidenza, e una libreria locale;
- gli screenshot qui sotto, presi dall'app vera.

L'interfaccia è in italiano e in inglese, scelta dalla lingua di sistema: italiano se il
sistema è in italiano, inglese in tutti gli altri casi. Gira su Linux a 64 bit.

L'interfaccia è scura e neutra, con il verde del Game Boy solo come accento: i colori che
conta vedere sono quelli del disegno.

## Indice

- [Installare](#installare)
- [Compilare da sorgente](#compilare-da-sorgente)
- [Primo avvio](#primo-avvio)
- [Screenshot](#screenshot)
- [Lingua](#lingua)
- [Le funzioni, una per una](#le-funzioni-una-per-una)
  - [Disegno](#disegno)
  - [Kit di tile](#kit-di-tile)
  - [Modalità Asset](#modalità-asset)
  - [Asset pronti](#asset-pronti)
  - [Edifici pronti](#edifici-pronti)
  - [Timbri](#timbri)
  - [Ricerca di asset gratuiti](#ricerca-di-asset-gratuiti)
  - [Esportare in GB Studio](#esportare-in-gb-studio)
  - [Colori e tavolozze](#colori-e-tavolozze)
- [Esempi inclusi](#esempi-inclusi)
- [Scorciatoie](#scorciatoie)
- [Dove finiscono i dati](#dove-finiscono-i-dati)
- [Com'è fatto il codice](#comè-fatto-il-codice)
- [Prove automatiche](#prove-automatiche)
- [Cosa è provato e cosa no](#cosa-è-provato-e-cosa-no)
- [Sviluppo con assistenza AI](#sviluppo-con-assistenza-ai)
- [Licenza](#licenza)

## Installare

I pacchetti si trovano nella pagina delle release:
<https://github.com/toctocduck/top-down-scene-maker/releases>

Sono per Linux a 64 bit (x86_64 / amd64); non ci sono build per altre architetture né per
macOS e Windows.

| File | Uso |
| --- | --- |
| `Top-Down-Scene-Maker-0.5.0-x86_64.AppImage` | non si installa: rendilo eseguibile (`chmod +x`) e aprilo |
| `scena-gbc_0.5.0_amd64.deb` | `sudo apt install ./scena-gbc_0.5.0_amd64.deb` |

Il pacchetto `.deb` si chiama `scena-gbc` perché è il nome tecnico del progetto, da cui
dipende anche la cartella dei dati; nel menu delle applicazioni compare come Top-Down
Scene Maker.

## Compilare da sorgente

Richiede Node.js 20 o superiore (lo sviluppo è stato fatto con Node 22). Electron arriva
con le dipendenze.

```bash
npm ci
npm start          # compila e apre l'app
npm run dev        # come sopra, ma ricompila mentre modifichi il codice
```

In alternativa, uno script che esegue i due passi:

```bash
./avvia.sh
```

Per costruire i pacchetti `.deb` e AppImage:

```bash
./crea-installer.sh
# oppure
npm run dist
```

Il risultato finisce in `dist/`: sono gli stessi due file allegati alla release.

L'icona (`build/icon.png`) è generata da `npm run icone` con ImageMagick a partire dallo
sprite `esempi/testa-di-vasone/asset.png`; senza ImageMagick il pacchetto usa l'icona
predefinita di Electron. La ricetta sta in `scripts/crea-icona.sh`.

## Primo avvio

1. Apri l'app. La scena iniziale è 20x18 tile, cioè una schermata Game Boy.
2. Nel pannello a sinistra, sotto Tileset, apri il menu **Aggiungi un kit...** e prendi una
   categoria (per esempio Terreno). I suoi tile si aggiungono al pannello e si usano con il
   pennello; se ne aggiungi un altro, si somma a quelli già presenti.
3. Disegna. La rotellina ingrandisce, Spazio più trascinamento sposta la vista, Ctrl+Z
   torna indietro.
4. Nel pannello a destra, sotto **Asset pronti**, scegli un ambiente (per esempio Parco) e
   clicca un oggetto: si attacca al mouse, il clic successivo lo posa.
5. Nel pannello GB Studio premi **Collega progetto GB Studio** e scegli il file
   `.gbsproj` del gioco.
6. Scrivi il nome dello sfondo e premi **Esporta nello sfondo**.
7. Riapri il progetto in [GB Studio](https://gbstudio.dev): gli sfondi si leggono da
   `assets/backgrounds`, quindi se GB Studio era già aperto va chiuso e riaperto.

## Screenshot

Scena di esempio con prato, strada, marciapiedi e la casa del custode posata con il
generatore di edifici; a destra il catalogo degli asset pronti.

![La scena nell'editor, con la casa del custode e gli arredi del parco](screenshots/scene.png)

Il modulo degli edifici: nome, stile, piani, larghezza, scale, ascensore e tetto.

![Il modulo Crea un edificio con i campi compilati](screenshots/preset-edifici.png)

La modalità Asset, con uno sprite della mascotte disegnato pixel per pixel e salvato nella
libreria.

![L'editor di pixel con lo sprite della testa](screenshots/asset.png)

La ricerca degli asset gratuiti, con autore e licenza in evidenza, e la libreria locale.

![La finestra della ricerca con i risultati e la licenza](screenshots/free-assets-download.png)

![La libreria locale con gli asset già aggiunti](screenshots/free-assets-mylibrary.png)

## Lingua

L'app sceglie la lingua all'avvio: italiano se la lingua di sistema è italiana, inglese
in tutti gli altri casi. La scelta vale per tutta l'interfaccia: pulsanti, pannelli,
messaggi, finestre di errore e menu.

Il pulsante **?** in alto a destra (oppure F1) apre la finestra delle informazioni:
versione, sistema, motore, lingua di sistema, licenza e link al progetto.

Le traduzioni stanno in `src/shared/testi-en.ts`, con la frase italiana come chiave e
quella inglese come valore. Se una voce manca resta l'italiano, quindi non compaiono
etichette vuote; le prove controllano che i segnaposto `{nome}` combacino fra le due
versioni.

## Le funzioni, una per una

### Disegno

La griglia è fatta di tile da 8x8 pixel. Le misure della scena si cambiano dal riquadro
in alto: colonne e righe in tile, con il numero di pixel calcolato accanto. Le linee
tratteggiate ogni 160x144 pixel segnano dove finisce una schermata e comincia la
successiva, utile quando la mappa è più grande dello schermo del Game Boy.

Gli strumenti sono pennello, gomma, riempi area, selezione rettangolare e oggetti. Con la
selezione si copia e si incolla (Ctrl+C e Ctrl+V) e con Canc si svuota la zona scelta. Il
tasto destro del mouse cancella al volo senza cambiare strumento; Alt più clic prende il
tile sotto il puntatore.

Con Shift più clic sul pannello dei tile se ne scelgono due o più: il pennello **Misto**
li alterna mentre trascini, così l'erba non risulta tutta uguale. Il pulsante Misto
accende e spegne l'effetto.

I righelli in alto e a sinistra misurano in tile. Da lì si tirano fuori le guide, come in
Photoshop: si trascinano per spostarle e si eliminano riportandole sul righello. Il
pulsante Togli tutte le guide le rimuove in un colpo.

Il livello oggetti serve a mettere attori, trigger e uscite: si sceglie il tipo, la
misura in tile e si clicca sulla scena. Gli oggetti si trascinano e si ridimensionano
dalla maniglia in basso a destra. Durante il trascinamento l'oggetto scatta sui bordi e
sui centri degli altri oggetti, sulle guide, sui bordi della scena e sulla griglia da
8 pixel, e compare una linea magenta nel punto di aggancio. Magnete e Griglia 8px si
attivano con un clic o con i tasti M e G.

Annulla e ripeti (Ctrl+Z, Ctrl+Y) non hanno un limite pratico di passi. Il salvataggio è
automatico: meno di un secondo dopo l'ultima modifica il progetto è già sul disco. Apri e
Salva servono solo per tenere più progetti separati.

### Kit di tile

233 tile divisi in sedici categorie, da aggiungere al pannello Tileset con il menu
**Aggiungi un kit...**.

Ogni categoria si **somma** a quello che c'è già, come un pannello di pennelli: i tile
arrivano in coda, gli indici esistenti non si spostano e il disegno sulla scena resta
identico. Puoi quindi mettere insieme erba, tetti, mare e mobili nello stesso pannello, e
un kit già aggiunto non viene duplicato: l'app se ne accorge e lo dice. Il nome del
tileset resta quello che aveva; il menu torna vuoto, pronto per il kit successivo.

**Importa tileset**, invece, sostituisce il pannello con un PNG tuo. Se la scena è già
disegnata l'app chiede conferma prima di farlo, perché i tile già posati prendono l'aspetto
dei nuovi: si può annullare e usare il menu dei kit per aggiungere solo quello che serve.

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

I tile sono disegnati dentro l'app, in `src/shared/kit-base.ts`: non c'è niente da
scaricare e la licenza è la stessa del progetto. Ogni tile è una fila di otto numeri da 0
a 3, quindi si possono correggere a mano o ridisegnare nella modalità Asset.

### Modalità Asset

In alto, accanto al marchio, ci sono due pulsanti: **Scena** e **Asset**. In modalità
Asset l'app diventa un piccolo editor di pixel per sprite, oggetti, tile e sfondi
piccoli:

- quattro colori scelti da un menu di 21 tavolozze, con pennello, gomma, secchia e
  contagocce, più il **trasparente** (il quinto campione, quello a scacchiera) per
  lasciare i buchi;
- la tela nasce **trasparente**, come le tele degli sprite: la gomma buca davvero, quindi
  quello che cancelli resta vuoto anche nel PNG salvato. Per una scena la trasparenza non
  serve, ma intanto che disegni non hai un fondo da ripulire;
- misure da 1 a 128 pixel per lato, con **Applica dimensioni** che conserva il disegno
  già fatto;
- **Specchio**, **Inverti**, **Contorno** (aggiunge il bordo scuro intorno alla figura),
  **Svuota**, **Annulla** e **Ripeti**;
- **Sfondo trasparente** buca il fondo senza toccare il disegno: resta la figura, il
  resto diventa un buco. È quello che serve agli sprite, che sul Game Boy hanno il
  contorno trasparente;
- linee ogni 8 pixel, i confini dei tile del Game Boy;
- **Salva nella libreria** aggiunge il disegno alla libreria con la sua scheda;
- **Usa come tileset** lo carica come tileset della scena (servono misure multiple di 8);
- **Esporta PNG** salva il file dove vuoi.

I buchi finiscono nel PNG, e le prove lo verificano sul file salvato. Se il disegno viene
usato come tileset di scena, l'app riempie i buchi con il colore più chiaro e lo segnala:
uno sfondo non può avere trasparenza.

### Asset pronti

Un **asset** è un oggetto già composto: un divano largo tre tile, un letto alto tre, un
frigo, una panchina, un'isola ecologica con le quattro campane. Un **tileset** è invece
il pannello di tile con cui disegni la scena. Il catalogo degli asset serve ad arredare
senza disegnare ogni casella a mano.

Nel pannello **Asset pronti**:

1. scegli l'ambiente nell'elenco: Casa, Cucina, Bagno, Ufficio e negozio, Strada, Parco,
   Campagna, Spiaggia, Montagna e neve, Tetto;
2. le schede mostrano l'anteprima, il nome e la misura in tile (per esempio `3x2`);
3. con un clic il pezzo si attacca al mouse, con il clic successivo lo posi. I tile che
   servono si aggiungono al tileset della scena senza spostare quelli già in uso, quindi
   il disegno che hai fatto resta com'è.

Sono 132, tutti costruiti con i tile del kit: ognuno usa la tavolozza giusta e si può
correggere come tutto il resto. Qualche esempio per ambiente:

| Ambiente | Cosa ci trovi |
| --- | --- |
| Casa | divano, letto, armadio, scaffale, camino, tavoli, sedie, tappeti, quadri, lampade, angolo salotto e camera da letto già composti |
| Cucina e bagno | frigo, piano cucina, lavandino, fornelli, angolo cottura, WC, vasca, doccia, bagno completo |
| Ufficio e negozio | scrivania, sedia, scaffale, orologio, distributore, vetrina, porta, insegne, postazione pronta |
| Strada | panchine, lampioni, semaforo, cartello, fontana, cassetta delle lettere, idrante, cestino, tombino, pozzanghera, quattro campane della differenziata e l'isola ecologica 2x2 |
| Parco e campagna | alberi, pini, cespugli, fiori, funghi, rocce, tronchi, canne, muschio, boschetto, stagno, pozzo, staccionata, recinto, balla di fieno, botte, campanile |
| Spiaggia, montagna, tetto | ombrelloni, sdraio, palme, pontile, barca, salvagente, castello di sabbia, igloo, pupazzo di neve, slitta, ghiaione, crepaccio, antenna, condizionatore, abbaino, comignolo, parapetti, balconi |

Gli asset servono per la scena, non per gli sprite: un oggetto da pochi tile sta su una
mappa a griglia, uno sprite è un personaggio disegnato nella modalità Asset.

I collider, gli attori, i trigger e gli eventi li aggiungi dopo in
[GB Studio](https://gbstudio.dev): qui prepari la scena, che è il pezzo che GB Studio non
sa fare.

### Edifici pronti

Nel pannello **Edifici pronti** c'è il pulsante **Crea un edificio**. Il modulo chiede
nome, stile (palazzo moderno, casa di campagna, negozio), numero di piani (da 1 a 6),
larghezza in tile (da 4 a 10) e tre caselle: scale, ascensore, tetto praticabile. Il
riepilogo si aggiorna mentre scegli.

Alla conferma nasce un blocco di pochi tile visto dall'alto, con tetto, gronda, finestre e
porta, e per ogni piano una stanza pronta: muri, pavimento, porta, scale e ascensore, con
il vuoto attorno. Il blocco resta attaccato al mouse: un clic lo posa dove vuoi e aggiunge
l'uscita della porta. I tile dell'edificio si aggiungono a quelli della scena, senza
spostare quelli già in uso.

Nel pannello compaiono **Posiziona** e un pulsante per ogni stanza: **Piano terra**,
**Piano 1** e così via fino al **Tetto**. **Posiziona** riprende il blocco per metterlo
sulla mappa un'altra volta; gli altri aprono quella stanza nell'editor, con il suo tileset,
pronta da arredare, e da lì la esporti in GB Studio come qualsiasi altra scena.

Le cartelle degli edifici stanno nella cartella dati dell'app (`edifici/<nome>/`) e sono
progetti normali, uno per scena.

### Timbri

Un timbro è una porzione di scena da riusare: una casa, un albero, un tratto di muro, una
staccionata.

1. Prendi lo strumento **Selezione** e trascina un rettangolo sulla scena.
2. Scrivi un nome nel campo e premi **Salva la selezione come timbro**.
3. La scheda compare nell'elenco con la miniatura e la misura, per esempio
   `3 x 2 tile, 4 pieni`.
4. Un clic sulla scheda prende il timbro: si attacca al mouse e si posa con un altro clic.
5. La **×** sulla scheda lo elimina dall'elenco.

Un nome già usato sostituisce il timbro precedente, così l'elenco non si riempie di
doppioni. La miniatura è un'immagine catturata al salvataggio, quindi la scheda mostra il
pezzo giusto anche se poi cambi tileset.

### Ricerca di asset gratuiti

Nel pannello **Asset gratuiti** c'è il pulsante **Cerca asset gratuiti**. La finestra ha
due schede.

**Cerca** mette insieme tre gruppi di risultati: i siti dove cercare (OpenGameArt,
itch.io, Kenney, GB Studio Community Assets, Lospec), che si aprono nel browser già
impostati sulla ricerca Game Boy; i pacchetti ufficiali di GB Studio presi dal registro
ufficiale, con anteprima, autore e licenza; i repository GitHub cercati con l'API
ufficiale, con la licenza in chiaro e la possibilità di sfogliare le immagini.

**La mia libreria** elenca gli asset aggiunti. Ognuno ha la sua cartella con un
`scheda.json` accanto che riporta autore, licenza, provenienza e data. Da lì un PNG
diventa il tileset della scena con un clic; si può anche importare un PNG scaricato a
mano.

Non tutti i siti permettono la ricerca da dentro un programma. La tabella riporta la
verifica fatta sui termini d'uso:

| Fonte | Ricerca dentro l'app | Download automatico |
| --- | --- | --- |
| GitHub (API ufficiale) | sì | sì, ma solo se il repository dichiara una licenza |
| Registro ufficiale di GB Studio | sì | sì, ma solo per le licenze libere |
| OpenGameArt | no, non ha API e lo scraping può far bloccare l'IP | no, si apre il browser |
| itch.io | no, i termini vietano la raccolta automatica | no, si apre il browser |
| Kenney | no, nessuna API e `robots.txt` vieta le cartelle di download | no, si apre il browser |

Per questo l'app non scarica niente da quei tre siti: mostra un pulsante che li apre nel
browser. Kenney resta la fonte più comoda da usare a mano, perché è tutta CC0.

Le richieste di rete partono solo quando premi Cerca, e solo verso
`plugins.gbstudio.dev`, `api.github.com` e `raw.githubusercontent.com`. GitHub senza
account concede 60 richieste all'ora: esaurite, l'app lo segnala invece di mostrare un
errore di rete.

### Esportare in GB Studio

1. Nel riquadro GB Studio premi **Collega progetto GB Studio** e scegli il file
   `.gbsproj` dentro la cartella del gioco. Il collegamento resta memorizzato anche dopo
   aver chiuso l'app.
2. Scrivi il nome dello sfondo (lettere, numeri e trattini) e premi **Esporta nello
   sfondo**.

Prima di scrivere, l'app controlla le regole di GB Studio e, se qualcosa non va, spiega
cosa sistemare:

| Controllo | Limite |
| --- | --- |
| Misure | multiple di 8 pixel |
| Dimensione minima | 160x144 pixel, una schermata |
| Lato massimo | 2040 pixel |
| Superficie massima | 1.048.320 pixel |
| Colori | solo i quattro ufficiali |
| Tile diversi | 192 in modalità monocromatica, 384 a colori |

Se lo sfondo esiste già, l'app chiede prima di sostituirlo. Il risultato è questo:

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

I nomi dentro il JSON restano in italiano: è un formato di dati e non cambia con la
lingua dell'interfaccia.

### Colori e tavolozze

Il Game Boy Color non ha una tavolozza unica. GB Studio controlla due regole:

| Regola | Limite |
| --- | --- |
| Colori dentro un tile da 8x8 | 4 |
| Tavolozze diverse in una scena | 8 |

Una **tavolozza** è un gruppo di quattro colori, dal più scuro al più chiaro. Disegnando
il prato con la tavolozza del prato e l'acqua con quella del mare, la stessa scena ha
verde e azzurro insieme.

L'app porta 21 tavolozze pronte: prato, mare, pietra, tegole, bosco, roccia, vetro,
campagna, grotta, sabbia, neve, asfalto, insegne, legno, mobili, ceramica, più cinque per
sprite e tile (GB Studio verde, Game Boy grigio, notte, tramonto, fuoco).

- il kit assegna la tavolozza a ogni categoria e la cambia per i tile che stanno male
  nella scala dei vicini: l'asfalto in mezzo al prato, la neve in montagna, le campane
  della differenziata;
- il pannello **Tavolozze della scena** mostra quante tavolozze sta usando il disegno e
  quanti colori sono in tutto, con i campioni in fila;
- in modalità Asset il menu **Tavolozza** cambia i quattro colori con cui disegni, e il
  disegno si ricolora subito;
- un tileset importato non viene più forzato sui quattro verdi: i colori restano, e solo
  i tile che sforano i quattro colori vengono ridotti (l'app dice quanti);
- prima di esportare, le due regole vengono controllate e, se qualcosa non va, il
  messaggio dice quanti tile o quante tavolozze sono di troppo.

I quattro verdi di GB Studio (`#071821`, `#306850`, `#86c06c`, `#e0f8cf`) restano la
tavolozza predefinita e si possono sempre scegliere: vanno bene per uno stile
monocromatico, ma non sono un obbligo.

Gli sfondi per GB Studio escono con colori pieni e senza trasparenza. La trasparenza serve
agli **sprite**: i PNG salvati dall'editor di asset possono avere pixel vuoti, e restano
vuoti anche nel file.

## Esempi inclusi

In `esempi/` ci sono sprite 16 x 16 disegnati a mano con la modalità Asset, con lo sfondo
trasparente:

- `esempi/zombino/`: quattro sprite in quattro direzioni (davanti, dietro, sinistra,
  destra);
- `esempi/testa-di-vasone/`: uno sprite singolo, la testa sorridente che fa da mascotte e
  da icona dell'app (`docs/logo.png` è la stessa immagine ingrandita).

Autore toctocduck, licenza MIT come il resto del progetto: si possono copiare, modificare
e usare anche in un gioco commerciale.

Ogni cartella di sprite contiene il PNG e la scheda con autore e licenza, quindi basta
copiarla dentro `~/.config/Top-Down Scene Maker/libreria/` per ritrovarla nell'app. Le
anteprime ingrandite sono negli `anteprima.png` delle due cartelle; `esempi/LEGGIMI.md`
riporta i dettagli.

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
| F1 | finestra delle informazioni |

## Dove finiscono i dati

Tutto in `~/.config/Top-Down Scene Maker/`:

```
~/.config/Top-Down Scene Maker/
├── progetto.json      il lavoro in corso, salvato automaticamente
├── timbri.json        i timbri
├── libreria/          gli asset aggiunti, uno per cartella con la sua scheda
└── edifici/           gli edifici pronti, uno per cartella
```

Per il backup basta copiare quella cartella; per ripartire da zero si cancella, dopo aver
salvato quello che serve.

## Com'è fatto il codice

Electron con TypeScript. Quattro cartelle. Il codice, i nomi di funzioni e variabili e i
commenti sono **scritti in italiano**: è un progetto personale, non una libreria da
riusare altrove, e chi lo legge deve trovarsi le stesse parole dell'interfaccia.

```
src/
├── shared/      calcoli puri, senza finestre: coperti dalle prove
├── main/        disco e finestre: file, dialoghi di sistema
├── preload/     ponte fra interfaccia e disco
└── renderer/    interfaccia: index.html, src/*.ts, stile.css
```

I file che si toccano più spesso:

| Cosa vuoi cambiare | File |
| --- | --- |
| le tavolozze dei colori | `src/shared/tavolozze.ts` |
| i quattro verdi di GB Studio | `src/shared/palette.ts` |
| i tile del kit | `src/shared/kit-base.ts` |
| le regole del disegno a pixel | `src/shared/pixel.ts` |
| l'editor degli asset | `src/renderer/src/disegno.ts` |
| gli edifici pronti | `src/shared/edificio.ts` |
| il catalogo degli asset pronti | `src/shared/asset-pronti.ts` |
| i timbri | `src/shared/timbri.ts` |
| i tile di esempio | `src/renderer/src/tileset-esempio.ts` |
| la forza del magnete | `SOGLIA_AGGANCIO` in `src/renderer/src/tela.ts` |
| i controlli prima dell'esportazione | `src/shared/validate.ts` |
| i link della ricerca asset | `LINK_CURATI` in `src/shared/asset.ts` |
| le traduzioni inglesi | `src/shared/testi-en.ts` |
| l'aspetto | `src/renderer/src/stile.css` |

Modifiche tipiche:

**Aggiungere un tile al kit.** In `src/shared/kit-base.ts` copia un blocco esistente e
cambia i numeri: ogni tile è fatto di otto righe da otto cifre, dove 0 è il colore più
scuro e 3 il più chiaro.

**Aggiungere un pulsante.** In `src/renderer/index.html` aggiungi il pulsante con un `id`,
poi in `src/renderer/src/avvio.ts` scrivi
`elemento('id').addEventListener('click', ...)` e chiama la funzione che serve.

**Aggiungere una traduzione.** In `src/shared/testi-en.ts` scrivi la frase italiana come
chiave e quella inglese come valore. Gli elementi di `index.html` marcati con `data-i18n`,
`data-i18n-title`, `data-i18n-aria` o `data-i18n-value` la prendono da soli.

**Cambiare l'aspetto.** Tutto in `src/renderer/src/stile.css`; in cima ci sono le variabili
dei colori.

Dopo ogni modifica:

```bash
npm run typecheck
npm test
npm run test:e2e
```

## Prove automatiche

Due giri di prove, eseguiti prima di ogni commit.

`npm test` esegue 129 controlli sui calcoli, senza aprire finestre: tavolozze (quattro
colori, nomi tradotti, raggruppamento, riduzione dei tile troppo ricchi), scena, copia e
incolla, agganci magnetici, regole di GB Studio, annulla e
ripeti, nomi dei file, licenze, lettura delle risposte di GitHub e del registro di GB
Studio, regole del disegno a pixel (secchia, specchio, contorno, ridimensionamento,
ritaglio), trasparenza (buchi, specchio, contorno, PNG con alfa zero), timbri, catalogo
degli asset pronti (misure, caselle vuote, tile che esistono davvero nel kit), lingua
(scelta dal sistema, segnaposto, tabella delle traduzioni) e schede degli sprite di
esempio, con il PNG che devono aprire.

`npm run test:e2e` esegue 167 controlli sull'app vera: la apre con il ponte di debug di
Electron e la comanda come farebbe una persona. Clic, trascinamenti, rotellina, tasti; poi
controlla lo stato interno, i file scritti sul disco e in qualche caso i pixel dello
schermo (per esempio che la linea di aggancio sia magenta). Gli screenshot
finiscono in `/tmp/scena-gbc-prove`. Serve un display: su una macchina senza schermo va
lanciato con `DISPLAY=:0` o dentro xvfb.

Cosa coprono: disegno e strumenti, kit, modalità Asset con salvataggio nella libreria,
edifici posati sulla mappa col clic, con i file su disco e il passaggio da un piano
all'altro, catalogo degli asset (dieci ambienti, anteprime, panchina e divano posati sulla
mappa), kit che si sommano senza toccare il disegno, import di un tileset con la conferma
prima di sostituire il pannello, timbri con miniatura,
trasparenza con il PNG a buchi verificato sul disco, esportazione su un progetto GB Studio
finto con la struttura vera (PNG controllato con ImageMagick, JSON con le posizioni),
download di un asset da GitHub con la sua scheda di licenza, rifiuto degli indirizzi fuori
dall'elenco permesso, finestra delle informazioni e passaggio dell'interfaccia da italiano
a inglese e ritorno.

## Cosa è provato e cosa no

Provato con le prove automatiche e a mano:

- i giri di prove qui sopra, su Debian 13 con Cinnamon e X11;
- la costruzione dei pacchetti `.deb` e AppImage con `npm run dist`;
- l'apertura dell'app compilata e il salvataggio automatico;
- la lingua: le prove sull'app vera partono in italiano, passano all'inglese e tornano
  indietro controllando pulsanti, pannelli, menu dei kit e suggerimenti; l'avvio in
  inglese è stato provato a mano con `--lang=en-US`;
- la finestra delle informazioni: si apre col **?**, mostra versione e architettura e si
  chiude con Esc;
- il trasparente: le prove contano i buchi nel disegno e verificano che il PNG salvato
  abbia l'alfa minima a zero; gli sprite di esempio sono stati controllati anche
  ingranditi.

Non provato, o provato solo in parte:

- **GB Studio vero.** L'esportazione è provata su una cartella che imita un progetto GB
  Studio (`.gbsproj` compreso), non su un progetto creato da GB Studio, e non è mai stata
  compilata in una ROM. La prima verifica da fare è aprire l'app su un progetto reale,
  esportare uno sfondo e controllare che GB Studio lo mostri e che il gioco compili.
- **Wayland.** Solo X11. Spazio più trascinamento e il trascinamento delle guide
  potrebbero comportarsi diversamente.
- **Scene molto grandi.** I limiti (2040 px per lato, 1.048.320 px di superficie) sono
  coperti dalle prove, ma non è stata disegnata a mano una mappa da un milione di pixel
  per vedere come si comporta lo zoom.
- **Sprite con trasparenza dentro GB Studio.** Il PNG ha l'alfa corretto, verificato sul
  file; uno sprite non è stato importato in un progetto GB Studio reale per vedere come
  viene mostrato.
- **Resa sul Game Boy.** Le regole di colore (quattro per tile, otto tavolozze per scena)
  sono verificate pixel per pixel nei file esportati; la resa su una console vera o su un
  emulatore non è stata controllata.
- **Il pacchetto `.deb`** è stato costruito e ispezionato, non installato su un sistema
  pulito. L'AppImage è stata aperta.
- **Il registro dei pacchetti di GB Studio** viene letto e mostrato; non sono stati
  scaricati tutti i pacchetti, solo alcuni.
- **Tastiere non italiane.** Le scorciatoie seguono il tasto premuto, non la posizione
  sulla tastiera fisica, quindi con altri layout dovrebbero funzionare, ma non sono state
  provate.
- **Sistemi diversi da Linux x86_64.** Non ci sono build per ARM, 32 bit, macOS o Windows.
- **Traduzioni inglesi.** Sono complete e le prove verificano che i segnaposto combacino,
  ma non c'è un revisore di madrelingua: qualche frase può risultare rigida.

## Sviluppo con assistenza AI

Il programma è stato sviluppato in collaborazione con un agente AI.

- L'agente è **Mistral Vibe**, il programma da terminale di Mistral AI: legge il
  progetto, scrive il codice, esegue le prove e costruisce i pacchetti.
- Il modello che ha scritto il codice è `deepseek-v4-1-flash-1017`. Vibe permette di
  scegliere fra modelli diversi, quindi sessioni future possono usare un altro.
- Le decisioni restano di una persona: cosa deve fare il programma, come deve apparire,
  quali priorità ha, cosa viene pubblicato. Codice e prove sono scritti dall'agente su
  richiesta, con l'autore che prova l'app a ogni fase e indica cosa correggere.
- Le prove automatiche sono scritte dallo stesso agente che scrive il codice: servono a
  non rompere ciò che funzionava, non sono una verifica indipendente.
- L'app non invia nulla a un modello AI durante l'uso: funziona in locale. Le uniche
  connessioni di rete sono quelle della ricerca di asset, verso i siti selezionati.
- La traduzione inglese è completa e verificata dalle prove, ma non ha un revisore
  madrelingua.

## Licenza

MIT, vedi `LICENSE`. Copyright (c) 2026 toctocduck.

Il programma è fornito così com'è, senza garanzie di alcun tipo. Il supporto non è
compreso: le segnalazioni sono benvenute, ma non c'è impegno a intervenire. La licenza
permette fork e sviluppo autonomo.
