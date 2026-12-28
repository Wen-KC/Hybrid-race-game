/* The floor plan of a hall, drawn from the same geometry the race runs on: a picture for the menu and a small live map for the race. */
(function (root) {
  'use strict';
  const NAMES = ['Ski machine', 'Sled push', 'Sled pull', 'Burpees', 'Row', 'Farmers', 'Lunges', 'Wall balls'], r1 = v => Math.round(v * 10) / 10;
  const ring = (C, d) => { const p = []; for (let s = 0; s < C.L; s += 1.2) { const q = C.pos(s, d); p.push([q.x, q.z]); } return p; }, mid = b => [(b[0] + b[2]) / 2, (b[1] + b[3]) / 2];
  const tag = (g, k) => [g.x + g.nx * k, g.z + g.nz * k];

  function svg(C, title) {
    const [x0, z0, x1, z1] = C.box, m = 2.5, path = d => 'M' + ring(C, d).map(p => r1(p[0]) + ' ' + r1(p[1])).join('L') + 'Z', out = [], text = (x, z, t, size, fill, o) => out.push(`<text x="${r1(x)}" y="${r1(z + size * .35)}" text-anchor="middle" font-family="Barlow Condensed,Arial Narrow,sans-serif" font-weight="700" font-size="${size}" fill="${fill}"${o || ''}>${t}</text>`);
    const pill = (x, z, t, bg, fg) => { const w = t.length * 1.5 + 1.8; out.push(`<rect x="${r1(x - w / 2)}" y="${r1(z - 1.7)}" width="${r1(w)}" height="3.4" rx="1" fill="${bg}"/>`); text(x, z, t, 2.8, fg || '#fff'); };
    out.push(`<path d="${path(0)}" fill="#fffaf2" stroke="#b4493a" stroke-width="${C.HALF * 2}"/><path d="${path(-1.1)}" fill="none" stroke="#fff" stroke-width=".25"/>`);
    for (const g of C.zone || []) out.push(`<rect x="${g[0]}" y="${g[1]}" width="${r1(g[2] - g[0])}" height="${r1(g[3] - g[1])}" fill="#fffaf2"/>`);
    for (let k = 0; k < 6; k++) { const s = C.L * (k + .5) / 6; if ([C.sIn, C.sOut, C.s0, C.sWall].some(q => { const d = Math.abs(q - s); return Math.min(d, C.L - d) < 7; })) continue; const a = C.pos(s, 1.2), t = Math.atan2(a.dz, a.dx) * 180 / Math.PI; out.push(`<path d="M-1.1 -1L1 0L-1.1 1" transform="translate(${r1(a.x)} ${r1(a.z)}) rotate(${Math.round(t)})" fill="none" stroke="#fff" stroke-width=".5"/>`); }
    for (let i = 0; i < 8; i++) { const b = C.pads[i], [x, z] = mid(b); out.push(`<rect x="${r1(b[0])}" y="${r1(b[1])}" width="${r1(b[2] - b[0])}" height="${r1(b[3] - b[1])}" rx=".8" fill="${i % 2 ? '#c4452d' : '#1f46c8'}"/>`); text(x, z, i + 1, 4.4, '#fff'); }
    { const [x, z] = mid(C.pads[8]); pill(x, z, 'FINISH', '#1b1d22'); }
    for (const [k, t, bg] of [['in', 'IN', '#1f46c8'], ['out', 'OUT', '#c4452d'], ['wall', 'IN 8', '#1f46c8']]) if (C.arch[k]) { const p = tag(C.arch[k], -2.6); pill(p[0], p[1], t, bg); }
    if (C.water) { const w = C.water, x = w.x + w.nx * 1.2, z = w.z + w.nz * 1.2; out.push(`<circle cx="${r1(x)}" cy="${r1(z)}" r="2.1" fill="#1f8fd8" stroke="#fffaf2" stroke-width=".5"/><path d="M${r1(x)} ${r1(z - 1.35)}q1.15 1.35 1.15 1.9a1.15 1.15 0 0 1-2.3 0q0-.55 1.15-1.9z" fill="#fff"/>`); }
    { const p = C.pos(C.s0, 0); pill(p.x, p.z, 'START', '#1b1d22'); }
    return `<svg viewBox="${r1(x0 - m)} ${r1(z0 - m)} ${r1(x1 - x0 + 2 * m)} ${r1(z1 - z0 + 2 * m)}" role="img" aria-label="${title}">${out.join('')}</svg>`;
  }

  // The live map: the floor is drawn once for each hall, the athletes on top of it every time.
  let kept = null, keptC = null, keptW = 0;
  function mini(cv, C, s, goal, k) {
    const W = Math.round(cv.clientWidth * k), H = Math.round(cv.clientHeight * k); if (!W || !H) return; if (cv.width !== W || cv.height !== H) { cv.width = W; cv.height = H; keptC = null; }
    const [x0, z0, x1, z1] = C.box, f = Math.min((W - 6 * k) / (x1 - x0), (H - 6 * k) / (z1 - z0)), ox = (W - (x1 - x0) * f) / 2 - x0 * f, oz = (H - (z1 - z0) * f) / 2 - z0 * f, X = x => x * f + ox, Z = z => z * f + oz;
    if (keptC !== C || keptW !== W) {
      kept = document.createElement('canvas'); kept.width = W; kept.height = H; keptC = C; keptW = W; const g = kept.getContext('2d'); g.beginPath(); ring(C, 0).forEach((p, i) => g[i ? 'lineTo' : 'moveTo'](X(p[0]), Z(p[1]))); g.closePath(); g.strokeStyle = '#b4493a'; g.lineWidth = Math.max(3 * k, C.HALF * 2 * f); g.stroke();
      for (let i = 0; i < 8; i++) { const b = C.pads[i]; g.fillStyle = 'rgba(255,255,255,.26)'; g.fillRect(X(b[0]) + .5, Z(b[1]) + .5, (b[2] - b[0]) * f - 1, (b[3] - b[1]) * f - 1); }
    }
    const g = cv.getContext('2d'); g.clearRect(0, 0, W, H); g.drawImage(kept, 0, 0); g.textAlign = 'center'; g.textBaseline = 'middle';
    const next = Math.min(7, s.i), b = C.pads[s.i > 7 ? 8 : next]; if (!(s.dr && s.phase !== 'station')) { g.fillStyle = '#f0b92b'; g.fillRect(X(b[0]) + .5, Z(b[1]) + .5, (b[2] - b[0]) * f - 1, (b[3] - b[1]) * f - 1); g.font = `700 ${Math.round(11 * k)}px "Barlow Condensed",sans-serif`; if (s.i < 8) { g.fillStyle = '#1b1d22'; g.fillText(String(next + 1), X((b[0] + b[2]) / 2), Z((b[1] + b[3]) / 2) + k * .5); } }
    const dot = (x, z, r, c, line) => { g.beginPath(); g.arc(X(x), Z(z), r * k, 0, 7); g.fillStyle = c; g.fill(); if (line) { g.lineWidth = 1.5 * k; g.strokeStyle = line; g.stroke(); } };
    for (const [n, c] of [['in', '#84a4ff'], ['out', '#ff7d63'], ['wall', '#84a4ff']]) if (C.arch[n]) dot(C.arch[n].x, C.arch[n].z, 2.4, c); if (C.water && !s.dr) dot(C.water.x, C.water.z, 2.4, '#5fc0ff'); if (s.dr && s.dr.cones[s.dr.c]) dot(s.dr.cones[s.dr.c].x, s.dr.cones[s.dr.c].z, 3.2, '#f0b92b');
    s.team.forEach((a, n) => { if (n !== s.me && (s.format !== 'relay' || n === s.act)) dot(a.x, a.z, 3, '#5bc48d', '#14161c'); }); if (s.format !== 'relay' || s.act === s.me) dot(s.team[s.me].x, s.team[s.me].z, 4, '#fff', '#14161c');
  }
  root.Plan = { svg, mini, NAMES };
})(window);
