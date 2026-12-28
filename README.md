# Hybrid race sim

A 3D race game for the browser. Run 1 km, work through a station, and repeat until eight runs and eight stations are done. Pacing, tired legs, grip and a strict judge decide your time.

It plays on laptops, phones, tablets and foldable phones, with fingers or a keyboard. There is nothing to install and no account.

![Racers running through a full arena](site/img/hero-wide.jpg)

| Sled push | Wall balls |
|---|---|
| ![An athlete pushes a sled down a lane](site/img/sled-push.jpg) | ![An athlete throws a ball at a wall target](site/img/wall-balls.jpg) |

## The game

- **Solo, doubles and team relay.** Teammates can be live players or the computer.
- **110 race cities on 14 courses,** with a world ranking and championships to qualify for.
- **A 12 week training plan** that builds strength, agility, endurance and VO2 max.
- **Simulate:** the computer plays your race while you set the effort. Take over at any time.

[How to play](docs/HOW-TO-PLAY.md) has the controls, stations, penalties and live races.

## What is in this repository

| Path | What it is |
|---|---|
| `site/` | The website: front page, terms of use, privacy policy |
| `site/play/` | The game |
| `src/worker.js` | The live server that puts players into doubles and relay teams |
| `docs/` | [How to play](docs/HOW-TO-PLAY.md), the [game design](docs/GAME-DESIGN.md) and the [code guide](docs/CODE.md) |
| `tests/` | The checks: `npm test`, and `npm run test:browser` for the real page |
| [AGENTS.md](AGENTS.md) | The guide for maintaining the game, for people and for any AI model |
| [CONTRIBUTING.md](CONTRIBUTING.md), [CHANGELOG.md](CHANGELOG.md), [SECURITY.md](SECURITY.md) | How to help, what changed, and how to report a weakness |
| `wrangler.jsonc` | The Cloudflare settings |

## Run it on a computer

You need [Node.js](https://nodejs.org) 22 or newer.

```
npm install
npm run dev
```

Open the address it prints. To try a live race, open the game in two browser windows and choose the same division in both.

## Put it online

The website and its live server go to Cloudflare together. In the Cloudflare dashboard, open Workers & Pages, choose Create application, then GitHub, and pick this repository. Or run `npm run deploy` on a computer.

Keep Web Analytics and Workers logs switched off. The privacy policy says the site uses no analytics.

## Privacy

There are no accounts, cookies, ads or tracking. Progress stays in the player's browser. Live races pass game data between teammates, and the server saves none of it. The full text is in `site/privacy.html`.

## Independence and licence

This is an independent game, not affiliated with or endorsed by any race organiser, venue or equipment maker. It is not training or medical advice.

The code is under the MIT licence, see [LICENSE](LICENSE). Parts made by others are in [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md).
