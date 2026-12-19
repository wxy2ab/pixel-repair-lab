// Separate an inserted order from a real fork in resource allocation.
// Follow the owner's next three turns (including the fork) and preserve
// both full command transcripts in the immutable source book.
import assert from 'node:assert/strict'
import {join} from 'node:path'
import {parseArgs} from 'node:util'
import {digest,read} from './mistvale-v13-auto-jobs.mjs'
import {packed,version} from './mistvale-evolution-jobs.mjs'
import {write} from './mistvale-evolution-reactive-fit.mjs'
import {panel,inspect,summarize} from './mistvale-evolution-supply-games.mjs'

const revision=version([import.meta.url,'mistvale-evolution-supply-games.mjs'])
export function purchase(a){
  if(a.kind==='recruit')return ['recruit',a.type]
  if(a.kind==='hireHero')return ['hero',a.hero]
  if(a.kind==='levelHero')return ['level',a.id,a.method??null]
  if(a.kind==='economy')return [a.op,a.type,a.branch??null,a.amount??null]
  return null
}
export function after(trace,seat,offset,round){
  const orders=[],spending={}
  let turns=0,last=null
  for(let i=offset;i<trace.length;i++){
    const [owner,r,a]=trace[i]
    if(r>=round+3)break
    if(owner!==seat)continue
    if(r!==last){turns++;last=r}
    const token=purchase(a)
    if(!token)continue
    const key=JSON.stringify(token)
    spending[key]=(spending[key]??0)+1
    orders.push({i,r,token})
  }
  return {orders,turns,basket:Object.entries(spending).sort(([a],[b])=>a<b?-1:a>b?1:0)}
}
export function follow(job,row,attempt,trial){
  const {id,j,seat,round,offset,original,victory,players}=row
  const first=after(job.base.trace,seat,offset,round),changed=after(trial.trace,seat,offset,round)
  const token=purchase(original)
  assert.ok(token)
  assert.deepEqual(first.orders[0].token,token)
  assert.deepEqual(changed.orders[0].token,purchase(attempt.action))
  const returned=changed.orders.slice(1).find(t=>digest(t.token)===digest(token))
  const stock=attempt.mode==='stock'?trial.trace.findIndex(([k,r,a],i)=>
    i>offset&&k===seat&&a.kind==='use'&&a.item===attempt.action.type):null
  return {id,j,seat,round,offset,victory,players,original:token,mode:attempt.mode,arm:attempt.arm,
    first,changed,sameBasket:digest(first.basket)===digest(changed.basket),
    returned:returned?.r??null,used:stock!==null&&stock>=0?trial.trace[stock][1]:null,
    win:attempt.result.win,hash:attempt.result.hash}
}
export function stats(items){
  const count=f=>items.filter(f).length
  return {games:items.length,wins:count(t=>t.win),reordered:count(t=>t.sameBasket),
    resumed:count(t=>t.returned===t.round),boughtWithinThree:count(t=>t.returned!==null),
    truncated:count(t=>t.first.turns<3||t.changed.turns<3),
    usedStock:count(t=>t.used!==null)}
}
export function audit({verify=false}={}){
  const db=panel()
  const source=read(join(db.dir,'summary.json'))
  const rows=db.records.map((_,j)=>inspect(db,j).row)
  assert.deepEqual(summarize(db.key,rows),source)
  assert.deepEqual(read(join(db.dir,'rows.json')),rows)
  const identity={revision,key:db.key,source:source.hash}
  const dir=join(db.dir,'audit',digest(identity))
  const items=rows.flatMap(row=>row.attempts.map(t=>{
    const file=join(db.dir,'games',row.j+'-'+t.arm+'.json.gz')
    const {data,link}=packed(file)
    assert.equal(t.link,link)
    return follow(db.records[row.j],row,t,data)
  }))
  const byMode=Object.fromEntries([...Map.groupBy(items,t=>t.mode)].map(([k,g])=>[k,stats(g)]))
  const summary={...identity,hash:digest(items),all:stats(items),byMode,
    scope:'Same basket counts purchase types and units, ignoring order, recruit cells and army movement.'}
  write(dir,'rows',items,verify)
  write(dir,'summary',summary,verify)
  console.log(JSON.stringify({dir,summary}))
  return {summary,items,dir}
}
if(import.meta.main)audit(parseArgs({options:{verify:{type:'boolean'}}}).values)
