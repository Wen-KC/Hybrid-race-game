# Code guide

Plain JavaScript and HTML with no build step. three.js r160 is included as a file. The only package is `wrangler`, which runs and deploys the site.

## How the parts fit

```
site/index.html ── opens ──> site/play/index.html (the game)
                                   │
        main.js   menus, controls, sound and the main loop
          ├── sim.js     the race rules, stepped many times a second
          ├── world.js   draws what sim.js says
          └── live.js    live teammates
                └── host.azgame.js ── WebSocket ──> src/worker.js
```

`sim.js` never draws and `world.js` never changes the race. That keeps the rules testable without a screen.

## The game, `site/play/`

| File | What it does |
|---|---|
| `index.html` | Markup, styles and the layouts for each screen size |
| `main.js` | Menus, controls, readouts, sound, the main loop |
| `sim.js` | Athletes, fatigue, stations, judging, penalties, rivals |
| `course.js`, `venues.js` | The laps and station positions, and the 14 floors for 110 cities |
| `rank.js`, `train.js` | Ranking and events, and the 12 week plan |
| `ai.js` | The computer athlete. Plain code, not an AI model |
| `world.js` | The hall, the equipment and the camera |
| `people.js`, `motion.js` | The skeleton and how it runs, and how it works at each station. Feet and hands are placed first, the joints follow |
| `bodies.js`, `gear.js` | The shapes of the athletes and of the equipment. Data, do not edit by hand: both come from `tools/blender/` |
| `plan.js`, `guide.js` | The flat map, and the instructions for each station |
| `live.js` | Matching, the relay station board, and keeping a live race in step |
| `host.js` | The door between the game and the site it runs on, with defaults that do nothing |
| `host.azgame.js` | Connects that door to this site's live server |

Progress is saved in the browser's `localStorage` under names starting with `hybrid-race.`. The erase button in `site/privacy.js` removes exactly those.

## Live races

1. The game asks `/live/ok` whether the live server is there. If not, computer teammates fill in.
2. **Find my team** opens a lobby. There is one lobby for each event, format, division and race length.
3. The player who has waited longest starts the race. That sends the team to a room of its own, and the lobby closes.
4. In the race each player shares their own athlete about 12 times a second. The player at work also shares the race state.
5. A player who is gone for 6 seconds is replaced by the computer.

Each room is one Cloudflare Durable Object, the `Room` class in `src/worker.js`. It passes messages on and stores nothing.

### Messages

| From the player | Meaning |
|---|---|
| `{ key }` | Hello. A random number made for this visit. The server hashes it into the player's id |
| `{ o }` | Fields that changed. `null` takes a field back |
| `{ o, all: 1, to }` | Everything I share, for one player who just arrived |

| From the server | Meaning |
|---|---|
| `{ you, now }` | Your id, and the server's clock |
| `{ hi }`, `{ bye }` | A player came or went |
| `{ from, o, all }` | What another player shared |

### Safety rules in the server

- Only pages of the same website can open a room.
- Every message is rebuilt from known fields. Names must be on the fixed list, and penalty texts may only use known words, so free text cannot get through.
- Limits: 6,000 characters a message, about 30 messages a second, 8 lines in a team room and 100 in a lobby.
- The code never reads or records internet addresses.

`site/_headers` tells browsers to refuse connections to other websites.

## Common changes

- **Racer names:** change the list in both `src/worker.js` and `site/play/host.azgame.js`.
- **A new penalty text in `sim.js`:** add its words to `WORDS` in `src/worker.js`, or teammates see "penalty".
- **What is shared between players:** change `FIELDS` in `src/worker.js` and update `site/privacy.html` with a new date.
- **The website's name:** it is in the page titles and headers of `index.html`, `terms.html` and `privacy.html` in `site/`.

After a change, run `npm run dev` and race once alone and once in two windows.
