import assert from 'node:assert/strict'
import {join} from 'node:path'
import {Script,createContext} from 'node:vm'
import {native} from './mistvale-evolution-toll-eval-control.mjs'
import {open} from './mistvale-v138-ffa.mjs'
import {installKnownForts} from './mistvale-evolution-known-forts.mjs'
import {verified} from './mistvale-evolution-cairn-arena.mjs'
import {protectedView} from './mistvale-evolution-inlet-sight.mjs'
import {checked} from './mistvale-evolution-beacon-orders.mjs'
import {choose} from './mistvale-evolution-inlet-advance-value.mjs'
import {player} from './mistvale-evolution-inlet-advance-policy.mjs'
import {launch} from './mistvale-evolution-inlet-outlook-rank.mjs'
import {collect,root} from './mistvale-evolution-inlet-advance-pilot.mjs'
import {save,digest} from './mistvale-evolution-inlet-purse-data.mjs'
import {read,frozen} from './mistvale-evolution-inlet-advance-web-frozen.mjs'

const eq=assert.deepEqual,json=x=>JSON.parse(JSON.stringify(x))
export function offline(js){
  const ctx=createContext({structuredClone},{codeGeneration:{strings:false,wasm:false}})
  eq(json(new Script('[typeof fetch,typeof XMLHttpRequest,typeof WebSocket,typeof require,typeof process]').runInContext(ctx)),Array(5).fill('undefined'))
  return new Script(js+'\n;globalThis.MistvaleAdvanceFrozen').runInContext(ctx)
}
function side(M,mask,start,step){
  const log=[],events=[],model={...M.v1312Model,memory:{}}
  const base=v=>M.v1312Turn(v,model)
  const ctx={fallback:base,notify:e=>events.push({...json(e),stage:'command/'+e.stage,offset:step()})}
  const record=value=>log.push({offset:step(),value:json(value)})
  const begin=mask.wrap(checked(M,ctx,start(M,ctx,base,record),()=>assert.fail('Unexpected repair')))
  let turn,last
  return {log,events,next(v){
    if(last!==v.round){last=v.round;turn=begin(v)}
    return json(turn.next(v))
  }}
}
// Rebuild the controlled seat's real baseline memory and decisions from
// round one. Only rival actions come from the archive. Stop immediately
// after the last recorded intervention (or the first choice if passive).
function replay(M,mask,starts,job,item,kind,arm){
  const {m,seat}=job,{data,orders,observations}=item.one
  eq(data.repairs,[])
  const mark=observations.find(t=>t.value.stage===(kind==='player'?'advance':'choice'))
  eq(mark.value.arm,arm)
  if(kind==='player')eq([mark.offset,mark.value.x],[job.trigger.offset,job.trigger.x])
  const calls=orders[seat],last=calls.at(-1)?.offset??mark.offset
  const g=open(m.config)
  try{
    eq([digest(M.mapOf(g.view()).tiles),g.s.rng>>>0],[m.terrain,data.combat])
    let offset=0,count=0
    const drivers=starts.map(start=>side(M,mask,start,()=>offset))
    for(;offset<=last;offset++){
      const [who,round,expected]=data.trace[offset]
      eq([g.side,g.s.round],[who,round])
      let action=expected
      if(who===seat){
        for(const d of drivers){
          const v=g.view();v.config.seed=0
          action=d.next(v)
          eq(action,expected,'Action '+[m.i,seat,kind,offset].join('/'))
        }
        count++
      }
      assert.ok(g.act(action),'Rejected action at '+offset)
    }
    for(const d of drivers){
      eq(d.events,calls)
      eq(d.log,observations.filter(e=>e.offset<=last))
    }
    return {i:m.i,seat,kind,arm,link:item.link,trigger:mark.offset,last,checked:count,
      commands:calls.length,events:digest(calls),observations:digest(drivers[0].log),
      kinds:calls.map(e=>e.action.kind)}
  }finally{g.dispose()}
}
export async function verify(again=false){
  const {js,ticket,dist}=await frozen(true),api=offline(js)
  const {rows,heads,payload}=read(),{plan,jobs}=collect(),key=digest(plan)
  eq([plan.split,digest(heads),jobs.length],['search',plan.candidate,rows.length])
  const pick=x=>choose(payload.model,x)
  const arms=rows.map(t=>pick(t.trigger.x))
  eq(rows.map(t=>api.choose(t.trigger.x)),arms)
  const M=native(),undo=installKnownForts(M),mask=protectedView(M),receipts=[]
  try{
    for(const [j,job] of jobs.entries()){
      const {m,seat,prior}=job,row=rows[j]
      eq([m.i,seat,job.trigger],[row.i,row.seat,row.trigger])
      for(const [kind,arm] of [['player',arms[j]],['launch',prior]]){
        if(arm==='base')continue
        const record=kind==='player'?row[arm]:row.control
        const item=verified(join(root,'case-'+(j+1)),key,m,seat,record.arm)
        eq(item.link,record.link)
        const original=kind==='player'?player(heads,pick):launch(heads)
        const data=replay(M,mask,[original,api[kind]],job,item,kind,arm)
        receipts.push({n:j+1,...data})
        if(import.meta.main)console.log(j+1,kind,arm,data.commands)
      }
    }
  }finally{mask.close();undo()}
  const totals=['launch','player'].map(kind=>{
    const matches=receipts.filter(r=>r.kind===kind)
    return {kind,selected:matches.length,acted:matches.filter(r=>r.commands).length,
      commands:matches.reduce((n,r)=>n+r.commands,0),checked:matches.reduce((n,r)=>n+r.checked,0)}
  })
  const result={key:ticket.key,plan:key,n:rows.length,arms:digest(arms),totals,receipts}
  save(dist,'replay',result,again)
  return result
}
if(import.meta.main)console.log((await verify(process.argv.includes('--verify'))).totals)
