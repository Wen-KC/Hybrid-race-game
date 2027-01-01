"""Finer race kit for the two athletes, made in Blender and written back into site/play/bodies.js.
Needs Blender as a Python module (pip install bpy). Run on a bodies.js that has not been through it yet: python body.py <in> <out>
What it does: smooths the hems, subdivides shirt and shorts, lifts them off the skin, gives cloth the same bone weights as the skin below so nothing pokes through at the shoulder, and marks the hems (aux.w) for the trim."""
import bpy, bmesh, sys, json, base64, re
import numpy as np
from mathutils import Vector
from mathutils.bvhtree import BVHTree
from mathutils.kdtree import KDTree

src, out = sys.argv[1:3]; text = open(src, encoding='utf8').read(); at = text.index('window.BODIES='); head = text[:at]; B = json.loads(text[at + 14:].rstrip().rstrip(';'))
raw = lambda s, t, n: np.frombuffer(base64.b64decode(s), t).reshape(-1, n); b64 = lambda a: base64.b64encode(a.tobytes()).decode()

def tree(points):
    k = KDTree(len(points)); [k.insert(Vector(p), i) for i, p in enumerate(points)]; k.balance(); return k

def dense(ix, wt, n):                                          # four weights a vertex -> one column a bone
    W = np.zeros((len(ix), n)); [np.add.at(W, (np.arange(len(ix)), ix[:, j]), wt[:, j] / 255) for j in range(4)]; return W / np.maximum(W.sum(1, keepdims=True), 1e-6)

def pack4(W):
    ix = np.argsort(-W, 1)[:, :4]; w = np.take_along_axis(W, ix, 1); w /= w.sum(1, keepdims=True); q = np.round(w * 255).astype(int); q[:, 0] += 255 - q.sum(1); return ix.astype('u1'), q.astype('u1')

def finer(P, F, W, A):
    """One garment: weld, smooth the open edges, subdivide. Returns points, faces, weights, [shade, trim], normals and the distance to the nearest hem."""
    used = np.unique(F); _, first, inv = np.unique(np.round(P[used] * 2e4).astype(int), axis=0, return_index=True, return_inverse=True); to = np.zeros(len(P), int); to[used] = inv.ravel(); keep = used[first]; f = to[F]; f = f[(f[:, 0] != f[:, 1]) & (f[:, 1] != f[:, 2]) & (f[:, 0] != f[:, 2])]; p = P[keep].copy()
    e = np.sort(np.concatenate([f[:, [0, 1]], f[:, [1, 2]], f[:, [2, 0]]]), 1); u, c = np.unique(e, axis=0, return_counts=True); edge = u[c == 1]; near = {}
    for a, b in edge: near.setdefault(a, []).append(b); near.setdefault(b, []).append(a)
    for _ in range(10):
        q = p.copy()
        for a, n in near.items(): q[a] = .5 * p[a] + .5 * p[n].mean(0)
        p = q
    me = bpy.data.meshes.new('kit'); me.from_pydata(p.tolist(), [], f.tolist()); bm = bmesh.new(); bm.from_mesh(me); bmesh.ops.holes_fill(bm, edges=[x for x in bm.edges if x.is_boundary], sides=14); bmesh.ops.triangulate(bm, faces=[x for x in bm.faces if len(x.verts) > 4]); [bmesh.ops.smooth_vert(bm, verts=list({v for x in bm.edges if len(x.link_faces) == 2 and x.calc_face_angle(0) > .6 for v in x.verts if not v.is_boundary}), factor=.5, use_axis_x=True, use_axis_y=True, use_axis_z=True) for _ in range(12)]; bmesh.ops.join_triangles(bm, faces=bm.faces[:], angle_face_threshold=.7, angle_shape_threshold=1.2); bm.to_mesh(me); bm.free(); ob = bpy.data.objects.new('kit', me); bpy.context.collection.objects.link(ob)
    for j in range(W.shape[1]):
        col = W[keep, j]; g = ob.vertex_groups.new(name=str(j)); [g.add([int(i)], float(col[i]), 'REPLACE') for i in np.where(col > 0)[0]]
    for k, name in ((1, 'shade'), (2, 'trim')): me.attributes.new(name, 'FLOAT', 'POINT').data.foreach_set('value', (A[keep, k] / 255).astype('f'))
    s = ob.modifiers.new('sub', 'SUBSURF'); s.subdivision_type = 'CATMULL_CLARK'; s.levels = 1; ob.modifiers.new('tri2', 'TRIANGULATE')
    m = ob.evaluated_get(bpy.context.evaluated_depsgraph_get()).to_mesh(); n = len(m.vertices); q = np.zeros(n * 3, 'f'); m.vertices.foreach_get('co', q); N = np.zeros(n * 3, 'f'); m.vertex_normals.foreach_get('vector', N); t = np.zeros(len(m.polygons) * 3, 'i'); m.polygons.foreach_get('vertices', t)
    w = np.zeros((n, W.shape[1])); [w.__setitem__((v.index, g.group), g.weight) for v in m.vertices for g in v.groups]; ex = []
    for name in ('shade', 'trim'): x = np.zeros(n, 'f'); m.attributes[name].data.foreach_get('value', x); ex.append(x)
    bpy.data.objects.remove(ob); q = q.reshape(-1, 3); N = N.reshape(-1, 3); t = t.reshape(-1, 3); return q, t, w / np.maximum(w.sum(1, keepdims=True), 1e-6), ex, N, hem(q, t)

def hem(q, t):
    e = np.sort(np.concatenate([t[:, [0, 1]], t[:, [1, 2]], t[:, [2, 0]]]), 1); u, c = np.unique(e, axis=0, return_counts=True); b = np.unique(u[c == 1]); k = tree(q[b]); return np.array([k.find(Vector(v))[2] for v in q])

for sex, b in B.items():
    P = raw(b['pos'], '<u2', 3) * b['sc'] + np.array(b['lo']); N = raw(b['nor'], 'i1', 3) / 127; A = raw(b['aux'], 'u1', 4).copy(); U = raw(b['uv'], '<u2', 2); nb = len(b['bones']); W = dense(raw(b['ix'], 'u1', 4), raw(b['wt'], 'u1', 4), nb); L = [raw(l, '<u2', 3).astype(int) for l in b['lod']]; part = np.round(A[:, 0] / 32).astype(int); P = P.copy(); N = N.copy()
    skin = np.where(part == 0)[0]; skinT = tree(P[skin]); extra = []; under = np.zeros(len(P), bool); faces0 = [L[0][~np.isin(part[L[0][:, 0]], (1, 2))]]; total = len(P)
    def like_skin(q, w, far):                                  # cloth close to the skin moves exactly as the skin does
        o = w.copy()
        for i, v in enumerate(q):
            hit = skinT.find_n(Vector(v), 4); d = hit[0][2]; k = max(0., 1 - max(0., d - .012) / far)
            if k > 0: s = np.array([1 / (h[2] + .002) for h in hit]); o[i] = (1 - k) * w[i] + k * (W[skin[[h[1] for h in hit]]] * s[:, None]).sum(0) / s.sum()
        return o / o.sum(1, keepdims=True)
    for kit in (1, 2):
        f = L[0][part[L[0][:, 0]] == kit]; q, t, w, (shade, trim), n, d = finer(P, f, W, A); cover = BVHTree.FromPolygons([tuple(v) for v in q], [tuple(map(int, x)) for x in t])
        # skin that lies under the cloth goes deeper, the more so the further it is from a hem
        hk = tree(q[d < 1e-6])
        for i in skin:
            hit = cover.find_nearest(Vector(P[i]), .04)
            if hit[0] is None: continue
            s = (Vector(P[i]) - hit[0]).dot(hit[1]); into = hk.find(hit[0])[2]; under[i] |= into > .018
            if s < .006 and into > .004: P[i] -= np.array(hit[1]) * max(0., min(.016, .004 + into * .45) + s)
        lift = .0035 + .003 * np.exp(-d / .02) * (1 if kit == 1 else 1.6); q = q + n * lift[:, None]; w = like_skin(q, w, .03)
        a = np.zeros((len(q), 4)); a[:, 0] = kit * 32; a[:, 1] = shade * 255; a[:, 2] = trim * 255; a[:, 3] = 255 * np.clip(1 - d / .03, 0, 1); extra.append((q, n, a, w)); faces0.append(t + total); total += len(q)
        old = np.where(part == kit)[0]; kd = tree(q)
        for i in old: j = kd.find(Vector(P[i]))[1]; A[i, 3] = 0; W[i] = w[j]; P[i] += n[j] * .003
        print(sex, kit, 'faces', len(f), '->', len(t))
    faces0[0] = faces0[0][~under[faces0[0]].all(1)]         # skin well under the cloth is never seen: left out, so it can never poke through
    P = np.concatenate([P] + [x[0] for x in extra]); N = np.concatenate([N] + [x[1] for x in extra]); A = np.concatenate([A] + [np.round(x[2]).astype('u1') for x in extra]); W = np.concatenate([W] + [x[3] for x in extra]); U = np.concatenate([U, np.zeros((len(P) - len(U), 2), '<u2')]); L[0] = np.concatenate(faces0)
    use = np.unique(np.concatenate([l.ravel() for l in L])); to = np.zeros(len(P), int); to[use] = np.arange(len(use)); P, N, A, W, U = P[use], N[use], A[use], W[use], U[use]; L = [to[l] for l in L]; assert len(P) < 65536
    lo = P.min(0); sc = float((P - lo).max() / 65535); ix, wt = pack4(W); N /= np.maximum(np.linalg.norm(N, axis=1, keepdims=True), 1e-6)
    b.update(lo=[round(float(v), 5) for v in lo], sc=sc, n=len(P), pos=b64(np.clip(np.round((P - np.round(lo, 5)) / sc), 0, 65535).astype('<u2')), nor=b64(np.round(N * 127).astype('i1')), uv=b64(U.astype('<u2')), ix=b64(ix), wt=b64(wt), aux=b64(A.astype('u1')), lod=[b64(l.astype('<u2')) for l in L]); print(sex, 'points', len(P), 'faces', [len(l) for l in L])
open(out, 'w', encoding='utf8').write(head + 'window.BODIES=' + json.dumps(B, separators=(',', ':'), ensure_ascii=False) + ';\n')
