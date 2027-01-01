/* Live teammates. Everyone who has this page open shares one lobby; players who pick the same format, division and
   race length are put in a team, then that team gets a room of its own. Everything another player sends is untrusted. */
window.Live = (() => {
  'use strict';
  const S = Sim, clip = (v, n) => String(v == null ? '' : v).replace(/[^\p{L}\p{N} .'_-]/gu, '').trim().slice(0, n), num = v => typeof v === 'number' && isFinite(v) ? v : 0;
  const WAIT = 25000, PICK = 30000; let draft = null; let room = null, tried = null, team = null, seat = 0, seats = [], seek = null, un = [], race = null, sent = 0, gone = {}, hello = 0;
  const ready = () => tried ||= (async () => { try { room = await Host.room() || null; } catch { room = null; } return !!room; })();
  const mine = p => p.mine, list = r => r ? r.peers() : [];
  const me = r => list(r).find(mine);
  const profile = q => q && typeof q === 'object' && q.v === 7 && Rank.has(q.e) && S.FORMATS[q.f] && S.FORMATS[q.f].divs[q.d] ? { f: q.f, d: q.d, K: num(q.K), e: q.e, c: Venues.has(q.c) ? q.c : '', sex: q.sex === 'f' ? 'f' : 'm', b: S.BUILDS[q.b] ? q.b : 'hybrid', n: clip(q.n, 14) || 'Racer', l: S.levels(q.l), t: num(q.t) } : null;      // relay picks travel later, in the team room
  const queue = () => list(room).map(p => ({ peer: p.peer, me: mine(p), q: profile(p.presence?.q) })).filter(x => x.q && x.q.f === seek.q.f && x.q.d === seek.q.d && x.q.K === seek.q.K && x.q.e === seek.q.e).sort((a, b) => a.q.t - b.q.t || (a.peer < b.peer ? -1 : 1));

  function fill() {                                        // oldest first, one place per sex the division asks for
    const want = S.FORMATS[seek.q.f].divs[seek.q.d].sex.split(''), out = want.map(() => null); for (const x of queue()) { const k = want.findIndex((s, i) => !out[i] && s === x.q.sex); if (k >= 0) out[k] = x; } return { want, out };
  }
  function look() {
    if (!seek || seek.done) return; const { want, out } = fill(), got = out.filter(Boolean), lead = got.slice().sort((a, b) => a.q.t - b.q.t || (a.peer < b.peer ? -1 : 1))[0], full = got.length === want.length, old = Date.now() - seek.q.t;
    for (const p of list(room)) { const g = p.presence?.go; if (g && typeof g === 'object' && !mine(p) && Array.isArray(g.s) && g.to === key() && g.s.some(x => x && x[0] === me(room)?.peer) && Math.abs(num(g.t) - Date.now()) < 6e5 && num(g.t) >= seek.q.t - 1500) return enter(g); }
    seek.on({ want, names: out.map(x => x && (x.me ? 'You' : x.q.n)), left: Math.max(0, Math.ceil((WAIT - old) / 1000)), lead: !!lead?.me, count: got.length, venue: lead?.q.c || seek.q.c });
    if (lead?.me && got.length > 1 && (full || old > WAIT || seek.now)) {
      const mates = { f: ['Mira', 'Tess', 'Ines', 'Noor'], m: ['Leo', 'Ravi', 'Emil', 'Kofi'] }, g = { id: 'team-' + Math.random().toString(36).slice(2, 10), to: key(), t: Date.now(), c: seek.q.c, seed: 1 + Math.floor(Math.random() * 1e6), s: out.map((x, i) => x ? [x.peer, x.q.n, x.q.sex, x.q.b, x.q.l] : ['', mates[want[i]].pop(), want[i], 'hybrid']) };
      room.presence({ go: g, q: null }); enter(g);
    }
  }
  const key = () => [seek.q.e, seek.q.f, seek.q.d, seek.q.K].join('/');
  async function enter(g) {
    const q = seek.q, on = seek.on, go = seek.go, F = S.FORMATS[q.f]; seek.done = true; const my = me(room)?.peer, want = F.divs[q.d].sex;
    seats = g.s.slice(0, F.size).map((x, i) => ({ peer: String(x[0] || ''), name: clip(x[1], 14) || 'Racer', sex: want[i], build: S.BUILDS[x[3]] ? x[3] : 'hybrid', lv: x[4] && typeof x[4] === 'object' ? S.levels(x[4]) : null })); seat = seats.findIndex(x => x.peer === my);
    if (seat < 0 || seats.length !== F.size || !/^team-[a-z0-9]{4,12}$/.test(g.id)) { seek.done = false; return; }
    try { team = await room.join(g.id); } catch { seek = null; on({ error: 1 }); return; }
    if (!seek) { team.leave(); team = null; return; }
    clearInterval(seek.iv); un.forEach(f => f()); un = []; seek = null; hello = Date.now(); gone = {}; setTimeout(() => room?.presence({ q: null, go: null }), 4000);
    const cfg = Object.assign(Rank.setup(q.e, Venues.has(g.c) ? g.c : 'birmingham', q.f, q.d, S.FORMATS), { format: q.f, K: q.K, seed: 1 + (num(g.seed) | 0) % 1e6, live: true, team: seats.map((x, i) => ({ name: i === seat ? 'You' : x.name, sex: x.sex, build: x.build, lv: x.lv, ctl: i === seat ? 'me' : 'net' })) });
    if (q.f === 'relay') { draft = { on, go, cfg, ok: 0, end: hello + PICK, c: (q.p || []).slice(0, 2).map(i => [i, q.t]) }; un.push(team.onPeers(board)); draft.iv = setInterval(board, 250); team.presence({ v: 7, seat, c: draft.c, ok: 0 }); board(); }
    else begin(cfg, go);
  }
  function begin(cfg, go) { hello = Date.now(); un.push(team.onPeers(() => heard())); team.presence({ v: 7, seat, r: null, a: null, c: null, ok: null, rdy: 1 }); go(cfg); }

  // ---------- relay: the team shares one board of eight stations before the start ----------
  const asks = c => Array.isArray(c) ? c.slice(0, 2).filter(x => Array.isArray(x)).map(x => [num(x[0]), num(x[1])]) : [];
  function board() {
    if (!draft || draft.busy) return; const d = draft, on = here(), tell = x => { d.busy = 1; team.presence(x); d.busy = 0; },      // sharing something calls this again at once
      h = host(), now = Date.now(), done = l => { if (draft !== d) return; clearInterval(d.iv); draft = null; begin(Object.assign(d.cfg, { legs: l.slice() }), d.go); };
    for (const k in on) { const l = on[k].presence.legs; if (+k === h && h !== seat && S.isLegs(l)) return done(l); }
    const got = S.claimLegs(seats.map((x, k) => k === seat ? d.c : asks(on[k]?.presence.c))), people = seats.map((x, k) => !!x.peer && present(k)), ready = seats.map((x, k) => k === seat ? !!d.ok : !!on[k]?.presence.ok);
    const kept = d.c.filter(([i]) => got.legs[i] === seat); if (kept.length < d.c.length) { d.lost = d.c.find(([i]) => got.legs[i] !== seat)[0]; d.c = kept; d.ok = 0; tell({ c: d.c, ok: 0 }); }     // a teammate asked first
    if (h === seat && (people.every((p, k) => !p || ready[k]) || now > d.end)) { const l = S.fillLegs(got, people); tell({ legs: l }); return done(l); }
    d.on({ board: got.legs, names: seats.map((x, k) => k === seat ? 'You' : people[k] ? x.name : ''), seat, ready, lost: d.lost, left: Math.max(0, Math.ceil((d.end - now) / 1000)) });
  }
  function take(i) {                                       // tap a free station to take it, one of mine to give it back
    if (!draft) return; const d = draft, mine = d.c.findIndex(x => x[0] === i); if (mine >= 0) d.c.splice(mine, 1); else { if (d.c.length > 1) d.c.shift(); d.c.push([i, Date.now()]); } d.ok = 0; d.lost = undefined; team.presence({ c: d.c, ok: 0 }); board();
  }
  function agree() { if (!draft) return; draft.ok = 1; team.presence({ ok: 1 }); board(); }

  function find(q, on, go) { stop(); q = Object.assign({ v: 7, t: Date.now() }, q, { n: clip(q.n, 14) || 'Racer' }); seek = { q, on, go, now: false, done: false }; room.presence({ q, go: null }); un.push(room.onPeers(look)); seek.iv = setInterval(look, 500); }
  function stop() { if (seek) { clearInterval(seek.iv); seek = null; room?.presence({ q: null, go: null }); } if (draft) { clearInterval(draft.iv); draft = null; } un.forEach(f => f()); un = []; if (team) { team.leave(); team = null; } race = null; }

  // ---------- during the race ----------
  const here = () => { const now = Date.now(), on = {}; for (const p of list(team)) { const k = p.presence?.seat; if (seats[k]?.peer === p.peer) on[k] = p; } seats.forEach((x, k) => { if (on[k] || k === seat) gone[k] = now; }); return on; };
  const present = k => k === seat || (!!seats[k].peer && Date.now() - (gone[k] || hello) < 6000), host = () => seats.findIndex((x, k) => x.peer && present(k));
  // everyone ready? The race starts together a moment after the last one arrives.
  function ok() { const on = here(); return seats.every((x, k) => !x.peer || k === seat || on[k]?.presence.rdy) || Date.now() - hello > 9000; }
  function bind(s) { race = s; mark = 0; lastR = null; own(); }
  function own() { const h = host(); race.follow = race.format === 'doubles' && h !== seat;   // one clock stops the race for both
    race.team.forEach((a, k) => { const c = k === seat ? 'me' : seats[k].peer && present(k) ? 'net' : h === seat ? 'ai' : 'net'; if (c !== a.ctl) { if (a.ctl === 'net' && c === 'ai' && seats[k].peer) { race.ev.push({ text: a.name + ' left, a computer takes over', kind: 'info' }); join(race, a); } a.ctl = c; } a.lost = c === 'net' && !!seats[k].peer && k !== seat && Date.now() - (gone[k] || hello) > 700; }); }
  function join(s, a) {                                    // a stand-in starts beside the partner, not where the connection dropped
    if (s.format !== 'doubles' || s.phase !== 'run') return; const m = s.team[1 - s.team.indexOf(a)], n = a.run + a.dist / 1e3, h = m.run + m.dist / 1e3; if (m.where !== 'track' || (a.where === 'track' && n >= h)) return;
    a.where = 'track'; a.run = m.run; a.zi = m.zi; a.dist = Math.max(0, m.dist - 1.5); a.d = m.d + (m.d > 0 ? -1 : 1); a.lap = false; a.speed = m.speed; a.gapSt = 0; }
  const boss = s => s.phase === 'station' || s.format === 'relay' ? s.team.indexOf(S.worker(s)) : host();
  function heard() {
    if (!race) return; const s = race, on = here(); own();
    for (const k in on) { if (+k === seat) continue; const P = on[k].presence, a = P.a; if (a && typeof a === 'object') for (const n in a) if (s.team[n]?.ctl === 'net' && (+n === +k || !seats[n].peer || !present(+n))) S.unpackA(s.team[n], a[n]); }
    let best = null, from = -1; for (const k in on) { if (+k === seat) continue; const r = on[k].presence.r; if (Array.isArray(r) && num(r[0]) > s.epoch && (!best || r[0] > best[0])) { best = r; from = +k; } }
    if (!best) { const b = boss(s), o = Object.keys(on).find(k => +k !== seat && (+k === b || (s.team[b].ctl === 'net' && !seats[b].peer && +k === host()))); if (o !== undefined && s.team[b].ctl === 'net') { const r = on[o].presence.r; if (Array.isArray(r) && num(r[0]) === s.epoch) best = r; } else if (host() !== seat && s.phase === 'run' && s.format === 'doubles') { const r = on[host()]?.presence.r; if (Array.isArray(r) && num(r[0]) === s.epoch) best = r; } }
    if (best && best !== lastR) { lastR = best; S.adopt(s, best); mark = s.epoch; }
  }
  let mark = 0, lastR = null;
  function tick(now) {                                     // share my athlete, and the race when it is mine to share
    if (!race || !team || now - sent < 80) return; sent = now; own(); const s = race, a = {}; s.team.forEach((x, k) => { if (x.ctl !== 'net') a[k] = S.packA(x); });
    const b = boss(s), lead = s.team[b].ctl !== 'net' && (s.phase === 'station' || s.format === 'relay' || host() === seat); const send = lead || s.epoch > mark;   // the one in charge, or whoever just changed something
    const o = { a }; if (send) o.r = S.packR(s); team.presence(o).catch(() => {}); heard();
  }
  return { ready, find, stop, take, agree, startNow() { if (seek) { seek.now = true; look(); } }, ok, bind, tick, here, get on() { return !!team; }, get seat() { return seat; }, link: () => !!room?.connected() };
})();
