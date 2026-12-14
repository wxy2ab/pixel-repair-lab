import test from 'node:test'
import assert from 'node:assert/strict'

for (const file of ['campaign','units','creatures','abilities','heroes','studies','items','economy','engine']) {
  await import('../games/mistvale/'+file+'.js')
}
const M=globalThis.MV
const tiles=Array(10).fill('.'.repeat(10))
const chapter=M.chapters.push({
  w:10,h:10,tiles,layers:[{z:0,tiles,w:10,h:10}],mission:'commander',gold:[0,0],limit:10,
  portals:[],loot:[],recruits:[],veterans:[],
  spawns:[{x:0,y:0,z:0,side:0,type:'leader'},{x:9,y:9,z:0,side:1,type:'leader'}],
})-1
function setup(offense,defense){
  const s=M.newGame(chapter,2026)
  const a=M.spawn(s,{side:0,x:4,y:4,z:0,...offense})
  const b=M.spawn(s,{side:1,x:4,y:5,z:0,...defense})
  return {s,a,b,forecast:(i=0)=>M.forecast(s,a,b,M.stats(a).attacks[i])}
}
const status=skill=>({skill,until:2,source:1})

test('every regular, reversed, neutral and campaign lord rank has a distinct combat profile and armor growth',t=>{
  const all=[
    ...M.unitTypes.map(type=>({type,side:0})),
    ...['leader','infantry','archer','priest','rider','mage'].map(type=>({type,side:0,twilight:true})),
    {type:'leader',side:0,tideLord:true},
    ...['grove','forge','sky','dusk'].map(bookLord=>({type:'leader',side:0,bookLord})),
  ]
  assert.equal(all.length,63)
  const rates=[],specialists=[],clans=new Set()
  for(const u of all){
    const versions=[0,1,2].map(branch=>M.baseRank({...u,branch}))
    for(const [branch,r] of versions.entries()){
      const id=r.name.en
      for(const [k,lo,hi] of [['crit',4,24],['magicCrit',1,6],['physicalDefense',0,22],['magicDefense',0,20]]){
        assert.ok(Number.isInteger(r[k])&&r[k]>=lo&&r[k]<=hi,id+' '+k)
      }
      assert.ok(r.crit>r.magicCrit,id)
      assert.ok(r.physicalDefense>=versions[0].physicalDefense&&r.magicDefense>=versions[0].magicDefense,id)
      if(branch)assert.ok(r.physicalDefense+r.magicDefense>versions[0].physicalDefense+versions[0].magicDefense,id)
      if(r.critSpecialist){
        assert.ok(r.attacks.some(a=>!a.magic),id)
        specialists.push(id)
        if(!M.neutralClan(u))clans.add(M.clanOf(u))
      }
      rates.push(r)
    }
  }
  assert.equal(clans.size,6)
  assert.ok(specialists.length>=12)
  t.diagnostic(rates.length+' ranks, '+specialists.length+' specialists')
})

test('level milestones and a cross-faction bond borrow critical style without inheriting armor or counting gear twice',()=>{
  const u={side:0,type:'leader',hero:{id:'regent',xp:0,talents:{},level:1}}
  const base=M.stats(u)
  for(const level of [1,4,5,9,10,19,20,25,59,60]){
    u.hero.level=level
    const r=M.stats(u)
    assert.equal(r.physicalDefense,base.physicalDefense+Math.floor(level/5))
    assert.equal(r.magicDefense,base.magicDefense+Math.floor(level/5))
    assert.equal(r.crit,base.crit+Math.floor(level/10))
    assert.equal(r.magicCrit,base.magicCrit+Math.floor(level/20))
  }
  u.hero.bond={type:'infantry',branch:2,twilight:true}
  u.gear='keenlens'
  const bonded=M.combatProfile(null,u)
  assert.equal(bonded.critSpecialist,true)
  assert.equal(bonded.crit,20+6+10)
  assert.equal(bonded.magicCrit,3+3+10)
  assert.equal(bonded.physicalDefense,base.physicalDefense+12)
  assert.equal(bonded.magicDefense,base.magicDefense+12)
  assert.equal(bonded.physicalDamage,14)
  delete u.hero.bond
  assert.equal(M.stats(u).critSpecialist,false)
})

test('the same two units use the appropriate armor and crit profile for each weapon and reply',()=>{
  const {s,a,b,forecast}=setup({type:'mage'},{type:'priest'})
  const before=structuredClone(s)
  for(const i of [0,1]){
    const {attacker:p,defender:q}=forecast(i)
    for(const [hit,source,target] of [[p,a,b],[q,b,a]]){
      const magic=i===0
      assert.equal(hit.damageType,magic?'magic':'physical')
      assert.equal(hit.impactReasons[0].crit,M.baseRank(source)[magic?'magicCrit':'crit'])
      assert.equal(hit.resistance,M.baseRank(target)[magic?'magicDefense':'physicalDefense'])
      assert.equal(hit.damage,Math.max(1,Math.round(hit.base*hit.multiplier/100)))
    }
  }
  assert.deepEqual(s,before)
  b.effects=[status('ironlayers')]
  assert.equal(forecast().attacker.resistance,10)
  assert.equal(forecast(1).attacker.resistance,36)
  b.effects=[status('spellguard')]
  assert.equal(forecast().attacker.resistance,46)
  assert.equal(forecast(1).attacker.resistance,0)
})

test('a physical specialist exploits the opening once, including a combined pincer and armor break',()=>{
  const {s,a,b,forecast}=setup({type:'infantry',branch:2},{type:'infantry'})
  const exploit=p=>p.impactReasons.filter(r=>r.label.en==='Exploit opening').map(r=>r.crit)
  assert.deepEqual(exploit(forecast().attacker),[])
  b.effects=[status('runesplit')]
  assert.deepEqual(exploit(forecast().attacker),[])
  b.effects=[status('leverage')]
  assert.deepEqual(exploit(forecast().attacker),[5])
  M.spawn(s,{side:0,type:'infantry',x:4,y:6,z:0})
  const p=forecast().attacker
  assert.ok(p.impactReasons.some(r=>r.label.en==='Pincer'))
  assert.deepEqual(exploit(p),[5])
  assert.deepEqual(exploit(M.skillImpact(s,a,b,8,{damageType:'magic'})),[])
  a.effects=[status('deadeye')]
  a.gear='keenlens'
  assert.equal(M.combatProfile(s,a).crit,45)
  const boosted=forecast().attacker
  // A counter-class defender still suppresses three points at the cap.
  assert.equal(boosted.crit,42)
  assert.equal(boosted.impactReasons.reduce((n,r)=>n+r.crit,0),42)
  assert.ok(boosted.precision<=12)
})

test('resistance and damage caps stop armor stacking, amplification and repeated debuffs from breaking forecasts',()=>{
  const {s,a,b}=setup({type:'mage'},{type:'ironwall',branch:1})
  const impact=damageType=>M.skillImpact(s,a,b,20,{damageType})
  b.gear='lamellar'
  b.effects=[status('ironlayers')]
  assert.equal(impact('physical').resistance,55)
  assert.equal(impact('physical').damage,9)
  assert.equal(impact('magic').resistance,8)
  b.effects=[status('runesplit')]
  delete b.gear
  assert.equal(impact('magic').resistance,-30)
  assert.equal(impact('magic').damage,26)
  a.gear='moonquartz'
  a.effects=[status('manaflow')]
  const magic=impact('magic')
  assert.ok(magic.damageBonus>0&&magic.damageBonus<=60)
  const before=impact('true')
  assert.deepEqual([before.damageType,before.resistance,before.damageBonus,before.damage],['true',0,0,20])
  assert.equal(before.expected,20*before.chance/100)
  a.effects=[status('rally')]
  assert.deepEqual(impact('true'),{...before,damageBonus:20,damage:24,expected:24*before.chance/100})
  b.hp=7
  assert.equal(impact('true').damage,7)
})
