# strips.py <outdir>   a cut through a road: wearing course, binder, broken stone, earth. Each course ends a little behind the one below it, on a green front.
import os; W = os.environ['WORK']   # the work folder, see design/README.md
import sys, numpy as np, cv2
from PIL import Image
out = sys.argv[1]; T = W + '/assets/tex/'
def tex(n): return np.asarray(Image.open(f'{T}{n}/Diffuse.jpg').convert('RGB')).astype(np.float32) / 255
W, H = 2880, 72
def tile(a, scale, dx=0, dy=0):
    a = cv2.resize(a, None, fx=scale, fy=scale, interpolation=cv2.INTER_AREA); h, w = a.shape[:2]; r = np.tile(a, (H // h + 2, W // w + 2, 1)); return r[dy % h:dy % h + H, dx % w:dx % w + W]
def noise(seed, s, amp):
    r = np.random.default_rng(seed).random(W + 400); r = cv2.GaussianBlur(r.reshape(1, -1).astype(np.float32), (0, 0), s)[0][:W]; return (r - r.mean()) / r.std() * amp
def tone(a, rgb, k=1.0, con=1.0):
    g = a.mean(2, keepdims=True); g = (g - g.mean()) / g.std() * con * .11 + 1; return np.clip(np.array(rgb) / 255 * g + (a - a.mean((0, 1))) * .35 * k, 0, 1)
asphalt = tone(tile(tex('aerial_asphalt_01'), .30, 40, 10), (50, 53, 54), .3, 1.0)
binder = tone(tile(tex('aerial_asphalt_01'), .55, 300, 200), (76, 77, 74), .3, 1.7)
stone = tone(tile(tex('gravel_stones'), .20, 0, 30), (150, 146, 134), .5, 2.2)
earth = tone(tile(tex('brown_mud_dry'), .62, 90, 60) * .5 + tile(tex('farm_soil'), 1.0, 700, 300) * .5, (150, 116, 84), .4, 1.0)
G = np.array([0, 178, 88]) / 255
def course(front):
    y = np.arange(H)[:, None]; x = np.arange(W)[None]; fin = front < W
    b = [noise(1, 1.2, .5) + 0, noise(2, 2, .9) + 22, noise(3, 2.5, 1.3) + 34, noise(4, 5, 1.6) + 54]
    o = np.zeros((H, W, 4), np.float32)
    def put(col, top, bot, end):
        m = (y >= top) & (y < bot) & (x < end + (y - top) * 1.4 if np.isfinite(end) else True); o[m] = np.concatenate([col, np.ones((H, W, 1), np.float32)], 2)[m]
    put(earth, b[3], H + 9, np.inf); put(stone, b[2], b[3], front + 70 if fin else np.inf); put(binder, b[1], b[2], front + 26 if fin else np.inf); put(asphalt, b[0], b[1], front if fin else np.inf)
    sh = np.ones((H, W), np.float32)
    for t in b[1:]: d = y - t; sh *= 1 - .30 * np.exp(-np.maximum(d, 0) / 3.5) * (d >= 0)
    o[..., :3] *= sh[..., None]; o[:3][(o[:3, :, 3] > 0)] *= np.array([1.25, 1.25, 1.25, 1])
    if fin:                                                 # the fresh edge
        e = x - (front + np.maximum(y - b[0], 0) * 1.4); w = np.clip(1 - np.abs(e + 4) / 5, 0, 1) * (y < b[1]); o[..., :3] = o[..., :3] * (1 - w[..., None]) + G * w[..., None]; o[..., 3] = np.maximum(o[..., 3], w)
    return o
def save(name, a): Image.fromarray((np.clip(a, 0, 1) * 255).astype(np.uint8), 'RGBA').save(f'{out}/{name}.png')
save('strip-start', course(236)); save('strip-full', course(W + 9))
for i in range(7): save(f'strip-{i + 1}', course(int(2 * (64 + 187.43 * i + 168))))
save('strip-bare', course(-600))
