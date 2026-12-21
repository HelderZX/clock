# Timer

A clock, timer and stopwatch in one page. Plain HTML, CSS and JavaScript, with the [Luxon](https://moment.github.io/luxon/) library for time zones. The interface is in European Portuguese.

## Features

- **Timer (Temporizador):** set hours, minutes and seconds with the arrows, by typing, or with the 1, 5, 10 and 25 minute shortcuts. Optional name. A ring shows the time left and the clock time it ends. Pause, resume, restart, stop and add one minute.
- **End of the timer:** the "Acabou!" screen plays a bell or an alarm made with Web Audio (no sound files), shows how long ago it ended, and offers stop sound, one more minute and repeat. It can also show a system notification.
- **Stopwatch (Cronómetro):** laps in a striped table with the fastest and slowest lap marked, and a button to copy the laps.
- **World clock (Relógio):** local time and date, plus a list of cities you choose. Add cities with a searchable dialog (about 120 cities) and remove them from their card.
- **Full screen:** the current page's big number on a dark screen, with a progress bar for the timer.
- **Settings (Definições):** end sound, volume, system notification, time left in the browser tab, keep the screen on (Wake Lock), 24 h or 12 h. Light and dark theme with the sun and moon switch.
- Everything is saved in the browser (localStorage), including a running timer and stopwatch, so a reload does not lose them.
- Keyboard: Enter starts, Space pauses or resumes, R restarts, V marks a lap, Esc leaves full screen.
- On phones: navigation at the bottom, swipe sideways to change page, drag the city sheet down to close it.

## How to run

It is a static site. Serve the folder with any web server, for example:

```sh
python3 -m http.server 8000
```

Then open `http://localhost:8000`. The pages are `#relogio`, `#temporizador`, `#cronometro` and `#definicoes`.

It is published with GitHub Pages from the `main` branch. GitHub Pages caches CSS and JS for 10 minutes, so the links in `index.html` carry `?v=<short commit hash>`: change it whenever a CSS or JS file changes.

## Store images

`loja/shots.mjs` makes the Play Store screenshots (1080 × 1920) and the feature graphic (1024 × 500) from a local copy of the app:

```sh
python3 -m http.server 8000 &
node loja/shots.mjs http://localhost:8000 loja
```

It needs Playwright and refuses public addresses.

## Files

- `index.html`: the whole interface and the icon set.
- `css/main.css`: colours, light and dark themes, motion and the phone layout.
- `js/app.js`: storage, settings, theme, pages, swipe, wake lock, keyboard and the drawing loop.
- `js/som.js`: end sounds with Web Audio.
- `js/temporizador.js`, `js/cronometro.js`, `js/relogio.js`, `js/cidades.js`, `js/ecra-inteiro.js`, `js/arranque.js`.
- `js/vendor/luxon.min.js`: Luxon 3.7.2 (MIT licence, see `luxon.LICENSE.md`).
- `img/`: logo, favicon and Apple touch icon.
