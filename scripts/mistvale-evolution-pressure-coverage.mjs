// The fixed 180-map ledger and later training seats have separate totals.
// Admit a leader retry only with a native complete-game repeat receipt.
import assert from 'node:assert/strict'
import {join} from 'node:path'
import {parseArgs} from 'node:util'
import {existsSync} from 'node:fs'
import {digest,read} from './mistvale-v13-auto-jobs.mjs'
import {version} from './mistvale-evolution-jobs.mjs'
import {write} from './mistvale-evolution-reactive-fit.mjs'
import {folder as base} from './mistvale-evolution-pressure-records.mjs'
import {improve} from './mistvale-evolution-pressure-ledger.mjs'
import {run} from './mistvale-evolution-pressure-hunt.mjs'

const revision=version([import.meta.url,...['pressure-records','pressure-ledger','pressure-hunt']
  .map(k=>'mistvale-evolution-'+k+'.mjs')])
export const folder=join(base,'leader',revision)
export async function review(verify=false){
  const best=read(join(base,'best.json')),parent=read(join(base,'summary.json')).book
  assert.equal(digest(best),parent)
  assert.equal(best.length,540)
  const jobs=new Map(best.map(t=>[t.id,t])),extra=[],history=[]
  for(const i of [3,4,5,6]){
    const {summary,rows,folder:home}=await run(i,{verify:true})
    const wins=rows.filter(t=>t.actual.result.win)
    const receipt=read(join(home,'verified.json'))
    assert.deepEqual(receipt,{key:summary.key,links:wins.map(t=>t.link)})
    history.push(summary)
    for(const t of wins){
      const [index,seat]=t.id.split('-').map(Number)
      assert.equal(t.actual.result.winner,seat)
      assert.equal(Math.floor(index/36),i)
      const r=jobs.get(t.id)
      assert.equal(!!r,i<5)
      if(!r||!improve(r.best,t.actual.result))continue
      const offer={source:'leader',index:i,j:t.j,link:t.link,result:t.actual.result}
      extra.push({id:t.id,previous:r.best,best:offer})
      r.best=offer
    }
  }
  const maps=[...Map.groupBy(best,t=>t.id.split('-')[0]).values()]
  assert.equal(maps.length,180)
  const players=Object.fromEntries([2,3,4].map(n=>{
    const seats=maps.filter(g=>g.length===n).flat()
    assert.equal(seats.length,60*n)
    return [n,seats.filter(t=>t.best?.result.win).length]
  }))
  const summary={revision,parent,history,book:digest(best),changes:digest(extra),players,
    added:extra.filter(t=>!t.previous).map(t=>t.id),improved:extra.filter(t=>t.previous).map(t=>t.id),
    solved:best.filter(t=>t.best?.result.win).length,all:maps.filter(g=>g.every(t=>t.best?.result.win)).length,
    any:maps.filter(g=>g.some(t=>t.best?.result.win)).length}
  const locked=verify||existsSync(join(folder,'summary.json'))
  for(const [name,item] of Object.entries({extra,best,summary}))write(folder,name,item,locked)
  console.log(JSON.stringify({...summary,history:undefined,folder}))
}
if(import.meta.main)await review(parseArgs({options:{verify:{type:'boolean'}}}).values.verify)
