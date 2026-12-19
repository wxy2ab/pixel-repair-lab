"""Print sealed SEARCH results; never count a partial batch as a full result."""
from mistvale_rl_worker import HOME,stamp,read
from mistvale_rl_loop import revision,ARMS,PROBE
from pathlib import Path
import hashlib,sys

def require(ok,where):
    if not ok:raise ValueError('Inconsistent archive '+str(where))

def counters():
    return dict(games=0,fromOpening=0,decisive=0,openingDecisive=0,timeout=0,
                remnantWinner=0,steps=0,updates=0,stalled=0,limits=0,ms=0)

def validate(root):
    d=root.parent
    plan=read(root/'plan.json')
    require(plan['split']=='search' and plan['worker']==d.name,root)
    parents=plan['parents'].copy()
    totals={k:counters() for k in ARMS}
    rounds=[]
    step=0
    while (root/str(step)/'summary.json').exists():
        path=root/str(step)
        batch=read(path/'summary.json')
        schedule=read(path/'schedule.json')
        for k in ARMS:
            model=path/k
            r=batch[k]
            require(r==read(model/'result.json') and r['i']==step and r['arm']==k,model)
            require(r['parent']==parents[k] and len(r['games'])==len(schedule[k]),model)
            require(sum(t['n'] for t in r['games'])==r['n'],model)
            z=totals[k]
            n=0
            for g,(j,start) in zip(r['games'],schedule[k]):
                episode=d/g['path']/'episode.json'
                item=read(episode)
                meta,stats,result=item['meta'],item['stats'],item['data']['result']
                require(meta['mode']=='ppo' and meta['start']==start and meta['j']==j,episode)
                require(meta['revision']==plan['worker'] and meta['seed']==g['seed'],episode)
                require(j not in plan['reserved'] and (k!='pure' or start==1),episode)
                require(stats['hash']==g['hash']==item['data']['hash'] and stats['n']==g['n'],episode)
                require(result['winner']==g['winner'] and result['reason']==g['reason'],episode)
                won=result['winner'] is not None
                n+=won
                z['games']+=1
                z['fromOpening']+=g['initial']==1
                z['openingDecisive']+=g['initial']==1 and won
                z['timeout']+=g['reason']=='timeout'
                z['remnantWinner']+=won and result['remnantTurns'][result['winner']]>0
                z['limits']+=g['forced']
            require(r['decisions']==n,model)
            z['decisive']+=n
            z['steps']+=r['n']
            z['ms']+=r['ms']
            z['stalled']=0 if r['signal'] else z['stalled']+1
            if r['signal']:
                stats=read(model/'stats.json')
                require(stats['policySignal'] and stats['before']['n']==r['n'],model)
                require(stats['parent']==hashlib.sha256((d/parents[k]).read_bytes()).hexdigest(),model)
                require((model/'optimizer.npz').is_file() and d/r['child']==model/'policy.json',model)
                require((d/r['child']).is_file(),model)
                z['updates']+=1
            else:require(parents[k]==r['child'],model)
            parents[k]=r['child']
        if (path/'rotation.json').exists():
            scores={}
            for k,rows in read(path/'rotation.json').items():
                require(sorted((t['j'],t['seat']) for t in rows)==
                        [(j,s) for j in PROBE for s in range(2+j%3)],path)
                scores[k]=[sum(t['won'] for t in rows if t['j']==j) for j in PROBE]
            rounds.append((step,scores))
        step+=1
    return dict(sealed=step,arms=totals,rotation=rounds,parents=parents)

def main(root):
    result=validate(root)
    print(root)
    print('SEARCH batches',result['sealed'])
    print('arm      games decisive timeout opening-decided/total winner-handoff actions limits updates no-update-streak rollout-sec')
    for k,z in result['arms'].items():
        print(k.ljust(8),z['games'],z['decisive'],z['timeout'],
              str(z['openingDecisive'])+'/'+str(z['fromOpening']),z['remnantWinner'],
              z['steps'],z['limits'],z['updates'],z['stalled'],round(z['ms']/1000,1))
    for i,scores in result['rotation']:print('v13.12 wins out of [2,3,4] rotation',i,scores)
    if (root.parent/'STOP').exists():print('Stop requested')
    if (root/str(result['sealed'])/'schedule.json').exists():print('Next scheduled batch is incomplete')
    for k,path in result['parents'].items():print(k,path)

if __name__=='__main__':
    main(Path(sys.argv[1]).resolve() if len(sys.argv)>1 else HOME/stamp()/revision('numpy'))
