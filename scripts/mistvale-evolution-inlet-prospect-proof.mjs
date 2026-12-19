// Integration check, not an evaluation panel. Replay the entire match
// without supplying the trigger offset, probability or chosen action.
import assert from 'node:assert/strict'
import {existsSync} from 'node:fs'
import {join} from 'node:path'
import {setTimeout as wait} from 'node:timers/promises'
import {lock} from './train-mistvale-v13-auto.mjs'
import {version} from './mistvale-evolution-jobs.mjs'
import {native,sources} from './mistvale-evolution-toll-eval-control.mjs'
import {runOne} from './mistvale-evolution-tideline-base.mjs'
import {installKnownForts} from './mistvale-evolution-known-forts.mjs'
import {terminal} from './mistvale-evolution-fork-play.mjs'
import {home,get,digest,save,alive} from './mistvale-evolution-inlet-purse-data.mjs'
import {protectedView} from './mistvale-evolution-inlet-sight.mjs'
import {root as series} from './mistvale-evolution-inlet-contact-series.mjs'
import {root as upstream} from './mistvale-evolution-inlet-contact-forward.mjs'
import {root as trained} from './mistvale-evolution-inlet-prospect-fit.mjs'
import {root as flow} from './mistvale-evolution-inlet-prospect-flow.mjs'
import {deploy} from './mistvale-evolution-inlet-prospect-policy.mjs'

const revision=version([...sources('mistvale-evolution-inlet-prospect-proof.mjs')])
export const root=join(home,'prospect-proof',revision)
export async function run(mode){
  const verify=mode==='verify',release=verify?()=>{}:lock(root)
  const M=native(),undo=installKnownForts(M),mask=protectedView(M)
  try{
    while(mode==='follow'&&!existsSync(join(flow,'map-12.json'))&&alive(flow))await wait(5000)
    const panel=get(series,'plan'),source=get(flow,'plan'),summary=get(trained,'summary')
    assert.deepEqual([source.source,source.trained,panel.split],[digest(panel),digest(summary),'search'])
    const spec={revision,source:digest(source),tasks:[[0,0],[10,0],[7,0],[11,3]],variant:'selective'}
    save(root,'plan',spec,verify)
    const results=[]
    for(const [n,seat] of spec.tasks){
      const job=panel.jobs[n],map=job.map,dir=join(upstream,'step-'+n)
      const ready=get(dir,'ready'),model=get(dir,'model')
      const page=get(flow,'map-'+(n+1)),{value,omit}=get(trained,'fold-'+page.fold)
      assert.deepEqual([ready.model,ready.job,digest(value),omit.includes(map.terrain),page.i,page.previous],
        [digest(model),digest(job),summary.folds[page.fold],true,map.i,digest(get(dir,'closed'))])
      const input={plan:digest(spec),n,seat,model:ready.model,job:ready.job,value:digest(value)}
      const label='play'+n,driver=deploy(model,value,spec.variant)
      const {one,link}=runOne(M,mask,map,seat,label,root,digest(input),driver,verify,verify)
      const y=terminal(one.data,seat),t=page.decisions[seat],arm=t.arms[spec.variant]
      const actual=one.observations.find(t=>t.value.stage==='prospect')??null
      const expected=t.offset===null?null:{offset:t.offset,value:{stage:'prospect',p:t.p,arm,variant:spec.variant}}
      assert.deepEqual(actual,expected)
      assert.deepEqual(y,t.results[spec.variant])
      const result={input,i:map.i,seat,arm,link,actual,y}
      save(root,label+'-'+seat,result,verify)
      results.push(result)
      console.log(JSON.stringify({i:map.i,seat,arm,p:t.p,win:y.win,actions:y.actions}))
    }
    save(root,'summary',{plan:digest(spec),hash:digest(results),n:results.length},verify)
  }finally{mask.close();undo();release()}
}
if(import.meta.main)await run(process.argv[2]?.slice(2)??'run')
