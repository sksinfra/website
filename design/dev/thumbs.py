# thumbs.py [names…]   out/n/th-<sector>-<n>.png (from thumbs.js) -> next/t/<sector>-<n>.webp; without names, all 21
import os, sys
from PIL import Image, ImageFilter

W, H, sheet = 368, 256, []
for n in sys.argv[1:] or [f'{s}-{i}' for s in range(1, 8) for i in (1, 2, 3)]:
    im = Image.open(f'out/n/th-{n}.png').convert('RGB'); k = im.width / 840
    vis = im.height - 14.75 * 16 * k                                  # only the part above the pane
    ch = vis * .96; cw = ch * W / H; x = (im.width - cw) / 2; y = vis * .02
    if cw > im.width: cw = im.width; ch = cw * H / W; x = 0; y = (vis - ch) / 2
    t = im.crop((int(x), int(y), int(x + cw), int(y + ch))).resize((W, H), Image.LANCZOS).filter(ImageFilter.UnsharpMask(1.2, 60, 2)); sheet.append(t)
    t.save(f'next/t/{n}.webp', quality=72, method=6); print(n, os.path.getsize(f'next/t/{n}.webp') // 1024, 'K')
s = Image.new('RGB', (W * 3, H * ((len(sheet) + 2) // 3)))
for i, t in enumerate(sheet): s.paste(t, (i % 3 * W, i // 3 * H))
s.save('out/n/thumbs.png')
