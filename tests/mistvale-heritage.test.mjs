import test from 'node:test'
import assert from 'node:assert/strict'
for (const file of ['campaign','tide-early','tide-middle','tide-finale','grove','forge','sky','dusk','dusk-early','dusk-middle','dusk-finale',
  'atlas-v2','legacy','units','creatures','abilities','heroes','studies','hero-ai','items','gear-advisor','pack-gear','scenarios','expeditions',
  'puzzles','economy','tactics','engine','operations','chronicles','tide','tide-ai','wild','missions','stories','library','transport','domains','world','fog-chapters','fog'])
  await import('../games/mistvale/' + file + '.js')
const M = globalThis.MV
const order = (op, type, extra = {}) => ({kind:'economy', op, type, ...extra})
const empire = (race = 0, extra = {}) => {
  const s = race === 1 ? M.startBook('dusk', 0, 1, 2026) :
    M.createExpedition({mode:'city', seed:74, sides:2, race, project:'either', ...extra})
  s.gold[0] = 2000
  for (const k of Object.keys(M.ecoStock(s))) M.ecoStock(s)[k] = 500
  return s
}

const saved = s => JSON.parse(JSON.stringify(s))
function play(s, action) {
  const events = M.act(s, action)
  assert.ok(events, JSON.stringify(action))
  assert.ok(M.valid(saved(s)), JSON.stringify(action))
  return events[0]
}
function blocked(s, action) {
  const before = structuredClone(s)
  assert.equal(M.act(s, action), null, JSON.stringify(action))
  assert.deepEqual(s, before)
}
function capital(s) {
  for (const type of Object.keys(M.ecoBuildings)) play(s, order('build', type))
  for (const level of [2, 3, 4]) play(s, order('capital', 'citadel', {level}))
}
const upgrade = (s, type, level, branch = 1) => order('upgrade', type,
  {index:M.economy.plotIndex(s, type), branch, level})
const national = (s, level) => order('heritage', M.heritagePlan(s).type, {level})
const caps = { mill:4, quarry:4, market:4, hall:4, forge:5, armory:5, academy:6, sanctum:6 }
const specialties = ['academy','sanctum','academy','forge','sanctum','armory']
const buildings = ['dawnBastion','duskCrypt','groveOak','forgeVault','tideReef','skySpire']

test('six factions have distinct capital buildings and exactly one specialty on both paths', () => {
  for (const race of buildings.keys()) for (const branch of [1,2]) {
    const s = empire(race)
    const plan = M.heritagePlan(s)
    assert.equal(plan.type, buildings[race])
    assert.equal(plan.specialty, specialties[race])
    const initial = M.economy.production(s)
    blocked(s, order('heritage', buildings[(race + 1) % 6]))
    blocked(s, national(s, 2))
    play(s, national(s, 1))
    assert.equal(M.ecoCount(s), 0)
    assert.deepEqual(M.economy.production(s), Object.fromEntries(Object.entries(initial).map(
      ([key, value]) => [key, value + (plan.stages[0].output[key] ?? 0)])))
    blocked(s, national(s, 2))
    capital(s)
    play(s, national(s, 2))
    for (const [type, max] of Object.entries(caps)) {
      assert.equal(M.buildingCap(s, type), max + Number(type === plan.specialty))
      for (let n=2; n<=max; n++) play(s, upgrade(s,type,n,branch))
      blocked(s, upgrade(s,type,max+1,branch))
    }
    const before = M.economy.production(s)
    play(s, national(s, 3))
    const after = M.economy.production(s)
    for (const key in before)
      assert.equal(after[key] - before[key], (plan.stages[2].output[key] ?? 0) - (plan.stages[1].output[key] ?? 0))
    blocked(s, national(s,4))
    const type = plan.specialty, peak = caps[type] + 1
    blocked(s, upgrade(s,type,peak,3-branch))
    play(s, upgrade(s,type,peak,branch))
    blocked(s, upgrade(s,type,peak+1,branch))
    for (const [id, spec] of Object.entries(M.economy.recipes)) if (spec.level >= 5) {
      const craft = order('craft',id)
      if (spec.branch ? spec.branch === branch : spec.race === race) {
        play(s,craft)
        assert.equal(s.bag[id],1)
      } else blocked(s,craft)
    }
    const forged = saved(s)
    forged.eco.heritage[0].level = 2
    assert.equal(M.valid(forged),false)
    forged.eco.heritage[0] = {...s.eco.heritage[0],type:buildings[(race+1)%6]}
    assert.equal(M.valid(forged),false)
    const target = upgrade(s,type,peak,branch).index
    const plot = M.mapOf(s).economy.plots[target]
    const enemy = s.units.find(u=>u.side===1)
    M.ecoArrive(s,{...enemy,...plot,side:1,guard:false},[])
    assert.deepEqual(s.eco.sites[target], {type,side:1,branch:0,level:1})
    assert.equal(M.heritageLevel(s,1),0)
    assert.equal(M.heritageLevel(s,0),3)
  }
})

test('legacy saves, chapter overrides, resource costs and construction limits', () => {
  const s = empire(0, {townLimits:{build:1}})
  assert.ok(!s.eco.heritage && M.valid(saved(s)))
  const home = M.economy.keep(s,0), foe = s.units.find(u=>u.side)
  const start = {...foe}
  Object.assign(foe, {x:home.x,y:home.y,z:home.z})
  blocked(s,national(s,1))
  Object.assign(foe,start)
  const stock = M.ecoStock(s), cost = M.heritagePlan(s).stages[0].cost
  stock.wood = cost.wood - 1
  blocked(s,national(s,1))
  stock.wood++
  play(s,national(s,1))
  assert.equal(stock.wood,0)
  assert.equal(M.townCounts(s).build,1)
  blocked(s,order('build','quarry'))
  const tour = M.tour(2026)
  for(const [chapter,race] of [5,3,4,2].entries()) {
    const game = M.createExpedition(tour,chapter)
    assert.equal(M.townRace(game),race)
    assert.equal(M.heritagePlan(game).type,buildings[race])
  }
})

test('specialist drills use separate slots and only reward the relevant positions', () => {
  for (const race of [0,2]) {
    const s = empire(race), branch = race === 0 ? 1 : 2
    capital(s)
    for (const n of [1,2,3]) play(s,national(s,n))
    const [u,v] = s.units, hp = u.hp, mp = M.stats(u).mp
    const mastery = branch===1?'pursuit':'bulwark', legacy = race===0?'standard':'thornwatch'
    const train = type => order('train',type,{id:u.id})
    for (const n of [2,3,4,5]) play(s,upgrade(s,'academy',n,branch))
    blocked(s,train(branch===1?'bulwark':'pursuit'))
    play(s,train(mastery))
    assert.equal(u.hp,hp+(branch===2?6:0))
    assert.equal(M.stats(u).mp,mp+(branch===1?1:0))
    blocked(s,train('exploit'))
    play(s,upgrade(s,'academy',6,branch))
    play(s,train('exploit'))
    blocked(s,train(legacy))
    play(s,upgrade(s,'academy',7,branch))
    play(s,train(legacy))
    blocked(s,train(race===0?'thornwatch':'standard'))
    const labels = extra => {
      const found = []
      M.townTactics({s,unit:u,target:{...v,side:1},allies:[],protectors:[],from:'.',to:'.',...extra},
        (label,p,stat)=>found.push([label.en,p,stat]))
      return found
    }
    const active = labels({from:'f',counter:10,allies:[v,v]})
    const inactive = labels({protectors:[v]})
    for(const id of ['exploit',legacy]) {
      const en = M.economy.courses[id].name.en
      assert.ok(active.some(([label])=>label===en))
      assert.ok(!inactive.some(([label])=>label===en))
    }
    assert.ok(active.some(([,p,stat])=>p===8 && stat==='accuracy'))
  }
})

test('a banner changes the actual attack forecast only while a friendly unit is adjacent', () => {
  const s = empire(0, {mode:'war',project:'off',fog:'off'})
  const [a, support] = s.units, defender = s.units.find(u => u.side === 1)
  Object.assign(a, {x:4,y:4})
  Object.assign(defender, {x:5,y:4})
  Object.assign(support, {x:3,y:4})
  const forecast = () => M.preview(s,a.id,defender.id,0).attacker
  const base = forecast()
  play(s,national(s,1))
  assert.equal(forecast().multiplier,base.multiplier+5)
  assert.ok(forecast().tactics.some(t => t.label.en==='Banner camp' && t.percent===5))
  Object.assign(support, {x:2,y:4})
  assert.equal(forecast().multiplier,base.multiplier)
})

test('each faction benefits only on its own tactical trigger and bonuses replace previous tiers', () => {
  const cases = [
    [{allies:[{}]},13], [{round:3},18], [{to:'f'},-18,true],
    [{to:'h'},-15,true], [{from:'w'},12], [{distance:3},14],
  ]
  for(const [race,[on,amount,defending]] of cases.entries()){
    const s = empire(race)
    capital(s)
    for (const n of [1,2,3]) play(s,national(s,n))
    const bonus = extra => {
      const found=[]
      M.townTactics({s:{...s,round:extra.round??1},unit:{side:defending?1:0},target:{side:defending?0:1},
        allies:[],protectors:[],distance:1,from:'.',to:'.',...extra}, (label,p,stat)=>found.push([label.en,p,stat]))
      return found
    }
    assert.deepEqual(bonus({}),[])
    assert.deepEqual(bonus(on),[[M.heritagePlan(s).stages[2].name.en,amount,race===4?'accuracy':undefined]])
  }
})

test('full hero management can learn a sanctum spell and equip a Skywing masterwork', () => {
  const s = empire(5, {mode:'war',project:'off',fog:'off'})
  capital(s)
  for (const n of [1,2,3]) play(s,national(s,n))
  for (const type of ['sanctum','armory']) {
    for (let n=2;n<=M.buildingCap(s,type);n++) play(s,upgrade(s,type,n,2))
  }
  for(let n=0;n<8;n++){
    const move=M.heroAI(s,{heroMode:'full'})
    if(!move)break
    play(s,move)
  }
  assert.ok(s.units.some(u=>u.learned?.includes('valorchant')))
  assert.ok(s.units.some(u=>u.gear==='jetstream'))
  assert.equal(M.carryItems(s).jetstream,1)
})

test('the economic AI can reach a specialty, train and craft without an endless action loop', () => {
  const s=empire(3,{mode:'war',project:'off'})
  s.round=4
  const moves=[]
  while(moves.length<85) {
    const a=M.ecoAI(s,{heroMode:'full'})
    if(!a)break
    play(s,a)
    moves.push(a)
  }
  assert.ok(moves.length<85)
  assert.equal(M.heritageLevel(s),3)
  assert.ok(M.economy.has(s,0,'forge',0,6))
  assert.equal(s.bag.deepheart,1)
  assert.ok(moves.some(a=>a.op==='train' && a.type==='exploit'))
})
