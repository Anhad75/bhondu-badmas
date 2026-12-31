"""Builds and renders the two cats in Blender (only needed if you want to change how they look).
blender -b --factory-startup -P make_cats.py -- OUT_DIR CLIP[:frame,frame..] [--cat badmas|bhondu] [--size N] [--samples N] [--hairs N]
Units: 1 = 10 cm. The cat faces +X, up is +Z, its left is +Y."""
import bpy, sys, os, time, math
import numpy as np
from concurrent.futures import ThreadPoolExecutor
import openvdb as vdb

argv = sys.argv[sys.argv.index('--') + 1:]
def opt(name, default):
    if name in argv:
        i = argv.index(name); v = type(default)(argv[i + 1]); del argv[i:i + 2]; return v
    return default
SIZE, SAMPLES, HAIRS, CAT = opt('--size', 380), opt('--samples', 40), opt('--hairs', 120000), opt('--cat', 'badmas')
OUT, JOBS = argv[0], argv[1:]
FRAMES = {'sit': 36, 'walk': 16, 'run': 12, 'hiss': 24, 'sleep': 16, 'eat': 12, 'lick': 16, 'pet': 16, 'rub': 16, 'grumpy': 24,
          'groomed': 16, 'petted': 16, 'lean': 24, 'sitdown': 8, 'liedown': 8}
BOY = CAT == 'bhondu'
V = lambda *a: np.array(a, float)
rng = np.random.default_rng(7)
norm = lambda v: v / np.maximum(np.linalg.norm(v, axis=-1, keepdims=True), 1e-9)
smooth = lambda a, b, x: (lambda t: t * t * (3 - 2 * t))(np.clip((x - a) / (b - a), 0, 1))
def Ry(a): c, s = math.cos(a), math.sin(a); return np.array([[c, 0, s], [0, 1, 0], [-s, 0, c]])
def Rz(a): c, s = math.cos(a), math.sin(a); return np.array([[c, -s, 0], [s, c, 0], [0, 0, 1]])
def Rx(a): c, s = math.cos(a), math.sin(a); return np.array([[1, 0, 0], [0, c, -s], [0, s, c]])

# ---------------------------------------------------------------- rest skeleton
HEAD = V(1.0, 0, 1.66)
J = {'hip': V(-.62, 0, 1.17), 'mid': V(-.1, 0, 1.2), 'chest': V(.42, 0, 1.17), 'head': HEAD}
for s, y in (('L', 1), ('R', -1)):
    J.update({'sho' + s: V(.46, .2 * y, 1.03), 'elb' + s: V(.33, .22 * y, .70), 'wri' + s: V(.43, .21 * y, .27), 'toe' + s: V(.53, .21 * y, .08),
              'hpj' + s: V(-.60, .19 * y, 1.05), 'kne' + s: V(-.40, .25 * y, .70), 'hok' + s: V(-.74, .23 * y, .35), 'hto' + s: V(-.60, .23 * y, .08),
              'ear' + s: V(.96, .25 * y, 1.93), 'tip' + s: V(.93, .41 * y, 2.21)})
NT = 9
for i in range(NT + 1): J['t%d' % i] = V(-.84 - .15 * i, 0, 1.22 + .02 * i)
EYE_R, EYES = .150, {'L': V(1.248, .178, 1.672), 'R': V(1.248, -.178, 1.672)}
JAW = V(1.10, 0, 1.50)
MOUTH_Z = 1.478

BONES = {'pelvis': ('hip', 'mid'), 'chest': ('mid', 'chest'), 'neck': ('chest', 'head')}
for s in 'LR':
    BONES.update({'uarm' + s: ('sho' + s, 'elb' + s), 'farm' + s: ('elb' + s, 'wri' + s), 'paw' + s: ('wri' + s, 'toe' + s),
                  'thigh' + s: ('hpj' + s, 'kne' + s), 'shin' + s: ('kne' + s, 'hok' + s), 'foot' + s: ('hok' + s, 'hto' + s)})
for i in range(NT): BONES['tail%d' % i] = ('t%d' % i, 't%d' % (i + 1))
NAMES = list(BONES) + ['head', 'earL', 'earR', 'jaw']
BI = {n: i for i, n in enumerate(NAMES)}

# ---------------------------------------------------------------- body shape (signed distance)
def ell(p, c, r):
    q = p - c; k0 = np.linalg.norm(q / r, axis=-1); k1 = np.linalg.norm(q / (r * r), axis=-1)
    return k0 * (k0 - 1) / np.maximum(k1, 1e-6)
def cone(p, a, b, ra, rb):
    ab = b - a; t = np.clip((p - a) @ ab / (ab @ ab), 0, 1)
    return np.linalg.norm(p - a - t[..., None] * ab, axis=-1) - (ra + (rb - ra) * t)
def ear(p, a, b, ra, rb, flat):
    S = V(flat, 1, 1); return cone(p * S, a * S, b * S, ra, rb) / 1.5
def smin(a, b, k):
    h = np.clip(.5 + .5 * (b - a) / k, 0, 1); return b * (1 - h) + a * h - k * h * (1 - h)

P = []   # (bone, blend, fn)
def add(bone, k, fn, *a): P.append((bone, k, lambda p: fn(p, *a)))
add('pelvis', .12, ell, V(-.52, 0, 1.12), V(.40, .30, .33))
add('pelvis', .15, ell, V(-.20, 0, 1.08), V(.42, .315, .33))
add('chest', .15, ell, V(.22, 0, 1.08), V(.42, .30, .34))
add('chest', .12, ell, V(.45, 0, 1.10), V(.26, .25, .30))
add('neck', .12, cone, V(.45, 0, 1.2), V(.88, 0, 1.50), .28, .29)
add('head', .10, ell, HEAD, V(.40, .44, .385))
for y in (1, -1):
    s = 'L' if y > 0 else 'R'
    add('head', .08, ell, V(1.12, .22 * y, 1.54), V(.20, .19, .17))          # cheeks
    add('head', .05, ell, V(1.375, .062 * y, 1.535), V(.095, .085, .07))     # whisker pads
    add('ear' + s, .05, ear, J['ear' + s], J['tip' + s], .200, .030, 2.6)
    add('uarm' + s, .10, cone, J['sho' + s], J['elb' + s], .165, .115)
    add('farm' + s, .05, cone, J['elb' + s], J['wri' + s], .112, .088)
    add('paw' + s, .05, cone, J['wri' + s], J['toe' + s] + V(-.03, 0, .02), .088, .092)
    add('thigh' + s, .12, ell, (J['hpj' + s] * .55 + J['kne' + s] * .45), V(.24, .15, .29))
    add('shin' + s, .08, cone, J['kne' + s], J['hok' + s], .135, .072)
    add('foot' + s, .05, cone, J['hok' + s], J['hto' + s] + V(-.03, 0, .02), .072, .088)
    for j, b in (('toe', 'paw'), ('hto', 'foot')):
        for i, (dx, dy) in enumerate(((.035, -.078), (.075, -.028), (.075, .028), (.035, .078))):
            add(b + s, .018, ell, J[j + s] + V(dx, dy, -.018), V(.072, .040, .055))
add('head', .05, ell, V(1.36, 0, 1.60), V(.11, .075, .085))                  # nose bridge
add('jaw', .035, ell, V(1.30, 0, 1.425), V(.150, .115, .058))
for i in range(NT):
    r = lambda u: .088 - .030 * u
    add('tail%d' % i, .04, cone, J['t%d' % i], J['t%d' % (i + 1)], r(i / NT), r((i + 1) / NT))

def body(p):
    d = None
    for bone, k, f in P:
        e = f(p); d = e if d is None else smin(d, e, k)
    for s, y in (('L', 1), ('R', -1)):
        inner = ear(p, J['ear' + s] + V(.075, .0, .03), J['tip' + s] + V(.06, -.01 * y, -.06), .148, .014, 2.6)
        d = np.maximum(d, -inner)
        d = np.maximum(d, -(np.linalg.norm(p - EYES[s], axis=-1) - EYE_R * 1.0))
    return np.maximum(d, -mouth(p))
def mouth(p): return ell(p, V(1.32, 0, MOUTH_Z), V(.20, .125, .022))

def build_mesh(h=.0165):
    lo, hi = V(-2.4, -.62, -.05), V(1.6, .62, 2.45)
    n = np.ceil((hi - lo) / h).astype(int)
    ax = [lo[i] + h * np.arange(n[i]) for i in range(3)]
    d = np.empty(n, np.float32)
    def slab(i):
        g = np.stack(np.meshgrid(ax[0][i:i + 24], ax[1], ax[2], indexing='ij'), -1); d[i:i + 24] = body(g)
    with ThreadPoolExecutor(6) as ex: list(ex.map(slab, range(0, n[0], 24)))
    grid = vdb.FloatGrid(1.0); grid.copyFromArray(d)
    pts, quads = grid.convertToQuads(isovalue=0.0)
    pts = pts * h + lo; quads = quads.astype(int)
    a, b, c = pts[quads[:, 0]], pts[quads[:, 1]], pts[quads[:, 2]]
    m = (a + b + c) / 3; nn = norm(np.cross(b - a, c - a))
    if np.mean(body(m + nn * .01) - body(m - nn * .01)) < 0: quads = quads[:, ::-1]
    return pts, quads

def weights(v):
    W = np.zeros((len(v), len(NAMES)))
    for bone, k, f in P: W[:, BI[bone]] = np.maximum(W[:, BI[bone]], np.exp(-np.maximum(f(v), -.02) / .032))
    W[:, BI['jaw']] = 0
    W /= W.sum(1, keepdims=True)
    j = smooth(1.12, 1.24, v[:, 0]) * smooth(.19, .13, abs(v[:, 1])) * (v[:, 2] < MOUTH_Z) * smooth(1.33, 1.37, v[:, 2])
    W *= (1 - j)[:, None]; W[:, BI['jaw']] += j
    return W

# ---------------------------------------------------------------- posing
def frame(a, b, side):
    x = norm(b - a); y = norm(side - x * (side @ x)); return np.stack([x, y, np.cross(x, y)], 1)
def rest_frames():
    return {n: frame(J[a], J[b], V(0, 1, 0)) for n, (a, b) in BONES.items()}
RF = rest_frames()

def ik(a, c, l1, l2, bend):
    d = np.linalg.norm(c - a); u = (c - a) / d
    if d >= (l1 + l2) * .995: return a + u * d * l1 / (l1 + l2) + norm(bend - u * (bend @ u)) * .02
    x = (d * d + l1 * l1 - l2 * l2) / (2 * d); h = math.sqrt(max(l1 * l1 - x * x, 0))
    return a + u * x + norm(bend - u * (bend @ u)) * h
L = lambda a, b: np.linalg.norm(J[a] - J[b])

def solve(spine, headR, feet, tail, earflat=0., jaw=-.19, lean=0.):
    """spine: hip/mid/chest/head points; feet[name]=(toe point, forward tilt, optional ankle point)."""
    q = dict(spine); side = Rx(lean) @ V(0, 1, 0); T = {}
    def bone(n, a, b, sd):
        ra, rb = (J[k] for k in BONES[n]); s = np.linalg.norm(b - a) / np.linalg.norm(rb - ra)
        F = frame(a, b, sd); M = F @ np.diag([s, 1, 1]) @ RF[n].T; T[n] = (M, a - M @ ra); return F
    bone('pelvis', q['hip'], q['mid'], side); bone('chest', q['mid'], q['chest'], side); bone('neck', q['chest'], q['head'], side)
    at = lambda b, p: T[b][0] @ p + T[b][1]
    for s in 'LR':
        y = 1 if s == 'L' else -1
        sh, hp = at('chest', J['sho' + s]), at('pelvis', J['hpj' + s])
        toe, tilt, *_ = feet['F' + s]; wr = toe + Ry(tilt) @ (J['wri' + s] - J['toe' + s])
        el = ik(sh, wr, L('shoL', 'elbL'), L('elbL', 'wriL'), V(-1, .12 * y, -.1))
        bone('uarm' + s, sh, el, V(0, 1, 0)); bone('farm' + s, el, wr, V(0, 1, 0)); bone('paw' + s, wr, toe, V(0, 1, 0))
        toe, tilt, *ank = feet['H' + s]; hk = ank[0] if ank else toe + Ry(tilt) @ (J['hok' + s] - J['hto' + s])
        kn = ik(hp, hk, L('hpjL', 'kneL'), L('kneL', 'hokL'), V(1, .25 * y, .25))
        bone('thigh' + s, hp, kn, V(0, 1, 0)); bone('shin' + s, kn, hk, V(0, 1, 0)); bone('foot' + s, hk, toe, V(0, 1, 0))
    # the tail carries its side vector along so it can curl any way without twisting
    t0 = at('pelvis', J['t0']); pts = tail(t0); sd = V(0, 1, 0); prev = None
    for i in range(NT):
        d = norm(pts[i + 1] - pts[i])
        if prev is not None:
            ax = np.cross(prev, d); c = prev @ d
            sd = sd + np.cross(ax, sd) + np.cross(ax, np.cross(ax, sd)) / (1 + c + 1e-6)
        elif abs(d @ sd) > .8: sd = norm(np.cross(V(0, 0, 1), d))
        bone('tail%d' % i, pts[i], pts[i + 1], sd); prev = d
    T['head'] = (headR, q['head'] - headR @ HEAD)
    for s in 'LR':
        y = 1 if s == 'L' else -1
        R = headR @ Rx(-.75 * earflat * y) @ Ry(-.75 * earflat) @ Rz(.5 * earflat * y)
        base = J['ear' + s]; T['ear' + s] = (R, at('head', base) - R @ base)
    R = headR @ Ry(jaw); T['jaw'] = (R, at('head', JAW) - R @ JAW)
    return T

def tail_dirs(angles, yaws, seg=.15):
    def f(t0):
        out = [t0]
        for a, y in zip(angles, yaws):
            out.append(out[-1] + seg * V(-math.cos(a) * math.cos(y), math.sin(y) * math.cos(a), math.sin(a)))
        return out
    return f
def tail_path(ctrl):
    def f(t0):
        c = np.array([t0] + list(ctrl)); d = np.r_[0, np.cumsum(np.linalg.norm(np.diff(c, axis=0), axis=1))]
        # smooth resample
        u = np.linspace(0, d[-1], 60); q = np.stack([np.interp(u, d, c[:, k]) for k in range(3)], 1)
        for _ in range(40): q[1:-1] = (q[:-2] + 2 * q[1:-1] + q[2:]) / 4
        return [q[int(round(i * 59 / NT))] for i in range(NT + 1)]
    return f

TAU = 2 * math.pi
def gait(p, duty, stride, lift, late=.45, curl=1.0):
    p %= 1
    if p < duty:
        u = p / duty; return stride * (.5 - u), 0., late * smooth(.6, 1, u)
    s = (p - duty) / (1 - duty); e = s * s * (3 - 2 * s)
    return stride * (e - .5), lift * math.sin(math.pi * s) ** 1.0, late * (1 - s) + curl * math.sin(math.pi * s) * (1 - .45 * s)

def sitting(feet, w=0.):
    sp = {'hip': V(-.46, 0, .47), 'mid': V(-.29, 0, .92), 'chest': V(.09, 0, 1.17), 'head': V(.36, 0, 1.70)}
    for s, k in (('L', 1), ('R', -1)):
        feet['F' + s] = (V(.40, .125 * k, .08), 0.); feet['H' + s] = (V(.10, .37 * k, .08), 0., V(-.28, .33 * k, .13))
    return sp, feet, tail_path([V(-.95, -.12, .13), V(-.85, -.50, .10), V(-.35, -.68, .10), V(.12, -.66, .10), V(.42, -.50 - w, .11)])

def between(a, b, k):
    """Blend two poses joint by joint."""
    global solve
    real, got = solve, []
    solve = lambda *x, **kw: got.append((x, kw))
    try: ra, rb = pose(*a), pose(*b)
    finally: solve = real
    k = k * k * (3 - 2 * k); (xa, ka), (xb, kb) = got; m = lambda p, q: p + (q - p) * k
    sp = {n: m(xa[0][n], xb[0][n]) for n in xa[0]}
    x, y, _ = m(xa[1], xb[1]).T; x = norm(x); y = norm(y - x * (x @ y)); R = np.stack([x, y, np.cross(x, y)], 1)
    ank = lambda q, n: q[2] if len(q) > 2 else q[0] + Ry(q[1]) @ (J['hok' + n[1]] - J['hto' + n[1]])
    feet = {n: (m(p[0], xb[2][n][0]) + V(0, 0, .05 * math.sin(math.pi * k) if n[0] == 'F' else 0), m(p[1], xb[2][n][1]), *((m(ank(p, n), ank(xb[2][n], n)),) if n[0] == 'H' else ())) for n, p in xa[2].items()}
    tail = lambda t0: [m(np.array(p), np.array(q)) for p, q in zip(xa[3](t0), xb[3](t0))]
    return (solve(sp, R, feet, tail, earflat=m(ka.get('earflat', 0.), kb.get('earflat', 0.))),) + tuple(m(p, q) for p, q in zip(ra[1:], rb[1:]))

def pose(action, f):
    """-> transforms, puff 0..1, blink 0..1, pupil width, look offset"""
    N = FRAMES[action]; u = f / N
    feet = {}
    for s in 'LR': feet['F' + s] = (J['toe' + s].copy(), 0.); feet['H' + s] = (J['hto' + s].copy(), 0.)
    if action == 'sleep':
        br = .022 * math.sin(TAU * u)
        sp = {'hip': V(-.50, 0, .44 + br * .5), 'mid': V(-.08, 0, .53 + br), 'chest': V(.34, 0, .43 + br * .6), 'head': V(.74, -.10, .43 + br * .4)}
        for s, k in (('L', 1), ('R', -1)):
            feet['F' + s] = (V(.86, .17 * k, .08), 0., ); feet['H' + s] = (V(-.12, .36 * k, .08), 0., V(-.50, .34 * k, .13))
        t = tail_path([V(-1.02, -.14, .13), V(-.92, -.52, .10), V(-.45, -.72, .10), V(.05, -.72, .10), V(.40, -.62, .10)])
        return solve(sp, Rz(-.45) @ Rx(-.10) @ Ry(.16), feet, t, earflat=.18), 0., 1., .6, 0., 0.
    if action == 'eat':
        b = math.sin(TAU * u * 2)
        sp = {'hip': V(-.62, 0, 1.12), 'mid': V(-.1, 0, 1.08), 'chest': V(.40, 0, .88), 'head': V(.98, 0, .70 + .035 * b)}
        t = tail_dirs([-.35 + .10 * i for i in range(NT)], [.25 * math.sin(TAU * u - i * .4) for i in range(NT)])
        return solve(sp, Ry(.62 + .07 * b), feet, t, jaw=.10 + .12 * b), 0., .45, .6, 0., .5 + .5 * b
    if action in ('sitdown', 'liedown'):    # in-between poses; played backwards for getting up
        return between(*{'sitdown': (('walk', 0), ('sit', 0)), 'liedown': (('sit', 0), ('groomed', 0))}[action], (f + 1) / (N + 1))
    if action == 'lick':     # sits tall and combs the top of her head: tongue out going down, lift, again
        st = (u * 2) % 1; down = float(smooth(.05, .55, st) * (1 - smooth(.62, 1.0, st))); out = float(smooth(.0, .15, st) * (1 - smooth(.50, .68, st)))
        sp, feet, t = sitting(feet, .04 * math.sin(TAU * u)); sp['chest'] = V(.16, 0, 1.15); sp['head'] = V(.62 + .03 * down, 0, 1.63 - .09 * down)
        return solve(sp, Rz(-.12) @ Ry(.50 + .22 * down) @ Rx(.06 * math.sin(TAU * u)), feet, t, jaw=.02 + .16 * out), 0., .72, .7, 0., out
    if action == 'groomed':  # lies with her head up, eyes shut, pushing into every stroke
        st = (u * 2) % 1; down = float(smooth(.05, .55, st) * (1 - smooth(.62, 1.0, st))); sw = math.sin(TAU * u)
        sp = {'hip': V(-.50, 0, .45), 'mid': V(-.08, 0, .56), 'chest': V(.32, 0, .56), 'head': V(.68 - .02 * down, 0, .97 - .045 * down)}
        for s, k in (('L', 1), ('R', -1)):
            feet['F' + s] = (V(.80, .15 * k, .08), 0.); feet['H' + s] = (V(-.12, .36 * k, .08), 0., V(-.50, .34 * k, .13))
        t = tail_path([V(-1.02, -.14, .13), V(-.92, -.52, .10), V(-.45, -.72, .10), V(.05, -.72, .10), V(.38, -.60 - .05 * sw, .11)])
        return solve(sp, Rz(-.22) @ Ry(-.06 + .12 * down) @ Rx(.10 * sw), feet, t, earflat=.12 + .22 * down), 0., 1., .6, 0., 0.
    if action == 'petted':   # sitting, eyes shut, head rolling into the paw
        b = math.sin(TAU * u * 2); sp, feet, t = sitting(feet, .03 * b); sp['head'] = V(.40, 0, 1.66 - .025 * b)
        return solve(sp, Rz(-.20) @ Ry(.10 + .06 * b) @ Rx(.16 + .07 * b), feet, t, earflat=.15 + .12 * b), 0., 1., .6, 0., 0.
    if action == 'lean':     # foreheads together, breathing slowly
        br = math.sin(TAU * u); sp, feet, t = sitting(feet, .04 * math.sin(TAU * u)); sp['chest'] = V(.14, 0, 1.15 + .010 * br); sp['head'] = V(.52, 0, 1.60 + .014 * br)
        return solve(sp, Rz(-.10) @ Ry(.42 + .025 * br) @ Rx(.05 * br), feet, t, earflat=.06), 0., 1., .6, 0., 0.
    if action == 'pet':
        b = math.sin(TAU * u * 2)
        sp = {'hip': V(-.46, 0, .47), 'mid': V(-.28, 0, .93), 'chest': V(.12, 0, 1.18), 'head': V(.44, 0, 1.70)}
        for s, k in (('L', 1), ('R', -1)):
            feet['F' + s] = (V(.40, .125 * k, .08), 0.); feet['H' + s] = (V(.10, .37 * k, .08), 0., V(-.28, .33 * k, .13))
        feet['FR'] = (V(.98 + .03 * b, -.12, 1.16 + .10 * b), 1.75 + .15 * b)
        t = tail_path([V(-.95, -.12, .13), V(-.85, -.50, .10), V(-.35, -.68, .10), V(.12, -.66, .10), V(.42, -.50 - .06 * b, .11)])
        return solve(sp, Rz(-.18) @ Ry(.08) @ Rx(.08 * math.sin(TAU * u)), feet, t), 0., .25, .72, 0., 0.
    if action == 'rub':
        b = math.sin(TAU * u); b2 = math.cos(TAU * u)
        sp = {'hip': J['hip'] + V(.02 * b, 0, 0), 'mid': J['mid'] + V(.02 * b, 0, .02), 'chest': J['chest'] + V(.03 * b, 0, 0), 'head': HEAD + V(.06 + .05 * b, 0, -.06 + .07 * b2)}
        t = tail_dirs([1.0 + .06 * i + .12 * math.sin(TAU * u - i * .5) for i in range(NT)], [.15 * math.sin(TAU * u - i * .5) for i in range(NT)])
        return solve(sp, Rz(-.22) @ Ry(.10 - .22 * b2) @ Rx(.30 * b), feet, t), 0., .93, .7, 0., 0.
    if action == 'grumpy':
        w = math.sin(TAU * u * 2)
        sp = {'hip': V(-.46, 0, .47), 'mid': V(-.30, 0, .92), 'chest': V(.06, 0, 1.14), 'head': V(.36, 0, 1.60 + .01 * w)}
        for s, k in (('L', 1), ('R', -1)):
            feet['F' + s] = (V(.40, .125 * k, .08), 0.); feet['H' + s] = (V(.10, .37 * k, .08), 0., V(-.28, .33 * k, .13))
        t = tail_path([V(-1.0, -.10, .14), V(-1.25, -.25 + .10 * w, .12), V(-1.55, -.30 + .30 * w, .12 + .10 * abs(w)), V(-1.85, -.25 + .5 * w, .16 + .16 * abs(w))])
        return solve(sp, Rz(-.62) @ Ry(.14), feet, t, earflat=.80), .22, .30, .45, 1., 0.
    if action == 'sit':
        br = .012 * math.sin(TAU * u * 2); y = .16 * math.sin(TAU * u); tilt = .13 * smooth(.35, .45, u) * smooth(.8, .7, u)
        sp = {'hip': V(-.46, 0, .47), 'mid': V(-.30, 0, .92), 'chest': V(.07, 0, 1.17 + br), 'head': V(.36, .05 * math.sin(TAU * u), 1.70 + br)}
        for s, k in (('L', 1), ('R', -1)):
            feet['F' + s] = (V(.40, .125 * k, .08), 0.); feet['H' + s] = (V(.10, .37 * k, .08), 0., V(-.28, .33 * k, .13))
        w = .10 * math.sin(TAU * u * 2)
        t = tail_path([V(-.95, -.12, .13), V(-.85, -.50, .10), V(-.35, -.68, .10), V(.12, -.66, .10), V(.42, -.50 - w, .11 + abs(w) * .5)])
        blink = max(math.exp(-((f - 10) / .9) ** 2), math.exp(-((f - 30) / .9) ** 2))
        return solve(sp, Rz(y - .42) @ Ry(.04) @ Rx(tilt), feet, t), .0, blink, .62, 0., 0.
    if action == 'walk':
        c = lambda k, ph=0: math.sin(TAU * (k * u + ph)); sw = .035 * c(1)
        sp = {'hip': V(-.62, sw, 1.13 + .018 * c(2)), 'mid': V(-.1, 0, 1.17), 'chest': V(.42, -sw, 1.13 + .018 * c(2, .25)), 'head': V(.98, -sw * .5, 1.60 + .018 * c(2, .4))}
        for n, ph in (('HL', 0), ('FL', .75), ('HR', .5), ('FR', .25)):
            x, z, a = gait(u + ph, .64, .56, .13); j = ('toe' if n[0] == 'F' else 'hto') + n[1]
            feet[n] = (J[j] * V(1, .72, 1) + V(x, 0, z), a)
        t = tail_dirs([.55 + .09 * i + .05 * c(1, -.05 * i) for i in range(NT)], [.22 * c(1, -.06 * i) for i in range(NT)])
        return solve(sp, Rz(-.12 + .05 * c(1)) @ Ry(.05 + .03 * c(2, .1)), feet, t), 0., 0., .55, 0., 0.
    if action == 'run':
        c = lambda ph=0: math.cos(TAU * (u + ph)); g = c(-.02)      # +1 gathered, -1 stretched
        up = .10 * math.cos(TAU * (2 * u)) * .6
        sp = {'hip': V(-.62 + .15 * g, 0, 1.12 + up + .06 * c(.25)), 'mid': V(-.1 + .02 * g, 0, 1.17 + up + .13 * g), 'chest': V(.42 - .10 * g, 0, 1.09 + up - .06 * c(.25)),
              'head': V(1.02 - .06 * g, 0, 1.46 + up - .05 * c(.3))}
        for n, ph in (('HL', .97), ('HR', .87), ('FL', .50), ('FR', .38)):
            x, z, a = gait(u + ph, .30, 1.05, .30, .9, 1.25); fr = n[0] == 'F'; j = ('toe' if fr else 'hto') + n[1]
            feet[n] = (J[j] * V(1, .75, 1) + V(x + (.10 if fr else .05), 0, z), a)
        t = tail_dirs([.10 + .28 * c(-.04 * i - .15) + .02 * i for i in range(NT)], [.08 * c(.25 - .05 * i) for i in range(NT)])
        return solve(sp, Ry(.03 + .07 * g), feet, t, earflat=.32), .05, 0., .6, 0., 0.
    # hiss: from standing into a full arch, hold it shaking, then settle back
    f = f * 2
    k = float(smooth(4, 15, f) * smooth(47, 38, f)); sh = .008 * k * math.sin(f * 2.6)
    m = lambda a, b: a + (b - a) * k
    sp = {'hip': m(J['hip'], V(-.46, .0, 1.34)) + V(0, sh, 0), 'mid': m(J['mid'], V(-.05, 0, 1.70)) + V(0, sh, sh), 'chest': m(J['chest'], V(.36, 0, 1.30)) + V(0, -sh, 0),
          'head': m(HEAD + V(0, 0, -.03), V(.93, -.05, 1.42)) + V(sh, 0, 0)}
    for s, y in (('L', 1), ('R', -1)):
        feet['F' + s] = (m(J['toe' + s], V(.40, .16 * y, .08)), .22 * k); feet['H' + s] = (m(J['hto' + s], V(-.36, .18 * y, .08)), .25 * k)
    angs = [m(.5 + .08 * i, a) for i, a in enumerate((.9, 1.35, 1.6, 1.6, 1.55, 1.5, 1.7, 2.1, 2.5))]
    t = tail_dirs(angs, [.05 * math.sin(f * .9 - i * .4) * (1 + k) for i in range(NT)])
    jaw = .62 * float(smooth(10, 16, f) * smooth(42, 36, f)) * (1 + .05 * math.sin(f * 2.1))
    jaw = jaw - .19 * (1 - min(jaw / .2, 1)); gape = max(jaw, 0)
    return solve(sp, Rz(-.30 * k) @ Ry(.05 * k - .10 * gape), feet, t, earflat=1.0 * k, jaw=jaw), k, .22 * k, .62 - .1 * k, k, 0.

# ---------------------------------------------------------------- fur
class Fur:
    def __init__(s, v, tri, W, n):
        a, b, c = v[tri[:, 0]], v[tri[:, 1]], v[tri[:, 2]]
        cr = np.cross(b - a, c - a); area = np.linalg.norm(cr, axis=1) / 2; mid = (a + b + c) / 3
        dens = np.where(mid[:, 0] > .75, 2.4, 1.0); dens = np.where(mid[:, 2] < .35, 1.8, dens)
        w = area * dens
        s.t = tri[rng.choice(len(tri), n, p=w / w.sum())]
        r1, r2 = np.sqrt(rng.random(n)), rng.random(n); s.b = np.stack([1 - r1, r1 * (1 - r2), r1 * r2], 1)
        p = s.mix(v); nr = norm(np.cross(v[s.t[:, 1]] - v[s.t[:, 0]], v[s.t[:, 2]] - v[s.t[:, 0]]))
        # keep eyes, nose, mouth, inner ear and paw soles free
        keep = (mouth(p) > .012) & (np.linalg.norm((p - V(1.462, 0, 1.590)) / V(.05, .055, .042), axis=1) > 1)
        for e in 'LR': keep &= np.linalg.norm(p - EYES[e], axis=1) > EYE_R * 1.035
        for e, y in (('L', 1), ('R', -1)):
            inn = ear(p, J['ear' + e] + V(.075, 0, .03), J['tip' + e] + V(.06, -.01 * y, -.06), .148, .014, 2.6)
            keep &= (inn > .008) | (rng.random(n) < .16)
        keep &= ~((p[:, 2] < .06) & (nr[:, 2] < -.6))
        s.t, s.b, p, nr = s.t[keep], s.b[keep], p[keep], nr[keep]; s.n = n = len(p)
        w = np.einsum('nk,nkj->nj', s.b, W[s.t])
        g = lambda *names: sum(w[:, BI[x]] for x in names)
        tail = g(*['tail%d' % i for i in range(NT)]); hd = g('head', 'jaw'); ears = g('earL', 'earR')
        legs = g(*[x + e for x in ('farm', 'paw', 'shin', 'foot') for e in 'LR']); upper = g('uarmL', 'uarmR', 'thighL', 'thighR')
        paws = g('pawL', 'pawR', 'footL', 'footR'); torso = np.clip(1 - tail - hd - ears - legs, 0, 1)
        nose = V(1.47, 0, 1.60); away = norm(p - nose); dn = np.linalg.norm(p - nose, axis=1)
        flow = torso[:, None] * V(-1, 0, -.35) + upper[:, None] * V(-.2, 0, -.9) + tail[:, None] * V(-1, 0, .1) + legs[:, None] * V(-.25, 0, -1) + hd[:, None] * away * 1.2 + ears[:, None] * V(-.1, 0, 1)
        flow = flow - paws[:, None] * V(-1.0, 0, -.4)     # toes: fur runs forward
        flow = norm(flow - nr * np.sum(flow * nr, 1, keepdims=True))
        chest = smooth(.45, .75, p[:, 0]) * smooth(1.35, 1.1, p[:, 2]) * smooth(.75, .95, p[:, 2])
        cheek = smooth(.18, .34, abs(p[:, 1])) * smooth(1.72, 1.5, p[:, 2])
        belly = smooth(.95, .8, p[:, 2]) * torso
        ln = torso * .135 + tail * .135 + legs * .075 + hd * (.022 + .062 * smooth(.08, .5, dn) + .05 * cheek) + ears * .035 + .085 * chest * torso + .02 * belly
        ln = ln * (1 - paws * .68)
        s.len = ln * rng.uniform(.62, 1.12, n) * np.where(rng.random(n) < .05, 1.3, 1)
        # comb direction and lock pattern stored in each triangle's own axes so they follow the skin
        wv = lambda f, k: np.sin(p @ (rng.normal(size=3) * f) + k)
        lock = np.stack([wv(16, i) + .6 * wv(31, i + 2) for i in range(3)], 1) * .16
        s.flow = s.local(v, norm(flow + lock + rng.normal(0, .10, (n, 3)))); s.rand = s.local(v, rng.normal(0, 1, (n, 3)))
        s.lift = (.34 + .10 * torso + .12 * tail - .10 * hd) * rng.uniform(.75, 1.25, n)
        ridge = smooth(.35, .95, nr[:, 2]) * torso; s.goose = np.clip(.50 * torso + .55 * ridge + 1.0 * tail + .30 * hd * smooth(.25, .5, dn) + .25 * legs, 0, 1.15)
        s.tail = tail
        dark = np.tile(V(.0009, .00095, .0012), (n, 1))
        if BOY:   # orange tabby: darker stripes, cream muzzle, chest, belly and toes
            wob = .035 * np.sin(p[:, 2] * 9 + 1) + .02 * np.sin(p[:, 1] * 17)
            body_s = np.sin((p[:, 0] + wob + .25 * abs(p[:, 1])) * 23); tail_s = np.sin(p[:, 0] * 25); leg_s = np.sin(p[:, 2] * 34 + 6 * p[:, 0])
            ang = np.arctan2(p[:, 1], p[:, 2] - 1.55); head_s = np.sin(abs(ang) * 15 + 1.2) * smooth(.22, .40, dn)
            st = smooth(.15, .75, body_s * torso + tail_s * tail + .9 * leg_s * (legs + upper * .8) + head_s * hd)
            cream = np.clip(hd * smooth(.27, .14, dn) + smooth(.93, .80, p[:, 2]) * torso * (1 - upper) + chest * torso * .9 + paws * smooth(.20, .10, p[:, 2]) + hd * smooth(1.44, 1.36, p[:, 2]), 0, 1)[:, None]
            c = V(.52, .135, .016) * (1 - st[:, None]) + V(.22, .042, .006) * st[:, None]
            dark = (c * (1 - cream) + V(.80, .60, .40) * cream) * rng.uniform(.8, 1.15, (n, 1))
        s.color = np.clip(dark, 0, .95)
    def mix(s, v): return np.einsum('nk,nkj->nj', s.b, v[s.t])
    def axes(s, v):
        a = v[s.t[:, 0]]; x = norm(v[s.t[:, 1]] - a); z = norm(np.cross(x, v[s.t[:, 2]] - a)); return np.stack([x, np.cross(z, x), z], 2)
    def local(s, v, d): return np.einsum('nji,nj->ni', s.axes(v), d)
    def strands(s, v, vn, puff, sway, K=7):
        A = s.axes(v); r = s.mix(v); n = norm(s.mix(vn)); f = np.einsum('nij,nj->ni', A, s.flow); rd = np.einsum('nij,nj->ni', A, s.rand)
        f = norm(f - n * np.sum(f * n, 1, keepdims=True)); g = (puff * s.goose)[:, None]; li = s.lift[:, None]
        start = norm(n * (li + .55 + 1.6 * g) + f * (1 - .80 * np.minimum(g, 1)) + rd * (.05 + .10 * g))
        bend = f * (.55 * (1 - .85 * np.minimum(g, 1))) - n * .20 * (1 - np.minimum(g, 1)) + V(0, 0, -.10) + rd * .06 + sway
        ln = (s.len * (1 + puff * s.goose * (.35 + .75 * s.tail)))[:, None, None]
        t = np.linspace(0, 1, K)[None, :, None]
        pts = r[:, None] + ln * (start[:, None] * t + bend[:, None] * t * t * .8)
        pts[..., 2] = np.maximum(pts[..., 2], .004); return pts

# ---------------------------------------------------------------- materials and scene
def mat(name, **kw):
    m = bpy.data.materials.new(name); m.use_nodes = True; b = m.node_tree.nodes['Principled BSDF']
    for k, x in kw.items(): b.inputs[k.replace('_', ' ')].default_value = x
    return m
def vcol(m, attr='Col'):
    n = m.node_tree.nodes.new('ShaderNodeVertexColor'); n.layer_name = attr
    m.node_tree.links.new(n.outputs[0], m.node_tree.nodes['Principled BSDF'].inputs['Base Color'])
def obj(name, v, faces, m, col=None):
    me = bpy.data.meshes.new(name); me.from_pydata(v.tolist(), [], faces.tolist() if hasattr(faces, 'tolist') else faces); me.update()
    me.polygons.foreach_set('use_smooth', np.ones(len(me.polygons), bool)); me.materials.append(m)
    if col is not None:
        a = me.color_attributes.new('Col', 'FLOAT_COLOR', 'POINT'); a.data.foreach_set('color', np.c_[col, np.ones(len(col))].astype(np.float32).ravel())
    o = bpy.data.objects.new(name, me); bpy.context.collection.objects.link(o); return o
def setv(o, v): o.data.vertices.foreach_set('co', v.astype(np.float32).ravel()); o.data.update()
def sphere(nu=96, nv=64):
    """unit sphere, pole along +X"""
    th = np.linspace(0, math.pi, nv + 1)[:, None]; ph = np.arange(nu)[None] * TAU / nu
    v = np.stack([np.cos(th) * np.ones_like(ph), np.sin(th) * np.sin(ph), np.sin(th) * np.cos(ph)], -1).reshape(-1, 3)
    q = [(i * nu + j, (i + 1) * nu + j, (i + 1) * nu + (j + 1) % nu, i * nu + (j + 1) % nu) for i in range(nv) for j in range(nu)]
    return v, q
def curves(name, m, n, K, rad):
    c = bpy.data.hair_curves.new(name); c.add_curves([K] * n); r = c.attributes.get('radius') or c.attributes.new('radius', 'FLOAT', 'POINT')
    r.data.foreach_set('value', np.asarray(rad, np.float32).ravel()); c.materials.append(m)
    o = bpy.data.objects.new(name, c); bpy.context.collection.objects.link(o); return o
def setc(o, p): o.data.attributes['position'].data.foreach_set('vector', p.astype(np.float32).ravel()); o.data.update_tag()

def iris(v, pupil):
    ang = np.arctan2(v[:, 1], v[:, 2]); r = np.arccos(np.clip(v[:, 0], -1, 1)) / 1.12      # 1 = iris edge
    pu = np.sqrt((v[:, 1] / (pupil * .92)) ** 2 + (v[:, 2] / .74) ** 2)
    fib = .5 + .5 * np.sin(ang * 37 + 3 * np.sin(ang * 5)) * np.sin(ang * 23 + 1)
    col = (V(.42, .50, .03) if BOY else V(.015, .17, .80)) * (1 - r[:, None] * .35) + (V(.35, .16, .01) if BOY else V(.05, .32, .35)) * (np.exp(-((pu - 1.1) / .25) ** 2))[:, None]
    col = col * (.70 + .5 * fib[:, None])
    col = col * (1 - smooth(.80, 1.0, r))[:, None] + V(.004, .008, .02) * smooth(.80, 1.0, r)[:, None]
    return np.clip(col * smooth(.94, 1.04, pu)[:, None], 0.0005, 1)

def area(name, loc, target, size, power, color=(1, 1, 1)):
    from mathutils import Vector
    l = bpy.data.lights.new(name, 'AREA'); l.size = size; l.energy = power; l.color = color
    o = bpy.data.objects.new(name, l); o.location = loc; o.rotation_euler = (Vector(target) - Vector(loc)).to_track_quat('-Z', 'Y').to_euler(); bpy.context.collection.objects.link(o)

GAZE = {'sit': -.24, 'walk': -.36, 'run': -.34, 'hiss': -.36, 'sleep': 0, 'eat': 0, 'lick': -.1, 'pet': -.15, 'rub': 0, 'groomed': 0, 'petted': 0, 'lean': 0, 'sitdown': -.24, 'liedown': -.1, 'grumpy': -.30}

def main():
    from mathutils import Vector
    t0 = time.time()
    for o in list(bpy.data.objects): bpy.data.objects.remove(o)
    sc = bpy.context.scene; sc.render.engine = 'CYCLES'; cy = sc.cycles
    pr = bpy.context.preferences.addons['cycles'].preferences; pr.compute_device_type = 'OPTIX'; pr.get_devices()
    for d in pr.devices: d.use = d.type == 'OPTIX'
    cy.device = 'GPU'; cy.samples = SAMPLES; cy.use_denoising = True; cy.denoiser = 'OPENIMAGEDENOISE'; cy.max_bounces = 10; cy.transparent_max_bounces = 16
    sc.render.resolution_x = sc.render.resolution_y = SIZE; sc.render.film_transparent = True; sc.render.image_settings.file_format = 'PNG'; sc.render.image_settings.color_mode = 'RGBA'
    sc.view_settings.view_transform = 'AgX'; sc.view_settings.look = 'AgX - Medium High Contrast'
    w = sc.world or bpy.data.worlds.new('w'); sc.world = w; w.use_nodes = True; w.node_tree.nodes['Background'].inputs[0].default_value = (.55, .65, .85, 1); w.node_tree.nodes['Background'].inputs[1].default_value = .35
    area('key', (5, -4.5, 6), (0, 0, 1), 2.5, 900, (1, .98, .95)); area('rimL', (-4.5, -3.5, 4.5), (0, 0, 1.1), 1.6, 900, (.75, .87, 1)); area('rimR', (-3.5, 5, 4), (0, 0, 1.2), 1.8, 1100, (.86, .92, 1)); area('front', (7, 1.5, 2.2), (0, 0, 1.2), 2.5, 260)
    v, q = build_mesh(); W = weights(v); tri = np.r_[q[:, [0, 1, 2]], q[:, [0, 2, 3]]]
    print('mesh', len(v), 'verts', round(time.time() - t0, 1), 's')
    col = np.tile(V(.20, .075, .02) if BOY else V(.006, .006, .007), (len(v), 1))
    inear = np.zeros(len(v))
    for e, y in (('L', 1), ('R', -1)): inear = np.maximum(inear, smooth(.012, .0, ear(v, J['ear' + e] + V(.075, 0, .03), J['tip' + e] + V(.06, -.01 * y, -.06), .148, .014, 2.6)))
    col += inear[:, None] * (V(.45, .20, .16) if BOY else V(.10, .045, .045)); pink = smooth(.010, .002, mouth(v))[:, None] * V(.50, .10, .11)
    pads = (v[:, 2] < .035); col[pads] = V(.50, .22, .19) if BOY else V(.022, .013, .015)
    skin = mat('skin', Roughness=.55); vcol(skin); bodyo = obj('body', v, q, skin, col)
    fur = Fur(v, tri, W, HAIRS)
    hm = bpy.data.materials.new('fur'); hm.use_nodes = True; nt = hm.node_tree; nt.nodes.clear(); h = nt.nodes.new('ShaderNodeBsdfHairPrincipled'); outn = nt.nodes.new('ShaderNodeOutputMaterial'); nt.links.new(h.outputs[0], outn.inputs[0])
    h.parametrization = 'COLOR'; h.inputs['Color'].default_value = (.0009, .00095, .0012, 1)
    for k, x in {'Melanin': 1.0, 'Melanin Redness': 0.0, 'Roughness': .28, 'Radial Roughness': .35, 'Coat': .15, 'Random Roughness': .3, 'Random Color': .05}.items():
        if k in h.inputs: h.inputs[k].default_value = x
    at = nt.nodes.new('ShaderNodeAttribute'); at.attribute_name = 'coat'; nt.links.new(at.outputs['Color'], h.inputs['Color'])
    if 'Tint' in h.inputs: h.inputs['Tint'].default_value = (.55, .62, .8, 1)
    K = 7; prof = np.linspace(1, .08, K) ** .7; furo = curves('fur', hm, fur.n, K, np.tile(prof * .0030, (fur.n, 1)) * rng.uniform(.7, 1.15, (fur.n, 1)))
    ca = furo.data.attributes.new('coat', 'FLOAT_COLOR', 'CURVE'); ca.data.foreach_set('color', np.c_[fur.color, np.ones(fur.n)].astype(np.float32).ravel())

    # short fur and a curved lash line that only show while the eyes are shut
    nl = 2600; ld = norm(np.c_[rng.uniform(.25, 1, nl), rng.uniform(-1, 1, nl), rng.uniform(-1, 1, nl)]); lash_u = np.linspace(-1, 1, 9)
    lash_d = norm(np.c_[np.full(9, .80), lash_u * .62, -.10 - .26 * (1 - lash_u ** 2)])
    LF, LL = [], []
    for e, y in (('L', 1), ('R', -1)):
        R = Rz(.16 * y); d = ld @ R.T; b = EYES[e] + EYE_R * 1.035 * d; fl = norm(b - V(1.47, 0, 1.60)); fl = norm(fl - d * np.sum(fl * d, 1, keepdims=True) + d * .35 + rng.normal(0, .1, d.shape))
        LF.append(b[:, None] + .05 * fl[:, None] * np.linspace(0, 1, 4)[None, :, None]); LL.append(EYES[e] + EYE_R * 1.10 * (lash_d @ R.T))
    LF = np.concatenate(LF).reshape(-1, 3); LL = np.concatenate(LL)
    lidfur = curves('lidfur', hm, 2 * nl, 4, np.tile(np.array([1, .8, .5, .1]) * .0032, (2 * nl, 1)))
    lc = np.tile(V(.52, .135, .016) if BOY else V(.0009, .00095, .0012), (2 * nl, 1)); lidfur.data.attributes.new('coat', 'FLOAT_COLOR', 'CURVE').data.foreach_set('color', np.c_[lc, np.ones(2 * nl)].astype(np.float32).ravel())
    lash = curves('lash', mat('lash', Base_Color=(.05, .014, .006, 1) if BOY else (.16, .17, .20, 1), Roughness=.7), 2, 9, np.tile((1 - .75 * lash_u ** 4) * .012, (2, 1)))
    sv, sq = sphere(); em = mat('eye', Roughness=.12, Coat_Weight=1., Coat_Roughness=.01); vcol(em)
    eb = em.node_tree.nodes['Principled BSDF']; em.node_tree.links.new([n for n in em.node_tree.nodes if n.type == 'VERTEX_COLOR'][0].outputs[0], eb.inputs['Emission Color']); eb.inputs['Emission Strength'].default_value = .28
    eyes = {e: obj('eye' + e, sv, sq, em, iris(sv, .6)) for e in 'LR'}
    lv = sv[(sv[:, 2] > -.02)]; lidm = mat('lid', Base_Color=(.38, .13, .025, 1) if BOY else (.011, .011, .013, 1), Roughness=.9, Specular_IOR_Level=.15)
    idx = -np.ones(len(sv), int); idx[sv[:, 2] > -.02] = np.arange(len(lv)); lf = [tuple(idx[list(f)]) for f in sq if min(idx[list(f)]) >= 0]
    lids = {(e, k): obj('lid', lv, lf, lidm) for e in 'LR' for k in (1, -1)}
    nv = sv * V(.034, .050, .034); nv[:, 1] *= .62 + .38 * smooth(-.03, .02, nv[:, 2]); nv += V(1.462, 0, 1.590)
    nose = obj('nose', nv, sq, mat('nose', Base_Color=(.62, .24, .20, 1) if BOY else (.035, .02, .022, 1), Roughness=.32, Coat_Weight=.3))
    tonv = sv * V(.13, .060, .015) + V(1.30, 0, 1.462); tongue = obj('tongue', tonv, sq, mat('tongue', Base_Color=(.62, .16, .18, 1), Roughness=.35))
    def spike(base, d, l, r, n=12):
        d = norm(d); a = norm(np.cross(d, V(0, 1, .1))); b = np.cross(d, a); ring = [base + r * (1 - u) ** .7 * (math.cos(i * TAU / n) * a + math.sin(i * TAU / n) * b) + d * l * u for u in (0, .35, .7, .93, 1.) for i in range(n)]
        return np.array(ring), [(k * n + i, k * n + (i + 1) % n, (k + 1) * n + (i + 1) % n, (k + 1) * n + i) for k in range(4) for i in range(n)]
    tm = mat('teeth', Base_Color=(.85, .80, .68, 1), Roughness=.25); teeth = []
    for y in (1, -1):
        teeth += [('head', *spike(V(1.415, .058 * y, 1.505), V(.12, 0, -1), .095, .017)), ('jaw', *spike(V(1.400, .047 * y, 1.455), V(.12, 0, 1), .07, .014))]
        for i in range(3): teeth.append(('head', *spike(V(1.435, (.010 + .014 * i) * y, 1.500), V(0, 0, -1), .022, .007)))
    teeth = [(b, tv, obj('tooth', tv, tf, tm)) for b, tv, tf in teeth]
    wh = []   # whiskers: base, direction, length
    for y in (1, -1):
        for r_ in range(3):
            for c_ in range(4): wh.append((V(1.41 - .028 * c_, (.105 + .012 * c_) * y, 1.565 - .025 * r_), norm(V(.10 - .16 * c_, y, .22 - .20 * r_)), .50 - .03 * c_))
        for i in range(2): wh.append((V(1.29, (.15 + .035 * i) * y, 1.86), norm(V(.55, (.35 + .2 * i) * y, .9)), .24 - .05 * i))
    wt = np.linspace(0, 1, 9)[None, :, None]; wb = np.array([a for a, _, _ in wh])[:, None]; wd = np.array([a for _, a, _ in wh])[:, None]; wl = np.array([a for _, _, a in wh])[:, None, None]
    WH = wb + wl * (wd * wt + V(-.18, 0, -.16) * wt ** 2); who = curves('whiskers', mat('whisker', Base_Color=(.60, .62, .66, 1), Roughness=.35), len(wh), 9, np.tile(np.linspace(.0024, .0005, 9), (len(wh), 1)))
    cam = bpy.data.cameras.new('cam'); co = bpy.data.objects.new('cam', cam); bpy.context.collection.objects.link(co); sc.camera = co

    for job in JOBS:
        action, _, fs = job.partition(':')
        frames = [int(x) for x in fs.split(',')] if fs and '-' not in fs else range(*(lambda a, b: (int(a), int(b) + 1))(*fs.split('-'))) if fs else range(FRAMES[action])
        loc, tgt, span = (4.4, -6.5, 1.9), (-.10, 0, 1.22), 4.1; co.location = loc; dv = Vector(tgt) - Vector(loc); co.rotation_euler = dv.to_track_quat('-Z', 'Y').to_euler(); cam.lens = 36 * dv.length / span
        for f in frames:
            t1 = time.time(); T, puff, blink, pupil, anger, lick = pose(action, f)
            M = np.array([T[n][0] for n in NAMES]); O = np.array([T[n][1] for n in NAMES])
            pv = np.einsum('vb,bij,vj->vi', W, M, v, optimize=True) + W @ O; pv[:, 2] = np.maximum(pv[:, 2], 0)
            ap = lambda b, p: p @ T[b][0].T + T[b][1]
            fn = np.cross(pv[tri[:, 1]] - pv[tri[:, 0]], pv[tri[:, 2]] - pv[tri[:, 0]]); vn = np.zeros_like(pv)
            for k in range(3): np.add.at(vn, tri[:, k], fn)
            setv(bodyo, pv); wind = {'run': V(-.22, 0, .02 * math.sin(f)), 'walk': V(-.03, 0, 0)}.get(action, V(0, 0, 0))
            setc(furo, fur.strands(pv, norm(vn), puff, wind)); setv(nose, ap('head', nv)); tv = tonv + V(.115 * lick, 0, .008 * lick); past = np.maximum(tv[:, 0] - 1.42, 0); tv[:, 2] -= lick * 3.2 * past ** 2 + .25 * lick * past; tv[:, 1] *= 1 + 1.2 * past; setv(tongue, ap('jaw', tv)); setc(who, ap('head', WH.reshape(-1, 3))); setc(lidfur, ap('head', LF)); setc(lash, ap('head', LL)); lidfur.hide_render = lash.hide_render = blink < .85
            opened = float(np.clip((math.asin(-(T['head'][0].T @ T['jaw'][0])[2, 0]) + .05) / .2, 0, 1))
            bodyo.data.color_attributes['Col'].data.foreach_set('color', np.c_[col + pink * opened, np.ones(len(v))].astype(np.float32).ravel())
            tongue.hide_render = opened < .05 and lick < .05
            for b, tv, o in teeth: setv(o, ap(b, tv)); o.hide_render = opened < .05 or lick > .01
            for e, y in (('L', 1), ('R', -1)):
                look = Rz(.11 * y + GAZE[action]) @ Ry(-.02); setv(eyes[e], ap('head', EYES[e] + EYE_R * .985 * sv @ look.T))
                eyes[e].data.color_attributes['Col'].data.foreach_set('color', np.c_[iris(sv, pupil), np.ones(len(sv))].astype(np.float32).ravel())
                for k in (1, -1):    # lids swing shut over the eye from above and below
                    a = (-(.74 - .82 * blink) if k == 1 else (.90 - .92 * blink)); R = Rz(.16 * y) @ Rx((.12 + .38 * anger) * y) @ Ry(a); base = lv * V(1, 1, k)
                    setv(lids[e, k], ap('head', EYES[e] + EYE_R * 1.03 * base @ R.T))
            sc.render.filepath = os.path.join(OUT, CAT, action, '%03d.png' % f); bpy.ops.render.render(write_still=True)
            print('done', action, f, round(time.time() - t1, 1), 's', flush=True)
main()
