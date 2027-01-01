/* Human athletes: geometry, skin and cloth shading, skeleton, and the poses for every movement.
   Angles are "forward" in radians from a neutral stance with arms and legs hanging straight. */
(function () {
  'use strict';
  const T = THREE, PI = Math.PI;
  const bytes = s => Uint8Array.from(atob(s), c => c.charCodeAt(0));
  const u16 = s => new Uint16Array(bytes(s).buffer), i8 = s => new Int8Array(bytes(s).buffer);
  const packs = {};

  const pics = [], ready = () => { unpack('female'); unpack('male'); return Promise.race([Promise.all(pics), new Promise(r => setTimeout(r, 4000))]); };      // skin and hair pictures, decoded before the first athlete is drawn
  function unpack(sex, low) {
    const key = sex + (low || 0); if (packs[key]) return packs[key];
    const base = packs[sex + 0] || (() => {
      const b = BODIES[sex], q = u16(b.pos), p = new Float32Array(q.length); for (let i = 0; i < q.length; i++) p[i] = q[i] * b.sc + b.lo[i % 3];
      const attr = {
        position: new T.BufferAttribute(p, 3), normal: new T.BufferAttribute(i8(b.nor), 3, true), uv: new T.BufferAttribute(u16(b.uv), 2, true),
        skinIndex: new T.BufferAttribute(bytes(b.ix), 4), skinWeight: new T.BufferAttribute(bytes(b.wt), 4, true), aux: new T.BufferAttribute(bytes(b.aux), 4, true)
      };
      const img = new Image(), atlas = new T.Texture(img); pics.push(new Promise(r => { img.onload = () => { atlas.needsUpdate = true; r(); }; img.onerror = r; })); img.src = b.atlas; atlas.anisotropy = 4;
      const inv = b.bones.map(o => new T.Matrix4().compose(new T.Vector3(...o.h), new T.Quaternion(...o.q), new T.Vector3(1, 1, 1)).invert());
      return { attr, atlas, inv, bones: b.bones, lod: b.lod, sole: b.sole };
    })();
    const g = new T.BufferGeometry(); for (const k in base.attr) g.setAttribute(k, base.attr[k]);
    g.setIndex(new T.BufferAttribute(u16(base.lod[low || 0]), 1)); g.boundingSphere = new T.Sphere(new T.Vector3(0, 1, 0), 1.7);
    return packs[key] = Object.assign({}, base, { g });
  }

  // One material for the whole athlete: the part number picks colour and roughness, the atlas adds skin, brows, lips and eyes.
  function material(atlas, c) {
    const m = new T.MeshStandardMaterial({ map: atlas, roughness: .6, metalness: 0, side: T.DoubleSide, envMapIntensity: .9 });
    const col = h => new T.Color(h), u = m.userData.u = { uSkin: { value: col(c.skin) }, uHair: { value: col(c.hair) }, uIris: { value: col(c.iris || 0x4a2f1c) }, uTrim: { value: col(c.trim) }, uFlush: { value: 0 }, uSweat: { value: 0 }, uCut: { value: 9 },
      uPal: { value: [col(c.skin), col(c.shirt), col(c.shorts), col(c.shoe), col(c.sole || 0xf2f2ee), col(c.hair), col(0xffffff), col(c.sock || 0xf0f0ee)] } };
    m.onBeforeCompile = s => {
      Object.assign(s.uniforms, u);
      s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec4 aux; varying vec4 vAux; varying vec3 vRest;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvAux = aux; vRest = position;');
      s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
        varying vec4 vAux; varying vec3 vRest; uniform vec3 uSkin, uHair, uIris, uTrim, uPal[8]; uniform float uFlush, uSweat, uCut; float gRough; float gAO; float gSkin;
        float h31(vec3 p){ p = fract(p*.3183099+.1); p *= 17.; return fract(p.x*p.y*p.z*(p.x+p.y+p.z)); }
        float n3(vec3 x){ vec3 i=floor(x), f=fract(x); f=f*f*(3.-2.*f); return mix(mix(mix(h31(i),h31(i+vec3(1,0,0)),f.x),mix(h31(i+vec3(0,1,0)),h31(i+vec3(1,1,0)),f.x),f.y),mix(mix(h31(i+vec3(0,0,1)),h31(i+vec3(1,0,1)),f.x),mix(h31(i+vec3(0,1,1)),h31(i+vec3(1,1,1)),f.x),f.y),f.z); }`)
      .replace('#include <map_fragment>', `
        if (vRest.y > uCut) discard; int part = int(vAux.x*255./32.+.5); vec3 t = texture2D(map, vMapUv).rgb; vec3 c; gAO = vAux.y; gSkin = 0.; gRough = .8;
        if (part == 0) { c = uSkin*(.55+.5*t.r); float r = clamp(t.g + uFlush*.32,0.,1.); c *= mix(vec3(1.), vec3(1.08,.62,.55), r*.75); c = mix(c, uHair*.75, t.b*.92); gRough = mix(.56,.3,uSweat*(.5+.5*n3(vRest*38.))); gSkin = 1.-t.b; }
        else if (part == 6) { c = mix(vec3(t.r)*vec3(1.,.97-.25*t.g,.95-.3*t.g), uIris*(t.r*2.2), t.b); gRough = .08; gAO = .35+.65*gAO; }
        else if (part == 5) { float s = n3(vec3(vRest.x*420., vRest.y*70., vRest.z*130.)), s2 = n3(vRest*vec3(90.,30.,60.)); if (vAux.z < .55*s*s2 + .25*s) discard; c = uHair*(.35+.7*s+.5*s2); gRough = .62+.25*s; }
        else { c = uPal[part]; if (part == 3) c = mix(c, uTrim, smoothstep(.35,.65,vAux.z)); else if (part <= 2) { float d = abs(vRest.z-.018), e = fwidth(d)+.0008, side = (part == 2 ? step(.1, abs(vRest.x)) : smoothstep(.3,.45,vAux.z))*(1.-smoothstep(.026-e,.026+e,d)), b = fwidth(vAux.w)+.02, hem = smoothstep(.62-b,.62+b,vAux.w); c = mix(c, uTrim, max(side, hem)); c *= 1.-.22*smoothstep(.06,.0,abs(vAux.w-.56)); } float w = n3(vRest*vec3(900.,900.,900.)); float big = n3(vRest*vec3(26.,11.,26.)); c *= .88+.12*w; c *= .9+.18*big; if (part <= 2) c *= mix(1., .72, uSweat*smoothstep(.45,.75,n3(vRest*vec3(9.,6.,9.))+ .25)); gRough = part <= 2 ? .82 : part == 4 ? .7 : part == 3 ? .6 : .92; }
        c *= mix(vec3(gSkin > .5 ? .42 : .3, .26, .24), vec3(1.), smoothstep(.0,.95,gAO));
        diffuseColor.rgb = c;`)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = gRough;')
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
        if (part == 1 || part == 2) { float e = .004; vec3 p = vRest*vec3(20.,9.,20.); float a0 = n3(p); vec3 gr = vec3(n3(p+vec3(e*20.,0,0))-a0, n3(p+vec3(0,e*9.,0))-a0, n3(p+vec3(0,0,e*20.))-a0)/e; vec3 dpx = dFdx(-vViewPosition), dpy = dFdy(-vViewPosition); float hx = dot(gr, dFdx(vRest)), hy = dot(gr, dFdy(vRest)); vec3 r1 = cross(dpy, normal), r2 = cross(normal, dpx); float det = dot(dpx, r1); normal = normalize(abs(det)*normal - .0085*sign(det)*(hx*r1 + hy*r2)); }`)
      .replace('#include <lights_fragment_end>', `#include <lights_fragment_end>
        reflectedLight.indirectDiffuse *= .35+.65*gAO; reflectedLight.indirectSpecular *= gAO;
        if (gSkin > .1) { float f = pow(1.-max(dot(normal, normalize(vViewPosition)),0.),3.); reflectedLight.directDiffuse += diffuseColor.rgb*vec3(.5,.14,.08)*f*.35; }`);
    };
    m.customProgramCacheKey = () => 'athlete'; return m;
  }

  let born = 5;
  function human(sex, colors, o) {
    o = o || {}; const pk = unpack(sex, o.low), mat = material(pk.atlas, colors), root = new T.Group();
    const bones = pk.bones.map(b => { const n = new T.Bone(); n.name = b.n; n.position.set(...b.o); return n; }); pk.bones.forEach((b, i) => { if (b.p >= 0) bones[b.p].add(bones[i]); });
    const mesh = new T.SkinnedMesh(pk.g, mat); mesh.add(bones[0]); mesh.bind(new T.Skeleton(bones, pk.inv), new T.Matrix4()); mesh.castShadow = !!o.shadow; mesh.receiveShadow = !!o.shadow; mesh.frustumCulled = true; root.add(mesh);
    const B = {}; pk.bones.forEach((b, i) => { B[b.n] = bones[i]; });
    const hipY = B.pelvis.position.y, len = { hip: -B.thigh_l.position.y, thigh: -B.calf_l.position.y, calf: -B.foot_l.position.y }; len.ankle = hipY - len.hip - len.thigh - len.calf + pk.sole; len.stand = hipY + pk.sole;
    const h = { sex, neck: pk.bones.find(b => b.n === 'neck_01').h[1] + .015, root, mesh, mat, B, len, p: {}, u: mat.userData.u, f: 0, way: (born++ * 7 % 11) / 5 - 1 };
    const k = colors.scale || 1; mesh.scale.setScalar(k); h.k = k;
    if (o.blob !== false) { h.blob = new T.Mesh(blobG(), blobM()); h.blob.position.y = .022; root.add(h.blob); }
    return h;
  }
  let bg, bm; const blobG = () => { if (!bg) { bg = new T.PlaneGeometry(1.25, 1.25); bg.rotateX(-PI / 2); } return bg; };
  const blobM = () => { if (!bm) { const c = document.createElement('canvas'); c.width = c.height = 64; const x = c.getContext('2d'), g = x.createRadialGradient(32, 32, 2, 32, 32, 32); g.addColorStop(0, 'rgba(0,0,0,.62)'); g.addColorStop(.45, 'rgba(0,0,0,.28)'); g.addColorStop(1, 'rgba(0,0,0,0)'); x.fillStyle = g; x.fillRect(0, 0, 64, 64); bm = new T.MeshBasicMaterial({ map: new T.CanvasTexture(c), transparent: true, depthWrite: false }); } return bm; };
  function recolor(h, c) { const u = h.u; u.uSkin.value.set(c.skin); u.uHair.value.set(c.hair); u.uTrim.value.set(c.trim); [c.skin, c.shirt, c.shorts, c.shoe, c.sole || 0xf2f2ee, c.hair, 0xffffff, c.sock || 0xf0f0ee].forEach((v, i) => u.uPal.value[i].set(v)); }

  // ---------- running and walking ----------
  const blend = (a, b, t) => a + (b - a) * t, ramp = (a, b, x) => { x = Math.min(1, Math.max(0, (x - a) / (b - a))); return x * x * (3 - 2 * x); }, DEG = PI / 180;
  // How the stride changes with speed: r 0 easy jog .. 1 flat out, D the share of a stride each foot spends on the ground, reach how far it travels under the body meanwhile.
  function gaitOf(v) {
    v = Math.max(.5, v); const c = Sim.cadence(v), walk = 1 - ramp(1.7, 2.5, v), r = ramp(2.4, 8.5, v), D = blend(Math.min(.86, .56 + .06 * v) * c / v, .61, walk); return { v, c, walk, r, D, reach: D * v / c };
  }
  // Cubic through [time, value] keys, with given slopes at both ends so the swing leaves and meets the ground smoothly.
  function curve(keys, m0, m1, u) {
    let i = 0; while (i < keys.length - 2 && u > keys[i + 1][0]) i++; const [t0, a] = keys[i], [t1, b] = keys[i + 1], h = t1 - t0, x = (u - t0) / h, sl = k => k === 0 ? m0 : k === keys.length - 1 ? m1 : (keys[k + 1][1] - keys[k - 1][1]) / (keys[k + 1][0] - keys[k - 1][0]), x2 = x * x, x3 = x2 * x;
    return (2 * x3 - 3 * x2 + 1) * a + (x3 - 2 * x2 + x) * h * sl(i) + (3 * x2 - 2 * x3) * b + (x3 - x2) * h * sl(i + 1);
  }
  const E1 = new T.Euler(), Q1 = new T.Quaternion(), V1 = new T.Vector3();
  function stride(h, p) {                                  // planted leg: solved from the foot on the ground. Swinging leg: joint curves that start and end on that solution.
    const { f, G, tired } = p.gait, { v, c, walk, r, D, reach } = G, L1 = h.len.thigh, L2 = h.len.calf, L = L1 + L2, S = L / .905, ank = h.len.ankle, by = h.B.ball_l.position.y, bz = h.B.ball_l.position.z, heel = -.055 * S;
    const f0 = -DEG * blend(8 - 6 * r, 15, walk), f1 = DEG * blend(56 + 8 * r, 50, walk), z0 = S * blend(.185 + .035 * r, .27, walk) + bz, travel = reach / h.k;
    const pitch = s => s < .2 ? f0 * (1 - s / .2) ** 2 : s < .46 ? 0 : f1 * ((s - .46) / .54) ** 1.75;
    const ankle = s => { const a = pitch(s), C = Math.cos(a), N = Math.sin(a), zb = z0 - travel * s; return a >= 0 ? [ank + by - (by * C - bz * N), zb - (by * N + bz * C)] : [ank * C + heel * N, zb - bz + heel + ank * N - heel * C]; };
    E1.set(p.lean * .22, p.twist * -.35, p.roll); Q1.setFromEuler(E1); const joint = s => V1.set(s * h.B.thigh_l.position.x, h.B.thigh_l.position.y, h.B.thigh_l.position.z).applyQuaternion(Q1);
    // hips: sink while a foot is down, fly in between
    const a0 = ankle(0), fz = joint(0).z, ext = blend(.984 + .003 * r, .994, walk) * L, base = a0[0] + Math.sqrt(ext * ext - (a0[1] - fz) ** 2) - joint(0).y, g = (((f * 2) % 1) + 1) % 1, ds = Math.min(.92, 2 * D), tf = Math.max(0, .5 - D) / c, rise = Math.min(.05, 1.226 * tf * tf) * (1 - .35 * tired), dip = Math.min(.05, Math.max(.024, 4 * rise * ds / (PI * (1 - ds)))) + .012 * tired;
    p.y = base + blend(g < ds ? -dip * Math.sin(PI * g / ds) : 4 * rise * (g - ds) * (1 - g) / (1 - ds) ** 2, -.004 - .016 * Math.cos(2 * PI * (g - (D - .5))), walk);
    const hip = p.y;
    for (const [K, sx, ph] of [['L', 1, f], ['R', -1, f + .5]]) {
      const w = ((ph % 1) + 1) % 1, j = joint(sx), hy = hip + j.y, hz = j.z;
      const leg = (s, y) => { const a = ankle(s), dy = y - a[0], dz = a[1] - hz, d0 = Math.hypot(dy, dz) / L, d = L * (d0 < .965 ? d0 : .965 + .034 * (1 - Math.exp((.965 - d0) / .034))),      // the knee never quite locks
           k = PI - Math.acos(Math.max(-1, Math.min(1, (L1 * L1 + L2 * L2 - d * d) / (2 * L1 * L2)))), t = Math.atan2(dz, dy) + Math.acos(Math.max(-1, Math.min(1, (L1 * L1 + d * d - L2 * L2) / (2 * L1 * d)))); return [t, k, pitch(s)]; };
      let o; if (w < D) { o = leg(w / D, hy); p['t' + K] = 1; }
      else {
        const u = (w - D) / (1 - D), y1 = base + j.y, off = leg(1, y1), of2 = leg(.97, y1), on = leg(0, y1), on2 = leg(.03, y1), q = (1 - D) / D / .03, lift = 1 - .22 * tired, m = (a, b, w) => blend(blend(a, b, r), w, walk) * DEG, pf = o => o[2] - o[1] + o[0];
        const th = curve([[0, off[0]], [.12, Math.min(off[0], off[0] * .6 + m(-25, -30, -14) * .4) - .02], [.32, m(-2, 6, 2) * lift], [.52, m(24, 42, 20) * lift], [.7, m(37, 62, 30) * lift], [.86, m(35, 50, 29) * lift], [1, on[0]]], (off[0] - of2[0]) * q, (on2[0] - on[0]) * q, u);
        const kn = curve([[0, off[1]], [.14, Math.max(off[1], m(44, 50, 40))], [.32, m(88, 108, 62) * lift], [.45, m(98, 122, 60) * lift], [.62, m(80, 98, 38) * lift], [.8, m(38, 46, 12)], [.93, m(16, 18, 5)], [1, on[1]]], (off[1] - of2[1]) * q, (on2[1] - on[1]) * q, u);
        const an = curve([[0, pf(off)], [.16, m(24, 28, 10)], [.42, m(10, 10, 0)], [.72, m(-3, -4, -4)], [.9, m(-3, -2, -3)], [1, pf(on)]], 0, 0, u); o = [th, kn, kn - th + an]; p['t' + K] = Math.max(0, 1 - u * 6);
      }
      p['h' + K] = o[0]; p['k' + K] = Math.max(.01, o[1]); p['f' + K] = o[2];
    }
  }

  // Feet that are given a place: each one is { x, y, z, p } in metres from the athlete, the ball of the foot and how far the heel is up (p below 0: toes up). at: 1 means the ankle instead of the ball.
  // The hips come down until every foot marked down can be reached, then hip and knee are solved so the foot is exactly there.
  const ROOT = ['L', 'R'];
  function plant(h, p, feet) {
    const k = h.k, L1 = h.len.thigh, L2 = h.len.calf, L = L1 + L2, b = h.B.ball_l.position, full = L * .992; E1.set(p.tip + p.lean * .22, p.twist * -.35, p.roll); Q1.setFromEuler(E1);
    const goal = ROOT.map((S, i) => { const f = feet[S], sx = i ? -1 : 1, C = Math.cos(f.p || 0), N = Math.sin(f.p || 0), y = (f.y || 0) / k, z = f.z / k, a = f.at ? [y, z] : [h.len.ankle + b.y - (b.y * C - b.z * N) + y + Math.max(0, -N) * .19, z - (b.y * N + b.z * C)], j = V1.set(sx * h.B.thigh_l.position.x, h.B.thigh_l.position.y, h.B.thigh_l.position.z).applyQuaternion(Q1); return { f, y: a[0], dx: f.x / k - p.x - j.x, dz: a[1] - p.z - j.z, jy: j.y }; });
    for (const g of goal) if (g.f.down) { const r = full * full - g.dx * g.dx - g.dz * g.dz; p.y = Math.min(p.y, g.y - g.jy + Math.sqrt(Math.max(.01, r))); }
    ROOT.forEach((S, i) => { const g = goal[i], dy = g.y - p.y - g.jy, d = Math.min(L * .999, Math.hypot(g.dx, dy, g.dz)), kn = PI - Math.acos(Math.max(-1, Math.min(1, (L1 * L1 + L2 * L2 - d * d) / (2 * L1 * L2)))), down = L1 + L2 * Math.cos(kn), side = Math.asin(Math.max(-.9, Math.min(.9, g.dx / down)));
      p['h' + S] = Math.atan2(g.dz, -dy) + Math.atan2(L2 * Math.sin(kn), down * Math.cos(side)); p['k' + S] = kn; p['f' + S] = g.f.p || 0; p['d' + S] = side; p['t' + S] = 1; });
  }

  // ---------- posing ----------
  const REST = { lean: 0, twist: 0, side: 0, look: 0, hL: 0, hR: 0, kL: .04, kR: .04, fL: null, fR: null, aL: 0, aR: 0, sL: .04, sR: .04, eL: .22, eR: .22, out: .1, oL: 0, oR: 0, wL: 0, wR: 0, tip: 0, y: null, lift: 0, z: 0, x: 0, roll: 0, spread: .02, inn: .12, nL: 0, nR: 0, tL: .55, tR: .55, dL: 0, dR: 0 };
  function pose(h, p, ease) {
    p = Object.assign({}, REST, p); const { hip, thigh, calf, ankle } = h.len, gait = p.gait, feet = p.feet, hands = p.hands, kind = p.kind || (gait ? 'run' : ''), q = h.p; delete p.gait; delete p.feet; delete p.hands; delete p.kind;
    if (kind !== h.kind) { h.kind = kind; h.w = 0; }                  // another movement: fade into it
    if (feet) { p.y = (p.py === undefined ? 1 : p.py) * h.len.stand; delete p.py; const e = ease === undefined ? 1 : 1 - (1 - ease) ** 2; if (e < 1 && h.w > 0) for (const c of ['y', 'x', 'z', 'tip', 'lean', 'twist', 'roll', 'side', 'look']) p[c] = q[c] + (p[c] - q[c]) * e; plant(h, p, feet); h.w = Math.min(1, h.w + (ease === undefined ? 1 : ease * .6)); ease = ease === undefined ? 1 : Math.max(ease, h.w); }      // the trunk may lag a little, the feet may not
    if (gait) { p.eL += h.way * .16; p.eR += h.way * .16; p.lean += h.way * .025; p.twist *= 1 + .3 * h.way; p.out += .04 * h.way; p.gait = gait;      // everyone carries their arms a little differently
      stride(h, p); delete p.gait; h.w = Math.min(1, (h.w || 0) + (ease === undefined ? 1 : ease * .45)); ease = Math.max(ease === undefined ? 1 : ease, h.w); } else if (!feet) h.w = 0;      // fade into the stride, then follow it exactly
    for (const s of ['L', 'R']) if (p['f' + s] === null) p['f' + s] = 0;
    if (p.y === null) { const ct = Math.cos(p.tip), ex = (a, k, f) => hip * ct + thigh * Math.cos(a - p.tip) + calf * Math.cos(a - p.tip - k) + ankle * Math.cos(f) + Math.max(0, Math.sin(-f)) * .13 + Math.max(0, Math.sin(f)) * .05; p.y = Math.max(ex(p.hL, p.kL, p.fL), ex(p.hR, p.kR, p.fR)); }
    ease = ease === undefined ? 1 : ease; for (const k in p) q[k] = q[k] === undefined || ease >= 1 ? p[k] : q[k] + (p[k] - q[k]) * ease;
    const B = h.B, R = (b, x, y, z) => B[b].rotation.set(x, y || 0, z || 0);
    B.pelvis.position.set(q.x, q.y + q.lift, q.z); R('pelvis', q.tip + q.lean * .22, q.twist * -.35, q.roll);
    R('spine_01', q.lean * .3, q.twist * .3, q.side * .3); R('spine_02', q.lean * .26 - (h.air || 0), q.twist * .35, q.side * .35); R('spine_03', q.lean * .22, q.twist * .4, q.side * .35);
    const back = -(q.lean + q.tip) * .5 + q.look; R('neck_01', back * .45, -q.twist * .35, -q.side * .4 - q.roll * .5); R('head', back * .55, -q.twist * .3, -q.side * .3 - q.roll * .4);
    const pel = q.lean * .22;
    for (const [s, S, sx] of [['_l', 'L', 1], ['_r', 'R', -1]]) {
      const a = q['h' + S], k = q['k' + S], f = q['f' + S];
      if (gait || feet) { const P = B.pelvis.quaternion, t = B['thigh' + s]; t.quaternion.setFromEuler(E1.set(-a, 0, feet ? q['d' + S] : sx * q.spread)).premultiply(Q1.copy(P).invert()); } else R('thigh' + s, -a - pel, 0, sx * q.spread); R('calf' + s, k); R('foot' + s, f + a - k - (feet ? 0 : q.tip), 0, feet ? -q['d' + S] : -sx * q.spread); R('ball' + s, -Math.min(1.1, Math.max(0, f)) * q['t' + S]);
      const sh = q['s' + S], up = Math.max(0, sh - 1.2);
      R('clavicle' + s, 0, sx * Math.min(.25, Math.max(0, sh) * .12), sx * (up * .28 + .02)); B['upperarm' + s].rotation.set(-sh, -sx * (q.inn + q['n' + S]), sx * (q.out + q['o' + S] + up * .3), 'XZY'); R('lowerarm' + s, -q['e' + S], 0, 0); R('hand' + s, -q['w' + S], 0, 0);
    }
    hold(h, hands, ease);
  }
  // Hands that are given a place: { x, y, z } in metres from the athlete. flat: the palm lies on the floor. They take hold and let go over a few frames, so an arm never jumps.
  function hold(h, hands, ease) {
    h.hw = h.hw || { L: 0, R: 0 }; h.ht = h.ht || {}; let any = false; for (const S of ROOT) { const t = hands && hands[S], e = ease >= 1 && !h.hs ? 1 : Math.min(1, .28); h.hw[S] += ((t ? 1 : 0) - h.hw[S]) * e; if (h.hw[S] < .02 && !t) h.hw[S] = 0; if (t) h.ht[S] = t; any = any || h.hw[S] > 0; } h.hs = 1;
    if (!any) return; h.root.updateMatrixWorld(true); for (const S of ROOT) if (h.hw[S] > 0) { const t = h.ht[S]; reach(h, S === 'L' ? 'l' : 'r', h.root.localToWorld(V2.set(t.x, t.y, t.z)), t.b, h.hw[S] > .985 ? 1 : h.hw[S], t.flat); }
  }
  // Put a hand on something: turn the shoulder and elbow so the palm lands on a point in the hall.
  const A1 = new T.Vector3(), A2 = new T.Vector3(), A3 = new T.Vector3(), Q2 = new T.Quaternion(), DOWN = new T.Vector3(0, -1, 0);
  const V2 = new T.Vector3(), Q3 = new T.Quaternion(), Q4 = new T.Quaternion();
  function reach(h, s, target, bend, part, flat) {       // part: 0 leaves the arm where it is, 1 puts it on the point
    h.root.updateMatrixWorld(true); const u = h.B['upperarm_' + s], l = h.B['lowerarm_' + s], k = h.k, L1 = -l.position.y * k, L2 = (-h.B['hand_' + s].position.y + (flat ? 0 : .08)) * k, w0 = part < 1 && [u.quaternion.clone(), l.quaternion.clone()], S0 = u.getWorldPosition(A1), to = A2.copy(target).sub(S0), d = Math.min(to.length(), (L1 + L2) * .995), dir = to.normalize();
    const side = A3.set(s === 'l' ? .45 : -.45, bend === undefined ? -1 : bend, -.35).applyQuaternion(h.root.quaternion); side.addScaledVector(dir, -side.dot(dir)).normalize(); const c = Math.min(1, Math.max(-1, (L1 * L1 + d * d - L2 * L2) / (2 * L1 * d))), up = dir.clone().multiplyScalar(c).addScaledVector(side, Math.sqrt(1 - c * c)), elbow = S0.clone().addScaledVector(up, L1), fore = S0.clone().addScaledVector(dir, d).sub(elbow).normalize();
    const turn = (b, v) => { const w = b.getWorldQuaternion(new T.Quaternion()), now = DOWN.clone().applyQuaternion(w); w.premultiply(Q2.setFromUnitVectors(now, v)); b.quaternion.copy(b.parent.getWorldQuaternion(new T.Quaternion()).invert().multiply(w)); b.updateMatrixWorld(true); };
    turn(u, up); turn(l, fore); const hd = h.B['hand_' + s]; hd.rotation.set(0, 0, 0); if (flat) { hd.updateMatrixWorld(true); turn(hd, side.set(0, -.12, 1).normalize().applyQuaternion(h.root.quaternion)); }
    if (w0) { u.quaternion.copy(Q3.copy(w0[0]).slerp(Q4.copy(u.quaternion), part)); l.quaternion.copy(Q3.copy(w0[1]).slerp(Q4.copy(l.quaternion), part)); } u.updateMatrixWorld(true);
  }
  const mix = (a, b, t) => { const o = {}; for (const k of new Set([...Object.keys(a), ...Object.keys(b)])) { const x = a[k] ?? REST[k] ?? 0, y = b[k] ?? REST[k] ?? 0; o[k] = x === null || y === null ? (t < .5 ? x : y) : x + (y - x) * t; } return o; };

  const Pose = {
    stand: t => ({ sL: .02, sR: .02, lean: .02 + .014 * Math.sin(t * 2), spread: -.01, out: .14 }),
    tired: t => { const b = .04 * Math.sin(t * 6); return { lean: .95 + b, hL: .42, hR: .42, kL: .5, kR: .5, sL: 1.32, sR: 1.32, eL: .22, eR: .22, spread: .1, out: .16, look: .1 }; },
    // f: stride phase in turns (0 = left foot lands), v: speed over the ground in m/s, tired 0..1. The legs are solved in pose(), from the planted foot up.
    run: (f, v, tired) => {
      tired = tired || 0; const G = gaitOf(v); G.D *= 1 + .07 * tired * (1 - G.walk); G.reach = G.D * v / G.c; const { r, walk, D } = G, c = x => Math.cos(2 * PI * (f - x)), arm = D + .06, mid = c(D / 2), A = blend(.46 + .34 * r, .34, walk) * (1 - .2 * tired), e = blend(1.66, .75, walk) - tired * .22, eA = blend(.14 + .26 * r, .12, walk), roll = (.045 + .05 * tired) * mid;
      return { gait: { f, G, tired }, sL: blend(-.3, -.04, walk) + A * c(arm), sR: blend(-.3, -.04, walk) - A * c(arm), eL: e + eA * c(arm), eR: e - eA * c(arm), nL: .22 * c(arm), nR: -.22 * c(arm), inn: .3, out: .13 + .06 * tired, oL: -.07 * c(arm), oR: .07 * c(arm),
        lean: blend(.09 + .06 * r, .05, walk) + .07 * tired, twist: -(.17 + .1 * r) * (1 - .3 * walk) * c(arm), roll, side: -roll * .85 + .035 * tired * mid, x: .013 * mid, spread: -.05, look: .16 * tired + .02 * Math.cos(4 * PI * f) };
    },
    cheer: t => ({ sL: 2.65 + .16 * Math.sin(t * 7), sR: 2.65 - .16 * Math.sin(t * 7), eL: .35, eR: .35, out: .28, lift: .05 * Math.abs(Math.sin(t * 5)), look: -.15, spread: .08 }),
    clap: t => ({ sL: 1.15, sR: 1.15, eL: 1.35, eR: 1.35, inn: .55, out: .0 + .22 * Math.abs(Math.sin(t * 8)), spread: .07 }),
    tag: t => ({ sR: 1.75, eR: .15, sL: .1, eL: .5, lean: .12, hL: .3, hR: -.1, kL: .3, kR: .2, spread: .05 }),
    flag: t => ({ sR: 2.2, eR: .7, sL: 2.5 + .1 * Math.sin(t * 5), eL: .4, out: .22, spread: .08, look: -.12 })
  };
  window.People = { ready, human, recolor, pose, Pose, mix, unpack, gaitOf, reach, blend, ramp };
})();
