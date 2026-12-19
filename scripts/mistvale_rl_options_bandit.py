"""Paired contextual bandits with a command budget. Learners accept paid pairs only."""
from collections import defaultdict
from mistvale_rl_options import (np,dominates,features,norm,tail,predict,choose,order,family,fit)

def prior(rows,schema,menus):
    opening,search=fit(rows,schema,menus,True)
    # The local correction also sees the army and role matrix summaries.
    obs=norm([r for r in rows if r['x'] is not None],list(range(len(schema))))
    return dict(opening=opening,search=search,obs=obs)

def propose(opening,c,x,base):
    q,a=predict(opening,c,x,base)
    return choose(q,a,base,1.,.04),{k:float(.08*(a[k]-a[base])) for k in a}

def public_features(pr,c,x,s):
    f=family(c)
    arms=pr['opening']['agents'][f]['arms']
    z=features(pr['obs'],dict(c=c,x=x))
    return np.r_[3.,z[1:],np.array([s==k for k in arms])*3]

def reference(pr,c,x,s,parent):
    p=pr['opening']
    f=family(c)
    arms=p['agents'][f]['arms']
    z=np.r_[features(p['scale'],dict(c=c,x=x)),np.array(tail(parent))*4,np.array([k==s for k in arms])*3]
    b=pr['search'][f]
    y=np.column_stack((np.array(b['reward'])@z,np.array(b['cost'])@z))
    return dict(zip(arms,y))

def decision(pr,state,c,x,s):
    pick,gains=propose(pr['opening'],c,x,s)
    if x is None:return s,s,gains
    z=public_features(pr,c,x,s)
    head=state['heads'].get(family(c),{})
    for k in gains:
        if k!=s and k in head:gains[k]+=float(z@head[k]['reward'])
    live=max(gains,key=gains.get)
    return pick,live if gains[live]>state['margin'] else s,gains

def schedule(pr,state,c,x,s,parent,gains,rng):
    menu=[k for k in gains if k!=s]
    baseline=order(pr['opening'],pr['search'],c,x,s,parent)
    if x is None:return menu,baseline,baseline,False
    z=np.r_[public_features(pr,c,x,s),np.array(tail(parent))*4]
    head=state['heads'].get(family(c),{})
    pred=reference(pr,c,x,s,parent)
    scores={}
    for k in menu:
        y=pred[k]
        if k in head:y=y+z@head[k]['outcome']
        hit,logcost=y
        # Revisit actions where play and search disagree. This bonus only
        # changes ordering, never the credited outcome of an arm.
        bonus=.15*max(0.,min(.3,gains[k]))
        scores[k]=(max(.001,hit)+bonus)/np.exp(.55*np.clip(logcost,-1.5,1.5))
    active=sorted(menu,key=lambda k:-scores[k])
    explore=rng.random()<state['explore']
    if explore:active.insert(0,active.pop(int(rng.integers(len(active)))))
    return menu,baseline,active,explore

def plan(pr,state,public,parent,rng):
    c,x,s=public['c'],public['x'],public['shoal']
    frozen,active,gains=decision(pr,state,c,x,s)
    menu,static,online,explore=schedule(pr,state,c,x,s,parent,gains,rng)
    return dict(i=public['i'],seat=public['seat'],routes=dict(shoal=s,frozen=frozen,online=active),
        order=dict(static=menu,frozen=static,online=online),explore=explore)

def collect(public,parent,schedule,commands,finish):
    # commands simulates a capped native game. Only completion unlocks
    # finish(), the callback with the terminal result.
    s=public['shoal']
    left=2*parent['actions']
    labels={}
    for arm in schedule['order']['online']:
        if left==0:break
        if arm==s or arm in labels:raise ValueError('Repeated option')
        n=commands(arm)
        if n>left:break
        if n<=0:raise ValueError('Invalid action cost')
        result=finish(arm)
        if result['actions']!=n:raise ValueError('Inconsistent cost')
        labels[arm]=result
        left-=n
    return dict(**public,parent=parent,observed=labels,proposal=schedule['routes']['online'])

def payoff(g):
    return float(g['win'])-.20*float(g['timeout'])

def ridge(X,Y,reg):
    x,y=np.stack(X),np.stack(Y)
    if len(x)<x.shape[1]:
        return x.T@np.linalg.solve(x@x.T+np.eye(len(x))*reg,y)
    return np.linalg.solve(x.T@x+np.eye(x.shape[1])*reg,x.T@y)

def fit_paid(pr,history):
    # Diagnose only paid proposals. An abstention or a censored branch
    # contributes no reward evidence. Two weak pages trigger more exploration
    # and a more conservative deployment margin on the next page.
    streak=0
    data=defaultdict(list)
    for page in history:
        observed=0
        delta=0.
        for r in page:
            c,x,s,b=r['c'],r['x'],r['shoal'],r['parent']
            if x is None:continue
            if r['proposal'] in r['observed']:
                observed+=1
                delta+=payoff(r['observed'][r['proposal']])-payoff(b)
            _,prior_gain=propose(pr['opening'],c,x,s)
            ref=reference(pr,c,x,s,b)
            z=public_features(pr,c,x,s)
            u=np.r_[z,np.array(tail(b))*4]
            for k,g in r['observed'].items():
                diff=payoff(g)-payoff(b)-prior_gain[k]
                labels=np.array([dominates(g,b),np.log(np.clip(g['actions']/b['actions'],.1,6))])-ref[k]
                data[family(c),k].append((z,diff,u,labels))
        streak=streak+1 if not observed or delta<=0 else 0
    heads=defaultdict(dict)
    for (f,k),pairs in data.items():
        z,diff,u,labels=zip(*pairs)
        heads[f][k]=dict(pairs=len(pairs),reward=ridge(z,diff,550.).tolist(),
                         outcome=ridge(u,labels,750.).tolist())
    return dict(heads=dict(heads),weak=streak,margin=.08 if streak>=2 else .04,
                explore=1/6 if streak>=2 else 1/12,paid=sum(map(len,data.values())))
