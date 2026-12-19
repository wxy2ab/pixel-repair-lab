import test from 'node:test'
import assert from 'node:assert/strict'
import {existsSync} from 'node:fs'
import {join} from 'node:path'
import {digest,read} from '../scripts/mistvale-v13-auto-jobs.mjs'
import {schedule} from '../scripts/mistvale-v13-auto-search.mjs'
import {packed} from '../scripts/mistvale-evolution-jobs.mjs'
import {runtime} from '../scripts/mistvale-evolution-runtime.mjs'
import {root} from '../scripts/mistvale-evolution-relay-fresh-index.mjs'
import {priorities,verdict,plan,replay} from '../scripts/mistvale-evolution-relay-fresh-polish.mjs'

test('Changed play has to beat the incumbent under the original strict order',()=>{
  const parent={win:true,rounds:10,losses:3,actions:618,hash:'old'}
  const seen=new Set(['old','known'])
  const check=delta=>verdict(parent,{...parent,hash:'distinct',...delta},seen)
  assert.deepEqual(check({hash:'known',rounds:9}),{duplicate:true,accepted:false})
  assert.equal(check({win:false,rounds:1}).accepted,false)
  assert.equal(check({rounds:11,losses:0}).accepted,false)
  assert.equal(check({rounds:9,losses:4}).accepted,true)
  assert.equal(check({losses:2,actions:800}).accepted,true)
  assert.equal(check({actions:617}).accepted,true)
  assert.deepEqual(check({}),{duplicate:false,accepted:false})
})

test('First wins lead, duplicate attempts stay eligible and a changed branch retires the parent',()=>{
  const records=[0,1,2,3,4].map(i=>({id:'9-'+i,stage:9,i,wins:[
    ...(i===0?[{hash:'earlier'}]:[]),{link:'l'+i,hash:'h'+i,actions:10-i}]}))
  const round={games:records.map(({id,i})=>({id,index:0,
    history:[{link:'l'+i},...([2,3].includes(i)?[{duplicate:i===2}]:[])]}))}
  const page={records,parent:digest(round)}
  assert.deepEqual(priorities([{page,round}],new Set(['h4'])).map(t=>t.i),[2,1,0])
  round.games.pop()
  assert.throws(()=>priorities([{page,round}],new Set()))
})

test('Pinned queue remains independent of later confirmations',
  {skip:!existsSync(join(root,'latest.json'))},()=>{
    const {spec}=plan()
    assert.equal(spec.split,'search')
    assert.equal(new Set(spec.tasks.map(t=>t.parent)).size,232)
    assert.ok(spec.tasks.every((t,j)=>t.stage>=9&&t.stage<=53&&t.first===(j<58)))
    assert.equal(spec.tasks[0].id,'24-13')
    assert.ok(!spec.tasks.some(t=>t.id==='9-35'))
    for(const id of ['14-103','17-71','20-22','35-22','37-46','40-97'])
      assert.ok(spec.tasks.some(t=>t.id===id))
  })

const fixture=join(root,'polish','d85fc4f6f258267d8900978bc1413c9d50992ff09aba3a10b037686f0c063597',
  '43-118','try-0.json.gz')
test('A full command replay includes the native takeover after a lord falls',
  {skip:!existsSync(fixture)},()=>{
    const {data,job,link}=packed(fixture)
    assert.equal(link,digest([job,data]))
    const cfg=read(join(root,'../../river/config.json'))
    const row={...schedule(cfg,43+8192,'search')[118],terrain:data.terrain}
    assert.deepEqual(data.result.remnantTurns,[1,0])
    assert.equal(replay(runtime(),{row},data,data.combat).hash,data.hash)
    data.trace[0][0]++
    assert.throws(()=>replay(runtime(),{row},data,data.combat))
  })
