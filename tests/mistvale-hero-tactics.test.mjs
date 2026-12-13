import test from 'node:test'
import assert from 'node:assert/strict'
for (const name of ['campaign','units','creatures','abilities','heroes','studies','items','economy','engine'])
  await import('../games/mistvale/'+name+'.js')

const M=globalThis.MV
const types=new Map(M.heroOffers(M.newGame(0,2026)).map(o=>[o.id,o.type]))

// A column of five positions, in order: rear, hero, screen (if any),
// foe and far. Prefix a helper with "-" to put it in the enemy army.
function field({us='infantry',foe='infantry',dist=1,from='.',to='.',rear,screen,far,hp,foeHP,effect,round=1}){
  const rows=Array.from({length:9},()=>Array(9).fill('.'))
  rows[3][4]=from
  rows[3+dist][4]=to
  const tiles=rows.map(row=>row.join(''))
  const map={w:9,h:9,tiles,layers:[0,1].map(z=>({w:9,h:9,tiles,z})),
    gold:[0,0],limit:10,mission:'commander',portals:[],recruits:[],loot:[],spawns:[
      {type:'leader',side:0,x:0,y:0},{type:'leader',side:1,x:8,y:8},
    ]}
  const s=M.newGame(M.chapters.push(map)-1,2026)
  s.round=round
  const place=(name,y)=>{
    if(!name)return
    if(name==='regent')return Object.assign(s.units[0],{x:4,y})
    const side=Number(name.startsWith('-'))
    const id=name.replace(/^-/,'')
    const type=types.get(id)??id
    if(types.has(id))(s.hired??=[]).push(id)
    const hero=types.has(id)?{id,origin:100,level:1,xp:0,talents:{}}:undefined
    return M.spawn(s,{x:4,y,type,hero,side})
  }
  const a=place(us,3),b=place('-'+foe,3+dist)
  const helper=place(rear,2)
  place(screen,4)
  const spotter=place(far,4+dist)
  if(hp)a.hp=hp
  if(foeHP)b.hp=foeHP
  if(effect)b.effects=[{skill:effect,source:a.id,until:2}]
  return {s,a,b,helper,spotter}
}

function strike({s,a,b},direction='out'){
  const reverse=direction==='in'||direction==='retaliate'
  const [first,second]=reverse?[b,a]:[a,b]
  const pair=M.forecast(s,first,second,M.stats(first).attacks[0])
  return direction==='in'||direction==='out'?pair.attacker:pair.defender
}
const names=t=>t.tactics.map(e=>e.label.zh)
const cases=[
  // id, amount, direction, eligible position, change that removes the bonus, optional stat
  ['regent',14,'retaliate',{rear:'regent',foe:'rider'},{foe:'infantry'}],
  ['odan',-18,'in',{us:'odan',rear:'-archer'},{rear:'archer'}],
  ['feye',18,'out',{us:'feye',from:'f',dist:3},{dist:2}],
  ['mira',-16,'in',{rear:'mira',from:'b'},{from:'.'}],
  ['sol',16,'out',{us:'sol',far:'-infantry',dist:2},{far:'infantry'}],
  ['lark',16,'out',{us:'lark',from:'r'},{far:'-infantry'}],
  ['ves',18,'out',{rear:'ves',foe:'ironwall'},{us:'mage'}],
  ['bran',18,'retaliate',{us:'bran',from:'c'},{from:'.'}],
  ['ryn',14,'out',{us:'ryn',rear:'infantry',dist:2},{rear:'archer'}],
  ['alen',-16,'in',{rear:'alen',hp:17},{hp:18}],
  ['lyra',18,'out',{us:'lyra',to:'k'},{to:'h'}],
  ['syl',18,'out',{us:'syl',from:'f'},{to:'f'}],
  ['ilia',-16,'in',{rear:'ilia',from:'f',foe:'archer',dist:2},{from:'.'}],
  ['cael',14,'out',{us:'cael',far:'infantry'},{far:'thornbow'}],
  ['durn',20,'out',{us:'durn',far:'archer'},{foe:'mage'}],
  ['briga',-18,'in',{rear:'briga',foe:'mage'},{us:'archer'}],
  ['naro',20,'out',{us:'naro',from:'w',foe:'tidelance'},{to:'w'}],
  ['neva',18,'out',{us:'neva',effect:'haze',dist:2},{effect:undefined}],
  ['toru',-14,'in',{us:'archer',screen:'toru',foe:'archer',dist:2},{foe:'mage'}],
  ['kiri',16,'out',{us:'archer',far:'kiri',dist:2},{dist:1}],
  ['aela',-14,'receive',{rear:'aela'},{rear:undefined}],
  ['orik',20,'out',{us:'orik',rear:'-archer'},{rear:'archer'}],
  ['redon',11,'out',{rear:'redon',foe:'ironwall'},{foe:'infantry'},'accuracy'],
  ['saven',18,'out',{us:'saven',foeHP:15},{foeHP:16}],
  ['ivny',-14,'in',{us:'ivny',round:4},{round:3},'accuracy'],
  ['velan',20,'out',{us:'velan',foe:'mage',dist:2,screen:'-infantry'},{screen:'-archer'}],
  ['tavi',-11,'in',{us:'priest',rear:'tavi'},{us:'mage'},'accuracy'],
  ['korm',16,'out',{us:'korm',rear:'ironwall'},{rear:'rider'}],
  ['berko',18,'out',{us:'berko',to:'h'},{from:'h',to:'.'}],
  ['heisa',12,'out',{us:'archer',dist:2,rear:'heisa',to:'b'},{to:'r'},'accuracy'],
  ['lotu',20,'retaliate',{us:'lotu'},{far:'-archer'}],
  ['yalna',10,'out',{us:'archer',dist:2,far:'yalna'},{foeHP:29},'accuracy'],
]

test('the lord and all field specialists have distinct bilingual tactics with a combat trigger',()=>{
  const fieldHeroes=['regent',...types.keys()].filter(id=>M.heroTactic(id)?.kind==='field')
  assert.equal(fieldHeroes.length,32)
  assert.deepEqual(new Set(cases.map(row=>row[0])),new Set(fieldHeroes))
  for(const lang of ['zh','en']){
    const names=cases.map(([id])=>M.heroTactic(id).name[lang])
    assert.equal(new Set(names).size,cases.length)
  }
  for(const [id,percent,direction,ready,change,stat] of cases){
    const info=M.heroTactic(id)
    for(const lang of ['zh','en']){
      assert.ok(info.name[lang])
      const unit=stat==='accuracy'?(lang==='zh'?' 个百分点':' accuracy points'):'%'
      assert.ok(info.description[lang].includes((percent<0?'−':'+')+Math.abs(percent)+unit),id)
    }
    const pos=field(ready)
    assert.ok(M.valid(pos.s),id)
    const before=structuredClone(pos.s)
    const hit=strike(pos,direction)
    const row=hit.tactics.find(e=>e.label.zh===info.name.zh)
    assert.deepEqual(row,{label:info.name,percent,...(stat?{stat}:{})},id)
    if(stat==='accuracy'){
      assert.equal(hit.aim,percent,id)
      assert.equal(hit.accuracy,percent,id)
      assert.equal(hit.chance,Math.max(60,Math.min(98,100-hit.evade+percent)),id)
      assert.equal(strike(field({...ready,...change}),direction).aim,0,id)
    }
    assert.deepEqual(pos.s,before,id)
    assert.ok(!names(strike(field({...ready,...change}),direction)).includes(info.name.zh),id)
  }
})

test('field specialists distinguish the opening strike from the counter and the surface from the Depths',()=>{
  for(const [id,ready] of [
    ['saven',{us:'saven',foeHP:15}],
    ['lotu',{us:'lotu'}],
    ['yalna',{far:'yalna'}],
  ]){
    const pos=field(ready)
    const label=M.heroTactic(id).name.zh
    assert.equal(names(strike(pos)).includes(label),id!=='lotu',id)
    assert.equal(names(strike(pos,'retaliate')).includes(label),id==='lotu',id)
  }
  const mine=field({us:'berko'})
  mine.a.z=mine.b.z=1
  assert.ok(names(strike(mine)).includes(M.heroTactic('berko').name.zh))
  mine.a.z=mine.b.z=0
  assert.ok(!names(strike(mine)).includes(M.heroTactic('berko').name.zh))
})

test('screen penetration offsets part of cover and a pilot changes hit chance without changing damage',()=>{
  const volley=field({us:'velan',foe:'mage',dist:2,screen:'-infantry'})
  const covered=strike(volley)
  volley.s.units.find(u=>u.y===4).z=1
  assert.equal(strike(volley).multiplier-covered.multiplier,5)
  const crossing=field({us:'archer',dist:2,rear:'heisa',to:'w',foe:'tidelance'})
  const aimed=strike(crossing)
  crossing.helper.z=1
  const unassisted=strike(crossing)
  assert.equal(aimed.damage,unassisted.damage)
  assert.equal(aimed.chance,Math.min(98,unassisted.chance+12))
  assert.ok(aimed.chance>unassisted.chance)
})

test('the strongest eligible tactic wins, and neither a different layer nor an inactive debuff grants a bonus',()=>{
  const pos=field({us:'ryn',dist:2,rear:'infantry',far:'kiri'})
  const mark=M.heroTactic('kiri').name.zh,volley=M.heroTactic('ryn').name.zh
  assert.ok(names(strike(pos)).includes(mark))
  assert.ok(!names(strike(pos)).includes(volley))
  pos.spotter.z=1
  assert.ok(!names(strike(pos)).includes(mark))
  assert.ok(names(strike(pos)).includes(volley))
  const mist=field({us:'neva',effect:'haze',dist:2})
  mist.s.round=3
  assert.ok(!names(strike(mist)).includes(M.heroTactic('neva').name.zh))
})

test('the attack actually used controls the tactic, including a bonded hero and a reload',()=>{
  const pos=field({us:'feye',dist:3,from:'f',foe:'ironwall'})
  const {s,a,b}=pos
  const label=M.heroTactic('feye').name.zh
  a.hero.bond={type:'mage',branch:1}
  assert.ok(!names(strike(pos)).includes(label))
  a.hero.bond={type:'archer',branch:1}
  const roundtrip=JSON.parse(JSON.stringify(s))
  assert.ok(M.valid(roundtrip))
  const preview=M.preview(roundtrip,a.id,b.id,0).attacker
  assert.ok(names(preview).includes(label))
  const events=M.act(roundtrip,{kind:'attack',id:a.id,target:b.id,attack:0})
  const hit=events.find(e=>e.kind==='strike'&&e.damage)
  assert.equal(hit.damage,preview.damage)
  assert.ok(M.valid(roundtrip))
})
