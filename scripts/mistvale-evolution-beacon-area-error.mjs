// Post-freeze error analysis, never part of fitting or policy selection.
// Arcs on the two arms are paired and must not be treated as independent.
import assert from 'node:assert/strict'
import {existsSync} from 'node:fs'
import {join} from 'node:path'
import {parseArgs} from 'node:util'
import {digest,read,save} from './mistvale-v13-auto-jobs.mjs'
import {version} from './mistvale-evolution-jobs.mjs'
import {gap} from './mistvale-evolution-rendezvous-zones.mjs'
import {frozen} from './mistvale-evolution-beacon-area.mjs'

const revision=version([import.meta.url,'mistvale-evolution-beacon-area.mjs','mistvale-evolution-rendezvous-zones.mjs'])
const fitKey='1f441a99db6b90605e1b6d375d37ff4a4cc188c6e27794f7fcab4c603f072e14'
const holdKey='3bc0f779209dd5516f15a6ebca87ff716783917c1fba0b8a09999aa90eb434f2'
const sum=(xs,f)=>xs.reduce((n,t)=>n+Number(f(t)),0)
const get=(d,k)=>read(join(d,k+'.json'))
const by=(a,f,g)=>Object.fromEntries([...Map.groupBy(a,f)].map(([k,v])=>[k,g(v)]))
export function paired(rows){
  const list=rows.filter(t=>Number.isFinite(t.a?.area)&&Number.isFinite(t.b?.area))
  return {n:list.length,sameCell:sum(list,t=>!gap(t.a.to,t.b.to)),
    incompatible:sum(list,t=>gap(t.a.to,t.b.to)>8),
    both:sum(list,t=>t.a.area<=4&&t.b.area<=4),
    one:sum(list,t=>(t.a.area<=4)!==(t.b.area<=4)),
    neither:sum(list,t=>t.a.area>4&&t.b.area>4)}
}
export function split(list){
  const fields=['area','meeting','fixed','home']
  const count=xs=>Object.fromEntries([['n',xs.length],...fields.map(k=>[k,sum(xs,t=>t[k]<=4)])])
  return {all:count(list),right:count(list.filter(t=>t.expected)),wrong:count(list.filter(t=>!t.expected))}
}
export function explain(rows){
  const hits=rows.flatMap(({i,index,seat,k,players,a,b})=>[a,b].flatMap((t,j)=>
    Number.isFinite(t?.area)?[{i,index,seat,k,players,...t,arm:j?'b':'a'}]:[]))
  return {paired:paired(rows),pooled:split(hits),byArm:by(hits,t=>t.arm,split),
    byRegion:by(hits,t=>t.k,split),bySize:by(hits,t=>t.players,split),
    bySizeRegion:by(hits,t=>t.players+'/'+t.k,split),
    bySizeArm:by(hits,t=>t.players+'/'+t.arm,split)}
}
export function run(verify=false){
  const fit=frozen(fitKey),dir=join(fit.dir,'forward',holdKey)
  const hold=get(dir,'summary'),training=get(fit.dir,'summary')
  const a=get(fit.dir,'rows'),b=get(dir,'rows')
  assert.equal(digest(hold),get(dir,'seal').summary)
  assert.equal(digest(b),hold.hash)
  assert.equal(digest(a),training.hash)
  const plan=get(dir,'plan'),predictions=get(dir,'predictions')
  assert.equal(digest(plan),holdKey)
  assert.equal(digest([plan,predictions]),hold.commitment)
  assert.deepEqual(b.map(({a,b,...vote})=>vote),predictions.flat())
  const result={revision,fitKey,holdKey,training:explain(a),held:explain(b)}
  const file=join(dir,'errors',digest(result)+'.json')
  if(!verify&&!existsSync(file))save(file,result)
  assert.deepEqual(read(file),result)
  console.log(JSON.stringify({file,paired:result.held.paired,bySize:result.held.bySize}))
  return {file,result}
}
if(import.meta.main)run(parseArgs({options:{verify:{type:'boolean'}}}).values.verify)
