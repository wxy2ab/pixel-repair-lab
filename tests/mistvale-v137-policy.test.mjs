import test from 'node:test'
import assert from 'node:assert/strict'
import {M} from '../scripts/mistvale-v137-runtime.mjs'
import {createFFA} from '../scripts/mistvale-free-for-all.mjs'
import {battle,driver} from '../scripts/arena-mistvale-v137.mjs'
import {panel} from '../scripts/mistvale-v137-panels.mjs'

function board(t){
  const g=createFFA({seed:135,size:3,races:[0,4],fog:'all',limit:56,townLimits:{actions:1,trade:1}})
  t.after(()=>g.dispose())
  return g
}
test('Programs step through each phase once, with an exact expiry',()=>{
  for(const [name,steps] of Object.entries(M.v137Programs)){
    const sequence=steps.flatMap(([n,arm])=>Array(n).fill(arm))
    assert.equal(M.v137Step(name,-1),'base')
    assert.equal(M.v137Duration(name),sequence.length)
    assert.deepEqual(sequence.map((_,i)=>M.v137Step(name,i)),sequence)
    assert.equal(M.v137Step(name,sequence.length),'base')
  }
})

test('One observation per round, pauses without restart, ends and cancels safely',async t=>{
  const g=board(t),memory=M.v137Memory(),events=[]
  const model={...M.v137Model,memory,trace:x=>events.push(x)}
  let calls=0
  t.mock.method(M,'v137Select',()=>++calls===1?'reserveCorps':'base')
  const s=g.view()
  s.round=16
  const copy=structuredClone(s)
  const turn=M.v137Turn(s,model)
  assert.deepEqual(s,copy)
  assert.equal(turn.plan.name,'reserveCorps')
  assert.equal(M.v137Turn(s,model).plan.name,'reserveCorps')
  assert.equal(memory.history.length,1)
  let active=true
  const pending=await M.v137Turn(s,model,true,()=>active)
  active=false
  assert.equal(pending.next(s),null)
  assert.equal(await M.v137Turn(s,model,true,()=>false),null)
  assert.equal(M.v137Turn(s,null),null)
  for(let i=17;i<=36;i++){
    const v=g.view()
    v.round=i
    if(i===18)v.units.find(u=>!u.side&&u.type==='leader').hp=4
    M.v137Turn(v,model)
    assert.equal(turn.next(v),null)
    const last=events.at(-1)
    assert.equal(last.start,i===36?36:16)
    assert.equal(last.pause,i===18)
    assert.equal(last.arm,M.v137Step('reserveCorps',i-16))
  }
  assert.equal(calls,2)
  assert.equal(memory.history.length,7)
  assert.equal(memory.plan,'base')
})

test('No campaign ID, opponent inventory or fog-hidden health enters the value network',t=>{
  const g=board(t),v=g.view()
  const rules=M.stageConfig(v.config,v.chapter),f=M.v136Frame(v)
  const enemies=g.s.units.filter(u=>u.side)
  assert.equal(f.foes,0)
  assert.ok(enemies.length>0)
  for(const u of enemies)u.hp=2
  g.s.gold[1]+=10000
  const after=M.v136Frame(g.view())
  assert.deepEqual(after,f)
  const x=M.v137Features(f,[],rules)
  assert.deepEqual(x,M.v137Features(after,[],{...rules,seed:90011,id:'private'}))
  assert.equal(x.length,M.v137Weights.critic.win.length)
  for(const head of Object.values(M.v137Weights.heads)){
    assert.equal(head.return.length,x.length+2)
    assert.equal(head.loss.length,x.length+2)
  }
  const w=M.v137Weights
  for(const round of [1,7,16,29,41]){
    const select=frame=>M.v137Select({...f,round,...frame},[],rules,w,w.profile)
    assert.equal(select({threats:3}),'base')
    assert.equal(select({lord:12}),'base')
    assert.equal(select({left:1}),'base')
  }
})

test('The company uses actual buildings, pays for hero hires and learns legal troop attacks',t=>{
  const g=board(t),{s}=g
  s.round=16
  s.gold[0]=120
  for(const key of Object.keys(s.eco.stocks[0]))s.eco.stocks[0][key]=20
  const types=new Set(s.units.filter(u=>!u.side&&!u.hero).map(u=>u.type))
  const prior={next:()=>({kind:'end'})}
  const orders=[]
  for(const age of [0,1]){
    assert.equal(s.round,16+age)
    const next=M.v137Execute(g.view(),prior,'reserveCorps',age).next
    for(let n=0;n<20;n++){
      const view=g.view(),before=structuredClone(view),a=next(view)
      assert.deepEqual(view,before)
      if(a.kind==='end'){
        assert.ok(g.act(a))
        assert.ok(g.act({kind:'end'}))
        break
      }
      const gold=s.gold[0]
      if(a.kind==='hireHero')assert.ok(M.economy.has(s,0,'hall'))
      if(a.kind==='bond')assert.ok(types.has(a.type))
      assert.ok(g.act(a))
      if(a.kind==='hireHero')assert.ok(gold>s.gold[0])
      orders.push(a.op??a.kind)
    }
  }
  for(const k of ['build','upgrade','hireHero','bond'])assert.ok(orders.includes(k),orders.join(','))
})

test('Native engine reproduces accelerated order digests including multiway hero actions',async()=>{
  const games=panel('final/final')
  const opts=await driver('final','final')
  for(const n of [2,3,4]){
    const g=games.find(t=>t.config.sides===n&&Object.keys(t.actions).some(k=>k.endsWith('/hireHero')))
    assert.ok(g)
    const {config,i,seat}=g
    const actual=battle({config,i,seat},opts,'v135')
    assert.equal(actual.actionsSHA256,g.actionsSHA256)
    assert.deepEqual(actual.trace,g.trace)
    assert.deepEqual(actual.result,g.result)
  }
})
