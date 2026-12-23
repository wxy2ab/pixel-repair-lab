import test from 'node:test'
import assert from 'node:assert/strict'
import {newGame} from '../games/jianghan/engine.js'
import {draw} from '../games/jianghan/seed.js'
import {pair,regular} from '../games/jianghan/core.js'
import {marketAI} from '../games/jianghan/trade.js'
import {planFront,auto} from '../games/jianghan/war-ai.js'
import {strategy} from '../games/jianghan/politics-diplomacy.js'
import {relation} from '../games/jianghan/politics-shared.js'

const seeds=Array.from({length:40},(_,i)=>i)
test('A local campaign opens a second border without breaking a treaty, a trade streak or the treasury floor',()=>{
  const active=seeds.find(n=>draw(n,18,4)%10<6)
  const passive=seeds.find(n=>draw(n,18,4)%10>=6)
  for(const [seed,setup,expected] of [
    [active,()=>{},'military'],
    [passive,()=>{},'welfare'],
    [active,(_,f)=>{f.cash=1400},'welfare'],
    [active,(s)=>{s.month=25},'welfare'],
    [active,(_,f)=>{f.stats={owned:4}},'welfare'],
    [active,(_,f)=>{f.streak={economy:2}},'economy']
  ]){
    const s=newGame({scenario:'standard',seed,auto:true}),f=s.factions.F4
    setup(s,f)
    strategy(s,'F4')
    assert.equal(f.goal,expected)
    if(expected!=='military')continue
    planFront(s)
    assert.equal(f.frontTarget,'C12')
    relation(s,'F4','N12').until.alliance=10
    planFront(s)
    assert.notEqual(f.frontTarget,'C12')
    assert.notEqual(f.wingTarget,'C12')
  }
})

test('Anling earmarks existing funds for envoys only while campaigning for votes',()=>{
  const s=newGame(),f=s.factions.F2, cash=f.cash
  strategy(s,'F2')
  marketAI(s,'F2')
  assert.equal(f.guardBudget,3400)
  assert.equal(f.cash,cash)
  f.goal='military'
  marketAI(s,'F2')
  assert.equal(f.guardBudget,0)
  assert.equal(f.cash,cash)
})

test('An outnumbered two-town military power saves its first army instead of raiding on day one',()=>{
  const s=newGame({scenario:'frontier'}), c=s.cities.C07, f=s.factions.F3
  assert.ok(s.wars.includes(pair('F2','F3')))
  assert.ok(regular(c)<250)
  auto(s,f.id)
  assert.equal(c.march,null)
  assert.ok(c.training.length>0||c.recruits>0)
})
