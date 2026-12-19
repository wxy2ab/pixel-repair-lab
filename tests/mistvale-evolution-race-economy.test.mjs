import assert from 'node:assert/strict'
import {existsSync} from 'node:fs'
import {join} from 'node:path'
import test from 'node:test'
import {runInNewContext} from 'node:vm'
import {open} from '../scripts/mistvale-v138-ffa.mjs'
import {digest} from '../scripts/mistvale-v13-auto-jobs.mjs'
import {packed,root} from '../scripts/mistvale-evolution-jobs.mjs'
import {runtime} from '../scripts/mistvale-evolution-runtime.mjs'
import {installKnownForts} from '../scripts/mistvale-evolution-known-forts.mjs'
import {traceHash} from '../scripts/mistvale-evolution-rescue.mjs'
import {economy} from '../scripts/mistvale-evolution-race-economy.mjs'

const M=runtime(),portable=runInNewContext('('+economy.toString()+')')
const build=type=>({kind:'economy',op:'build',type})
const sell=(type,amount=1)=>({kind:'economy',op:'sell',type,amount})
function game(t,config={seed:135,races:[0,2],size:3,fog:'all'}){
  t.after(installKnownForts(M))
  const g=open(config)
  t.after(()=>g.dispose())
  return g
}
function check(v){
  const before=structuredClone(v),x=economy(M,v)
  assert.equal(Object.keys(x).length,15)
  assert.ok(Object.values(x).every(Number.isFinite))
  assert.deepEqual(structuredClone(portable(M,v)),x)
  assert.deepEqual(v,before)
  return x
}

test('market upgrade compares incremental output with current resale value and remaining turns',t=>{
  const g=game(t)
  g.act(build('market'))
  const s=g.view(),E=M.economy,x=check(s)
  const action={kind:'economy',op:'upgrade',type:'market',branch:1,index:E.plotIndex(s,'market')}
  const {cost}=E.quote(s,action)
  const price=Object.entries(cost).reduce((n,[type,count])=>n+count*E.prices(s,type).sell,0)
  assert.equal(x.marketCost,price)
  assert.deepEqual([x.marketPayback,x.upgradePayback,x.upgradeNet],[3,3,20])
  assert.equal(check({...s,round:M.mapOf(s).limit-1}).upgradeNet,-8)
  g.act(action)
  const gain=E.production(g.view(),0).gold-E.production(s,0).gold
  assert.equal(gain,4)
  assert.equal(Math.ceil(price/gain),x.marketPayback)
})

test('a missing dose uses buy prices for shortages and protects ingredients from sales',t=>{
  const g=game(t)
  g.act(build('market'))
  g.act(build('sanctum'))
  Object.assign(g.s.eco.stocks[0],{wood:1,stone:0,metal:0,gem:0,crystal:0})
  const s=g.view(),x=check(s)
  assert.equal(x.supplyGapGold,M.economy.prices(s,'wood').buy+M.economy.prices(s,'crystal').buy)
  assert.deepEqual([x.supplyCost,x.supplyGapGold,x.saleGold,x.safeSaleGold],[6,7,1,0])
  assert.deepEqual([x.marketGapGold,x.marketNextGapGold],[16,10])
  g.s.bag.potion=1
  assert.equal(check(g.view()).supplyCost,0)
})

test('town limits close trading and investment independently of ordinary recruitment',t=>{
  const g=game(t,{seed:135,races:[0,2],size:3,fog:'partial',townLimits:{actions:2,trade:1}})
  g.act(build('market'))
  const s=g.view(),before=check(s)
  assert.ok(before.safeSaleGold>0&&before.upgradeNet>0)
  const offer=['wood','stone','metal','gem','crystal'].flatMap(k=>[1,3,5].map(n=>sell(k,n)))
    .find(a=>M.economy.quote(s,a)?.gold===before.safeSaleGold)
  assert.ok(offer)
  g.act(offer)
  const after=check(g.view())
  assert.deepEqual([after.saleGold,after.safeSaleGold,after.saleRecruits,after.upgradeNet],[0,0,0,0])
  assert.equal(after.recruitCapacity,before.recruitCapacity+before.saleRecruits)
  assert.ok(after.recruitCapacity>0)
})

test('measurement is portable and uses only own public information',t=>{
  const g=game(t),s=g.view(),expected=check(s)
  const deny=()=>assert.fail('Private field read')
  const engine=Object.create(M),token=new Proxy({},{get:deny}),publicView=M.v4Visible(structuredClone(s))
  for(const [obj,k] of [[publicView,'rng'],[publicView,'seed'],[publicView.eco,'rng'],
    [publicView.gold,1],[publicView.eco.stocks,1]])Object.defineProperty(obj,k,{get:deny})
  engine.v4Visible=v=>{assert.equal(v,token);return publicView}
  engine.heroOffers=deny
  assert.deepEqual(structuredClone(portable(engine,token)),expected)
  for(const patch of [{side:1},{phase:'won'},{eco:null}])
    assert.ok(Object.values(check({...s,...patch})).every(v=>v===0))
})

test('River 7-18 equal sale proceeds differ by one gem of market replacement cost',t=>{
  const path=join(root,'training/mistvale/evolution/river/stage-000007/search/18.json.gz')
  if(!existsSync(path))return t.skip('Missing River training archive')
  const {row,hash}=packed(path)
  assert.equal(digest(row),hash)
  assert.equal(traceHash(row.trace),row.root.hash)
  const g=game(t,row.config)
  assert.equal(digest(M.mapOf(g.view()).tiles),row.terrain)
  for(const [k,r,command] of row.trace.slice(0,347)){
    assert.equal(g.side,k)
    assert.equal(g.s.round,r)
    g.act(command)
  }
  assert.equal(g.side,row.seat)
  const point=g.snapshot(),s=g.view(),x=check(s)
  assert.deepEqual([x.stockValue,x.materialIncome,x.saleGold,x.safeSaleGold],[186,145,25,20])
  assert.deepEqual([x.marketCost,x.marketPayback,x.marketSupplyConflict],[48,6,1])
  assert.deepEqual([x.recruitCapacity,x.saleRecruits],[1,1])
  const upgrade={kind:'economy',op:'upgrade',type:'market',index:8,branch:2}
  function sale(type){
    g.restore(point)
    g.act(sell(type))
    const v=g.view(),x=check(v)
    assert.equal(v.gold[0],s.gold[0]+5)
    assert.equal(!!M.economy.quote(v,upgrade),!x.marketGapGold)
    return x
  }
  const gem=sale('gem'),crystal=sale('crystal')
  assert.equal(gem.stockValue,crystal.stockValue)
  assert.deepEqual([gem.marketGapGold,gem.marketNextGapGold,crystal.marketGapGold],[5,0,0])
  g.act(upgrade)
  assert.equal(M.economy.quote(g.view(),{kind:'economy',op:'craft',type:'elixir'}),null)
  for(let j=0;j<20;j++)economy(M,s)
  const start=performance.now()
  for(let j=0;j<200;j++)economy(M,s)
  t.diagnostic(((performance.now()-start)/200).toFixed(3)+' ms per observation on 7-18')
})
