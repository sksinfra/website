# pack_sky.py <outdir> <width> <height> <quality> name[:res] ...   the upper half of each sky, finer near the horizon; light as nine numbers per colour
import os; W = os.environ['WORK']   # the work folder, see design/README.md
import cv2, json, os, sys, numpy as np
from PIL import Image
out,W,H,q=sys.argv[1],int(sys.argv[2]),int(sys.argv[3]),int(sys.argv[4]); names=sys.argv[5:]; B=W + '/assets/'+os.environ.get('SRC','hdri')+'/'; os.makedirs(out,exist_ok=True)
f=out+'/sky.json'; info=json.load(open(f)) if os.path.exists(f) else {}
for n in names:
    a=cv2.imread(B+n+'_puresky.hdr',cv2.IMREAD_UNCHANGED)[...,::-1].astype(np.float32); h,w=a.shape[:2]; L=a@np.array([.2126,.7152,.0722],np.float32)
    sm=cv2.GaussianBlur(np.minimum(L[:h//2],1e5),(0,0),w/1000); y,x=np.unravel_index(np.argmax(sm),sm.shape); sel,saz=(90-(y+.5)/h*180),(x+.5)/w*2*np.pi
    el=(90-(np.arange(h)+.5)/h*180)*np.pi/180; cw=np.cos(el)[:,None]; mean=float((np.minimum(L,12)[:h//2]*cw[:h//2]).sum()/(cw[:h//2].sum()*w)); a/=mean/.4       # every sky at the same overall brightness
    # light from the sky as spherical harmonics, the sun itself left out
    s=cv2.resize(np.minimum(a,6),(256,128),interpolation=cv2.INTER_AREA); e=(90-(np.arange(128)+.5)/128*180)*np.pi/180; z=(np.arange(256)+.5)/256*2*np.pi; E,Z=np.meshgrid(e,z,indexing='ij')
    s[64:]=0; D=np.stack([np.sin(Z-saz)*np.cos(E),np.sin(E),np.cos(Z-saz)*np.cos(E)],-1); dw=np.cos(E)*(np.pi/128)*(2*np.pi/256); X,Y,Zz=D[...,0],D[...,1],D[...,2]     # y up, z towards the sun's side
    Yb=[.282095+0*X,.488603*Y,.488603*Zz,.488603*X,1.092548*X*Y,1.092548*Y*Zz,.315392*(3*Y*Y-1),1.092548*X*Zz,.546274*(X*X-Zz*Zz)]; A=[1]+[2/3]*3+[.25]*5
    sh=[[float((s[...,c]*b*dw).sum()*k) for c in range(3)] for b,k in zip(Yb,A)]
    # the picture: azimuth measured from the sun, height ^ .7
    v=(np.arange(H)+.5)/H; ele=(1-v)**(1/.7)*np.pi/2; my=((np.pi/2-ele)/np.pi*h-.5).astype(np.float32); u=((np.arange(W)+.5)/W*2*np.pi-np.pi+saz)%(2*np.pi); mx=(u/(2*np.pi)*w-.5+8).astype(np.float32)
    im=cv2.remap(np.hstack([a[:,-8:],a,a[:,:8]]),np.tile(mx,(H,1)),np.tile(my[:,None],(1,W)),cv2.INTER_CUBIC if w<=W*1.2 else cv2.INTER_AREA); im=np.clip(im,0,60); im=im/(1+im); im=im**(1/2.2)
    im+= (np.random.default_rng(1).random(im.shape)-.5)/255; Image.fromarray((np.clip(im,0,1)*255+.5).astype(np.uint8)).save(f'{out}/sky_{n}.webp',quality=q,method=5)
    info[n]=dict(el=float(sel),sh=sh,horizon=[float(c) for c in np.minimum(a,4)[int(h*.5)-int(h*.03):int(h*.5)-2].mean((0,1))]); print(n,'sun height',round(float(sel),1),os.path.getsize(f'{out}/sky_{n}.webp')//1024,'KB','ambient up',np.round([sh[0][c]*.282095+sh[1][c]*.488603 for c in range(3)],3))
json.dump(info,open(f,'w'))
