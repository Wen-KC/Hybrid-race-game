/* World ranking, points and the events they open. The rivals on the ranking are simulated. No drawing here. */
(function (root) {
  'use strict';
  // base: points for a win. field: how many rivals, how far the best one is off a perfect race for an athlete of level at, and the gap between places. No at: a start wave of your own level.
  // lv: the level all four skills must have reached to enter. Entering is not winning: at says what the front of the race takes.
  const EVENTS = {
    city: { name: 'City race', base: 105 },
    elite: { name: 'Elite Final', base: 110, need: [190, 190], lv: 5, venues: ['hamburg', 'london-excel', 'bangkok', 'las-vegas', 'lyon'], pro: 1, field: { n: 14, best: 0, step: .008, at: 9.4 } },
    asia: { name: 'Asian Championship', base: 108, need: [280, 240], lv: 6, venues: ['brisbane'], field: { n: 14, best: 0, step: .011, at: 9 } },
    worlds: { name: 'World Championship', base: 115, need: [370, 285], lv: 7, venues: ['hong-kong'], field: { n: 14, best: 0, step: .007, at: 9.8 } }
  };
  const YEAR = 365 * 864e5, best = f => f === 'solo' ? 5 : 3, keyOf = (f, d) => f + '/' + d, has = k => Object.prototype.hasOwnProperty.call(EVENTS, k);

  // Points for one finish: the winner takes the event's base, second five fewer, everyone else that share of the winner's time. A fast race counts half.
  function points(ev, place, own, winner, fast) {
    const b = EVENTS[ev].base, p = place === 1 ? b : place === 2 ? b - 5 : Math.min(b - 6, (b - 5) * winner / own); return Math.round((own > winner * 1.35 ? 0 : p) * (fast ? .5 : 1));
  }
  const clean = l => (Array.isArray(l) ? l : []).filter(r => r && has(r.e) && r.p > 0 && r.pts >= 0 && r.pts <= 115 && r.at > 0);
  const live = (l, now) => clean(l).filter(r => now - r.at < YEAR);
  const total = (l, f, now) => live(l, now).map(r => r.pts).sort((a, b) => b - a).slice(0, best(f)).reduce((a, b) => a + b, 0);

  const FIRST = ['Anika', 'Bram', 'Celia', 'Dario', 'Elin', 'Farid', 'Greta', 'Hugo', 'Imani', 'Joao', 'Keiko', 'Lars', 'Mina', 'Niko', 'Oriol', 'Petra', 'Quinn', 'Rosa', 'Sanjay', 'Tove', 'Umar', 'Vera', 'Wen', 'Yara', 'Zane'], LAST = 'ABCDEFGHJKLMNOPRSTVW';
  function field(f, d) {                                   // forty simulated athletes for one division, always the same ones
    let s = 17; for (const c of keyOf(f, d)) s = (s * 31 + c.charCodeAt(0)) % 2147483647; const rnd = () => (s = s * 16807 % 2147483647) / 2147483647, full = best(f) * 105, out = [];
    for (let i = 0; i < 40; i++) { const n = () => FIRST[rnd() * 25 | 0] + ' ' + LAST[rnd() * 20 | 0] + '.'; out.push({ name: f === 'solo' ? n() : f === 'doubles' ? n() + ', ' + n() : 'Team ' + FIRST[rnd() * 25 | 0], pts: Math.round(full * (1.03 - .0175 * i - rnd() * .012)) }); }
    return out.sort((a, b) => b.pts - a.pts);
  }
  const rankIn = (list, pts) => pts <= 0 ? 0 : pts < list[39].pts ? 41 + Math.round((list[39].pts - pts) / list[39].pts * 260) : 1 + list.filter(a => a.pts > pts).length;

  // Where a player stands in one division: points, world rank, and each event with what is still missing.
  function standing(l, f, d, now, lv) {      // lv: the athlete's lowest skill level
    now = now || Date.now(); const pts = total(l, f, now), list = field(f, d), rank = rankIn(list, pts), ran = live(l, now), top = ran.filter(r => r.p <= 3).sort((a, b) => a.p - b.p)[0], open = {};
    for (const k in EVENTS) { const E = EVENTS[k], need = E.need ? E.need[f === 'solo' ? 0 : 1] : 0, spot = !!top || (rank > 0 && rank <= 15), fit = !E.lv || lv === undefined || lv >= E.lv; open[k] = { need, spot, pts: pts >= need, fit, lv: E.lv || 0, open: !E.need || (spot && pts >= need && fit) }; }
    return { pts, rank, list, top, open, count: ran.length, best: best(f) };
  }
  // Elite Final races use Pro loads where the format has them.
  const division = (ev, f, d, F) => EVENTS[ev].pro && F[f].divs[d + 'Pro'] ? d + 'Pro' : d;
  // Everything the race needs for one event. Teams meet a slightly softer field, because a swap or a handover costs them time. rdiv: the division the points count in.
  function setup(ev, venue, f, d, F) {
    const E = EVENTS[ev], base = E.field || { n: 11, best: .012, step: .022 }; return { event: ev, venue: E.venues && !E.venues.includes(venue) ? E.venues[0] : venue, division: division(ev, f, d, F), rdiv: d, field: { n: base.n, best: base.best + { solo: 0, doubles: .028, relay: .015 }[f], step: base.step, at: base.at } };
  }
  const allowed = (ev, f, d, F) => ev !== 'elite' || (f !== 'relay' && new Set(F[f].divs[d].sex).size === 1);      // the Elite Final has no relay and no mixed division
  const add = (l, r) => clean(l).concat(r).sort((a, b) => a.at - b.at).slice(-60);
  root.Rank = { EVENTS, has, keyOf, points, total, field, standing, division, setup, allowed, add, best };
  if (typeof module !== 'undefined') module.exports = root.Rank;
})(typeof window === 'undefined' ? globalThis : window);
