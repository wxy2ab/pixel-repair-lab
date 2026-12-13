import test from 'node:test'
import '../games/mistvale/atlas-v2.js'
import assert from 'node:assert/strict'
for (const name of ['campaign','legacy','units','creatures','abilities','heroes','studies','items',
  'scenarios','expeditions','puzzles','economy','tactics','engine','operations','wild','missions','stories','library'])
  await import('../games/mistvale/'+name+'.js')

const M = globalThis.MV
const town = (op,type,extra) => ({kind:'economy',op,type,...extra})
const build = type => town('build',type)
const craft = type => town('craft',type)
const upgrade = (s,type,branch) => town('upgrade',type,{index:M.economy.plotIndex(s,type),branch})
function funded(s = M.newGame(0,409)) {
  s.gold[0] = 500
  for (const key of Object.keys(M.ecoStock(s))) M.ecoStock(s)[key] = 200
  return s
}
function play(s,order) {
  const events = M.act(s,order)
  assert.ok(events,JSON.stringify(order))
  assert.ok(M.valid(structuredClone(s)))
  return events
}
function reject(s,order) {
  const before = structuredClone(s)
  assert.equal(M.act(s,order),null)
  assert.deepEqual(s,before)
}
const capital = town('capital','citadel')

test('each hall path discounts the actual gold price without changing material charges',()=>{
  for (const branch of [1,2]) {
    const s = funded()
    for (const type of ['hall','quarry','mill']) play(s,build(type))
    const offer = () => M.heroOffers(s).find(o=>o.id==='odan')
    for (let tier=2;tier<=4;tier++) {
      if (tier>2) play(s,capital)
      play(s,upgrade(s,'hall',branch))
      const discount = (tier-1)*(branch===1?2:1)
      assert.equal(offer().discount,discount)
      assert.deepEqual(offer().cost,{gold:14-discount,stone:2,metal:1})
    }
    const before = s.gold[0]
    play(s,{kind:'hireHero',hero:'odan'})
    assert.equal(s.gold[0],before-(branch===1?8:11))
    assert.equal(M.heroOffers(funded()).find(o=>o.id==='odan').cost.gold,14)
  }
})

test('hero gear needs an occupied armory of the right branch and tier, with exact resource costs',()=>{
  for (const [branch,second,last,other] of [[1,'sunlance','lionheart','moonaegis'],[2,'moonaegis','starveil','sunlance']]) {
    const s=funded()
    play(s,build('hall'))
    play(s,build('forge'))
    for (const key of ['oathblade','mistorb',second,last]) reject(s,craft(key))
    play(s,build('armory'))
    const make=key=>{
      const old={...M.ecoStock(s),gold:s.gold[0]}
      play(s,craft(key))
      assert.equal(s.bag[key],1)
      const now={...M.ecoStock(s),gold:s.gold[0]}
      const recipe=M.economy.recipes[key]
      for (const k of Object.keys(old)) assert.equal(old[k]-now[k],recipe.cost[k]??0)
    }
    make('oathblade')
    make('mistorb')
    reject(s,craft(second))
    play(s,upgrade(s,'armory',branch))
    make(second)
    reject(s,craft(other))
    play(s,capital)
    play(s,upgrade(s,'armory',branch))
    reject(s,craft(last))
    play(s,capital)
    play(s,upgrade(s,'armory',branch))
    make(last)
    reject(s,craft(other))
    const lord = s.units[0]
    play(s,{kind:'equip',id:lord.id,item:last})
    const before = M.stats(lord)
    play(s,town('train','temper',{id:lord.id}))
    if (branch===1) assert.equal(M.stats(lord).attacks[0].damage,before.attacks[0].damage+1)
    else assert.equal(M.stats(lord).heal,before.heal+5)
    const plot=M.mapOf(s).economy.plots[M.economy.plotIndex(s,'armory')]
    M.ecoArrive(s,{...plot,id:22,side:1},[])
    reject(s,craft('mistorb'))
    assert.equal(lord.gear,last)
    M.ecoArrive(s,{...plot,id:1,side:0},[])
    reject(s,craft(last))
    play(s,craft('oathblade'))
    assert.equal(M.townCounts(s).craft,5)
  }
})

test('insufficient stock and craft quotas cannot be bypassed by hero recipes',()=>{
  const s=funded(M.createExpedition({mode:'war',seed:88,townLimits:{craft:1}}))
  play(s,build('armory'))
  M.ecoStock(s).metal=1
  reject(s,craft('oathblade'))
  play(s,craft('mistorb'))
  reject(s,craft('mistorb'))
  assert.equal(M.townCounts(s).craft,1)
})

test('upgrading old six-site towns retains loose supplies, guarded cache coordinates and existing buildings',()=>{
  const fresh=M.oldFord(1,22)
  const s=structuredClone(fresh)
  const layout=M.mapOf(s).economy
  const p=layout.plots.find(p=>!p.home&&p.type==='hall')
  play(s,build('mill'))
  s.eco.originalDrops=true
  Object.assign(s.eco,M.openingCaches(s))
  const marker=M.guardTargets(s).find(c=>c.kind==='cache'&&!M.distance(c,p))
  assert.ok(marker)
  assert.ok(M.setWards(s,[M.defaultWard(s,marker)]))
  const goods=structuredClone(s.eco.caches)
  delete s.eco.originalDrops
  s.eco.sites.length=layout.originalPlots
  M.upgradeTown(s)
  M.upgradeTown(s)
  assert.ok(M.valid(s))
  assert.ok(M.valid(fresh))
  assert.ok(M.valid(s))
  assert.deepEqual(s.eco.caches,goods)
  assert.equal(s.eco.sites.length,layout.plots.length)
  assert.ok(M.economy.has(s,0,'mill'))
  reject(s,build('hall'))
  assert.ok(M.setWards(s,[]))
  M.ecoArrive(s,{...p,side:0,id:1},[])
  play(s,build('hall'))
  play(s,town('buy','wood'))
  play(s,build('armory'))
})
