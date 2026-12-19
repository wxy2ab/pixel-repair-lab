// A prospective paired comparison: all arms are fixed before the first
// development score. One entire branch is selected, never a spliced replay.
import assert from 'node:assert/strict'
import {join} from 'node:path'
import {parseArgs} from 'node:util'
import {version} from './mistvale-evolution-jobs.mjs'
import {digest} from './mistvale-v13-auto-jobs.mjs'
import {report} from './mistvale-evolution-campaign-stats.mjs'
import {write} from './mistvale-evolution-reactive-fit.mjs'
import {home,readPanel,load} from './mistvale-evolution-routing-games.mjs'
import {fit} from './mistvale-evolution-routing-fit.mjs'
import {ballot} from './mistvale-evolution-routing-policy.mjs'

export function choose(rows,gates){
  return rows.map(({i,seat,players,base,shared,menu})=>{
    const invest=['edit-capital','edit-upgrade'].includes(menu?.kind)
    const results={base,shared,economy:invest?shared:base}
    const scores={}
    for(const [name,gate] of Object.entries(gates)){
      const b=ballot(gate,menu)
      results[name]=b?.use?shared:base
      scores[name]=b?.score??null
    }
    if(!menu)assert.deepEqual(shared,base)
    return {i,seat,players,family:menu?.kind??'same',scores,results}
  })
}
export function evaluate({verify=false}={}){
  const {snapshots,seen}=fit({through:1,verify:true})
  const names=['initial','updated','adaptive']
  const gates=Object.fromEntries(names.map((k,i)=>[k,snapshots[i].model.gate]))
  const arms=['base','shared','economy',...names]
  const models=snapshots.map(t=>t.summary.model)
  const sources=[],data=[]
  for(const index of [1,2]){
    const {env,book}=readPanel('dev',index)
    assert.equal(digest(env.config.policy),digest(snapshots[0].model.shared))
    const rows=env.input.tasks.map(t=>load(env,t).row)
    assert.deepEqual(book.rows,rows)
    for(const terrain of new Set(rows.map(t=>t.terrain))){
      assert.ok(!seen.has(terrain))
      seen.add(terrain)
    }
    assert.equal(seen.size,36*(2+index))
    sources.push({index,key:env.key,hash:book.hash})
    data.push(...choose(rows,gates))
  }
  const stats=report(data,arms)
  const diagnostic=Object.fromEntries([...Map.groupBy(data,r=>r.family)].map(([k,rows])=>[k,{
    seats:rows.length,possible:rows.filter(({results:r})=>r.base.win||r.shared.win).length,
    wins:Object.fromEntries(arms.map(a=>[a,rows.filter(t=>t.results[a].win).length]))
  }]))
  const head={models,sources,arms,primary:'adaptiveVsBase',
    code:version([import.meta.url,'mistvale-evolution-campaign-stats.mjs']),data:digest(data)}
  const dir=join(home,'evaluation','dev-1-2')
  write(dir,'decisions',data,verify)
  write(dir,'summary',{...head,stats,diagnostic},verify)
  return {stats,diagnostic}
}
if(import.meta.main){
  const {values:v}=parseArgs({options:{verify:{type:'boolean'}}})
  const {stats,diagnostic}=evaluate(v)
  for(const [n,t] of Object.entries({all:stats.all,...stats.byPlayers}))
    console.log(JSON.stringify({n,games:t.games,wins:Object.fromEntries(Object.entries(t.arms)
      .map(([k,v])=>[k,v.wins])),...t.pairs.adaptiveVsBase}))
  console.log(JSON.stringify(diagnostic))
}
