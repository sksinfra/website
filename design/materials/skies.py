import cv2, sys, glob, os, numpy as np
rows=[]
for f in sorted(glob.glob('hdri/*.hdr')):
    a=cv2.imread(f, cv2.IMREAD_UNCHANGED)[..., ::-1].astype(np.float32); h,w=a.shape[:2]; L=a@np.array([.2126,.7152,.0722],np.float32)
    y,x=np.unravel_index(np.argmax(cv2.GaussianBlur(L[:h//2],(0,0),2)),(h//2,w)); el=90-(y+.5)/h*180; az=(x+.5)/w*360
    el_=(90-(np.arange(h)+.5)/h*180)*np.pi/180; W=np.cos(el_)[:,None]
    up=L[:h//2]; m=np.minimum(up,20); avg=(m*W[:h//2]).sum()/(W[:h//2].sum()*w)
    sun=(np.maximum(up-20,0)*W[:h//2]).sum()*(2*np.pi/w)*(np.pi/h)
    print(f'{os.path.basename(f):48s} sun az {az:5.0f} el {el:4.1f} max {up.max():9.0f} mean sky {avg:6.3f}  sun irradiance {sun:7.2f}')
    t=a[:h//2+20]/max(avg,1e-3)*.32; t=np.roll(t,w//2-x,axis=1); t=np.clip((t*(2.51*t+.03))/(t*(2.43*t+.59)+.14),0,1)**(1/2.2)
    im=cv2.resize((t*255).astype(np.uint8),(1000,250),interpolation=cv2.INTER_AREA); cv2.putText(im,os.path.basename(f)[:-12],(8,16),0,.5,(255,255,255),1,cv2.LINE_AA); rows.append(im)
r=[np.hstack(rows[i:i+2]) if i+1<len(rows) else np.hstack([rows[i],rows[i]*0]) for i in range(0,len(rows),2)]
cv2.imwrite('thumbs/skies.png',np.vstack(r)[..., ::-1])
