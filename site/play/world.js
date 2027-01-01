/* The hall: surfaces, light, equipment, crowd, screens, and the camera. Reads the race, never changes it. */
(function () {
  'use strict';
  const T = THREE, PI = Math.PI, S = Sim, { trackPos, STATIONS, SLED, ROPE, LANE } = Sim, { Pose, pose, mix, human } = People;
  const C0 = { track: 0xa92f22, fast: 0x8c2219, blue: 0x1f46c8, ink: 0x1b1d22, steel: 0xaab0b8, white: 0xf4f1ea, red: 0xc4452d, wood: 0xc79f6b, grey: 0x4a4f57 };
  const V = (x, y, z) => new T.Vector3(x, y, z), clamp = (v, a, b) => Math.max(a, Math.min(b, v)), FONT = '"Barlow Condensed","Arial Narrow",sans-serif';
  let seed = 11; const rnd = () => (seed = seed * 16807 % 2147483647) / 2147483647;

  // ---------- textures, all painted here ----------
  function canvas(w, h, f) { const c = document.createElement('canvas'); c.width = w; c.height = h; f(c.getContext('2d'), w, h); return c; }
  function tex(c, rx, ry, srgb) { const t = new T.CanvasTexture(c); t.wrapS = t.wrapT = T.RepeatWrapping; t.repeat.set(rx || 1, ry || 1); t.anisotropy = 8; if (srgb !== false) t.colorSpace = T.SRGBColorSpace; return t; }
  function bump(c, k) {                                    // normal map from a painted height map
    const w = c.width, h = c.height, s = c.getContext('2d').getImageData(0, 0, w, h).data, H = (x, y) => s[(((y + h) % h) * w + (x + w) % w) * 4] / 255;
    return canvas(w, h, g => { const o = g.createImageData(w, h); for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const dx = (H(x - 1, y) - H(x + 1, y)) * k, dy = (H(x, y + 1) - H(x, y - 1)) * k, l = Math.hypot(dx, dy, 1), i = (y * w + x) * 4; o.data[i] = (dx / l * .5 + .5) * 255; o.data[i + 1] = (-dy / l * .5 + .5) * 255; o.data[i + 2] = (1 / l * .5 + .5) * 255; o.data[i + 3] = 255; } g.putImageData(o, 0, 0); });
  }
  const speck = (g, w, h, n, a, b, r, al) => { for (let i = 0; i < n; i++) { const v = a + (b - a) * rnd() | 0; g.fillStyle = `rgba(${v},${v},${v},${al})`; const q = r * (.4 + rnd()); g.beginPath(); g.ellipse(rnd() * w, rnd() * h, q, q * (.5 + rnd() * .5), rnd() * 3, 0, 7); g.fill(); } };
  const cloud = (g, w, h, n, a, b, al) => { for (let i = 0; i < n; i++) { const v = a + (b - a) * rnd() | 0, x = rnd() * w, y = rnd() * h, r = w * (.05 + rnd() * .22); for (const ox of [-w, 0, w]) for (const oy of [-h, 0, h]) { const k = g.createRadialGradient(x + ox, y + oy, 0, x + ox, y + oy, r); k.addColorStop(0, `rgba(${v},${v},${v},${al})`); k.addColorStop(1, `rgba(${v},${v},${v},0)`); g.fillStyle = k; g.fillRect(x + ox - r, y + oy - r, r * 2, r * 2); } } };
  function words(text, w, h, bg, fg, o) {                  // printed sign
    o = o || {}; const c = canvas(o.px || 512, Math.round((o.px || 512) * h / w), (g, W, H) => { if (bg) { g.fillStyle = bg; g.fillRect(0, 0, W, H); } g.fillStyle = fg; g.textAlign = 'center'; g.textBaseline = 'middle'; let px = H * (o.size || .66); do { g.font = `700 ${px}px ${FONT}`; px *= .94; } while (g.measureText(text).width > W * .92); g.fillText(text, W / 2, H * .54); if (o.led) led(g, W, H); });
    const t = tex(c); return t;
  }
  function led(g, W, H) { g.fillStyle = 'rgba(0,0,0,.26)'; for (let x = 0; x < W; x += 4) g.fillRect(x, 0, 1, H); for (let y = 0; y < H; y += 4) g.fillRect(0, y, W, 1); }
  const flat = (t, w, h, o) => new T.Mesh(new T.PlaneGeometry(w, h), new T.MeshBasicMaterial(Object.assign({ map: t }, o)));
  const lit = (t, w, h, o) => { const m = flat(t, w, h, Object.assign({ toneMapped: false }, o)); m.material.color.setScalar(o && o.color !== undefined ? 1 : 1); return m; };

  // ---------- solids, gathered into one mesh per surface so the hall stays cheap to draw ----------
  function round(w, h, d, r) {                             // box with softened edges, so light catches them
    r = Math.min(r === undefined ? .012 : r, w * .45, h * .45, d * .45); const g = new T.BoxGeometry(w, h, d, 3, 3, 3), p = g.attributes.position, n = g.attributes.normal, a = V(), c = V(), hx = w / 2, hy = h / 2, hz = d / 2;
    const snap = (v, H) => Math.abs(v) > H * .99 ? v : Math.sign(v) * (H - r);
    for (let i = 0; i < p.count; i++) { a.set(snap(p.getX(i), hx), snap(p.getY(i), hy), snap(p.getZ(i), hz)); c.set(clamp(a.x, -hx + r, hx - r), clamp(a.y, -hy + r, hy - r), clamp(a.z, -hz + r, hz - r)); a.sub(c).normalize(); n.setXYZ(i, a.x, a.y, a.z); p.setXYZ(i, c.x + a.x * r, c.y + a.y * r, c.z + a.z * r); }
    return g;
  }
  class Kit {
    constructor() { this.b = {}; }
    put(mat, geo, color, x, y, z, rx, ry, rz) { const m = new T.Matrix4().compose(V(x || 0, y || 0, z || 0), new T.Quaternion().setFromEuler(new T.Euler(rx || 0, ry || 0, rz || 0)), V(1, 1, 1)); if (this.base) m.premultiply(this.base); (this.b[mat] ||= []).push([geo, m, new T.Color(color)]); return this; }
    box(mat, w, h, d, c, x, y, z, rx, ry, rz) { return this.put(mat, w * h * d > .0004 && w < 4 && d < 4 && h < 4 ? round(w, h, d) : new T.BoxGeometry(w, h, d), c, x, y, z, rx, ry, rz); }
    cyl(mat, r, h, c, x, y, z, rx, ry, rz, seg, r2) { return this.put(mat, new T.CylinderGeometry(r2 === undefined ? r : r2, r, h, seg || 14), c, x, y, z, rx, ry, rz); }
    tube(mat, a, b, r, c, seg) { const d = V(...b).sub(V(...a)), l = d.length(), g = new T.CylinderGeometry(r, r, l, seg || 8), q = new T.Quaternion().setFromUnitVectors(V(0, 1, 0), d.normalize()), m = new T.Matrix4().compose(V((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2), q, V(1, 1, 1)); if (this.base) m.premultiply(this.base); (this.b[mat] ||= []).push([g, m, new T.Color(c)]); return this; }
    mesh(shadow) { const out = new T.Group(); for (const _ of this.pour(out, shadow)); return out; }
    *pour(out, shadow) {
      let work = 0; for (const k in this.b) {
        let nv = 0, ni = 0; for (const [g] of this.b[k]) { nv += g.attributes.position.count; ni += g.index ? g.index.count : g.attributes.position.count; }
        const p = new Float32Array(nv * 3), n = new Float32Array(nv * 3), c = new Float32Array(nv * 3), u = new Float32Array(nv * 2), ix = new Uint32Array(ni), v = V(), nm = new T.Matrix3(); let o = 0, q = 0;
        for (const [g, m, col] of this.b[k]) {
          const P = g.attributes.position, N = g.attributes.normal, U = g.attributes.uv; nm.getNormalMatrix(m);
          for (let i = 0; i < P.count; i++) { v.fromBufferAttribute(P, i).applyMatrix4(m).toArray(p, (o + i) * 3); v.fromBufferAttribute(N, i).applyMatrix3(nm).normalize().toArray(n, (o + i) * 3); { const B = g.attributes.color, q = (o + i) * 3; c[q] = col.r; c[q + 1] = col.g; c[q + 2] = col.b; if (B) { c[q] *= B.getX(i); c[q + 1] *= B.getY(i); c[q + 2] *= B.getZ(i); } } if (U) { u[(o + i) * 2] = U.getX(i); u[(o + i) * 2 + 1] = U.getY(i); } }
          if (g.index) for (let i = 0; i < g.index.count; i++) ix[q++] = g.index.getX(i) + o; else for (let i = 0; i < P.count; i++) ix[q++] = i + o; o += P.count; if ((work += P.count) > 1200) { work = 0; yield; }
        }
        const g = new T.BufferGeometry(); g.setAttribute('position', new T.BufferAttribute(p, 3)); g.setAttribute('normal', new T.BufferAttribute(n, 3)); g.setAttribute('color', new T.BufferAttribute(c, 3)); g.setAttribute('uv', new T.BufferAttribute(u, 2)); g.setIndex(new T.BufferAttribute(ix, 1));
        const e = new T.Mesh(g, surface(k)); e.castShadow = !!shadow; e.receiveShadow = true; out.add(e); yield;
      }
    }
  }
  const surf = {}, SURF = { steel: { metalness: .85, roughness: .34 }, dark: { metalness: .55, roughness: .5 }, paint: { metalness: .1, roughness: .32 }, plastic: { roughness: .48 }, matte: { roughness: .85 }, rubber: { roughness: .72 }, cloth: { roughness: .95 } };
  const surface = k => { if (!surf[k]) { surf[k] = new T.MeshStandardMaterial(Object.assign({ vertexColors: true, metalness: 0 }, SURF[k])); surf[k].userData.keep = 1; } return surf[k]; };

  // ---------- shapes made in Blender (gear.js), unpacked the first time they are used ----------
  const shapes = {};
  function shape(name) {
    if (shapes[name]) return shapes[name]; const out = shapes[name] = {}, raw = t => Uint8Array.from(atob(t), c => c.charCodeAt(0)).buffer;
    for (const mat in GEAR[name]) {
      const d = GEAR[name][mat], P = new Uint16Array(raw(d.pos)), N = new Int8Array(raw(d.nor)), C = new Uint8Array(raw(d.col)), p = new Float32Array(P.length), n = new Float32Array(P.length), c = new Float32Array(P.length), g = new T.BufferGeometry();
      for (let i = 0; i < P.length; i++) { p[i] = d.lo[i % 3] + P[i] * d.sc; n[i] = N[i] / 127; c[i] = (C[i] / 255) ** 2; }
      g.setAttribute('position', new T.BufferAttribute(p, 3)); g.setAttribute('normal', new T.BufferAttribute(n, 3)); g.setAttribute('color', new T.BufferAttribute(c, 3)); g.setIndex(new T.BufferAttribute(new Uint16Array(raw(d.ix)), 1)); out[mat] = g;
    }
    return out;
  }
  const gear = (k, name, x, y, z, tint, turn) => { const o = shape(name); for (const m in o) k.put(m, o[m], m === 'rubber' && tint !== undefined ? tint : 0xffffff, x, y, z, 0, turn || 0, 0); };      // a tint colours the rubber only

  // ---------- equipment. Each builder returns the pieces of one machine at the origin, athlete side toward +z. ----------
  const make = {
    ski(k, x, z, own) { gear(k, 'ski', x, 0, z); if (!own) k.box('plastic', .22, .17, .04, 0x0f1114, x, 1.56, z + .1, -.25); },
    row(k, x, z, own) { gear(k, 'row', x, 0, z); if (!own) k.box('plastic', .22, .17, .04, 0x0f1114, x, 1.08, z + .18, -.3); },
    sled(k, x, z, plates) { gear(k, 'sled', x, 0, z); for (let i = 0; i < (plates || 5); i++) gear(k, 'plate', x, .173 + i * .0535, z, i % 2 ? 0x15161a : C0.blue, i * 1.3); },
    bell(k, x, y, z) { gear(k, 'bell', x, y, z); },
    bag(k, x, y, z, worn) { gear(k, worn ? 'worn' : 'bag', x, y, z); }
  };

  // ---------- light ----------
  function envMap(r) {
    const s = new T.Scene(); s.background = new T.Color(0x23262c); const add = (w, h, c, x, y, z, rx, ry) => { const m = new T.Mesh(new T.PlaneGeometry(w, h), new T.MeshBasicMaterial({ color: c, side: T.DoubleSide })); m.position.set(x, y, z); m.rotation.set(rx, ry || 0, 0); s.add(m); };
    for (let x = -4; x <= 4; x++) for (let z = -3; z <= 3; z++) add(1.5, 1.5, new T.Color(11, 10.6, 9.8), x * 6, 11, z * 7, PI / 2);
    add(120, 120, new T.Color(.17, .15, .14), 0, -1.6, 0, PI / 2); add(90, 9, new T.Color(.3, .3, .34), 0, 4, -30, 0); add(90, 9, new T.Color(.34, .3, .28), 0, 4, 30, 0); add(60, 9, new T.Color(.26, .28, .36), 40, 4, 0, 0, PI / 2); add(60, 9, new T.Color(.26, .28, .36), -40, 4, 0, 0, PI / 2);
    add(12, 4, new T.Color(1.2, 1.7, 3.6), 0, 6, -29, 0); add(12, 4, new T.Color(3, 1.2, .8), 14, 6, 29, 0);
    const p = new T.PMREMGenerator(r), t = p.fromScene(s, .015).texture; p.dispose(); return t;
  }

  // ---------- crowd: people rendered once into a sheet, then placed as flat cards ----------
  const SKIN = [0xe2b08e, 0x8d5a3b, 0xf0c9aa, 0x5a3826, 0xc68e66, 0xd9a07c], HAIR = [0x2a1c14, 0x0f0d0c, 0x5b3a20, 0xa8804a, 0x1c1512], KIT = [0xd9503a, 0x1f46c8, 0xefe9dd, 0x23503d, 0xd8952f, 0x30343d, 0x93abe0, 0x7c2c42, 0x6b7280, 0xf3f0e8];
  const CLUB = KIT.filter((_, i) => i !== 1 && i !== 6); const look = (i, shirt) => ({ skin: SKIN[i % 6], hair: HAIR[i * 3 % 5], shirt: shirt === undefined ? CLUB[i % 8] : shirt, shorts: [0x17191e, 0x20242e, 0x2f333b, 0x1a2238][i % 4], shoe: [0xe8e4da, 0xc4452d, 0x222428, 0x2f62d8][i * 7 % 4], trim: i % 3 ? 0xf2efe8 : 0x15171b, sock: i % 2 ? 0xf0f0ee : 0x1c1e22, scale: .96 + (i * 37 % 9) * .009 });
  function crowdSheet(r, env) {
    const N = 16, cw = 128, ch = 256, rt = new T.WebGLRenderTarget(N * cw, ch * 2, { type: T.HalfFloatType, generateMipmaps: true, minFilter: T.LinearMipmapLinearFilter, magFilter: T.LinearFilter, samples: 4 });
    const s = new T.Scene(), cam = new T.OrthographicCamera(-.55, .55, 2.25, .05, .1, 10); cam.position.set(0, 0, 4); s.environment = env; const d = new T.DirectionalLight(0xfff1de, 1.6); d.position.set(1, 5, 3); s.add(d, new T.HemisphereLight(0xdfe6f2, 0x5a4a40, .5));
    const old = r.getRenderTarget(), ac = r.autoClear, cc = r.getClearColor(new T.Color()), ca = r.getClearAlpha(); r.setRenderTarget(rt); r.setClearColor(0x3a332e, 0); r.clear(); r.autoClear = false;
    for (let i = 0; i < N; i++) { const h = human(i % 2 ? 'female' : 'male', Object.assign(look(i + 2, KIT[(i * 7 + 2) % 10]), i % 3 ? { shorts: [0x1b2234, 0x2b2f38, 0x4a4238][i % 3] } : {}), { low: 1, blob: false }); s.add(h.root); h.root.rotation.y = (rnd() - .5) * .9;
      for (let f = 0; f < 2; f++) { pose(h, i % 4 === 3 ? Pose.stand(f * 1.2) : i % 4 === 1 ? Object.assign(Pose.clap(f ? .196 : 0), { lift: 0 }) : Object.assign(Pose.cheer(f ? .22 : .67), { lift: 0, sL: f ? 2.7 : 1.9, sR: i % 3 ? (f ? 2.5 : 2.0) : .1, eL: f ? .3 : 1.0 }), 1); rt.viewport.set(i * cw, f * ch, cw, ch); rt.scissor.set(i * cw, f * ch, cw, ch); rt.scissorTest = true; r.setRenderTarget(rt); r.render(s, cam); }
      s.remove(h.root); h.mat.dispose(); h.mesh.skeleton.dispose(); }
    r.setRenderTarget(old); r.autoClear = ac; r.setClearColor(cc, ca); return { t: rt.texture, N };
  }
  function crowd(sheet, spots) {
    const g = new T.PlaneGeometry(1.1, 2.2); g.translate(0, 1.1, 0); const n = spots.length, m = sheet.m ||= new T.MeshBasicMaterial({ map: sheet.t, alphaTest: .45, side: T.DoubleSide, toneMapped: true }), u = sheet.u ||= { uT: { value: 0 } };
    const im = new T.InstancedMesh(g, m, n), at = new Float32Array(n * 3), q = new T.Quaternion(), up = V(0, 1, 0), M4 = new T.Matrix4();
    spots.forEach((p, i) => { const k = .94 + rnd() * .12; im.setMatrixAt(i, M4.compose(V(p[0], p[1], p[2]), q.setFromAxisAngle(up, p[3]), V(rnd() < .5 ? k : -k, k, k))); at[i * 3] = Math.floor(rnd() * sheet.N); at[i * 3 + 1] = rnd() * 7; at[i * 3 + 2] = p[4] * (.85 + rnd() * .25); });
    g.setAttribute('cell', new T.InstancedBufferAttribute(at, 3)); im.frustumCulled = false;
    m.userData.keep = 1; m.onBeforeCompile = s => { s.uniforms.uT = u.uT; s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec3 cell; uniform float uT; varying float vB;').replace('#include <uv_vertex>', `#include <uv_vertex>\n float fr = step(.5, fract(uT*(.9+.25*fract(cell.y))+cell.y)); vMapUv = vec2((cell.x+.02+uv.x*.96)/${sheet.N}., (fr+uv.y)*.5); vB = cell.z;`); s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vB;').replace('#include <map_fragment>', 'vec4 tx = texture2D(map, vMapUv); diffuseColor = vec4(tx.rgb/max(tx.a,.2)*vB, tx.a);'); };
    im.userData.u = u; return im;
  }

  // ---------- what every hall shares: painted surfaces, made once ----------
  const over = s => s.done && !s.dr;                       // a finished training session leaves the athlete where they are
  function shared(r) {
    const std = o => { const m = new T.MeshStandardMaterial(o); m.userData.keep = 1; return m; }, basic = o => { const m = new T.MeshBasicMaterial(o); m.userData.keep = 1; return m; }, U = { std, basic };
    const conc = canvas(1024, 1024, (g, w, h) => { g.fillStyle = '#8d8a85'; g.fillRect(0, 0, w, h); cloud(g, w, h, 46, 90, 190, .16); speck(g, w, h, 5000, 70, 210, 1.3, .16); g.strokeStyle = 'rgba(40,38,36,.55)'; g.lineWidth = 2; g.strokeRect(0, 0, w, h); g.strokeStyle = 'rgba(60,56,52,.22)'; for (let i = 0; i < 9; i++) { g.lineWidth = .8; g.beginPath(); let x = rnd() * w, y = rnd() * h; g.moveTo(x, y); for (let k = 0; k < 16; k++) g.lineTo(x += (rnd() - .5) * 60, y += (rnd() - .4) * 46); g.stroke(); } });
    const crgh = canvas(512, 512, (g, w, h) => { g.fillStyle = '#777'; g.fillRect(0, 0, w, h); cloud(g, w, h, 40, 60, 190, .22); speck(g, w, h, 900, 120, 240, 2, .2); });
    U.concT = tex(conc, 40, 40); U.conc = std({ map: U.concT, roughnessMap: tex(crgh, 22, 22, false), roughness: .72, envMapIntensity: .95, color: 0xb9b4ac });
    const gran = canvas(512, 512, (g, w, h) => { g.fillStyle = '#c9c9c9'; g.fillRect(0, 0, w, h); cloud(g, w, h, 16, 150, 255, .12); speck(g, w, h, 9000, 90, 255, 2.1, .42); }), gn = tex(bump(gran, 2.2), 1, 1, false), gt = tex(gran);
    const rub = c => std({ color: c, map: gt, normalMap: gn, roughness: .82, side: T.DoubleSide, envMapIntensity: .75 }); U.fast = rub(0x9c2a20); U.lane = rub(0xc23c2a); U.paint = std({ color: 0xf1ede4, roughness: .55, map: gt, side: T.DoubleSide }); U.walk = std({ color: 0x24262b, roughness: .95, side: T.DoubleSide });
    const decal = (text, w, h, o) => basic({ map: words(text, w, h, null, '#f4f1ea', o), transparent: true, opacity: .86, depthWrite: false, color: 0xcfcac0 }); U.fastD = decal('FAST LANE', 1.75, .5); U.paceD = decal('4:00 /KM OR FASTER', 1.8, .3); U.runD = decal('RUNNING LANE', 3.2, .62);
    U.arrow = basic({ transparent: true, opacity: .8, depthWrite: false, color: 0xcfcac0, map: tex(canvas(128, 256, g => { g.fillStyle = '#f4f1ea'; g.beginPath(); g.moveTo(64, 10); g.lineTo(112, 96); g.lineTo(78, 82); g.lineTo(78, 246); g.lineTo(50, 246); g.lineTo(50, 82); g.lineTo(16, 96); g.fill(); })) });
    // The sled lanes: a short, dense black pile with white lane lines tufted into it, brushed one way by the sleds.
    const pile = (n, base, tone) => canvas(512, 512, (g, w, h) => { g.fillStyle = base; g.fillRect(0, 0, w, h); for (let i = 0; i < 9; i++) { const x = rnd() * w, k = 10 + rnd() * 46, m = g.createLinearGradient(x - k, 0, x + k, 0), v = rnd() < .5 ? '255,255,255' : '0,0,0'; m.addColorStop(0, `rgba(${v},0)`); m.addColorStop(.5, `rgba(${v},.07)`); m.addColorStop(1, `rgba(${v},0)`); g.fillStyle = m; g.fillRect(x - k, 0, k * 2, h); } g.lineWidth = 1.3; for (let i = 0; i < n; i++) { g.strokeStyle = tone(rnd()); const x = rnd() * w, y = rnd() * h; g.beginPath(); g.moveTo(x, y); g.lineTo(x + (rnd() - .5) * 3, y + 2 + rnd() * 4); g.stroke(); } });
    const turf = pile(30000, '#17191c', v => v < .5 ? `rgba(4,5,6,${.5 + v})` : `rgba(${58 + v * 46 | 0},${61 + v * 46 | 0},${66 + v * 48 | 0},.6)`), tuft = pile(15000, '#e9e7e1', v => v < .45 ? `rgba(120,120,118,${.25 + v})` : 'rgba(255,255,255,.75)');
    const tile = canvas(512, 512, (g, w, h) => { g.fillStyle = '#3c3f45'; g.fillRect(0, 0, w, h); speck(g, w, h, 2600, 90, 220, 1.7, .5); speck(g, w, h, 2600, 10, 50, 2, .5); g.strokeStyle = 'rgba(12,12,14,.9)'; g.lineWidth = 3; g.strokeRect(0, 0, w, h); });
    // The burpee broad jump carpet: dark ribbed squares, every other one laid a quarter turn round, under a white grid of one metre boxes.
    const boxes = canvas(512, 512, (g, w, h) => { for (let i = 0; i < 2; i++) for (let j = 0; j < 2; j++) { const lite = (i + j) % 2; g.fillStyle = lite ? '#3b3e44' : '#25272b'; g.fillRect(i * 256, j * 256, 256, 256); g.lineWidth = 3; for (let k = 4; k < 256; k += 8) { g.strokeStyle = lite ? 'rgba(255,255,255,.12)' : 'rgba(255,255,255,.07)'; g.beginPath(); if (lite) { g.moveTo(i * 256 + k, j * 256); g.lineTo(i * 256 + k, j * 256 + 256); } else { g.moveTo(i * 256, j * 256 + k); g.lineTo(i * 256 + 256, j * 256 + k); } g.stroke(); } } speck(g, w, h, 9000, 10, 130, 1.5, .28); g.strokeStyle = 'rgba(6,7,8,.7)'; g.lineWidth = 3; for (const k of [0, 256, 512]) { g.beginPath(); g.moveTo(k, 0); g.lineTo(k, 512); g.moveTo(0, k); g.lineTo(512, k); g.stroke(); } });
    U.boxes = std({ map: tex(boxes), normalMap: tex(bump(boxes, 1), 1, 1, false), roughness: .97, envMapIntensity: .55 });
    U.ropeT = tex(canvas(16, 64, (g, w, h) => { g.fillStyle = '#ffffff'; g.fillRect(0, 0, w, h); g.fillStyle = '#8d7a55'; g.fillRect(0, 0, w, 14); g.fillStyle = '#c9b68c'; g.fillRect(0, 34, w, 8); }));
    U.mat = basic({ map: words('WATER', 3.5, 2.3, '#1f6fc8', '#ffffff', { px: 512, size: .5 }), color: 0xd8d8d8 }); U.matB = std({ color: 0x1f6fc8, roughness: .9 }); U.waterS = basic({ map: words('WATER', 2.2, .6, '#1f6fc8', '#ffffff', { px: 512, size: .95 }) }); U.waterP = std({ map: words('DRINK HERE  CUPS IN THE BIN', 2, .6, '#1f6fc8', '#ffffff', { px: 512, size: .62 }), roughness: .7 });
    U.turf = std({ map: tex(turf, 4, 9), normalMap: tex(bump(turf, 3), 4, 9, false), roughness: .93, envMapIntensity: .6 }); U.tuft = std({ map: tex(tuft), normalMap: tex(bump(tuft, 2), 1, 1, false), roughness: .95, envMapIntensity: .6, color: 0xe4e4e4 }); U.tile = std({ map: tex(tile, 4, 8), normalMap: tex(bump(tile, 1.2), 4, 8, false), roughness: .8, envMapIntensity: .8, color: 0xdddddd }); U.pad = std({ map: tex(tile, 4, 2), normalMap: tex(bump(tile, 1.2), 4, 2, false), roughness: .8, envMapIntensity: .8, color: 0xdddddd });
    U.soft = basic({ map: tex(canvas(64, 64, g => { const k = g.createRadialGradient(32, 32, 4, 32, 32, 32); k.addColorStop(0, 'rgba(0,0,0,.75)'); k.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = k; g.fillRect(0, 0, 64, 64); })), transparent: true, depthWrite: false, opacity: .8 });
    U.ply = std({ roughness: .6, map: tex(canvas(512, 512, (g, W, h) => { g.fillStyle = '#b98f5c'; g.fillRect(0, 0, W, h); for (let k = 0; k < 90; k++) { g.strokeStyle = `rgba(${90 + rnd() * 50},${55 + rnd() * 40},${25 + rnd() * 20},${.12 + rnd() * .18})`; g.lineWidth = 1 + rnd() * 3; g.beginPath(); const y0 = rnd() * h; g.moveTo(0, y0); g.bezierCurveTo(W * .3, y0 + rnd() * 22, W * .6, y0 - rnd() * 22, W, y0 + rnd() * 8); g.stroke(); } }), 3, 1) });
    U.disc = c => U['d' + c] ||= std({ color: c, roughness: .5 }); U.lab = {}; U.label = (t, bg) => U.lab[t + bg] ||= basic({ map: words(t, 1.5, .24, bg, '#ffffff', { px: 256, size: .8 }) });
    U.sign = STATIONS.map((s, i) => basic({ map: words(`${i + 1}  ${s.name.toUpperCase()}`, 6, 1.05, i % 2 ? '#c4452d' : '#1f46c8', '#ffffff', { px: 1024 }) }));
    const corr = canvas(64, 64, (g, W, h) => { for (let x = 0; x < W; x++) { const v = 128 + 110 * Math.sin(x / W * PI * 4) | 0; g.fillStyle = `rgb(${v},${v},${v})`; g.fillRect(x, 0, 1, h); } }); U.corr = tex(bump(corr, .9), 60, 1, false);
    U.roofC = canvas(128, 128, (g, W, h) => { g.fillStyle = '#3a3e46'; g.fillRect(0, 0, W, h); g.fillStyle = 'rgba(0,0,0,.35)'; for (let k = 0; k < 8; k++) g.fillRect(k * 16, 0, 5, h); });
    U.glassC = canvas(256, 256, (g, W, h) => { const k = g.createLinearGradient(0, 0, W, h); k.addColorStop(0, '#cfe3f4'); k.addColorStop(1, '#eef5fa'); g.fillStyle = k; g.fillRect(0, 0, W, h); g.strokeStyle = '#4d6a62'; g.lineWidth = 7; for (let q = 0; q <= 4; q++) { g.beginPath(); g.moveTo(q * 64, 0); g.lineTo(q * 64, h); g.moveTo(0, q * 64); g.lineTo(W, q * 64); g.stroke(); } });
    U.glow = basic({ color: new T.Color(2.4, 2.3, 2.1), fog: false }); U.lampG = [new T.CylinderGeometry(.34, .5, .34, 16), new T.CircleGeometry(.45, 18).rotateX(PI / 2)]; U.lampG.forEach(g => { g.userData.keep = 1; });
    U.halo = new T.PointsMaterial({ map: tex(canvas(64, 64, g => { const k = g.createRadialGradient(32, 32, 0, 32, 32, 32); k.addColorStop(0, 'rgba(255,248,232,.55)'); k.addColorStop(.25, 'rgba(255,240,215,.16)'); k.addColorStop(1, 'rgba(255,236,210,0)'); g.fillStyle = k; g.fillRect(0, 0, 64, 64); })), size: 5.2, transparent: true, depthWrite: false, blending: T.AdditiveBlending, fog: false }); U.halo.userData.keep = 1;
    const board = (text, bg, fg) => std({ map: words(text, 2.4, .86, bg, fg, { px: 512, size: .5 }), roughness: .45 }); U.boards = [board('RUN  LIFT  REPEAT', '#1f46c8', '#f4f1ea'), board('HYBRID RACE SIM', '#f1ede4', '#1c1d22'), board('PACE IT', '#c4452d', '#f4f1ea')];
    U.board = board; return U;
  }

  // ---------- one hall, built from its floor plan ----------
  // Built in small steps, so the picture keeps moving while the next hall is made. The last few halls stay ready, so going back to one costs nothing.
  function* raise(w, R) {
    const C = R.C, v = C.v.c, rest = function* () { R.seed = seed; yield; seed = R.seed; };
    const U = w.U, G = R.G, { std } = U, H = C.HALF, fd = S.TRACK.fast, L = C.L, own = o => new T.MeshStandardMaterial(o), city = v.city.toUpperCase(), look3 = v.kind || 'expo'; seed = 11 + v.id.length * 7;
    const [X0, Z0, X1, Z1] = C.box, cx = (X0 + X1) / 2, cz = (Z0 + Z1) / 2, W = X1 - X0, D = Z1 - Z0, big = look3 === 'stadium', open = look3 === 'open', glass = look3 === 'glass', top = big ? 27 : glass ? 11 : 14.5, mg = big ? 32 : 15;
    const floor = new T.Mesh(new T.PlaneGeometry(400, 400), U.conc); floor.rotation.x = -PI / 2; floor.position.set(cx, 0, cz); floor.receiveShadow = true; G.add(floor);
    const kit = new Kit(), tall = new Kit(), marks = new Kit(), screens = R.screens;
    const at = (x, z, ry, f) => { const g = new T.Group(); g.position.set(x, 0, z); g.rotation.y = ry; g.updateMatrix(); G.add(g); kit.base = tall.base = marks.base = g.matrix; f(g); kit.base = tall.base = marks.base = null; };
    const weave = (L, mat) => { const p = [], u = [], ix = []; L.forEach(([x, z, a, d], i) => { for (const [q, w] of [[-1, 1], [1, 1], [-1, -1], [1, -1]]) { p.push(x + q * a / 2, .021 + (a > d ? .002 : 0), z + w * d / 2); u.push((x + q * a / 2) * 1.6, -(z + w * d / 2) * 1.6); } ix.push(i * 4, i * 4 + 1, i * 4 + 2, i * 4 + 1, i * 4 + 3, i * 4 + 2); }); const e = new T.BufferGeometry(); e.setAttribute('position', new T.Float32BufferAttribute(p, 3)); e.setAttribute('uv', new T.Float32BufferAttribute(u, 2)); e.setAttribute('normal', new T.Float32BufferAttribute(p.map((_, i) => i % 3 === 1 ? 1 : 0), 3)); e.setIndex(ix); const m = new T.Mesh(e, mat); m.receiveShadow = true; return m; };      // white lines that are part of the carpet: [x, z, width, length]
    const line = (a, d, x, z, c) => marks.put('matte', new T.BoxGeometry(a, .008, d), c || 0xf4f1ea, x, .03, z);

    // the run course
    const ribbon = (d0, d1, y, mat) => { const p = [], ix = [], u = [], n = Math.ceil(L / .8); for (let i = 0; i <= n; i++) { const s = i / n * L, a = C.pos(s, d0), b = C.pos(s, d1); p.push(a.x, y, a.z, b.x, y, b.z); u.push(s / 2.2, d0 / 2.2, s / 2.2, d1 / 2.2); if (i < n) { const q = [i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2]; ix.push(...(C.side < 0 ? q.reverse() : q)); } } const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(p, 3)); g.setAttribute('uv', new T.Float32BufferAttribute(u, 2)); g.setAttribute('normal', new T.Float32BufferAttribute(p.map((_, i) => i % 3 === 1 ? 1 : 0), 3)); g.setIndex(ix); const m = new T.Mesh(g, mat); m.receiveShadow = true; G.add(m); };
    ribbon(H + .8, H + 3.4, .009, U.walk); ribbon(-H, fd, .016, U.fast); ribbon(fd, H, .014, U.lane); ribbon(-H, -H + .09, .024, U.paint); ribbon(H - .09, H, .024, U.paint); ribbon(fd - .05, fd + .05, .024, U.paint);
    const lay = (m, a, h, s, d) => { const p = C.pos(s, d), e = new T.Mesh(new T.PlaneGeometry(a, h), m); e.rotation.set(-PI / 2, Math.atan2(p.dx, p.dz) + PI, 0, 'YXZ'); e.position.set(p.x, .03, p.z); G.add(e); };
    for (let i = 0, n = Math.round(L / 30); i < n; i++) { const s = (i + .4) * L / n; lay(U.fastD, 1.75, .5, s, -1.95); lay(U.paceD, 1.8, .3, s - 1, -1.95); lay(U.runD, 3.2, .62, s, 1.05); lay(U.arrow, .5, 1.1, s + 2.6, 1.05); lay(U.arrow, .4, .9, s + 2.2, -1.95); }
    if (C.zone) for (const g of C.zone) { const e = new T.Mesh(new T.PlaneGeometry(g[2] - g[0], g[3] - g[1]), U.walk); e.rotation.x = -PI / 2; e.position.set((g[0] + g[2]) / 2, .008, (g[1] + g[3]) / 2); e.receiveShadow = true; G.add(e); }

    yield* rest();

    // the stations
    const station = (s, i) => at(C.B[i].x, C.B[i].z, -C.B[i].r, g => {
      const [hw, z0, z1] = C.PAD[i], sled = s.id === 'push' || s.id === 'pull', lane = s.lane, len = z1 - z0, f = new T.Mesh(new T.PlaneGeometry(hw * 2, len), sled ? U.turf : s.id === 'burpee' ? U.boxes : lane ? U.tile : U.pad); if (s.id === 'burpee') { const uv = f.geometry.attributes.uv; for (let k = 0; k < uv.count; k++) uv.setXY(k, uv.getX(k) * hw * 2, uv.getY(k) * len); } f.rotation.x = -PI / 2; f.position.set(0, .012, (z0 + z1) / 2); f.receiveShadow = true; g.add(f);
      const woven = sled || s.id === 'burpee'; if (!woven) for (const e of [-hw + .04, hw - .04]) line(.07, len, e, (z0 + z1) / 2); const cols = [0, ...S.RIV(i)], under = (x, z, a, b) => { const e = new T.Mesh(new T.PlaneGeometry(a, b), U.soft); e.rotation.x = -PI / 2; e.position.set(x, .034, z); g.add(e); };
      if (sled) {                                          // lanes side by side, 12.5 m from white line to white line, plain ends. On the pull the lane lines run on to close each Racers Box.
        const push = s.id === 'push', a = push ? -3.5 : ROPE.farLine, b = push ? 9 : ROPE.nearLine, more = push ? 0 : ROPE.box, wide = 8.28, L = [-4.1, -2.9, -1.7, -.6, .6, 1.7, 2.9, 4.1].map(x => [x, (a + b) / 2, .08, b - a + more * 2]);
        for (const [z, d] of push ? [[a, .12], [b, .12]] : [[a, .14], [b, .14], [a - more, .1], [b + more, .1]]) L.push([0, z, wide, d]); g.add(weave(L, U.tuft));
      }
      if (s.id === 'burpee') { const L = [], n = 12, k = LANE.len / n; for (let x = -2.5; x < 3; x++) L.push([x, LANE.top - LANE.len / 2, .05, LANE.len]); for (const e of [-1, 1]) L.push([e * (hw - .05), LANE.top - LANE.len / 2, .06, LANE.len]); for (let q = 1; q < n; q++) L.push([0, LANE.top - q * k, hw * 2 - .1, .05]); for (const z of [LANE.top + .05, LANE.top - LANE.len - .05]) L.push([0, z, hw * 2 - .04, .12]); g.add(weave(L, U.tuft)); }
      else if (lane) { const m = LANE.top - LANE.len / 2; for (const e of [-3.5 + .1, -2.5, -1.6, 0, 1.6, 2.5, 3.4]) line(.05, LANE.len, e, m, Math.abs(e) > 2 ? 0x9fa3a8 : 0xf4f1ea); line(hw * 2 - .2, .1, 0, LANE.top + .05); line(hw * 2 - .2, .1, 0, LANE.top - LANE.len - .05); }
      for (const c of cols) {
        if (s.id === 'ski') { make.ski(kit, c, 1.5, !c); under(c, 1.9, 1.1, 2); }
        if (s.id === 'row') { make.row(kit, c, 1.2, !c); under(c, 2, 1, 2.8); }
        if (s.id === 'carry' && c) for (const e of [-.3, .3]) make.bell(kit, c + e, .11, 9.4);
        if (s.id === 'lunge' && c) make.bag(kit, c, .1, 9.5);
      }
      if (s.id === 'ski' || s.id === 'row') {              // the screen on your own machine: big enough to read through your own eyes
        const m = screens[s.id] = { c: canvas(448, 336, () => {}), key: '' }, ski = s.id === 'ski', y = ski ? 1.62 : 1.27, z = ski ? 1.68 : 1.4, tilt = ski ? -.16 : -.12; m.t = tex(m.c); const e = lit(m.t, .52, .39); e.position.set(0, y, z); e.rotation.x = tilt; g.add(e); kit.box('plastic', .57, .44, .04, 0x101216, 0, y - Math.sin(-tilt) * .004, z - .026, tilt); if (ski) kit.box('dark', .07, .07, .14, C0.ink, 0, y, z - .1); else kit.tube('dark', [0, 1.0, 1.36], [0, y, z - .04], .02, C0.ink);
      }
      if (s.id === 'wall') {
        const a = -C.RIG[0], b = C.RIG[3], bw = b - a, m = (a + b) / 2, bd = new T.Mesh(new T.BoxGeometry(bw, 3.45, .08), U.ply); bd.position.set(m, 1.725, .25); bd.receiveShadow = bd.castShadow = true; g.add(bd);
        for (const e of [a + .06, -1.5, 1.75, b - .06]) { tall.box('dark', .1, 3.6, .1, 0x23262c, e, 1.8, .14); tall.tube('dark', [e, 3.2, .1], [e, .05, -.33], .035, 0x23262c); } tall.box('dark', bw, .1, .1, 0x23262c, m, 3.5, .14);
        const disc = (rr, c, x, y, z, mat) => { const e = new T.Mesh(new T.CircleGeometry(rr, 32), mat || U.disc(c)); e.position.set(x, y, .295 + z); g.add(e); return e; };
        for (const [e, sex] of [[-.95, 'f'], [.95, 'm']]) { const y = S.TARGET[sex]; disc(.23, 0xf4f1ea, e, y, 0); R.wallM[sex] = disc(.2, 0, e, y, .004, own({ color: sex === 'f' ? 0xd9503a : 0x1f46c8, roughness: .5 })); disc(.07, 0xf4f1ea, e, y, .008); const lb = new T.Mesh(new T.PlaneGeometry(1.2, .195), U.label(sex === 'f' ? 'WOMEN 2.70 m' : 'MEN 3.00 m', sex === 'f' ? '#c4452d' : '#1f46c8')); lb.position.set(e, sex === 'f' ? 2.27 : 2.57, .3); g.add(lb); line(.5, .06, e, 1.2); }
        for (const e of S.RIV(7)) { for (const y of [2.7, 3]) { disc(.14, 0xf4f1ea, e, y, 0); disc(.11, 0x8d9198, e, y, .004); } line(.5, .06, e, 1.2); }
        const scr = screens.wall = { c: canvas(768, 256, () => {}), key: '' }; scr.t = tex(scr.c); const e = lit(scr.t, 4.2, 1.4); e.position.set(0, 4.45, .2); g.add(e); tall.box('plastic', 4.36, 1.56, .14, 0x101216, 0, 4.45, .11); for (const q of [-1.7, 1.7]) tall.tube('dark', [q, 3.4, .1], [q, 3.8, .1], .04, 0x23262c);
      }
      const y = s.id === 'wall' ? 5.85 : lane || sled ? 4.9 : 3.7, q = s.id === 'wall' ? .1 : lane || sled ? z0 + .3 : .55, a = new T.Mesh(new T.PlaneGeometry(6, 1.05), U.sign[i]), b = a.clone(); a.position.set(0, y, q + .06); b.position.set(0, y, q - .06); b.rotation.y = PI; g.add(a, b); tall.box('dark', 6.1, 1.12, .1, 0x1b1d22, 0, y, q); if (s.id !== 'wall') for (const e of [-3.05, 3.05]) tall.box('dark', .07, y + .5, .07, 0x2a2d33, e, (y + .5) / 2, q);
    });
    for (let i = 0; i < STATIONS.length; i++) { station(STATIONS[i], i); yield* rest(); }

    // arches: a truss frame with a lit name on both faces
    const frame = (wide, high) => { for (const e of [-wide, wide]) { for (const f of [-.1, .1]) for (const g of [-.1, .1]) tall.cyl('steel', .022, high, 0xb7bcc3, e + f, high / 2, g, 0, 0, 0, 6); for (let k = 0; k < high / .36 - 1; k++) tall.tube('steel', [e - .1, .1 + k * .36, .1 * (k % 2 ? 1 : -1)], [e + .1, .46 + k * .36, .1 * (k % 2 ? -1 : 1)], .011, 0xb7bcc3, 5); tall.box('dark', .34, .05, .5, 0x22252b, e, .03, 0); } };
    for (const [k, name, col] of [['in', 'IN', '#1f46c8'], ['out', 'OUT', '#c4452d'], ['wall', 'WALL BALLS IN', '#1f46c8']]) { const g = C.arch[k]; if (!g) continue; at(g.x + g.nx * .35, g.z + g.nz * .35, Math.atan2(-g.nx, -g.nz), o => { frame(1.22, 2.75); tall.box('plastic', 2.8, .66, .24, 0x14161a, 0, 3.04, 0); const t = words(name, 2.7, .58, col, '#ffffff', { px: 384, size: .92, led: 1 }), f = lit(t, 2.7, .58), b = lit(t, 2.7, .58); f.position.set(0, 3.04, .125); b.position.set(0, 3.04, -.125); b.rotation.y = PI; o.add(f, b); R.arches.push({ k, f, b }); }); }
    { const p = C.pos(C.s0, 0); at(p.x, p.z, Math.atan2(-p.dx, -p.dz), o => { frame(H + .55, 4.1); tall.box('plastic', H * 2 + 1.4, 1.1, .24, 0x14161a, 0, 4.6, 0); const t = words(city + '  START', H * 2 + 1.2, 1, '#1c1d22', '#f4f1ea', { px: 1024, size: .8, led: 1 }), f = lit(t, H * 2 + 1.2, 1), b = lit(t, H * 2 + 1.2, 1); f.position.set(0, 4.6, .13); b.position.set(0, 4.6, -.13); b.rotation.y = PI; o.add(f, b); line(H * 2, .12, 0, 0); }); }
    if (C.water) at(C.water.x, C.water.z, -C.water.r, o => {      // water station: a table with cups, a bin at each end, a blue mat to stand on
      const m = new T.Mesh(new T.PlaneGeometry(3.5, 2.3), U.mat); m.rotation.x = -PI / 2; m.position.set(0, .02, 1.45); m.receiveShadow = true; o.add(m); for (const [a, d, x, z] of [[3.5, .06, 0, .32], [3.5, .06, 0, 2.58], [.06, 2.3, -1.73, 1.45], [.06, 2.3, 1.73, 1.45]]) line(a, d, x, z); const bk = C.water.back; if (bk) { const e = new T.Mesh(new T.PlaneGeometry(3.5, bk - .4), U.matB); e.rotation.x = -PI / 2; e.position.set(0, .02, -.4 - (bk - .4) / 2); e.receiveShadow = true; o.add(e); line(3.5, .06, 0, -bk); }
      kit.box('paint', 2, .05, .72, 0xf1ede4, 0, .88, 0); kit.box('paint', 2, .8, .03, 0x1f6fc8, 0, .46, -.34); const p = new T.Mesh(new T.PlaneGeometry(2, .6), U.waterP); p.position.set(0, .55, .365); o.add(p); for (const x of [-.95, .95]) for (const z of [-.3, .3]) kit.box('dark', .05, .86, .05, 0x2a2d33, x, .43, z);
      for (let i = 0; i < 13; i++) for (let k = 0; k < 3; k++) if ((i * 7 + k * 5) % 11 > 1) kit.cyl('plastic', .036, .1, (i + k) % 4 ? 0xf4f1ea : 0x9cc8f0, -.86 + i * .143, .955, .22 - k * .13); for (const x of [-.55, .55]) { kit.cyl('plastic', .15, .42, 0x8fc4ee, x, 1.12, -.2, 0, 0, 0, 20); kit.cyl('plastic', .155, .04, 0x1f6fc8, x, 1.35, -.2, 0, 0, 0, 20); }
      for (const x of [-1.16, 1.16]) { kit.cyl('plastic', .17, .62, 0x2b2f36, x, .31, .12, 0, 0, 0, 18); kit.cyl('plastic', .18, .05, 0x1f6fc8, x, .63, .12, 0, 0, 0, 18); }
      for (const x of [-1.05, 1.05]) tall.box('dark', .05, 2.5, .05, 0x2a2d33, x, 1.25, -.3); tall.box('dark', 2.26, .66, .05, 0x1b1d22, 0, 2.3, -.3); const a = new T.Mesh(new T.PlaneGeometry(2.2, .6), U.waterS), b = a.clone(); a.position.set(0, 2.3, -.265); b.position.set(0, 2.3, -.335); b.rotation.y = PI; o.add(a, b);
    });
    yield* rest();
    // finish gate: runners see FINISH, the reverse shows the result
    at(C.B[8].x, C.B[8].z, -C.B[8].r, o => {
      const e = new T.Mesh(new T.PlaneGeometry(5.6, 7), U.fast); e.rotation.x = -PI / 2; e.position.set(0, .012, -2.4); e.receiveShadow = true; o.add(e); frame(2.85, 3.6); tall.box('plastic', 6, 1.3, .3, 0x14161a, 0, 4.2, 0); const f = lit(words('FINISH', 5.7, 1.15, '#f4f1ea', '#1c1d22', { px: 1024, size: .95, led: 1 }), 5.7, 1.15); f.position.set(0, 4.2, .16); o.add(f);
      const s = screens.fin = { c: canvas(1024, 210, () => {}), key: '' }; s.t = tex(s.c); const m = lit(s.t, 5.7, 1.17); m.position.set(0, 4.2, -.16); m.rotation.y = PI; o.add(m); for (let i = 0; i < 11; i++) for (let k = 0; k < 2; k++) marks.put('matte', new T.BoxGeometry(.5, .008, .3), (i + k) % 2 ? 0xf4f1ea : 0x1b1d22, -2.5 + i * .5, .034, -k * .3);
    });

    yield* rest();

    // boards along both edges of the run, open at the arches
    const boards = [...U.boards, own({ map: words(city, 2.4, .86, '#1c1d22', '#f4f1ea', { px: 512, size: .56 }), roughness: .45 })], put = boards.map(() => []), post = new T.BoxGeometry(.04, .98, .04), near = (s, q) => Math.abs((((s - q + L / 2) % L) + L) % L - L / 2), P = 2.45, n = Math.floor(L / P), sp = L / n;
    for (let k = 0; k < n; k++) for (const sg of [-1, 1]) {
      const s = (k + .5) * sp; if (sg < 0 ? near(s, C.sIn) < 2.65 || near(s, C.sOut) < 2.65 || (C.wall && !C.zone && near(s, C.sWall) < 2.65) : C.zone && near(s, C.sWall) < 2.65) continue;
      const p = C.pos(s, sg * (H + (sg > 0 ? .45 : .28))), a = C.pos(s - sp / 2, sg * (H + .4)), b = C.pos(s + sp / 2, sg * (H + .4)), wd = Math.hypot(b.x - a.x, b.z - a.z) / sp; if (wd < .45) continue; const nx = -p.dz * C.side * sg, nz = p.dx * C.side * sg, ry = Math.atan2(-nx, -nz); put[(k + (sg > 0 ? 0 : 2)) % 4].push([p.x, p.z, ry, wd]); kit.put('steel', post, 0xa8adb5, a.x, .5, a.z);
    }
    const bg = new T.PlaneGeometry(2.36, .86), M4 = new T.Matrix4(), q4 = new T.Quaternion(), up = V(0, 1, 0); boards.forEach((m, k) => { const a = put[k].concat(put[k].map(p => [p[0] - Math.sin(p[2]) * .03, p[1] - Math.cos(p[2]) * .03, p[2] + PI, p[3]])); if (!a.length) return; const im = new T.InstancedMesh(bg, m, a.length); a.forEach((p, i) => im.setMatrixAt(i, M4.compose(V(p[0], .53, p[1]), q4.setFromAxisAngle(up, p[2]), V(Math.min(1.12, p[3]), 1, 1)))); im.frustumCulled = false; im.receiveShadow = true; G.add(im); });

    yield* rest();

    // stands follow the outside of the run wherever there is room for them
    const stand = new Kit(), spots = [], rows = big ? 11 : 5, free = (x, z, m) => C.near(x, z).d > H + m && !(C.zone || []).some(g => x > g[0] - 2 && x < g[2] + 2 && z > g[1] - 2 && z < g[3] + 2), deep = 3.7 + rows * .95;
    for (const g of C.seg) { if (g.arc || g.l < 9) continue; let from = -1; for (let q = .5; q <= g.l + .01; q += 1) { const s = g.s + Math.min(q, g.l - .01), a = C.pos(s, H + deep), b = C.pos(s, H + 3.7), ok = q <= g.l - .5 && free(a.x, a.z, 3.2) && free(b.x, b.z, 3.2); if (ok && from < 0) from = q; if ((!ok || q + 1 > g.l) && from >= 0) { const l = q - from; if (l > 6) {
      const m = C.pos(g.s + (from + q) / 2, H + 3.7), nx = -m.dz * C.side, nz = m.dx * C.side, ry = Math.atan2(-nx, -nz), c = Math.cos(ry), e = Math.sin(ry); stand.base = new T.Matrix4().makeRotationY(ry).setPosition(m.x, 0, m.z);
      for (let k = 0; k < rows; k++) { stand.box('matte', l, .42 * (k + 1), .95, k % 2 ? 0x3b3f47 : 0x454a53, 0, .21 * (k + 1), -.48 - k * .95); for (let u = -l / 2 + .4; u < l / 2 - .3; u += .62) if (rnd() < (big ? .6 : .8)) { const z = -.48 - k * .95, x = u + rnd() * .2; spots.push([m.x + c * x + e * z, .42 * (k + 1), m.z - e * x + c * z, ry, 1.02 - k * (big ? .02 : .045)]); } } stand.base = null; } from = -1; } } }
    for (let s = 0; s < L; s += .74) if (rnd() < .5) { const p = C.pos(s, H + 1.1 + rnd() * .5); if (C.near(p.x, p.z).d > H + .9 && !(C.zone && near(s, C.sWall) < 3)) spots.push([p.x, 0, p.z, Math.atan2(p.dz * C.side, -p.dx * C.side), 1.05]); }
    while (spots.length > 1500) spots.splice(rnd() * spots.length | 0, 1);
    yield* rest(); R.people = crowd(w.sheet, spots); G.add(R.people); yield* rest(); const cs = new T.Group(); G.add(cs); for (const _ of stand.pour(cs)) yield* rest();

    // the building itself
    const bx0 = X0 - mg, bx1 = X1 + mg, bz0 = Z0 - mg, bz1 = Z1 + mg, BW = bx1 - bx0, BD = bz1 - bz0, sky = new T.Color(open ? 0x9cc7ea : glass ? 0xb9cddb : big ? 0x1d2129 : 0x3b3f47); R.air = { sky, fog: open ? 0xbfd9ec : glass ? 0xa9b8c2 : big ? 0x2b303a : 0x4d525b, near: big ? 45 : 32, far: big ? 230 : 175, sun: open ? 3.4 : glass ? 2.8 : 2.5, hemi: open ? 1.15 : glass ? 1 : .75, exposure: open || glass ? 1.0 : 1.06 };
    if (!open) {
      const wm = own({ color: big ? 0x3a3f49 : glass ? 0xb9b3a4 : 0x6f747d, normalMap: glass ? null : U.corr, roughness: .7, metalness: .1, envMapIntensity: .6 }), dk = own({ color: glass ? 0x50564f : 0x17191e, roughness: 1 }), hi = top - 5;
      for (const [x, z, l, ry] of [[cx, bz0, BW, 0], [cx, bz1, BW, PI], [bx0, cz, BD, PI / 2], [bx1, cz, BD, -PI / 2]]) { const a = new T.Mesh(new T.PlaneGeometry(l, hi), wm); a.position.set(x, 5 + hi / 2, z); a.rotation.y = ry; const b = new T.Mesh(new T.PlaneGeometry(l, 5), dk); b.position.set(x, 2.5, z); b.rotation.y = ry; G.add(a, b); }
      const beam = new Kit(), alongX = BW >= BD;
      if (glass) {                                         // a barrel vault of glass on iron ribs
        const span = Math.min(BW, BD), long = Math.max(BW, BD), rise = span * .2, Rr = (span * span / 4 + rise * rise) / (2 * rise), half = Math.asin(span / 2 / Rr), t = tex(U.glassC, long / 14, span / 14), va = new T.CylinderGeometry(Rr, Rr, long, 28, 1, true, -half, half * 2), m = new T.Mesh(va, new T.MeshBasicMaterial({ map: t, side: T.BackSide, fog: false, color: 0xf2f7fa })); t.rotation = PI / 2;
        const g = new T.Group(); m.rotation.x = PI / 2; m.rotation.y = 0; g.add(m); m.position.set(0, top - (Rr - rise), 0); m.rotation.set(-PI / 2, 0, 0); g.rotation.y = alongX ? PI / 2 : 0; g.position.set(cx, 0, cz); G.add(g);
        g.updateMatrix(); beam.base = g.matrix; for (let z = -long / 2; z <= long / 2 + .1; z += long / Math.round(long / 12)) for (let k = 0; k < 12; k++) { const f = a => [Math.sin(a) * (Rr - .15), top - (Rr - rise) + Math.cos(a) * (Rr - .15), z]; beam.tube('dark', f(-half + k / 12 * 2 * half), f(-half + (k + 1) / 12 * 2 * half), .11, 0x46655c, 5); } beam.base = null;
      } else {
        const rt = tex(U.roofC, BW / 4.4, BD / 22), roof = new T.Mesh(new T.PlaneGeometry(BW, BD), own({ map: rt, roughness: .9, color: big ? 0x6d7178 : 0x9a9da3 })); roof.rotation.x = PI / 2; roof.position.set(cx, top, cz); G.add(roof);
        const y0 = top - 1.9, y1 = top - .4, long = alongX ? BW : BD, wide = alongX ? BD : BW, bm = new T.Group(); bm.position.set(cx, 0, cz); bm.rotation.y = alongX ? 0 : PI / 2; bm.updateMatrix(); beam.base = bm.matrix; const N = Math.round(long / 16);
        for (let i = 0; i <= N; i++) { const x = -long / 2 + i * long / N; for (const y of [y0, y1]) for (const e of [-.18, .18]) beam.put('dark', new T.BoxGeometry(.09, .09, wide), 0x707680, x + e, y, 0); for (let z = -wide / 2; z < wide / 2 - 1; z += 3) beam.tube('dark', [x, y0, z], [x, y1, z + 1.5], .03, 0x707680, 4).tube('dark', [x, y1, z + 1.5], [x, y0, z + 3], .03, 0x707680, 4); }
        for (const f of [-.34, -.12, .12, .34]) beam.put('dark', new T.BoxGeometry(long, .16, .16), 0x5b6069, 0, y1 + .1, f * wide); if (!big) for (const f of [-.43, .43]) beam.cyl('steel', .42, long, 0xb9bec5, 0, y1 - .7, f * wide, 0, 0, PI / 2, 16); beam.base = null;
      }
      yield* rest(); { const g = new T.Group(); G.add(g); for (const _ of beam.pour(g)) yield* rest(); }
      const lamps = [], lx = Math.max(2, Math.round(BW / (big ? 18 : 12))), lz = Math.max(2, Math.round(BD / (big ? 18 : 11))), ly = top - 2.6; if (!glass) for (let i = 0; i < lx; i++) for (let k = 0; k < lz; k++) lamps.push([bx0 + (i + .5) * BW / lx, bz0 + (k + .5) * BD / lz]);
      if (lamps.length) { const a = new T.InstancedMesh(U.lampG[0], U.disc(0x25282e), lamps.length), b = new T.InstancedMesh(U.lampG[1], U.glow, lamps.length); lamps.forEach((l, i) => { a.setMatrixAt(i, M4.makeTranslation(l[0], ly + .2, l[1])); b.setMatrixAt(i, M4.makeTranslation(l[0], ly, l[1])); }); a.frustumCulled = b.frustumCulled = false; const pg = new T.BufferGeometry(); pg.setAttribute('position', new T.Float32BufferAttribute(lamps.flatMap(l => [l[0], ly, l[1]]), 3)); G.add(a, b, new T.Points(pg, U.halo)); }
    }
    // big screens over the stands on all four sides
    { const s = screens.main = { c: canvas(1024, 340, () => {}), key: '' }; s.t = tex(s.c); const y = big ? 11 : 8.2, o = 5.5; for (const [x, z, ry] of [[cx, Z0 - o, 0], [cx, Z1 + o, PI], [X0 - o, cz, PI / 2], [X1 + o, cz, -PI / 2]]) at(x, z, ry, g => { const m = lit(s.t, 13, 4.33); m.position.set(0, y, .16); g.add(m); tall.box('plastic', 13.3, 4.6, .25, 0x101216, 0, y, 0); for (const e of [-6, 6]) tall.box('dark', .16, open ? y : top - y, .16, 0x2a2d33, e, open ? y / 2 : (top + y) / 2, -.1); }); }
    for (const [k, sh] of [[kit, 1], [tall, 1], [marks, 0]]) { const g = new T.Group(); G.add(g); for (const _ of k.pour(g, sh)) yield* rest(); }

    // hand it to the graphics chip piece by piece: drawn once with nothing to show, which uploads it and readies its shaders
    const all = []; G.traverse(m => { if (m.isMesh || m.isPoints) all.push(m); }); G.updateMatrixWorld(true); for (const m of all) m.visible = false;
    for (let i = 0; i < all.length;) {
      const some = []; let size = 0; while (i < all.length && (!some.length || size < (R.hurry ? 240000 : 60000))) { const m = all[i++], g = m.geometry; if (g.userData.keep) continue; size += 3000 + g.attributes.position.count * 11 + (m.isInstancedMesh ? m.count * 16 : 0) + (m.material.map && m.material.map.image && !m.material.userData.keep ? m.material.map.image.width * m.material.map.image.height / 6 : 0); some.push([m, m.frustumCulled, g]); }
      if (!some.length) break; for (const [m, , g] of some) { m.visible = true; m.frustumCulled = false; g.setDrawRange(0, 0); } R.feeding = true; yield* rest(); for (const [m, f, g] of some) { m.visible = false; m.frustumCulled = f; g.setDrawRange(0, Infinity); }
    }
    R.feeding = false; for (const m of all) m.visible = true; R.done = true;
  }
  const HALLS = (navigator.deviceMemory || 8) <= 4 ? 2 : 4;
  function room(w, C) {                                    // the hall for this course: kept, or a new one to be built
    let R = w.rooms.find(r => r.C === C); if (R) { w.rooms.splice(w.rooms.indexOf(R), 1); w.rooms.push(R); return R; }
    R = { C, G: new T.Group(), screens: {}, arches: [], wallM: {}, done: false }; R.steps = raise(w, R); w.rooms.push(R);
    while (w.rooms.length > HALLS) { const k = w.rooms.findIndex(r => r.C !== w.floor && r !== R); if (k < 0) break; const old = w.rooms.splice(k, 1)[0]; w.sc.remove(old.G); old.steps.return(); old.G.traverse(m => { if (m.geometry && !m.geometry.userData.keep) m.geometry.dispose(); for (const q of [].concat(m.material || [])) if (!q.userData.keep) { q.map?.dispose(); if (q.normalMap && q.normalMap !== w.U.corr) q.normalMap.dispose(); } if (m.isInstancedMesh) m.dispose(); }); }      // the shaders stay, the next hall needs the same ones
    return R;
  }
  // Work on the hall and the athletes of a race that has not started yet, for at most this many milliseconds. True once everything is ready.
  function prepare(w, C, s, ms) {
    const t0 = performance.now(), R = room(w, C); let fed = R.feeding; R.hurry = ms > 15; for (const r of w.rooms) if (r !== R && r.C !== w.floor) r.G.visible = false;
    while (!R.done) { if (!R.G.parent) w.sc.add(R.G); R.G.visible = R.C === w.floor || !!R.feeding; if (R.steps.next().done) break; if (R.feeding) { R.G.visible = true; return false; } if (performance.now() - t0 > ms) { R.G.visible = R.C === w.floor; return false; } }
    if (R.C !== w.floor) R.G.visible = false; if (fed) return false;
    if (s) for (const [key, make] of cast(s)) if (!w.pool[key]) { const h = w.pool[key] = make(); w.sc.add(h.root); w.r.compile(h.root, w.cam, w.sc); h.root.visible = false; if (performance.now() - t0 > ms) return false; }
    return true;
  }
  function enter(w, C) {                                   // step into a hall. One that is not finished yet is finished here
    const R = room(w, C); while (!R.done) { R.steps.next(); } w.clear(); if (!R.G.parent) w.sc.add(R.G); for (const r of w.rooms) r.G.visible = r === R;
    const A = R.air; Object.assign(w, { floor: C, screens: R.screens, arches: R.arches, wallM: R.wallM, people: R.people }); w.sc.background = A.sky; w.sc.fog.color.set(A.fog); w.sc.fog.near = A.near; w.sc.fog.far = A.far; w.sun.intensity = A.sun; w.hemi.intensity = A.hemi; w.r.toneMappingExposure = A.exposure;
    C.B.forEach((b, i) => { const g = w.bay[i]; g.position.set(b.x, 0, b.z); g.rotation.y = -b.r; g.updateMatrixWorld(true); }); w.camInit = false; w.finT = 0;      // equipment that moves lives in its station's own frame
  }

  // The first hall, all at once while the page loads. Whatever only shows up later (sled ropes, cones, confetti, close-up bodies) is drawn once here, so its first appearance costs nothing.
  function open(w, C, s) {
    enter(w, C); dress(w, s); w.confetti(); const hid = [], cull = [], geo = w.amb.map(h => h.mesh.geometry); w.amb.forEach((h, i) => { h.mesh.geometry = People.unpack(h.sex, (i / 3 | 0) % 3).g; });
    w.sc.traverse(o => { if (!o.visible) { hid.push(o); o.visible = true; } if (o.frustumCulled) { cull.push(o); o.frustumCulled = false; } }); w.r.render(w.sc, w.cam);
    for (const o of hid) o.visible = false; for (const o of cull) o.frustumCulled = true; w.amb.forEach((h, i) => { h.mesh.geometry = geo[i]; }); w.clear();
  }

  function build(cv) {
    const r = new T.WebGLRenderer({ canvas: cv, antialias: true, powerPreference: 'high-performance' }); r.shadowMap.enabled = true; r.shadowMap.type = T.PCFSoftShadowMap; r.toneMapping = T.ACESFilmicToneMapping; r.toneMappingExposure = 1.06;
    const sc = new T.Scene(); sc.background = new T.Color(0x3b3f47); sc.fog = new T.Fog(0x4d525b, 30, 165); const env = envMap(r); sc.environment = env;
    const cam = new T.PerspectiveCamera(55, 1, .1, 260), hemi = new T.HemisphereLight(0xe9eefb, 0x6a5348, .75); sc.add(hemi);
    const sun = new T.DirectionalLight(0xfff0dc, 2.5); sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048); Object.assign(sun.shadow.camera, { left: -9, right: 9, top: 9, bottom: -9, near: 1, far: 40 }); sun.shadow.bias = -.0005; sun.shadow.normalBias = .025; sun.shadow.radius = 5; sc.add(sun, sun.target);
    const w = { sleds: {}, rsleds: {}, U: shared(r), sheet: crowdSheet(r, env), bay: Array.from({ length: 9 }, () => { const g = new T.Group(); sc.add(g); return g; }) }, std = w.U.std;

    // props that move with athletes
    const prop = (f, to) => { const k = new Kit(); f(k); const g = k.mesh(true); g.visible = false; (to || sc).add(g); return g; };
    [['push', 1], ['pull', 2]].forEach(([id, i]) => { w.sleds[id] = prop(k => make.sled(k, 0, 0, 6), w.bay[i]); w.rsleds[id] = S.RIV(i).map(c => { const g = prop(k => make.sled(k, 0, 0, 4), w.bay[i]); g.visible = true; g.position.set(c, 0, i === 1 ? SLED.near : ROPE.near); return g; }); w.sleds[id].visible = true; w.sleds[id].position.set(0, 0, i === 1 ? SLED.near : ROPE.near); });
    w.bells = [0, 1].map(() => prop(k => make.bell(k, 0, 0, 0))); w.sand = prop(k => make.bag(k, 0, 0, 0)); w.worn = prop(k => make.bag(k, 0, 0, 0, true)); w.seats = [0, ...S.RIV(4)].map(c => { const g = prop(k => gear(k, 'seat', 0, 0, 0), w.bay[4]); g.visible = true; g.userData.c = c; return g; });
    w.rgear = []; w.gearOf = k => w.rgear[k] ||= { bells: [0, 1].map(() => prop(q => make.bell(q, 0, 0, 0))), worn: prop(q => make.bag(q, 0, 0, 0, true)), ball: (() => { const m = new T.Mesh(w.ball.geometry, w.ball.material); m.castShadow = true; m.visible = false; sc.add(m); return m; })(), cords: [cord(.008, 0x111317), cord(.008, 0x111317)], grips: [cord(.017, C0.red), cord(.017, C0.red)], bar: cord(.016, 0x1a1c20) }; w.bells.forEach(b => { b.visible = true; }); w.sand.visible = true;      // rgear: what each rival holds
    const seams = (g, W, h, c, n) => { g.strokeStyle = c; g.lineWidth = n; for (let k = 0; k < 8; k++) { g.beginPath(); g.moveTo(k * W / 8, 0); g.lineTo(k * W / 8, h); g.stroke(); } for (const y of [.37, .63]) { g.beginPath(); g.moveTo(0, h * y); g.lineTo(W, h * y); g.stroke(); } };
    const ballT = tex(canvas(512, 256, (g, W, h) => { g.fillStyle = '#26282e'; g.fillRect(0, 0, W, h); g.fillStyle = '#c4452d'; g.fillRect(0, h * .37, W, h * .26); seams(g, W, h, '#0d0e11', 3); })), ballN = tex(bump(canvas(512, 256, (g, W, h) => { g.fillStyle = '#a0a0a0'; g.fillRect(0, 0, W, h); speck(g, W, h, 5000, 120, 200, 1.6, .35); seams(g, W, h, '#606060', 9); seams(g, W, h, '#101010', 4); }), 1.6), 1, 1, false); w.ball = new T.Mesh(new T.SphereGeometry(.175, 32, 22), std({ map: ballT, normalMap: ballN, roughness: .6 })); w.ball.castShadow = true; sc.add(w.ball);
    const cord = (rr, c) => { const m = new T.Mesh(new T.CylinderGeometry(rr, rr, 1, 6), std({ color: c, roughness: .7 })); m.castShadow = true; m.visible = false; sc.add(m); return m; }; w.cords = [cord(.008, 0x111317), cord(.008, 0x111317)]; w.bar = cord(.016, 0x1a1c20); w.grips = [cord(.017, C0.red), cord(.017, C0.red)];
    { const n = 26, g = new T.BufferGeometry(), ix = []; g.setAttribute('position', new T.BufferAttribute(new Float32Array(n * 5 * 3), 3)); g.setAttribute('normal', new T.BufferAttribute(new Float32Array(n * 5 * 3), 3)); for (let i = 0; i < n - 1; i++) for (let j = 0; j < 5; j++) { const a = i * 5 + j, b = i * 5 + (j + 1) % 5; ix.push(a, b, a + 5, b, b + 5, a + 5); } g.setIndex(ix); w.rope = new T.Mesh(g, std({ color: 0xd9c8a0, roughness: .95 })); w.rope.frustumCulled = false; w.rope.castShadow = true; w.rope.visible = false; w.rope.userData.n = n; sc.add(w.rope);
      const cp = []; for (let i = 0; i <= 150; i++) { const a = i * .42, rr = .16 + .17 * Math.abs(Math.sin(i * .11)) + .03 * Math.sin(i); cp.push(V(Math.cos(a) * rr * 1.25 + .06 * Math.sin(i * .3), .02 + i * .0011 + .012 * Math.abs(Math.sin(i * 1.7)), Math.sin(a) * rr)); } w.pile = new T.Mesh(new T.TubeGeometry(new T.CatmullRomCurve3(cp), 300, .016, 5), w.rope.material); w.pile.castShadow = w.pile.receiveShadow = true; w.pile.visible = false; w.pileN = w.pile.geometry.index.count; sc.add(w.pile); }
    { const g = w.rope.geometry; g.setAttribute('uv', new T.BufferAttribute(new Float32Array(26 * 5 * 2), 2)); w.rope.material = std({ color: 0xe6d6ae, roughness: .95, map: w.U.ropeT }); w.coil = new T.Mesh(w.pile.geometry.clone(), w.pile.material); w.coil.castShadow = w.coil.receiveShadow = true; w.coil.visible = false; sc.add(w.coil); }
    w.edges = [0, 1].map(() => { const m = new T.Mesh(new T.PlaneGeometry(1.5, .16), new T.MeshBasicMaterial({ color: 0xff3a1c, transparent: true, depthWrite: false, toneMapped: false })); m.rotation.order = 'YXZ'; m.rotation.x = -PI / 2; m.renderOrder = 2; m.visible = false; sc.add(m); return m; });
    w.cup = prop(k => k.cyl('plastic', .038, .1, 0xf4f1ea, 0, 0, 0)); w.cones = Array.from({ length: 10 }, () => prop(k => { k.box('rubber', .42, .03, .42, 0x1b1d22, 0, .015, 0); for (let i = 0; i < 6; i++) k.cyl('paint', .15 - i * .021, .105, i % 3 === 1 ? 0xf4f1ea : 0xe8641b, 0, .08 + i * .1, 0, 0, 0, 0, 18); }));
    // floor marker that shows where to go
    const ringT = tex(canvas(256, 256, g => { g.translate(128, 128); g.strokeStyle = '#ffffff'; g.lineWidth = 14; g.setLineDash([46, 20]); g.beginPath(); g.arc(0, 0, 104, 0, 7); g.stroke(); g.setLineDash([]); g.lineWidth = 4; g.beginPath(); g.arc(0, 0, 84, 0, 7); g.stroke(); })); w.ring = new T.Mesh(new T.PlaneGeometry(1.7, 1.7), new T.MeshBasicMaterial({ map: ringT, transparent: true, depthWrite: false, toneMapped: false, color: 0xffffff })); w.ring.rotation.x = -PI / 2; w.ring.renderOrder = 3; sc.add(w.ring);
    const chevT = tex(canvas(128, 128, g => { g.fillStyle = '#ffffff'; g.beginPath(); g.moveTo(64, 14); g.lineTo(118, 74); g.lineTo(118, 110); g.lineTo(64, 52); g.lineTo(10, 110); g.lineTo(10, 74); g.fill(); })); w.chev = [0, 1, 2].map(() => { const m = new T.Mesh(new T.PlaneGeometry(.62, .62), new T.MeshBasicMaterial({ map: chevT, transparent: true, depthWrite: false, toneMapped: false })); m.rotation.order = 'YXZ'; m.rotation.x = -PI / 2; m.renderOrder = 3; sc.add(m); return m; });

    // people
    w.rivals = [];
    w.amb = Array.from({ length: 12 }, (_, i) => { const h = human(i % 3 ? 'male' : 'female', look(i + 5, CLUB[(i * 3 + 1) % 8]), { low: 2 }); sc.add(h.root); return h; });
    w.judge = human('male', { skin: SKIN[1], hair: HAIR[1], shirt: 0xf6f4ee, shorts: 0x16181c, shoe: 0x202226, trim: 0x1c1d22 }, { low: 1, shadow: true }); sc.add(w.judge.root);
    { const k = new Kit(); k.tube('steel', [0, .1, 0], [0, -.62, 0], .011, 0xdedede); const g = k.mesh(); const c = new T.Mesh(new T.PlaneGeometry(.42, .3), std({ color: 0xc4452d, side: T.DoubleSide, roughness: .8 })); c.position.set(0, -.46, .21); c.rotation.y = PI / 2; g.add(c); g.position.y = -.08; w.judge.B.hand_r.add(g); w.jflag = g; }

    Object.assign(w, { r, sc, cam, sun, hemi, env, rooms: [], pool: {}, floor: null, screens: {}, arches: [], wallM: {}, team: [], look: V(), camInit: false, yaw: PI / 2, flagT: 0, gone: 0, shake: 0, t: 0, burst: null,
      clear() { if (this.burst) { sc.remove(this.burst.m); this.burst.m.dispose(); this.burst = null; } }, dressed: null,
      confetti() { this.clear(); const m = new T.InstancedMesh(new T.PlaneGeometry(.1, .17), new T.MeshBasicMaterial({ side: T.DoubleSide }), 220), col = new T.Color(); m.frustumCulled = false; const ps = Array.from({ length: 220 }, (_, i) => { m.setColorAt(i, col.setHex([0xd9503a, 0x1f46c8, 0xf4efe6, 0xe7a13d][i % 4])); const p = this.floor.out(8, (Math.random() - .5) * 7, -1 - (Math.random() - .3) * 7); return { x: p.x, y: 4 + Math.random() * 6, z: p.z, v: 1 + Math.random(), r: Math.random() * 6 }; }); sc.add(m); this.burst = { m, ps }; } });
    return w;
  }

  // Put the right bodies in the scene for this team.
  const TEAMKIT = [{ skin: 0xd9a07c, hair: 0x2a1c14 }, { skin: 0x8d5a3b, hair: 0x0f0d0c }, { skin: 0xe8bd9b, hair: 0x7a5230 }, { skin: 0xc68e66, hair: 0x1c1512 }];
  // Every athlete this race needs: a name to find them by, and how to make them.
  const cast = s => s.team.map((a, i) => { const me = i === s.me, n = me ? 0 : i < s.me ? i + 1 : i, sex = a.sex === 'f' ? 'female' : 'male'; return [`${me ? 'me' : 'mate' + n}/${sex}`, () => human(sex, Object.assign({ shirt: 0x1f46c8, shorts: 0x15171c, shoe: me ? 0xe04a2f : 0xf0ece2, trim: 0xf2efe8 }, TEAMKIT[n]), { shadow: true, low: me ? 0 : 1 })]; })
    .concat(s.ai.map((a, i) => { const sex = a.sex === 'f' ? 'female' : 'male'; return [`rival${i}/${sex}`, () => human(sex, look(i + 1), { low: 1 })]; }));
  function dress(w, s) {                                   // the right bodies for this race. They are kept and used again, never made twice
    if (w.dressed === s) return; w.dressed = s; const on = new Set(), all = cast(s).map(([key, make]) => { const h = w.pool[key] ||= make(); if (!h.root.parent) w.sc.add(h.root); on.add(h); h.ph = h.sx = h.sz = h.pf = undefined; h.tw = 0; return h; });
    w.team = all.slice(0, s.team.length); w.rivals = all.slice(s.team.length); for (const k in w.pool) if (!on.has(w.pool[k])) w.pool[k].root.visible = false;
  }

  // ---------- screens ----------
  function show(s, key, f, sharp) { if (s.key === key) return; s.key = key; const g = s.c.getContext('2d'); f(g, s.c.width, s.c.height); if (!sharp) led(g, s.c.width, s.c.height); s.t.needsUpdate = true; }
  const say = (g, t, x, y, px, c, al, max) => { g.fillStyle = c; g.textAlign = al || 'left'; g.textBaseline = 'middle'; do g.font = `700 ${px}px ${FONT}`; while (max && g.measureText(t).width > max && (px *= .94)); g.fillText(t, x, y); };
  function boards(w, s, ui) {
    const F = S.fmt, sc = w.screens, total = STATIONS[7].total, on = s.phase === 'station' && s.i === 7, gone = s.i > 7;
    const all = on && s.dr ? s.dr.now ? s.dr.now.n : total : total, sexes = [...new Set(s.team.map(a => a.sex))], n = on ? Math.min(all, Math.floor(s.q.done - s.q.from + s.q.pend + .01)) : gone ? total : 0, two = sexes.length > 1;
    show(sc.wall, [n, s.hits.f, s.hits.m, on && s.q.bt < .5 ? (s.q.bok ? 1 : 2) : 0, two, s.q.nr, all].join(), (g, W, H) => {
      const flash = on && s.q.bt > .3 && s.q.bt < .5; g.fillStyle = !s.q.bok && flash ? '#5a120a' : '#07090d'; g.fillRect(0, 0, W, H);
      say(g, String(n), W / 2, H * .5, 230, s.q.bok || !on ? '#ffffff' : '#ff8a70', 'center', W * .44); say(g, 'OF ' + all, W / 2, H * .92, 30, '#9fb0d8', 'center');
      const side = (x, sex, name, c) => { const act = sexes.includes(sex); g.globalAlpha = act ? 1 : .3; say(g, name, x, H * .2, 44, c, 'center'); say(g, act ? String(s.hits[sex]) : '0', x, H * .55, 110, '#ffffff', 'center', W * .22); say(g, sex === 'f' ? '2.70 m' : '3.00 m', x, H * .88, 36, c, 'center'); g.globalAlpha = 1; };
      side(W * .13, 'f', 'WOMEN', '#ff7d63'); side(W * .87, 'm', 'MEN', '#84a4ff');
    });
    const t5 = Math.floor(s.clock / 5), fin = over(s);
    show(sc.main, ui.menu ? 'menu' + (ui.last || '') : [t5, s.place, s.i, s.phase, fin, s.dr && (s.dr.free ? s.dr.sets + '/' + Math.floor(s.dr.m / 100) : s.dr.k)].join(), (g, W, H) => {
      if (s.dr && !ui.menu) { const d = s.dr, b = d.now; g.fillStyle = '#080b14'; g.fillRect(0, 0, W, H); g.fillStyle = '#1d7a4d'; g.fillRect(0, 0, W, 64); say(g, 'TRAINING', 30, 34, 46, '#ffffff'); say(g, d.free ? `${(d.m / 1000).toFixed(1)} KM` : b ? `PART ${d.k + 1} OF ${d.blocks.length}` : 'DONE', W - 30, 34, 46, '#ffffff', 'right'); say(g, d.name.toUpperCase(), 30, 140, 100, '#ffffff', 'left', W - 60); say(g, b ? S.blockName(s, b).toUpperCase() : d.free ? 'RUN, TURN, TRY A STATION' : 'WELL DONE', 30, 262, 76, '#ff8a70', 'left', W - 60); return; }
      g.fillStyle = '#080b14'; g.fillRect(0, 0, W, H); g.fillStyle = '#1f46c8'; g.fillRect(0, 0, W, 64);
      const dv = S.FORMATS[s.format].name.toUpperCase() + '  ' + S.divOf(s).name.toUpperCase();
      if (ui.menu) { say(g, 'HYBRID RACE SIM', 30, 34, 50, '#ffffff'); say(g, '8 RUNS   8 STATIONS', 30, 150, 96, '#ffffff', 'left', W - 60); say(g, ui.last || 'RUN. LIFT. RACE.', 30, 268, 60, '#ff8a70', 'left', W - 60); return; }
      say(g, dv, 30, 34, 46, '#ffffff', 'left', W * .6); say(g, fin ? 'FINISHED' : s.i > 7 ? 'TO THE FINISH' : s.phase === 'station' ? STATIONS[s.i].name.toUpperCase() : 'RUN ' + (Math.min(7, s.i) + 1), W - 30, 34, 46, '#ffffff', 'right', W * .36);
      say(g, F(s.clock), 30, 200, 200, '#ffffff', 'left', W * .6); say(g, 'PLACE ' + s.place, W - 30, 160, 84, '#ffffff', 'right'); if (s.event !== 'city') say(g, Rank.EVENTS[s.event].name.toUpperCase(), 30, 92, 40, '#f0b92b', 'left', W * .6); say(g, s.pen ? '+' + F(s.pen) + ' PENALTIES' : 'NO PENALTIES', W - 30, 250, 46, s.pen ? '#ff8a70' : '#9fb0d8', 'right', W * .38);
    });
    show(sc.fin, [fin, s.dq, s.ooc, Math.round(s.clock)].join(), (g, W, H) => {
      g.fillStyle = '#080b14'; g.fillRect(0, 0, W, H); if (!fin) { say(g, F(s.clock), W / 2, H * .54, 180, '#ffffff', 'center', W * .9); return; }
      if (s.dq || s.ooc) { say(g, s.dq ? 'DQ' : 'OUT OF COMPETITION', W * .04, H * .54, 180, '#ff6a4d', 'left', W * .5); say(g, F(s.clock), W * .96, H * .54, 130, '#ffffff', 'right', W * .4); }
      else { say(g, F(s.clock), W * .04, H * .54, 190, '#ffffff', 'left', W * .55); say(g, s.pen ? `${F(s.t)} + ${F(s.pen)}` : 'NO PENALTIES', W * .96, H * .32, 62, s.pen ? '#ff8a70' : '#9fb0d8', 'right', W * .38); say(g, 'PLACE ' + s.place, W * .96, H * .72, 76, '#ffffff', 'right', W * .38); }
    });
  }

  // The monitor on the ski machine and the rower: metres done in big figures, metres left, and the average pace.
  function monitor(w, s) {
    for (const [i, id] of [[0, 'ski'], [4, 'row']]) {
      const m = w.screens[id]; if (!m) continue; const q = s.q, on = s.phase === 'station' && s.i === i, len = STATIONS[i].total - (on ? q.from : 0), done = on ? Math.min(len, Math.max(0, Math.floor(q.done - q.from))) : s.i > i && !s.dr ? len : 0;
      const pace = done > 25 && s.segT > 5 ? S.fmt(500 * s.segT / done) : '-:--', tick = Math.floor(w.t * 8), dmp = s.team[s.format === 'relay' ? s.act : s.format === 'doubles' ? s.work : s.me].damp[id];
      show(m, [done, on && tick, on, dmp].join(), (g, W, H) => {
        g.fillStyle = '#e9f0e4'; g.fillRect(0, 0, W, H); g.fillStyle = '#16201a'; g.fillRect(0, 0, W, 50); say(g, id === 'ski' ? 'SKI' : 'ROWER', 16, 27, 34, '#e9f0e4'); say(g, 'DAMPER ' + dmp, W - 16, 27, 30, '#b9d3bf', 'right');
        say(g, String(done), W - 74, 130, 158, '#0c1410', 'right', W - 96); say(g, 'm', W - 62, 164, 64, '#0c1410'); say(g, 'LEFT', 16, 226, 28, '#4b5b50'); say(g, len - done + ' m', 16, 268, 58, '#b3281a', 'left', W * .5); say(g, 'AVERAGE /500 m', W - 16, 226, 26, '#4b5b50', 'right'); say(g, pace, W - 16, 268, 58, '#0c1410', 'right', W * .42);
        g.fillStyle = '#c3cfc0'; g.fillRect(16, 306, W - 32, 16); g.fillStyle = '#1d7a4d'; g.fillRect(16, 306, (W - 32) * done / len, 16);
      }, 1);
    }
  }

  // ---------- movement of the athletes ----------
  const osc = t => .5 - .5 * Math.cos(t), Sin = f => Math.sin(PI * clamp(f, 0, 1)), tmp = V(), tmp2 = V();
  const hand = (h, s, o, dy) => h.B['hand_' + s].localToWorld((o || V()).set(0, dy === undefined ? -.09 : dy, .015));
  function link(m, a, b) { const l = a.distanceTo(b); m.visible = true; m.position.copy(a).add(b).multiplyScalar(.5); m.scale.set(1, l, 1); m.quaternion.setFromUnitVectors(tmp2.set(0, 1, 0), tmp.copy(b).sub(a).divideScalar(l || 1)); }
  // One athlete at a station. o: what the movement needs (see motion.js). Returns the pose, which also says where a held ball is.
  function work(h, i, o, E) {
    const id = STATIONS[i].id, k = o.tired || 0; let P;
    if (id === 'ski' || id === 'row') P = Pose[id](h, Math.min(1, o.p), k);
    else if (id === 'push') { P = Pose.push(h, o.f, o.go, o.heavy, k); P.hands = {}; for (const [S, sx] of [['L', 1], ['R', -1]]) P.hands[S] = { x: sx * .33 + (o.dx || 0), y: .97, z: .6, b: .1 }; }
    else if (id === 'pull') P = Pose.pull(h, o.p, o.f, o.go, o.odd, k);
    else if (id === 'burpee') P = o.leap >= 0 ? Pose.leap(h, o.leap, LEAP, k) : o.land < 1 ? Pose.land(h, o.land, k) : Pose.burpee(h, o.p, k);
    else if (id === 'carry') P = o.down ? Object.assign(Pose.tired(o.t), { lean: .8 }) : Pose.carry(h, o.f, o.b || 0, o.go, k);
    else if (id === 'lunge') P = Pose.lunge(h, o.b, o.left, o.back, o.front, o.next, o.tall, k);
    else P = Pose.wall(h, o.p, o.fly, k);
    pose(h, P, E); return P;
  }
  const LEAP = .5, HIT = .58, RAIL = .337;                              // seconds from letting go to landing; how far through a throw the ball meets the wall
  // What the last frames looked like, kept on the athlete: distances that turn into steps, and where each foot of a lunge was put down. All along the path of the work, so it never shows in the race itself.
  function follow(h, s, q, st, a, dt, o) {
    const key = [s.i, s.work, s.act, s.swaps, s.epoch].join(), c = h.job && h.job.key === key ? h.job : (h.job = { key, cyc: q.cyc, f: 0, go: 0, at: null, hp: q.cyc, m: q.done * st.lane, m0: q.done * st.lane, m1: q.done * st.lane, tall: 1, b: 1, side: 'L', put: null }), u = People.size(h);
    const roll = (now, len) => { const d = c.at === null ? 0 : now - c.at; c.at = now; if (Math.abs(d) < 1.5) c.f += d / (len * u); c.go += (clamp(Math.abs(d) / dt / .35, 0, 1) - c.go) * Math.min(1, dt * 9); o.f = c.f; o.go = c.go; };
    if (st.id === 'push') roll(q.sz * (q.len % 2 ? 1 : -1), People.PUSH);
    else if (st.id === 'pull') { roll(-q.box, People.PULL); const want = q.cyc + (q.drive ? Math.min(.999, q.m) : 0); c.hp = Math.abs(want - c.hp) > 1.5 ? want : c.hp + clamp((want - c.hp) * Math.min(1, dt * 14), -dt * 3.5, dt * 3.5); o.odd = Math.floor(c.hp) % 2; o.p = c.hp - Math.floor(c.hp); }
    else if (st.id === 'carry') { roll(q.done * st.lane, People.CARRY); if (!o.going) o.go = c.go * .5; }
    else if (st.id === 'burpee') {
      if (q.cyc !== c.cyc) { c.cyc = q.cyc; c.m0 = c.m; c.m1 = Math.min(st.total, q.done + q.pend) * st.lane; c.jump = 1; }
      const f = q.since / LEAP; o.leap = c.jump && !q.drive && f < 1 ? f : -1; o.land = o.leap < 0 && !q.drive && q.since < LEAP + .4 && q.cyc ? (q.since - LEAP) / .4 : 1; if (q.drive) c.jump = 0; o.land = clamp(o.land, 0, 1); o.p = q.drive ? q.m : 0; c.m = o.leap >= 0 ? c.m0 + (c.m1 - c.m0) * clamp((f - People.OFF) / (1 - People.OFF), 0, 1) : c.m1; o.m = c.m;
    } else if (st.id === 'lunge') {
      const S = k => k === 'L' ? 'R' : 'L'; if (!c.put) c.put = { L: c.m + .1 * u, R: c.m + .1 * u };
      if (q.cyc !== c.cyc) { const first = c.cyc === 0 && q.cyc === 1, to = Math.min(st.total, q.done + q.pend) * st.lane, D = to - c.m1; c.put[c.side] = c.b < 1 && !first ? c.next : c.put[c.side]; c.cyc = q.cyc; c.side = q.side || S(c.side); c.tall = first ? 1 : 0; c.sure = to; c.m0 = c.m; const planted = c.put[S(c.side)], half = clamp(.5 * (to - planted) + .25 * D, .36 * u, .5 * u); c.m1 = planted + (c.tall ? .36 * u : half); c.next = c.m1 + (c.tall ? .36 * u : half); }
      const on = c.next !== undefined, b = on ? Math.min(1, q.beat / .9) : 0; c.b = on ? 0 : 1; c.m = on ? c.m0 + (c.m1 - c.m0) * People.hipsAt(b) : c.m; o.m = c.m; o.left = c.side === 'L'; o.b = b; o.tall = c.tall; o.back = c.put[c.side] - c.m; o.front = c.put[S(c.side)] - c.m; o.next = on ? c.next - c.m : o.back;
    }
  }
  // Cords and handles of the two machines, from the machine in lane c to the hands.
  function lines(w, h, G, i, c) {
    const C = w.floor, Q = w.bay[i].quaternion, a = V(), b = V(), from = (x, y, z) => { const p = C.out(i, c + x, z); return V(p.x, y, p.z); }; h.root.updateMatrixWorld(true);
    if (i === 0) for (const [k, n] of [['l', 0], ['r', 1]]) { hand(h, k, a); link(G.cords[n], from(n ? .1 : -.1, 2.17, 1.62), a); G.grips[n].visible = true; G.grips[n].position.copy(a); G.grips[n].scale.set(1, .14, 1); G.grips[n].quaternion.setFromEuler(new T.Euler(0, 0, PI / 2)).premultiply(Q); }
    else { hand(h, 'l', a); hand(h, 'r', b); a.add(b).multiplyScalar(.5); G.bar.visible = true; G.bar.position.copy(a); G.bar.scale.set(1, .5, 1); G.bar.quaternion.setFromUnitVectors(V(0, 1, 0), V(1, 0, 0)).premultiply(Q); link(G.cords[0], from(0, .6, 1.5), a); }
  }
  const bits = G => [...G.bells, G.worn, G.ball, ...G.cords, ...G.grips, G.bar];
  const inHand = (h, i, g, ry) => { hand(h, i ? 'r' : 'l', g.position, -.06); g.position.y -= .15; g.rotation.set(0, ry, 0); g.visible = true; };      // a kettlebell hangs straight down from the grip
  const onBack = (h, g, ry) => { h.B.neck_01.getWorldPosition(g.position); g.position.add(tmp.set(0, 0, -.13).applyAxisAngle(tmp2.set(0, 1, 0), ry)); g.rotation.set(0, ry, 0); g.visible = true; };
  // Where a thrown ball is. fly: 0 let go, HIT at the wall, then back to the hands. hy: how high it meets the wall. Returns [x, y, z] in the station, or null while it is in the hands.
  function flight(h, fly, x, hy) {
    const O = People.OUT, N = People.IN, B = k => { const b = Pose.wall(h, 0, k, 0).ball; return [b[0], 1.7 - b[1]]; }; if (!(fly > O && fly < N)) return null;
    const A = B(O), Z = B(N), k = fly < HIT ? (fly - O) / (HIT - O) : (fly - HIT) / (N - HIT); return fly < HIT ? [x, A[0] + (hy - A[0]) * (1 - (1 - k) * (1 - k)), A[1] + (.48 - A[1]) * k] : [x, hy + (Z[0] - hy) * k * k, .48 + (Z[1] - .48) * k];
  }
  const between = (h, m, C, i, x) => { const a = hand(h, 'l', V(), -.08).add(hand(h, 'r', V(), -.08)).multiplyScalar(.5), p = C.into(i, a.x, a.z), q = C.out(i, x === undefined ? p.x : x, p.z - .05); m.position.set(q.x, a.y + .06, q.z); m.visible = true; };
  const LAMBDA = (h, k, v, dt, r) => (h[k] = h[k] === undefined ? v : h[k] + (v - h[k]) * Math.min(1, dt * r));

  function draw(w, s, dt, ui) {
    const C = S.C, calm = ui.calm; if (w.floor !== C) enter(w, C);
    const world = (i, x, y, z) => { const p = C.out(i, x, z); return V(p.x, y, p.z); }, face = i => PI - C.B[i].r;      // station frame to hall; face: looking the way the station faces
    dt = clamp(dt, 1e-3, .1); w.t += dt; const t = ui.t; dress(w, s); boards(w, s, ui); monitor(w, s);
    const me = s.team[ui.watch === undefined ? s.me : ui.watch] || s.team[s.me], focus = me, fx = focus.x, fz = focus.z, near = (x, z) => Math.hypot(x - w.cam.position.x, z - w.cam.position.z);
    const lod = h => { const d = near(h.root.position.x, h.root.position.z); h.root.visible = h.root.visible && d < 95; const g = People.unpack(h.sex, d < 9 ? 1 : 2).g; if (h.mesh.geometry !== g) h.mesh.geometry = g; };

    // rivals: they walk the same floor, from the IN arch to their lane and out again
    const taken = {}, KX = S.zoneK(s), gateIn = i => { const g = i === 7 && C.arch.wall || C.arch.in; return { x: g.x + g.nx * .4, z: g.z + g.nz * .4 }; };
    for (const G of w.rgear) if (G) for (const m of bits(G)) m.visible = false;
    s.ai.forEach((a, k) => {
      const h = w.rivals[k], p = S.aiAt(a, s.t), R = h.root; R.visible = true; const run = (q, v) => { R.position.set(q.x, 0, q.z); R.rotation.y = PI - q.h; pose(h, s.t > 0 ? Pose.run((t + k * .37) * S.cadence(v) + k * .31, v, .15 + (p.k >> 1) * .05) : Pose.stand(t + k), 1); lod(h); };
      if (p.k === 16) { const sx = k % 2 ? 1 : -1, q = C.out(8, sx * (1.75 + (k >> 1) % 2 * .85), -1.9 - (k % 5) * 1.05); R.visible = p.into < 700; R.position.set(q.x, 0, q.z); R.rotation.y = PI - C.B[8].r + sx * -.7; if (R.visible) pose(h, k % 2 ? Pose.tired(t + k) : Pose.cheer(t + k), 1); lod(h); return; }
      const i = p.k >> 1, st = STATIONS[i], len = S.runLen(i);
      if (p.k % 2 === 0) { const sg = i === 7 && C.zone ? 1 : -1, d = S.rivalD(s, a, i), left = (1 - p.f) * len, turn = clamp((9 - left) / 8, 0, 1), q = trackPos(S.runFrom(i) + p.f * len - a.back * (1 - p.f), d + (sg * 2.9 - d) * turn); run({ x: q.x, z: q.z, h: Math.atan2(q.dx, -q.dz) }, Math.min(9.5, len * S.scaleK(s) / a.seg[p.k])); return; }
      const c = S.RIV(i)[a.slot], front = st.lane || i === 1 || i === 2 ? 10 : i === 7 ? 2.4 : 3.4, roadIn = C.road('m' + i, gateIn(i)), start = C.out(i, 0, front), roadOut = C.road(i === 7 ? 'f' : 'o' + i, i === 7 ? C.out(7, 4, 1.2) : start), tin = Math.min(.24 * a.seg[p.k], roadIn.l / 7 * KX), tout = Math.min(.24 * a.seg[p.k], roadOut.l / 7 * KX), f1 = p.into / tin, f2 = 1 - p.left / tout;
      if (f1 < 1) { const q = roadIn.pos(f1 * roadIn.l); run(q, 6.8); return; } if (f2 > 0) { run(roadOut.pos(f2 * roadOut.l), 6.8); return; }
      const slot = i + ':' + a.slot; if (taken[slot]) { R.visible = false; return; } taken[slot] = 1;                // four lanes beside yours; anyone else works further along
      const f0 = clamp((p.into - tin) / Math.max(1, a.seg[p.k] - tin - tout), 0, .9999), tt = t + k * .37, pace = .9 + (k * 29 % 11) * .02, sway = tt * 4.6 * pace, o = { t: tt, p: osc(sway - .45 * Math.sin(sway)), f: 0, go: 1, heavy: .4, tired: .2 + .5 * (i / 7), fly: -1, leap: -1, land: 1 }, u = People.size(h); let z = 9.4, back = 0;
      if (st.id === 'ski' || st.id === 'row') z = 2.6; else if (st.id === 'wall') { z = 1.7; const c = (tt * pace % 1.75) / 1.75; if (c < .56) o.fly = c / .56; else o.p = (c - .56) / .44; }
      else if (st.lane) { const m = st.total * st.lane * f0, n = Math.floor(m / LANE.len), f = m - n * LANE.len; back = n % 2; z = back ? LANE.top - LANE.len + f : LANE.top - f; const D = st.id === 'burpee' ? 1.25 : People.STEP * u, r = m / D, r0 = Math.floor(r), c = r - r0; let to = m; if (st.id === 'burpee') { if (c < .55) o.p = c / .55; else if (c < .82) o.leap = (c - .55) / .27; else o.land = (c - .82) / .18; to = (r0 + (o.leap >= 0 ? clamp((o.leap - People.OFF) / (1 - People.OFF), 0, 1) : c < .55 ? 0 : 1)) * D; } else if (st.id === 'lunge') { const go = People.hipsAt(c); to = (r0 + go) * D; o.b = c; o.left = r0 % 2 === 0; o.back = -(.5 + go) * D; o.front = (.5 - go) * D; o.next = (1.5 - go) * D; } else o.f = m / (People.CARRY * u); const w1 = S.laneAt(Math.min(st.total * st.lane - .01, to)); z = w1.z; }
      else { const len = Math.floor(f0 * 4), f = f0 * 4 - len, bk = len % 2, A = st.id === 'push' ? SLED : ROPE, sz = bk ? A.far + (A.near - A.far) * f : A.near + (A.far - A.near) * f; w.rsleds[st.id][a.slot].position.z = sz; if (st.id === 'push') { z = bk ? sz - 1.05 : sz + 1.05; back = bk; o.f = Math.abs(sz) / (People.PUSH * u) * (bk === (sz > 0 ? 1 : 0) ? 1 : -1); } else { z = bk ? 10.3 : -5.1; back = !bk; o.go = 0; const c = tt * pace * 1.15; o.odd = Math.floor(c) % 2; o.p = Math.min(1, (c % 1) * 1.35); } }
      const q = C.out(i, c, z); R.position.set(q.x, 0, q.z); R.rotation.y = back ? -C.B[i].r : face(i); work(h, i, o, Math.min(1, dt * 16)); lod(h);
      if (R.visible && near(q.x, q.z) < 30 && !(st.id === 'push' || st.id === 'pull' || st.id === 'burpee')) {
        const G = w.gearOf(k); R.updateMatrixWorld(true); if (i === 0 || i === 4) lines(w, h, G, i, c); else if (st.id === 'carry') G.bells.forEach((g, n) => inHand(h, n, g, R.rotation.y)); else if (st.id === 'lunge') onBack(h, G.worn, R.rotation.y);
        else { const b = flight(h, o.fly, c, 2.85); if (b) { const e = C.out(7, b[0], b[2]); G.ball.position.set(e.x, b[1], e.z); G.ball.visible = true; } else between(h, G.ball, C, 7); }
      }
    });
    s.amb.forEach((a, k) => { const h = w.amb[k], q = trackPos(a.s, a.d); h.root.visible = true; h.root.position.set(q.x, 0, q.z); h.root.rotation.y = Math.atan2(q.dx, q.dz); pose(h, Pose.run(t * S.cadence(a.v) + k * .21, a.v, .15 + (k * 37 % 10) * .05), 1); lod(h); });

    // your team
    const at = s.phase === 'station', q = s.q, wk = S.worker(s); for (const c of [...w.cords, ...w.grips, w.bar]) c.visible = false; w.rope.visible = w.pile.visible = w.coil.visible = w.edges[0].visible = w.edges[1].visible = false; let ballOn = false;
    s.team.forEach((a, n) => {
      const h = w.team[n], R = h.root, tired = ui.menu ? 0 : Math.min(1, S.fatigue(a) * 1.6); R.visible = true; R.rotation.z = 0; { const v = S.wrap(a.h - (h.ph === undefined ? a.h : h.ph)) / dt; h.ph = a.h; h.tw = (h.tw || 0) + (clamp(v, -4, 4) - (h.tw || 0)) * Math.min(1, dt * 8); } h.br = (h.br || n) + dt * (1.6 + 3.2 * tired); h.air = (.012 + .022 * tired) * Math.sin(h.br); h.u.uFlush.value = tired * .9; h.u.uSweat.value = ui.menu ? .1 : clamp(.12 + s.t / 2600 + tired * .4, 0, 1);
      let x = a.x, z = a.z, ry = PI - a.h, E = Math.min(1, dt * 16), moving = a.speed > .25; const back = a.where === 'track' ? a.speed < -.25 : moving && a.ctl === 'me' && (a.vx || 0) * Math.sin(a.view) - (a.vz || 0) * Math.cos(a.view) < -.3, spin = !moving && Math.abs(a.tw || 0) > .4;
      if (s.format === 'relay' && s.act !== n && !(over(s) && a.fin)) {                    // waiting for the hand-over, or done
        const leg = S.legsOf(s, n).find(l => l > s.i || (l === s.i && s.act !== n && s.phase !== 'station')); const tagging = s.tagT > 0 && s.legs[s.i - 1] === n;
        if (tagging) { pose(h, Pose.tag(t), .4); R.position.set(a.x, 0, a.z); R.rotation.y = PI - a.h; return; }
        const done = leg === undefined, o = C.arch.out, side = n % 2 ? 1 : -1, p = done ? C.out(8, side * (1.7 + (n >> 1) * .8), -2.2 - n * .5) : { x: o.x + o.nx * (1.7 + (n >> 1) * .5) + o.dx * side * (1 + (n >> 1) * .7), z: o.z + o.nz * (1.7 + (n >> 1) * .5) + o.dz * side * (1 + (n >> 1) * .7) };
        R.position.set(p.x, 0, p.z); R.rotation.y = done ? (over(s) ? PI - C.B[8].r : -C.B[8].r) : PI - o.view - side * .5; pose(h, done && over(s) && n === s.me && s.place <= 3 && !s.dq ? Pose.flag(t) : done ? Pose.clap(t + n) : Pose.stand(t + n * 2), .3); return;
      }
      if (a.ctl === 'net') { LAMBDA(h, 'sx', x, dt, 14); LAMBDA(h, 'sz', z, dt, 14); if (Math.hypot(h.sx - x, h.sz - z) > 4) { h.sx = x; h.sz = z; } x = h.sx; z = h.sz; }
      const busy = at && a === wk && s.swapT <= .25, hold = q.on && !q.turn;
      if (over(s) || a.fin) { if (over(s)) { const p = C.into(8, x, z), k = Math.min(1, (w.finT = (w.finT || 0) + dt * .5)), lx = s.format === 'doubles' ? (n === s.me ? -.45 : .5) : 0, end = -3.9; const go = p.z + (end - p.z) * k, q = C.out(8, p.x + (lx - p.x) * k, go); x = q.x; z = q.z; ry = PI - C.B[8].r + .12; if (go > end + .35) pose(h, Pose.run(t * S.cadence(3), 3, tired), E); else pose(h, s.place <= 3 && !s.dq && !s.ooc && n === s.me ? Pose.flag(t) : t % 6 < 3.6 ? Pose.cheer(t + n) : Pose.tired(t), .12); } else pose(h, Pose.tired(t), .2); }
      else if (busy) {
        const st = STATIONS[s.i], o = { t, tired, p: q.drive ? Math.min(1, q.m) : q.rec > 0 && q.recMax ? q.rec / q.recMax : 0, f: 0, go: 1, fly: -1, leap: -1, land: 1, dx: 0 }; let free = false;
        if (st.type === 'alt' || st.type === 'rope') free = !hold;
        if (st.id === 'push') { o.heavy = clamp((S.loads(s, a).push - 60) / 160, 0, 1); o.dx = q.b * .2 * (q.len % 2 ? 1 : -1); }
        if (st.id === 'carry') { o.going = q.flow > .5 && !q.down; o.b = q.b; o.down = q.down; }
        if (st.id === 'wall') { ballOn = true; o.fly = !q.drive && q.last && q.bt < q.recMax && q.drop <= 0 ? q.bt / q.recMax : -1; o.p = q.drive ? Math.min(1, q.m / .8) : 0; }
        if (!free) follow(h, s, q, st, a, dt, o); else h.job = null;
        if (o.m !== undefined && q.stop <= 0) { const p = C.into(s.i, x, z), g = C.out(s.i, p.x, S.laneAt(Math.min(st.total * st.lane - .01, o.m)).z); x = g.x; z = g.z; }
        if (free) { if (moving) pose(h, Pose.run(a.stride, S.ground(s, a), tired), E); else pose(h, Pose.stand(t), E); }
        else if (q.stop > 0) pose(h, q.stopWhy === 'clear' ? Object.assign(Pose.tired(t), { lean: 1.05 }) : Object.assign(Pose.tired(t), { lean: .5 }), .3);
        else if (st.id === 'wall' && q.drop > .05) pose(h, Pose.tired(t), .2); else { const P = work(h, s.i, o, E); h.ball = P.ball; h.fly = o.fly; }
      } else if (a.cup > 0) pose(h, Object.assign(Pose.stand(t), { sR: .62 + .1 * Math.sin(t * 5), eR: 2.35, inn: .42, look: -.3 * Math.min(1, a.cup * 3) }), .2);
      else if (back) pose(h, Pose.run(1e4 - a.stride, 1.5, tired), Math.min(1, dt * 12));
      else if (moving) { pose(h, Pose.run(a.stride, S.ground(s, a), tired), Math.min(1, dt * 14)); R.rotation.z = clamp((h.tw || 0) * S.ground(s, a) * .02, -.17, .17); }      // lean into the turn
      else if (spin) pose(h, Pose.run(a.stride, 1.1, tired), Math.min(1, dt * 12));
      else pose(h, tired > .55 && !ui.menu ? Pose.tired(t) : at && a !== wk ? Pose.clap(t * .6) : Pose.stand(t + n), .15);
      if (a.where !== h.wh) { const jx = h.lx - x, jz = h.lz - z; if (h.wh && !at && !ui.menu && Math.hypot(jx, jz) < 2.6) { h.ox = jx; h.oz = jz; } h.wh = a.where; } h.ox = (h.ox || 0) * Math.exp(-dt * 8); h.oz = (h.oz || 0) * Math.exp(-dt * 8); x += h.ox; z += h.oz; h.lx = x; h.lz = z;      // through an arch in one unbroken line
      R.position.set(x, 0, z); R.rotation.y = ry;
    });

    // a cup of water on the way through the transition zone, cones in training
    w.cup.visible = false; s.team.forEach((a, n) => { if (a.cup > 0 && w.team[n].root.visible) { const h = w.team[n]; h.root.updateMatrixWorld(true); w.cup.visible = true; hand(h, 'r', w.cup.position, -.07); } });
    { const c = s.dr && !ui.menu && s.dr.cones || []; w.cones.forEach((m, i) => { m.visible = i < c.length && i >= s.dr.c; if (m.visible) { m.position.set(c[i].x, 0, c[i].z); m.scale.setScalar(i === s.dr.c ? 1.25 : .9); } }); }

    // equipment in the hands
    const place = (o, i, x, y, z) => { const p = C.out(i, x, z); o.position.set(p.x, y, p.z); o.rotation.set(0, -C.B[i].r, 0); };
    if (at) {
      const h = w.team[s.team.indexOf(wk)], st = STATIONS[s.i], I = s.i, me = C.into(I, wk.x, wk.z), Q = w.bay[I].quaternion, a = V(), b = V(), live = s.swapT <= .25; h.root.updateMatrixWorld(true);
      if ((st.id === 'ski' || st.id === 'row') && live) lines(w, h, w, I, 0);
      if (st.id === 'push' || st.id === 'pull') { const g = w.sleds[st.id]; g.position.set(q.b * .3, 0, q.sz); g.rotation.y = q.b * .06; }
      if (st.id === 'pull') {
        const box = S.boxOf(q), n = w.rope.userData.n, P = w.rope.geometry.attributes.position, N = w.rope.geometry.attributes.normal, pts = [], from = world(I, 0, .3, q.sz + (q.len % 2 ? .62 : -.62));
        const held = q.on && !q.turn; if (!held) { hand(h, 'l', a); a.y = Math.min(a.y, 1.1); } else h.root.localToWorld(a.set(0, 1.01 * People.size(h), .1 * People.size(h)));
        const end = a.clone(), span = from.distanceTo(end), sag = held ? .06 + (q.drive ? 0 : .12) : .5, uv = w.rope.geometry.attributes.uv; for (let i = 0; i < n; i++) { const f = i / (n - 1), p = from.clone().lerp(end, f); p.y = Math.max(.03, p.y - Math.sin(PI * f) * sag * Math.min(1, span / 5)); pts.push(p); }
        for (let i = 0; i < n; i++) { const d = pts[Math.min(n - 1, i + 1)].clone().sub(pts[Math.max(0, i - 1)]).normalize(), u = V(-d.z, 0, d.x).normalize(), v = u.clone().cross(d); for (let j = 0; j < 5; j++) { const f = j / 5 * 2 * PI, c = Math.cos(f), k = Math.sin(f), m = i * 5 + j; N.setXYZ(m, u.x * c + v.x * k, u.y * c + v.y * k, u.z * c + v.z * k); P.setXYZ(m, pts[i].x + N.getX(m) * .019, pts[i].y + N.getY(m) * .019, pts[i].z + N.getZ(m) * .019); uv.setXY(m, j / 5, i / (n - 1) * span / .3 + j * .12); } } uv.needsUpdate = P.needsUpdate = N.needsUpdate = true; w.rope.visible = true;
        w.edges.forEach((m, k) => { const near = clamp(((k ? q.box - (ROPE.box - .62) : .62 - q.box)) / .45, 0, 1); m.visible = held && near > 0; if (m.visible) { place(m, I, 0, .036, box.line + box.dir * (k ? ROPE.box : 0)); m.rotation.set(-PI / 2, -C.B[I].r, 0); m.material.opacity = near * (calm ? .8 : .6 + .3 * Math.sin(t * 12)); } });
        if (held && q.coil > .02) { w.coil.visible = true; w.coil.geometry.setDrawRange(0, Math.floor(w.pileN * clamp(.25 + q.coil * .75, 0, 1) / 30) * 30); place(w.coil, I, 1.02, .02, box.line + box.dir * 1.05); }
        if (q.on && q.pile > .02) { w.pile.visible = true; w.pile.geometry.setDrawRange(0, Math.floor(w.pileN * clamp(q.pile, 0, 1) / 30) * 30); place(w.pile, I, .12, .02, me.z - box.dir * .05); }
      }
      if (st.id === 'carry') w.bells.forEach((g, i) => { if (q.down) place(g, I, me.x + (i ? .3 : -.3), .11, me.z); else inHand(h, i, g, PI - wk.h); });
      w.worn.visible = st.id === 'lunge' && live; w.sand.visible = !w.worn.visible; if (w.worn.visible) onBack(h, w.worn, PI - wk.h);
      if (ballOn) {
        const tx = me.x, target = S.TARGET[wk.sex], hy = clamp(target + (q.bok ? q.bh * .18 : q.bh < 0 ? -.55 : .5), 1.6, 3.9), ball = (x, y, z) => w.ball.position.copy(world(I, x, y, z));
        if (q.drop > .05) { const u = q.drop > .5 ? 0 : 1 - q.drop / .5; ball(tx + .1, .175 + u, .95 + u * .25); }
        else { const f3 = flight(h, h.fly === undefined ? -1 : h.fly, tx, hy); if (f3) { ball(...f3); w.ball.rotation.x += dt * 5; } else between(h, w.ball, C, I, tx); }
      }
    }
    if (!at || s.i !== 5) w.bells.forEach((b, i) => place(b, 5, -1 + (i ? .3 : -.3) + (s.i > 5 ? 2 : 0), .11, 9.5)); if (!at) { w.worn.visible = false; w.sand.visible = true; } if (!w.worn.visible) place(w.sand, 6, -1 + (s.i > 6 ? 2 : 0), .1, 9.7); if (!at || s.i !== 7) place(w.ball, 7, s.team[s.me].sex === 'f' ? -.95 : .95, .175, 1.05);
    if (!at) { if (s.i < 1) w.sleds.push.position.set(0, 0, SLED.near); if (s.i < 2) w.sleds.pull.position.set(0, 0, ROPE.near); }
    for (const k in w.wallM) w.wallM[k].material.emissive?.setHex(at && s.i === 7 && wk.sex === k && q.bok && q.last && q.bt > q.recMax * HIT && q.bt < q.recMax * HIT + .2 ? 0xffffff : 0);

    // the sliding seat of each rower goes where the athlete on it sits
    if (near(C.B[4].x, C.B[4].z) < 40) for (const g of w.seats) { let z = 1.95; for (const h of [...w.team, ...w.rivals]) if (h.kind === 'row' && h.root.visible) { const p = C.into(4, h.root.position.x, h.root.position.z); if (Math.abs(p.x - g.userData.c) < .5 && Math.abs(p.z - 2.6) < 1) { const b = h.B.pelvis.getWorldPosition(tmp), e = C.into(4, b.x, b.z); z = e.z + .02; } } g.position.set(g.userData.c, RAIL - (z - 2.19) * .03, z); }

    // judge follows the work and raises the flag on a fault
    const J = w.judge; J.root.visible = at || w.flagT > 0; if (J.root.visible && at) { const me = C.into(s.i, wk.x, wk.z), back = Math.cos(wk.view - C.B[s.i].r) < 0, sledge = s.i === 1 || s.i === 2, jp = sledge ? C.out(s.i, -1.5, me.z + (s.q.len % 2 ? -.6 : .6) * (s.q.on ? 1 : 0)) : C.out(s.i, me.x + (back ? 1.6 : -1.6), me.z + (s.i === 7 ? 1.3 : back ? 1.5 : -1.5)), jx = jp.x, jz = jp.z, P = J.root.position; if (Math.hypot(P.x - jx, P.z - jz) > 7) P.set(jx, 0, jz); const mv = Math.hypot(jx - P.x, jz - P.z); P.x += (jx - P.x) * dt * 2.4; P.z += (jz - P.z) * dt * 2.4; J.root.rotation.y = Math.atan2(wk.x - P.x, wk.z - P.z); w.flagT -= dt; const up = w.flagT > 0; w.jflag.visible = up; J.f = (J.f || 0) + dt * 1.1; pose(J, up ? Object.assign(Pose.stand(t), { sR: 2.95, eR: .1, out: .2 }) : mv > .7 ? Pose.run(J.f, .12, 0) : Object.assign(Pose.stand(t), { sL: .75, eL: 1.7, inn: .5 }), .22); }

    // where to go next
    const n0 = s.team.indexOf(focus), G = ui.menu || over(s) || focus.ctl === 'ai' ? null : S.goal(s, n0), pulse = .5 + .5 * Math.sin(t * 5), showG = G && (G.left === undefined || G.left < 130); w.ring.visible = !!(showG && ['mark', 'posts', 'box', 'tag', 'cone'].includes(G.k)); if (w.ring.visible) { { const e = G.k === 'mark' || G.k === 'tag' ? G : G.end; w.ring.position.set(e.x, .045, e.z); } w.ring.rotation.z = calm ? 0 : t * .6; w.ring.material.opacity = .65 + .35 * pulse; const c = G.k === 'mark' || G.k === 'tag' ? 1.0 : 1.0; w.ring.scale.setScalar(c); }
    const dx = G ? G.x - fx : 0, dz = G ? G.z - fz : 0, gd = Math.hypot(dx, dz); w.chev.forEach((m, i) => { m.visible = !!(showG && gd > 1.6); if (!m.visible) return; const k = (calm ? .5 : (t * .9) % 1), f = Math.min(gd - .6, 1.1 + (i + k) * .85); m.position.set(fx + dx / gd * f, .05, fz + dz / gd * f); m.rotation.y = Math.atan2(-dx, -dz); m.material.opacity = clamp(1 - Math.abs(i + k - 1.5) / 1.6, 0, 1) * .95; });
    for (const a of w.arches) { const hot = G && (G.k === 'in' ? G.left < 300 && a.k === (G.wall ? 'wall' : 'in') : (G.k === 'out' || G.k === 'tag') && a.k === 'out' || G.k === 'back' && a.k === 'in'), v = hot ? 1.25 + .5 * pulse : .62; a.f.material.color.setScalar(v); a.b.material.color.setScalar(v); }
    if (!calm) w.people.userData.u.uT.value = t; const br = w.burst; if (br) { const m = new T.Matrix4(), e = new T.Euler(); br.ps.forEach((p, i) => { p.y -= p.v * dt; if (p.y < .05) p.y = calm ? .05 : 9; e.set(p.r + t * 3, p.r, t * 2); m.makeRotationFromEuler(e).setPosition(p.x + Math.sin(t + p.r) * .3, p.y, p.z); br.m.setMatrixAt(i, m); }); br.m.instanceMatrix.needsUpdate = true; }

    camera(w, s, focus, dt, ui, t, calm);
    if (!w.own && !ui.menu && !over(s)) { const c = w.cam.position, vx = fx - c.x, vz = fz - c.z, vl = Math.hypot(vx, vz) || 1; [...w.rivals, ...w.amb, w.judge].forEach((h, n) => { const ax = h.root.position.x - c.x, az = h.root.position.z - c.z, u = (ax * vx + az * vz) / vl; if (u > -1 && u < vl - .8 && Math.abs(ax * vz - az * vx) / vl < .75) { h.root.visible = false; if (n < w.rivals.length && w.rgear[n]) for (const m of bits(w.rgear[n])) m.visible = false; } }); }      // nobody stands between the camera and you
    if (w.own && w.judge.root.visible && near(w.judge.root.position.x, w.judge.root.position.z) < 1.25) w.judge.root.visible = false;
    w.sun.position.set(fx + 3.2, 15, fz + 4.4); w.sun.target.position.set(fx, 0, fz);
    const W = w.W, HH = w.H, wide = W > 900, tall = w.cam.aspect < .9; const rope = tall && !ui.menu && s.phase === 'station' && s.i === 2 && s.q.on && S.worker(s) === s.team[s.me]; const feet = tall && !ui.menu && !ui.fpv && s.phase === 'station' && [0, 3, 7].includes(s.i) ? .9 : 0; w.low = (w.low || 0) + ((rope ? 1 : feet) - (w.low || 0)) * Math.min(1, dt * 4); w.cam.setViewOffset(W, HH, ui.menu && wide ? -W * .19 : 0, ui.menu ? 0 : HH * (over(s) ? 0 : tall ? .11 + .1 * w.low : .08), W, HH);      // the rope needs more room for the thumb, and at the ski machine, burpees and wall balls the panel would cover the feet, so the picture moves up and the white box stays in sight
    w.r.render(w.sc, w.cam);
  }

  // ---------- finisher's flag ----------
  const flags = {};
  function flagFor(n, div) { return flags[n + div] ||= (() => {
    const g = new T.Group(), [bg, fg] = [['#f0b92b', '#1c1d22'], ['#cfd5dc', '#1c1d22'], ['#b8713a', '#ffffff']][n - 1], c = canvas(384, 256, x => { x.fillStyle = bg; x.fillRect(0, 0, 384, 256); x.fillStyle = fg; x.textAlign = 'center'; x.font = `700 190px ${FONT}`; x.fillText(n, 192, 170); let px = 46; do x.font = `700 ${px--}px ${FONT}`; while (x.measureText(div).width > 350); x.fillText(div, 192, 230); });
    const geo = new T.PlaneGeometry(1.25, .83, 16, 1); geo.translate(.63, 0, 0); const cloth = new T.Mesh(geo, new T.MeshStandardMaterial({ map: tex(c), side: T.DoubleSide, roughness: .8 })); cloth.position.y = .9; const pole = new T.Mesh(new T.CylinderGeometry(.014, .014, 2.1, 8), surface('steel')); pole.position.y = .3; pole.geometry.setAttribute('color', new T.BufferAttribute(new Float32Array(pole.geometry.attributes.position.count * 3).fill(.8), 3)); g.add(cloth, pole); g.cloth = cloth; return g; })(); }

  function camera(w, s, a, dt, ui, t, calm) {
    const tall = w.cam.aspect < .9, k = tall ? 1.12 : 1, eye = V(), to = V(), hb = w.team[s.team.indexOf(a)] || {}, P = V(a.x + (hb.ox || 0), 0, a.z + (hb.oz || 0)), at = s.phase === 'station' && S.worker(s) === a, st = STATIONS[Math.min(7, s.i)];
    if (w.held) { w.sc.remove(w.held); w.held = null; }
    const mine = s.team[s.me], own = ui.fpv && !ui.menu && !over(s) && !mine.fin && (a === mine || s.format === 'doubles'), fov = own ? (tall ? 84 : 70) : tall ? 62 : 50; if (w.own !== own) { w.own = own; w.camInit = false; } if (w.cam.fov !== fov) { w.cam.fov = fov; w.cam.near = own ? .05 : .1; w.cam.updateProjectionMatrix(); }
    const turned = own && Math.cos(mine.h - mine.view) < .75; w.team.forEach((h, n) => { h.u.uCut.value = own && n === s.me ? (turned ? -1 : h.neck) : 9; });      // a body turned away from the view would only block it
    if (own) { firstPerson(w, s, mine, dt, t, calm, tall, ui); return; }
    let rate = 6;
    if (ui.menu) { const q = calm ? .5 : .5 + Math.sin(t * .13) * .28; const fx = Math.sin(a.view), fz = -Math.cos(a.view), A = 3.5 * Math.cos(q), B = -2.3 * Math.sin(q) - .3; eye.set(P.x + fx * A - fz * B, 1.32, P.z + fz * A + fx * B); to.set(P.x, 1.12, P.z); rate = w.camInit ? 6 : 99; }
    else if (over(s)) {
      const me = w.team[s.me], X = me.root.position; if (s.place <= 3 && !s.dq && !s.ooc) { const g = w.held = flagFor(s.place, (S.FORMATS[s.format].name + ' ' + S.divOf(s).name).toUpperCase()); me.root.updateMatrixWorld(true); hand(me, 'r', g.position); g.rotation.set(0, PI - S.C.B[8].r, -.12, 'YXZ'); if (!calm) { const p = g.cloth.geometry.attributes.position; for (let i = 0; i < p.count; i++) p.setZ(i, Math.sin(p.getX(i) * 6 - t * 7) * .06 * p.getX(i)); p.needsUpdate = true; } w.sc.add(g); }
      const L = S.C.into(8, X.x, X.z), put = (v, x, y, z) => { const p = S.C.out(8, x, z); v.set(p.x, y, p.z); }; if (tall) { put(eye, .2, 1.7, L.z - 6.6); put(to, .05, 2.2, L.z + 1); } else { put(eye, 1.2, 1.6, L.z - 5.4); put(to, .45, 2.2, L.z + .8); } rate = 2.2;
    } else {
      let off = 0, dist = 4.6, up = 2.25, ahead = 3.2, ty = 1.15;
      if (at) { if (st.id === 'ski') { off = .62; dist = 4.1; up = 1.9; ahead = .5; } else if (st.id === 'row') { off = .8; dist = 4.2; up = 1.75; ahead = .3; ty = .85; } else if (st.id === 'wall') { off = a.sex === 'f' ? .3 : -.3; dist = tall ? 7 : 5.2; up = 1.75; ahead = 1; ty = tall ? 2.75 : 2.35; } else if (st.lane) { off = .42; dist = 4.4; up = 1.9; ahead = 1.2; ty = .95; } else if (st.type === 'rope' && s.q.on && !s.q.turn) { off = .5; dist = 4.1; up = 2.3; ahead = 2.2; ty = .7; } else if (st.type === 'alt' && s.q.on && !s.q.turn) { const far = s.q.len % 2; off = far ? .3 : .55; dist = far ? 3.7 : 4.4; up = far ? 2.05 : 1.85; ahead = 1.4; } else { off = 0; dist = 5; up = 2.7; } }
      let d = a.view + off - w.yaw; d = ((d + PI) % (2 * PI) + 2 * PI) % (2 * PI) - PI; w.yaw += w.camInit ? d * Math.min(1, dt * (!at ? 6.5 : st.type === 'alt' || st.type === 'rope' ? 4.6 : 3.6)) : d;
      const G = ui.gaze || { x: 0, y: 0 }, C = S.C, fx = Math.sin(w.yaw + G.x), fz = -Math.cos(w.yaw + G.x); let D = dist * k; if (G.x) ahead *= .5 + .5 * Math.cos(G.x);
      if (!at && C.rig && a.where === 'zone') for (let i = 3; i <= 10; i++) { const x = P.x - fx * D * i / 10, z = P.z - fz * D * i / 10; if (x > C.rig[0] - .3 && x < C.rig[2] + .3 && z > C.rig[1] - .3 && z < C.rig[3] + .3) { D *= (i - 1) / 10; break; } }      // the wall ball rig stays out from between you and the camera
      if (!at && !(C.zone && a.zi === 7)) { const n = C.near(P.x - fx * D, P.z - fz * D).d, m = C.near(P.x, P.z).d, lim = C.HALF + .75; if (n > lim && n > m) D *= Math.max(.42, (lim - m) / (n - m)); }                                                  // turned toward the middle, the camera would stand among the crowd: bring it in
      eye.set(P.x - fx * D, clamp(up * (tall ? 1.1 : 1) + (dist * k - D) * .16 + G.y * 2.4, .5, 5.4), P.z - fz * D); to.set(P.x + fx * ahead, ty, P.z + fz * ahead); rate = at ? 8 : 14;
    }
    const e = w.camInit ? Math.min(1, dt * rate) : 1; w.camInit = true; w.cam.position.lerp(eye, e); w.look.lerp(to, Math.min(1, e * 1.4)); w.cam.lookAt(w.look);
    if (!calm && ui.run) { const f = Math.min(1, S.fatigue(a) * 1.6), k2 = f * f, bob = a.stride * 2 * PI, sp = clamp(a.speed / 4, 0, 1) * (at ? .4 : 1); w.cam.position.y += Math.abs(Math.sin(bob)) * .02 * sp; w.cam.rotation.z += Math.sin(t * 1.3) * .03 * k2 + Math.sin(bob) * .0025 * sp; w.cam.rotation.x += Math.sin(t * 2.4) * .01 * k2; w.cam.rotation.y += Math.sin(t * .9 + 1) * .018 * k2; }
  }
  // Through the athlete's own eyes: the camera rides on the neck, looking where the race needs you to look. The head is left out of the picture but keeps its shadow.
  function firstPerson(w, s, a, dt, t, calm, tall, ui) {
    const h = w.team[s.me], wk = S.worker(s), at = s.phase === 'station', busy = at && wk === a, st = STATIONS[Math.min(7, s.i)], q = s.q, R = h.root.position; h.root.updateMatrixWorld(true);
    const eye = h.B.head.localToWorld(V(0, .08, at ? .02 : -.08)).sub(R), low = busy && st.id === 'burpee'; let yaw = a.view, pitch = at ? -.22 : -.24;                                      // the transition zone is seen just as the race track is
    if (at && !busy) { yaw = Math.atan2(wk.x - R.x, -(wk.z - R.z)); pitch = -.14; }
    else if (busy) pitch = { ski: -.06, row: -.13, push: q.on && !q.turn ? -.32 : -.24, pull: q.on && !q.turn ? -.36 : -.24, burpee: -.42, carry: -.24, lunge: -.36, wall: .5 }[st.id];
    if (ui.gaze) { yaw += clamp(ui.gaze.x, -1.75, 1.75); pitch = clamp(pitch - ui.gaze.y * .7, -1.1, .8); }
    const f = w.camInit ? r => Math.min(1, dt * r) : () => 1, o = w.eye ||= V(); w.camInit = true; if (Math.hypot(o.x - eye.x, o.z - eye.z) > 1.2) o.copy(eye);
    o.x += (eye.x - o.x) * f(18); o.z += (eye.z - o.z) * f(18); o.y += (Math.max(.32, eye.y) - o.y) * f(calm ? 2.5 : low ? 9 : 15);
    let d = yaw - w.yaw; d = ((d + PI) % (2 * PI) + 2 * PI) % (2 * PI) - PI; w.yaw += d * f(9); w.pitch = (w.pitch || 0) + (pitch - (w.pitch || 0)) * f(5);
    const c = Math.cos(w.pitch); w.cam.position.copy(R).add(o); w.look.set(w.cam.position.x + Math.sin(w.yaw) * c, w.cam.position.y + Math.sin(w.pitch), w.cam.position.z - Math.cos(w.yaw) * c); w.cam.lookAt(w.look);
    if (!calm) { const k = Math.min(1, S.fatigue(a) * 1.6) ** 2, run = clamp(S.ground(s, a) / 7, 0, 1), b = a.stride * 2 * PI; w.cam.rotation.z += Math.sin(b) * .012 * run + Math.sin(t * 1.3) * .03 * k; w.cam.rotation.x += Math.cos(b * 2) * .006 * run + Math.sin(t * 2.4) * .012 * k; w.cam.rotation.y += Math.sin(t * .9 + 1) * .02 * k; }
  }
  // After the device took the graphics away and gave them back: painted surfaces and shapes go up again by themselves, only what was drawn on the graphics chip has to be drawn once more.
  function revive(w) { const env = envMap(w.r); w.sc.environment = env; const c = crowdSheet(w.r, env); w.sheet.t = c.t; if (w.sheet.m) { w.sheet.m.map = c.t; w.sheet.m.needsUpdate = true; } w.sun.shadow.map = null; w.camInit = false; }
  function size(w, W, H, q, low) {                        // low: how many pixels to move the picture down, under a tall readout
    w.r.setPixelRatio(Math.min(devicePixelRatio || 1, q)); w.r.setSize(W, H, false); w.W = W; w.H = H; w.cam.aspect = W / H; w.cam.fov = W / H < .9 ? 62 : 50;
    if (low) w.cam.setViewOffset(W, H, 0, -low, W, H); else if (w.cam.view) w.cam.clearViewOffset(); w.cam.updateProjectionMatrix(); }
  window.World = { build, open, prepare, draw, size, revive };
})();
