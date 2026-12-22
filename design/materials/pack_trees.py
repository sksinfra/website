# pack_trees.py <px> <outdir> <quality>   layers of 4 x 3 views: colour + coverage, and normal + sky visibility
import os; W = os.environ['WORK']   # the work folder, see design/README.md
import cv2, json, os, sys, numpy as np
from PIL import Image
px, out, q = int(sys.argv[1]), sys.argv[2], int(sys.argv[3]); B=W + '/assets/bake/'
order=['neem','olive','acacia','bush','bush2','fir','fir2','grove','pines']; W,H=px*4,px*3
def dilate(rgb, a, n=6):
    rgb=rgb.copy(); w=(a>.02).astype(np.float32)
    acc=rgb*w[...,None]; ww=w.copy()
    for s in (2,5,12,30):
        k=cv2.GaussianBlur(acc,(0,0),s); kw=cv2.GaussianBlur(ww,(0,0),s); f=k/np.maximum(kw,1e-5)[...,None]; m=(w<.5)&(kw>1e-4); rgb[m]=f[m]; acc=rgb*np.maximum(w,m)[...,None]; w=np.maximum(w,m.astype(np.float32)); ww=w.copy()
    return rgb
layers=[]; info=[]
for name in order:
    if not os.path.exists(B+name+'.npz'): print('missing',name); continue
    d=np.load(B+name+'.npz'); f=np.nan_to_num(d["f"].astype(np.float32),nan=0,posinf=1,neginf=0); asp=int(d['asp']); size=float(d['size']); h=float(d['H'])
    frames=[]
    for i in range(12):
        g=f[i]; w=px*asp; g=np.dstack([cv2.resize(g[...,c],(w,px),interpolation=cv2.INTER_AREA) for c in range(g.shape[2])]) if g.shape[0]!=px else g
        a=np.clip(g[...,3],0,1); A=np.maximum(a,1e-3)[...,None]; alb=g[...,4:7]/A; img=g[...,:3]/A; n=g[...,7:10]
        lum=lambda c:c@np.array([.3,.6,.1],np.float32)
        ao=np.where(a>.02,np.clip(lum(img)/np.maximum(lum(alb),1e-3),0,1.3),0); ao=dilate(ao[...,None].repeat(3,2),a)[...,0]
        n=cv2.GaussianBlur(n,(0,0),1.2*px/256)/np.maximum(cv2.GaussianBlur(a,(0,0),1.2*px/256),1e-3)[...,None]; n/=np.maximum(np.linalg.norm(n,axis=-1,keepdims=True),1e-3)
        yy,xx=np.mgrid[0:px,0:w].astype(np.float32); m=a.sum(); cx,cy=(xx*a).sum()/m,(yy*a).sum()/m; rx=np.sqrt(((xx-cx)**2*a).sum()/m)*2.1; ry=np.sqrt(((yy-cy)**2*a).sum()/m)*2.1
        sx,sy=(xx-cx)/rx,-(yy-cy)/ry; r=np.sqrt(sx**2+sy**2); k=np.where(r>.98,.98/np.maximum(r,1e-3),1); sx*=k; sy*=k; S=np.dstack([sx,sy,np.sqrt(np.maximum(1-sx**2-sy**2,0))])
        ws=.16 if asp==2 else .42; n=n*(1-ws)+S*ws; n/=np.maximum(np.linalg.norm(n,axis=-1,keepdims=True),1e-3); n=dilate(n,a)
        frames.append((dilate(alb,a),a,n,ao))
    cols=4//asp
    for part in range(asp):
        C=np.zeros((H,W,4),np.float32); N=np.zeros((H,W,3),np.float32); N[...,:2]=.5
        for e in range(3):
            for c in range(cols):
                alb,a,n,ao=frames[e*4+part*cols+c]; y,x=e*px,c*px*asp
                C[y:y+px,x:x+px*asp,:3]=np.clip(alb,0,1)**(1/2.2); C[y:y+px,x:x+px*asp,3]=a
                N[y:y+px,x:x+px*asp]=np.dstack([n[...,0]*.5+.5,n[...,1]*.5+.5,np.clip(ao/1.2,0,1)])
        layers.append((C,N))
    al=np.concatenate([fr[0][fr[1]>.5] for fr in frames[:4]]); print(name,'height',round(h,2),'frame',round(size,2),'mean colour',np.round(al.mean(0),3))
    info.append(dict(name=name,layer=len(layers)-asp,layers=asp,h=h,size=size,asp=asp))
C=np.vstack([l[0] for l in layers]); N=np.vstack([l[1] for l in layers]); os.makedirs(out,exist_ok=True)
Image.fromarray((np.clip(C,0,1)*255+.5).astype(np.uint8),'RGBA').save(out+'/trees_col.webp',quality=q,alpha_quality=60,method=5); Image.fromarray((np.clip(N,0,1)*255+.5).astype(np.uint8)).save(out+'/trees_nor.webp',quality=q-8,method=5)
json.dump(dict(w=W,h=H,px=px,layers=len(layers),kinds=info),open(out+'/trees.json','w')); print({f:os.path.getsize(out+'/'+f)//1024 for f in ('trees_col.webp','trees_nor.webp')},'KB', C.shape)
