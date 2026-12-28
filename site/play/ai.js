/* A player that needs no hands: drives computer teammates, and full test races. It only produces the same inputs a person gives. */
(function (root) {
  'use strict';
  const S = root.Sim || require('./sim.js') || root.Sim, clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  // skill: timing error (0 = perfect). plan: running and station effort.
  function Bot(o) { this.o = Object.assign({ err: .05, run: .93, work: .95, last: 1.0, seed: 3 }, o); this.r = this.o.seed; this.aim = .9; this.t = 0; this.tap = 0; this.f = 0; }
  Bot.prototype.rnd = function () { return (this.r = (this.r * 16807) % 2147483647) / 2147483647 * 2 - 1; };
  Bot.prototype.input = function (s, n, dt) {
    const a = s.team[n], o = this.o, i = { x: 0, y: 0, A: 0, pA: 0, pL: 0, pR: 0, pC: 0, U: 0, D: 0, pS: 0 }; this.t += dt; this.tap -= dt;
    const at = s.phase === 'station', mine = at && S.worker(s) === a; let want = at ? o.work : a.run >= 7 ? o.last : o.run;
    if (a.burn > 55) want -= .1; if (a.burn > 78) want -= .15; if (at && s.i === 7) want = Math.min(want, o.wall || .95);
    if (o.set) want = o.set;                                // the effort somebody chose, with no second thoughts
    if (s.format === 'doubles' && a.where === 'track' && n !== s.me) { const m = s.team[1 - n]; if (m.where === 'track' && m.run === a.run) { const g = (m.dist - a.dist) / S.runLen(a.run) * 1000; want = clamp(m.effort * S.baseV(s, m) / S.baseV(s, a) + g * .012, .55, 1.08); } else if (m.run === a.run && m.zi === m.run) want = 1.02; else if (m.run < a.run || m.zi < m.run) want = .6; }
    const mate = s.format === 'doubles' && s.team[1 - n], held = mate && a.where === 'track' && a.run < 8 && (mate.run < a.run || (mate.where === 'zone' && mate.zi < a.run) || (mate.where === 'track' && mate.run === a.run && a.dist > mate.dist)) ? (a.dist - (mate.where === 'track' ? mate.dist : 0)) / S.runLen(a.run) * 1000 : 0;
    if (want > a.effort + .02) i.U = 1; else if (want < a.effort - .02) i.D = 1;
    const go = (x, z, near) => { const dx = x - a.x, dz = z - a.z, d = Math.hypot(dx, dz), c = Math.cos(a.view), q = Math.sin(a.view); if (d < (near || .12)) return true; const g = Math.min(1, .35 + d) / d; i.x = (c * dx + q * dz) * g; i.y = (q * dx - c * dz) * g; if (Math.abs(i.y) < .001) i.y = .001; return false; };

    if (a.fin) return i;
    if (s.dr && !s.dr.free) { const b = s.dr.now; if (!b) return i; if (b.t === 'run') { const mid = (b.hr[0] + b.hr[1]) / 2; want = clamp((mid - 92 - a.burn * .1 - 2) / 84, .5, 1.15); if (b.hr[1] > 190) want = 1.1; i.U = want > a.effort + .02 ? 1 : 0; i.D = want < a.effort - .02 ? 1 : 0; } }
    if (a.where === 'track') {
      const len = S.runLen(a.run), left = s.dr ? 99 : len - a.dist, fast = a.speed > S.FAST_PACE * 1.01; let d = fast ? -1.8 : s.format === 'doubles' ? .1 + n * 1.2 : .7;
      const C = S.C, sg = a.run === 7 && C.zone ? 1 : -1; i.y = held > 24 ? .2 : held > 14 ? .45 : 1; if (left < 34) d = 2.75 * sg;
      else { const ws = S.runFrom(a.run) + a.dist; for (const p of [0, 1, 2]) { const block = S.traffic(s).some(t => { const g = (((t.s - ws) % S.TRACK.L) + S.TRACK.L) % S.TRACK.L; return g < 7 && Math.abs(t.d - d) < .75 && t.v < S.ground(s, a) + .3; }); if (!block) break; d = fast ? d + .8 : d > 1.4 ? .1 : d + .9; } }
      if (left < 2.2) i.y = left < -1.3 ? -.6 : .5; i.x = clamp((d - a.d) * 1.6, -1, 1) * C.side; return i;
    }
    if (mine) return this.work(s, a, i, go, dt);
    if (at) return i;
    const g = S.goal(s, n), C = S.C; if (!g) return i;
    if (s.dr) { const e = g.end, d = Math.hypot(a.x - e.x, a.z - e.z); go(d < 3 ? e.x : g.x, d < 3 ? e.z : g.z, .05); return i; }
    if (o.water && a.where === 'zone' && this.drink(s, a, i, go)) return i;
    if (g.k === 'tag') { go(g.away < 5 ? g.end.x : g.x, g.away < 5 ? g.end.z : g.z); return i; }
    if (g.k === 'out' || g.k === 'back') { const t = g.end; if (Math.hypot(a.x - t.x, a.z - t.z) < 2.4 && Math.abs((a.x - t.x) * t.dx + (a.z - t.z) * t.dz) < .8) go(t.x - t.nx * 2, t.z - t.nz * 2); else go(g.x, g.z, .05); return i; }
    if (g.k === 'finish') { const p = C.into(8, a.x, a.z), t = C.out(8, 0, -2); if (Math.abs(p.x) < 1.6 && p.z < 3) go(t.x, t.z); else go(g.x, g.z, .05); return i; }
    const near = g.away < 4 && Math.hypot(a.x - g.end.x, a.z - g.end.z) < 3.4, lead = s.format !== 'doubles' || a === s.team[s.work];
    if (lead) { if (near) go(g.end.x, g.end.z, .4); else go(g.x, g.z, .05); } else { const w = S.restSpot(s, g.end); if (near) go(w.x, w.z, .3); else go(g.x, g.z, .05); }
    return i;
  };
  // The same intentions through a player's controls: forward, back and turn. This is what drives your athlete while a run or a session is simulated.
  Bot.thumbs = (s, a, i) => {
    const at = s.phase === 'station' && S.worker(s) === a, st = S.STATIONS[Math.min(7, s.i)], o = Object.assign({}, i, { help: 1, t: 0 }); if (at && (s.q.on || (st.type !== 'alt' && st.type !== 'rope'))) return o;
    let turn, go; if (a.where === 'track') { turn = S.wrap(clamp(i.x * 1.1, -1.1, 1.1) - a.hd); if (Math.abs(i.x) < .12 && Math.abs(a.hd) < 1.2) turn = 0; go = i.y; }
    else { const d = Math.hypot(i.x, i.y); if (d < .03) return Object.assign(o, { x: 0, y: 0 }); turn = Math.atan2(i.x, i.y); go = Math.abs(turn) > 1 ? 0 : Math.min(1, d * 1.2); }
    const t = clamp(turn * 2.2, -1, 1); o.t = o.x = Math.abs(t) < .06 ? 0 : t; o.y = go; return o;
  };
  // Go for water when it is worth it: tired enough, not yet done here, and the table is not far off the way.
  Bot.prototype.drink = function (s, a, i, go) {
    const w = S.C.water; if (!w || a.run >= 8 || a.zi === 7 || (a.lap && a.run === a.zi && a.run > 6)) return false; if (a.cup > 0) { i.A = 1; return true; } if (a.sips || S.fatigue(a) < this.o.water) return false;
    if (a.wet) { i.A = i.pA = 1; return true; } const x = w.x + w.nx * 1.4, z = w.z + w.nz * 1.4, d = Math.hypot(a.x - x, a.z - z); if (d > 9 || (d > 2 && !this.clear(a, x, z))) return false; go(x, z, .1); return true;
  };
  Bot.prototype.clear = (a, x, z) => { for (let k = 1; k < 8; k++) { const p = { x: a.x + (x - a.x) * k / 8, z: a.z + (z - a.z) * k / 8 }, q = { x: p.x, z: p.z, run: a.run }; S.C.keep(q, a.zi); if (Math.hypot(q.x - p.x, q.z - p.z) > .05) return false; } return true; };
  Bot.prototype.work = function (s, a, i, walk, dt) {      // everything here is in the station's own frame
    const me = S.C.into(s.i, a.x, a.z), go = (x, z, near) => { const p = S.C.out(s.i, x, z); return walk(p.x, p.z, near); };
    const q = s.q, st = S.STATIONS[s.i], o = this.o, z = st.z && S.zone(s, a, st), rest = a.red || (a.burn > 88 && st.id !== 'wall');
    const hold = ok => { if (q.drive) { i.A = q.m < this.aim ? 1 : 0; } else if (q.rec <= 0 && !(q.stop > 0) && ok) { this.aim = st.type === 'rope' ? .98 - Math.abs(this.rnd()) * o.err * 2 : (z[0] + z[1]) / 2 + this.rnd() * o.err * (1 + S.fatigue(a)); i.A = i.pA = 1; } };
    if (st.type === 'hold') hold(!rest);
    else if (st.type === 'beat') { if (q.beat > 1.02 + this.rnd() * o.err && !rest) i[q.side === 'L' ? 'pR' : 'pL'] = 1; }
    else if (st.type === 'carry') { i.y = 1; i.x = clamp(-(q.b * 1.6 + q.bv * .7), -1, 1); if (q.ret) { if (Math.abs(q.b) < .25) i.pA = 1; } else if (q.down) { if (q.lift <= 0 && a.arms > 25) i.pA = 1; } else if (a.arms < 6) i.pA = 1; }
    else if (st.type === 'alt') {
      const p = S.pushSpot(q);
      if (q.on) { if (this.tap <= 0 && !rest) { this.tap = st.P + .02 + Math.abs(this.rnd()) * o.err; i[q.side === 'L' ? 'pR' : 'pL'] = 1; } }
      else { const behind = q.len % 2 ? me.z < q.sz - .7 : me.z > q.sz + .7; if (behind) go(0, p.z, .2); else if (Math.abs(me.x) < .95) go(1.15, me.z, .05); else go(1.15, p.z, .2); }
    } else {
      const b = S.boxOf(q);
      if (!q.on) { const inlane = Math.abs(me.x) < 1.05, pass = Math.abs(me.z - (b.line + b.dir * 1.2)) > 2.2; if (pass && inlane) go(1.35, me.z + b.dir * 2, .05); else if (pass) go(1.35, b.line + b.dir * 1.2, .2); else go(0, b.line + b.dir * 1.2, .1); return i; }
      if (q.pile > .55 && !q.drive) { i.pC = 1; return i; }
      if (q.drive) i.y = q.box < S.ROPE.box - .45 ? -1 : 0; else i.y = q.box > .75 ? 1 : 0;
      hold(!rest && (q.box < 1.25 || q.drive));
    }
    return i;
  };
  // Doubles, simulated: change over when the one working is clearly more tired than the one resting.
  Bot.prototype.relief = function (s, dt) {
    if (s.format !== 'doubles' || s.phase !== 'station') { this.on = 0; return 0; } this.on = s.swapT > 0 ? 0 : (this.on || 0) + dt; const w = s.team[s.work], r = s.team[1 - s.work];
    if (this.on < 5 || S.STATIONS[s.i].total - s.q.done < S.STATIONS[s.i].total * .1 || S.fatigue(w) - S.fatigue(r) < .16) return 0; this.on = 0; return 1;
  };
  root.Bot = Bot; if (typeof module !== 'undefined') module.exports = Bot;
})(typeof window === 'undefined' ? globalThis : window);
