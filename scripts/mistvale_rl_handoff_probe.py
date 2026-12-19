"""Independent full-game rotations of the prefix learner, without handoff."""
from mistvale_rl_handoff import revision,START,read,save,sha,exclusive,contextlib,muster
from mistvale_rl_muster import run,League,stop,opening
from pathlib import Path
import sys,time

def compare(rows,controls):
    if len(rows)!=9 or [(r['j'],r['k']) for r in rows]!=[(j,k) for j in (87,88,89) for k in range(2+j%3)]:
        raise ValueError('Incomplete rotation')
    if [(r['j'],r['k']) for r in rows]!=[(r['j'],r['k']) for r in controls]:raise ValueError('Unpaired seat')
    wins=lambda t:sum(r['won'] for r in t)
    saved=lambda a,b:sum(not x['won'] and y['won'] for x,y in zip(a,b,strict=True))
    return dict(base=wins(controls),wins=wins(rows),saved=saved(controls,rows),lost=saved(rows,controls),
        timeouts=sum(r['timeout'] for r in rows))

def main(follow):
    trial=START/revision()
    root=START/muster()
    out=trial/('probe-'+sha(Path(__file__))[:16])
    plan=read(trial/'plan.json')
    hold=[87,88,89]
    if plan['split']!='search' or set(hold)&{t['j'] for g in plan['groups'] for t in g}:raise ValueError('Map overlap')
    batches=[3,6,18]
    print(out,flush=True)
    def stopped():
        return (trial/'STOP').exists() or (out/'STOP').exists() or stop(root)
    def wait_for(path):
        while not path.is_file():
            if not follow or stopped():return False
            time.sleep(30)
        return not stopped()
    with exclusive(out):
        save(out/'plan.json',dict(split='search',source=sha(trial/'plan.json'),batches=batches,maps=hold,
            rival='v1312',seed=681926,control='muster/initial',handoff=False,worker=root.name))
        paired=set()
        def pair():
            parent=root/'initial'/'summary.json'
            if not parent.is_file():return
            fixed=read(parent)
            if fixed['model']!=sha(START/'initial.json'):raise ValueError('Wrong control model')
            for n in batches:
                path=out/str(n)
                if n in paired or not (path/'summary.json').is_file():continue
                rows=read(path/'summary.json')['rows']
                for a,b in zip(rows,fixed['rows'],strict=True):
                    k=str(a['j'])+'-'+str(a['k'])
                    src=root/'initial'/k/'episode.json'
                    item=read(src)
                    if sha(src)!=b['receipt'] or item['meta']['map']!=a['map'] or item['meta']['seed']!=a['seed'] or (
                        item['data']['combat']!=a['combat'] or b['won']!=(item['stats']['winner']==a['k'])):
                        raise ValueError('Mismatched control')
                delta=compare(rows,fixed['rows'])
                save(path/'paired.json',dict(control=sha(parent),trial=sha(path/'summary.json'),**delta))
                print('paired',n,delta,flush=True)
                paired.add(n)
        for n in batches:
            state=trial/str(n-1)/'result.json'
            if not wait_for(state):return
            result=read(state)
            model=START/result['child']
            if sha(model)!=result['policy']:raise ValueError('Wrong policy')
            dest=out/str(n)
            rows=[]
            with contextlib.closing(League()) as w:
                for j in hold:
                    for k in range(2+j%3):
                        if stopped():return
                        path=dest/f'{j}-{k}'
                        item=run(w,root,path,model,'probe',j,681926+j,k)
                        if not item:return
                        d=item['data']
                        rows.append(dict(j=j,k=k,seed=681926+j,map=item['meta']['map'],combat=d['combat'],
                            won=d['result']['winner']==k,timeout=d['result']['reason']=='timeout',
                            opening=opening(d,k),remnant=d['result']['remnantTurns'][k],receipt=sha(path/'episode.json')))
            wins=sum(r['won'] for r in rows)
            save(dest/'summary.json',dict(wins=wins,rounds=result['through'],model=sha(model),rows=rows))
            print('rotation without teacher',n,wins,'/ 9',flush=True)
            pair()
        if wait_for(root/'initial'/'summary.json'):pair()

if __name__=='__main__':main('--follow' in sys.argv[1:])
