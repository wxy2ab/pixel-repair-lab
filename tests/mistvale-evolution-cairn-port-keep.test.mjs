import {test} from 'node:test'
import assert from 'node:assert/strict'
import {Script} from 'node:vm'
import {keepKernel,choose} from '../scripts/mistvale-evolution-cairn-port-keep.mjs'
import {training,standalone} from '../scripts/mistvale-evolution-cairn-port-core.mjs'

test('keep bundles #63 protection, checked base and no offensive Sally route',()=>{
  const body=keepKernel()
  const {weights,source}=training('base+keep')
  assert.equal(source.last,63)
  assert.equal(source.split,'search')
  assert.equal(weights.attack,'base')
  assert.match(body,/responses\.keep/)
  assert.match(body,/function warning\(/)
  assert.match(body,/function inspire\(/)
  assert.doesNotMatch(body,/\b(raider|sally|makeSally|skyhornRoute)\b/)
  const js=standalone(weights,body)
  const api=new Script(js+'\n;MistvaleCairn').runInNewContext({},
    {contextCodeGeneration:{strings:false,wasm:false}})
  assert.equal(typeof api.driver,'function')
})

test('choose targets both rally and screen on the same seat without accessing results',()=>{
  const groups=[[2,'off'],[4,'partial'],[3,'partial'],[2,'all'],[4,'off'],[3,'all']]
  const rows=groups.flatMap(([players,fog],i)=>[
    {rally:1},{screen:1},{screen:1,rally:1},{screen:7,rally:3}
  ].map((counts,seat)=>({players,fog,index:64+i,seat,counts,
    get results(){throw Error('Read hidden outcome')}
  })))
  const {active,seats,selected}=choose(rows)
  assert.equal(active,12)
  assert.equal(seats,24)
  assert.deepEqual(selected.map(t=>t.seat),[2,2,2,2,2,2])
  assert.throws(()=>choose(rows.filter(t=>t.index!==67)),/batch 67/)
})
