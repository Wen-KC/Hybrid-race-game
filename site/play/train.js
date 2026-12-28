/* The athlete a player builds up: four levels, a 12 week programme in the usual coaching order (base, build, race phase, taper), and what each session gives.
   No drawing here. The sessions themselves are played in sim.js, on the same floor and with the same judge as a race. */
(function (root) {
  'use strict';
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v)), KEYS = ['s', 'a', 'e', 'v'], START = 3, TOP = 10;
  const NAMES = { s: 'Strength', a: 'Agility', e: 'Endurance', v: 'VO2 max' };
  const HELPS = { s: 'Sleds, carry, lunges and wall balls', a: 'Transition zone, turns, burpees and timing', e: 'Recovers faster, legs and grip last longer', v: 'Faster running at the same effort' };

  // What a level looks like on a real test. The tiers follow published benchmarks and a race study; the steps between them are this game's own.
  const FIVE = [1800, 1660, 1530, 1420, 1320, 1240, 1170, 1095, 1025, 960], mix = (t, l) => { const i = clamp(Math.floor(l) - 1, 0, 8); return t[i] + (t[i + 1] - t[i]) * (l - 1 - i); }, mmss = s => { s = Math.round(s / 5) * 5; return Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0'); };
  const TEST = {
    s: { name: 'Deadlift', at: l => (1 + l * .1).toFixed(2) + ' × body weight' }, a: { name: '80 m burpees', at: l => mmss(390 - 24 * l) },
    e: { name: '5 km run', at: (l, x) => mmss(mix(FIVE, l) + (x === 'f' ? 110 : 0)) }, v: { name: 'Lab test', at: (l, x) => Math.round(40 + 3 * l - (x === 'f' ? 7 : 0)) + ' ml/kg/min' }
  };

  // Heart rate targets, beats a minute.
  const Z2 = [126, 148], TH = [159, 173], VO = [173, 191], RP = [164, 179], ZONE = [[Z2, 'Zone 2, easy'], [TH, 'threshold'], [VO, 'VO2 max'], [RP, 'race pace']];
  const R = (m, hr, r) => ({ t: 'run', m, hr, r: r || 0 }), X = (i, n, r) => ({ t: 'st', i, n, r: r || 0 }), K = (n, r) => ({ t: 'cones', n, r: r || 0 }), times = (n, f) => Array.from({ length: n }, (_, i) => f(i)).flat();
  const [SKI, PUSH, PULL, JUMP, ROW, CARRY, LUNGE, WALL] = [0, 1, 2, 3, 4, 5, 6, 7];
  // Each week: three key sessions. [name, why, what it trains, blocks, extra load]
  const WEEKS = [
    [['Zone 2 run', 'Easy running builds the engine everything else sits on.', { e: 55, v: 20 }, [R(1500, Z2)]],
      ['Strength basics', 'Sleds and carries with race loads, calm and clean.', { s: 60, e: 10 }, [X(PUSH, 25), X(CARRY, 100, 4), X(PUSH, 25, 4)]],
      ['Footwork', 'Quick feet through the transition zone and out of a burpee.', { a: 60, v: 10 }, [K(6), X(JUMP, 24, 3), K(6, 3)]]],
    [['Tempo run', 'Comfortably hard: just under the point where the burn builds up.', { v: 45, e: 30 }, [R(400, Z2), R(1200, TH, 2)]],
      ['Pull and squat', 'Long rope pulls, then legs and shoulders on the wall balls.', { s: 55, a: 20 }, [X(PULL, 25), X(WALL, 15, 4), X(PULL, 25, 4)]],
      ['Machine technique', 'Ski and row with a clean rhythm instead of force.', { a: 35, e: 40 }, [X(SKI, 400), X(ROW, 400, 3), X(SKI, 300, 3)]]],
    [['Long Zone 2 run', 'Longer, not faster. Keep the heart rate down.', { e: 60, v: 15 }, [R(1800, Z2)]],
      ['Leg day', 'Lunges and sleds back to back.', { s: 60, e: 10 }, [X(LUNGE, 48), X(PUSH, 25, 4), X(LUNGE, 48, 4)]],
      ['Jumps and cones', 'Powerful jumps, then sharp turns on tired legs.', { a: 60, v: 15 }, [X(JUMP, 32), K(8, 3), X(JUMP, 24, 3)]]],
    [['400 m intervals', 'Four hard laps with short rests to lift your ceiling.', { v: 65, e: 10 }, times(4, i => [R(400, VO, i ? 5 : 0)])],
      ['Grip and pull', 'Farmers carry and rope: hands that do not give up.', { s: 55, a: 15 }, [X(CARRY, 200), X(PULL, 50, 4)]],
      ['Mini race', 'Four short runs, each into a station. Your first race feel.', { s: 25, a: 25, e: 25, v: 20 }, [[SKI, 250], [PUSH, 25], [JUMP, 16], [WALL, 12]].flatMap(([i, n], k) => [R(400, RP, k ? 2 : 0), X(i, n, 1.6)])]],
    [['Compromised run', 'Run, then wall balls, then run again on heavy legs.', { e: 50, v: 20, s: 10 }, times(2, i => [R(800, RP, i ? 2 : 0), X(WALL, 20, 1.6)])],
      ['Heavy sleds', 'A quarter more weight than race day.', { s: 65, a: 10 }, [X(PUSH, 50), X(PULL, 25, 6)], 1.25],
      ['Transition zone sprints', 'Three fast rounds. Seconds in the transition zone are free time.', { a: 60, v: 20 }, [K(8), K(8, 5), K(8, 5)]]],
    [['1 km intervals', 'Race distance at more than race effort.', { v: 65, e: 15 }, [R(1000, VO), R(1000, VO, 7)]],
      ['Station circuit', 'Ski, sled, burpees, and again. No long rests.', { s: 35, a: 35, e: 10 }, times(2, i => [X(SKI, 240, i ? 2 : 0), X(PUSH, 25, 1.6), X(JUMP, 16, 1.6)])],
      ['Long run', 'The longest easy run of the programme.', { e: 60, v: 10 }, [R(2200, Z2)]]],
    [['Threshold run', 'One long block right at the edge.', { v: 40, e: 35 }, [R(1800, TH)]],
      ['Carry and lunge', 'Posture under load, a little heavier than race day.', { s: 60, e: 10 }, [X(CARRY, 200), X(LUNGE, 48, 4), X(CARRY, 100, 4)], 1.15],
      ['Fast burpees', 'Two long sets with cones between them.', { a: 60, e: 10 }, [X(JUMP, 40), K(6, 2), X(JUMP, 40, 2)]]],
    [['Half simulation', 'Four runs and four half stations at race pace.', { s: 30, a: 25, e: 35, v: 25 }, [[SKI, 500], [PUSH, 25], [PULL, 25], [JUMP, 40]].flatMap(([i, n], k) => [R(500, RP, k ? 1.6 : 0), X(i, n, 1.6)])],
      ['Pull and wall balls', 'Heavy rope, then a steady set at the target.', { s: 50, a: 15 }, [X(PULL, 50), X(WALL, 20, 5)], 1.2],
      ['600 m repeats', 'Three hard repeats with full control.', { v: 55, a: 10 }, times(3, i => [R(600, VO, i ? 6 : 0)])]],
    [['Compromised intervals', 'Run into two stations, twice.', { e: 40, v: 25, s: 20 }, times(2, i => [R(600, RP, i ? 2 : 0), X(PUSH, 25, 1.6), X(PULL, 25, 1.6)])],
      ['Max strength', 'Few reps, a third more weight, long rests.', { s: 60 }, [X(PUSH, 25), X(PUSH, 25, 7), X(LUNGE, 48, 7)], 1.35],
      ['Transition day', 'Into the station, out of the station, without losing a step.', { a: 55, e: 15 }, [K(8), X(ROW, 240, 1.6), K(8, 1.6), X(CARRY, 100, 1.6)]]],
    [['Race pace repeats', 'Learn the pace you can hold for eight kilometres.', { v: 45, e: 35 }, times(3, i => [R(800, RP, i ? 5 : 0)])],
      ['Wall ball sets', 'Two unbroken sets, the way the race ends.', { s: 35, a: 25 }, [X(WALL, 30), X(WALL, 30, 6)]],
      ['Compromised burpees', 'Burpees between runs, breathing under control.', { a: 40, e: 30, v: 10 }, times(2, i => [R(500, RP, i ? 2 : 0), X(JUMP, 32, 1.6)])]],
    [['Full simulation', 'Eight short runs and all eight stations in race order.', { s: 35, a: 35, e: 40, v: 30 }, [240, 25, 25, 16, 240, 48, 24, 20].flatMap((n, i) => [R(300, RP, i ? 1.6 : 0), X(i, n, 1.6)])],
      ['Sled day', 'Both sleds, full race distance, a fifth heavier.', { s: 55, a: 10 }, [X(PUSH, 50), X(PULL, 50, 7)], 1.2],
      ['Ceiling intervals', 'Five short, hard repeats.', { v: 60, a: 10 }, times(5, i => [R(300, VO, i ? 4 : 0)])]],
    [['Easy run', 'Fresh legs win races. Keep it short and slow.', { e: 35, v: 15 }, [R(1000, Z2)]],
      ['Openers', 'A few crisp reps to wake the muscles up.', { s: 35, a: 10 }, [X(PUSH, 25), X(SKI, 200, 3), X(WALL, 10, 3)]],
      ['Sharp feet', 'Cones and one quick run. Then rest, and race.', { a: 35, v: 20 }, [K(6), R(300, VO, 3), K(6, 3)]]]
  ];
  const PHASES = [[4, 'Base', 'Easy running, technique and strength.'], [8, 'Build', 'Running on tired legs, heavier sleds, longer runs.'], [11, 'Race phase', 'Race pace, stations back to back, simulations.'], [12, 'Taper', 'Less work, sharp and fresh.']], phase = w => PHASES.find(p => w <= p[0]);
  // The whole programme, done well, is worth the same in every skill.
  const SUM = {}; for (const w of WEEKS) for (const [, , g] of w) for (const k in g) SUM[k] = (SUM[k] || 0) + g[k];
  const session = (w, i) => { const x = WEEKS[clamp(w, 1, 12) - 1][clamp(i, 0, 2)]; return { id: w + '.' + i, week: w, i, name: x[0], why: x[1], g: Object.fromEntries(Object.entries(x[2]).map(([k, v]) => [k, v / SUM[k] * 7.6])), blocks: x[3], heavy: x[4] || 1 }; };

  // About how long a session takes to play, in seconds.
  const per = [.031, .5, .68, .37, .033, .07, .3, 1.6];          // seconds for one metre or rep at each station
  const time = x => x.blocks.reduce((t, b) => t + (b.r || 1.6) + (b.t === 'run' ? b.m / (b.hr === Z2 ? 11.3 : b.hr === TH ? 18 : b.hr === VO ? 21.5 : 19.8) : b.t === 'cones' ? b.n * 2.2 : b.n * per[b.i]), 0);
  const fresh = () => ({ v: 1, lv: { s: START, a: START, e: START, v: START }, week: 1, done: [0, 0, 0], block: 1, n: 0 });
  function clean(p) {                                      // whatever was stored, a usable athlete comes out
    const f = fresh(); if (!p || typeof p !== 'object' || p.v !== 1) return f; const num = (v, a, b, d) => typeof v === 'number' && isFinite(v) ? clamp(v, a, b) : d;
    for (const k of KEYS) f.lv[k] = num(p.lv && p.lv[k], 1, TOP, START); f.week = Math.round(num(p.week, 1, 12, 1)); f.done = [0, 1, 2].map(i => num(Array.isArray(p.done) ? p.done[i] : 0, 0, 1, 0)); f.block = Math.round(num(p.block, 1, 99, 1)); f.n = Math.round(num(p.n, 0, 1e5, 0)); return f;
  }
  const fall = l => clamp((TOP + .5 - l) / 7.5, .05, 1);      // the fitter you are, the harder the next step
  const raise = (lv, g, f) => Object.fromEntries(KEYS.map(k => [k, Math.min(TOP, lv[k] + (g[k] || 0) * f * fall(lv[k]))]));
  const ups = (a, b) => KEYS.filter(k => Math.floor(b[k] + 1e-6) > Math.floor(a[k] + 1e-6));
  // One finished session. score: 0 to 1, how well it was done. Repeating one already done this block gives less.
  function finish(p, x, score) {
    const again = x.week < p.week || p.done[x.i] > 0, before = Object.assign({}, p.lv), q = clamp(score, .25, 1), out = clean(p); out.lv = raise(p.lv, x.g, q * (again ? .4 : 1)); out.n++; let week = 0;
    if (x.week === p.week) { out.done[x.i] = Math.max(out.done[x.i], q); if (out.done.every(d => d > 0)) { week = p.week; out.done = [0, 0, 0]; if (p.week === 12) { out.week = 1; out.block++; } else out.week++; } }
    return { p: out, before, after: out.lv, up: ups(before, out.lv), again, week };
  }
  // A race counts as training too, a full one more than a fast one.
  function race(p, share, fast) { const before = Object.assign({}, p.lv), out = clean(p), g = (fast ? .1 : .18) * (.7 + .3 * share); out.lv = raise(p.lv, { s: g, a: g, e: g * 1.3, v: g }, 1); return { p: out, before, after: out.lv, up: ups(before, out.lv) }; }
  const grade = q => q >= .9 ? 'Excellent' : q >= .75 ? 'Strong' : q >= .55 ? 'Solid' : 'Rough', weakest = lv => Math.min(...KEYS.map(k => Math.floor(lv[k] + 1e-6)));
  const blockText = (b, st) => b.t === 'run' ? `Run ${b.m >= 1000 ? b.m / 1000 + ' km' : b.m + ' m'}, ${ZONE.find(z => z[0] === b.hr || (z[0][0] === b.hr[0] && z[0][1] === b.hr[1]))[1]}: heart rate ${b.hr[0]} to ${b.hr[1]}` : b.t === 'cones' ? `${b.n} cones in the transition zone, as fast as you can` : `${st[b.i].name}, ${b.n} ${st[b.i].unit}`;
  // The same block several times over reads as one line.
  function lines(x, st) { const t = x.blocks.map(b => blockText(b, st)); for (let n = 1; n <= t.length / 2; n++) if (t.length % n === 0 && t.every((l, i) => l === t[i % n])) return [`${t.length / n} rounds of:`, ...t.slice(0, n)]; return t; }
  root.Train = { KEYS, NAMES, HELPS, TEST, WEEKS, TOP, START, phase, session, fresh, clean, finish, race, grade, weakest, lines, blockText, time, fall };
  if (typeof module !== 'undefined') module.exports = root.Train;
})(typeof window === 'undefined' ? globalThis : window);
