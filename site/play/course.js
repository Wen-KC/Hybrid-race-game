/* The hall as geometry: the run loop, its arches, where every station stands, and how to walk between them.
   One course is in use at a time. x runs right and z runs down the floor plan, both in metres. No drawing here. */
(function (root) {
  'use strict';
  const PI = Math.PI, TAU = PI * 2, hyp = Math.hypot, clamp = (v, a, b) => Math.max(a, Math.min(b, v)), HALF = 3, CELL = .5, TABLE = [1.3, .42];      // TABLE: half the length and depth of the water table
  // Floor each station needs around its own origin: half width, back edge, front edge. The athlete comes in at the front (+z) and faces the back.
  const PAD = [[3.4, .4, 4.3], [4.2, -6.9, 12], [4.2, -6.4, 11.6], [3.4, -5, 10.3], [3.4, 0, 4.4], [3.4, -5, 10.3], [3.4, -5, 10.3], [4.8, -.4, 4.4], [3, -6, 1.2]], RIG = [4.8, -.35, .5, 3.35];      // the wall ball rig stops short of its right side: the gap leads to the finish

  // A loop from corner points: straights joined by arcs. side is 1 when the race runs anticlockwise on the plan, -1 when it runs clockwise.
  function loop(pts, r0) {
    const n = pts.length; let A = 0; for (let i = 0; i < n; i++) { const p = pts[i], q = pts[(i + 1) % n]; A += p[0] * q[1] - q[0] * p[1]; }
    const side = A < 0 ? 1 : -1, len = i => hyp(pts[(i + 1) % n][0] - pts[i][0], pts[(i + 1) % n][1] - pts[i][1]), c = pts.map((p, i) => {
      const a = pts[(i + n - 1) % n], b = pts[(i + 1) % n], l0 = len((i + n - 1) % n), l1 = len(i), ux = (p[0] - a[0]) / l0, uz = (p[1] - a[1]) / l0, vx = (b[0] - p[0]) / l1, vz = (b[1] - p[1]) / l1;
      const k = ux * vz - uz * vx, th = Math.atan2(Math.abs(k), ux * vx + uz * vz); return { p, ux, uz, vx, vz, sg: k < 0 ? -1 : 1, th, tn: Math.tan(th / 2), l0, l1, r: r0 };
    });
    for (let k = 0; k < 6; k++) c.forEach((a, i) => { const b = c[(i + 1) % n], need = a.r * a.tn + b.r * b.tn; if (need > a.l1 * .98) { const f = a.l1 * .98 / need; if (a.tn > .02) a.r *= f; if (b.tn > .02) b.r *= f; } });
    const seg = []; let L = 0;
    c.forEach((a, i) => {
      const b = c[(i + 1) % n], t0 = a.r * a.tn, t1 = b.r * b.tn; if (a.th > 1e-3) { const x = a.p[0] - a.ux * t0, z = a.p[1] - a.uz * t0, l = a.r * a.th; seg.push({ arc: 1, s: L, l, x, z, cx: x - a.uz * a.sg * a.r, cz: z + a.ux * a.sg * a.r, r: a.r, sg: a.sg, ux: a.ux, uz: a.uz }); L += l; }
      const l = Math.max(0, a.l1 - t0 - t1); if (l > 1e-6) { seg.push({ s: L, l, x: a.p[0] + a.vx * t0, z: a.p[1] + a.vz * t0, ux: a.vx, uz: a.vz }); L += l; }
    });
    const pos = (s, d) => {                                // d: metres off the centre line, negative toward the inside of the loop
      s = ((s % L) + L) % L; let g = seg[0]; for (const q of seg) { if (q.s <= s) g = q; else break; } const q = s - g.s;
      if (!g.arc) return { x: g.x + g.ux * q - g.uz * side * d, z: g.z + g.uz * q + g.ux * side * d, dx: g.ux, dz: g.uz, bend: 0, k: 1 };
      const f = q / g.r * g.sg, C = Math.cos(f), S = Math.sin(f), rr = g.r - d * side * g.sg, ox = (g.x - g.cx) / g.r, oz = (g.z - g.cz) / g.r;
      return { x: g.cx + (ox * C - oz * S) * rr, z: g.cz + (ox * S + oz * C) * rr, dx: g.ux * C - g.uz * S, dz: g.ux * S + g.uz * C, bend: -g.sg * side, k: clamp(g.r / Math.max(1, rr), .72, 1.4) };
    };
    const near = (x, z) => {
      let best = 1e9, bs = 0, bd = 0;
      for (const g of seg) {
        let q, d;
        if (!g.arc) { q = clamp((x - g.x) * g.ux + (z - g.z) * g.uz, 0, g.l); const px = g.x + g.ux * q, pz = g.z + g.uz * q, e = hyp(x - px, z - pz); if (e >= best) continue; best = e; d = side * ((z - pz) * g.ux - (x - px) * g.uz); }
        else { const a0 = Math.atan2(g.z - g.cz, g.x - g.cx), a = Math.atan2(z - g.cz, x - g.cx); let f = (a - a0) * g.sg; f = ((f % TAU) + TAU) % TAU; const m = g.l / g.r; if (f > m) f = f - m < TAU - f ? m : 0; const w = a0 + f * g.sg, px = g.cx + Math.cos(w) * g.r, pz = g.cz + Math.sin(w) * g.r, e = hyp(x - px, z - pz); if (e >= best) continue; best = e; q = f * g.r; d = side * -g.sg * (hyp(x - g.cx, z - g.cz) - g.r); }
        bs = g.s + q; bd = Math.abs(d) > 1e-9 ? Math.sign(d) * best : 0;
      }
      return { s: bs, d: bd };
    };
    return { L, side, seg, pos, near };
  }

  // Bays: origin and quarter turns. 0 looks up the plan, 1 right, 2 down, 3 left.
  const bay = ([x, z, q]) => { const r = q * PI / 2; return { x, z, q, r, c: Math.round(Math.cos(r)), s: Math.round(Math.sin(r)) }; };
  const out = (b, x, z) => ({ x: b.x + b.c * x - b.s * z, z: b.z + b.s * x + b.c * z }), into = (b, x, z) => ({ x: b.c * (x - b.x) + b.s * (z - b.z), z: -b.s * (x - b.x) + b.c * (z - b.z) });
  const box = (b, [w, z0, z1], m) => { const a = out(b, -w, z0), c = out(b, w, z1); m = m || 0; return [Math.min(a.x, c.x) - m, Math.min(a.z, c.z) - m, Math.max(a.x, c.x) + m, Math.max(a.z, c.z) + m]; };
  const inBox = (r, x, z, m) => x > r[0] - m && x < r[2] + m && z > r[1] - m && z < r[3] + m;

  function build(v, quick) {
    const T = loop(v.p, v.r || 8), L = T.L, C = Object.assign({ v, id: v.id, quick: !!quick, HALF, PAD, RIG }, T), B = C.B = v.b.map(bay); B.push(bay(v.f)); C.pads = B.map((b, i) => box(b, PAD[i])); C.rig = (() => { const a = out(B[7], -RIG[0], RIG[1]), c = out(B[7], RIG[3], RIG[2]); return [Math.min(a.x, c.x), Math.min(a.z, c.z), Math.max(a.x, c.x), Math.max(a.z, c.z)]; })();
    C.sIn = T.near(...v.i).s; C.sOut = T.near(...v.o).s; C.s0 = T.near(...v.s).s; C.wall = !!v.w; C.sWall = v.w ? T.near(...v.w).s : C.sIn; C.zone = v.g || null;      // zone: floor outside the loop where some halls keep the wall balls
    const ahead = (a, b) => (((b - a) % L) + L) % L, want = v.n || [];
    C.from = i => i === 0 ? C.s0 : C.sOut; C.gate = i => i === 7 ? C.sWall : C.sIn;
    C.first = []; C.need = []; C.len = [];                  // metres to the first sight of the arch, which sighting to take, and the whole run
    for (let i = 0; i < 8; i++) {
      let f = ahead(C.from(i), C.gate(i)); if (f < 4) f += L; const said = want.length > 3 ? want[i] : want[i === 0 ? 0 : i === 7 ? 2 : 1], n = f > .6 * L ? 1 : quick || !said ? 2 : Math.max(1, said - 1);      // about one lap a run: the floor is short so that the athlete can move at a real running speed
      C.first.push(f); C.need.push(n); C.len.push(f + (n - 1) * L);
    }
    C.len.push(1); C.laps = C.len.slice(0, 8).map(l => l / L);
    const gate = (s, sg) => { const p = T.pos(s, -HALF * (sg || 1)), k = (sg || 1) * T.side; return { s, x: p.x, z: p.z, nx: p.dz * k, nz: -p.dx * k, view: Math.atan2(p.dz * k, p.dx * k), dx: p.dx, dz: p.dz }; };      // n points off the track, into the floor behind the arch
    C.arch = { in: gate(C.sIn), out: gate(C.sOut) }; if (C.wall) C.arch.wall = gate(C.sWall, C.zone ? -1 : 1); C.start = T.pos(C.s0, 0);
    if (v.h) { const b = bay(v.h), f = out(b, 0, 1), e = out(b, 1, 0); C.water = { x: b.x, z: b.z, r: b.r, nx: f.x - b.x, nz: f.z - b.z, dx: e.x - b.x, dz: e.z - b.z, box: box(b, [TABLE[0], -TABLE[1], TABLE[1]]), back: 0 }; for (let k = .6; k < 2; k += .1) { if ([-1.6, -.8, 0, .8, 1.6].some(u => { const p = out(b, u, -k); return C.pads.some(g => inBox(g, p.x, p.z, .05)) || inBox(C.rig, p.x, p.z, .2) || T.near(p.x, p.z).d > -HALF - .2; })) break; C.water.back = k; } if (C.water.back < 1.1) C.water.back = 0; } else C.water = null;      // n: from the table to the mat in front of it. back: how far the mat behind it reaches, where there is room for one
    const xs = [], zs = []; for (let s = 0; s < L; s += 1) { const p = T.pos(s, HALF); xs.push(p.x); zs.push(p.z); } for (const g of C.zone || []) { xs.push(g[0], g[2]); zs.push(g[1], g[3]); }
    C.box = [Math.min(...xs), Math.min(...zs), Math.max(...xs), Math.max(...zs)];
    // ---------- walking: distance maps to a goal, one for each errand ----------
    const X0 = C.box[0] - 1, Z0 = C.box[1] - 1, W = Math.ceil((C.box[2] - X0 + 1) / CELL), H = Math.ceil((C.box[3] - Z0 + 1) / CELL), maps = {}; let floor = null;
    const at = (x, z) => { const i = Math.floor((x - X0) / CELL), j = Math.floor((z - Z0) / CELL); return i < 0 || j < 0 || i >= W || j >= H ? -1 : j * W + i; };
    function* plain() { if (floor) return; const f = new Uint8Array(W * H), kindOf = k => { const x = X0 + (k % W + .5) * CELL, z = Z0 + ((k / W | 0) + .5) * CELL; if ((C.zone || []).some(g => inBox(g, x, z, -.3))) return 2; return T.near(x, z).d < -HALF - .3 ? 1 : 0; }; for (let k = 0; k < W * H; k++) { f[k] = kindOf(k); if (k % 500 === 499) yield; } floor = f; }
    const MARK_Z = [2.7, 10.75, 10.3, 9.4, 2.6, 9.4, 9.4, 1.9], markAt = i => i === 8 ? out(B[8], 0, -.6) : out(B[i], [0, 0, 0, -1, 0, -1, -1, 0][i], MARK_Z[i]);
    // errand: 'm3' to the mark of station 4, 'o3' from station 4 to the OUT arch, 'b3' back out of the IN arch, 'f' from the wall balls to the finish
    function map(key) { if (!maps[key]) for (const _ of draft(key)); return maps[key]; }
    function* draft(key) {                                 // made in small steps, so it can be spread over many pictures
      if (maps[key]) return; yield* plain(); let work = 0; const kind = key[0], i = kind === 'f' ? 7 : +key[1], g = floor, ok = new Uint8Array(W * H), D = new Float32Array(W * H).fill(1e9), deep = MARK_Z[i] - 1.4, area = i === 7 && C.zone ? 2 : 1;
      for (let k = 0; k < W * H; k++) {
        if (g[k] !== area) continue; if (++work % 400 === 0) yield; const x = X0 + (k % W + .5) * CELL, z = Z0 + ((k / W | 0) + .5) * CELL; let free = !inBox(C.rig, x, z, .3) && !(C.water && inBox(C.water.box, x, z, .3));
        for (let j = 0; j < 9 && free; j++) { if (j === i) { if (inBox(C.pads[j], x, z, 0)) { const p = into(B[j], x, z); if ((p.z < deep && !(kind === 'f' && p.x > RIG[3])) || (i === 1 && Math.abs(p.x) < 1 && p.z < 10.45)) free = false; } } else if (!(j === 8 && kind === 'f') && inBox(C.pads[j], x, z, .3)) free = false; }
        ok[k] = free ? 1 : 0;
      }
      const door = kind === 'b' ? C.arch[i === 7 && C.wall ? 'wall' : 'in'] : C.arch.out, goal = kind === 'm' ? markAt(i) : kind === 'f' ? markAt(8) : { x: door.x + door.nx * .7, z: door.z + door.nz * .7 }, heap = [];
      const push = (k, d) => { D[k] = d; heap.push([d, k]); let c = heap.length - 1; while (c) { const p = (c - 1) >> 1; if (heap[p][0] <= heap[c][0]) break; [heap[p], heap[c]] = [heap[c], heap[p]]; c = p; } }, pop = () => { const t = heap[0], e = heap.pop(); if (heap.length) { heap[0] = e; let p = 0; for (;;) { let c = p * 2 + 1; if (c >= heap.length) break; if (c + 1 < heap.length && heap[c + 1][0] < heap[c][0]) c++; if (heap[p][0] <= heap[c][0]) break; [heap[p], heap[c]] = [heap[c], heap[p]]; p = c; } } return t; };
      for (let a = -2; a <= 2; a++) for (let b = -2; b <= 2; b++) { const k = at(goal.x + a * CELL, goal.z + b * CELL); if (k >= 0 && ok[k]) push(k, hyp(a, b) * CELL); }
      while (heap.length) { const [d, k] = pop(); if (d > D[k] + .001) continue; if (++work % 300 === 0) yield; const x = k % W, y = k / W | 0; for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) { if (!a && !b) continue; const u = x + a, v = y + b; if (u < 0 || v < 0 || u >= W || v >= H) continue; const n = v * W + u; if (!ok[n] || (a && b && (!ok[y * W + u] || !ok[v * W + x]))) continue; let tight = 0; if (!ok[n + 1] || !ok[n - 1] || !ok[n + W] || !ok[n - W]) tight = .6; const e = d + (a && b ? 1.4142 : 1) * CELL * (1 + tight); if (e < D[n] - 1e-4) push(n, e); } }
      maps[key] = { ok, D, goal, i, deep };
    }
    C.survey = function* () { const N = [0, 1, 2, 3, 4, 5, 6, 7]; for (const k of ['m0', 'o0', 'f', ...N.flatMap(i => ['m' + i, 'o' + i]), ...N.map(i => 'b' + i)]) { yield* draft(k); yield; } };      // every errand of a race, worked out ahead
    const settle = (m, x, z) => { let k = at(x, z); if (k >= 0 && m.D[k] < 1e8) return k; let best = -1, bd = 1e9; for (let r = 1; r < 14; r++) { for (let a = -r; a <= r; a++) for (let b = -r; b <= r; b++) { if (Math.max(Math.abs(a), Math.abs(b)) !== r) continue; const n = at(x + a * CELL, z + b * CELL); if (n >= 0 && m.D[n] < 1e8) { const e = m.D[n] + hyp(a, b) * CELL * 20; if (e < bd) { bd = e; best = n; } } } if (best >= 0 && r > 2) break; } return best; };
    const mid = k => ({ x: X0 + (k % W + .5) * CELL, z: Z0 + ((k / W | 0) + .5) * CELL }), down = (m, k) => { let b = k; for (const v of [W, -W]) { if (m.D[k + v] < m.D[b]) b = k + v; for (const u of [1, -1]) { if (m.D[k + u] < m.D[b]) b = k + u; if (m.ok[k + u] && m.ok[k + v] && m.D[k + u + v] < m.D[b]) b = k + u + v; } } return b; };
    const sight = (m, a, b) => { const d = hyp(b.x - a.x, b.z - a.z), n = Math.ceil(d / .35); for (let i = 1; i < n; i++) { const k = at(a.x + (b.x - a.x) * i / n, a.z + (b.z - a.z) * i / n); if (k < 0 || !m.ok[k]) return false; } return true; };
    C.left = (key, x, z) => { const m = map(key), k = settle(m, x, z); return k < 0 ? 0 : m.D[k]; };
    C.way = (key, x, z) => {                               // the next point to head for on that errand
      const m = map(key), me = { x, z }, k0 = at(x, z), p = into(B[m.i], x, z);
      if (Math.abs(p.x) < PAD[m.i][0] - .5 && p.z > PAD[m.i][1] && p.z < (m.i === 1 && Math.abs(p.x) < 1 ? 10.35 : m.deep + .35) && !(key === 'f' && p.x > RIG[3] - .1)) {        // still inside the station: step out of the front first, round the sled if it is in the way
        const q = m.i === 1 && Math.abs(p.x) < 1 ? out(B[1], p.x < 0 ? -1.4 : 1.4, p.z) : out(B[m.i], p.x, m.deep + .8), n = settle(m, q.x, q.z); return Object.assign({ left: (n < 0 ? 0 : m.D[n]) + hyp(q.x - x, q.z - z) }, q);
      }
      let k = settle(m, x, z); if (k < 0 || m.D[k] < 1.3) return Object.assign({ left: k < 0 ? 0 : m.D[k] }, m.goal); if (k !== k0) return Object.assign({ left: m.D[k] }, mid(k));
      let best = mid(down(m, k)); const left = m.D[k]; for (let i = 0; i < 18; i++) { const n = down(m, k); if (n === k) break; k = n; const p = mid(k); if (i % 3 === 2 || i < 2) { if (sight(m, me, p)) best = p; else break; } } if (m.D[k] < .8 && sight(m, me, m.goal)) best = m.goal; return { x: best.x, z: best.z, left };
    };
    const roads = {}; C.road = (key, from) => {            // the whole walk as a line, used by the other racers
      if (roads[key]) return roads[key]; const p = [{ x: from.x, z: from.z }]; let c = p[0]; for (let i = 0; i < 60; i++) { const w = C.way(key, c.x, c.z), d = hyp(w.x - c.x, w.z - c.z); if (d < .3) break; c = { x: w.x, z: w.z }; p.push(c); if (w.left < 1.3) break; }
      let l = 0; p.forEach((q, i) => { if (i) l += hyp(q.x - p[i - 1].x, q.z - p[i - 1].z); q.at = l; }); return roads[key] = { p, l, pos(m) { m = clamp(m, 0, l); let i = 1; while (i < p.length - 1 && p[i].at < m) i++; const a = p[i - 1], b = p[i] || a, f = b.at > a.at ? (m - a.at) / (b.at - a.at) : 0; return { x: a.x + (b.x - a.x) * f, z: a.z + (b.z - a.z) * f, h: Math.atan2(b.x - a.x, -(b.z - a.z)) }; } };
    };
    C.clear = (key, a, b) => sight(map(key), a, b); C.map = map; C.out = (i, x, z) => out(B[i], x, z); C.into = (i, x, z) => into(B[i], x, z); C.grid = { X0, Z0, W, H, CELL };
    // keep a walker on open floor: inside the loop or the outside zone, and out of every station but the one they are at
    C.keep = (a, i) => {
      if (i === 7 && C.zone) { if (!C.zone.some(g => inBox(g, a.x, a.z, -.3)) && C.zone.filter(g => inBox(g, a.x, a.z, 0)).length < 2) { let bx = a.x, bz = a.z, bd = 1e9; for (const g of C.zone) { const x = clamp(a.x, g[0] + .3, g[2] - .3), z = clamp(a.z, g[1] + .3, g[3] - .3), d = hyp(x - a.x, z - a.z); if (d < bd) { bd = d; bx = x; bz = z; } } a.x = bx; a.z = bz; } }
      else { const n = T.near(a.x, a.z), lim = -HALF - .05; if (n.d > lim) { const p = T.pos(n.s, lim); a.x = p.x; a.z = p.z; } }
      for (let j = 0; j < 11; j++) { if (j === i || (j === 8 && a.run === 8)) continue; const g = j === 9 ? C.rig : j === 10 ? C.water && C.water.box : C.pads[j]; if (!g || !inBox(g, a.x, a.z, .25)) continue; const l = a.x - g[0] + .25, r = g[2] - a.x + .25, t = a.z - g[1] + .25, b = g[3] - a.z + .25, m = Math.min(l, r, t, b); if (m === l) a.x = g[0] - .25; else if (m === r) a.x = g[2] + .25; else if (m === t) a.z = g[1] - .25; else a.z = g[3] + .25; }
    };
    return C;
  }
  root.Course = { TABLE, loop, build, bay, box, out, into, PAD, RIG, HALF };
  if (typeof module !== 'undefined') module.exports = root.Course;
})(typeof window === 'undefined' ? globalThis : window);
