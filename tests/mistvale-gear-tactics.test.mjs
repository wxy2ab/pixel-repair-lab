import test from 'node:test'
import assert from 'node:assert/strict'
for (const name of ['campaign','units','abilities','items','economy','engine','economy-ui'])
  await import('../games/mistvale/'+name+'.js')
const M = globalThis.MV

const game = bag => M.newGame(0,2026,[],bag)
function play(s,action) {
  const events=M.act(s,action)
  assert.ok(events,JSON.stringify(action))
  assert.ok(M.valid(JSON.parse(JSON.stringify(s))))
  return events
}
const equip = (s,u,item) => play(s,{kind:'equip',id:u.id,item})
const melee = {range:'melee'}
const arrow = {range:'ranged',magic:false}
const spell = {range:'ranged',magic:true}
const foot = {type:'infantry',side:0,branch:0,hp:17}
function rules(extra) {
  const lines=[]
  M.gearTactics({
    unit:foot, target:foot, attack:melee, from:'.', to:'.', distance:1, counter:0, ground:0,
    flank:false, screen:false, retaliation:false, allies:[], enemies:[], supports:[], protectors:[],
    ...extra,
  },(label,percent)=>lines.push({label,percent}))
  return lines
}
const line = (id,percent) => ({label:M.items[id].name,percent})
const armor = {type:'infantry',branch:1}
const shot = {attack:arrow,distance:2}
const riposte = {retaliation:true}
test('personal gear requires the right ground, allies, matchup or direction of combat', () => {
  for(const [id,percent,on,off] of [
    ['boots',12,{flank:true},{supports:[foot]}],
    ['cloak',-14,{...shot,to:'f'},{...shot,to:'v'}],
    ['prism',12,{counter:10},{counter:-20}],
    ['trueglass',8,{to:'f'},{to:'f',...riposte}],
    ['trueglass',8,{to:'h'},{to:'r'}],
    ['emberseal',15,{to:'c'},{from:'c'}],
    ['drakeplate',-16,{supports:[foot]},{supports:[foot],attack:arrow}],
    ['cloudstep',16,{ground:15},{ground:15,allies:[foot]}],
    ['oathblade',15,{...riposte,allies:[foot]},{allies:[foot]}],
    ['mistorb',14,{...shot,allies:[armor]},{...shot,allies:[{type:'mage'}]}],
    ['sunlance',18,{...shot,screen:true},shot],
    ['sunlance',18,{flank:true},{supports:[foot]}],
    ['lionheart',16,riposte,{...riposte,allies:[foot]}],
    ['daystar',22,{target:{...foot,hp:M.stats(foot).hp}},{target:foot}],
    ['deepheart',25,{...riposte,from:'h'},{...riposte,from:'.'}],
    ['riftbrand',23,{target:armor},{target:{type:'mage'}}],
    ['jetstream',24,{...shot,distance:3},shot],
  ]) {
    const wearer = {[percent>0?'unit':'target']:{...foot,gear:id}}
    assert.deepEqual(rules({...wearer,...on}),[line(id,percent)],id)
    assert.deepEqual(rules({...wearer,...off}),[],id)
  }
})

test('the strongest eligible gear aura wins and a second copy cannot stack', () => {
  const guards = [{gear:'wardglass'},{gear:'nightbloom'}]
  assert.deepEqual(rules({protectors:guards,to:'b'}),[line('wardglass',-20)])
  assert.deepEqual(rules({protectors:guards,to:'b',supports:[foot]}),[line('nightbloom',-22)])
  assert.deepEqual(rules({protectors:guards,...shot,supports:[foot]}),[])
  const bell={gear:'bell'}, lantern={gear:'starlamp'}, shield={gear:'moonaegis'}
  const protectors=[bell,shield,lantern,lantern]
  for(const group of [protectors,[...protectors].reverse()]) {
    assert.deepEqual(rules({protectors:group,...shot,attack:spell}),[line('starlamp',-18)])
    assert.deepEqual(rules({protectors:group,...shot}),[line('moonaegis',-16)])
    assert.deepEqual(rules({protectors:group}),[line('bell',-14)])
    assert.deepEqual(rules({protectors:group,target:{...foot,hp:18}}),[])
    assert.deepEqual(rules({protectors:group,...shot,attack:spell,...riposte}),[])
  }
  const robe={gear:'starveil',acted:false}
  assert.deepEqual(rules({protectors:[robe],...riposte}),[])
  robe.acted=true
  assert.deepEqual(rules({protectors:[robe]}),[])
  assert.deepEqual(rules({protectors:[robe],...riposte}),[line('starveil',-20)])
})

test('pincer gear changes both the live preview and actual damage, then locks for the spent action', () => {
  const s=game({boots:1,prism:1,potion:1})
  const [lord,friend,,,,enemy]=s.units
  Object.assign(lord,{x:4,y:4})
  Object.assign(enemy,{x:4,y:5})
  const preview=()=>M.preview(s,lord.id,enemy.id).attacker
  const base=preview()
  equip(s,lord,'boots')
  const rolled=preview()
  assert.ok(rolled.tactics.some(t=>t.label===M.items.boots.name && t.percent===12))
  assert.equal(rolled.multiplier,base.multiplier+12)
  assert.ok(rolled.damage>base.damage)
  const events=play(s,{kind:'attack',id:lord.id,target:enemy.id})
  assert.equal(events.find(e=>e.kind==='strike' && e.id===lord.id && e.damage).damage,rolled.damage)
  assert.ok(M.gearLocked(lord))
  const snapshot=structuredClone(s)
  assert.ok(!M.usable(s,lord,'prism'))
  assert.equal(M.act(s,{kind:'equip',id:lord.id,item:'prism'}),null)
  assert.equal(M.act(s,{kind:'unequip',id:lord.id}),null)
  assert.ok(!M.usable(s,friend,'boots'))
  assert.deepEqual(s,snapshot)
  play(s,{kind:'use',id:lord.id,item:'potion'})
  play(s,{kind:'end'})
  play(s,{kind:'end'})
  assert.ok(!M.gearLocked(lord))
  equip(s,lord,'prism')
  equip(s,friend,'boots')
})

test('support gear follows the wearer, affects only a real neighboring ally and allows a first equip', () => {
  const s=game({starveil:1})
  const [lord,guard,,,,enemy]=s.units
  Object.assign(enemy,{x:5,y:6})
  Object.assign(lord,{mp:0,acted:true})
  equip(s,lord,'starveil')
  const counter=()=>M.preview(s,guard.id,enemy.id).defender
  const plain=counter()
  assert.ok(!plain.tactics.some(t=>t.label===M.items.starveil.name))
  Object.assign(lord,{x:4,y:5})
  assert.ok(M.valid(s))
  const reduced=counter()
  assert.equal(reduced.multiplier,plain.multiplier-20)
  assert.ok(reduced.damage<plain.damage)
  lord.z=1
  assert.deepEqual(counter(),plain)
})

test('forge and bag explain every craftable tactic in both languages without duplicating the stats', () => {
  const s=game()
  const craftable=Object.keys(M.economy.recipes).filter(id=>M.items[id].kind==='equip')
  assert.equal(craftable.length,25)
  for (const lang of ['zh','en']) {
    let html
    M.showEconomy({
      s, T:(a,b)=>lang==='zh'?a:b, L:entry=>entry[lang],
      dialog:{querySelector:()=>null,querySelectorAll:()=>[]},
      icon:()=>'', token:()=>'', bind:()=>{}, box:(_,title,body)=>{ html=body },
    },'craft')
    for (const id of craftable) {
      const text=M.gearTacticText(id)[lang]
      assert.match(text,/[+−]\d+%/)
      assert.ok(M.items[id].desc[lang].includes(text))
      const exclusive = M.economy.recipes[id].race
      assert.equal(html.split(text).length,exclusive == null || exclusive === M.townRace(s) ? 2 : 1,id)
      assert.ok(html.includes(M.economy.gearEffects[id][lang]))
    }
    for (const id of ['potion','crown','phoenix',undefined]) assert.equal(M.gearTacticText(id),null)
  }
})
