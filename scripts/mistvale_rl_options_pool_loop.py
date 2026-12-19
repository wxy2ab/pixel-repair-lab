"""Page allocation experiment. Adaptive weights use pooled, completed branches only."""
from mistvale_rl_options_stream import (read,save,sha,DATA,HOME,SCRIPTS,spec,directory,page,public,
    interval,exclusive,hashlib,json,time,check_batch,fit_paid)
from mistvale_rl_options_pool import MODES,allocation,proposals
import sys

def authorize():
    parent=directory(spec())
    initial=parent/'prior.json'
    names=['mistvale_rl_options_pool.py','mistvale_rl_options_pool_loop.py']
    settings=dict(split='search',upstream=spec(),prior=sha(initial),code=[sha(SCRIPTS/k) for k in names],
        models=MODES,protocol='First pass before repeats. Cap per page floor(1.95 x Shoal total). Refit paid adaptive pairs only.')
    root=HOME/('options-pool-'+hashlib.sha256(json.dumps(settings).encode()).hexdigest()[:20])
    return parent,root,settings

def load_page(parent,j,manifest):
    if j<=12:return page(j,manifest)
    d=parent/str(j)
    result=read(d/'result.json')
    if result['b']!=j or sha(d/'input.json')!=result['digests']['input']:raise ValueError('Bad input')
    item=read(d/'input.json')
    if item['b']!=j or result['source']!=item['source']:raise ValueError('Bad upstream link')
    return item

def compare(rows,k,base,metric):
    out=[dict(terrain=r['terrain'],n=r['n'],targets={a:dict(win=int(bool(r['trials'][name][metric])))
             for a,name in [('model',k),('shoal',base)]}) for r in rows]
    return interval(out,'model')

def report(rows):
    from mistvale_rl_options import search_summary
    play={}
    for k in ('shoal','frozen','adaptive'):
        pairs=[(r['targets'][k],r['targets']['shoal']) for r in rows]
        play[k]=dict(win=sum(g['win'] for g,_ in pairs),timeout=sum(g['timeout'] for g,_ in pairs),
           rescued=sum(g['win'] and not b['win'] for g,b in pairs),dropped=sum(b['win'] and not g['win'] for g,b in pairs))
    search={}
    for k in MODES:
        ts=[r['trials'][k] for r in rows]
        search[k]=dict(**search_summary(ts),covered=sum(t['tried']>0 for t in ts))
    return dict(maps=len(set(r['terrain'] for r in rows)),seats=len(rows),play=play,search=search)

def combined(rows):
    intervals={k+'-'+b:{m:compare(rows,k,b,m) for m in ('improved','rescued')}
        for k,b in [('rounds','menu'),('weighted','rounds'),('adaptive','weighted'),('adaptive','menu')]}
    return dict(**report(rows),paired=intervals,adaptiveVsShoal=interval(rows,'adaptive'))

def run(follow):
    upstream,root,settings=authorize()
    print(root,flush=True)
    manifest=read(DATA/'summary.json')
    source=read(DATA/'plan.json')
    if manifest['split']!='search' or sha(DATA/'summary.json')!=settings['upstream']['source'] or sha(DATA/'plan.json')!=manifest['plan']:
        raise ValueError('Wrong split')
    seen=set()
    for b in settings['upstream']['warm']:check_batch(page(b,manifest)['rows'],source,seen)
    pr=read(upstream/'prior.json')
    with exclusive(root):
        save(root/'plan.json',settings)
        seal=sha(root/'plan.json')
        history=[]
        checks=[]
        for b in range(1,31):
            if (root/'STOP').exists():return
            state=fit_paid(pr,history)
            d=root/str(b)
            save(d/'model.json',state)
            save(d/'commit.json',dict(b=b,observedThrough=b-1,prior=seal,model=sha(d/'model.json')))
            marker=upstream/str(b)/'result.json'
            if not marker.exists():print('Waiting for SEARCH',b,flush=True)
            while not marker.exists():
                if not follow or (root/'STOP').exists():return
                time.sleep(60)
            if authorize()!=(upstream,root,settings):raise ValueError('Changed environment')
            if (root/'STOP').exists():return
            data=load_page(upstream,b,manifest)
            rows=data['rows']
            check_batch(rows,source,seen)
            if (len(seen),len(rows))!=(972+36*b,108):raise ValueError('Invalid page')
            views=[public(r) for r in rows]
            parents=[r['results'][r['shoal']] for r in rows]
            limit=195*sum(r['actions'] for r in parents)//100
            plans={kind:[proposals(pr,state,r,p,kind) for r,p in zip(views,parents)] for kind in MODES}
            save(d/'orders.json',dict(limit=limit,plans=plans))
            receipts={}
            traces={}
            def finish(i,a):return rows[i]['results'][a]
            def cost(i,a):return rows[i]['results'][a]['actions']
            for k in MODES:
                ts,observed,log=allocation(views,parents,plans[k],k,limit,cost,finish)
                receipts[k]=ts
                traces[k]=log
                if k=='adaptive':
                    history.append(observed)
                    save(d/'paid.json',observed)
            save(d/'calls.json',traces)
            diagnostics=[]
            for i,r in enumerate(rows):
                bank=r['results']
                targets={'shoal':parents[i],'frozen':bank[plans['weighted'][i][0]],'adaptive':bank[plans['adaptive'][i][0]]}
                diagnostics.append(dict(terrain=r['terrain'],seat=r['seat'],n=r['c']['n'],
                   targets=targets,trials={k:receipts[k][i] for k in MODES}))
            checks.extend(diagnostics)
            save(d/'diagnostics.json',diagnostics)
            score=report(diagnostics)
            save(d/'result.json',dict(b=b,input=data['source'],stats=score,
                files={k:sha(d/(k+'.json')) for k in ('commit','orders','paid','calls','diagnostics')}))
            seal=sha(d/'result.json')
            print('SEARCH',b,limit,[v['improved'] for v in score['search'].values()],flush=True)
            if b in (12,30):
                tag='retrospective' if b==12 else 'extension'
                save(root/(tag+'.json'),dict(seal=seal,through=b,stats=combined(checks)))
                checks=[]
        save(root/'next.json',fit_paid(pr,history))
        save(root/'summary.json',dict(pages=len(history),seal=seal,model=sha(root/'next.json'),promoted=False))

if __name__=='__main__':
    if sys.argv[1:] not in ([],['--follow']):raise SystemExit('Expected [--follow]')
    run(bool(sys.argv[1:]))
