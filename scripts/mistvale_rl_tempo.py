"""Self-play PPO with a public action prior and an explicit frozen-prior control."""
from mistvale_rl_worker import HOME,SCRIPTS,Worker,stamp,save,read
from mistvale_rl_probe import exclusive
from mistvale_rl_guard import update,fingerprint,version as guard
from mistvale_rl_loop import budget,full,relative
from mistvale_rl_options import sha
from pathlib import Path
import hashlib,contextlib,subprocess,sys

FIRST=HOME/'tempo-9a4474722a2666f0634715a2cbc0c6fdf271145d5717b917922949e1360eb1da'
START=HOME/'698e91bf4048047b719dacb29e1bdb725fc5daccddc614a3b0d51e27cade9ccc'
HOLD=(84,85,86)
def revision():
    names=['mistvale-rl-tempo'+k+'.mjs' for k in ['','-run','-worker','-match']]
    blob=guard()+sha(Path(__file__))+''.join(sha(SCRIPTS/k) for k in names)
    return 'tempo-ppo-'+hashlib.sha256(blob.encode()).hexdigest()[:20]

class Tempo(Worker):
    def __init__(self):
        self.version=stamp()
        self.proc=subprocess.Popen(['node','--import','./scripts/mistvale-evolution-input-cache.mjs',
           'scripts/mistvale-rl-tempo-worker.mjs'],cwd=SCRIPTS.parent,
            stdin=subprocess.PIPE,stdout=subprocess.PIPE,text=True,encoding='utf8')
        if self.recv()!=dict(ready=True):raise ValueError('Startup failed')

def schedule(i):
    if i==0:return [(j,20771+j) for j in (60,61,62)]
    js=[full(i,p) for p in range(3)]
    if any(j in HOLD or not 108<=j<216 for j in js):raise ValueError('Held out or unavailable')
    return [(j,20771+j+65537*i) for j in js]

def collect(w,root,dest,i,parent):
    paths=[];games=[]
    save(dest/'schedule.json',schedule(i))
    for j,seed in schedule(i):
        if (root/'STOP').exists() or (START/'STOP').exists():return None,None
        budget(START,0)
        path=FIRST/'tempo'/str(j) if not i else dest/str(j)
        if i:
            w.send(dict(mode='train',model=str(parent),j=j,seed=seed,cap=48,dir=str(path),revision=root.name))
            stats=w.recv()
        item=read(path/'episode.json')
        meta=item['meta']
        if i and item['stats']!=stats:raise ValueError('Mismatched reply')
        if [meta[k] for k in ('mode','j','start','seed','cap','actor','revision','seat','greedy')]!=[
                'ppo',j,1,seed,48,'tempo',root.name if i else FIRST.name[6:],None,False]:
            raise ValueError('Mismatched receipt')
        stats=item['stats']
        games.append(dict(j=j,seed=seed,terrain=meta['terrain'],receipt=sha(path/'episode.json'),
            obs=sha(path/'observations.gz'),steps=stats['n'],attacks=stats['kinds'].get('attack',0),
            moves=stats['kinds'].get('move',0),winner=stats['winner'],reason=stats['reason'],
            limits=len(stats['forced']),remnant=item['data']['result']['remnantTurns']))
        print('play',i,j,stats['n'],stats['reason'],stats['winner'],flush=True)
        paths.append(path)
    return games,paths

def main(w,through):
    if START.name!=w.version or not 1<=through<=36:raise ValueError('Version or generation limit')
    initial=START/'initial.json'
    root=START/revision()
    print(root,flush=True)
    plan=dict(revision=root.name,engine=w.version,split='search',prior=sha(FIRST/'plan.json'),
       initial=sha(initial),pilot=sha(FIRST/'summary.json'),probes=list(HOLD),limit=36,
       protocol='No demonstrations. Sample a legal slate then use the public log-prior in PPO. Compare against the identical prior and frozen initial network; diagnostic only.')
    with exclusive(root):
        save(root/'plan.json',plan)
        parent=initial
        seen=set()
        for i in range(through):
            if (root/'STOP').exists() or (START/'STOP').exists():return
            if w.version!=stamp() or root.name!=revision():raise ValueError('Source drift')
            dest=root/str(i)
            games,paths=collect(w,root,dest,i,parent)
            if not paths:return
            for g in games:
                if g['terrain'] in seen:raise ValueError('Repeated training board')
                seen.add(g['terrain'])
            child,trials=update(START,dest,i,parent,paths)
            if child is None:return
            result=dict(i=i,parent=relative(parent,START),init=sha(parent),games=games,trials=trials,
                child=relative(child,START),policy=sha(child),changed=parent!=child)
            save(dest/'result.json',result)
            parent=child
            for opponent in (['initial','v1312'] if i+1 in (6,12,24,36) else ['initial'] if i+1==2 else []):
                if (root/'STOP').exists():return
                w.send(dict(mode='rotation',dir=str(dest/('vs-'+opponent)),model=str(child),initial=str(initial),
                    seed=681926,maps=list(HOLD),rival=opponent))
                info=w.recv()
                if info['n']!=9:raise ValueError('Incomplete rotation')
                save(dest/('rotation-'+opponent+'.json'),info)
                print('rotation',i,opponent,info['wins'],info['base'],info['changed'],flush=True)
        if through==36:save(root/'complete.json',dict(child=relative(parent,START),policy=sha(parent),maps=len(seen)))

if __name__=='__main__':
    with contextlib.closing(Tempo()) as worker:main(worker,int(sys.argv[1]))
