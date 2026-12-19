"""Offline two-choice action values for bounded, sequential search on SEARCH only."""
from mistvale_rl_options import (HOME,DATA,np,load,sha,save,read,FAMILIES,family,ridge,features,order,dominates,tail,trial,search_summary)
from mistvale_rl_options_train import interval
from mistvale_rl_options_stream import directory,spec,public
from pathlib import Path

BINS=np.arange(1,17)/8
def vector(learner,r,b):
    p=learner['opening']
    arms=p['agents'][family(r['c'])]['arms']
    return np.r_[features(p['scale'],r),np.array(tail(b))*4,np.array([a==r['shoal'] for a in arms])*3]

def target(r,arms):
    bank=r['results']
    parent=bank[r['shoal']]
    cost=np.array([bank[a]['actions'] for a in arms])/parent['actions']
    hit=np.array([dominates(bank[a],parent) for a in arms])
    # Success of an ordered pair counts once. If the first completed
    # proposal could not improve the parent, the second must fit in time.
    first=hit&(cost<=2)
    pair=first[:,None]|(hit[None,:]&(cost[:,None]+cost[None,:]<=2.))
    enough=hit[None,:]&(cost[None,:]<=BINS[:,None])
    return np.r_[first,pair.ravel(),enough.ravel()].astype(float)

def fit_pair(learner,rows):
    model={}
    for f in FAMILIES:
        arms=learner['opening']['agents'][f]['arms']
        subset=[r for r in rows if r['x'] is not None and family(r['c'])==f]
        x=np.stack([vector(learner,r,r['results'][r['shoal']]) for r in subset])
        y=np.stack([target(r,arms) for r in subset])
        model[f]=ridge(x,y,240.).tolist()
    return model

def values(learner,model,r,b):
    f=family(r['c'])
    arms=learner['opening']['agents'][f]['arms']
    z=vector(learner,r,b)
    out=z@model[f]
    k=len(arms)
    first=out[:k]
    pairs=out[k:k+k*k].reshape(k,k)
    after=out[k+k*k:].reshape(-1,k)
    return first,pairs,after

def choose(learner,model,r,b):
    s=r['shoal']
    base=order(learner['opening'],learner['search'],r['c'],r['x'],s,b)
    if r['x'] is None:return base,base,base,None
    first,pairs,after=values(learner,model,r,b)
    arms=learner['opening']['agents'][family(r['c'])]['arms']
    keys=[arms.index(k) for k in base]
    i,j=max(((i,j) for i in keys for j in keys if i!=j),key=lambda ij:pairs[ij])
    def to_front(*ids):
        return [arms[k] for k in ids]+[arms[k] for k in keys if k not in ids]
    one=to_front(max(keys,key=first.__getitem__))
    both=to_front(i,j)
    return base,one,both,{arms[k]:after[:,k] for k in keys}

def follow(parent,ranking,after,commands,finish):
    left=2*parent['actions']
    remaining=ranking[:]
    route=[]
    while left and remaining:
        if after is not None and route:
            budget=left/parent['actions']
            remaining.sort(key=lambda a:-np.interp(budget,BINS,after[a],left=0.))
        a=remaining.pop(0)
        route.append(a)
        n=commands(a)
        if n<=0:raise ValueError('Invalid cost')
        if n>left:break
        # Commit time even for a loss. A distinct next step may now fit.
        g=finish(a)
        if g['actions']!=n:raise ValueError('Invalid cost')
        left-=n
    return route+remaining

def run():
    d=directory(spec())
    old=read(d/'prior.json')
    info,batches=load()
    ids=list(range(184,211))
    model=fit_pair(old,[r for b in ids for r in batches[b]])
    home=HOME/('options-pairs-'+sha(Path(__file__))[:16])
    save(home/'plan.json',dict(split='search',fit=ids,evaluate=list(range(1,13)),prior=sha(d/'prior.json'),
        inputs=sha(DATA/'summary.json'),bins=BINS.tolist(),source=sha(Path(__file__))))
    save(home/'pair.json',model)
    w={k:np.asarray(v) for k,v in model.items()}
    rows=[]
    for j in range(1,13):
        for r in batches[j]:
            s=r['shoal']
            bank=r['results']
            b=bank[s]
            ref,one,both,after=choose(old,w,public(r),b)
            def loop(rank):
                return follow(b,rank,after,lambda k:bank[k]['actions'],bank.__getitem__)
            ranks=dict(frozen=ref,single=one,pair=both,refFollow=loop(ref),singleFollow=loop(one),pairFollow=loop(both))
            trials={k:trial(r,v) for k,v in ranks.items()}
            rows.append(dict(terrain=r['terrain'],seat=r['seat'],n=r['c']['n'],orders=ranks,trials=trials))
    save(home/'rows.json',rows)
    keys=list(rows[0]['trials'])
    def stats(rs):
        return {k:search_summary([r['trials'][k] for r in rs]) for k in keys}
    def paired(k):
        data=[dict(terrain=r['terrain'],n=r['n'],targets={a:dict(win=int(bool(r['trials'][v]['improved'])))
            for a,v in [('model',k),('shoal','frozen')]}) for r in rows]
        return interval(data,'model')
    result=dict(paired={k:paired(k) for k in keys},all=stats(rows),early=stats(rows[:648]),late=stats(rows[648:]),
                model=sha(home/'pair.json'),rows=sha(home/'rows.json'))
    if result['all']['frozen']!=read(d/'retrospective.json')['stats']['search']['frozen']:raise ValueError('Baseline changed')
    save(home/'summary.json',result)
    print(home)
    for k in keys:print(k,result['all'][k],result['paired'][k])
if __name__=='__main__':run()
