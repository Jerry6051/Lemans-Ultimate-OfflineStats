# LMU Records

[中文](README.md)

Keeps a history of every practice, qualifying and race session you drive in **Le Mans Ultimate**, and lets you browse lap times, position changes and personal bests in a web page that **works offline**: on your phone with no network, or as a single exported HTML file.

![On a phone](docs/screenshot-mobile.en.png)

> A community tool. Not affiliated with Motorsport Games or Studio 397.

## Features

- **Auto import**: watches the game's results folder and stores each session in a local SQLite database
- **Session detail**: lap times and sectors, invalid laps, pit laps, grid → finish position chart, gap to the leader, track-limit / contact / damage events involving you
- **Personal bests** per track + car, with a progress chart
- **Qualifying → race** sessions from the same lobby are linked
- **Offline**: installable PWA, data cached in the browser
- **Export**: one command builds a self-contained HTML file
- **Driver swaps**: each lap is attributed to whoever was driving
- **English / Chinese UI**: switch with the button in the top-right corner; your choice is remembered, and the first visit follows your browser language

![On a desktop](docs/screenshot-desktop.en.png)

## Quick start

Requires [Node.js](https://nodejs.org/) **22.13+** (uses the built-in `node:sqlite`, no native build).

```bash
git clone <repo-url> lmu-records
cd lmu-records
npm install
cp config.example.json config.json
```

Edit `config.json`:

- `resultsDir`: your `Le Mans Ultimate\UserData\Log\Results` folder (write `\` as `\\` in JSON)
- `playerNames`: your in-game name(s). In multiplayer results every car is marked as a player, so your name is the only way to find your car.
- `language`: language of the command-line messages, `auto` (follow the system), `en` or `zh`. The web page has its own switch.

```bash
npm start
```

Open http://localhost:3970.

## Offline use

The page stores the full dataset in IndexedDB and syncs whenever it can reach the server (on open, when the network returns, and every 30 s while open; unchanged data costs one version check).

Opening the page *without* a network needs a Service Worker, which browsers only allow on HTTPS or localhost:

1. **On the PC**: use http://localhost:3970 and install it from Chrome / Edge.
2. **On a phone**: use [Tailscale](https://tailscale.com/) for a real HTTPS certificate. Install it on both devices, enable HTTPS Certificates in the admin console, run `tailscale serve --bg 3970` on the PC, then open `https://<pc-name>.<tailnet>.ts.net` on the phone and add it to the home screen.
3. **Export**: `npm run export` writes `export/LMU-records-<date>.html` with everything inlined. Open it in any desktop or Android browser. On iPhone, the Files app preview does not run JavaScript; open it in Edge or an app like Documents instead.

## How results are parsed

LMU writes rFactor 2–style XML results. Notable quirks handled:

- Invalid laps have no time (`--.----`); the actual time and sectors are rebuilt from the `Score` stream.
- Returning to the garage (Esc, or session end) makes the game back-fill timing points at the same instant; those fake crossings are detected and ignored.
- Rebuilt times more than 20 % faster than the session's best are discarded as impossible.
- Duplicate track-limit records are de-duplicated; race lap 1 is timed from the start.

## Privacy

Multiplayer results contain other drivers' names and times (chat is not imported). The exported HTML contains everything, so think before publishing it. Nothing is uploaded anywhere.

## Development

```bash
npm test          # node:test via tsx; fixtures are real result files with anonymized names
npm run typecheck
```

All statistics are computed in the browser from one dataset (`src/dataset.ts`), so online, offline and exported modes share the same code (`public/app.js`).

UI text lives in `public/i18n.js`; command-line text in `src/i18n.ts`. When you add or change text, add the same key to both `en` and `zh`; a test checks that the two match. More languages are welcome.

## License

[MIT](LICENSE). Charts by [Chart.js](https://www.chartjs.org/) (MIT).
