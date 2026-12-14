import assert from 'node:assert/strict'
import test from 'node:test'

for(const name of ['campaign','units','creatures','abilities','heroes','studies','items','economy',
  'tactics','engine','operations','wild','fog','strategy-field','strategy-economy','strategy-supply'])
  await import('../games/mistvale/'+name+'.js')
const M=globalThis.MV
const at=(x,y)=>({x,y,z:0})
function field(bag={},loot=[],fog){
  const tiles=Array(12).fill('............')
  const map={w:12,h:12,tiles,layers:[{z:0,tiles,w:12,h:12}],mission:'commander',gold:[0,0],limit:12,
    portals:[],loot,treasure:{...at(8,9),item:'phoenix'},recruits:[],veterans:[],fog,
    spawns:[{...at(0,0),side:0,type:'leader'},{...at(11,11),side:1,type:'leader'}]}
  const s=M.newGame(M.chapters.push(map)-1,2026,[],bag)
  s.eco.caches=[]
  return s
}
function score(s,turns=6,side=0){
  const view={turns,map:M.mapOf(s),own:s.units.filter(v=>v.side===side),
    foes:s.units.filter(v=>v.side!==side&&M.explored(s,v)),unitValue:u=>M.strategyUnit(s,u)}
  return M.strategySupply(s,side,view)
}
function play(s,action){
  assert.ok(M.act(s,{id:1,...action}))
  assert.ok(M.valid(structuredClone(s)))
}

test('one slot and one nonstacking aura, with no extra credit for a refit cycle',()=>{
  const s=field({prism:1})
  const u=s.units[0],bare=M.strategyUnit(s,u),stored=score(s)
  assert.ok(stored>0)
  s.bag.prism=99999
  assert.equal(score(s),stored)
  s.bag.prism=1
  play(s,{kind:'equip',item:'prism'})
  assert.equal(score(s),0)
  assert.ok(M.strategyUnit(s,u)-bare>stored)
  play(s,{kind:'unequip'})
  assert.equal(score(s),stored)
  assert.equal(M.strategyUnit(s,u),bare)
  s.bag={boots:1}
  assert.equal(score(s,1),0)
  s.bag={crown:1}
  const single=score(s)
  M.spawn(s,{type:'infantry',side:0,...at(1,1)})
  const team=score(s)
  assert.ok(team>single)
  s.bag.crown=2
  assert.equal(score(s),team)
  play(s,{kind:'equip',item:'crown'})
  assert.equal(score(s),0)
  s.bag={sunlance:1}
  assert.equal(score(s),0)
})

test('heals, antidotes, movement, SP and XP use real deficits and share recipients',()=>{
  const s=field({potion:1})
  const lord=s.units[0]
  assert.equal(score(s),0)
  lord.sp=0
  assert.ok(score(s)>0)
  delete lord.sp
  lord.hp-=12
  const one=score(s)
  assert.ok(one>0)
  s.bag={potion:99999,daybreak:1,aurora:1}
  assert.equal(score(s),one)
  lord.effects=[{skill:'weaken',source:2,until:2}]
  assert.ok(score(s)>one)
  const other=M.spawn(s,{type:'infantry',side:0,...at(0,1)})
  other.hp-=10
  assert.ok(score(s)>one)
  play(s,{kind:'use',item:'daybreak'})
  assert.equal(lord.effects,undefined)
  assert.equal(score(s),0)
  s.bag={elixir:1}
  assert.equal(score(s),0)
  lord.mp=1
  assert.ok(score(s)>0)
  play(s,{kind:'use',item:'elixir'})
  s.bag={laurel:1}
  const partial=score(s)
  lord.xp=8
  const joint=score(s)
  assert.ok(joint>partial)
  play(s,{kind:'use',item:'laurel'})
  assert.ok(M.promotable(lord))
  s.bag={oakbalm:2}
  const two=score(s)
  play(s,{kind:'use',item:'oakbalm'})
  assert.ok(score(s)>0&&score(s)<two)
})

test('pay a real craft bill, then move potential from pack into current force',()=>{
  const s=field(),stock=M.ecoStock(s,0)
  Object.assign(stock,{wood:15,stone:9,gem:10,crystal:5,metal:10})
  s.gold[0]=70
  const craft={kind:'economy',op:'craft',type:'cloak'}
  assert.equal(M.economy.quote(s,craft),null)
  play(s,{kind:'economy',op:'build',type:'forge'})
  const bill=M.economy.quote(s,craft).cost,before={...stock}
  assert.equal(score(s),0)
  play(s,craft)
  for(const [k,n] of Object.entries(bill))assert.equal(stock[k],before[k]-n)
  const option=score(s),bare=M.strategyUnit(s,s.units[0])
  assert.ok(option>0)
  play(s,{kind:'equip',item:'cloak'})
  assert.ok(M.strategyUnit(s,s.units[0])-bare>option)
  assert.equal(score(s),0)
})

test('a spent unit can redeem an hourglass for an extra attack',()=>{
  const s=field({hourglass:1})
  const lord=s.units[0]
  Object.assign(s.units[1],at(0,1))
  assert.equal(score(s),0)
  Object.assign(lord,{mp:0,acted:true})
  assert.ok(score(s)>0)
  play(s,{kind:'use',item:'hourglass'})
  assert.ok(!lord.acted&&lord.mp===M.stats(lord).mp)
  assert.equal(score(s),0)
})

test('unseen loot, a defended chest, and supplies already picked up confer no free material',()=>{
  const s=field({},[{...at(0,4),item:'prism'}],{mode:'all',sight:1})
  assert.equal(score(s),0)
  play(s,{kind:'move',...at(0,2)})
  const visible=score(s)
  assert.ok(visible>0)
  play(s,{kind:'move',...at(0,4)})
  assert.ok(score(s)>visible)
  assert.equal(score(s),score(field({prism:1})))
  const t=field({},[1,2,3].map(y=>({...at(0,y),item:'fragment'})))
  const before=score(t)
  play(t,{kind:'move',...at(0,1)})
  const one=score(t)
  play(t,{kind:'move',...at(0,2)})
  const two=score(t)
  assert.ok(two>one&&one>before)
  assert.equal(score(t,1),0)
  const chest=M.mapOf(t).treasure
  chest.item='hourglass'
  assert.equal(score(t),two)
  chest.item='phoenix'
  play(t,{kind:'move',...at(0,3)})
  assert.equal(M.fragments(t),3)
  Object.assign(t.units[0],at(7,9))
  assert.equal(score(t),0)
  t.wild[0]={phase:'fallen',hp:0}
  const clear=score(t)
  assert.ok(clear>0)
  play(t,{kind:'move',...at(8,9)})
  assert.ok(t.opened&&score(t)>clear)
  assert.equal(score(t),score(field({phoenix:1})))
})

test('a material cache can be contested by either side and exits the estimate on collection',()=>{
  const s=field(),cache={...at(0,1),type:'wood',amount:5}
  s.eco.caches=[cache]
  const open=score(s)
  assert.ok(open>0)
  assert.equal(score(s,6,1),0)
  Object.assign(s.units[1],at(0,2))
  assert.ok(score(s,6,1)>0)
  assert.ok(score(s)<open)
  Object.assign(s.units[1],at(11,11))
  const wood=M.ecoStock(s,0).wood
  play(s,{kind:'move',...at(0,1)})
  assert.equal(M.ecoStock(s,0).wood,wood+5)
  assert.equal(score(s),0)
})

test('all bag categories together are deterministic, keep inventory and ignore private random streams',()=>{
  const inventory=Object.fromEntries(Object.entries(M.items)
    .filter(([,v])=>v.kind==='equip'||v.kind==='use').map(([k])=>[k,3]))
  const s=field(inventory,[{...at(0,4),item:'purse'}])
  s.units[0].hp=3
  s.units[0].sp=0
  s.units[0].mp=0
  s.units[0].acted=true
  Object.assign(s.units[1],at(1,1))
  const expected=structuredClone(s)
  const actual=score(s)
  assert.ok(actual>0&&Number.isFinite(actual))
  assert.deepEqual(s,expected)
  for(const obj of [s,s.eco])for(const k of ['rng','seed'])
    Object.defineProperty(obj,k,{get(){throw Error('private '+k)}})
  assert.equal(score(s),actual)
  assert.equal(score(s,0),0)
})
