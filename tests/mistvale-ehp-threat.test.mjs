import test from 'node:test'
import assert from 'node:assert/strict'
for(const file of ['campaign','units','creatures','abilities','heroes','studies','items','tactics','engine',
  'fog','strategy-field','ehp-armor','ehp-threat'])await import('../games/mistvale/'+file+'.js')
const M=globalThis.MV
const at=(x,y)=>({x,y,z:0})
function setup(){
  const tiles=Array(12).fill('............')
  const map={w:12,h:12,tiles,layers:[{z:0,tiles,w:12,h:12}],mission:'commander',gold:[0,0],limit:8,
    portals:[],loot:[],treasure:{...at(5,9),item:'phoenix'},recruits:[],veterans:[],
    spawns:[{...at(2,2),side:0,type:'leader'},{...at(8,8),side:1,type:'leader'}]}
  return M.newGame(M.chapters.push(map)-1,2026)
}
const threat=(s,side=0,factor=()=>1,turns=1)=>M.ehpThreat(s,side,{map:M.mapOf(s),turns,
  own:s.units.filter(u=>u.side===side),foes:s.units.filter(u=>u.side!==side),
  armor:u=>({factor:factor(u),hp:factor(u)*u.hp})})
const close=(a,b)=>assert.ok(Math.abs(a-b)<1e-7,a+' differs from '+b)
const spawn=(s,type,x,y,side=0)=>M.spawn(s,{type,side,...at(x,y)})

test('a ranged volley uses actual kill and counter odds, then each recipient’s own HP factor',()=>{
  const s=setup(),[a,b]=s.units
  Object.assign(b,{...at(2,4),hp:8})
  Object.assign(a,{mp:0,hp:6})
  const duel=M.exchangeOdds(a,b,M.preview(s,a.id,b.id,1))
  const e=threat(s,0,u=>u.side?1.7:1.25)
  assert.ok(duel.kill>0&&duel.kill<1&&duel.loss>0&&duel.loss<1)
  close(e.dealt,duel.dealt*1.7)
  close(e.taken,duel.taken*1.25)
  close(e.kill,duel.kill)
  close(e.loss,duel.loss)
  close(e.byTargetSide[1],e.dealt)
  close(e.killBySide[1],duel.kill)
  assert.equal(e.healed,0)
})

test('movement reaches a firing hex only when time, free space and terrain permit',()=>{
  const s=setup(),[a,b]=s.units
  Object.assign(b,at(2,5))
  a.mp=0
  assert.equal(threat(s).dealt,0)
  a.mp=1
  assert.ok(threat(s).dealt>0)
  const block=spawn(s,'infantry',2,3)
  block.acted=true
  assert.equal(threat(s).dealt,0)
  s.units.pop()
  const map=M.mapOf(s)
  map.tiles[3]='..m.........'
  assert.equal(threat(s).dealt,0)
  map.tiles[3]='............'
  a.acted=true
  assert.equal(threat(s).dealt,0)
  s.side=1
  assert.ok(threat(s).dealt>0)
  assert.equal(threat(s,0,()=>1,0).dealt,0)
})

test('true damage applies hit odds once, honors a plume and requires available SP',()=>{
  const s=setup(),[a,b]=s.units
  Object.assign(b,{...at(2,5),hp:8})
  Object.assign(a,{learned:['soulshard'],mp:0,sp:3})
  const cast=M.skillPreview(s,a.id,'soulshard',b.id)
  assert.equal(cast.damageType,'true')
  assert.equal(cast.damage,b.hp)
  assert.ok(cast.chance>0&&cast.chance<100)
  const e=threat(s,0,()=>2)
  close(e.dealt,2*b.hp*cast.chance/100)
  close(e.kill,cast.chance/100)
  assert.equal(e.taken,0)
  b.gear='phoenix'
  const plume=threat(s)
  assert.equal(plume.kill,0)
  close(plume.dealt,cast.expected)
  delete b.gear
  a.sp=2
  assert.equal(threat(s).dealt,0)
  s.side=1
  // After recharge the spell can reach one hex farther than either weapon.
  const steps=M.stats(a).mp
  b.y=a.y+steps+M.skills.soulshard.reach
  const afterMove={...a,y:a.y+steps,sp:3}
  const nextTurn={...s,side:0,round:s.round+1,units:[afterMove,b]}
  close(threat(s).kill,M.skillPreview(nextTurn,a.id,'soulshard',b.id).killChance)
  assert.equal(a.sp,2)
})

test('two lethal spell attempts can both miss, and the second only attacks a survivor',()=>{
  const s=setup(),[a,b]=s.units
  const caster=spawn(s,'mage',1,2)
  Object.assign(b,{...at(2,5),hp:7})
  for(const u of [a,caster])Object.assign(u,{mp:0,learned:['soulshard']})
  const [p,q]=[a,caster].map(u=>M.skillPreview(s,u.id,'soulshard',b.id).chance/100)
  const e=threat(s)
  assert.ok(e.kill<1&&e.kill>p)
  close(e.kill,p+(1-p)*q)
  close(e.dealt,e.kill*b.hp)
})

test('a splash skill prices each recipient with one hit roll, including clipped lethal impacts',()=>{
  const s=setup(),[a,b]=s.units
  a.acted=true
  const caster=M.spawn(s,{type:'tempest',side:0,...at(2,3),
    hero:{id:'kolan',origin:100,level:1,xp:0,talents:{}}})
  caster.mp=0
  Object.assign(b,{...at(2,6),hp:12})
  const bystander=spawn(s,'infantry',2,7,1)
  bystander.hp=4
  const preview=M.skillPreview(s,caster.id,'art_kolan',b.id)
  const extra=preview.extra[0]
  assert.equal(extra.id,bystander.id)
  assert.ok(preview.damage<b.hp&&preview.killChance>0)
  assert.equal(extra.damage,bystander.hp)
  const e=threat(s,0,u=>u===b?2:1)
  close(e.dealt,2*M.expectedHit(preview)*preview.chance/100+bystander.hp*extra.chance/100)
  close(e.kill,preview.chance*(preview.crit+preview.precision)/10000)
  close(e.killBySide[1],preview.killChance)
  assert.equal(e.taken,0)
})

test('active healing shares one action with attacks and cannot repeat the same wound',()=>{
  const s=setup(),[a,b]=s.units
  Object.assign(a,{acted:true,hp:5})
  Object.assign(b,at(2,4))
  const healer=spawn(s,'priest',2,3)
  healer.mp=0
  const p=M.skillPreview(s,healer.id,'heal',a.id)
  const e=threat(s,0,u=>u===a?2:1)
  assert.equal(e.healed,2*p.amount)
  assert.equal(e.healedByUnit[a.id],e.healed)
  assert.equal(e.dealt,0)
  healer.sp=0
  assert.equal(threat(s).healed,0)
  assert.ok(threat(s).dealt>0)
  Object.assign(b,at(11,11))
  healer.sp=6
  a.hp=M.stats(a).hp-17
  spawn(s,'priest',3,2)
  assert.equal(threat(s).healed,17)
  a.hp=M.stats(a).hp
  assert.equal(threat(s).healed,0)
})

test('focus fire is capped by surviving HP, and a plume prevents a first lethal exchange',()=>{
  const s=setup(),[a,b]=s.units
  Object.assign(b,{...at(2,5),hp:8})
  a.mp=0
  spawn(s,'archer',1,4)
  spawn(s,'archer',2,4)
  spawn(s,'archer',3,4)
  const e=threat(s,0,()=>2)
  assert.ok(e.dealt>14&&e.dealt<=16+1e-7)
  assert.ok(e.kill>0&&e.kill<=1)
  const duel=setup(),[blue,red]=duel.units
  Object.assign(blue,{hp:1,gear:'phoenix'})
  Object.assign(red,at(2,3))
  const saved=threat(duel,1)
  assert.equal(saved.kill,0)
  delete blue.gear
  assert.ok(threat(duel,1).kill>.9)
})

test('attack attribution is per rival and public previews do not sample or change a save',()=>{
  const s=setup(),[a,b]=s.units
  s.gold.push(0)
  Object.assign(a,{mp:0,learned:['soulshard']})
  Object.assign(b,{...at(2,5),hp:5})
  const ally=spawn(s,'archer',9,6)
  ally.mp=0
  const enemy=spawn(s,'infantry',9,8,2)
  enemy.hp=6
  const before=structuredClone(s),e=threat(s)
  assert.ok(e.byTargetSide[1]>0&&e.byTargetSide[2]>0)
  close(e.dealt,e.byTargetSide[1]+e.byTargetSide[2])
  assert.deepEqual(e.killBySide,[0,M.skillPreview(s,a.id,'soulshard',b.id).killChance,0])
  assert.deepEqual(s,before)
  for(const key of ['seed','rng'])Object.defineProperty(s,key,{get(){throw Error('private '+key)}})
  assert.deepEqual(threat(s),e)
})
