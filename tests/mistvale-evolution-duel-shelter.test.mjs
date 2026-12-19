import test from 'node:test'
import assert from 'node:assert/strict'
import {runInNewContext} from 'node:vm'
import {installKnownForts} from '../scripts/mistvale-evolution-known-forts.mjs'
import {runtime} from '../scripts/mistvale-evolution-runtime.mjs'
import {open} from '../scripts/mistvale-v138-ffa.mjs'
import {shelter} from '../scripts/mistvale-evolution-duel-shelter.mjs'
const M=runtime(),end={kind:'end'}
function fixture(t,config={}){
 const g=open({seed:135,size:3,races:[0,4],...config})
 t.after(()=>g.dispose())
 const s=g.s,lord=s.units.find(u=>!u.side&&u.type==='leader')
 s.units=s.units.filter(u=>u.type==='leader')
 s.round=7
 Object.assign(lord,{x:14,y:7,z:0,hp:28})
 const add=(x,y,type,side=0,extra={})=>Object.assign(M.spawn(s,{x,y,z:0,type,side}),{ffa:true},extra)
 return {g,s,lord,add}
}
const portable=runInNewContext('('+shelter.toString()+')')
const move=(u,x,y)=>({kind:'move',id:u.id,x,y,z:0})
function validate(g,original=end){
  const v=g.view(),saved=g.snapshot(),copy=structuredClone(v),rows=shelter(M,v,original)
  assert.deepEqual(v,copy)
  assert.deepEqual(g.snapshot(),saved)
  assert.deepEqual(structuredClone(portable(M,v,original)),rows)
  assert.ok(rows.length&&rows.length<=8)
  const actions=new Set()
  for(const [j,r] of rows.entries()){
    assert.ok(r.score>0&&Number.isFinite(r.score))
    if(j)assert.ok(rows[j-1].score>=r.score)
    assert.deepEqual(Object.keys(r.features),Object.keys(rows[0].features))
    assert.ok(Object.values(r.features).every(Number.isFinite))
    assert.notDeepEqual(r.action,original)
    assert.ok(!actions.has(JSON.stringify(r.action)))
    actions.add(JSON.stringify(r.action))
    assert.equal(!!r.followup,r.style==='refresh')
    g.restore(saved)
    for(const a of [r.action,r.followup].filter(Boolean)){
      if(a.kind==='move'){
        const v=g.view(),p=M.moves(v,a.id,false).find(t=>!M.distance(t,a))
        assert.ok(p&&p.path.every(q=>M.explored(v,q)))
        const u=v.units.find(t=>t.id===a.id)
        assert.ok(!M.defensePreview(v,u,p)&&!M.wildAt(v,p))
        assert.equal(r.features.cost,p.cost)
      }
      assert.ok(g.act(a))
    }
    const chief=g.s.units.find(t=>!t.side&&t.type==='leader')
    assert.equal(chief.hp,r.features.hp)
    assert.equal(M.evasion(g.s,chief),r.features.evade)
    assert.equal(g.s.round,saved.s.round)
  }
  g.restore(saved)
  return rows
}

test('while ready, retreat and protecting the actual firing ray reduce immediate risk',t=>{
  const {g,add,lord}=fixture(t)
  const guard=add(16,8,'infantry')
  add(14,10,'archer',1)
  const rows=validate(g)
  const screen=rows.find(r=>r.style==='screen')
  assert.deepEqual(screen.action,move(guard,14,8))
  assert.equal(screen.features.screenGain,1)
  assert.ok(screen.features.avoided>0)
  assert.ok(rows.some(r=>r.style==='retreat'&&r.features.shooters===0))
  for(const u of [guard,lord]){
    const proposed=u===guard?move(u,16,9):move(u,14,8)
    const options=validate(g,proposed)
    assert.ok(options.every(o=>o.action.kind==='move'&&o.action.id===u.id))
  }
})

test('exhaustion, recovery, locked gear and supplies are checked by the engine',t=>{
  const {g,s,add,lord}=fixture(t)
  add(14,10,'archer',1)
  s.bag={potion:1,oakbalm:1,elixir:1,hourglass:1,lamellar:1}
  lord.mp=0
  let rows=validate(g)
  assert.ok(rows.some(r=>r.style==='heal'&&r.features.healed===18))
  assert.ok(rows.some(r=>r.style==='gear'&&r.features.hp===28))
  assert.ok(rows.some(r=>r.style==='tonic'))
  assert.ok(rows.some(r=>r.action.item==='elixir'&&r.followup.id===lord.id))
  assert.ok(!rows.some(r=>r.action.item==='hourglass'))
  const chief=g.s.units.find(u=>u.id===lord.id)
  chief.acted=true
  chief.gear='cloak'
  g.s.commands[0].used=true
  rows=validate(g)
  assert.ok(rows.some(r=>r.action.item==='hourglass'&&r.followup.id===lord.id))
  assert.ok(rows.every(r=>!['ward','gear'].includes(r.style)&&r.action.item!=='elixir'))
})

test('a spent lord can still be protected by a front line or group order',t=>{
  const {g,lord,s,add}=fixture(t)
  Object.assign(lord,{acted:true,mp:0})
  s.commands[0].points=3
  add(14,10,'archer',1)
  const guard=add(16,8,'infantry')
  const rows=validate(g)
  assert.ok(rows.some(r=>r.action.id===guard.id&&r.style==='screen'))
  assert.ok(rows.some(r=>r.action.order==='heal'&&r.features.healed===12))
  assert.ok(rows.some(r=>r.action.order==='ward'&&r.features.evadeGain===15))
  assert.ok(rows.every(r=>r.action.kind!=='move'||r.action.id!==lord.id))
})

test('a visible fast unit 21 hexes away triggers the extended movement band without a known enemy bag',t=>{
  const g=open({seed:135,size:3,races:[0,4]})
  t.after(()=>g.dispose())
  const {s}=g
  s.units=s.units.filter(u=>u.type==='leader')
  const scout=M.spawn(s,{x:23,y:13,z:0,side:1,type:'falcon'})
  assert.equal(M.distance(s.units[0],scout),21)
  const ward=validate(g).find(r=>r.style==='ward')
  assert.equal(ward.features.nearest,21)
  assert.equal(ward.features.shooters,0)
  assert.equal(ward.features.standard,0)
  assert.equal(ward.features.burst,1)
})

test('absence of sight still permits nearby protection, without probing a hidden unit or seed',t=>{
  t.after(installKnownForts(M))
  const g=open({seed:135,size:3,races:[0,4],fog:'all'})
  t.after(()=>g.dispose())
  const rows=validate(g)
  assert.ok(rows.every(r=>!r.features.visible))
  assert.ok(rows.some(r=>r.style==='screen'))
  const v=g.view()
  assert.ok(!v.units.some(u=>u.side))
  const denied=()=>assert.fail('private information')
  const u=g.s.units.find(t=>t.side)
  v.units.push({side:u.side,x:u.x,y:u.y,z:0,get hp(){return denied()}})
  for(const k of ['rng','seed'])Object.defineProperty(v,k,{get:denied})
  assert.deepEqual(shelter(M,v,end),rows)
})

test('reject a tempting landing if its path is unknown, defended or a special destination',t=>{
  const {g,add}=fixture(t)
  add(14,10,'archer',1)
  const v=g.view(),best=shelter(M,v,end).find(r=>r.action.kind==='move').action
  const map=M.mapOf(v),layer=map.layers[0]
  const p=M.moves(v,best.id,false).find(t=>!M.distance(t,best))
  assert.ok(p.path.length>1)
  const i=p.path[0].y*layer.w+p.path[0].x
  const fog=['0'.repeat(i)+'1'+'0'.repeat(layer.w*layer.h-i-1)]
  const rejects=rows=>assert.ok(!rows.some(r=>r.action.kind==='move'&&!M.distance(r.action,best)))
  rejects(shelter(M,{...v,fog},end))
  rejects(shelter({...M,defensePreview:(s,u,p)=>!M.distance(p,best)?{damage:1}:null},v,end))
  rejects(shelter({...M,mapOf:()=>({...map,loot:[...map.loot,best]})},v,end))
  rejects(shelter({...M,wildAt:(s,p)=>!M.distance(p,best)},v,end))
})

test('non-front moves and non-turn calls do not trigger route searches',t=>{
  const {g,add}=fixture(t)
  const a=add(14,10,'archer'),v=g.view()
  const engine={...M,moves(){assert.fail('unexpected route lookup')}}
  for(const action of [null,move(a,14,11),{kind:'use'},{kind:'attack'}])
    assert.deepEqual(shelter(engine,v,action),[])
  assert.deepEqual(shelter(engine,{...v,side:1},end),[])
  assert.deepEqual(shelter(engine,{...v,phase:'lost'},end),[])
  assert.deepEqual(shelter(engine,{...v,units:[]},end),[])
})
