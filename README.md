# AAI101 slides

Interactive web slides for AAI101. Students need no account. During class the instructor can lock the
slides so every student follows along and nobody can skip ahead.

- `index.html`: landing page listing the decks
- `<deck>/index.html`: one self-contained deck per folder
- `live.js` + `config.js` + `vendor/firebase.js`: live sync (Cloud Firestore)
- `firestore.rules`: who may read and write the sync state
- `src/`: the sources everything is built from

## One-time Firebase setup (project `neumont-slides`)

1. **Firestore**: Build → Firestore Database → Create database → Start in **production mode** → pick a
   location (e.g. `nam5`).
2. **Rules**: Firestore Database → Rules → paste `firestore.rules`, replace
   `YOUR_GOOGLE_EMAIL@example.com` with the Google account you present from, then **Publish**.
   (The email lives only in the Firebase console, so keep the placeholder in this repo.)
3. **Sign-in**: Authentication → Get started → Sign-in method → **Google** → Enable.
4. **Allowed sites**: Authentication → Settings → Authorized domains → **Add domain** →
   your GitHub Pages host, e.g. `neumont-gamedev.github.io`.

## Hosting (GitHub Pages)

Push this folder to a repo, then Settings → Pages → Deploy from branch → `main` / root.
The site is then at `https://<user>.github.io/<repo>/`.

## Teaching with it

- **Students** open the site normally. No sign-in.
- **You** open a deck with `?present` at the end of the URL, e.g. `…/ai-history/?present`, and click
  **Instructor sign-in**.
- Click **Class can roam** to switch to **Class follows you**. Students jump to your slide whenever you
  move, can scroll back to review, but can't go past you. Click again to free them.
- The lock state is remembered per deck, so late joiners land on your current slide.

If Firebase can't be reached (no internet, or opened as a local file), the slides still work. They just
aren't locked.

Free tier: Firestore's Spark plan allows 50,000 reads and 20,000 writes per day. Each slide change
costs one read per connected student, so a class of 30 uses roughly 1,000–2,000 reads per session.

## Editing and adding decks

Edit the sources in `src/`, then run:

```
python src/build.py
```

To add a deck, put its source in `src/decks/<slug>/`, add a builder function and a line to `DECKS`
in `src/build.py`, and rebuild. Each deck's `<slug>` is also its key in Firestore, so decks never
interfere with each other.

`src/library/` holds slides saved for future decks (e.g. the activation-functions graph), with notes
on how to drop them in. The build ignores it.

To update the bundled Firebase SDK: `cd src && npm install && npm run vendor`.

## Cardboard Automata guide

`cardboard-automata/` is a scrolling field guide (not a slide deck) for the hands-on automaton build:
ten chapters with interactive mechanism simulations, exploded diagrams, parts lists, cutout templates
and a design challenge. Sources: `src/decks/cardboard-automata/` (`shell.html` = content and styles,
`app.js` = mechanism geometry, viewer, diagrams and navigation, `img/` = photos with credits in
chapter 10). It is listed in `GUIDES` in `src/build.py`, so it is built with the decks but has no
live sync.

- **Run locally:** `python src/build.py`, then `node src/serve.js .` and open
  `http://localhost:8765/cardboard-automata/` (chapters are `#intro`, `#base`, `#cams`, `#cranks`,
  `#levers`, `#pulleys`, `#gears`, `#timing`, `#challenge`, `#troubleshoot`).
- **Offline copy:** `py -I src/standalone.py src cardboard-automata "../AAI101 - Cardboard Automata Guide.html"`
  (one file, images inlined).
- **Deploy:** it ships with the rest of the site: commit and push to `main`, and GitHub Pages serves it
  at `…/aai101-slides/cardboard-automata/`.
- **Check the mechanisms:** in the browser console run `AutomataCheck()`. It turns every mechanism
  through 360° at its parameter extremes and reports the worst error (rod length, follower contact,
  belt tangents, gear-tooth overlap); every value should be 0 or close to it.
- **3D views (three.js):** the base chapter and every mechanism chapter (cams, cranks, levers, pulleys, gears, timing) have a
  3D assembly (`data-a3d="…"`, one spec per mechanism in `A3D` in `app.js`, built from the shared
  `B3` helpers: box, shaft, collars, crank, guides, followers, characters) with orbit, an explode
  slider, a cutaway and part labels. Each follows its chapter's 2D viewer (crank angle and settings). three.js is not loaded from a CDN: a trimmed build is checked in at
  `vendor/three.js` (global `THREE`) and inlined by the `{{VENDOR:three.js}}` placeholder, so the
  site and the offline copy work without internet. To upgrade or add a three.js class, edit
  `src/three-entry.js`, bump `three` in `src/package.json`, then run `npm install` and
  `npm run vendor:three` in `src/`. Check with `AutomataCheck3D()` in the console (open each chapter
  first: a 3D view starts the first time its chapter is shown): each 3D model is turned through 360°
  and compared with its 2D model (cams touch their followers, rod ends sit on their pins, gears and
  pulleys point where the 2D view draws them); values should be near 0. The 2D exploded drawings (`.a3alt`) are hidden on
  screen: they print in place of the 3D views, and they reappear on screen if a 3D view can't start
  (no WebGL).
- **Printing:** Ctrl+P prints the whole guide. Cutout templates print
  at actual size when the print scale is 100% (check the 50 mm bar).
