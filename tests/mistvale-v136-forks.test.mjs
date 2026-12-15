import test from 'node:test'
import assert from 'node:assert/strict'
import {createHash} from 'node:crypto'
import {read} from '../scripts/arena-mistvale-v136.mjs'
import {createFFA as original} from '../scripts/mistvale-free-for-all.mjs'
import {createFFA,remnant} from '../scripts/mistvale-v136-forks.mjs'
import {M} from '../scripts/mistvale-v135-runtime.mjs'

const end={kind:'end'}
const lord=(s,side)=>s.units.find(u=>u.type==='leader'&&u.side===side)
function open(t,config,factory=createFFA){
  const g=factory(config)
  t.after(()=>g.dispose())
  return g
}

test('Checkpoints are independent, reusable and bound to one live match',t=>{
  const config={seed:8823,races:[3,2,0,5],fog:'all',townLimits:{actions:1,trade:1},limit:3}
  const g=open(t,config),{s,remnantTurns}=g
  const other=open(t,config)
  const point=g.snapshot(),copy=structuredClone(point)
  assert.throws(()=>other.restore(point),/checkpoint/)
  for(let j=0;j<4;j++){
    s.bag.potion=j+1
    s.hired=['nemi']
    g.act({kind:'economy',op:'build',type:'mill'})
    g.act(end)
  }
  const mid=g.snapshot()
  assert.deepEqual(point,copy)
  while(s.phase==='playing')g.act(end)
  assert.equal(g.result().reason,'timeout')
  g.restore(point)
  assert.equal(g.s,s)
  assert.equal(g.remnantTurns,remnantTurns)
  assert.deepEqual(g.snapshot(),copy)
  assert.deepEqual(s.bag,{})
  g.restore(structuredClone(mid))
  for(let j=0;j<4;j++){
    assert.deepEqual(s.bag,{potion:j+1})
    assert.deepEqual(s.hired,['nemi'])
    assert.deepEqual(g.view().gold.slice(1),[0,0,0])
    s.bag.potion=20
    g.act(end)
  }
  g.restore(mid)
  assert.equal(s.bag.potion,1)
  g.restore(point)
  assert.deepEqual(g.snapshot(),copy)
  g.dispose()
  assert.throws(()=>g.restore(point),/checkpoint/)
})

test('Counterfactual combat leaves no extra equipment, vision, or lordless turn in a rival vault',t=>{
  const cfg={seed:44,sides:3,fog:'all',victory:'eliminate'}
  const g=open(t,cfg),legacy=open(t,cfg,original)
  assert.equal(legacy.snapshot,undefined)
  assert.notEqual(legacy.s.ffaId,g.s.ffaId)
  for(const x of [legacy,g]){
    const {s}=x
    Object.assign(lord(s,1),M.recruitCells(s)[0],{hp:1,gear:'boots'})
    s.rng=3
  }
  const a=lord(g.s,0),b=lord(g.s,1)
  const order={kind:'attack',id:a.id,target:b.id,attack:0}
  const first=g.snapshot()
  const fight=x=>{
    const events=x.act(order)
    assert.ok(events.some(e=>e.kind==='death'&&e.id===b.id))
    x.act(end)
    assert.deepEqual(x.s.bag,{boots:1})
    assert.ok(x.view().units.some(u=>u.id===a.id))
    x.remnantTurns[1]++
    const driver=remnant()
    assert.equal(driver.plan.name,'remnant')
    return {events,result:x.result(),next:driver.next(x.view())}
  }
  const expected=fight(legacy)
  assert.deepEqual(fight(g),expected)
  const after=g.snapshot()
  g.restore(first)
  g.act(end)
  assert.deepEqual(g.s.bag,{})
  assert.equal(lord(g.s,0).gear,'boots')
  assert.equal(g.remnantTurns[1],0)
  assert.equal(g.result().losses[1],0)
  g.restore(first)
  assert.deepEqual(fight(g),expected)
  assert.deepEqual(g.snapshot(),after)
})

test('Restoring before the winning blow reinstates the rival and the combat draw',t=>{
  const g=open(t,{seed:44,sides:2})
  const {s}=g,a=lord(s,0),b=lord(s,1)
  Object.assign(b,M.recruitCells(s)[0],{hp:1})
  s.rng=3
  const point=g.snapshot(),order={kind:'attack',id:a.id,target:b.id,attack:0}
  const events=g.act(order),finished=g.snapshot()
  assert.equal(g.winner,0)
  g.restore(point)
  assert.equal(g.winner,null)
  assert.deepEqual(g.result().outAt,[null,null])
  assert.deepEqual(g.act(order),events)
  assert.deepEqual(g.snapshot(),finished)
  g.restore(point)
  g.act(end)
  g.restore(finished)
  assert.equal(g.winner,0)
  assert.equal(g.act(end),null)
})

test('Two alternative moves under full fog still reproduce the archived V13.5 four-way action hash',t=>{
  const ref=read('../q-v135/fresh/final').find(r=>r.config.seed===1493237077&&r.seat===1)
  assert.equal(ref.config.fog,'all')
  assert.equal(ref.config.sides,4)
  const g=open(t,ref.config),hash=createHash('sha256')
  let branched=false
  while(g.s.phase==='playing'){
    const j=g.side,v=g.view()
    if(j===ref.seat&&v.round===2){
      const point=g.snapshot()
      const u=v.units.find(u=>!u.side&&u.type!=='leader'&&M.moves(v,u.id,true).length>=2)
      const options=M.moves(v,u.id,true).slice(0,2)
      assert.notEqual(M.villageKey(options[0]),M.villageKey(options[1]))
      for(const {x,y,z} of options){
        g.act({kind:'move',id:u.id,x,y,z:z??0})
        g.act(end)
        g.restore(point)
        assert.deepEqual(g.view(),v)
      }
      branched=true
    }
    const driver=j===ref.seat?M.v135Turn(g.view()):M.v131Turn(g.view())
    for(let n=0;;n++){
      assert.ok(n<512)
      const order=driver.next(g.view())
      hash.update(JSON.stringify([j,g.s.round,order])+'\n')
      g.act(order)
      if(g.s.phase!=='playing'||g.side!==j||order.kind==='end')break
    }
  }
  assert.ok(branched)
  assert.equal(hash.digest('hex'),ref.actionsSHA256)
  assert.deepEqual(g.result(),ref.result)
})
