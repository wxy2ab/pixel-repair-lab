import test from 'node:test'
import assert from 'node:assert/strict'
import {runInNewContext} from 'node:vm'
import {M} from '../scripts/mistvale-v13-auto-search.mjs'
import {open} from '../scripts/mistvale-v138-ffa.mjs'
import {spend} from '../scripts/mistvale-evolution-horizon-spend.mjs'

function game(t,races=[0,2]){
  const g=open({seed:135,races,size:3,mode:'war',fog:'all'})
  t.after(()=>g.dispose())
  return g
}
const build=type=>({kind:'economy',op:'build',type})
const sell={kind:'economy',op:'sell',type:'gem',amount:1}
const portable=runInNewContext('('+spend.toString()+')')

function execute(g,original,style){
  const v=g.view(),before=structuredClone(v)
  const pick=spend(M,v,original,style)
  assert.ok(pick)
  assert.deepEqual(structuredClone(portable(M,v,original,style)),pick)
  assert.deepEqual(v,before)
  const {action,features}=pick
  assert.notDeepEqual(action,original)
  const q=M.economy.quote(v,action)
  assert.ok(q)
  assert.deepEqual(features.cost,q.cost)
  const events=g.act(action)
  assert.equal(events[0].op,action.op)
  const after=g.view()
  assert.equal(after.eco.used,before.eco.used+1)
  assert.equal(after.gold[0],before.gold[0]+(q.gold??0)-(q.cost.gold??0))
  assert.equal(features.goldAfter,after.gold[0])
  for(const [k,n] of Object.entries(before.eco.stocks[0]))
    assert.equal(after.eco.stocks[0][k],n-(q.cost[k]??0))
  return pick
}

test('reserve frees the exact gem shortage while matching the requested proceeds',t=>{
  const g=game(t)
  g.act(build('market'))
  const v=g.view(),upgrade={kind:'economy',op:'upgrade',type:'market',
    index:M.economy.plotIndex(v,'market'),branch:1}
  assert.equal(M.ecoStock(v).gem,M.economy.quote(v,upgrade).cost.gem)
  const {features,action}=execute(g,sell,'reserve')
  assert.equal(features.reason,'surplus')
  assert.equal(features.shortfall,1)
  assert.equal(features.goldAfter,features.originalGoldAfter)
  assert.equal(action.type,'crystal')
  assert.ok(M.economy.quote(g.view(),upgrade))
  g.act(upgrade)
})

test('growth charges only the marginal return, honours a matching order and rejects late investments',t=>{
  const g=game(t)
  g.act(build('market'))
  const v=g.view(),prior=M.economy.production(v,0).gold
  const buy={kind:'economy',op:'buy',type:'metal'}
  const target=spend(M,v,buy,'growth').action
  assert.equal(spend(M,v,target,'growth'),null)
  assert.equal(spend(M,{...v,round:M.mapOf(v).limit-1},buy,'growth'),null)
  const {features,action}=execute(g,buy,'growth')
  assert.equal(action.op,'upgrade')
  assert.equal(action.type,'market')
  assert.equal(features.goldGain,M.economy.production(g.view(),0).gold-prior)
  assert.equal(features.goldGain,4)
  assert.equal(features.pricePaid,12)
  assert.equal(features.payback,3)
})

test('reserve crafts a missing dose under pressure, then defers to the controller',t=>{
  const g=game(t)
  g.act(build('sanctum'))
  g.s.units.find(u=>u.type==='leader'&&!u.side).hp-=14
  assert.equal(spend(M,g.view(),sell,'growth'),null)
  const {action}=execute(g,sell,'reserve')
  assert.deepEqual(action,{kind:'economy',op:'craft',type:'potion'})
  assert.equal(g.view().bag.potion,1)
  assert.equal(spend(M,g.view(),sell,'reserve'),null)
})

test('one investment per turn stays legal through repeated seat rotations',t=>{
  const g=game(t,[0,2,1])
  for(let r=1;r<=3;r++){
    const v=g.view()
    assert.equal(v.round,r)
    const a={kind:'recruit',type:M.recruitTypes(v)[0],...M.recruitCells(v)[0]}
    const {features}=execute(g,a,'growth')
    assert.ok(features.payback<features.left)
    assert.ok(features.goldAfter>=v.gold[0]-features.originalGoldAfter)
    for(let i=0;i<3;i++)g.act({kind:'end'})
  }
})

test('hidden enemies, private streams and opponent wallets cannot influence the choice',t=>{
  const g=game(t),v=structuredClone(g.s)
  const pick=spend(M,v,sell,'growth')
  assert.ok(pick)
  const foe=v.units.find(u=>u.side&&!M.explored(v,u))
  assert.ok(foe)
  foe.type='unreadable'
  const trap=()=>{throw Error('private')}
  for(const [o,k] of [[v,'seed'],[v,'rng'],[v.eco,'rng'],[v.gold,1],[v.eco.stocks,1]])
    Object.defineProperty(o,k,{get:trap})
  assert.deepEqual(spend(M,v,sell,'growth'),pick)
  Object.assign(foe,M.recruitCells(v)[0],{type:'infantry'})
  assert.equal(spend(M,v,sell,'growth'),null)
})

test('invalid, unavailable and unrelated orders pass through',t=>{
  const g=game(t),v=g.view()
  for(const style of ['reserve','growth']){
    for(const a of [{kind:'end'},{kind:'recruit',type:'mage',x:-1,y:-1},
      {...sell,amount:5},{...sell,op:'craft',type:'potion'},null])
      assert.equal(spend(M,v,a,style),null)
    for(const patch of [{side:1},{eco:null},{phase:'won'}])
      assert.equal(spend(M,{...v,...patch},sell,style),null)
  }
  assert.equal(spend(M,v,sell,'other'),null)
})
