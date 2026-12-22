# fetch.py tex|model|hdri id res [maps...]   CC0 files from Poly Haven into their own folders
import os; W = os.environ['WORK']   # the work folder, see design/README.md
import json, os, subprocess, sys
kind, aid, res = sys.argv[1:4]; maps = sys.argv[4:]
B=W + '/assets/'; UA='Mozilla/5.0 (compatible; asset-fetch)'
def get(u, p):
    if os.path.exists(p) and os.path.getsize(p) > 0: return
    os.makedirs(os.path.dirname(p), exist_ok=True); subprocess.run(['curl','-s','-f','-m','400','--retry','3','-A',UA,u,'-o',p], check=True)
info=json.loads(subprocess.run(['curl','-s','-m','60','-A',UA,f'https://api.polyhaven.com/files/{aid}'],capture_output=True,text=True,check=True).stdout)
if kind=='tex':
    for m in maps:
        key=next((k for k in info if k.lower()==m.lower()),None)
        if not key: print(aid,'no',m,list(info)); continue
        f=info[key][res]; ext='jpg' if 'jpg' in f else 'png'; get(f[ext]['url'], f'{B}tex/{aid}/{m}.{ext}')
elif kind=='hdri': f=info['hdri'][res]['hdr']; get(f['url'], f'{B}hdri/{aid}.hdr')
else:
    f=info['gltf'][res]['gltf']; get(f['url'], f'{B}model/{aid}/{aid}.gltf')
    for rel,q in f['include'].items():
        assert '..' not in rel and not rel.startswith('/'); get(q['url'], f'{B}model/{aid}/{rel}')
print('ok', kind, aid)
