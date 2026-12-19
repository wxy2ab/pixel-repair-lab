"""Rolling counterfactual policy improvement, with a separate search budget replay."""
from mistvale_rl_options import (HOME,SCRIPTS,DATA,read,save,sha,np,hashlib,load,fit,choose,
                                 family,predict,order,trial,search_summary,dominates,FAMILIES)
from collections import defaultdict
import itertools
from mistvale_rl_probe import exclusive

def run_id():
    hashes=[sha(SCRIPTS/('mistvale_rl_'+k+'.py')) for k in ('options','options_train')]
    return hashlib.sha256(''.join(hashes).encode()).hexdigest()[:18]

def build(train,plan):
    spec=plan['schema'],plan['menus']
    return {k:fit(train,*spec,with_board=k=='board') for k in ['rules','board']}

def calibrate(models,cal):
    scores=[]
    for name,(policy,_) in models.items():
        out=[(r,*predict(policy,r['c'],r['x'],r['shoal'])) for r in cal]
        for ratio,margin in itertools.product([0.,.5,1.],[0.,.04,.1,.2]):
            # Evaluate the complete decision rule, with an explicit no-change option.
            by_map=defaultdict(float)
            nw=nl=changed=0
            for r,q,a in out:
                k=choose(q,a,r['shoal'],ratio,margin)
                b,t=r['results'][r['shoal']],r['results'][k]
                nw+=t['win']-b['win'];nl+=t['timeout']-b['timeout']
                changed+=k!=r['shoal']
                by_map[r['terrain']]+=t['win']-b['win']-.2*(t['timeout']-b['timeout'])
            objective=sum(by_map.values())-.35*sum(x*x for x in by_map.values())**.5
            scores.append(dict(model=name,ratio=ratio,margin=margin,delta=nw,timeouts=nl,
                               changed=changed,score=objective))
    return sorted(scores,key=lambda a:(-a['score'],a['changed']))

def decisions(models,rule,rows):
    chosen=[]
    # Nothing in this pass can consult the seat's results.
    for t in rows:
        base=t['shoal']
        views={}
        for name,(policy,_) in models.items():
            q,actor=predict(policy,t['c'],t['x'],base)
            views[name]=(q,actor)
        q,a=views['board']
        q0,a0=views[rule['model']]
        live=choose(q0,a0,base,rule['ratio'],rule['margin'])
        routes=dict(base='base',shoal=base,critic=choose(q,a,base,0.,.04),
                    policy=choose(q,a,base,1.,.04),joint=choose(q,a,base,.5,.04),live=live)
        default=sorted((k for k in q if k!=base),key=lambda k:-q[k])
        chosen.append(dict(i=t['i'],seat=t['seat'],terrain=t['terrain'],n=t['c']['n'],routes=routes,
                          priority=default,advantage={k:float(q[k]-q[base]) for k in q}))
    return chosen

def rollout(models,rows,plans):
    policy,model=models['board']
    result=[]
    for r,p in zip(rows,plans):
        s=r['shoal'];b=r['results'][s]
        offline=order(policy,model,r['c'],r['x'],s,b)
        # The static order is the declared menu order, without the existing route.
        menu=[k for k in p['advantage'] if k!=s]
        ranked={'static':menu,'public':p['priority'],'search':offline}
        trials={k:trial(r,v) for k,v in ranked.items()}
        targets={k:{t:r['results'][arm][t] for t in ('hash','win','timeout','rounds','losses')}
                 for k,arm in p['routes'].items()}
        oracle=any(dominates(g,b) for g in r['results'].values())
        result.append(dict(**p,targets=targets,order=offline,trials=trials,possible=oracle))
    return result

def interval(rows,name):
    maps=defaultdict(int)
    sizes={}
    for r in rows:
        t=r['targets']
        maps[r['terrain']]+=t[name]['win']-t['shoal']['win']
        sizes[r['terrain']]=r['n']
    draws=np.zeros(10000)
    rng=np.random.default_rng(52993)
    for n in sorted(set(sizes.values())):
        z=np.array([a for k,a in maps.items() if sizes[k]==n])
        draws+=rng.choice(z,(len(draws),len(z))).sum(1)
    return (np.quantile(draws,[.025,.975])/len(rows)).tolist()

def report(rows):
    def score(name,rs):
        saved=dropped=win=late=changed=0
        for r in rs:
            g,b=r['targets'][name],r['targets']['shoal']
            saved+=g['win'] and not b['win']
            dropped+=b['win'] and not g['win']
            win+=g['win'];late+=g['timeout'];changed+=g['hash']!=b['hash']
        return dict(n=len(rs),win=win,timeout=late,rescue=saved,dropped=dropped,different=changed)
    parts={str(n):[r for r in rows if r['n']==n] for n in (2,3,4)}
    routes=list(rows[0]['targets'])
    return dict(maps=len(set(t['terrain'] for t in rows)),seats=len(rows),
                scores={k:score(k,rows) for k in routes},
                strata={n:{k:score(k,r) for k in routes} for n,r in parts.items()},
                liveVsShoal=interval(rows,'live'),
                possible=sum(t['possible'] for t in rows),
                search={k:search_summary([r['trials'][k] for r in rows]) for k in rows[0]['trials']})

def fit_phase(plan,batches,learn,cal,infer,out,rule=None):
    train=[r for j in learn for r in batches[j]]
    models=build(train,plan)
    if rule is None:
        tuning=calibrate(models,[r for j in cal for r in batches[j]])
        save(out/'calibration.json',tuning)
        rule=tuning[0]
    policy=models[rule['model']][0]
    deploy=dict(**policy,ratio=rule['ratio'],margin=rule['margin'])
    save(out/'policy.json',deploy)
    save(out/'search.json',dict(**models['board'][0],search=models['board'][1]))
    save(out/'alternatives.json',models['rules'][0])
    rows=[r for j in infer for r in batches[j]]
    if set(learn+cal)&set(infer):raise ValueError('Look-ahead')
    choice=decisions(models,rule,rows)
    save(out/'routes.json',choice)
    played=rollout(models,rows,choice)
    save(out/'receipts.json',played)
    score=report(played)
    save(out/'result.json',dict(train=learn,cal=cal,evaluate=infer,rule=rule,
        policy=sha(out/'policy.json'),searchModel=sha(out/'search.json'),
        orders=sha(out/'routes.json'),outcomes=sha(out/'receipts.json'),stats=score))
    print(out.name,'fit',len(train),'check',len(rows),'wins',{k:m['win'] for k,m in score['scores'].items()},
          'improved',{k:m['improved'] for k,m in score['search'].items()},flush=True)
    return rule,played

def main():
    plan,batches=load()
    series=list(batches)[27:]
    spec=dict(revision=run_id(),split='search',data=sha(DATA/'summary.json'),schema=sha(DATA/'plan.json'),
        prior=list(range(184,201)),cal=list(range(201,205)),history=list(range(205,211)),series=series,
        scoring='one whole game versus v13.12 per route; timeout is a non-win',
        training='all previous full panels, never a partial branch; budget replay is separate')
    root=HOME/('options-'+spec['revision']+'-'+spec['data'][:10])
    print(root,flush=True)
    with exclusive(root):
        save(root/'plan.json',spec)
        learn,cal,old=spec['prior'],spec['cal'],spec['history']
        rule,first=fit_phase(plan,batches,learn,cal,old,root/'initial')
        print('calibrated',rule,flush=True)
        learn=learn+cal+old
        later=[]
        for k in range(0,len(series),3):
            ids=series[k:k+3]
            if (root/'STOP').exists():return
            _,rows=fit_phase(plan,batches,learn,[],ids,root/str(ids[0]),rule)
            later+=rows
            learn=learn+ids
        if not later:raise ValueError('No further panels')
        for tag,rows in [('earlier',first),('later',later),('combined',first+later)]:
            s=report(rows)
            save(root/(tag+'.json'),s)
            print(tag,[s['maps'],s['scores']['live'],s['liveVsShoal']],flush=True)
        save(root/'summary.json',dict(version=spec['revision'],source=spec['data'],order=learn,
             rule=rule,combined=sha(root/'combined.json')))

if __name__=='__main__':main()
