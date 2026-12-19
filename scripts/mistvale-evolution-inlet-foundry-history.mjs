// Independent prefix census. The outcome fields below are descriptive
// labels only. Reconstruct which trials should have been run before tallying.
import assert from 'node:assert/strict'
import {join} from 'node:path'
import {digest} from './mistvale-v13-auto-jobs.mjs'
import {version} from './mistvale-evolution-jobs.mjs'
import {write} from './mistvale-evolution-reactive-fit.mjs'
import {get,verified} from './mistvale-evolution-cairn-arena.mjs'
import {home} from './mistvale-evolution-tideline-base.mjs'
import {panel,original,windowOf,stats,collect} from './mistvale-evolution-inlet-foundry-run.mjs'
import {routesAfterHall} from './mistvale-evolution-inlet-foundry-policy.mjs'

const parent='3eaa1bd07e8422807b0cd974f61a7a532b662f1573e18c353afe7c63f2b177c8'
const src=join(home,'../inlet-foundry',parent)
const plan=get(src,'plan'),rows=get(src,'rows'),stamp=get(src,'summary')
assert.deepEqual([digest(plan),digest(rows),plan.split,plan.useForWinRate],[parent,stamp.hash,'search',false])
const cases=[],stages=[],pairs=[]
for(let index=184;index<=193;index++){
  const {b,tasks}=panel(index)
  stages.push(b)
  let selected=false
  for(const t of tasks){
    const {map,seat,old}=t
    const ref=original(t),w=windowOf(ref,seat)
    const eligible=plan.indexes.includes(index)&&map.players>=3&&!plan.excluded.includes(map.i)&&
      w?.built===5&&w.round===6&&w.ready
    const pick=eligible&&!selected
    cases.push({i:map.i,index,seat,group:t.group,link:t.ref.link,w,eligible,pick,
      old:Object.fromEntries(Object.entries(old).map(([k,v])=>[k,v.win]))})
    if(!pick)continue
    selected=true
    const j=pairs.length,row=rows[j]
    assert.deepEqual({...t,w},plan.tasks[j])
    assert.deepEqual([row.i,row.seat,row.caravan],[map.i,seat,stats(ref.data,seat)])
    const pair={i:map.i,index,seat,group:t.group,
      priorWinners:Object.keys(old).filter(k=>old[k].win),caravan:condense(ref,seat)}
    for(const arm of routesAfterHall){
      const {one,link,receipt}=verified(src,parent,map,seat,arm)
      const current=row[arm],proof=collect(one,seat)
      assert.deepEqual([link,receipt.hash,current.result,proof],
        [current.link,current.result.hash,stats(one.data,seat).result,
          {offers:current.offers,opening:current.opening,ledger:current.ledger}])
      pair[arm]=condense(one,seat)
      pair[arm].quote=current.offers.find(t=>t.target===arm)??null
      pair[arm].same=current.same
      pair[arm].r8=current.opening.find(t=>t.round===8)??null
    }
    pairs.push(pair)
  }
}
function condense(one,seat){
  const {data:d}=one
  const orders=d.trace.flatMap(([k,round,a],offset)=>k===seat&&round>=5&&round<=8&&
    ['economy','bond','hireHero','recruit'].includes(a.kind)?[{offset,round,...a}]:[])
  return {...stats(d,seat),orders}
}
const count=(a,f)=>a.filter(f).length
function summarize(a){
  return {seats:a.length,eligible:count(a,t=>t.eligible),selected:count(a,t=>t.pick),
    priorWins:Object.fromEntries(['base','caravan','guild','line','foundry'].map(k=>[k,count(a,t=>t.old[k])])),
    unresolved:count(a,t=>!Object.values(t.old).some(Boolean))}
}
assert.deepEqual([cases.length,pairs.length],[720,8])
const meta={parent,hash:stamp.hash,revision:version([import.meta.url]),split:'search',stages}
const key=digest(meta),dir=join(home,'../inlet-foundry-history',key)
const grouped=Map.groupBy(cases,t=>t.w?t.w.built+'-'+t.w.round:'other')
const windows=Object.fromEntries([...grouped].map(([k,a])=>[k,{
  ...summarize(a),ready:count(a,t=>t.w?.ready),multiplayerReady:count(a,t=>t.w?.ready&&!t.group.endsWith('/2')),
  batches:[...new Set(a.map(t=>t.index))]}]))
const summary={key,caseHash:digest(cases),pairHash:digest(pairs),...summarize(cases),windows}
for(const [k,v] of Object.entries({plan:meta,cases,pairs,summary}))write(dir,k,v,process.argv.includes('--verify'))
console.log(JSON.stringify(summary))
