"""Fit a public mixture of three legal battle previews on sealed SEARCH maps."""
from mistvale_rl_impact_center import attach, LABELS
from mistvale_rl_impact import D,HOME,SCRIPTS,archive,read,raw,np,sha,save
from pathlib import Path
from collections import defaultdict
import hashlib,json,subprocess

CITY=HOME/'impact-cities-v1'
JS=SCRIPTS/'mistvale-rl-fog.mjs'
KEYS=('dealt','taken','kill','loss')
def load(n):
    data,terrain=archive(n)
    attach(data,n)
    plan=read(CITY/'plan.json')
    if plan['input']!=raw(D/'plan.json') or plan['split']!='search':raise ValueError('Wrong city source')
    chain=raw(CITY/'plan.json')
    it=iter(data)
    for j in range(n):
        f=CITY/f'case-{j}.json'
        g=read(f)
        if (g['chain'],g['j'],g['parent'])!=(chain,j,raw(D/f'case-{j}.json')):raise ValueError('Wrong city case')
        chain=raw(f)
        for q in g['rows']:
            t=next(it)
            if t['map']!=j or any(t[k]!=q[k] for k in ('i','r','k')):raise ValueError('Wrong strike')
            if not q['known'] and not t['context'][-1]:raise ValueError('Missing public capital')
            t['city']=q
    unknown=[t for t in data if not t['city']['known']]
    seal=read(CITY/f'through-{n}.json')
    if next(it,None) or seal!=dict(through=n,n=len(data),unknown=len(unknown),chain=chain,input=raw(D/f'case-{n-1}.json')):
        raise ValueError('Broken seal')
    return unknown,terrain

def path(r,own,n):
    p=sum(r>a for a in (6,10,14,20,30))
    return ['all',f'p{p}',f'{p}/{own}',f'{p}/{own}/{n}']

def values(x):
    return [x[k] for k in KEYS]
def design(t):
    return [values(k) for k in (t['x'],t['city']['c3'],t['city']['c4'])]
def cells(t):
    return path(t['r'],t['city']['own'],t['n'])

def solve(h,b):
    # Active sets for the two-dimensional simplex, including all its edges.
    zero=np.zeros(2)
    a,c=np.eye(2)
    opts=[]
    def edge(u,v):
        d=v-u
        return u+np.clip((b-h@u)@d/(d@h@d),0.,1.)*d
    trial=np.linalg.solve(h,b)
    if trial.min()>=0 and trial.sum()<=1:opts.append(trial)
    opts.extend([edge(zero,a),edge(zero,c),edge(a,c)])
    best=min(opts,key=lambda t:t@h@t-2*b@t)
    w=np.maximum(0,np.r_[1-best.sum(),best])
    return (w/w.sum()).tolist()

def fit(rows):
    # Do not infer a real capital or copy engine data to the player. Fit
    # convex weights for the three publicly computable forecasts directly.
    if not rows:raise ValueError('No training data')
    cellsByKey=defaultdict(list)
    for i,t in enumerate(rows):
        if t['city']['known']:raise ValueError('Already visible')
        for key in cells(t):cellsByKey[key].append(i)
    unit=np.array([24.,24.,1.,1.])
    x=np.array([design(t) for t in rows])/unit
    y=np.array([values(t['full']) for t in rows])/unit
    a=x[:,1:]-x[:,0:1]
    b=y-x[:,0]
    table={}
    for k,ids in sorted(cellsByKey.items(),key=lambda z:cells(rows[z[1][0]]).index(z[0])):
        level=cells(rows[ids[0]]).index(k)
        parent=table[cells(rows[ids[0]])[level-1]] if level else [1.,0.,0.]
        v=a[ids].transpose(0,2,1).reshape(-1,2)
        r=b[ids].reshape(-1)
        penalty=[.02,.35,.7,1.4][level]
        table[k]=solve(v.T@v+penalty*np.eye(2),v.T@r+penalty*np.array(parent[1:]))
    return table

def predict(table,t):
    if t['city']['known']:return values(t['x'])
    w=next(table[k] for k in reversed(cells(t)) if k in table)
    return (np.array(w)@design(t)).tolist()

def parity(table,rows,expected):
    script="""import {readFileSync} from 'node:fs'
import {mix} from './scripts/mistvale-rl-fog.mjs'
const [table,data]=JSON.parse(readFileSync(0,'utf8'))
console.log(JSON.stringify(data.map(t=>{
 const {dealt,taken,kill,loss}=mix(table,...t)
 return [dealt,taken,kill,loss]
})))"""
    batch=[[t['x'],t['city'],t['r'],t['n']] for t in rows]
    text=subprocess.check_output(['node','--input-type=module','-e',script],
        cwd=SCRIPTS.parent,input=json.dumps([table,batch]).encode('utf8'))
    got=np.array(json.loads(text))
    np.testing.assert_allclose(got,expected,atol=1e-11,rtol=0.)
    return float(np.max(np.abs(got-expected)))

def report(rows,y,pred,start,n):
    actual=np.array([values(t[y]) for t in rows])
    base=np.array([values(t['x']) for t in rows])
    board=np.array([t['map'] for t in rows])
    old=(base-actual)**2
    new=(pred-actual)**2
    parts=np.stack([(old-new)[board==i].sum(0) for i in range(start,n)])
    counts=np.bincount(board,minlength=n)[start:]
    idx=np.random.default_rng(43967).integers(len(parts),size=(5000,len(parts)))
    d=counts[idx].sum(1)
    delta=parts[idx].sum(1)[d>0]/d[d>0,None]
    return dict(n=len(rows),boards=int((counts>0).sum()),before=old.mean(0).tolist(),after=new.mean(0).tolist(),
        reduction=(old-new).mean(0).tolist(),interval=np.quantile(delta,[.025,.975],axis=0).T.tolist(),
        totals=np.stack([base,pred,actual]).sum(1).tolist())

def folder():
    code=''.join(sha(f) for f in [Path(__file__),JS,SCRIPTS/'mistvale_rl_impact_center.py',SCRIPTS/'mistvale_rl_impact.py'])
    return HOME/('fog-'+hashlib.sha256(code.encode()).hexdigest()[:18])

def run(start=120,n=180):
    if not 0<start<n<=180:raise ValueError('Invalid split')
    out=folder()/str(start)
    train,seen=load(start)
    table=fit(train)
    save(out/'table.json',table)
    save(out/'plan.json',dict(split='search',code=out.parent.name,train=start,n=len(train),model=sha(out/'table.json'),
         through=raw(CITY/f'through-{start}.json'),labels=raw(LABELS/f'through-{start}.json'),terrain=seen,fields=KEYS))
    print(out,len(train),table['all'],flush=True)
    rows,games=load(n)
    if games[:start]!=seen or set(games[start:])&set(seen):raise ValueError('Map overlap')
    hold=[t for t in rows if t['map']>=start]
    pred=np.array([predict(table,t) for t in hold])
    drift=parity(table,hold,pred)
    metrics={k:report(hold,k,pred,start,n) for k in ['full','y']}
    save(out/f'test-{n}.json',dict(start=start,n=n,drift=drift,hold=games[start:],metrics=metrics,
         through=raw(CITY/f'through-{n}.json'),labels=raw(LABELS/f'through-{n}.json')))
    print(drift,metrics)

if __name__=='__main__':
    import sys
    run(*map(int,sys.argv[1:]))
