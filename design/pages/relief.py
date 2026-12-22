# relief.py <tile dir> <map-data.js> <outdir>   shaded relief of India from open elevation tiles, in the site's own map projection
import sys, re, json, numpy as np, cv2
from PIL import Image
tiles, geo, out = sys.argv[1:4]
xs, ys = range(87, 99), range(48, 63)
E = np.zeros((256 * len(ys), 256 * len(xs)), np.float32)
for i, y in enumerate(ys):
    for j, x in enumerate(xs):
        a = np.asarray(Image.open(f'{tiles}/{x}_{y}.png').convert('RGB')).astype(np.float32)
        E[i * 256:(i + 1) * 256, j * 256:(j + 1) * 256] = a[..., 0] * 256 + a[..., 1] + a[..., 2] / 256 - 32768
s = open(geo).read()
P = {k: float(v) for k, v in re.findall(r'(\w+): (-?[\d.]+)', re.search(r'proj: \{([^}]+)\}', s).group(1))}
names = json.loads('[' + re.search(r'states: \[([^\]]+)\]', s).group(1) + ']')
outline = re.search(r'outline: "([^"]+)"', s).group(1); states = json.loads(re.search(r'stateOutlines: (\[[^\]]+\])', s, re.S).group(1))
K, MX, MY = 2.0, 40, 30                                     # pixels per map unit, margin in map units
W, H = int((1000 + 2 * MX) * K), int((1148 + 2 * MY) * K)
px, py = np.meshgrid(np.arange(W, dtype=np.float64), np.arange(H, dtype=np.float64)); x = px / K - MX; y = py / K - MY
a = x / P['scale'] + P['minx']; b = P['rho0'] - (P['maxy'] - y / P['scale']); rho = np.hypot(a, b); th = np.arctan2(a, b)
lon = th / P['n'] + P['lam0']; lat = 2 * np.arctan((P['F'] / rho) ** (1 / P['n'])) - np.pi / 2
n = 2 ** 7 * 256; wx = (np.degrees(lon) + 180) / 360 * n - xs[0] * 256; wy = (1 - np.arcsinh(np.tan(lat)) / np.pi) / 2 * n - ys[0] * 256
h = cv2.remap(cv2.GaussianBlur(E, (0, 0), .8), wx.astype(np.float32) - .5, wy.astype(np.float32) - .5, cv2.INTER_CUBIC, borderMode=cv2.BORDER_REPLICATE)
def mask(d, ss=4):
    m = np.zeros((H * 2, W * 2), np.uint8); polys = []
    for part in re.findall(r'M([^MZ]+)Z?', d):
        q = np.array([[float(v) for v in p.split(',')] for p in re.findall(r'-?[\d.]+,-?[\d.]+', part)])
        if len(q) > 2: polys.append(np.round((q + [MX, MY]) * K * 2 * 16).astype(np.int32))
    for q in polys: cv2.fillPoly(m, [q], 255, cv2.LINE_AA, 4)
    return cv2.resize(m, (W, H), interpolation=cv2.INTER_AREA).astype(np.float32) / 255
land = mask(outline); on = [mask(d) for d in states]
np.savez_compressed(out + '/relief.npz', h=h.astype(np.float32), land=(land * 255).astype(np.uint8), on=np.stack([(m * 255).astype(np.uint8) for m in on]))
json.dump(dict(names=names, K=K, MX=MX, MY=MY, W=W, H=H), open(out + '/relief.json', 'w'))
print(W, H, names, 'height', h[land > .5].min(), h[land > .5].max(), [int((m > .5).sum()) for m in on])
