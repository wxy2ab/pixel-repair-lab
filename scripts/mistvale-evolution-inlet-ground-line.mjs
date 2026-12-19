import assert from 'node:assert/strict'
import {join} from 'node:path'
import {version,environment} from './mistvale-evolution-jobs.mjs'
import {lock} from './train-mistvale-v13-auto.mjs'
import {native,sources} from './mistvale-evolution-toll-eval-control.mjs'
import {installKnownForts} from './mistvale-evolution-known-forts.mjs'
import {protectedView} from './mistvale-evolution-inlet-sight.mjs'
import {runOne,opponent} from './mistvale-evolution-tideline-base.mjs'
import {terminal} from './mistvale-evolution-fork-play.mjs'
import {home,get,save,digest} from './mistvale-evolution-inlet-purse-data.mjs'
import {hold} from './mistvale-evolution-inlet-ground-hold.mjs'
import {root as previous,score} from './mistvale-evolution-inlet-ground-retime.mjs'
import {root as rescue} from './mistvale-evolution-inlet-ground-rescue.mjs'
import {root as original} from './mistvale-evolution-inlet-ground-play.mjs'

const revision=version([...sources('mistvale-evolution-inlet-ground-line.mjs')])
export const root=join(home,'ground-line',revision)
export function menu(rounds){
  const contact=Math.max(2,Math.min(5,rounds-2))
  return [contact-1,contact].flatMap(until=>[
    {until,radius:0},{until,radius:3},{until,radius:3,hire:'defend'},{until,radius:3,hire:'ranged'}])
}
export function run(verify){
  const release=verify?()=>{}:lock(root)
  let undo,mask
  try{
    const prior=get(previous,'plan'),summary=get(previous,'summary')
    const source=get(original,'plan'),bridge=get(rescue,'plan')
    assert.deepEqual([digest(source),digest(get(rescue,'pair-2'))],[bridge.source,prior.parent])
    assert.deepEqual([digest(prior),prior.split,source.engine,source.opponent,summary.key],
      ['6be03c1a7211c9e2b51ff751ed82218b7905d978bce2e2fb8570b0bddcf0157c','search',environment(),opponent,digest(prior)])
    const jobs=[]
    for(const [j,row] of summary.rows.entries()){
      const {map,combat,existing}=prior.jobs[j]
      assert.deepEqual([row.i,row.seat],[map.i,map.seat])
      if(row.frontier.length)continue
      const past=[...existing,...row.entries.map(t=>t.y)]
      assert.ok(!past.some(t=>t.win))
      jobs.push({map,combat,past,proposals:menu(past[0].rounds)})
    }
    const plan={revision,split:'search',engine:environment(),opponent,parent:digest(summary),jobs}
    const key=digest(plan)
    save(root,'plan',plan,verify)
    console.log(root)
    const M=native()
    undo=installKnownForts(M);mask=protectedView(M)
    const pages=[]
    for(const {map,combat,past,proposals} of jobs){
      const {i,seat}=map,dir=join(root,''+i),trials=[]
      for(const [j,q] of proposals.entries()){
        const arm='hold-'+j,driver=hold(q)
        const {one,link}=runOne(M,mask,map,seat,arm,dir,key,driver,verify,verify)
        const {data,orders}=one
        assert.deepEqual([data.combat,data.repairs],[combat,[]])
        for(const e of orders[seat])assert.deepEqual(data.trace[e.offset],[seat,e.round,e.action])
        const y=terminal(data,seat),existing=[...past,...trials.map(t=>t.y)]
        const effect=score(existing,y),novel=!existing.some(t=>t.hash===y.hash)
        if(y.win&&novel&&!verify)assert.equal(runOne(M,mask,map,seat,arm,dir,key,driver,true,true).link,link)
        const t={arm,i,seat,link,q,y,effect,novel,orders:orders[seat].length}
        trials.push(t)
        save(dir,arm,t,verify)
        console.log(i,arm,effect,y.rounds,y.losses,novel)
      }
      pages.push({i,seat,trials})
    }
    save(root,'summary',{key,pages},verify)
  }finally{mask?.close();undo?.();release()}
}
if(import.meta.main)run(process.argv.includes('--verify'))
