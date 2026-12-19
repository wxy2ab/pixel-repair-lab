import {test} from 'node:test'
import assert from 'node:assert/strict'
import {join} from 'node:path'
import {existsSync} from 'node:fs'
import {digest,get} from '../scripts/mistvale-evolution-inlet-purse-data.mjs'
import {verified} from '../scripts/mistvale-evolution-cairn-arena.mjs'
import {root,panel} from '../scripts/mistvale-evolution-inlet-crown-escort-trial.mjs'
import {root as late} from '../scripts/mistvale-evolution-inlet-crown-shelter-trial.mjs'
import {root as shared,audit,setup} from '../scripts/mistvale-evolution-inlet-crown-shared-native.mjs'

test('early defense reuses the exact same selected SEARCH cases and control seats',()=>{
  const {plan}=panel(),other=get(late,'plan')
  const inputs=p=>p.cases.map(({i,seat,opening,control})=>[i,seat,opening,control])
  assert.deepEqual(inputs(plan),inputs(other))
  assert.equal(plan.key,other.key)
  assert.equal(plan.cases.length,40)
})
test('before native planning each selected defender can act only once per turn',()=>{
  const {plan,work,key}=panel(),rows=[]
  for(const [j,t] of plan.cases.entries()){
    if(!existsSync(join(root,'case-'+(j+1)+'.json')))break
    const row=get(root,'case-'+(j+1)),{map}=work[j].job
    const {link,one}=verified(join(root,String(t.i)),key,map,t.seat,row.arm)
    assert.deepEqual([link,row.key,one.data.repairs],[row.link,key,[]])
    const used=new Set(),rounds=new Set()
    for(const {offset,value} of row.moves){
      assert.equal(value.action.kind,'move')
      assert.deepEqual(one.data.trace[offset],[t.seat,value.round,value.action])
      if(!rounds.has(value.round)){
        const early=one.data.trace.slice(0,offset).some(([seat,round])=>seat===t.seat&&round===value.round)
        assert.ok(!early)
      }
      used.add(value.round+'/'+value.action.id)
      rounds.add(value.round)
    }
    assert.equal(used.size,row.moves.length)
    assert.ok(rounds.size<=3)
    rows.push(row)
  }
  assert.ok(rows.length>=12)
  if(existsSync(join(root,'summary.json'))){
    assert.equal(rows.length,40)
    assert.equal(get(root,'summary').rows,digest(rows))
  }
})
test('all branches on the seven extra improvement maps have matching full or partial action streams',()=>{
  const {plan,rows}=setup(),s=get(shared,'summary')
  assert.equal(s.plan,digest(plan))
  assert.equal(s.tests.reduce((n,t)=>n+t.branches,0),47)
  assert.equal(s.tests.length,7)
  for(const t of s.tests){
    assert.deepEqual(audit(get(shared,'map-'+t.i),rows.filter(r=>r.i===t.i)),t)
  }
})
