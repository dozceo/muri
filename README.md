<p align="center"><img src="brand/banner.png" alt="Muri. Your desktop, as a room." width="100%"></p>

# Muri

**Your computer's desktop, as a room you can walk into.**

Muri replaces the wallpaper and icons on Windows with a 3D room. The things in it aren't decoration: each one does a job. Your open windows wait in a small card box on the bench. Each project has a mat that rolls out with its files. The clock turns into a timer. When you close Muri, your normal desktop is back exactly as it was.

It is built with [three.js](https://threejs.org) and [Electron](https://www.electronjs.org), in plain JavaScript with no build step. Change a file, reload, and you see it.

## What's in the room

![The whole room by day: a workbench under a cork board, a red card box with the open windows, shelves, a whiteboard, a plant, and a rug with the Muri logo](docs/pictures/room.jpg)

<table>
<tr>
<td width="50%"><img src="docs/pictures/windows.jpg" alt="Five open windows shown big over the bench, the front one with a yellow edge"><br><b>Your windows in one box.</b> A small card box on the bench holds every open window. Tap it, or press W, and they all come up, even 20 of them. Tap one to go to it, or its cross to close it.</td>
<td width="50%"><img src="docs/pictures/mat.jpg" alt="A mat on the bench with windows, a file, a note and a folder on it"><br><b>A mat for each project.</b> Open a drawer and the project rolls out: its windows, newest files, folder, and the line you wrote when you stopped.</td>
</tr>
<tr>
<td><img src="docs/pictures/focus.jpg" alt="The room in the dark, a yellow lamp over one card"><br><b>Focus.</b> Start the timer and the room goes dark, except a lamp over one card. The inbox gets a lid until the time is up.</td>
<td><img src="docs/pictures/letters.jpg" alt="A letter lifted out of the inbox tray"><br><b>An inbox you can see.</b> Reply, Do and Read are three piles of letters. The higher the pile, the more is waiting.</td>
</tr>
<tr>
<td><img src="docs/pictures/radio.jpg" alt="A wooden radio with a battery needle and a blue volume knob"><br><b>A radio.</b> The knob is the volume, the needle is the battery, and the aerial is up while you're online.</td>
<td><img src="docs/pictures/blueprint-bench.jpg" alt="The same bench drawn as white lines on blue"><br><b>The blueprint room.</b> The same room as white lines on blue. No textures, lights or shadows, so it is easy on the battery and runs on weak graphics.</td>
</tr>
<tr>
<td colspan="2"><img src="docs/pictures/work.jpg" alt="A sheet with every project, its next step and where it stands"><br><b>All your work on one sheet.</b> What each project is, how important it is, what's next and when it's due. Say a thing once and it lands on the right one.</td>
</tr>
</table>

### A film from one idea

![The film desk: a storyboard on the right, and a big phone with the words "One list of every order, on your phone" on the left](docs/pictures/film.jpg)

The clapperboard on the shelf opens the film desk. You give one idea. It asks a few questions, asks for the pictures it needs, and shows you a storyboard, each shot already built in 3D. After your yes it plays the film with music, and saves it as an MP4: wide, upright or square, up to 4K. The same film can be saved again for another name, with its own colours and logo. Everything is drawn and encoded on your own computer.

### Your own 3D model

Muri comes without a character. Add any `.glb` file in Settings → Look, and it lives in the room: small, floating about, coming along to where you work, carrying your letters and today's first thing, and sleeping while you focus. Tap it to visit its own rooms, where you can feed it, wash it, dress it up, and talk to it. [How it works](docs/COMPANION.md).

There is more to find:

- **Closing time.** In the evening you write one line about where you stopped. In the morning that card is standing on the bench. Tap it and the project rolls out.
- **Hold a file to look inside.** Works for pictures, PDFs, Word, Excel, CSV, code and folders. Let go and it drops back.
- **Equations by hand.** Type LaTeX on the whiteboard, or a line such as `x^2 + 1`, and it is written in marker, in the board's own handwriting. The renderer is Muri's own (`room/eqn.js`, no library), and in decks it draws equations stroke by stroke.
- **Search from anywhere.** `Ctrl+Alt+K` finds an app, a file or a project from any program. `Ctrl+Alt+N` saves a thought in two seconds.
- **A memory light.** A ring in the top bar shows how full your memory is, and what fills it. Turn on naps, and programs you haven't used for a while rest until you click them. Muri never closes anything by itself. Windows only, and off until you turn it on.
- **Three performance modes.** Full speed, Everyday and Saver. Saver rests the 3D room, moves Muri to the small graphics chip and shows the watts it saves on your laptop. A scan lists what runs, starts or drains for no reason, and changes nothing until you tap. [What each mode changes, and why](docs/MODES.md).
- **It adapts.** Today's three things come from what is due, what matters and what is moving. Now and then a letter asks one thing, with yes, no or not now. Nothing changes until you say yes.
- **A library.** Your PDF and EPUB books stand on the shelf with their own covers. Open one and turn the pages. It keeps your place and the lines you mark.
- **A sales ledger.** What you sell, the price, who it's for, how you say it, and the money that came in.
- **One brief for your AI tools.** Muri can keep a `WORK.md` in a folder you choose, and reads back what a tool finished.
- **A whiteboard** that keeps what you draw, a shelf with a lava lamp that moves to your music, and a football.
- **A check-up tag** on the cork board. Muri tests itself on your computer and writes down what works.
- **Light that follows the clock**, from morning sun to the lamp at night.

## As much as you need

The first time you open it, Muri asks one thing: **how much is on your plate?** Pick a pile, and the room shows only what helps.

![The same bench three times: almost empty, with an inbox and drawers, and with everything on it](docs/pictures/levels.jpg)

| | On the bench | Good for |
| --- | --- | --- |
| **A few things** | The clock, the lamp, your one thing for today, your windows in their box | One job at a time, or a calm start |
| **A fair amount** | Plus the inbox and three project drawers | A handful of projects |
| **A lot** | Plus work blocks, the Build, Sell, Create and Ops keys, and the blueprint crate | Many projects of different kinds |

Nothing is deleted when you go down a level, it's only put away. Change it any time in **Settings**, or search "more or fewer things".

## Install

### Windows 10 or 11

You need [Node.js](https://nodejs.org) 20 or newer.

1. Download this repository (**Code**, then **Download ZIP**) and unzip it, or clone it.
2. Double-click `START-ROOM.bat`. The first start downloads Electron, which takes about two minutes.
3. Press `Win+D`. That's your desktop now.

To go back to the normal desktop, right-click the Muri icon near the clock and choose **Quit**. To remove it for good, also turn off **Start with Windows** in that menu, then delete the folder and `%APPDATA%\Muri`.

### Linux (a trial)

On Ubuntu or Debian, `sudo sh linux/install.sh` adds **Muri** to the login screen, next to your normal desktop. `sudo sh linux/uninstall.sh` removes it. The window box, the volume knob and the desktop check are Windows only for now.

### In a browser

Serve the `room` folder and open it. You get the room without the parts that need your computer.

```
npx serve room
```

## Keys

| Key | What it does |
| --- | --- |
| `Ctrl+Alt+Space` | Show the room, and press again for your windows |
| `Ctrl+Alt+K` | Find an app, file or project from any program |
| `Windows` or `Copilot`, once or twice | What you choose in Settings, Windows app. Off until you do |
| `Ctrl+Alt+N` | Save a thought from any program |
| `1` to `5` | Room, shelf, wall, bench, board |
| Arrow keys or two-finger swipe | Walk along the wall, or step in and out |
| `L` | Where you left off |
| `A` | All your work |
| `D` | Your Desktop files |
| `Space` | Look inside the selected Desktop file |
| `Esc` | Step back |

You can change the three `Ctrl+Alt` keys in **Settings**.

## Make it yours

- **Projects.** The ones you see first are samples. Rename them, delete them, or search "New project". In a project, choose its folder once and tick the tools it needs. After that, **Open all** starts everything in one go.
- **Walls.** Settings, then **Look**: the words, colours and quote on the walls, the light, closing time, and the blueprint room.
- **Photos.** Drop a picture on any frame or polaroid.
- **Wood, plaster and floor.** Replace the files in `room/tex` with your own, using the same names.

## What it reads, and what leaves your computer

Muri reads the names of your files and apps (for search), the titles of your open windows and small pictures of them (for the box), your Desktop and Downloads folders, your books folder if you choose one, and the volume. To see which projects move, it counts changed files and reads commit titles in the project folders you gave it, never what is inside your files. You can turn that off in Settings, **Adapting**. Window pictures stay in memory and are gone when you quit. You can turn them off in Settings.

**Nothing is sent anywhere unless you set it up.** There is no account, no tracking and no server. These parts use the internet, and each one is off or empty until you use it:

- Looking for a new version, if the copy you use has an update address in `package.json`.
- Sync between devices, through a Supabase project of your own (`room/config.js`).
- An inbox service of your own ([docs/INBOX.md](docs/INBOX.md)).
- Asking an AI to write a whiteboard deck, the next version of one, or a storyboard, with your own Claude, Gemini or OpenRouter key. The key stays on your computer, and pictures and clips are never sent.

## How it works

```
main.cjs           the app: windows, shortcuts, tray, opening things
desk.cjs           what Muri sees of the laptop: windows, volume, check-up, previews, updates
desk-helper.ps1    puts the room inside the Windows desktop, and talks to Windows
pc.cjs, finder.cjs apps, recent files, the file index
brief.cjs          the brief for your AI tools
activity.cjs       which project folders moved
books.cjs          your books folder
preload.cjs        the only bridge between the room and the app
room/main.js       the room: scene, light, camera, clicks
room/start.js      the first question, and what each level shows
room/windows.js    your open windows and their box
room/mats.js       project mats and drawers
room/focus.js      the lamp, the card and the lid
room/closing.js    closing time and the morning card
room/letters.js    the inbox
room/radio.js      volume, battery, Wi-Fi
room/peek.js       looking inside a file
room/places.js     projects, boxes and things on the shelf
room/work.js       all your work on one sheet; saying.js understands what you say
room/adapt.js      picks for today and letters with one question
room/ledger.js     the sales ledger
room/library.js    the shelf of books; reader.js opens one
room/pet.js        your own 3D model, moving about; carry.js has the things it carries
room/filmdesk.js   the film desk; film.js writes the storyboard
room/filmset.js    builds a film in 3D; filmsound.js and filmout.js add the sound and write the MP4
room/blueprint.js  the blueprint room
room/parcel.js     updates and the check-up tag
room/pieces.js     small makers: cards, brass plates, letters, the lamp
```

**Being the desktop.** Windows keeps the desktop icons in a window called `Progman`. Muri puts its own window inside that one, so it stays when you press `Win+D` and has no taskbar button. Nothing in Windows is changed, so quitting undoes it.

**Drawing only when needed.** The room draws a frame when something moves, and stops when a program covers the screen. Shadows are redrawn only when something on the bench moves. Things that never move are merged into a few big meshes when the room opens.

**The blueprint room** replaces the shader of every surface. Each pixel writes which way its surface faces and how far away it is, and one pass over that finds the edges and draws them.

### Add something of your own

Every object is a small function that returns a three.js group. To put a bell on the bench, add this near the other objects in `room/main.js`:

```js
const bell = put(mesh(new THREE.SphereGeometry(0.03, 32, 16), M.brass), BX + 0.62, Y + 0.03, BZ - 0.05);
bench.add(action(bell, 'Bell', ''));
```

Then say what a tap does, in the `click` handler in the same file:

```js
if (a === bell) return toast('Ding');
```

`BX`, `BZ` and `Y` are the middle and top of the bench, in metres. `M` holds the shared materials. In the blueprint room it is drawn as lines without any extra work.

## If something doesn't work

Double-click `CHECK-UP.bat` while Muri is running. It walks through the room, takes a picture at each stop and writes `report.json` in `%APPDATA%\Muri\check-up`. Attach the report to your issue. **Look at the pictures before you share them:** they can show your windows and file names.

If the room is stuck, `RESTART.bat` closes and opens it again.

## Where it stands

Muri is young. It has been tested on one laptop: Windows 11 with an RTX 4050, where it opens in about 4 seconds. Things to know:

- A second screen keeps the normal desktop.
- Focus holds back Muri's own messages. It can't silence other programs.
- Films are saved with the video encoder of your graphics card. Without one it still works, only slower.
- The inbox shows new downloads and your saved thoughts. For mail and messages it needs a service of your own.
- Windows may show a warning the first time, because the app isn't signed.

## Contributing

Ideas, fixes and new objects are welcome. [CONTRIBUTING.md](CONTRIBUTING.md) has the few rules. Good first things: a lamp switch, a second screen, the window box on Linux, a calendar for the wall.

## The name and the logo

*Muri* (മുറി) means "room" in Malayalam. The logo is one: somebody works at a desk on top of the "m", a plant grows out of the "u", a lamp hangs from the "r", and the "i" is a lava lamp with a football for its dot. It moves when Muri opens. Files and the few rules are in [docs/BRAND.md](docs/BRAND.md).

## Credits

Muri was created, designed and directed by [dozceo](https://github.com/dozceo).

Muri is under the [MIT licence](LICENSE). It stands on:

- [three.js](https://threejs.org), [Electron](https://www.electronjs.org), [rough.js](https://roughjs.com), [anime.js](https://animejs.com) and [mp4-muxer](https://github.com/Vanilagy/mp4-muxer) (MIT)
- [PDF.js](https://mozilla.github.io/pdf.js) (Apache 2.0)
- [Archivo Black](https://github.com/Omnibus-Type/ArchivoBlack), [Space Grotesk](https://github.com/floriankarsten/space-grotesk), [JetBrains Mono](https://github.com/JetBrains/JetBrainsMono), [Bagel Fat One](https://github.com/JAMO-TYPEFACE/BagelFat) and Patrick Hand (SIL Open Font License)
- The figure in the opening film started from a [MakeHuman](http://www.makehumancommunity.org) mesh (CC0)

The wood, plaster, cork and floor textures were made for Muri.
