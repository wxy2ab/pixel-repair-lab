"""Paired initial on-policy rolls, shared across learner experiments."""
from mistvale_rl_worker import HOME,Worker,read,save,PILOT,contextlib
from mistvale_rl_pre import version

def setup(d,backend):
    control=read(d/'ready.json')
    if control['version']!=d.name:raise ValueError('Engine mismatch')
    pre=d/('pre-'+version()+'-'+backend)
    if not (pre/'check.json').exists():raise ValueError('Run mistvale_rl_pre.py first')
    return dict(scratch=d/'initial.json',warm=pre/'policy.json')

def first(worker,d,backend='numpy'):
    parents=setup(d,backend)
    out=d/('first-'+version()[:16]+'-'+backend)
    groups={k:[] for k in parents}
    for start,indices in [(1,PILOT),(40,[93,94,95])]:
        for j in indices:
            for key,parent in parents.items():
                if (d/'STOP').exists():return
                path=(d if key=='scratch' and start==1 else out)/key/str(j)
                groups[key].append(path)
                worker.play(path,j,20771+j,parent,start=start)
    save(out/'ready.json',{k:[p.relative_to(d).as_posix() for p in paths] for k,paths in groups.items()})
    return groups

if __name__=='__main__':
    with contextlib.closing(Worker()) as worker:
        first(worker,HOME/worker.version)
