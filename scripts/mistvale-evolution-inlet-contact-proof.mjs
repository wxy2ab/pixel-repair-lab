// Check the learned selector inside the actual game. The model and
// public observations determine the arm, with no arm passed by the trial.
import assert from 'node:assert/strict'
import {join} from 'node:path'
import {lock} from './train-mistvale-v13-auto.mjs'
import {version} from './mistvale-evolution-jobs.mjs'
import {native,sources} from './mistvale-evolution-toll-eval-control.mjs'
import {runOne} from './mistvale-evolution-tideline-base.mjs'
import {installKnownForts} from './mistvale-evolution-known-forts.mjs'
import {terminal} from './mistvale-evolution-fork-play.mjs'
import {home,get,digest,save} from './mistvale-evolution-inlet-purse-data.mjs'
import {protectedView} from './mistvale-evolution-inlet-sight.mjs'
import {root as series} from './mistvale-evolution-inlet-contact-series.mjs'
import {root as learned,forecast} from './mistvale-evolution-inlet-contact-learn.mjs'
import {player} from './mistvale-evolution-inlet-contact-policy.mjs'

const revision=version([...sources('mistvale-evolution-inlet-contact-proof.mjs')])
export const root=join(home,'contact-proof',revision)
export function run(verify){
  const deck=get(series,'plan'),source=get(learned,'plan')
  assert.deepEqual([source.source,deck.split],[digest(deck),'search'])
  const spec={revision,models:digest(source),split:'search',tasks:[[0,0],[2,2],[2,3],[3,0]]}
  const done=verify?()=>{}:lock(root),M=native(),undo=installKnownForts(M),mask=protectedView(M)
  try{
    save(root,'plan',spec,verify)
    const results=[]
    for(const [n,seat] of spec.tasks){
      const job=deck.jobs[n],map=job.map,dir=join(learned,'step-'+n)
      const ready=get(dir,'ready'),model=get(dir,'model')
      assert.deepEqual([ready.model,ready.job,model.long.maps],[digest(model),digest(job),n])
      const input={key:digest(spec),n,seat,model:ready.model,job:ready.job}
      const label='live'+n,driver=player(x=>forecast(model,x).live)
      const {one,link}=runOne(M,mask,map,seat,label,root,digest(input),driver,verify,verify)
      const result=terminal(one.data,seat)
      const prior=get(dir,'closed'),stamp=get(series,'map-'+(n+1)),rows=get(join(series,String(map.i)),'rows')
      assert.deepEqual([prior.mark,prior.upstream,stamp.hash],[digest(ready),digest(stamp),digest(rows)])
      const choice=prior.decisions[seat],row=rows[seat],arm=choice.routes.live
      const first=one.observations.find(t=>t.value.stage==='contact')??null
      const t=row.contact
      assert.deepEqual(first,t&&{offset:t.offset,value:{stage:'contact',arm,x:t.x}})
      assert.deepEqual(result,choice.live.live)
      assert.deepEqual(result,row.results[arm])
      const r={input,i:map.i,seat,arm,link,original:row.links[arm],first,result}
      save(root,label+'-'+seat,r,verify)
      results.push(r)
      console.log(JSON.stringify({i:map.i,seat,arm,win:result.win,actions:result.actions}))
    }
    save(root,'summary',{key:digest(spec),hash:digest(results),n:results.length},verify)
  }finally{mask.close();undo();done()}
}
if(import.meta.main)run(process.argv[2]==='--verify')
