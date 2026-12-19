// Check only pre-game metadata. Never open the development game records.
import assert from 'node:assert/strict'
import {join} from 'node:path'
import test from 'node:test'
import {digest,read} from '../scripts/mistvale-v13-auto-jobs.mjs'
import {home,indices,setup,run,load,control,match,inspect} from '../scripts/mistvale-evolution-circuit-control.mjs'
import * as previous from '../scripts/mistvale-evolution-council-control.mjs'

test('固定 Shared 对照，不允许跨批次或超过三个工作线程',async()=>{
  assert.deepEqual(indices,[37,38])
  assert.ok(Object.isFrozen(indices))
  for(const key of [0,36,39,'37',37.5])assert.throws(()=>setup(key,true))
  for(const n of [0,4,1.1])await assert.rejects(run({threads:n,verify:true}))
  assert.equal(control,previous.control)
  assert.equal(load,previous.load)
  assert.equal(match,previous.match)
  assert.equal(inspect,previous.inspect)
})
test('72 张地形各自独立，216 席按人数轮换，同图只生成一份共享轨迹',()=>{
  const plan=read(join(home,'manifest.json'))
  const prior=read(join(previous.home,'manifest.json'))
  assert.equal(plan.parent,digest(prior))
  assert.equal(plan.maps.length,72)
  assert.equal(new Set(plan.maps.map(t=>t.seed)).size,72)
  assert.equal(new Set(plan.maps.map(t=>t.terrain)).size,72)
  assert.equal(new Set(plan.maps.map(t=>t.i)).size,72)
  assert.ok(plan.maps.every(t=>!prior.maps.some(p=>p.seed===t.seed||p.terrain===t.terrain)))
  for(const [j,index] of indices.entries()){
    const env=setup(index,true),jobs=Map.groupBy(env.jobs,t=>t.task.i)
    assert.equal(plan.keys[j],env.key)
    assert.deepEqual(read(join(env.folder,'plan.json')),env.config)
    assert.equal(env.config.split,'dev')
    assert.equal(env.config.stream,0)
    assert.equal(digest(env.weights.policy),env.config.control)
    assert.equal(env.config.opponent,env.config.control)
    assert.equal(env.maps.length,36)
    assert.equal(env.jobs.length,108)
    for(const n of [2,3,4])assert.equal(env.maps.filter(t=>t.task.players===n).length,12)
    for(const row of plan.maps.filter(t=>t.index===index)){
      const list=jobs.get(row.i)
      assert.equal(new Set(list.map(t=>t.key)).size,1)
      assert.equal(new Set(list.map(t=>t.file)).size,1)
      assert.deepEqual(list.map(t=>t.task.seat),Array.from({length:list[0].task.players},(_,k)=>k))
      for(const {task} of list){
        const {row:r}=env.input.load(task)
        assert.equal(r.rival,'shared')
        assert.equal(r.seat,task.seat)
        assert.equal(r.terrain,row.terrain)
        assert.equal(r.config.seed,row.seed)
        assert.ok(row.seed>=0x80000000&&row.seed<0xc0000000)
      }
    }
  }
})
test('历史排除清单逐项一致，同时覆盖预留的训练图和主训练日程',()=>{
  const plan=read(join(home,'manifest.json'))
  const prior=read(join(previous.home,'manifest.json'))
  const sources=new Map(plan.sources.map(t=>[t.group,t]))
  assert.equal(sources.size,plan.sources.length)
  for(const t of prior.sources)assert.deepEqual(sources.get(t.group),t)
  for(const [type,min,max,n] of [['dev',0,36,36],['search',0,16,36],['river',1,30,192]]){
    for(let i=min;i<=max;i++)assert.equal(sources.get(type+'-'+i)?.n,n)
  }
  assert.equal(plan.excluded,plan.sources.reduce((n,t)=>n+t.n,0))
})
