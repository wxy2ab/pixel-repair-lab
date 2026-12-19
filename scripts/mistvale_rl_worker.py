"""Control one masked Mistvale process. No evaluation split is accepted."""
import os,sys,subprocess,json,hashlib,contextlib
from pathlib import Path
from datetime import datetime,timezone
for k in ('OMP_NUM_THREADS','OPENBLAS_NUM_THREADS','MKL_NUM_THREADS'):
    os.environ[k]='1'
import numpy as np
from mistvale_rl_numpy import init,export

ROOT=Path(__file__).resolve().parents[1]
HOME=ROOT/'training'/'mistvale'/'evolution'/'rl'
SCRIPTS=ROOT/'scripts'
def stamp():
    h=hashlib.sha256()
    for name in ['arena','observe','menu','actor','field','town']:
        h.update((SCRIPTS/('mistvale-rl-'+name+'.mjs')).read_bytes())
    for name in ['mistvale_rl_worker.py','mistvale_rl_numpy.py','mistvale-v138-ffa.mjs','mistvale-free-for-all.mjs']:
        h.update((SCRIPTS/name).read_bytes())
    for file in sorted((ROOT/'games'/'mistvale').glob('*.js')):
        h.update(file.read_bytes())
    return h.hexdigest()

def save(path,x):
    text=json.dumps(x,allow_nan=False,separators=(',',':'))+'\n'
    if path.is_file():
        if path.read_text(encoding='utf8')!=text:raise ValueError('Conflicting archive '+str(path))
    else:
        path.parent.mkdir(parents=True,exist_ok=True)
        tmp=path.with_suffix('.'+str(os.getpid())+'.tmp')
        tmp.write_text(text,encoding='utf8',newline='\n')
        tmp.replace(path)

def read(path):
    return json.loads(path.read_text(encoding='utf8'))

class Worker:
    def __init__(self):
        self.version=stamp()
        self.proc=subprocess.Popen(['node','--import','./scripts/mistvale-evolution-input-cache.mjs','scripts/mistvale-rl-arena.mjs'],
            cwd=ROOT,stdin=subprocess.PIPE,stdout=subprocess.PIPE,text=True,encoding='utf-8')
        info=self.recv()
        if not info['ready']:raise ValueError(info)
        self.s,self.a=info['S'],info['A']
    def recv(self):
        t=self.proc.stdout.readline()
        if not t:raise RuntimeError('Arena exited '+str(self.proc.poll()))
        return json.loads(t)
    def send(self,data):
        self.proc.stdin.write(json.dumps(data)+'\n')
        self.proc.stdin.flush()
    def close(self):
        if self.proc.poll() is None:
            try:self.send(dict(close=True))
            except BrokenPipeError:pass
            # Release the Windows readline pipe before waiting for Node.
            self.proc.stdin.close()
        self.proc.wait()
    def play(self,path,j,seed,model=None,cap=48,seat=None,start=1):
        request=dict(mode='bc' if model is None else 'ppo' if seat is None else 'duel',
                     j=j,seed=seed,dir=str(path),model=str(model) if model else None,seat=seat,
                     greedy=seat is not None,cap=cap,revision=self.version,start=start)
        self.send(request)
        stats=self.recv()
        print(datetime.now(timezone.utc).isoformat(timespec='seconds'),path.name,json.dumps(stats,separators=(',',':')),flush=True)
        return stats

# Disjoint warm-start, initial PPO and subsequent comparison groups.
# SEARCH indices in each triplet rotate 2/3/4 players.
WARM=[102,94,53,48,49,50]
PILOT=[60,61,62]
def bootstrap(worker,d):
    d.mkdir(parents=True,exist_ok=True)
    weights=init(1618,worker.s,worker.a,128,64)
    save(d/'initial.json',export(weights))
    save(d/'schedule.json',dict(split='search',seed=1618,cap=48,version=worker.version,warm=WARM,pilot=PILOT))
    tasks=[('history',WARM[0]),('scratch',PILOT[0]),('history',WARM[1]),('history',WARM[2]),
           ('scratch',PILOT[1]),('history',WARM[3]),('history',WARM[4]),('history',WARM[5]),('scratch',PILOT[2])]
    for tag,j in tasks:
        if (d/'STOP').exists():return
        worker.play(d/tag/str(j),j,20771+j,None if tag=='history' else d/'initial.json')
    save(d/'ready.json',dict(version=worker.version,complete=tasks))

if __name__=='__main__':
    if sys.argv[1:]!=['bootstrap']:raise ValueError('Expected bootstrap')
    with contextlib.closing(Worker()) as worker:
        d=HOME/worker.version
        print(d,flush=True)
        bootstrap(worker,d)
