// Independent cumulative safety veto on top of the frozen rule. This cannot
// turn a rejected challenger into an active one. Run per domain and expert.
import assert from 'node:assert/strict'
import {parseArgs} from 'node:util'
import {join} from 'node:path'
import {read,digest} from './mistvale-v13-auto-jobs.mjs'
import {version} from './mistvale-evolution-jobs.mjs'
import {write} from './mistvale-evolution-reactive-fit.mjs'
import {home} from './mistvale-evolution-harbor-river-games.mjs'
import {cycle} from './mistvale-evolution-harbor-river-cycle.mjs'
import {initial,step,rule} from './mistvale-evolution-harbor-river-policy.mjs'

const counts=[2,3,4]
const zero=()=>({timeoutDebt:0,veto:false})
const empty=()=>Object.fromEntries(counts.map(n=>[n,zero()]))
export function settle(balance,decision){
  const active=decision.mode!=='base'
  if(!active){
    // Only a fresh, disjoint confirmation or the next full shadow period can
    // clear the veto. A good individual label is not sufficient.
    return zero()
  }
  if(balance.veto){
    const {state}=step(balance.shadow,decision.score)
    if(state.phase==='active')return zero()
    return {...balance,shadow:state}
  }
  const timeoutDebt=Math.max(0,balance.timeoutDebt+decision.score.extraTimeouts)
  if(timeoutDebt>=rule.drawdown)
    return {timeoutDebt,veto:true,shadow:{...initial(),phase:'cooldown'}}
  return {timeoutDebt,veto:false}
}
export function protectedRoute(policy,balance){
  return {domain:policy.domain,routes:Object.fromEntries(counts.map(n=>
    [n,balance[n].veto?'base':policy.routes[n]]))}
}
const emptyScore=()=>({maps:0,seats:0,base:0,wins:0,net:0,gained:0,lost:0,baseTimeouts:0,timeouts:0,
  extraTimeouts:0,positive:0,negative:0,changed:0})
function add(a,b,enabled){
  for(const k in a)a[k]+=enabled||['maps','seats','base','baseTimeouts'].includes(k)?b[k]:
    k==='wins'?b.base:k==='timeouts'?b.baseTimeouts:0
}
export function supervise(steps){
  let balance=empty(),policy=null,last=null,arm=null
  const all=emptyScore(),byPlayers=Object.fromEntries(counts.map(n=>[n,emptyScore()]))
  const log=[]
  for(const step of steps){
    if(last!==null&&!step.shift){
      assert.equal(step.index,last+1)
      assert.equal(step.domain,policy.domain)
      assert.equal(step.arm,arm)
    }else{
      assert.ok(counts.every(n=>step.policy.routes[n]==='base'))
      balance=empty()
    }
    assert.equal(step.policy.domain,step.domain)
    assert.equal(step.next.domain,step.domain)
    arm=step.arm
    last=step.index
    // Freeze the action choice before processing the current comparison.
    const before=protectedRoute(step.policy,balance)
    if(policy&&!step.shift)assert.deepEqual(before,policy)
    const rollback=[]
    for(const n of counts){
      const e=step.events[n],old=balance[n]
      assert.equal(e.mode,step.policy.routes[n])
      const enabled=before.routes[n]===step.arm
      add(all,e.score,enabled)
      add(byPlayers[n],e.score,enabled)
      balance[n]=settle(old,e)
      if(!old.veto&&balance[n].veto)rollback.push(n)
    }
    policy=protectedRoute(step.next,balance)
    log.push({index:last,shift:step.shift,before,rollback,balance:structuredClone(balance),policy})
  }
  return {all,byPlayers,log,policy}
}
function checked(key){
  const result=read(join(home,'cycle',key,'result.json'))
  assert.equal(key,digest(result))
  return result
}
export function guard(opts={}){
  const {frozen,receipt}=cycle(opts)
  const source=version([import.meta.url,'mistvale-evolution-harbor-river-policy.mjs'])
  const old=supervise(checked(frozen.key).steps)
  const data={source,rule,parent:frozen.key,old}
  if(receipt){
    const stream=checked(receipt.key)
    assert.equal(stream.parent,frozen.key)
    data.pairs=receipt.key
    data.streams=Object.fromEntries(['shared','staged'].map(arm=>[arm,supervise(stream.changes.map(t=>t[arm]))]))
  }
  const key=digest(data)
  write(join(home,'guard',key),'result',data,opts.verify)
  return {key,parent:frozen.key,pairs:receipt?.key,legacy:old.all,policy:old.policy,
    transfer:data.streams&&Object.fromEntries(Object.entries(data.streams).map(([k,t])=>[k,t.all]))}
}
if(import.meta.main){
  const {values:v}=parseArgs({options:{through:{type:'string',default:'13'},verify:{type:'boolean'}}})
  console.log(JSON.stringify(guard({...v,through:Number(v.through)})))
}
