import assert from 'node:assert/strict'
import test from 'node:test'
import { readFileSync } from 'node:fs'
import { runInNewContext } from 'node:vm'

for (const name of ['campaign','dusk','atlas-v2','legacy','units','creatures','abilities','heroes','studies',
  'hero-ai','items','scenarios','expeditions','puzzles','economy','tactics','engine','operations','chronicles',
  'wild','missions','stories','library']) {
  await import('../games/mistvale/' + name + '.js')
}
const M = globalThis.MV
// Keep the recruitment and save tests independent of any chapter's story triggers.
M.duskChapter({
  duskIndex:1, theme:'eclipse', w:16, h:12, limit:16, hardLimit:12, gold:[500,100],
  goal:{zh:'16 回合',en:'round 16'}, home:[2,6], keep:[13,6], vets:[[3,9],[4,9]],
  allies:[['mage',5,6],['archer',5,7],['priest',4,5],['infantry',4,7],['rider',4,4],['ironwall',2,9]],
  enemy:[['mage',7,6],['archer',7,7],['rider',10,7]], guards:[],
  recruits:['infantry','mage','rider','priest','archer','ironwall'], enemies:['mage','rider'],
  villages:[[7,3],[8,9]], fragments:[[5,2],[12,2],[12,9]], goods:[], vault:['crown',9,5],
  ambush:[[2,[['priest',12,8]]]], plan:[()=>{}]
}, {
  init(s){ s.quest = {visits:0} },
  valid(s){ return s.quest.visits === 0 },
  progress(){ return {current:0,required:1} }
})
const start = (carry=[]) => M.startBook('dusk',0,1,2026,carry)
const save = s => JSON.parse(JSON.stringify(s))
function play(s,action) {
  const events = M.act(s,action)
  assert.ok(events,JSON.stringify(action))
  assert.ok(M.valid(save(s)),JSON.stringify(action))
  return events
}
const troop = (s,type,side=0) => s.units.find(u => u.type === type && u.side === side)

test('Duskborn and Dawnfolk exchange rosters, portraits and skills while orders still follow ownership',()=>{
  const ui = {...M}
  runInNewContext(readFileSync(new URL('../games/mistvale/ui.js',import.meta.url),'utf8'),{MV:ui,Image:class {}})
  const s = start()
  assert.ok(M.valid(save(s)))
  for (const type of ['leader','mage','infantry','archer','priest','rider']) {
    for (const side of [0,1]) for (const branch of [0,1,2]) {
      const unit = {type,side,branch}
      const other = {...unit,side:1-side}
      const preview = M.twilightUnit(s,unit)
      assert.equal(preview.side,side)
      assert.equal(M.clanOf(preview),1-side)
      assert.equal(ui.index(preview),ui.index(other))
      assert.equal(M.twilightUnit({campaign:'sky'},unit),unit)
      if (type === 'leader' && side === 0) continue
      assert.equal(ui.portrait(preview),ui.portrait(other))
      assert.deepEqual(M.baseRank(preview),M.baseRank(other))
      assert.deepEqual(M.abilities(preview),M.abilities(other))
    }
  }
  assert.equal(troop(s,'ironwall').twilight,undefined)
  assert.equal(M.clanOf(troop(s,'ironwall')),3)
  const ally = troop(s,'mage'), enemy = troop(s,'mage',1)
  const cast = (u,v,skill) => ({ kind:'skill', id:u.id, target:v.id, skill })
  assert.equal(M.act(s,cast(enemy,ally,'haze')),null)
  assert.equal(M.act(s,cast(ally,enemy,'haze')),null)
  play(s,cast(ally,enemy,'weaken'))
  play(s,{kind:'end'})
  play(s,cast(enemy,ally,'haze'))
  play(s,{kind:'end'})
  assert.equal(M.baseRank(troop(s,'priest',1)).name.en,'Sun Priest')
})

test('Cinder can specialize for long-range night strikes or support and cleansing',()=>{
  const s = start(), lord = troop(s,'leader')
  assert.equal(M.heroInfo(lord).name.en,'Cinder')
  assert.equal(M.baseRank(lord).name.zh,'烬灯 · 引魂人')
  assert.equal(M.heroPromotion(s,lord,{style:'raider'}),1)
  assert.equal(M.heroPromotion(s,lord,{style:'warden'}),2)
  for (const branch of [1,2]) {
    const game = save(s), ruler = troop(game,'leader')
    ruler.xp = M.stats(ruler).xp
    play(game,{kind:'promote',id:ruler.id,branch})
    const rank = M.stats(ruler)
    if (branch === 1) {
      assert.equal(rank.reach,3)
      assert.ok(M.abilities(ruler).includes('fracture'))
      assert.equal(M.auraOf(ruler).stat,'accuracy')
    } else {
      assert.equal(rank.heal,8)
      assert.deepEqual(M.abilities(ruler),['heal','ward'])
      assert.equal(M.auraOf(ruler).stat,'evade')
    }
    const next = start(M.veterans(game,[]))
    assert.ok(M.valid(save(next)))
    assert.equal(M.baseRank(troop(next,'leader')),M.baseRank(ruler))
  }
})

test('Duskborn recruitment, allegiance, time bonuses and save checks follow the selected campaign',()=>{
  const s = start()
  const recruit = side => {
    const [event] = play(s,{kind:'recruit',type:'rider',...M.recruitCells(s)[0]})
    const u = s.units.find(v=>v.id===event.id)
    assert.equal(u.side,side)
    assert.equal(M.stats(u).name.en,side?'Griffin Rider':'Nightwing')
    assert.equal(M.stats(u).mobility.water,'soar')
    const attack = M.stats(u).attacks[0]
    for (const round of [1,2,3,4]) {
      const base = M.attackDamage({...s,round:1},u,attack)
      assert.equal(M.attackDamage({...s,round},u,attack)-base,round===(side?2:4)?Math.round(attack.damage*1.25)-attack.damage:0)
    }
  }
  recruit(0)
  play(s,{kind:'end'})
  recruit(1)
  const forged = save(s)
  delete troop(forged,'mage').twilight
  assert.equal(M.valid(forged),false)
  const original = M.newGame(0,2026)
  assert.equal(M.stats(troop(original,'infantry')).name.en,'Footguard')
  troop(original,'infantry').twilight=true
  assert.equal(M.valid(original),false)
})

test('a guest hero can carry a Duskborn weapon bond without changing clan',()=>{
  const s = start()
  for (const k in M.ecoStock(s)) M.ecoStock(s)[k] = 100
  play(s,{kind:'economy',op:'build',type:'hall'})
  const offer = M.heroOffers(s).find(v=>v.id==='sethi')
  play(s,{kind:'hireHero',hero:'sethi'})
  const mage = s.units.find(u=>u.hero?.id==='sethi')
  assert.equal(M.baseRank(mage).name.en,'Grave Mage')
  assert.deepEqual(M.stats(mage).attacks,offer.rank.attacks)
  assert.ok(M.abilities(mage).includes('weaken'))
  play(s,{kind:'hireHero',hero:'odan'})
  play(s,{kind:'end'})
  play(s,{kind:'end'})
  const hero = s.units.find(u=>u.hero?.id==='odan')
  const row = M.heroBonds(s,hero).find(b=>b.type==='archer')
  assert.equal(row.name.en,'Gloom Archer')
  play(s,{kind:'bond',id:hero.id,type:row.type,branch:row.branch})
  assert.deepEqual(M.stats(hero).attacks,row.attacks)
  const next = start(M.veterans(s,[hero.id]))
  assert.ok(M.valid(save(next)))
  const returning = next.units.find(u=>u.hero?.id==='odan')
  assert.equal(M.clanOf(returning),3)
  assert.deepEqual(M.stats(returning).attacks,row.attacks)
  delete returning.hero.bond.twilight
  assert.equal(M.valid(next),false)
})
