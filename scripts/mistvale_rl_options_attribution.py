"""Local attribution on identical committed histories, with no future updates."""
from mistvale_rl_options_stream import (read,save,sha,DATA,directory,spec,page,public,np,plan,trial,search_summary)
from mistvale_rl_options_bandit import schedule,decision
from mistvale_rl_options_train import interval

def compare_ranks(pr,state,r,p):
    c,x,s=r['c'],r['x'],r['shoal']
    parent=r['results'][s]
    fixed=dict(state,explore=0)
    gains=decision(pr,state,c,x,s)[2]
    def rank(active,bonus):
        t=fixed if active else dict(fixed,heads={})
        return schedule(pr,t,c,x,s,parent,gains if bonus else dict.fromkeys(gains,0.),np.random.default_rng(0))[2]
    if rank(False,False)!=p['order']['frozen']:raise ValueError('Baseline ranking changed')
    base=p['order']['frozen']
    greedy=rank(True,True)
    if not p['explore'] and greedy!=p['order']['online']:raise ValueError('Unexplained priority change')
    return dict(frozen=base,bonus=rank(False,True),update=rank(True,False),
                both=greedy,online=p['order']['online'])

def diagnostic(root):
    info=read(DATA/'summary.json')
    pr=read(root/'prior.json')
    rows=[]
    for b in range(1,13):
        chunk=page(b,info)['rows']
        d=root/str(b)
        state=read(d/'model.json')
        if sha(d/'model.json')!=read(d/'commit.json')['state']:raise ValueError('Invalid state')
        rng=np.random.default_rng(145789+b)
        plans=[plan(pr,state,public(r),r['results'][r['shoal']],rng) for r in chunk]
        if plans!=read(d/'plans.json'):raise ValueError('Plan drift')
        for r,p in zip(chunk,plans):
            ranks=compare_ranks(pr,state,r,p)
            trials={k:trial(r,v) for k,v in ranks.items()}
            rows.append(dict(n=r['c']['n'],terrain=r['terrain'],page=b,trials=trials,explore=p['explore'],
                switched=ranks['online'][0]!=ranks['both'][0]))
    def score(group):
        return {k:search_summary([r['trials'][k] for r in group]) for k in rows[0]['trials']}
    def delta(a,b):
        pairs=[dict(terrain=r['terrain'],n=r['n'],targets={k:dict(win=int(bool(r['trials'][name]['improved'])))
               for k,name in [('model',a),('shoal',b)]}) for r in rows]
        return interval(pairs,'model')
    return dict(split='search',source=sha(root/'retrospective.json'),seats=len(rows),
        exploration=sum(t['explore'] for t in rows),switched=sum(t['switched'] for t in rows),
        scores=score(rows),firstHalf=score(rows[:648]),secondHalf=score(rows[648:]),
        swap=score([t for t in rows if t['switched']]),
        intervals={a+'-'+b:delta(a,b) for a,b in [('update','frozen'),('both','update'),('online','both')]})

if __name__=='__main__':
    root=directory(spec())
    result=diagnostic(root)
    save(root/'attribution.json',result)
    print(result)
