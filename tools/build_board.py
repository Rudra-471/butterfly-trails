"""Build board art + track geometry for Butterfly Trails.

Usage: python3 build_board.py <project_dir>
Reads  assets/butterfly-source.png
Writes assets/butterfly-board.webp, js/board-data.js, and a preview PNG in the scratchpad.
"""
import json, sys, os
import numpy as np
from PIL import Image, ImageDraw, ImageFilter
from scipy import ndimage as nd
import matplotlib
matplotlib.use("Agg")
import matplotlib.pyplot as plt

proj = sys.argv[1]
scratch = os.path.join(proj, "tools")
src = Image.open(os.path.join(proj, "assets/butterfly-source.png")).convert("RGB")
im = np.array(src).astype(float)
H, W, _ = im.shape

# ---------- wing mask ----------
bgc = im[5, 5]
cand = np.abs(im - bgc).sum(2) < 40
lab, _ = nd.label(cand)
border = set(np.unique(np.concatenate([lab[0], lab[-1], lab[:, 0], lab[:, -1]]))) - {0}
bg = np.isin(lab, list(border))
wing = nd.binary_fill_holes(~bg)
wing = nd.binary_opening(wing, iterations=1)

CX = 556.5
YJ = 705.0

# ---------- board art: richer, jewel-toned version on transparent bg ----------
hsv = np.array(src.convert("HSV")).astype(float)
h, s, v = hsv[..., 0], hsv[..., 1] / 255, hsv[..., 2] / 255
s2 = np.clip(s * 1.3 + 0.08, 0, 1)
v2 = np.clip(v ** 2.1 * 0.86, 0, 1)
rich = Image.merge("HSV", [Image.fromarray(a.astype(np.uint8)) for a in (h, s2 * 255, v2 * 255)]).convert("RGB")
alpha = Image.fromarray((wing * 255).astype(np.uint8)).filter(ImageFilter.GaussianBlur(0.8))
rich.putalpha(alpha)
rich.save(os.path.join(proj, "assets/butterfly-board.webp"), "WEBP", quality=86, method=6)

# ---------- track geometry ----------
START = (CX, 250.0)
JUNCTION = (CX, YJ)
FINISH = (CX, 1238.0)

yy, xx = np.mgrid[0:H, 0:W]
quads = {
    "UL": wing & (xx < CX) & (yy < YJ),
    "UR": wing & (xx > CX) & (yy < YJ),
    "LL": wing & (xx < CX) & (yy > YJ),
    "LR": wing & (xx > CX) & (yy > YJ),
}


def arc_for(quad, d):
    m = quads[quad]
    dist = nd.distance_transform_edt(m)
    fig = plt.figure()
    cs = plt.contour(dist, levels=[d])
    segs = cs.allsegs[0]
    plt.close(fig)
    seg = max(segs, key=len)
    left = quad.endswith("L")
    margin = 14
    keep = (seg[:, 0] < CX - d - margin) if left else (seg[:, 0] > CX + d + margin)
    # rotate so the removed run sits at the array ends
    idx = np.nonzero(~keep)[0]
    if len(idx):
        seg = np.roll(seg, -idx[-1] - 1, axis=0)
        keep = np.roll(keep, -idx[-1] - 1)
    seg = seg[keep]
    # orient: start at the end nearer the top
    if seg[0, 1] > seg[-1, 1]:
        seg = seg[::-1]
    # light smoothing
    k = 9
    pad = np.pad(seg, ((k, k), (0, 0)), mode="edge")
    ker = np.ones(2 * k + 1) / (2 * k + 1)
    seg = np.stack([np.convolve(pad[:, i], ker, "valid") for i in range(2)], 1)
    return seg


def resample(poly, step):
    d = np.r_[0, np.cumsum(np.hypot(*np.diff(poly, axis=0).T))]
    n = max(2, int(d[-1] / step))
    t = np.linspace(0, d[-1], n + 1)
    return np.stack([np.interp(t, d, poly[:, 0]), np.interp(t, d, poly[:, 1])], 1)


def place(poly, a, b, count, clear_a, clear_b):
    full = np.vstack([a, poly, b])
    d = np.r_[0, np.cumsum(np.hypot(*np.diff(full, axis=0).T))]
    t = np.linspace(clear_a, d[-1] - clear_b, count)
    pts = np.stack([np.interp(t, d, full[:, 0]), np.interp(t, d, full[:, 1])], 1)
    return full, pts


OUTER, INNER = 40, 118
TRACKS = {  # colour: (upper quad, depth, lower quad, depth)
    "pink": ("UL", OUTER, "LR", OUTER),
    "orange": ("UL", INNER, "LR", INNER),
    "blue": ("UR", OUTER, "LL", OUTER),
    "green": ("UR", INNER, "LL", INNER),
}
HUB_CLEAR = {"start": 50, "junction": 62, "finish": 58}

out = {"viewBox": [W, H], "start": START, "junction": JUNCTION, "finish": FINISH, "tracks": {}}
for colour, (uq, ud, lq, ld) in TRACKS.items():
    up = arc_for(uq, ud)
    lo = arc_for(lq, ld)
    up_full, up_pts = place(up, START, JUNCTION, 23, HUB_CLEAR["start"], HUB_CLEAR["junction"])
    lo_full, lo_pts = place(lo, JUNCTION, FINISH, 23, HUB_CLEAR["junction"], HUB_CLEAR["finish"])
    spaces = [START] + up_pts.tolist() + [JUNCTION] + lo_pts.tolist() + [FINISH]
    gaps_up = np.hypot(*np.diff(up_pts, axis=0).T)
    gaps_lo = np.hypot(*np.diff(lo_pts, axis=0).T)
    print(colour, "spacing up %.1f lo %.1f" % (gaps_up.min(), gaps_lo.min()))
    out["tracks"][colour] = {
        "spaces": [[round(x, 1), round(y, 1)] for x, y in spaces],
        "ribbon": [[round(x, 1), round(y, 1)] for x, y in resample(up_full, 10)]
        + [[round(x, 1), round(y, 1)] for x, y in resample(lo_full, 10)][1:],
    }


# ---------- relax tokens so neighbouring tracks never overlap ----------
HUBS = np.array([START, JUNCTION, FINISH])
HUB_MIN, TOK_MIN, STEP_MIN = 64.0, 42.0, 40.0
names = list(out["tracks"].keys())
P = np.array([[p for i, p in enumerate(out["tracks"][c]["spaces"]) if i not in (0, 24, 48)] for c in names], float)  # (4,46,2)
# seed: near each hub, push outer tracks to the wing-edge side and inner tracks to the body side
OUTER_SET = {"pink", "blue"}
for ci, c in enumerate(names):
    sgn = 1 if c in OUTER_SET else -1
    for k, w in enumerate((26, 16, 8)):
        P[ci, k, 1] -= sgn * w          # spaces 1..3: outer goes up
        P[ci, 22 - k, 1] += sgn * w     # spaces 23..21: outer goes down
        P[ci, 23 + k, 1] -= sgn * w     # spaces 25..27: outer goes up
        P[ci, 45 - k, 1] += sgn * w     # spaces 47..45: outer goes down
anchor = P.copy()
def seq(ci):
    t = out["tracks"][names[ci]]["spaces"]
    return np.vstack([t[0], P[ci, :23], t[24], P[ci, 23:], t[48]])
for it in range(400):
    F = np.zeros_like(P)
    flat = P.reshape(-1, 2)
    diff = flat[:, None, :] - flat[None, :, :]
    dist = np.hypot(diff[..., 0], diff[..., 1]) + np.eye(len(flat)) * 1e9
    tr = np.repeat(np.arange(4), 46)
    idx = np.tile(np.arange(46), 4)
    same_adj = (tr[:, None] == tr[None, :]) & (np.abs(idx[:, None] - idx[None, :]) <= 1)
    need = np.where(same_adj, STEP_MIN, TOK_MIN)
    over = np.clip(need - dist, 0, None)
    push = (diff / dist[..., None]) * (over[..., None] * 0.5)
    F += push.sum(1).reshape(P.shape)
    for hx, hy in HUBS:
        dv = P - [hx, hy]; dd = np.hypot(dv[..., 0], dv[..., 1])
        o = np.clip(HUB_MIN - dd, 0, None)
        F += dv / dd[..., None] * o[..., None]
    # even spacing along each track
    for ci in range(4):
        S = seq(ci)
        mid = (S[:-2] + S[2:]) / 2
        mid = np.delete(mid, 23, axis=0)  # drop junction centre
        F[ci] += (mid - P[ci]) * 0.03
    F += (anchor - P) * 0.03
    P += F
for ci, c in enumerate(names):
    sp = out["tracks"][c]["spaces"]
    pts = P[ci].tolist()
    out["tracks"][c]["spaces"] = [sp[0]] + [[round(x, 1), round(y, 1)] for x, y in pts[:23]] + [sp[24]] + [[round(x, 1), round(y, 1)] for x, y in pts[23:]] + [sp[48]]
    del out["tracks"][c]["ribbon"]

# min distance between tokens of different tracks
allpts = []
for c, t in out["tracks"].items():
    for i, p in enumerate(t["spaces"]):
        if i not in (0, 24, 48):
            allpts.append((c, i, p))
best = 1e9
for i in range(len(allpts)):
    for j in range(i + 1, len(allpts)):
        if allpts[i][0] != allpts[j][0]:
            dd = np.hypot(allpts[i][2][0] - allpts[j][2][0], allpts[i][2][1] - allpts[j][2][1])
            if dd < best:
                best, pair = dd, (allpts[i][:2], allpts[j][:2])
print("closest cross-track tokens %.1f" % best, pair)

os.makedirs(os.path.join(proj, "js"), exist_ok=True)
with open(os.path.join(proj, "js/board-data.js"), "w") as f:
    f.write("// Generated from assets/butterfly-source.png — track geometry in image pixels.\n")
    f.write("window.BOARD_DATA = " + json.dumps(out, separators=(",", ":")) + ";\n")

# ---------- preview ----------
prev = Image.new("RGB", (W, H), (11, 34, 40))
prev.paste(rich, (0, 0), rich)
dr = ImageDraw.Draw(prev)
cols = {"pink": (244, 114, 160), "orange": (247, 163, 76), "blue": (96, 170, 235), "green": (110, 200, 120)}
for c, t in out["tracks"].items():
    dr.line([tuple(p) for p in t["spaces"]], fill=cols[c], width=5)
    for i, (x, y) in enumerate(t["spaces"]):
        if i in (0, 24, 48):
            continue
        dr.ellipse([x - 18, y - 18, x + 18, y + 18], fill=(250, 240, 240), outline=cols[c], width=4)
        dr.text((x - 6, y - 6), str(i), fill=(30, 30, 30))
for p in (START, JUNCTION, FINISH):
    dr.ellipse([p[0] - 40, p[1] - 40, p[0] + 40, p[1] + 40], outline=(230, 200, 120), width=5)
prev.save(os.path.join(scratch, "preview.png"))
print("ok")
