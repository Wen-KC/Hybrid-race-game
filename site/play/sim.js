/* Race rules, athlete physiology, teams and rivals. No drawing and no network here:
   the whole race can be stepped without a screen. All state lives in one plain object. */
(function (root) {
  'use strict';
  const TAU = Math.PI * 2, PI = Math.PI;
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v)), hyp = Math.hypot;

  // ---------- the hall. Every city has its own course (course.js, venues.js); one is in use at a time. ----------
  // On the track, s runs along the lap and d across it (negative = inside, where the Fast Lane is). Inside a station, x and z are that station's own.
  const Course = root.Course || require('./course.js'), Venues = root.Venues || require('./venues.js'), RUN_M = 1000, built = new Map(); let C = null;
  function course(id, quick) { const v = Venues.get(id), k = v.id + (quick ? '/quick' : ''); if (!built.has(k)) { if (built.size > 6) built.delete(built.keys().next().value); built.set(k, Course.build(v, quick)); } return built.get(k); }
  const use = (id, quick) => C = course(id, quick);
  const TRACK = { half: Course.HALF, fast: -.9, get L() { return C.L; } }, trackPos = (s, d) => C.pos(s, d), runFrom = i => C.from(i), runLen = i => C.len[i];
  const RIV = i => i === 1 || i === 2 ? [-3.5, -2.3, 2.3, 3.5] : i === 7 ? [-4.3, -3.1, 2.5, -2] : [-3, -2, 2, 3];      // where the other racers work in each station
  const FAST_PACE = 1000 / 240;                            // 4:00 per km, the limit for the inner Fast Lane

  // ---------- divisions. Loads in kg, sled weights include the sled. ----------
  const W = { push: 102, pull: 78, kb: 16, bag: 10, ball: 4 }, M = { push: 152, pull: 103, kb: 24, bag: 20, ball: 6 }, MP = { push: 202, pull: 153, kb: 32, bag: 30, ball: 9 };
  // top: the best share of that median a clean, well paced race reaches in this game. The fields are set around it.
  // ten: that best race again for an athlete with every skill at 10, as a share of the one at level 5.
  // median: median finish in seconds reported by BoxLife Magazine from 700,000 results. est: my estimate, no published median found.
  const FORMATS = {
    solo: { name: 'Solo', size: 1, divs: {
      men: { name: 'Men', sex: 'm', load: { m: M }, median: 5276, top: .925, ten: .686 }, women: { name: 'Women', sex: 'f', load: { f: W }, median: 5780, top: .909, ten: .659 },
      menPro: { name: 'Men Pro', sex: 'm', pro: 1, load: { m: MP }, median: 4854, top: .938, ten: .735 }, womenPro: { name: 'Women Pro', sex: 'f', pro: 1, load: { f: M }, median: 5213, top: .925, ten: .721 } } },
    doubles: { name: 'Doubles', size: 2, divs: {
      men: { name: 'Men', sex: 'mm', load: { m: M }, median: 4573, top: .975, ten: .702 }, women: { name: 'Women', sex: 'ff', load: { f: W }, median: 5293, top: .922, ten: .657 }, mixed: { name: 'Mixed', sex: 'fm', load: { f: M, m: M }, median: 4985, top: .972, ten: .661 },
      menPro: { name: 'Men Pro', sex: 'mm', pro: 1, load: { m: MP }, median: 4230, est: 1, top: .975, ten: .757 }, womenPro: { name: 'Women Pro', sex: 'ff', pro: 1, load: { f: M }, median: 4740, est: 1, top: .926, ten: .732 } } },
    relay: { name: 'Team relay', size: 4, divs: {
      men: { name: 'Men', sex: 'mmmm', load: { m: M }, median: 4500, est: 1, top: .992, ten: .704 }, women: { name: 'Women', sex: 'ffff', load: { f: W }, median: 5160, est: 1, top: .931, ten: .676 }, mixed: { name: 'Mixed', sex: 'fmfm', load: { f: W, m: M }, median: 4830, est: 1, top: .955, ten: .692 } } }
  };
  const TARGET = { f: 2.7, m: 3.0 };                       // wall ball target height by gender
  const BASE = { m: { v: 3.62, load: M, pro: 4.06 }, f: { v: 3.15, load: W, pro: 3.8 } };
  const BUILDS = {
    runner: { name: 'Runner', run: 1.07, str: .96, rec: 1.0 }, hybrid: { name: 'Hybrid', run: 1.0, str: 1.0, rec: 1.12 }, lifter: { name: 'Lifter', run: .935, str: 1.09, rec: .95 }
  };

  // The four trained skills, level 1 to 10. Level 5 is the athlete the rival fields are set against, so every effect below is zero there.
  const SKILLS = { v: 'VO2 max', e: 'Endurance', s: 'Strength', a: 'Agility' }, EVEN = 5;
  const gain = (a, k) => clamp(((a.lv && a.lv[k]) || EVEN) - EVEN, -4, 5) / 5;                // -0.8 to 1
  // What a level does on race day. Up to 5 the steps are small. Above it they grow: level 10 is an athlete who can win a championship, and only levels 9 and 10 have an hour in them.
  const up = g => g > 0 ? Math.pow(g, .85) : g, lift = (a, k, lo, hi) => { const g = up(gain(a, k)); return g * (g > 0 ? hi : lo); }, TOPV = { m: 4.92, f: 4.72 };       // TOPV: metres a second at full effort for VO2 max 10
  const fx = {
    redline: a => .95 + .02 * gain(a, 'v'),                // a higher ceiling before the burn starts. The speed itself is in baseV
    rec: a => 1 + lift(a, 'e', .24, .36), wear: a => 1 - lift(a, 'e', .22, .32), hold: a => 1 - lift(a, 'e', .1, .22),      // quicker recovery, less lasting damage, muscles last longer
    str: a => 1 + lift(a, 's', .055, .26),                 // more metres and lighter loads
    feet: a => 1 + lift(a, 'a', .12, .18), jump: a => 1 + lift(a, 'a', .06, .24), band: a => 1 + .16 * gain(a, 'a')     // transition zone and turns, burpee jumps, timing
  };
  // The finish time a well paced race gives at a fitness level, in seconds, and the level a time asks for. Measured with computer athletes running the real race.
  const STEP = [0, .3, .5, .7, .87, 1], parOf = (f, d, l) => { const D = FORMATS[f].divs[d], x = clamp(l - 5, 0, 5), i = Math.min(4, Math.floor(x)); return D.median * D.top * (l < 5 ? 1 + .0175 * (5 - l) : 1 - (1 - D.ten) * (STEP[i] + (STEP[i + 1] - STEP[i]) * (x - i))); };
  const levelFor = (f, d, t) => { let a = 1, b = 10; for (let i = 0; i < 22; i++) { const m = (a + b) / 2; if (parOf(f, d, m) > t) a = m; else b = m; } return (a + b) / 2; };
  const fitness = l => l ? (l.v + l.e + l.s + l.a) / 4 : EVEN;
  // How a rival splits the race up. cost: what the plan loses against a perfect one. at: how much slower or faster than their average they go, from the first part of the race to the last.
  const PLANS = [{ name: 'even pace', cost: 1.005, at: x => 1 }, { name: 'finished fast', cost: 1.012, at: x => 1.035 - .07 * x }, { name: 'fast start', cost: 1.03, at: x => .95 + .1 * x }, { name: 'went out too hard', cost: 1.065, at: x => x < .35 ? .92 : .95 + .15 * x }];
  const levels = l => l ? Object.fromEntries(Object.keys(SKILLS).map(k => [k, clamp(+l[k] || EVEN, 1, 10)])) : null;

  /* T: race seconds for a fresh athlete at 100% effort with clean technique. P: real seconds per repetition.
     k: how fast the race clock runs here against real time in the full race. legs/arms: share of each muscle bar the station costs. */
  const STATIONS = [
    { id: 'ski', name: 'Ski machine', total: 1000, unit: 'm', k: 8, T: 222, P: 1.12, type: 'hold', drive: .62, rest: .5, z: [.74, 1.04], legs: 3, arms: 20, over: 'feet left the platform', mark: [0, 2.6] },
    { id: 'push', name: 'Sled push', total: 50, unit: 'm', k: 6, T: 92, P: .27, type: 'alt', legs: 18, arms: 4, hard: 1.1, key: 'push', mark: [0, 10.75] },
    { id: 'pull', name: 'Sled pull', total: 50, unit: 'm', k: 5, T: 112, P: .84, type: 'rope', drive: .5, rest: .3, z: [.7, 1.06], legs: 7, arms: 24, key: 'pull', mark: [0, 10.3] },
    { id: 'burpee', name: 'Burpee broad jumps', total: 80, unit: 'm', k: 8, T: 222, P: 1.42, type: 'hold', drive: .72, rest: .7, z: [.8, 1.06], legs: 11, arms: 9, hard: 1.04, fault: .55, early: 'chest not on the floor', over: 'feet not together', mark: [-1, 9.4], lane: .3125 },
    { id: 'row', name: 'Row', total: 1000, unit: 'm', k: 8, T: 238, P: 1.22, type: 'hold', drive: .66, rest: .56, z: [.74, 1.04], legs: 9, arms: 12, mark: [0, 2.6] },
    { id: 'carry', name: 'Farmers carry', total: 200, unit: 'm', k: 8, T: 95, P: 1, type: 'carry', legs: 5, arms: 30, key: 'kb', mark: [-1, 9.4], lane: .25 },
    { id: 'lunge', name: 'Sandbag lunges', total: 100, unit: 'm', k: 8, T: 212, P: .92, type: 'beat', legs: 19, arms: 3, hard: 1.07, key: 'bag', mark: [-1, 9.4], lane: .25 },
    { id: 'wall', name: 'Wall balls', total: 100, unit: 'reps', k: 1.75, T: 270, P: 1.6, type: 'hold', drive: .62, rest: .95, z: [.72, 1.08], legs: 19, arms: 25, hard: 1.05, key: 'ball', fault: .5, early: 'squat was too shallow', over: 'ball went over the target', mark: [.95, 1.7] }
  ];
  const BEAT = { len: .86, lo: .86, hi: 1.3, fault: .72 };
  const LANE = { top: 9, len: 12.5, side: 1 };             // carry, lunge and burpee lanes: out on the left, back on the right
  const SLED = { near: 9.7, far: -4.2, gap: 1.05 };        // sled push: where the sled has fully crossed each white line
  const ROPE = { near: 8.3, far: -3.1, nearLine: 9.2, farLine: -4.0, box: 2.1, foot: .14 };   // sled pull: sled stops and the two Racers Boxes
  const TWEAK = { fastAfter: 2.5, gapWarn: 35, gapPen: 50, gapHold: 2.5, lag: .2 };

  const laneAt = m => { const n = Math.floor(m / LANE.len), f = m - n * LANE.len, back = n % 2; return { x: back ? LANE.side : -LANE.side, z: back ? LANE.top - LANE.len + f : LANE.top - f, back }; };

  const NAMES = ['Aino', 'Mateus', 'Priya', 'Jonas', 'Wei', 'Sade', 'Luca', 'Hana', 'Omar', 'Freya', 'Diego', 'Kenji', 'Lena', 'Tariq'], MATES = { f: ['Mira', 'Tess', 'Ines', 'Noor'], m: ['Leo', 'Ravi', 'Emil', 'Kofi'] };

  function athlete(o) {
    return Object.assign({ name: 'You', sex: 'm', build: 'hybrid', ctl: 'me', effort: .9, speed: 0, I: .5, D: 0, hr: 105, burn: 0, legs: 100, arms: 100, red: false, reds: 0, wearL: 0, wearA: 0, heavy: 0, peak: 105,
      where: 'track', run: 0, dist: 0, d: .6, x: 0, z: 0, h: PI / 2, view: PI / 2, zi: 0, lap: false, fin: false, boxed: 0, stride: 0, slowT: 0, inT: 0, gapN: 0, gapSt: 0, gapT: 0, leaveT: 0, asked: 0, seen: 0, miss: 0, damp: { ski: 6, row: 6 }, lv: null, hd: 0, tw: 0, own: 0, astray: 0, jam: 0, cup: 0, sips: 0, wet: false, fuel: 0, pen: 0, log: [], warnN: 0, laneW: 0, best: 0 }, o);
  }

  function create(opt) {
    opt = opt || {}; const hall = use(opt.venue, opt.K > 8), fmt = FORMATS[opt.format] ? opt.format : 'solo', F = FORMATS[fmt], division = F.divs[opt.division] ? opt.division : Object.keys(F.divs)[0], div = F.divs[division];
    let seed = opt.seed || 7; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
    const sexes = div.sex.split('');
    const lv = levels(opt.lv), even = lv && (m => levels({ v: m, e: m, s: m, a: m }))(Math.round((lv.v + lv.e + lv.s + lv.a) / 4)), team = opt.team ? opt.team.map(t => athlete(Object.assign({}, t, { lv: levels(t.lv) || (t.ctl === 'me' ? lv : null) }))) : (() => {
      const mine = sexes.includes(opt.sex) ? opt.sex : sexes[0], rest = sexes.slice(); rest.splice(rest.indexOf(mine), 1);
      const n = { f: 0, m: 0 }, mates = rest.map(x => athlete({ name: MATES[x][n[x]++], sex: x, ctl: 'ai', lv: even, build: ['hybrid', 'runner', 'lifter'][Math.floor(rnd() * 3)] }));      // computer partners train at your level
      const list = [athlete({ sex: mine, lv, build: BUILDS[opt.build] ? opt.build : 'hybrid', name: opt.name || 'You' }), ...mates];
      return list;
    })();
    const me = Math.max(0, team.findIndex(a => a.ctl === 'me'));
    const legs = fmt !== 'relay' ? [] : isLegs(opt.legs) ? opt.legs.slice() : fillLegs(claimLegs(team.map((_, n) => n === me ? (opt.picks || [3, 7]).map((i, k) => [i, k]) : [])), team.map((_, n) => n === me));
    team.forEach((a, i) => { a.d = fmt === 'doubles' ? .1 + i * 1.3 : .7; a.h = a.view = 0; pose(a); a.h = a.view; if (opt.damper) a.damp = Object.assign({}, a.ctl === 'me' ? opt.damper : a.damp); });
    // The field. A city race puts you in the start wave for your fitness, so it gets faster as you do. A championship brings the athletes it always brings.
    const E = opt.drill ? { n: 0, best: 0, step: 0 } : opt.field || { n: 11, best: .012, step: .022 }, own = Math.round(team.reduce((x, a) => x + fitness(a.lv), 0) / team.length * 10) / 10, at = E.at || Math.max(5, own), par = parOf(fmt, division, at), ai = NAMES.slice(0, E.n).map((name, i) => {
      const total = par * (1 + (E.best + E.step * i + rnd() * E.step * .4) / div.top), w = [], lean = (rnd() - .5) * .08, r = rnd(), plan = PLANS[r < .45 ? 0 : r < .7 ? 1 : r < .9 ? 2 : 3];   // some rivals run better, some lift better, and not everyone paces it well
      for (let k = 0; k < 8; k++) { w.push(.0655 * (1 - lean) * (1 + .012 * k) * (.97 + rnd() * .06) * plan.at(k / 7.5)); w.push([235, 125, 140, 235, 250, 105, 225, 300][k] / 1615 * .455 * (1 + lean) * (.92 + rnd() * .16) * plan.at((k + .5) / 7.5)); }
      const sum = w.reduce((a, b) => a + b);
      return { name: fmt === 'solo' ? name : fmt === 'doubles' ? name + ' and ' + NAMES[(i + 5) % E.n] : 'Team ' + name, total, lv: Math.round(levelFor(fmt, division, total / plan.cost)), plan: plan.name, seg: w.map(x => x / sum * total), d: -.2 + (i % 3) * 1.15, back: 1.4 + 1.3 * Math.floor(i / 3), slot: i % 4, sex: sexes[i % sexes.length] };
    });
    const amb = [], K = opt.K || 8, world = v => v * 2.6;
    for (let i = 0; i < 12; i++) { const fast = i % 4 === 3; amb.push({ s: (i + rnd() * .4) * hall.L / 12, d: fast ? -1.9 + rnd() * .4 : -.3 + rnd() * 2.6, v: world(fast ? 4.3 + rnd() * .4 : 2.7 + rnd() * .8), sex: i % 3 ? 'm' : 'f' }); }
    const s = { v: 6, venue: hall.id, event: opt.event || 'city', rdiv: opt.rdiv || division, format: fmt, division, K, team, me, legs, act: legs[0] || 0, work: 0, i: 0, phase: 'run', q: fresh(0), t: 0, clock: 0, pen: 0, faults: 0, warns: 0, noReps: 0, swapT: 0, swapQ: 0, swaps: 0, tagT: 0, epoch: 0, live: !!opt.live,
      seg: 'run', segT: 0, runT: 0, runs: [], sts: [], zoneT: 0, dq: '', ooc: false, ub: fmt === 'solo', ubWhy: '', ubAt: 0, unbroken: false, hits: { f: 0, m: 0 }, place: ai.length + 1, ai, amb, done: false, ev: [], enter: null, dr: null };
    s.tp = tempo(s);
    if (opt.drill) { s.dr = Object.assign({ k: -1, wait: 0, t: 0, m: 0, all: 0, good: 0, out: [], cones: [], c: 0, par: 0, track: 0 }, opt.drill); nextBlock(s); s.dr.wait = 0; }
    return s;
  }
  const fresh = i => ({ i, from: 0, turn: 0, pick: 0, wait: 0, coil: 0, done: 0, pend: 0, cyc: 0, side: '', since: 9, beat: 0, b: 0, bv: 0, down: false, lift: 0, ret: false, drive: false, m: 0, rec: 0, recMax: 1, buf: false, idle: 0, drop: 0, last: false, len: 0, sz: i === 2 ? ROPE.near : SLED.near, on: false, box: 1.2, back: 0, haul: 0, pile: 0, stop: 0, stopWhy: '', bt: 9, bh: 0, bok: false, nr: 0 });

  // Relay: the team decides who does which station, two each. claims holds each athlete's [station, when they asked] pairs, and the earliest ask wins.
  const isLegs = l => Array.isArray(l) && l.length === 8 && [0, 1, 2, 3].every(n => l.filter(x => x === n).length === 2);
  function claimLegs(claims) {
    const legs = Array(8).fill(-1), left = claims.map(() => 2);
    claims.flatMap((c, n) => c.map(([i, at]) => ({ i, at, n }))).filter(c => Number.isInteger(c.i) && c.i >= 0 && c.i < 8).sort((a, b) => a.at - b.at || a.n - b.n).forEach(c => { if (legs[c.i] < 0 && left[c.n] > 0) { legs[c.i] = c.n; left[c.n]--; } });
    return { legs, left };
  }
  function fillLegs({ legs, left }, people) {              // stations nobody asked for: players who still need one first, then computers, always with the longest rest
    legs = legs.slice(); left = left.slice(); const rest = (n, i) => Math.min(9, ...legs.map((x, k) => x === n ? Math.abs(k - i) : 9)), free = () => legs.flatMap((x, i) => x < 0 ? [i] : []);
    people.forEach((p, n) => { while (p && left[n] > 0) { const i = free().sort((a, b) => rest(n, b) - rest(n, a) || a - b)[0]; legs[i] = n; left[n]--; } });
    for (const i of free()) { const n = left.map((_, n) => n).filter(n => left[n] > 0).sort((a, b) => rest(b, i) - rest(a, i) || a - b)[0]; legs[i] = n; left[n]--; }
    return legs;
  }

  const say = (s, text, kind, who) => { if (s.ev.length < 24) s.ev.push({ text, kind, who }); };
  const divOf = s => FORMATS[s.format].divs[s.division];
  const active = s => s.format === 'relay' ? [s.act] : s.team.map((_, i) => i);
  const worker = s => s.team[s.format === 'relay' ? s.act : s.work];
  const tp = (s, k) => s.tp ? s.tp[k] : 1, runK = (s, i) => tp(s, 'run') * Math.min(s.K > 8 ? 16 : 9, ((s.K > 8 ? 3.2 : 2.8) + Math.max(0, runLen(i) - 450) * .001) * RUN_M / runLen(i));       // race seconds per real second on the track: long runs are sped up less, so nobody sprints like a cartoon
  const zoneK = s => tp(s, 'zone') * 6.5 * clamp(360 / (C.v.m || 360), .4, 1.25);                             // halls with long walks run a slower clock there, so no city costs more time than another
  const scaleK = s => { if (s.phase === 'station') return STATIONS[s.i].k * s.K / 8 * (s.i === 7 ? tp(s, 'wall') : 1); const n = active(s).find(n => s.team[n].where === 'track'); return n === undefined ? zoneK(s) : runK(s, s.team[n].run); };
  // Minutes a race takes to play in a hall, for the menu.
  function minutes(id, K) { const c = course(id, K > 8), o = { K }, keep = C; C = c; let t = K > 8 ? 230 : 415; for (let i = 0; i < 8; i++) t += c.len[i] / (3.35 * c.len[i] / RUN_M * runK(o, i)); C = keep; return Math.round((t + (c.v.m || 360) / 5.4) / 60); }
  const loads = (s, a) => divOf(s).load[a.sex] || Object.values(divOf(s).load)[0];

  function penalty(s, a, secs, why) { if (s.dr) { say(s, why[0].toUpperCase() + why.slice(1), 'bad'); return; } a.pen += secs; a.log.push({ at: s.clock, where: s.phase === 'station' ? STATIONS[s.i].name : s.i > 7 ? 'Finish' : 'Run ' + (a.run + 1), why, secs, who: a.name }); say(s, `+${secs >= 60 ? fmt(secs) : secs + ' s'}: ${why}`, 'pen'); }
  function disqualify(s, why) { if (s.dq || s.dr) return; s.dq = why; say(s, 'Disqualified: ' + why, 'pen'); }
  // The rule: at stations 1 to 7 the first fault is a warning, each later one voids the rep and costs 15 seconds. Wall balls only void the rep.
  function fault(s, a, text) {
    s.noReps++; if (s.dr) s.dr.all++;
    if (STATIONS[s.i].id === 'wall') { s.q.nr++; say(s, 'No rep: ' + text, 'bad'); return; }
    s.faults++;
    if (s.faults === 1) { s.warns++; say(s, 'Warning: ' + text, 'bad'); } else penalty(s, a, 15, text);
  }
  // 100 unbroken: one continuous set. A no rep is repeated and keeps the set alive; a pause or a ball on the floor ends it.
  function breakSet(s, why) { if (!s.ub) return; s.ub = false; s.ubWhy = why; s.ubAt = Math.min(99, Math.floor(s.q.done + s.q.pend)); say(s, 'Set broken: ' + why, 'bad'); }
  const PAUSE = .75;

  // ---------- body ----------
  const fatigue = a => clamp(.45 * a.burn / 100 + .33 * (1 - a.legs / 100) + .22 * (1 - a.arms / 100), 0, 1);   // how wrecked the athlete is, 0 to 1
  const muscle = (a, st) => (a.legs * st.legs + a.arms * st.arms) / (st.legs + st.arms);
  const cap = a => a.red ? .55 : 1.2, eff = a => Math.min(a.effort, cap(a));
  function load(s, a, st) {                                // this load against what an athlete of this sex and level trains with
    if (!st.key) return 1; const pro = divOf(s).pro ? (a.sex === 'm' ? 1.33 : 1.4) : 1;
    return Math.pow(loads(s, a)[st.key] / BASE[a.sex].load[st.key] / pro * (s.dr && s.dr.heavy || 1), .55);
  }
  const strong = (a, st) => { const b = BUILDS[a.build].str; return st.id === 'burpee' ? (1 + (b - 1) * .3) * fx.jump(a) : b * fx.str(a); };
  const power = (s, a, st) => eff(a) * strong(a, st) / Math.pow(load(s, a, st), .75) * (.62 + .38 * muscle(a, st) / 100) * (1 - .16 * a.burn / 100);
  function tire(s, a, st, share, more) {
    const k = share * Math.pow(eff(a), 1.7) * load(s, a, st) / Math.pow(BUILDS[a.build].str * fx.str(a), .8) * fx.hold(a) * (1 + a.burn / 200) * (more || 1), w = .3 * fx.wear(a);
    a.legs = clamp(a.legs - st.legs * k, 0, 100); a.arms = clamp(a.arms - st.arms * k, 0, 100);
    a.wearL = Math.min(60, a.wearL + st.legs * k * w); a.wearA = Math.min(60, a.wearA + st.arms * k * w);     // damage that no easy running gives back
  }
  const damper = (a, st) => st.id === 'ski' || st.id === 'row' ? (a.damp[st.id] - 6) / 4 : 0;
  function rep(s, a, st, q, gain) {
    if (s.dr) { s.dr.all++; if (q >= 1) s.dr.good++; }
    const share = st.id === 'wall' ? 1 / st.total * (s.K > 8 ? 2 : 1) : st.P * scaleK(s) / st.T, x = damper(a, st);  // share of the whole station
    s.q.pend += st.id === 'wall' ? (s.K > 8 ? 2 : 1) : st.total * share * q * power(s, a, st) * (gain || 1) * (1 + .07 * x - .03 * x * x) * Math.pow(strong(a, st), x);
    tire(s, a, st, share, 1 + .45 * x); a.D += eff(a) * (st.hard || 1.02) * (1 - .07 * x) * st.P / 2; s.q.cyc++;
  }
  function zone(s, a, st) {                                // timing band narrows as muscles tire
    const w = .62 + .38 * muscle(a, st) / 100, c = (st.z[0] + st.z[1]) / 2 + (st.id === 'wall' ? .1 * (1 - a.arms / 100) : 0), h = (st.z[1] - st.z[0]) / 2 * w * fx.band(a);
    return [c - h, c + h];
  }

  // ---------- on the track ----------
  const footV = (s, a) => (divOf(s).pro ? BASE[a.sex].pro : BASE[a.sex].v) * BUILDS[a.build].run, baseV = (s, a) => { const g = up(gain(a, 'v')); return footV(s, a) * (1 + g * (g > 0 ? TOPV[a.sex] / (divOf(s).pro ? BASE[a.sex].pro : BASE[a.sex].v) - 1 : .03)); };
  // A fitter team covers more race in the same second. Part of that shows as speed on the floor, the rest as a race clock that runs slower, so nobody sprints like a cartoon and a fast race is not over in a blink.
  const tempo = s => { const m = f => s.team.reduce((x, a) => x + f(a), 0) / s.team.length; return { run: Math.pow(m(a => baseV(s, a) / footV(s, a)), -.9), zone: Math.pow(m(a => 1 + lift(a, 'a', 0, .3)), -1), wall: Math.pow(m(a => 1 + lift(a, 's', 0, .17) + lift(a, 'e', 0, .17)), -1) }; };
  const wrap = v => ((v + PI) % TAU + TAU) % TAU - PI, along = a => { const p = trackPos(runFrom(Math.min(7, a.run)) + a.dist, a.d); return Math.atan2(p.dx, -p.dz); };
  const pose = a => { if (a.where === 'track') { const p = trackPos(runFrom(Math.min(7, a.run)) + a.dist, a.d); a.x = p.x; a.z = p.z; a.view = Math.atan2(p.dx, -p.dz) + a.hd; } };      // hd: how far this athlete is turned away from the direction of the track
  const turnTo = (a, h, k) => { let d = ((h - a.h + PI) % TAU + TAU) % TAU - PI; a.h += d * Math.min(1, k); };

  // Strides per second at a given speed over the ground, from an easy walk to a flat-out sprint.
  const cadence = v => Math.min(2.4, v < 2 ? .62 + .3 * v : 1.15 + .02 * v + .0085 * v * v);
  const ZONE_V = 2.45;                                        // the transition zone is run like the track: the same athlete, the same stride, the same speed over the floor
  const rate = (s, a) => runLen(Math.min(7, a.run)) / RUN_M * scaleK(s), gear = s => s.phase === 'station' ? 1.62 : ZONE_V, ground = (s, a) => a.speed * (a.where === 'track' ? rate(s, a) : gear(s));      // metres of hall per second
  // A player turns the athlete (inp.t: -1 left, 1 right) and the camera comes round behind. Computer athletes have no t: they step sideways (inp.x) instead.
  // With help on, letting go of left and right lets the athlete fall back in line: along the track, or toward the next place to be. The player's own turn always comes first.
  const TURN = { run: 2.2, spot: 2.9, hold: 1.7, line: 4, own: 2, sled: .8 };
  function steer(a, inp, dt, going) { const t = clamp(inp.t, -1, 1); a.tw += (t * (going ? TURN.run : TURN.spot) - a.tw) * Math.min(1, dt * 11); if (Math.abs(a.tw) < .01) a.tw = 0; a.own = Math.abs(t) > .1 ? TURN.own : Math.max(0, a.own - dt); if (!going && Math.abs(a.tw) > .4) a.stride += dt * .9; return a.tw * dt; }
  function track(s, a, inp, dt) {
    const len = runLen(a.run), scale = rate(s, a), push = clamp(inp.y, -1, 1), e = eff(a), free = inp.t !== undefined, open = !!(s.dr && s.dr.free);
    const go = push > .7 ? 1 : push > .15 ? .35 + .65 * (push - .15) / .55 : 0;
    let v = baseV(s, a) * e * (.84 + .16 * a.legs / 100) * (1 - .1 * a.burn / 100) * (1 - .16 * a.heavy) * go;
    if (push < -.4) v = -1.1;
    a.heavy *= Math.exp(-Math.max(0, a.speed) * scaleK(s) * dt / 260); a.boxed = Math.max(0, a.boxed - dt);
    const L = C.L, ws = runFrom(a.run) + a.dist, sg = a.run === 7 && C.zone ? 1 : -1, lim = TRACK.half - .35;      // sg: which edge of the track the next arch is on
    if (free) { a.hd = wrap(a.hd + steer(a, inp, dt, go > 0)); if (inp.help && go > 0) { const line = Math.abs(a.hd) < 1.95 ? 0 : a.hd > 0 ? PI : -PI; a.hd += (line - a.hd) * Math.min(1, dt * (Math.abs(inp.t) > .1 ? TURN.hold * go : Math.abs(a.hd) > .6 ? TURN.line * .6 : TURN.line)); } } else a.hd *= Math.exp(-dt * 9);
    const across = free ? Math.sin(a.hd) * C.side * (go ? 1 : 0) : clamp(inp.x, -1, 1) * C.side, ahead = Math.cos(a.hd);      // across: toward the outside of the loop. ahead: 1 when running along the track, -1 when running against it
    a.d = clamp(a.d + (free ? Math.sin(a.hd) * C.side * a.speed * Math.min(scale, 1.5) * (.9 + .1 * fx.feet(a)) : across * (go || push < -.4 ? 3.5 : 1.6) * fx.feet(a)) * dt + (go ? Math.sin(a.stride * 1.1) * Math.pow(fatigue(a), 2) * .9 * dt : 0), -lim, lim);
    v *= 1 + (trackPos(ws, a.d).k - 1) * .8;               // the inside line is shorter
    if (v > 0 && ahead > .4) for (const o of traffic(s)) {
      const gap = (((o.s - ws) % L) + L) % L;
      if (gap > .1 && gap < 1.5 && Math.abs(o.d - a.d) < .62 && v * scale > o.v) { v = o.v * .97 / scale; if (!a.boxed && a.ctl === 'me') say(s, 'Boxed in: steer around', 'meh'); a.boxed = .6; }
    }
    const near = s.dr ? 99 : len - a.dist; if (near < 9 && a.d * sg > 1.9 && v > 0 && ahead > 0) v *= .55; else if (free && !open && near < 7 && a.run < 8 && inp.t * C.side * sg > .1 && a.seen >= C.need[a.run] - 1 && v > 0) v *= .62;     // easing off for the turn into the arch
    a.speed += (v - a.speed) * Math.min(1, dt * 4.5); const was = free && !inp.help && along(a); a.dist += a.speed * (free && ahead > 0 ? Math.min(1, ahead * 1.25) : ahead) * scale * dt; if (!open) a.dist = Math.max(-3.6, a.dist); else if (a.dist < 0) a.dist += L; else if (a.dist > 9 * L) a.dist -= L; if (was !== false) a.hd = wrap(a.hd - wrap(along(a) - was));      // without help the bends are yours to steer
    a.I += ((go ? e * (.55 + .45 * go) : .35) - a.I) * Math.min(1, dt * 1.5);
    pose(a); if (free) turnTo(a, a.view + a.tw * .16, dt * 14); else a.h = a.view; a.stride += dt * (a.speed > .25 ? cadence(a.speed * scale) : a.speed < -.4 ? .7 : 0);
    if (open) { s.dr.m += Math.abs(a.speed) * scaleK(s) * dt; for (const k of ['in', 'out', 'wall']) { const t = C.arch[k]; if (t && Math.abs(wrap((ws - t.s) / L * TAU)) * L / TAU < 1.15 && a.d * (k === 'wall' && C.zone ? 1 : -1) > lim - .35 && across * (k === 'wall' && C.zone ? 1 : -1) > .3) { enter(s, a, t, free); a.zi = a.run = k === 'wall' && C.zone ? 7 : 0; a.lap = true; return; } } }
    if (s.dr) return;
    a.astray = go && ahead < -.3 ? a.astray + dt : 0; if (a.astray > 1.2) { a.astray = -5; if (a.ctl === 'me') say(s, 'Wrong way: turn round', 'bad'); }

    // Laps are counted the way the race briefing does it: by how often you have seen your arch.
    const f = C.first[a.run], need = C.need[a.run], seen = a.dist < f ? 0 : Math.floor((a.dist - f) / L + 1e-6) + 1, name = a.run === 7 && C.wall ? 'WALL BALL IN' : 'IN';
    if (seen > a.seen) { a.seen = seen; if (seen < need && a.ctl === 'me') say(s, `${name} arch ${seen} of ${need}: keep running`, 'info'); }
    const edge = a.d * sg > lim - .35, turn = across * sg > (free ? .3 : .45), at = g => Math.abs(a.dist - g) < 1.15, g = C.arch[a.run === 7 && C.wall ? 'wall' : 'in'], o0 = a.run ? 0 : C.sOut - C.s0, o1 = (((a.dist - o0 + L / 2) % L) + L) % L - L / 2;
    if (a.dist > len - 1.2 && a.dist < len + 1.2 && edge && (turn || push > .1)) { a.lap = true; a.miss = 0; enter(s, a, g, free); }
    else if (a.dist > 8 && Math.abs(o1) < 1.15 && a.d < -lim + .35 && across < -.45 && push > -.2) { a.inT += dt; if (a.inT > .35) { a.inT = 0; a.miss = Math.max(0, Math.round((len - a.dist) / L)); a.lap = !a.miss; penalty(s, a, 120, 'came in through the OUT arch'); enter(s, a, C.arch.out, free); } }
    else if (seen < need && a.dist > f - 1.2 && at(len - Math.round((len - a.dist) / L) * L) && edge && turn) { a.inT += dt; if (a.inT > .3) { a.inT = 0; a.miss = Math.round((len - a.dist) / L); a.lap = false; enter(s, a, g, free); say(s, `Too early: you still owe ${a.miss} ${a.miss === 1 ? 'lap' : 'laps'}. Go back out.`, 'bad'); } }
    else a.inT = 0;
    if (a.dist > len + 4.4) { a.dist = len + 4.4; a.speed = 0; if (a.ctl === 'me' && !a.asked) { a.asked = 1; say(s, `You ran past it: step back to the ${name} arch`, 'bad'); } } else if (a.dist < len + 2) a.asked = 0;

    // Fast Lane: 4:00 per km or quicker only
    const slow = a.speed > .8 && ahead > .3 && a.speed < FAST_PACE * .985 && a.d < TRACK.fast - .1 && a.dist > 22 && near > 34;
    a.slowT = slow ? a.slowT + dt : Math.max(0, a.slowT - dt * 2);
    if (a.slowT > TWEAK.fastAfter) { a.slowT = -4; if (!a.laneW++) { s.warns++; say(s, 'Warning: Fast Lane is for 4:00 per km or quicker', 'bad'); } else penalty(s, a, 15, 'too slow for the Fast Lane'); }
  }
  function enter(s, a, g, free) {                             // through the arch without breaking stride
    const v = clamp(a.speed * rate(s, a), 3, 7), o = clamp((a.x - g.x) * g.dx + (a.z - g.z) * g.dz, -.6, .6), fx = Math.sin(a.view), fz = -Math.cos(a.view), on = free && fx * g.nx + fz * g.nz > .35; a.x = g.x + g.nx * .7 + g.dx * o; a.z = g.z + g.nz * .7 + g.dz * o; if (!free) a.view = a.h = g.view; a.hd = a.own = a.sw = 0; a.vx = (on ? fx : g.nx) * v; a.vz = (on ? fz : g.nz) * v; a.speed = v / ZONE_V; a.where = 'zone'; a.zi = a.run; a.asked = 0; if (a.lap && !s.dr) { say(s, 'Station ' + (a.run + 1) + ': ' + STATIONS[a.run].name, 'big', a.name); if (a.ctl === 'me') s.enter = { i: a.run }; } }

  // ---------- free running in the transition zone and between the ends of a station ----------
  const local = (a, b) => { const p = Course.into(b, a.x, a.z); a.x = p.x; a.z = p.z; a.view -= b.r; a.h -= b.r; }, global = (a, b) => { const p = Course.out(b, a.x, a.z); a.x = p.x; a.z = p.z; a.view += b.r; a.h += b.r; };
  function blocks(s, a) {                                  // things you cannot run through in your own station: [x, z, half width, half depth]
    const id = STATIONS[a.zi].id, on = s.i === a.zi, z = on ? s.q.sz : id === 'push' ? SLED.near : ROPE.near;
    return id === 'push' || id === 'pull' ? [[0, z, .62, .72]] : id === 'ski' ? [[0, 1.5, .4, .5]] : id === 'row' ? [[0, 1.2, .35, .9]] : [];
  }
  // Where to put your feet next. Round the sled the way ahead goes past its side first, so nobody runs through it and the view can swing with you.
  function round(q, a, x, z, side) {                       // everything in the station's own frame
    const lane = Math.abs(a.x) < .98, past = (a.z - q.sz) * (z - q.sz) > 0; if (past && Math.abs(a.z - q.sz) > .7) return { x, z };
    const e = lane && side || (a.x < 0 ? -1 : 1); if (lane && Math.abs(a.z - q.sz) > .7) return { x: e * 1.25, z: q.sz + Math.sign(a.z - q.sz) * .95 };
    return { x: e * 1.25, z: q.sz + Math.sign(z - q.sz) * 1.05 };
  }
  function ahead(s, a) {                                   // the next point on this athlete's way, in the hall
    if (s.phase === 'station') { const st = STATIONS[s.i], q = s.q; if (q.on || a !== worker(s) || (st.type !== 'alt' && st.type !== 'rope')) return null; const p = Course.into(C.B[s.i], a.x, a.z), t = st.type === 'alt' ? pushSpot(q).z : (b => b.line + b.dir * 1.1)(boxOf(q)), n = round(q, p, 0, t, q.pick); return Object.assign(C.out(s.i, n.x, n.z), { left: hyp(p.x, p.z - t), quick: 1 }); }
    if (s.dr) { const c = s.dr.cones[s.dr.c]; if (!c) return null; const d = hyp(c.x - a.x, c.z - a.z), w = d < 4.5 ? c : C.way('m' + a.zi, a.x, a.z); return { x: w.x, z: w.z, left: d < 4.5 ? d : Math.max(d, w.left) }; }
    const k = errand(s, a); let w = C.way(k, a.x, a.z); for (let i = 0; i < 4 && hyp(w.x - a.x, w.z - a.z) < .9 && w.left > 1.5; i++) { const n = C.way(k, w.x, w.z); if (hyp(n.x - w.x, n.z - w.z) < .05 || !C.clear(k, a, n)) break; w = { x: n.x, z: n.z, left: w.left }; }      // a corner at your feet is no direction: look past it
    return w;
  }

  // ---------- the water station: drink inside the blue mat, or run past ----------
  const CUP = { secs: 1.5, burn: 20, legs: 5, arms: 5, wear: 3, fuel: 240, max: 2 };
  function water(s, a, inp, dt) {
    const w = C.water; a.wet = !!w && !s.dr && s.phase !== 'station' && Math.abs((a.x - w.x) * w.dx + (a.z - w.z) * w.dz) < 1.75 && (d => d > (w.back ? -w.back : .3) && d < 2.6)((a.x - w.x) * w.nx + (a.z - w.z) * w.nz);
    if (!a.wet) { if (a.cup > 0) { a.cup = 0; penalty(s, a, 120, 'carried a cup out of the water station'); } if (w && a.sips && hyp(a.x - w.x, a.z - w.z) > 7) a.sips = 0; return 1; }
    if (a.sips >= CUP.max || (a.cup <= 0 && !inp.pA)) return 1;                              // every cup is a fresh press
    if (!inp.A) { a.cup = 0; if (a.ctl === 'me') say(s, 'Cup in the bin', 'info'); return 1; }                        // letting go bins the cup
    const f = Math.min(dt / CUP.secs, 1 - a.cup), k = f * (a.sips ? .5 : 1); a.cup += f; a.burn = Math.max(0, a.burn - CUP.burn * k); a.wearL = Math.max(0, a.wearL - CUP.wear * k); a.wearA = Math.max(0, a.wearA - CUP.wear * k);
    a.legs = clamp(a.legs + CUP.legs * k, 0, 100 - a.wearL); a.arms = clamp(a.arms + CUP.arms * k, 0, 100 - a.wearA); a.fuel = Math.min(420, a.fuel + CUP.fuel * k);
    if (a.cup >= .999) { a.cup = 0; a.sips++; s.drinks = (s.drinks || 0) + 1; if (a.ctl === 'me') say(s, a.sips < CUP.max ? 'Water in, cup in the bin' : 'Second cup down: get going', 'good'); }
    return .3;
  }
  const errand = (s, a) => a.run === 8 ? 'f' : a.run > a.zi ? 'o' + a.zi : a.lap ? 'm' + a.run : 'b' + a.zi;      // what this athlete is walking to
  const beside = (a, g) => ({ along: (a.x - g.x) * g.dx + (a.z - g.z) * g.dz, deep: (a.x - g.x) * g.nx + (a.z - g.z) * g.nz, going: -(a.vx * g.nx + a.vz * g.nz) });
  function roam(s, a, inp, dt, held) {
    held = (held || 1) * water(s, a, inp, dt);
    const st = STATIONS[a.zi], free = inp.t !== undefined, ix = free ? 0 : inp.x, iy = free && inp.y < 0 ? inp.y * .4 : inp.y, n = hyp(ix, iy), g = n > .15 ? Math.min(1, n) / n : 0, e = eff(a); if (free) a.view += steer(a, inp, dt, inp.y > .3); if (free && s.phase === 'station' && Math.abs(inp.t) > .25) { const q = s.q, b = C.B[s.i], p = Course.into(b, a.x, a.z), r = Math.cos(a.view - b.r); if (Math.abs(p.x) < .98 && Math.abs(r) > .5) q.pick = Math.sign(inp.t * r); }      // the side of the sled this player wants to go round
    const way = inp.y > .1 && (!free || inp.help) ? ahead(s, a) : null, run = s.phase !== 'station', sw = a.sw || 0; a.sw = 0;
    // A runner eases into a bend, picks the speed up again out of it, and slows for the spot they are running to.
    const ease = run ? (1 - .4 * Math.min(1, Math.abs(free ? a.tw + sw : sw * .7) / 2.6)) : 1, stop = run && way && a.run === a.zi && a.run < 8 && a.lap ? 2.4 + way.left * 1.1 : 99;
    const vmax = Math.min(stop, gear(s) * ease * footV(s, a) * fx.feet(a) * e * (.8 + .2 * a.legs / 100) * (1 - .12 * a.burn / 100) * held), c = Math.cos(a.view), q = Math.sin(a.view);
    const wx = (c * ix + q * iy) * g * vmax, wz = (q * ix - c * iy) * g * vmax;
    if (free && run && iy > 0 && g) { const v0 = hyp(a.vx || 0, a.vz || 0), v1 = v0 + (iy * g * vmax - v0) * Math.min(1, dt * (iy * g * vmax > v0 ? 4.5 : 8)), k = v0 < .5 ? 1 : Math.min(1, dt * 13), ux = k < 1 ? a.vx / v0 * (1 - k) + q * k : q, uz = k < 1 ? a.vz / v0 * (1 - k) - c * k : -c, n = hyp(ux, uz) || 1; a.vx = ux / n * v1; a.vz = uz / n * v1; }      // speed builds as it does on the track, and the feet follow the body round
    else { a.vx = (a.vx || 0) + (wx - (a.vx || 0)) * Math.min(1, dt * 9); a.vz = (a.vz || 0) + (wz - (a.vz || 0)) * Math.min(1, dt * 9); }
    const x0 = a.x, z0 = a.z; a.x += a.vx * dt; a.z += a.vz * dt; C.keep(a, a.zi);
    const bl = blocks(s, a); if (bl.length) { const b = C.B[a.zi], p = Course.into(b, a.x, a.z); let hit = 0; for (const [x, z, w, d] of bl) { const ox = w + .28 - Math.abs(p.x - x), oz = d + .28 - Math.abs(p.z - z); if (ox > 0 && oz > 0) { hit = 1; if (ox < oz) p.x += p.x < x ? -ox : ox; else p.z += p.z < z ? -oz : oz; } } if (hit) { const o = Course.out(b, p.x, p.z); a.x = o.x; a.z = o.z; } }
    const v = hyp(a.vx, a.vz); a.jam = v > 1 && hyp(a.x - x0, a.z - z0) < v * dt * .4 ? a.jam + dt : Math.max(0, a.jam - dt * .5); a.speed = v / gear(s);      // jam: running against something
    if (free) turnTo(a, a.view + a.tw * .16, dt * 14); else if (v > .4) turnTo(a, Math.atan2(a.vx, -a.vz), dt * 11);       // the body turns with the runner, and every step lands where the floor is
    a.stride += dt * (v > .4 ? cadence(v) : 0);
    a.I += ((v > .4 ? e * .82 : .3) - a.I) * Math.min(1, dt * 1.5);
    if (inp.y > .1 && (!free || (inp.help && !wander(s, a)))) {      // your view swings toward the way ahead, you do the running
      const p = way; if (p) { const dx = p.x - a.x, dz = p.z - a.z, m = p.quick ? 5.2 : 3.4; if (hyp(dx, dz) > (p.quick ? .3 : free ? .12 : .5)) { const d = wrap(Math.atan2(dx, -dz) - a.view); if (free && !p.quick && Math.abs(d) > .9) { const k = Math.exp(-dt * 7); a.vx *= k; a.vz *= k; } const w = clamp(d * (p.quick ? 6 : 4), -m, m); a.view += w * dt; a.sw = w; } }
    }
    if (s.dr && !s.dr.free) return;
    if (a.run === 8) { const p = C.into(8, a.x, a.z); if (Math.abs(p.x) < 2.6 && p.z < 0 && p.z > -2.4) { a.fin = true; a.speed = 2; } return; }
    const go = C.arch.out, gi = C.arch[a.zi === 7 && C.wall ? 'wall' : 'in'], L = C.L, near = (x, y) => (((x - y + L / 2) % L) + L) % L - L / 2, hot = t => t.deep < .35 && Math.abs(t.along) < 1.15 && t.going > .2;
    if (s.dr) { const o = a.zi === 7 && C.zone, t = (o ? ['wall'] : C.zone ? ['in', 'out'] : ['in', 'out', 'wall']).map(k => C.arch[k]).find(t => t && hot(beside(a, t))); if (t) { const v = a.view; Object.assign(a, { where: 'track', run: 1, zi: 0, hd: 0, own: 0, vx: 0, vz: 0, slowT: 0, dist: (((t.s - runFrom(1)) % L) + L) % L, d: (o ? 1 : -1) * (TRACK.half - .5) }); pose(a); if (free) { a.hd = wrap(v - a.view); if (inp.help) a.hd = clamp(a.hd, -1.3, 1.3); pose(a); } a.h = a.view; } return; }
    const out = !(a.zi === 7 && C.zone) && hot(beside(a, go)), ti = beside(a, gi), inn = !out && hot(ti) && (a.run === a.zi || (ti.going > .6 * v && !(free && inp.help && a.own <= 0))); if (!(out || inn)) return;      // brushing past the IN arch on the way out is not going through it, and the steering help never takes you there
    const away = d => { const v = a.view; a.where = 'track'; a.dist = d; a.d = (inn && a.zi === 7 && C.zone ? 1 : -1) * (TRACK.half - .5); a.vx = a.vz = a.slowT = a.own = a.hd = 0; pose(a); if (free) { a.hd = wrap(v - a.view); if (inp.help) a.hd = clamp(a.hd, -1.3, 1.3); pose(a); } a.h = a.view; };

    if (a.run > a.zi) {
      if (s.format === 'relay' && (s.tagT > 0 || handsOver(s, a))) return;        // nobody leaves before the high five
      if (inn) penalty(s, a, 120, 'left through the IN arch');
      away(inn ? Math.max(-3.6, near(C.sIn, C.sOut)) : 0); a.lap = false; a.seen = 0; if (a.ctl === 'me') { const k = C.need[a.run]; say(s, `Run ${a.run + 1} of 8: go in on pass ${k}`, 'big'); }
    } else if (!a.lap) away(runLen(a.run) - a.miss * L + (out ? near(C.sOut, C.gate(a.run)) : 0));
    else {
      const t = out ? go : gi; a.x += t.nx * .3; a.z += t.nz * .3; const again = a.leaveT && s.t - a.leaveT > 3 * s.K; if (!a.leaveT) { a.leaveT = s.t || 1; say(s, 'Station not finished: leaving now is a disqualification', 'bad'); }
      else if (again) { a.leaveT = 0; disqualify(s, 'left ' + st.name + ' before finishing it'); skip(s); }
    }
  }
  // While the player steers, and for a moment after, the view is left alone. It also stays where it is on the way to the water.
  function wander(s, a) { if (a.own > (s.phase === 'station' ? TURN.own - TURN.sled : 0)) return true; if (s.dr && s.dr.free) return s.phase !== 'station'; const w = C.water; if (!w || a.sips || a.jam > .4 || s.phase === 'station' || s.dr) return false; const x = w.x + w.nx * 1.3 - a.x, z = w.z + w.nz * 1.3 - a.z; return a.wet || (hyp(x, z) < 9 && Math.abs(wrap(Math.atan2(x, -z) - a.view)) < .3 && C.clear(errand(s, a), a, { x: a.x + x, z: a.z + z })); }
  const markOf = (s, i, a) => { const st = STATIONS[i]; return C.out(i, st.id === 'wall' && a.sex === 'f' ? -st.mark[0] : st.mark[0], st.mark[1]); };
  function skip(s) { s.q.done = STATIONS[s.i].total; if (s.phase !== 'station') begin(s, worker(s)); finishStation(s); }

  function begin(s, a) {
    s.phase = 'station'; s.q = fresh(s.i); s.faults = 0; s.swapT = 0; s.swapQ = 0; s.epoch++; if (s.i === 7) s.ub = s.format === 'solo';
    const st = STATIONS[s.i], m = markOf(s, s.i, a);
    if (st.type === 'hold' || st.type === 'beat' || st.type === 'carry') { a.x = m.x; a.z = m.z; } a.vx = a.vz = 0; a.view = a.h = C.B[s.i].r; a.D = a.I; a.leaveT = 0; say(s, 'Go: ' + st.name, 'big');
  }
  function finishStation(s) {
    const st = STATIONS[s.i]; if (st.id === 'wall' && s.q.done >= st.total) s.unbroken = s.ub;
    for (const k of active(s)) { const a = s.team[k]; a.run = s.i + 1; a.zi = s.i; a.where = 'zone'; a.lap = false; a.seen = 0; a.view = C.B[s.i].r + PI; a.vx = a.vz = a.own = a.tw = 0; a.leaveT = 0; a.asked = 0; }
    const a = worker(s); if (s.dr) { s.phase = 'run'; return; } a.heavy = clamp(st.legs / 19, 0, 1) * (1.2 - a.legs / 100);         // the first metres after leg work feel like someone else's legs
    s.i++; s.phase = 'run'; s.epoch++; say(s, st.name + ' done', 'big');
  }

  // ---------- the work itself ----------
  function sync(s) { const q = s.q, f = q.pend * Math.min(1, s.dt / .18); q.done += f; q.pend -= f; q.flow = f / s.dt; if (q.done + q.pend * .5 >= STATIONS[s.i].total - .01) { q.done = STATIONS[s.i].total; q.pend = 0; return true; } return false; }
  function stroke(s, a, st, inp, dt, tired) {              // hold, then let go inside the band. Returns quality on release, else 0.
    const q = s.q, x = damper(a, st), e = .82 + .18 * eff(a) / .9; let out = 0;
    if (q.rec > 0) { q.rec = Math.max(0, q.rec - dt * (st.id === 'wall' ? e : 1)); if (inp.pA) q.buf = true; if (!inp.A) q.buf = false; }
    if (!q.drive && q.rec <= 0 && q.stop <= 0 && (inp.pA || (q.buf && inp.A))) { q.drive = true; q.buf = false; q.m = 0; q.back = 0; }
    if (q.drive) {
      q.m = Math.min(1.45, q.m + dt / st.drive / (1 + .3 * tired) / (1 + .1 * x) * (1 + .4 * tired * Math.sin(a.stride * 5 + s.t)));
      if (!inp.A) {
        const z = zone(s, a, st); q.drive = false; q.rec = q.recMax = st.rest * (1 + .35 * tired);
        const early = st.fault && q.m < st.fault, over = q.m > z[1] + .24 && st.over, short = st.id === 'wall' && !early && q.m < z[0] - .07;
        q.bh = (q.m - (z[0] + z[1]) / 2) / (z[1] - z[0]); q.bok = !(early || over || short); q.bt = 0;
        if (!q.bok) { if (st.id !== 'wall') q.rec *= .7; a.D += .25; fault(s, a, early ? st.early : short ? 'ball hit below the target line' : st.over); out = -1; }
        else { const off = q.m < z[0] ? z[0] - q.m : q.m > z[1] ? q.m - z[1] : 0; out = off === 0 ? 1 : clamp(.85 - off * 1.6, .35, .85); if (st.id !== 'wall') say(s, off === 0 ? 'Clean' : q.m < z[0] ? 'Early' : 'Late', off === 0 ? 'good' : 'meh'); }
        q.since = 0;
      }
    }
    return out;
  }

  function station(s, a, inp, dt) {
    const st = STATIONS[s.i], q = s.q, b = C.B[s.i];
    if ((st.type === 'alt' || st.type === 'rope') && !q.on) { q.since += dt; a.D = a.I; roam(s, a, inp, dt, st.type === 'rope' ? .92 : 1); if (s.phase === 'station') { local(a, b); (st.type === 'alt' ? grab : takeRope)(s, a); global(a, b); } return; }
    local(a, b); const done = effort(s, a, inp, dt); global(a, b); if (done) finishStation(s);
  }
  function effort(s, a, inp, dt) {
    const st = STATIONS[s.i], q = s.q, tired = fatigue(a); let done = false;
    a.D -= a.D * dt / 2; q.since += dt; q.bt += dt; if (q.stop > 0) q.stop -= dt; a.stride += dt * .3;
    if (st.id === 'wall') {
      const mx = a.sex === 'f' ? -st.mark[0] : st.mark[0]; a.x += (mx - a.x) * Math.min(1, dt * 8); a.z = st.mark[1]; a.h = a.view = 0; q.drop = Math.max(0, q.drop - dt);
      if (!q.drive && q.rec <= 0 && q.cyc + q.nr > 0 && q.last) { q.idle += dt; a.arms = clamp(a.arms - .5 * dt, 0, 100); if (q.idle > PAUSE) breakSet(s, 'you paused'); } else q.idle = 0;
      const r = stroke(s, a, st, inp, dt, tired);
      if (r > 0) { rep(s, a, st, 1); const n = s.K > 8 ? 2 : 1; s.hits[a.sex] = Math.min(st.total, s.hits[a.sex] + n); q.hitAt = 1; }
      if (r) {
        q.last = true; const out = a.red ? 'redlined and dropped the ball' : a.arms <= 1 ? 'arms gave out' : a.legs <= 1 ? 'legs gave out' : '';
        if (out && q.done + q.pend < st.total) { if (s.ub) breakSet(s, out); else say(s, 'Ball on the floor: stand tall and restart', 'bad'); q.drop = q.rec = q.recMax = 2; a.arms = clamp(a.arms + 7, 0, 100); a.legs = clamp(a.legs + 6, 0, 100); }
      }
    } else if (st.type === 'hold') {
      if (st.lane) { const p = laneAt(Math.min(st.total * st.lane - .01, q.done * st.lane)); a.x += (p.x - a.x) * Math.min(1, dt * 6); a.z = p.z; a.view = p.back ? PI : 0; turnTo(a, a.view, dt * 9); } else { a.x = 0; a.z = st.mark[1]; a.h = a.view = 0; }
      const r = stroke(s, a, st, inp, dt, tired); if (r > 0) rep(s, a, st, r);
    } else if (st.type === 'beat') {
      const p = laneAt(Math.min(st.total * st.lane - .01, q.done * st.lane)); a.x += (p.x - a.x) * Math.min(1, dt * 6); a.z = p.z; a.view = p.back ? PI : 0; turnTo(a, a.view, dt * 9);
      q.beat = Math.min(3, q.beat + dt / BEAT.len / (1 + .25 * tired)); if (q.cyc === 0 && !q.side) q.beat = Math.max(q.beat, .8);
      const k = inp.pL ? 'L' : inp.pR ? 'R' : '';
      if (k) {
        if (k === q.side) say(s, 'Other leg', 'meh');
        else if (q.beat < BEAT.fault) { fault(s, a, 'knee did not touch the floor'); q.beat = Math.min(q.beat, .4); }
        else { const good = q.beat >= BEAT.lo && q.beat <= BEAT.hi; rep(s, a, st, good ? 1 : .8); say(s, good ? 'Clean' : q.beat < BEAT.lo ? 'Early' : 'Late', good ? 'good' : 'meh'); q.side = k; q.beat = 0; }
      }
    } else if (st.type === 'alt') done = push(s, a, st, inp, dt, tired);
    else if (st.type === 'rope') done = pull(s, a, st, inp, dt, tired);
    else done = carry(s, a, st, inp, dt, tired);
    a.I = q.on || st.type === 'hold' || st.type === 'beat' || st.type === 'carry' ? a.D : a.I;
    if (st.type === 'hold' || st.type === 'beat') done = sync(s);
    return done;
  }

  // Sled push: run to the posts, drive with alternate feet, then run round to the other side yourself.
  const pushSpot = q => ({ z: q.len % 2 ? q.sz - SLED.gap : q.sz + SLED.gap, dir: q.len % 2 ? 1 : -1 });
  const swing = (a, to, dt, v) => { let d = to - a.view; d = ((d + PI) % TAU + TAU) % TAU - PI; const k = clamp(d * dt * 7, -dt * v, dt * v); a.view += k; if (Math.abs(d) < .03) a.view = to; return Math.abs(d); };      // turn on the spot, the view with you
  function grab(s, a) { const q = s.q, p = pushSpot(q); if (Math.abs(a.x) < .6 && Math.abs(a.z - p.z) < .55) { q.on = true; q.side = ''; q.since = 9; q.b = 0; q.turn = 1; q.wait = .3; a.vx = a.vz = 0; a.D = a.I; } }
  function turnIn(s, a, to, dt, text, inp) {
    const q = s.q, free = inp.t !== undefined, own = free && Math.abs(inp.t) > .1; if (own) { a.view += steer(a, inp, dt, false) * 1.15; q.wait = .3; } else q.wait = Math.max(0, q.wait - dt);
    const off = Math.abs(wrap(to - a.view)), left = !free || off < .4 || (inp.help && q.wait <= 0) ? swing(a, to, dt, 6.5 * fx.feet(a)) : off; turnTo(a, a.view, dt * 14); if (left < .22) { q.turn = 0; a.view = to; say(s, text, 'info'); } return q.turn > 0; }
  function push(s, a, st, inp, dt, tired) {
    const q = s.q, p = pushSpot(q);
    a.x += (q.b * .1 - a.x) * Math.min(1, dt * 10); a.z += (p.z - a.z) * Math.min(1, dt * 12); if (q.turn && turnIn(s, a, q.len % 2 ? PI : 0, dt, 'Hands on the posts: drive', inp)) return false; a.z = p.z; turnTo(a, a.view, dt * 14);
    const k = inp.pL ? 'L' : inp.pR ? 'R' : '';
    if (k && q.since > .1) {
      if (k === q.side) { q.b += (k === 'L' ? -1 : 1) * .5; a.D += .05; if (Math.abs(q.b) >= 1) { q.b = 0; fault(s, a, 'sled left the lane'); } else say(s, 'Other foot: the sled is drifting', 'meh'); }
      else { const slow = q.since > .75; rep(s, a, st, slow ? .5 : 1); if (slow && q.cyc > 1 && q.side) say(s, 'Sled stopped: get it moving', 'meh'); q.side = k; q.b *= .8; }
      q.since = 0;
    }
    const f = q.pend * Math.min(1, dt / .16), goal = (q.len + 1) * 12.5; q.pend -= f; q.done = Math.min(goal, q.done + f); q.flow = f / dt;
    const t = (q.done - q.len * 12.5) / 12.5; q.sz = q.len % 2 ? SLED.far + (SLED.near - SLED.far) * t : SLED.near + (SLED.far - SLED.near) * t;
    if (q.done >= goal - .01) { q.done = goal; q.pend = 0; q.on = false; q.len++; q.pick = 0; a.own = 0; q.flow = 0; if (q.len === 4) return true; say(s, `Length ${q.len} of 4: pick a side`, 'info'); }
    return false;
  }

  // Sled pull: run the rope to the far Racers Box, haul and step back, stay between the two white lines, keep the rope off your feet.
  const boxOf = q => q.len % 2 ? { line: ROPE.nearLine, dir: 1 } : { line: ROPE.farLine, dir: -1 };   // dir: which way is backwards
  function takeRope(s, a) { const q = s.q, b = boxOf(q), deep = (a.z - b.line) * b.dir; if (deep > .45 && deep < ROPE.box + .8 && Math.abs(a.x) < 1.2) { q.on = true; q.turn = 1; q.wait = .3; q.box = clamp(deep, .5, 1.4); q.pile = q.coil = 0; q.stop = 0; a.vx = a.vz = 0; a.D = a.I; } }
  // The rope follows your hand. A long pull moves the sled as far as your arms travel, stepping back with it adds your legs, and letting go lets you reach for the next grip.
  function haul(s, a, st, inp, dt, tired, back) {
    const q = s.q; if (q.rec > 0) { q.rec = Math.max(0, q.rec - dt); if (inp.pA) q.buf = true; if (!inp.A) q.buf = false; }
    if (!q.drive && q.rec <= 0 && q.stop <= 0 && (inp.pA || (q.buf && inp.A))) { q.drive = true; q.buf = false; q.m = 0; q.back = 0; }
    if (!q.drive) return;
    const by = dt / st.drive / (1 + .3 * tired) * (inp.haul === undefined ? 1 : 1.2), dm = clamp((inp.haul === undefined ? 1 : clamp(inp.haul, 0, 1)) - q.m, 0, by), unit = st.total * st.P * scaleK(s) / st.T * power(s, a, st);
    q.m += dm; q.back += back; q.pend += unit * (.82 * dm + 1.05 * back); if (q.m > .99) a.arms = clamp(a.arms - 1.2 * dt, 0, 100);                // hanging on at the end of a pull only costs grip
    if (inp.A) return;
    const p = q.m, step = Math.min(1, q.back / .38); q.drive = false; q.rec = q.recMax = st.rest * (1 + .35 * tired) * (.55 + .45 * p); q.since = 0; if (p < .08) return;
    tire(s, a, st, st.P * scaleK(s) / st.T * p); a.D += eff(a) * 1.02 * st.P / 2 * p; q.cyc++; q.pile = Math.min(1, q.pile + .13 * p); if (step < .5) a.arms = clamp(a.arms - .35, 0, 100);
    if (s.dr) { s.dr.all++; if (p >= .85) s.dr.good++; } say(s, p < .5 ? 'Short pull' : p < .85 ? 'Pull longer' : step < .5 ? 'All arms: step back too' : 'Clean', p < .85 || step < .5 ? 'meh' : 'good');
  }
  function pull(s, a, st, inp, dt, tired) {
    const q = s.q, b = boxOf(q);
    a.x += (0 - a.x) * Math.min(1, dt * 5); if (q.turn) { a.z += (b.line + b.dir * q.box - a.z) * Math.min(1, dt * 8); if (turnIn(s, a, q.len % 2 ? 0 : PI, dt, 'Rope in hand: haul and step back', inp)) return false; } turnTo(a, a.view, dt * 10);
    let v = 0, edge = ROPE.foot;
    if (inp.pC && q.stop <= 0 && q.pile > 0) { q.stop = .4; q.stopWhy = 'clear'; q.coil = Math.min(1, q.coil + q.pile * .5); q.pile = 0; q.drive = false; say(s, 'Rope laid aside', 'good'); }
    if (q.stop <= 0) {
      v = inp.y < -.25 ? (q.drive ? .95 : 1.15) : inp.y > .25 ? -1.35 : 0; q.box += v * dt; if (v) a.stride += dt * .9;
      if (v > 0 && q.pile > .72 + .1 * gain(a, 'a')) { q.stop = 1.5; q.stopWhy = 'tangle'; q.pile = .2; q.drive = false; say(s, 'Tangled in the rope: lay it aside next time', 'bad'); }
      if (q.box < edge || q.box > ROPE.box - edge) { fault(s, a, q.box < 1 ? 'stepped on the front white line' : 'stepped on the back white line'); q.box = q.box < 1 ? .55 : ROPE.box - .6; q.stop = .6; q.stopWhy = 'line'; q.drive = false; }
    }
    haul(s, a, st, inp, dt, tired, q.drive && q.stop <= 0 && v > 0 ? v * dt : 0);
    a.z = b.line + b.dir * q.box;
    const f = q.pend * Math.min(1, dt / .1), goal = (q.len + 1) * 12.5; q.pend -= f; q.done = Math.min(goal, q.done + f); q.flow = f / dt;
    const t = (q.done - q.len * 12.5) / 12.5; q.sz = q.len % 2 ? ROPE.far + (ROPE.near - ROPE.far) * t : ROPE.near + (ROPE.far - ROPE.near) * t;
    if (q.done >= goal - .01) { q.done = goal; q.pend = 0; q.on = false; q.drive = false; q.len++; q.pick = 0; a.own = 0; q.pile = q.coil = 0; a.D = a.I; if (q.len === 4) return true; say(s, `Length ${q.len} of 4: run to the ${q.len % 2 ? 'near' : 'far'} box`, 'info'); }
    return false;
  }

  function carry(s, a, st, inp, dt, tired) {               // stick forward walks, left and right balance
    const q = s.q, p = laneAt(Math.min(st.total * st.lane - .01, q.done * st.lane)); a.x += (p.x - a.x) * Math.min(1, dt * 6); a.z = p.z; a.view = p.back ? PI : 0; turnTo(a, a.view, dt * 9);
    const wob = (amp, e) => { q.bv += ((Math.sin(s.t * 1.3 / s.K * 8) + Math.sin(s.t * 2.7 / s.K * 8 + 1) * .8) * amp + q.b * 1.4 + clamp(inp.x, -1, 1) * 5.2 - q.bv * 1.6) * dt; q.b += q.bv * dt; };
    if (q.ret) {
      wob(1.2); a.I = a.D;
      if (inp.pA || Math.abs(q.b) > 1) { if (inp.pA && Math.abs(q.b) < .4) say(s, 'Bells upright in the box', 'good'); else penalty(s, a, 30, 'kettlebells not returned upright'); return true; }
      return false;
    }
    if (q.lift > 0) { q.lift -= dt; if (q.lift <= 0) { q.down = false; q.b = q.bv = 0; } q.flow = 0; }
    else if (q.down) { a.arms = clamp(a.arms + 7 * dt, 0, 100); if (inp.pA) q.lift = .5; q.flow = 0; }
    else {
      const e = eff(a), go = inp.y > .7 ? 1 : inp.y > .15 ? .4 + .6 * (inp.y - .15) / .55 : 0, k = scaleK(s); wob(1.0 + e * .5 + tired * .7);
      const v = go * st.total / st.T * power(s, a, st) * (1 - .25 * Math.min(1, Math.abs(q.b))); q.done += v * k * dt; q.flow = v * k; tire(s, a, st, k * dt / st.T * (.35 + .65 * go)); a.D += (go ? e * 1.02 : .6) * dt / 2; a.stride += go ? dt * cadence(v * k * st.lane) : 0;
      if (Math.abs(q.b) > 1) { q.down = true; a.arms = clamp(a.arms - 4, 0, 100); say(s, 'Dropped the bells: press action to lift', 'bad'); }
      else if (a.arms <= 1) { q.down = true; say(s, 'Grip gone: rest, then lift', 'bad'); }
      else if (inp.pA) { q.down = true; say(s, 'Bells down', 'info'); }
    }
    if (q.done >= st.total) { q.done = st.total; if (!q.down) { q.ret = true; q.flow = 0; say(s, 'Balance, then press action to return the bells', 'info'); } }
    return false;
  }

  // ---------- partners ----------
  function swap(s) {
    if (s.format !== 'doubles' || s.phase !== 'station' || s.swapT > 0) return false;
    if (STATIONS[s.i].id === 'wall' && s.q.rec > .05) { s.swapQ = 1; return true; }            // no flying change: catch the ball first
    const from = s.team[s.work], to = s.team[1 - s.work], q = s.q; s.work = 1 - s.work; s.swapT = .9; s.swapQ = 0; s.swaps++; q.done = Math.min(STATIONS[s.i].total, q.done + q.pend); q.pend = 0; s.epoch++; to.D = to.I;
    q.drive = false; q.m = 0; q.buf = false; q.side = ''; q.since = 9; q.last = false; q.beat = 0; q.cyc = 0; q.b = q.bv = 0; if (q.down) q.lift = .3; q.stop = Math.max(q.stop, 0);
    to.view = from.view; to.tx = from.x; to.tz = from.z; to.vx = to.vz = 0; say(s, to.ctl === 'me' ? 'Your turn' : to.name + ' takes over', 'info'); return true;
  }
  const restSpot = (s, w) => { const st = STATIONS[s.i], p = C.into(s.i, w.x, w.z), side = st.lane ? (p.x > 0 ? 1.5 : -1.5) : 2.2; return st.id === 'wall' ? C.out(s.i, p.x > 0 ? -2.6 : 2.6, 3) : C.out(s.i, clamp((st.lane ? p.x : 0) + side, -3, 3), clamp(p.z + (st.lane ? .8 : 1.1), -5, 11.6)); };
  function walkTo(a, x, z, v, dt, face) { const dx = x - a.x, dz = z - a.z, d = hyp(dx, dz), m = Math.min(d, v * dt); if (d > .04) { a.x += dx / d * m; a.z += dz / d * m; } a.speed = m / dt / 1.62; if (d > .3) { turnTo(a, Math.atan2(dx, -dz), dt * 9); a.stride += dt * cadence(m / dt); } else if (face !== undefined) turnTo(a, face, dt * 6); return d; }

  function gaps(s) {                                       // doubles run every kilometre side by side
    const [a, b] = s.team; if (a.where !== 'track' && b.where !== 'track') return;
    const at = x => x.where === 'track' ? x.run + x.dist / runLen(Math.min(7, x.run)) : x.run > x.zi ? x.run : x.run + 1;
    const lead = at(a) >= at(b) ? a : b, tail = lead === a ? b : a; let g = (at(lead) - at(tail)) * RUN_M; if (tail.ctl === 'net') g = Math.max(0, g - tail.speed * scaleK(s) * TWEAK.lag);   // their position is always a moment old
    s.gap = lead === s.team[s.me] ? g : -g; if (lead.where !== 'track' && tail.where !== 'track') { lead.gapSt = 0; return; }
    if (lead.ctl === 'net' || lead.fin || tail.lost) { lead.gapT = 0; return; }
    lead.gapT = g > TWEAK.gapPen ? lead.gapT + s.dt : 0;
    if (lead.gapT > TWEAK.gapHold && lead.gapSt < 2) { lead.gapSt = 2; lead.gapN++; penalty(s, lead, 60, lead.ctl === 'me' ? 'ran ahead of your partner' : lead.name + ' ran ahead'); if (lead.gapN > 3) { s.ooc = true; say(s, 'Out of competition: too many running penalties', 'pen'); } }
    else if (g > TWEAK.gapWarn && lead.gapSt < 1) { lead.gapSt = 1; say(s, lead.ctl === 'me' ? 'Wait for your partner: you run together' : 'Close the gap to ' + lead.name, 'bad'); }
    else if (g < 15) lead.gapSt = 0;
  }

  function body(s, a, r) {                                 // physiology runs on the race clock
    const rec = BUILDS[a.build].rec * fx.rec(a) * (a.fuel > 0 ? 1.35 : 1), I = a.I, top = fx.redline(a); a.fuel = Math.max(0, (a.fuel || 0) - r);
    a.hr += (clamp(92 + 84 * I + a.burn * .1 + progress(s) * .5, 90, 198) - a.hr) * Math.min(1, r / 28); a.peak = Math.max(a.peak, a.hr);
    if (I > top) a.burn += Math.pow((I - top) * 10, 1.4) * .2 * r; else a.burn -= (top - I) * 1.05 * rec * r;
    a.burn = clamp(a.burn, 0, 100);
    if (!a.red && a.burn >= 100) { a.red = true; a.reds++; if (a.ctl === 'me') say(s, 'Redlined: you have to back off', 'bad'); }
    if (a.red && a.burn < 65) { a.red = false; if (a.ctl === 'me') say(s, 'Breathing again', 'info'); }
    if (s.phase !== 'station' || a !== worker(s)) { a.arms = clamp(a.arms + .03 * rec * r, 0, 100 - a.wearA); a.legs = clamp(a.legs + (1.0 - I) * .085 * rec * r, 0, 100 - a.wearL); }
  }

  // Where a rival is on the clock: segment 0..15 (even = run, odd = station), share of it, or finished.
  function aiAt(a, clock) { let t = clock; for (let k = 0; k < 16; k++) { if (t < a.seg[k]) return { k, f: t / a.seg[k], left: a.seg[k] - t, into: t }; t -= a.seg[k]; } return { k: 16, f: 0, left: 0, into: t }; }
  const rivalD = (s, a, k) => (RUN_M / a.seg[k * 2] >= FAST_PACE ? -1.9 + a.slot * .1 : a.d);
  function traffic(s) {
    if (s.tf && s.tfT === s.t) return s.tf;
    const out = s.amb.map(o => ({ s: o.s, d: o.d, v: o.v }));
    for (const a of s.ai) { const p = aiAt(a, s.t), k = p.k / 2; if (p.k < 16 && p.k % 2 === 0) out.push({ s: runFrom(k) + p.f * runLen(k) - a.back * (1 - p.f), d: rivalD(s, a, k), v: runLen(k) / a.seg[p.k] * scaleK(s) }); }
    Object.defineProperty(s, 'tf', { value: out, configurable: true, enumerable: false, writable: true }); Object.defineProperty(s, 'tfT', { value: s.t, configurable: true, enumerable: false, writable: true });
    return out;
  }
  // How far every rival is ahead of you in race time, compared at the point where you are now. Behind you is negative. Leader first.
  function gaps(s) { const p = Math.min(16, progress(s)), k = Math.min(15, Math.floor(p)); return s.ai.map(a => { let t = a.seg[k] * (p - k); for (let i = 0; i < k; i++) t += a.seg[i]; return s.clock - t; }).sort((x, y) => y - x); }
  function progress(s) {
    if (s.done) return 16; if (s.dr) return 4; if (s.phase === 'station') return s.i * 2 + 1 + s.q.done / STATIONS[s.i].total * .95;
    let p = 99; for (const k of active(s)) { const a = s.team[k]; p = Math.min(p, a.where === 'track' ? a.run * 2 + clamp(a.dist / runLen(a.run), 0, 1) * .95 : a.run === 8 ? 15.98 : a.run > a.zi ? a.run * 2 - .02 : a.run * 2 + (a.lap ? .97 : 0)); } return Math.min(p, 15.99);
  }

  const tagSpot = () => { const g = C.arch.out; return { x: g.x + g.nx * 2.4, z: g.z + g.nz * 2.4 }; };
  // Where this athlete should head next: drives the floor marker, the hint text and nothing else. x, z: the next turn. end: the place itself.
  function goal(s, n) {
    const a = s.team[n]; if (a.fin || s.done) return null; const to = (k, end) => { const p = C.way(errand(s, a), a.x, a.z); return { x: p.x, z: p.z, k, end, away: p.left }; };
    if (s.dr) { if (s.dr.now && s.dr.now.t === 'cones' && s.dr.cones[s.dr.c]) { const p = ahead(s, a); return { x: p.x, z: p.z, end: s.dr.cones[s.dr.c], k: 'cone', away: p.left }; } if (s.phase !== 'station') { if (!s.dr.free || a.where === 'track') return null; const r = ringAt(s, a), m = markOf(s, r.i, a); return r.d < 9 ? { x: m.x, z: m.z, end: m, k: 'mark', away: r.d, i: r.i } : null; } }
    if (a.where === 'track') { const g = C.arch[a.run === 7 && C.wall ? 'wall' : 'in'], m = runLen(a.run) - a.dist; return { x: g.x, z: g.z, k: 'in', wall: a.run === 7 && C.wall, side: a.run === 7 && C.zone ? 1 : -1, away: m, left: m / runLen(a.run) * RUN_M }; }
    if (a.run === 8) return to('finish', C.out(8, 0, 0));
    if (a.run > a.zi) { const t = handsOver(s, a) && s.act === n && s.tagT <= 0; return to(t ? 'tag' : 'out', t ? tagSpot() : C.arch.out); }
    if (!a.lap) return to('back', C.arch.in);
    if (s.phase !== 'station') return to('mark', markOf(s, a.run, s.format === 'doubles' ? s.team[s.work] : a));
    if (worker(s) !== a) return null; const q = s.q, spot = (k, z) => { const p = C.out(s.i, 0, z), n = ahead(s, a) || p; return { x: n.x, z: n.z, end: p, k }; };
    if (STATIONS[s.i].type === 'alt' && !q.on) return spot('posts', pushSpot(q).z);
    if (STATIONS[s.i].type === 'rope' && !q.on) { const b = boxOf(q); return spot('box', b.line + b.dir * 1.1); }
    return null;
  }

  // ---------- training: the same body, floor and judge, but one block of work after another ----------
  // run: { t, m (metres), hr: [low, high] }. st: { t, i (station), n (how much of it) }. cones: { t, n }. r: seconds of rest before the block.
  function nextBlock(s) {
    const d = s.dr, a = s.team[s.me]; a.hd = a.tw = a.own = 0; if (d.free) return roomy(s); const b = d.blocks[++d.k]; Object.assign(d, { now: b, t: 0, m: 0, all: 0, good: 0, cones: [], c: 0, par: 0, sim: 0, wait: b && b.r || 1.6 }); s.hits = { f: 0, m: 0 }; s.segT = 0; a.vx = a.vz = a.speed = 0;
    if (!b) { s.done = true; d.score = d.out.reduce((x, o) => x + o.q * o.w, 0) / Math.max(.001, d.out.reduce((x, o) => x + o.w, 0)); s.epoch++; say(s, 'Session done', 'big'); return; }
    if (b.t === 'run') { s.phase = 'run'; s.i = 0; s.q = fresh(0); Object.assign(a, { where: 'track', run: 0, zi: 0, lap: false, seen: 0, dist: d.track, d: .7 }); a.h = a.view = 0; pose(a); a.h = a.view; }
    else if (b.t === 'cones') {
      s.phase = 'run'; s.i = 0; s.q = fresh(0); a.where = 'zone'; const L = [], left = [0, 1, 2, 3, 4, 5, 6].filter(i => i !== 7), at = i => C.out(i, STATIONS[i].mark[0], Course.PAD[i][2] + .7), from = at(0); let c = Object.assign({ i: 0 }, from), all = 0; left.shift();
      while (L.length < b.n) { if (!left.length) left.push(...[0, 1, 2, 3, 4, 5, 6].filter(i => i !== c.i)); const g = left.map(i => Object.assign({ i }, at(i))).map(p => Object.assign(p, { d: hyp(p.x - c.x, p.z - c.z) })).sort((x, y) => Math.abs(x.d - 11) - Math.abs(y.d - 11))[0]; left.splice(left.indexOf(g.i), 1); all += Math.max(g.d, C.left('m' + g.i, c.x, c.z)); L.push(g); c = g; }
      d.cones = L; d.par = all / (1.97 * (divOf(s).pro ? BASE[a.sex].pro : BASE[a.sex].v) * .84) + b.n * .3; Object.assign(a, { x: from.x, z: from.z, lap: true, run: L[0].i, zi: L[0].i }); a.view = a.h = Math.atan2(L[0].x - from.x, -(L[0].z - from.z)); const p = ahead(s, a); a.view = a.h = Math.atan2(p.x - a.x, -(p.z - a.z));
    } else {
      s.i = b.i; const st = STATIONS[b.i], m = markOf(s, b.i, a); Object.assign(a, { where: 'zone', run: b.i, zi: b.i, lap: true, x: m.x, z: m.z }); begin(s, a); const q = s.q; q.from = q.done = st.total - b.n; if (st.id === 'push' || st.id === 'pull') q.len = Math.round(q.from / 12.5); d.par = b.n / st.total * st.T / st.k * (st.id === 'wall' ? st.k * st.P / 2.7 : 1); s.enter = { i: b.i };
    }
  }
  // Open practice: the whole hall is yours. No clock to beat, every arch open both ways, and any station starts from its ring.
  const SETS = [250, 25, 25, 24, 250, 50, 25, 15];
  function roomy(s) { const a = s.team[s.me], d = s.dr; if (d.k < 0) { d.k = 0; d.sets = 0; Object.assign(a, { where: 'track', run: 1, zi: 0, dist: 4, d: .7, lap: true }); s.i = 0; s.phase = 'run'; pose(a); a.h = a.view; } d.now = null; d.wait = 0; }
  const ringAt = (s, a) => { let b = -1, bd = 1e9; for (let i = 0; i < 8; i++) { if (i === 7 && C.zone && a.zi !== 7) continue; const m = markOf(s, i, a), d = hyp(a.x - m.x, a.z - m.z); if (d < bd) { bd = d; b = i; } } return { i: b, d: bd }; };
  function practise(s, a, inp, dt) {
    const d = s.dr; d.t += dt;
    if (s.phase === 'station') { station(s, a, inp, dt); if (s.phase !== 'station') { d.now = null; d.sets++; a.run = a.zi; a.lap = true; if (STATIONS[a.zi].type !== 'alt' && STATIONS[a.zi].type !== 'rope') a.view = a.h = C.B[a.zi].r; say(s, 'Set done. Run on, or go again from the ring.', 'info'); } return; }
    if (a.where === 'track') { track(s, a, inp, dt); return; }
    roam(s, a, inp, dt); if (a.where !== 'zone') return; const r = ringAt(s, a), deep = i => { const g = C.pads[i]; return Math.min(a.x - g[0], g[2] - a.x, a.z - g[1], g[3] - a.z); };      // how far inside a station's floor, negative outside
    if (!(a.zi === 7 && C.zone) && deep(a.zi) < .02) { let i = r.i, d = -.45; for (let k = 0; k < (C.zone ? 7 : 8); k++) if (deep(k) > d) { d = deep(k); i = k; } a.zi = a.run = i; }      // you may walk into whichever station you are standing at
    d.at = r.d < 1.05 ? r.i : -1;
    if (d.at >= 0 && inp.pA) { const i = d.at, st = STATIONS[i]; a.zi = a.run = i; a.lap = true; s.i = i; d.now = { t: 'st', i, n: SETS[i] }; d.all = d.good = 0; d.at = -1; s.hits = { f: 0, m: 0 }; begin(s, a); s.q.from = s.q.done = st.total - SETS[i]; if (st.id === 'push' || st.id === 'pull') s.q.len = Math.round(s.q.from / 12.5); s.enter = { i }; }
  }
  const SIM = .8;                                          // a block that played itself is worth this share of doing it yourself
  function drill(s, a, inp, dt) {
    const d = s.dr, b = d.now; if (d.free) return practise(s, a, inp, dt); if (!b) return;
    if (d.auto) d.sim = 1;
    if (d.wait > 0) { d.wait -= dt; a.speed *= .9; a.I += (.3 - a.I) * Math.min(1, dt * 2); a.D = a.I; if (d.wait <= 0) say(s, 'Go', 'big'); return; }
    d.t += dt; let over = false, q = 0;
    if (b.t === 'run') {
      track(s, a, inp, dt); d.m += Math.max(0, a.speed) * Math.abs(Math.cos(a.hd)) * scaleK(s) * dt; const inn = a.hr >= b.hr[0] && a.hr <= b.hr[1]; if (inn && d.t > 1) d.set = 1; if (d.set || d.t > 7) { d.all += dt; if (inn) d.good += dt; }      // the heart needs a few seconds to get there
      if (d.m >= b.m) { over = true; d.track = a.dist % C.L; d.set = 0; q = d.all > 0 ? d.good / d.all : 0; }
    } else if (b.t === 'cones') {
      roam(s, a, inp, dt); const c = d.cones[d.c]; if (hyp(a.x - c.x, a.z - c.z) < 1.15) { d.c++; const n = d.cones[d.c]; if (n) { a.run = a.zi = n.i; say(s, `Cone ${d.c} of ${d.cones.length}`, 'good'); } else { over = true; q = clamp(1 - (d.t / d.par - 1) * 1.1, .15, 1); } }
    } else {
      station(s, a, inp, dt); if (STATIONS[b.i].type === 'carry' && s.phase === 'station') { d.all += dt; if (!s.q.down && Math.abs(s.q.b) < .6) d.good += dt; }
      if (s.phase !== 'station') { over = true; const clean = d.all > 0 ? d.good / d.all : 0; q = clean * .75 + .25 * clamp(1 - (d.t / d.par - 1.15) * .8, 0, 1); }
    }
    if (over) { d.out.push({ q: clamp(q, 0, 1) * (d.sim ? SIM : 1), t: d.t, w: Math.max(4, d.t), name: blockName(s, b) }); nextBlock(s); }
  }
  const blockName = (s, b) => b.t === 'run' ? `${b.m >= 1000 ? b.m / 1000 + ' km' : b.m + ' m'} run` : b.t === 'cones' ? `${b.n} cones` : `${b.n} ${STATIONS[b.i].unit === 'reps' ? '' : STATIONS[b.i].unit + ' '}${STATIONS[b.i].name.toLowerCase()}`;

  const NONE = { x: 0, y: 0, A: 0 };
  // inputs: one entry per athlete: x and y from the stick, t (turn, players only) with help on or off, A (held), pA pL pR pC (just pressed), U D (effort), pS (swap)
  function step(s, inputs, dt) {
    if (s.done) return; const k = scaleK(s), r = k * dt, act = active(s); s.dt = dt; s.t += r;
    for (const o of s.amb) o.s = (o.s + o.v * dt) % TRACK.L;
    const w = worker(s), at = s.phase === 'station';
    if (at && s.swapT > 0) { s.swapT -= dt; if (w.ctl !== 'net' && STATIONS[s.i].type !== 'carry') walkTo(w, w.tx, w.tz, 5, dt, w.view); }
    if (at && w.ctl === 'net') { const q = s.q, st = STATIONS[s.i]; q.bt += dt; q.since += dt; q.rec = Math.max(0, q.rec - dt); q.beat = Math.min(3, q.beat + dt / BEAT.len); if (q.drive) q.m = Math.min(1.4, q.m + dt / (st.drive || 1)); w.stride += dt * .8; }   // keep a teammate moving between updates
    if (s.tagT > 0) s.tagT -= dt;
    for (const n of act) {
      const a = s.team[n], inp = inputs[n] || NONE; if (a.ctl === 'net') { if (a.where === 'track' && !a.fin && !a.lost) { const len = runLen(a.run); a.dist = Math.min(len - .01, a.dist + ground(s, a) * Math.cos(a.hd || 0) * dt); pose(a); a.stride += dt * (a.speed > .25 ? cadence(ground(s, a)) : 0); }
        else if (a.where === 'zone' && s.phase === 'run' && !a.fin && !a.lost && a.speed > .25) { const v = ground(s, a); a.x += Math.sin(a.h) * v * dt; a.z -= Math.cos(a.h) * v * dt; a.stride += dt * cadence(v); }      // a live partner keeps running between updates in the transition zone too
        continue; }
      a.effort = clamp(a.effort + ((inp.U ? 1 : 0) - (inp.D ? 1 : 0)) * .4 * dt, .5, 1.2);
      if (a.fin) { a.speed *= .95; a.I = .3; continue; }
      if (inp.pS && a.ctl === 'me') swap(s);
      if (s.dr) { drill(s, a, inp, dt); break; }
      if (at && s.phase === 'station') {
        if (a === worker(s)) { if (s.swapT <= .25) station(s, a, inp, dt); }
        else { const p = restSpot(s, worker(s)); walkTo(a, p.x, p.z, 4.6, dt, Math.atan2(worker(s).x - a.x, -(worker(s).z - a.z))); a.I += (.25 - a.I) * Math.min(1, dt); a.D = 0; }
      } else if (a.where === 'track') track(s, a, inp, dt);
      else {
        const wait = s.phase === 'run' && a.run === s.i && a.zi === s.i && a.lap;
        roam(s, a, inp, dt); if (a.where !== 'zone') continue;
        if (wait && s.i < 8) {
          const lead = s.format === 'doubles' ? s.team[s.work] : a, m = markOf(s, s.i, lead), here = hyp(a.x - m.x, a.z - m.z) < 1;
          if (here && a === lead) { const mate = s.format === 'doubles' && s.team[1 - n]; if (!mate || (mate.where === 'zone' && mate.zi === s.i && mate.lap)) { begin(s, a); break; } else if (!a.asked && a.ctl === 'me') { a.asked = 1; say(s, 'Both of you must be here before you start', 'info'); } }
        } else if (a.zi === a.run && !a.lap && a.run < 8) {
          const m = markOf(s, a.run, a); if (hyp(a.x - m.x, a.z - m.z) < 1 && inp.pA) {      // starting with laps missing: the judges add 3, 5 or 7 minutes a lap, by how many laps make 1 km
            const N = clamp(Math.round(C.laps[a.run]), 1, 4), min = [0, 0, 7, 5, 3][N]; a.lap = true; if (!min) disqualify(s, 'started ' + STATIONS[a.run].name + ' without running the lap before it'); else penalty(s, a, min * 60 * a.miss, `ran ${a.miss} ${a.miss === 1 ? 'lap' : 'laps'} too few`); a.miss = 0;
          }
        }
        if (a.run > a.zi && handsOver(s, a) && s.tagT <= 0) { const t = tagSpot(); if (hyp(a.x - t.x, a.z - t.z) < 1.1) { tag(s, a); break; } }
      }
    }
    if (s.swapQ && s.phase === 'station' && s.q.rec <= .05) swap(s);
    if (s.format === 'doubles' && s.phase === 'run') gaps(s);
    for (const [n, a] of s.team.entries()) if (a.ctl !== 'net') { if (!act.includes(n)) a.I = .3; body(s, a, r); }

    // splits and clock
    const seg = s.phase === 'station' ? 'station' : active(s).some(n => s.team[n].where === 'track' && !s.team[n].fin && s.team[n].run < 8) ? 'run' : 'zone';
    if (at && s.phase !== 'station') { s.sts.push(s.segT + r); s.segT = 0; } else if (!at && s.phase === 'station') { s.runs.push(s.runT); s.runT = 0; s.segT = 0; }
    if (seg === 'station') s.segT += r; else if (seg === 'run') s.runT += r; else s.zoneT += r;
    s.seg = seg; if (s.tEnd !== undefined) s.t = s.tEnd; s.pen = s.team.reduce((p, a) => p + a.pen, 0); s.clock = s.t + s.pen;
    if (s.dr) s.clock = s.t;
    if (!s.dr && active(s).every(n => s.team[n].fin) && (!s.follow || s.tEnd !== undefined)) { s.done = true; s.epoch++; say(s, 'Finish', 'big'); }
    const me = progress(s); let place = 1; for (const a of s.ai) if (s.done ? a.total < s.clock : (p => p.k + p.f)(aiAt(a, s.clock)) > me) place++;
    s.place = place; if (s.done && !s.dr) s.results = board(s);
  }
  // Where this race is heading: the time so far, and the rest at the same form. Early on the forecast leans on what the team's fitness is good for.
  const SHARE = [.058, .044, .043, .059, .066, .031, .063, .068], RUNS = .071;      // each part's share of a race, measured with computer athletes from level 3 to 9
  function forecast(s) {
    const p = Math.min(16, progress(s)), k = Math.min(15, Math.floor(p)), par = parOf(s.format, s.division, s.team.reduce((x, a) => x + fitness(a.lv), 0) / s.team.length); let f = 0; for (let i = 0; i <= k; i++) f += (i % 2 ? SHARE[i >> 1] : RUNS) * (i < k ? 1 : p - k);
    return p >= 16 ? s.clock : s.clock + par * (1 - f) * (s.t + 700) / (par * f + 700);
  }
  const board = s => [{ name: s.format === 'solo' ? 'You' : 'Your team', t: s.clock, me: 1, out: !!(s.dq || s.ooc) }].concat(s.ai.map(a => ({ name: a.name, t: a.total, note: a.lv ? `Level ${a.lv}, ${a.plan}` : '' }))).sort((a, b) => (a.out ? 1e9 : a.t) - (b.out ? 1e9 : b.t));
  const place = (b, a) => { const g = C.arch.out; b.run = a.run; b.zi = a.zi; b.where = 'zone'; b.lap = false; b.seen = 0; b.x = g.x + g.nx * 1.5 + g.dx * .3; b.z = g.z + g.nz * 1.5 + g.dz * .3; b.view = b.h = g.view + PI; b.vx = b.vz = 0; b.speed = b.hd = b.tw = b.own = 0; b.leaveT = 0; b.dist = 0; };
  function tag(s, a) {                                     // relay hand-over by high five in the Transition Zone
    const n = s.legs[a.run], b = s.team[n]; if (b.ctl !== 'net') place(b, a); a.I = .4; s.act = n; s.tagT = .55; s.epoch++;
    say(s, b.ctl === 'me' ? 'High five: your leg' : 'High five: ' + b.name + ' is off', 'big');
  }
  const legsOf = (s, n) => s.legs.flatMap((x, i) => x === n ? [i] : []);
  const handsOver = (s, a) => s.format === 'relay' && a.run < 8 && s.team[s.legs[a.run]] !== a;      // the next kilometre belongs to someone else

  // ---------- sharing a race with live teammates. Each browser moves its own athlete; whoever is working owns the station and the clock. ----------
  const AK = ['run', 'zi', 'dist', 'd', 'x', 'z', 'h', 'view', 'speed', 'effort', 'hr', 'burn', 'legs', 'arms', 'I', 'stride', 'pen', 'gapN', 'wearL', 'wearA', 'heavy', 'reds', 'cup', 'hd'], AB = ['lap', 'fin', 'red'];
  const QK = ['i', 'done', 'cyc', 'side', 'beat', 'b', 'bv', 'down', 'lift', 'ret', 'drive', 'm', 'rec', 'recMax', 'last', 'len', 'sz', 'on', 'box', 'pile', 'stop', 'stopWhy', 'bt', 'bh', 'bok', 'nr', 'flow', 'since', 'drop', 'hitAt', 'turn', 'coil'], RK = ['i', 'phase', 'act', 'work', 't', 'faults', 'warns', 'noReps', 'swaps', 'segT', 'runT', 'zoneT', 'dq', 'ooc', 'done'];
  const num = v => typeof v === 'number' ? Math.round(v * 1000) / 1000 : v, fin = v => typeof v === 'number' && isFinite(v) ? v : 0, txt = (v, n) => String(v === undefined || v === null ? '' : v).slice(0, n);
  const packA = a => [a.where === 'zone' ? 1 : 0, AB.reduce((n, k, i) => n | (a[k] ? 1 << i : 0), 0), ...AK.map(k => num(a[k])), a.log.slice(-8).map(l => [Math.round(l.at), l.where, l.why, l.secs])];
  function unpackA(a, p) { if (!Array.isArray(p) || p.length < AK.length + 2) return; a.where = p[0] ? 'zone' : 'track'; AB.forEach((k, i) => { a[k] = !!(p[1] >> i & 1); }); AK.forEach((k, i) => { a[k] = fin(p[i + 2]); }); a.run = clamp(a.run | 0, 0, 8); a.zi = clamp(a.zi | 0, 0, 7); a.dist = clamp(a.dist, -5, 1600); if (Array.isArray(p[p.length - 1])) a.log = p[p.length - 1].slice(0, 8).map(l => ({ at: fin(l[0]), where: txt(l[1], 24), why: txt(l[2], 60), secs: clamp(fin(l[3]), 0, 600), who: a.name })); }
  const packR = s => [s.epoch, ...RK.map(k => num(s[k])), QK.map(k => num(k === 'done' && s.phase === 'station' && STATIONS[s.i].id === 'wall' ? s.q.done + s.q.pend : s.q[k])), [s.hits.f, s.hits.m], s.runs.map(Math.round), s.sts.map(Math.round), s.tagT > 0 ? 1 : 0];
  function adopt(s, p) {                                   // take over a newer shared state, and put my own athlete where that state needs them
    if (!Array.isArray(p) || p.length < RK.length + 6) return; const o = {}; RK.forEach((k, i) => { o[k] = p[i + 1]; }); if (!(o.i >= 0 && o.i <= 8) || (o.phase !== 'run' && o.phase !== 'station') || (o.phase === 'station' && o.i > 7)) return;
    const was = { i: s.i, phase: s.phase, act: s.act, work: s.work }, n = s.team.length, late = Math.abs(fin(o.t) - s.t) > 4; s.epoch = fin(p[0]); s.i = o.i | 0; s.phase = o.phase; s.act = clamp(o.act | 0, 0, n - 1); s.work = clamp(o.work | 0, 0, n - 1); if (late || o.done) s.t = fin(o.t); if (o.done) s.tEnd = s.t;
    for (const k of ['faults', 'warns', 'noReps', 'swaps', 'segT', 'runT', 'zoneT']) s[k] = fin(o[k]); if (o.dq) s.dq = txt(o.dq, 90); if (o.ooc) s.ooc = true;
    const q = fresh(Math.min(7, s.i)), v = p[RK.length + 1]; QK.forEach((k, i) => { if (v && v[i] !== undefined && v[i] !== null) q[k] = typeof q[k] === 'string' ? txt(v[i], 10) : typeof q[k] === 'boolean' ? !!v[i] : fin(v[i]); }); q.pend = 0; s.q = q;
    s.hits = { f: fin(p[RK.length + 2]?.[0]), m: fin(p[RK.length + 2]?.[1]) }; for (const [k, z] of [['runs', RK.length + 3], ['sts', RK.length + 4]]) if (Array.isArray(p[z])) s[k] = p[z].slice(0, 8).map(fin);
    if (s.i > was.i || (was.phase === 'station' && s.phase === 'run')) { for (const k of s.format === 'relay' ? [was.act] : s.team.keys()) { const a = s.team[k]; if (a.ctl === 'net') continue; a.run = s.i; a.zi = s.i - 1; a.where = 'zone'; a.lap = false; a.seen = 0; a.view = C.B[Math.max(0, s.i - 1)].r + PI; a.vx = a.vz = 0; a.leaveT = 0; a.asked = 0; } say(s, STATIONS[Math.max(0, s.i - 1)].name + ' done', 'big'); }
    if (was.phase === 'run' && s.phase === 'station') { for (const a of s.team) if (a.ctl !== 'net') { a.vx = a.vz = 0; a.D = a.I; a.leaveT = 0; } say(s, 'Go: ' + STATIONS[s.i].name, 'big'); }
    if (s.format === 'relay' && s.act !== was.act) { const a = s.team[was.act], b = s.team[s.act]; s.tagT = .55; if (b.ctl !== 'net') { place(b, a); b.run = s.i; b.zi = s.i - 1; } say(s, b.ctl === 'me' ? 'High five: your leg' : 'High five: ' + b.name + ' is off', 'big'); }
    if (s.format === 'doubles' && s.phase === 'station' && s.work !== was.work && was.phase === 'station') { const to = s.team[s.work], from = s.team[1 - s.work]; s.swapT = .9; to.D = to.I; to.view = from.view; to.tx = from.x; to.tz = from.z; to.vx = to.vz = 0; say(s, to.ctl === 'me' ? 'Your turn' : to.name + ' takes over', 'info'); }
  }

  const fmt = t => { t = Math.max(0, Math.round(t)); const h = Math.floor(t / 3600), m = Math.floor(t / 60) % 60, x = t % 60; return (h ? h + ':' + String(m).padStart(2, '0') : m) + ':' + String(x).padStart(2, '0'); };

  // A race saved before two of its fields got new names goes on just the same.
  function renew(s) { if (!s || typeof s !== 'object') return null; const o = 'ro' + 'x'; if (o in s) { s.zoneT = s[o]; delete s[o]; delete s[o + 'T']; } if (s.tp && o in s.tp) { s.tp.zone = s.tp[o]; delete s.tp[o]; } return s; }
  root.Sim = { renew, cadence, ground, ZONE_V, packA, unpackA, packR, adopt, create, step, goal, fmt, trackPos, laneAt, aiAt, gaps, rivalD, traffic, progress, zone, eff, muscle, fatigue, swap, active, worker, loads, divOf, scaleK, markOf, restSpot, pushSpot, boxOf, legsOf, handsOver, isLegs, claimLegs, fillLegs, board, baseV, walkTo, turnTo, pose, runFrom, runLen, use, course, minutes, forecast, parOf, levelFor, fitness, zoneK, errand, tagSpot, RIV, get C() { return C; },
    wrap, SIM, SETS, SKILLS, EVEN, fx, levels, CUP, ahead, blockName, PAUSE, TRACK, RUN_M, FAST_PACE, FORMATS, TARGET, BUILDS, STATIONS, BEAT, LANE, SLED, ROPE, TWEAK };
})(typeof window === 'undefined' ? globalThis : window);
