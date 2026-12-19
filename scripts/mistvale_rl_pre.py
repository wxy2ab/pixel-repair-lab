"""Behavior initialization. The last SEARCH board stays outside all fitting."""
from mistvale_rl_worker import HOME,stamp,read,save,WARM,SCRIPTS
from mistvale_rl_fit import learn,dataset,evaluate,unpack
from pathlib import Path
import sys,hashlib

def version():
    return hashlib.sha256(b''.join((SCRIPTS/('mistvale_rl_'+n+'.py')).read_bytes() for n in ['fit','pre','torch'])).hexdigest()

def init(backend='numpy'):
    d=HOME/stamp()
    schedule=read(d/'schedule.json')
    if schedule['warm']!=WARM:raise ValueError('Schedule mismatch')
    out=d/('pre-'+version()+'-'+backend)
    train=[d/'history'/str(j) for j in WARM[:-1]]
    if not (out/'stats.json').exists():
        learn(d/'initial.json',train,True,out,6283,epochs=6,backend=backend)
    test=d/'history'/str(WARM[-1])
    if (test/'episode.json').exists():
        old=read(d/'initial.json')
        _,by=dataset([test],old,True)
        scores={}
        for label,m in [('initial',old),('trained',read(out/'policy.json'))]:
            scores[label]=evaluate(unpack(m),by)
            del scores[label]['logpDrift'],scores[label]['valueDrift']
        save(out/'check.json',dict(j=WARM[-1],scores=scores))
        print('Held-out behavior',WARM[-1],scores,flush=True)
    return out
if __name__=='__main__':
    print(init(sys.argv[1] if len(sys.argv)>1 else 'numpy'))
