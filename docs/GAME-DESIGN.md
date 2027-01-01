# Game design

What the game is meant to feel like, and the rules and numbers behind it. The code is the truth: when a number here and in `site/play/` differ, the code is right and this page needs an update.

## The idea

You are a hybrid athlete: part runner, part lifter. Nobody wins this race on speed or strength alone. Every choice is about what you can afford: a faster run now costs you on the sled, a rested sled costs you places.

Four principles:

1. **Pacing decides.** An even race beats a fast start.
2. **Your hands do the work.** You run to the station, turn, push, pull and throw. Nothing starts by itself.
3. **The judge is fair and strict.** Every penalty is explained, and shown again in the result.
4. **It never punishes real life.** You can pause, leave, fold or turn the device, and go on later.

## The race

Eight times 1 km, with one station after each: ski machine, sled push, sled pull, burpee broad jumps, row, farmers carry, sandbag lunges, wall balls. Halls are smaller than real ones and race time is sped up: a full race takes about 17 minutes to play, a fast one about 11. Runs are mostly one lap, so that the athlete can move at a real running speed.

### Loads

Weights in kg. Sled weights include the sled.

| | Women | Men and Women Pro | Men Pro |
|---|---|---|---|
| Sled push | 102 | 152 | 202 |
| Sled pull | 78 | 103 | 153 |
| Farmers carry | 2 × 16 | 2 × 24 | 2 × 32 |
| Sandbag | 10 | 20 | 30 |
| Wall ball | 4 | 6 | 9 |

Doubles use the same loads as solo. Mixed doubles use the men's loads, and in a mixed relay each athlete uses their own.

### Formats

- **Solo:** you do everything.
- **Doubles:** you run together and share each station. Swap at any time.
- **Team relay:** four athletes, each with two runs and two stations. You choose yours, and hand over with a high five.

## How the body works

| Value | What moves it | What it does |
|---|---|---|
| Heart rate | Follows your effort with a delay | Shows how hard you work |
| Burn | Rises above your limit, falls below it | Slows you down. At 100 you redline and must back off |
| Legs | Runs, sleds, lunges, squats | Slows running and leg stations |
| Grip | Pulling, carrying, throwing | Weakens arm stations, until you have to set the load down |

Some damage stays until the finish, so the second half is always harder. The burn starts at about 95% effort for an average athlete, and a little later with a higher VO2 max.

**Body types:** runners are faster on the track, lifters are stronger, hybrids recover best.

**Skills:** strength, agility, endurance and VO2 max, level 1 to 10. Level 5 is the average athlete. Only levels 9 and 10 can finish within an hour.

## Judging

The full list of penalties is in [How to play](HOW-TO-PLAY.md#what-the-judge-watches-for). First faults are warnings, except where a rule is broken on purpose, such as going through the wrong arch.

## Rivals, ranking and events

The rivals of a city race start in the wave for your level, so it gets faster as you do. Every rival has a pacing plan, and some of them start too fast. Finish times are set around published median times.

| Event | Points for a win | To enter |
|---|---|---|
| City race | 105 | Open to everyone |
| Asian Championship | 108 | A top 3 finish or a top 15 rank, 280 points (teams 240), every skill at level 6 |
| Elite Final | 110 | A top 3 finish or a top 15 rank, 190 points, every skill at level 5. Pro loads, no relay or mixed teams |
| World Championship | 115 | A top 3 finish or a top 15 rank, 370 points (teams 285), every skill at level 7 |

Your best five solo results of the last 365 days count, or the best three for teams. A fast race gives half the points.

## Training

A 12 week plan in four phases: base, build, race phase and taper. Three sessions a week, each played on the race floor with the same judge. How well you do decides how much your skills rise.

## Halls

The cities are real. The arenas and their 14 courses are our own designs. A course is a run loop, an IN and an OUT arch, eight stations in between and a water station. Some have a separate arch to the wall balls. `site/play/course.js` checks that you can walk between all of them.
