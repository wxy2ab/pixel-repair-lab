// Contact-only threat shortlist. Decide using the forecast, never the
// first observed attack. Prefer target coverage, keep the strongest pair.
import assert from 'node:assert/strict'
import {join} from 'node:path'
import {existsSync} from 'node:fs'
import {setTimeout as delay} from 'node:timers/promises'
import {parseArgs} from 'node:util'
import {read,digest} from './mistvale-v13-auto-jobs.mjs'
import {version} from './mistvale-evolution-jobs.mjs'
import {write} from './mistvale-evolution-reactive-fit.mjs'
import {dir,score,stats} from './mistvale-evolution-beacon-reply.mjs'

export function shortlist(pairs,k=5,limit=1){
  if(!Number.isSafeInteger(k)||k<=0||!Number.isSafeInteger(limit)||limit<=0)throw Error('Invalid threat budget')
  const chosen=[],used=new Map(),tail=[]
  for(const t of pairs){
    const n=used.get(t.target)??0
    if(n>=limit){tail.push(t);continue}
    chosen.push(t)
    if(chosen.length===k)return chosen
    used.set(t.target,n+1)
  }
  return chosen.concat(tail.slice(0,k-chosen.length))
}
export function findings(rows){
  const runs=[]
  for(const k of [3,5])for(const limit of [k,2,1]){
    const group=rows.map(t=>t.decision).filter(Boolean)
    const outputs=group.map(t=>{
      const pairs=shortlist(t.pairs,k,limit)
      return {...score(pairs,t.actual),wasPair:t.pair>0&&t.pair<=k,wasTarget:t.target>0&&t.target<=k}
    })
    const n=f=>outputs.filter(f).length
    runs.push({k,limit,n:group.length,hits:n(t=>t.hit),kept:outputs.reduce((s,t)=>s+t.candidates,0),
      pair:n(t=>t.pair),target:n(t=>t.target),rescued:n(t=>t.target&&!t.wasTarget),
      missed:n(t=>t.wasTarget&&!t.target),gainedPair:n(t=>t.pair&&!t.wasPair),lostPair:n(t=>t.wasPair&&!t.pair)})
  }
  return {reference:stats(rows),runs}
}
export async function run({verify=false,follow=false}={}){
  const revision=version([import.meta.url,'mistvale-evolution-beacon-reply.mjs'])
  const out=join(dir,'prune',revision)
  const plan={revision,warmup:[10],test:[11,13],limit:1,k:5,primary:'first target among five pairs'}
  write(out,'plan',plan,verify)
  const until=Date.now()+1800000
  while(follow&&!existsSync(join(dir,'summary.json'))){
    assert.ok(Date.now()<until)
    await delay(10000)
  }
  const rows=[10,11,13].flatMap(index=>read(join(dir,String(index),'rows.json')))
  const source=read(join(dir,'summary.json'))
  assert.equal(digest(rows),source.hash)
  const reserved=new Set(rows.filter(t=>t.index===10).map(t=>t.terrain))
  const hold=rows.filter(t=>plan.test.includes(t.index))
  assert.ok(hold.length===216&&hold.every(t=>!reserved.has(t.terrain)))
  const summary={plan:digest(plan),source:digest(source),all:findings(rows),held:findings(hold)}
  write(out,'summary',summary,verify)
  console.log(JSON.stringify({out,...summary.held}))
}
if(import.meta.main){
  const {values}=parseArgs({options:{verify:{type:'boolean'},follow:{type:'boolean'}}})
  await run(values)
}
