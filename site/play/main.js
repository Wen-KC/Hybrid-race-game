/* Menus, controls, readouts, sound and the race loop. */
{
  const $ = id => document.getElementById(id), S = Sim, F = S.fmt, clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const is = x => matchMedia(x).matches, calm = is('(prefers-reduced-motion: reduce)'); let touch = is('(pointer: coarse)') || !is('(any-pointer: fine)');
  let s = S.create({}), mode = 'menu', w = null, count = 0, t = 0, acc = 0, last = 0, muted = false, toasts = [], bots = [], card = -1, choice = null;
  const load = k => { try { return JSON.parse(localStorage.getItem('hybrid-race.' + k)); } catch { return null; } };
  const save = (k, v) => { try { localStorage.setItem('hybrid-race.' + k, JSON.stringify(v)); } catch {} };
  const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text !== undefined) e.textContent = text; return e; };
  const me = () => s.team[s.me], key = (f, d) => f === 'solo' ? d : f + '/' + d, title = s => S.FORMATS[s.format].name + ' ' + S.divOf(s).name, where = s => (s.event === 'city' ? '' : Rank.EVENTS[s.event].name + ', ') + Venues.city(s.venue).city, many = (n, x) => n + ' ' + x + (n === 1 ? '' : 's');
  let best = load('best') || {}, won = load('awards') || {}, damp = Object.assign({ ski: 6, row: 6 }, load('damper')), record = load('rank') || {}, ath = Train.clean(load('athlete')), sess = null, guide = Guide((a, b) => touch ? a : b);

  // ---------- menu ----------
  const pick = (box, name, list, on) => { $(box).innerHTML = Object.entries(list).map(([k, v]) => `<label><input type="radio" name="${name}" id="${name}-${k}" value="${k}"${k === on ? ' checked' : ''}><span>${v.name || v}</span></label>`).join(''); };
  const prev = load('setup3') || {}; let liveOk = null;
  pick('fmts', 'format', S.FORMATS, S.FORMATS[prev.format] ? prev.format : 'solo'); pick('builds', 'build', S.BUILDS, S.BUILDS[prev.build] ? prev.build : 'hybrid');
  const SHORT = ['Ski machine', 'Sled push', 'Sled pull', 'Burpees', 'Row', 'Farmers', 'Lunges', 'Wall balls'];
  let picks = Array.isArray(prev.picks) ? [...new Set(prev.picks)].filter(i => Number.isInteger(i) && i >= 0 && i < 8).slice(0, 2) : [3, 7];      // relay: the two stations I want
  $('legs').innerHTML = SHORT.map((x, i) => `<label><input type="checkbox" id="leg-${i}" value="${i}"><span>${x}</span></label>`).join('');
  const paintPicks = () => { for (let i = 0; i < 8; i++) $('leg-' + i).checked = picks.includes(i); $('legNote').textContent = (picks.length > 1 ? 'You run the 1 km before each one too.' : picks.length ? 'Pick one more, or get a free one at the start.' : 'Pick two, or get two free ones at the start.'); };
  $('legs').addEventListener('change', e => { const i = +e.target.value; picks = picks.includes(i) ? picks.filter(x => x !== i) : [...picks, i].slice(-2); paintPicks(); }); paintPicks();
  if (prev.K === 14) $('len-fast').checked = true; if (prev.sex === 'm') $('sex-m').checked = true; if (prev.mates === 'ai') $('team-ai').checked = true; $('nick').value = String(prev.nick || '').slice(0, 14);
  const divs = f => pick('divs', 'division', S.FORMATS[f].divs, S.FORMATS[f].divs[prev.division] ? prev.division : Object.keys(S.FORMATS[f].divs)[0]);
  // ---------- where to race ----------
  const E = Rank.EVENTS, options = (box, list, on) => box.replaceChildren(...list.map(([v, n]) => { const o = el('option', '', n); o.value = v; o.selected = v === on; return o; })), LOCK = '<svg viewBox="0 0 12 14" aria-hidden="true"><path d="M3 6V4a3 3 0 0 1 6 0v2" fill="none" stroke="currentColor" stroke-width="1.8"/><rect x="1" y="6" width="10" height="7.5" rx="1.5" fill="currentColor"/></svg>';
  $('events').innerHTML = Object.entries(E).map(([k, e]) => `<label><input type="radio" name="event" id="event-${k}" value="${k}"${k === (Rank.has(prev.event) ? prev.event : 'city') ? ' checked' : ''}><span><b>${e.name}</b><small id="lock-${k}"></small></span></label>`).join('');
  let place = Venues.has(prev.venue) ? prev.venue : 'birmingham', site = '', later = 0; const eventNow = () => new FormData($('setup')).get('event');
  function places() {                                      // the city race goes anywhere, the big events only where they are held
    const v = E[eventNow()].venues, at = v ? (v.includes(place) ? place : v[0]) : place, c = Venues.city(at); $('landBox').hidden = !!v; $('townBox').querySelector('legend').textContent = v ? 'Venue' : 'City';
    options($('land'), Venues.COUNTRIES.map(x => [x, x]), c.country); options($('town'), v ? v.map(id => [id, [...new Set([Venues.city(id).city, Venues.city(id).country])].join(', ')]) : Venues.CITIES.filter(x => x.country === c.country).map(x => [x.id, x.city]), at); $('town').disabled = $('town').options.length < 2;
  }
  $('land').onchange = () => { place = Venues.CITIES.find(c => c.country === $('land').value).id; places(); }; $('town').onchange = () => { place = $('town').value; }; places();
  const SOURCE = { estimate: 'A course designed for this game. The city is real; the arena and its layout are not.' };
  function floorplan(id, quick) {
    if (site === id + quick) return; site = id + quick; const c = Venues.city(id), C = S.course(id, quick); $('plan').innerHTML = Plan.svg(C, 'Floor plan, ' + c.city); $('hallName').textContent = c.hall; $('source').textContent = (Venues.notes || SOURCE)[c.src]; $('source').className = 'note ' + c.src;
    $('lapNote').textContent = `The run loop goes ${C.side > 0 ? 'anticlockwise' : 'clockwise'}. Each 1 km run is ${lapsText(C)}.`; $('lenFull').textContent = `Full, ${S.minutes(id, 8)} min`; $('lenFast').textContent = `Fast, ${S.minutes(id, 14)} min`;
  }
  const lapsText = C => { const l = C.laps.slice(1, 7), n = Math.round(l[0] * 2) / 2; return n === 1 ? 'about one lap' : `about ${n} laps`; };
  // ---------- the world ranking ----------
  const stand = (f, d) => Rank.standing(record[Rank.keyOf(f, d)], f, d, undefined, Train.weakest(ath.lv));
  function ranking(c) {
    const st = stand(c.format, c.division), dv = Rank.allowed(c.event, c.format, c.division, S.FORMATS) ? Rank.division(c.event, c.format, c.division, S.FORMATS) : c.division, D = S.FORMATS[c.format].divs[c.division], name = S.FORMATS[c.format].name + ' ' + D.name, e = st.open[c.event], ok = Rank.allowed(c.event, c.format, c.division, S.FORMATS);
    for (const k in E) { const o = st.open[k].open && Rank.allowed(k, c.format, c.division, S.FORMATS); $('lock-' + k).innerHTML = k === 'city' ? 'Open to all' : o ? 'Unlocked' : LOCK + 'Locked'; }
    $('gate').hidden = e.open && ok; if (!ok) $('gate').replaceChildren(el('b', '', 'The Elite Final has no relay and no mixed division'), el('span', '', 'Pick Solo or Doubles, and a men\'s or women\'s division.'));
    else if (!e.open) $('gate').replaceChildren(el('b', '', `${E[c.event].name} is locked for ${name}`), el('span', e.spot ? 'yes' : '', 'Finish top 3 in this division, or reach the world top 15'), el('span', e.pts ? 'yes' : '', `Collect ${e.need} ranking points. You have ${st.pts}.`), el('span', e.fit ? 'yes' : '', `Train all four skills to level ${e.lv}. ` + (e.fit ? 'Done.' : `Still short: ${lacking(e.lv)}.`)), ...(e.fit ? [] : [Object.assign(el('button', '', 'Go to training'), { type: 'button', onclick: () => camp(true) })]));
    // what this athlete can do here, what the front of the field does, and what an hour takes
    { const L = S.fitness(ath.lv), R = Rank.setup(c.event, c.venue, c.format, c.division, S.FORMATS).field, front = S.parOf(c.format, dv, R.at || Math.max(5, L)) * (1 + R.best / S.FORMATS[c.format].divs[dv].top), mine = S.parOf(c.format, dv, L), need = Math.ceil(S.levelFor(c.format, dv, HOUR) * 2 - .1) / 2, about = t => { const m = Math.round(t / 60); return m >= 60 ? `${Math.floor(m / 60)}\u00a0h\u00a0${String(m % 60).padStart(2, '0')}` : m + '\u00a0min'; };
      $('aim').replaceChildren(el('b', '', `Your fitness: level ${L.toFixed(1)}`), el('span', '', `Paced well, ${c.format === 'solo' ? 'you are' : 'your team is'} good for about ${about(mine)} here. The winner is likely to need about ${about(front)}.`), el('span', '', mine < HOUR ? 'Under 60 minutes is on, if you judge the effort right.' : `Under 60 minutes takes about level ${need} and a race with few mistakes. Train to get there.`)); }
    $('rankHead').textContent = `World ranking, ${name}: ${st.pts ? `No. ${st.rank}, ${st.pts} points` : 'no points yet'}`;
    const row = (n, a, p, cls) => { const r = el('div', cls || ''); r.append(el('span', '', String(n)), el('span', '', a), el('b', '', String(p))); return r; }, list = st.list.slice(0, 15).map(a => [a.name, a.pts]), mine = [c.format === 'solo' ? 'You' : 'Your team', st.pts, 'me'];
    if (st.pts && st.rank <= 15) { list.splice(st.rank - 1, 0, mine); list.length = 15; } $('rankList').replaceChildren(...list.map(([a, p, m], i) => row(i + 1, a, p, m)), ...(st.pts && st.rank > 15 ? [row(st.rank, mine[0], st.pts, 'me')] : []));
    $('rankNote').textContent = `Your best ${st.best} results of the last 365 days count. A win gives 105 points in a city, 108 at the Asian Championship, 110 in the Elite Final and 115 at the World Championship. Fast races give half, so the championships take some full races. The other athletes are simulated.`; return e.open && ok;
  }
  const lacking = n => Train.KEYS.filter(k => Math.floor(ath.lv[k] + 1e-6) < n).map(k => `${Train.NAMES[k]} ${Math.floor(ath.lv[k] + 1e-6)}`).join(', ');
  // ---------- the athlete and the training plan ----------
  function skills(box, lv, was, sex) {                     // one tile for every skill: level, how far to the next one, and what that means on a real test
    box.replaceChildren(...Train.KEYS.map(k => {
      const v = lv[k], n = Math.floor(v + 1e-6), o = was ? was[k] : v, up = was && n > Math.floor(o + 1e-6), e = el('div', 'sk' + (up ? ' up' : '')), p = el('p'), u = el('u'), pc = x => n >= Train.TOP ? '100%' : Math.round((x - n) * 100) + '%', T = Train.TEST[k];
      p.append(el('span', '', Train.NAMES[k]), el('em', '', String(n))); p.firstChild.style.color = 'inherit'; u.style.setProperty('--p', up ? '0%' : pc(o)); u.style.setProperty('--q', pc(v)); e.append(p, u, el('span', '', was ? (up ? 'Level up. ' : v - o > .004 ? `+${(v - o).toFixed(2)}. ` : '') + `${T.name} ${T.at(v, sex)}` : `${T.name} ${T.at(v, sex)}`)); e.title = Train.HELPS[k]; return e;
    }));
  }
  const got = x => x.week < ath.week || (x.week === ath.week && ath.done[x.i] > 0), gains = x => Object.keys(x.g).map(k => el('i', '', `${Train.NAMES[k]} +${(x.g[k] * Train.fall(ath.lv[k]) * (got(x) ? .4 : 1)).toFixed(1)}`));
  let shown = ath.week; const mins = t => t < 90 ? Math.round(t / 5) * 5 + ' s' : (t / 60).toFixed(1).replace('.0', '') + ' min';
  function camp(on) {
    $('camp').hidden = !on; $('setup').hidden = on; $('toCamp').setAttribute('aria-pressed', !!on); $('campBack').setAttribute('aria-pressed', !on); $('menu').scrollTop = 0; if (!on) { describe(); return; } shown = Math.min(shown, ath.week); const w = shown, P = Train.phase(w), sex = chosen().sex; offerBack('camp', 'backCamp'); skills($('skills2'), ath.lv, null, sex);
    $('weekName').textContent = `Week ${w} of 12: ${P[1]}`; $('weekNote').textContent = P[2]; $('weekPrev').disabled = w <= 1; $('weekNext').disabled = w >= ath.week; $('weekBar').replaceChildren(...Array.from({ length: 12 }, (_, i) => el('i', i + 1 === w ? 'at' : i + 1 <= ath.week ? 'in' : '')));
    $('sessions').replaceChildren(...[0, 1, 2].map(i => {
      const x = Train.session(w, i), old = w < ath.week, got = w === ath.week ? ath.done[i] : 0, b = el('div', 'plan' + (old || got ? ' done' : '')), h = el('b', '', x.name), c = el('div', 'chips'), go = el('button', 'alt', 'Play'), sim = el('button', 'alt', 'Simulate'), two = el('div', 'two');
      h.append(el('span', '', got ? `Done, ${Math.round(got * 100)}%` : old ? 'Done' : mins(Train.time(x)))); b.append(h, el('div', '', x.why + (x.heavy > 1 ? ` Loads are ${Math.round((x.heavy - 1) * 100)}% heavier.` : ''))); c.append(...gains(x)); go.type = sim.type = 'button'; go.setAttribute('aria-label', 'Play ' + x.name); sim.setAttribute('aria-label', 'Simulate ' + x.name); go.onclick = () => { sound(); train(x); }; sim.onclick = () => { sound(); train(x, 1); }; two.append(go, sim); b.append(c, two); return b;
    }));
    $('campNote').textContent = (ath.block > 1 ? `This is block ${ath.block}. ` : '') + 'Finish all three sessions to open the next week. The better you do a session, the more it gives; doing one again gives less. Simulate plays a session for you and adds the reward, worth 80% of playing it well yourself. Levels are set by this game, with tests that follow published training benchmarks as a guide.';
  }
  $('toCamp').onclick = () => { shown = ath.week; camp(true); }; $('campBack').onclick = () => camp(false); $('weekPrev').onclick = () => { shown--; camp(true); }; $('weekNext').onclick = () => { shown++; camp(true); };
  // The sessions on offer, as tabs on the pause screen and under the rewards. One tap goes straight into another one, played or simulated as you did the last.
  function offers(id, x, wk) {
    const box = $(id), w = clamp(wk || (x && x.week) || ath.week, 1, ath.week), nav = el('div', 'wk'), mid = el('div'), tabs = el('div', 'tabs'), go = (d, sign, name) => { const b = el('button', '', sign); b.type = 'button'; b.disabled = w + d < 1 || w + d > ath.week; b.setAttribute('aria-label', name); b.onclick = () => offers(id, x, w + d); return b; };
    mid.append(el('b', '', `Week ${w} of 12: ${Train.phase(w)[1]}`), el('span', '', w === ath.week && w < 12 ? `Finish all three to open week ${w + 1}` : 'Tap a session to change to it')); nav.append(go(-1, '\u2039', 'Previous week'), mid, go(1, '\u203a', 'Next week'));
    tabs.append(...[0, 1, 2].map(i => {
      const y = Train.session(w, i), on = !!x && x.id === y.id && id !== 'tPick', d = w === ath.week ? ath.done[i] : 0, b = el('button', got(y) ? 'got' : ''); b.type = 'button'; b.setAttribute('aria-pressed', on);
      b.append(el('b', '', y.name), el('span', '', on ? 'This one' : d ? `Done, ${Math.round(d * 100)}%` : got(y) ? 'Done' : mins(Train.time(y)))); b.onclick = () => { if (on) { if (id === 'pPick') resume(); return; } sound(); train(y, s.dr && s.dr.auto); }; return b;
    })); box.replaceChildren(nav, tabs); box.hidden = false;
  }
  function train(x, sim) {                                      // play one session, in the hall picked in the menu
    if (!w) return; sess = x; const c = chosen(); start({ drill: { name: x.name, blocks: x.blocks, heavy: x.heavy, auto: sim ? 1 : 0 }, sid: [x.week, x.i], venue: Venues.has(c.venue) ? c.venue : 'birmingham', event: 'city', format: 'solo', division: c.sex === 'f' ? 'women' : 'men', sex: c.sex, build: c.build, K: 8 });
  }
  const ROAM = { free: 1, name: 'Open practice' };
  function practice() { if (!w) return; sess = ROAM; const c = chosen(); start({ drill: { free: 1, name: 'Open practice', blocks: [] }, venue: Venues.has(c.venue) ? c.venue : 'birmingham', event: 'city', format: 'solo', division: c.sex === 'f' ? 'women' : 'men', sex: c.sex, build: c.build, K: 8 }); }
  $('toRoam').onclick = () => { sound(); practice(); };
  function inside() {                                       // on the pause screen: the parts of this session and how they are scored
    const x = sess, on = !!s.dr && !!x, roam = x === ROAM; $('pInfo').hidden = !on; $('pCard').hidden = !!s.dr && !(s.phase === 'station' && s.dr.now); $('pCard').textContent = nearby() < 0 ? 'How the running works' : `How to do this station: ${S.STATIONS[nearby()].name}`; if (!on) return; const has = t => x.blocks.some(b => b.t === t); $('pInfo').firstElementChild.textContent = roam ? 'How open practice works' : 'What is in this session';
    $('pParts').replaceChildren(...(roam ? ['Run the race track in any direction, for as long as you like.', 'Run through any arch to the stations. Step into a ring and tap Start here for a short set.', 'No score and no penalties. Skills only rise in training sessions and in races.'] : Train.lines(x, S.STATIONS)).map(t => el('li', '', t)));
    $('pScore').replaceChildren(...(roam ? [] : [has('run') && 'Running: the share of time your heart rate is in the target zone. Use minus and plus to steer it.', has('st') && 'Stations: clean reps first, then speed.', has('cones') && 'Cones: how fast you get round them all.', 'No time penalties in training.']).filter(Boolean).map(t => el('li', '', t)));
  }
  const TICK = '<svg viewBox="0 0 20 20" aria-hidden="true"><path d="M4 10.5l4 4 8-9"/></svg>';
  function loot(r, sex, x, fresh) {                         // the reward: what each skill gained, the week so far, and anything it opened
    const all = Train.KEYS, won = all.filter(k => r.after[k] - r.before[k] > .004), T = Train.TEST, tiles = won.map(k => {
      const o = r.before[k], v = r.after[k], n = Math.floor(v + 1e-6), up = r.up.includes(k), top = n >= Train.TOP, e = el('div', up ? 'up' : ''), b = el('b', '', '+0.00'), u = el('u'), g = v - o, p0 = up ? 0 : (o - n) * 100, p1 = top ? 100 : (v - n) * 100, was = T[k].at(o, sex), now = T[k].at(v, sex);
      u.style.setProperty('--p', p0 + '%'); u.style.setProperty('--q', (calm ? p1 : p0) + '%'); if (!calm) setTimeout(() => u.style.setProperty('--q', p1 + '%'), 60);
      const t0 = performance.now(), roll = () => { const f = calm ? 1 : clamp((performance.now() - t0) / 900, 0, 1); b.textContent = '+' + (g * (1 - (1 - f) ** 3)).toFixed(2); if (f < 1 && b.isConnected) requestAnimationFrame(roll); }; setTimeout(roll, 0);
      e.append(el('strong', '', Train.NAMES[k]), b, u, el('span', '', up ? `Level ${n} reached. ` : top ? 'Top level. ' : `Level ${n}, ${Math.round((v - n) * 100)}% to level ${n + 1}. `), el('span', '', was === now ? `${T[k].name} ${now}` : `${T[k].name} from ${was.split(' ')[0]} to ${now}`)); return e;
    }), rest = all.filter(k => !won.includes(k));
    $('loot').replaceChildren(...tiles, ...(rest.length ? [el('p', '', won.length ? `Not trained this time: ${rest.map(k => `${Train.NAMES[k]} (level ${Math.floor(r.after[k] + 1e-6)})`).join(', ')}.` : 'All four skills are already at the top level.')] : []));
    const old = !r.week && x.week !== ath.week, w = r.week || ath.week, done = r.week ? [1, 1, 1] : ath.done, n = done.filter(d => d > 0).length, a = el('div'), p = el('p');
    a.append(el('b', '', r.week ? `Week ${w} complete` : `Week ${w}: ${n} of 3 sessions done`), r.week === 12 ? 'You finished the 12 week programme. A new block is open.' : r.week ? `Week ${w + 1} is open.` : old ? 'This was an extra session from an earlier week.' : `${many(3 - n, 'more session')} to open ${w < 12 ? 'week ' + (w + 1) : 'a new block'}.`);
    p.innerHTML = done.map(d => `<i${d > 0 ? ' class="on"' : ''}>${d > 0 ? TICK : ''}</i>`).join(''); $('stamp').replaceChildren(a, p); $('opened').replaceChildren(...fresh.map(k => el('b', '', E[k].name + ' unlocked')));
  }
  function trained() {                                     // the session is over: what it was worth
    const d = s.dr, c = chosen(), was = stand(c.format, c.division), r = Train.finish(ath, sess, d.score), x = sess; ath = r.p; save('athlete', ath); const now = stand(c.format, c.division), q = Math.round(d.score * 100), fresh = Object.keys(E).filter(k => now.open[k].open && !was.open[k].open), sum = {};
    $('tNo').textContent = 'Session complete'; $('tHead').textContent = x.name; $('tTotal').textContent = q + '%'; $('tGrade').textContent = Train.grade(d.score) + (d.auto ? ', simulated' : ''); d.out.forEach(o => { (sum[o.name] ||= []).push(o); });
    $('marks').replaceChildren(...Object.entries(sum).map(([n, l]) => { const v = l.reduce((a, o) => a + o.q, 0) / l.length, e = el('div'), i = el('i'); i.style.setProperty('--p', Math.round(v * 100) + '%'); e.append(el('span', '', n[0].toUpperCase() + n.slice(1) + (l.length > 1 ? ` × ${l.length}` : '')), i, el('b', '', Math.round(v * 100) + '%')); return e; }));
    const low = Object.entries(sum).map(([n, l]) => [n, l.reduce((a, o) => a + o.q, 0) / l.length]).sort((a, b) => a[1] - b[1])[0], kind = low && x.blocks.find((b, i) => d.out[i] && d.out[i].name === low[0]);
    const simmed = !!d.auto; $('tStory').textContent = simmed ? 'Simulated, so it counts for 80%. The reward is already added to your athlete.' : d.score >= .9 ? 'Exactly as planned.' : kind.t === 'run' ? 'Most to gain in the run: watch your heart rate and correct it early, because it follows your effort with a delay.' : kind.t === 'cones' ? 'Most to gain at the cones: start turning before you reach each one.' : `Most to gain at the ${low[0].replace(/^[\d ,.km]+ /, '')}: a calm rhythm gives more clean reps than speed.`;
    loot(r, c.sex, x, fresh); offers('tPick', x, ath.week); const left = [0, 1, 2].find(i => !ath.done[i]), nx = Train.session(ath.week, left === undefined ? 0 : left), next = Object.keys(E).find(k => now.open[k].lv && !now.open[k].fit);
    $('tNext').textContent = [r.again ? 'Repeats give less than new sessions.' : '', fresh.length ? '' : next ? `${E[next].name} asks for level ${now.open[next].lv} in all four skills. Still short: ${lacking(now.open[next].lv)}.` : 'Your levels are high enough for every championship.'].filter(Boolean).join(' ');
    $('tGo').textContent = `Next: ${nx.name}`; $('tGo').onclick = () => { sound(); train(nx); }; $('tSim').textContent = `Simulate ${nx.name}`; $('tSim').onclick = () => { sound(); train(nx, 1); }; $('tAgain').textContent = simmed ? 'Play it yourself' : 'Do it again'; $('tAgain').onclick = () => { sound(); train(x); }; $('tPlan').onclick = menu; show('tend'); $('tend').scrollTop = 0; if (r.up.length) fx.big();
  }
  const chosen = () => { const f = new FormData($('setup')), format = f.get('format'), division = f.get('division'), sx = S.FORMATS[format].divs[division].sex; return { event: f.get('event'), venue: $('town').value, format, division, build: f.get('build'), K: +f.get('len'), sex: sx.includes('f') && sx.includes('m') ? f.get('sex') : sx[0], picks: picks.slice().sort((a, b) => a - b), mates: f.get('team'), nick: String(f.get('nick') || '').trim().slice(0, 14) }; };
  divs(new FormData($('setup')).get('format'));
  // ---------- awards, kept in this browser ----------
  const flagSvg = (n, off) => { const [bg, fg] = off ? ['#d8d0c3', '#8b8479'] : { 1: ['#f0b92b', '#1c1d22'], 2: ['#cfd5dc', '#1c1d22'], 3: ['#b8713a', '#fff'] }[n]; return `<svg viewBox="0 0 84 76" role="img" aria-label="${off ? 'No flag yet' : 'Flag, place ' + n}"><path d="M8 4v70" stroke="${off ? '#b5ad9f' : '#1c1d22'}" stroke-width="5" stroke-linecap="round"/><path d="M11 8c18-7 30 7 66-1v42c-36 8-48-6-66 1z" fill="${bg}"/>${off ? '' : `<text x="43" y="43" text-anchor="middle" font-family="Barlow Condensed,sans-serif" font-weight="700" font-size="40" fill="${fg}">${n}</text>`}</svg>`; };
  const HOUR = 3600, hourSvg = off => { const a = off ? '#d8d0c3' : '#1c1d22', b = off ? '#c9c0b1' : '#f0b92b', f = off ? '#8b8479' : '#fff'; return `<svg viewBox="0 0 84 84" role="img" aria-label="${off ? 'Under 60 minutes badge not earned yet' : 'Under 60 minutes badge'}"><circle cx="42" cy="42" r="40" fill="${b}"/><circle cx="42" cy="42" r="33" fill="${a}"/><path d="M42 12v6M42 66v6M12 42h6M66 42h6" stroke="${b}" stroke-width="3" stroke-linecap="round"/><text x="42" y="38" text-anchor="middle" font-family="Barlow Condensed,Arial Narrow,sans-serif" font-weight="700" font-size="15" fill="${f}">UNDER</text><text x="42" y="60" text-anchor="middle" font-family="Barlow Condensed,Arial Narrow,sans-serif" font-weight="700" font-size="25" fill="${f}">60</text></svg>`; };
  const badgeSvg = off => { const a = off ? '#d8d0c3' : '#1f46c8', b = off ? '#c9c0b1' : '#c4452d', f = off ? '#8b8479' : '#fff'; return `<svg viewBox="0 0 84 84" role="img" aria-label="${off ? 'Unbroken badge not earned yet' : '100 wall balls unbroken badge'}"><circle cx="42" cy="42" r="40" fill="${b}"/><circle cx="42" cy="42" r="33" fill="${a}"/><path d="M42 9a33 33 0 0 1 0 66M42 9a33 33 0 0 0 0 66M9 42h66" fill="none" stroke="${f}" stroke-opacity=".22" stroke-width="2"/><text x="42" y="46" text-anchor="middle" font-family="Barlow Condensed,sans-serif" font-weight="700" font-size="32" fill="${f}">100</text><text x="42" y="60" text-anchor="middle" font-family="Barlow Condensed,sans-serif" font-weight="700" font-size="12.5" fill="${f}">UNBROKEN</text></svg>`; };
  // ---------- a race or session you left ----------
  // Kept in this browser, the last three races and the last three sessions, to go on from where you were. Starting a fresh one leaves them alone.
  const usable = x => !!S.renew(x) && x.v === 6 && Venues.has(x.venue) && Rank.has(x.event) && (x.format !== 'relay' || S.isLegs(x.legs)) && !x.done && !x.live, left = {};
  for (const k of ['race', 'camp']) { const l = load('left-' + k); left[k] = Array.isArray(l) ? l.filter(x => x && x.c && usable(x.s) && !!x.s.dr === (k === 'camp')).slice(0, 3) : []; }
  function keep() { if (!choice || !usable(s) || s.t < 2 || (s.dr && s.dr.free)) return; const k = s.dr ? 'camp' : 'race'; left[k] = [{ s, c: choice }, ...left[k].filter(x => x.s !== s && !(s.dr && String(x.c.sid) === String(choice.sid)))].slice(0, 3); save('left-' + k, left[k]); }
  function forget(k, x) { if (!left[k].some(l => l.s === x)) return; left[k] = left[k].filter(l => l.s !== x); save('left-' + k, left[k]); }
  function pickUp(l, sim) { if (!w) return; sound(); if (l.s.dr) { sess = Train.session(...l.c.sid); l.s.dr.auto = sim ? 1 : 0; } else auto = !!sim; enter(l.s, l.c, true); }
  function offerBack(k, id) {
    $(id).replaceChildren(...left[k].map(l => {
      const x = l.s, d = x.dr, a = x.team[x.format === 'relay' ? x.act : x.me], box = el('section', 'left'), two = el('div', 'two'), go = el('button', 'alt', 'Continue'), sim = el('button', 'alt', 'Simulate the rest'), no = el('button', 'x', '\u00d7'), name = d ? d.name : `${title(x)}, ${Venues.city(x.venue).city}`;
      for (const b of [go, sim, no]) b.type = 'button'; go.onclick = () => pickUp(l); sim.onclick = () => pickUp(l, 1); go.setAttribute('aria-label', 'Continue ' + name); sim.setAttribute('aria-label', 'Simulate the rest of ' + name); no.setAttribute('aria-label', 'Remove ' + name); no.onclick = () => { forget(k, x); offerBack(k, id); }; two.append(go, sim);
      box.append(no, el('b', '', name), el('span', '', d ? `You left at part ${d.k + 1} of ${d.blocks.length}.` : `You left at ${x.phase === 'station' ? S.STATIONS[Math.min(7, x.i)].name : a.run >= 8 ? 'the last metres' : `run ${a.run + 1} of 8`}, ${F(x.clock)} on the clock.`), two); return box;
    }));
  }

  function describe() {
    const c = chosen(), D = S.FORMATS[c.format].divs[Rank.allowed(c.event, c.format, c.division, S.FORMATS) ? Rank.division(c.event, c.format, c.division, S.FORMATS) : c.division], free = ranking(c), mixed = D.sex.includes('f') && D.sex.includes('m'), solo = c.format === 'solo', L = D.load, a = won[key(c.format, c.division)] || {};
    $('sexBox').hidden = !mixed; $('teamBox').hidden = solo; $('nameBox').hidden = solo || c.mates !== 'live'; $('legBox').hidden = c.format !== 'relay';
    const one = (l, h) => `Sled push ${l.push} kg, sled pull ${l.pull} kg, kettlebells 2 × ${l.kb} kg, sandbag ${l.bag} kg, wall ball ${l.ball} kg to ${h} m.`;
    $('loads').textContent = c.format === 'relay' && mixed ? 'Women: ' + one(L.f, '2.70') + ' Men: ' + one(L.m, '3.00') : one(Object.values(L)[0], mixed ? '2.70 m for women and 3.00' : D.sex[0] === 'f' ? '2.70' : '3.00');
    $('teamNote').textContent = c.mates === 'live' ? (liveOk === false ? 'Live play is not available here right now, so computer teammates will fill in.' : `Matches you with players in the same event and division who have this page open${c.format === 'relay' ? ', four to a team. You settle the stations together before the start' : ''}. The race is in the city the first player picked. After 25 seconds you can start with computer teammates.`) : c.format === 'relay' ? 'Computer teammates do the other six stations, sped up.' : 'You run together and swap at the stations whenever you like.';
    $('about').textContent = { runner: 'Fastest on the track, weakest under load.', hybrid: 'Balanced, and recovers quickest between efforts.', lifter: 'Moves the sleds with ease, slower over 8 km.' }[c.build];
    floorplan(c.venue, c.K > 8); $('start').disabled = $('startSim').disabled = !w || !free; $('startSim').setAttribute('aria-label', !solo && c.mates === 'live' && liveOk !== false ? 'Find my team and simulate' : 'Simulate the race'); $('start').textContent = !w ? 'Loading the hall' : !free ? 'Locked' : !solo && c.mates === 'live' && liveOk !== false ? 'Find my team' : 'Start race';
    $('shelf').innerHTML = flagSvg(a.place || 1, !a.place) + (solo ? badgeSvg(!a.ub) : '') + hourSvg(!a.h60); $('shelf').append(el('span', '', solo ? 'Top 3 earns a flag. 100 wall balls in one set, in a full race, and a finish under 60 minutes each earn a badge.' : 'Top 3 earns your team flag, a finish under 60 minutes the badge.'));
    $('best').textContent = best[key(c.format, c.division)] ? `Your best in ${S.FORMATS[c.format].name} ${D.name}: ${F(best[key(c.format, c.division)])}.` : '';
    offerBack('race', 'backRace'); skills($('skills'), ath.lv, null, c.sex); $('tabWeek').textContent = `Week ${ath.week} of 12`; $('tabRace').textContent = `${S.FORMATS[c.format].name} ${D.name}`; $('goWhat').textContent = `${S.FORMATS[c.format].name} ${D.name}, ${Venues.city(c.venue).city}, ${c.K > 8 ? 'fast' : 'full'} race`; const l = load('last'); $('last').hidden = !l; if (l) { $('last').replaceChildren('Last race, ', el('span', '', String(l.name)), ': ', el('b', '', String(l.time)), ' ', el('span', '', String(l.note))); }
    if (mode === 'menu' && w) prep(c);
  }
  // The menu shows the hall and the team of the race that is picked. Both are made ready a few milliseconds at a time while you look around, so Start and Play have nothing left to wait for.
  let queue = [], ahead = '', due = null; const hallOf = x => S.course(x.venue, x.K > 8);
  function make(c) { const n = S.create(Object.assign({}, c, Rank.setup(c.event, c.venue, c.format, c.division, S.FORMATS), { lv: ath.lv })); S.use(s.venue, s.K > 8); return n; }      // the picture still shows s
  function prep(c, now) {
    const key = [c.venue, c.event, c.format, c.division, c.sex, c.K].join(); if (key === ahead) return; ahead = key; clearTimeout(later);
    const set = () => { if (mode === 'menu') queue = [{ n: make(c), show: 1 }, { n: { venue: c.venue, K: 8, team: [{ sex: c.sex }], ai: [], me: 0 } }, ...[left.race[0], left.camp[0]].filter(Boolean).map(l => ({ n: l.s }))]; }; if (now) set(); else later = setTimeout(set, 120);      // then the training hall, and the hall of a race you left
  }
  // The ways through the hall, worked out ahead as well. This one goes on in the background until it is done, in the race too.
  let survey = null, surveyed = null; function scout(ms) { if (surveyed !== S.C) { surveyed = S.C; survey = S.C.survey(); } const t0 = performance.now(); while (survey && performance.now() - t0 < ms) if (survey.next().done) survey = null; }
  function ready() {
    if (due) { if (World.prepare(w, hallOf(due.n), due.n, 22)) { const d = due; due = null; begin(d.n, d.opt, d.on); } return; }
    const q = queue[0]; if (!q) scout(4); if (!q || !World.prepare(w, hallOf(q.n), q.n, 5)) return; queue.shift(); if (q.show && mode === 'menu') { s = q.n; S.use(s.venue, s.K > 8); }
  }
  $('setup').addEventListener('change', e => { if (e.target.name === 'format') divs(e.target.value); if (e.target.name === 'event') places(); describe(); }); s = S.create({ venue: $('town').value }); describe();

  // ---------- input: a movement stick, action buttons, and the same on the keyboard ----------
  const held = { L: 0, R: 0, A: 0, U: 0, D: 0, F: 0, B: 0, S: 0, C: 0 }, edge = { L: 0, R: 0, A: 0, S: 0, C: 0, U: 0, D: 0 }, stick = { x: 0, y: 0, id: null };
  const keys = { ArrowLeft: 'L', KeyA: 'L', ArrowRight: 'R', KeyD: 'R', ArrowUp: 'F', KeyW: 'F', ArrowDown: 'B', KeyS: 'B', Space: 'A', Enter: 'A', KeyQ: 'D', KeyE: 'U', KeyF: 'S', KeyR: 'C' };
  const paint = k => document.querySelectorAll(`[data-k=${k}]`).forEach(b => b.classList.toggle('on', !!held[k]));
  const press = k => { if (!held[k] && k in edge) edge[k] = 1; held[k] = 1; paint(k); }, lift = k => { held[k] = 0; paint(k); };
  const letGo = () => { for (const k in held) lift(k); for (const k in edge) edge[k] = 0; drop(); };
  const knob = $('stick').firstElementChild, drop = () => { stick.x = stick.y = 0; stick.id = null; knob.style.transform = ''; };
  const steer = e => { const r = $('stick').getBoundingClientRect(); let x = e.clientX - r.left - r.width / 2, y = e.clientY - r.top - r.height / 2; const d = Math.hypot(x, y), m = r.width * .36; if (d > m) { x *= m / d; y *= m / d; } knob.style.transform = `translate(${x}px,${y}px)`; const dead = v => Math.abs(v) < .2 ? 0 : (v - Math.sign(v) * .2) / .8; stick.x = dead(x / m); stick.y = dead(-y / m) * 1.25; };
  $('stick').addEventListener('pointerdown', e => { e.preventDefault(); stick.id = e.pointerId; try { $('stick').setPointerCapture(e.pointerId); } catch {} steer(e); });
  $('stick').addEventListener('pointermove', e => { if (e.pointerId === stick.id) steer(e); });
  for (const n of ['pointerup', 'pointercancel', 'lostpointercapture']) $('stick').addEventListener(n, e => { if (e.pointerId === stick.id) drop(); });
  $('stick').addEventListener('contextmenu', e => e.preventDefault());
  // Fingers or keys: the controls and the instructions follow whatever was used last, so a touch laptop or a tablet with a keyboard always shows the right ones.
  const root = document.documentElement; let gap = null;
  const hand = v => { touch = v; root.classList.toggle('touch', v); root.classList.toggle('keys', !v); guide = Guide((a, b) => touch ? a : b); if (!v) drop(); }; hand(touch);
  addEventListener('pointerdown', e => { const g = [e.screenX - e.clientX, e.screenY - e.clientY]; if (!gap || Math.abs(g[0] - gap[0]) + Math.abs(g[1] - gap[1]) > 6) gap = g; if (e.pointerType === 'mouse') { if (touch && is('(pointer: fine)')) hand(false); } else if (!touch) hand(true); }, true);
  // The rope under your thumb: down hauls, up reaches for the next grip, sideways lays the loose rope aside.
  const pad = $('rope'), rope = { id: null, y0: 0, x0: 0, top: 0, on: false, by: false, haul: 0, flung: false }, reachOf = () => pad.clientHeight * .62;
  const showRope = y => { pad.classList.toggle('on', rope.on); pad.style.setProperty('--h', clamp(y, 0, pad.clientHeight - 58) + 'px'); };
  pad.addEventListener('pointerdown', e => { e.preventDefault(); try { pad.setPointerCapture(e.pointerId); } catch {} Object.assign(rope, { id: e.pointerId, y0: e.clientY, x0: e.clientX, top: e.clientY, on: true, by: true, haul: 0, flung: false }); press('A'); showRope(0); });
  pad.addEventListener('pointermove', e => {
    if (e.pointerId !== rope.id) return; const y = e.clientY, dx = Math.abs(e.clientX - rope.x0);
    if (!rope.flung && dx > 46 && dx > Math.abs(y - rope.y0) * 1.4) { rope.flung = true; rope.on = false; lift('A'); edge.C = 1; rope.top = y; showRope(0); return; }
    if (rope.on) { rope.top = Math.max(rope.top, y); rope.haul = clamp((y - rope.y0) / reachOf(), 0, 1); showRope(rope.haul * (pad.clientHeight - 58)); if (y < rope.top - 16) { rope.on = false; lift('A'); rope.y0 = y; showRope(0); } }
    else { rope.y0 = Math.min(rope.y0, y); if (y > rope.y0 + 9) { Object.assign(rope, { on: true, top: y, haul: 0, x0: e.clientX, flung: false }); press('A'); showRope(0); } }
  });
  for (const n of ['pointerup', 'pointercancel', 'lostpointercapture']) pad.addEventListener(n, e => { if (e.pointerId === rope.id) { rope.id = null; rope.on = false; lift('A'); showRope(0); } }); pad.addEventListener('contextmenu', e => e.preventDefault());
  const playing = () => mode === 'race' || mode === 'count';
  // Looking around: swipe or drag across the picture. The camera comes back behind the athlete a moment after you let go.
  const gaze = { x: 0, y: 0, id: null, px: 0, py: 0, wait: 0 }, eyes = $('view');
  eyes.addEventListener('pointerdown', e => { if (!playing() || gaze.id !== null) return; e.preventDefault(); document.activeElement?.blur(); gaze.id = e.pointerId; gaze.px = e.clientX; gaze.py = e.clientY; try { eyes.setPointerCapture(e.pointerId); } catch {} });
  eyes.addEventListener('pointermove', e => { if (e.pointerId !== gaze.id) return; const k = 3.4 / Math.min(innerWidth, 900); gaze.x = clamp(gaze.x + (e.clientX - gaze.px) * k, -3.1, 3.1); gaze.y = clamp(gaze.y + (e.clientY - gaze.py) * k, -1, 1); gaze.px = e.clientX; gaze.py = e.clientY; });
  for (const n of ['pointerup', 'pointercancel', 'lostpointercapture']) eyes.addEventListener(n, e => { if (e.pointerId === gaze.id) { gaze.id = null; gaze.wait = .7; } }); eyes.addEventListener('contextmenu', e => e.preventDefault());
  const settle = dt => { if (!playing()) gaze.id = null; if (gaze.id !== null) return; if (gaze.wait > 0) { gaze.wait -= dt; return; } const k = Math.exp(-dt * 3.2); gaze.x *= k; gaze.y *= k; if (Math.abs(gaze.x) + Math.abs(gaze.y) < .01) gaze.x = gaze.y = 0; };
  addEventListener('keydown', e => {
    if (mode === 'card' || (mode === 'race' && !$('card').hidden)) { if (e.code === 'Escape' || (e.code === 'Enter' && e.target === document.body)) { e.preventDefault(); shut(); } if (mode === 'card') return; }
    if (!playing()) { if (mode === 'pause' && e.code === 'Escape') resume(); else if (mode === 'done' && e.code === 'Escape' && reveal) reveal(); return; }
    if (e.code === 'Escape' || e.code === 'KeyP') { pause(); return; }
    if ((e.code === 'BracketLeft' || e.code === 'BracketRight') && !e.repeat) { tune(e.code === 'BracketLeft' ? -1 : 1); return; }
    if (e.code === 'KeyV' && !e.repeat) { setView(!fpv, true); return; }
    if (e.code === 'KeyC' && !e.repeat && !$('kM').hidden) { setAuto(!simming(), true); return; }
    const k = keys[e.code]; if (k) { e.preventDefault(); if (touch) hand(false); if (!e.repeat) { if ('LRFB'.includes(k) && mode === 'race' && simming()) setAuto(false, true); if (k === 'A') rope.by = false; press(k); } }
  });
  addEventListener('keyup', e => { const k = keys[e.code]; if (k) lift(k); });
  document.querySelectorAll('[data-k]').forEach(b => {
    const k = b.dataset.k; b.addEventListener('pointerdown', e => { e.preventDefault(); try { b.setPointerCapture(e.pointerId); } catch {} press(k); });
    for (const n of ['pointerup', 'pointercancel', 'lostpointercapture']) b.addEventListener(n, () => lift(k)); b.addEventListener('contextmenu', e => e.preventDefault());
  });
  addEventListener('blur', () => { letGo(); if (mode === 'race' && !s.live) pause(); });
  document.addEventListener('visibilitychange', () => { if (document.hidden && mode === 'race' && !s.live) pause(); if (document.hidden && mode === 'pause') keep(); });
  const before = () => { const a = me(); return s.format === 'doubles' && s.phase !== 'station' && a.where === 'zone' && a.run === a.zi && a.run < 8; };      // doubles: on the way to a station, when you can still choose who starts
  function inputs(dt) {
    const x = clamp((held.R ? 1 : 0) - (held.L ? 1 : 0) + stick.x, -1, 1), y = clamp((held.F ? 1 : 0) - (held.B ? 1 : 0) + stick.y, -1, 1);
    const mine = { x, y, t: x, help: helped ? 1 : 0, A: held.A, U: held.U, D: held.D, pA: edge.A, pL: edge.L, pR: edge.R, pC: edge.C, pS: edge.S }; if (rope.by && (rope.on || !held.A)) mine.haul = rope.haul; const fly = mode === 'race' && simming() ? pilot(dt) : null; if (edge.S && before()) { s.work = 1 - s.work; if (s.live) s.epoch++; } for (const k in edge) edge[k] = 0;
    return s.team.map((a, n) => a.ctl === 'me' ? fly || mine : a.ctl === 'ai' ? (bots[n] ||= new Bot({ seed: 40 + n * 7 + s.me, err: .07, run: s.format === 'relay' ? .98 : .93, work: s.format === 'relay' ? 1 : .96, wall: .96 })).input(s, n, dt) : null);
  }
  function tune(d, v) { const id = S.STATIONS[Math.min(7, card >= 0 ? card : s.i)].id; if (id !== 'ski' && id !== 'row') return; const a = me(); a.damp[id] = damp[id] = clamp(v || a.damp[id] + d, 1, 10); save('damper', damp); paintDamper(id); }
  const feelOf = v => v >= 9 ? 'Heavy: most metres per pull, slow and hard on your muscles.' : v >= 7 ? 'Firm: more metres per pull, more muscle, a little easier on your lungs.' : v >= 5 ? 'Medium: the machines are preset to 6 for everyone.' : v >= 3 ? 'Light: quick pulls, kinder to your muscles, harder on your lungs.' : 'Very light: fast and airy, little distance per pull.';
  function paintDamper(id) { const v = me().damp[id]; put($('dampV'), String(v)); put($('dampT'), v > 7 ? 'heavy' : v > 4 ? 'medium' : 'light'); $('damp').querySelector('i').style.left = (v - 1) / 9 * 100 + '%'; $('dampR').value = v; put($('dampO'), String(v)); put($('dampN'), feelOf(v)); }
  $('dampD').onclick = () => tune(-1); $('dampU').onclick = () => tune(1); $('dampR').addEventListener('input', e => tune(0, +e.target.value));

  // ---------- sound: all synthesised ----------
  let ac = null, crowd = null, noise = null; const hiss = new Float32Array(96000); { let v = 0; for (let i = 0; i < hiss.length; i++) { v = v * .97 + (Math.random() - .5) * .06; hiss[i] = v; } }
  function sound() {
    if (ac) { ac.resume(); return; }
    try {
      ac = new (window.AudioContext || window.webkitAudioContext)(); const b = ac.createBuffer(1, hiss.length, Math.min(48000, Math.max(22050, ac.sampleRate))); b.copyToChannel(hiss, 0);
      noise = b; const n = ac.createBufferSource(), f = ac.createBiquadFilter(); n.buffer = b; n.loop = true; f.type = 'bandpass'; f.frequency.value = 750; f.Q.value = .5; crowd = ac.createGain(); crowd.gain.value = 0; n.connect(f).connect(crowd).connect(ac.destination); n.start();
    } catch { ac = null; }
  }
  function tone(f0, f1, len, vol, type) { if (!ac || muted) return; const o = ac.createOscillator(), g = ac.createGain(), n = ac.currentTime; o.type = type || 'sine'; o.frequency.setValueAtTime(f0, n); o.frequency.exponentialRampToValueAtTime(f1, n + len); g.gain.setValueAtTime(vol, n); g.gain.exponentialRampToValueAtTime(.001, n + len); o.connect(g).connect(ac.destination); o.start(n); o.stop(n + len); }
  const fx = { good: () => tone(520, 700, .09, .1), meh: () => tone(240, 190, .1, .07), bad: () => tone(200, 110, .28, .13, 'sawtooth'), pen: () => { tone(1900, 1850, .5, .06, 'square'); tone(170, 90, .5, .12, 'sawtooth'); }, big: () => { tone(440, 440, .13, .1); setTimeout(() => tone(660, 660, .22, .1), 120); }, info: () => tone(400, 440, .1, .06), step: () => tone(95, 48, .07, .12), hit: () => { tone(130, 70, .12, .22); tone(880, 990, .12, .07); }, beep: () => tone(700, 700, .16, .14), horn: () => tone(420, 400, .8, .16, 'square') };
  $('mute').onclick = $('mute2').onclick = () => { muted = !muted; $('waves').style.display = muted ? 'none' : ''; $('mute2').textContent = muted ? 'Sound on' : 'Sound off'; };
  let fpv = load('view') === 'fpv';                        // camera: through your own eyes, or from behind
  const setView = (on, tell) => { fpv = on; save('view', on ? 'fpv' : 'tpv'); $('view3').setAttribute('aria-pressed', on); $('view3').setAttribute('aria-label', `Switch to ${on ? 'third' : 'first'} person view`); document.querySelectorAll('[data-cam]').forEach(r => { r.checked = (r.value === 'fpv') === on; }); if (tell) toast(on ? 'First person view' : 'Third person view', 'info'); };
  $('view3').onclick = () => { setView(!fpv, true); document.activeElement?.blur(); }; document.querySelectorAll('[data-cam]').forEach(r => { r.onchange = () => setView(r.value === 'fpv'); }); setView(fpv);

  // Simulate: the athlete runs the track, or plays a whole training session, without your hands. Take control hands it back at any moment.
  let auto = false, pilots = null, haste = [1, 4, 8].includes(load('speed')) ? load('speed') : 4, skipping = false; const SPEEDS = [1, 4, 8];
  const onTrack = () => { const a = me(); return s.phase === 'run' && a.where === 'track' && !a.fin; };
  const simming = () => !s.done && (s.dr ? !!s.dr.auto && (!s.dr.free || onTrack()) : auto && !me().fin);
  const setAuto = (on, tell) => { if (s.dr) s.dr.auto = on ? 1 : 0; else auto = on; if (on && mode === 'count' && !s.live) count = Math.min(count, .01); if (tell) { letGo(); toast(on ? 'Simulating' : 'You are in control', 'info'); } };
  // The effort of a simulated race is yours to set (s.wish), in steps of 5%. Until you do, the athlete runs on auto pace: careful, and rarely enough for the podium.
  const pacing = () => mode === 'race' && !s.dr && simming(), wishTo = v => { s.wish = Math.round(clamp(v, .5, 1.2) * 20) / 20; }; let nudT = 0;
  function nudge(dt) {                                     // minus and plus: one step for a tap, more while you hold
    const d = (held.U || edge.U ? 1 : 0) - (held.D || edge.D ? 1 : 0), tap = edge.U || edge.D; edge.U = edge.D = 0; if (!d || !pacing()) { nudT = 0; return; } if (!tap && (nudT -= dt) > 0) return; nudT = tap ? .45 : .2;
    wishTo((s.wish || Math.round(me().effort * 20) / 20) + d * .05);
  }
  { const box = $('dial').parentElement; let id = null; const at = e => { const r = $('dial').getBoundingClientRect(); wishTo(.5 + .7 * (e.clientX - r.left) / r.width); }; box.addEventListener('pointerdown', e => { if (!pacing()) return; e.preventDefault(); id = e.pointerId; try { box.setPointerCapture(id); } catch {} at(e); }); box.addEventListener('pointermove', e => { if (e.pointerId === id && pacing()) at(e); }); for (const n of ['pointerup', 'pointercancel', 'lostpointercapture']) box.addEventListener(n, e => { if (e.pointerId === id) id = null; }); }      // or put your finger on the bar
  const chase = () => { const g = S.gaps(s)[2]; return g === undefined ? '' : g > 0 ? `The podium is ${F(g)} ahead.` : `${['1st', '2nd', '3rd'][s.place - 1] || '3rd'}, ${F(-g)} clear of 4th.`; };
  const pilot = dt => {
    const n = s.me; if (!pilots || pilots.s !== s) { pilots = new Bot(Object.assign({ seed: 7 + Math.floor(Math.random() * 900), err: .06 }, s.dr ? {} : { run: s.format === 'doubles' ? .9 : .83, work: .84, last: .9, wall: .84, err: .12, water: .45 })); Object.defineProperty(pilots, 's', { value: s, enumerable: false }); }
    if (!s.dr) { pilots.o.set = s.wish || 0; pilots.o.err = s.wish ? .08 : .12; }      // with you setting the effort it also works a little more cleanly
    const i = Bot.thumbs(s, s.team[n], pilots.input(s, n, dt)); if (s.dr && s.dr.free) { i.U = held.U; i.D = held.D; } i.pS = s.live && s.work !== n ? 0 : pilots.relief(s, dt); return i;
  };
  $('kE').onclick = () => { s.wish = 0; document.activeElement?.blur(); }; $('kM').onclick = () => { setAuto(!simming(), true); document.activeElement?.blur(); }; $('kX').onclick = () => { haste = SPEEDS[(SPEEDS.indexOf(haste) + 1) % SPEEDS.length]; save('speed', haste); document.activeElement?.blur(); }; $('kZ').onclick = () => { skipping = true; document.activeElement?.blur(); };
  let helped = load('steer') !== 'free';                   // steering help: fall back in line when you let go of left and right
  const setHelp = on => { helped = on; save('steer', on ? 'help' : 'free'); $(on ? 'steer-help' : 'steer-free').checked = true; $('steerNote').textContent = on ? 'Let go of left and right and your athlete follows the track, or turns toward the next station.' : 'Your athlete only turns when you turn. You steer every bend yourself.'; };
  for (const k of ['help', 'free']) $('steer-' + k).onchange = () => setHelp(k === 'help'); setHelp(helped);

  // ---------- messages ----------
  function toast(text, kind) {
    if (fx[kind]) fx[kind](); const small = kind === 'good' || kind === 'meh'; if (small) toasts = toasts.filter(x => !x.small || (x.el.remove(), false));
    const e = el('p', kind, text); $('toast').append(e); toasts.push({ el: e, small, until: t + (kind === 'pen' ? 3.4 : kind === 'bad' ? 2.8 : small ? .8 : 2) }); while (toasts.length > 3) toasts.shift().el.remove();
    if ((kind === 'pen' || kind === 'bad') && w) w.flagT = 1.6;
  }

  // ---------- readouts ----------
  const put = (e, v) => { if (e.textContent !== v) e.textContent = v; }, hide = (e, v) => { if (e.hidden !== v) e.hidden = v; };
  const bar = $('bar'), fill = bar.querySelector('.fill'), band = bar.querySelector('.band'), mark = bar.querySelector('.mark');
  let bars = 0; const steps = n => { n = n || 16; if (bars === n) return; bars = n; $('course').innerHTML = '<i></i>'.repeat(n); $('course').style.gridTemplateColumns = n === 16 ? '' : `repeat(${n},1fr)`; };
  function hud() {
    const a = me(), at = s.phase === 'station', wk = S.worker(s), mine = at ? wk === a : s.format !== 'relay' || s.act === s.me, st = S.STATIONS[Math.min(7, s.i)], q = s.q, small = innerWidth < 600, f = s.format === 'relay' ? s.team[s.act] : a, track = f.where === 'track';
    $('hud').classList.toggle('at', at); hide($('swap'), !s.dr); const dr = s.dr, b = dr && dr.now, heart = !!b && b.t === 'run', cone = !!b && b.t === 'cones', drink = mine && !at && a.wet && a.sips < S.CUP.max; const roam = !!dr && !!dr.free, ready = roam && !at && dr.at >= 0; steps(roam ? 1 : dr ? dr.blocks.length : 0);
    put($('clock'), F(s.clock)); put($('place'), roam ? '' : dr ? `${Math.min(dr.k + 1, dr.blocks.length)} of ${dr.blocks.length}` : (mode === 'count' ? s.ai.length + 1 : s.place) + (innerWidth < 480 ? '/' : ' of ') + (s.ai.length + 1));
    const lap = Math.round(clamp(f.dist / S.runLen(f.run), 0, 1) * 1000), C = S.C, inside = C.side > 0 ? 'left' : 'right', outer = C.side > 0 ? 'right' : 'left', need = C.need[Math.min(7, f.run)], pass = Math.min(need, f.seen + 1);
    put($('seg').firstElementChild, s.done ? 'Finish' : at ? st.name : f.run === 8 ? 'To the finish' : track ? `Run ${f.run + 1} of 8` : f.run > f.zi ? 'Exit at OUT' : st.name);
    put($('seg').lastElementChild, s.dq ? 'Disqualified, unranked' : s.ooc ? 'Out of competition' : at ? `${Math.floor(q.done)} of ${st.total.toLocaleString('en-US')} ${st.unit}${st.id === 'wall' && s.format === 'solo' ? (s.ub ? ', unbroken' : ', broken') : ''}` : track && f.run < 8 ? small ? `${lap} m, IN ${pass}/${need}` : `${lap} m, IN pass ${pass} of ${need}, then ${st.name}` : f.run > f.zi && f.run < 8 ? `Next: run ${f.run + 1}` : '');
    if (roam) { put($('seg').firstElementChild, at ? st.name : track ? 'Race track' : 'Transition zone'); put($('seg').lastElementChild, at ? `${Math.floor(q.done - q.from)} of ${b.n} ${st.unit}` : `${(dr.m / 1000).toFixed(2)} km run, ${many(dr.sets, 'set')} done`); }
    else if (dr) { const name = b ? S.blockName(s, b) : 'Session done', hr = heart ? `${small ? '' : 'heart '}${b.hr[0]} to ${b.hr[1]} bpm` : ''; put($('seg').firstElementChild, name[0].toUpperCase() + name.slice(1)); put($('seg').lastElementChild, !b ? '' : dr.wait > 0 && mode === 'race' ? `Starts in ${Math.ceil(dr.wait)}` : heart ? `${Math.floor(dr.m)} m, ${hr}` : cone ? `Cone ${Math.min(dr.c + 1, b.n)} of ${b.n}` : `${Math.floor(q.done - q.from)} of ${b.n} ${st.unit}`); }
    const pr = S.progress(s); [...$('course').children].forEach((e, k) => { const f = !dr ? clamp(pr - k, 0, 1) : k < dr.k ? 1 : k > dr.k ? 0 : heart ? dr.m / b.m : cone ? dr.c / b.n : clamp((q.done - q.from) / (b ? b.n : 1), 0, 1); e.style.setProperty('--p', Math.round((roam ? at ? (q.done - q.from) / b.n : a.where === 'track' ? a.dist / C.L % 1 : 0 : f) * 100) + '%'); });
    const ok = '#5bc48d', am = '#f0b92b', rd = '#ff6a4d', g = [[Math.round(a.hr) + '', (a.hr - 90) / 105 * 100, a.hr > 182 ? rd : a.hr > 170 ? am : ok], [Math.round(a.burn) + '%', a.burn, a.burn > 75 ? rd : a.burn > 45 ? am : ok], ...[a.legs, a.arms].map(v => [Math.round(v) + '%', v, v < 25 ? rd : v < 50 ? am : ok])];
    g.forEach(([v, p, c], k) => { put($('g' + k), v); const u = $('body').children[k].lastElementChild; u.style.setProperty('--p', Math.round(p) + '%'); u.style.setProperty('--c', c); });
    const mine100 = !dr && simming(), e = mine100 && s.wish ? s.wish : S.eff(a); put($('eff'), Math.round(e * 100) + '%' + (mine100 && !s.wish ? ', auto' : '')); $('dial').firstElementChild.style.left = (e - .5) / .7 * 100 + '%';
    const quick = a.speed >= S.FAST_PACE * .985, inner = a.d < S.TRACK.fast; put($('pace'), a.red ? 'Redlined' : !at && a.where === 'track' && a.speed > .6 && mine ? `${F(1000 / a.speed)} /km` : !dr && s.t > 90 && !a.fin && !s.dq ? `Finish ${F(S.forecast(s))}` : ''); $('pace').style.color = a.slowT > .3 || a.red ? '#ff8a70' : '';

    // teammates
    const team = s.format !== 'solo'; hide($('mate'), !team); if (team) {
      let x = ''; if (s.format === 'doubles') { const m = s.team[1 - s.me], tired = Math.round(S.fatigue(m) * 100); x = at ? (mine ? `${m.name} is resting, ${tired}% tired` : `${m.name} is working, ${tired}% tired`) : m.where === 'track' && a.where === 'track' && m.run === a.run ? `${m.name} is ${Math.abs(Math.round(s.gap || 0))} m ${s.gap > 0 ? 'behind' : 'ahead'}` : m.where === 'zone' && m.run === m.zi && m.lap ? `${m.name} is in the station` : `${m.name} is still ${m.where === 'track' ? 'running' : 'in the station'}`; }
      else { const c = s.team[s.act], next = S.legsOf(s, s.me).find(l => l >= s.i + (mine ? 1 : 0)); x = mine ? `Your leg: ${SHORT[Math.min(7, S.handsOver(s, a) ? a.zi : s.i)]}` + (next === undefined ? '. Last one, empty the tank.' : next === s.i + 1 ? `, then ${SHORT[next]} too.` : '') : `${c.name} is on ${at ? st.name : 'run ' + Math.min(8, s.i + 1)}. ` + (next === undefined ? 'Your legs are done.' : `You go at run ${next + 1}, then ${SHORT[next]}.`); }
      put($('mateText'), x);
    } hide($('skip'), !(s.format === 'relay' && !mine && !s.live && mode === 'race'));

    // buttons for this moment
    const type = at && mine && !(st.type === 'alt' && (!q.on || q.turn)) ? st.type : '', busyRope = type === 'rope' && q.on && !q.turn, feet = type === 'alt' || type === 'beat';
    hide($('kL'), !feet); hide($('kR'), !feet); hide($('rope'), !busyRope); if (busyRope) pad.style.setProperty('--y', (-q.done * 62 % 44).toFixed(1) + 'px'); hide($('kA'), !(type === 'hold' || type === 'carry' || drink || ready || (mine && !at && !dr && a.where === 'zone' && !a.lap && a.run === a.zi && atMark(a)))); hide($('kC'), !busyRope); $('kC').classList.toggle('hot', busyRope && q.pile > .5); hide($('kS'), !(s.format === 'doubles' && at) && !before()); put($('kS').firstChild, before() ? `${s.work === s.me ? 'You start' : s.team[s.work].name + ' starts'}: change` : mine ? 'Swap: ' + s.team[1 - s.me]?.name + ' works' : 'Swap: take over'); $('kS').classList.toggle('hot', s.format === 'doubles' && at && S.fatigue(wk) > .55);
    put($('actName'), type === 'carry' ? (q.ret ? 'Return bells' : q.down ? 'Lift' : 'Set down') : type === 'hold' ? { ski: 'Pull', row: 'Pull', burpee: 'Drop', wall: 'Throw' }[st.id] : drink ? (a.cup > 0 ? 'Drinking' : a.sips ? 'Drink again' : 'Drink') : 'Start here');
    const fly = simming(), can = playing() && !s.done && !a.fin && (!dr || (roam ? fly || onTrack() : !!b)); hide($('kM'), !can); put($('kM').firstChild, fly ? 'Take control' : 'Simulate'); $('kM').className = fly ? 'big' : 'small'; hide($('kX'), !fly || !!s.live); put($('kX').firstChild, `Speed ${haste}×`); hide($('kZ'), !fly || roam || !!s.live); $('effort').classList.toggle('ro', fly && !!dr && !roam); $('effort').classList.toggle('set', fly && !dr); hide($('kE'), !fly || !!dr || !s.wish); if (fly) for (const k of ['kL', 'kR', 'kA', 'kC', 'kS', 'rope']) hide($(k), true);
    const erg = at && mine && (st.id === 'ski' || st.id === 'row'); hide($('damp'), !erg); if (erg) paintDamper(st.id); hide($('effort'), !mine); hide($('stick'), !!(at && !mine) || (s.format === 'relay' && !mine) || type === 'hold' || type === 'beat' || (type === 'alt') || (dr && dr.wait > 0) || fly);

    // the meter
    let tip = '', name = '', end = '', show = (!!type && !(type === 'rope' && !busyRope)) || heart; hide($('m1'), !show); hide($('m2'), !busyRope);
    if (show) {
      let lo = 0, hi = 0, m = 0, fl = 0;
      if (heart) { const H = v => (v - 100) / 100; lo = H(b.hr[0]); hi = H(b.hr[1]); m = fl = H(a.hr); name = 'Heart'; end = String(Math.round(a.hr)); tip = dr.wait > 0 ? 'Get your breath back.' : a.speed < .6 ? (touch ? 'Stick up to run, left and right to turn.' : 'Hold W to run, A and D to turn.') : a.hr < b.hr[0] ? (a.I * 84 + 92 + a.burn * .1 > b.hr[0] + 3 ? 'Heart rate is climbing into the zone.' : 'Too easy: tap plus for more effort.') : a.hr > b.hr[1] ? 'Too hard: tap minus and let it come down.' : a.boxed > 0 ? 'Steer around, keep the same effort.' : 'In the zone. Hold it there.'; }
      else if (type === 'rope') { lo = .85 / 1.05; hi = 1; m = fl = q.drive ? q.m / 1.05 : 0; name = 'Pull'; }
      else if (type === 'hold') { const z = S.zone(s, a, st); lo = z[0] / 1.4; hi = z[1] / 1.4; m = fl = q.drive ? q.m / 1.4 : 0; name = st.id === 'wall' ? 'Strength' : st.id === 'burpee' ? 'Drop' : 'Pull'; tip = q.drive ? 'Let go in the green band.' : q.rec > 0 ? (st.id === 'wall' ? 'Ball in the air. Squat again as you catch it.' : 'Recover, or wait longer to let the burn drop.') : st.id === 'wall' ? (q.last && s.ub ? 'Squat now: a pause breaks the set.' : 'Hold Throw to squat and load the strength bar.') : `Hold ${$('actName').textContent}.`; if (st.id === 'wall') { end = (a.sex === 'f' ? '2.70' : '3.00') + ' m'; if (q.drop > 0) tip = 'Ball down. Stand tall, then restart.'; } }
      else if (type === 'beat') { lo = S.BEAT.lo / 1.6; hi = S.BEAT.hi / 1.6; m = fl = Math.min(1, q.beat / 1.6); name = 'Knee'; tip = `Next: ${q.side === 'L' ? 'right' : 'left'} leg, when the marker is in the band.`; }
      else if (type === 'alt') { lo = .3; hi = .7; m = .5 + q.b * .4; name = 'Line'; tip = q.side ? `Next: ${q.side === 'L' ? 'right' : 'left'} foot.` : 'Drive with alternate feet.'; end = `${q.len + 1} of 4`; }
      else { lo = q.ret ? .34 : .2; hi = q.ret ? .66 : .8; m = .5 + q.b * .4; name = 'Balance'; tip = q.ret ? 'Centre the marker, then return the bells.' : q.down ? 'Resting your grip. Lift when you are ready.' : q.flow > .3 ? 'Steer left and right to stay balanced.' : touch ? 'Push the stick up to walk.' : 'Hold W to walk.'; }
      if (busyRope) { end = `${q.len + 1} of 4`; const k = $('boxbar').querySelector('.mark'); k.style.left = clamp(q.box / S.ROPE.box, 0, 1) * 100 + '%'; tip = q.stop > 0 ? (q.stopWhy === 'tangle' ? 'Tangled. Get your feet free.' : q.stopWhy === 'line' ? 'On the line. Back inside the box.' : 'Laying the rope aside.') : q.pile > .55 ? (touch ? 'Loose rope at your feet: slide it aside.' : 'Loose rope at your feet: press R to lay it aside.') : q.drive ? (q.box > S.ROPE.box - .5 ? 'End of the box: finish the pull and step forward.' : touch ? 'Keep dragging down, and stick down to step back.' : 'Keep pulling, and hold S to step back.') : q.box > S.ROPE.box - .8 ? 'Step forward and reach for the next grip.' : touch ? 'Drag the rope down while you step back.' : 'Drag the rope down or hold Space, and step back with S.'; }
      band.style.left = lo * 100 + '%'; band.style.width = (hi - lo) * 100 + '%'; mark.style.left = clamp(m, 0, 1) * 100 + '%'; fill.style.width = fl * 100 + '%'; put($('barName'), name); put($('barEnd'), end);
    } else if (drink || a.cup > 0) tip = a.cup > 0 ? 'Drink up on the blue mat. Let go and the cup goes in the bin.' : a.sips ? 'A second cup helps half as much. Or run on.' : 'Hold Drink to ease your fatigue, or run on.';
    else if (at && !mine) tip = s.format === 'doubles' ? 'You are recovering. Swap whenever you want to take over.' : '';
    else if (!mine) tip = s.live ? 'Watch your teammate and get your breath back.' : 'Your teammates race sped up until your leg.';
    else if (at && q.turn) tip = helped ? 'Turn to face the sled.' : touch ? 'Stick left or right: turn to face the sled.' : 'A or D: turn to face the sled.';
    else if (roam) { const G = S.goal(s, s.me); tip = track ? (a.speed < .5 ? (touch ? 'Stick up to run, left and right to turn.' : 'Hold W to run, A and D to turn.') : 'Run as you like. Any arch takes you to the stations.') : ready ? `Tap Start here for ${S.SETS[dr.at]} ${S.STATIONS[dr.at].unit} on the ${S.STATIONS[dr.at].name}.`.replace('Tap', touch ? 'Tap' : 'Press Space:') : G ? `${S.STATIONS[G.i].name}: step into the ring to try it.` : 'Walk up to any station to try it.'; }
    else if (cone) tip = dr.wait > 0 ? 'Get ready to sprint.' : 'Run to the lit cone.';
    else { const G = S.goal(s, s.me), left = G && G.left, turn = G && G.side > 0 ? outer : inside, last = a.seen >= need - 1; tip = !G ? '' : { finish: 'Run to the finish line.', in: a.dist < 8 && Math.abs(a.hd) > .7 && Math.cos(a.hd) > -.3 ? `Turn ${a.hd > 0 ? 'left' : 'right'} onto the track.` : Math.cos(a.hd) < -.3 && a.speed > .5 && left > -9 ? 'Wrong way: turn round.' : left < -9 ? (touch ? 'You passed the IN arch: stick down to step back.' : 'You passed the IN arch: hold S to step back.') : a.slowT > .3 ? `Too slow for the Fast Lane: move ${outer}.` : last && G.away < 26 ? (a.d * G.side > 1 ? `Turn ${turn} into the ${G.wall ? 'WALL BALLS IN' : 'IN'} arch.` : `Move ${turn}: your arch is coming up.`) : !last && near(a) < 20 ? `Not this time: run past the arch, pass ${pass} of ${need}.` : a.boxed > 0 ? 'Boxed in: steer around.' : quick && !inner ? 'You are under 4:00 per km: use the inner Fast Lane.' : inner ? 'Fast Lane: hold 4:00 per km or quicker.' : a.speed < .5 ? (touch ? 'Stick up to run, left and right to turn.' : 'Hold W to run, A and D to turn.') : `Running lane. Slower than 4:00 per km stays ${outer}.`, out: C.water && !a.sips && Math.hypot(a.x - C.water.x, a.z - C.water.z) < 11 && S.fatigue(a) > .1 ? 'Water on the blue mat: stop for a cup, or run past to the OUT arch.' : 'Run out through the OUT arch.', tag: 'High five your teammate in the ring.', back: `You still owe ${many(a.miss || 1, 'lap')}. Go back out, or tap Start here at the ring and take the penalty.`, mark: s.format === 'doubles' && S.team !== 0 && wk !== a ? `${wk.name} starts. Come to the ring.` : 'Run to the ring to start.', posts: q.len ? (q.pick ? 'Run round the sled to the other side.' : 'Pick your side: left or right round the sled.') : 'Run up to the posts behind the sled.', box: q.len ? (q.pick || Math.abs(S.C.into(s.i, a.x, a.z).x) > .98 ? `Run to the ${q.len % 2 ? 'near' : 'far'} white box and turn round.` : 'Pick your side: left or right round the sled.') : 'Run the rope to the far box.' }[G.k] || ''; }
    if (t - mapT > .2) { mapT = t; Plan.mini($('mini'), C, s, null, Math.min(2, devicePixelRatio || 1)); }
    if (fly) tip = skipping ? 'Skipping to the result.' : roam ? 'Simulating the run. The effort is still yours to set.' : dr ? (dr.wait > 0 ? 'Next block coming up.' : `Simulating: ${S.blockName(s, b)}.`) : s.format === 'relay' && s.act !== s.me ? tip : !s.wish && s.t < 260 && mine ? 'Auto pace. Set the effort yourself with minus and plus.' : s.wish && a.burn > 72 && !a.red && mine ? 'Burning up. Ease the effort before you redline.' : (at ? `${st.name}${mine ? '' : `, ${wk.name} works`}. ` : '') + (s.dq || s.ooc ? '' : chase());
    aim(mine && !fly && mode === 'race' ? hint(a, at, q, st) : '');
    if (a.red && mine) tip = 'Redlined. Ease off until the burn drops.'; if (mode === 'count') tip = b ? heart ? `First: ${S.blockName(s, b)}. Keep your heart rate at ${b.hr[0]} to ${b.hr[1]}.` : `First: ${S.blockName(s, b)}.` : 'Set your effort now. Start steady.'; put($('tip'), tip);
  }

  // Which way to turn now, shown as an arrow at the side of the screen and on the stick. l, r, or lr where the choice is yours.
  function hint(a, at, q, st) {
    if (at) { if (st.type !== 'alt' && st.type !== 'rope') return ''; const b = S.C.B[s.i], p = S.C.into(s.i, a.x, a.z); if (q.on) { if (!q.turn) return ''; const to = (st.type === 'alt') === !(q.len % 2) ? 0 : Math.PI, d = S.wrap(to + b.r - a.view); return Math.abs(d) < .35 ? '' : d < 0 ? 'l' : 'r'; } if (q.len && !q.pick && Math.abs(p.x) < .98 && Math.abs(p.z - q.sz) < 2.2 && Math.cos(a.view - b.r) * (p.z > q.sz ? 1 : -1) > .5) return 'lr'; }
    if (a.where === 'track') { if (s.dr && s.dr.free) return ''; if (Math.cos(a.hd) < -.2) return a.hd > 0 ? 'l' : 'r'; if (s.dr) return ''; const G = S.goal(s, s.me); if (Math.abs(a.hd) > .8 && a.dist < 8) return a.hd > 0 ? 'l' : 'r'; if (G && a.seen >= S.C.need[a.run] - 1 && G.away < 13 && G.away > -1.5) return G.side * S.C.side > 0 ? 'r' : 'l'; return ''; }
    const p = S.ahead(s, a); if (!p || (s.dr && s.dr.free)) return ''; const d = S.wrap(Math.atan2(p.x - a.x, -(p.z - a.z)) - a.view); return Math.hypot(p.x - a.x, p.z - a.z) < .6 || Math.abs(d) < .5 ? '' : d < 0 ? 'l' : 'r';
  }
  let aimed = '', aimT = 0; const aim = v => { if (v && v !== aimed) { aimed = v; aimT = t; } else if (!v && aimed && t - aimT > .35) aimed = ''; const e = $('hud'); if (e.dataset.turn !== aimed) e.dataset.turn = aimed; };
  let mapT = -9; const near = a => { const L = S.C.L, f = S.C.first[Math.min(7, a.run)]; return (((f - a.dist) % L) + L) % L; }, atMark = a => { const m = S.markOf(s, a.run, a); return Math.hypot(a.x - m.x, a.z - m.z) < 1; };
  // ---------- instruction cards ----------
  function here() {                                        // what is special about running in this hall
    const C = S.C, n = C.need, c = Venues.city(s.venue), pass = k => k === 1 ? 'the first time you see it' : `on pass ${k}`, odd = [[0, 'run 1'], [7, 'run 8']].filter(([i]) => n[i] !== n[1]).map(([i, x]) => `${x}: ${pass(n[i])}`);
    return [`${c.city}: go in through the IN arch ${pass(n[1])}${odd.length ? ` (${odd.join(', ')})` : ''}. The count is at the top of the screen.`, ...(C.side < 0 ? ['This loop runs clockwise, so the inside lane and the arches are on your right.'] : []), ...(C.wall ? ['After run 8, use the separate WALL BALLS IN arch.'] : [])];
  }
  const lapFine = () => { const l = clamp(Math.round(S.C.laps[1]), 1, 4); return l === 1 ? 'Starting a station without running its lap: disqualified' : `Every lap you leave out: +${[0, 0, 7, 5, 3][l]}:00`; };
  function open(i) {                                       // the instructions, asked for from the pause screen. i: station, or -1 for running
    const id = i < 0 ? 'run' : S.STATIONS[i].id; card = i; const g = guide[id], a = me(), st = S.STATIONS[i], L = S.loads(s, a);
    $('cJudge').previousElementSibling.textContent = 'The judge watches for'; $('cNo').textContent = i < 0 ? where(s) : s.dr ? 'Training' : `Station ${i + 1} of 8`; $('cName').textContent = i < 0 ? g.name : st.name;
    $('cLoad').textContent = s.dr ? `${s.dr.now.n} ${st.unit === 'reps' ? 'reps' : st.unit} today.${s.dr.heavy > 1 && st.key ? ` ${Math.round((s.dr.heavy - 1) * 100)}% heavier than race day.` : ''}` : i < 0 ? 'Eight runs of 1 km, one before every station.' : { ski: '1,000 m', push: `50 m with a ${L.push} kg sled`, pull: `50 m with a ${L.pull} kg sled`, burpee: '80 m', row: '1,000 m', carry: `200 m with two ${L.kb} kg kettlebells`, lunge: `100 m with a ${L.bag} kg sandbag`, wall: `100 reps with a ${L.ball} kg ball to ${a.sex === 'f' ? '2.70' : '3.00'} m` }[id] + (s.format === 'doubles' ? ', shared between you.' : '.');
    const extra = (i < 0 ? here() : []).concat(s.format === 'doubles' ? (i < 0 ? ['Stay beside your partner: more than 50 m ahead costs 1:00.'] : ['Tap Swap at any time to change who works. The other one recovers.']) : s.format === 'relay' && i < 0 ? [`Your stations: ${S.legsOf(s, s.me).map(l => SHORT[l]).join(' and ')}.`, S.legsOf(s, s.me).some((l, k, m) => m[k + 1] === l + 1) ? 'They follow each other: run out by the OUT arch and straight on. After the second one, high five your teammate.' : 'After your station, high five the next teammate by the OUT arch.'] : []);
    $('cHow').replaceChildren(...[...g.how, ...extra].map(x => el('li', '', x))); $('cJudge').replaceChildren(...g.judge.concat(i < 0 ? [lapFine()] : [], s.format === 'doubles' && i < 0 ? ['More than three running penalties: out of competition'] : []).map(x => el('li', '', x)));
    const erg = id === 'ski' || id === 'row'; $('cDamp').hidden = !erg; if (erg) paintDamper(id);
    const duo = s.format === 'doubles' && i >= 0 && s.phase !== 'station'; $('cWho').hidden = !duo; if (duo) { $('who').replaceChildren(...s.team.map((m, n) => { const l = el('label'), r = el('input'); r.type = 'radio'; r.name = 'who'; r.value = n; r.checked = n === s.work; r.onchange = () => { s.work = n; if (s.live) s.epoch++; }; l.append(r, el('span', '', n === s.me ? 'You' : m.name)); return l; })); }
    $('cGo').textContent = s.live ? 'Got it, the clock is running' : 'Got it'; if (!s.live) mode = 'card'; letGo(); $('card').hidden = false; $('card').scrollTop = 0; $('cGo').focus({ preventScroll: true });
  }
  let again = ''; const nearby = () => { const a = me(); return s.phase === 'station' ? s.i : !s.dr && a.where === 'zone' && a.run === a.zi && a.run < 8 ? a.run : -1; };      // the station you are at or walking to
  $('pCard').onclick = () => { sound(); again = back; $('pause').hidden = true; open(nearby()); };
  function shut() { if ($('card').hidden) return; $('card').hidden = true; card = -1; document.activeElement?.blur(); letGo(); if (mode === 'card') mode = again || 'race'; again = ''; }
  $('cGo').onclick = () => { sound(); shut(); };

  // ---------- flow ----------
  const show = id => { for (const k of ['menu', 'pause', 'end', 'tend']) $(k).hidden = k !== id; if (id) $('card').hidden = true; $('hud').hidden = !['race', 'count', 'wait', 'pause', 'card'].includes(mode); $('opening').hidden = mode !== 'load'; $('after').hidden = mode !== 'done' || !!s.dr || !!id; };
  function start(opt) {                                     // straight in when the hall is ready, and it nearly always is. If not, the picture keeps moving for the moment it takes
    if (mode === 'pause') keep(); enter(S.create(Object.assign({ seed: 1 + Math.floor(Math.random() * 1e6), lv: ath.lv }, opt)), opt);
  }
  function enter(n, opt, on) {                             // on: go on with a race that was left
    if (n.live || World.prepare(w, hallOf(n), n, 10)) { begin(n, opt, on); return; }
    S.use(s.venue, s.K > 8); due = { n, opt, on }; mode = 'load'; $('opening').textContent = `Opening the hall in ${Venues.city(n.venue).city}`; show();
  }
  function begin(n, opt, on) {
    s = n; S.use(s.venue, s.K > 8); queue = []; ahead = ''; clearTimeout(later); reveal = null; if (!opt.drill) sess = null; rope.id = null; rope.on = rope.by = false; Object.assign(me().damp, damp); bots = []; choice = opt; skipping = false; gaze.x = gaze.y = 0; letGo(); toasts.forEach(x => x.el.remove()); toasts = []; w.clear(); w.finT = 0; w.camInit = false; told = {}; $('lobby').hidden = true; $('setup').hidden = $('tabs').hidden = false;
    count = 3.6; mode = 'count'; if (s.live) { Live.bind(s); mode = 'wait'; } $('card').hidden = true; again = ''; show(); document.activeElement?.blur(); if (scrollY) scrollTo(0, 0);
    if (on) { mode = 'race'; toast((simming() ? 'Simulating: ' : 'Back in: ') + (s.dr ? s.dr.name : title(s)), 'info'); }
    else if (s.dr) { if (s.dr.auto || s.dr.free) mode = 'race'; toast(s.dr.auto ? `Simulating: ${s.dr.name}` : s.dr.name, 'info'); } else { if (auto && !s.live) mode = 'race'; toast((auto ? 'Simulating: ' : '') + title(s), 'info'); }      // everything goes straight into the hall. The instructions are on the pause screen
  }
  function go(sim) { const c = chosen(); if (!w || !ranking(c)) return; auto = !!sim; Object.assign(prev, c); save('setup3', c); sound(); if (c.format !== 'solo' && c.mates === 'live' && liveOk !== false) lobby(c); else start(Object.assign({}, c, Rank.setup(c.event, c.venue, c.format, c.division, S.FORMATS))); }
  async function lobby(c) {
    mode = 'lobby'; const b = $('lobbyGo'); b.disabled = b.hidden = false; b.textContent = 'Start now'; delete b.dataset.pick; delete b.dataset.n; delete $('slots').dataset.key; $('setup').hidden = $('tabs').hidden = true; $('lobby').hidden = false; $('lobbyHead').textContent = `Finding your ${S.FORMATS[c.format].name.toLowerCase()} team`; $('lobbyText').textContent = 'Connecting.'; const want = S.FORMATS[c.format].divs[c.division].sex; slots([...want], []); $('menu').scrollTop = 0;
    const ok = await Live.ready(); if (mode !== 'lobby') return; liveOk = ok; if (!ok) { $('lobbyText').textContent = 'Live play is not available here. Start with computer teammates instead.'; return; }
    let seen = c.venue; Live.find({ e: c.event, c: c.venue, f: c.format, d: c.division, K: c.K, sex: c.sex, b: c.build, n: c.nick, p: c.picks, l: ath.lv }, x => {
      if (x.board) { draft(x); return; }
      if (x.error) { $('lobbyText').textContent = 'The team room could not open. Try again, or start with computer teammates.'; return; }
      if (x.venue && x.venue !== seen) { seen = x.venue; queue = [{ n: Object.assign(make(c), { venue: seen }) }]; } slots(x.want, x.names); $('lobbyHead').textContent = `Finding your ${S.FORMATS[c.format].name.toLowerCase()} team, ${Venues.city(x.venue).city}`; $('lobbyText').textContent = x.count > 1 ? (x.lead ? 'Starting when the team is full, or press Start now to fill up with computer teammates.' : 'You are in. The first player starts the race.') : x.left > 0 ? `Waiting for ${S.FORMATS[c.format].name} ${S.FORMATS[c.format].divs[c.division].name} players with this page open. ${x.left} s.` : 'Nobody else is waiting right now. Keep waiting, or start with computer teammates.';
      $('lobbyGo').hidden = x.count > 1 && !x.lead; $('lobbyGo').dataset.n = x.count;
    }, o => { $('lobbyText').textContent = 'Team ready.'; start(Object.assign(o, { build: c.build, sex: c.sex, mates: 'live' })); });
  }
  function draft(x) {                                      // the shared station board of a live relay team
    const ok = x.ready[x.seat], mine = x.board.filter(n => n === x.seat).length; $('lobbyHead').textContent = 'Choose your stations'; $('lobbyGo').hidden = false; $('lobbyGo').disabled = ok; $('lobbyGo').textContent = ok ? 'Waiting for the team' : 'Ready'; $('lobbyGo').dataset.pick = 1;
    $('lobbyText').textContent = (x.lost !== undefined ? `A teammate already has ${SHORT[x.lost]}. ` : '') + (mine > 1 ? x.board.includes(-1) ? 'You have two. Tap a free one to change.' : 'Every station is taken. Press Ready.' : `Tap ${mine ? 'one more free station' : 'two free stations'}.`) + ` You run the 1 km before each. Starting in ${x.left} s.`;
    const key = JSON.stringify([x.board, x.names, x.ready]); if ($('slots').dataset.key === key) return; $('slots').dataset.key = key; const had = document.activeElement?.dataset?.st;
    $('slots').replaceChildren(...x.board.map((n, i) => { const l = el('li', n === x.seat ? 'mine' : n < 0 ? 'wait' : ''), b = el('button'); b.type = 'button'; b.dataset.st = i; b.disabled = n >= 0 && n !== x.seat; b.setAttribute('aria-pressed', n === x.seat); b.append(el('span', '', `${i + 1}. ${S.STATIONS[i].name}`), el('span', '', n < 0 ? 'Free' : x.names[n] + (n !== x.seat && x.ready[n] ? ', ready' : ''))); b.onclick = () => Live.take(i); l.append(b); return l; }));
    if (had) $('slots').querySelector(`[data-st="${had}"]`)?.focus({ preventScroll: true });
  }
  const slots = (want, names) => $('slots').replaceChildren(...want.map((x, i) => { const l = el('li', names[i] ? '' : 'wait'); l.append(el('span', '', names[i] || 'Open place'), el('span', '', x === 'f' ? 'Woman' : 'Man')); return l; }));
  $('lobbyGo').onclick = () => { if ($('lobbyGo').dataset.pick) { sound(); Live.agree(); } else if (+$('lobbyGo').dataset.n > 1) Live.startNow(); else { Live.stop(); mode = 'menu'; start(Object.assign(chosen(), { mates: 'ai' })); } };
  $('lobbyStop').onclick = () => { Live.stop(); mode = 'menu'; $('lobby').hidden = true; $('setup').hidden = $('tabs').hidden = false; describe(); };
  let back = 'race'; const spare = () => { const q = s.q; if (!s.live && s.phase === 'station' && q && q.drive && S.worker(s) === me()) { q.drive = q.buf = false; q.m = 0; q.rec = Math.max(q.rec, .3); q.recMax = Math.max(q.recMax || 0, .3); } };      // a rep cut short by a pause or a fold is taken again, not judged
  function pause() { if (!playing() && mode !== 'wait') return; back = mode; if (!s.live) mode = 'pause'; spare(); letGo(); $('pHead').textContent = s.live ? 'Live race' : s.dr ? s.dr.free ? 'Practice paused' : 'Training paused' : 'Race paused'; if (s.dr) offers('pPick', sess === ROAM ? null : sess); else $('pPick').hidden = true; inside(); $('pNote').textContent = s.live ? 'Your teammates are still racing, so the clock keeps running. The main menu takes you out of this race.' : s.dr && s.dr.free ? `${(s.dr.m / 1000).toFixed(2)} km run and ${many(s.dr.sets, 'set')} done.` : s.dr ? `${sess ? sess.name : 'Session'}, part ${s.dr.k + 1} of ${s.dr.blocks.length}. You can leave and go on later from the main menu. The reward comes at the end.` : `${title(s)}, ${F(s.clock)} on the clock. You can leave and go on later from the main menu.`; for (const k of ['menu', 'end']) $(k).hidden = true; $('pause').hidden = false; $('pause').scrollTop = 0; $('resume').focus({ preventScroll: true }); }
  function resume() { sound(); if (mode === 'pause') mode = back; $('pause').hidden = true; show(); document.activeElement?.blur(); }
  function menu() {                                        // out of any race or session, at any moment, to the page where you pick the next one
    const on = !!s.dr; if (mode === 'pause') keep(); Live.stop(); mode = 'menu'; sess = null; due = reveal = null; skipping = false; letGo(); w.clear(); w.finT = 0; w.camInit = false; ahead = ''; prep(chosen(), true); ready(); shown = ath.week; describe(); camp(on); show('menu');
  }

  // ---------- how tired it feels ----------
  let beatT = 0, breathT = 0, pulse = 0, told = {};
  function breath(out, vol, len) { if (!ac || muted) return; const n = ac.createBufferSource(), f = ac.createBiquadFilter(), g = ac.createGain(), now = ac.currentTime; n.buffer = noise; n.loop = true; f.type = 'bandpass'; f.frequency.value = out ? 620 : 1150; f.Q.value = 1.1; g.gain.setValueAtTime(.0001, now); g.gain.linearRampToValueAtTime(vol, now + len * .4); g.gain.linearRampToValueAtTime(.0001, now + len); n.connect(f).connect(g).connect(ac.destination); n.start(now, Math.random() * 2); n.stop(now + len); }
  function feel(dt) {
    const a = me(), f = S.fatigue(a), idle = s.format === 'relay' && s.act !== s.me, live = mode === 'race' && !s.done && !idle, hard = Math.max(0, (a.hr - 150) / 45), h = $('haze'); pulse = Math.max(0, pulse - dt * 3);
    if (live) {
      beatT -= dt; if (beatT <= 0) { beatT = 60 / a.hr; pulse = 1; if (a.hr > 168 || a.red) { const v = .07 + .16 * Math.max(f, a.burn / 100); if (ac && !muted) { tone(62, 40, .12, v); setTimeout(() => tone(54, 36, .1, v * .7), 130); } } if (a.red) try { navigator.vibrate?.(35); } catch {} }
      breathT -= dt; if (breathT <= 0 && hard > 0) { const len = .95 - .5 * Math.min(1, hard * .6 + a.burn / 200); breathT = len * 2.1; const v = .05 + .22 * Math.min(1, hard * .5 + a.burn / 130); breath(false, v * .7, len * .9); setTimeout(() => { if (mode === 'race') breath(true, v, len); }, len * 1000); }
      const cue = (k, on, text) => { if (on && !told[k]) { told[k] = 1; toast(text, 'info'); } else if (!on && told[k] && k !== 'l2') delete told[k]; };
      cue('burn', a.burn > 60 && !a.red, 'Lungs burning: ease the effort'); cue('l1', a.heavy > .3 && a.where === 'track', 'Heavy legs: let them come back'); cue('l2', a.legs < 30, 'Legs are nearly gone'); cue('g', a.arms < 25, 'Grip is slipping');
      if (s.format === 'doubles') { const m = s.team[1 - s.me]; cue('m', s.phase === 'station' && S.worker(s) === m && (m.burn > 70 || Math.min(m.legs, m.arms) < 22), m.name + ' is calling for a swap'); }
    }
    const o = live || mode === 'pause' || mode === 'card' ? Math.min(.9, Math.max(0, f - .14) * 1.4 + (a.red ? .22 : 0)) : 0; h.style.opacity = (o * (calm ? 1 : .84 + .16 * pulse)).toFixed(3);
  }

  // ---------- the finish ----------
  function finish() {
    forget(s.dr ? 'camp' : 'race', s);
    if (s.dr) { mode = 'done'; letGo(); fx.horn(); $('card').hidden = true; $('hud').hidden = false; const see = reveal = () => { if (reveal !== see) return; reveal = null; trained(); }; setTimeout(see, 1300); return; }
    const out = !!(s.dq || s.ooc), k = key(s.format, s.division), old = best[k], pb = !out && (!old || s.clock < old); if (pb) { best[k] = Math.round(s.clock); save('best', best); }
    rankIt(out); save('last', { name: title(s) + ', ' + Venues.city(s.venue).city, time: out ? (s.dq ? 'DQ' : 'Unranked') : F(s.clock), note: s.dq ? s.dq : s.ooc ? 'out of competition' : (s.pen ? `with ${F(s.pen)} of penalties, ` : 'no penalties, ') + `place ${s.place} of ${s.ai.length + 1}` });
    if (!out) w.confetti(); fx.horn(); mode = 'done'; letGo(); $('card').hidden = true; const see = reveal = () => { if (reveal !== see) return; reveal = null; results(pb, out); show('end'); $('end').scrollTop = 0; }; show(); setTimeout(see, skipping ? 2400 : 5200);
  }
  let earned = null, reveal = null; $('after').onclick = () => { if (reveal) reveal(); };      // the finish scene plays for a few seconds, or until you ask for the result
  function rankIt(out) {                                   // points for this finish, and whatever it opens
    const k = Rank.keyOf(s.format, s.rdiv), before = stand(s.format, s.rdiv), winner = Math.min(...(s.results || []).filter(r => !r.out).map(r => r.t), 1e9), pts = out ? 0 : Rank.points(s.event, s.place, s.clock, winner, s.K > 8);
    if (!out) { record[k] = Rank.add(record[k], { e: s.event, v: s.venue, p: s.place, pts, at: Date.now() }); save('rank', record); } const share = out ? 0 : clamp(1 - (s.place - 1) / (s.ai.length || 1), 0, 1), up = out && s.dq ? null : Train.race(ath, share, s.K > 8); if (up) { ath = up.p; save('athlete', ath); } const after = stand(s.format, s.rdiv); earned = { pts, before, after, up, fresh: Object.keys(E).filter(x => after.open[x].open && !before.open[x].open && Rank.allowed(x, s.format, s.rdiv, S.FORMATS)) };
  }
  function rankText(out) {
    const { pts, before: b, after: a, fresh } = earned, p = el('div'), moved = !b.rank ? '' : a.rank < b.rank ? `, up from ${b.rank}` : a.rank > b.rank ? `, down from ${b.rank}` : ''; $('rankPts').textContent = out ? 'No ranking points' : `+${many(pts, 'ranking point')}`;
    const next = Object.keys(E).find(x => !a.open[x].open && Rank.allowed(x, s.format, s.rdiv, S.FORMATS)), o = next && a.open[next], miss = o ? [o.pts ? '' : many(o.need - a.pts, 'more point'), o.spot ? '' : 'a top 3 finish or a world top 15 place', o.fit ? '' : `level ${o.lv} in all four skills`].filter(Boolean).join(' and ') : '';
    p.append(el('span', '', `${a.pts ? `World rank ${a.rank}${moved}, with ${many(a.pts, 'point')}.` : 'You are not ranked yet.'}${s.K > 8 && !out ? ' Fast races give half points.' : ''}`)); for (const x of fresh) p.append(el('b', '', `${E[x].name} unlocked`)); if (next) p.append(el('span', '', `${E[next].name} still needs ${miss}.`)); $('rankTxt').replaceChildren(p); $('grew').hidden = !earned.up; if (earned.up) skills($('skills4'), earned.up.after, earned.up.before, me().sex);
  }
  function results(pb, out) {
    const d = S.divOf(s), runs = s.runs.reduce((a, b) => a + b, 0), sts = s.sts.reduce((a, b) => a + b, 0), a = me(), nth = ['First', 'Second', 'Third'][s.place - 1] || 'Place ' + s.place;
    $('verdict').textContent = `${title(s)}: ${s.dq ? 'disqualified' : s.ooc ? 'out of competition' : `${nth}${s.place <= 3 ? ' place' : ''} of ${s.ai.length + 1}`}${pb ? '. Your best yet' : ''}`; $('venue').textContent = `${where(s)}, ${Venues.city(s.venue).hall}`; rankText(out);
    $('total').textContent = s.dq ? 'DQ' : F(s.clock); $('total').className = out ? 'dq' : '';
    const row = (x, y, c) => [el('span', c, x), el('b', c, y)]; $('sum').replaceChildren(...row('Race time', F(s.t)), ...row('Time penalties', s.pen ? '+' + F(s.pen) : 'None', s.pen ? 'p' : ''), ...row(out ? 'Time, not ranked' : 'Official time', F(s.clock), 't'), ...(s.dq ? row('Disqualified', s.dq, 'p') : s.ooc ? row('Out of competition', 'more than 3 running penalties', 'p') : []));
    const fade = s.runs.length > 7 ? (s.runs[7] - s.runs[0]) / s.runs[0] : 0, reds = a.reds, gap = Math.round(s.clock - d.median);
    const set = s.sim > 2 && s.fT ? (s.wT || 0) / s.fT : 0, avg = set ? s.wE / s.wT : 0, auto1 = s.sim > 2 && set < .05, why = reds ? `You redlined ${reds === 1 ? 'once' : reds + ' times'}. Ease off earlier next time.` : fade > .08 && s.format === 'solo' ? `Your last run was ${Math.round(fade * 100)}% slower than your first, so a calmer start should help.` : out ? '' : auto1 && s.place > 3 ? 'Auto pace is careful. Set the effort yourself to fight for the podium.' : set > .5 && s.place > 3 && avg < .91 ? 'There was more in you: try a little more effort.' : set > .5 && s.place > 3 && avg > .98 ? 'That was a little more than you could hold. Try a few percent less.' : s.clock >= HOUR && s.clock < HOUR + 240 ? `Under 60 minutes was only ${F(s.clock - HOUR + 1)} away.` : 'You paced it well.';
    $('story').textContent = (s.sim > 2 ? s.own < 2 ? 'Simulated from start to finish. ' : `${Math.round(s.sim / (s.sim + s.own) * 100)}% of this race was simulated. ` : '') + (set >= .05 ? `You set the effort${set < .95 ? ` for ${Math.round(set * 100)}% of that` : ''}, ${Math.round(avg * 100)}% on average. ` : '') + (d.est || out ? '' : `${F(Math.abs(gap))} ${gap <= 0 ? 'faster' : 'slower'} than the median ${title(s)} finish in real races (${F(d.median)}). `) + `${why} Running took ${F(runs)}, stations ${F(sts)} and transitions ${F(s.zoneT)}.${s.format === 'doubles' ? ` You swapped ${s.swaps} ${s.swaps === 1 ? 'time' : 'times'}.` : ''}`;
    const aw = won[key(s.format, s.division)] ||= {}, got = [], tag = (svg, b, x) => { const e = el('div'), q = el('span'); e.innerHTML = svg; q.append(el('b', '', b), x); e.append(q); got.push(e); };
    if (s.place <= 3 && !out) { aw.place = Math.min(aw.place || 9, s.place); tag(flagSvg(s.place), nth + ' place flag', title(s) + ', ' + where(s)); }
    if (s.unbroken && s.K === 8 && !out && !s.simWall) { aw.ub = 1; tag(badgeSvg(), '100 wall balls unbroken', `One continuous set, ${S.loads(s, a).ball} kg to ${S.TARGET[a.sex].toFixed(2)} m`); }
    if (s.clock < HOUR && !out) { aw.h60 = Math.min(aw.h60 || 9999, Math.floor(s.clock)); tag(hourSvg(), 'Under 60 minutes', `${F(s.clock)}, ${title(s)}, ${where(s)}`); }
    save('awards', won); $('awards').replaceChildren(...got);
    let n = 0; $('board').replaceChildren(...(s.results || []).map(r => { const e = el('div', r.me ? 'me' : ''); e.append(el('span', '', r.out ? '-' : String(++n)), el('span', '', r.name), ...(r.note ? [el('small', '', r.note)] : []), el('b', '', r.out ? (s.dq ? 'DQ' : 'Unranked') : F(r.t))); return e; }));
    const top = Math.max(1, ...s.runs, ...s.sts); $('splits').innerHTML = S.STATIONS.map((x, i) => `<div><span>Run ${i + 1}</span><i style="--p:${(s.runs[i] || 0) / top * 100}%"></i><b>${F(s.runs[i] || 0)}</b></div><div class="st"><span>${x.name}${s.format === 'relay' ? ', ' + s.team[s.legs[i]].name : ''}</span><i style="--p:${(s.sts[i] || 0) / top * 100}%"></i><b>${F(s.sts[i] || 0)}</b></div>`).join('');
    const all = s.team.flatMap(x => x.log).sort((x, y) => x.at - y.at); $('logHead').textContent = s.pen ? `Penalties: ${F(s.pen)}` : 'No time penalties';
    const lines = all.map(l => `${l.where}: ${l.why}, +${F(l.secs)}`); if (s.dq) lines.push('Disqualified: ' + s.dq); lines.push(`${s.warns} ${s.warns === 1 ? 'warning' : 'warnings'} from the judge`); if (s.format === 'solo') lines.push(`Wall balls: ${s.ub ? 'unbroken' + (s.K < 8.1 ? s.simWall ? ', but simulated, so no badge' : '' : ', but the badge needs a full race') : `set broken at rep ${s.ubAt}, ${s.ubWhy}`}`); else if (S.divOf(s).sex.includes('f') && S.divOf(s).sex.includes('m')) lines.push(`Wall balls: women ${s.hits.f}, men ${s.hits.m}`);
    $('log').replaceChildren(...lines.map(x => el('li', '', x))); $('copy').textContent = 'Copy result';
  }
  $('setup').addEventListener('submit', e => { e.preventDefault(); if (w) go(); });
  $('hold').onclick = pause; $('swap').onclick = pause; $('resume').onclick = resume; $('quit').onclick = menu; $('change').onclick = menu; $('startSim').onclick = () => go(true); for (const [k, sim] of [['again', false], ['againSim', true]]) $(k).onclick = () => { sound(); if (s.live) { menu(); go(sim); } else { auto = sim; start(choice); } };
  $('copy').onclick = async () => { const x = `Hybrid race sim, ${title(s)}, ${where(s)}: ${s.dq ? 'DQ (' + s.dq + ')' : F(s.clock) + (s.ooc ? ' (out of competition)' : `, place ${s.place} of ${s.ai.length + 1}`)}, penalties ${F(s.pen)}${s.unbroken && s.K === 8 && !s.simWall ? ', 100 wall balls unbroken' : ''}`; try { await navigator.clipboard.writeText(x); $('copy').textContent = 'Copied'; } catch { $('copy').textContent = 'Copy not allowed here'; } };
  $('skip').onclick = () => { let n = 0; while (mode === 'race' && !s.done && s.act !== s.me && n++ < 40000) tick(1 / 60, true); if (w) w.camInit = false; };

  function tick(dt, quiet) {                               // one fixed step of the race
    const inp = inputs(dt), c0 = s.q.cyc, at = s.phase === 'station', wk = S.worker(s), h0 = s.hits.f + s.hits.m; const k0 = s.dr ? s.dr.k : 0, x0 = me().x, z0 = me().z; S.step(s, inp, dt); if (s.dr && s.dr.k !== k0 && !s.done && w && Math.hypot(me().x - x0, me().z - z0) > 2) w.camInit = false; const mine = wk === me() && !quiet;
    if (at && mine && s.q.cyc !== c0 && S.STATIONS[Math.min(7, s.i)].type === 'alt') fx.step(); if (!quiet && s.hits.f + s.hits.m > h0) setTimeout(() => { fx.hit(); }, 330);
    for (const e of s.ev) { if (quiet || ((e.kind === 'good' || e.kind === 'meh') && !mine) || (simming() && (e.kind === 'meh' || (haste > 1 && !s.live && ['good', 'info'].includes(e.kind)))) || (s.format === 'relay' && s.act !== s.me && !s.live && e.kind !== 'pen' && e.kind !== 'big')) continue; toast(e.text, e.kind); } s.ev.length = 0;
    s.enter = null; if (!s.dr) { const f = simming(); s.sim = (s.sim || 0) + (f ? dt : 0); s.own = (s.own || 0) + (f ? 0 : dt); if (f && (at ? wk === me() : s.format !== 'relay' || s.act === s.me)) { s.fT = (s.fT || 0) + dt; if (s.wish) { s.wT = (s.wT || 0) + dt; s.wE = (s.wE || 0) + dt * S.eff(me()); } } if (f && at && s.i === 7) s.simWall = 1; }
    if (s.done) finish();
  }
  let foot = 0;
  function frame(dt) {                                     // advance and draw
    t += dt; settle(dt); const still = held1(dt);
    if (mode === 'wait' && Live.ok()) { mode = 'count'; count = 4.6; }
    if (mode === 'count' && !still) {
      const a = Math.ceil(count), m = me(); count -= dt; if (Math.ceil(count) !== a && count > 0 && count < 4) { fx.beep(); toast(String(Math.ceil(count)), 'big'); }
      m.effort = clamp(m.effort + (held.U - held.D) * .4 * dt, .5, 1.2); if (count <= 0) { mode = 'race'; fx.horn(); toast(s.format === 'relay' && s.act !== s.me ? s.team[s.act].name + ' starts' : 'Go', 'big'); for (const k in edge) edge[k] = 0; if (s.live) $('card').hidden = true; }
    }
    if (!still) nudge(dt); if (skipping) { const t0 = performance.now(); while (mode === 'race' && simming() && performance.now() - t0 < 120) tick(1 / 60, true); if (w) w.camInit = false; if (mode !== 'race' || !simming()) skipping = false; }
    if (mode === 'race' && !still) {
      const wait = s.format === 'relay' && !s.live && s.act !== s.me, fly = simming() && !s.live, ff = wait ? Math.max(6, fly ? haste : 0) : fly ? haste : 1, steps = s.team.map(a => a.stride); acc = Math.min(acc + dt, .25); while (acc >= 1 / 60 && mode === 'race') { acc -= 1 / 60; for (let n = 0; n < ff && mode === 'race'; n++) { tick(1 / 60); if (ff > 1 && (wait ? s.act === s.me : !simming())) break; } }
      if (ff > 1) s.team.forEach((a, n) => { const d = a.stride - steps[n]; if (d > 0) a.stride = steps[n] + d / ff * (1 + .12 * Math.min(ff, 4)); });      // sped up, the ground goes by faster but the legs keep a human rhythm
      const a = me(); if (a.speed > .5 && (s.format !== 'relay' || s.act === s.me) && !(s.phase === 'station' && S.STATIONS[s.i].type !== 'alt' && S.STATIONS[s.i].type !== 'rope')) { const k = Math.floor(a.stride * 2); if (k !== foot) { foot = k; fx.step(); } }      // one sound for every foot that lands
    }
    if (s.live) Live.tick(performance.now()); if (mode === 'race' || mode === 'count') scout(1.5);
    toasts = toasts.filter(x => x.until > t || (x.el.remove(), false)); feel(dt);
    if (crowd) crowd.gain.value = muted || mode === 'pause' || mode === 'card' ? 0 : mode === 'done' ? .9 : .28;
    if (['race', 'count', 'wait', 'card'].includes(mode)) hud(); if (mode === 'menu' || mode === 'lobby' || mode === 'load') ready();
    const out = mode === 'menu' || mode === 'lobby' || mode === 'load', l = out ? load0() : '';
    World.draw(w, s, mode === 'pause' || mode === 'card' ? .001 : dt, { t: mode === 'pause' || mode === 'card' ? hush : (hush = t), calm, menu: out, last: l, run: mode === 'race', fpv, gaze, watch: s.format === 'relay' ? s.act : s.format === 'doubles' && s.phase === 'station' ? s.work : s.me });
  }
  let hush = 0, l0 = null, l0t = -9; const load0 = () => { if (t - l0t > 2 || l0 === null) { const l = load('last'); l0t = t; l0 = l ? `LAST RACE ${l.time}`.toUpperCase().slice(0, 40) : ''; } return l0; };

  // ---------- drawing size and quality ----------
  // The game may draw only so many pixels a second on this device. The number is found out as it runs and then fits any screen: a small cover screen is drawn sharper, a big one softer.
  let room = touch ? 2.4e6 : 3.7e6, slow = 0, trips = 0, seen = '', was = [0, 0, ''], pose = 0; const view = $('view');
  // Where a half folded screen bends, in this page's own coordinates. Browsers only tell a framed page that it is folded, so the line comes from the middle of the screen.
  function crease() {
    const flat = ['', 0], h = is('(vertical-viewport-segments: 2)'), v = !h && is('(horizontal-viewport-segments: 2)'); if (!h && !v) return flat;
    const g = window.viewport?.segments, W = innerWidth, H = innerHeight; if (g && g.length === 2) return h ? ['half', Math.round((g[0].bottom + g[1].top) / 2)] : ['book', Math.round((g[0].right + g[1].left) / 2)];
    const at = h ? screen.height / 2 - (gap ? gap[1] : Math.max(0, screen.height - H)) : screen.width / 2 - (gap ? gap[0] : Math.max(0, (screen.width - W) / 2)), n = h ? H : W; return at > n * .3 && at < n * .7 ? [h ? 'half' : 'book', Math.round(at)] : flat;
  }
  const fit = () => { const H = was[2] === 'half' ? was[3] : innerHeight; World.size(w, innerWidth, H, clamp(Math.sqrt(room / (innerWidth * H)), .7, 1.75), was[2] === 'half' ? 50 : 0); slow = .016; };
  // Looks at the shape of the screen a few times a second as well as on every resize, because folding and turning do not always send one.
  function look() {
    const W = innerWidth, H = innerHeight, [k, at] = crease(), id = [W, H, devicePixelRatio, k, at].join(); if (id === seen || !W || !H) return; const first = !seen, big = !first && (k !== was[2] || Math.abs(W - was[0]) > was[0] * .12 || Math.abs(H - was[1]) > was[1] * .34); seen = id;
    root.classList.toggle('half', k === 'half'); root.classList.toggle('book', k === 'book'); if (k) root.style.setProperty('--fold', at + 'px'); was = [W, H, k, at]; fit(); if (!big) return;
    w.camInit = false; gaze.id = null; gaze.x = gaze.y = 0; if (!playing()) return; spare(); letGo(); rope.id = null; rope.on = rope.by = false; showRope(0);
    if (!s.live && !simming()) { if (pose <= 0) toast('Screen changed. The clock is waiting', 'info'); pose = 1.8; }
  }
  // After a fold or a turn the clock waits a moment, until your hands are back on the controls.
  function held1(dt) { if (pose <= 0) return false; if (!playing() || s.live || simming()) { pose = 0; return false; } pose -= dt; if (pose < 1.3 && (stick.id !== null || rope.id !== null || Object.values(held).some(Boolean))) pose = 0; if (pose <= 0 && mode === 'race') toast('Go', 'good'); return pose > 0; }
  // Keeps the screen from going dark while a race runs by itself. Some browsers say no to a page inside another page, and that is fine.
  let lamp = null, asked = 0; function glow() { const want = ['race', 'count', 'wait'].includes(mode) && !document.hidden; if (!want) { if (lamp && lamp.release) lamp.release().catch(() => {}); lamp = null; return; } if (lamp || asked > 2 || !navigator.wakeLock) return; lamp = {}; navigator.wakeLock.request('screen').then(l => { lamp = l; l.addEventListener('release', () => { if (lamp === l) lamp = null; }); }, () => { asked++; lamp = null; }); }
  // Full screen, where the browser allows it.
  const whole = () => !!(document.fullscreenElement || document.webkitFullscreenElement), canFull = document.fullscreenEnabled || document.webkitFullscreenEnabled, tellFull = () => { for (const k of ['full1', 'full2']) { $(k).hidden = !canFull; $(k).textContent = whole() ? 'Leave full screen' : 'Full screen'; } }; tellFull();
  for (const k of ['full1', 'full2']) $(k).onclick = async () => { try { if (whole()) await (document.exitFullscreen || document.webkitExitFullscreen).call(document); else await (root.requestFullscreen || root.webkitRequestFullscreen).call(root, { navigationUI: 'hide' }); } catch { $(k).textContent = 'Full screen is not allowed here'; } };
  for (const n of ['fullscreenchange', 'webkitfullscreenchange']) document.addEventListener(n, tellFull);
  // Phones take the graphics away from pages in the background. The race waits, and the picture is made again when they come back.
  view.addEventListener('webglcontextlost', e => { e.preventDefault(); if (playing() && !s.live) { pause(); keep(); } $('pNote').textContent = 'Your device reset the graphics. The picture will be back in a moment.'; });
  view.addEventListener('webglcontextrestored', () => setTimeout(() => { try { World.revive(w); seen = ''; look(); if (mode === 'pause') $('pNote').textContent = 'Your device reset the graphics. Everything is back, and your race is where you left it.'; } catch (e) { console.error(e); $('pNote').textContent = 'The graphics did not come back. Load the page again: your race is kept in the main menu.'; } }, 60));
  let lookT = 0;
  function loop(now) {
    requestAnimationFrame(loop);                           // asked for first, so nothing that goes wrong in one picture can stop the game
    if (!window.HOLD_LOOP) {
      const dt = Math.min(.1, (now - last) / 1000 || .016); last = now; if (now - lookT > 250) { lookT = now; look(); glow(); } try { frame(dt); trips = 0; } catch (e) { console.error(e); w.dressed = null; if (++trips === 40) menu(); } if (!queue.length && !due) slow = slow * .95 + dt * .05;
      if (slow > .029 && t > 3) { if (view.width > innerWidth * .88) { room = view.width * view.height * .72; fit(); } else if (w.sun.shadow.mapSize.x > 1024) { w.sun.shadow.mapSize.set(1024, 1024); w.sun.shadow.map?.dispose(); w.sun.shadow.map = null; slow = .016; } }   // keep phones smooth
    }
  }
  function boot(old) {
    const run = () => {
      try { w = World.build($('view')); } catch (e) { console.error(e); $('start').textContent = 'This browser cannot show 3D'; return; }
      for (const n of ['resize', 'orientationchange']) addEventListener(n, look); look(); const c = chosen(); s = make(c); S.use(s.venue, s.K > 8); World.open(w, S.C, s); prep(c, true); describe();
      if (old && S.renew(old.s) && old.s.v === 6 && Venues.has(old.s.venue) && Rank.has(old.s.event) && (old.s.format !== 'relay' || S.isLegs(old.s.legs)) && !old.s.done && !old.s.live) { s = old.s; S.use(s.venue, s.K > 8); choice = old.c; if (s.dr) sess = s.dr.free ? ROAM : Train.session(...(choice && choice.sid || [1, 0])); if (s.dr) offers('pPick', s.dr.free ? null : sess); inside(); mode = 'pause'; $('pNote').textContent = `The game was updated. Your ${s.dr ? 'session' : 'race'} is where you left it.`; show('pause'); }
      window.Game = { get s() { return s; }, get mode() { return mode; }, w, frame, look, get pose() { return pose; }, get room() { return room; }, set room(v) { room = v; }, held, edge, press, lift, stick, gaze, setHelp, setAuto, simming, go, get haste() { return haste; }, set haste(v) { haste = v; }, train, practice, start, keep, left, pickUp, tick, shut, results, get bots() { return bots; } };
      Live.ready().then(ok => { liveOk = ok; if (mode === 'menu') describe(); }); requestAnimationFrame(loop);
    };
    const f = Promise.all([document.fonts?.load ? Promise.race([document.fonts.load('700 40px "Barlow Condensed"'), new Promise(r => setTimeout(r, 1500))]) : 0, People.ready()]); f.then(() => setTimeout(run, 30), run);
  }
  Host.invite($('invite')); Host.keep(() => ({ s: ['race', 'count', 'pause', 'card'].includes(mode) && !s.live ? s : null, c: choice }));
  Host.ready(boot);
}
