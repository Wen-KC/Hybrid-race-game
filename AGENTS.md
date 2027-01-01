# Guide for whoever maintains the game

This guide is for any person or AI model that changes the game. It assumes nothing about which model or tool you are. Read it once before the first change. [docs/CODE.md](docs/CODE.md) says what every file does and how live races work, and [docs/GAME-DESIGN.md](docs/GAME-DESIGN.md) has the rules and numbers behind the race.

The game never calls an AI model, and it makes no network calls of its own. Only live races use the network, through the file `site/play/host.azgame.js`.

## The platform stays behind one door

The game only calls `Host.room`, `Host.keep`, `Host.ready` and `Host.invite`. `site/play/host.js` explains each one and has a plain default. Code for one platform or AI product goes in its own `host.<name>.js`, loaded right after `host.js`. No other file may name one, and `npm test` checks that.

If the game should ever ask an AI model something, for example for coaching tips, add a function to `host.js` that gives a plain answer without a model, and put the model's side in a `host.<name>.js` that calls your own server. Never put an API key in these files: every player can read them.

## Rules to keep

1. Everything the player reads is in simple words, and the game is a hybrid athlete or hybrid race game. No race organiser's or equipment maker's names or logos.
2. Whatever another player sends is untrusted. Check it in `live.js` and put it on the page with `textContent`.
3. Races and progress are saved in the browser under `hybrid-race.*`. A saved race carries `v: 7`. If you change the shape of the race state so that old ones no longer fit, raise that number everywhere it appears, or old races will break.
4. `sim.js` moves in steps of 1/60 second and uses its own random numbers, so the same seed gives the same race. Do not use `Math.random` or the clock in it.
5. New controls must work with fingers and with keys. `html.touch` and `html.keys` in the styles say which one is in use.
6. Folding, turning or resizing can happen at any moment. `look()` in `main.js` deals with it; do not read the screen size once and keep it.
7. No key, password, personal detail, brand name or official floor plan in any file.
8. When a rule, number or control changes, change `docs/` in the same step, and add a line under "Next" in `CHANGELOG.md`.
9. Comments say why, in one line. Lines are long on purpose. Match the style of the file you are in.

## Common changes

- **Loads, targets, penalties:** `STATIONS` and `FORMATS` near the top of `sim.js`.
- **How fast athletes are:** `TOPV`, `up` and `lift` in `sim.js`. Then run `node tests/times.js`, which prints finish times for levels 5 to 10.
- **A new city:** one row in `venues.js`, with a floor from the same file.
- **A new floor:** draw your own in `venues.js`, then run `node tests/hands.js stick 1 <city>` and `node tests/roam.js` to see that people can get round it.
- **Training sessions and rewards:** the week table in `train.js`.
- **A new screen size:** add it to the list at the top of `tests/dev.js`, look at the pictures it makes in `/tmp`, then adjust the `@media` blocks.

## Run, test, release

```
npm install               once, for the local server
npm run dev               the website, the game and the live server on this computer
npm test                  rules, saving and movement, about 15 seconds, only Node needed
npm run test:browser      the real page on phones, tablets, laptops and foldables, a few minutes
```

The browser tests need Playwright: `npm install --no-save playwright && npx playwright install chromium`.

Before every release: run both test commands, then play one station by hand on a phone, and race once in two windows if live play changed. Then move the lines under "Next" in `CHANGELOG.md` to a new version and tag it, for example `git tag v1.1.0`, so you can go back to it. Once the site is on Cloudflare, every change on the `main` branch goes online by itself.
