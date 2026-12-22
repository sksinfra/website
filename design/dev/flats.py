# flats.py   out/flat/raw/*.png -> out/flat/*.webp, small enough to be loaded only when they are needed
import os
from concurrent.futures import ThreadPoolExecutor
from PIL import Image

S, O = 'out/flat/raw/', 'out/flat/'
MODELS = ('amritsar', 'raebareli', 'jhansi', 'rdss', 'bhind')


def one(f):
    n = f[:-4]
    im = Image.open(S + f)
    im = im.convert('RGBA' if n in MODELS else 'RGB')
    im.save(f'{O}{n}.webp', method=6, quality=62, alpha_quality=100)
    return n, im.size, os.path.getsize(f'{O}{n}.webp') // 1024


with ThreadPoolExecutor(4) as ex:
    r = list(ex.map(one, sorted(os.listdir(S))))
print(*[f'{n} {w}x{h} {k}K' for n, (w, h), k in r], sep=', ')
print('total', sum(k for *_, k in r), 'KB')
