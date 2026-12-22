# packs.py   smaller copies of the landscape's picture packs, for the prototype and the website
import json, os
from multiprocessing import Pool
from PIL import Image
Image.MAX_IMAGE_PIXELS = None
SRC, OUT = 'real/a/', 'out/pack/'
Q = {'ground_col': dict(quality=58), 'ground_nor': dict(quality=60), 'trees_col': dict(quality=62, alpha_quality=62), 'trees_nor': dict(quality=50)}
def one(f):
    n = f[:-5]; q = Q.get(n, dict(quality=78 if os.path.getsize(SRC + f) < 40000 else 70)); im = Image.open(SRC + f)
    if n.startswith('sky_'): open(OUT + f, 'wb').write(open(SRC + f, 'rb').read()); return f, os.path.getsize(SRC + f) // 1024, os.path.getsize(OUT + f) // 1024
    if n.endswith('_nor'): im = im.resize((im.width // 2, im.height // 2), Image.BOX); q = dict(quality=66)       # slopes at half size: nothing is ever seen from that near
    k = json.load(open(SRC + n.split('_')[0] + '.json')); k = k['layers'] if isinstance(k['layers'], int) else len(k['layers']); h = im.height // k; size = 0
    for i in range(k): p = f'{OUT}{n}_{i}.webp'; im.crop((0, i * h, im.width, (i + 1) * h)).save(p, method=6, exact=False, **q); size += os.path.getsize(p)       # one file for each layer: they are decoded side by side
    return f, os.path.getsize(SRC + f) // 1024, size // 1024
if __name__ == '__main__':
    fs = [f for f in sorted(os.listdir(SRC)) if f.endswith('.webp')]
    for f in os.listdir(OUT): os.remove(OUT + f)
    for f in os.listdir(SRC):
        if f.endswith('.json'):
            j = json.load(open(SRC + f)); j.update(split=1) if f != 'sky.json' else None; json.dump(j, open(OUT + f, 'w'), separators=(',', ':'))
    with Pool(4) as p:
        r = p.map(one, fs)
    for x in r: print(*x)
    print('total KB', sum(x[1] for x in r), '->', sum(x[2] for x in r))
