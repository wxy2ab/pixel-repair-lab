import test from 'node:test'
import assert from 'node:assert/strict'
import {existsSync} from 'node:fs'
import {join} from 'node:path'
import {runInNewContext} from 'node:vm'
import {open} from '../scripts/mistvale-v138-ffa.mjs'
import {read,digest} from '../scripts/mistvale-v13-auto-jobs.mjs'
import {schedule} from '../scripts/mistvale-v13-auto-search.mjs'
import {root,packed} from '../scripts/mistvale-evolution-jobs.mjs'
import {runtime} from '../scripts/mistvale-evolution-runtime.mjs'
import {installKnownForts} from '../scripts/mistvale-evolution-known-forts.mjs'
import {traceHash} from '../scripts/mistvale-evolution-rescue.mjs'
import {budget} from '../scripts/mistvale-evolution-observe-budget.mjs'
import {offline} from './mistvale-browser.mjs'

const home=join(root,'training/mistvale/evolution')
const M=runtime()
const source=budget.toString()
const portable=runInNewContext('('+source+')')
function check(view){
  const before=digest(view)
  const x=budget(M,view)
  assert.equal(Object.keys(x).length,45)
  assert.ok(Object.values(x).every(Number.isFinite))
  assert.deepEqual(JSON.parse(JSON.stringify(portable(M,view))),x)
  assert.equal(digest(view),before)
  return x
}
function position(t,i,offset){
  const file=join(home,'reactive/control/games/7-'+i+'.json.gz')
  if(!existsSync(file))return t.skip('Missing training control')
  const {config,seat}=schedule(read(join(home,'river/config.json')),8199,'search')[i]
  const {game:base}=packed(file)
  assert.equal(traceHash(base.trace),base.hash)
  const game=open(config),off=installKnownForts(M)
  t.after(()=>{off();game.dispose()})
  assert.equal(digest(M.mapOf(game.view()).tiles),base.terrain)
  assert.equal(game.s.rng>>>0,base.combat)
  for(const [actor,r,a] of base.trace.slice(0,offset)){
    assert.equal(actor,game.side)
    assert.equal(r,game.s.round)
    game.act(a)
  }
  assert.equal(game.side,seat)
  assert.equal(base.trace[offset][2].kind,'recruit')
  return game
}

test('River 7-18 keeps the market threshold distinct for two equally priced sales',t=>{
  const game=position(t,18,347)
  if(!game)return
  const point=game.snapshot(),before=check(game.view())
  assert.equal(before.gold,14)
  assert.deepEqual([before.income,before.gemIncome,before.crystalIncome],[10,4,5])
  assert.deepEqual([before.marketLevel,before.marketReady,before.marketGoldGain,before.marketGemGain],
    [3,1,3,1])
  assert.deepEqual([before.marketGemSlack,before.marketCrystalSlack,before.marketGap,before.marketCost],
    [0,4,0,48])
  assert.equal(before.marketElixirConflict,1)
  assert.equal(before.actionsLeft,-1)
  const upgrade={kind:'economy',op:'upgrade',type:'market',index:8,branch:2}
  const sale=type=>{
    game.restore(point)
    game.act({kind:'economy',op:'sell',type,amount:1})
    const x=check(game.view())
    assert.equal(x.marketReady,+!!M.economy.quote(game.view(),upgrade))
    return x
  }
  const gem=sale('gem'),crystal=sale('crystal')
  assert.equal(gem.gold,19)
  assert.equal(crystal.gold,gem.gold)
  assert.deepEqual([gem.marketReady,gem.marketGemSlack,gem.marketGap,gem.marketGapGold,
    gem.marketNextGap],[0,-1,1,5,0])
  assert.deepEqual([crystal.marketReady,crystal.marketGemSlack,crystal.marketCrystalSlack,
    crystal.marketGap],[1,0,3,0])
  game.act(upgrade)
  const built=check(game.view())
  assert.equal(built.marketLevel,4)
  assert.equal(built.income,crystal.income+crystal.marketGoldGain)
  assert.equal(built.gemIncome,crystal.gemIncome+crystal.marketGemGain)
  assert.equal(built.elixirReady,0)
  game.restore(point)
  game.act({kind:'economy',op:'craft',type:'elixir'})
  const crafted=check(game.view())
  assert.deepEqual([crafted.elixir,crafted.marketReady,crafted.marketGap],[1,0,1])
  game.restore(point)
  game.act({kind:'recruit',x:28,y:22,z:0,type:'archer'})
  const drafted=check(game.view())
  assert.deepEqual([drafted.gold,drafted.troopOptions,drafted.recruitGap],[0,0,12])
})

test('River 7-3 honors category caps, the shared cap and the public hero shop',t=>{
  const game=position(t,3,2425)
  if(!game)return
  const s=game.view(),before=check(s)
  assert.deepEqual([before.actionsLeft,before.buildLeft,before.tradeLeft,before.craftLeft],[3,1,1,3])
  const offers=M.heroOffers(M.v4Visible(s)).filter(t=>!t.reason)
  assert.ok(offers.length>0)
  assert.equal(before.heroOptions,offers.length)
  assert.equal(before.heroFloor,Math.min(...offers.map(t=>t.cost.gold)))
  assert.ok(before.heroTroopPairs<=before.heroOptions)
  game.act({kind:'economy',op:'buy',type:'crystal',amount:1})
  const bought=check(game.view())
  assert.deepEqual([bought.actionsLeft,bought.tradeLeft,bought.buildLeft,bought.craftLeft],[2,0,1,2])
  game.act({kind:'economy',op:'craft',type:'potion'})
  const last=check(game.view())
  assert.deepEqual([last.potion,last.potionReady,last.actionsLeft],[1,1,1])
  game.act({kind:'economy',op:'upgrade',type:'market',index:11,branch:1})
  const exhausted=check(game.view())
  assert.equal(exhausted.income,56)
  for(const k of ['actionsLeft','buildLeft','craftLeft','tradeLeft','trainLeft','projectLeft',
    'upgradeOptions','potionReady','marketReady','capitalReady'])assert.equal(exhausted[k],0)
  assert.ok(exhausted.troopOptions>0,'Recruitment does not spend a town action')
  const start=performance.now()
  for(let i=0;i<100;i++)budget(M,s)
  t.diagnostic('100 visible shop observations, mean '+((performance.now()-start)/100).toFixed(3)+' ms')
})

test('The serialized function only consumes the public view and public shop prices',()=>{
  assert.doesNotMatch(source,/\.(seed|rng|seat|id|ffaId|nextId)\b|Math\.random|Date\./)
  const game=open({seed:211,sides:3,races:[1,0,2],fog:'all',size:2})
  try{
    const live=game.view()
    const deny=()=>assert.fail('Private information accessed')
    for(const key of ['seed','rng'])Object.defineProperty(live,key,{get:deny})
    Object.defineProperty(live.eco,'rng',{get:deny})
    const expected=budget(M,live)
    const masked=M.v4Visible(live),token=new Proxy({},{get:deny})
    const engine=Object.create(M)
    engine.v4Visible=input=>{assert.equal(input,token);return masked}
    assert.deepEqual(JSON.parse(JSON.stringify(portable(engine,token))),expected)
    const offers=[{reason:null,cost:{gold:8}},{reason:'Unavailable',cost:{gold:1}}]
    for(const offer of offers)for(const key of ['id','quality','variation','rank','traits'])
      Object.defineProperty(offer,key,{get:deny})
    engine.economy={...M.economy,has:()=>true}
    engine.heroOffers=()=>offers
    const observed=portable(engine,token)
    assert.deepEqual([observed.heroOptions,observed.heroFloor],[1,8])
  }finally{game.dispose()}
})

test('A standalone offline Chromium page computes the same public features as Node',{timeout:120000},async t=>{
  const browser=await offline(t)
  if(!browser)return
  const target=new URL('../release/Mistvale.html',import.meta.url)
  if(existsSync(target))await browser.goto(target.href)
  await browser.waitForFunction(()=>globalThis.MV?.board?.s&&MV.board.scale>0)
  const state=await browser.evaluate(()=>MV.createExpedition({seed:135,sides:2,race:0,size:3,
    difficulty:2,mode:'war',length:1,victory:'leaders',townLimits:{actions:1},fog:'all'}))
  const expected=check(state)
  const actual=await browser.evaluate(({source,state})=>{
    const observe=Function('return ('+source+')')()
    return observe(globalThis.MV,state)
  },{source,state})
  assert.deepEqual(actual,expected)
})
