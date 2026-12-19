"""Allocate one capped SEARCH command pool across the seats of a whole page."""
import heapq
from mistvale_rl_options_bandit import reference,public_features,decision
from mistvale_rl_options import np,tail,dominates,family,order

MODES=('menu','rounds','weighted','adaptive')

def proposals(pr,state,view,parent,kind):
    if kind not in MODES:raise ValueError('Unknown allocation')
    c,x,s=view['c'],view['x'],view['shoal']
    arms=pr['opening']['agents'][family(c)]['arms']
    frozen,live,advantages=decision(pr,state,c,x,s)
    route=live if kind=='adaptive' else frozen
    alternatives=[a for a in arms if a!=s]
    effort=parent['actions']
    if x is None or kind=='menu':
        return route,[(a,1/effort**.65) for a in alternatives]
    ref=reference(pr,c,x,s,parent)
    z=np.r_[public_features(pr,c,x,s),np.array(tail(parent))*4]
    head=state['heads'].get(family(c),{}) if kind=='adaptive' else {}
    weights={}
    for a in alternatives:
        y=ref[a]
        if a in head:y=y+z@head[a]['outcome']
        hit,logratio=y
        cost=effort*np.exp(np.clip(logratio,-1.5,1.5))
        weights[a]=max(.001,float(hit))/(cost**.65)
    baseline=order(pr['opening'],pr['search'],c,x,s,parent)
    if kind=='adaptive':
        # Keep the first proposal stable. Use current paid experience to
        # select alternatives for the second and later attempts.
        baseline=baseline[:1]+sorted(baseline[1:],key=lambda a:-weights[a])
    return route,[(a,float(weights[a])) for a in baseline]

def allocation(views,parents,rankings,kind,limit,commands,finish):
    if not (len(views)==len(parents)==len(rankings)) or kind not in MODES:raise ValueError('Wrong page')
    if not isinstance(limit,int) or limit<0:raise ValueError('Invalid budget')
    best=parents.copy()
    records=[]
    stack=[]
    history=[]
    for i,(r,b,(proposal,arms)) in enumerate(zip(views,parents,rankings)):
        if not arms or len({k for k,_ in arms})!=len(arms) or any(a==r['shoal'] for a,_ in arms):
            raise ValueError('Illegal proposal')
        history.append(dict(**r,parent=b,proposal=proposal,observed={}))
        records.append(dict(paid=0,improved=[],tried=0,rescued=False))
        # Everyone gets a first turn before any revisit. Within the first
        # pass use the original public seat ordering.
        heapq.heappush(stack,(0,0,i))
    log=[]
    left=limit
    while stack and left:
        _,_,i=heapq.heappop(stack)
        t=records[i]
        _,arms=rankings[i]
        k=t['tried']
        arm=arms[k][0]
        n=commands(i,arm)
        if not isinstance(n,int) or n<=0:raise ValueError('Invalid duration')
        paid=min(n,left)
        left-=paid
        t['paid']+=paid
        log.append([i,arm,paid,n==paid])
        if n>paid:break
        g=finish(i,arm)
        if g['actions']!=n:raise ValueError('Inconsistent duration')
        history[i]['observed'][arm]=g
        t['tried']+=1
        if dominates(g,best[i]):
            best[i]=g
            t['improved'].append(arm)
            t['rescued']=not parents[i]['win']
        if k+1<len(arms):
            if kind in ('menu','rounds'):
                key=(k+1,0,i)
            else:
                # Original wins remain eligible. A seat already improved can
                # compete again at lower priority, with diminishing returns.
                scale=(.33 if t['improved'] else 1.)*(1.25 if not best[i]['win'] else 1.)
                key=(1,-scale*arms[k+1][1]/(1+.15*k),i)
            heapq.heappush(stack,key)
    if sum(t['paid'] for t in records)!=limit-left:raise ValueError('Lost commands')
    return records,history,log
