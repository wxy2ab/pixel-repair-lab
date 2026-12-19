"""A public movement forecaster fitted to real regular-attack windows."""
from pathlib import Path
from mistvale_rl_impact import HOME,SCRIPTS,sha,raw,np,read,save
import json,subprocess,sys,hashlib

SOURCE=HOME/'zone-data-6a16583af156cccd29'
LABELS=['fire','kill','target','fall','dealt','taken']
BASIC=['hp','ratio','reach','speed','length','round','own','visible','minRange','incoming','hostile','shot','fog','players']
def load(n):
    spec=read(SOURCE/'plan.json')
    if spec['split']!='search' or spec['labels']!=LABELS or SOURCE.name!='zone-data-'+raw(SOURCE/'plan.json')[:18]:
        raise ValueError('Expected sealed SEARCH landings')
    prev=raw(SOURCE/'plan.json')
    xs=[];ys=[];ids=[];maps=[]
    total=0
    for j in range(n):
        f=SOURCE/f'case-{j}.json'
        item=read(f)
        meta=item['meta']
        if meta['terrain'] in maps or [meta['j'],meta['prev']]!=[j,prev]:raise ValueError('Broken map chain')
        maps.append(meta['terrain'])
        total+=item['n']
        seen=set()
        for t in item['rows']:
            key=t['k'],t['r'],t['id']
            if key in seen or t['until']!=(t['r']+1)*(2+j%3)+t['k']:raise ValueError('Wrong response window')
            seen.add(key)
            xs.append(t['x']);ys.append(t['y']);ids.append(j)
        prev=raw(f)
    if read(SOURCE/f'through-{n}.json')!=dict(through=n,all=total,n=len(ids),prev=prev):raise ValueError('Incomplete data')
    x,y=np.array(xs,float),np.array(ys,float)
    if x.shape!=(len(ids),len(spec['fields'])) or y.shape!=(len(ids),6) or not np.isfinite(x).all() or (
        not np.isfinite(y).all() or not np.isin(y[:,:4],[0,1]).all() or y.min()<0):raise ValueError('Bad landing')
    return spec['fields'],x,y,np.array(ids),maps

def score(z):
    out=np.empty_like(z)
    out[:,:4]=1/(1+np.exp(-np.clip(z[:,:4],-80,80)))
    out[:,4:]=np.exp(np.clip(z[:,4:],-12,3))
    return out

def fit(fields,x,y,limited=False,epochs=14,width=48):
    # Bernoulli heads for events, log-link mean damage for continuous targets.
    y=y.copy()
    y[:,4:]/=30
    rng=np.random.default_rng(76311)
    mean=x.mean(0)
    factor=1/np.maximum(.08,x.std(0))
    if limited:factor*=np.array([k in BASIC for k in fields])
    x=np.clip((x-mean)*factor,-5,5)
    c=np.clip(y.mean(0),.001,None)
    c[:4]=c[:4]/np.maximum(.001,1-c[:4])
    p=dict(W=rng.normal(size=(len(fields),width))*.09,B=np.zeros(width),
           D=rng.normal(size=(width,6))*.05,C=np.log(c),R=np.zeros((len(fields),6)))
    a={k:np.zeros_like(v) for k,v in p.items()}
    b={k:np.zeros_like(v) for k,v in p.items()}
    step=0
    for epoch in range(epochs):
        order=rng.permutation(len(x))
        for i in range(0,len(x),256):
            ids=order[i:i+256]
            u=x[ids]
            h=np.tanh(u@p['W']+p['B'])
            z=h@p['D']+p['C']+u@p['R']
            e=(score(z)-y[ids])/len(u)
            dh=(e@p['D'].T)*(1-h*h)
            grads=dict(W=u.T@dh,B=dh.sum(0),D=h.T@e,C=e.sum(0),R=u.T@e)
            step+=1
            for k,g in grads.items():
                if k not in ['C','B']:g+=.0007*p[k]
                a[k]=.9*a[k]+.1*g
                b[k]=.999*b[k]+.001*g*g
                p[k]-=.004*(1-.7*epoch/epochs)*(a[k]/(1-.9**step))/(np.sqrt(b[k]/(1-.999**step))+1e-8)
    return dict(format=1,width=width,fields=fields,labels=LABELS,center=mean.tolist(),factor=factor.tolist(),
        **{k:t.ravel().tolist() for k,t in p.items()})

def infer(net,x):
    u=np.clip((x-net['center'])*net['factor'],-5,5)
    h=np.tanh(u@np.reshape(net['W'],(-1,net['width']))+net['B'])
    out=score(h@np.reshape(net['D'],(-1,6))+net['C']+u@np.reshape(net['R'],(-1,6)))
    out[:,4:]*=30
    return out

def parity(net,x,p):
    js="""import {readFileSync} from 'node:fs'
import {predictor,outputs} from './scripts/mistvale-rl-zone-net.mjs'
const [net,examples]=JSON.parse(readFileSync(0,'utf8'))
const call=predictor(net)
console.log(JSON.stringify(examples.map(x=>{const r=call(x);return outputs.map(k=>r[k])})))"""
    payload=json.dumps([net,x.tolist()]).encode('utf8')
    actual=np.array(json.loads(subprocess.check_output(['node','--input-type=module','-e',js],input=payload,cwd=SCRIPTS.parent)))
    np.testing.assert_allclose(actual,p,rtol=1e-10,atol=1e-9)
    return float(np.max(abs(actual-p)))

def check(basic,full,y,ids):
    a=(basic-y)**2;b=(full-y)**2
    boards=np.unique(ids)
    parts=np.stack([(a-b)[ids==m].sum(0) for m in boards])
    count=np.array([sum(ids==m) for m in boards])
    samples=np.random.default_rng(391487).integers(len(boards),size=(5000,len(boards)))
    delta=parts[samples].sum(1)/count[samples].sum(1)[:,None]
    return dict(n=len(y),boards=len(boards),labels=LABELS,baseline=a.mean(0).tolist(),full=b.mean(0).tolist(),
        improvement=(a-b).mean(0).tolist(),interval=np.quantile(delta,[.025,.975],axis=0).T.tolist(),
        actual=y.sum(0).tolist(),estimate=full.sum(0).tolist())

def base():
    code=''.join(sha(f) for f in (Path(__file__),SCRIPTS/'mistvale-rl-zone-net.mjs',SCRIPTS/'mistvale-rl-zone.mjs'))
    return HOME/('zone-'+hashlib.sha256(code.encode()).hexdigest()[:18])

def run(cut,n):
    if not 0<cut<=n<=180:raise ValueError('Wrong split')
    fields,x,y,_,maps=load(cut)
    folder=base()/str(cut)
    print(folder,len(x),flush=True)
    nets=[]
    for key in ['basic','full']:
        net=fit(fields,x,y,key=='basic')
        save(folder/(key+'.json'),net)
        nets.append(net)
    save(folder/'plan.json',dict(split='search',train=cut,terrain=maps,source=SOURCE.name,
        seal=raw(SOURCE/f'through-{cut}.json'),model=sha(folder/'full.json'),control=sha(folder/'basic.json'),
        reference=BASIC,protocol='Fit both neural networks before opening later maps. Only movement-window outcomes.'))
    if cut==n:return
    names,x,y,ids,all_maps=load(n)
    if names!=fields or maps!=all_maps[:cut] or set(maps)&set(all_maps[cut:]):raise ValueError('Terrain reused')
    hold=ids>=cut
    x,y,ids=x[hold],y[hold],ids[hold]
    basic,full=[infer(net,x) for net in nets]
    risk=x[:,fields.index('hostile')]>0
    report=check(basic,full,y,ids)
    test=dict(all=report,contact=check(basic[risk],full[risk],y[risk],ids[risk]),
        drift=parity(nets[1],x,full),seal=raw(SOURCE/f'through-{n}.json'),terrain=all_maps[cut:])
    save(folder/f'test-{n}.json',test)
    print(test['drift'],report,flush=True)
if __name__=='__main__':run(*map(int,sys.argv[1:]))
