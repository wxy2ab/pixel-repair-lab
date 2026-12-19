import assert from 'node:assert/strict'
import test from 'node:test'
import {existsSync} from 'node:fs'
import {join} from 'node:path'
import {M} from '../scripts/mistvale-v13-auto-search.mjs'
import {root} from '../scripts/mistvale-evolution-jobs.mjs'
import {inventory} from '../scripts/mistvale-evolution-relay-ledger.mjs'

const skip=existsSync(join(root,'training/mistvale/evolution/campaign/confirm/10-16/summary.json'))
  ?false:'Missing historical search records'

test('Frozen stream-zero ledger counts archived wins once, before relay search',{skip},t=>{
  t.mock.method(M,'v1313Turn',()=>assert.fail('Inventory must never play a match'))
  const {hash,games,summary,tasks,exceptions}=inventory()
  assert.equal(hash,'7efdb5f19ec6837469a1fe25501b912530490f06d4a2da4d2f53bf20a0f870e0')
  assert.equal(games.length,1024)
  assert.equal(new Set(games.map(g=>g.id)).size,1024)
  assert.equal(new Set(games.map(g=>g.origin)).size,1024)
  assert.deepEqual(summary.map(g=>g.remaining),[36,46,47,6,8,38,28,37])
  assert.deepEqual(summary.map(g=>g.program),[3,3,12,0,0,4,12,0])
  assert.equal(tasks.length,246)
  assert.deepEqual(tasks,games.filter(g=>!g.win).map(({stage,i,origin})=>({stage,i,origin})))
  for(const g of games){
    assert.equal(g.id,g.stage+'-'+g.i)
    assert.match(g.origin,/^[a-f0-9]{64}$/)
    assert.equal(!!g.source,g.win)
    if(g.win)assert.match(g.hash,/^[a-f0-9]{64}$/)
    else assert.equal(g.hash,null)
  }
  const byId=id=>games.find(g=>g.id===id)
  assert.equal(byId('7-25').source,'program/experiment')
  assert.equal(byId('6-79').source,'program/0')
  assert.equal(byId('4-111').source,'campaign/11')
  assert.equal(byId('4-39').source,'campaign/12')
  assert.equal(byId('5-104').source,'campaign/12')
  assert.deepEqual(games.filter(g=>g.overBudget).map(g=>g.id),['6-14'])
  assert.deepEqual(exceptions.map(g=>[g.id,g.spent,g.cap]),[
    ['5-54',1173,789],['6-14',513,432],['6-14',513,432]
  ])
  assert.equal(byId('5-54').overBudget,false)
  assert.match(byId('5-54').source,/^validation\/extra\//)
  assert.equal(exceptions[1].hash,exceptions[2].hash)
  assert.equal(byId('6-14').hash,exceptions[1].hash)
})
