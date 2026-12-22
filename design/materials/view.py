import os; W = os.environ['WORK']   # the work folder, see design/README.md
import sys, numpy as np
from PIL import Image
j=sys.argv[1]; k=int(sys.argv[2]) if len(sys.argv)>2 else 150
B=W + '/assets/bake/'
f=np.load(f'{B}{j}.npz')['f'].astype(np.float32); rows=[]
enc=lambda c: (np.clip(c,0,1)**(1/2.2)*255).astype(np.uint8)
for sel in range(3):
    row=[]
    for i in (0,5,10):
        a=f[i,...,3:4]; bg=np.array([.35,.42,.5],np.float32)
        if sel==0: c=f[i,...,:3]+bg*(1-a)
        if sel==1: c=f[i,...,4:7]+bg*(1-a)
        if sel==2: n=f[i,...,7:10]/np.maximum(np.linalg.norm(f[i,...,7:10],axis=-1,keepdims=True),1e-4); c=((n*.5+.5)**2.2)*(a>.3)
        im=Image.fromarray(enc(c)); im.thumbnail((k*2,k)); row.append(np.array(im))
    rows.append(np.hstack(row))
Image.fromarray(np.vstack(rows)).save(f'{B}{j}_view.png')
