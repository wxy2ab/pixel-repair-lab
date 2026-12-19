"""Estimate marginal strike values using unexpected combat outcomes.

For a fixed public state and proposed strike, average the feature vector over
the engine's exchange distribution. Its difference from the realized vector
is used only in training. It is not available to the player.
"""
from mistvale_rl_worker import HOME,SCRIPTS,read,save
from mistvale_rl_options import sha
import hashlib
import numpy as np

D=HOME/'impact-data-361147ae70683563707a1681c393c5c12258f7697f854893fe990f4645eba5ab'
def raw(file):
    return hashlib.sha256(file.read_bytes().rstrip(b'\r\n')).hexdigest()

def archive(n):
    plan=read(D/'plan.json')
    if plan['split']!='search' or D.name!='impact-data-'+plan['revision']:raise ValueError('Unsafe split')
    chain=raw(D/'plan.json')
    data=[]
    seen=set()
    games=[]
    count=0
    for j in range(n):
        path=D/f'case-{j}.json'
        g=read(path)
        if (g['chain'],g['j'],g['n'])!=(chain,j,2+j%3) or g['terrain'] in seen:raise ValueError('Invalid history')
        seen.add(g['terrain'])
        nplayers=g['n']
        last=-1
        for t in g['rows']:
            if not (0<=t['k']<nplayers and t['i']>last and t['a']['kind']=='attack' and
                    t['tick']==nplayers*t['r']+t['k']):raise ValueError('Bad sample')
            last=t['i']
            data.append(dict(**t,map=j,n=nplayers,leaders=g['leaders'],win=int(t['k']==g['winner'])))
        games.append(g['terrain'])
        count+=g['total']
        chain=raw(path)
    if read(D/f'through-{n}.json')!=dict(chain=chain,through=n,attacks=count,used=len(data)):
        raise ValueError('Unsealed training set')
    return data,games

def vector(t,r,n,leaders,y=None):
    g=[1,t['lord'],int(t['lord'] and leaders),t['healer'],t['hero'],t['ranged'],int(t['role'] in ('line','armor')),
       t['pressure'],min(2,t['threat']/30),min(1,r/24),int(n==2)]
    if y is None:y=t
    return np.array([v*y['dealt']/30 for v in g]+[v*y['kill'] for v in g]+
        [-y['taken']/30,-y['loss'],-t['ownLord']*y['taken']/30,-t['ownLord']*y['loss']])

def arrays(rows):
    # Baseline features are available immediately before the exchange.
    # Chooser sees only the smaller, paired, expected options.
    obs=[];residual=[];reward=[];boards=[]
    for t in rows:
        x=t['x']
        key=x,t['r'],t['n'],t['leaders']
        a=vector(*key)
        obs.append([t['r'],t['n'],t['leaders'],*t['context'],*a,x['threat'],x['pressure'],x['ownLord'],x['lord']])
        residual.append(vector(*key,t['y'])-a)
        reward.append([t['win'],t['net']])
        boards.append(t['map'])
    values=[np.array(x,float) for x in (obs,residual,reward)]
    if not all(np.isfinite(x).all() for x in values):raise ValueError('Non-finite input')
    return *values,np.array(boards)

def baseline(train,other):
    # Fitted on disjoint whole maps. Hidden random features model nonlinear
    # interactions without letting the value function see its own labels.
    x,_,y,_=train
    z=other[0]
    mean=x.mean(0)
    scale=np.maximum(x.std(0),.03)
    w=np.random.default_rng(88314).normal(size=(len(mean),96))/len(mean)**.5
    def design(x):
        v=np.clip((x-mean)/scale,-4,4)
        return np.column_stack([np.ones(len(x)),v,np.tanh(v@w)])
    a,b=design(x),design(z)
    reg=np.eye(a.shape[1])*100
    reg[0,0]=0
    pred=b@np.linalg.solve(a.T@a+reg,a.T@y)
    pred[:,0]=np.clip(pred[:,0],.01,.99)
    return pred

def model(data):
    _,z,y,boards=data
    pred=np.zeros_like(y)
    for fold in range(5):
        hold=boards%5==fold
        if not hold.any() or hold.all():raise ValueError('Missing fold')
        pred[hold]=baseline([t[~hold] for t in data],[t[hold] for t in data])
    # A shared effect for a generic hit or death plus smaller role-specific
    # corrections. Estimate the immediate exchange and terminal heads separately.
    reg=np.full(z.shape[1],85.)
    reg[[0,11,22,23]]=12.
    reg[[1,2,12,13,24,25]]=22.
    slopes=np.linalg.solve(z.T@z+np.diag(reg),z.T@(y-pred))
    return slopes,pred

def checked(train,test):
    slopes,_=model(train)
    _,z,y,m=test
    pred=baseline(train,test)
    base=(pred-y)**2
    surprise=(pred+z@slopes-y)**2
    # Difference in mean per-strike error, with whole-board uncertainty.
    ids=np.unique(m)
    parts=np.stack([(base-surprise)[m==j].sum(0) for j in ids])
    mass=np.array([sum(m==j) for j in ids])
    rng=np.random.default_rng(57291)
    idx=rng.integers(len(ids),size=(5000,len(ids)))
    diff=parts[idx].sum(1)/mass[idx].sum(1)[:,None]
    return dict(n=len(m),maps=len(ids),before=base.mean(0).tolist(),after=surprise.mean(0).tolist(),
        reduction=(base-surprise).mean(0).tolist(),interval=np.quantile(diff,[.025,.975],axis=0).T.tolist())

def revision():
    return 'impact-'+sha(SCRIPTS/'mistvale_rl_impact.py')[:18]

def train(n=180):
    data,games=archive(n)
    a=arrays(data)
    d=HOME/revision()/str(n)
    stop=n*2//3
    cut=a[-1]<stop
    report=checked([x[cut] for x in a],[x[~cut] for x in a])
    weights,pred=model(a)
    cal={k:dict(expected=sum(t['x'][k] for t in data),real=sum(t['y'][k] for t in data))
        for k in ['dealt','taken','kill','loss']}
    save(d/'model.json',dict(terminal=weights[:,0].tolist(),exchange=weights[:,1].tolist()))
    save(d/'terrain.json',games)
    save(d/'plan.json',dict(split='search',through=n,source=D.name,chain=raw(D/f'through-{n}.json'),
        teacher=sha(SCRIPTS/'mistvale_rl_impact.py'),model=sha(d/'model.json'),boards=sha(d/'terrain.json'),
        baseline='Five whole-map folds, public features only. Residuals are training targets, never live observations.'))
    save(d/'diagnostic.json',dict(n=len(data),calibration=cal,fitThrough=stop,transfer=report))
    print(d,len(data),cal,report,flush=True)

if __name__=='__main__':
    import sys
    train(int(sys.argv[1]) if len(sys.argv)>1 else 180)
