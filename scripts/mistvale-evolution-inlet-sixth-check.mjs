// First held-out instance of each selected route, regardless of outcome.
// Compare every action, the observer snapshot and the final result.
import assert from 'node:assert/strict'
import {join} from 'node:path'
import {version} from './mistvale-evolution-jobs.mjs'
import {native,sources} from './mistvale-evolution-toll-eval-control.mjs'
import {installKnownForts} from './mistvale-evolution-known-forts.mjs'
import {protectedView} from './mistvale-evolution-inlet-sight.mjs'
import {stages} from './mistvale-evolution-inlet-polish.mjs'
import {artifact} from './mistvale-evolution-inlet-grid-snap.mjs'
import {runOne} from './mistvale-evolution-tideline-base.mjs'
import {terminal} from './mistvale-evolution-fork-play.mjs'
import {get,digest,save} from './mistvale-evolution-inlet-purse-data.mjs'
import {root,read} from './mistvale-evolution-inlet-sixth-data.mjs'
import {run} from './mistvale-evolution-inlet-sixth-fit.mjs'
import {deploy} from './mistvale-evolution-inlet-sixth-live.mjs'

const revision=version([...sources('mistvale-evolution-inlet-sixth-check.mjs')])
export function check(verify=false){
  const {key:fit,out,trained}=run(true),moves=get(out,'hold').moves
  const jobs=[...Map.groupBy(moves,t=>t.picks.sixth).values()].map(([t])=>({index:t.index,i:t.i,seat:t.seat,arm:t.picks.sixth}))
  const plan={revision,fit,split:'search',round:6,jobs}
  const key=digest(plan),dir=join(root,'check',key)
  save(dir,'plan',plan,verify)
  const rows=read(),M=native(),undo=installKnownForts(M),mask=protectedView(M)
  const checks=[]
  try{
    for(const {index,i,seat,arm} of jobs){
      const [stage]=stages(index,index),map=stage.plan.maps.find(m=>m.i===i)
      const row=rows.find(t=>t.i===i&&t.seat===seat)
      const old=artifact(stage,stage.rows.findIndex(t=>t.i===i&&t.seat===seat),arm)
      const {one,link}=runOne(M,mask,map,seat,'sixth',dir,key,deploy(trained.models[6]),verify,false)
      const obs=one.observations.filter(t=>t.value.stage==='sixth')
      assert.deepEqual(obs,[{offset:row.frames[6].offset,value:{stage:'sixth',round:6,x:row.frames[6].x,arm}}])
      assert.deepEqual([old.link,terminal(one.data,seat)],[row.links[arm],row.results[arm]])
      assert.deepEqual(one.data.trace,old.one.data.trace)
      checks.push({i,seat,arm,link,matched:old.link,commands:one.data.trace.length})
      console.log(JSON.stringify(checks.at(-1)))
    }
    save(dir,'summary',{key,checks},verify)
  }finally{mask.close();undo()}
}
if(import.meta.main)check(process.argv.includes('--verify'))
