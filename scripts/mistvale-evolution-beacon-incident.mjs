// Native reproduction of the old command error through the exact pivot.
// A rejected command is never included in any played-game record.
import assert from 'node:assert/strict'
import {join} from 'node:path'
import {parseArgs} from 'node:util'
import {digest} from './mistvale-v13-auto-jobs.mjs'
import {empty} from './mistvale-v13-auto-search.mjs'
import {version} from './mistvale-evolution-jobs.mjs'
import {open,play} from './mistvale-v138-ffa.mjs'
import {shared} from './mistvale-evolution-reactive-format.mjs'
import {selectPolicy} from './mistvale-evolution-campaign-gate.mjs'
import {adaptiveDriver} from './mistvale-evolution-adaptive-driver.mjs'
import {traceHash} from './mistvale-evolution-rescue.mjs'
import {runtime} from './mistvale-evolution-runtime.mjs'
import {installKnownForts} from './mistvale-evolution-known-forts.mjs'
import {staged} from './mistvale-evolution-maneuver-stage.mjs'
import {frozen} from './mistvale-evolution-maneuver-intent-fit.mjs'
import {write} from './mistvale-evolution-reactive-fit.mjs'
import {control} from './mistvale-evolution-beacon-control.mjs'
import {design,stored} from './mistvale-evolution-beacon-reference-v2.mjs'
import {home,protocol} from './mistvale-evolution-beacon-orders.mjs'

const revision=version([import.meta.url,'mistvale-evolution-beacon-reference-v2.mjs'])
function reproduce(M,{proof,env}){
  const intent=frozen().model.x,{seat,config}=proof.row
  const g=open(config),trace=[],deploy=[]
  const view=g.view
  g.view=()=>{const v=view();v.config.seed=0;return v}
  let planned,issue
  function state(v,a){
    const u=v.units.find(t=>!t.side&&t.id===a.id)
    return {pool:{...v.commands[0]},recipients:M.recipients(v,a.id,a.order).map(t=>t.id),
      group:v.units.filter(t=>!t.side&&M.distance(u,t)<=1)
        .map(t=>({id:t.id,mp:t.mp,max:M.stats(t).mp,acted:t.acted}))}
  }
  try{
    g.s.rng=g.s.rng>>>0
    const players=config.races.map((_,k)=>{
      const model={memory:{},weights:empty()},primary=shared(env.weights.policy)
      const select=k===seat?primary:selectPolicy({gate:true},primary)
      const fallback=(v,decide=select)=>adaptiveDriver(M,M.v1313Turn,v,model,decide)
      if(k!==seat)return v=>fallback(v)
      const direct=control({fallback,select})
      return staged(M,{notify:e=>deploy.push({...e,offset:trace.length}),fallback:v=>{
        const driver=direct(v)
        return {next(s=v){
          const a=driver.next(s)
          if(a.kind==='order')planned=state(s,a)
          return a
        }}
      }},intent,'both')
    })
    assert.throws(()=>play(g,players,undefined,(v,k,a)=>{
      if(k===seat&&a.kind==='order'&&!M.recipients(v,a.id,a.order).length)
        issue={offset:trace.length,seat:k,round:v.round,prior:a,planned,actual:state(v,a)}
      trace.push([k,v.round,a])
    }),/Illegal FFA command at 10\/0: .*"march".*"id":21/)
    const last=trace.pop()
    assert.deepEqual(last,[seat,issue.round,issue.prior])
    assert.deepEqual(issue.planned.recipients,[21,22])
    assert.deepEqual(issue.actual.recipients,[])
    assert.equal(issue.offset,trace.length)
    return {trace,deploy,issue}
  }finally{g.dispose()}
}
export function incident({verify=false}={}){
  assert.doesNotMatch([process.env.NODE_OPTIONS,...process.execArgv].join(' '),/mistvale-v13-fast/)
  const db=design(true),t=db.tasks.find(t=>t.i===1527&&!t.seat)
  const src=db.get(t),{data,link}=stored(t,src)
  const M=runtime(),undo=installKnownForts(M)
  try{
    const {trace,deploy,issue}=reproduce(M,src)
    assert.deepEqual(trace,data.trace.slice(0,issue.offset))
    assert.deepEqual(deploy,data.events.filter(e=>e.offset<issue.offset))
    const action=data.trace[issue.offset][2]
    const {round,prior,seat,offset}=issue
    assert.deepEqual(data.replans,[{round,prior,action,offset,seat}])
    const receipt={revision,protocol,reference:db.key,previous:db.plan.previous,link,game:t.key,
      index:t.index,i:t.i,...issue,action,prefix:traceHash(trace),events:deploy.filter(e=>e.round===round)}
    const dir=join(home,'incident',digest(receipt))
    write(dir,'evidence',receipt,verify)
    return {dir,receipt}
  }finally{undo()}
}
if(import.meta.main){
  const {values}=parseArgs({options:{verify:{type:'boolean'}}})
  console.log(JSON.stringify(incident(values)))
}
