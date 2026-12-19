"""Public macro-action policy and an offline roll-out scheduler.

A macro-action commits a trusted controller for the match. All eligible
controllers were run from the same opening against the same opponents.
Targets are actual terminal outcomes, not predictions by a frozen teacher.
"""
from mistvale_rl_worker import HOME,SCRIPTS,save,read
import hashlib,json
import numpy as np

DATA=HOME/'options-input-v1'
FAMILIES=('town','siege','duel','multi')
def family(c):
    return ('town' if c['slots'] else 'siege' if c['goal']=='eliminate'
            else 'duel' if c['n']==2 else 'multi')

def sha(path):
    return hashlib.sha256(path.read_bytes()).hexdigest()

def context(c):
    n=c['n']
    l=c['goal']=='leaders'
    small=c['slots']==1
    return [n==2,n==3,n==4,l,small,l and small,
            *[c['slots']==k for k in range(5)],*[c['race']==k for k in range(6)],
            c['city'],c['first'],c['fog']=='all',c['fog']=='off',c['rich']-2,c['size']-3,
            c['trade']==1,c['craft']==1,c['train']==1]

def vector(c,x,indices):
    return context(c)+[x[i] for i in indices]

def norm(cases,indices):
    cols=np.array([vector(r['c'],r['x'],indices) for r in cases],np.float64)
    if not np.isfinite(cols).all():raise ValueError('non-finite observation')
    mean=cols.mean(0)
    scale=1/np.maximum(.01,cols.std(0))
    # Partition the influence of the setup and the larger spatial block.
    scale[26:]*=np.sqrt(18/max(1,len(indices)))
    return dict(mean=mean.tolist(),scale=scale.tolist(),indices=indices)

def features(norm,r):
    x=vector(r['c'],r['x'],norm['indices'])
    return np.r_[1.,np.clip((np.array(x)-norm['mean'])*norm['scale'],-3.,3.)]

def tail(b):
    return [float(b['win']),float(b['timeout']),min(3,b['actions']/1400),
            min(3,b['losses']/12),b['rounds']/30,b['losses']==0]

def dominates(a,b):
    return a['win'] and (not b['win'] or (a['rounds']<=b['rounds'] and a['losses']<=b['losses']
                 and (a['rounds']<b['rounds'] or a['losses']<b['losses'])))

def ridge(X,Y,penalty):
    reg=np.eye(X.shape[1])*penalty
    reg[0,0]=8.
    return np.linalg.solve(X.T@X+reg, X.T@Y)

def softmax(z):
    p=np.exp(z-z.max(1,keepdims=True))
    return p/p.sum(1,keepdims=True)

def log_softmax(z):
    centered=z-z.max(axis=-1,keepdims=True)
    return centered-np.log(np.sum(np.exp(centered),axis=-1,keepdims=True))

def gradient(X,rewards,weights,prior,temperature=.08,decay=.012):
    # Exact, full-menu policy gradient. No Monte Carlo sampling of options.
    z=X@weights
    logp=log_softmax(z+prior)
    p=np.exp(logp)
    correction=logp-log_softmax(np.asarray(prior))
    gain=rewards-temperature*correction
    avg=(p*gain).sum(1,keepdims=True)
    reg=weights.copy()
    reg[0]*=.05
    return (float(avg.mean()-.5*decay*np.sum(reg*weights)),
            X.T@(p*(gain-avg))/len(X)-decay*reg)

def actor(X,Y,priors,terrain,seed):
    # Reweight whole maps, never individual seats of the same map independently.
    rng=np.random.default_rng(seed)
    prior=priors*1.15
    nets=[]
    for k in range(6):
        w=np.zeros((X.shape[1],Y.shape[1]))
        idx=np.arange(len(X))
        if k:
            ids,group=np.unique(terrain,return_inverse=True)
            mass=rng.poisson(1.,len(ids))
            idx=np.repeat(idx,mass[group])
        if not len(idx):idx=np.arange(len(X))
        x,y,b=X[idx],Y[idx],prior[idx]
        m=np.zeros_like(w);v=m.copy()
        for t in range(1,61):
            _,dw=gradient(x,y,w,b)
            m=.9*m+.1*dw
            v=.999*v+.001*dw*dw
            w+=.018*m/(1-.9**t)/(np.sqrt(v/(1-.999**t))+1e-8)
        nets.append(w)
    return np.mean(nets,axis=0)

def fit(train,schema,menus,with_board):
    active=[r for r in train if r['x'] is not None]
    indices=[j for j,k in enumerate(schema) if with_board and not k.startswith(('army_','enemy_','matrix_'))]
    scale=norm(active,indices)
    agents={};search={}
    for no,f in enumerate(FAMILIES):
        subset=[r for r in active if family(r['c'])==f]
        arms=menus[subset[0]['group']]
        if not all(menus[t['group']]==arms for t in subset):raise ValueError('Changed option family')
        X=np.stack([features(scale,r) for r in subset])
        prior=np.array([[k==r['shoal'] for k in arms] for r in subset],float)
        win=np.array([[r['results'][k]['win'] for k in arms] for r in subset],float)
        late=np.array([[r['results'][k]['timeout'] for k in arms] for r in subset],float)
        Y=win-.20*late
        # Remove each context's shared difficulty without using a future outcome as input.
        advantage=Y-Y.mean(1,keepdims=True)
        learned=actor(X,advantage,prior,[r['terrain'] for r in subset],seed=1801+no)
        critic=ridge(X,advantage,penalty=max(80,len(X)*.7))
        agents[f]=dict(arms=arms,actor=learned.T.tolist(),value=critic.T.tolist())
        baseline=[r['results'][r['shoal']] for r in subset]
        # The offline scheduler may additionally know the completed parent's result.
        z=np.column_stack([X,np.stack([tail(b) for b in baseline])*4,prior*3])
        hit=np.array([[dominates(r['results'][a],b) for a in arms] for r,b in zip(subset,baseline)],float)
        effort=np.array([[np.log(max(.1,min(6,r['results'][a]['actions']/b['actions']))) for a in arms]
                        for r,b in zip(subset,baseline)])
        search[f]=dict(reward=ridge(z,hit,190).T.tolist(),cost=ridge(z,effort,240).T.tolist())
    return dict(schema=schema,scale=scale,agents=agents),search

def predict(policy,c,x,fallback):
    a=policy['agents'][family(c)]
    arms=a['arms']
    if fallback not in arms:raise ValueError('Missing default controller')
    if x is None:return {k:0. for k in arms},{k:0. for k in arms}
    z=features(policy['scale'],dict(c=c,x=x))
    q=np.array(a['value'])@z
    actor=np.array(a['actor'])@z
    return dict(zip(arms,q)),dict(zip(arms,actor))

def order(policy,search,c,x,default,before):
    f=family(c)
    arms=policy['agents'][f]['arms']
    if x is None:return [k for k in arms if k!=default]
    z=np.r_[features(policy['scale'],dict(c=c,x=x)),np.array(tail(before))*4,np.array([k==default for k in arms])*3]
    hit=np.array(search[f]['reward'])@z
    cost=np.exp(np.clip(np.array(search[f]['cost'])@z,-1.5,1.5))
    rank=np.maximum(hit,.001)/cost**.55
    return [arms[i] for i in np.argsort(-rank,kind='stable') if arms[i]!=default]

def choose(q,actor,default,ratio,margin):
    best=default
    value=margin
    for k in q:
        gain=(1-ratio)*(q[k]-q[default])+ratio*.08*(actor[k]-actor[default])
        if gain>value:
            best,value=k,gain
    return best

def trial(row,ranking):
    b=row['results'][row['shoal']]
    if len(set(ranking))!=len(ranking) or set(ranking)!=(set(row['results'])-{row['shoal']}):
        raise ValueError('Incomplete menu')
    left=2*b['actions']
    spent=0;tries=0;improved=[];best=b
    for k in ranking:
        if not left:break
        g=row['results'][k]
        cost=g['actions']
        paid=min(cost,left)
        left-=paid;spent+=paid
        if paid!=cost:break
        tries+=1
        if dominates(g,best):
            best=g
            improved.append(k)
    return dict(improved=improved,paid=spent,tried=tries,rescued=bool(improved and not b['win']))

def search_summary(trials):
    return dict(improved=sum(bool(t['improved']) for t in trials),
                rescue=sum(t['rescued'] for t in trials),
                repeat=sum(max(0,len(t['improved'])-1) for t in trials),
                commands=sum(t['paid'] for t in trials),complete=sum(t['tried'] for t in trials))

def check_batch(rows,plan,seen):
    maps={}
    for t in rows:
        key=t['terrain']
        if key in seen or set(t['results'])!=set(plan['menus'][t['group']]):
            raise ValueError('Repeated board or missing arms')
        n=t['c']['n']
        if n not in (2,3,4):raise ValueError('Invalid players')
        i,size,seats=maps.setdefault(key,(t['i'],n,[]))
        if (i,size)!=(t['i'],n):raise ValueError('Inconsistent map')
        seats.append(t['seat'])
        if t['shoal'] not in t['results'] or t['x'] is not None and len(t['x'])!=len(plan['schema']):
            raise ValueError('Invalid decision')
    for i,n,seats in maps.values():
        if sorted(seats)!=list(range(n)):raise ValueError('Invalid seats')
    seen.update(maps)

def load():
    plan,manifest=read(DATA/'plan.json'),read(DATA/'summary.json')
    if plan['split']!='search':raise ValueError('Invalid split')
    seen=set()
    batches={}
    for b in manifest['batches']:
        j=b['id']
        path=DATA/(str(j)+'.json')
        if sha(path)!=b['hash']:raise ValueError('Damaged batch')
        rows=read(path)
        check_batch(rows,plan,seen)
        batches[j]=rows
    if list(batches)!=manifest['order'] or list(batches)[:27]!=list(range(184,211)):raise ValueError('Wrong order')
    return plan,batches
