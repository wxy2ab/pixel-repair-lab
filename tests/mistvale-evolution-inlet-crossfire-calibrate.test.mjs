import test from 'node:test'
import assert from 'node:assert/strict'
import {fit,walk,predict} from '../scripts/mistvale-evolution-inlet-crossfire-calibrate.mjs'

test('paired outcomes from a map cannot change any forecast on that map',()=>{
  const unit=(i,dead)=>({i,seat:1,opening:0,one:.1,two:1,three:1,static:0,
    actual:{dead,complete:true,attackers:dead?[2,3]:[]}})
  const sample=dead=>walk([unit(1,dead),unit(1,dead),unit(2,false)])
  const good=sample(false),bad=sample(true)
  assert.deepEqual(good.maps[0],bad.maps[0])
  assert.deepEqual(good.rows.slice(0,2).map(t=>t.blend),bad.rows.slice(0,2).map(t=>t.blend))
  assert.deepEqual(good.rows.slice(0,2).map(t=>t.frequency),bad.rows.slice(0,2).map(t=>t.frequency))
  assert.equal(bad.maps[1].model.weight,2/3)
  assert.equal(good.maps[1].model.weight,0)
  assert.throws(()=>walk([unit(2,true),unit(1,true)]))
})
test('prediction cannot read labels, and incomplete intervals never enter fitting',()=>{
  const sample={i:1,static:.3,opening:0,one:0,two:1,three:1,
    get actual(){throw Error('future')}}
  assert.deepEqual(predict(fit([]),sample),{old:.3,frequency:.5,blend:.3})
  const rows=walk([{i:1,actual:{complete:false}}, {i:2,actual:{complete:false}}])
  assert.deepEqual(rows.rows,[])
  assert.deepEqual(rows.maps[1].model,fit([]))
})
