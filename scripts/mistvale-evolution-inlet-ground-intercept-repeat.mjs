// Run from turn one, requiring byte-equivalent actions, observations and
// receipts to the fixed-window successes. No additional match is counted.
import assert from 'node:assert/strict'
import {version,environment} from './mistvale-evolution-jobs.mjs'
import {native,sources} from './mistvale-evolution-toll-eval-control.mjs'
import {installKnownForts} from './mistvale-evolution-known-forts.mjs'
import {protectedView} from './mistvale-evolution-inlet-sight.mjs'
import {runOne,opponent} from './mistvale-evolution-tideline-base.mjs'
import {get,save,digest} from './mistvale-evolution-inlet-purse-data.mjs'
import {root} from './mistvale-evolution-inlet-ground-intercept.mjs'
import {team} from './mistvale-evolution-inlet-ground-intercept-team.mjs'

export function repeat(verify=false){
  const plan=get(root,'plan'),{key,results}=get(root,'summary')
  assert.deepEqual([digest(plan),plan.engine,plan.split,plan.opponent],[key,environment(),'search',opponent])
  const revision=version([...sources('mistvale-evolution-inlet-ground-intercept-repeat.mjs')])
  const M=native(),undo=installKnownForts(M),mask=protectedView(M)
  try{
    const same=[]
    for(const {arm,p,y,link,signal} of results.filter(t=>t.y.win&&t.novel&&t.p.at)){
      const {q}=p
      const actual=runOne(M,mask,plan.map,plan.map.seat,arm,root,key,team(q),true,true)
      assert.deepEqual([actual.link,actual.one.data.hash],[link,y.hash])
      same.push({arm,q,link,hash:y.hash,round:signal.round})
      console.log('matched',arm,y.hash)
    }
    assert.equal(new Set(same.map(t=>t.hash)).size,2)
    save(root,'repeat-'+revision,{key,revision,same},verify)
  }finally{mask.close();undo()}
}
if(import.meta.main)repeat(process.argv.includes('--verify'))
