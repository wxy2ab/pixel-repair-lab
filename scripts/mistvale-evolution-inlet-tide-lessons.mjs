// SEARCH-only reader. One map contributes one unit of weight, spread
// over its distinct positions before dividing among suffix pairs.
import assert from 'node:assert/strict'
import {join} from 'node:path'
import {home,get,save,digest} from './mistvale-evolution-inlet-purse-data.mjs'
import {root as examples} from './mistvale-evolution-inlet-tide-examples.mjs'
export const root=join(home,'tide-lessons')
export function weights(rows){
  const groups=Map.groupBy(rows,t=>t.prefix)
  return rows.map(t=>1/(groups.size*groups.get(t.prefix).length))
}
export function lessons(){
  const plan=get(examples,'plan'),summary=get(examples,'summary')
  assert.deepEqual([plan.split,digest(plan)],['search',summary.plan])
  const seen=new Set(),rows=[]
  for(const p of summary.pages){
    const page=get(examples,String(p.i))
    assert.deepEqual([digest(page),page.i,page.seat],[p.key,p.i,p.seat])
    assert.ok(!seen.has(page.terrain))
    seen.add(page.terrain)
    const mass=weights(page.rows)
    assert.ok(Math.abs(mass.reduce((a,b)=>a+b,0)-1)<1e-9)
    const targets=new Map(page.receipts.map(t=>[t.link,t]))
    for(const [j,r] of page.rows.entries()){
      const view=page.views[r.prefix],good=targets.get(r.won),bad=targets.get(r.lost)
      assert.deepEqual([view.board.round,good.y.win,bad.y.win],[r.round,true,false])
      const pair=[{action:r.first,suffix:good},{action:r.other,suffix:bad}]
      // Alternate the order. Never present the terminal, trace ID or
      // metadata to a live policy. A suffix can depend on later actions.
      const winner=rows.length%2
      if(winner)pair.reverse()
      rows.push({group:page.terrain,weight:mass[j],input:{view,choices:pair.map(t=>t.action)},
        target:{winner,suffixes:pair.map(t=>t.suffix)},prefix:r.prefix})
    }
  }
  assert.equal(rows.length,summary.pairs)
  return {source:digest(summary),split:'search',maps:seen.size,rows}
}
if(import.meta.main){
  const data=lessons(),key=digest(data)
  save(root,key,data,process.argv.includes('--verify'))
  console.log(JSON.stringify({key,maps:data.maps,pairs:data.rows.length}))
}
