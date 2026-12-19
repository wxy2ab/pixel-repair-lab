// Follow the whole shopping basket after each insertion, including any
// purchases restored by the base AI. These observations never enter play.
import assert from 'node:assert/strict'
import {join} from 'node:path'
import {parseArgs,isDeepStrictEqual as same} from 'node:util'
import {digest} from './mistvale-v13-auto-jobs.mjs'
import {packed,version} from './mistvale-evolution-jobs.mjs'
import {write} from './mistvale-evolution-reactive-fit.mjs'
import {purchase} from './mistvale-evolution-supply-audit.mjs'
import {run,file} from './mistvale-evolution-lineage-games.mjs'

const revision=version([import.meta.url,'mistvale-evolution-lineage-games.mjs',
  'mistvale-evolution-supply-audit.mjs'])

function observe(trace,seat,offset,round){
  const orders=[],turns=new Set()
  for(const [owner,r,action] of trace.slice(offset)){
    if(r>=round+3)break
    if(seat!==owner)continue
    turns.add(r)
    const key=purchase(action)
    if(key)orders.push({r,key})
  }
  function basket(list){
    return list.map(t=>JSON.stringify(t.key)).sort()
  }
  return {orders,turns:turns.size,immediate:basket(orders.filter(t=>t.r===round)),all:basket(orders)}
}
export function compare(seat,attempt,prior,child){
  const {offset,round,action,before,link,parent,actual,phase}=attempt
  assert.deepEqual(child[offset],[seat,round,action])
  assert.deepEqual(prior[offset],[seat,round,before])
  assert.deepEqual(prior.slice(0,offset),child.slice(0,offset))
  const p=observe(prior,seat,offset,round),q=observe(child,seat,offset,round)
  const displaced=purchase(before),inserted=purchase(action)
  assert.ok(inserted)
  const replacement=displaced&&!same(displaced,inserted)?displaced:null
  const restored=replacement?q.orders.slice(1).find(t=>same(t.key,replacement))?.r??null:null
  const complete=p.turns===3&&q.turns===3
  return {phase,parent,link,round,offset,displaced,inserted,replacement,restored,complete,
    commands:[p.orders,q.orders],sameTurn:same(p.immediate,q.immediate),
    sameThree:complete?same(p.all,q.all):null,win:actual.result.win}
}
function improving(a,b){
  if(a.result.win||b.result.win)return b.result.win&&!a.result.win
  return b.rank<a.rank||b.rank===a.rank&&b.survived>a.survived
}
export function pathStats(attempts){
  const orig=attempts[0].prior
  let uphill=false,rebound=false,recovered=false
  for(const t of attempts){
    if(uphill&&improving(orig,t.actual))rebound=true
    if(uphill&&t.actual.result.win)recovered=true
    uphill ||= improving(t.actual,t.prior)
  }
  return {uphill,rebound,recovered,anyWin:attempts.some(t=>t.actual.result.win)}
}
export function stats(items){
  const n=f=>items.filter(f).length
  return {games:items.length,atPurchase:n(t=>t.displaced),differentProduct:n(t=>t.replacement),
    restoredImmediately:n(t=>t.restored===t.round),restoredWithinThree:n(t=>t.restored!==null),
    sameTurn:n(t=>t.sameTurn),complete:n(t=>t.complete),sameThree:n(t=>t.sameThree===true),wins:n(t=>t.win)}
}
export async function audit({verify=false}={}){
  const db=await run({verify:true})
  const key={revision,parent:db.key,hash:db.summary.hash}
  const rows=db.rows.map(({id,seat,root,attempts},i)=>{
    let prior=db.records[i].initial.find(t=>t.link===root)
    const origins=[prior.actual]
    const trail=attempts.map(t=>{
      const child=packed(file(db.dir,id,t.stage))
      assert.equal(child.link,t.link)
      assert.equal(prior.link,t.parent)
      assert.deepEqual(t.prior,origins.at(-1))
      const result=compare(seat,t,prior.data.trace,child.data.trace)
      origins.push(t.actual)
      prior=child
      return result
    })
    return {id,seat,trail,origins,...pathStats(attempts)}
  })
  const items=rows.flatMap(t=>t.trail)
  const byPhase=Object.fromEntries([...Map.groupBy(items,t=>t.phase)].map(([k,g])=>[k,stats(g)]))
  const dir=join(db.dir,'audit',digest(key))
  const cases=field=>rows.filter(t=>t[field]).map(t=>t.id)
  const summary={...key,rows:digest(rows),total:stats(items),byPhase,
    worsened:cases('uphill'),betterThanRootAfterDrop:cases('rebound'),wonAfterDrop:cases('recovered'),
    scope:'Same baskets compare operation, resource, type and count, excluding recruit cells and movement. Restoring a purchase requires a different product at the exact fork. Three-turn comparisons exclude short games. Loss ordering uses rank then survival.'}
  write(dir,'rows',rows,verify)
  write(dir,'summary',summary,verify)
  console.log(JSON.stringify({dir,summary}))
  return {dir,summary,rows}
}
if(import.meta.main)await audit(parseArgs({options:{verify:{type:'boolean'}}}).values)
