# maqs.py <tag> <json list of {n, o}> [w h dpr cols]   renders model views in up to 4 browsers and makes a sheet
import json, subprocess, sys, os
tag, jobs = sys.argv[1], json.loads(sys.argv[2]); w, h, dpr, cols = (sys.argv[3:7] + ['1200', '900', '1', '2'][len(sys.argv[3:7]):]); k = min(4, len(jobs)); ps = []; q = os.environ.get('Q', 'ms=4&taps=16&sh=2048')
for j in jobs: j['n'] = f"{tag}-{j['n']}"
for i in range(k): ps.append(subprocess.Popen(['node', 'rsnap.js', 'out/n/', w, h, json.dumps(jobs[i::k]), f'dpr={dpr}&{q}'], stdout=subprocess.PIPE, stderr=subprocess.STDOUT, text=True, env={**os.environ, 'PAGE': os.environ.get('PAGE', 'maq.html')}))
for p in ps:
    for l in p.communicate()[0].splitlines():
        if not l.startswith('ready'): print(l[:1500])
subprocess.run(['python3', 'sheet.py', f'out/n/{tag}.png', cols, str(1920 // int(cols))] + [f"out/n/{j['n']}.png" for j in jobs])
