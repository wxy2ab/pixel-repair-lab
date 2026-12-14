import test from 'node:test'
import assert from 'node:assert/strict'
for(const f of ['campaign','tide-early','tide-middle','tide-finale','grove','forge','sky','dusk',
  'dusk-early','dusk-middle','dusk-finale','atlas-v2','legacy','units','creatures','abilities','heroes',
  'studies','hero-ai','items','gear-advisor','pack-gear','scenarios','expeditions','puzzles','economy',
  'tactics','engine','operations','chronicles','tide','tide-ai','wild','missions','stories','library',
  'transport','domains','world','fog-chapters','fog','ehp-armor'])await import('../games/mistvale/'+f+'.js')
const M=globalThis.MV

const point=(x,y)=>({x,y,z:0})
const spawn=(s,side,type,x,y,extra={})=>M.spawn(s,{side,type,...point(x,y),...extra})
function field(cells=[]){
  const tiles=Array.from({length:10},()=>Array(12).fill('.'))
  for(const [x,y,code] of cells)tiles[y][x]=code
  const layer={w:12,h:10,z:0,tiles:tiles.map(row=>row.join(''))}
  const map={...layer,layers:[layer],mission:'commander',gold:[0,0],limit:12,portals:[],loot:[],
    treasure:{...point(11,9),item:'phoenix'},recruits:[],veterans:[],spawns:[]}
  return M.newGame(M.chapters.push(map)-1,2026)
}
const close=(n,v)=>assert.ok(Math.abs(n-v)<1e-9,n+' != '+v)
const physical={physical:1},magic={magic:1},pure={pure:1}

test('mixed effective HP averages incoming damage rates and is invariant to the scale of the weights',()=>{
  const s=field(),u=spawn(s,0,'infantry',4,4)
  u.gear='lamellar'
  u.hp=17
  const a=M.ehpArmor(s,u,{physical:3,magic:2,pure:1})
  const b=M.ehpArmor(s,u,{physical:.5,magic:1/3,pure:1/6})
  assert.ok(a.physical>a.magic&&a.magic>1)
  close(a.pure,100/M.hitChance(M.evasion(s,u),0))
  close(a.factor,6/(3/a.physical+2/a.magic+1/a.pure))
  assert.ok(a.factor<(3*a.physical+2*a.magic+a.pure)/6)
  close(a.hp,a.factor*17)
  close(a.hp,b.hp)
  close(M.ehpArmor(s,u).factor,2/(1/a.physical+1/a.magic))
  close(M.ehpArmor(s,u,M.ehpMix(s,[])).hp,M.ehpArmor(s,u).hp)
})

test('neutral melee matches engine odds on open ground, keeps and fortified chokepoints',()=>{
  for(const land of ['.','k','b','c','f']){
    const s=field([[4,4,land]]),u=spawn(s,0,'infantry',4,4),opponent=spawn(s,1,'infantry',4,5)
    const w=M.stats(opponent).attacks[0]
    const forecast=M.forecast(s,opponent,u,w).attacker
    const hits=M.expected({damage:1,chance:forecast.chance,strikes:w.strikes})
    const mix=M.ehpMix(s,[opponent])
    close(mix.physical,1)
    close(M.ehpArmor(s,u,mix).factor,w.strikes/hits*100/forecast.multiplier)
  }
})

test('miss compensation, hit bounds, timed cover and hostile effects use the same channels as combat',()=>{
  const s=field([[4,4,'f']]),u=spawn(s,0,'infantry',4,4),v=spawn(s,1,'archer',4,5)
  const calc=extra=>M.ehpArmor(s,u,{...physical,...extra}).factor
  const d=(100-M.combatProfile(s,u).physicalDefense)/100
  close(calc({physicalAim:100,physicalStrikes:1}),1/(.98*d))
  close(calc({physicalAim:-100,physicalStrikes:1}),1/(.60*d))
  close(calc({physicalAim:-100,physicalStrikes:2}),1/(.64*d))
  assert.ok(calc({physicalStrikes:4})<calc({physicalStrikes:1}))
  assert.ok(calc({physicalRanged:1})>calc({physicalRanged:0}))
  const dawn=calc()
  s.round=2
  assert.ok(calc()>dawn)
  s.round=1
  assert.ok(M.act(s,{kind:'end'}))
  assert.ok(M.act(s,{kind:'skill',skill:'mark',id:v.id,target:u.id}))
  assert.ok(calc()<dawn)
})

test('direct skills check accuracy once and apply only the relevant resistance',()=>{
  const s=field([[4,4,'k']]),u=spawn(s,0,'infantry',4,4)
  u.gear='lamellar'
  const def=M.combatProfile(s,u)
  for(const key of ['physical','magic']){
    const direct=M.ehpArmor(s,u,{[key]:1,[key+'Skill']:1})
    const normal=M.ehpArmor(s,u,{[key]:1})
    const chance=M.hitChance(M.evasion(s,u),key==='magic'?8:0)
    close(direct.factor,10000/(chance*(100-def[key+'Defense'])))
    assert.ok(normal.factor>direct.factor)
    const blend=M.ehpArmor(s,u,{[key]:1,[key+'Skill']:.25})
    close(1/blend.factor,.75/normal.factor+.25/direct.factor)
  }
  close(M.ehpArmor(s,u,pure).hp,u.hp*100/M.hitChance(M.evasion(s,u),0))
  assert.ok(M.ehpArmor(s,u,physical).hp>M.ehpArmor(s,u,magic).hp)
  u.hp=1
  u.gear='phoenix'
  const a=M.ehpArmor(s,u)
  close(a.hp,a.factor*(u.hp+Math.ceil(M.stats(u).hp/2)))
  close(M.ehpArmor(s,{...u,hp:0}).hp,0)
})

test('pure hits bypass both defenses while evasion, caster aim and spell school still apply',()=>{
  const s=field([[4,4,'f']]),target=spawn(s,1,'infantry',4,4)
  const caster=spawn(s,0,'infantry',4,5)
  const value=id=>{
    caster.learned=[id]
    const mix=M.ehpMix(s,[caster])
    assert.ok(mix.pure>0)
    const chance=M.skillHitChance(s,caster,target,M.skills[id])
    const armor=M.ehpArmor(s,target,{...mix,physical:0,magic:0})
    close(armor.hp,target.hp*100/chance)
    close(armor.pure,100/chance)
    return armor.hp
  }
  const baseline=value('piercingtip')
  assert.ok(baseline>target.hp)
  assert.ok(value('soulshard')<baseline)
  target.gear='lamellar'
  close(value('piercingtip'),baseline)
  target.gear='cloak'
  assert.ok(value('piercingtip')>baseline)
  delete target.gear
  caster.effects=[{skill:'aim',until:3,source:caster.id}]
  assert.ok(value('piercingtip')<baseline)
  close(M.ehpArmor(s,target,{...pure,pureAim:100}).factor,100/98)
  close(M.ehpArmor(s,target,{...pure,pureAim:-100}).factor,100/60)
})

test('the school of an active attack determines aim independently of its damage channel',()=>{
  const s=field(),caster=spawn(s,0,'infantry',3,3),target=spawn(s,1,'infantry',3,4)
  for(const [key,id] of [['physical','swiftshot'],['magic','cinderfall']]){
    caster.learned=[id]
    const mix=M.ehpMix(s,[caster])
    assert.ok(mix[key+'Skill']>0)
    const a=M.ehpArmor(s,target,{...mix,magic:0,physical:0,[key]:1,[key+'Skill']:1})
    const chance=M.skillHitChance(s,caster,target,M.skills[id])
    close(a.factor,10000/(chance*(100-M.combatProfile(s,target)[key+'Defense'])))
  }
  const hero=spawn(s,0,'tempest',4,3,{hero:{id:'kolan',level:1,xp:0,talents:{}}})
  const mix=M.ehpMix(s,[hero])
  assert.ok(mix.magicSkill>0)
  close(mix.magicSkillAim,M.attackAim(s,hero)+8)
})

test('mix accounts for available spell types, one action budget, SP and a dead or duplicated contributor',()=>{
  const s=field(),u=spawn(s,0,'infantry',4,4,{learned:['swiftshot','cinderfall','soulshard']})
  const mix=M.ehpMix(s,[u])
  close(mix.physical+mix.magic+mix.pure,1)
  assert.ok(mix.physicalSkill>0&&mix.physicalSkill<1)
  assert.ok(mix.magic>0&&mix.pure>0)
  close(mix.magicSkill,1)
  assert.deepEqual(M.ehpMix(s,[u,{...u,hp:0}]),mix)
  for(const [key,amount] of Object.entries(M.ehpMix(s,[u,u])))close(amount,mix[key])
  const empty=M.ehpMix(s,[{...u,sp:0}])
  close(empty.physical,1)
  close(empty.physicalSkill+empty.magic+empty.pure,0)
})

test('72 opening rosters yield finite estimates without state writes or access to private combat rolls',()=>{
  for(const campaign of [undefined,'tide','grove','forge','sky','dusk']){
    for(let i=0;i<12;i++){
      const s=M.newGame(i,2026,[],{},undefined,undefined,1,3,campaign)
      if(s.fog)s.units=s.units.filter(u=>!u.side||M.explored(s,u))
      for(const key of ['seed','rng'])delete s[key]
      const snapshot=structuredClone(s)
      for(const key of ['seed','rng'])Object.defineProperty(s,key,{get(){throw Error('Private stream')}})
      for(const side of [0,1]){
        const mix=M.ehpMix(s,s.units.filter(u=>u.side!==side))
        for(const u of s.units)if(u.side===side){
          const armor=M.ehpArmor(s,u,mix)
          assert.ok(Object.values(armor).every(n=>Number.isFinite(n)&&n>0))
        }
      }
      assert.deepEqual(s,snapshot)
    }
  }
})
test('all 38 base recruits and every equipment profile leave normalized pressures finite',()=>{
  const s=field([[4,4,'f']]),u=spawn(s,0,'leader',4,4)
  const ally=spawn(s,0,'infantry',4,5)
  ally.training={mastery:'bulwark'}
  let count=0
  for(let race=0;race<6;race++)for(const type of M.rosterFor(race)){
    const actor=spawn(s,0,type,5,4)
    if(race===1)actor.twilight=true
    actor.hp=M.stats(actor).hp
    const mix=M.ehpMix(s,[actor])
    close(mix.physical+mix.magic+mix.pure,1)
    assert.ok(Object.values(mix).every(Number.isFinite))
    s.units.pop()
    count++
  }
  assert.equal(count,38)
  for(const [gear,item] of Object.entries(M.items)){
    if(item.kind!=='equip')continue
    u.gear=gear
    const mix=M.ehpMix(s,[u])
    for(const v of s.units){
      const armor=M.ehpArmor(s,v,mix)
      assert.ok(Object.values(armor).every(n=>Number.isFinite(n)&&n>0))
      close(armor.pure,100/M.hitChance(M.evasion(s,v),mix.pureAim??0))
    }
  }
})
