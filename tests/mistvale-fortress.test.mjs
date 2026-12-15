import assert from 'node:assert/strict'
import test from 'node:test'
import {M} from '../scripts/mistvale-v12x-runtime.mjs'
await import('../games/mistvale/v12-fortress.js')

const start=()=>M.createExpedition({
  seed:100100001,race:2,sides:2,length:1,mode:'war',victory:'leaders',
  neutral:'off',frontier:'off',difficulty:2,richness:2,fog:'all',size:3,
  townLimits:{actions:1,trade:1}
})

// Replay commands through the engine, including refills and end-of-turn resets.
function play(s,k){
  const driver=M.v12Fortress(s,k),actions=[]
  while(s.phase==='playing'&&!s.side){
    const a=driver.next(s)
    assert.ok(actions.length<150&&a&&M.act(s,a),JSON.stringify(a))
    actions.push(a)
    const counts=M.townCounts(s)
    assert.ok(counts.actions<=1&&counts.trade<=1)
  }
  assert.equal(driver.next(s),null)
  assert.ok(M.valid(s))
  return actions
}
const moves=actions=>actions.filter(a=>a.kind==='move')
const refills=actions=>actions.filter(a=>a.kind==='use'&&a.item==='tailwind')

test('Fortress musters for two turns while building a market and academy, then advances',()=>{
  const s=start()
  for(const type of ['market','academy']){
    const actions=play(s)
    assert.deepEqual(actions[0],{kind:'economy',op:'build',type})
    assert.equal(moves(actions).length,0)
    assert.ok(M.act(s,{kind:'end'}))
  }
  const third=play(s)
  assert.equal(third[0].type,'citadel')
  assert.ok(moves(third).length)
})

test('Immediate fortress variants advance under fog without spending a partial reserve',()=>{
  for(const k of [1,2]){
    const s=start()
    s.bag.tailwind=2
    const other=structuredClone(s)
    other.gold[1]+=500
    const hidden=other.units.filter(u=>u.side&&!M.explored(other,u))
    assert.ok(hidden.length)
    for(const u of hidden)u.hp=1
    const actions=play(s,k)
    assert.deepEqual(play(other,k),actions)
    assert.ok(moves(actions).length)
    assert.equal(refills(actions).length,0)
    assert.equal(s.bag.tailwind,2)
  }
})

test('Fortress chains three refills in one turn and spends a single reserve near timeout',()=>{
  const s=start()
  s.bag.tailwind=3
  const actions=play(s)
  assert.equal(refills(actions).length,3)
  let moved=false
  for(const a of actions){
    if(a.kind==='move')moved=true
    if(a.item==='tailwind'){
      assert.ok(moved)
      moved=false
    }
  }
  assert.ok(moved)
  const late=start()
  late.round=M.mapOf(late).limit-2
  late.bag.tailwind=1
  assert.equal(refills(play(late)).length,1)
})

test('When construction lacks materials the academy trains a front-line attacker',()=>{
  const s=start()
  Object.assign(M.ecoStock(s),{wood:40,stone:40,metal:40,gem:40})
  for(const type of ['market','academy','capital','academy']){
    assert.ok(M.act(s,M.v11Orders.build(s,type,2)))
    assert.ok(M.act(s,{kind:'end'}))
    assert.ok(M.act(s,{kind:'end'}))
  }
  const enemy=s.units.find(u=>u.side&&u.type!=='leader')
  Object.assign(enemy,{x:26,y:10})
  Object.assign(M.ecoStock(s),{wood:0,stone:0,metal:2,gem:2})
  assert.ok(M.valid(s)&&M.explored(s,enemy))
  const a=M.v12Fortress(s).next()
  assert.equal(a.op,'train')
  assert.equal(a.type,'flurry')
  const trainee=s.units.find(u=>u.id===a.id)
  assert.ok(!trainee.side&&trainee.type!=='leader')
  assert.ok(M.distance(trainee,enemy)<=trainee.mp+M.stats(trainee).reach)
  assert.ok(M.act(s,a))
  assert.equal(M.townCounts(s).actions,1)
})
