import test from 'node:test'
import assert from 'node:assert/strict'
import {join} from 'node:path'
import {read,digest} from '../scripts/mistvale-v13-auto-jobs.mjs'
import {packed} from '../scripts/mistvale-evolution-jobs.mjs'
import {home} from '../scripts/mistvale-evolution-detach-hard-salvo.mjs'
import {ranked} from '../scripts/mistvale-evolution-detach-hard-transfer.mjs'
const survey=join(home,'transfer-scan','2c29e256fe8f8b3bafe2da7b0f13ad67a6026b20e498e37f834b92b5697e568a')
const replay=join(home,'transfer-replay','3a1d38487f696d7a5a5e8783803d42ce40c1a52ac05bb3be81e70762f719e1bd')
const dir=join(home,'8ca46b939be8402d9ec3e903ba08ce6f3b7838b0a98f8e793771d4b124368df4')
const result=name=>read(join(replay,name+'.json'))
test('Archive selection uses one eligible opener or refill per assignment',()=>{
  const rows=read(join(survey,'rows.json')),scan=read(join(survey,'summary.json'))
  assert.equal(scan.hash,digest(rows))
  assert.equal(scan.seats,11)
  assert.deepEqual(ranked(rows).map(t=>t.id),['2-52','7-26','5-50'])
  const duplicate={...rows.find(t=>t.id==='5-50'&&t.best?.total===3)}
  const hidden={id:'none',best:null}
  assert.equal(ranked([duplicate,hidden,{...duplicate,id:'post',best:{total:4,phase:'attack'}}]).length,1)
})
test('Deduplicate equal commands across policies, keep complete losses',()=>{
  const index=result('rows')
  assert.equal(digest(index),result('summary').hash)
  const distinct=new Set()
  for(const row of index){
    const trace=result(row.id+'-'+row.arm)
    assert.equal(digest(trace),row.hash)
    if(row.arm==='parent')continue
    const file=packed(join(dir,row.arm,row.id+'.json.gz'))
    assert.equal(file.link,trace.link)
    assert.equal(trace.outcome.winner===trace.seat,false)
    distinct.add(file.data.hash)
  }
  assert.equal(index.length,9)
  assert.equal(distinct.size,4)
})
test('After-action growth and elimination evidence stays separate from planning',()=>{
  for(const [id,before,after,xp]of [['7-26',9,80,3],['5-50',22,82,5]]){
    const row=result(id+'-output')
    const hit=row.attacks.filter(t=>t.r===row.start).at(-1)
    assert.equal(hit.after,before)
    assert.equal(row.phases[1].before[hit.defender].chief,after)
    const stream=packed(join(dir,'output',id+'.json.gz')).data.trace
    const actions=stream.slice(hit.offset+1,row.phases[1].offset)
      .filter(([side,_,a])=>side===hit.defender&&a.id===hit.target).map(t=>t[2])
    assert.ok(actions.some(a=>a.kind==='promote'))
    assert.equal(actions.filter(a=>a.kind==='levelHero'&&a.method==='xp').length,xp)
  }
  const q=result('2-52-output')
  assert.equal(q.attacks.at(-1).after,0)
  assert.deepEqual(q.phases[0].before.map(t=>t.n),[24,6,15])
  assert.equal(q.falls.find(t=>t.defender===q.seat).seat,0)
})
