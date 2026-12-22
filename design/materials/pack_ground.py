# pack_ground.py <px> <outdir> <quality>   photographed surfaces, evened out so they repeat without a pattern: colour, and normal + hollows
import os; W = os.environ['WORK']   # the work folder, see design/README.md
import cv2, json, os, sys, numpy as np
from PIL import Image
px, out, q = int(sys.argv[1]), sys.argv[2], int(sys.argv[3]); B=W + '/assets/tex/'
L=[('aerial_grass_rock',None),('forrest_ground_01',None),('withered_grass',None),('dirt_aerial_02',None),('brown_mud_dry',None),('aerial_rocks_02',None),('cliff_side',None),('aerial_beach_01',None),('gravel_stones',None),('aerial_asphalt_01',.12),('concrete_wall_006',.45)]
cols,nors,info=[],[],[]
def wrapblur(a,s): p=int(s*3); return cv2.GaussianBlur(cv2.copyMakeBorder(a,p,p,p,p,cv2.BORDER_WRAP),(0,0),s)[p:-p,p:-p]
for n,sat in L:
    d=B+n+'/'; a=cv2.imread(d+'Diffuse.jpg')[...,::-1].astype(np.float32)/255; a=a**2.2; a=cv2.resize(a,(px,px),interpolation=cv2.INTER_AREA); m=a.mean((0,1))
    low=wrapblur(a,px*.14); a=a/np.maximum(low/m,.05)**.8                    # even light across the tile
    if sat is not None: g=a.mean(2,keepdims=True); a=g+(a-g)*sat; m=a.mean((0,1))
    nor=cv2.resize(cv2.imread(d+'nor_gl.jpg')[...,::-1].astype(np.float32)/255,(px,px),interpolation=cv2.INTER_AREA); ao=cv2.resize(cv2.imread(d+'AO.jpg',0).astype(np.float32)/255,(px,px),interpolation=cv2.INTER_AREA)
    cols.append(np.clip(a,0,1)**(1/2.2)); nors.append(np.dstack([nor[...,0],nor[...,1],ao])); info.append(dict(name=n,mean=[float(v) for v in m]))
os.makedirs(out,exist_ok=True); s=lambda a,f,qq: Image.fromarray((np.clip(a,0,1)*255+.5).astype(np.uint8)).save(out+'/'+f,quality=qq,method=5)
s(np.vstack(cols),'ground_col.webp',q); s(np.vstack(nors),'ground_nor.webp',q-6); json.dump(dict(px=px,layers=info),open(out+'/ground.json','w')); print({f:os.path.getsize(out+'/'+f)//1024 for f in ('ground_col.webp','ground_nor.webp')},'KB')
