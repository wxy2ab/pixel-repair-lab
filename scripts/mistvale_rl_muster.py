"""Measure a change of prior separately from the subsequent PPO updates.

The diagnostic fixes the sixth Tempo weights and game seeds. Independent
training starts at the original random weights, on leader-victory maps only.
"""
from mistvale_rl_worker import HOME,SCRIPTS,Worker,stamp,save,read
from mistvale_rl_probe import exclusive
from mistvale_rl_guard import update
from mistvale_rl_loop import budget,relative
from mistvale_rl_tempo import START,revision as tempo
from mistvale_rl_options import sha
from pathlib import Path
import hashlib,contextlib,subprocess,sys

def revision():
    names=['mistvale-rl-muster.mjs','mistvale-rl-muster-worker.mjs','mistvale_rl_tempo.py']
    blob=tempo()+sha(Path(__file__))+''.join(sha(SCRIPTS/k) for k in names)
    return 'muster-'+hashlib.sha256(blob.encode()).hexdigest()[:20]

class League(Worker):
    def __init__(self):
        self.version=stamp()
        self.proc=subprocess.Popen(['node','--import','./scripts/mistvale-evolution-input-cache.mjs',
           'scripts/mistvale-rl-muster-worker.mjs'],cwd=SCRIPTS.parent,
            stdin=subprocess.PIPE,stdout=subprocess.PIPE,text=True,encoding='utf8')
        if self.recv()!=dict(ready=True):raise ValueError('Startup failed')

def schedule():
    pool=[[],[],[]]
    seen=set()
    for page in (2,3,4,5):
        bank=read(HOME.parent/'inlet-selfplay-bank'/f'page-{page}.json')['manifest']
        if bank['split']!='search' or bank['index']!=page:raise ValueError('Unsafe split')
        for m in bank['maps']:
            j=m['i']-468000
            held=84<=j<90
            if not held and (j<108 or m['config']['victory']!='leaders'):continue
            if m['terrain'] in seen or m['players']!=2+j%3:raise ValueError('Repeated or invalid map')
            seen.add(m['terrain'])
            if not held:pool[j%3].append(j)
    if len(seen)!=60 or [len(p) for p in pool]!=[18]*3:raise ValueError('Unexpected schedule')
    return [[dict(j=j,seed=223135+j,rival=(i//6)%(2+p) if i%6==2*p+1 else None)
        for p,j in enumerate(group)] for i,group in enumerate(zip(*pool,strict=True))]

def stop(root):
    if (START/'STOP').exists() or (root/'STOP').exists():return True
    if revision()!=root.name or stamp()!=START.name:raise ValueError('Source changed')
    return False

def run(w,root,path,parent,mode,j,seed,rival):
    budget(START,0)
    if stop(root):return None
    w.send(dict(mode=mode,dir=str(path),model=str(parent),j=j,seed=seed,rival=rival,revision=root.name))
    stats=w.recv()
    item=read(path/'episode.json')
    meta=item['meta']
    active=[rival] if mode=='probe' else [k for k in range(2+j%3) if k!=rival]
    if [meta[k] for k in ('mode','j','seed','active','revision')]!=[mode,j,seed,active,root.name]:
        raise ValueError('Wrong seat or archive')
    if stats!=item['stats'] or stats['winner']!=item['data']['result']['winner']:raise ValueError('Wrong result')
    print(mode,j,rival,stats['n'],stats['winner'],stats['rounds'],flush=True)
    return item

def opening(data,seat):
    early=[a for k,r,a in data['trace'] if k==seat and r<=5]
    return dict(muster=sum(a['kind'] in ('recruit','hireHero') for a in early),
        moves=sum(a['kind']=='move' for a in early),upgrade=sum(a.get('op')=='upgrade' for a in early),
        attack=sum(a['kind']=='attack' for a in early))

def probe(w,root,name,parent,old=None):
    base=root/name
    rows=[]
    for j in range(84,87) if old else range(87,90):
        for k in range(2+j%3):
            seed=681926+j
            path=base/f'{j}-{k}'
            item=run(w,root,path,parent,'probe',j,seed,k)
            if not item:return False
            data=item['data']
            cur=data['result']
            row=dict(j=j,k=k,won=cur['winner']==k,opening=opening(data,k),winner=cur['winner'],
                timeout=cur['reason']=='timeout',remnant=cur['remnantTurns'][k],out=cur['outAt'][k],
                receipt=sha(path/'episode.json'))
            if old:
                prior=read(old/'vs-v1312'/'v1312'/str(j)/f'seat-{k}.json')
                if any(prior['meta'][f]!=item['meta'][f] for f in ('map','j','seed','cap')) or (
                    prior['meta']['model']!=item['meta']['weights'] or prior['meta']['seat']!=k or
                    prior['data']['combat']!=data['combat']):raise ValueError('Unpaired comparison')
                row.update(before=opening(prior['data'],k),wasWin=prior['data']['result']['winner']==k)
            elif name!='initial':
                control=read(root/'initial'/f'{j}-{k}'/'episode.json')
                if any(control['meta'][f]!=item['meta'][f] for f in ('map','j','seed','active')) or (
                    control['data']['combat']!=data['combat']):raise ValueError('Different control')
                row.update(wasWin=control['stats']['winner']==k)
            rows.append(row)
    report=dict(model=sha(parent),wins=sum(t['won'] for t in rows),timeout=sum(t['timeout'] for t in rows),rows=rows)
    if 'wasWin' in rows[0]:
        report.update(base=sum(t['wasWin'] for t in rows),saved=sum(t['won'] and not t['wasWin'] for t in rows),
            dropped=sum(t['wasWin'] and not t['won'] for t in rows))
    for key in ['before','opening']:
        if key in rows[0]:report[key]={k:sum(t[key][k] for t in rows) for k in rows[0][key]}
    save(base/'summary.json',report)
    print(name,{k:v for k,v in report.items() if k!='rows'},flush=True)
    return True

def main(w,through):
    if w.version!=START.name or not 0<=through<=18:raise ValueError('Engine or budget')
    root=START/revision()
    groups=schedule()
    old=START/tempo()/'5'
    fixed=START/read(old/'result.json')['child']
    if sha(fixed)!=read(old/'result.json')['policy']:raise ValueError('Diagnostic checkpoint')
    parent=START/'initial.json'
    print(root,flush=True)
    with exclusive(root):
        save(root/'plan.json',dict(engine=w.version,split='search',protocol=root.name,
            pilot=sha(fixed),init=sha(parent),groups=groups,priorProbe=[84,85,86],weightProbe=[87,88,89],
            protocolNote='Prior comparison only on previous diagnostic. Fresh PPO. Self-play plus one frozen rival every other batch, no rival decisions trained.'))
        if not probe(w,root,'prior',fixed,old) or through==0:return
        for i,group in enumerate(groups[:through]):
            dest=root/str(i)
            paths=[];games=[]
            for entry in group:
                path=dest/str(entry['j'])
                item=run(w,root,path,parent,'ppo',**entry)
                if not item:return
                paths.append(path)
                games.append(dict(**entry,stats=item['stats'],receipt=sha(path/'episode.json')))
            if stop(root):return
            child,trials=update(START,dest,i,parent,paths)
            if child is None:return
            save(dest/'result.json',dict(i=i,parent=relative(parent,START),init=sha(parent),games=games,trials=trials,
                child=relative(child,START),policy=sha(child),changed=child!=parent))
            parent=child
            if i+1==6 and not probe(w,root,'initial',START/'initial.json'):return
            if i+1 in (6,18) and not probe(w,root,'after-'+str(i+1),parent):return
        if through==18:save(root/'complete.json',dict(child=relative(parent,START),policy=sha(parent),maps=54))
if __name__=='__main__':
    with contextlib.closing(League()) as w:main(w,int(sys.argv[1]))
