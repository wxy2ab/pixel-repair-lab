// Matched command budgets and explicit ceilings. A seat reached by
// several branches contributes only once, and no loss displaces a win.
import assert from 'node:assert/strict'
import {join} from 'node:path'
import {parseArgs} from 'node:util'
import {digest,read} from './mistvale-v13-auto-jobs.mjs'
import {version} from './mistvale-evolution-jobs.mjs'
import {write} from './mistvale-evolution-reactive-fit.mjs'
import {home} from './mistvale-evolution-beacon-data.mjs'
import {frozen,folder,batch} from './mistvale-evolution-beacon-cycle.mjs'
import {arms,better} from './mistvale-evolution-beacon-search.mjs'
import {tally,validateBlock} from './mistvale-evolution-beacon-adapt.mjs'
import {sequence} from './mistvale-evolution-compass-muster-series.mjs'
import {frozen as earlier,folder as previous} from './mistvale-evolution-compass-repertoire.mjs'
import {out} from './mistvale-evolution-beacon-inside.mjs'
const revision=version([import.meta.url,...['beacon-cycle','beacon-search','beacon-data','beacon-inside','beacon-adapt',
  'compass-repertoire','compass-muster-series'].map(k=>'mistvale-evolution-'+k+'.mjs')])
export const dest=join(home,'review',revision)
export function bestOf(base,results){
  let result=base,arm='keep'
  for(const [k,t] of Object.entries(results))if(better(result,t)){result=t;arm=k}
  return {arm,result}
}
export function coverage(rows){
  const maps=new Set(rows.map(t=>t.terrain))
  const stages=arms.filter(a=>a!=='muster').concat('muster','anchor')
  const count=f=>rows.filter(f).length
  const table=[]
  for(let n=0;n<=stages.length;n++){
    const included=stages.slice(0,n)
    const scores=rows.map(t=>{
      const result=bestOf(t.base,Object.fromEntries(included.map(k=>[k,t.results[k]]))).result
      return {terrain:t.terrain,win:result.win,gained:!t.base.win&&result.win,improved:t.base.win&&better(t.base,result)}
    })
    const groups=[...Map.groupBy(scores,t=>t.terrain).values()]
    const won=scores.filter(t=>t.win).length
    const gain=scores.filter(t=>t.gained)
    table.push({add:included.at(-1)??'original',won,gained:gain.length,
      distinct:new Set(gain.map(t=>t.terrain)).size,refined:scores.filter(t=>t.improved).length,
      noWin:groups.filter(g=>g.every(t=>!t.win)).length,complete:groups.filter(g=>g.every(t=>t.win)).length})
  }
  return {n:rows.length,maps:maps.size,table,stillLost:count(r=>!r.best.result.win)}
}
export function schedule(blocks){
  return [10000,25000,50000].map(budget=>{
    const values=blocks.map(b=>{
      const old=b.previous.find(t=>t.mode==='adaptive'&&t.budget===budget)
      const current=b.scores.filter(t=>t.budget===budget)
      const selected=current.find(t=>t.mode==='adaptive'&&!t.refine)
      assert.ok(old&&selected&&old.used===selected.used&&selected.used===budget)
      return {old:old.wins,...Object.fromEntries(current.map(t=>[(t.refine?'refine-':'rescue-')+t.mode,t.improved]))}
    })
    const totals=Object.fromEntries(Object.keys(values[0]).map(k=>[k,values.reduce((s,t)=>s+t[k],0)]))
    return {budget,values,totals}
  })
}
export function review(verify=false){
  const final=frozen(6),rows=[],blocks=[],maps=[]
  for(const [j,index] of sequence.entries()){
    const n=j+1,t=frozen(n),data=batch(index)
    const combo=data.rows.map((r,k)=>({...r,policy:data.policy[k]}))
    assert.equal(t.plan.sources[j],data.hash)
    maps.push(...validateBlock(combo,index,maps))
    assert.deepEqual(t.maps,maps)
    const prior=earlier(index),get=(dir,key)=>read(join(dir,key+'.json'))
    const root=join(previous,String(index))
    const old=get(root,'summary')
    assert.equal(prior.key,digest(old))
    assert.equal(old.runs,digest(get(root,'runs')))
    const runs=get(join(folder,String(n)),'runs')
    assert.equal(t.summary.runs,digest(runs))
    assert.deepEqual(t.summary.scores,tally(runs))
    const local=join(out,String(index))
    const anchors=get(local,'rows'),summary=get(local,'summary'),checked=get(local,'verified')
    assert.equal(summary.hash,digest(anchors))
    assert.equal(digest(summary),checked.hash)
    assert.deepEqual(checked.links,anchors.filter(t=>t.changes).map(t=>t.link))
    for(const [k,{policy:p,results}] of combo.entries()){
      const a=anchors[k]
      assert.deepEqual([a.i,a.seat,a.terrain,a.prior,a.base],[p.i,p.seat,p.terrain,p.alternative,p.base])
      const {i,seat,terrain,players,base}=p
      const options={...results,anchor:a.after}
      rows.push({index,i,seat,terrain,players,base,results:options,best:bestOf(base,options)})
    }
    blocks.push({index,previousKey:prior.key,cycle:t.key,anchor:summary.hash,previous:old.scores,scores:t.summary.scores})
  }
  const summary={revision,final:final.key,hash:digest(rows),schedules:digest(blocks),
    all:coverage(rows),groups:[2,3,4].map(n=>coverage(rows.filter(r=>r.players===n))),
    late:coverage(rows.slice(324)),compare:schedule(blocks.slice(3))}
  write(dest,'best',rows,verify)
  write(dest,'blocks',blocks,verify)
  write(dest,'summary',summary,verify)
  console.log(JSON.stringify({dest,all:summary.all,cost:summary.compare.map(t=>t.totals)}))
  return summary
}
if(import.meta.main){
  const {values}=parseArgs({options:{verify:{type:'boolean'}}})
  review(values.verify)
}
