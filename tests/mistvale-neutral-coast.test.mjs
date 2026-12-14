import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'

const root=new URL('../games/mistvale/',import.meta.url)
for(const [,file] of readFileSync(new URL('index.html',root),'utf8').matchAll(/script src="([\w-]+\.js)"/g)){
  if(file==='fog-ui.js')break
  await import(new URL(file,root))
}
const M=globalThis.MV
const dawn=n=>M.startClassic(n-1,1,2026)
const tide=n=>M.startTide(n-1,1,2026)
const unit=(s,id)=>s.units.find(u=>u.id===id)
const place=(s,id,x,y)=>Object.assign(unit(s,id),{x,y})
const clone=s=>JSON.parse(JSON.stringify(s))
function act(s,action){
  const events=M.act(s,action)
  assert.ok(events,'Illegal '+JSON.stringify(action))
  assert.ok(M.valid(clone(s)),'Invalid save after '+JSON.stringify(action))
  return events
}
const move=(s,id,x,y)=>act(s,{kind:'move',id,x,y})
const end=s=>act(s,{kind:'end'})
const pass=s=>{end(s);return end(s)}
const equip=(s,id,item)=>act(s,{kind:'equip',id,item})
const invest=(s,type)=>act(s,{kind:'economy',op:type==='citadel'?'capital':'build',type})
function recruit(s,id){
  const post=M.pactGuard(s)
  const events=act(s,{kind:'encounter',den:s.pact.den,id})
  assert.ok(events.some(e=>e.kind==='bound'&&e.ally===s.pact.ally))
  assert.equal(M.pactGuard(s),undefined)
  assert.equal(M.pactUnit(s).type,post.type)
  return s.pact.ally
}

test('72 chapters × three difficulties · same post and mission after load, no retroactive contract in old saves',()=>{
  const plans=new Set(),clans=new Set()
  for(const book of ['dawn','tide','grove','forge','sky','dusk'])for(let i=0;i<12;i++){
    const start=book==='dawn'?M.startClassic:book==='tide'?M.startTide:M.startBook.bind(null,book)
    for(const d of [0,1,2]){
      const s=start(i,d,2026+d),plan=M.pactPlan(s)
      assert.ok(M.valid(clone(s)),book+(i+1)+' / '+d)
      if(!plan){assert.equal(s.pact,undefined);continue}
      assert.ok(s.pact,book+(i+1))
      const info=M.pactInfo(s)
      assert.deepEqual(M.pactInfo(clone(s)),info)
      assert.equal(info.unit.type,plan.type)
      assert.equal(info.phase,'waiting')
      assert.equal(M.distance(info.unit,M.pactPost(s)),0)
      for(const pair of [info.title,info.task,info.reward,info.status])assert.ok(pair.zh&&pair.en)
      plans.add(plan.title.zh)
      clans.add(M.neutralClans.find(c=>c.types.includes(info.type)).id)
      delete s.pact
      assert.ok(M.valid(s))
      assert.equal(M.pactInfo(s),undefined)
    }
  }
  assert.equal(plans.size,Object.keys(M.pactPlans).length)
  assert.equal(clans.size,9)
})

test('free deployment cannot transfer a pact to an unrelated guard, forged records fail validation',()=>{
  const s=dawn(2)
  for(const patch of [{den:0},{ally:2},{progress:-1},{used:0.5},{arbitrary:1}]){
    const fake=clone(s)
    Object.assign(fake.pact,patch)
    assert.equal(M.valid(fake),false)
  }
  const [original]=s.wards
  const other=M.guardTargets(s).find(p=>p.kind==='village'&&M.distance(p,original))
  const extra={...M.defaultWard(s,other),type:original.type}
  assert.ok(M.setWards(s,[extra,original]))
  assert.equal(s.pact.den,2)
  assert.ok(M.setWards(s,[extra]))
  assert.equal(M.pactInfo(s),undefined)
  assert.ok(M.valid(s))
  assert.equal(M.pactPlan({config:{},chapter:1}),undefined)
  assert.equal(M.pactPlan({atlas:2,chapter:1}),undefined)
})

test('Dawn II · a second archer on the hill marks the bridge for the first, but not after provoking the post',()=>{
  const s=dawn(2)
  place(s,8,4,6)
  const shot=()=>M.preview(s,4,8,0).attacker
  const before=shot()
  move(s,6,8,3)
  assert.ok(shot().damage>before.damage)
  assert.equal(shot().aim-before.aim,12)
  assert.ok(M.pactInfo(s).status.zh.includes('已标定'))
  act(s,{kind:'encounter',id:6,den:s.pact.den,decline:true})
  assert.equal(s.wild[s.pact.den].phase,'angry')
  assert.equal(shot().damage,before.damage)
})

test('Dawn III · a miner can bait the lizard, an archer passing through cannot',()=>{
  const s=dawn(3)
  move(s,4,8,10)
  pass(s)
  move(s,4,10,10)
  const marked=M.orderedTarget(s,s.pact.den),post=M.pactGuard(s)
  assert.equal(marked.id,10)
  const other=clone(s)
  place(other,4,8,10)
  place(other,3,10,10)
  assert.equal(M.orderedTarget(other,other.pact.den),undefined)
  assert.ok(!end(other).some(e=>e.id===post.id))
  const hits=end(s).filter(e=>e.kind==='strike'&&e.id===post.id)
  assert.ok(hits.length&&hits.every(e=>e.target===marked.id))
  assert.ok(marked.hp<unit(other,marked.id).hp)
})

test('Dawn VI · the recruited boar covers one shortage, never a second or an incomplete city',()=>{
  const s=dawn(6)
  s.gold[0]=400
  const stock=M.ecoStock(s,0)
  for(const k in stock)stock[k]=80
  for(const name of ['mill','quarry','forge','citadel','citadel','market','academy','citadel'])invest(s,name)
  place(s,6,14,8)
  const boar=recruit(s,6)
  move(s,2,7,6)
  move(s,2,10,3)
  pass(s)
  place(s,boar,10,12)
  move(s,boar,10,13)
  assert.equal(s.firing,0)
  stock.metal=stock.stone=0
  pass(s)
  assert.equal(s.pact.used,1)
  assert.equal(s.firing,1)
  stock.metal=stock.stone=0
  pass(s)
  assert.equal(s.firing,0)
})

test('Dawn VII · collecting a fragment and carrying the prism eliminates exactly one bell press',()=>{
  const s=dawn(7)
  move(s,4,6,7)
  equip(s,4,'prism')
  move(s,2,7,4)
  pass(s)
  const without=clone(s)
  move(without,4,9,7)
  assert.deepEqual(M.ringPlan(without.bells),[1,2,3])
  move(s,2,8,3)
  move(s,4,9,7)
  assert.deepEqual(M.ringPlan(s.bells),[1,3])
  assert.equal(s.pact.used,1)
  assert.equal(unit(s,4).mp,0)
  assert.ok(s.units.find(u=>u.side&&u.x===13&&u.y===7))
})

test('Dawn VII · against the same enemy AI the reed signal saves turns without a preset army or altered terrain',t=>{
  function replay(withSignal){
    const s=dawn(7)
    if(!withSignal)delete s.pact
    move(s,4,6,7)
    equip(s,4,'prism')
    move(s,2,7,4)
    end(s)
    for(let i=0;i<100&&s.side;i++)act(s,M.ai(s))
    move(s,2,8,3)
    move(s,4,9,7)
    if(withSignal)assert.equal(s.pact.used,1)
    for(let i=0;i<900&&s.phase==='playing';i++){
      act(s,M.ai(s,s.side?undefined:{style:'balanced',focus:0,heroMode:'full'}))
    }
    assert.equal(s.phase,'won')
    assert.equal(s.bells,31)
    return s.round
  }
  const original=replay(false),signal=replay(true)
  t.diagnostic('Standard seed 2026 · original '+original+' rounds, signal '+signal+' rounds')
  assert.ok(signal<original)
})

test('Dawn X · the underground caster needs one real winch and does not seize the second',()=>{
  const s=dawn(10)
  place(s,11,11,7)
  assert.equal(M.supplyArmor(s),40)
  move(s,1,14,10)
  assert.equal(M.supplyArmor(s),0)
  assert.equal(M.landmarkDone(s,1),false)
  move(s,11,12,7)
  assert.equal(M.supplyArmor(s),20)
})

test('Dawn XI · splitting the detachment brings a late west flag up to full fuel before the deadline',()=>{
  const s=dawn(11)
  move(s,2,4,12)
  move(s,4,11,9)
  pass(s)
  const without=clone(s)
  move(s,2,3,11)
  for(const state of [s,without]){
    move(state,4,8,9)
    pass(state)
    pass(state)
  }
  assert.equal(s.signals,1)
  assert.equal(without.signals,0)
})

test('Tide II · low tide contact can free the third watch only once, never under enemy occupation',()=>{
  const s=tide(2)
  move(s,4,14,10)
  move(s,3,4,6)
  move(s,6,14,7)
  pass(s)
  move(s,6,14,6)
  move(s,4,15,10)
  pass(s)
  assert.equal(s.tide.locks,0)
  pass(s)
  assert.equal(s.pact.progress,4)
  const enemy=clone(s)
  end(enemy)
  place(enemy,8,8,8)
  move(enemy,8,9,8)
  end(enemy)
  assert.equal(enemy.tide.locks,0)
  pass(s)
  assert.equal(s.tide.locks,1)
  assert.equal(s.pact.used,1)
  pass(s)
  pass(s)
  assert.equal(s.tide.locks,1)
})

test('Tide IV · a nearby finishing blow sabotages ships without awarding our own objective',()=>{
  const s=tide(4)
  pass(s)
  pass(s)
  const rival=s.tide.ships[1]
  assert.ok(rival>=3)
  place(s,5,17,9)
  M.revealFog(s,unit(s,5),[])
  unit(s,12).hp=1
  act(s,{kind:'attack',id:5,target:12})
  assert.deepEqual(s.tide.ships,[0,rival-3])
  assert.equal(s.pact.used,3)
})

test('Tide VIII · the cloaked escort can give a different bell carrier a full retreat on pickup',()=>{
  const s=tide(8)
  place(s,10,12,7)
  place(s,17,11,4)
  place(s,3,11,8)
  move(s,3,12,8)
  place(s,11,13,8)
  move(s,11,13,7)
  place(s,12,9,4)
  const without=clone(s)
  equip(s,11,'cloak')
  for(const state of [s,without]){
    move(state,12,10,4)
    assert.equal(state.tide.carrier,12)
  }
  assert.equal(unit(s,12).mp,M.stats(unit(s,12)).mp)
  assert.ok(unit(s,12).mp>unit(without,12).mp)
})

test('Tide IX · a turtle pontoon needs both flags, spends real metal, and grants one off-tide departure',()=>{
  const s=tide(9)
  s.gold[0]=200
  const stock=M.ecoStock(s,0)
  for(const k in stock)stock[k]=40
  invest(s,'mill')
  invest(s,'quarry')
  invest(s,'citadel')
  place(s,7,18,15)
  const turtle=recruit(s,7)
  pass(s)
  pass(s)
  place(s,7,17,15)
  move(s,turtle,18,15)
  place(s,16,23,11)
  place(s,2,24,12)
  move(s,2,24,11)
  const one=clone(s)
  place(s,3,13,14)
  move(s,3,13,15)
  const empty=clone(s)
  M.ecoStock(empty,0).metal=2
  const before=stock.metal
  for(const state of [s,one,empty])pass(state)
  assert.equal(one.tide.cargo[2],0)
  assert.equal(empty.tide.cargo[2],0)
  assert.equal(s.tide.cargo[2],1)
  assert.equal(stock.metal,before+M.economy.production(s,0).metal-3)
  pass(s)
  pass(s)
  assert.equal(s.tide.cargo[2],2)
})

test('Tide XII · recruited rook shields the near crossing, leaves a distant unit exposed, then discharges once',()=>{
  const s=tide(12)
  const envoy=place(s,7,21,16)
  Object.assign(envoy,{gear:'prism',branch:1,mp:0})
  envoy.hp=M.stats(envoy).hp
  const rook=recruit(s,7)
  pass(s)
  pass(s)
  place(s,3,22,12)
  place(s,2,15,15)
  assert.equal(M.bellDamage(s,unit(s,3)),14)
  move(s,rook,19,13)
  assert.equal(M.bellDamage(s,unit(s,3)),0)
  assert.equal(M.bellDamage(s,unit(s,2)),14)
  const before=unit(s,3).hp
  end(s)
  assert.equal(unit(s,3).hp,before)
  end(s)
  const preview=()=>M.preview(s,rook,15,0).attacker
  assert.ok(preview().tactics.some(e=>e.percent===45))
  pass(s)
  assert.ok(!preview().tactics.some(e=>e.percent===45))
})

