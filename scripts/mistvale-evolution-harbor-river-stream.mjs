// Bounded sequential collector and independent shadow controller for
// training, never a watcher or a change to the official River process.
import assert from 'node:assert/strict'
import {join} from 'node:path'
import {existsSync} from 'node:fs'
import {parseArgs} from 'node:util'
import {empty} from './mistvale-v13-auto-search.mjs'
import {read,digest} from './mistvale-v13-auto-jobs.mjs'
import {version} from './mistvale-evolution-jobs.mjs'
import {write} from './mistvale-evolution-reactive-fit.mjs'
import {shared} from './mistvale-evolution-reactive-format.mjs'
import {adaptiveDriver} from './mistvale-evolution-adaptive-driver.mjs'
import {checked} from './mistvale-evolution-beacon-orders.mjs'
import {control} from './mistvale-evolution-toll-eval-control.mjs'
import {bind} from './mistvale-evolution-harbor-river-policy.mjs'
import {guard} from './mistvale-evolution-harbor-river-guard.mjs'
import {design,home,run} from './mistvale-evolution-harbor-river-games.mjs'

export const source=version([import.meta.url,'mistvale-evolution-harbor-river-guard.mjs',
  'mistvale-evolution-harbor-river-cycle.mjs','mistvale-evolution-harbor-river-policy.mjs',
  'mistvale-evolution-harbor-river-games.mjs'])
// Require a unique qualifying expert. If both qualify on the same stratum
// we need an additional comparison, not an in-sample tie break.
export function consensus(a,b){
  assert.ok(a.domain&&a.domain===b.domain)
  const routes={},conflicts=[]
  for(const n of [2,3,4]){
    const x=a.routes[n],y=b.routes[n]
    assert.ok(['base','shared'].includes(x)&&['base','staged'].includes(y))
    if(x!=='base'&&y!=='base'){
      routes[n]='base'
      conflicts.push(n)
    }else routes[n]=x==='base'?y:x
  }
  return {domain:a.domain,routes,conflicts}
}
function load(kind,key){
  assert.match(key,/^[0-9a-f]{64}$/)
  const value=read(join(home,kind,key,'result.json'))
  assert.equal(digest(value),key)
  return value
}
// Explicitly check the host's current opponent, champion, fallback and
// intended horizon. Unknown contexts always use an unmodified base.
export function compatible(pack,{domain,champion,weights,index}){
  return !!(pack&&domain&&champion&&weights&&Number.isSafeInteger(index))&&
    pack.source===source&&pack.domain===domain&&index===pack.forBatch&&
    pack.base===digest(champion)&&pack.weights===digest(weights)
}
// New closure per physical seat and game. No training cases, actions or
// terminal results are required for the optional runtime controller.
export function player(M,pack,context,notify=()=>{}){
  const {champion,weights,domain}=context
  const brain={weights:champion,memory:{}}
  const base=v=>M.v1313Turn(v,brain)
  if(!compatible(pack,context))return base
  const decide=shared(weights.shared),fallback={memory:{},weights:champion}
  const ctx={notify,fallback:v=>adaptiveDriver(M,M.v1313Turn,v,fallback,decide)}
  const route=bind(pack,domain,{base,shared:ctx.fallback,staged:control(M,ctx,{intent:weights.intent})})
  const take=checked(M,ctx,route)
  return v=>M.mapOf(v).rules.victory==='leaders'?take(v):base(v)
}
export async function stream({through=43,threads=1,collect=false,verify=false,nativeCheck=false}={}){
  assert.ok(Number.isInteger(through)&&through>=43&&through<8191)
  assert.ok(threads===1||threads===2)
  assert.ok(!(verify&&collect))
  let db
  for(let n=43;n<=through;n++){
    db=design(n)
    const ready=existsSync(join(db.dir,'summary.json'))
    if(!ready&&!collect)throw Error('Await sealed training panel '+n)
    if(!ready||nativeCheck)await run({index:n,threads,verify:ready})
  }
  // The guard re-verifies plan weights and all summaries. Every prefix
  // is deterministic and may be rebuilt even after a collector interruption.
  const {key}=guard({through,verify})
  const data=load('guard',key)
  const results=load('cycle',data.pairs)
  const history=results.changes.map((row,k)=>{
    const {before:a}=data.streams.shared.log[k],{before:b}=data.streams.staged.log[k]
    const frozen=consensus(a,b)
    const records=Object.entries(frozen.routes).map(([n,mode])=>{
      const decision=row[mode==='staged'?'staged':'shared'].events[n]
      const t=decision.score
      return {players:+n,mode,maps:t.maps,seats:t.seats,base:t.base,baseTimeouts:t.baseTimeouts,
        wins:mode==='base'?t.base:t.wins,timeouts:mode==='base'?t.baseTimeouts:t.timeouts}
    })
    return {index:row.index,policy:frozen,records}
  })
  const {shared:a,staged:b}=data.streams
  const pack={source,forBatch:through+1,base:digest(empty()),weights:digest(db.weights),
    ...consensus(a.policy,b.policy)}
  const result={guard:key,history,pack},id=digest(result)
  write(join(home,'stream',id),'result',result,verify)
  write(join(home,'stream',id),'policy',pack,verify)
  return {id,guard:key,comparison:data.pairs,pack}
}
export function deployment(id,index){
  const {pack}=load('stream',id)
  const {plan,weights}=design(index)
  const context={domain:plan.domain,weights,champion:empty(),index}
  assert.ok(compatible(pack,context),'Stale expert, batch or profile')
  return {pack,context}
}
if(import.meta.main){
  const {values:v}=parseArgs({options:{through:{type:'string',default:'43'},threads:{type:'string',default:'1'},
    collect:{type:'boolean'},verify:{type:'boolean'},nativeCheck:{type:'boolean'}}})
  console.log(JSON.stringify(await stream({...v,through:Number(v.through),threads:Number(v.threads)})))
}
