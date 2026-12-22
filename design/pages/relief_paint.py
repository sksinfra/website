# relief_paint.py <dir> <out.png> [theme]   paints the relief map: a slab of land, the ten states raised on it
import sys, json, numpy as np, cv2
from PIL import Image
d, out, theme = sys.argv[1], sys.argv[2], (sys.argv[3] if len(sys.argv) > 3 else 't1')
z = np.load(d + '/relief.npz'); h = z['h'].astype(np.float32); land = z['land'].astype(np.float32) / 255; on = z['on'].astype(np.float32) / 255
H, W = h.shape; T = d + '/../assets/tex/'
def lin(c): c = np.array([int(c[i:i + 2], 16) for i in (1, 3, 5)], np.float32) / 255; return c ** 2.2
def noise(s, seed):
    r = np.random.default_rng(seed).random((H // 4, W // 4)).astype(np.float32); r = cv2.GaussianBlur(r, (0, 0), s / 4); r = (r - r.mean()) / r.std(); return cv2.resize(r, (W, H), interpolation=cv2.INTER_CUBIC)
up = np.maximum(h, 0.)
# shape: high mountains held back so the Deccan and the Vindhyas still read
e = 26 * up ** .56
def normal(e, k):
    gx = cv2.Scharr(e, cv2.CV_32F, 1, 0) / 32; gy = cv2.Scharr(e, cv2.CV_32F, 0, 1) / 32; n = np.stack([-gx * k, -gy * k, np.ones_like(gx)], -1); return n / np.linalg.norm(n, axis=-1, keepdims=True)
n = normal(cv2.GaussianBlur(e, (0, 0), 1.0), .045) * .55 + normal(cv2.GaussianBlur(e, (0, 0), 4), .085) * .45; n /= np.linalg.norm(n, axis=-1, keepdims=True)
L = np.array([-.60, -.56, .58]); L /= np.linalg.norm(L); sun = np.clip((n * L).sum(-1), 0, 1) / L[2]
ao = np.ones_like(h)
for s, k in ((3, .0016), (9, .0022), (28, .0020)): ao *= np.clip(1 - np.maximum(cv2.GaussianBlur(e, (0, 0), s) - e, 0) * k, .45, 1)
# colour by height, wetness from the noise and the map's own geography
K, MX, MY = 2.0, 40, 30; X, Y = np.meshgrid((np.arange(W) / K - MX) / 1000, (np.arange(H) / K - MY) / 1148)
stops = [(0, '#5f7d45'), (120, '#6f8a4a'), (300, '#8d9152'), (550, '#a38a55'), (900, '#8c7a4c'), (1700, '#66703f'), (2800, '#6d6a50'), (4000, '#8d8475'), (5000, '#d9dcd8'), (7000, '#f4f6f5')]
hs = np.array([a for a, _ in stops], np.float32); cs = np.stack([lin(c) for _, c in stops]); q = up + noise(14, 1) * (12 + up * .05)
col = np.stack([np.interp(q, hs, cs[:, i]) for i in range(3)], -1).astype(np.float32)
sand = np.exp(-(((X - .14) / .16) ** 2 + ((Y - .36) / .10) ** 2)) * 1.1; ghats = np.exp(-((X - (.17 + .13 * np.clip((Y - .55) / .45, 0, 1))) / .035) ** 2) * (Y > .5); east = np.clip((X - .72) / .12, 0, 1)
for w, c in ((sand, '#c9a872'), (ghats * .75, '#4f6f38'), (east * .7, '#4d7040')): w = np.clip(w + noise(20, 5) * .06 * w, 0, 1)[..., None] * (up < 3200)[..., None]; col = col * (1 - w) + lin(c) * w
col *= (1 + .05 * noise(6, 9) + .03 * noise(40, 4))[..., None]
act = np.clip(on.sum(0), 0, 1); 
def lit(c, a=.50): return c * ((sun * .78 + .02)[..., None] * np.array([1.08, 1.0, .88]) + (a * ao)[..., None] * np.array([.90, .98, 1.10]))
calm = {'t1': '#aab09c', 't2': '#c4ab82', 't3': '#a9b5ad'}[theme]; g = col.mean(-1, keepdims=True); rest = lin(calm) * (.72 + .28 * g / .18) * .92
top_on, top_off = lit(col * 1.12), lit(rest)
# the slab
def shift(m, k): return np.roll(m, k, 0) if k else m
S0, S1 = 30, 13                                             # thickness of the land, height of the raised states, in pixels
img = np.zeros((H, W, 4), np.float32)
def over(rgb, a):
    a = a[..., None]; img[..., :3] = rgb * a + img[..., :3] * (1 - a); img[..., 3:] = a + img[..., 3:] * (1 - a)
sh = cv2.GaussianBlur(np.roll(land, (S0 + 26, 20), (0, 1)), (0, 0), 20) * .34; img[..., 3] = sh; img[..., :3] = lin('#1c261f')
sh = cv2.GaussianBlur(np.roll(land, (S0 + 6, 5), (0, 1)), (0, 0), 6) * .30; img[..., 3] = 1 - (1 - img[..., 3]) * (1 - sh)
soil = np.asarray(Image.open(T + 'farm_soil/Diffuse.jpg').convert('RGB')).astype(np.float32) / 255; soil = cv2.resize(soil, (700, 700), interpolation=cv2.INTER_AREA); soil = np.tile(soil, (H // 700 + 1, W // 700 + 1, 1))[:H, :W] ** 2.2
soil = soil / soil.mean((0, 1)) * lin('#8a6a49')
gx = cv2.GaussianBlur(cv2.Scharr(cv2.GaussianBlur(land, (0, 0), 5), cv2.CV_32F, 1, 0), (0, 0), 3); face = np.clip(.62 - gx / (np.abs(gx).max() + 1e-6) * .5, .3, 1.05)[..., None]
for k in range(S0, 0, -1): over(soil * face * (1.0 if k > 5 else .55 + .09 * k) * (1.08 - .02 * (k > 18) * (k - 18)), shift(land, k))
over(top_off, land)
s = cv2.GaussianBlur(np.roll(act, (9, 8), (0, 1)), (0, 0), 7) * land * .42; img[..., :3] *= (1 - s)[..., None]
gx = cv2.GaussianBlur(cv2.Scharr(cv2.GaussianBlur(act, (0, 0), 4), cv2.CV_32F, 1, 0), (0, 0), 2); face = np.clip(.8 - gx / (np.abs(gx).max() + 1e-6) * .5, .4, 1.2)[..., None]
side = {'t1': '#3b4141', 't2': '#7a5a37', 't3': '#0b5a3e'}[theme]
for k in range(0, S1): over(np.broadcast_to(lin(side), img[..., :3].shape) * face, shift(act, -k))
up_ = lambda a: np.roll(a, -S1, 0)
over(up_(top_on), up_(act))
# hairlines between the raised states, and a light edge
edge = np.zeros((H, W), np.float32)
for m in on: g = np.abs(cv2.GaussianBlur(m, (0, 0), 1.2) - .5); edge = np.maximum(edge, np.clip(1 - g / .30, 0, 1))
over(np.broadcast_to(lin('#f3f1e6'), img[..., :3].shape), up_(edge) * .85)
rgb = np.clip(img[..., :3] / np.maximum(1, 1), 0, 1); rgb = rgb / (rgb * .10 + .90 + .02); rgb = np.clip(rgb, 0, 1) ** (1 / 2.2)
ramp = np.clip((H - 1 - np.arange(H)) / 70., 0, 1)[:, None]; solid = np.clip(sum(shift(land, k) for k in range(0, S0 + 1, 3)), 0, 1); img[..., 3] = np.maximum(img[..., 3] * ramp, solid)
Image.fromarray((np.dstack([rgb, np.clip(img[..., 3], 0, 1)]) * 255 + .5).astype(np.uint8), 'RGBA').save(out)
