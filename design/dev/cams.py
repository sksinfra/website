# cams.py <tag> <names> [w h dpr query]   renders named camera tries from cams.json with up to 4 browsers, then a sheet
import json, subprocess, sys, os
tag, names = sys.argv[1], sys.argv[2].split(','); w, h, dpr = (sys.argv[3:6] + [1440, 670, 0.6667][len(sys.argv[3:6]):]); q = sys.argv[6] if len(sys.argv) > 6 else 'ms=2&taps=6&sh=2048'
C = json.load(open('cams.json')); jobs = [{'n': f'{tag}-{n}', 'o': C[n]} for n in names]; k = min(4, len(jobs)); ps = []
for i in range(k): ps.append(subprocess.Popen(['node', 'rsnap.js', 'out/n/', str(w), str(h), json.dumps(jobs[i::k]), f'dpr={dpr}&{q}'], stdout=subprocess.PIPE, stderr=subprocess.STDOUT, text=True))
for p in ps:
    o = p.communicate()[0]
    for l in o.splitlines():
        if not l.startswith('ready') and ' ms' not in l[-4:]: print(l[:400])
subprocess.run(['python3', 'sheet.py', f'out/n/{tag}.png', '2' if len(jobs) > 1 else '1', '960'] + [f'out/n/{tag}-{n}.png' for n in names])
