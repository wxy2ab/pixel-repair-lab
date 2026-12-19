"""Exact recurrent browser policy with a differentiable clipped PPO update."""
import numpy as np

def init(seed, s=671, a=171, hidden=96, action=48):
    rng = np.random.default_rng(seed)
    def normal(m, n, scale=1.0):
        return (rng.normal(size=(m, n)) * (scale / np.sqrt(m))).astype(np.float32)
    return dict(W=normal(s, hidden, 1.7), R=normal(hidden, hidden, .46),
                K=normal(hidden+1, action, .08), F=normal(a, action, 1.6),
                V=normal(hidden+1, 1, .2))

def export(w):
    return dict(format=1, s=w['W'].shape[0], a=w['F'].shape[0],
                hidden=w['R'].shape[0], action=w['F'].shape[1],
                weights={k:v.ravel().tolist() for k,v in w.items()})

def forward(w, batch):
    x=batch['x']
    b,l,s=x.shape
    h=batch['h']
    state=np.empty((b,l,1+h.shape[1]),np.float32)
    state[:,:,0]=1
    wx=x@w['W']
    for j in range(l):
        h=np.tanh(wx[:,j]+h@w['R'])
        state[:,j,1:]=h
    query=state@w['K']
    f=batch['f']
    n,c,a=b*l,f.shape[2],f.shape[3]
    code=np.tanh(f.reshape(n*c,a)@w['F']).reshape(n,c,-1)
    logits=(code@query.reshape(n,-1,1)).reshape(b,l,c)+batch['bias']
    logits-=logits.max(axis=2,keepdims=True)
    logp=logits-np.log(np.exp(logits).sum(axis=2,keepdims=True))
    value=1/(1+np.exp(-np.clip((state@w['V']).reshape(b,l),-60,60)))
    return state,query,code,logp,value

def gradient(weights,batch,bc,clip=.2,entropy=.01):
    w=weights
    state,query,code,logp,value=forward(w,batch)
    b,l,c=logp.shape
    n=b*l
    weight=batch['active']/batch['active'].sum()
    pick=batch['action']
    sel=np.take_along_axis(logp,pick[...,None],axis=2)[...,0]
    p=np.exp(logp)
    ent=-(p*logp).sum(axis=2)
    if bc:
        term=-sel
        dlog=-weight
        kl=clipfrac=0.
    else:
        adv=batch['adv']
        diff=sel-batch['old']
        ratio=np.exp(diff)
        term=-np.minimum(adv*ratio,adv*np.clip(ratio,1-clip,1+clip))
        use=((adv>0)&(ratio<=1+clip))|((adv<0)&(ratio>=1-clip))
        dlog=-weight*adv*ratio*use
        kl=float((weight*(ratio-1-diff)).sum())
        clipfrac=float((weight*(np.abs(ratio-1)>clip)).sum())
    gap=value-batch['return']
    loss=term+.5*gap**2-entropy*ent
    stats=dict(loss=float((weight*loss).sum()),policy=float((weight*term).sum()),
               value=float((weight*gap**2).sum()),entropy=float((weight*ent).sum()),
               kl=kl,clipfrac=clipfrac)
    dz=-dlog[...,None]*p+entropy*weight[...,None]*p*(logp+ent[...,None])
    dz=dz.reshape(n,c)
    dz[np.arange(n),pick.reshape(n)]+=dlog.reshape(n)
    dc=dz[:,:,None]*query.reshape(n,1,-1)*(1-code**2)
    dq=(dz[:,None,:]@code).reshape(n,-1)
    dv=(weight*gap*value*(1-value)).reshape(n,1)
    rows=state.reshape(n,-1)
    grads={'K':rows.T@dq,'V':rows.T@dv,
           'F':batch['f'].reshape(n*c,-1).T@dc.reshape(n*c,-1)}
    dh=(dq@w['K'][1:].T+dv@w['V'][1:].T).reshape(b,l,-1)
    ds=np.empty_like(dh)
    carry=np.zeros_like(batch['h'])
    for j in reversed(range(l)):
        ds[:,j]=(dh[:,j]+carry)*(1-state[:,j,1:]**2)
        carry=ds[:,j]@w['R'].T
    prev=np.concatenate((batch['h'][:,None],state[:,:-1,1:]),axis=1)
    grads.update(R=prev.reshape(n,-1).T@ds.reshape(n,-1),
                 W=batch['x'].reshape(n,-1).T@ds.reshape(n,-1))
    return stats,grads

def update(weights, opt, grads, lr, norm=.65):
    magnitude=float(np.sqrt(sum(float(np.square(g).sum()) for g in grads.values())))
    if not np.isfinite(magnitude):
        raise ValueError("non-finite gradient")
    scale=min(1.,norm/max(1e-10,magnitude))
    opt['t']=t=int(opt.get('t',0))+1
    for key,p in weights.items():
        g=grads[key]*scale
        m=opt.setdefault('m'+key,np.zeros_like(p))
        v=opt.setdefault('v'+key,np.zeros_like(p))
        m*=.9
        m+=.1*g
        v*=.999
        v+=.001*g*g
        p-=lr*(m/(1-.9**t))/(np.sqrt(v/(1-.999**t))+1e-8)
        if not np.isfinite(p).all():
            raise ValueError("non-finite parameters")
    return magnitude
