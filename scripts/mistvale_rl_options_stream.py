"""Sequential SEARCH replay. Commit state before accepting each new sealed page."""
import sys,subprocess,json,time,hashlib
from mistvale_rl_options import (HOME,SCRIPTS,DATA,sha,read,save,np,check_batch,trial,search_summary)
from mistvale_rl_options_train import interval
from mistvale_rl_options_bandit import prior,fit_paid,plan,collect
from mistvale_rl_probe import exclusive

SOURCE='6fedbceacbcb41536d029fc618eac5c61f405a1fc32b1ccdb1186ab1e468d15f'
FEED='mistvale-rl-options-feed.mjs'
UPSTREAM=HOME.parent/'inlet'/'shoal-forecast'/'603df8fe5c8755b03a32ba6ea47863ca68b2feb16cc8a2ddba0ad2b01c5cd84d'
def spec():
    files=[FEED]+['mistvale_rl_'+s+'.py' for s in ['options','options_train','options_bandit','options_stream']]
    return dict(source=SOURCE,split='search',versions={k:sha(SCRIPTS/k) for k in files},
        warm=list(range(184,211)),replay=[1,12],extension=[13,30],numpy=np.__version__,
        protocol='One prior fit. Shoal parent is known. Two parent lengths for paid alternatives. No censored or diagnostic label trains either model.')

def directory(settings):
    return HOME/('options-stream-'+hashlib.sha256(json.dumps(settings).encode()).hexdigest()[:20])

def page(b,summary):
    entry=next(t for t in summary['batches'] if t['id']==b)
    src=DATA/(str(b)+'.json')
    if sha(src)!=entry['hash']:raise ValueError('Bad batch')
    return dict(b=b,source=entry['source'],rows=read(src))

def fetch(b):
    cmd=['node','--import','./scripts/mistvale-evolution-input-cache.mjs','scripts/'+FEED,str(b)]
    s=subprocess.run(cmd,cwd=SCRIPTS.parent,stdout=subprocess.PIPE,encoding='utf8',check=True)
    obj=json.loads(s.stdout.strip().splitlines()[-1])
    if obj.get('b')!=b or obj.get('pending') or len(obj['rows'])!=108:raise ValueError('Unsealed page')
    return obj

def public(r):
    return {k:r[k] for k in ('i','seat','c','x','terrain','shoal')}

def evaluate(rows,plans,paid):
    # Diagnostic-only comparison. No object returned here enters fit_paid.
    out=[]
    for r,p,ob in zip(rows,plans,paid,strict=True):
        trials={k:trial(r,v) for k,v in p['order'].items()}
        if (list(ob['observed'])!=p['order']['online'][:trials['online']['tried']]
            or trials['online']['paid']>2*ob['parent']['actions']):raise ValueError('Budget mismatch')
        targets={k:r['results'][arm] for k,arm in p['routes'].items()}
        out.append(dict(terrain=r['terrain'],n=r['c']['n'],seat=r['seat'],trials=trials,targets=targets))
    return out

def stats(rows):
    def opening(k):
        pairs=[(r['targets'][k],r['targets']['shoal']) for r in rows]
        return dict(win=sum(g['win'] for g,b in pairs),timeout=sum(g['timeout'] for g,b in pairs),
            rescue=sum(g['win'] and not b['win'] for g,b in pairs),
            dropped=sum(not g['win'] and b['win'] for g,b in pairs),
            changed=sum(g['hash']!=b['hash'] for g,b in pairs))
    return dict(seats=len(rows),maps=len(set(t['terrain'] for t in rows)),
        play={k:opening(k) for k in ('shoal','frozen','online')},
        search={k:search_summary([t['trials'][k] for t in rows]) for k in ('static','frozen','online')})

def combined(rows):
    def paired(r):
        return dict(terrain=r['terrain'],n=r['n'],targets={a:dict(win=int(bool(r['trials'][k]['improved'])))
                        for a,k in [('online','online'),('shoal','frozen')]})
    return dict(**stats(rows),onlineVsShoal=interval(rows,'online'),searchVsFrozen=interval([paired(r) for r in rows],'online'))

def run(follow):
    settings=spec()
    root=directory(settings)
    print(root,flush=True)
    if sha(DATA/'summary.json')!=SOURCE:raise ValueError('Unknown input')
    summary=read(DATA/'summary.json')
    schema=read(DATA/'plan.json')
    if summary['split']!='search' or schema['split']!='search' or sha(DATA/'plan.json')!=summary['plan']:
        raise ValueError('Invalid split or plan')
    with exclusive(root):
        save(root/'plan.json',settings)
        seen=set()
        train=[]
        for b in settings['warm']:
            rows=page(b,summary)['rows']
            check_batch(rows,schema,seen)
            train.extend(rows)
        if (len(seen),len(train))!=(972,2916):raise ValueError('Missing warm maps')
        pr=prior(train,schema['schema'],schema['menus'])
        save(root/'prior.json',pr)
        anchor=sha(root/'prior.json')
        history=[]
        diagnostic=[]
        for b in range(1,31):
            if spec()!=settings:raise ValueError('Source changed')
            if (root/'STOP').exists():return
            d=root/str(b)
            state=fit_paid(pr,history)
            save(d/'model.json',state)
            save(d/'commit.json',dict(b=b,prior=sha(root/'prior.json'),previous=anchor,
                state=sha(d/'model.json'),seed=145789+b,source=SOURCE,observedThrough=b-1))
            if b>12:
                marker=UPSTREAM/('closed-'+str(b)+'.json')
                if not marker.exists():print('Committed through',b-1,'waiting for SEARCH',b,flush=True)
                while not marker.exists():
                    if not follow or (root/'STOP').exists():return
                    time.sleep(60)
                if spec()!=settings or (root/'STOP').exists():return
                item=fetch(b)
                save(d/'input.json',item)
            else:item=page(b,summary)
            rows=item['rows']
            check_batch(rows,schema,seen)
            if (len(seen),len(rows))!=(972+36*b,108):raise ValueError('Panel size changed')
            rng=np.random.default_rng(145789+b)
            picks=[plan(pr,state,public(r),r['results'][r['shoal']],rng) for r in rows]
            save(d/'plans.json',picks)
            labels=[]
            for r,p in zip(rows,picks,strict=True):
                bank=r['results']
                labels.append(collect(public(r),bank[r['shoal']],p,lambda a:bank[a]['actions'],bank.__getitem__))
            save(d/'paid.json',labels)
            history.append(labels)
            checks=evaluate(rows,picks,labels)
            diagnostic.extend(checks)
            save(d/'diagnostics.json',checks)
            digests={k:sha(d/(k+'.json')) for k in ('commit','plans','paid','diagnostics')}
            if b>12:digests['input']=sha(d/'input.json')
            score=stats(checks)
            save(d/'result.json',dict(b=b,source=item['source'],digests=digests,stats=score))
            anchor=sha(d/'result.json')
            print('SEARCH',b,'margin',state['margin'],'paid before',state['paid'],
                'play',[t['win'] for t in score['play'].values()],
                'improved',[t['improved'] for t in score['search'].values()],flush=True)
            if b in (12,30):
                tag='retrospective' if b==12 else 'extension'
                save(root/(tag+'.json'),dict(through=b,seal=anchor,stats=combined(diagnostic)))
                diagnostic=[]
        save(root/'next.json',fit_paid(pr,history))
        save(root/'summary.json',dict(seal=anchor,model=sha(root/'next.json'),pages=len(history),promoted=False))

if __name__=='__main__':
    if sys.argv[1:] not in ([],['--follow']):raise SystemExit('Expected [--follow]')
    run(bool(sys.argv[1:]))
