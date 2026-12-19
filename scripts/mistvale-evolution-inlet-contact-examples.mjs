// Selected failures only. Check the live selector on the real common
// prefix. These examples never update the all-seat training models.
import assert from 'node:assert/strict'
import {join} from 'node:path'
import {lock} from './train-mistvale-v13-auto.mjs'
import {version} from './mistvale-evolution-jobs.mjs'
import {native,sources} from './mistvale-evolution-toll-eval-control.mjs'
import {installKnownForts} from './mistvale-evolution-known-forts.mjs'
import {runOne} from './mistvale-evolution-tideline-base.mjs'
import {terminal} from './mistvale-evolution-fork-play.mjs'
import {home,get,digest,save} from './mistvale-evolution-inlet-purse-data.mjs'
import {protectedView} from './mistvale-evolution-inlet-sight.mjs'
import {stages} from './mistvale-evolution-inlet-polish.mjs'
import {artifact} from './mistvale-evolution-inlet-grid-snap.mjs'
import {scan} from './mistvale-evolution-inlet-contact-series.mjs'
import {player} from './mistvale-evolution-inlet-contact-policy.mjs'

const revision=version([...sources('mistvale-evolution-inlet-contact-examples.mjs')])
const root=join(home,'contact-examples',revision)
const prior=join(home,'team-flow','658671fd86aca157f8692d9c3faf8f2bf68a3f1f400489c298cdab8978ca8e0f')
export function run(verify){
  const M=native(),undo=installKnownForts(M),mask=protectedView(M),release=verify?()=>{}:lock(root)
  try{
    const plan=get(prior,'plan')
    assert.deepEqual([plan.split,plan.jobs.slice(0,2).map(t=>[t.i,t.seat])],['search',[[7254,1],[6832,1]]])
    const spec={revision,source:digest(plan),split:'search',purpose:'diagnostic',tasks:plan.jobs.slice(0,2)}
    save(root,'plan',spec,verify)
    const key=digest(spec),rows=[]
    for(const [j,job] of spec.tasks.entries()){
      const {i,index,seat}=job,old=get(prior,'visit-'+(j+1))
      assert.deepEqual(old.job,job)
      const [stage]=stages(index,index),map=stage.plan.maps.find(t=>t.i===i)
      const original=artifact(stage,stage.rows.findIndex(t=>t.i===i&&t.seat===seat),'base').one.data
      const {first,contact}=scan(M,mask,map,original)[seat]
      const results={base:terminal(original,seat)}
      for(const arm of ['focus','paired'])results[arm]=old.trials.find(t=>t.arm===arm).after
      const trials=[]
      for(const arm of ['early','focus']){
        const driver=player(()=>arm)
        const {one,link}=runOne(M,mask,map,seat,arm,root,key,driver,verify,verify)
        const gate=one.observations[0]
        assert.deepEqual(gate,{offset:contact.offset,value:{stage:'contact',arm,x:contact.x}})
        const hit=first[arm],prefix=hit?.offset??original.trace.length
        assert.deepEqual(one.data.trace.slice(0,prefix),original.trace.slice(0,prefix))
        assert.deepEqual(one.orders[seat][0]?.action,hit?.action)
        const after=terminal(one.data,seat)
        if(arm==='focus')assert.deepEqual(after,results.focus)
        else results.early=after
        trials.push({arm,link,prefix,round:one.orders[seat][0]?.round??null})
      }
      const row={i,seat,contact,results,trials}
      rows.push(row)
      save(root,'case-'+i,row,verify)
      console.log(JSON.stringify(row))
    }
    save(root,'summary',{key,hash:digest(rows)},verify)
  }finally{mask.close();undo();release()}
}
if(import.meta.main)run(process.argv[2]==='--verify')
