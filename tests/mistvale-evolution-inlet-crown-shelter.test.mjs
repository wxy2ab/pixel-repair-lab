import {test} from 'node:test'
import assert from 'node:assert/strict'
import {join} from 'node:path'
import {get,digest} from '../scripts/mistvale-evolution-inlet-purse-data.mjs'
import {verified} from '../scripts/mistvale-evolution-cairn-arena.mjs'
import {artifact} from '../scripts/mistvale-evolution-inlet-grid-snap.mjs'
import {root,panel} from '../scripts/mistvale-evolution-inlet-crown-shelter-trial.mjs'
import {defend} from '../scripts/mistvale-evolution-inlet-crown-shelter.mjs'

test('a live non-end command always passes through without looking ahead',()=>{
  const a={kind:'attack',id:7,target:12,attack:0}
  const prior=()=>()=>({next:()=>a})
  const player=defend(prior,'evade')({}, {}, null,assert.fail)
  assert.equal(player({}).next({}),a)
})
test('40 fixed cases cover several openings, three defenses and opposite seat controls',()=>{
  const {work,plan}=panel()
  assert.deepEqual(plan,get(root,'plan'))
  assert.equal(work.length,40)
  assert.equal(work.filter(t=>t.control).length,12)
  for(const t of work)if(!t.control)assert.ok(t.job.spec.items.every(a=>!a.y.win))
})
test('late defense candidates use a real remaining move and preserve all earlier orders',()=>{
  const {work,key}=panel()
  for(let j=0;j<6;j++){
    const row=get(root,'case-'+(j+1)),{job,opening}=work[j],{map,group}=job
    const old=artifact(group,job.j,opening),item=verified(join(root,String(row.i)),key,map,row.seat,row.arm)
    const {trace,repairs}=item.one.data,offset=row.moves[0].offset
    assert.deepEqual([row.key,row.parent,row.link,repairs],[key,old.link,item.link,[]])
    assert.equal(digest(trace.slice(0,offset)),digest(old.one.data.trace.slice(0,offset)))
    assert.equal(old.one.data.trace[offset][2].kind,'end')
    assert.deepEqual([row.i,row.seat,row.moves[0].value.round,row.moves[0].value.margin],
      j<3?[7296,1,8,3]:[7254,1,9,-1])
    for(const move of row.moves){
      assert.equal(move.value.action.kind,'move')
      assert.deepEqual(trace[move.offset],[row.seat,move.value.round,move.value.action])
    }
    assert.equal(row.y.win,false)
  }
})
