// Second search of the maps with zero successful seats in a frozen scope.
// Retry recurrent policies from move one, separately from timed edits.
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
import {stages} from './mistvale-evolution-inlet-polish.mjs'
import {artifact} from './mistvale-evolution-inlet-grid-snap.mjs'
import {root as input} from './mistvale-evolution-inlet-uncovered.mjs'
import {tactic} from './mistvale-evolution-inlet-closure-policy.mjs'
import {salvo} from './mistvale-evolution-inlet-salvo-policy.mjs'

const revision=version([...sources('mistvale-evolution-inlet-uncovered-team.mjs')])
export const root=join(home,'uncovered-team',revision)
// Priority within each new turn. Each tactic relinquishes control to the
// next one on the current board. A fallback retains the incumbent's memory.
export const plans={
  focus:['rush','focus'],lead:['volley','advance'],guard:['wall','rush','focus'],
  paired:['rush','order','rotate'],support:['cover','volley','advance'],clear:['finish','advance']
}
export function build(steps){
  return (M,ctx,base,record)=>steps.reduceRight((next,k)=>
    k==='focus'||k==='order'?salvo(M,ctx,next,record,k):tactic(M,ctx,next,k),base)
}
export function run(verify){
  const parent=get(input,'plan')
  assert.ok(input.endsWith(parent.revision)&&parent.split==='search')
  const spec={revision,split:'search',parent:digest(parent),plans,jobs:parent.jobs}
  const done=verify?()=>{}:lock(root),M=native(),undo=installKnownForts(M),mask=protectedView(M)
  try{
    console.log(JSON.stringify(spec))
    save(root,'plan',spec,verify)
    let chain=digest(spec)
    for(const [n,job] of spec.jobs.entries()){
      const {i,index}=job,[stage]=stages(index,index),map=stage.plan.maps.find(t=>t.i===i)
      assert.equal(map.terrain,job.terrain)
      const first=stage.rows.findIndex(t=>t.i===i),base=artifact(stage,first,'base')
      const data=base.one.data
      const seats=map.seats.slice().sort((a,b)=>data.result.hp[b]-data.result.hp[a])
      const plan={chain,map,source:stage.grid,split:'search',seats}
      const key=digest(plan),dir=join(root,String(i))
      save(dir,'plan',plan,verify)
      const trials=[]
      for(const [arm,steps] of Object.entries(plans)){
        for(const seat of seats){
          const label='team'+(trials.length+1)
          const driver=build(steps)
          const {one,link}=runOne(M,mask,map,seat,label,dir,key,driver,verify,verify)
          assert.equal(one.data.combat,data.combat)
          const orders=one.orders[seat]
          for(const o of orders)assert.deepEqual(one.data.trace[o.offset],[seat,o.round,o.action])
          const first=orders[0]?.offset??data.trace.length
          assert.deepEqual(one.data.trace.slice(0,first),data.trace.slice(0,first))
          const before=terminal(data,seat),after=terminal(one.data,seat)
          const trial={i,seat,label,arm,before,after,link,orders:orders.length,first}
          if(after.win&&!verify)runOne(M,mask,map,seat,label,dir,key,driver,true,true)
          save(dir,label,trial,verify)
          trials.push(trial)
          console.log(JSON.stringify({i,seat,label,arm,win:after.win,orders:orders.length,first,rounds:after.rounds}))
        }
      }
      const page={i,chain,key,hash:digest(trials),labels:trials.map(t=>t.label),wins:trials.filter(t=>t.after.win).map(t=>t.label)}
      save(root,'map-'+(n+1),page,verify)
      chain=digest(page)
    }
    save(root,'summary',{chain,n:spec.jobs.length},verify)
  }finally{mask.close();undo();done()}
}
if(import.meta.main)run(process.argv[2]==='--verify')
