import test from 'node:test'
import assert from 'node:assert/strict'
import {join} from 'node:path'
import {read,digest} from '../scripts/mistvale-v13-auto-jobs.mjs'
import {home,panel,indices} from '../scripts/mistvale-evolution-beacon-retest-maps.mjs'
import {design,manifest,pivot,sample,run,totals} from '../scripts/mistvale-evolution-beacon-retest.mjs'

test('冻结开发图全席轮换，排重覆盖 41–42、预留搜索和主训练',async()=>{
  const plan=read(join(home,'manifest.json')),db=design()
  assert.equal(digest(plan),manifest)
  assert.deepEqual(indices,[43,44,45,46])
  assert.equal(db.tasks.length,432)
  assert.equal(new Set(plan.maps.map(t=>t.seed)).size,144)
  for(const i of [42,47,'43'])assert.throws(()=>panel(i))
  await assert.rejects(run({threads:3,verify:true}))
  const groups=new Set(plan.sources.map(t=>t.group))
  for(const [kind,lo,hi] of [['dev',0,42],['search',0,32],['river',1,40]])
    for(let i=lo;i<=hi;i++)assert.ok(groups.has(kind+'-'+i))
  const rows=[]
  for(const index of indices)for(const n of [2,3,4]){
    const tasks=db.tasks.filter(t=>t.index===index&&t.players===n)
    const maps=Map.groupBy(tasks,t=>t.i)
    assert.equal(maps.size,12)
    const fog=[],victory=[]
    for(const seats of maps.values()){
      assert.deepEqual(seats.map(t=>t.seat),Array.from({length:n},(_,i)=>i))
      const {row}=db.proof(seats[0])
      fog.push(row.config.fog)
      victory.push(row.config.victory)
      assert.ok(row.config.seed>=0x80000000&&row.config.seed<0xc0000000)
      assert.deepEqual([row.split,row.rival],['dev','shared'])
      for(const t of seats){
        const no={win:false,timeout:true,hash:'same'}
        rows.push({...t,rule:row.config.victory,results:{staged:no,beacon:no}})
      }
    }
    for(const f of ['off','partial','all'])assert.equal(fog.filter(t=>t===f).length,4)
    assert.equal(victory.filter(t=>t==='leaders').length,6)
  }
  const result=totals('synthetic',rows)
  assert.equal(result.all.byPlayers[4].maps,48)
  assert.equal(result.all.all.pairs.beaconVsStaged.net,0)
})
test('接受须有同一单位同位置前缀，未触发和拒绝均须整局一致',()=>{
  const a={kind:'move',id:5,x:11,y:7},b={...a,x:12}
  const e={offset:1,stage:'deploy',round:8,side:1,action:a}
  const base={events:[e],trace:[[0,7,{kind:'end'}],[1,8,a]],terrain:'same',combat:9}
  const after={...base,events:[{...e,stage:'muster',action:b}],trace:[base.trace[0],[1,8,b]]}
  const allow={rule:{head:1,groups:{2:0},cut:.5}}
  const decision={x:{players:2},round:8,prior:a,action:b,accepted:true}
  assert.equal(pivot(allow,1,base,after,decision).offset,1)
  assert.equal(pivot(allow,1,base,base,null),null)
  assert.throws(()=>pivot(allow,1,base,after,null))
  assert.throws(()=>pivot(allow,1,base,{...after,combat:19},decision))
  assert.throws(()=>pivot(allow,1,base,after,{...decision,accepted:false}))
  assert.throws(()=>pivot(allow,1,base,{...after,trace:[[0,6,a],[1,8,b]]},decision))
})
test('原生双臂复验覆盖拒绝、授权、军令修复和每批每人数空白样本',()=>{
  const t={index:43,players:2,results:{staged:{hash:'a'},beacon:{hash:'a'}}}
  const rows=[t,t,{...t,players:3},{...t,index:44},{...t,decision:{accepted:false}},
    {...t,decision:{accepted:true}},{...t,repairs:1}]
  assert.deepEqual(sample(rows),[true,false,true,true,true,true,true])
  assert.throws(()=>sample([{...t,results:{staged:1,beacon:2}}]))
})
