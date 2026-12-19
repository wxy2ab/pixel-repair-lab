"""Fit a probability map for the first incoming attack. No simulation, one BLAS thread."""
import gzip, json, sys, time
from pathlib import Path
import mistvale_tide_intent as it
from mistvale_hex_learn import load, write, np, sha

intent = 'dead31ce55d849b23b27491e1211d30d0f134d758465ea09f467cc43fd27332b'
teams = load(it.root/'teams.json')
assert sha((it.root/'teams.json').read_bytes().rstrip()) == intent
archive = it.net.HOME/'tide-archive'/load(it.source/'plan.json')['source']
revision = sha(Path(__file__).read_bytes().replace(b'\r\n',b'\n') + (it.revision+intent).encode())
root = it.net.HOME.parent/'inlet-tide-zone'/revision
terrain = '?.fhrwmcvkb'
scale = np.array([np.sqrt(.75),1.])
weights = [0., .05, .12, .30, 1.]


def read(i):
    def checked(path,key):
        buf = gzip.decompress((path/f'{i}.json.gz').read_bytes())
        assert sha(buf)==key
        data = json.loads(buf)
        assert (data['revision'],data['index'])==(path.name,i)
        return data
    meta = load(it.source/f'page-{i}.json')
    assert meta == load(it.source/'summary.json')['pages'][i-184]
    page = checked(it.source,meta['key'])
    assert page['source']==load(archive/f'batch-{i}.json')['key']
    batch = checked(archive,page['source'])['batch']
    assert len(batch)==24
    q=0
    for g in batch:
        last = {}
        for v in g['views']:
            t = page['rows'][q]
            q+=1
            b = v['x']
            assert (g['i'],g['terrain'],g['link'],v['seat'],v['offset'],b['round'],len(b['groups']))==tuple(
                t[f] for f in ('i','terrain','link','seat','offset','r','n'))
            assert len(t['target'])==t['n']-1 and t['r']>last.get(t['seat'],(0,))[0]
            prev = last.get(t['seat'])
            for j,z in enumerate(t['target']):
                assert (z['hits']>0)==(z['at'] is not None)==(z['time'] is not None)
                prev_refs = prev[1][j] if prev and prev[0]+1==t['r'] else z['refs']
                yield t,j,b,z,prev_refs
            last[t['seat']] = t['r'],[z['refs'] for z in t['target']]
    assert q==len(page['rows'])==meta['n']


def collect(a,b,seen):
    keys,features,refs,history,dims,ground,home,xy,arrival = ([] for _ in range(9))
    count = 0
    maps=[]
    for i in range(a,b+1):
        ids,tiles=set(),set()
        for t,j,board,z,prev in read(i):
            ids.add(t['i'])
            tiles.add(t['terrain'])
            count+=1
            if z['at'] is None:
                continue
            keys.append([t['i'],t['seat'],t['r'],j+1,t['n']])
            features.append(z['x'])
            refs.append(z['refs'])
            history.append(prev)
            w,h=board['w'],board['h']
            dims.append((w,h))
            ground.append(board['ground'])
            k=board['groups'][0]['home']
            home.append([k%w,k//w+.5*(k%w%2)])
            xy.append(z['at'])
            arrival.append(z['time'])
        assert len(ids)==len(tiles)==24 and not seen.intersection(ids|tiles)
        maps.extend(sorted(ids))
        seen.update(ids|tiles)
    d=dict(keys=np.array(keys),x=np.array(features,float),ref=np.array(refs,float),prev=np.array(history,float),
           home=np.array(home,float),shape=np.array(dims),ground=ground,n=count,xy=np.array(xy,float),time=np.array(arrival),maps=maps)
    d.update(geometry(d['x'],d['ref'],d['prev'],d['home'],d['shape']))
    d['y']=rotate(d['xy']-d['old'],d['axis'])/6
    print('SEARCH',a,b,len(keys),count,flush=True)
    return d


def rotate(delta,axis):
    return ((delta*scale)[:,None,:]@axis)[:,0]


def geometry(x,ref,prev,home,shape):
    # Inputs are public x and refs from this activation and the last one, never labels.
    old=ref[:,0]+it.offsets(x,ref)@np.array(teams['aim'])
    direct=(ref[:,6]-home)*scale
    u=direct/np.linalg.norm(direct,axis=1)[:,None]
    axis=np.stack((u,np.stack((-u[:,1],u[:,0]),axis=1)),axis=-1)
    center=(shape-1)*.5
    pts=np.concatenate((ref,home[:,None],center[:,None]),axis=1)
    delta=np.concatenate((pts-old[:,None],ref[:,:6]-prev[:,:6]),axis=1)
    loc=((delta*scale)@axis).reshape(len(x),-1)/6
    v=np.column_stack((x,shape[:,0]/30,loc))
    return dict(old=old,axis=axis,v=v)


def softmax(a):
    p=np.exp(a-a.max(axis=1,keepdims=True))
    return p/p.sum(axis=1,keepdims=True)


def components(out):
    raw=out.reshape(len(out),-1,4)
    return softmax(raw[:,:,0]),raw[:,:,1:3],np.clip(raw[:,:,3],-2.35,1.3)


def gradient(out,y,arrival,assist):
    mix,mu,s=components(out)
    diff=mu-y[:,None]
    inv=np.exp(-2*s)
    d2=(diff**2).sum(axis=2)*inv
    posterior=softmax(np.log(mix+1e-40)-2*s-.5*d2)
    # Optional auxiliary supervision. No time target is used at prediction.
    if assist:
        posterior*=1-assist
        posterior[np.arange(len(y)),arrival-1]+=assist
    grad=np.empty_like(out).reshape(len(out),-1,4)
    grad[:,:,0]=mix-posterior
    grad[:,:,1:3]=diff*(posterior*inv)[:,:,None]
    grad[:,:,3]=posterior*(2-d2)*((s>-2.35)&(s<1.3))
    return np.clip(grad.reshape(out.shape),-15,15)/len(out)


def train(d,seed,assist,epochs):
    rng=np.random.default_rng(seed)
    v=d['v']
    avg=v.mean(axis=0)
    sd=np.maximum(.14,v.std(axis=0))
    x=np.clip((v-avg)/sd,-4,4)
    params=[]
    for i,j in ((x.shape[1],48),(48,32),(32,20)):
        params.extend([rng.normal(0,(.8 if j!=20 else .3)/np.sqrt(i),(i,j)),np.zeros(j)])
    params[-1][3::4]=[-.75,-.6,-.35,-.2,.25]
    m=[np.zeros_like(a) for a in params]
    r=[np.zeros_like(a) for a in params]
    step=0
    for epoch in range(1,max(epochs)+1):
        indices=rng.permutation(len(x))
        for start in range(0,len(x),384):
            q=indices[start:start+384]
            a=x[q]
            w,b,z,c,f,e=params
            h=np.tanh(a@w+b)
            k=np.tanh(h@z+c)
            g=gradient(k@f+e,d['y'][q],d['time'][q],assist)
            s=(g@f.T)*(1-k*k)
            t=(s@z.T)*(1-h*h)
            grads=[a.T@t,t.sum(axis=0),h.T@s,s.sum(axis=0),k.T@g,g.sum(axis=0)]
            step+=1
            lr=.0025/(1+epoch*.045)*np.sqrt(1-.999**step)/(1-.9**step)
            for j,(u,grad) in enumerate(zip(params,grads)):
                m[j]=.9*m[j]+.1*grad
                r[j]=.999*r[j]+.001*grad*grad
                u-=lr*m[j]/(np.sqrt(r[j])+1e-8)
        if epoch in epochs:
            yield dict(seed=seed,assist=assist,epoch=epoch,avg=avg.tolist(),sd=sd.tolist(),params=[u.tolist() for u in params])


def predict(d,net):
    a=np.clip((d['v']-net['avg'])/net['sd'],-4,4)
    w,b,z,c,f,e=map(np.array,net['params'])
    mix,mu,s=components(np.tanh(np.tanh(a@w+b)@z+c)@f+e)
    center=d['old'][:,None]+(mu@d['axis'].transpose(0,2,1))*6/scale
    return mix,center,6*np.exp(s)


def grids(d):
    lookup=np.full(256,-1,dtype=np.int32)
    lookup[list(terrain.encode())]=np.arange(len(terrain))
    for w,h in np.unique(d['shape'],axis=0):
        q=np.nonzero(np.all(d['shape']==[w,h],axis=1))[0]
        g=lookup[np.frombuffer(''.join(d['ground'][i] for i in q).encode(),np.uint8)].reshape(len(q),-1)
        assert g.min()>=0
        k=np.arange(w*h)
        x=k%w
        cells=np.column_stack((x,k//w+.5*(x%2)))
        label=(d['xy'][q,0]+np.floor(d['xy'][q,1])*w).astype(int)
        assert np.array_equal(cells[label],d['xy'][q])
        yield q,g,cells,label


def density(predictions,q,cells):
    p=np.full((len(q),len(cells)),1e-16)
    for mix,mu,s in predictions:
        for j in range(mix.shape[1]):
            inv=1/(s[q,j,None]**2)
            d=.75*(cells[:,0]-mu[q,j,0,None])**2+(cells[:,1]-mu[q,j,1,None])**2
            p+=np.exp(-.5*d*inv)*inv*mix[q,j,None]/len(predictions)
    return p


def correction(d,nets):
    # Fit relative tile likelihood on training boards. '?' is its own public class.
    predictions=[predict(d,net) for net in nets]
    obs=np.zeros(len(terrain))
    expected=np.zeros_like(obs)
    for q,g,cells,label in grids(d):
        obs+=np.bincount(g[np.arange(len(g)),label],minlength=len(obs))
        for start in range(0,len(q),512):
            sub=slice(start,start+512)
            p=density(predictions,q[sub],cells)
            p/=p.sum(axis=1,keepdims=True)
            expected+=np.bincount(g[sub].ravel(),p.ravel(),minlength=len(obs))
    return ((obs+12)/(expected+12)).tolist()


def temperature(d,nets,factor):
    # Pick a single exponent on calibration before seeing the retrospective maps.
    predictions=[predict(d,net) for net in nets]
    losses={k:0. for k in (.8,.9,1.,1.1,1.2)}
    for q,g,cells,label in grids(d):
        p=density(predictions,q,cells)*np.asarray(factor)[g]
        for k in losses:
            t=p**k
            losses[k]-=float(np.log(t[np.arange(len(q)),label]/t.sum(axis=1)).sum())
    return min(losses,key=losses.get)


def score(d,nets,factor,power):
    pred=[predict(d,net) for net in nets]
    result=dict(gap=np.zeros((len(d['x']),len(weights))),mass=np.zeros((len(d['x']),len(weights))),
                at=np.zeros((len(d['x']),len(weights),2)),near=np.zeros_like(d['old']),loss=np.zeros(len(d['x'])))
    for q,g,cells,label in grids(d):
        a=np.abs(cells[:,0,None]-cells[:,0])
        distance=np.maximum(a,.5*a+np.abs(cells[:,1,None]-cells[:,1]))
        ring=(distance<=3).astype(float)
        for start in range(0,len(q),512):
            sub=slice(start,start+512)
            r=q[sub]
            ar=np.arange(len(r))
            p=(density(pred,r,cells)*np.asarray(factor)[g[sub]])**power
            p/=p.sum(axis=1,keepdims=True)
            area=p@ring
            err=p@distance
            result['loss'][r]=-np.log(p[ar,label[sub]])
            diff=(cells-d['old'][r,None])*scale
            result['near'][r]=cells[np.argmin(np.sum(diff*diff,axis=2),axis=1)]
            for j,alpha in enumerate(weights):
                choice=(area-alpha*err).argmax(axis=1)
                result['at'][r,j]=cells[choice]
                result['gap'][r,j]=distance[choice,label[sub]]
                result['mass'][r,j]=area[ar,choice]
    return result


def metrics(gap,prob=None,loss=None):
    hit=(gap<=3)
    r=dict(mean=float(gap.mean()),withinThree=float(hit.mean()),n=len(hit),hits=int(hit.sum()))
    if prob is not None:
        r.update(brier=float(np.mean((prob-hit)**2)),prob=float(prob.mean()),cellNLL=float(loss.mean()))
    return r


def report(d,res,j,keep):
    def old(p):
        return metrics(it.hexgap(p[keep],d['xy'][keep]))
    return dict(maps=len(set(d['keys'][keep,0])),old=old(d['old']),rounded=old(res['near']),
                zone=metrics(res['gap'][keep,j],res['mass'][keep,j],res['loss'][keep]))


def uncertainty(d,res,j):
    # The same engagement may occur in several windows, and seats share a board.
    # Replicate entire maps rather than treating successes as Bernoulli trials.
    keys=d['keys'][:,0]
    maps=sorted(d['maps'])
    group=np.searchsorted(maps,keys)
    grouped=lambda values:np.bincount(group,values,minlength=len(maps))
    rng=np.random.default_rng(971)
    copies=rng.multinomial(len(maps),np.full(len(maps),1/len(maps)),size=3000)
    denom=copies@grouped(np.ones(len(keys)))
    interval=lambda x:np.quantile((copies@grouped(x))/denom,[.025,.975]).tolist()
    gap=res['gap'][:,j]
    output={}
    for key,base in [('old',d['old']),('rounded',res['near'])]:
        old=it.hexgap(base,d['xy'])
        output[key]=dict(meanChange=interval(gap-old),hitChange=interval((gap<=3)*1.-(old<=3)*1.))
    return dict(group='map',maps=len(maps),resamples=len(copies),**output)


def run(verify):
    start=time.monotonic()
    print(root,flush=True)
    source=load(it.source/'plan.json')
    assert (source['split'],source['train'],source['cal'],source['test'])==('search',[184,200],[201,204],[205,210])
    plan=dict(revision=revision,intent=intent,source=it.source.name,archive=archive.name,numpy=np.__version__,
              train=[184,200],cal=[201,204],review=[205,210],pages=load(it.source/'summary.json')['pages'],
              seeds=[111,611],assist=[0.,.20],epochs=[8,16,28],weights=weights,
              select='pick power by cell NLL then minimum mean gap - 8 * hit fraction on calibration',
              outcome='first inbound ground attack target, conditional on inbound during the next five opportunities')
    tag=write(root,'plan',plan,verify)
    seen=set()
    d=collect(184,200,seen)
    cal=collect(201,204,seen)
    candidates=[]
    winner=None
    for assist in plan['assist']:
        replicas=[list(train(d,seed,assist,plan['epochs'])) for seed in plan['seeds']]
        for nets in zip(*replicas):
            factor=correction(d,nets)
            power=temperature(cal,nets,factor)
            res=score(cal,nets,factor,power)
            for j,alpha in enumerate(weights):
                m=metrics(res['gap'][:,j],res['mass'][:,j],res['loss'])
                objective=m['mean']-8*m['withinThree']
                candidates.append(dict(assist=assist,epoch=nets[0]['epoch'],alpha=alpha,power=power,objective=objective,metrics=m))
                if winner is None or objective<winner[0]:
                    winner=(objective,len(candidates)-1,j,dict(teams=teams,terrain=terrain,factor=factor,nets=nets,alpha=alpha,power=power))
            print('cal',assist,nets[0]['epoch'],candidates[winner[1]],round(time.monotonic()-start,1),flush=True)
    _,best,j,model=winner
    frozen=write(root,'ticket',dict(plan=tag,model=write(root,'model',model,verify),best=best,candidates=candidates),verify)
    print('frozen',frozen,flush=True)
    review=collect(205,210,seen)
    results={}
    for name,group in [('cal',cal),('review',review)]:
        res=score(group,model['nets'],model['factor'],model['power'])
        players=group['keys'][:,4]
        visible=group['x'][:,7]>0
        masks=dict(all=players>=2,duel=players==2,trio=players==3,four=players==4,visible=visible,hidden=~visible,
                   immediate=group['time']==1,later=group['time']>1,early=group['keys'][:,2]<=7)
        sections={k:report(group,res,j,mask) for k,mask in masks.items() if np.any(mask)}
        results[name]=dict(windows=group['n'],interval=uncertainty(group,res,j),**sections)
        print(name,sections['all'],flush=True)
    samples=[dict(key=review['keys'][i].tolist(),at=res['at'][i,j].tolist(),mass=float(res['mass'][i,j]))
             for i in range(0,len(review['x']),103)]
    sample=write(root,'sample',samples,verify)
    write(root,'summary',dict(ticket=frozen,sample=sample,**results),verify)
    print('done',round(time.monotonic()-start,1))


if __name__=='__main__':
    if sys.argv[1:] not in (['--run'],['--verify']):
        raise ValueError('Specify --run or --verify')
    run(sys.argv[1]=='--verify')
