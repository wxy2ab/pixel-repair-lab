import test from 'node:test'
import assert from 'node:assert/strict'
import {M} from '../scripts/mistvale-v11-runtime.mjs'
import {supply} from '../scripts/mistvale-evolution-inlet-lance-osprey-supply.mjs'

function city(townLimits){
  const s=M.createExpedition({mode:'city',sides:2,seed:74,race:0,buildings:5,...(townLimits?{townLimits}:{})})
  const lord=s.units.find(u=>!u.side&&u.type==='leader')
  lord.acted=true
  const stock=M.ecoStock(s,0)
  for(const k in stock)stock[k]=0
  s.gold[0]=80
  const site=(type,branch)=>{s.eco.sites[M.economy.plotIndex(s,type)]={side:0,type,branch,level:branch?2:1}}
  return {s,lord,stock,site}
}
function check(s,mode,type){
  const before=structuredClone(s),offer=supply(M,s,mode)
  assert.deepEqual(s,before)
  if(!type){assert.equal(offer,null);return}
  assert.equal(offer.type,type)
  assert.ok(offer.trades<=4)
  assert.equal(offer.actions.filter(a=>['buy','sell'].includes(a.op)).length,offer.trades)
  const cost=M.v11Orders.funds(before)
  for(const a of offer.actions){
    assert.ok(!a.op||['buy','sell','train','craft'].includes(a.op))
    assert.ok(M.act(before,a),JSON.stringify(a))
  }
  assert.equal(offer.price,cost-M.v11Orders.funds(before))
  const u=before.units.find(t=>!t.side&&t.type==='leader')
  assert.equal(type==='vigor'?u.training.attribute:type==='cloak'?u.gear:u.tonic.item,type)
  return offer
}
test('vigor takes priority over a stored cloak and permits training an equipped leader',()=>{
  const {s,lord,site}=city()
  site('academy');s.bag.cloak=1
  assert.deepEqual(check(s,'vigor','vigor').actions.map(a=>a.op),['buy','buy','train'])
  lord.gear='prism'
  check(s,'vigor','vigor')
  lord.training={attribute:'vigor'}
  check(s,'vigor',null)
})
test('craft and equip a cloak only into an empty slot',()=>{
  const {s,lord,site}=city()
  site('forge')
  const p=check(s,'vigor','cloak')
  assert.equal(p.trades,4)
  assert.equal(p.actions.at(-1).kind,'equip')
  lord.gear='cloak'
  check(s,'vigor',null)
})
test('incomplete lesson or craft leaves no partial trades, stored items cost no new funds',()=>{
  const {s,site}=city({actions:2})
  site('academy');site('sanctum',1)
  check(s,'vigor',null);check(s,'mist',null)
  s.bag.cloak=1;s.bag.oakbalm=1
  assert.equal(check(s,'vigor','cloak').price,0)
  assert.equal(check(s,'mist','oakbalm').actions.length,1)
})
test('choose the legal tonic, use the bag before crafting, never overwrite an active tonic',()=>{
  const {s,lord,site}=city()
  site('sanctum',1)
  const p=check(s,'mist','veilmist')
  assert.deepEqual(p.actions.map(a=>a.op??a.kind),['buy','buy','buy','craft','use'])
  s.bag.veilmist=1
  assert.equal(check(s,'mist','veilmist').price,0)
  lord.tonic={item:'hawkbrew',until:2}
  check(s,'mist',null)
  delete lord.tonic;delete s.bag.veilmist
  site('sanctum',2)
  check(s,'mist','oakbalm')
})
test('one sale and three buys fit, a fifth trade cancels the entire plan',()=>{
  const {s,site,stock}=city()
  site('sanctum',1)
  s.gold[0]=0;stock.metal=5
  const p=check(s,'mist','veilmist')
  assert.equal(p.trades,4)
  assert.equal(p.actions[0].op,'sell')
  stock.metal=0;stock.stone=30
  check(s,'mist',null)
})
test('planning cannot read private streams, call the live engine or skip the final item check',()=>{
  const {s,site}=city()
  site('sanctum',1)
  const deny=()=>{throw Error('forbidden')}
  for(const [o,k] of [[s,'seed'],[s,'rng'],[s.eco,'rng'],[s.config,'seed']])
    Object.defineProperty(o,k,{get:deny,enumerable:true})
  const m=Object.create(M,{act:{value:deny}})
  assert.equal(supply(m,s,'mist').type,'veilmist')
  m.itemAction=()=>false
  assert.equal(supply(m,s,'mist'),null)
  s.side=1
  assert.equal(supply(m,s,'vigor'),null)
})
