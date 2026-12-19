"""Rotation checks inside SEARCH. Results here never promote a player."""
from mistvale_rl_worker import HOME,Worker,read,save,contextlib
from mistvale_rl_seed import setup
from pathlib import Path
import os,sys,hashlib

PROBE=(84,85,86)

@contextlib.contextmanager
def exclusive(d):
    d.mkdir(exist_ok=True,parents=True)
    with (d/'trainer.pid').open('a+b') as f:
        f.seek(0)
        if os.name=='nt':
            import msvcrt
            msvcrt.locking(f.fileno(),msvcrt.LK_NBLCK,1)
        else:
            import fcntl
            fcntl.flock(f.fileno(),fcntl.LOCK_EX|fcntl.LOCK_NB)
        f.truncate(0)
        f.write(str(os.getpid()).encode())
        f.flush()
        yield

def test(worker,d,parents):
    groups={k:[] for k in parents}
    for seat in range(4):
        for j in PROBE:
            if seat>=2+j%3:continue
            for k,model in parents.items():
                if (d/'STOP').exists():return
                key=hashlib.sha256(model.read_bytes()).hexdigest()[:24]
                out=d/'probe'/key
                with exclusive(out):
                    t=worker.play(out/f'{j}-{seat}',j,37511+j*10+seat,model,seat=seat)
                    groups[k].append(dict(j=j,seat=seat,won=t['winner']==seat,winner=t['winner'],
                        timeout=t['reason']=='timeout',n=t['n'],actions=t['actions'],hash=t['hash'],
                        attacks=t['kinds'].get('attack',0),forced=len(t['forced'])))
                    if len(groups[k])==9:
                        report=dict(key=key,opponent='v13.12',split='search',maps=list(PROBE),
                            wins=sum(x['won'] for x in groups[k]),games=groups[k])
                        save(out/'check.json',report)
                        print('Rotation',k,key,report['wins'],'/ 9',flush=True)
    return groups

if __name__=='__main__':
    with contextlib.closing(Worker()) as worker:
        d=HOME/worker.version
        parents={str(i):Path(p).resolve() for i,p in enumerate(sys.argv[1:])} or setup(d,'numpy')
        test(worker,d,parents)
