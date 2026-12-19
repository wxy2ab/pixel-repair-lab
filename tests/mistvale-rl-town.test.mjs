import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {M} from '../scripts/mistvale-free-for-all.mjs'
import {open} from '../scripts/mistvale-v138-ffa.mjs'
import {installKnownForts} from '../scripts/mistvale-evolution-known-forts.mjs'
import {installDelta} from '../scripts/mistvale-evolution-delta-parity.mjs'
import {town} from '../scripts/mistvale-rl-town.mjs'

// Small SEARCH fixtures from the sealed all-Shoal controls 49 and 50.
// Only the engine receives these inputs. No saved games or models required.
const city={seed:1452988511,sides:3,races:[0,3,5],race:0,mode:'city',size:3,
  victory:'eliminate',fog:'partial',richness:2,project:'off',buildings:6}
const war={seed:1453093240,sides:4,races:[2,3,1,4],race:2,mode:'war',size:4,
  victory:'eliminate',fog:'off',richness:2,townLimits:{actions:3,trade:1,project:2,build:2}}
function fixture(config,fn){
  const undo=installKnownForts(M),mask=installDelta(M),g=open(config)
  const read=(v,f)=>mask.wrap(board=>({next:()=>f(board)}))(v).next(v)
  try{return fn(g,read)}finally{g.dispose();mask.close();undo()}
}
function rich(v){
  v.gold[0]=200
  for(const k of Object.keys(v.eco.stocks[0]))v.eco.stocks[0][k]=50
  for(const type of ['hall','forge','academy','sanctum']){
    const i=M.economy.plotIndex(v,type)
    assert.ok(i>=0)
    v.eco.sites[i]={type,side:0,branch:1,level:2}
  }
  v.eco.caches=[]
}
const name=t=>t.op??t.kind
const only=(a,k)=>a.filter(t=>name(t)===k)
function expectUnique(actions){
  assert.equal(new Set(actions.map(a=>JSON.stringify(a))).size,actions.length)
}
test('SEARCH opening candidates are accepted by the native FFA game on every physical seat',()=>{
  for(const config of [city,war])fixture(config,(g,read)=>{
    for(let k=0;k<config.sides;k++){
      const v=g.view(),before=structuredClone(v),point=g.snapshot()
      const actions=read(v,s=>town(M,s))
      expectUnique(actions)
      assert.deepEqual(v,before)
      assert.ok(only(actions,'recruit').length&&only(actions,'build').length)
      for(const a of actions){
        assert.ok(g.act(a),JSON.stringify(a))
        g.restore(point)
      }
      assert.ok(g.act({kind:'end'}))
    }
  })
})
test('advanced economy, all training recipients, fort upgrades and stocked items agree with native rules',()=>{
  fixture({...city,fog:'off',project:'either'},(g,read)=>{
    const v=g.view()
    rich(v)
    v.eco.sites[M.economy.plotIndex(v,'hall')]={type:'hall',side:0,level:1,branch:0}
    Object.assign(v.bag,{cloak:1,prism:1,elixir:1,veilmist:1,tailwind:1,skyhorn:1})
    const us=v.units.filter(t=>!t.side)
    us[0].mp=0
    us[1].gear='cloak'
    us[2].gear='prism';us[2].acted=true
    us[3].training={attribute:'vigor'}
    const actions=read(v,s=>town(M,s))
    expectUnique(actions)
    for(const op of ['hireHero','capital','project','upgrade','fortify','train','craft','use','equip','unequip'])
      assert.ok(only(actions,op).length,op)
    for(const a of actions){
      if(a.kind==='economy')assert.ok(M.economy.quote(v,a),JSON.stringify(a))
      assert.ok(M.act(M.strategyFork(v,0),a),JSON.stringify(a))
    }
    for(const type of Object.keys(M.economy.courses)){
      const expected=us.filter(u=>M.economy.quote(v,{kind:'economy',op:'train',type,id:u.id})).map(u=>u.id)
      assert.deepEqual(only(actions,'train').filter(a=>a.type===type).map(a=>a.id),expected)
    }
    assert.deepEqual(only(actions,'unequip'),[{kind:'unequip',id:us[1].id}])
    assert.equal(only(actions,'use').filter(a=>a.item==='tailwind').length,1)
    assert.ok(!only(actions,'equip').some(a=>a.id===us[2].id))
  })
})
test('hero availability follows per-seat funds, locked heroes and current hall discount',()=>{
  fixture(war,(g,read)=>{
    const v=g.view()
    rich(v)
    v.hired=['odan','feye']
    for(const amount of [0,10,15,23,55]){
      v.gold[0]=amount
      const expected=M.heroOffers(v).filter(h=>!h.reason).map(h=>h.id)
      const actual=read(v,s=>only(town(M,s),'hireHero').map(a=>a.hero))
      assert.deepEqual(actual,expected)
      assert.ok(!actual.includes('odan')&&!actual.includes('feye'))
    }
  })
})
test('trade and total town budgets are applied independently of recruitment and using equipment',()=>{
  fixture(war,(g,read)=>{
    const v=g.view()
    rich(v)
    v.bag.cloak=1
    v.eco.used=1
    v.eco.counts={build:0,train:0,craft:0,project:0,trade:1}
    const a=read(v,s=>town(M,s))
    assert.ok(only(a,'craft').length)
    assert.ok(!a.some(t=>t.op==='sell'||t.op==='buy'))
    v.eco.used=3;v.eco.counts.build=2
    const b=read(v,s=>town(M,s))
    assert.ok(!b.some(t=>t.kind==='economy'))
    assert.ok(only(b,'recruit').length&&only(b,'equip').length)
    assert.deepEqual(town(M,{side:1,phase:'playing'}),[])
    assert.deepEqual(town(M,{side:0,phase:'won'}),[])
  })
})
test('offline enumerator cannot read hidden streams, map identifiers or other players’ balances',async()=>{
  const src=readFileSync(new URL('../scripts/mistvale-rl-town.mjs',import.meta.url))
  const web=await import('data:text/javascript;base64,'+src.toString('base64'))
  fixture(city,(g,read)=>{
    const v=g.view()
    rich(v)
    const expected=read(v,s=>town(M,s))
    const deny=()=>{throw Error('private field')}
    for(const [o,k] of [[v,'seed'],[v,'rng'],[v.config,'seed'],[v.eco,'rng'],[v.gold,1],[v.eco.stocks,1]])
      Object.defineProperty(o,k,{get:deny,enumerable:true})
    const guarded=Object.create(M,{act:{value:deny},heroAct:{value:deny},ecoAct:{value:deny}})
    const actions=read(v,s=>web.town(guarded,s))
    assert.deepEqual(actions,expected)
    for(const a of actions)if(a.x!==undefined)assert.ok(M.explored(v,a))
  })
})
