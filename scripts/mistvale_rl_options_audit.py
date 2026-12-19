"""Reconstruct the rolling opening and ordering experiment from frozen weights."""
from mistvale_rl_options import HOME,DATA,sha,load,read,save
from mistvale_rl_options_train import decisions,rollout,interval,report

def effect(rows,key,other):
    # Pair by seat, resample entire maps within each player count.
    def pair(r):
        def hit(k):
            t=r['trials'][k]
            return {'win':int(bool(t[key]))}
        return dict(terrain=r['terrain'],n=r['n'],targets={'model':hit('search'),'shoal':hit(other)})
    return interval([pair(r) for r in rows],'model')

def verify(root):
    _,batches=load()
    summary=read(root/'summary.json')
    spec=read(root/'plan.json')
    if (spec['split'],spec['data'],spec['schema'],summary['combined'],summary['order'])!=(
            'search',sha(DATA/'summary.json'),sha(DATA/'plan.json'),sha(root/'combined.json'),list(batches)):
        raise ValueError('Wrong run')
    known=spec['prior']+spec['cal']
    allrows=[]
    for j,tag in enumerate(('initial','1','4','7','10')):
        d=root/tag
        done=read(d/'result.json')
        ids=done['evaluate']
        if (done['train']+done['cal']!=known or known+ids!=list(batches)[:len(known)+len(ids)]
            or done['rule']!=summary['rule'] or set(known)&set(ids)):
            raise ValueError('Out of order')
        for k,name in [('policy','policy'),('searchModel','search'),('orders','routes'),('outcomes','receipts')]:
            if done[k]!=sha(d/(name+'.json')):raise ValueError('Changed '+name)
        rows=[r for b in ids for r in batches[b]]
        board=read(d/'search.json')
        models=dict(rules=(read(d/'alternatives.json'),None),board=(board,board['search']))
        public=[{k:r[k] for k in ('c','x','shoal','i','seat','terrain')} for r in rows]
        planned=decisions(models,summary['rule'],public)
        if planned!=read(d/'routes.json'):raise ValueError('Opening mismatch')
        got=rollout(models,rows,planned)
        if got!=read(d/'receipts.json') or report(got)!=done['stats']:raise ValueError('Replay mismatch')
        for r,g in zip(rows,got):
            limit=2*r['results'][r['shoal']]['actions']
            if any(t['paid']>limit for t in g['trials'].values()):raise ValueError('Over budget')
        known.extend(ids)
        allrows.extend(got)
    if known!=list(batches) or report(allrows)!=read(root/'combined.json'):raise ValueError('Invalid summary')
    return dict(summary=sha(root/'summary.json'),split='search',resamples=10000,pairedBy='terrain',
        policyVsShoal=interval(allrows,'policy'),criticVsShoal=interval(allrows,'critic'),
        compared={b:{k:effect(allrows,k,b) for k in ('improved','rescued')} for b in ('static','public')})

if __name__=='__main__':
    import sys
    root=HOME/sys.argv[1]
    audit=verify(root)
    save(root/'paired.json',audit)
    print(audit)
