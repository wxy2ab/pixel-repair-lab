// Spend a bounded share of the repair budget on the first victory on a
// map. Let the second queue pick up the rest, including already paid work.
import assert from 'node:assert/strict'
import {verifyResult} from './mistvale-evolution-beacon-adapt.mjs'
import {search} from './mistvale-evolution-tempo-search.mjs'
import {optimize} from './mistvale-evolution-sentry-fit.mjs'

export function rateModel(model){
  const counts={}
  for(const [name,table] of Object.entries(model.tables)){
    const [arm,win]=name.split('/')
    for(const size of [2,3,4]){
      const t=table['players/'+size]
      if(t)counts[arm+'/'+size+'/'+win]={won:t.success,spent:t.price}
    }
  }
  return {planner:{counts}}
}
// Choose a target from the known parent set alone. A third or more of
// maps without a win puts half the budget into coverage. Always finish
// the last trial of phase one unless the *total* budget is exhausted.
export function allocation(starts,budget){
  const left=new Set(starts.filter(t=>!t.covered&&t.s.options.length).map(t=>t.map)).size
  const count=new Set(starts.map(t=>t.map)).size
  return Math.ceil(budget*Math.min(.5,1.5*left/Math.max(1,count)))
}
export async function balance(starts,model,budget,refine,execute){
  assert.ok(Number.isSafeInteger(budget)&&budget>0)
  let spent=0,phase='coverage'
  const limit=refine?0:allocation(starts,budget)
  const paid=new Map(),log=[],winners=new Map(),covered=new Set(),seen=new Set()
  const byId=new Map(starts.map(t=>[t.s.id,t]))
  const stop=Symbol('phase complete')
  async function trial(id,arm){
    const {s,map}=byId.get(id)
    if(spent>=limit)throw stop
    const {actions,result}=await execute(id,arm,budget-spent)
    assert.ok(Number.isSafeInteger(actions)&&actions>0&&spent+actions<=budget)
    spent+=actions
    const entry={id,arm,phase,actions,spent,retry:seen.has(id)}
    seen.add(id)
    if(!result){
      assert.equal(spent,budget)
      log.push(entry)
      throw stop
    }
    verifyResult(result)
    assert.equal(result.actions,actions)
    const improved=result.win
    log.push({...entry,result,improved})
    if(improved){
      winners.set(id,{id,arm,base:s.base,result})
      covered.add(map)
    }
    paid.set(id+'/'+arm,{actions,result})
    return {actions,result}
  }
  while(spent<limit){
    const candidates=starts.filter(t=>!t.covered&&!covered.has(t.map)).map(t=>({...t,s:{...t.s,
      options:t.s.options.filter(k=>!paid.has(t.s.id+'/'+k))}}))
    if(!candidates.some(t=>t.s.options.length))break
    try{
      await search(candidates,model,'tempo',budget-spent,false,(id,arm)=>{
        if(covered.has(byId.get(id).map))throw stop
        return trial(id,arm)
      })
    }catch(e){if(e!==stop)throw e}
  }
  const first=spent
  phase='efficiency'
  if(spent<budget){
    const starts2=starts.filter(t=>!winners.has(t.s.id)).map(({s})=>({...s,
      options:s.options.filter(k=>!paid.has(s.id+'/'+k))}))
    // The second queue compares repeated wins to the current incumbent,
    // so retain its per-entry improvement flags and final incumbents.
    const before=log.length
    const r=await optimize(starts2,rateModel(model),'rate',budget-spent,refine,async (id,arm,left)=>{
      assert.equal(left,budget-spent)
      const reply=await execute(id,arm,left)
      spent+=reply.actions
      return reply
    })
    for(const e of r.log){
      assert.ok(!paid.has(e.id+'/'+e.arm))
      log.push({...e,spent:e.spent+first,phase,retry:e.retry||seen.has(e.id)})
    }
    assert.equal(log.length,before+r.log.length)
    for(const t of r.winners)winners.set(t.id,t)
  }
  return {budget,mode:'balance',refine,limit,first,spent,log,winners:[...winners.values()]}
}
