import sys, os
from PIL import Image, ImageDraw
out, cols, w = sys.argv[1], int(sys.argv[2]), int(sys.argv[3]); fs = sys.argv[4:]
ims=[]
for f in fs:
    try: i=Image.open(f).convert('RGBA'); b=Image.new('RGBA',i.size,(210,210,210,255)); b.alpha_composite(i); ims.append((os.path.basename(f)[:-4],b.convert('RGB')))
    except Exception as e: print('bad',f,e)
h=int(w*2/3)+16; rows=(len(ims)+cols-1)//cols; S=Image.new('RGB',(cols*w,rows*h),'white'); d=ImageDraw.Draw(S)
for k,(n,i) in enumerate(ims):
    i.thumbnail((w-6,h-18)); x,y=(k%cols)*w,(k//cols)*h; S.paste(i,(x+3,y+14)); d.text((x+4,y+1),n,fill='black')
S.save(out)
