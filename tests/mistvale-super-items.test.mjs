import test from 'node:test'
import assert from 'node:assert/strict'

for(const file of ['campaign','units','creatures','abilities','heroes','studies','items','gear-advisor',
  'tactics','engine','operations','fog','super-items','super-ai'])await import('../games/mistvale/'+file+'.js')
const M=globalThis.MV
const superOrders={style:'balanced',focus:0,heroMode:'full',super:true}
const end={kind:'end'}
const troop=(s,side,type,x,y)=>M.spawn(s,{side,type,x,y,z:0})
const at=(x,y)=>({x,y,z:0})
function field(bag,land='.',loot=[],fog){
  const board=Array.from({length:12},()=>Array(12).fill('.'))
  board[5][4]=land
  const tiles=board.map(row=>row.join(''))
  const map={w:12,h:12,tiles,layers:[{z:0,tiles,w:12,h:12}],mission:'commander',gold:[0,0],limit:12,
    portals:[],loot,treasure:{...at(8,9),item:'phoenix'},recruits:[],veterans:[],fog,
    spawns:[{...at(0,0),side:0,type:'leader'},{...at(11,11),side:1,type:'leader'}]}
  return M.newGame(M.chapters.push(map)-1,2026,[],bag)
}
const suggest=(s,ordinary=end,orders=superOrders)=>M.superItems(s,orders,ordinary)
function play(s,action){
  assert.ok(M.act(s,action),JSON.stringify(action))
  assert.ok(M.valid(JSON.parse(JSON.stringify(s))),JSON.stringify(action))
}

test('a forest defender gets the veil against arrows while a bridge defender gets the scales',()=>{
  for(const [land,item] of [['f','cloak'],['b','lamellar']]){
    const s=field({cloak:1,lamellar:1},land)
    const guard=troop(s,0,'infantry',4,5),bow=troop(s,1,'archer',4,7)
    const damage=()=>M.expected(M.forecast(s,bow,guard,M.stats(bow).attacks[0]).attacker)
    const before=structuredClone(s),oldDamage=damage()
    const chosen=M.ai(s,superOrders)
    assert.deepEqual(chosen,{kind:'equip',id:guard.id,item})
    assert.deepEqual(M.ai(s,superOrders),chosen)
    assert.deepEqual(s,before)
    assert.equal(M.superItems(s,{super:false},end),null)
    if(land==='f')assert.notDeepEqual(M.ai(s,{...superOrders,super:false}),chosen)
    play(s,chosen)
    assert.ok(damage()<oldDamage)
  }
})

test('an adjacent escort enables a moon quartz caster to penetrate plate on the hill',()=>{
  const s=field({moonquartz:1},'h')
  const wizard=troop(s,0,'mage',4,5),wall=troop(s,1,'ironwall',4,7)
  troop(s,0,'infantry',4,4)
  const preview=()=>M.preview(s,wizard.id,wall.id,0).attacker
  const before=preview()
  const choice=M.ai(s,superOrders)
  assert.deepEqual(choice,{kind:'equip',id:wizard.id,item:'moonquartz'})
  play(s,choice)
  const after=preview()
  assert.ok(after.counter>0&&after.ground>0&&after.damage>before.damage)
  assert.equal(after.damageBonus,19)
  assert.ok(after.tactics.some(t=>t.label===M.items.moonquartz.name&&t.percent===13))
})

test('choose an effective defense tonic by channel and save critical draughts on sure finishes',()=>{
  for(const [enemy,item] of [['mage','veilmist'],['archer','oakbalm']]){
    const s=field({oakbalm:1,veilmist:1},'b')
    const guard=troop(s,0,'infantry',4,5),foe=troop(s,1,enemy,4,7)
    const damage=()=>M.expected(M.forecast(s,foe,guard,M.stats(foe).attacks[0]).attacker)
    const before=damage(),a=suggest(s)
    assert.deepEqual(a,{kind:'use',id:guard.id,item})
    play(s,a)
    assert.ok(damage()<before)
    assert.equal(suggest(s),null)
  }
  const s=field({hawkbrew:1},'h')
  const bow=troop(s,0,'archer',4,5),foe=troop(s,1,'rider',4,7)
  const shot={kind:'attack',id:bow.id,target:foe.id,attack:0}
  const kills=()=>M.exchangeOdds(bow,foe,M.preview(s,bow.id,foe.id,0)).kill
  foe.hp=9
  assert.ok(kills()>.999)
  assert.equal(suggest(s,shot),null)
  foe.hp=29
  const before=kills(),a=suggest(s,shot)
  assert.deepEqual(a,{kind:'use',id:bow.id,item:'hawkbrew'})
  play(s,a)
  assert.ok(kills()>before)
})

test('group healing and promotion reach multiple recipients without wasting the personal supplies',()=>{
  const s=field({daybreak:1,potion:1,laurel:1,medal:1})
  const center=troop(s,0,'infantry',4,5)
  const friends=[center,troop(s,0,'mage',4,6),troop(s,0,'archer',4,4)]
  for(const v of friends){
    v.xp=4
    v.hp-=15
  }
  const heal=M.ai(s,superOrders)
  assert.equal(heal.item,'daybreak')
  play(s,heal)
  assert.ok(friends.every(v=>v.hp===M.stats(v).hp))
  const wreath=M.ai(s,superOrders)
  assert.deepEqual(wreath,{kind:'use',id:center.id,item:'laurel'})
  play(s,wreath)
  assert.ok(friends.every(v=>M.promotable(v)))
  assert.deepEqual(s.bag,{potion:1,medal:1})
})

test('a spent ranger uses a horn to finish a rider and keeps the hourglass',()=>{
  const s=field({skyhorn:1,hourglass:1})
  const bow=troop(s,0,'archer',4,5),foe=troop(s,1,'rider',4,7)
  const shot={kind:'attack',id:bow.id,target:foe.id,attack:0}
  play(s,shot)
  assert.equal(bow.acted,true)
  const horn=M.ai(s,superOrders)
  assert.deepEqual(horn,{kind:'use',id:bow.id,item:'skyhorn'})
  play(s,horn)
  assert.equal(bow.mp,0)
  assert.equal(bow.acted,false)
  play(s,shot)
  assert.ok(!s.units.includes(foe))
  assert.equal(suggest(s),null)
  assert.equal(s.bag.hourglass,1)
})

test('ignore unscouted pickups, then spend real movement and dew to collect a visible cache',()=>{
  const target={...at(4,8),item:'prism'}
  const s=field({elixir:1},'.',[target],{mode:'all',sight:2})
  const scout=troop(s,0,'infantry',4,5)
  M.revealFog(s)
  assert.equal(M.explored(s,target),false)
  assert.equal(M.superLootValue(s,scout,target),0)
  assert.equal(suggest(s),null)
  play(s,{kind:'move',id:scout.id,x:4,y:6})
  assert.ok(M.explored(s,target))
  assert.ok(M.superLootValue(s,scout,target)>0)
  play(s,{kind:'move',id:scout.id,x:4,y:3})
  const intent={}
  const dew=M.superItems(s,superOrders,end,intent)
  assert.deepEqual(dew,{kind:'use',id:scout.id,item:'elixir'})
  assert.equal(intent.destination.id,scout.id)
  assert.equal(M.distance(intent.destination,target),0)
  assert.ok(intent.destination.cost>scout.mp)
  play(s,dew)
  const move=suggest(s)
  assert.deepEqual(move,{kind:'move',id:scout.id,...at(4,8)})
  play(s,move)
  assert.deepEqual(s.bag,{prism:1})
  assert.equal(M.superLootValue(s,scout,target),0)
})

test('the next piece goes to a compatible empty slot and loses value as time and slots run out',()=>{
  const gem={...at(4,6),item:'moonquartz'},wings={...at(4,7),item:'jetstream'}
  const s=field({cloak:1},'.',[gem,wings]),u=troop(s,0,'infantry',4,5)
  assert.equal(M.superLootValue(s,u,at(1,4)),0)
  assert.ok(M.superLootValue(s,u,wings)>0)
  play(s,{kind:'equip',id:1,item:'cloak'})
  assert.equal(M.superLootValue(s,u,wings),0)
  const plain=M.superLootValue(s,u,gem)
  troop(s,0,'mage',3,6)
  const before=structuredClone(s),caster=M.superLootValue(s,u,gem)
  assert.ok(caster>plain)
  assert.deepEqual(s,before)
  s.round=M.mapOf(s).limit
  assert.ok(M.superLootValue(s,u,gem)<caster)
  s.round=1
  s.bag.moonquartz=1
  assert.equal(M.superLootValue(s,u,gem),plain)
  s.bag.moonquartz++
  assert.equal(M.superLootValue(s,u,gem),0)
})

test('a potion counts effective healing and a restored cast, not already covered wounds',()=>{
  const cache={...at(4,6),item:'potion'},group={...at(4,7),item:'daybreak'}
  const s=field({},'.',[cache,group]),u=troop(s,0,'infantry',4,5),mage=troop(s,0,'mage',3,6)
  const value=()=>M.superLootValue(s,u,cache)
  assert.equal(value(),0)
  mage.sp=0
  assert.ok(value()>0)
  mage.acted=true
  assert.equal(value(),0)
  mage.hp-=10
  u.hp-=21
  assert.equal(value(),18)
  assert.equal(M.superLootValue(s,u,group),30)
  s.bag.potion=1
  assert.equal(value(),10)
  s.bag.potion=2
  assert.equal(value(),3)
  s.bag.potion=3
  assert.equal(value(),0)
  s.bag.daybreak=1
  assert.equal(M.superLootValue(s,u,group),1)
})

test('value rises as the chart nears completion and the relic is inaccessible until then',()=>{
  const pieces=[5,6,7].map(y=>({...at(4,y),item:'fragment'}))
  const s=field({},'.',pieces),u=troop(s,0,'infantry',4,4),chest=M.mapOf(s).treasure
  let previous=0
  for(const p of pieces){
    assert.equal(M.superLootValue(s,u,chest),0)
    const value=M.superLootValue(s,u,p)
    assert.ok(value>previous)
    previous=value
    play(s,{kind:'move',id:u.id,x:p.x,y:p.y,z:p.z})
    assert.equal(M.superLootValue(s,u,p),0)
  }
  assert.ok(M.superLootValue(s,u,chest)>0)
  s.opened=true
  assert.equal(M.superLootValue(s,u,chest),0)
})

test('do not spend movement supplies on a low return or count the same prize twice',()=>{
  for(const [item,bag] of [['fragment',{elixir:1}],['prism',{tailwind:1}],['potion',{elixir:1}]]){
    const s=field(bag,'.',[{...at(4,8),item}])
    const a=troop(s,0,'infantry',4,5),b=troop(s,0,'infantry',5,5)
    a.mp=b.mp=1
    assert.equal(suggest(s),null)
    assert.deepEqual(s.bag,bag)
  }
})

test('group movement reports the primary planned destination without consuming anything',()=>{
  const cache={...at(4,8),item:'drakeplate'},other={...at(5,8),item:'prism'}
  const s=field({tailwind:1},'.',[cache,other])
  const a=troop(s,0,'infantry',4,5),b=troop(s,0,'infantry',5,5)
  a.mp=b.mp=1
  const before=structuredClone(s),intent={}
  const choice=M.superItems(s,superOrders,end,intent)
  assert.equal(choice.item,'tailwind')
  assert.equal(intent.destination.id,choice.id)
  assert.equal(M.distance(intent.destination,cache),0)
  assert.deepEqual(s,before)
  play(s,choice)
  assert.equal(a.mp,M.stats(a).mp)
  assert.equal(b.mp,M.stats(b).mp)
})

test('known campaign gear stays with the courier, and equip plans cannot trade in a loop',()=>{
  const c=M.startClassic(3,1,2026,[],{cloak:1})
  const command=M.ai(c,superOrders)
  assert.deepEqual(command,{kind:'equip',id:2,item:'cloak'})
  play(c,command)
  assert.equal(c.units.find(v=>v.id===2).gear,'cloak')
  const s=field({prism:10,lamellar:10,cloak:10,moonquartz:10,crown:2,jetstream:1})
  const guard=troop(s,0,'infantry',4,5)
  troop(s,0,'archer',4,4)
  troop(s,0,'mage',4,6)
  play(s,{kind:'equip',id:guard.id,item:'prism'})
  const ids=new Set()
  for(let i=0;i<10;i++){
    const a=suggest(s)
    if(!a)break
    assert.equal(a.kind,'equip')
    assert.ok(!ids.has(a.id))
    ids.add(a.id)
    play(s,a)
  }
  assert.equal(ids.size,3)
  assert.equal(guard.gear,'prism')
  assert.equal(s.units.filter(u=>u.gear==='crown').length,1)
  assert.equal(suggest(s),null)
  play(s,end)
  assert.equal(suggest(s),null)
})

test('bell puzzles keep their item plan even at zero bells and a post-attack prize cannot displace locked gear',()=>{
  const bells=M.startClassic(6,1,2026,[],{medal:1,cloak:1})
  bells.bells=0
  assert.equal(suggest(bells),null)
  const s=field({cloak:1,prism:1},'.',[{...at(2,3),item:'jetstream'},{...at(2,4),item:'keenlens'}])
  const scout=troop(s,0,'infantry',2,2),bow=troop(s,0,'archer',4,5),foe=troop(s,1,'rider',4,7)
  play(s,{kind:'equip',id:1,item:'cloak'})
  play(s,{kind:'equip',id:bow.id,item:'prism'})
  play(s,{kind:'attack',id:bow.id,target:foe.id,attack:0})
  assert.ok(M.gearLocked(bow))
  play(s,{kind:'move',id:scout.id,...at(2,3)})
  assert.equal(M.usable(s,scout,'jetstream'),false)
  assert.notEqual(suggest(s)?.item,'jetstream')
  play(s,{kind:'move',id:scout.id,...at(2,4)})
  const reward=suggest(s)
  assert.deepEqual(reward,{kind:'equip',id:scout.id,item:'keenlens'})
  play(s,reward)
  assert.equal(bow.gear,'prism')
  assert.equal(s.bag.jetstream,1)
})

