/* How the athlete works at each station. Every movement says where the feet and hands are and when each joint starts, people.js solves the rest.
   Lengths are metres for a tall athlete and shrink with leg length. p, f and b run 0..1 through a repetition. Order of effort: legs, then trunk, then arms. */
(function () {
  'use strict';
  const { Pose, blend, ramp } = People, PI = Math.PI, clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  // Value at t on a list of [time, value], easing in and out of every key.
  const key = (t, ks) => { if (t <= ks[0][0]) return ks[0][1]; for (let i = 1; i < ks.length; i++) if (t < ks[i][0]) return blend(ks[i - 1][1], ks[i][1], ramp(ks[i - 1][0], ks[i][0], t)); return ks[ks.length - 1][1]; };
  // The same without stopping at each key, for paths a hand follows through the air.
  const path = (t, ks) => { const n = ks.length - 1; if (t <= ks[0][0]) return ks[0][1]; if (t >= ks[n][0]) return ks[n][1]; let i = 0; while (t > ks[i + 1][0]) i++; const [a, u] = ks[i], [b, v] = ks[i + 1], h = b - a, x = (t - a) / h, m = j => j === 0 || j === n ? 0 : (ks[j + 1][1] - ks[j - 1][1]) / (ks[j + 1][0] - ks[j - 1][0]), x2 = x * x, x3 = x2 * x; return (2 * x3 - 3 * x2 + 1) * u + (x3 - 2 * x2 + x) * h * m(i) + (3 * x2 - 2 * x3) * v + (x3 - x2) * h * m(i + 1); };
  const size = h => h.len.stand * h.k, two = (x, o) => ({ L: Object.assign({ x }, o), R: Object.assign({ x: -x }, o) });

  // Steps driven by distance, not by time: while a foot is down it moves back exactly as fast as the body moves on, so it cannot slide.
  // f: strides covered. len: metres a stride, D: share of it on the ground, front: where the foot lands, lift: how high it swings, off and land: heel up at the end, toes up at the start, still: 1 puts a lifted foot down.
  function treads(h, f, o) {
    const u = size(h), len = o.len * u, r = {}; for (const [S, sx, ph] of [['L', 1, f], ['R', -1, f + .5]]) {
      const w = ((ph % 1) + 1) % 1, D = o.D, a = o.front * u, b = a - len * D, dn = w < D, still = o.still || 0; let z, y = 0, p;
      if (dn) { const s = w / D; z = a - len * w; p = s < .2 ? -(o.land || 0) * (1 - s / .2) ** 2 : s < .5 ? 0 : o.off * ((s - .5) / .5) ** 1.6; }
      else { const s = (w - D) / (1 - D), m = -len * (1 - D), s2 = s * s, s3 = s2 * s; z = (2 * s3 - 3 * s2 + 1) * b + (s3 - 2 * s2 + s) * m + (3 * s2 - 2 * s3) * a + (s3 - s2) * m; y = o.lift * u * Math.sin(PI * Math.min(1, s * 1.08)) ** 2 * (1 - still); p = blend(o.off, -(o.land || 0), ramp(0, .8, s)) * (1 - still * .6); }
      r[S] = { x: sx * (o.wide || .1) * u, y, z, p, down: dn || still > .6 }; }
    return r;
  }
  // Where the line of the shoulders is for a trunk bent this far: [height, forward] in metres from the floor and the athlete.
  const chest = (h, py, pz, lean) => { const u = size(h), a = lean * .86; return [py * u + .455 * u * Math.cos(a), pz * u + .455 * u * Math.sin(a)]; };

  // Ski machine: tall with bent elbows, fold at the hips onto the handles, then straighten the arms past the legs. The way back runs the other way round.
  Pose.ski = (h, p, tired) => { const u = size(h), F = ramp(.02, .78, p), K = ramp(.15, .95, p), lean = blend(-.03, 1.02 + .08 * tired, F), y = path(p, [[0, 1.86], [.28, 1.5], [.6, 1], [1, .64]]) * u, z = path(p, [[0, .36], [.28, .58], [.6, .62], [1, .2]]) * u;
    return { kind: 'ski', py: blend(1.005, .9, K), z: blend(.03, -.17, F), lean, look: blend(-.12, .2, F), feet: two(.13 * u, { z: .1 * u, p: .22 * (1 - ramp(0, .3, p)), down: 1 }), hands: two(path(p, [[0, .15], [.6, .19], [1, .24]]) * u, { y, z, b: -.5 }) }; };
  // Rower: legs push while the arms stay long, the trunk swings open, then the handle comes to the lower ribs. Hands leave first on the way back.
  Pose.row = (h, p, tired) => { const u = size(h), G = ramp(0, .66, p), B = ramp(.34, .86, p), A = ramp(.6, 1, p), lean = blend(.52 + .06 * tired, -.34, B), pz = blend(.3, -.1, G), [, cz] = chest(h, .5, pz, lean);
    return { kind: 'row', py: .5 / h.len.stand / h.k, z: pz * u, lean, look: blend(.05, -.02, B), feet: two(.16, { at: 1, y: .235, z: .83, p: blend(-.5, -.72, G) }), hands: two(.12 * u, { y: blend(.8, .74, A) + .03 * Math.sin(PI * p), z: blend(cz + .52 * u, pz * u + .22 * u, A), b: -.55 }) }; };
  // Sled push: hips low, arms long, one foot always driving behind the body. f: strides the sled has covered, go: 0 stuck .. 1 moving, heavy: 0 .. 1.
  Pose.push = (h, f, go, heavy, tired) => { const s = Math.sin(4 * PI * f), c = Math.sin(2 * PI * f); return { kind: 'push', py: .83 - .03 * heavy - .012 * s, z: -.36 - .03 * heavy, lean: .98 + .13 * heavy + .035 * s + .05 * tired, twist: .1 * c, roll: .035 * c, side: -.03 * c, look: -.15 + .25 * tired, feet: treads(h, f, { len: PUSH, D: .64, front: -.12, lift: .11, off: .95, still: 1 - go }) }; };
  const PUSH = .92;
  // Sled pull: sit back against the rope, step backward on planted feet, haul hand over hand. f: strides stepped back, p: this haul, odd: which hand pulls.
  Pose.pull = (h, p, f, go, odd, tired) => { const u = size(h), B = Math.sin(PI * clamp(p, 0, 1)) ** 2, lean = blend(.2, -.16, B), near = [1.0 * u, .26 * u], dir = [-.16, .987], at = (d, up) => ({ y: near[0] + dir[0] * d + up, z: near[1] + dir[1] * d }), pull = at(blend(.5, .08, ramp(.05, 1, p)) * u, 0), swing = at(blend(.08, .5, ramp(0, .95, p)) * u, .1 * u * Math.sin(PI * clamp(p, 0, 1)));
    const a = Object.assign({ x: .05, b: -.5 }, odd ? swing : pull), b = Object.assign({ x: -.05, b: -.5 }, odd ? pull : swing);
    return { kind: 'pull', py: blend(.86, .8, B) - .02 * tired, z: blend(-.06, -.2, B), lean, twist: (odd ? -1 : 1) * blend(-.18, .18, ramp(0, 1, p)), look: .04, feet: treads(h, f, { len: PULL, D: .62, front: .32, lift: .07, off: .35, land: .1, wide: .15, still: 1 - go }), hands: { L: a, R: b } }; };
  const PULL = .74;

  // Burpee broad jump. p: down and up again while the player holds, f: the jump (-1 when not jumping), e: standing up after landing. The hands stay where they were put down until the feet are back under the body.
  const HAND = .44;
  Pose.burpee = (h, p, tired) => { const u = size(h), K = a => key(p, a), on = p > .1 && p < .9;
    return { kind: 'burpee', py: K([[0, 1], [.17, .47], [.25, .54], [.33, .44], [.48, .135], [.54, .135], [.7, .44], [.78, .6], [.88, .5]]), z: K([[0, 0], [.17, -.1], [.33, -.09], [.48, .015], [.54, .015], [.7, -.09], [.88, .06]]) * u, tip: K([[0, 0], [.17, .62], [.33, 1.28], [.48, 1.5], [.54, 1.5], [.7, 1.24], [.88, .5]]), lean: K([[0, .05], [.17, .62], [.33, .06], [.54, 0], [.7, .1], [.88, .72]]), look: -.15 + .15 * tired,
      feet: two(.13 * u, { z: K([[0, .1], [.17, .1], [.33, -.91], [.7, -.91], [.88, .3]]) * u, y: K([[0, 0], [.17, 0], [.25, .05], [.33, 0], [.7, 0], [.79, .1], [.88, 0]]) * u, p: K([[0, 0], [.17, .55], [.33, 1.15], [.7, 1.15], [.88, .4]]) }), sL: K([[0, .1], [.17, 1.5], [.88, 1.2], [1, .2]]), sR: K([[0, .1], [.17, 1.5], [.88, 1.2], [1, .2]]), hands: on ? two(.24 * u, { y: .055, z: HAND * u, flat: 1, b: .55 }) : null }; };
  // f 0..1 covers the push off and the flight. Height follows from the time in the air: 9.81 t² / 8.
  const OFF = .24; Pose.leap = (h, f, T, tired) => { const u = size(h), air = clamp((f - OFF) / (1 - OFF), 0, 1), up = ramp(0, OFF, f), t = T * (1 - OFF), top = 1.226 * t * t, y = 4 * top * air * (1 - air), tuck = Math.sin(PI * air);
    return { kind: 'burpee', py: key(f, [[0, .5], [OFF, .98], [.6, .96], [1, .8]]) + y / u, z: blend(blend(.06, .22, up), -.1, air) * u, lean: key(f, [[0, 1.1], [OFF, .3], [.6, .35], [1, .6]]), look: -.1, feet: two(.13 * u, { z: blend(.3, .12, ramp(0, 1, air)) * u + .1 * tuck * u, y: y + .09 * tuck * u, p: blend(.4, 1, up) * (1 - ramp(.1, .6, air)) - .12 * ramp(.6, 1, air), down: air <= 0 }), sL: key(f, [[0, -.5], [OFF + .05, 2.3], [1, .9]]), sR: key(f, [[0, -.5], [OFF + .05, 2.3], [1, .9]]), eL: .45, eR: .45 }; };
  Pose.land = (h, e, tired) => { const u = size(h); return { kind: 'burpee', py: key(e, [[0, .8], [.3, .7], [1, 1 - .02 * tired]]), z: key(e, [[0, -.1], [.3, -.14], [1, 0]]) * u, lean: key(e, [[0, .6], [.3, .8], [1, .08 + .15 * tired]]), feet: two(.13 * u, { z: blend(.12, .1, e) * u, p: 0, down: 1 }), sL: key(e, [[0, .9], [1, .1]]), sR: key(e, [[0, .9], [1, .1]]), eL: .35, eR: .35 }; };

  // Lunge: rise from the knee, bring the back foot through, step, sink until the knee touches. b: 0 knee just left the floor .. 1 the other knee is down. a, c: where the back and the front foot stand, n: where the back foot goes, all measured from the hips.
  const STEP = .84, hipsAt = b => ramp(.04, .82, b);
  Pose.lunge = (h, b, left, a, c, n, tall, tired) => { const u = size(h), sw = clamp((b - .1) / .52, 0, 1), s = ramp(0, 1, sw), low = tall ? key(b, [[0, 1], [.45, 1], [.88, .5]]) : key(b, [[0, .5], [.4, 1], [.5, 1], [.88, .5]]), air = sw > 0 && sw < 1;
    const go = { x: 0, z: blend(a, n, s), y: .13 * u * Math.sin(PI * sw) ** 2, p: blend(tall ? 0 : 1.02, -.12, ramp(0, .7, sw)) * (sw < 1 ? 1 : 1 - ramp(.62, .7, b)), down: !air }, stay = { z: c, y: 0, p: 1.02 * ramp(.56, .88, b), down: 1 }; go.x = (left ? 1 : -1) * .11 * u; stay.x = (left ? -1 : 1) * .11 * u;
    const lean = .1 + .1 * tired + .08 * Math.sin(PI * ramp(0, .45, b)) * (tall ? 0 : 1), roll = (left ? 1 : -1) * .05 * Math.sin(PI * sw), [cy, cz] = chest(h, low, 0, lean);
    return { kind: 'lunge', py: low, lean, roll, side: -roll, look: .03 + .15 * tired, feet: left ? { L: go, R: stay } : { R: go, L: stay }, hands: two(.27 * u, { y: cy + .1 * u, z: cz + .07 * u, b: -.9 }) }; };

  // Wall ball. d: depth of the squat while the ball is held. f: after the release, the drive (to OUT), the ball away, the catch. Returns where the ball is held too, as ball [height, forward].
  const OUT = .3, IN = .9;
  Pose.wall = (h, d, f, tired) => { const u = size(h); let deep, arm, e = 0, c = 0;
    if (f < 0) { deep = ramp(0, 1, d); arm = 0; } else { deep = f < OUT ? 1 - ramp(0, OUT * .92, f) : .16 * ramp(IN - .12, 1, f) ; arm = f < OUT ? ramp(OUT * .5, OUT * 1.05, f) : 1 - ramp(.45, IN, f); e = ramp(OUT * .55, OUT, f) * (1 - ramp(OUT, .5, f)); c = ramp(IN - .1, 1, f); }
    const py = blend(1, .47, deep), pz = -.19 * deep, lean = blend(.02, .6 + .1 * tired, deep) - .06 * arm, [cy, cz] = chest(h, py + .05 * e, pz, lean), by = cy + blend(-.02, .6, arm) * u, bz = cz + blend(.36, .24, arm) * u, x = .165;
    return { kind: 'wall', ball: [by, bz], py: py + .05 * e, z: pz * u, lean, look: -.3 - .1 * arm, feet: two(.19 * u, { z: .1 * u, p: .5 * e, down: 1 }), hands: two(x, { y: by - .06, z: bz - .05, b: -.75 }) }; };

  // Farmers carry: short, quick, flat steps, shoulders set, the bells hang and lag behind. f: strides covered, b: balance -1..1.
  const CARRY = 1.46; Pose.carry = (h, f, b, go, tired) => { const c = Math.sin(2 * PI * f), c2 = Math.cos(4 * PI * f), roll = b * -.2 + .03 * c; return { kind: 'carry', py: .955 - .01 * c2 - .01 * tired, lean: .09 + .1 * tired, twist: .07 * c, roll, side: -roll * .7, look: .1 * tired, out: .15, sL: -.03 + .05 * c, sR: -.03 - .05 * c, eL: .05, eR: .05, feet: treads(h, f, { len: CARRY, D: .56, front: .36, lift: .09, off: .85, land: .16, wide: .085, still: 1 - go }) }; };

  Object.assign(People, { PUSH, PULL, CARRY, STEP, OFF, OUT, IN, hipsAt, size, key });
})();
