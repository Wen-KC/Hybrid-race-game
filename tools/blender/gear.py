"""The equipment, modelled in Blender and written to site/play/gear.js. Needs Blender as a Python module (pip install bpy): python gear.py <out>
Each model stands at the origin in metres, y up, athlete side toward +z. Every part has a surface (see SURF in world.js) and a colour; the shade where parts meet is baked into the vertex colours."""
import bpy, bmesh, sys, json, base64, math
import numpy as np
from mathutils import Vector, Matrix, noise
from mathutils.bvhtree import BVHTree

PI = math.pi; RED, BLUE, INK = 0xc4452d, 0x1f46c8, 0x1c1d22
lin = lambda h: [(c / 12.92 if c <= .04045 else ((c + .055) / 1.055) ** 2.4) for c in ((h >> 16 & 255) / 255, (h >> 8 & 255) / 255, (h & 255) / 255)]

class Model:
    def __init__(s): s.parts = []
    def add(s, mat, color, bm, angle=35, mods=()):
        me = bpy.data.meshes.new('p'); bmesh.ops.recalc_face_normals(bm, faces=bm.faces[:]); bm.to_mesh(me); bm.free(); ob = bpy.data.objects.new('p', me); bpy.context.collection.objects.link(ob)
        for kind, o in mods: m = ob.modifiers.new(kind, kind); [setattr(m, k, v) for k, v in o.items()]
        if mods: new = bpy.data.meshes.new_from_object(ob.evaluated_get(bpy.context.evaluated_depsgraph_get())); ob.data = new; me = new
        for p in me.polygons: p.use_smooth = True
        me.set_sharp_from_angle(angle=math.radians(angle)); s.parts.append((mat, lin(color), me)); bpy.data.objects.remove(ob); return s
    def box(s, mat, w, h, d, c, x=0, y=0, z=0, rx=0, ry=0, rz=0, r=.008, seg=2, taper=1):
        bm = bmesh.new(); bmesh.ops.create_cube(bm, size=1)
        for v in bm.verts: k = taper if v.co.y > 0 else 1; v.co = Vector((v.co.x * w * k, v.co.y * h, v.co.z * d * k))
        if r: bmesh.ops.bevel(bm, geom=bm.edges[:], offset=min(r, w * .45, h * .45, d * .45), segments=seg, profile=.5, affect='EDGES')
        bm.transform(Matrix.Translation((x, y, z)) @ Matrix.Rotation(rz, 4, 'Z') @ Matrix.Rotation(ry, 4, 'Y') @ Matrix.Rotation(rx, 4, 'X')); return s.add(mat, c, bm, 50)
    def turn(s, mat, c, prof, x=0, y=0, z=0, axis='Y', seg=24, angle=35):      # a profile of (radius, height) turned round an axis
        bm = bmesh.new(); rings = [[bm.verts.new((r * math.cos(2 * PI * i / seg), h, r * math.sin(2 * PI * i / seg))) for i in range(seg)] if r > 1e-6 else [bm.verts.new((0, h, 0))] for r, h in prof]
        for A, B in zip(rings, rings[1:]):
            for i in range(seg):
                j = (i + 1) % seg
                q = [A[i], A[j], B[j], B[i]] if len(A) > 1 and len(B) > 1 else [A[0], B[j], B[i]] if len(B) > 1 else [A[i], A[j], B[0]] if len(A) > 1 else None
                if q: bm.faces.new(q)
        M = Matrix.Translation((x, y, z)); bm.transform(M @ (Matrix.Rotation(PI / 2, 4, 'X') if axis == 'Z' else Matrix.Rotation(-PI / 2, 4, 'Z') if axis == 'X' else Matrix())); return s.add(mat, c, bm, angle)
    def pipe(s, mat, c, pts, r, seg=10, steps=0, caps=True):                   # a tube along points; r may change along it
        P = [Vector(p) for p in pts]; R = list(r) if hasattr(r, '__len__') else [r] * len(P)
        if steps:                                                             # rounded through the points
            Q, S = [], []
            for i in range(len(P) - 1):
                a, b, e, f = P[max(0, i - 1)], P[i], P[i + 1], P[min(len(P) - 1, i + 2)]
                for k in range(steps): t = k / steps; Q.append(.5 * (2 * b + (e - a) * t + (2 * a - 5 * b + 4 * e - f) * t * t + (3 * b - a - 3 * e + f) * t ** 3)); S.append(R[i] + (R[i + 1] - R[i]) * t)
            P, R = Q + [P[-1]], S + [R[-1]]
        bm = bmesh.new(); rings = []; u = None
        for i, p in enumerate(P):
            d = (P[min(i + 1, len(P) - 1)] - P[max(i - 1, 0)]).normalized(); u = (u - d * u.dot(d)).normalized() if u else d.orthogonal().normalized(); v = d.cross(u); rings.append([bm.verts.new(p + (u * math.cos(2 * PI * k / seg) + v * math.sin(2 * PI * k / seg)) * R[i]) for k in range(seg)])
        for A, B in zip(rings, rings[1:]): [bm.faces.new((A[k], A[(k + 1) % seg], B[(k + 1) % seg], B[k])) for k in range(seg)]
        if caps: bm.faces.new(rings[0][::-1]); bm.faces.new(rings[-1])
        return s.add(mat, c, bm, 50)
    def out(s, floor=None, rays=40, reach=.35):
        rng = np.random.default_rng(3); tri = []; off = 0; V = []
        for _, _, me in s.parts:
            me.calc_loop_triangles(); V += [v.co.copy() for v in me.vertices]; tri += [[a + off for a in t.vertices] for t in me.loop_triangles]; off += len(me.vertices)
        if floor is not None: V += [Vector((x, floor, z)) for x, z in ((-9, -9), (9, -9), (9, 9), (-9, 9))]; tri += [[off, off + 2, off + 1], [off, off + 3, off + 2]]
        bvh = BVHTree.FromPolygons(V, tri); D = rng.normal(size=(rays, 3)); D /= np.linalg.norm(D, axis=1, keepdims=True); res = {}
        for mat, col, me in s.parts:
            o = res.setdefault(mat, dict(at={}, p=[], n=[], c=[], i=[])); cn = me.corner_normals; seen = {}
            for t in me.loop_triangles:
                for vi, li in zip(t.vertices, t.loops):
                    n = Vector(cn[li].vector); key = (vi, *(round(c * 24) for c in n))
                    if key not in seen:
                        p = me.vertices[vi].co; hit = 0
                        for d in D:
                            w = Vector(d) + n * 1.02
                            if w.length < 1e-3: continue
                            h = bvh.ray_cast(p + n * .004, w.normalized(), reach)
                            if h[0] is not None: hit += 1 - h[3] / reach
                        ao = max(.28, 1 - 1.0 * hit / rays); seen[key] = len(o['p']); o['p'].append(p[:]); o['n'].append(n[:]); o['c'].append([c * ao for c in col])
                    o['i'].append(seen[key])
        b = lambda a: base64.b64encode(a.tobytes()).decode(); r = {}
        for mat, o in res.items():
            P = np.array(o['p']); lo = P.min(0); sc = float((P - lo).max() / 65535); assert len(P) < 65536
            r[mat] = dict(lo=[round(float(v), 5) for v in lo], sc=sc, pos=b(np.round((P - lo) / sc).clip(0, 65535).astype('<u2')), nor=b(np.round(np.array(o['n']) * 127).astype('i1')), col=b(np.round(np.sqrt(np.clip(o['c'], 0, 1)) * 255).astype('u1')), ix=b(np.array(o['i'], '<u2')))
        s.size = sum(len(o['i']) // 3 for o in res.values()); return r

def drum(k, c, face, x, y, z, R, w, axis):                                     # fan housing: rounded shell, a ring, slats over a dark grille on both sides
    k.turn('plastic', c, [(R * .9, -w / 2), (R * .97, -w / 2 + .008), (R, -w / 2 + .03), (R, w / 2 - .03), (R * .97, w / 2 - .008), (R * .9, w / 2)], x, y, z, axis, 36, 60)
    for e in (-1, 1):
        h = e * (w / 2 - .012); k.turn('matte', 0x08090b, [(R * .92, h), (0, h)], x, y, z, axis, 36); k.turn('plastic', c, [(R * .3, h), (R * .29, e * w / 2), (R * .2, e * (w / 2 + .008)), (0, e * (w / 2 + .01))], x, y, z, axis, 24, 40)
        for i in range(24):
            a = 2 * PI * i / 24; L = R * .62; m = R * .6; q = e * (w / 2 - .005)
            if axis == 'X': k.box('plastic', .01, .011, L, c, x + q, y + m * math.sin(a), z + m * math.cos(a), rx=-a + .35, r=0)
            else: k.box('plastic', L, .011, .01, c, x + m * math.cos(a), y + m * math.sin(a), z + q, rz=a + .35, r=0)
        k.turn('steel', face, [(R * .64, e * w / 2), (R * .64, e * (w / 2 + .004)), (R * .6, e * (w / 2 + .004)), (R * .6, e * w / 2)], x, y, z, axis, 36)

def bell():
    k = Model(); bm = bmesh.new(); bmesh.ops.create_uvsphere(bm, u_segments=48, v_segments=32, radius=.106)
    for v in bm.verts: v.co = Vector((max(-.088, min(.088, v.co.x)), max(-.1, v.co.z), v.co.y))      # flat foot, flat sides
    P = [(0, .05, -.058), (0, .1, -.066), (0, .137, -.055), (0, .152, -.028), (0, .153, 0), (0, .152, .028), (0, .137, .055), (0, .1, .066), (0, .05, .058)]; t = Model().pipe('x', 0, P, [.03, .021, .0175, .0165, .0165, .0165, .0175, .021, .03], 14, 4).parts[0][2]; bm.from_mesh(t)
    k.add('rubber', 0x202227, bm, 80, [('REMESH', dict(mode='VOXEL', voxel_size=.0045)), ('SMOOTH', dict(factor=.6, iterations=6)), ('DECIMATE', dict(ratio=.085))])
    for e in (-1, 1): k.turn('paint', BLUE, [(0, e * .0895), (.044, e * .0895), (.047, e * .086)], axis='X', seg=24); k.turn('paint', 0xf0ede6, [(0, e * .0905), (.02, e * .0905), (.021, e * .089)], axis='X', seg=16)
    return k.out(-.104), k.size

def bag(worn):
    """A filled bag. Worn: bent round the neck, its ends hanging over the shoulders. On the floor: flat below, slack on top."""
    k = Model(); nx, ns, L, R = 40, 22, .42, .112
    def skin(t, a, out=0.):                                                    # t -1..1 along, a round
        e = abs(t); r = R * (1 - max(0, (e - .8) / .2) ** 2.2 * .72) + out; x = L * t; c, s = math.cos(a), math.sin(a); w = noise.noise(Vector((t * 5, c * 1.4, s * 1.4))) * .014 + noise.noise(Vector((t * 15, c * 2.6, s * 2.6 + 4))) * .006
        pinch = .009 * sum(math.exp(-((e - q) / .05) ** 2) for q in (.48,)); r = r + w - pinch * (out == 0)
        if worn: z = r * c * 1.05; y = r * s * .92 - .012; y += -.55 * x * x; z += 1.05 * x * x; y -= .02 * e * (s < 0)
        else: y = max(-.1, r * s * .9 - .02) + .012 * math.sin(t * 7); z = r * c * 1.16; x *= 1.02
        return Vector((x, y, z))
    bm = bmesh.new(); ring = [[bm.verts.new(skin(-1 + 2 * i / nx, 2 * PI * j / ns)) for j in range(ns)] for i in range(nx + 1)]
    for A, B in zip(ring, ring[1:]): [bm.faces.new((A[j], A[(j + 1) % ns], B[(j + 1) % ns], B[j])) for j in range(ns)]
    bm.faces.new(ring[0]); bm.faces.new(ring[-1][::-1]); k.add('cloth', 0x343943, bm, 70)
    for e in (-1, 1):
        for q in (.48,):                                                       # webbing straps
            bm = bmesh.new(); rr = [[bm.verts.new(skin(e * q + u, 2 * PI * j / ns, o)) for j in range(ns)] for u, o in ((-.055, -.002), (-.05, .005), (.05, .005), (.055, -.002))]
            for A, B in zip(rr, rr[1:]): [bm.faces.new((A[j], A[(j + 1) % ns], B[(j + 1) % ns], B[j])) for j in range(ns)]
            k.add('cloth', RED, bm, 60)
        c = skin(e, 0); m = (skin(e, 0) + skin(e, PI)) / 2; d = (m - (skin(e * .9, 0) + skin(e * .9, PI)) / 2).normalized(); k.pipe('cloth', 0x22252b, [m - d * .02, m + d * .012], [.034, .03], 12)
    top = [skin(t, PI * .5 if not worn else PI * .78, .0 + .03 * (1 - (t / .3) ** 2)) for t in np.linspace(-.3, .3, 9)]; k.pipe('cloth', RED, top, .009, 6)
    return k.out(None if worn else -.1), k.size

def sled():
    k = Model()
    for q in (-.33, .33):                                                      # skids with turned-up ends, two posts each
        k.pipe('steel', 0x7d838b, [(q, .1, -.64), (q, .05, -.57), (q, .03, -.5), (q, .03, .5), (q, .05, .57), (q, .1, .64)], .03, 10)
        k.box('paint', .055, .07, 1.0, 0x23262c, q, .085, 0, r=.01)
        for w in (-.42, .42):
            k.pipe('steel', 0xc3c7cc, [(q, .1, w), (q, 1.1, w)], .0235, 14); k.turn('rubber', 0x15161a, [(.027, 1.07), (.028, 1.1), (.024, 1.116), (0, 1.12)], q, 0, w, seg=14); k.turn('paint', 0x23262c, [(.036, .11), (.036, .2), (.03, .212), (.024, .212)], q, 0, w, seg=14, angle=40)
            k.box('paint', .012, .13, .13, 0x23262c, q, .18, w * .86, rx=PI / 4, r=.003, seg=1)
    k.box('paint', .72, .022, .8, 0x2a2e35, 0, .135, 0, r=.006)
    for w in (-.42, .42): k.box('paint', .7, .06, .06, 0x23262c, 0, .15, w, r=.008)
    for w in (-.2, .2): k.box('paint', .64, .035, .05, 0x23262c, 0, .11, w, r=.006)
    k.pipe('steel', 0xc3c7cc, [(0, .14, 0), (0, .62, 0)], .0245, 16)
    for w in (-1, 1): k.pipe('steel', 0x9aa0a8, [(-.035, .15, w * .44), (-.035, .15, w * .5), (0, .15, w * .525), (.035, .15, w * .5), (.035, .15, w * .44)], .009, 8, 3)
    return k.out(0), k.size

def plate():
    k = Model(); h = .026; k.turn('rubber', 0xffffff, [(.03, -h * .6), (.15, -h * .6), (.165, -h), (.214, -h), (.222, -h + .007), (.222, h - .007), (.214, h), (.165, h), (.15, h * .6), (.03, h * .6)], seg=24, angle=30)
    k.turn('steel', 0xc3c7cc, [(.034, -h), (.034, h), (.025, h)], seg=14); return k.out(None), k.size

def ski():
    k = Model(); k.box('rubber', .62, .03, 1.35, 0x1d1f24, 0, .03, .72, r=.01); [k.box('rubber', .5, .008, .03, 0x2b2e35, 0, .047, .3 + i * .1, r=.003, seg=1) for i in range(10)]
    k.box('dark', .5, .06, .1, INK, 0, .05, -.26, r=.015).box('dark', .09, .06, .55, INK, 0, .06, -.02, r=.015).box('dark', .5, .05, .09, INK, 0, .05, .2, r=.015)
    k.box('steel', .1, 2.05, .075, 0x8f959d, 0, 1.1, 0, r=.018, seg=3).box('matte', .03, 1.7, .006, 0x24262b, 0, 1.05, .038, r=0)
    k.box('dark', .12, .18, .14, INK, 0, .14, 0, r=.012, taper=.85)
    drum(k, 0x202329, 0x9aa0a8, 0, 1.98, -.06, .225, .16, 'Z')
    k.box('plastic', .44, .11, .2, 0x17191d, 0, 2.25, .02, r=.035, seg=4).box('plastic', .2, .14, .14, 0x17191d, 0, 2.18, -.02, r=.03, seg=3).box('paint', .3, .012, .205, RED, 0, 2.245, .021, r=.004, seg=1)
    for e in (-.1, .1): k.turn('steel', 0xaab0b8, [(.012, -.016), (.034, -.016), (.034, -.01), (.026, -.003), (.026, .003), (.034, .01), (.034, .016), (.012, .016)], e, 2.2, .1, 'X', 20); k.pipe('plastic', 0x17191d, [(e, 2.2, .08), (e, 2.28, .07)], .016, 8)
    return k.out(0), k.size

def row():
    k = Model(); tilt = .03;
    k.box('steel', .062, .05, 1.95, 0xb5bac1, 0, .3, .99, rx=tilt, r=.01).box('steel', .1, .014, 1.95, 0xc6cad0, 0, .33, .99, rx=tilt, r=.004).box('matte', .012, .02, 1.7, 0x24262b, 0, .295, .99, rx=tilt, r=0)
    k.box('dark', .5, .04, .07, INK, 0, .035, 1.88, r=.014).box('dark', .07, .25, .05, INK, 0, .15, 1.88, r=.014)
    for e in (-.24, .24): k.box('rubber', .05, .03, .085, 0x121316, e, .018, 1.88, r=.008); k.box('rubber', .05, .03, .085, 0x121316, e * 1.1, .018, -.34, r=.008); k.turn('rubber', 0x17181c, [(0, -.014), (.034, -.014), (.038, -.008), (.038, .008), (.034, .014), (0, .014)], e * 1.02, .05, -.4, 'X', 16)
    k.box('dark', .58, .045, .07, INK, 0, .04, -.34, r=.014); k.pipe('dark', INK, [(0, .04, -.34), (0, .18, -.2), (0, .28, .06), (0, .305, .3)], .034, 12, 4); k.pipe('dark', INK, [(0, .05, .32), (0, .17, .3), (0, .3, .28)], .028, 12)
    k.box('dark', .46, .04, .06, INK, 0, .035, .33, r=.014); drum(k, 0x202329, 0x969ca4, 0, .5, -.14, .285, .135, 'X')
    k.box('plastic', .1, .1, .42, 0x1b1d22, 0, .56, .1, rx=.12, r=.03, seg=3).box('plastic', .07, .05, .05, 0x2c3036, 0, .6, .3, r=.012)
    for e in (-1, 1):                                                          # foot plates: sole, heel cup, toe strap
        x = e * .15; c, s = math.cos(-.75), math.sin(-.75); f = lambda u, v: (x, .34 + u * c - v * s, .50 + u * s + v * c); g = lambda w, h, d, m, col, u, v, r=.006: k.box(m, w, h, d, col, *f(u, v), rx=-.75, r=r)
        g(.115, .3, .018, 'plastic', 0x33373f, 0, 0); g(.1, .05, .05, 'plastic', 0x24272d, -.135, .024, .012); g(.02, .28, .024, 'dark', INK, 0, -.018)
        p = [f(.05, 0), f(.05, .07), f(.05, .105), f(.05, .07), f(.05, 0)]; w = [-.066, -.06, 0, .06, .066]; k.pipe('cloth', RED, [(a[0] + b, a[1], a[2]) for a, b in zip(p, w)], .011, 6, 3)
    k.pipe('dark', INK, [(0, .6, .02), (0, .8, .06), (0, 1.02, .16)], .017, 10, 3); return k.out(0), k.size

def seat():
    """The sliding seat of the rower. Its origin is the top of the rail."""
    k = Model(); bm = bmesh.new(); nx, nz = 16, 12; g = []
    for i in range(nx + 1):
        r = []
        for j in range(nz + 1): u, v = -1 + 2 * i / nx, -1 + 2 * j / nz; x = u * math.sqrt(1 - v * v * .28); z = v * math.sqrt(1 - u * u * .4); d = .012 * (1 - u * u) * (1 - v * v) ; hump = -.016 * (math.exp(-((abs(u) - .42) / .25) ** 2)) * (1 - v * v) + .012 * max(0, v) ** 2; r.append(bm.verts.new((x * .165, .066 + d + hump, z * .125)))
        g.append(r)
    top = [bm.faces.new((g[i][j], g[i + 1][j], g[i + 1][j + 1], g[i][j + 1])) for i in range(nx) for j in range(nz)]; ex = bmesh.ops.extrude_face_region(bm, geom=top)['geom']
    for v in ex:
        if isinstance(v, bmesh.types.BMVert): v.co = Vector((v.co.x * .93, .042, v.co.z * .93))
    k.add('rubber', 0x26292f, bm, 50, [('BEVEL', dict(width=.006, segments=2, limit_method='ANGLE', angle_limit=.8))]); k.box('dark', .13, .026, .2, INK, 0, .03, 0, r=.01)
    for z in (-.07, .07):
        for e in (-1, 1): k.turn('plastic', 0x0f1012, [(0, -.008), (.016, -.008), (.018, 0), (.016, .008), (0, .008)], e * .04, .018, z, 'X', 14)
    return k.out(0), k.size

G = {}
for name, f in dict(bell=bell, bag=lambda: bag(False), worn=lambda: bag(True), sled=sled, plate=plate, ski=ski, row=row, seat=seat).items(): G[name], n = f(); print(name, 'faces', n, {m: len(v['pos']) * 3 // 4 // 6 for m, v in G[name].items()})
open(sys.argv[1], 'w', encoding='utf8').write('// The equipment as shapes. Made by tools/blender/gear.py, do not edit by hand.\nwindow.GEAR=' + json.dumps(G, separators=(',', ':')) + ';\n')
