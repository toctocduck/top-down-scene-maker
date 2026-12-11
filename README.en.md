# Top-Down Scene Maker

[Italiano](README.md) · **English**

A tile map editor for Game Boy Color, made for people working with GB Studio.

GB Studio has no background editor: a scene is drawn on top of a 160x144 PNG that uses
four colors only. This program draws that PNG, keeps actors, triggers and exits in
order, and saves it straight into the `assets/backgrounds` folder of a GB Studio
project.

Beyond drawing there are three things you would normally do by hand:

- a kit of 232 ready tiles (roads, roofs, shops, sea, woods, mountains, caves, beach,
  snow, interiors, furniture, kitchen), all in the four official colors;
- a building generator: pick floors, lift, stairs and roof and you get the facade plus
  one scene per floor, linked to each other;
- stamps, that is pieces of scene saved with a name and placed again with one click.

The interface is in Italian and English: at startup the app reads the system language,
speaks Italian if the system is in Italian and English in every other case. It runs on
Linux.

Current version: 0.3.0. The Italian version of this file is [README.md](README.md).

## Contents

- [Install](#install)
- [Build from source](#build-from-source)
- [First run](#first-run)
- [Language](#language)
- [The features, one by one](#the-features-one-by-one)
  - [Drawing](#drawing)
  - [The tile kit](#the-tile-kit)
  - [Asset mode](#asset-mode)
  - [Ready-made buildings](#ready-made-buildings)
  - [Stamps](#stamps)
  - [Free asset search](#free-asset-search)
  - [Export to GB Studio](#export-to-gb-studio)
  - [The four colors](#the-four-colors)
- [Included examples](#included-examples)
- [Keyboard shortcuts](#keyboard-shortcuts)
- [Where the data lives](#where-the-data-lives)
- [How the code is organised](#how-the-code-is-organised)
- [Automated tests](#automated-tests)
- [What is tested and what is not](#what-is-tested-and-what-is-not)
- [How it was written (AI assistance)](#how-it-was-written-ai-assistance)
- [License](#license)

## Install

The ready-made packages are on the releases page:
<https://github.com/toctocduck/top-down-scene-maker/releases>

The packages are for **64-bit Linux (x86_64 / amd64)**. There are no builds for other
architectures (ARM, 32-bit) or for macOS and Windows.

| File | What it is for |
| --- | --- |
| `Top-Down-Scene-Maker-0.3.0-x86_64.AppImage` | nothing to install: make it executable (`chmod +x`) and open it |
| `scena-gbc_0.3.0_amd64.deb` | `sudo apt install ./scena-gbc_0.3.0_amd64.deb` |

The `.deb` is called `scena-gbc` because that is the technical name of the project, the
one that also decides the data folder. In the applications menu it shows up as
Top-Down Scene Maker anyway.

The two files are not in the repository: they are too big for git. They are attached to
the release, as usual for compiled binaries.

## Build from source

You need Node.js 20 or newer (Node 22 was used here). Electron comes with the
dependencies, it does not have to be installed separately.

```bash
npm ci
npm start          # build and open the app
npm run dev        # same, but rebuilds while you edit the code
```

If you prefer a single command that does everything:

```bash
./avvia.sh
```

To build the `.deb` and AppImage packages:

```bash
./crea-installer.sh
# or
npm run dist
```

The result lands in `dist/`. Those are the same two files attached to the release.

The app icon (`build/icon.png`) is not in the repository because it is a generated
image: `npm run icone` recreates it, using ImageMagick. Without ImageMagick the package
still builds and takes Electron's default icon. The recipe lives in
`scripts/crea-icona.sh`, about ten lines of `convert`.

## First run

1. Open the app. The starting scene is 20x18 tiles, that is one Game Boy screen.
2. In the left panel, under Tileset, open the **Kit** menu and pick a category (for
   example Ground and roads). The tiles appear in the box and you use them with the
   brush.
3. Draw. The wheel zooms, Space plus drag moves the view, Ctrl+Z goes back.
4. In the GB Studio panel press **Link GB Studio project** and choose the `.gbsproj`
   file of your game.
5. Write the background name and press **Export to background**.
6. Reopen the project in GB Studio: backgrounds are read from the
   `assets/backgrounds` folder, so if GB Studio was already open, close and reopen it.

## Language

The app speaks Italian and English and picks by itself: if the system language is
Italian it uses Italian, in every other case English. The choice is made at startup and
covers the whole interface: buttons, panels, messages, error windows and menus.

The **?** button in the top right corner (or F1) opens the about window: version,
system, engine, system language, license and the links to the project.

Translations live in `src/shared/testi-en.ts`: each entry is the Italian sentence used
as the key, with the English one next to it. If a translation is missing the Italian
stays, so you never see empty labels. Adding one means writing the Italian sentence and
the English one; a test checks that the `{nome}` placeholders match on both sides.

## The features, one by one

### Drawing

The grid is made of 8x8 pixel tiles. Scene size is set in the box at the top: columns
and rows in tiles, with the pixel size shown next to it. The dashed lines every 160x144
pixels mark where one screen ends and the next begins, useful when the map is bigger
than the Game Boy screen.

The tools are brush, eraser, fill, rectangular select and objects. With the select tool
you copy and paste (Ctrl+C and Ctrl+V) and Delete empties the chosen area. The right
mouse button erases on the fly without changing tool, Alt plus click picks the tile
under the pointer.

With Shift plus click on the tile box you pick two or more tiles: the **Mixed** brush
alternates them while you drag, so grass does not come out all the same. The Mixed
button turns the effect on and off.

The rulers at the top and on the left measure in tiles. Guides are dragged out of them,
like in Photoshop: drag to move, drag back onto the ruler to remove. The Remove all
guides button clears them in one go.

The object layer places actors, triggers and exits: choose the type, the size in tiles,
and click the scene. Objects are dragged and resized from the handle in the bottom
right. While dragging, the object snaps to edges and centers of the other objects, to
guides, to the scene borders and to the 8 pixel grid, and a magenta line appears where
it snapped. Snap and 8px grid turn on with one click or with M and G.

Undo and redo (Ctrl+Z, Ctrl+Y) have no practical step limit. Saving is automatic: half
a second after the last change the project is already on disk. Open and Save are only
needed if you want to keep several projects apart.

### The tile kit

232 tiles split into sixteen categories, loaded from the Kit menu in the Tileset panel.

| Category | What is in it |
| --- | --- |
| Ground and roads | grass, flowered lawn, dirt, path, sand, gravel, asphalt, sidewalk, snow, mud |
| Sea and coast | sea in four variants, deep sea, shores, foam, rocks, puddles |
| Walls and facades | plaster, bricks, stone, windows (with curtains too), doors, shop windows, shutters, cornice, baseboard |
| Roofs and chimneys | four kinds of tiles, ridge, gutter, corners, slate, chimney, dormer |
| Woods and plants | trees, pines, bushes, flowers, rocks, logs, stumps, mushrooms, reeds, moss |
| Mountain | light and dark rocks, snow, scree, crevasse |
| Blocks and modern city | panel facades, glass walls, balconies, ribbon windows, parapets, antennas, air conditioners, neon signs, glass doors, steps, grates, pillars |
| Village and country houses | half-timbered walls, thatched roofs, beams, barn doors, shutters, wells, fences, barrels, wheels, bell towers, stone walls |
| Cave and underground | rocks, floors, stalactites and stalagmites, crystals, glowing mushrooms, underground water, skulls, torches, stone doors and stairs, pillars |
| Beach and tropics | sand in three kinds, waves, shores, parasols, deck chairs, palms, piers, boats, lifebuoys, sand castles |
| Snow and ice | snow cover, footprints, ice (cracked too), snowy pines and rocks, snowmen, icicles, igloo, sleds |
| Town and street furniture | four recycling bins, litter bin, benches, street lamps, traffic light, sign, fountain, mailbox, fire hydrant, puddles, manhole |
| Shops and signs | shop signs, striped awnings, shop doors and windows, vending machine, clock |
| Interiors: floors and walls | wooden floors, tiles (checkered too), inner walls, wallpaper, inner door, staircase |
| Interiors: furniture | full bed, tables, chairs, wardrobes, three-piece sofa, rugs, shelf, fireplace |
| Interiors: kitchen and bathroom | kitchen counter, fridge, sink, stove, toilet, bathtub, shower, lamps, pictures |

The tiles are drawn inside the app, in `src/shared/kit-base.ts`: nothing to download and
no license doubts, they are covered by the MIT license like the rest. Every tile is a
row of eight numbers from 0 to 3, so you can fix them by hand or redraw them in Asset
mode.

### Asset mode

At the top, next to the brand, there are two buttons: **Scene** and **Asset**. In Asset
mode the app becomes a small pixel editor for sprites, objects, tiles and small
backgrounds:

- the four Game Boy colors with brush, eraser, fill and color picker, plus
  **transparent** (the fifth swatch, the checkerboard one) to leave holes;
- sizes from 1 to 128 pixels per side, with **Apply size** that keeps what you already
  drew;
- **Mirror**, **Invert**, **Outline** (adds a dark border around the shape), **Clear**,
  **Undo** and **Redo**;
- **Transparent background** punches out the background without touching the drawing:
  the shape stays, the rest becomes a hole. That is what sprites need, since on Game Boy
  they have a transparent border;
- lines every 8 pixels, which are the edges of the Game Boy tiles;
- **Save to library** puts the drawing in your library with its card;
- **Use as tileset** loads it straight as the scene tileset (the size must be a
  multiple of 8);
- **Export PNG** saves the file wherever you want.

The holes really end up in the PNG (the tests check the saved file). If you then use the
drawing as a scene tileset, the app fills the holes with the lightest color and tells
you: a background cannot have transparency.

### Ready-made buildings

In the **Ready-made buildings** panel there is the **Create a building** button. The
form asks for name, style (modern block, country house, shop), number of floors (1 to
6), facade width in tiles (4 to 10) and three checkboxes: stairs, lift, roof access.
The summary updates while you choose.

On confirm the app prepares the tileset with the right pieces, draws the facade in the
scene resting at the bottom center, puts the "Enter ..." exit on the door and creates
one scene per floor with walls, floor, entrance door, the stairs (up and down), the lift
if you asked for it, plus the roof with its parapet.

The panel then shows the buttons **Outside (facade)**, **Ground floor**, **Floor 1** and
so on up to the **Roof**: one click opens that scene in the editor with its tileset, and
from there you export it to GB Studio like any other. The outside scene is always kept,
so you go back with one click.

Building folders live in the app data folder (`edifici/<nome>/`) and are normal
projects, one per scene.

### Stamps

A stamp is a piece of scene you want to reuse: a house, a tree, a stretch of wall, a
fence.

1. Take the **Select** tool and drag a rectangle on the scene.
2. Write a name in the field and press **Save selection as stamp**.
3. The card appears in the list with its thumbnail and size, for example
   `3 x 2 tiles, 4 filled`.
4. **Use** attaches the stamp to the mouse: click where you want it and it lands.
5. The x on the card removes it from the list.

A name already in use replaces the old stamp, so the list does not fill with
duplicates. The thumbnail is a snapshot taken when you save, so the card shows the right
piece even if you change the tileset later.

### Free asset search

In the left panel there is **Search free assets**. The window has two tabs.

**Search** puts together three groups of results: the places to look (OpenGameArt,
itch.io, Kenney, GB Studio Community Assets, Lospec) which open in the browser already
set to the Game Boy search; the official GB Studio packages taken from the official
registry with preview, author and license; GitHub repositories searched with the
official API, with the license in plain sight and a browser for the images.

**My library** lists what you added. Every asset has its folder with a `scheda.json`
file next to it saying author, license, source and date. From there a PNG becomes the
scene tileset with one click, and you can also import a PNG you downloaded yourself.

Not every site can be searched from inside a program. This is what I checked by reading
their terms:

| Source | Search inside the app | Automatic download |
| --- | --- | --- |
| GitHub (official API) | yes | yes, but only if the repository declares a license |
| Official GB Studio registry | yes | yes, but only for free licenses |
| OpenGameArt | no, it has no API and scraping can get your IP blocked | no, it opens the browser |
| itch.io | no, the terms forbid automated collection | no, it opens the browser |
| Kenney | no, no API and `robots.txt` forbids the download folders | no, it opens the browser |

That is why the app never downloads anything from those three sites: it shows a button
that opens the browser. Kenney is still the easiest source to use by hand, because it is
all CC0.

Network requests start only when you press Search, and only towards
`plugins.gbstudio.dev`, `api.github.com` and `raw.githubusercontent.com`. Without an
account GitHub allows 60 requests per hour: once they are gone the app says so in plain
words instead of throwing a network error.

### Export to GB Studio

1. In the GB Studio box press **Link GB Studio project** and choose the `.gbsproj` file
   inside the game folder. The link is remembered after closing the app.
2. Write the background name (letters, numbers and dashes) and press
   **Export to background**.

Before writing, the app checks GB Studio rules and explains in plain words what to fix:

| Check | Limit |
| --- | --- |
| Size | multiples of 8 pixels |
| Minimum size | 160x144 pixels, one screen |
| Maximum side | 2040 pixels |
| Maximum area | 1,048,320 pixels |
| Colors | only the four official ones |
| Different tiles | 192 in monochrome mode, 384 in color |

If the background already exists the app asks before replacing it. The result is this:

```
<game folder>/
├── <name>.gbsproj
└── assets/backgrounds/
    ├── <name>.png                the background for GB Studio
    └── <name>.scena-gbc.json     actors, triggers and exits in tile coordinates
```

The JSON does not bother GB Studio, which only reads PNGs, and is there to recheck the
positions or reuse them in a script:

```json
{
  "formato": "scena-gbc-oggetti",
  "oggetti": [
    { "nome": "Attore 1", "tipo": "attore", "x": 7, "y": 6, "larghezza": 2, "altezza": 2 }
  ]
}
```

The object names in that file stay in Italian on purpose: it is a data format, so the
names do not change with the interface language.

### The four colors

| Color | Code |
| --- | --- |
| darkest | `#071821` |
| dark | `#306850` |
| light | `#86c06c` |
| lightest | `#e0f8cf` |

Every time an image comes in, an imported tileset or a downloaded asset, the pixels are
brought back to the nearest official color. You cannot export something out of spec.

Backgrounds for GB Studio always come out in four solid colors, with no transparency.
Transparency is for **sprites**: PNGs saved from the asset editor can have empty pixels,
and those stay empty in the file.

## Included examples

In `esempi/zombino/` there are four 16x16 sprites (front, back, left, right), drawn by
hand in Asset mode with a transparent background. They are by toctocduck, MIT license
like the rest of the project: you can copy them, change them, put them in a commercial
game.

To have them in the app library, copy the four folders into
`~/.config/Top-Down Scene Maker/libreria/`: each one already has the PNG and its card
with author and license. `esempi/zombino/anteprima.png` shows them enlarged and
`esempi/zombino/LEGGIMI.md` explains everything.

## Keyboard shortcuts

| Key | What it does |
| --- | --- |
| P, E, F, S, O | brush, eraser, fill, select, objects |
| M, G | snapping, 8 pixel grid |
| 1 - 9 | picks tile number N (with Shift it adds it) |
| `[` and `]` | rotate the tile list |
| Alt + click | picks the tile under the pointer |
| right button | erases |
| Ctrl+Z, Ctrl+Y | undo, redo |
| Ctrl+C, Ctrl+V | copy, paste |
| Ctrl+0 | fit the scene to the window |
| Ctrl++ and Ctrl+- | zoom in and out |
| Space + drag | moves the view |
| wheel | zoom at the pointer |
| Delete | empties the selection or deletes the chosen object |
| Esc | cancels the paste or the selection |
| Ctrl+S, Ctrl+O | save, open |
| F1 | about window |

## Where the data lives

Everything in `~/.config/Top-Down Scene Maker/`:

```
~/.config/Top-Down Scene Maker/
├── progetto.json      the work in progress, saved by itself
├── timbri.json        the stamps
├── libreria/          the added assets, one folder each with its card
└── edifici/           the ready-made buildings, one folder each
```

To back up, copy that folder. To start from scratch, delete it, but save what you need
first.

The automated tests use a temporary folder: they never touch your files.

## How the code is organised

Electron with TypeScript. Three parts, each with its comments in Italian:

```
src/
├── shared/      pure calculations, no windows: the tests cover them
├── main/        the part that touches the disk: windows, files, system dialogs
├── preload/     the safety bridge between interface and disk
└── renderer/    what you see: index.html, src/*.ts, stile.css
```

The files you touch most often:

| What you want to change | File |
| --- | --- |
| the palette colors | `src/shared/palette.ts` |
| the kit tiles | `src/shared/kit-base.ts` |
| the pixel drawing rules | `src/shared/pixel.ts` |
| the asset editor | `src/renderer/src/disegno.ts` |
| the ready-made buildings | `src/shared/edificio.ts` |
| the stamps | `src/shared/timbri.ts` |
| the sample tiles | `src/renderer/src/tileset-esempio.ts` |
| how hard snapping pulls | `SOGLIA_AGGANCIO` in `src/renderer/src/tela.ts` |
| the export checks | `src/shared/validate.ts` |
| the asset search links | `LINK_CURATI` in `src/shared/asset.ts` |
| the English translations | `src/shared/testi-en.ts` |
| the look | `src/renderer/src/stile.css` |

Three typical changes:

**Adding a tile to the kit.** Open `src/shared/kit-base.ts`, copy an existing block and
change the numbers: every tile is eight rows of eight digits, where 0 is the darkest
color and 3 the lightest.

**Adding a button.** In `src/renderer/index.html` add the button with an `id`, then in
`src/renderer/src/avvio.ts` write `elemento('id').addEventListener('click', ...)` and
call the function you need.

**Adding a translation.** In `src/shared/testi-en.ts` add the Italian sentence as the key
and the English one as the value. Marked elements in `index.html` (with `data-i18n`,
`data-i18n-title`, `data-i18n-aria` or `data-i18n-value`) pick it up automatically.

After every change:

```bash
npm run typecheck
npm test
npm run test:e2e
```

## Automated tests

There are two test rounds, both kept green before every commit.

`npm test` runs 98 checks on the calculations, without opening windows: colors and
palette reduction, scene handling, copy and paste, snapping, GB Studio rules, undo and
redo, file names, licenses, parsing GitHub and GB Studio registry responses, pixel
drawing rules (fill, mirror, outline, resize, crop), transparency (holes, mirror,
outline, PNG with zero alpha), stamps, and language (system
detection, placeholders, translation table without duplicates).

`npm run test:e2e` runs 126 checks on the real app: it opens it through Electron's debug
bridge and drives it like a person would. Clicks, drags, wheel, keys; then it checks the
internal state, the files written to disk and in some cases the screen pixels (for
example that the snapping line is really magenta). Screenshots land in
`/tmp/scena-gbc-prove`. It needs a display: on a machine without a screen run it with
`DISPLAY=:0` or inside xvfb.

What they cover, in practice: drawing and tools, the kit, asset mode with saving to the
library, buildings with files on disk and moving from one floor to another, stamps with
their thumbnail, transparency with the holed PNG checked on disk,
export to a fake GB Studio project with the real structure (PNG checked with ImageMagick,
JSON with the positions), downloading an asset from GitHub with its
license card, rejecting addresses outside the allowed list, the about window, and
switching the interface from Italian to English and back.

## What is tested and what is not

Tested, with the automated checks and by hand:

- all the test rounds above, on Debian 13 with Cinnamon and X11;
- building the `.deb` and AppImage packages with `npm run dist`;
- opening the compiled app and the autosave;
- the language: the e2e checks start in Italian, switch to English and come back,
  checking buttons, panels, kit menu and tooltips; starting in English was tried by hand
  with `--lang=en-US`;
- the about window: opens from the "?", shows version and architecture, closes with Esc;
- transparency: the tests count the holes in the drawing and check that the saved PNG
  has a minimum alpha of zero; I also looked at the example sprites enlarged.

Not tested, or only partly, worth knowing before trusting it:

- **Real GB Studio.** The export is tested against a folder that imitates a GB Studio
  project (`.gbsproj` included), not against a project created by GB Studio, and it was
  never compiled into a ROM. The first thing to do is open the app on a project of
  yours, export a background and see whether GB Studio shows it and the game builds.
- **Wayland.** Only X11. Space plus drag and dragging guides may behave differently.
- **Very large scenes.** The limits (2040 px per side, 1,048,320 px of area) are checked
  by the tests, but I never drew a million pixel map by hand to see how zoom behaves.
- **Sprites with transparency inside GB Studio.** The PNG has the right alpha, checked on
  the file; I did not import a sprite into a real GB Studio project to see how it shows
  it.
- **How it looks on a Game Boy.** The four colors are checked pixel by pixel in the
  exported files; how they look on a real console or an emulator is something I have not
  looked at.
- **The `.deb` package** was built and inspected, not installed on a clean system. The
  AppImage was opened.
- **The GB Studio package registry** is read and shown; I did not download every
  package, only a few.
- **Non-Italian keyboards.** Shortcuts follow the key you press, not the physical
  position, so other layouts should work, but they were not tried.
- **macOS and Windows.** The project is configured for Linux only.
- **English translations.** They are complete and the tests check that placeholders
  match, but there is no native speaker reviewing them: some sentences may sound stiff.
- **Other architectures.** x86_64 only: on ARM (Raspberry Pi, ARM laptops) the packages
  were neither built nor tried.

## How it was written (AI assistance)

This program was written together with an AI agent, and I say it here because it feels
more honest than keeping quiet about it.

- The agent is **Mistral Vibe**, the terminal program from Mistral AI: it reads the
  project, writes the code, runs the tests and builds the packages.
- The model configured in Vibe during development is `deepseek-v4-1-flash-1017` (you
  can read it in `~/.vibe/config.toml`, under `active_model`). Vibe lets you change
  model, so different sessions may have run on different models.
- Decisions stay with a person: what the program should do, how it should look, what
  comes first, what gets published. The code and the tests are written by the agent on
  request, with the human trying the app at every stage and saying what is wrong.
- The automated tests are written by the same agent that writes the code: they protect
  what used to work, they are not an independent check.
- The app sends nothing to an AI model while you use it: it works locally. The only
  network connections are the asset search ones, towards the sites you pick.
- The English translation is complete and checked by the tests, but no native speaker
  reviewed it.

## License

MIT, see `LICENSE`. Copyright (c) 2026 toctocduck.

The program is provided as is, with no warranty of any kind. There is no promised
support: if you find a bug open an issue and, if I can and I feel like it, I will fix
it. Anyone can fork it and carry it forward on their own, the license allows that.
