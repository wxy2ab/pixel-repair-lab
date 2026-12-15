import test from 'node:test'
import assert from 'node:assert/strict'
import {M} from '../scripts/mistvale-v134-runtime.mjs'
import {createFFA} from '../scripts/mistvale-free-for-all.mjs'

// Use the actual legal overlay, quotes, fog mask and command resolver. Keep
// the two generated keeps, then deploy just the units needed by each test.
function setup(t,fog='off'){
  const g=createFFA({seed:134,size:3,races:[0,0],fog,townLimits:{actions:1,trade:1}})
  t.after(()=>g.dispose())
  const {s}=g
  s.round=M.mapOf(s).limit-5
  s.gold[0]=65
  s.units=s.units.filter(u=>u.type==='leader')
  const [chief,target]=s.units
  const add=(x,y,type='archer',extra={})=>Object.assign(M.spawn(s,{side:0,type,x,y,z:0}),{ffa:true},extra)
  return {g,s,chief,target,add}
}
const styles=['storm','front']
const same=(p,q)=>M.distance(p,q)===0
const run=(g,style)=>{
  const next=M.v134Siege(g.view(),style)
  return ()=>{
    const v=g.view(),before=structuredClone(v),a=next(v)
    assert.deepEqual(v,before)
    if(a)assert.ok(g.act(a))
    return a
  }
}

test('Two melee units cannot both claim the last open castle hex in one salvo',t=>{
  const {g,s,target,add}=setup(t)
  const line=[add(4,12,'infantry'),add(4,13,'infantry')]
  const slot={x:3,y:12,z:0}
  for(const p of M.neighbors(target.x,target.y))if(!same(p,slot))M.spawn(s,{type:'infantry',side:1,...p})
  for(const u of line)assert.ok(M.moves(s,u.id,true).some(p=>same(p,slot)))
  const v=g.view(),c=M.v7Context(v),lord=c.ranked[0].lord
  const {hits,damage,actors}=M.v134Salvo(c,v,lord)
  assert.equal(hits.length,1)
  const [{u,p,i,dealt}]=hits
  assert.ok(same(p,slot))
  assert.equal(damage,dealt)
  assert.deepEqual([...actors],[u.id])
  assert.ok(g.act({kind:'move',id:u.id,...slot}))
  const view=g.view(),f=M.preview(view,u.id,lord.id,i)
  assert.ok(f)
  assert.equal(dealt,M.expected(f.attacker))
  assert.ok(g.act({kind:'attack',id:u.id,target:lord.id,attack:i}))
})

test('A volley counts a mobile shooter once, skips spent and guarded units, and keeps distinct firing cells',t=>{
  const {g,add}=setup(t)
  const eligible=[add(6,12),add(6,13),add(4,12)]
  add(4,11,'archer',{acted:true})
  add(4,13,'archer',{guard:{x:4,y:13,z:0}})
  const v=g.view(),before=structuredClone(v),c=M.v7Context(v),lord=c.ranked[0].lord
  const {hits,actors,damage}=M.v134Salvo(c,v,lord)
  assert.deepEqual(actors,new Set(eligible.map(t=>t.id)))
  assert.equal(hits.length,actors.size)
  assert.equal(new Set(hits.map(h=>M.villageKey(h.p))).size,hits.length)
  assert.equal(damage,hits.reduce((n,h)=>n+h.dealt,0))
  for(const {u,p,i} of hits){
    assert.ok(same(u,p)||M.moves(v,u.id,true).some(q=>same(p,q)))
    assert.ok(M.inReach(v,p,lord,M.stats(u).attacks[i].reach))
  }
  assert.deepEqual(v,before)
})

for(const style of styles){
  test(style+' uses an available charge, takes a legal firing position and attacks the visible lord',t=>{
    const {g,s,target,add}=setup(t)
    target.hp=2
    s.commands[0].points=3
    add(6,12);add(6,13)
    const act=run(g,style)
    const order=act()
    assert.equal(order.kind,'order')
    assert.equal(order.order,'charge')
    assert.ok(s.commands[0].used)
    const step=act()
    assert.equal(step.kind,'move')
    const shot=act()
    assert.equal(shot.kind,'attack')
    assert.equal(shot.id,step.id)
    assert.equal(shot.target,target.id)
  })

  test(style+' restores the column together with one tailwind and does not reset spent attacks',t=>{
    const {g,s,chief,add}=setup(t)
    s.bag.tailwind=1
    const line=[11,12,13,14].map(y=>add(9,y,'archer',{mp:0}))
    const spent=add(10,12,'archer',{acted:true,mp:0})
    const act=run(g,style)
    assert.deepEqual(act(),{kind:'use',item:'tailwind',id:chief.id})
    assert.ok(!s.bag.tailwind)
    assert.ok(line.every(u=>u.mp===M.stats(u).mp))
    assert.ok(spent.acted)
    assert.equal(spent.mp,0)
    const step=act()
    assert.equal(step.kind,'move')
    assert.ok(line.some(u=>u.id===step.id))
  })

  test(style+' ignores an unseen low-HP lord and respects a one-action town budget',t=>{
    const {g,s,target,add}=setup(t,'all')
    for(let y=10;y<16;y++)add(26,y)
    const v=g.view()
    assert.equal(M.v7Context(v).foes.length,0)
    const normal=M.v134Siege(v,style)(v)
    assert.equal(normal.kind,'economy')
    assert.equal(normal.type,'sanctum')
    target.x=22
    target.hp=1
    s.gold[1]+=1000
    assert.ok(!M.explored(s,target))
    assert.ok(M.v7Context(s).line.some(u=>M.distance(u,target)<=u.mp+M.stats(u).reach))
    assert.deepEqual(M.v134Siege(s,style)(s),normal)
    const act=run(g,style)
    assert.deepEqual(act(),normal)
    assert.equal(M.townCounts(s).actions,1)
    assert.equal(act(),undefined)
  })
}

test('Front can pay for reserves once and leaves earlier controllers untouched',t=>{
  const {g,s,add}=setup(t)
  s.gold[0]=0
  M.ecoStock(s).gem=16
  add(25,11);add(25,12)
  const v=g.view(),before=structuredClone(v)
  const legacy=()=>[M.v131Turn(v).next(v),M.v133Turn(v).next(v)]
  const baseline=legacy()
  const plans=[M.v131Model,M.v133Model]
  const a=M.v134Siege(v,'front')(v)
  assert.equal(a.op,'sell')
  assert.equal(a.type,'gem')
  assert.deepEqual(M.v134Turn(v,{...M.v134Model,force:'front'}).next(v),a)
  assert.deepEqual(M.v134Turn(v,{...M.v134Model,force:'base'}).next(v),baseline[1])
  assert.equal(M.v131Model,plans[0])
  assert.equal(M.v133Model,plans[1])
  assert.deepEqual(legacy(),baseline)
  assert.deepEqual(v,before)
  const act=run(g,'front')
  assert.deepEqual(act(),a)
  assert.ok(s.gold[0]>0)
  assert.equal(M.townCounts(s).trade,1)
  assert.equal(M.townCounts(s).actions,1)
  assert.equal(act(),undefined)
})
