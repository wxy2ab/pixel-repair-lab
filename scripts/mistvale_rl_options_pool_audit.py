"""Independent replay of SEARCH budget receipts. Never loaded by a player or learner."""
from collections import defaultdict
from mistvale_rl_options import DATA,read,sha,save,dominates
from mistvale_rl_options_pool_loop import authorize,load_page,MODES

def replay(rows,d,kind):
    inputs=read(d/'orders.json')
    orders=inputs['plans'][kind]
    acts=read(d/'calls.json')[kind]
    checks=read(d/'diagnostics.json')
    left=sum(r['results'][r['shoal']]['actions'] for r in rows)*195//100
    if left!=inputs['limit']:raise ValueError('Limit changed')
    before=[r['results'][r['shoal']] for r in rows]
    best=before.copy()
    chain=[[] for r in rows]
    cost=[0]*len(rows)
    done=[0]*len(rows)
    for j,(i,a,n,finished) in enumerate(acts):
        if j<len(rows) and i!=j:raise ValueError('Revisit before first pass')
        if a!=orders[i][1][done[i]][0] or a==rows[i]['shoal']:raise ValueError('Illegal choice')
        after=rows[i]['results'][a]
        if (finished!=(after['actions']<=left) or n!=min(left,after['actions']) or n<=0):
            raise ValueError('Invalid receipt')
        left-=n
        cost[i]+=n
        if not finished:continue
        done[i]+=1
        if dominates(after,best[i]):
            chain[i].append(a)
            best[i]=after
    if left and any(done[i]!=len(t[1]) for i,t in enumerate(orders)):raise ValueError('Unspent')
    for i,r in enumerate(rows):
        ts=dict(improved=chain[i],paid=cost[i],tried=done[i],rescued=bool(chain[i] and not before[i]['win']))
        if ts!=checks[i]['trials'][kind]:raise ValueError('Unreproducible result')
    return best

def audit(start,end):
    upstream,root,_=authorize()
    summary=read(DATA/'summary.json')
    cases=[]
    for b in range(start,end+1):
        d=root/str(b)
        result=read(d/'result.json')
        for k,expected in result['files'].items():
            if sha(d/(k+'.json'))!=expected:raise ValueError('Archive changed')
        rows=load_page(upstream,b,summary)['rows']
        groups={k:replay(rows,d,k) for k in MODES}
        for i,r in enumerate(rows):
            s=r['shoal']
            parent=r['results'][s]
            wins={k:bool(v[i]['win']) for k,v in groups.items()}
            best=any(t['win'] for t in r['results'].values())
            cases.append(dict(b=b,i=r['i'],terrain=r['terrain'],seat=r['seat'],group=r['group'],n=r['c']['n'],
                actions=parent['actions'],wins=dict(shoal=parent['win'],**wins,menuCeiling=best),
                canImprove=any(dominates(t,parent) for t in r['results'].values())))
    def describe(g):
        return dict(seats=len(g),canImprove=sum(t['canImprove'] for t in g),
                    wins={k:sum(t['wins'][k] for t in g) for k in g[0]['wins']})
    keys=list(cases[0]['wins'])
    boards=defaultdict(list)
    for t in cases:boards[t['terrain']].append(t)
    if len(boards)!=(end-start+1)*36:raise ValueError('Non-unique boards')
    cold={k:sum(not any(t['wins'][k] for t in group) for group in boards.values()) for k in keys}
    hard=[t for t in cases if not t['wins']['weighted']]
    tag='review-'+str(end)
    save(root/(tag+'-unwon.json'),hard)
    out=dict(start=start,end=end,split='search',all=describe(cases),withoutWinningSeat=cold,
            missedAvailable=sum(t['wins']['menuCeiling'] for t in hard),
            noMenuWin=sum(not t['wins']['menuCeiling'] for t in hard),
            byN=[describe([t for t in cases if t['n']==n]) for n in [2,3,4]],
            byLength=[describe([t for t in cases if low<=t['actions']<high]) for low,high in [(0,1000),(1000,2500),(2500,10**9)]],
            byMode={k:describe([t for t in cases if t['group']==k]) for k in sorted({t['group'] for t in cases})},
            unwon=sha(root/(tag+'-unwon.json')),seal=sha(root/str(end)/'result.json'))
    save(root/(tag+'.json'),out)
    print(out['all'],cold,out['missedAvailable'],out['noMenuWin'])
if __name__=='__main__':
    import sys
    if sys.argv[1:] not in ([],['--extension']):raise SystemExit('Expected [--extension]')
    audit(13,30) if sys.argv[1:] else audit(1,12)
