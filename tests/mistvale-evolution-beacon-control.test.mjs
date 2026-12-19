// Check only pre-game metadata. Never open the development game records.
import assert from 'node:assert/strict'
import {join} from 'node:path'
import test from 'node:test'
import {digest,read} from '../scripts/mistvale-v13-auto-jobs.mjs'
import {home,indices,setup,run,load,control,match,inspect} from '../scripts/mistvale-evolution-beacon-control.mjs'
import * as previous from '../scripts/mistvale-evolution-compass-control.mjs'

test('固定 Shared 对照，不允许跨批次或超过四个工作线程',async()=>{
  assert.deepEqual(indices,[41,42])
  assert.ok(Object.isFrozen(indices))
  for(const key of [0,40,43,'41',41.5])assert.throws(()=>setup(key,true))
  for(const n of [0,5,1.1])await assert.rejects(run({threads:n,verify:true}))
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
  for(const [type,min,max,n] of [['dev',0,40,36],['search',0,24,36],['river',1,36,192]]){
    for(let i=min;i<=max;i++)assert.equal(sources.get(type+'-'+i)?.n,n)
  }
  assert.equal(plan.excluded,plan.sources.reduce((n,t)=>n+t.n,0))
})
test('参考组的每个独立席位复用同一地形、规则、阵营和对手，核对父计划',async()=>{
  const {manifest,design}=await import('../scripts/mistvale-evolution-beacon-reference.mjs')
  assert.equal(manifest,digest(read(join(home,'manifest.json'))))
  const ref=design(true)
  assert.equal(ref.tasks.length,216)
  assert.equal(new Set(ref.tasks.map(t=>t.file)).size,216)
  assert.equal(new Set(ref.tasks.map(t=>t.key)).size,216)
  assert.equal(ref.plan.manifest,manifest)
  assert.equal(ref.plan.mode,'both')
  for(const t of ref.tasks){
    const {env,job,proof}=ref.get(t)
    assert.equal(t.index,env.index)
    assert.deepEqual([t.j,t.seat,t.i,t.players],[job.j,job.task.seat,job.task.i,job.task.players])
    assert.deepEqual(proof,env.input.load(job.task))
    assert.equal(proof.row.rival,'shared')
    assert.equal(proof.row.seat,t.seat)
  }
  const first=ref.tasks[0]
  for(const diff of [{i:1},{seat:2},{key:'bad'},{file:'other'}])
    assert.throws(()=>ref.get({...first,...diff}))
})

test('集结动作须真实替换原部署，禁止后验篡改、动作跳步或无干预变动',async()=>{
  const {audit,run}=await import('../scripts/mistvale-evolution-beacon-menu.mjs')
  const prior={kind:'move',id:4,x:6,y:7,z:0},action={...prior,x:5}
  const head={kind:'end'},e={round:10,role:'archer',side:2,offset:1}
  const b={hash:'one',trace:[[1,9,head],[0,10,prior]],events:[{...e,stage:'deploy',action:prior}]}
  const d={hash:'two',trace:[[1,9,head],[0,10,action]],events:[{...e,stage:'muster',action}]}
  const m={round:10,role:e.role,side:e.side,zone:{warning:true},prior,action,gain:1.5}
  audit(b,d,[m],0)
  audit(b,structuredClone(b),[],0)
  for(const x of [{gain:1.49},{zone:{warning:false}},{action:{...action,id:2}},
    {side:1},{role:'lord'},{round:11},{prior:action}])
    assert.throws(()=>audit(b,d,[{...m,...x}],0))
  assert.throws(()=>audit(b,d,[m],1))
  assert.throws(()=>audit(b,d,[],0))
  assert.throws(()=>audit(b,{...b,events:[]},[],0))
  assert.throws(()=>audit(b,{...d,trace:[[1,9,action],d.trace[1]]},[m],0))
  assert.throws(()=>audit({...b,events:[]},d,[m],0))
  for(const threads of [0,5,1.1])await assert.rejects(run({threads,verify:true}))
})
