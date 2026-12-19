// Read-only group interface. Preserve each source's own key, directory,
// proof paths and command hash even for exactly duplicated end results.
import assert from 'node:assert/strict'
import {run as games} from './mistvale-evolution-expedition-end-games.mjs'
import {run as order} from './mistvale-evolution-expedition-end-order.mjs'
import {run as pair} from './mistvale-evolution-expedition-end-pair.mjs'
import {run as reserve} from './mistvale-evolution-expedition-end-reserve.mjs'
import {run as supply} from './mistvale-evolution-expedition-end-supply.mjs'
import {packed} from './mistvale-evolution-jobs.mjs'

export const sources={games,order,pair,reserve,supply}
export async function run({verify=true,extra=false}={}){
  assert.equal(verify,true)
  const groups=[]
  for(const [name,source]of Object.entries(sources)){
    if(extra&&(name==='games'||name==='order'))continue
    const group=await source({verify:true})
    const {db,rows,all,summary}=group
    assert.equal(db.key,summary.key)
    assert.equal(rows.length,all.length)
    for(const [i,r]of rows.entries()){
      assert.equal(all[i].key,r.key)
      assert.equal(all[i].task.id,r.id)
      assert.equal(all[i].task.arm,r.arm)
      if(name!=='games'&&!(extra&&name==='pair')){
        const parent=groups.find(t=>t.db.key===db.plan.prior)
        assert.ok(parent.rows.some(t=>t.link===r.parent&&t.id===r.id))
      }
    }
    groups.push({name,...group})
  }
  const [{all:base},{all:corrected},{all:last}]=groups.slice(-3)
  const history=packed(base[0].file).data.trace
  const actual=packed(last[0].file).data.trace
  assert.deepEqual(actual[702][2],{kind:'economy',op:'craft',type:'prism'})
  assert.deepEqual(actual[714][2],{kind:'equip',item:'prism',id:65})
  const stripped=actual.filter((_,i)=>i!==702&&i!==714)
  assert.deepEqual(stripped,history.slice(0,stripped.length))
  assert.equal(packed(corrected[0].file).data.trace[725][2].id,26)
  return groups
}
if(import.meta.main){
  const groups=await run({extra:process.argv.includes('--extra')})
  const rows=groups.flatMap(g=>g.rows)
  console.log(JSON.stringify({groups:groups.map(g=>g.name),n:rows.length,
    unique:new Set(rows.map(r=>r.actual.result.hash)).size,
    won:rows.filter(r=>r.actual.result.win).map(r=>[r.id,r.arm])}))
}
