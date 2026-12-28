/* Connects the game to this website's own live server (src/worker.js). Nothing is opened until a player starts a live
   doubles or relay race. A player is a random number made for this visit and a racer name the game gives them from a fixed list. */
(() => {
  'use strict';
  const NAMES = ['Red Falcon', 'Blue Heron', 'Swift Fox', 'Iron Bear', 'Night Owl', 'Gold Lynx', 'Storm Wolf', 'River Otter', 'Quick Hare', 'Lone Eagle', 'Calm Tiger', 'Wild Goose', 'Brave Bison', 'Silver Puma', 'Desert Fox', 'Polar Bear', 'Sea Hawk', 'Rapid Deer', 'Stone Ram', 'Happy Panda', 'Lucky Crane', 'Bold Badger', 'Green Gecko', 'Mighty Moose'];
  const key = [...crypto.getRandomValues(new Uint8Array(16))].map(b => b.toString(16).padStart(2, '0')).join(''), at = new URL('../live/', location.href);
  let skew = 0;                                            // server clock minus this device's, so that "who came first" is fair
  const shift = (o, by) => { o = Object.assign({}, o); for (const k of ['q', 'go']) if (o[k]) o[k] = Object.assign({}, o[k], { t: o[k].t + by }); if (Array.isArray(o.c)) o.c = o.c.map(x => Array.isArray(x) ? [x[0], x[1] + by] : x); return o; };

  function line(name) {                                    // one room, with the line kept open until leave()
    let ws = null, id = '', on = false, over = false, tries = 0, mine = {}; const others = new Map(), fns = new Set(), all = () => [...fns].forEach(f => f());
    const send = m => { if (on && ws.readyState === 1) ws.send(JSON.stringify(m)); }, merge = (o, p) => { for (const k in p) if (p[k] === null) delete o[k]; else o[k] = p[k]; return o; };
    let up, down; const first = new Promise((a, b) => { up = a; down = b; });
    function open() {
      const u = new URL(name, at); u.protocol = u.protocol.replace('http', 'ws'); const w = ws = new WebSocket(u);
      w.onopen = () => w.send(JSON.stringify({ key }));
      w.onmessage = e => {
        if (w !== ws) return; let m; try { m = JSON.parse(e.data); } catch { return; }
        if (m.you) { id = m.you; skew = m.now - Date.now(); on = true; tries = 0; send({ o: shift(mine, skew), all: 1 }); up(); }
        else if (m.hi) { others.set(m.hi, {}); send({ o: shift(mine, skew), all: 1, to: m.hi }); }
        else if (m.bye) others.delete(m.bye);
        else if (m.from && m.o) others.set(m.from, merge(m.all ? {} : others.get(m.from) || {}, shift(m.o, -skew)));
        all();
      };
      w.onclose = () => { if (w !== ws) return; on = false; others.clear(); if (over) return; if (++tries > 8) { over = true; down(Error('No connection')); } else setTimeout(() => { if (!over) open(); }, Math.min(4000, 400 * tries)); all(); };
    }
    open();
    return { first, peers: () => [...(id ? [{ peer: id, mine: true, presence: mine }] : []), ...[...others].map(([peer, presence]) => ({ peer, mine: false, presence }))],
      async presence(o) { merge(mine, o); send({ o: shift(o, skew) }); all(); }, onPeers(f) { fns.add(f); return () => fns.delete(f); }, connected: () => on,
      leave() { over = true; on = false; fns.clear(); others.clear(); ws.close(); down(Error('Left')); } };
  }
  async function join(name) {
    const r = line(name); let t; try { await Promise.race([r.first, new Promise((_, no) => { t = setTimeout(() => no(Error('Too slow')), 8000); })]); return r; } catch (e) { r.leave(); throw e; } finally { clearTimeout(t); }
  }

  // The lobby opens when a search starts and closes when it ends. There is one for each event, format, division and length.
  function lobby() {
    let r = null; const fns = new Set(), hush = p => p.catch(() => {});
    return { join, peers: () => r ? r.peers() : [], connected: () => !!r && r.connected(), leave() { r?.leave(); r = null; }, onPeers(f) { fns.add(f); return () => fns.delete(f); },
      async presence(o) {
        if (!r) { if (!o.q) return; const q = o.q; r = line(['lobby', q.e, q.f, q.d, q.K].join('-').toLowerCase().replace(/[^a-z0-9-]/g, '-')); hush(r.first); r.onPeers(() => [...fns].forEach(f => f())); }
        await r.presence(o); if (r && o.q === null && !o.go) { r.leave(); r = null; }
      } };
  }

  const nick = document.getElementById('nick'); nick.replaceChildren(...NAMES.map(n => new Option(n, n)));
  Object.assign(Host, {
    name: 'azgame',
    async room() { const a = await fetch(new URL('ok', at), { cache: 'no-store', credentials: 'omit' }); return a.ok && (await a.text()) === 'ok' ? lobby() : null; },
    ready(start) { nick.value = document.getElementById('as').textContent = NAMES[crypto.getRandomValues(new Uint8Array(1))[0] % NAMES.length]; start(null); }
  });
})();
