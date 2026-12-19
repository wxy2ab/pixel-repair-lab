"""Bound the change in action probabilities after the entire optimizer pass.

Keep the original three-arm trial independent. This branch reuses its first
on-policy warm batch, then collects its own leadership-victory curriculum.
"""
from mistvale_rl_worker import HOME,SCRIPTS,Worker,stamp,save,read,contextlib
from mistvale_rl_loop import revision,budget,relative,RESERVED
from mistvale_rl_probe import exclusive,test
from mistvale_rl_fit import dataset,learn,unpack
from mistvale_rl_trust import digest,drift,checked_path
import gc,hashlib,sys

LIMIT=.035
RATES=(.0003,.00015,.000075)
CONTACT=(102,94,53)
def version():
    return 'guard-'+hashlib.sha256((revision('numpy')+digest(SCRIPTS/'mistvale_rl_trust.py')+
                                     digest(SCRIPTS/'mistvale_rl_guard.py')).encode()).hexdigest()[:20]

def schedule(d,i,streak):
    # These SEARCH maps end with leader loss, so a voluntary sacrifice
    # cannot transfer control to the automatic remnant driver.
    pool=[]
    for page in (3,4):
        pool.extend(m['i']-468000 for m in read(d.parent.parent/'inlet-selfplay-bank'/f'page-{page}.json')['manifest']['maps']
                    if m['config']['victory']=='leaders')
    tasks=[]
    for p in range(3):
        fresh=[j for j in pool if j%3==p]
        j=fresh[(i-1)%len(fresh)]
        if (i-1)%3==p or (streak and (p+i)%2==0):
            j=CONTACT[p]
            start=40
        elif p==i%3:start=1
        else:start=40
        if j in RESERVED:raise ValueError('Diagnostic map')
        tasks.append((j,start,591931+1000*i+j))
    return tasks

def fingerprint(policy):
    files=[policy,policy.parent/'stats.json']
    opt=policy.parent/'optimizer.npz'
    if read(files[1])['mode']=='ppo':files.append(opt)
    return {p.name:digest(p) for p in files}

def update(d,dest,i,parent,paths,original=None):
    trials=[]
    n=sum(read(p/'episode.json')['stats']['n'] for p in paths)
    if not any(read(p/'episode.json')['stats']['winner'] is not None for p in paths):
        return parent,trials
    model=read(parent)
    before=unpack(model)
    for attempt,lr in enumerate(RATES):
        folder=original if attempt==0 and original else dest/f'trial-{attempt}'
        budget(d,n)
        if (d/'STOP').exists():return None,trials
        # Every trial starts with exactly the same weights, Adam state,
        # episode set and permutation. Never carry a rejected step forward.
        if not (folder/'stats.json').exists():
            learn(parent,paths,False,folder,12121+i,lr=lr)
        stats=read(folder/'stats.json')
        if stats['parent']!=digest(parent) or stats['before']['n']!=n or stats['mode']!='ppo':
            raise ValueError('Mismatched optimizer input')
        child=folder/'policy.json'
        rows,parts=dataset(paths,model,False)
        shift=drift(before,unpack(read(child)),parts)
        if shift['n']!=n:raise ValueError('Incomplete trust audit')
        del rows,parts
        gc.collect()
        accepted=stats['policySignal'] and shift['kl']<=LIMIT
        trial=dict(lr=lr,shift=shift,accepted=accepted,model=relative(child,d),files=fingerprint(child))
        print('trust',i,lr,shift,'accepted',accepted,flush=True)
        save(dest/f'audit-{attempt}.json',trial)
        trials.append(trial)
        if accepted:return child,trials
        if not stats['policySignal']:break
    return parent,trials

def run(worker,through):
    d=HOME/worker.version
    base=d/revision('numpy')/'0'
    first=read(base/'summary.json')['warm']
    parent=checked_path(d,first['parent'])
    out=d/version()
    print(out,flush=True)
    with exclusive(out):
        save(out/'plan.json',dict(split='search',parent=first['parent'],files=fingerprint(parent),
            rates=RATES,limit=LIMIT,first=digest(base/'summary.json'),version=out.name,worker=worker.version))
        streak=0
        for i in range(through):
            if (d/'STOP').exists():return
            if stamp()!=worker.version or version()!=out.name:raise ValueError('Source changed')
            dest=out/str(i)
            source=dest/'result.json'
            if source.exists():
                result=read(source)
                if result['parent']!=relative(parent,d) or result['before']!=fingerprint(parent):
                    raise ValueError('Stale parent')
                child=checked_path(d,result['child'])
                if result['after']!=fingerprint(child):raise ValueError('Bad checkpoint or optimizer')
                for episode in result['games']:
                    p=checked_path(d,episode['path'])
                    if digest(p/'episode.json')!=episode['episode'] or digest(p/'observations.gz')!=episode['obs']:
                        raise ValueError('Corrupt experience')
            else:
                games=[]
                tasks=schedule(d,i,streak) if i else [(g['j'],g['start'],g['seed']) for g in first['games']]
                save(dest/'schedule.json',tasks)
                paths=[]
                for idx,(j,start,seed) in enumerate(tasks):
                    path=dest/str(j) if i else checked_path(d,first['games'][idx]['path'])
                    budget(d,0)
                    if (d/'STOP').exists():return
                    t=worker.play(path,j,seed,parent,start=start)
                    if i and any(read(path/'episode.json')['data']['result']['remnantTurns']):
                        raise ValueError('Unexpected handover')
                    games.append(dict(path=relative(path,d),j=j,seed=seed,start=start,initial=t['initialRound'],
                        n=t['n'],winner=t['winner'],hash=t['hash'],episode=digest(path/'episode.json'),
                        obs=digest(path/'observations.gz')))
                    paths.append(path)
                child,trials=update(d,dest,i,parent,paths,base/'warm' if not i else None)
                if child is None:return
                result=dict(parent=relative(parent,d),before=fingerprint(parent),child=relative(child,d),
                            after=fingerprint(child),trials=trials,games=games)
                save(source,result)
            streak=streak+1 if parent==child else 0
            parent=child
            print('guard',i,'no-update streak',streak,'child',result['child'],flush=True)
            if (i+1)%8==0 and not (dest/'rotation.json').exists():
                scores=test(worker,d,dict(guard=parent))
                if not scores:return
                save(dest/'rotation.json',scores)

if __name__=='__main__':
    through=int(sys.argv[1])
    if through<1:raise ValueError('Expected a positive generation count')
    with contextlib.closing(Worker()) as worker:run(worker,through)
