"""Train a complete legal-menu actor and per-seat terminal value from native rolls."""
from mistvale_rl_worker import read, save
from mistvale_rl_numpy import gradient as cpu, forward, export, update
import gzip, base64, json, hashlib, os, subprocess
import numpy as np

def unpack(model):
    s,a,h,d=map(model.get,('s','a','hidden','action'))
    shapes=dict(W=(s,h),R=(h,h),K=(h+1,d),F=(a,d),V=(h+1,1))
    return {k:np.asarray(model['weights'][k],np.float32).reshape(shape) for k,shape in shapes.items()}

def decode(s):
    return np.frombuffer(base64.b64decode(s),np.float32)

def dataset(paths,model,bc,steps=12):
    fingerprint=None
    if not bc:
        # Reproduce the JS actor's model digest, including number formatting.
        code="const b=require('fs').readFileSync(0);process.stdout.write(require('crypto').createHash('sha256').update(JSON.stringify(JSON.parse(b))).digest('hex'))"
        fingerprint=subprocess.check_output(['node','-e',code],input=json.dumps(model).encode()).decode()
    rows=[]
    by=[]
    for path in paths:
        item=read(path/'episode.json')
        meta=item['meta']
        if meta['mode']!=('bc' if bc else 'ppo'):
            raise ValueError('Mismatched training mode')
        if not bc and fingerprint!=meta['weights']:
            raise ValueError('Stale rollout weights')
        payload=(path/'observations.gz').read_bytes()
        if hashlib.sha256(b'"'+base64.b64encode(payload)+b'"').hexdigest()!=item['digest']:
            raise ValueError('Damaged observations')
        del payload
        data=item['data']
        label=data['result']['winner']
        seq={}
        with gzip.open(path/'observations.gz') as file:
            for line in file:
                e=json.loads(line)
                k=e['k']
                if data['trace'][e['i']][:2]!=[k,e['r']]:
                    raise ValueError('Seat changed')
                target=float(k==label)
                h=None if bc or not e['h0'] else decode(e['h0'])
                count=len(e['bias'])
                if not 0<=e['chosen']<count or not 1<count<=meta['cap']:
                    raise ValueError('Invalid action index')
                row=(decode(e['s']),decode(e['f']).reshape(count,-1),np.array(e['bias'],np.float32),
                     e['chosen'],target,e.get('logp',0.),target-e.get('value',0.),h,e.get('value',0.))
                seq.setdefault(k,[]).append(row)
                rows.append(row)
        if sum(map(len,seq.values()))!=item['stats']['n']:
            raise ValueError('Missing decisions')
        for series in seq.values():
            by.extend(series[i:i+steps] for i in range(0,len(series),steps))
    return rows,by

def make_batch(parts,h,mean=0.,inv=1.):
    b,l=len(parts),max(map(len,parts))
    c=max(len(r[2]) for series in parts for r in series)
    s=parts[0][0][0].size
    a=parts[0][0][1].shape[1]
    z=lambda *shape:np.zeros(shape,dtype=np.float32)
    d=dict(h=z(b,h),x=z(b,l,s),f=z(b,l,c,a),bias=np.full((b,l,c),-1e9,np.float32),
           action=np.zeros((b,l),np.int64),active=z(b,l),old=z(b,l),adv=z(b,l))
    d['return']=z(b,l)
    for i,series in enumerate(parts):
        if series[0][7] is not None:d['h'][i]=series[0][7]
        for j,(state,features,bias,chosen,r,old,adv,_,_) in enumerate(series):
            d['active'][i,j]=1
            d['x'][i,j]=state
            d['f'][i,j,:len(bias)]=features
            d['bias'][i,j,:len(bias)]=bias
            d['action'][i,j],d['return'][i,j],d['old'][i,j],d['adv'][i,j]=chosen,r,old,(adv-mean)*inv
    return d

def evaluate(weights,by,batch_size=8):
    n=right=0
    nll=brier=err=p_err=0.
    for pos in range(0,len(by),batch_size):
        parts=by[pos:pos+batch_size]
        batch=make_batch(parts,weights['R'].shape[0])
        _,_,_,lp,v=forward(weights,batch)
        for i,seq in enumerate(parts):
            for j,r in enumerate(seq):
                n+=1
                right+=int(lp[i,j].argmax()==r[3])
                nll-=float(lp[i,j,r[3]])
                brier+=(float(v[i,j])-r[4])**2
                err=max(err,abs(float(v[i,j])-r[8]))
                p_err=max(p_err,abs(float(lp[i,j,r[3]])-r[5]))
    return dict(n=n,accuracy=right/n,nll=nll/n,brier=brier/n,logpDrift=p_err,valueDrift=err)

def learn(parent,paths,bc,dest,seed,epochs=3,backend='numpy',lr=None):
    model=read(parent)
    rows,by=dataset(paths,model,bc)
    w=unpack(model)
    before=evaluate(w,by)
    if not bc and max(before['logpDrift'],before['valueDrift'])>1e-4:
        raise ValueError('Actor / learner mismatch '+str(before))
    positives=sum(t[4] for t in rows)
    signal=0<positives<len(rows)
    adv=np.array([t[6] for t in rows])
    mean=float(adv.mean())
    inv=1/max(.10,float(adv.std())) if signal else 0.
    opt={}
    if not bc and (parent.parent/'optimizer.npz').exists() and parent.name=='policy.json':
        with np.load(parent.parent/'optimizer.npz') as old:
            opt={k:old[k].copy() for k in old}
    rng=np.random.default_rng(seed)
    grad=cpu
    if backend=='torch':
        from mistvale_rl_torch import gradient as grad
    elif backend!='numpy':raise ValueError(backend)
    history=[]
    for epoch in range(epochs):
        ids=rng.permutation(len(by))
        avg=[]
        for pos in range(0,len(ids),8):
            batch=make_batch([by[k] for k in ids[pos:pos+8]],model['hidden'],mean,inv)
            stats,grads=grad(w,batch,bc,entropy=.002 if bc else (.01 if signal else 0.))
            stats['norm']=update(w,opt,grads,lr or (.002 if bc else .0003))
            avg.append(stats)
        metrics={k:float(np.mean([u[k] for u in avg])) for k in avg[0]}
        history.append(metrics)
        if not bc and metrics['kl']>.035:break
    after=evaluate(w,by)
    if bc:
        for item in [before,after]:
            item.pop('valueDrift');item.pop('logpDrift')
    result=dict(mode='bc' if bc else 'ppo',backend=backend,episodes=len(paths),
                before=before,after=after,positive=int(positives),policySignal=signal,
                history=history,steps=int(opt['t']),parent=hashlib.sha256(parent.read_bytes()).hexdigest())
    save(dest/'policy.json',export(w))
    if not bc:
        tmp=dest/('optimizer.'+str(os.getpid())+'.npz')
        np.savez(tmp,**opt)
        if (dest/'optimizer.npz').exists():
            with np.load(dest/'optimizer.npz') as other:
                if not all(np.array_equal(other[k],v) for k,v in opt.items()):
                    raise ValueError('Conflicting optimizer')
            tmp.unlink()
        else:tmp.replace(dest/'optimizer.npz')
    save(dest/'stats.json',result)
    print('trained',dest,json.dumps({k:v for k,v in result.items() if k!='history'}),flush=True)
    return result
