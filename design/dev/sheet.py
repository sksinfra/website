# sheet.py out.png cols width files...   a contact sheet
import sys
from PIL import Image
out, cols, w = sys.argv[1], int(sys.argv[2]), int(sys.argv[3]); fs = sys.argv[4:]
ims = [Image.open(f).convert('RGB') for f in fs]
h = [int(i.height * w / i.width) for i in ims]
rows = [(ims[k:k+cols], max(h[k:k+cols])) for k in range(0, len(ims), cols)]
S = Image.new('RGB', (w * cols, sum(r[1] for r in rows)), 'white'); y = 0
for r, hh in rows:
    for x, i in enumerate(r): S.paste(i.resize((w, int(i.height * w / i.width)), Image.LANCZOS), (x * w, y))
    y += hh
S.save(out)
