# HSK Games — వైకుంఠపాళి · Vaikunthapali

The 132-square Indian game of liberation, playable in a browser with friends in other places.
Every square is a state of being. You climb to 132, pass into స్వర్గధామం, then turn around and come
back down — and you only finish by landing **exactly** on విరాట్ స్వరూపం, the Virat form at the centre.

Six languages, six cowrie shells, no dependencies, no build step. Node 18+.

## The site

```
/                 HSK Games home — the game cards, plus links to our other sites
/vaikunthapali/   the 132-square game of liberation
/chaturanga/      chaturanga, the ancestor of chess
```

## The receptionist

`public/reception.js` puts a small chat bubble in the corner of the home page. It is not an AI and
costs nothing per message: it holds the answers to the questions visitors actually ask — how to play,
which games, buying the board, parcel tracking, is it free, the languages, and what squares 26, 121
and the ending mean — in English and Telugu, plus a keyword matcher for typed questions.

Fill in `CONTACT` at the top of that file (`whatsapp`, `phone`) and the *Talk to a person* hand-over
becomes a real button. Until then it offers the email and the shop link.

If you later want it to answer anything rather than the known questions, that is where an LLM call
would go — behind the same panel, with the key on the server.

## The board header

`public/vaikunthapali/sponsor-store.svg` and `sponsor-parcel.svg` are the two sponsor tiles that sit
either side of the board title — drawn here in the site's own palette, with a shop mark and a parcel
mark. `sponsor-header-snippet.html` holds the exact markup to drop in, with utm tags on both links.

Use these rather than a crop of any printed board: a scan of someone else's banner is their artwork,
however the web address inside it is edited.

## Arriving from an invite link

`?room=ABCD` no longer drops you into a lobby that offers Create and Join as equals. The card leads
with **Join room ABCD**, the code is filled in, and one button does it. The Create panel is tucked
behind *"or start your own game"*. Both games do this.

The two placeholder strings that used to stay English — the throw button and the line under the board
— now follow the chosen language from the first paint.

## Ludo

The third game, at `/ludo/`. Two or four players in a room, or one against the computer.

- A 52-square ring, four home columns, four yards. A token's position is one number: 0 in the yard,
  1-51 on the ring, 52-57 up its own column, 57 home.
- **A six** brings a token out and earns another throw. So does **taking a token** and **coming home**.
- **Three sixes in a row** forfeits the turn. **Landing on an opponent** sends it back to its yard,
  except on the eight safe squares.
- **Home needs the exact number**; overshoot and the move is not offered.
- The computer plays greedily: take a token, else come out, else run the furthest home.

`public/ludo.js` is the engine, with the board geometry inside it so the client draws from the same
numbers the rules use. `ludoroom.js` holds the rooms on `/api/l/`. Tests: `test/ludo.test.js`
(17 checks, including 200 random games all finishing) and `test/ludo-server.test.js` (13 over HTTP).

## Take-back and captured pieces

**Undo** sits beside *Offer a draw* and appears only when it can do something:

- two humans — the player who just moved can take their own move back;
- against the computer — your move and the computer's reply are both taken back, because
  otherwise you would land straight back in the same position.

The server keeps a stack of previous positions (capped at 400) and restores one; the browser can only
ask, never rewind itself. Nothing is undone once the game is over.

**Captured pieces** sit in two trays under the board, built from the move list rather than from a
separate store: each side's taken pieces are drawn with the same piece art, and the side that is ahead
shows its material advantage as `+n`.

## Draws

A game can end level in four ways, three of them automatic:

- **Repetition** — the same position (pieces, turn, castling rights, en passant square) three times.
- **The fifty-move rule** — fifty moves by each side with no capture and no pawn move.
- **Not enough material** — king against king, or king and a single minor piece.
- **By agreement** — either side presses **Offer a draw**; the other **accepts** or **declines**.
  A move withdraws a pending offer, and the offerer cannot accept their own.

Against the computer, an offer is answered in under a second: it accepts when it is more than a
rook's worth of material behind, and declines otherwise.

## The computer opponent

Both games can be played solo. Tick **Play against the computer** when creating a room and the
second seat is taken by the computer; nobody can join that room and take its place.

- **Chaturanga** — `public/chessbot.js`: negamax with alpha-beta pruning, depth 3, material plus a
  small positional score (centre control, pawn advancement). About half a second per move, roughly
  4,000 positions examined. It plays black and answers shortly after your move.
- **Vaikunthapali** — the computer throws its own shells on its turn, and keeps throwing while a
  ladder earns it another throw.

Both bots live on the server: the browser sees the move, never the thinking, and cannot drive the
computer's seat (its token is random and unusable from outside).

## Chaturanga

The second game, at `/chaturanga/`. Two players, online rooms, the same link-and-code flow.

- **Modern rules** — ordinary chess: castling, two-square first move, en passant, the minister as a
  queen, promotion to minister, chariot, elephant or horse.
- **Ancient rules** — chaturanga: the elephant moves exactly two squares diagonally and may jump; the
  minister moves one square diagonally; soldiers take one step at a time; no castling, no en passant.
  A room chooses its rules when it is created.

`public/chess.js` is the rules engine, shared by server and browser (the browser uses it only to
highlight legal squares; the server decides every move). `chessroom.js` holds the rooms, mounted by
`server.js` on `/api/c/`. Tests: `test/chess.test.js` (11 checks, including fool's mate, pins,
castling, promotion, stalemate and 100 random games) and `test/chess-server.test.js` (13 checks over
real HTTP, including a mate played through the API).

Known gaps: no clocks, no draw by repetition or the fifty-move rule, no take-back, and the chess
interface is English and Telugu only (the other four languages fall back to English).

The home page is the brand: **HSK Games**, with Vaikunthapali as its first title and a placeholder
card for the next one. The game keeps its own name and URL, so a link to a room
(`/vaikunthapali/?room=ABCD`) still says what it is.

Under the cards, a **More from HSK** block links two sister sites, with `utm_source=hskgames` on both
so you can see in their analytics that the traffic came from here:

- **Hrudai Store — hsk2020.in** — packing materials, household goods and gadgets, Poorna Market, Vizag
- **HSK Parcel Tracker — hskparcel.in** — paste any tracking number, it detects the courier

Both also sit in the footer of the game page, small enough not to clutter the board.

## Your own board picture

The built-in first row has twelve illustrated squares, each linked to its number and translated name. To use a print of your own behind the board instead, drop a picture into `public/` and name it in `public/board-art.js`:

```js
window.BOARD_ART = {
  src: '/board-art.webp',   // your file, in public/
  opacity: 0.55,            // how strongly it shows through
  cellAlpha: 0.55           // how solid the square colours are on top
};
```

Leave `src` empty and the board is drawn as before. With a picture set, it sits **behind** the
squares and the squares become translucent, so your art shows through while every cell stays
clickable, named and correctly wired to snakes and ladders.

Formats, best first: **WebP** (photos and scans, smallest), **PNG** (line art, transparency), **SVG**
(if you have vector art — sharpest of all), **JPEG** (photos only; it smears thin text). Not BMP,
TIFF or HEIC. Use 1600–2000 px wide, under about 300 KB.

A flat photo of a board **cannot** replace the grid entirely on its own: the game has to know where
square 47 is in order to put a token there, draw the snakes and highlight a cell. Doing that means
mapping 132 pixel coordinates onto the image — possible, but it has to be done per picture, and the
text becomes unreadable on a phone. The backdrop mode above avoids all of it.

## Sound

Every effect is synthesised in the browser with the Web Audio API — there are no audio files, nothing
to download, nothing licensed, and it all works offline.

| When | Sound |
|---|---|
| You throw the shells | a rattle of shells, then one settling |
| A room set to one die | a shorter, harder rattle |
| Ladder | three rising notes |
| Snake | a falling slide |
| A throw that lands all face down | a low thud |
| Someone lands on the Virat form | a four-note chime |
| Any throw by anyone | a soft clack, so you hear the other player move |

The speaker button in the header mutes everything and remembers the choice per browser. Browsers
block audio until the first tap, so the first sound arrives with your first press of the throw
button — that is normal, not a bug. To change the sounds, edit `public/sfx.js`; the note frequencies
and volumes are all in that one file.

## Promotion and ads

**House promo — live.** A quiet strip under the board on the game page: *From Hrudai Store*, linking
to hsk2020.in with `utm_source=hskgames&utm_medium=web&utm_campaign=vaikunthapali`. It is a plain
link — no third-party script, no policy risk, works offline once cached.

**AdSense — off until you switch it on.** The slot exists under the board but nothing loads: with the
IDs empty, `public/ads.js` returns before touching the network, so there is no request to Google at
all. To turn it on:

1. Get the site approved in AdSense.
2. Edit `public/ads.js` — fill `client: 'ca-pub-…'` and `slot: '…'`.
3. Uncomment the line in `public/ads.txt` and put your `pub-…` ID there.
4. Deploy.

Three rules worth keeping, because breaking them gets accounts suspended:

- Never place an ad over the board, and never where a thumb throwing the shells would land on it.
- One unit, below the board. Nothing sticky, no interstitial on load.
- Don't add the code before approval — an empty slot looks broken, a filled one on an unapproved site
  looks like a violation.

What to expect: Indian casual display traffic pays roughly ₹20–80 per thousand impressions, so a game
session is worth a few paise. Covering even ₹650 of hosting takes on the order of ten thousand
sessions a month. The house promo will out-earn it long before AdSense does.

## Install it like an app

It is a website that installs. On Android Chrome, open it and tap **Install** in the header (or
⋮ → *Add to Home screen*): it gets an icon, its own window with no address bar, and it opens even
with no network. On iPhone, Safari → Share → *Add to Home Screen*.

- `public/manifest.webmanifest` — name, colours, standalone display, three icons
- `public/sw.js` — caches the shell (board, styles, scripts, icons) and serves the board offline.
  Rooms and throws (`/api/`) are never cached: the board works offline, a room needs the server,
  and the lobby says so in the chosen language.
- The install button appears only when the browser offers it (`beforeinstallprompt`).
- **A service worker needs HTTPS or localhost.** On a plain-http server the board still works,
  but nothing installs and nothing is cached.

When you deploy a change, bump `CACHE` in `sw.js` (`vaikunthapali-v1` → `-v2`) so installed copies
pick up the new files; old caches are deleted on activate.

## Run it

**Windows:** double-click **start.bat**. It checks for Node, starts the game and opens the browser.
**Mac:** double-click **start.command** (first time, if macOS blocks it: right-click → Open).

Or from a terminal:

```bash
node server.js            # http://localhost:3000
PORT=8080 node server.js  # another port
```

The launchers only need Node.js installed once (nodejs.org, the LTS button). There is nothing to
install for the project itself — no `npm install`, no build step.

Open the page, type a name, pick a language, **Create a room**. Share the four-letter code or the
*Copy link* button — the link carries the room (`?room=ABCD`), so a friend anywhere can join. Two to
four players; the host presses **Start the game**. Players reconnect on refresh.

## Languages

Telugu, Hindi, Tamil, Kannada, Malayalam and English, switched from the top-right menu and remembered
per browser (`?lang=ta` also works). The switch changes the square names, the board bands, the whole
interface and the journey log — not just labels.

- Telugu is the original and is written by hand.
- The other four name sets were rendered from the Telugu list **position by position** — every name
  carries its square number through translation, and the build fails if a number is missing, so the
  names cannot drift out of alignment. A few spots where the renderer slipped were corrected by hand.
- **These four name lists still want a native speaker's eye before you publish.** The positions are
  right; some of the word choices are the renderer's, not a pandit's.
- To add a language, copy a block in `public/i18n.js` (132 names in `NAMES`, the UI strings in `STR`,
  the log sentences in `LOG`) and add it to `LANGS`.
- The **About the board** card is English, with a Telugu version; it is the accuracy and sources note.

## The throw

Six cowrie shells (గవ్వలు), the way the printed rule sheet describes: each shell that lands mouth-up
is one step, so a throw is 0–6. All six face down means no step this turn. A room can be set to a
single die instead when it is created. The shells are drawn as SVG — no photographs, no borrowed art.

The server throws: `crypto.randomInt`, never the browser, so nobody can nudge the dice.

## Rules as implemented

1. Two to four players. Tokens begin in పాతాళం, below the numbered earth (position 0).
2. Ladders lift you **and earn you another throw**; if that throw climbs another ladder, you throw again.
3. A snake head swallows you to its tail, and chains resolve: 26 ద్వేషం → 3, and the small serpent at
   3 → పాతాళం. 106 అరుకాషుడు → 1. 121 అహంకారం → 99.
4. Reaching 122 puts you on the **path of merit**; from there the snakes cannot bite.
5. Passing 132 takes you into స్వర్గధామం (133) and you **turn back**. The throw now moves you down the
   board. Land exactly on 67, విరాట్ స్వరూపం, to finish. Overshoot and you bounce and pace back and
   forth until a throw lands on it.
6. No money, no stakes.

## The board, and how accurate it is

The layout follows the printed Mohan Publications Telugu పటం: 12 columns × 11 rows, 132 at the
top-left running right to 121, serpentine, 1 at the bottom-right, with the స్వర్గధామం band above and
పాతాళం below.

**Attested** on the printed rule sheet and Telugu write-ups on the tradition:

- Ladder feet at 16, 19, 30, 41, 52, 63, 65, 74, 79, 87
- 16 సుగుణం → 28 సాలోక్యం; 63 భక్తి → 83 బ్రహ్మలోకం; 65 చిత్తశుద్ధి → 105 మహాలోకం (the longest ladder)
- Snakes: 26 ద్వేషం → 3 → పాతాళం; 55 దుర్యోధనుడు → 12; 75 కర్కోటకుడు → 10; 106 అరుకాషుడు → 1;
  121 అహంకారం → 99
- Names at 1 కోతి, 28 సాలోక్యం, 83 బ్రహ్మలోకం, 99 రాక్షసుడు, 105 మహాలోకం, 107 మహర్లోకం, 115 వైకుంఠం,
  117 కైలాసం, 118 తపోలోకం, 122 పుణ్యపథం

**Editorial** — chosen here because no published sheet gives them, and every printed board differs:
the destinations of the other ladder feet, the snakes at 34, 44, 48, 53, 62, 84, 92, and most of the
square names. Square 67 as the Virat form's position is an inference from "మధ్యనున్న విరాట్ స్వరూపం",
the Virat form at the centre.

Sources: the Mohan Publications rule sheet reproduced on devullu.com; Sri Garikipati's and Telugu
Patrika's essays on the board's squares; Schmidt-Madsen's Copenhagen thesis on gyān caupaṛ for the
game's history and its 1892 London patent.

To change any of it, edit `public/board.js` — `LADDERS`, `SNAKES`, `VIRAT`, `MERIT`, and the `NAMES`
list. The server and the client both read that one file.

## Files

```
server.js              rooms, SSE, server-side throws — no dependencies
public/manifest.webmanifest  HSK Games name, colours, icons
public/home.js         home page: language switch, service worker
public/ads.js          ad slot config — empty by default, loads nothing
public/sfx.js          synthesised sound effects, no audio files
public/ads.txt         AdSense seller file (commented out until approved)
public/index.html      HSK Games home
public/sw.js           service worker: offline board, cached shell
public/icon-*.png      app icons (drawn, not photographs)
public/board.js        board data + rules engine (shared by server and browser)
public/i18n.js         six languages: square names, UI strings, log sentences
public/vaikunthapali/index.html  the game page
public/app.js          SVG board, cowrie shells, tokens, log, lobby
public/style.css       styling
test/chess.test.js      11 checks: the chess engine
test/bots.test.js        8 checks: both computer opponents
test/draws.test.js       10 checks: the draw rules
test/draws-server.test.js 10 checks: offers over HTTP
test/chess-server.test.js 13 checks: chess rooms over HTTP
test/rules.test.js     18 checks: every documented move, shells, the turn-back ending, 300 random games
test/server.test.js    15 checks: rooms, turns, auth, SSE, both throw types, a whole game over HTTP
scripts/shot.js        drives the real app in Chromium and screenshots it
scripts/chess-shot.js  the same for chaturanga
scripts/pwa-check.js   checks the manifest, the service worker and the offline board
```

```bash
npm test        # both test files
```

## Put it online

Plain Node HTTP with Server-Sent Events, so anything that runs Node works:

- **Render / Railway / Fly.io** — Web Service, start command `node server.js`, no build command,
  no environment variables. The port comes from `PORT`.
- **A small VPS** — `node server.js` behind nginx or Caddy with `proxy_buffering off;`, or a
  Cloudflare Tunnel in front of it for a domain and HTTPS.

Two limits worth knowing: rooms live in memory on one process, so a restart clears them and it will
not work behind several instances; and the free tiers of Render and Railway sleep after inactivity,
so the first visitor waits about thirty seconds.

## App or website?

Website, with the install layer above. A link opens in any messaging app with nothing to install,
updates are instant, and multiplayer needs a server either way — an app would not remove that.
Wrap this same folder in Capacitor or a Trusted Web Activity only when you want Play Store
discovery or to charge for it.

## Not done

- No chat, no spectator view, no turn timer.
- No push notifications, no app-store listing, no iOS install prompt beyond Safari's manual one.
- No persistence: a server restart drops live rooms.
- The board is 692 px wide inside a scroll container on a phone; it scrolls sideways rather than
  shrinking to unreadable type.
- The About card is not translated into the four new languages.
