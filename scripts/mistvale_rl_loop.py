"""A restartable SEARCH-only comparison of pure, curriculum and BC+RL."""
from mistvale_rl_worker import HOME,SCRIPTS,stamp,Worker,PILOT,WARM,read,save,contextlib
from mistvale_rl_seed import setup,version
from mistvale_rl_fit import learn
from mistvale_rl_probe import PROBE,exclusive,test
import hashlib,argparse,shutil,time,sys,gc

ARMS=('scratch','warm','pure')
# No RL training, including from recorded prefixes, on the diagnostic boards.
RESERVED={WARM[-1],*PROBE}
POOL=[j for j in range(90,180) if j not in RESERVED and j not in WARM]
def revision(backend):
    h=hashlib.sha256((version()+backend).encode())
    for name in ('loop','probe','seed'):
        h.update((SCRIPTS/('mistvale_rl_'+name+'.py')).read_bytes())
    return 'loop-'+h.hexdigest()[:24]

def plan(i,history):
    if i==0:return [(j,1) for j in PILOT]+[(j,40) for j in [93,94,95]]
    # One full deployment and two middle-game boards per paired round.
    # Vary map, seat count and execution seed. Prefer boards where changing
    # the policy has actually changed who wins. Maintain fresh exploration.
    info={}
    for old in history:
        for arm in ('scratch','warm'):
            for t in old[arm]['games']:
                if t['start']<=1:continue
                info.setdefault(t['j'],[]).append(t['winner'])
    def score(j):
        outcomes=info.get(j,[])
        winners=[x for x in outcomes if x is not None]
        changed=len(set(winners))>1
        return (len(winners)+1)/(len(outcomes)+2)+.6*changed-.07*len(outcomes)
    result=[]
    for p in range(3):
        if p==(i-1)%3:
            result.append((full(i,p),1))
            continue
        choices=[j for j in POOL if j%3==p]
        fresh=[j for j in choices if j not in info]
        known=[j for j in choices if j in info]
        repeat=known and (not fresh or (p+i)%2==0)
        j=max(known,key=score) if repeat else fresh[(i*7+p)%len(fresh)]
        result.append((j,40 if not repeat or score(j)<1 else (5 if i%2 else 3)))
    return result

def full(i,p):
    # Determine the pure arm's maps without any curriculum outcomes.
    return 108+3*((i*13+7*p)%36)+p

def tasks(i,arm,shared):
    if arm=='pure':
        return [(j,1) for j,_ in shared] if not i else [(full(i,p),1) for p in range(3)]
    return shared

def budget(d,n):
    if shutil.disk_usage(d).free < 12*1024**3:raise RuntimeError('Low space, restart after freeing disk')
    if sys.platform!='win32':return
    import ctypes
    status=(ctypes.c_ulonglong*8)()
    status[0]=64
    while True:
        if not ctypes.windll.kernel32.GlobalMemoryStatusEx(ctypes.byref(status)):
            raise OSError('Windows memory check failed')
        # Leave headroom for simultaneous native arena workers.
        if status[4]>450*1024**2+n*41000:return
        if (d/'STOP').exists():return
        print('Waiting for commit headroom',status[4],n,flush=True)
        time.sleep(30)

def relative(path,d):
    return path.relative_to(d).as_posix()

def step(worker,d,root,backend,arm,i,parent,group,group0):
    target=root/str(i)/arm
    if (target/'result.json').exists():return read(target/'result.json')
    paths=[]
    games=[]
    print('collect',i,arm,group,flush=True)
    for j,start in group:
        if (d/'STOP').exists():return
        if j in RESERVED:raise ValueError('Training overlap')
        path=target/str(j)
        if i==0 and (arm!='pure' or j in PILOT):
            path=d/group0['scratch' if arm=='pure' else arm][[60,61,62,93,94,95].index(j)]
        seed=20771+j+65537*i
        budget(d,0)
        if (d/'STOP').exists():return
        t=worker.play(path,j,seed,parent,start=start)
        if j!=t['j']:raise ValueError('Wrong board')
        games.append(dict(j=j,seed=seed,start=start,initial=t['initialRound'],winner=t['winner'],
            reason=t['reason'],n=t['n'],attacks=t['kinds'].get('attack',0),prefix=t['prefix'],hash=t['hash'],
            actions=t['actions'],forced=len(t['forced']),ms=t['ms'],path=relative(path,d)))
        paths.append(path)
    count=sum(g['n'] for g in games)
    stats=None
    child=parent
    # An all-zero-return batch cannot rank winning play. Leave even Adam
    # momentum and the shared encoder unchanged until a decisive game.
    if any(g['winner'] is not None for g in games):
        budget(d,count)
        if (d/'STOP').exists():return
        if (target/'stats.json').exists():stats=read(target/'stats.json')
        else:stats=learn(parent,paths,False,target,12121+i,backend=backend)
        if stats['parent']!=hashlib.sha256(parent.read_bytes()).hexdigest():
            raise ValueError('Wrong parent')
        if stats['policySignal']:child=target/'policy.json'
        gc.collect()
    result=dict(i=i,arm=arm,parent=relative(parent,d),child=relative(child,d),games=games,
        signal=child!=parent,n=count,ms=sum(g['ms'] for g in games),
        decisions=sum(g['winner'] is not None for g in games))
    save(target/'result.json',result)
    print('batch',i,arm,count,result['decisions'],'signal',result['signal'],flush=True)
    return result

def run(worker,through,backend='numpy'):
    d=HOME/worker.version
    root=d/revision(backend)
    parents=setup(d,backend)
    parents['pure']=parents['scratch']
    group0=read(d/('first-'+version()[:16]+'-'+backend)/'ready.json')
    print(root,flush=True)
    with exclusive(root):
        save(root/'plan.json',dict(worker=worker.version,learner=version(),backend=backend,
            variant=root.name,arms=ARMS,split='search',reserved=sorted(RESERVED),
            parents={k:relative(v,d) for k,v in parents.items()}))
        history=[]
        for i in range(through):
            if (d/'STOP').exists():return
            if stamp()!=worker.version or revision(backend)!=root.name:
                raise RuntimeError('Training sources changed')
            group=plan(i,history)
            report={}
            save(root/str(i)/'schedule.json',{k:tasks(i,k,group) for k in ARMS})
            for arm in ARMS:
                row=step(worker,d,root,backend,arm,i,parents[arm],tasks(i,arm,group),group0)
                if not row:return
                report[arm]=row
                parents[arm]=d/row['child']
            save(root/str(i)/'summary.json',report)
            history.append(report)
            # Rotation is diagnostic only. No fitting or promotion on probe results.
            if (i==0 or (i+1)%12==0) and not (root/str(i)/'rotation.json').exists():
                scores=test(worker,d,dict(scratch=parents['scratch'],warm=parents['warm']))
                if not scores:return
                save(root/str(i)/'rotation.json',scores)
            print('sealed',i,flush=True)

if __name__=='__main__':
    parser=argparse.ArgumentParser()
    parser.add_argument('--through',type=int,required=True)
    parser.add_argument('--backend',choices=['numpy','torch'],default='numpy')
    args=parser.parse_args()
    if args.through<1:parser.error('Missing generation count')
    with contextlib.closing(Worker()) as worker:run(worker,args.through,args.backend)
