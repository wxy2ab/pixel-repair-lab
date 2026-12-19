// Deliberately selected SEARCH regressions, never an evaluation sample.
// Both the archived and new runs must pass native replay. All data stay
// in memory. Redirect stdout to a new file if a receipt is needed.
import assert from 'node:assert/strict'
import {join} from 'node:path'
import {setPriority,constants} from 'node:os'
import {root} from './mistvale-evolution-inlet-ferry-panel.mjs'
import {execute} from './mistvale-evolution-inlet-ferry-actors.mjs'
import {get,digest} from './mistvale-evolution-inlet-purse-data.mjs'
import {verified} from './mistvale-evolution-cairn-arena.mjs'
import {game} from './mistvale-evolution-estuary-series.mjs'
import {check,native,sources} from './mistvale-evolution-toll-eval-control.mjs'
import {environment,version} from './mistvale-evolution-jobs.mjs'
import {opponent,validate} from './mistvale-evolution-tideline-base.mjs'
import {protectedView} from './mistvale-evolution-inlet-sight.mjs'
import {installKnownForts} from './mistvale-evolution-known-forts.mjs'
import {terminal} from './mistvale-evolution-fork-play.mjs'
import {finish} from './mistvale-evolution-inlet-lance-sortie-finish.mjs'

const key='5a27f65702e3f617bacf2009cfe6113787a4be32f0ffd3c3fbfb94ce36861c4f'
const examples=[[7194,0,'arrow'],[6939,1,'arrow'],[7056,0,'column']]
const eq=assert.deepEqual

export function paired(before,after,seat){
  const a=before.data,b=after.data
  eq([b.combat,b.terrain,a.repairs,b.repairs],[a.combat,a.terrain,[],[]])
  const steps=after.orders[seat].filter(t=>t.stage==='command/sortie-finish')
  assert.ok(steps.length,'No public trigger')
  const {offset,round}=steps[0]
  assert.ok(offset>0&&offset<a.trace.length)
  eq(a.trace.slice(0,offset),b.trace.slice(0,offset))
  eq(a.trace[offset].slice(0,2),[seat,round])
  eq(b.trace[offset],[seat,round,steps[0].action])
  eq(before.orders[seat].filter(t=>t.offset<offset),after.orders[seat].filter(t=>t.offset<offset))
  // Post-hoc evidence only. The controller never receives either record.
  const out=a.result.outAt
  eq(b.result.outAt,out)
  assert.ok(out[seat]===null&&out[1-seat]>0&&out[1-seat]<=round)
  eq([a.result.reason,a.result.city[seat].project],['timeout',1])
  eq([b.result.winner,b.result.city[seat].complete,b.result.city[seat].project],[seat,true,3])
  return {offset,round,prefix:digest(b.trace.slice(0,offset)),removed:out[1-seat],
    prior:a.trace[offset][2],steps:steps.map(({round,action,before})=>({round,action,before}))}
}

export function run(log=console.log){
  const plan=get(root,'plan'),summary=get(root,'summary'),rows=get(root,'rows')
  eq([digest(plan),plan.engine,plan.opponent,plan.split,summary.key,summary.rows,summary.count],
    [key,environment(),opponent,'search',key,digest(rows),rows.length])
  validate(plan.maps,'search')
  const revision=version([...sources('mistvale-evolution-inlet-lance-sortie-finish-check.mjs')])
  const M=native(),undo=installKnownForts(M),mask=protectedView(M)
  try{
    for(const [i,seat,arm] of examples){
      const m=plan.maps.find(t=>t.i===i),dir=join(root,String(i))
      const trial=rows.find(t=>t.i===i&&t.seat===seat).trials[arm]
      const spec=plan.actions.find(t=>t.name===arm)
      eq([spec.arm,spec.start,m.config.project],[arm,1,'either'])
      const {one,receipt,link}=verified(dir,key,m,seat,arm)
      const original=terminal(one.data,seat)
      eq([trial.seal,trial.y,receipt],[link,original,check(M,m,one,seat)])
      const after=game(M,mask,m,seat,finish(execute(spec)))
      const proof=check(M,m,after,seat),y=terminal(after.data,seat)
      eq(proof.hash,y.hash)
      const detail=paired(one,after,seat)
      log(JSON.stringify({split:'search',revision,key,i,seat,arm,link,original,y,...detail}))
    }
  }finally{mask.close();undo()}
}
if(import.meta.main){
  setPriority(0,constants.priority.PRIORITY_BELOW_NORMAL)
  run()
}
