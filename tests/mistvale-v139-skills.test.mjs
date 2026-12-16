import test from 'node:test'
import assert from 'node:assert/strict'
import {M} from '../scripts/mistvale-v138-runtime.mjs'
import {createFFA} from '../scripts/mistvale-free-for-all.mjs'
await import('../games/mistvale/v139-skills.js')

function board(t,caster,actor='archer',fog='off'){
  const g=createFFA({seed:135,size:3,races:[0,4],fog,townLimits:{actions:1,trade:1}})
  t.after(()=>g.dispose())
  const {s}=g
  s.round=17
  s.units=s.units.filter(u=>u.type==='leader')
  const chief=s.units.find(u=>!u.side)
  const add=(x,y,type,side=0)=>Object.assign(M.spawn(s,{x,y,z:0,side,type}),{ffa:true,mp:0})
  const u=caster==='leader'?Object.assign(chief,{x:12,y:10}):add(12,10,caster)
  const b=add(13,10,actor),v=add(14,10,'tidelance',1)
  const plans=()=>{
    const live=g.view(),c=M.v7Context(M.v4Visible(live)),before=structuredClone(live)
    const a=M.v139Skills(live,c)
    assert.deepEqual(live,before)
    assert.ok(a.length<=4)
    for(const p of a){
      assert.equal(p.target,v.id)
      assert.equal(new Set(p.actors).size,2)
      const copy=structuredClone(live)
      for(const o of p.actions)assert.ok(M.act(copy,o),JSON.stringify(o))
    }
    return a.filter(p=>p.actors[0]===u.id)
  }
  return {g,s,u,b,v,plans}
}

test('Rally includes the opportunity cost of a direct attack and exact retaliation odds',t=>{
  const {g,s,u,b,v,plans}=board(t,'leader')
  const p=plans().find(o=>o.kind==='buff')
  assert.equal(p.actions[0].skill,'rally')
  assert.ok(p.cost>0)
  assert.equal(p.gain,p.value-p.baseline-p.cost)
  const sp=M.skillPoints(u)
  g.act(p.actions[0])
  assert.equal(M.skillPoints(u),sp-p.sp)
  const f=M.preview(s,b.id,v.id,p.actions[1].attack)
  assert.equal(p.damage,M.exchangeOdds(b,v,f).dealt)
})

test('A mark reduces enemy avoidance and cannot stack with a live mark',t=>{
  const {s,u,b,v,plans}=board(t,'archer','infantry')
  const p=plans().find(o=>o.kind==='debuff')
  assert.equal(p.actions[0].target,v.id)
  assert.ok(p.value>p.baseline)
  v.effects=[{until:s.round+1,source:u.id,skill:'mark'}]
  assert.deepEqual(plans(),[])
  v.effects[0].until=s.round-1
  assert.ok(plans().length)
  b.acted=true
  assert.deepEqual(plans(),[])
})

test('Healing is capped by missing HP and requires an available action and enough SP',t=>{
  const {u,b,plans}=board(t,'priest')
  assert.deepEqual(plans(),[])
  b.hp-=8
  const p=plans().find(o=>o.kind==='heal')
  assert.equal(p.healing,8)
  u.sp=0
  assert.deepEqual(plans(),[])
  u.sp=6
  u.acted=true
  assert.deepEqual(plans(),[])
})

test('A buff can precede movement into firing range',t=>{
  const {b,v,plans}=board(t,'leader')
  b.mp=M.stats(b).mp
  v.x=18
  const p=plans()[0]
  assert.deepEqual(p.actions.map(o=>o.kind),['skill','move','attack'])
  assert.equal(p.actions[1].id,b.id)
})

test('The caster can move into healing range of a stationary firing line',t=>{
  const {u,b,plans}=board(t,'priest')
  u.x=9
  u.mp=M.stats(u).mp
  b.hp-=11
  const p=plans()[0]
  assert.deepEqual(p.actions.map(o=>o.kind),['move','skill','attack'])
  assert.equal(p.actions[0].id,u.id)
  assert.equal(p.healing,11)
})

test('An existing aura counts once in both the baseline and the supported attack',t=>{
  const {g,s,u,b,v,plans}=board(t,'leader')
  u.branch=1
  assert.ok(M.auraOf(u))
  const p=plans()[0]
  const forecast=()=>M.exchangeOdds(b,v,M.preview(s,b.id,v.id,p.actions.at(-1).attack))
  const before=forecast()
  assert.equal(p.baseline,before.dealt-before.taken)
  g.act(p.actions[0])
  assert.equal(p.damage,forecast().dealt)
})

test('A true-damage skill still pays its miss chance after Rally',t=>{
  const {g,s,b,v,plans}=board(t,'leader','infantry')
  b.learned=['soulshard']
  v.x=16
  const p=plans()[0]
  assert.equal(p.actions[1].skill,'soulshard')
  g.act(p.actions[0])
  const f=M.skillPreview(s,b.id,'soulshard',v.id)
  assert.equal(p.damage,f.expected)
  assert.ok(p.damage<f.damage)
})

test('The planner ignores hidden contacts',t=>{
  const {s,v,plans}=board(t,'leader','archer','all')
  assert.ok(!M.explored(s,v))
  assert.deepEqual(plans(),[])
})
