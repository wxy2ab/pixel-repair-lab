"""Public opposition and first engagement. The held-out maps never fit a coefficient."""
from pathlib import Path
import gzip, json, sys, time
import mistvale_hex_learn as net
from mistvale_hex_learn import load, write, np, sha

source = net.HOME/'tide-ahead'/'883b8f0cae1ce1f3c07ff45220bef2661583cee2b9c47bdaf6a40b5d12f6b607'
revision = sha(Path(__file__).read_bytes().replace(b'\r\n', b'\n') + net.revision.encode())
root = net.HOME/'tide-intent'/revision
names = ('pooled','nearest','teams')
goals = ('inbound','withinTwo','lord','elsewhere','outbound')

def page(i):
    b=gzip.decompress((source/f'{i}.json.gz').read_bytes())
    t=load(source/f'page-{i}.json')
    assert t['key']==sha(b) and t['index']==i
    v=json.loads(b)
    assert v['revision']==source.name and v['index']==i
    return t,v['rows']

def array(rows):
    ids,features,labels,refs,targets,weights,pooled,folds=[],[],[],[],[],[],[],[]
    counts={}
    for t in rows:
        counts[t['i']]=counts.get(t['i'],0)+len(t['target'])
    for t in rows:
        g=t['target']
        assert len(g)==t['n']-1
        avg=np.mean([z['x'] for z in g],axis=0)
        for j,z in enumerate(g):
            assert z['size']==18 and len(z['refs'])==7
            ids.append([t['i'],t['seat'],t['r'],j+1])
            features.append(z['x'])
            labels.append([z['hits']>0,0<(z['time'] or 0)<=2,z['lord']>0,z['other']>0,z['out']>0])
            refs.append(z['refs'])
            targets.append(z['at'] or [0,0])
            weights.append(1/counts[t['i']])
            pooled.append(avg)
            folds.append(t['batch']%4)
    m=np.array(weights,float)
    x=np.array(features,float)
    return dict(ids=np.array(ids),x=x,y=np.array(labels,float),refs=np.array(refs,float),
                xy=np.array(targets,float),mass=m/m.mean(),pooled=np.array(pooled),folds=np.array(folds))

def logistic_fit(x,y,mass,penalty=30):
    # Damped Newton, including a weak intercept penalty for rare labels.
    ridge=np.eye(x.shape[1])*penalty
    ridge[0,0]=.02
    out=[]
    for target in y.T:
        w=np.zeros(x.shape[1])
        for step in range(14):
            p=1/(1+np.exp(-np.clip(x@w,-35,35)))
            grad=x.T@((p-target)*mass)+ridge@w
            h=x.T@((mass*p*(1-p))[:,None]*x)+ridge
            d=np.linalg.solve(h,grad)
            w-=d/max(1.,np.max(np.abs(d))/4.)
            if np.max(np.abs(d))<1e-7:
                break
        out.append(w)
    return np.array(out)

def offsets(x,ref):
    # Translation-invariant shifts from the closest friendly front.
    z=ref[:,1:]-ref[:,:1]
    v=x[:,[0,4,7,8,9,11,12,1]]
    return (v[:,None,:,None]*z[:,:,None,:]).reshape(len(x),48,2).transpose(0,2,1)

def aim_fit(data,train):
    keep=train & (data['y'][:,0]>0)
    x=data['x'][keep]
    refs=data['refs'][keep]
    u=offsets(x,refs)
    target=data['xy'][keep]-refs[:,0]
    mass=data['mass'][keep]
    w=np.zeros(48)
    for step in range(6):
        # Downweight distant outliers without reassigning their targets.
        r=np.linalg.norm(u@w-target,axis=1)
        f=np.repeat(mass/np.maximum(1,r/2),2)
        a=u.reshape(-1,48)
        w=np.linalg.solve(a.T@(a*f[:,None])+300*np.eye(48),a.T@(target.reshape(-1)*f))
    return w

def matrix(d,k):
    return d['pooled'] if k=='pooled' else d['x'][:,:18] if k=='nearest' else d['x']

def fit(d,train,k):
    w=logistic_fit(matrix(d,k)[train],d['y'][train],d['mass'][train])
    return dict(kind=k,w=w.tolist(),aim=aim_fit(d,train).tolist() if k=='teams' else None)

def predict(d,m):
    z=matrix(d,m['kind'])@np.array(m['w']).T
    return 1/(1+np.exp(-np.clip(z,-35,35)))

def hexgap(a,b):
    x,y=np.abs(a-b).T
    return np.maximum(x,.5*x+y)

def dist(d,m):
    xy=d['xy']
    ref=d['refs']
    learned=ref[:,0]+offsets(d['x'],ref)@np.array(m['aim'])
    return {'front':hexgap(ref[:,0],xy),'midpoint':hexgap((ref[:,0]+ref[:,1])/2,xy),
            'corridor':hexgap(ref[:,5],xy),'learned':hexgap(learned,xy)}

def report(d,models,keep):
    y=d['y'][keep]
    s={'n':len(y),'maps':len(set(d['ids'][keep,0].tolist())),'events':y.sum(axis=0).astype(int).tolist()}
    for k,m in models.items():
        p=predict(d,m)[keep]
        loss=-(y*np.log(p)+(1-y)*np.log1p(-p))
        s[k]=dict(logloss=loss.mean(axis=0).tolist(),brier=((p-y)**2).mean(axis=0).tolist())
    s['location']={}
    for name,gaps in dist(d,models['teams']).items():
        a=gaps[keep][y[:,0]>0]
        s['location'][name]=dict(mean=float(a.mean()),withinThree=float(np.mean(a<=3)))
    return s

def collect(a,b,seen):
    pages,rows=[],[]
    for i in range(a,b+1):
        meta,part=page(i)
        ids=set(t['i'] for t in part)
        tiles=set(t['terrain'] for t in part)
        assert len(ids)==len(tiles)==24 and not seen.intersection(tiles|ids)
        seen.update(tiles|ids)
        for t in part:
            t['batch']=i
        rows.extend(part)
        pages.append(meta)
    return array(rows),pages

def run(verify=False):
    spec=load(source/'plan.json')
    assert (spec['split'],spec['train'],spec['cal'],spec['test'])==('search',[184,200],[201,204],[205,210])
    start=time.monotonic()
    print(root,flush=True)
    seen=set()
    d,pages=collect(184,200,seen)
    plan=dict(revision=revision,split='search',numpy=np.__version__,source=source.name,pages=pages,
              heads=goals,train=408,fold='batch % 4',n=len(d['x']),penalty=30,aimPenalty=300,
              primary='teams vs nearest, five opportunities inbound log loss on all test opponents')
    ticket=write(root,'plan',plan,verify)
    hashes={}
    for k in names:
        train=np.ones(len(d['x']),bool)
        m=fit(d,train,k)
        hashes[k]=write(root,k,m,verify)
        print(k,round(time.monotonic()-start,2),flush=True)
    models={k:load(root/(k+'.json')) for k in names}
    for j in range(4):
        keep=d['folds']!=j
        m=fit(d,keep,'teams')
        key='fold-'+str(j)
        hashes[key]=write(root,key,m,verify)
        print(key,round(time.monotonic()-start,2),flush=True)
    frozen=write(root,'ticket',dict(plan=ticket,hashes=hashes),verify)
    cal,q=collect(201,204,seen)
    valid=report(cal,models,np.ones(len(cal['x']),bool))
    write(root,'cal',valid,verify)
    test,r=collect(205,210,seen)
    meta=load(source/'summary.json')
    assert pages+q+r==meta['pages']
    multi=test['ids'][:,3]>0
    tests=dict(all=report(test,models,multi),duel=report(test,models,test['x'][:,1]>0),
               ffa=report(test,models,test['x'][:,1]==0),draft=report(test,models,test['ids'][:,2]==5),
               hidden=report(test,models,test['x'][:,7]==0))
    probs=predict(test,models['teams'])
    aim=test['refs'][:,0]+offsets(test['x'],test['refs'])@np.array(models['teams']['aim'])
    checks=[[test['ids'][j].tolist(),probs[j].tolist(),aim[j].tolist()] for j in range(0,len(probs),173)]
    sample=write(root,'sample',checks,verify)
    summary=dict(ticket=frozen,sample=sample,cal=valid,test=tests)
    write(root,'summary',summary,verify)
    print('test',tests['all'],flush=True)

if __name__=='__main__':
    mode=sys.argv[1]
    if mode not in ('--run','--verify','--follow'):
        raise ValueError(mode)
    if mode=='--follow':
        while not (source/'summary.json').exists():
            if (root/'STOP').exists():
                sys.exit()
            time.sleep(5)
    run(mode=='--verify')
