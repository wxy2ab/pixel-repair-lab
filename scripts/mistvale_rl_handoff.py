"""Resume a stalled league with real terminal outcomes and a moving horizon."""
from mistvale_rl_worker import Worker,stamp,SCRIPTS,read,save
from mistvale_rl_guard import update
from mistvale_rl_probe import exclusive
from mistvale_rl_muster import START,revision as muster,schedule,budget,relative,sha
from pathlib import Path
import contextlib,subprocess,sys,hashlib

def revision():
    source=muster()+sha(Path(__file__))+sha(SCRIPTS/'mistvale-rl-handoff.mjs')+sha(SCRIPTS/'mistvale_rl_muster.py')
    return 'handoff-'+hashlib.sha256(source.encode()).hexdigest()[:20]

def horizon(r,decisive,changed):
    # Never increase difficulty just because all games ended in a draw,
    # or when the optimizer rejected a proposed update.
    if not 0<=decisive<=3:raise ValueError('Expected three games')
    if decisive==0:return max(2,r//2)
    if decisive==1 or not changed:return r
    return min(100,r+max(3,r//2))

class Arena(Worker):
    def __init__(self):
        self.version=stamp()
        self.proc=subprocess.Popen(['node','--import','./scripts/mistvale-evolution-input-cache.mjs',
            'scripts/mistvale-rl-handoff.mjs'],cwd=SCRIPTS.parent,stdin=subprocess.PIPE,
            stdout=subprocess.PIPE,text=True,encoding='utf8')
        if self.recv()!=dict(ready=True):raise ValueError('Worker startup')

def run(w,through):
    if not 1<=through<=18 or w.version!=START.name:raise ValueError('Version or budget')
    origin=START/muster()/'0'
    pilot=read(origin/'result.json')
    if pilot['changed'] or not all(t['stats']['reason']=='timeout' for t in pilot['games']):
        raise ValueError('No stalled batch')
    root=START/revision()
    print(root,flush=True)
    parent=START/'initial.json'
    if sha(parent)!=pilot['init']:raise ValueError('Wrong starting weights')
    groups=[[dict(j=t['j'],seed=t['seed']) for t in group] for group in schedule()]
    def stop():
        if (START/'STOP').exists() or (root/'STOP').exists():return True
        if stamp()!=w.version or revision()!=root.name:raise ValueError('Source changed')
        return False
    with exclusive(root):
        save(root/'plan.json',dict(split='search',version=root.name,engine=w.version,origin=sha(origin/'result.json'),
            groups=groups,protocol='All active seats play their own policy until the round boundary. All then use fixed v13.12. PPO observes the prefix and terminal outcome only.'))
        r=5
        for i,group in enumerate(groups[:through]):
            if stop():return
            d=root/str(i)
            games=[];paths=[]
            save(d/'schedule.json',dict(through=r,parent=sha(parent),group=group))
            for t in group:
                budget(START,0)
                if stop():return
                path=d/str(t['j'])
                paired=origin/path.name if i==0 else None
                w.send(dict(**t,dir=str(path),model=str(parent),revision=root.name,through=r,
                            paired=str(paired) if paired else None))
                stats=w.recv()
                if stats!=read(path/'episode.json')['stats']:raise ValueError('Reply mismatch')
                games.append(dict(**t,stats=stats,episode=sha(path/'episode.json')))
                paths.append(path)
                print('horizon',r,'game',t['j'],'steps',stats['n'],'winner',stats['winner'],flush=True)
            if stop():return
            child,trials=update(START,d,i,parent,paths)
            if child is None:return
            won=sum(g['stats']['winner'] is not None for g in games)
            next_round=horizon(r,won,parent!=child)
            save(d/'result.json',dict(i=i,games=games,through=r,decisive=won,nextRound=next_round,trials=trials,
                 parent=relative(parent,START),init=sha(parent),changed=child!=parent,
                 child=relative(child,START),policy=sha(child)))
            parent,r=child,next_round
        if through==18:save(root/'complete.json',dict(policy=sha(parent),child=relative(parent,START),nextRound=r))
if __name__=='__main__':
    with contextlib.closing(Arena()) as worker:run(worker,int(sys.argv[1]))
