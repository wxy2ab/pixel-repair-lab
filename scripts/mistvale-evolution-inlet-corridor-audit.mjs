// Offline event attribution. No labels or opponent orders enter the player.
import assert from 'node:assert/strict'
import {join} from 'node:path'
import {home,get,digest,save} from './mistvale-evolution-inlet-purse-data.mjs'
import {replay,readIndex} from './mistvale-evolution-inlet-bastion-index.mjs'
const input=join(home,'corridor-gaps','18cec9bf3fae286c2de1718ae02b9a44e0c3edf4de25423806c02f714a268165')
export function windowOf(trace,p){
  const {offset,seat,round,id}=p
  assert.deepEqual(trace[offset],[seat,round,{kind:'end'}])
  let uses=0,first=null,last=null,attacks=0
  for(let j=offset+1;j<trace.length;j++){
    const [s,r,a]=trace[j]
    if(s===seat)break
    assert.deepEqual([s,r],[1-seat,round+seat])
    if(a.kind==='use'&&a.item==='tailwind')uses++
    if(a.kind==='attack'&&a.target===id){
      first??=uses;last=uses;attacks++
    }
    if(a.kind==='end')break
  }
  assert.equal(attacks,p.orders)
  return {uses,first,last}
}
function totals(rows){
  const hist=f=>Object.fromEntries(Object.entries(Object.groupBy(rows,f)).map(([k,v])=>[k,v.length]))
  return {n:rows.length,hurt:rows.filter(t=>t.damage>0).length,deaths:rows.filter(t=>t.killed).length,
    byUses:hist(t=>t.uses),beforeFirst:hist(t=>t.first),beforeLast:hist(t=>t.last)}
}
export function run(verify){
  const db=readIndex(6),p=get(input,'plan'),data=get(input,'rows'),out=[]
  assert.deepEqual([p.split,p.key,p.rows,digest(p)],['search',db.summary.key,digest(data),input.slice(-64)])
  for(const [i,frames] of Map.groupBy(data,t=>t.i)){
    const r=db.seat(i,0),{trace,hash}=replay(r,r.attempts[0]).data
    assert.equal(r.map.config.sides,2)
    assert.equal(hash,r.traces[0].hash)
    for(const t of frames)out.push({...t,...windowOf(trace,t)})
  }
  const far=out.filter(t=>!t.x.now)
  const summary={all:totals(out),far:totals(far),farWind:totals(far.filter(t=>t.uses)),
    farStill:totals(far.filter(t=>!t.uses)),fatal:totals(out.filter(t=>t.killed)),
    farFatal:totals(far.filter(t=>t.killed)),closeFatal:totals(out.filter(t=>t.x.now&&t.killed))}
  const plan={split:'search',source:digest(p),label:'enemy activation after end',data:digest(out)}
  const dir=join(home,'corridor-audit',digest(plan))
  save(dir,'plan',plan,verify);save(dir,'rows',out,verify);save(dir,'summary',summary,verify)
  console.log(dir,JSON.stringify(summary))
  return summary
}
if(import.meta.main)run(process.argv.includes('--verify'))
