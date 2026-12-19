import assert from 'node:assert/strict'
import {Script,createContext} from 'node:vm'
import {save,digest} from './mistvale-evolution-inlet-purse-data.mjs'
import {native} from './mistvale-evolution-toll-eval-control.mjs'
import {open} from './mistvale-v138-ffa.mjs'
import {installKnownForts} from './mistvale-evolution-known-forts.mjs'
import {protectedView} from './mistvale-evolution-inlet-sight.mjs'
import {checked} from './mistvale-evolution-beacon-orders.mjs'
import {actor,arms,policy,frame} from './mistvale-evolution-inlet-advance-cover.mjs'
import {compact} from './mistvale-evolution-inlet-bastion-web-score.mjs'
import {pack,sample,latest} from './mistvale-evolution-inlet-bastion-web-pack.mjs'

const eq=assert.deepEqual,json=x=>JSON.parse(JSON.stringify(x))
function offline(js){
  const ctx=createContext(Object.create(null),{codeGeneration:{strings:false,wasm:false}})
  eq(json(new Script('[typeof fetch,typeof XMLHttpRequest,typeof WebSocket,typeof require,typeof process,typeof Buffer]').runInContext(ctx)),Array(6).fill('undefined'))
  return new Script(js+'\n;globalThis.MistvaleBastion').runInContext(ctx)
}
function side(M,mask,start,step){
  const log=[],events=[],opponent={...M.v1312Model,memory:{}}
  const base=v=>M.v1312Turn(v,opponent)
  const ctx={fallback:base,notify:e=>events.push({...json(e),stage:'command/'+e.stage,offset:step()})}
  const record=value=>log.push({offset:step(),value:json(value)})
  const begin=mask.wrap(checked(M,ctx,start(M,ctx,base,record),()=>assert.fail('Unexpected repair')))
  let turn,last
  return {log,events,next(v){
    if(last!==v.round){last=v.round;turn=begin(v)}
    return json(turn.next(v))
  }}
}
// Replay only existing training games. Before round five all branches
// share the same history, so a passive check can stop at the decision.
function replay(M,mask,job,kind,arm,starts){
  const {t,m,b}=job,{seat}=t,passive=arm==='base'
  const {one,link}=sample(job,passive?arms[0]:arm)
  const {data,observations,orders}=one,events=passive?[]:orders[seat]
  const decision=observations.find(e=>e.value.stage==='cover')
  const stop=events.at(-1)?.offset??decision.offset
  const g=open(m.config)
  try{
    eq([digest(M.mapOf(g.view()).tiles),g.s.rng>>>0],[m.terrain,data.combat])
    let offset=0,count=0
    const drivers=starts.map(start=>side(M,mask,start,()=>offset))
    for(;offset<=stop;offset++){
      const [who,round,expected]=data.trace[offset]
      eq([g.side,g.s.round],[who,round])
      let action=expected
      if(who===seat){
        for(const d of drivers){
          const v=g.view();v.config.seed=0
          action=d.next(v)
          eq(action,expected,'Action mismatch '+[m.i,seat,kind,offset].join('/'))
        }
        count++
      }
      assert.ok(g.act(action),'Rejected command '+offset)
    }
    const expected=passive?[{offset:decision.offset,value:{stage:'cover',arm,x:t.x}}]:
      observations.filter(e=>e.offset<=stop)
    for(const d of drivers){
      eq(d.events,events)
      eq(d.log,expected)
    }
    return {b,i:m.i,seat,kind,arm,link,decision:decision.offset,stop,checked:count,
      commands:events.length,steps:events.map(e=>e.step),actions:digest(events),observations:digest(expected)}
  }finally{g.dispose()}
}
const distribution=xs=>Object.fromEntries(['base',...arms].map(k=>[k,xs.filter(a=>a===k).length]))
function examples(jobs,choose){
  // Pick by seat, not by win/loss. Keep at most one case per arm and
  // seat, and exclude games with no issued orders from action checks.
  const seen=new Set(),out=[]
  for(const job of jobs){
    const arm=choose(job.t),key=job.t.seat+'/'+arm
    if(arm==='base'||!job.t[arm].orders||seen.has(key))continue
    seen.add(key);out.push({job,arm})
  }
  return out
}
export async function check(n=latest(),verify=false){
  const {source,js,manifest,dir}=await pack(n,verify)
  const api=offline(js),prior=[],receipts=[],jobs=source.batches.flatMap(t=>t.jobs)
  const M=native(),undo=installKnownForts(M),mask=protectedView(M)
  try{
    // Historical models use only the earlier closed blocks.
    for(const {b,jobs:group,model} of source.batches){
      const local=api.bind(compact(model)),expected=group.map(({t})=>t.picks.live)
      eq(group.map(({t})=>local.policy(t.x)),expected)
      prior.push({b,training:model.past.length,paused:model.pause,choices:distribution(expected)})
      if(b===1||model.pause){
        eq(expected,Array(group.length).fill('base'))
        receipts.push(replay(M,mask,group[0],b===1?'cold':'paused','base',[actor(model),local.actor]))
      }
      for(const {job,arm} of examples(group,t=>t.picks.live))
        receipts.push(replay(M,mask,job,'forward',arm,[actor(model),local.actor]))
    }
    // Check this snapshot against the same public rows, explicitly in-sample.
    const nativeChoice=t=>policy(source.model,t.x)
    const selected=jobs.map(({t})=>nativeChoice(t))
    eq(jobs.map(({t})=>api.policy(t.x)),selected)
    const passive=jobs.find(({t})=>nativeChoice(t)==='base')
    if(passive)receipts.push(replay(M,mask,passive,'refit','base',[actor(source.model),api.actor]))
    for(const {job,arm} of examples(jobs,nativeChoice))
      receipts.push(replay(M,mask,job,'refit',arm,[actor(source.model),api.actor]))
    // Isolate unobserved tactics in explicitly synthetic injections.
    // The shipped controller and the forward checks never force an arm.
    for(const [k,arm] of arms.entries()){
      if(receipts.some(r=>r.arm===arm))continue
      const job=jobs.find(({t})=>t[arm].orders)
      if(!job)continue
      const v=frame(job.t.x),row=[...v,...arms.map((_,j)=>Number(k===j))]
      const test=api.bind({pause:false,centres:[row]})
      eq(test.policy(job.t.x),arm)
      receipts.push(replay(M,mask,job,'forced',arm,[actor(source.model,arm),test.actor]))
    }
    const totals=['cold','paused','forward','refit','forced'].map(kind=>{
      const test=receipts.filter(t=>t.kind===kind)
      return {kind,cases:test.length,actions:test.reduce((s,t)=>s+t.checked,0),
        commands:test.reduce((s,t)=>s+t.commands,0)}
    })
    const result={key:manifest.key,through:n,prior,refit:distribution(selected),totals,receipts}
    save(dir,'checked',result,verify)
    return result
  }finally{mask.close();undo()}
}
if(import.meta.main){
  const {key,through,prior,refit,totals}=await check(process.argv[2]?Number(process.argv[2]):latest(),process.argv.includes('--verify'))
  console.log(JSON.stringify({key,through,prior,refit,totals}))
}
